import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, fixtures, replay } from 'sse-shatter';

const sizes = (input, plan) => replay(input, plan).map(chunk => chunk.length);

test('CRLF and UTF-8 split at byte offsets, including inside BOM and astral characters', () => {
  assert.deepEqual(sizes('a\r\nb\r\n', 'crlf'), [2, 3, 1]);
  assert.deepEqual(sizes('\ufeffç读🚀', 'utf8'), [1, 1, 2, 2, 1, 2, 1, 1, 1]);
  assert.deepEqual(sizes('🧩', 'split:1'), [1, 3]);
  assert.deepEqual(sizes('🧩', 'prefix:2'), [2]);
  assert.deepEqual(sizes('🧩', 'prefix:0'), []);
});

test('seed sequence stays stable between versions', () => {
  assert.deepEqual(sizes(fixture(), 'seed:42'), [9, 3, 19, 8, 13, 1, 15, 4, 28, 32, 8]);
});

test('every generated partition preserves bytes and contains no empty chunk', () => {
  for (const name of fixtures) {
    const src = Buffer.from(fixture(name));
    const plans = ['whole', 'byte', 'utf8', 'crlf', 'seed:4294967295'];
    for (let n = 0; n < 64; n++) plans.push('seed:' + n);
    for (let i = 1; i < src.length; i++) plans.push('split:' + i);
    for (const plan of plans) {
      const chunks = replay(src, plan);
      assert.ok(chunks.every(b => b.length));
      assert.deepEqual(Buffer.concat(chunks), src, name + ' ' + plan);
    }
  }
});

test('returned chunks have their own backing stores', () => {
  const input = Buffer.from('hello');
  const [a, b] = replay(input, 'split:2');
  assert.notEqual(a.buffer, b.buffer);
  a.fill(0);
  assert.equal(input.toString(), 'hello');
});

test('empty input never yields phantom chunks', () => {
  for (const plan of ['whole', 'byte', 'crlf', 'utf8', 'seed:0']) {
    assert.deepEqual(replay('', plan), []);
  }
});

test('rejects out of bounds and non-canonical plans', () => {
  for (const plan of ['split:0', 'split:2', 'seed:4294967296', 'seed:01', 'prefix:2', 'prefix:-1', 'foo']) {
    assert.throws(() => replay('hi', plan), RangeError);
  }
  assert.throws(() => replay('hi', 1), TypeError);
});
