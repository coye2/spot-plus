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
test('keeps at most four songs in memory (three ahead plus one)', async () => {
  m.clearAll();
  for (const k of ['v', 'w', 'x', 'y', 'z']) await m.prefetchAudio(k, {url: k}, {fetcher: ok(100)});
  assert.deepEqual(['v', 'w', 'x', 'y', 'z'].map(m.hasAudio), [false, true, true, true, true]);
});
test('skips data saver and 2G', () => {
  assert.equal(m.canPrefetch({saveData: true}), false);
  assert.equal(m.canPrefetch({effectiveType: 'slow-2g'}), false);
  assert.equal(m.canPrefetch({effectiveType: '4g'}), true);
});
test('a played song is kept for "previous" and goes first when memory is full', async () => {
  m.clearAll();
  m.giveBack('played', {objectUrl: 'blob:test/played', source: {url: 'p'}});
  for (const k of ['n1', 'n2', 'n3']) await m.prefetchAudio(k, {url: k}, {fetcher: ok(100)});
  assert.deepEqual(['played', 'n1', 'n2', 'n3'].map(m.hasAudio), [true, true, true, true]);
  await m.prefetchAudio('n4', {url: 'n4'}, {fetcher: ok(100)});
  assert.equal(m.hasAudio('played'), false);
  assert.equal(m.hasAudio('n1') && m.hasAudio('n2') && m.hasAudio('n3') && m.hasAudio('n4'), true);
});
test('cancelling keeps every song still coming up', async () => {
  m.clearAll();
  let aborted = 0;
  const slow = async (url, {signal}) => new Promise((_, no) => signal.addEventListener('abort', () => { aborted++; no(new Error('aborted')); }));
  m.prefetchAudio('a', {url: 'a'}, {fetcher: slow}); m.prefetchAudio('b', {url: 'b'}, {fetcher: slow}); m.prefetchAudio('c', {url: 'c'}, {fetcher: slow});
  m.cancelExcept(['a', 'b']);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(aborted, 1);
  assert.equal(m.isDownloading('a') && m.isDownloading('b') && !m.isDownloading('c'), true);
  m.clearAll();
});

test('rejects truncated bodies and partial ranges instead of caching a cut-off song', async () => {
  for (const [key, headers] of [
    ['short-body', {'content-length': '1000'}],
    ['partial-body', {'content-length': '100', 'content-range': 'bytes 0-99/1000'}],
    ['tail-body', {'content-length': '100', 'content-range': 'bytes 900-999/1000'}],
  ]) {
    const fetcher = async () => ({ok: true, headers: new Headers(headers), blob: async () => new Blob([new Uint8Array(100)])});
    assert.equal(await m.prefetchAudio(key, {url: 'x'}, {fetcher}), false);
    assert.equal(m.hasAudio(key), false);
  }
});

test('a cancelled download cannot cache data or remove a replacement download', async () => {
  m.clearAll();
  let oldDone, newDone;
  const response = () => ({ok: true, headers: new Headers(), blob: async () => new Blob(['song'])});
  const old = m.prefetchAudio('race', {url: 'old'}, {fetcher: () => new Promise(resolve => { oldDone = resolve; })});
  m.cancelExcept('other');
  const fresh = m.prefetchAudio('race', {url: 'new'}, {fetcher: () => new Promise(resolve => { newDone = resolve; })});
  oldDone(response());
  assert.equal(await old, false);
  assert.equal(m.hasAudio('race'), false);
  let duplicated = false;
  assert.equal(await m.prefetchAudio('race', {url: 'duplicate'}, {fetcher: async () => { duplicated = true; return response(); }}), false);
  assert.equal(duplicated, false);
  newDone(response());
  assert.equal(await fresh, true);
  assert.equal(m.takeAudio('race').source.url, 'new');
});
