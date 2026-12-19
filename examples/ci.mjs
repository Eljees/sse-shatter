import assert from 'node:assert/strict';
import { check, fixture, fixtures } from 'sse-shatter';
import parse from './streaming.mjs';

for (const name of fixtures) {
  const result = await check(parse, fixture(name), { allCuts: true });
  assert.ok(result.ok, name + ' ' + JSON.stringify(result));
  console.log(name, result.checked);
}
