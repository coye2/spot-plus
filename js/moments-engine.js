/* Moments: the pure parts (moods, beat detection, scene planning, recorder format).
   No DOM here, so it can be tested in Node. */

/* A mood is a one-tap starting point: colors, motion and effects that match a feeling.
   Every value can still be changed by hand. */
export const MOODS = {
  hype:       { label: 'Hype',       tint: '#ff2d55', tintMix: 0.10, cut: 'beat',  zoom: 0.10, shake: 0.6, viz: 'bars',  font: 'heavy',  grain: 0.06, vignette: 0.35 },
  heartbreak: { label: 'Heartbreak', tint: '#3a5b9c', tintMix: 0.28, cut: 'slow',  zoom: 0.04, shake: 0,   viz: 'none',  font: 'serif',  grain: 0.10, vignette: 0.6, mono: 0.55 },
  nostalgic:  { label: 'Nostalgic',  tint: '#d89a4a', tintMix: 0.25, cut: 'slow',  zoom: 0.05, shake: 0,   viz: 'none',  font: 'serif',  grain: 0.16, vignette: 0.5 },
  dreamy:     { label: 'Dreamy',     tint: '#b48cff', tintMix: 0.22, cut: 'slow',  zoom: 0.06, shake: 0,   viz: 'wave',  font: 'light',  grain: 0.04, vignette: 0.4, glow: 1 },
  calm:       { label: 'Calm',       tint: '#4fb3a3', tintMix: 0.12, cut: 'slow',  zoom: 0.03, shake: 0,   viz: 'none',  font: 'light',  grain: 0.03, vignette: 0.3 },
  raw:        { label: 'Raw',        tint: '#000000', tintMix: 0,    cut: 'beat',  zoom: 0,    shake: 0,   viz: 'none',  font: 'heavy',  grain: 0,    vignette: 0 },
};
export const MOOD_KEYS = Object.keys(MOODS);
export const LAYOUTS = { full: 'Full screen', collage: 'Collage', strip: 'Film strip', lyrics: 'Lyrics card' };

export function moodSettings(key) { return { mood: MOODS[key] ? key : 'raw', ...(MOODS[key] || MOODS.raw) }; }

/* Live beat detection from low-frequency energy. Feed it one bass energy value per frame
   (0..255 average of the lowest bins); it reports a beat when energy jumps well above the
   recent average, at most once per minGap seconds. */
export class BeatDetector {
  constructor({ history = 43, sensitivity = 1.35, minGap = 0.28 } = {}) {
    this.history = history; this.sensitivity = sensitivity; this.minGap = minGap;
    this.values = []; this.last = -Infinity; this.pulse = 0;
  }
  push(energy, now) {
    const v = this.values;
    const avg = v.length ? v.reduce((a, b) => a + b, 0) / v.length : energy;
    const variance = v.length ? v.reduce((a, b) => a + (b - avg) ** 2, 0) / v.length : 0;
    v.push(energy); if (v.length > this.history) v.shift();
    // Louder, busier songs need a bigger jump; quiet passages a smaller one.
    const threshold = avg * Math.max(1.08, this.sensitivity - variance / 9000);
    const beat = v.length > 8 && energy > threshold && energy > 40 && now - this.last >= this.minGap;
    if (beat) { this.last = now; this.pulse = 1; }
    else this.pulse = Math.max(0, this.pulse - 0.08);
    return beat;
  }
}

/* Which media item is on screen. "beat" cuts on beats (but never faster than 0.5s and never
   slower than 4 bars-ish), "slow" holds each item for `hold` seconds. */
export class SceneClock {
  constructor({ count = 1, cut = 'slow', hold = 3.2 } = {}) {
    this.count = Math.max(1, count); this.cut = cut; this.hold = hold; this.index = 0; this.since = 0;
  }
  tick(t, beat) {
    if (this.count < 2) return 0;
    const held = t - this.since;
    const change = this.cut === 'beat' ? ((beat && held >= 0.5) || held >= 4) : held >= this.hold;
    if (change) { this.index = (this.index + 1) % this.count; this.since = t; }
    return this.index;
  }
  progress(t) { return Math.min(1, (t - this.since) / (this.cut === 'beat' ? 2 : this.hold)); }
}

/* Collage cells for a 1080x1920 frame. */
export function collageCells(layout, n, W = 1080, H = 1920, gap = 12) {
  if (layout === 'strip') {
    const k = Math.min(Math.max(n, 3), 4), h = (H - gap * (k + 1)) / k;
    return Array.from({ length: k }, (_, i) => ({ x: gap, y: gap + i * (h + gap), w: W - gap * 2, h }));
  }
  if (layout === 'collage') {
    if (n <= 2) { const h = (H - gap * 3) / 2; return [0, 1].map((i) => ({ x: gap, y: gap + i * (h + gap), w: W - gap * 2, h })); }
    if (n === 3) { const h = (H - gap * 3) / 2, w = (W - gap * 3) / 2; return [{ x: gap, y: gap, w: W - gap * 2, h }, { x: gap, y: h + gap * 2, w, h }, { x: w + gap * 2, y: h + gap * 2, w, h }]; }
    const w = (W - gap * 3) / 2, h = (H - gap * 3) / 2;
    return [0, 1, 2, 3].map((i) => ({ x: gap + (i % 2) * (w + gap), y: gap + Math.floor(i / 2) * (h + gap), w, h }));
  }
  return [{ x: 0, y: 0, w: W, h: H }];
}

/* Fit source (sw x sh) to cover a cell, with a zoom (1 = exact cover). */
export function coverRect(sw, sh, cell, zoom = 1, panX = 0, panY = 0) {
  const s = Math.max(cell.w / sw, cell.h / sh) * zoom, w = sw * s, h = sh * s;
  return { x: cell.x + (cell.w - w) / 2 + panX * (w - cell.w) / 2, y: cell.y + (cell.h - h) / 2 + panY * (h - cell.h) / 2, w, h };
}

export function lyricAt(lines, t) {
  if (!Array.isArray(lines) || !lines.length) return null;
  let i = -1;
  for (let k = 0; k < lines.length; k++) { if (lines[k].t <= t) i = k; else break; }
  if (i < 0) return null;
  const line = lines[i], next = lines[i + 1];
  return { index: i, text: line.text, since: t - line.t, until: next ? next.t - t : Infinity };
}

/* Break a line into rows that fit `max` characters, no more than 3 rows. */
export function wrapText(text, max = 22) {
  const rows = []; let row = '';
  for (const w of String(text || '').split(/\s+/).filter(Boolean)) {
    if ((row + ' ' + w).trim().length > max && row) { rows.push(row); row = w; } else row = (row + ' ' + w).trim();
  }
  if (row) rows.push(row);
  return rows.length > 3 ? [...rows.slice(0, 2), rows.slice(2).join(' ')] : rows;
}

/* The best recorder format this browser can make. iPhone records MP4, which Photos,
   TikTok and Instagram accept directly. */
export function pickRecorderType(isSupported = (t) => globalThis.MediaRecorder?.isTypeSupported?.(t)) {
  for (const t of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    try { if (isSupported(t)) return t; } catch {}
  }
  return '';
}

export function clampRange(start, end, duration) {
  const d = Math.max(1, Number(duration) || 0);
  let s = Math.max(0, Math.min(Number(start) || 0, d - 1));
  let e = Number(end) || d;
  e = Math.max(s + 1, Math.min(e, d));
  return { start: s, end: e, length: e - s };
}

export const fmtTime = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
