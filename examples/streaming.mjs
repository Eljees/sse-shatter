// A small independent, data-only adapter for the built-in fixtures.
// To test your own parser, replace the implementation of this function.
export default function parse(chunks) {
  // Keep U+FEFF visible to the parser. SSE strips only the first one.
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  let atStart = true;
  const results = [];
  let fields = [];
  let line = '';
  let previousCR = false;

  function accept(text) {
    for (const char of text) {
      if (atStart) {
        atStart = false;
        if (char === '\uFEFF') continue;
      }
      const skip = previousCR && char === '\n';
      previousCR = char === '\r';
      if (skip) continue;
      if (char !== '\r' && char !== '\n') {
        line += char;
        continue;
      }
      if (line === '') {
        if (fields.length) results.push(fields.join('\n'));
        fields = [];
      } else if (line === 'data' || line.startsWith('data:')) {
        fields.push(line.slice(5).replace(/^ /, ''));
      }
      line = '';
    }
  }

  for (const chunk of chunks) accept(decoder.decode(chunk, { stream: true }));
  accept(decoder.decode());
  return results;
}
