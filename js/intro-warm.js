// intro-warm.js — fetch the openings of songs you're likely to tap, ahead of the tap (Spot+ 4.0).
// Liked songs (newest first) and the songs on a list you open get their first ~12 s saved on the phone, one at a
// time, gently: a few per minute, a cap per session, never on data saver or slow networks, iPhone only (the
// opening is used by the iPhone stream path). Each one is one normal relay request for bytes 0..INTRO.

import { hasIntro, saveIntro, joinPieces, INTRO_BYTES, loadIntros, promoteIntro } from './intro-cache.js';
import { prefersAac } from './playback-policy.js';
import * as api from './api.js';
import * as store from './store.js';

const SESSION_CAP = 150;
const GAP_MS = 2500;
let spent = 0;
let running = false;
const wanted = []; // tracks waiting, most important first
const attempts = new Map(); // trackId -> tries (max 2 for transient errors, 99 once saved or ineligible)
const urgent = new Set(); // ids from the play queue: saved even with the screen off

function allowed() {
  const c = globalThis.navigator?.connection;
  if (c?.saveData || /(^|-)2g$/.test(String(c?.effectiveType || ''))) return false;
  if (store.getSettings?.().preloadNext === false) return false;
  return prefersAac() && spent < SESSION_CAP && typeof fetch === 'function';
}

const fmtOf = (url) => { try { return new URL(url, 'https://x').searchParams.get('fmt') || 'aac'; } catch { return 'aac'; } };
const usable = (t) => t && t.id && !t.local && !t.direct && (attempts.get(t.id) || 0) < 2 && !store.isDownloaded?.(t.id);

async function warmOne(track) {
  attempts.set(track.id, (attempts.get(track.id) || 0) + 1);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const src = await api.resolve(track, {signal: ctl.signal, prewarm: true});
    if (src?.kind !== 'ytrelay' || typeof src.url !== 'string' || !src.url.includes('/yta?')) { attempts.set(track.id, 99); return; }
    const fmt = fmtOf(src.url);
    if (fmt.includes('opus')) { attempts.set(track.id, 99); return; }
    if (hasIntro(track.id, fmt)) { await promoteIntro(track.id, fmt); attempts.set(track.id, 99); return; }
    spent++;
    const res = await fetch(src.url, {signal: ctl.signal, cache: 'no-store', headers: {Range: `bytes=0-${INTRO_BYTES - 1}`}});
    if (!ctl.signal.aborted && !res.ok) api.relayResponse(track.id, src.url, res.status, res.headers.get('retry-after'));
    if (res.status !== 206 || !res.body) { res.body?.cancel?.().catch?.(() => {}); return; }
    const reader = res.body.getReader();
    const pieces = [];
    let got = 0;
    while (got < INTRO_BYTES) {
      const {done, value} = await reader.read();
      if (done) break;
      pieces.push(value); got += value.byteLength;
    }
    reader.cancel().catch(() => {});
    if (got >= INTRO_BYTES && saveIntro(track.id, fmt, res.headers, joinPieces(pieces))) attempts.set(track.id, 99);
  } catch { /* skipped: it just starts the normal way */ } finally { clearTimeout(timer); }
}

async function pump() {
  if (running) return;
  running = true;
  try {
    await loadIntros();
    while (wanted.length && allowed()) {
      // Screen off: keep saving the queue's next songs (lock-screen skips need them most); browsing extras wait.
      if (globalThis.document?.hidden && !urgent.has(wanted[0]?.id)) { await new Promise((r) => setTimeout(r, 15000)); continue; }
      const t = wanted.shift();
      urgent.delete(t?.id);
      if (!usable(t)) continue;
      await warmOne(t);
      await new Promise((r) => setTimeout(r, GAP_MS));
    }
  } finally { running = false; }
}

/** Put saved openings back in memory now. A tap can only use bytes that are already hot. */
export function primeIntros(tracks) {
  if (!Array.isArray(tracks)) return;
  for (const t of tracks) if (t?.id) { promoteIntro(t.id, 'aac'); promoteIntro(t.id, 'low'); }
}

/** Queue openings to save. front: put these first (a list just opened beats liked songs). */
export function warmIntros(tracks, {front = false, limit = 8} = {}) {
  if (!Array.isArray(tracks) || !prefersAac()) return;
  // Songs whose opening is already saved just need it back in memory (no network).
  primeIntros(tracks.slice(0, limit));
  const pick = tracks.filter(usable).slice(0, limit);
  if (!pick.length) return;
  const ids = new Set(pick.map((t) => t.id));
  for (let i = wanted.length - 1; i >= 0; i--) if (ids.has(wanted[i].id)) wanted.splice(i, 1);
  if (front) { wanted.unshift(...pick); for (const t of pick) urgent.add(t.id); } else wanted.push(...pick);
  pump();
}

/** After start-up: the newest liked songs. */
export function warmLiked(limit = 25) {
  try { warmIntros(store.getLikes() || [], {limit}); } catch { /* no library yet */ }
}
