// Taste controls (6.0), like Spotify's Taste Profile: see what Spot+ thinks you like, and steer it.
// - Exclude a song: plays of it stop shaping your mixes, radio, DJ and Discover Weekly, and it isn't recommended.
// - Snooze an artist for 30 days, or hide them from recommendations for good.
// Only recommendations change. Your own playlists, likes, albums and searches are never filtered.
const KEY = 'spotplus.taste.v1';
const DAY = 86400000;
export const SNOOZE_DAYS = 30;

const norm = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const songKey = (t) => `${norm(t?.artist)}\u0001${norm(t?.title)}`;
export const artistKey = (name) => norm(name);
// "A, B & C feat. D" → each credited artist
const artistNames = (t) => String(t?.artist || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bwith\b|\sx\s)\s*/i).map((x) => x.trim()).filter(Boolean);

function read(storage) {
  try { const v = JSON.parse(storage.getItem(KEY) || '{}'); return { songs: v.songs || {}, artists: v.artists || {} }; }
  catch { return { songs: {}, artists: {} }; }
}
function write(state, storage) {
  try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: the change just won't stick */ }
  try { globalThis.dispatchEvent?.(new CustomEvent('spotplus-taste')); } catch { /* no window in tests */ }
}

export function tasteControls(storage = globalThis.localStorage) { return read(storage); }

export function excludeSong(t, storage = globalThis.localStorage) {
  const s = read(storage);
  s.songs[songKey(t)] = { title: String(t?.title || ''), artist: String(t?.artist || ''), cover: String(t?.cover || ''), at: Date.now() };
  write(s, storage);
}
export function includeSong(t, storage = globalThis.localStorage) {
  const s = read(storage); delete s.songs[songKey(t)]; write(s, storage);
}
/** days = null hides the artist until you undo it; otherwise snoozes them for that many days. */
export function hideArtist(name, { days = SNOOZE_DAYS, now = Date.now() } = {}, storage = globalThis.localStorage) {
  const s = read(storage);
  s.artists[artistKey(name)] = { name: String(name || ''), at: now, until: days == null ? 0 : now + days * DAY };
  write(s, storage);
}
export function showArtist(name, storage = globalThis.localStorage) {
  const s = read(storage); delete s.artists[artistKey(name)]; write(s, storage);
}

export function isSongExcluded(t, state = read(globalThis.localStorage)) { return !!state.songs[songKey(t)]; }
export function artistHidden(name, state = read(globalThis.localStorage), now = Date.now()) {
  const a = state.artists[artistKey(name)];
  return !!a && (!a.until || a.until > now);
}
/** Should this track stay out of recommendations? */
export function isExcluded(t, state = read(globalThis.localStorage), now = Date.now()) {
  if (!t) return false;
  if (state.songs[songKey(t)]) return true;
  return artistNames(t).some((n) => artistHidden(n, state, now));
}
/** Recommendations without excluded songs and hidden artists. */
export function filterRecommended(tracks, storage = globalThis.localStorage, now = Date.now()) {
  if (!Array.isArray(tracks)) return tracks;
  const state = read(storage);
  if (!Object.keys(state.songs).length && !Object.keys(state.artists).length) return tracks;
  return tracks.filter((t) => !isExcluded(t, state, now));
}
/** Listening history for taste models: plays of excluded songs and hidden artists left out. */
export function cleanHistory(records, storage = globalThis.localStorage, now = Date.now()) {
  return filterRecommended(records, storage, now);
}

/** Snoozes and hides that are still in effect, newest first, plus excluded songs. */
export function activeControls(storage = globalThis.localStorage, now = Date.now()) {
  const s = read(storage);
  const artists = Object.values(s.artists).filter((a) => !a.until || a.until > now).sort((a, b) => b.at - a.at);
  const songs = Object.values(s.songs).sort((a, b) => b.at - a.at);
  return { artists, songs };
}

/**
 * What your listening says about you: top and rising artists, eras and the share of new music.
 * records: listening history; likes: liked tracks (with optional releaseDate / year).
 */
export function tasteSummary(records = [], { likes = [], now = Date.now(), storage = globalThis.localStorage } = {}) {
  const counted = cleanHistory(records, storage, now).filter((r) => r && r.artist && r.ms >= 30000 && Number.isFinite(r.endedAt));
  const recentFrom = now - 28 * DAY, olderFrom = now - 180 * DAY;
  const artists = new Map();
  for (const r of counted) {
    const k = artistKey(r.artist), a = artists.get(k) || { name: r.artist, cover: '', all: 0, recent: 0, older: 0, first: r.endedAt };
    a.all += r.ms; a.cover ||= r.cover || ''; a.first = Math.min(a.first, r.endedAt);
    if (r.endedAt >= recentFrom) a.recent += r.ms; else if (r.endedAt >= olderFrom) a.older += r.ms;
    artists.set(k, a);
  }
  for (const t of likes) {
    if (!t?.artist || isExcluded(t, read(storage), now)) continue;
    const k = artistKey(t.artist), a = artists.get(k) || { name: t.artist, cover: t.cover || '', all: 0, recent: 0, older: 0, first: now };
    a.all += 120000; a.cover ||= t.cover || ''; artists.set(k, a);
  }
  const list = [...artists.values()];
  const core = [...list].sort((a, b) => b.all - a.all).slice(0, 12);
  // Rising: at least 10 minutes lately, and much more than in the months before.
  const rising = list.filter((a) => a.recent >= 600000 && a.recent > a.older * 1.5)
    .sort((a, b) => b.recent - a.recent).slice(0, 8);
  // Fading: big before, quiet in the last four weeks.
  const fading = list.filter((a) => a.older >= 1800000 && a.recent < a.older * 0.1).sort((a, b) => b.older - a.older).slice(0, 6);
  const recentMs = counted.filter((r) => r.endedAt >= recentFrom).reduce((n, r) => n + r.ms, 0);
  const newMs = counted.filter((r) => r.endedAt >= recentFrom && (artists.get(artistKey(r.artist))?.first || 0) >= recentFrom).reduce((n, r) => n + r.ms, 0);
  // Eras from liked songs with a release year.
  const decades = new Map();
  for (const t of likes) {
    const y = Number(String(t?.releaseDate || t?.year || t?.release_date || '').slice(0, 4));
    if (y >= 1900 && y <= new Date(now).getFullYear()) { const d = Math.floor(y / 10) * 10; decades.set(d, (decades.get(d) || 0) + 1); }
  }
  const eras = [...decades.entries()].map(([decade, n]) => ({ decade, n })).sort((a, b) => b.n - a.n).slice(0, 4);
  const totalEra = eras.reduce((n, e) => n + e.n, 0);
  return {
    core, rising, fading, eras: eras.map((e) => ({ ...e, share: totalEra ? Math.round((e.n / totalEra) * 100) : 0 })),
    newShare: recentMs ? Math.round((newMs / recentMs) * 100) : null,
    hours: Math.round(counted.reduce((n, r) => n + r.ms, 0) / 3600000),
    empty: !list.length,
  };
}
