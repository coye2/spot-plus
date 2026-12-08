import test from 'node:test';
import assert from 'node:assert/strict';
import {BeatDetector, SceneClock, collageCells, coverRect, lyricAt, wrapText, pickRecorderType, clampRange, moodSettings, MOOD_KEYS} from '../js/moments-engine.js';

test('beat detector finds a steady kick and ignores quiet noise', () => {
  const b = new BeatDetector(); let beats = 0;
  for (let f = 0; f < 600; f++) { const t = f / 60; const kick = f % 30 === 0; if (b.push(kick ? 200 : 60 + (f % 7), t)) beats++; }
  assert.ok(beats >= 17 && beats <= 21, `found ${beats} beats for 20 kicks`);
  const q = new BeatDetector(); let quiet = 0;
  for (let f = 0; f < 300; f++) if (q.push(20 + (f % 5), f / 60)) quiet++;
  assert.equal(quiet, 0);
});

test('scenes cut on beats but not faster than half a second', () => {
  const c = new SceneClock({count: 3, cut: 'beat'});
  assert.equal(c.tick(0.2, true), 0);
  assert.equal(c.tick(0.6, true), 1);
  assert.equal(c.tick(0.8, true), 1);
  const slow = new SceneClock({count: 2, cut: 'slow', hold: 3});
  assert.equal(slow.tick(2.9, false), 0); assert.equal(slow.tick(3.1, false), 1);
});

test('collage cells stay inside the 1080x1920 frame', () => {
  for (const [layout, n] of [['full', 1], ['collage', 2], ['collage', 3], ['collage', 5], ['strip', 2], ['strip', 6]])
    for (const c of collageCells(layout, n)) assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1080.01 && c.y + c.h <= 1920.01, layout);
  const r = coverRect(1000, 1000, {x: 0, y: 0, w: 1080, h: 1920});
  assert.ok(r.w >= 1080 && r.h >= 1920);
});

test('lyrics, wrapping, ranges and moods', () => {
  const lines = [{t: 1, text: 'one'}, {t: 3, text: 'two'}];
  assert.equal(lyricAt(lines, 0.5), null);
  assert.equal(lyricAt(lines, 2).text, 'one');
  assert.equal(lyricAt(lines, 9).text, 'two');
  assert.ok(wrapText('this is a fairly long lyric line that should wrap onto rows', 18).length <= 3);
  assert.deepEqual(clampRange(200, 500, 240), {start: 200, end: 240, length: 40});
  assert.equal(clampRange(0, 9999, 300).end, 300);
  assert.equal(moodSettings('nope').mood, 'clean');
  assert.ok(MOOD_KEYS.includes('clean') && MOOD_KEYS.length <= 5);
});

test('recorder prefers MP4 so iPhone videos save to Photos', () => {
  assert.match(pickRecorderType((t) => t.startsWith('video/mp4')), /^video\/mp4/);
  assert.match(pickRecorderType((t) => t.startsWith('video/webm')), /^video\/webm/);
  assert.equal(pickRecorderType(() => false), '');
});
