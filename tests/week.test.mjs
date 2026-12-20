import test from 'node:test';
import assert from 'node:assert/strict';
import { weekModel, startOfDay, weekLabel } from '../js/week.js';

const DAY = 86400000;
const now = new Date(2026, 11, 19, 20, 0).getTime();
const at = (daysAgo, hour = 12) => { const d = new Date(startOfDay(now) - daysAgo * DAY); d.setHours(hour); return d.getTime(); };
const play = (artist, title, daysAgo, ms = 200000, hour = 12) => ({ artist, title, ms, endedAt: at(daysAgo, hour), cover: `c-${title}` });

test('counts only plays of 30 s or more in the last seven days', () => {
  const m = weekModel([play('A', 'x', 0), play('A', 'x', 6), play('A', 'x', 7), play('B', 'y', 1, 10000)], now);
  assert.equal(m.plays, 2);
  assert.equal(m.minutes, 7);
  assert.equal(m.topSongs[0].title, 'x');
  assert.equal(m.topSongs[0].plays, 2);
});

test('compares with the week before', () => {
  const m = weekModel([play('A', 'x', 1, 600000), play('A', 'x', 9, 300000)], now);
  assert.equal(m.minutes, 10);
  assert.equal(m.prevMinutes, 5);
  assert.equal(m.change, 100);
});

test('finds new artists, the streak and highlights', () => {
  const records = [play('Old', 'o', 20), play('Old', 'o', 2), play('New', 'n', 0), play('New', 'n', 1), play('New', 'n', 2)];
  const m = weekModel(records, now);
  assert.deepEqual(m.discoveries.map((a) => a.name), ['New']);
  assert.equal(m.streak, 3);
  assert.ok(m.highlights.some((h) => h.kind === 'repeat'));
  assert.ok(m.highlights.some((h) => h.kind === 'new'));
  assert.ok(m.highlights.some((h) => h.kind === 'streak'));
});

test('puts minutes on the right day and finds the top hour', () => {
  const m = weekModel([play('A', 'x', 0, 120000, 18), play('A', 'y', 6, 60000, 8)], now);
  assert.equal(m.days.length, 7);
  assert.equal(m.days[6].minutes, 2);
  assert.equal(m.days[0].minutes, 1);
  assert.equal(m.topHour, 18);
});

test('an empty history is an empty week', () => {
  const m = weekModel([], now);
  assert.equal(m.empty, true);
  assert.equal(m.change, null);
  assert.equal(m.topSongs.length, 0);
  assert.match(weekLabel(m), /\d/);
});
