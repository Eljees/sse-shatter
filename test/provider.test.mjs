import assert from 'node:assert/strict';
import test from 'node:test';
import { probe } from '../examples/provider.mjs';

// Minimal readers for this fixture only. Each JSON object occupies one line.
function textFromLines(input) {
  let text = '';
  for (const line of input.split('\n')) {
    if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
    try {
      text += JSON.parse(line.slice(6)).choices[0].delta.content;
    } catch {
      // Model a provider that silently skips malformed JSON.
    }
  }
  return text;
}

test('a fresh response preserves both deltas at every byte boundary', async () => {
  let calls = 0;
  const result = await probe(async response => {
    calls++;
    assert.equal(response.headers.get('content-type'), 'text/event-stream');
    return textFromLines(await response.text());
  });
  assert.equal(calls, 135);
  assert.deepEqual(result, { ok: true, cuts: 134, failed: 0 });
});

test('parsing every read independently silently loses text', async () => {
  const result = await probe(async response => {
    let text = '';
    for await (const chunk of response.body) {
      text += textFromLines(new TextDecoder().decode(chunk));
    }
    return text;
  });
  assert.deepEqual(result, {
    ok: false, cuts: 134, failed: 115, first: 'split:1', reason: 'text-mismatch',
  });
});

test('a bad baseline stops the probe without printing text or errors', async () => {
  const wrong = await probe(() => 'unexpected output');
  assert.deepEqual(wrong, {
    ok: false, cuts: 0, failed: 0, first: 'whole', reason: 'text-mismatch',
  });
  const thrown = await probe(() => { throw new Error('private message'); });
  assert.deepEqual(thrown, { ...wrong, reason: 'reader-threw' });
});

test('a reader exception identifies the split and does not stop later checks', async () => {
  let calls = 0;
  const result = await probe(async response => {
    if (++calls === 111) throw new Error('private message');
    return textFromLines(await response.text());
  });
  assert.deepEqual(result, {
    ok: false, cuts: 134, failed: 1, first: 'split:110', reason: 'reader-threw',
  });
});
