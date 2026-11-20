import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { custodySdkAliases } from '../tools/custody-sdk.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(root, '.react-test-'));
after(() => rm(temporary, { recursive: true, force: true }));
const outfile = join(temporary, 'wallet.mjs');
await build({ stdin: { contents: `export { createCustodyWallet, watchCustodyWallet } from './public/custody-wallet.js'; export { readTransparentBalance, sendTransparent } from './public/sample-chain-actions.js';`, resolveDir: root },
  outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent', alias: await custodySdkAliases() });
const { createCustodyWallet, watchCustodyWallet, readTransparentBalance, sendTransparent } = await import(pathToFileURL(outfile));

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

test('legacy MetaMask discovery selects its provider from an injected providers list', async () => {
  const selected = walletProvider(), page = pageWith();
  page.ethereum.providers = [page.ethereum, selected];
  assert.equal((await createCustodyWallet(profile, page).connect()).address, address);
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
  for (const unknown of [false, true]) {
    const selected = walletProvider(), original = selected.request;
    let current = false, registered = !unknown;
    selected.request = async request => {
      const result = await original(request);
      if (request.method === 'eth_chainId') return current ? profile.evmChainId : '0x1';
      if (request.method === 'wallet_switchEthereumChain') {
        if (!registered) throw Object.assign(new Error('Unknown network'), { code: 4902 });
        current = true;
      }
      if (request.method === 'wallet_addEthereumChain') registered = true;
      return result;
    };
    const page = pageWith([{ info: { rdns: 'io.metamask' }, provider: selected }]);
    assert.equal((await createCustodyWallet(profile, page).connect()).address, address);
    const methods = selected.calls.filter(method => method.startsWith('wallet_'));
    assert.deepEqual(methods, unknown ? ['wallet_switchEthereumChain', 'wallet_addEthereumChain', 'wallet_switchEthereumChain'] : ['wallet_switchEthereumChain']);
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
