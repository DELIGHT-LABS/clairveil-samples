import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createRelayAccountSubmissionSerializer, trackedEvmSubmissionOutcome } from '../server-relay-submission.js';
import { faucetMatchesProfile, faucetAmount, requestSampleFaucet } from '../public/sample-faucet.js';

const profile = { transport: 'cosmos', chainId: 'synthetic-1', denom: 'uclair' };
const configuration = { ...profile, coinDecimals: 18, serverFeatures: { faucet: true } };
const actor = { address: 'clair1synthetic' };
function browserLocation(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { value: { href: 'http://127.0.0.1:4320/' }, configurable: true });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'location', original); else delete globalThis.location; });
}
function response(url, value, status = 200) {
  const result = new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
  Object.defineProperty(result, 'url', { value: url }); return result;
}

// Run the real route and signer queue against a synthetic wallet and disposable CLI processes.
const server = await readFile(new URL('../server.js', import.meta.url), 'utf8');
function faucetRoute(transport, overrides) {
  const section = (start, end) => server.slice(server.indexOf(start), server.indexOf(end, server.indexOf(start)));
  const handle = vm.runInNewContext([
    section('function isEvmTransport(', 'function buildKeplrChainInfo('),
    section('function httpError(', 'function readBody('),
    section('function validateAccount(', 'function evmDefaultSigner('),
    section('function validateTxHashHex(', 'async function runAuditorMaterial('),
    section('function localSignerSubmissionEvidence(', 'async function queryBalances('),
    section('async function sendEvmFaucet(', 'function configuredBrowserHostname('),
    'handleApi'
  ].join('\n'), {
    config: { transport, accountPrefix: 'clair', denom: 'uclair' },
    assertLocalTestBackendAllowed() {}, assertSignerMutationAllowed() {},
    readBody: req => req.body, sendJson: (res, status, body) => Object.assign(res, { status, body }),
    cosmosAccountNames: new Set(['alice']), evmDefaultSignerAccounts: [{ name: 'dev0' }, { name: 'dev1' }],
    relayAccountSubmissionSerializer: createRelayAccountSubmissionSerializer(),
    ClairveilError: class extends Error {}, ClairveilErrorCode: { INVALID_ARGUMENT: 'INVALID_ARGUMENT' },
    process: { env: {} }, readEnvFile: async () => ({}), coreRoot: '/synthetic',
    queryBalances: async () => ({}), queryEvmNativeBalance: async () => ({}),
    isEvmAddress: value => /^0x[0-9a-f]{40}$/.test(value), JsonRpcProvider: class {}, trackedEvmSubmissionOutcome,
    ...overrides
  });
  return async (url, options) => {
    const res = {};
    await handle({ method: 'POST', body: JSON.parse(options.body) }, res, { pathname: '/api/faucet' });
    return response(url, res.body, res.status);
  };
}

test('EVM faucet defaults to dev0 and returns a wallet-compatible transaction hash', async t => {
  browserLocation(t);
  const evm = { ...profile, transport: 'evm', evmChainId: '0x32f' };
  const hash = '0x' + 'ab'.repeat(32), signers = [];
  const fetchImpl = faucetRoute('evm', {
    evmWalletForLocalSigner: name => ({ connect: () => ({ sendTransaction: async () => { signers.push(name); return { hash }; } }) }),
    evmJsonRpc: async (method, [transactionHash]) => ({ transactionHash, status: '0x1' })
  });
  const result = await requestSampleFaucet({ configuration: { ...configuration, ...evm }, profile: evm, amount: '1',
    actor: { address: '0x' + '12'.repeat(20) }, beforeDispatch() {}, fetchImpl });
  assert.deepEqual(signers, ['dev0']);
  assert.equal(result.hash, hash);
  assert.equal(result.confirmed, true);
});

test('a missing Cosmos faucet executable releases both the account and client, a started CLI stays fenced', async t => {
  browserLocation(t);
  const signers = [];
  const fetchImpl = faucetRoute('cosmos', {
    spawn: (_, args) => {
      signers.push(args[3]);
      return signers.length === 1 ? spawn(join(tmpdir(), randomUUID())) : spawn(process.execPath, ['-e', 'process.exit(1)']);
    }
  });
  const submit = () => requestSampleFaucet({ configuration, profile, amount: '1',
    actor: { address: 'clair1' + 'a'.repeat(32) }, beforeDispatch() {}, fetchImpl });
  await assert.rejects(submit(), error => error.faucetNotStarted === true);
  await assert.rejects(submit(), error => !error.faucetNotStarted && /exited with code 1/.test(error.responseBody.error));
  await assert.rejects(submit(), error => !error.faucetNotStarted && /unresolved/.test(error.responseBody.error));
  assert.deepEqual(signers, ['alice', 'alice']);
});

test('ambiguous errors never qualify as a pre-launch faucet failure', async t => {
  browserLocation(t);
  const failure = { code: 'FAUCET_CLI_NOT_STARTED', error: 'unable to start CLI' };
  for (const [status, body] of [[400, { error: 'ENOENT' }], [500, failure], [400, { ...failure, txHash: 'a'.repeat(64) }],
    [400, { ...failure, rpcInvoked: true }]]) {
    await assert.rejects(requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => response(url, body, status) }), error => !error.faucetNotStarted && !error.faucetRejected);
  }
});

test('faucet decimal inputs retain exact base units and reject excess precision', () => {
  assert.equal(faucetAmount('0.000000000000001', 18, 'uclair'), '1000uclair');
  assert.equal(faucetAmount('9.007199254740993001', 18, 'uclair'), '9007199254740993001uclair');
  for (const value of ['0', '-1', '1e3', '01', '1.0000000000000000001']) assert.throws(() => faucetAmount(value, 18, 'uclair'));
  assert.equal(faucetMatchesProfile(configuration, profile), true);
  for (const other of [{ ...configuration, chainId: 'other' }, { ...configuration, denom: 'other' }, { ...configuration, coinDecimals: 19 }, { ...configuration, serverFeatures: {} }]) {
    assert.equal(faucetMatchesProfile(other, profile), false);
  }
  const evm = { transport: 'evm', chainId: 'synthetic-2', evmChainId: '0x32f', denom: 'aokrw' };
  assert.equal(faucetMatchesProfile({ ...configuration, ...evm, evmChainId: '815' }, evm), true);
  assert.equal(faucetMatchesProfile({ ...configuration, ...evm, evmChainId: {} }, evm), false);
});

test('faucet sends one bounded same-origin request to the connected ordinary account', async t => {
  browserLocation(t); const calls = []; let attempted = false;
  const hash = 'a'.repeat(64);
  const result = await requestSampleFaucet({ configuration, profile, actor, amount: '0.000000000000001', beforeDispatch: () => { attempted = true; },
    fetchImpl: async (url, options) => {
      assert.equal(attempted, true); calls.push({ url, options });
      return response(url, { broadcast: { txhash: hash }, tx: { txhash: hash, code: 0, height: '8' },
        included: true, unknown: false, failed: false, recipient: actor.address, amount: { funded: '1000uclair' } });
    } });
  assert.deepEqual(result, { hash, amount: '1000uclair', confirmed: true });
  assert.equal(calls.length, 1); assert.equal(calls[0].url, 'http://127.0.0.1:4320/api/faucet');
  assert.deepEqual(JSON.parse(calls[0].options.body), { recipient: actor.address, amount: '1000uclair' });
  assert.equal(calls[0].options.method, 'POST'); assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.redirect, 'error');
});

test('faucet input errors stop before dispatch; lost or mismatched responses never retry', async t => {
  browserLocation(t); let attempts = 0, requests = 0;
  const args = { configuration, profile, actor, amount: '1', beforeDispatch: () => { attempts++; }, fetchImpl: async () => { requests++; throw new Error('lost reply'); } };
  await assert.rejects(requestSampleFaucet({ ...args, amount: '1e3' }));
  await assert.rejects(requestSampleFaucet({ ...args, configuration: { ...configuration, chainId: 'wrong' } }));
  assert.equal(attempts, 0); assert.equal(requests, 0);
  await assert.rejects(requestSampleFaucet(args), /lost reply/);
  assert.equal(attempts, 1); assert.equal(requests, 1);
  await assert.rejects(requestSampleFaucet({ ...args, fetchImpl: async url => response(url, {
    recipient: 'other-recipient', amount: { funded: '1000000000000000000uclair' }, broadcast: { txhash: 'a'.repeat(64) }
  }) }), /does not match/);
});

test('a faucet inclusion flag with missing or failed chain evidence remains unconfirmed', async t => {
  browserLocation(t);
  for (const tx of [undefined, { txhash: 'a'.repeat(64), height: '8', code: null }, { txhash: 'a'.repeat(64), height: '8', code: 1 }, { txhash: 'b'.repeat(64), height: '8', code: 0 }]) {
    const result = await requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => response(url, { recipient: actor.address, amount: { funded: '1000000000000000000uclair' },
        broadcast: { txhash: 'a'.repeat(64) }, included: true, unknown: false, failed: false, tx }) });
    assert.equal(result.confirmed, false);
  }
});

test('faucet funds and fee rejection exposes a validated hash and permits explicit retry', async t => {
  browserLocation(t);
  for (const txCode of [5, 13]) {
    let requests = 0;
    await assert.rejects(requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => {
        requests++;
        return response(url, { checkTxRejected: true, rpcInvoked: true, txCode, txCodespace: 'sdk', txHeight: '0', txHash: 'A'.repeat(64) }, 400);
      } }), error => error.faucetRejected === true && error.hash === 'a'.repeat(64) && error.amount === '1000000000000000000uclair');
    assert.equal(requests, 1, 'never retries automatically');
  }
});

test('ambiguous faucet CheckTx errors retain their hash without permitting another request', async t => {
  browserLocation(t);
  for (const change of [{ txCode: 19 }, { txCode: 32 }, { txCode: 99 }, { txCodespace: 'other' }, { txCodespace: undefined }, { txHeight: '8' }, { txHeight: undefined }]) {
    await assert.rejects(requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => response(url, { checkTxRejected: true, rpcInvoked: true, txCode: 5, txCodespace: 'sdk', txHeight: '0', txHash: 'A'.repeat(64), ...change }, 400)
    }), error => error.faucetRejected === false && error.hash === 'a'.repeat(64));
  }
});

test('untrusted or incomplete faucet error bodies never release the pending request', async t => {
  browserLocation(t);
  const evidence = { checkTxRejected: true, rpcInvoked: true, txCode: 5, txCodespace: 'sdk', txHeight: '0', txHash: 'a'.repeat(64) };
  for (const change of [{ checkTxRejected: 'true' }, { rpcInvoked: false }, { txCode: '5' }, { txCode: 0 }, { txHash: 'bad' }]) {
    await assert.rejects(requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => response(url, { ...evidence, ...change }, 400)
    }), error => error.faucetRejected !== true && error.hash === undefined);
  }
  for (const status of [403, 500, 503]) {
    await assert.rejects(requestSampleFaucet({ configuration, profile, actor, amount: '1', beforeDispatch() {},
      fetchImpl: async url => response(url, evidence, status)
    }), error => error.faucetRejected !== true && error.hash === undefined);
  }
});
