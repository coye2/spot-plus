// Spotify-style next song: download the whole audio file of the song that plays next while the current one plays,
// and start it from memory. On iPhone a second <audio> element doesn't buffer until it plays, so "preloading" an
// element there gave no head start; a file already in memory starts at once, needs no network when the song is
// reached (screen off, weak signal), and seeks instantly.
const MAX_BYTES = 30 * 1024 * 1024;
const KEEP = 3; // songs ahead kept in memory (the next one, plus up to two more on Wi-Fi)
const ready = new Map(); // key -> {objectUrl, bytes, source, at}
const pending = new Map(); // key -> AbortController

function evict() {
  // Up to three songs ahead plus the one just played (for an instant "previous"); a played song goes first.
  while (ready.size > KEEP + 1) {
    const played = [...ready].find(([, e]) => e.played);
    const [key, entry] = played || ready.entries().next().value;
    ready.delete(key);
    try { URL.revokeObjectURL(entry.objectUrl); } catch { /* already gone */ }
  }
}

import { saveIntro, INTRO_BYTES } from './intro-cache.js';

/** A downloaded relay song also leaves its opening on the phone (Spot+ 4.0 instant start). */
function keepIntro(key, url, headers, blob) {
  if (typeof url !== 'string' || !url.includes('/yta?') || blob.size <= INTRO_BYTES) return;
  let fmt = 'aac';
  try { fmt = new URL(url, 'https://x').searchParams.get('fmt') || 'aac'; } catch { /* keep aac */ }
  if (fmt.includes('opus')) return; // the opening is only used by the iPhone (AAC) stream
  const trackId = String(key).split('|')[0];
  blob.slice(0, INTRO_BYTES).arrayBuffer().then((b) => saveIntro(trackId, fmt, headers, new Uint8Array(b))).catch(() => {});
}

/** Is this song worth downloading in full now? Not on data saver or very slow connections. */
export function canPrefetch(connection = globalThis.navigator?.connection) {
  if (typeof fetch !== 'function' || typeof URL?.createObjectURL !== 'function') return false;
  if (connection?.saveData) return false;
  return !/(^|-)2g$/.test(String(connection?.effectiveType || ''));
}

/** Download a song's audio in full. Resolves true when it is ready to play from memory. */
export async function prefetchAudio(key, source, {fetcher = globalThis.fetch, timeoutMs = 45000} = {}) {
  if (!key || !source?.url || ready.has(key)) return ready.has(key);
  if (pending.has(key)) return false;
  const controller = new AbortController();
  pending.set(key, controller);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(source.url, {credentials: 'omit', signal: controller.signal, cache: 'no-store'});
    if (!response.ok) return false;
    const type = response.headers?.get?.('content-type') || '';
    if (type && !/audio|video|octet-stream|mp4|webm/.test(type)) return false;
    const declared = Number(response.headers?.get?.('content-length')) || 0;
    if (declared > MAX_BYTES) return false;
    const blob = await response.blob();
    if (controller.signal.aborted || !blob.size || blob.size > MAX_BYTES || (declared && blob.size !== declared)) return false;
    const range = response.headers?.get?.('content-range');
    if (range && !new RegExp(`^bytes 0-${blob.size - 1}/${blob.size}$`).test(range)) return false;
    const typed = blob.type ? blob : new Blob([blob], {type: source.mime || 'audio/mp4'});
    // The Blob is kept too: the gapless stream (seamless-stream.js) appends the song's bytes behind the current one.
    keepIntro(key, source.url, response.headers, typed);
    ready.set(key, {objectUrl: URL.createObjectURL(typed), blob: typed, bytes: typed.size, source: {...source}, at: Date.now()});
    evict();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    if (pending.get(key) === controller) pending.delete(key);
  }
}

/** Hand over a downloaded song (the caller now owns its object URL and must revoke it when done). */
export function takeAudio(key) {
  const entry = ready.get(key);
  if (!entry) return null;
  ready.delete(key);
  return entry;
}

export const hasAudio = (key) => ready.has(key);

/** Look at a downloaded song without taking it (the gapless stream copies its bytes; the entry stays for fallback). */
export const peekAudio = (key) => ready.get(key) || null;

/** A song that just played from memory: keep it for "previous" / replay instead of throwing it away. */
export function giveBack(key, entry) {
  if (!key || !entry?.objectUrl) return;
  const old = ready.get(key);
  if (old && old.objectUrl !== entry.objectUrl) { try { URL.revokeObjectURL(entry.objectUrl); } catch { /* gone */ } return; }
  for (const [k, e] of ready) if (e.played && k !== key) { ready.delete(k); try { URL.revokeObjectURL(e.objectUrl); } catch { /* gone */ } }
  ready.set(key, {...entry, played: true, at: Date.now()});
  evict();
}

/** Stop downloads for songs that are no longer coming up. keep: one key or a list of keys. */
export function cancelExcept(keep) {
  const keepSet = new Set([].concat(keep || []));
  for (const [key, controller] of pending) if (!keepSet.has(key)) { controller.abort(); pending.delete(key); }
}
export const isDownloading = (key) => pending.has(key);

export function clearAll() {
  for (const controller of pending.values()) controller.abort();
  pending.clear();
  for (const entry of ready.values()) { try { URL.revokeObjectURL(entry.objectUrl); } catch { /* gone */ } }
  ready.clear();
}
