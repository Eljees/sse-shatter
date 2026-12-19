import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, reference } from 'sse-shatter';

test('joins data across mixed separators and inherits IDs', () => {
  assert.deepEqual(reference(fixture('edges')), [
    { data: '\n second', event: 'message', id: '5' },
    { data: 'a:b', event: 'custom', id: '5' },
    { data: '', event: 'message', id: '' },
  ]);
});

test('strips only the first BOM, ignores fields literally and resets event type', () => {
  const input = '\uFEFFdata: one\nevent: action\n\n\uFEFFdata: skip\nData: ignored\n\n' +
    'event: abandoned\n: ping\nretry: 10\n\ndata:\t two  \n\n';
  assert.deepEqual(reference(input), [
    { data: 'one', event: 'action', id: '' },
    { data: '\t two  ', event: 'message', id: '' },
  ]);
});

test('honors CR, LF and CRLF including EOF after a final CR', () => {
  for (const eol of ['\r', '\n', '\r\n']) {
    assert.deepEqual(reference('data: hi' + eol + eol), [
      { data: 'hi', event: 'message', id: '' },
    ]);
    assert.deepEqual(reference('data: hi' + eol), []);
  }
});

test('discards a partial event, even when its final line contains valid JSON', () => {
  for (const input of ['', 'data: true', 'data: true\n', 'data: true\r\n: keepalive\n']) {
    assert.deepEqual(reference(input), []);
  }
  assert.deepEqual(reference(fixture('cutoff')).map(e => e.data), ['{"ok":true}']);
});

test('uses UTF-8 replacement semantics for malformed bytes', () => {
  const input = Buffer.concat([Buffer.from('data:'), Buffer.of(0xff), Buffer.from('\n\n')]);
  assert.equal(reference(input)[0].data, '\ufffd');
});

test('SSE boundaries are independent of JSON validity', () => {
  const [first, done] = reference(fixture('malformed'));
  assert.throws(() => JSON.parse(first.data), SyntaxError);
  assert.equal(done.data, '[DONE]');
  const delta = reference(fixture())[1].data;
  assert.equal(delta, '{"text":\n"fim"}');
  assert.equal(JSON.parse(delta).text, 'fim');
});

test('partial tool arguments concatenate at the application layer', () => {
  const fragments = reference(fixture('tool')).slice(0, 2).map(e => JSON.parse(e.data).partial_json);
  assert.deepEqual(JSON.parse(fragments.join('')), { city: 'São Paulo' });
});

test('rejects too much input, unknown fixtures and non-text values', () => {
  assert.throws(() => reference('😅'.repeat(16385)), RangeError);
  assert.equal(reference('a'.repeat(65536)).length, 0);
  assert.throws(() => reference(new Uint8Array(65537)), RangeError);
  assert.throws(() => reference({}), TypeError);
  assert.throws(() => fixture('__proto__'), RangeError);
});
