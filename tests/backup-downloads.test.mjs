import test from 'node:test';
import assert from 'node:assert/strict';
const mem = {};
globalThis.localStorage = {getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, key: (i) => Object.keys(mem)[i], get length() { return Object.keys(mem).length; }};
const store = await import('../js/store.js');

test('backups carry the downloaded-song list and kept lists, and a restore hands back what to fetch', () => {
  store.addDownload({id: 1, title: 'Stone', artist: 'Whiskey Myers', duration: 300});
  store.addDownload({id: 2, title: 'Dreams', artist: 'Fleetwood Mac', duration: 257});
  localStorage.setItem('spotplus.keepDownloaded', JSON.stringify(['liked', 'pl:abc']));
  const backup = JSON.parse(JSON.stringify(store.exportData()));
  assert.equal(backup.downloads.length, 2);
  assert.deepEqual(backup.keepDownloaded, ['liked', 'pl:abc']);
  // A fresh install: nothing downloaded, nothing kept.
  store.removeDownloadMeta('1');
  localStorage.removeItem('spotplus.keepDownloaded');
  const r = store.importData(backup);
  assert.deepEqual(r.redownload.map((t) => String(t.id)), ['1']);
  assert.deepEqual(JSON.parse(localStorage.getItem('spotplus.keepDownloaded')).sort(), ['liked', 'pl:abc']);
});
