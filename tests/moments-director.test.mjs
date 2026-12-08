import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSong, bestSegment, planScenes, autoMood, saliency, focusRect, sceneAt, motionAt} from '../js/moments-director.js';

function song({bpm = 124, off = 0.37, dur = 120, chorus = [60, 84]} = {}) {
  const sr = 22050, x = new Float32Array(sr * dur), per = 60 / bpm;
  const loud = (t) => (t >= chorus[0] && t < chorus[1] ? 1 : t < 16 ? 0.25 : 0.55);
  for (let k = 0; ; k++) { const t = off + k * per; if (t > dur - 0.2) break; const down = k % 4 === 0;
    for (let i = 0; i < sr * 0.09; i++) x[Math.floor(t * sr) + i] += Math.sin(2 * Math.PI * (down ? 55 : 65) * i / sr) * Math.exp(-i / (sr * 0.03)) * loud(t) * (down ? 1 : 0.7); }
  // Fixed noise keeps the synthetic song identical locally and in CI.
  let seed = 1;
  const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < x.length; i++) x[i] += (noise() - 0.5) * 0.05 * loud(i / sr);
  return {x, sr, per, off};
}

test('finds tempo, beats and bar starts', () => {
  for (const bpm of [92, 124, 140]) {
    const {x, sr, per, off} = song({bpm});
    const a = analyzeSong(x, sr);
    assert.ok(Math.abs(a.bpm - bpm) <= 1.5, `bpm ${a.bpm} vs ${bpm}`);
    const errs = []; for (let t = off + per * 8; t < 100; t += per) errs.push(Math.min(...a.beats.map((b) => Math.abs(b - t))));
    errs.sort((p, q) => p - q);
    assert.ok(errs[Math.floor(errs.length * 0.9)] < 0.03, `beats off by ${errs[Math.floor(errs.length * 0.9)]}s at ${bpm}`);
  }
});

test('picks the chorus as the best part, on a bar', () => {
  const {x, sr} = song();
  const a = analyzeSong(x, sr), seg = bestSegment(a, 20);
  assert.ok(seg.start >= 56 && seg.start <= 64, `start ${seg.start}`);
  assert.ok(a.downbeats.some((d) => Math.abs(d - seg.start) < 0.01));
});

test('cuts land on beats, faster when loud, softer transitions for soft moods', () => {
  const {x, sr} = song();
  const a = analyzeSong(x, sr);
  const loud = planScenes(a, 60, 84, {mood: 'hype', count: 4}), quiet = planScenes(a, 20, 44, {mood: 'hype', count: 4});
  assert.ok(loud.length > quiet.length, `${loud.length} vs ${quiet.length}`);
  for (const sc of loud.slice(1)) assert.ok(a.beats.some((b) => Math.abs(b - sc.t) < 0.001));
  const soft = planScenes(a, 60, 84, {mood: 'heartbreak', count: 4});
  assert.ok(soft.slice(1).every((sc) => ['dissolve', 'zoom'].includes(sc.transition.kind)));
  assert.equal(sceneAt(loud, loud[2].t + 0.01), 2);
  assert.equal(autoMood(a), 'hype');
});

test('finds the subject of a picture and keeps it in frame', () => {
  const w = 48, h = 48, px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const on = x > 30 && x < 42 && y > 8 && y < 20; px[i] = on ? 230 : 20; px[i + 1] = on ? 160 : 20; px[i + 2] = on ? 120 : 25; px[i + 3] = 255; }
  const f = saliency(px, w, h);
  assert.ok(f.x > 0.6 && f.y < 0.45, JSON.stringify(f));
  const r = focusRect(1920, 1080, {x: 0, y: 0, w: 1080, h: 1920}, 1, 0.8, 0.5);
  assert.ok(r.x <= 0 && r.x + r.w >= 1080 && r.x < (1080 - r.w) / 2, 'crop moves toward the subject');
  assert.ok(motionAt('in', 1).zoom > motionAt('in', 0).zoom);
});
