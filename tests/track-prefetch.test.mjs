import test from 'node:test';
import assert from 'node:assert/strict';
let n = 0;
globalThis.URL.createObjectURL = () => 'blob:test/' + (++n);
globalThis.URL.revokeObjectURL = () => {};
const m = await import('../js/track-prefetch.js');
const ok = (bytes, type = 'audio/mp4') => async () => ({ok: true, headers: new Headers({'content-type': type, 'content-length': String(bytes)}), blob: async () => new Blob([new Uint8Array(bytes)], {type})});
test('downloads a song once and hands it over once', async () => {
  assert.equal(await m.prefetchAudio('a', {url: 'https://r/yta?id=a', mime: 'audio/mp4'}, {fetcher: ok(1000)}), true);
  assert.equal(m.hasAudio('a'), true);
  const got = m.takeAudio('a');
  assert.match(got.objectUrl, /^blob:/);
  assert.equal(got.bytes, 1000);
  assert.equal(m.takeAudio('a'), null);
});
test('refuses error pages, oversize files and failed requests', async () => {
  assert.equal(await m.prefetchAudio('b', {url: 'x'}, {fetcher: ok(10, 'text/html')}), false);
  assert.equal(await m.prefetchAudio('c', {url: 'x'}, {fetcher: ok(40 * 1024 * 1024)}), false);
  assert.equal(await m.prefetchAudio('d', {url: 'x'}, {fetcher: async () => ({ok: false, headers: new Headers()})}), false);
  assert.equal(await m.prefetchAudio('e', {url: 'x'}, {fetcher: async () => { throw new TypeError('offline'); }}), false);
  for (const k of 'bcde') assert.equal(m.hasAudio(k), false);
});
test('keeps at most two songs in memory', async () => {
  m.clearAll();
  for (const k of ['x', 'y', 'z']) await m.prefetchAudio(k, {url: k}, {fetcher: ok(100)});
  assert.deepEqual(['x', 'y', 'z'].map(m.hasAudio), [false, true, true]);
});
test('skips data saver and 2G', () => {
  assert.equal(m.canPrefetch({saveData: true}), false);
  assert.equal(m.canPrefetch({effectiveType: 'slow-2g'}), false);
  assert.equal(m.canPrefetch({effectiveType: '4g'}), true);
});
