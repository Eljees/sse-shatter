import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from 'sse-shatter';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const good = ['check', 'examples/streaming.mjs'];

function run(...args) {
  const result = spawnSync(process.execPath, ['bin/cli.js', ...args], {
    cwd, encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  if (result.error) throw result.error;
  return result;
}

test('prints usage and all-cuts JSON', () => {
  assert.match(run('--help').stdout, /--all-cuts/);
  const { status, stdout, stderr } = run(...good, '--json', '--all-cuts');
  assert.equal(status, 0, stderr);
  assert.deepEqual(JSON.parse(stdout), { ok: true, checked: 291 });
});

test('failure status and replay line point to the isolated split', () => {
  const broken = ['check', 'examples/broken.mjs'];
  const { status, stdout } = run(...broken, '--isolate');
  assert.equal(status, 1);
  assert.match(stdout, /--case split:52/);
  const replay = run(...broken, '--case', 'split:52', '--json');
  assert.equal(replay.status, 1);
  assert.equal(JSON.parse(replay.stdout).offset, 10);
  assert.doesNotMatch(replay.stdout, /ação/);
});

test('returns an adapter-shape failure when a data-only adapter is used for events', () => {
  const result = run(...good, '--events', '--json');
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).reason, 'adapter-shape');
});

test('emits a lossless cross-language reproducer', () => {
  const { status, stdout } = run('emit', '--fixture', 'tool', '--case', 'seed:1234');
  assert.equal(status, 0);
  const record = JSON.parse(stdout);
  assert.equal(record.case, 'seed:1234');
  const bytes = record.chunks.map(item => Buffer.from(item, 'base64'));
  assert.ok(bytes.length > 1);
  assert.deepEqual(Buffer.concat(bytes), Buffer.from(fixture('tool')));
});

test('accepts a local input and does not include payloads in reports', () => {
  const result = run(...good, '--file', 'test/input.sse', '--seed', '1', '--trials', '4');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'PASS 8 cases');
  const failed = run('check', 'examples/broken.mjs', '--file', 'test/input.sse');
  assert.equal(failed.status, 1);
  assert.doesNotMatch(failed.stdout, /example/);
});

test('rejects conflicts and bad input without logging paths or user arguments', () => {
  for (const args of [
    [], ['check'], ['check', 'unknown-example.mjs'], [...good, '--file', 'example.xyz'],
    [...good, '--fixture', 'edges', '--file', 'example.sse'],
    [...good, '--fixture', 'delta', '--fixture', 'example'],
    [...good, '--case', 'byte', '--all-cuts'], [...good, '--seed', '-1'],
    [...good, '--trials', '257'], [...good, '--case', 'split:0'],
    ['emit', '--seed', '1'], ['emit', '--case', 'byte', '--json'],
    [...good, '--unknown-example'],
  ]) {
    const { status, stderr, stdout } = run(...args);
    assert.equal(status, 2, JSON.stringify(args));
    assert.equal(stdout, '');
    assert.doesNotMatch(stderr, /example/);
    assert.match(stderr, /^sse-shatter:/);
  }
});
