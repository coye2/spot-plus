// Blend (6.0): one playlist from two people's taste, like Spotify's Blend, with no accounts and no server.
// Your taste travels inside the invite link itself (compressed): your top artists and songs, nothing else.
// The friend's phone builds the Blend from both, and can send its own link back so you get it too.
import { deflateSync, inflateSync, strToU8, strFromU8 } from './vendor/fflate.js';

const VERSION = 1;
const STORE = 'spotplus.blends.v1';
const fold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const songKey = (t) => `${fold(t.artist)}|${fold(t.title)}`;
const clip = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, '').slice(0, n);

function b64url(bytes) {
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(text) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Your taste as a short link-safe code: name, up to 20 artists and 30 songs. */
export function makeTasteCode({ name = '', artists = [], songs = [] } = {}) {
  const body = {
    v: VERSION, n: clip(name, 30),
    a: artists.slice(0, 20).map((a) => [clip(a.name, 60), a.id ? String(a.id).slice(0, 15) : '']),
    s: songs.slice(0, 30).map((t) => [clip(t.title, 80), clip(t.artist, 60), t.id && /^\d{1,15}$/.test(String(t.id)) ? String(t.id) : '']),
  };
  return b64url(deflateSync(strToU8(JSON.stringify(body)), { level: 9 }));
}

/** Reads a taste code from a link. Returns null for anything that isn't one. */
export function readTasteCode(code) {
  try {
    if (!/^[A-Za-z0-9_-]{8,6000}$/.test(String(code || ''))) return null;
    const body = JSON.parse(strFromU8(inflateSync(unb64url(code))));
    if (body?.v !== VERSION || !Array.isArray(body.a) || !Array.isArray(body.s)) return null;
    const artists = body.a.slice(0, 20).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && x[0]).map(([name, id]) => ({ name: clip(name, 60), id: /^\d{1,15}$/.test(String(id || '')) ? String(id) : '' }));
    const songs = body.s.slice(0, 30).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && x[0]).map(([title, artist, id]) => ({ title: clip(title, 80), artist: clip(artist, 60), id: /^\d{1,15}$/.test(String(id || '')) ? String(id) : '' }));
    if (!artists.length && !songs.length) return null;
    return { name: clip(body.n, 30) || 'Your friend', artists, songs };
  } catch { return null; }
}

/**
 * Your taste from this device: songs you like, play and replay (with catalog ids so they can be played),
 * ranked by how much you've listened to them.
 */
export function myTaste({ name = '', history = [], likes = [], recent = [], onRepeat = [] } = {}) {
  const plays = new Map();
  for (const r of history) if (r?.artist && r?.title && r.ms >= 30000) plays.set(songKey(r), (plays.get(songKey(r)) || 0) + 1);
  const songs = new Map();
  const add = (t, w) => {
    if (!t?.title || !t?.artist || t.local || t.provider === 'podcast') return;
    const k = songKey(t), s = songs.get(k) || { title: t.title, artist: t.artist, id: /^\d+$/.test(String(t.id || '')) ? String(t.id) : '', artistId: t.artistId || '', score: (plays.get(k) || 0) * 3 };
    s.score += w; s.id ||= /^\d+$/.test(String(t.id || '')) ? String(t.id) : ''; s.artistId ||= t.artistId || ''; songs.set(k, s);
  };
  onRepeat.forEach((t, i) => add(t, 12 - i * 0.2)); recent.forEach((t, i) => add(t, 6 - i * 0.1)); likes.forEach((t, i) => add(t, 5 - i * 0.01));
  const topSongs = [...songs.values()].sort((a, b) => b.score - a.score);
  const artists = new Map();
  for (const s of topSongs) { const k = fold(s.artist); const a = artists.get(k) || { name: s.artist, id: s.artistId, score: 0 }; a.score += s.score; a.id ||= s.artistId; artists.set(k, a); }
  for (const r of history) if (r?.artist && r.ms >= 30000) { const k = fold(r.artist); const a = artists.get(k) || { name: r.artist, id: '', score: 0 }; a.score += 1; artists.set(k, a); }
  return { name, songs: topSongs.slice(0, 30), artists: [...artists.values()].sort((a, b) => b.score - a.score).slice(0, 20) };
}

/**
 * The Blend: songs you both have first, then songs by artists you share, then turns from each of you.
 * Returns {match (0–100), shared: artist names, tracks: [{title, artist, id, from: 'both'|'you'|'them'}]}.
 */
export function blendOf(mine, theirs, { size = 50 } = {}) {
  const myArtists = new Map(mine.artists.map((a, i) => [fold(a.name), i]));
  const theirArtists = new Map(theirs.artists.map((a, i) => [fold(a.name), i]));
  const shared = [...myArtists.keys()].filter((k) => theirArtists.has(k));
  const theirSongs = new Map(theirs.songs.map((t) => [songKey(t), t]));
  const out = [], seen = new Set();
  const push = (t, from) => { const k = songKey(t); if (seen.has(k) || out.length >= size) return; seen.add(k); out.push({ title: t.title, artist: t.artist, id: t.id || '', from }); };
  for (const t of mine.songs) if (theirSongs.has(songKey(t))) push({ ...t, id: t.id || theirSongs.get(songKey(t)).id }, 'both');
  const sharedSet = new Set(shared);
  const a = mine.songs.filter((t) => sharedSet.has(fold(t.artist))), b = theirs.songs.filter((t) => sharedSet.has(fold(t.artist)));
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) push(a[i], 'you'); if (b[i]) push(b[i], 'them'); }
  for (let i = 0; i < Math.max(mine.songs.length, theirs.songs.length); i++) { if (theirs.songs[i]) push(theirs.songs[i], 'them'); if (mine.songs[i]) push(mine.songs[i], 'you'); }
  // Taste match: shared artists, weighted toward each person's favorites, plus shared songs.
  const weight = (rank) => 1 / (1 + rank / 5);
  let common = 0, total = 0;
  for (const [k, i] of myArtists) { total += weight(i); if (theirArtists.has(k)) common += (weight(i) + weight(theirArtists.get(k))) / 2; }
  for (const [k, i] of theirArtists) if (!myArtists.has(k)) total += weight(i);
  const songBonus = Math.min(20, out.filter((t) => t.from === 'both').length * 4);
  const match = Math.max(0, Math.min(100, Math.round((total ? (common / total) * 100 * 1.6 : 0) + songBonus)));
  return { match, shared: shared.map((k) => mine.artists[myArtists.get(k)].name).slice(0, 8), tracks: out };
}

/** Blends you've opened, newest first. */
export function savedBlends(storage = globalThis.localStorage) { try { return JSON.parse(storage.getItem(STORE) || '[]'); } catch { return []; } }
export function saveBlend(code, taste, storage = globalThis.localStorage) {
  const list = savedBlends(storage).filter((b) => b.code !== code && b.name !== taste.name);
  list.unshift({ code, name: taste.name, at: Date.now() });
  try { storage.setItem(STORE, JSON.stringify(list.slice(0, 12))); } catch { /* full: just not remembered */ }
}
export function removeBlend(code, storage = globalThis.localStorage) {
  try { storage.setItem(STORE, JSON.stringify(savedBlends(storage).filter((b) => b.code !== code))); } catch { /* ignore */ }
}
