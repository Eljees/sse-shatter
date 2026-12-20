// A fetch-style adapter. Replace readEvents() with your application's reader.
// Uses Web Streams supplied by Node. No HTTP server or network is involved.
export default async function web(chunks) {
  const bytes = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return readEvents(new Response(bytes, {
    headers: { 'content-type': 'text/event-stream' },
  }));
}

async function readEvents(response) {
  const events = [];
  const decoder = new TextDecoderStream('utf-8', { ignoreBOM: true });
  const text = response.body.pipeThrough(decoder);
  let atStart = true;
  let pending = '';
  let skipLF = false;
  let id = '';
  let event = '';
  let data = [];
  for await (const part of text) {
    for (const char of part) {
      // Some chunks decode to an empty string before the first character.
      if (atStart) {
        atStart = false;
        if (char === '\uFEFF') continue;
      }
      if (skipLF) {
        skipLF = false;
        if (char === '\n') continue;
      }
      if (char !== '\r' && char !== '\n') {
        pending += char;
        continue;
      }
      skipLF = char === '\r';
      if (!pending) {
        if (data.length) events.push({ data: data.join('\n'), id, event: event || 'message' });
        event = '';
        data = [];
      } else {
        const [field, ...tail] = pending.split(':');
        const value = tail.join(':').replace(/^ /, '');
        if (field === 'id' && !value.includes('\0')) id = value;
        if (field === 'data') data.push(value);
        if (field === 'event') event = value;
        pending = '';
      }
    }
  }
  return events;
}
