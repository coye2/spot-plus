// Discovery: taste from every signal (Spotify import included), artist ids by name, Discover Weekly ranking.
import test from 'node:test';
import assert from 'node:assert/strict';
import {tasteArtists, withIds, discoverWeekly, releaseRadar} from '../js/discovery.js';

test('taste counts Spotify-imported likes and Spotify top artists, minus skipped artists', () => {
  const spotifyLikes = [{title: 'To the Sun', artist: 'Grandview'}, {title: 'a', artist: 'Tigers Jaw, Some Feat'}, {title: 'b', artist: 'Skipped Band'}];
  const spotifyStats = {top: {short_term: {artists: [{name: 'Tigers Jaw'}]}, medium_term: {artists: []}, long_term: {artists: []}}};
  const t = tasteArtists({spotifyLikes, spotifyStats, skips: {'skipped band': 5}});
  assert.deepEqual(t.map((a) => a.name), ['Tigers Jaw', 'Grandview']);
  assert.ok(t[0].weight > t[1].weight);
});

test('artist ids by name: only exact name matches are kept, and they are remembered', async () => {
  const m = new Map(); const storage = {getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  let calls = 0;
  const find = async (name) => { calls++; return name === 'Grandview' ? {id: 7, name: 'Grandview'} : {id: 9, name: 'Somebody Else'}; };
  const got = await withIds([{key: 'grandview', name: 'Grandview'}, {key: 'old gray', name: 'Old Gray'}], find, {storage});
  assert.deepEqual(got.map((a) => a.id), ['7']);
  await withIds([{key: 'grandview', name: 'Grandview'}, {key: 'old gray', name: 'Old Gray'}], find, {storage});
  assert.equal(calls, 2, 'second build uses the saved ids (and saved misses)');
});

test('Discover Weekly: artists several favourites agree on come first, nothing you know, no artist twice in a row', async () => {
  const seeds = [{id: '1', name: 'A', weight: 10}, {id: '2', name: 'B', weight: 8}];
  const related = async (id) => (id === '1' ? [{id: 'x', name: 'Shared'}, {id: 'y', name: 'Only A'}, {id: 'k', name: 'Known'}] : [{id: 'x', name: 'Shared'}, {id: 'z', name: 'Only B'}]);
  const top = async (id) => [1, 2, 3].map((n) => ({id: `${id}${n}`, title: `Song ${n}`, artist: {x: 'Shared', y: 'Only A', z: 'Only B', k: 'Known'}[id]}));
  const out = await discoverWeekly({seeds, related, top, knownArtists: new Set(['known']), knownTracks: new Set(['x1']), seed: 3, limit: 10});
  assert.ok(!out.some((t) => t.artist === 'Known'));
  assert.ok(!out.some((t) => t.id === 'x1'), 'a song you already play is left out');
  assert.deepEqual(out.find((t) => t.artist === 'Shared').because.sort(), ['A', 'B']);
  for (let i = 1; i < out.length; i++) if (out.filter((t) => t.artist === out[i].artist).length < out.length / 2) assert.notEqual(out[i].artist, out[i - 1].artist);
});

test('Release Radar: recent releases from your artists, newest first, no duplicates', async () => {
  const releases = async (id) => [{id: 'r' + id, title: 'New', released: '2026-12-01'}, {id: 'old', title: 'Old', released: '2020-01-01'}, {id: 'shared', title: 'Collab', released: '2026-11-20'}];
  const out = await releaseRadar({seeds: [{id: '1'}, {id: '2'}], releases, since: '2026-11-01'});
  assert.deepEqual(out.map((a) => a.id), ['r1', 'r2', 'shared']);
});
