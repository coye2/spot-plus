// intro-cache.js — the first seconds of songs, kept on the phone (Spot+ 4.0).
// Spotify starts at once because a song's opening is already on the device. Spot+ keeps the first ~12 s of the
// relay file (the exact bytes of one YouTube upload and format) for songs you play, like or queue. A tap plays those
// bytes at once, and the rest of the SAME file streams in behind them (Range request, checked against the saved
// upload id, itag and file length). Only used by the iPhone stream path (seamless-stream.js beginStreaming).

export const INTRO_BYTES = 196608; // ~12 s at 128 kb/s AAC, ~150-200 KB per song
const MAX_ENTRIES = 500; // ~95 MB at most
const DB = 'spotplus-intros';
const STORE = 'intros';

let dbPromise = null;
const memo = new Map(); // trackId|fmt -> record (fast lookup at tap time; IndexedDB is the durable copy)
let loaded = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB?.open(DB, 1);
      if (!req) return resolve(null);
      req.onupgradeneeded = () => { try { req.result.createObjectStore(STORE, {keyPath: 'k'}); } catch { /* exists */ } };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function tx(db, mode) {
  try { return db.transaction(STORE, mode).objectStore(STORE); } catch { return null; }
}

const keyOf = (trackId, fmt) => `${trackId}|${fmt || 'aac'}`;

/** Load every saved intro into memory once (called at boot, off the tap path). */
export function loadIntros() {
  if (loaded) return loaded;
  loaded = openDb().then((db) => new Promise((resolve) => {
    const store = db && tx(db, 'readonly');
    if (!store) return resolve(0);
    const req = store.getAll();
    req.onsuccess = () => { for (const r of req.result || []) if (r?.bytes?.byteLength) memo.set(r.k, r); resolve(memo.size); };
    req.onerror = () => resolve(0);
  })).catch(() => 0);
  return loaded;
}

/** The saved intro for this song and relay format, or null. Synchronous: used at the moment of the tap. */
export function getIntro(trackId, fmt) {
  if (!trackId) return null;
  const r = memo.get(keyOf(trackId, fmt));
  if (r) r.used = Date.now();
  return r || null;
}

export const hasIntro = (trackId, fmt) => memo.has(keyOf(trackId, fmt));

/** Forget an intro whose continuation did not match (the upload changed or was removed). */
export function dropIntro(trackId, fmt) {
  const k = keyOf(trackId, fmt);
  memo.delete(k);
  openDb().then((db) => { tx(db, 'readwrite')?.delete(k); }).catch(() => {});
}

/**
 * Save the opening of a relay file. headers: the relay response headers (X-Spotplus-Video, X-Spotplus-Itag,
 * Content-Range). Only a response that starts at byte 0 of a known upload is kept.
 */
export function saveIntro(trackId, fmt, headers, bytes) {
  if (!trackId || !bytes || bytes.byteLength < INTRO_BYTES) return false;
  const get = (h) => { try { return headers?.get?.(h) || ''; } catch { return ''; } };
  const vid = get('x-spotplus-video');
  const itag = get('x-spotplus-itag');
  const m = /^bytes 0-\d+\/(\d+)$/.exec(get('content-range'));
  const total = m ? Number(m[1]) : 0;
  if (!/^[\w-]{11}$/.test(vid) || !(total > INTRO_BYTES)) return false;
  const k = keyOf(trackId, fmt);
  const old = memo.get(k);
  if (old && old.vid === vid && old.total === total && old.itag === itag) return true;
  const copy = new Uint8Array(INTRO_BYTES);
  copy.set(new Uint8Array(bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + INTRO_BYTES) : bytes.slice(0, INTRO_BYTES)));
  const rec = {k, trackId, fmt: fmt || 'aac', vid, itag, total, bytes: copy.buffer, at: Date.now(), used: Date.now()};
  memo.set(k, rec);
  openDb().then((db) => {
    const store = db && tx(db, 'readwrite');
    store?.put(rec);
    prune();
  }).catch(() => {});
  return true;
}

function prune() {
  if (memo.size <= MAX_ENTRIES) return;
  const old = [...memo.values()].sort((a, b) => (a.used || a.at) - (b.used || b.at)).slice(0, memo.size - MAX_ENTRIES);
  openDb().then((db) => {
    const store = db && tx(db, 'readwrite');
    for (const r of old) { memo.delete(r.k); store?.delete(r.k); }
  }).catch(() => {});
}

/** Concatenate fetched pieces until INTRO_BYTES (helper for callers that read a stream). */
export function joinPieces(pieces) {
  let size = 0;
  for (const p of pieces) size += p.byteLength;
  const out = new Uint8Array(Math.min(size, INTRO_BYTES));
  let at = 0;
  for (const p of pieces) {
    if (at >= out.length) break;
    const take = Math.min(p.byteLength, out.length - at);
    out.set(p.subarray ? p.subarray(0, take) : new Uint8Array(p, 0, take), at);
    at += take;
  }
  return out;
}

export const introCount = () => memo.size;
