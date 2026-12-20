// Optional adapter for eventsource-parser 4.1.3 (Node 22.12+).
// Run from the checkout with --events to check metadata as well as text.
import { createParser } from 'eventsource-parser';

export default function parse(chunks) {
  let id = '';
  const events = [];
  const reader = new TextDecoder();
  const parser = createParser({
    // An ID-only block also changes the last event ID. It persists across
    // blocks until a new value, including the empty string, replaces it.
    onId(value) {
      id = value;
    },
    onEvent({ event, data }) {
      events.push({ id, event: event || 'message', data });
    }
  });

  for (const chunk of chunks) {
    parser.feed(reader.decode(chunk, { stream: true }));
  }
  parser.feed(reader.decode());
  parser.reset({ consume: true });
  return events;
}
