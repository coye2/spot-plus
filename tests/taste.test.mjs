import test from 'node:test';
import assert from 'node:assert/strict';
import { storageMock } from './helpers.mjs';
import * as taste from '../js/taste.js';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 19);

test('an excluded song leaves recommendations, by title and artist', () => {
  const s = storageMock();
  taste.excludeSong({ artist: 'Belmont', title: 'Bowser’s Castle' }, s);
  const out = taste.filterRecommended([{ artist: 'BELMONT', title: 'Bowser’s Castle (Official Audio)' }, { artist: 'Belmont', title: 'Nineteen' }], s, now);
  assert.deepEqual(out.map((t) => t.title), ['Nineteen']);
  taste.includeSong({ artist: 'Belmont', title: 'Bowser’s Castle' }, s);
  assert.equal(taste.filterRecommended([{ artist: 'Belmont', title: 'Bowser’s Castle' }], s, now).length, 1);
});

test('a snoozed artist comes back after 30 days; a hidden one does not', () => {
  const s = storageMock();
  taste.hideArtist('Drake', { now }, s);
  taste.hideArtist('Nickelback', { days: null, now }, s);
  const list = [{ artist: 'Drake', title: 'a' }, { artist: 'Nickelback', title: 'b' }, { artist: 'Future & Drake', title: 'c' }, { artist: 'SZA', title: 'd' }];
  assert.deepEqual(taste.filterRecommended(list, s, now + DAY).map((t) => t.title), ['d']);
  assert.deepEqual(taste.filterRecommended(list, s, now + 31 * DAY).map((t) => t.title), ['a', 'c', 'd']);
  assert.equal(taste.activeControls(s, now + 31 * DAY).artists.length, 1);
});

test('no controls set: the same array comes back', () => {
  const s = storageMock(), list = [{ artist: 'A', title: 'x' }];
  assert.equal(taste.filterRecommended(list, s, now), list);
});

test('the summary finds core, rising and fading artists and leaves out excluded songs', () => {
  const s = storageMock();
  const r = (artist, daysAgo, min, title = 't') => ({ artist, title, ms: min * 60000, endedAt: now - daysAgo * DAY });
  const records = [r('Core', 5, 300), r('Core', 100, 300), r('Riser', 3, 40), r('Fader', 90, 120), r('Gone', 2, 500, 'oops')];
  taste.excludeSong({ artist: 'Gone', title: 'oops' }, s);
  const m = taste.tasteSummary(records, { now, storage: s, likes: [{ artist: 'Core', title: 'x', releaseDate: '2014-03-01' }] });
  assert.equal(m.core[0].name, 'Core');
  assert.ok(m.rising.some((a) => a.name === 'Riser'));
  assert.ok(m.fading.some((a) => a.name === 'Fader'));
  assert.ok(!m.core.some((a) => a.name === 'Gone'));
  assert.deepEqual(m.eras[0], { decade: 2010, n: 1, share: 100 });
});
