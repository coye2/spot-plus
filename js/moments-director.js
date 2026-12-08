/* Moments director: listens to the whole song and makes the editing decisions a good editor
   would. Pure functions (no DOM), so they run in tests.
   - analyzeSong: tempo, beat grid, bar starts (downbeats) and how intense each bar is.
   - bestSegment: the strongest stretch of the song for a given length, starting and ending
     on a bar, preferring a chorus or a build that lands, a lyric starting, and no long intro.
   - planScenes: when to cut (on beats, more often when the music is intense), which
     transition to use (slow dissolves when it's soft, hard punches on drops), and how each
     shot moves (slow push in, pull out or drift toward the subject).
   - autoMood: a starting mood from tempo and energy.
   - saliency / focusRect: where the subject of a photo is, and a crop that keeps it framed. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mean = (arr, a = 0, b = arr.length) => { let s = 0; for (let i = a; i < b; i++) s += arr[i]; return b > a ? s / (b - a) : 0; };

export function analyzeSong(samples, sr) {
  const hop = Math.max(64, Math.round(sr * 0.0116)), n = Math.floor(samples.length / hop), hopSec = hop / sr;
  const full = new Float32Array(n), bass = new Float32Array(n);
  const k = Math.exp(-2 * Math.PI * 160 / sr); let lp = 0;
  for (let f = 0; f < n; f++) {
    let sf = 0, sb = 0;
    for (let i = f * hop, e = i + hop; i < e; i++) { const x = samples[i]; lp = (1 - k) * x + k * lp; sf += x * x; sb += lp * lp; }
    full[f] = Math.sqrt(sf / hop); bass[f] = Math.sqrt(sb / hop);
  }
  // Onset strength: rises in (log) loudness, bass weighted, minus the local average.
  const onset = new Float32Array(n);
  for (let f = 1; f < n; f++) {
    const db = Math.log1p(bass[f] * 60) - Math.log1p(bass[f - 1] * 60), df = Math.log1p(full[f] * 40) - Math.log1p(full[f - 1] * 40);
    onset[f] = Math.max(0, db) * 0.65 + Math.max(0, df) * 0.35;
  }
  const win = Math.round(0.4 / hopSec), flux = new Float32Array(n); let acc = 0;
  for (let f = 0; f < n; f++) { acc += onset[f]; if (f >= win) acc -= onset[f - win]; flux[f] = Math.max(0, onset[f] - acc / Math.min(f + 1, win)); }

  // Tempo by autocorrelation of the onset curve (on up to 90s from the middle of the song).
  const a0 = Math.max(0, Math.floor(n / 2 - 45 / hopSec)), a1 = Math.min(n, Math.floor(n / 2 + 45 / hopSec));
  let bestLag = Math.round(0.5 / hopSec), bestScore = -Infinity;
  for (let lag = Math.round(60 / 185 / hopSec); lag <= Math.round(60 / 68 / hopSec); lag++) {
    let s = 0; for (let f = a0; f + lag < a1; f++) s += flux[f] * flux[f + lag];
    const bpm = 60 / (lag * hopSec), prior = Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.9) ** 2);
    s *= prior; if (s > bestScore) { bestScore = s; bestLag = lag; }
  }
  // Refine the period to a fractional lag.
  // Fine tempo and phase together: the grid that lands on the most onset energy.
  const coarse = refinePeriod(flux, bestLag, a0, a1) * hopSec;
  let period = coarse, bestPhase = 0, phaseScore = -1;
  for (let k = -30; k <= 30; k++) {
    const per = coarse * (1 + k * 0.0006), steps = 40;
    for (let p = 0; p < steps; p++) {
      const off = (p / steps) * per; let s = 0;
      for (let t = off; t < n * hopSec; t += per) s += flux[Math.min(n - 1, Math.round(t / hopSec))] + peakNear(flux, t / hopSec, 1) * 0.5;
      if (s > phaseScore) { phaseScore = s; bestPhase = off; period = per; }
    }
  }
  const bpm = 60 / period;
  // Follow the music beat by beat: snap toward each actual hit near where it's expected, so
  // small tempo drifts in real recordings don't pull cuts off the beat.
  const beats = []; let t = bestPhase, per = period;
  const local = (i) => mean(flux, Math.max(0, i - 40), Math.min(n, i + 40));
  while (t < n * hopSec) {
    const c = Math.round(t / hopSec), r = Math.max(1, Math.round(per * 0.12 / hopSec));
    let bi = c, bv = -1; for (let i = Math.max(0, c - r); i <= Math.min(n - 1, c + r); i++) if (flux[i] > bv) { bv = flux[i]; bi = i; }
    let actual = t;
    if (bv > local(c) * 2.2 && bv > 0) actual = t + (bi * hopSec - t) * 0.7;
    if (beats.length) per = per * 0.92 + clamp(actual - beats[beats.length - 1], period * 0.9, period * 1.1) * 0.08;
    beats.push(+actual.toFixed(4)); t = actual + per;
  }
  // Downbeat: which of every 4 beats carries the most bass.
  let bestD = 0, dScore = -1;
  for (let d = 0; d < 4; d++) { let s = 0; for (let i = d; i < beats.length; i += 4) s += peakNear(bass, beats[i] / hopSec, 2) + peakNear(flux, beats[i] / hopSec, 2) * 0.5; if (s > dScore) { dScore = s; bestD = d; } }
  const downbeats = beats.filter((_, i) => i % 4 === bestD % 4);
  // Bar loudness, ranked 0..1 so it compares across songs.
  const raw = downbeats.map((t, i) => { const a = Math.floor(t / hopSec), b = Math.floor((downbeats[i + 1] ?? t + period * 4) / hopSec); return mean(full, a, Math.min(n, Math.max(a + 1, b))) + mean(flux, a, Math.min(n, Math.max(a + 1, b))) * 0.6; });
  const sorted = [...raw].sort((x, y) => x - y), rank = (v) => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; } return sorted.length > 1 ? lo / (sorted.length - 1) : 0.5; };
  const bars = downbeats.map((t, i) => ({ t, energy: rank(raw[i]) }));
  // Half-time check: strong hits halfway between beats mean the song really runs twice as fast
  // (a fast song heard at half speed would get a slow, sad edit).
  let on = 0, offb = 0;
  for (let i = 0; i + 1 < beats.length; i++) { on += peakNear(flux, beats[i] / hopSec, 2); offb += peakNear(flux, (beats[i] + beats[i + 1]) / 2 / hopSec, 2); }
  const offRatio = on ? offb / on : 0, feel = bpm < 100 && offRatio > 0.5 ? bpm * 2 : bpm;
  // How busy the song is: hits per second above the song's own typical level.
  let hits = 0; const thr = mean(flux) * 3; for (let f = 1; f + 1 < n; f++) if (flux[f] > thr && flux[f] >= flux[f - 1] && flux[f] > flux[f + 1]) hits++;
  const density = hits / Math.max(1, n * hopSec);
  return { bpm: +bpm.toFixed(1), feel: +feel.toFixed(1), offRatio: +offRatio.toFixed(2), density: +density.toFixed(2), period, beats, downbeats, bars, duration: n * hopSec, hopSec, confidence: clamp(phaseScore / Math.max(1, beats.length) / (mean(flux) * 4 + 1e-6), 0, 1) };
}

function refinePeriod(flux, lag, a0, a1) {
  const score = (L) => { let s = 0; const li = Math.floor(L), fr = L - li; for (let f = a0; f + li + 1 < a1; f++) s += flux[f] * (flux[f + li] * (1 - fr) + flux[f + li + 1] * fr); return s; };
  let best = lag, bs = score(lag);
  for (let d = -0.9; d <= 0.9; d += 0.1) { const s = score(lag + d); if (s > bs) { bs = s; best = lag + d; } }
  return best;
}
function peakNear(arr, i, r) { let m = 0; for (let k = Math.max(0, Math.round(i) - r); k <= Math.min(arr.length - 1, Math.round(i) + r); k++) m = Math.max(m, arr[k]); return m; }

export function energyAt(a, t) {
  if (!a?.bars?.length) return 0.5;
  let lo = 0, hi = a.bars.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a.bars[m].t <= t) lo = m; else hi = m - 1; }
  return a.bars[lo].energy;
}
export const nearestDownbeat = (a, t) => (a?.downbeats?.length ? a.downbeats.reduce((b, d) => (Math.abs(d - t) < Math.abs(b - t) ? d : b), a.downbeats[0]) : t);

export function bestSegment(a, length, lines = null, { avoidIntro = 8 } = {}) {
  const dur = a.duration;
  if (length >= dur - 2) return { start: 0, end: dur };
  const starts = a.downbeats.filter((t) => t + length <= dur - 0.5);
  if (!starts.length) return { start: 0, end: Math.min(dur, length) };
  const lyricStarts = (lines || []).filter((l) => l.text).map((l) => l.t);
  let best = null;
  for (const t0 of starts) {
    const t1 = t0 + length;
    const inBars = a.bars.filter((b) => b.t >= t0 && b.t < t1);
    const e = inBars.length ? mean(inBars.map((b) => b.energy)) : 0;
    const before = a.bars.filter((b) => b.t < t0 && b.t >= t0 - 8);
    const rise = before.length ? Math.max(0, (inBars[0]?.energy ?? e) - mean(before.map((b) => b.energy))) : 0;
    const lyricHit = lyricStarts.some((l) => Math.abs(l - t0) < 0.7 || (l > t0 && l - t0 < a.period * 2)) ? 0.12 : 0;
    const lyricDensity = lyricStarts.length ? Math.min(0.1, lyricStarts.filter((l) => l >= t0 && l < t1).length / Math.max(1, length / 4) * 0.1) : 0;
    const intro = t0 < avoidIntro ? 0.25 : 0;
    const score = e + rise * 0.45 + lyricHit + lyricDensity - intro;
    if (!best || score > best.score) best = { start: t0, score };
  }
  const end = Math.min(dur, nearestDownbeat(a, best.start + length) || best.start + length);
  return { start: best.start, end: end > best.start + 3 ? end : Math.min(dur, best.start + length) };
}

export function autoMood(a) {
  if (!a?.bars?.length) return 'dreamy';
  const tempo = a.feel || a.bpm, busy = a.density ?? 2;
  if (tempo >= 140 || (tempo >= 115 && busy > 1.6)) return 'hype';
  if (tempo >= 115) return 'dreamy';
  if (tempo >= 96) return busy > 2.2 ? 'hype' : 'nostalgic';
  return busy < 1.1 ? 'heartbreak' : 'calm';
}

const SOFT = new Set(['heartbreak', 'nostalgic', 'dreamy', 'calm', 'cinematic', 'lofi']);
const MOTIONS = ['in', 'out', 'drift', 'in', 'drift', 'out'];

/* Scenes for [start, end): each has its media index, start time, the transition into it and
   its camera move. Without analysis it falls back to steady 3.2s scenes with dissolves. */
export function planScenes(a, start, end, { mood = 'dreamy', count = 1 } = {}) {
  const scenes = [];
  const add = (t, energy) => {
    const i = scenes.length, soft = SOFT.has(mood);
    let kind, dur;
    const beat = a?.period || 0.5;
    if (i === 0) { kind = 'fade'; dur = 0.45; }
    else if (soft) { kind = energy > 0.8 ? 'zoom' : 'dissolve'; dur = clamp(energy > 0.8 ? beat * 0.6 : beat * 1.5, 0.25, 1.2); }
    else if (energy > 0.72) { kind = i % 3 === 2 ? 'push' : 'punch'; dur = clamp(beat * 0.45, 0.12, 0.3); }
    else if (energy > 0.42) { kind = ['push', 'zoom', 'dissolve'][i % 3]; dur = clamp(beat * 0.75, 0.22, 0.5); }
    else { kind = 'dissolve'; dur = clamp(beat * 1.5, 0.4, 1.1); }
    if (mood === 'raw' && i) { kind = 'cut'; dur = 0; }
    // Clean: straight cuts when the music drives, soft dissolves when it breathes. No flashes.
    if (mood === 'clean' && i) { if (energy > 0.6) { kind = 'cut'; dur = 0; } else { kind = 'dissolve'; dur = clamp(beat * 1.2, 0.35, 0.9); } }
    scenes.push({ t, media: count ? i % count : 0, transition: { kind, dur }, motion: MOTIONS[i % MOTIONS.length], energy });
  };
  if (!a?.beats?.length) {
    for (let t = start; t < end - 0.5; t += 3.2) add(t, 0.5);
    return finish(scenes, end);
  }
  add(start, energyAt(a, start));
  if (count < 2) {
    // One picture: still "cut" its motion on phrases so it breathes with the song.
    for (const d of a.downbeats) if (d > start + 4 * a.period * 2 - 0.01 && d < end - 1 && d - scenes[scenes.length - 1].t >= a.period * 8 - 0.05) add(d, energyAt(a, d));
    return finish(scenes, end);
  }
  const downs = new Set(a.downbeats.map((d) => d.toFixed(3)));
  let since = 0;
  for (const b of a.beats) {
    if (b <= start + 0.01 || b >= end - 0.6) continue;
    since++;
    // Aim for a shot length that suits the moment (short when it hits hard, longer when it's
    // soft), then cut on the first beat after it, on a bar line when shots are long.
    const e = energyAt(a, b), soft = SOFT.has(mood);
    let target = e > 0.78 ? 1.0 : e > 0.45 ? 1.9 : 3.0;
    if (soft) target *= 1.5;
    if (mood === 'clean') target *= 1.35;
    if (mood === 'hype' && e > 0.85) target = 0.7;
    target = Math.min(target, 4.5);
    const held = b - scenes[scenes.length - 1].t, onBar = downs.has(b.toFixed(3));
    const wantsBar = target >= a.period * 4 * 0.9;
    if (held >= target - a.period * 0.25 && (!wantsBar || onBar || held >= target + a.period * 4) && held >= 0.55) { add(b, e); since = 0; }
  }
  return finish(scenes, end);
}
function finish(scenes, end) { scenes.forEach((s, i) => { s.end = scenes[i + 1]?.t ?? end; }); return scenes; }

export function sceneAt(scenes, t) {
  let lo = 0, hi = scenes.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (scenes[m].t <= t) lo = m; else hi = m - 1; }
  return lo;
}

/* Where the subject is: weighted centre of edges, contrast, colour and skin tones, with a
   gentle pull to the middle. rgba is a small (e.g. 48x48) RGBA pixel array. */
export function saliency(rgba, w, h) {
  const L = new Float32Array(w * h); let sum = 0;
  for (let i = 0; i < w * h; i++) { const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2]; L[i] = 0.299 * r + 0.587 * g + 0.114 * b; sum += L[i]; }
  const avg = sum / (w * h);
  let sx = 0, sy = 0, sw = 0, skinW = 0, kx = 0, ky = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    const edge = Math.abs(L[i + 1] - L[i - 1]) + Math.abs(L[i + w] - L[i - w]);
    const contrast = Math.abs(L[i] - avg);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    const skin = r > 95 && g > 40 && b > 20 && r > g && r > b && r - mn > 15 && Math.abs(r - g) > 15 ? 1 : 0;
    const dx = x / w - 0.5, dy = y / h - 0.45, center = Math.exp(-(dx * dx + dy * dy) / (2 * 0.32 * 0.32));
    const wgt = (edge * 0.5 + contrast * 0.35 + sat * 60 + skin * 120) * (0.35 + 0.65 * center);
    sx += x * wgt; sy += y * wgt; sw += wgt; skinW += skin;
    if (skin) { kx += x; ky += y; }
  }
  if (!sw) return { x: 0.5, y: 0.45, face: false };
  const ox = sx / sw / w, oy = sy / sw / h, face = skinW / (w * h) > 0.02;
  // A face wins: frame on it (aiming a little above its middle, like a portrait), with a
  // nod to the rest of the picture.
  if (face) return { x: clamp((kx / skinW / w) * 0.8 + ox * 0.2, 0.1, 0.9), y: clamp((ky / skinW / h) * 0.8 + oy * 0.2 - 0.03, 0.1, 0.9), face: true };
  return { x: clamp(ox, 0.12, 0.88), y: clamp(oy, 0.12, 0.88), face: false };
}

/* Cover a cell with a source at a zoom, keeping the focus point (0..1) as central as the
   picture allows. */
export function focusRect(sw, sh, cell, zoom = 1, fx = 0.5, fy = 0.5) {
  const s = Math.max(cell.w / sw, cell.h / sh) * zoom, w = sw * s, h = sh * s;
  const x = clamp(cell.x + cell.w / 2 - fx * w, cell.x + cell.w - w, cell.x);
  const y = clamp(cell.y + cell.h / 2 - fy * h, cell.y + cell.h - h, cell.y);
  return { x, y, w, h };
}

/* The camera move for a shot, from 0 (shot start) to 1 (shot end), eased. */
export function motionAt(kind, p, energy = 0.5, focus = { x: 0.5, y: 0.45 }) {
  const e = 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1));
  const amount = 0.06 + energy * 0.08;
  if (kind === 'in') return { zoom: 1 + amount * e, fx: focus.x, fy: focus.y };
  if (kind === 'out') return { zoom: 1 + amount * (1 - e), fx: focus.x, fy: focus.y };
  const sway = (e - 0.5) * 0.18;
  return { zoom: 1 + amount * 0.6, fx: clamp(focus.x + sway, 0, 1), fy: focus.y };
}

export const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
