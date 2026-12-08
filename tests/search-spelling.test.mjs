import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage ??= {getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }};
const {editDistance, artistTitleSplits} = await import('../js/api.js');
test('one letter off is close; different names are not', () => {
  assert.equal(editDistance('alestorm', 'alastorm'), 1);
  assert.ok(editDistance('blink 182', 'alastorm') > 2);
});
test('a search reads as artist + song either way round', () => {
  const s = artistTitleSplits('Alestorm I Miss You');
  assert.ok(s.some((x) => x.artist === 'alestorm' && x.title === 'i miss you'));
  assert.ok(artistTitleSplits('i miss you alestorm').some((x) => x.artist === 'alestorm' && x.title === 'i miss you'));
  assert.deepEqual(artistTitleSplits('drake'), []);
});
