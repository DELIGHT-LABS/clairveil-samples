import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { ClairveilBrowserClient } from 'clairveiljs/browser-dapp';
import { cosmosAddressFromPubKey } from 'clairveiljs/cosmos-client';
import { Wallet, getBytes } from 'ethers';
import { selectEvmProvider } from '../public/evm-provider.js';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { custodySdkAliases } from '../tools/custody-sdk.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(root, '.react-test-'));
after(() => rm(temporary, { recursive: true, force: true }));
const outfile = join(temporary, 'wallet.mjs');
await build({ stdin: { contents: `export { createCustodyWallet, watchCustodyWallet } from './public/custody-wallet.js';
  export { createCustodyRuntime } from './public/custody-runtime.js';
  export { readTransparentBalance, sendTransparent } from './public/sample-chain-actions.js';`, resolveDir: root },
  outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent', alias: await custodySdkAliases() });
const { createCustodyWallet, watchCustodyWallet, createCustodyRuntime, readTransparentBalance, sendTransparent } = await import(pathToFileURL(outfile));

const profile = { transport: 'evm', evmChainId: '0xc6fd5', evmRpc: 'http://127.0.0.1:8545' };
const address = `0x${'12'.repeat(20)}`;
const recipient = `0x${'34'.repeat(20)}`;
function walletProvider() {
  const provider = new EventEmitter();
  provider.isMetaMask = true;
  provider.calls = [];
  provider.request = async ({ method }) => {
    provider.calls.push(method);
    if (method === 'eth_chainId') return profile.evmChainId;
    if (['eth_accounts', 'eth_requestAccounts'].includes(method)) return [address];
    if (method === 'eth_getBalance') return '0x7';
    if (method === 'eth_sendTransaction') return `0x${'ab'.repeat(32)}`;
    return null;
  };
  return provider;
}
function pageWith(announcements = []) {
  const page = new EventTarget();
  page.Event = Event;
  page.ethereum = { request: async () => { throw new Error('WRONG_INJECTED_WALLET'); } };
  page.addEventListener('eip6963:requestProvider', () => {
    for (const detail of announcements) page.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail }));
  });
  return page;
}

test('MetaMask discovery bypasses another injected wallet and pins reads, signing and events to the selected provider', async () => {
  const selected = walletProvider();
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]);
  const wallet = createCustodyWallet(profile, page);
  const actor = await wallet.connect();
  assert.equal(actor.address, address);
  assert.equal(selected.calls.includes('wallet_addEthereumChain'), false, 'a configured chain must not be added again');
  page.ethereum = { request: async () => { throw new Error('INJECTED_WALLET_REPLACED'); } };
  assert.equal(await readTransparentBalance(profile, actor, page), '7');
  assert.equal(await sendTransparent({ profile, actor, browser: page, recipient, amount: '1' }), `0x${'ab'.repeat(32)}`);
  let invalidations = 0;
  const stop = watchCustodyWallet(page, () => { invalidations++; }, profile.transport);
  selected.emit('accountsChanged'); selected.emit('chainChanged');
  assert.equal(invalidations, 2);
  stop(); selected.emit('accountsChanged');
  assert.equal(invalidations, 2, 'detach listeners from the same selected provider');
  assert.equal(selected.calls.filter(method => method === 'eth_sendTransaction').length, 1);
});

test('MetaMask discovery never selects an unannounced injected provider', async () => {
  const selected = walletProvider(), page = pageWith();
  page.ethereum = selected;
  page.ethereum.providers = [selected];
  await assert.rejects(createCustodyWallet(profile, page).connect(), /MetaMask/);
  assert.deepEqual(selected.calls, []);
});

function custodyRuntime(browser, onChange) {
  return createCustodyRuntime({ browser, onChange, profile: { ...profile, caip: `eip155:${BigInt(profile.evmChainId)}`, denom: 'uclair', profileDigest: 'ab'.repeat(32) } });
}

test('custody rejects wallet changes during the final account and chain reads and permits a clean retry', async () => {
  for (const [method, event, value] of [
    ['eth_chainId', 'accountsChanged', [recipient]], ['eth_accounts', 'chainChanged', '0x1'], ['eth_accounts', 'disconnect', {}]
  ]) {
    const selected = walletProvider(), request = selected.request;
    const page = pageWith();
    page.keplr = { ethereum: selected };
    const runtime = custodyRuntime(page);
    selected.request = async input => {
      const result = await request(input);
      if (input.method === method && selected.calls.includes('eth_accounts')) selected.emit(event, value);
      return result;
    };
    try {
      await assert.rejects(runtime.connectWallet('keplr'));
      assert.equal(runtime.session.state.actor, null);
      assert.equal(runtime.session.state.invalidated, false);
      assert.deepEqual(selected.eventNames(), []);
      await assert.rejects(readTransparentBalance(profile, { address }, page), /EVM/);
      selected.request = request;
      await runtime.connectWallet('keplr');
      assert.equal(runtime.session.state.actor.address, address);
      assert.equal(selected.listenerCount('accountsChanged'), 1);
      selected.emit('accountsChanged', [recipient]);
      assert.equal(runtime.session.state.invalidated, true);
    } finally { runtime.dispose(); }
    assert.deepEqual(selected.eventNames(), []);
  }
});

test('custody refuses an unobservable connection and detaches partially registered listeners', async () => {
  for (const missing of ['on', 'removeListener', 'partial']) {
    const selected = walletProvider(), page = pageWith();
    page.keplr = { ethereum: selected };
    const runtime = custodyRuntime(page);
    if (missing === 'partial') {
      const on = selected.on.bind(selected);
      selected.on = (event, listener) => {
        if (event === 'chainChanged') throw new Error('event unavailable');
        return on(event, listener);
      };
    } else selected[missing] = undefined;
    try {
      await assert.rejects(runtime.connectWallet('keplr'));
      assert.equal(runtime.session.state.actor, null);
      assert.deepEqual(selected.eventNames(), []);
    } finally { runtime.dispose(); }
  }
});

test('custody allows expected authorization events and observes changes at the session handoff', async () => {
  const selected = walletProvider(), request = selected.request;
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]);
  let switched = false, connected = false;
  selected.request = async input => {
    const result = await request(input);
    if (!switched && input.method === 'eth_chainId') return '0x1';
    if (input.method === 'wallet_switchEthereumChain') {
      switched = true; selected.emit('chainChanged', profile.evmChainId);
    }
    if (input.method === 'eth_requestAccounts') selected.emit('accountsChanged', [address]);
    return result;
  };
  const runtime = custodyRuntime(page, state => {
    if (!state.actor || connected) return;
    connected = true;
    selected.emit('chainChanged', '0x1');
  });
  try {
    await runtime.connectWallet('metamask');
    assert.equal(connected, true);
    assert.equal(runtime.session.state.invalidated, true);
  } finally { runtime.dispose(); }
  assert.deepEqual(selected.eventNames(), []);
});

test('Cosmos custody listens after Keplr authorization and rejects a stale key read', async () => {
  const page = pageWith(), chainId = 'test-1', pubKey = getBytes(Wallet.createRandom().signingKey.compressedPublicKey);
  const bech32Address = cosmosAddressFromPubKey(Buffer.from(pubKey).toString('hex'));
  let changed = true;
  const change = () => page.dispatchEvent(new Event('keplr_keystorechange'));
  page.location = { origin: 'http://127.0.0.1:4320' };
  page.keplr = {
    experimentalSuggestChain: async () => {},
    enable: async () => change(),
    getKey: async () => { if (changed) change(); return { bech32Address, pubKey }; },
    signDirect: async () => assert.fail('unexpected signing')
  };
  const runtime = createCustodyRuntime({ browser: page, profile: {
    chainId, transport: 'cosmos', caip: `cosmos:${chainId}`, prefix: 'clair', denom: 'uclair', profileDigest: 'ab'.repeat(32)
  } });
  try {
    await assert.rejects(runtime.connectWallet('keplr'));
    assert.equal(runtime.session.state.actor, null);
    changed = false;
    await runtime.connectWallet('keplr');
    assert.equal(runtime.session.state.actor.address, bech32Address);
    change();
    assert.equal(runtime.session.state.invalidated, true);
  } finally { runtime.dispose(); }
});

test('disposing custody detaches pending listeners without waiting for a stalled provider', async () => {
  const selected = walletProvider(), request = selected.request;
  const page = pageWith();
  page.keplr = { ethereum: selected };
  const runtime = custodyRuntime(page);
  const read = Promise.withResolvers();
  selected.request = input => input.method === 'eth_accounts' ? read.promise : request(input);
  const pending = runtime.connectWallet('keplr');
  await new Promise(resolve => setImmediate(resolve));
  const listeners = selected.listenerCount('chainChanged');
  runtime.dispose();
  assert.deepEqual(selected.eventNames(), []);
  read.resolve([address]);
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(listeners, 1);
});

async function standalone(page, wallet = 'metamask', transport = 'evm') {
  const client = new ClairveilBrowserClient({
    rpc: 'http://127.0.0.1:26657', rest: 'http://127.0.0.1:1317', chainId: 'test-1',
    accountPrefix: transport === 'evm' ? 'maroo' : 'clair', shieldedPrefix: 'clairs'
  });
  const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  const state = { activeWallet: '', wallet: {}, keplr: {}, privacyEvents: {} };
  let generation = 0;
  const reset = () => { generation++; };
  const noop = () => {};
  return runInNewContext([
    section('function activeWalletKind(', 'function activeKeplrChainInfo('),
    section('let evmConnection =', 'function coinDecimals('),
    section('function resetEvmSession(', 'function resetDisclosureSessionState('),
    section('function resetWalletSession(', 'function renderWalletSession('),
    section('function bytesToHex(', 'function isEvmAddress('),
    section('function canConnectWallet(', 'function fundKeplr('),
    section('async function setupKeplrPrivacy(', 'async function copyKeplrDisclosurePubKey('),
    section('function currentPrivacyRootInput(', 'async function currentReservationManager('),
    section('function keplrPrivacyRequest(', 'function throwIfDepositProofCancelled('),
    section('function runSynchronousWalletBoundaryCallback(', 'function assertPrivacySessionAfterEvmSubmission('),
    section('window.addEventListener("keplr_keystorechange"', '\nrenderWallet();'),
    '({ state, els, connectWallet, evmProvider, requestEvmWallet, disconnectWallet, currentWalletAccountForCopy, signSession, setupKeplrPrivacy, privacyRequest })'
  ].join('\n'), {
    window: page, state, selectEvmProvider, expectedEvmChainIdHex: () => profile.evmChainId,
    displayDenom: () => 'MAROO', coinDecimals: () => 18, evmRpcUrlForWallet: () => profile.evmRpc,
    privacySessionSnapshot: () => ({ generation }), privacySessionIsCurrent: value => value.generation === generation,
    assertPrivacySession: value => { if (value.generation !== generation) throw new Error('stale session'); },
    invalidatePrivacySession: reset, resetKeplrSession: reset, defaultEvmState: () => ({}),
    selectedProfileMatchesServer: () => true, activeChainProfile: () => ({ ...profile, wallet, transport }),
    defaultNoteScanCursor: () => ({}), activeKeplrChainInfo: () => transport === 'cosmos' ? { chainId: 'test-1' } : null,
    clairveilBrowserClient: () => client, selectedLocalAccount: noop, digestText: async () => 'signed',
    withEstimatedEvmGas: async tx => tx, setBusy: noop, isStalePrivacySessionError: () => false,
    requirePrivacyBrowserStorage: noop, refreshReservationState: noop, completeInitialPrivacySetup: noop,
    hydrateRelayWithdrawRecovery: noop, hydratePublicPendingTransactions: noop,
    els: { veiledWithdrawRecipient: { value: '' }, keplrTxState: {} }, toast: noop,
    renderWallet: noop, renderKeplr: noop, refreshWalletBalance: noop, refreshAuditorAdminState: noop
  });
}

test('standalone requests a switch after chain registration only when the provider stays on the old chain', async () => {
  for (const autoSwitch of [false, true]) {
    const selected = walletProvider(), request = selected.request;
    let chain = '0x1', registered = false;
    selected.request = async payload => {
      const value = await request(payload);
      if (payload.method === 'eth_chainId') return chain;
      if (payload.method === 'wallet_switchEthereumChain') {
        if (!registered) throw Object.assign(new Error('Unknown chain'), { code: 4902 });
        chain = payload.params[0].chainId;
      }
      if (payload.method === 'wallet_addEthereumChain') {
        registered = true;
        if (autoSwitch) chain = payload.params[0].chainId;
      }
      if (payload.method === 'eth_requestAccounts') assert.equal(chain, profile.evmChainId);
      return value;
    };
    const app = await standalone(pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]));
    await app.connectWallet();
    assert.equal(app.state.wallet.chainId, profile.evmChainId);
    assert.equal(selected.calls.filter(method => method === 'wallet_switchEthereumChain').length, autoSwitch ? 1 : 2);
  }
});

test('standalone discards changes during final account verification and releases the provisional provider', async () => {
  for (const [event, value] of [['chainChanged', '0x1'], ['accountsChanged', [recipient]], ['disconnect']]) {
    const selected = walletProvider(), request = selected.request;
    const page = pageWith();
    page.keplr = { ethereum: selected };
    const app = await standalone(page, 'keplr');
    selected.request = async payload => {
      const result = await request(payload);
      if (payload.method === 'eth_accounts') selected.emit(event, value);
      return result;
    };
    await assert.rejects(app.connectWallet('keplr'), /stale session/);
    assert.equal(app.currentWalletAccountForCopy(), '');
    assert.equal(app.evmProvider(), undefined);
    assert.deepEqual(selected.eventNames(), []);
    selected.request = request;
    await app.connectWallet('keplr');
    assert.equal(app.currentWalletAccountForCopy(), address);
    assert.equal(selected.listenerCount('accountsChanged'), 1);
  }
});

test('standalone cancelling a pending connection cannot detach a replacement on the same provider', async () => {
  const page = pageWith(), selected = walletProvider(), request = selected.request;
  page.keplr = { ethereum: selected };
  const app = await standalone(page, 'keplr');
  const started = Promise.withResolvers(), result = Promise.withResolvers();
  selected.request = async payload => {
    if (payload.method !== 'eth_accounts') return request(payload);
    started.resolve();
    return result.promise;
  };
  const pending = app.connectWallet('keplr');
  await started.promise;
  assert.equal(app.evmProvider(), undefined);
  app.disconnectWallet();
  assert.deepEqual(selected.eventNames(), []);
  selected.request = request;
  await app.connectWallet('keplr');
  result.resolve([address]);
  await assert.rejects(pending, /stale session/);
  assert.equal(app.evmProvider(), selected);
  assert.equal(selected.listenerCount('accountsChanged'), 1);
});

test('standalone releases listeners on connection failure and accepts expected wallet events during a switch', async () => {
  const selected = walletProvider(), request = selected.request;
  const app = await standalone(pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]));
  let chain = profile.evmChainId, failed = true;
  selected.request = async payload => {
    const result = await request(payload);
    if (payload.method === 'eth_chainId') return chain;
    if (payload.method === 'eth_requestAccounts') chain = '0x1';
    if (payload.method === 'wallet_switchEthereumChain') {
      chain = payload.params[0].chainId;
      selected.emit('chainChanged', chain);
      selected.emit('accountsChanged', [address]);
    }
    if (payload.method === 'eth_accounts' && failed) throw new Error('wallet unavailable');
    return result;
  };
  await assert.rejects(app.connectWallet(), /wallet unavailable/);
  assert.deepEqual(selected.eventNames(), []);
  assert.equal(app.evmProvider(), undefined);
  failed = false;
  await app.connectWallet();
  assert.equal(app.currentWalletAccountForCopy(), address);
  assert.equal(app.state.wallet.chainId, profile.evmChainId);
});

test('standalone replaces only a default withdrawal recipient on account changes', async () => {
  const selected = walletProvider(), request = selected.request;
  const page = pageWith();
  page.keplr = { ethereum: selected };
  const app = await standalone(page, 'keplr');
  const input = app.els.veiledWithdrawRecipient;
  let current = address;
  selected.request = async payload => ['eth_accounts', 'eth_requestAccounts'].includes(payload.method)
    ? [current] : request(payload);
  await app.connectWallet('keplr');
  assert.equal(input.value, address);
  current = recipient;
  selected.emit('accountsChanged', [current]);
  await app.connectWallet('keplr');
  assert.equal(input.value, recipient);
  const manual = `0x${'56'.repeat(20)}`;
  input.value = manual;
  current = address;
  selected.emit('accountsChanged', [current]);
  await app.connectWallet('keplr');
  assert.equal(input.value, manual);
});

test('standalone MetaMask pins one announced provider and detaches all listeners across sessions', async () => {
  const selected = walletProvider(), replacement = walletProvider();
  const detail = { info: { rdns: 'io.metamask' }, provider: selected };
  const page = pageWith([detail]), app = await standalone(page);
  await Promise.all([app.connectWallet(), app.connectWallet()]);
  assert.equal(selected.calls.filter(method => method === 'eth_requestAccounts').length, 1);
  const staleEvent = selected.listeners('accountsChanged')[0];
  page.ethereum = detail.provider = replacement;
  page.dispatchEvent(new Event('keplr_keystorechange'));
  await app.requestEvmWallet({ method: 'eth_getBalance' });
  assert.equal(selected.calls.at(-1), 'eth_getBalance');
  assert.deepEqual(replacement.calls, []);
  selected.emit('accountsChanged', []);
  assert.deepEqual(selected.eventNames(), []);
  await app.connectWallet();
  staleEvent([]);
  assert.equal(app.evmProvider(), replacement);
  replacement.emit('disconnect');
  assert.deepEqual(replacement.eventNames(), []);
  await assert.rejects(app.requestEvmWallet({ method: 'eth_accounts' }), /MetaMask/);
});

test('standalone MetaMask discards a pending discovery after session invalidation', async () => {
  const selected = walletProvider();
  const app = await standalone(pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]));
  const pending = app.connectWallet();
  app.disconnectWallet();
  await assert.rejects(pending, /stale session/);
  assert.deepEqual(selected.calls, []);
  assert.deepEqual(selected.eventNames(), []);
});

test('standalone Keplr EVM pins the provider for Maroo setup, signing and sends until a wallet change', async () => {
  const signer = Wallet.createRandom();
  const account = signer.address.toLowerCase();
  const selected = walletProvider(), other = walletProvider();
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: other }]);
  page.keplr = { ethereum: selected };
  const request = selected.request;
  selected.request = async payload => {
    const result = await request(payload);
    if (['eth_accounts', 'eth_requestAccounts'].includes(payload.method)) return [account];
    if (payload.method === 'personal_sign') {
      const [message, from] = payload.params;
      assert.equal(from, account);
      return signer.signMessage(message.startsWith('0x') ? getBytes(message) : message);
    }
    return result;
  };
  const app = await standalone(page, 'keplr');
  await Promise.all([app.connectWallet('keplr'), app.connectWallet('keplr')]);
  assert.equal(selected.calls.filter(method => method === 'eth_requestAccounts').length, 1);
  assert.equal(app.state.activeWallet, 'keplr');
  assert.equal(app.currentWalletAccountForCopy(), account);
  assert.match(app.state.keplr.account, /^maroo1/);
  page.keplr.ethereum = other;
  await app.signSession();
  assert.equal(await app.setupKeplrPrivacy(), true);
  assert.match(app.state.keplr.shieldedAddress, /^clairs1/);
  assert.equal(selected.calls.filter(method => method === 'personal_sign').length, 2);
  const privacy = app.privacyRequest();
  assert.equal(privacy.walletType, 'evm');
  assert.equal(privacy.address, app.state.keplr.account);
  await privacy.evmWallet.sendTransaction({ to: recipient });
  assert.equal(selected.calls.at(-1), 'eth_sendTransaction');
  assert.deepEqual(other.calls, []);
  const staleEvent = selected.listeners('chainChanged')[0];
  page.dispatchEvent(new Event('keplr_keystorechange'));
  assert.equal(app.currentWalletAccountForCopy(), '');
  assert.equal(app.evmProvider(), undefined);
  assert.deepEqual(selected.eventNames(), []);
  await assert.rejects(privacy.evmWallet.getChainId(), /stale session/);
  await app.connectWallet('keplr');
  staleEvent('0x42');
  assert.equal(app.evmProvider(), other);
  other.emit('accountsChanged', []);
  assert.equal(app.evmProvider(), undefined);
});

test('standalone Keplr EVM refuses a missing or stale provider without switching to another wallet', async () => {
  const other = walletProvider();
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: other }]);
  const app = await standalone(page, 'keplr');
  await assert.rejects(app.connectWallet('keplr'), /Keplr EVM/);
  const selected = walletProvider();
  page.keplr = { ethereum: selected };
  const pending = app.connectWallet('keplr');
  page.dispatchEvent(new Event('keplr_keystorechange'));
  await assert.rejects(pending, /stale session/);
  assert.deepEqual(selected.calls, []);
  assert.deepEqual(other.calls, []);
});

test('standalone Cosmos Keplr uses the Cosmos account and signArbitrary without touching the EVM provider', async () => {
  const page = pageWith(), calls = [];
  const pubKey = getBytes(Wallet.createRandom().signingKey.compressedPublicKey);
  const bech32Address = cosmosAddressFromPubKey(Buffer.from(pubKey).toString('hex'));
  page.keplr = {
    ethereum: walletProvider(),
    experimentalSuggestChain: async info => calls.push(info.chainId),
    enable: async id => calls.push(id),
    getKey: async () => ({ bech32Address, pubKey }),
    signArbitrary: async (id, owner) => {
      calls.push([id, owner]);
      return { signature: Buffer.alloc(64, 1).toString('base64') };
    }
  };
  const app = await standalone(page, 'keplr', 'cosmos');
  await app.connectWallet('keplr');
  assert.equal(app.currentWalletAccountForCopy(), bech32Address);
  assert.equal(app.state.keplr.addressMatches, true);
  assert.equal(await app.setupKeplrPrivacy(), true);
  assert.equal(app.privacyRequest().evmWallet, undefined);
  assert.deepEqual(calls, ['test-1', 'test-1', ['test-1', bech32Address]]);
  assert.deepEqual(page.keplr.ethereum.calls, []);
});

test('a confirmed EVM balance uses the receipt block when latest still returns a pre-transaction balance', async () => {
  const selected = walletProvider(), original = selected.request, calls = [];
  const hash = `0x${'ab'.repeat(32)}`;
  let receipt = { transactionHash: hash, status: '0x1', blockNumber: '0x123', from: address };
  selected.request = async request => {
    calls.push(request);
    if (request.method === 'eth_getTransactionReceipt') return receipt;
    if (request.method === 'eth_getBalance') return request.params[1] === '0x123' ? '0x3e6' : '0x3e7';
    return original(request);
  };
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]);
  const actor = await createCustodyWallet(profile, page).connect();
  assert.equal(await readTransparentBalance(profile, actor, page), '999');
  calls.length = 0;
  assert.equal(await readTransparentBalance(profile, actor, page, { confirmedTransactionHash: hash }), '998');
  assert.deepEqual(calls, [
    { method: 'eth_getTransactionReceipt', params: [hash] },
    { method: 'eth_getBalance', params: [address, '0x123'] }
  ]);
  for (const invalid of [null, { ...receipt, transactionHash: `0x${'cd'.repeat(32)}` },
    { ...receipt, status: '0x0' }, { ...receipt, blockNumber: 'latest' }, { ...receipt, from: recipient }]) {
    receipt = invalid; calls.length = 0;
    await assert.rejects(readTransparentBalance(profile, actor, page, { confirmedTransactionHash: hash }), /confirmed transaction receipt/i);
    assert.equal(calls.some(call => call.method === 'eth_getBalance'), false, 'never fall back to an unanchored balance');
  }
});

test('MetaMask switches a known chain before considering registration and only adds an unknown chain', async () => {
  for (const [unknown, autoSwitch] of [[false, false], [true, false], [true, true]]) {
    const selected = walletProvider(), original = selected.request;
    let current = false, registered = !unknown;
    selected.request = async request => {
      const result = await original(request);
      if (request.method === 'eth_chainId') return current ? profile.evmChainId : '0x1';
      if (request.method === 'wallet_switchEthereumChain') {
        if (!registered) throw Object.assign(new Error('Unknown network'), { code: 4902 });
        current = true;
      }
      if (request.method === 'wallet_addEthereumChain') {
        registered = true;
        current = autoSwitch;
      }
      return result;
    };
    const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]);
    assert.equal((await createCustodyWallet(profile, page).connect()).address, address);
    const methods = selected.calls.filter(method => method.startsWith('wallet_'));
    const expected = ['wallet_switchEthereumChain'];
    if (unknown) expected.push('wallet_addEthereumChain');
    if (unknown && !autoSwitch) expected.push('wallet_switchEthereumChain');
    assert.deepEqual(methods, expected);
  }
});

test('missing or ambiguous MetaMask discovery never calls an unrelated wallet', async () => {
  for (const announcements of [[], [
    { info: { rdns: 'io.metamask' }, provider: walletProvider() },
    { info: { rdns: 'io.metamask' }, provider: walletProvider() }
  ]]) {
    const page = pageWith(announcements);
    await assert.rejects(createCustodyWallet(profile, page).connect(), /MetaMask/);
    for (const { provider } of announcements) assert.deepEqual(provider.calls, []);
  }
});

test('Keplr EVM pins the selected wallet for chain signing, public sends, receipts and account changes', async () => {
  const metaMask = walletProvider(), keplr = walletProvider();
  keplr.isKeplr = true;
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: metaMask }]);
  page.keplr = { ethereum: keplr };
  const hash = '0x' + 'ab'.repeat(32), request = keplr.request;
  keplr.request = async input => {
    const result = await request(input);
    return input.method === 'eth_getTransactionReceipt'
      ? { transactionHash: hash, status: '0x1', blockNumber: '0x2', from: address } : result;
  };
  const wallet = createCustodyWallet(profile, page);
  const actor = await wallet.connect('keplr');
  assert.ok(keplr.calls.includes('eth_requestAccounts'));
  page.keplr.ethereum = metaMask;
  assert.equal(await wallet.sendTransaction({ to: recipient, value: '0x1' }, actor), hash);
  assert.equal(await sendTransparent({ profile, actor, browser: page, recipient, amount: '1' }), hash);
  assert.equal(await readTransparentBalance(profile, actor, page, { confirmedTransactionHash: hash }), '7');
  assert.equal(keplr.calls.filter(method => method === 'eth_sendTransaction').length, 2);
  assert.ok(keplr.calls.includes('eth_getTransactionReceipt'));
  assert.equal(keplr.calls.some(method => /sign/i.test(method)), false);
  assert.deepEqual(metaMask.calls, []);
  let invalidations = 0;
  const stop = watchCustodyWallet(page, () => { invalidations++; }, profile.transport);
  metaMask.emit('accountsChanged'); keplr.emit('accountsChanged'); keplr.emit('chainChanged'); keplr.emit('disconnect');
  assert.equal(invalidations, 3);
  stop(); keplr.emit('accountsChanged'); keplr.emit('disconnect'); assert.equal(invalidations, 3);
  wallet.dispose();
  await assert.rejects(readTransparentBalance(profile, actor, page), /EVM/);
});

test('missing or rejected Keplr EVM never connects another wallet', async () => {
  const metaMask = walletProvider(), page = pageWith([{ info: { rdns: 'io.metamask' }, provider: metaMask }]);
  const wallet = createCustodyWallet(profile, page);
  await assert.rejects(wallet.connect('keplr'), /Keplr/);
  page.keplr = { ethereum: { request: async () => { throw new Error('Rejected'); } } };
  await assert.rejects(wallet.connect('keplr'), /Rejected/);
  await assert.rejects(wallet.connect('unknown'), /EVM/);
  await assert.rejects(readTransparentBalance(profile, { address }, page), /EVM/);
  assert.deepEqual(metaMask.calls, []);
});

test('a Keplr provider advertising MetaMask compatibility is never the default MetaMask wallet', async () => {
  const keplr = walletProvider();
  keplr.isKeplr = true;
  const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: keplr }]);
  page.keplr = { ethereum: keplr };
  page.ethereum = keplr;
  await assert.rejects(createCustodyWallet(profile, page).connect(), /MetaMask/);
  assert.deepEqual(keplr.calls, []);
});

test('a disposed Keplr EVM connection cannot switch a chain or replace a newer provider', async () => {
  const previous = walletProvider(), next = walletProvider();
  let finishRead;
  previous.request = ({ method }) => {
    previous.calls.push(method);
    if (method === 'eth_chainId') return new Promise(resolve => { finishRead = resolve; });
    throw new Error('Stale provider request');
  };
  const page = pageWith();
  page.keplr = { ethereum: previous };
  const oldWallet = createCustodyWallet(profile, page);
  const connecting = oldWallet.connect('keplr');
  await new Promise(resolve => setImmediate(resolve));
  oldWallet.dispose();
  page.keplr.ethereum = next;
  const wallet = createCustodyWallet(profile, page);
  const actor = await wallet.connect('keplr');
  finishRead('0x1');
  await assert.rejects(connecting, { name: 'AbortError' });
  assert.deepEqual(previous.calls, ['eth_chainId']);
  assert.equal(await readTransparentBalance(profile, actor, page), '7');
  wallet.dispose();
});
