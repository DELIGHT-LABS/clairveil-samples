import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import * as buildTools from '../tools/build-dapp.mjs';

test('local startup uses the explicitly saved host and refuses changed or missing selected evidence', async t => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'sample-custody-host-selection-'));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const custodyDirectory = path.join(temporary, 'custody');
  const selectionFile = path.join(temporary, 'audit-host.json');
  const oldDirectory = path.join(custodyDirectory, '.spike-build/audit-field-host');
  const selectedDirectory = path.join(custodyDirectory, '.spike-build/verified-host');
  const oldEvidence = { candidate: 'audit-field-host-v2', sdk: { integrity: 'old-sdk' } };
  const selectedEvidence = { candidate: 'audit-field-host-v2', sdk: { integrity: 'current-sdk' } };
  const bytes = Buffer.from(JSON.stringify(selectedEvidence));
  await mkdir(oldDirectory, { recursive: true });
  await mkdir(selectedDirectory, { recursive: true });
  await writeFile(path.join(oldDirectory, 'build-evidence.json'), JSON.stringify(oldEvidence));
  await writeFile(path.join(selectedDirectory, 'build-evidence.json'), bytes);
  const selection = { version: 1, directory: '.spike-build/verified-host', buildSha256: createHash('sha256').update(bytes).digest('hex') };
  await writeFile(selectionFile, JSON.stringify(selection));
  const read = (environment = {}) => buildTools.readAuditHostEvidence({ custodyDirectory, selectionFile, environment });

  const selected = await read();
  assert.equal(selected.source, selectedDirectory);
  assert.deepEqual(selected.evidence, selectedEvidence);
  assert.equal(selected.selectionFile, selectionFile);

  const overridden = await read({ CLAIRVEIL_AUDIT_HOST_DIR: oldDirectory });
  assert.equal(overridden.source, oldDirectory);
  assert.deepEqual(overridden.evidence, oldEvidence);
  assert.equal(overridden.selectionFile, undefined);

  await writeFile(path.join(selectedDirectory, 'build-evidence.json'), JSON.stringify(oldEvidence));
  await assert.rejects(read(), /CUSTODY_HOST_SELECTION_CHANGED/);
  await rm(path.join(selectedDirectory, 'build-evidence.json'));
  await assert.rejects(read(), { code: 'ENOENT' });

  await writeFile(selectionFile, JSON.stringify({ ...selection, buildSha256: '' }));
  await assert.rejects(read(), /CUSTODY_HOST_SELECTION_INVALID/);
  await writeFile(selectionFile, '{');
  await assert.rejects(read(), /CUSTODY_HOST_SELECTION_INVALID/);

  await rm(selectionFile);
  const fallback = await read();
  assert.equal(fallback.source, oldDirectory);
  assert.deepEqual(fallback.evidence, oldEvidence);
});

test('CI builds the pinned public SDK without a custody checkout; local execution still requires its host', async t => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'sample-custody-build-'));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const root = fileURLToPath(new URL('../', import.meta.url));
  const script = `import { buildDapp } from './tools/build-dapp.mjs'; await buildDapp({ outputDirectory: process.argv[1], localHost: process.argv[2] === 'local' });`;
  const run = (output, mode) => promisify(execFile)(process.execPath, ['--input-type=module', '-e', script, output, mode], {
    cwd: root, env: { ...process.env, CLAIRVEIL_CUSTODY_DIR: path.join(temporary, 'absent-custody') }
  });
  const output = path.join(temporary, 'web');
  await run(output, 'ci');
  assert((await stat(path.join(output, 'app.bundle.js'))).size > 0);
  assert.deepEqual(await readFile(path.join(output, 'app.bundle.js')), await readFile(path.join(root, 'public/app.bundle.js')));
  await assert.rejects(stat(path.join(output, 'custody-profiles.json')), { code: 'ENOENT' });
  await assert.rejects(run(path.join(temporary, 'local-web'), 'local'), /build-evidence.json/);
});
