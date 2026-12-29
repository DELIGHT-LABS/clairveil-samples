import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import {
  assertCosmosCheckTxAccepted, confirmedCosmosTxCode, createRelayAccountSubmissionSerializer,
  createRelayWithdrawSubmissionGate, trackedCosmosSubmissionOutcome,
  trackedEvmSubmissionOutcome, waitForTrackedSubmissionOutcome
} from '../server-relay-submission.js';
import { hasFailedEvmReceiptStatus, hasSuccessfulEvmReceiptStatus } from '../public/transaction-status.js';

const source = await readFile(new URL('../server.js', import.meta.url), 'utf8');
const start = source.indexOf('async function localAccounts(');
const end = source.indexOf('\nfunction validateAccount(', start);
assert.ok(start > 0 && end > start);
async function accounts({ localTestMode = true, metadata = {}, transport = 'cosmos', keyring = 'test' } = {}) {
  const calls = [];
  const context = vm.createContext({ config: { localTestMode, home: '/synthetic-chain' },
    isEvmTransport: () => transport === 'evm', join: path.join,
    cosmosAccountNames: new Set(['alice', 'bob']),
    readTextIfExists: async name => metadata[name] || '',
    localSignerNames: () => new Set(['alice', 'bob']),
    localSignerKeyring: () => keyring, localSignerHome: () => '/synthetic-signer',
    runLocalSigner: async (args, options) => {
      calls.push({ args, options });
      return { json: [
        { name: 'alice', address: 'synthetic-alice', extra: 'not-for-the-page' },
        { name: 'bob', address: 'synthetic-bob' }, { name: 'unrelated', address: 'excluded' }
      ] };
    }
  });
  const result = await vm.runInContext(`${source.slice(start, end)}\nlocalAccounts()`, context);
  return { result: JSON.parse(JSON.stringify(result)), calls };
}

test('Cosmos test accounts remain discoverable without generated init-out files', async () => {
  const { result, calls } = await accounts();
  assert.deepEqual(result, [
    { name: 'alice', transparentAddress: 'synthetic-alice' },
    { name: 'bob', transparentAddress: 'synthetic-bob' }
  ]);
  assert.equal(calls.length, 1);
  assert.deepEqual(Array.from(calls[0].args), ['keys', 'list', '--keyring-backend', 'test', '--home', '/synthetic-signer', '--output', 'json']);
});

test('Cosmos init-out metadata belongs to the configured signer home and test keyring only', async () => {
  const metadata = {
    '/synthetic-chain/init-out/alice-address.txt': 'wrong-home',
    '/synthetic-signer/init-out/alice-address.txt': 'existing-alice'
  };
  const existing = await accounts({ metadata });
  assert.deepEqual(existing.result, [{ name: 'alice', transparentAddress: 'existing-alice' }]);
  assert.equal(existing.calls.length, 0);
  const custom = await accounts({ metadata, keyring: 'memory' });
  assert.equal(custom.result[0].transparentAddress, 'synthetic-alice');
  assert.deepEqual(Array.from(custom.calls[0].args), ['keys', 'list', '--keyring-backend', 'memory', '--home', '/synthetic-signer', '--output', 'json']);
  assert.equal((await accounts({ metadata, transport: 'evm' })).result.length, 2);
});

test('public mode does not inspect a local keyring', async () => {
  const { result, calls } = await accounts({ localTestMode: false });
  assert.deepEqual(result, []); assert.equal(calls.length, 0);
});

// Exercise local CLI routes without opening a keyring or broadcasting.
const evmHash = '0x' + 'ab'.repeat(32);
const cosmosHash = 'CD'.repeat(32);
function privacyRoutes(transport, accountPrefix, { hostHash = cosmosHash, observed = {}, uncertain = false, firstLaunch } = {}) {
  const from = transport === 'evm' ? 'dev0' : 'alice';
  const helpers = source.slice(source.indexOf('function isEvmTransport('), source.indexOf('function buildKeplrChainInfo('));
  const validateAccount = source.slice(source.indexOf('function validateAccount('), source.indexOf('async function ensureLocalSigners('));
  const runners = source.slice(source.indexOf('function extractLastJson('), source.indexOf('async function runAuditorMaterial('));
  const start = source.indexOf('    if (req.method === "POST" && url.pathname === "/api/faucet")');
  const routes = source.slice(start, source.indexOf('    sendJson(res, 404,', start));
  const calls = [];
  const capture = (runner, args) => {
    calls.push({ runner, args: Array.from(args) });
    if (firstLaunch && calls.length === 1) return firstLaunch();
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdin = { end() {} };
    queueMicrotask(() => {
      child.emit('spawn');
      if (uncertain && args[2] === 'deposit') {
        uncertain = false;
        child.stdout.emit('data', JSON.stringify({ state: 'broadcast_uncertain', ethereum_tx_hash: evmHash }));
        child.stderr.emit('data', 'broadcast uncertain');
        child.emit('close', 1);
        return;
      }
      child.stdout.emit('data', JSON.stringify({
        action: 'deposit', state: 'executed', complete: true, code: 0, txhash: hostHash, ethereum_tx_hash: evmHash
      }));
      child.emit('close', 0);
    });
    return child;
  };
  const context = vm.createContext({
    config: { transport, bin: 'cosmos', localTestMode: true, home: '/synthetic', rpc: 'tcp://localhost:26657',
      evmChainId: '0x32f', evmRpc: 'http://localhost:18545' },
    process: { env: { CLAIRVEIL_EVM_PRIVACY_ACCOUNT_PREFIX: accountPrefix,
      CLAIRVEIL_LOCAL_SIGNER_BIN: 'local', CLAIRVEIL_LOCAL_SIGNER_HOME: '/test-signer', CLAIRVEIL_LOCAL_SIGNER_KEYRING: 'memory' } },
    res: {}, assertLocalTestBackendAllowed() {}, assertLocalAdminAccessAllowed() {}, assertSignerMutationAllowed() {},
    cosmosAccountNames: new Set(['alice']), evmDefaultSignerAccounts: [{ name: 'dev0' }],
    sendJson: (_, status, body) => { observed.response = body; },
    readBody: async req => req.body ?? { from, amount: '1uclair' }, validateCoin: value => value,
    normalizeFaucetAmount: funded => ({ funded }), validateClairAddress: value => value, queryBalances: async () => ({}),
    localAccounts: async () => [{ name: 'relayer', transparentAddress: 'clair1synthetic' }],
    latestChainNowUnix: async () => 100, relayWithdrawSubmissionGate: createRelayWithdrawSubmissionGate(),
    clairveil: { checkNullifiers: async values => new Map(values.map(value => [value, false])), buildRelayWithdrawMessageFromPayload() {} },
    join: path.join, tmpdir, mkdtemp: async () => '/synthetic', writeFile: async () => {}, rm: async () => {}, jsonReplacer: undefined,
    relayAccountSubmissionSerializer: createRelayAccountSubmissionSerializer(),
    assertCosmosCheckTxAccepted, confirmedCosmosTxCode, trackedCosmosSubmissionOutcome,
    waitForTrackedSubmissionOutcome(options) {
      observed.evidence = options.evidence;
      return waitForTrackedSubmissionOutcome({ ...options, markSubmissionOutcomeUnknown(evidence) {
        observed.unknown = evidence;
        options.markSubmissionOutcomeUnknown(evidence);
      } });
    },
    waitForTx: async hash => { observed.queried = hash; return { code: 0 }; },
    evmJsonRpc: async (method, [hash]) => {
      assert.equal(method, 'eth_getTransactionReceipt');
      observed.queried = hash;
      return observed.receipt;
    },
    setTimeout: callback => callback(), trackedEvmSubmissionOutcome, hasFailedEvmReceiptStatus, hasSuccessfulEvmReceiptStatus,
    spawn: capture, coreRoot: '/synthetic', readEnvFile: async () => ({})
  });
  const evidence = source.slice(source.indexOf('function localSignerSubmissionEvidence('), source.indexOf('async function queryBalances('));
  const wait = source.slice(source.indexOf('async function waitForEvmReceipt('), source.indexOf('async function handleApi('));
  const validate = source.slice(source.indexOf('function validateTxHashHex('), source.indexOf('function parseCoin('));
  const handle = vm.runInContext(`${helpers}\n${validateAccount}\n${validate}\n${runners}\n${evidence}\n${wait}\n(async (req, url) => { ${routes} })`, context);
  const deposit = async receipt => {
    observed.receipt = receipt;
    await handle({ method: 'POST' }, { pathname: '/api/deposit' });
    return observed.response;
  };
  return { calls, from, handle, deposit };
}

for (const [transport, pathname] of [
  ['evm', '/api/deposit'], ['cosmos', '/api/deposit'], ['cosmos', '/api/faucet'], ['cosmos', '/api/relayer/withdraw']
]) {
  function scenario(firstLaunch) {
    const { calls, handle, deposit } = privacyRoutes(transport, 'maroo', { firstLaunch });
    const body = { recipient: 'clair1recipient', amount: '1uclair',
      payload: { payload_hash: 'ab'.repeat(32), nullifier_hex: 'cd'.repeat(32) } };
    const submit = () => pathname === '/api/deposit'
      ? deposit({ transactionHash: evmHash, status: '0x1' })
      : handle({ method: 'POST', body }, { pathname });
    return { calls, submit };
  }

  test(`${transport} ${pathname} permits retry when the CLI executable or working directory is missing`, async () => {
    const missing = path.join(tmpdir(), randomUUID());
    for (const launch of [() => spawn(missing), () => spawn(process.execPath, ['-e', ''], { cwd: missing })]) {
      const { calls, submit } = scenario(launch);
      await assert.rejects(submit(), { code: 'ENOENT' });
      assert.equal(calls.length, 1);
      await submit();
      assert.equal(calls.length, 2);
    }
  });

  test(`${transport} ${pathname} prevents retry after the CLI starts without a conclusive result`, async () => {
    for (const script of ['process.exit(1)', 'process.stdout.write("incomplete")']) {
      const { calls, submit } = scenario(() => spawn(process.execPath, ['-e', script]));
      await assert.rejects(submit(), /exited with code 1|did not return JSON/);
      await assert.rejects(submit(), { code: 'SIGNER_ACCOUNT_SUBMISSION_UNKNOWN' });
      assert.equal(calls.length, 1);
    }
  });
}

async function privacyCommands(transport, accountPrefix, { receipt = { transactionHash: evmHash, status: '0x1' }, ...options } = {}) {
  const { calls, from, handle, deposit } = privacyRoutes(transport, accountPrefix, options);
  for (const path of ['show-address', 'notes']) await handle({ method: 'GET' }, { pathname: `/api/wallet/${from}/${path}` });
  await deposit(receipt);
  return calls;
}

test('local Maroo reads and deposits always use personal-sign-v1 with the same signer', async () => {
  for (const prefix of ['maroo', 'MAROO']) {
    const calls = await privacyCommands('evm', prefix);
    assert.deepEqual(calls.map(({args}) => args[2]), ['show-address', 'list-notes', 'deposit']);
    const deposit = calls[2].args;
    assert.equal(deposit[deposit.indexOf('--evm-rpc') + 1], 'http://localhost:18545');
    assert.equal(deposit[deposit.indexOf('--evm-chain-id') + 1], '815');
    for (const {args, runner} of calls) {
      assert.equal(runner, 'local');
      assert.equal(args[args.indexOf('--keyring-backend') + 1], 'memory');
      assert.equal(args[args.indexOf('--home') + 1], '/test-signer');
      assert.equal(args.filter(arg => arg === '--privacy-derivation').length, 1);
      assert.equal(args[args.indexOf('--privacy-derivation') + 1], 'personal-sign-v1');
    }
  }
});

test('Maroo deposits track the Ethereum hash even if the Cosmos hash is missing or the receipt is delayed', async () => {
  for (const [hostHash, receipt] of [[cosmosHash, { transactionHash: evmHash, status: '0x1' }], ['', null]]) {
    const observed = {};
    await privacyCommands('evm', 'maroo', { hostHash, receipt, observed });
    const expected = evmHash.slice(2).toUpperCase();
    assert.equal(observed.queried, evmHash);
    assert.equal(observed.evidence.txHash, expected);
    assert.equal(observed.response.broadcast.txhash, hostHash);
    assert.equal(observed.response.pending, !receipt);
    if (!receipt) assert.equal(observed.unknown.txHash, expected);
  }
});

test('Maroo deposits reject missing or unrelated receipt hashes before reporting success', async () => {
  for (const transactionHash of [undefined, '0x' + 'cd'.repeat(32)]) {
    const { calls, deposit } = privacyRoutes('evm', 'maroo');
    const receipt = { transactionHash, status: '0x1' };
    await assert.rejects(deposit(receipt), /receipt transaction hash/i);
    await assert.rejects(deposit(receipt), { code: 'SIGNER_ACCOUNT_SUBMISSION_UNKNOWN' });
    assert.equal(calls.length, 1);
  }
});

test('only the submitted Ethereum hash and a final status release an uncertain Maroo signer', async () => {
  for (const status of ['0x1', '0x0']) {
    const observed = {};
    const { calls, deposit } = privacyRoutes('evm', 'maroo', { observed, uncertain: true });
    await assert.rejects(deposit(null), /broadcast uncertain/);
    for (const receipt of [
      null, { status }, { transactionHash: '0x' + 'cd'.repeat(32), status },
      { transactionHash: evmHash }, { transactionHash: evmHash, status: '0x2' }
    ]) {
      await assert.rejects(deposit(receipt), { code: 'SIGNER_ACCOUNT_SUBMISSION_UNKNOWN' });
      assert.equal(observed.queried, evmHash);
      assert.equal(calls.length, 1);
    }
    const response = await deposit({ transactionHash: evmHash.toUpperCase(), status });
    assert.equal(calls.length, 2);
    assert.equal(response.unknown, false);
    assert.equal(response.failed, status === '0x0');
  }
});

test('the local signer retains the Ethereum hash on a nonzero Maroo exit without reporting success', async () => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {
    child.stdout.emit('data', JSON.stringify({ state: 'broadcast_uncertain', ethereum_tx_hash: evmHash }));
    child.stderr.emit('data', 'broadcast uncertain');
    child.emit('close', 1);
  }};
  const runner = source.slice(source.indexOf('async function runLocalSigner('), source.indexOf('async function runAuditorMaterial('));
  const extract = source.slice(source.indexOf('function extractLastJson('), source.indexOf('async function runClairveild('));
  const run = vm.runInNewContext(`${extract}\n${runner}\nrunLocalSigner`, {
    spawn: () => child, readEnvFile: async () => ({}), process: { env: {} }, coreRoot: '/synthetic',
    localSignerBin: () => 'marood', isEvmTransport: () => true
  });
  let recorded;
  await assert.rejects(run([], { onFailureJson: data => { recorded = data.ethereum_tx_hash; } }), /broadcast uncertain/);
  assert.equal(recorded, evmHash);
});

test('Cosmos reads and deposits use the configured local signer and track only the Cosmos transaction', async () => {
  const observed = {};
  const calls = await privacyCommands('cosmos', 'maroo', { observed });
  assert.deepEqual(calls.map(({args}) => args[2]), ['show-address', 'list-notes', 'deposit']);
  for (const { args, runner } of calls) {
    assert.equal(runner, 'local');
    assert.equal(args[args.indexOf('--from') + 1], 'alice');
    assert.equal(args[args.indexOf('--keyring-backend') + 1], 'memory');
    assert.equal(args[args.indexOf('--home') + 1], '/test-signer');
    assert(!args.includes('--privacy-derivation'));
    assert(!args.includes('--evm-rpc'));
    assert(!args.includes('--evm-chain-id'));
  }
  assert.equal(observed.queried, cosmosHash);
  assert.equal(observed.evidence.txHash, cosmosHash);
  assert.equal(observed.response.broadcast.txhash, cosmosHash);
  assert.equal(observed.response.tx.code, 0);
  assert.equal(observed.response.pending, false);
});

test('non-Maroo EVM commands omit Maroo derivation flags', async () => {
  for (const prefix of [undefined, 'clair']) {
    const calls = await privacyCommands('evm', prefix);
    assert.equal(calls.length, 3);
    assert(!calls.flatMap(({args}) => args).includes('--privacy-derivation'));
  }
});
