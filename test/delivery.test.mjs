import assert from 'node:assert/strict';
import test from 'node:test';
import { reference } from 'sse-shatter';
import { probeDelivery } from '../examples/delivery.mjs';

// Tiny fixture only. Re-read each prefix to isolate delivery from parsing.
async function incremental({ stream, onChunk }) {
  let prefix = '';
  let sent = 0;
  for await (const chunk of stream) {
    prefix += new TextDecoder().decode(chunk);
    const complete = reference(prefix);
    while (sent < complete.length) onChunk(JSON.parse(complete[sent++].data));
  }
}

test('both events arrive before the next read, including a split CRLF', async () => {
  assert.deepEqual(await probeDelivery(incremental), {
    ok: true, beforePull: [0, 1, 2], received: 2,
  });
});

test('buffering until EOF preserves the values but fails delivery order', async () => {
  const result = await probeDelivery(async ({ stream, onChunk }) => {
    const text = await new Response(stream).text();
    for (const event of reference(text)) onChunk(JSON.parse(event.data));
  });
  assert.deepEqual(result, {
    ok: false, reason: 'delivery-order', beforePull: [0, 0, 0], received: 2,
  });
});

test('matching counts cannot hide duplicate values or disclose reader output', async () => {
  const result = await probeDelivery(({ stream, onChunk }) =>
    incremental({ stream, onChunk: () => onChunk({ n: 1, text: 'private' }) }));
  assert.deepEqual(result, {
    ok: false, reason: 'wrong-events', beforePull: [0, 1, 2], received: 2,
  });
  assert.deepEqual(await probeDelivery(() => { throw new Error('private'); }), {
    ok: false, reason: 'reader-threw', beforePull: [], received: 0,
  });
});
