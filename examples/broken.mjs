import parse from './streaming.mjs';

// Intentionally wrong. Each new decoder loses the preceding partial character.
// The framing is otherwise handled by exactly the same code as streaming.mjs.
export default function broken(chunks) {
  const corrupted = chunks.map(chunk => new TextDecoder().decode(chunk)).join('');
  return parse([new TextEncoder().encode(corrupted)]);
}
