// Listening tools that use data Spot+ already has.
// Nothing here starts a second player, invents tempo, or labels a lossy stream as lossless.

import { normalizeDSP } from './dsp.js';

export const HOME_MODULES = Object.freeze([
  { id: 'made', label: 'Made for you' },
  { id: 'recent', label: 'Jump back in' },
  { id: 'spotify', label: 'Your Spotify playlists' },
  { id: 'radar', label: 'Release Radar' },
  { id: 'artists', label: 'Your top artists' },
  { id: 'trending', label: 'Trending songs' },
  { id: 'popularArtists', label: 'Popular artists' },
  { id: 'releases', label: 'New releases' },
  { id: 'albums', label: 'Popular albums' },
  { id: 'explore', label: 'Playlists to explore' },
]);

export const LISTENING_PROFILES = Object.freeze([
  {
    id: 'everyday',
    label: 'Everyday',
    detail: 'High quality. Motion follows the system. Pure Audio turns off. The equalizer stays as you saved it.',
    settings: { quality: 'high', preloadNext: true, drivingMode: false, motion: 'system' },
    dsp: { pureAudio: false },
  },
  {
    id: 'pure',
    label: 'Pure Audio',
    detail: 'Bypasses the equalizer and effects. Asks for the best lossy stream this source has.',
    settings: { quality: 'max' },
    dsp: { pureAudio: true },
  },
  {
    id: 'saver',
    label: 'Data saver',
    detail: 'Smaller stream, and the next song is not prepared ahead.',
    settings: { quality: 'low', preloadNext: false },
    dsp: {},
  },
  {
    id: 'night',
    label: 'Late night',
    detail: 'Applies the Late Night equalizer and reduces motion.',
    settings: { motion: 'reduced' },
    dsp: { pureAudio: false },
    preset: 'lateNight',
  },
  {
    id: 'podcast',
    label: 'Podcast',
    detail: 'Applies the Podcast equalizer, which lifts speech and trims the extremes.',
    settings: {},
    dsp: { pureAudio: false },
    preset: 'podcast',
  },
  {
    id: 'focus',
    label: 'Focus',
    detail: 'Applies the Vocal Clarity equalizer.',
    settings: {},
    dsp: { pureAudio: false },
    preset: 'vocal',
  },
]);

const NOTES_KEY = 'spotplus.notes.v1';
const AB_KEY = 'spotplus.dsp.ab';

const clamp01 = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0.75;
  return Math.max(0, Math.min(1, v));
};

export function listeningProfile(id) {
  return LISTENING_PROFILES.find((p) => p.id === id) || null;
}

/** What this browser can actually play. Missing APIs stay unknown. */
export function detectAudioCaps(scope = globalThis) {
  let audio = null;
  try {
    const Ctor = scope.Audio || scope.HTMLAudioElement;
    if (typeof Ctor === 'function') audio = new Ctor();
  } catch { audio = null; }
  const can = (type) => {
    if (!audio || typeof audio.canPlayType !== 'function') return 'unknown';
    try {
      const r = audio.canPlayType(type);
      if (r === 'probably' || r === 'maybe') return r;
      return r === '' ? 'no' : 'unknown';
    } catch { return 'unknown'; }
  };
  const opusOgg = can('audio/ogg; codecs="opus"');
  const opusWebm = can('audio/webm; codecs="opus"');
  const opus = opusOgg !== 'no' && opusOgg !== 'unknown' ? opusOgg : opusWebm;
  return {
    mediaElement: !!audio,
    webAudio: typeof scope.AudioContext === 'function' || typeof scope.webkitAudioContext === 'function',
    audioWorklet: typeof scope.AudioWorkletNode === 'function',
    mediaSource: typeof scope.MediaSource === 'function',
    webCodecs: typeof scope.AudioDecoder === 'function',
    formats: {
      mp3: can('audio/mpeg'),
      aac: can('audio/mp4; codecs="mp4a.40.2"'),
      ogg: can('audio/ogg; codecs="vorbis"'),
      opus,
      wav: can('audio/wav'),
      flac: can('audio/flac'),
    },
  };
}

export function normalizeHomeLayout(saved) {
  const ids = HOME_MODULES.map((m) => m.id);
  const raw = Array.isArray(saved?.order) ? saved.order.map(String) : [];
  const order = raw.filter((id) => ids.includes(id));
  for (const id of ids) if (!order.includes(id)) order.push(id);
  let hidden = (Array.isArray(saved?.hidden) ? saved.hidden.map(String) : []).filter((id) => ids.includes(id));
  if (order.filter((id) => !hidden.includes(id)).length === 0) hidden = [];
  return { order, hidden };
}

export function moveHomeModule(layout, id, dir) {
  const next = normalizeHomeLayout(layout);
  const i = next.order.indexOf(id);
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= next.order.length) return next;
  const order = next.order.slice();
  [order[i], order[j]] = [order[j], order[i]];
  return { order, hidden: next.hidden };
}

export function toggleHomeModule(layout, id) {
  const next = normalizeHomeLayout(layout);
  const hidden = new Set(next.hidden);
  if (hidden.has(id)) hidden.delete(id);
  else {
    const still = next.order.filter((x) => !hidden.has(x) && x !== id);
    if (!still.length) return next;
    hidden.add(id);
  }
  return { order: next.order, hidden: [...hidden] };
}

function trackKey(t) {
  return `${String(t?.artist || '').trim().toLowerCase()}|${String(t?.title || '').trim().toLowerCase()}`;
}

/**
 * A session from songs already on this device, ordered by real play counts.
 * Length uses each song's saved duration. Missing durations are counted as 3 minutes and flagged.
 */
export function planJourney({ tracks = [], plays = {}, minutes = 45, familiarity = 0.75 } = {}) {
  const fam = clamp01(familiarity);
  const budget = Math.max(5, Math.min(180, Number(minutes) || 45)) * 60;
  const scored = [];
  const seenId = new Set();
  const seenTitle = new Set();
  for (const t of tracks) {
    if (!t?.id || !t.title) continue;
    const id = String(t.id);
    const key = trackKey(t);
    if (seenId.has(id) || (key !== '|' && seenTitle.has(key))) continue;
    seenId.add(id);
    if (key !== '|') seenTitle.add(key);
    const duration = Number(t.duration);
    scored.push({
      track: t,
      plays: Number(plays?.[id]?.n) || 0,
      seconds: duration > 0 ? duration : 180,
      assumed: !(duration > 0),
    });
  }
  scored.sort((a, b) => b.plays - a.plays || String(a.track.title).localeCompare(String(b.track.title)));
  let ordered = scored;
  if (fam <= 0.001) ordered = [...scored].reverse();
  else if (fam < 0.999) {
    const known = scored.filter((s) => s.plays > 0);
    const fresh = [...scored].reverse().filter((s) => s.plays === 0);
    ordered = [];
    const n = Math.max(known.length, fresh.length);
    for (let i = 0; i < n; i++) {
      if (known[i]) ordered.push(known[i]);
      if (fresh[i]) ordered.push(fresh[i]);
    }
  }
  const picked = [];
  let used = 0;
  for (const row of ordered) {
    if (picked.length && used + row.seconds > budget + 20) continue;
    picked.push(row);
    used += row.seconds;
    if (used >= budget || picked.length >= 60) break;
  }
  const reason = !picked.length
    ? 'Play or like a few songs first. Journey only uses music already on this device.'
    : fam <= 0.001
      ? 'Ordered toward songs you have played less often on this device.'
      : fam >= 0.999
        ? 'Ordered by how often you have played these songs on this device.'
        : 'Alternates songs you play often with songs from this device you have not played.';
  return {
    tracks: picked.map((p) => p.track),
    seconds: used,
    assumed: picked.some((p) => p.assumed),
    reason,
  };
}

export function playlistHealth(tracks = []) {
  const seen = new Map();
  const duplicates = [];
  let explicit = 0;
  let missingDuration = 0;
  let seconds = 0;
  for (const t of tracks || []) {
    if (!t) continue;
    const key = trackKey(t);
    if (key !== '|') {
      if (seen.has(key)) duplicates.push({ id: t.id, title: t.title || '', artist: t.artist || '' });
      else seen.set(key, t);
    }
    if (t.explicit) explicit += 1;
    if (Number(t.duration) > 0) seconds += Number(t.duration);
    else missingDuration += 1;
  }
  return {
    count: (tracks || []).length,
    duplicates,
    explicit,
    missingDuration,
    seconds,
  };
}

/** Indexes after the first copy of the same title and artist. */
export function duplicateQueueIndexes(queue = []) {
  const first = new Set();
  const dups = new Set();
  queue.forEach((t, i) => {
    const key = trackKey(t);
    if (key === '|') return;
    if (first.has(key)) dups.add(i);
    else first.add(key);
  });
  return dups;
}

export function capsuleYears(records = [], now = Date.now()) {
  const max = new Date(now).getFullYear();
  const years = new Set();
  for (const r of records || []) {
    const y = new Date(r?.endedAt).getFullYear();
    if (y >= 2006 && y <= max) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

/** Plays of at least 30 seconds in one calendar year, grouped by title and artist. */
export function timeCapsule(records = [], year) {
  const y = Number(year);
  const map = new Map();
  let entries = 0;
  for (const r of records || []) {
    if (!r?.artist || !r?.title || !(r.ms >= 30000)) continue;
    if (new Date(r.endedAt).getFullYear() !== y) continue;
    entries += 1;
    const key = `${r.artist}|${r.title}`;
    const cur = map.get(key) || { artist: r.artist, title: r.title, plays: 0, ms: 0 };
    cur.plays += 1;
    cur.ms += r.ms;
    map.set(key, cur);
  }
  const tracks = [...map.values()].sort((a, b) => b.ms - a.ms || b.plays - a.plays).slice(0, 50);
  return { year: Number.isFinite(y) ? y : null, entries, tracks };
}

function noteEntries(storage) {
  try {
    const data = JSON.parse(storage?.getItem?.(NOTES_KEY) || 'null');
    if (!data || data.app !== 'spotplus-notes' || data.version !== 1 || !data.entries || typeof data.entries !== 'object' || Array.isArray(data.entries)) return {};
    const out = {};
    for (const [id, text] of Object.entries(data.entries)) {
      if (typeof text === 'string' && text) out[String(id)] = text;
    }
    return out;
  } catch { return {}; }
}

export function noteFor(id, storage = globalThis.localStorage) {
  return noteEntries(storage)[String(id)] || '';
}

export function saveNote(id, text, storage = globalThis.localStorage) {
  const clean = String(text || '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim().slice(0, 500);
  const entries = noteEntries(storage);
  const key = String(id || '');
  if (!key) return '';
  if (!clean) delete entries[key];
  else entries[key] = clean;
  const ids = Object.keys(entries);
  if (ids.length > 200) ids.slice(0, ids.length - 200).forEach((k) => delete entries[k]);
  storage?.setItem?.(NOTES_KEY, JSON.stringify({ app: 'spotplus-notes', version: 1, entries }));
  return clean;
}

export function readAb(storage = globalThis.localStorage) {
  const slot = (raw) => (raw && typeof raw === 'object' ? normalizeDSP(raw) : null);
  try {
    const data = JSON.parse(storage?.getItem?.(AB_KEY) || 'null');
    return { a: slot(data?.a), b: slot(data?.b) };
  } catch { return { a: null, b: null }; }
}

export function writeAbSlot(slot, dspState, storage = globalThis.localStorage) {
  if (slot !== 'a' && slot !== 'b') throw new Error('Choose A or B.');
  const cur = readAb(storage);
  cur[slot] = normalizeDSP(dspState);
  const text = JSON.stringify({ a: cur.a, b: cur.b });
  if (text.length > 20000) throw new Error('That comparison is too large.');
  storage?.setItem?.(AB_KEY, text);
  return cur;
}

/** A report safe to copy. It leaves out names, notes, and account tokens. */
export function buildDoctorReport({ version = '', caps = null, settings = {}, dspState = {}, storage = null } = {}) {
  return {
    app: 'spotplus-doctor',
    version: 1,
    at: new Date().toISOString(),
    appVersion: String(version || ''),
    caps,
    playback: {
      quality: settings.quality || '',
      source: settings.source || '',
      gapless: settings.gapless !== false,
      crossfadeSeconds: Number(settings.automix) || 0,
      profile: settings.listeningProfile || '',
    },
    sound: {
      pureAudio: !!dspState.pureAudio,
      enabled: !!dspState.enabled,
      eqPreset: typeof dspState.eqPreset === 'string' ? dspState.eqPreset : '',
    },
    storage: storage && Number.isFinite(Number(storage.usage))
      ? { usage: Number(storage.usage), quota: Number.isFinite(Number(storage.quota)) ? Number(storage.quota) : null }
      : null,
  };
}
