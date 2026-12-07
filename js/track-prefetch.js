// Spotify-style next song: download the whole audio file of the song that plays next while the current one plays,
// and start it from memory. On iPhone a second <audio> element doesn't buffer until it plays, so "preloading" an
// element there gave no head start; a file already in memory starts at once, needs no network when the song is
// reached (screen off, weak signal), and seeks instantly.
const MAX_BYTES = 30 * 1024 * 1024;
const KEEP = 2;
const ready = new Map(); // key -> {objectUrl, bytes, source, at}
const pending = new Map(); // key -> AbortController

function evict() {
  while (ready.size > KEEP) {
    const [key, entry] = ready.entries().next().value;
    ready.delete(key);
    try { URL.revokeObjectURL(entry.objectUrl); } catch { /* already gone */ }
  }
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
    if (!blob.size || blob.size > MAX_BYTES) return false;
    const typed = blob.type ? blob : new Blob([blob], {type: source.mime || 'audio/mp4'});
    ready.set(key, {objectUrl: URL.createObjectURL(typed), bytes: typed.size, source: {...source}, at: Date.now()});
    evict();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    pending.delete(key);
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

/** Stop downloads for songs that are no longer next. */
export function cancelExcept(keep) {
  for (const [key, controller] of pending) if (key !== keep) { controller.abort(); pending.delete(key); }
}

export function clearAll() {
  for (const controller of pending.values()) controller.abort();
  pending.clear();
  for (const entry of ready.values()) { try { URL.revokeObjectURL(entry.objectUrl); } catch { /* gone */ } }
  ready.clear();
}
