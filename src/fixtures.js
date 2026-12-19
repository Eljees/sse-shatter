// Escapes preserve line endings across checkout settings. No recorded traffic.
const samples = new Map([
  ['delta', [
    ': keep-alive',
    'id: 1',
    'event: delta',
    'data: {"text":"ação 🧩 读"}',
    '',
    'id: 2',
    'event: delta',
    'data: {"text":',
    'data: "fim"}',
    '',
    'data: [DONE]',
    '',
    '',
  ].join('\r\n')],

  ['tool', [
    'event: content_block_delta',
    'data: ' + JSON.stringify({ type: 'input_json_delta', partial_json: '{"city":"São' }),
    '',
    'event: content_block_delta',
    'data: ' + JSON.stringify({ type: 'input_json_delta', partial_json: ' Paulo"}' }),
    '',
    'event: content_block_stop',
    'data: {}',
    '',
    '',
  ].join('\n')],

  ['edges', '\uFEFFid: 5\r\r: first\ndata:\r\ndata:  second\r\n\r\n' +
    'id: bad\0id\nevent: custom\ndata: a:b\n\nid\ndata\n\n' +
    'data: never committed\n'],

  ['cutoff', 'data: {"ok":true}\n\ndata: {"delta":"unfinished'],

  // Valid event framing with a deliberately invalid JSON payload.
  ['malformed', 'data: {"x":1}{"y":2}\n\ndata: [DONE]\n\n'],
]);

export const fixtures = Object.freeze([...samples.keys()]);

export function fixture(name = 'delta') {
  if (!samples.has(name)) throw new RangeError('Unknown fixture. Choose ' + fixtures.join(', '));
  return samples.get(name);
}
