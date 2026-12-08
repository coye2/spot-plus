import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryItems, keptEntryId} from '../js/library.js';
const data = (kept) => ({kept, likes: [{id: 1}], downloads: [{id: 1}, {id: 2}], playlists: [{id: 'p1', name: 'Road trip', tracks: [{id: 3}]}], albums: [], artists: [], localFiles: [], folders: [],
  spotifyAccount: {capturedAt: 1, likes: [{id: 9}], playlists: [{id: 'abc', title: 'Gym', tracks: []}], albums: [], artists: []}});

test('keep keys map to library entries', () => {
  assert.equal(keptEntryId('liked'), 'liked');
  assert.equal(keptEntryId('pl:p1'), 'p1');
  assert.equal(keptEntryId('sp:likes'), 'spotify-likes');
  assert.equal(keptEntryId('sp:abc'), 'spotify-account-abc');
});

test('the folder is called Downloaded music and counts kept playlists', () => {
  const f = libraryItems(data(['liked', 'sp:abc']), {flat: true}).find((x) => x.id === 'downloads');
  assert.equal(f.title, 'Downloaded music');
  assert.match(f.subtitle, /2 playlists · 2 songs/);
});

test('Downloaded filter lists kept playlists, including Spotify copies', () => {
  const ids = libraryItems(data(['liked', 'sp:abc']), {filter: 'downloaded', flat: true}).map((x) => x.id);
  assert.ok(ids.includes('liked') && ids.includes('spotify-account-abc') && ids.includes('downloads'));
  assert.ok(!ids.includes('p1'));
  const gym = libraryItems(data(['sp:abc']), {flat: true}).find((x) => x.id === 'spotify-account-abc');
  assert.match(gym.subtitle, /^Downloaded · /);
});
