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
const memo = new Map(); // trackId|fmt -> record WITHOUT bytes (what exists; IndexedDB is the durable copy)
const hot = new Map(); // trackId|fmt -> bytes, the few most likely next (memory stays small: iOS closes big apps)
const HOT_MAX = 40; // ~7.5 MB
let loaded = null;
let loadedDone = false;

function keepHot(k, bytes) {
  hot.delete(k);
  hot.set(k, bytes);
  while (hot.size > HOT_MAX) hot.delete(hot.keys().next().value);
}
const metaOf = (r) => { const {bytes, ...m} = r; return m; };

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
    // Walk the records one at a time; keep only the most recently used openings' bytes in memory.
    const all = [];
    const req = store.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) {
        all.sort((a, b) => (a.used || a.at) - (b.used || b.at));
        for (const r of all) {
          if (!memo.has(r.k)) memo.set(r.k, metaOf(r));
          if (r.bytes && !hot.has(r.k)) keepHot(r.k, r.bytes);
        }
        return resolve(memo.size);
      }
      const r = c.value;
      if (r?.bytes?.byteLength) all.push(all.length < 1000 ? r : metaOf(r));
      // Drop bytes of all but the newest HOT_MAX while walking, so memory never holds every opening at once.
      if (all.length > HOT_MAX) {
        all.sort((a, b) => (b.used || b.at) - (a.used || a.at));
        for (let i = HOT_MAX; i < all.length; i++) if (all[i].bytes) all[i] = metaOf(all[i]);
      }
      c.continue();
    };
    req.onerror = () => resolve(0);
  })).catch(() => 0).finally(() => { loadedDone = true; });
  return loaded;
}

export const introsLoaded = () => loadedDone;

function touchUsed(k, r, bytes) {
  const now = Date.now();
  const prevSaved = r.usedSaved || r.used || r.at || 0;
  r.used = now;
  // Persist the play recency occasionally so reloads keep the 40 most recently played openings hot.
  if (now - prevSaved > 600_000) {
    r.usedSaved = now;
    openDb().then((db) => {
      const store = db && tx(db, 'readwrite');
      if (store) store.put({...r, bytes});
    }).catch(() => {});
  }
}

/** The saved intro for this song and relay format, or null. Synchronous: used at the moment of the tap. */
export function getIntro(trackId, fmt) {
  if (!trackId) return null;
  const k = keyOf(trackId, fmt);
  const r = memo.get(k), bytes = hot.get(k);
  if (!r || !bytes) { if (r) promoteIntro(trackId, fmt); return null; }
  touchUsed(k, r, bytes);
  keepHot(k, bytes);
  return {...r, bytes};
}

/** Bring a saved opening's bytes into memory ahead of a likely tap (queue, opened list, or on-demand read). */
export function promoteIntro(trackId, fmt) {
  if (!trackId) return Promise.resolve(false);
  const k = keyOf(trackId, fmt);
  if (hot.has(k) && memo.has(k)) return Promise.resolve(true);
  if (loadedDone && !memo.has(k)) return Promise.resolve(false);
  return openDb().then((db) => new Promise((resolve) => {
    const store = db && tx(db, 'readonly');
    if (!store) return resolve(false);
    const req = store.get(k);
    req.onsuccess = () => {
      const rec = req.result;
      const b = rec?.bytes;
      if (b?.byteLength) {
        if (!memo.has(k)) memo.set(k, metaOf(rec));
        keepHot(k, b);
        resolve(true);
      } else {
        resolve(false);
      }
    };
    req.onerror = () => resolve(false);
  })).catch(() => false);
}

/**
 * Retrieve a saved intro from hot RAM or IndexedDB (bounded by timeoutMs so a slow/wedged iOS IDB never stalls).
 * Lets all 500 saved openings start instantly on tap/skip while keeping hot RAM capped at HOT_MAX.
 */
export function getIntroAsync(trackId, fmt, {timeoutMs = 180} = {}) {
  if (!trackId) return Promise.resolve(null);
  const immediate = getIntro(trackId, fmt);
  if (immediate) return Promise.resolve(immediate);
  const k = keyOf(trackId, fmt);
  if (loadedDone && !memo.has(k)) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => { if (settled) return; settled = true; clearTimeout(timer); resolve(val); };
    const timer = setTimeout(() => finish(null), timeoutMs);
    promoteIntro(trackId, fmt).then((ok) => finish(ok ? getIntro(trackId, fmt) : null), () => finish(null));
  });
}

/** Pull any already-saved openings for these tracks from IndexedDB into hot RAM (zero network). */
export function promoteIntros(tracks, fmts = ['aac', 'low']) {
  if (!Array.isArray(tracks) || !tracks.length) return;
  for (const t of tracks) {
    const id = typeof t === 'string' ? t : t?.id;
    if (!id) continue;
    for (const fmt of fmts) promoteIntro(id, fmt);
  }
}

// Metadata alone can identify the exact relay file before the disk read finishes.
export function savedOpeningVideo(trackId, fmt) {
  const vid = memo.get(keyOf(trackId, fmt))?.vid;
  return /^[\w-]{11}$/.test(vid || '') ? vid : '';
}
export const hasIntro = (trackId, fmt) => memo.has(keyOf(trackId, fmt));

/** Forget an intro whose continuation did not match (the upload changed or was removed). */
export function dropIntro(trackId, fmt) {
  const k = keyOf(trackId, fmt);
  memo.delete(k); hot.delete(k);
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
  memo.set(k, metaOf(rec));
  keepHot(k, rec.bytes);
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
    for (const r of old) { memo.delete(r.k); hot.delete(r.k); store?.delete(r.k); }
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

/** Reset in-memory state (used by unit tests to simulate a cold app restart against IndexedDB). */
export function _resetIntroCacheForTests() {
  dbPromise = null;
  loaded = null;
  loadedDone = false;
  memo.clear();
  hot.clear();
}
