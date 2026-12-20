import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, fixture, replay } from 'sse-shatter';
import web from '../examples/web.mjs';

const plan = 'prefix:117@split:52';
const input = fixture('delta');
const first = { id: '1', event: 'delta', data: '{"text":"ação 🧩 读"}' };
const cwd = fileURLToPath(new URL('../', import.meta.url));

function run(...args) {
  const result = spawnSync(process.execPath, ['bin/cli.js', ...args], {
    cwd, encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  if (result.error) throw result.error;
  return result;
}

test('dispatch the complete event once and drop the interrupted event', async () => {
  const chunks = replay(input, plan);
  assert.deepEqual(chunks.map(part => part.length), [52, 65]);
  assert.deepEqual(Buffer.concat(chunks), Buffer.from(input).subarray(0, 117));
  assert.deepEqual(await web(chunks), [first]);
  assert.deepEqual(await check(web, input, { only: plan, events: true }), { ok: true, checked: 1 });
});

test('a reader cannot drop the first event or flush a partial second one', async () => {
  for (const result of [[], [first, { data: 'private unfinished data' }]]) {
    assert.deepEqual(await check(() => result, input, { only: plan, events: true, isolate: true }), {
      ok: false, checked: 1, case: plan, chunks: 2, reason: 'count',
      index: Math.min(1, result.length), expected: 1, actual: result.length,
    });
  }
});

test('composed plans match a two-step replay across binary inputs', () => {
  const bytes = Uint8Array.of(0xff, 0, 0xe2, 0x80, 0x94, 13, 10, 10);
  for (let end = 2; end < bytes.length; end++) {
    for (let cut = 1; cut < end; cut++) {
      const chunks = replay(bytes, 'prefix:' + end + '@split:' + cut);
      assert.deepEqual(chunks, replay(bytes.slice(0, end), 'split:' + cut));
      assert.notEqual(chunks[0].buffer, chunks[1].buffer);
      assert.notEqual(chunks[0].buffer, bytes.buffer);
    }
  }
});

test('malformed or out-of-bounds combinations never call the adapter', async () => {
  let calls = 0;
  for (const only of ['prefix:0@split:1', 'prefix:1@split:1', 'prefix:117@split:0',
    'prefix:117@split:117', 'prefix:117@split:118', 'prefix:140@split:52',
    'prefix:141@split:52', 'prefix:0117@split:52', 'prefix:117@split:052',
    'prefix:117@split:-1', 'prefix:117@split:1@split:2', 'prefix:117@byte', plan + '\n']) {
    assert.throws(() => replay(input, only), RangeError, only);
    await assert.rejects(check(() => { calls++; }, input, { only }), RangeError);
  }
  assert.equal(calls, 0);
});

test('emit and check agree on the explicit prefix, including in CLI help', () => {
  const args = ['--fixture', 'delta', '--case', plan];
  const emitted = run('emit', ...args);
  assert.equal(emitted.status, 0);
  const doc = JSON.parse(emitted.stdout);
  assert.equal(doc.case, plan);
  assert.deepEqual(doc.chunks.map(b => Buffer.from(b, 'base64')), replay(input, plan).map(b => Buffer.from(b)));
  const checked = run('check', 'examples/web.mjs', ...args, '--events', '--json');
  assert.equal(checked.status, 0);
  assert.deepEqual(JSON.parse(checked.stdout), { ok: true, checked: 1 });
  assert.match(run('--help').stdout, /prefix:N@split:K/);
  assert.equal(run('emit', '--case', 'prefix:5@split:5').status, 2);
  assert.equal(run('check', 'examples/web.mjs', '--case', plan, '--all-cuts').status, 2);
});
