// Can this audio URL be processed by Web Audio (reverb, pitch…)? That needs the server to allow
// cross-origin reads (CORS). Checked once per server with a 2-byte request, then remembered.
const verdicts = new Map();
export async function corsOK(url, fetcher = globalThis.fetch) {
  if (!url || /^(blob|data):/.test(url)) return true;
  let origin; try { origin = new URL(url).origin; } catch { return false; }
  if (globalThis.location && origin === globalThis.location.origin) return true;
  // 5.8.7: Spot+'s own servers (the relay regions and the main bridge) always allow it, so no check before the song
  // (with AutoEq on, the check fetched the song from a slow region first and held the start up to 6 s).
  if (/^https:\/\/spot-plus-[\w-]+\.pwr97pnmkn\.workers\.dev$/.test(origin)) return true;
  if (verdicts.has(origin)) return verdicts.get(origin);
  // A slow or dropped answer (a relay waking up, a weak signal) is not a "no": it isn't
  // remembered, so the next try checks again. Only a real answer is kept for the session.
  let definite = true;
  const check = (async () => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
    try { const r = await fetcher(url, {mode: 'cors', credentials: 'omit', headers: {Range: 'bytes=0-1'}, signal: ctl.signal}); r.body?.cancel?.(); if (r.status >= 500) definite = false; return r.ok || r.status === 206; }
    catch (e) { if (ctl.signal.aborted || e?.name === 'AbortError' || globalThis.navigator?.onLine === false) definite = false; return false; } finally { clearTimeout(timer); }
  })();
  verdicts.set(origin, check);
  const ok = await check;
  if (ok || definite) verdicts.set(origin, ok); else verdicts.delete(origin);
  return ok;
}
export const knownCors = url => { try { const v = verdicts.get(new URL(url).origin); return typeof v === 'boolean' ? v : undefined; } catch { return undefined; } };
