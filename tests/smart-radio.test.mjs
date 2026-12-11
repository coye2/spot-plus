// Smart Radio (3.3): per-song skips and artists the recent artists have in common.
import test from 'node:test';
import assert from 'node:assert/strict';
import {radioAfter, recordSkip, recordFinish, loadSongSkips, songSkipped} from '../js/mixes.js';

const mem = () => { const m = new Map(); return {getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}; };

test('a song skipped early twice stops coming back; playing it to the end forgives one skip', () => {
  const st = mem(), t = {title: 'Bad Song (Remastered)', artist: 'Band'};
  recordSkip(t, 5, st);
  assert.equal(songSkipped(t, loadSongSkips(st)), false);
  recordSkip({title: 'Bad Song', artist: 'Band'}, 12, st);
  assert.equal(songSkipped(t, loadSongSkips(st)), true, 'same song, remaster or not');
  recordFinish(t, st);
  assert.equal(songSkipped(t, loadSongSkips(st)), false);
  recordSkip(t, 90, st);
  assert.equal(songSkipped(t, loadSongSkips(st)), false, 'a skip after 30 s is not a dislike');
});

test('radio mixes in artists the recent artists share, and leaves out skipped songs', async () => {
  const queue = [{id: 'q1', title: 'x', artist: 'A', artistId: 1}, {id: 'q2', title: 'y', artist: 'B', artistId: 2}];
  const artistRadio = async (id) => [1, 2, 3, 4, 5, 6].map((n) => ({id: `r${id}${n}`, title: `Radio ${id}-${n}`, artist: `Similar ${id}`}));
  const artistRelated = async (id) => (id === '1' ? [{id: 9, name: 'Shared'}, {id: 7, name: 'Only A'}] : [{id: 9, name: 'Shared'}, {id: 8, name: 'Only B'}]);
  const artistTop = async (id) => [{id: `t${id}1`, title: 'Shared Hit', artist: 'Shared'}, {id: `t${id}2`, title: 'Shared Deep Cut', artist: 'Shared'}];
  const songSkips = {'radio 1 1|similar 1': 2};
  const out = await radioAfter(queue, {artistRadio, findArtist: async () => null, artistRelated, artistTop, songSkips, skips: {}, limit: 20});
  assert.ok(out.some((t) => t.artist === 'Shared'), 'an artist both A and B point to is in');
  assert.ok(!out.some((t) => t.artist === 'Only A' || t.artist === 'Only B'));
  assert.ok(!out.some((t) => t.title === 'Radio 1-1'), 'a song skipped twice is out');
});
