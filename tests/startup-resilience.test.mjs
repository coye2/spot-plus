import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k)};
// An IndexedDB whose open never finishes, as iOS home-screen apps sometimes do.
globalThis.indexedDB = {open: () => ({})};
const store = await import('../js/store.js');

test('start-up does not wait forever for IndexedDB', async () => {
  const t0 = Date.now();
  await store.ready();
  assert.ok(Date.now() - t0 < 3500, 'ready() gave up waiting');
});

test('saved data of the wrong shape falls back instead of crashing', () => {
  mem.set('spotplus.likes', '{"not":"a list"}');
  mem.set('spotplus.playlists', '"oops"');
  mem.set('spotplus.settings', '[1,2,3]');
  mem.set('spotplus.recent', '{broken json');
  assert.ok(Array.isArray(store.getLikes()));
  assert.ok(Array.isArray(store.getPlaylists()));
  const s = store.getSettings();
  assert.equal(typeof s, 'object');
  assert.ok(!Array.isArray(s));
  assert.ok(Array.isArray(store.getRecent()));
});
