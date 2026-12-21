// Does a sequential reader deliver each event before requesting more bytes?
// No timers or network. This contract does not apply to prefetching readers.
import { replay } from 'sse-shatter';

const first = 'data: {"n":1}\r\r';
const wire = first + '\ndata: {"n":2}\r\n\r\n';

export async function probeDelivery(read) {
  if (typeof read !== 'function') throw new TypeError('Expected a stream reader');
  // ASCII wire. The first CR ends the field, the second ends the event.
  // The LF on the next read belongs to that second CR.
  const chunks = replay(wire, 'split:' + first.length);
  const beforePull = [];
  let received = 0;
  let ordered = true;
  const stream = new ReadableStream({
    pull(controller) {
      beforePull.push(received);
      if (chunks.length) controller.enqueue(chunks.shift());
      else controller.close();
    },
  }, { highWaterMark: 0 });

  try {
    await read({ stream, onChunk(event) {
      received++;
      if (event?.n !== received) ordered = false;
    } });
  } catch {
    return { ok: false, reason: 'reader-threw', beforePull, received };
  }
  if (received !== 2 || !ordered) {
    return { ok: false, reason: 'wrong-events', beforePull, received };
  }
  if (beforePull.length !== 3 || beforePull.some((n, i) => n !== i)) {
    return { ok: false, reason: 'delivery-order', beforePull, received };
  }
  return { ok: true, beforePull, received };
}
