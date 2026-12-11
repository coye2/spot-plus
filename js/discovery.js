// Discovery: Discover Weekly and Release Radar from everything Spot+ knows about your taste, not just the songs that
// carry a catalog artist id. Spotify-imported songs have no Deezer artist id, so for a library that's mostly a Spotify
// import the old feed saw almost nothing (2026-12-11). Artists are now matched by name (and remembered).
//
// Taste: listening time (recent counts more), likes, On Repeat, recent plays, the Spotify import's likes and its top
// artists for 4 weeks / 6 months / all time, minus artists you skip in the first 30 seconds.
// Discover Weekly: artists related to SEVERAL of your top artists rank highest ("your favourites agree"), then each
// one's best songs you haven't played. Release Radar: new albums and singles from your top 25 artists.
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const firstArtist = (name) => String(name || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b|\bwith\b)\s*/i)[0].trim();
const ID_CACHE = 'spotplus.artistIds';

export function seededShuffle(list, seed) {
  const out = [...list]; let s = (seed >>> 0) || 1;
  for (let i = out.length - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Your artists, strongest first: [{key, name, id?, weight}]. */
export function tasteArtists({history = [], likes = [], recent = [], onRepeat = [], spotifyLikes = [], spotifyStats = null, skips = {}, now = Date.now()} = {}) {
  const m = new Map();
  const add = (t, w) => {
    const name = firstArtist(t?.artist || t?.name); const key = norm(name);
    if (!key || !(w > 0)) return;
    const a = m.get(key) || {key, name, id: null, weight: 0};
    a.weight += w;
    if (!a.id && t?.artistId && /^\d+$/.test(String(t.artistId))) a.id = String(t.artistId); // Deezer ids are numeric
    m.set(key, a);
  };
  for (const r of history) add(r, ((r.ms || 0) / 60000) * Math.exp(-Math.max(0, (now - (r.endedAt || now)) / 864e5) / 45));
  onRepeat.slice(0, 50).forEach((t, i) => add(t, 4 - i / 25));
  recent.slice(0, 80).forEach((t, i) => add(t, 2 - i / 60));
  likes.slice(0, 400).forEach((t) => add(t, 1.5));
  spotifyLikes.slice(0, 600).forEach((t, i) => add(t, 1.2 - Math.min(0.8, i / 750))); // newest likes first
  const top = spotifyStats?.top || {};
  [['short_term', 10], ['medium_term', 7], ['long_term', 4]].forEach(([range, w]) => (top[range]?.artists || []).forEach((a, i) => add(a, w * (1 - i / 60))));
  return [...m.values()].map((a) => ({...a, weight: a.weight - (skips[a.key] || 0) * 2.5})).filter((a) => a.weight > 0).sort((a, b) => b.weight - a.weight);
}

/** Fill in Deezer artist ids by name (remembered on the device), at most `budget` new lookups per call. */
export async function withIds(artists, findArtist, {budget = 14, storage = globalThis.localStorage} = {}) {
  let known = {}; try { known = JSON.parse(storage?.getItem(ID_CACHE) || '{}') || {}; } catch { /* corrupt: start over */ }
  let looked = 0, changed = false;
  const out = [];
  for (const a of artists) {
    const saved = known[a.key];
    let id = a.id || (typeof saved === 'string' ? saved : '');
    // A name with no match is remembered as a negative time and asked again after a week.
    const missedRecently = typeof saved === 'number' && saved < 0 && Date.now() + saved < 7 * 864e5;
    if (!id && !missedRecently && looked < budget) {
      looked++;
      const hit = await findArtist(a.name).catch(() => null);
      // Accept only a real match: the same name (Deezer's first hit for an obscure name can be someone else).
      if (hit?.id && norm(hit.name) === a.key) id = known[a.key] = String(hit.id); else known[a.key] = -Date.now();
      changed = true;
    }
    if (id) out.push({...a, id: String(id)});
  }
  if (changed) {
    const entries = Object.entries(known).slice(-800); // keep the cache small
    try { storage?.setItem(ID_CACHE, JSON.stringify(Object.fromEntries(entries))); } catch { /* storage full */ }
  }
  return out;
}

/**
 * Discover Weekly. seeds: your top artists with ids. related(id) → artists, top(id) → tracks.
 * Returns up to `limit` tracks by artists new to you, one or two each, best-agreed artists first, mixed by week.
 */
export async function discoverWeekly({seeds, related, top, knownArtists = new Set(), knownTracks = new Set(), skips = {}, seed = 1, limit = 30}) {
  const cand = new Map();
  const lists = await Promise.all(seeds.slice(0, 10).map((s) => related(s.id).then((r) => ({s, r})).catch(() => ({s, r: []}))));
  const maxW = Math.max(1, ...seeds.map((s) => s.weight));
  for (const {s, r} of lists) {
    r.slice(0, 20).forEach((a, i) => {
      const key = norm(a.name);
      if (!a?.id || knownArtists.has(key) || (skips[key] || 0) >= 3) return;
      const c = cand.get(String(a.id)) || {id: String(a.id), name: a.name, key, score: 0, via: new Set()};
      c.score += (0.4 + 0.6 * s.weight / maxW) * (1 - i / 24); // a close relation of a big favourite counts most
      c.via.add(s.name);
      cand.set(String(a.id), c);
    });
  }
  // Artists two or more of your favourites point to get a lift: that's the "you'll like this" signal.
  const ranked = [...cand.values()].map((c) => ({...c, score: c.score * (1 + 0.6 * (c.via.size - 1))})).sort((a, b) => b.score - a.score);
  const pick = ranked.slice(0, Math.ceil(limit * 0.8));
  const tops = await Promise.all(pick.map((c) => top(c.id).then((t) => ({c, t})).catch(() => ({c, t: []}))));
  const out = [], seen = new Set(knownTracks);
  const titleKey = (t) => `${norm(t.title).replace(/\b(remaster(ed)?|live|version|edit|mix)\b.*$/, '').trim()}|${norm(firstArtist(t.artist))}`;
  for (const [round, per] of [[0, 1], [1, 1]]) { // first one song from every artist, then a second from the best
    for (const {c, t} of tops) {
      if (out.length >= limit) break;
      if (round === 1 && c.via.size < 2 && out.length >= limit * 0.75) continue;
      const fresh = t.filter((x) => x?.id && !seen.has(String(x.id)) && !seen.has(titleKey(x)) && !/\b(karaoke|instrumental|8d|slowed|sped up|nightcore)\b/i.test(x.title));
      for (const x of fresh.slice(round, round + per)) { seen.add(String(x.id)); seen.add(titleKey(x)); out.push({...x, because: [...c.via].slice(0, 2)}); }
    }
  }
  // Mix it so the same artist never plays twice in a row and the order changes each week.
  const mixed = seededShuffle(out, seed), result = [];
  while (mixed.length) {
    const i = mixed.findIndex((t) => norm(t.artist) !== norm(result.at(-1)?.artist));
    result.push(mixed.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return result.slice(0, limit);
}

/** Release Radar: albums and singles from your artists released since `since` (YYYY-MM-DD), newest first. */
export async function releaseRadar({seeds, releases, since, limit = 20}) {
  const lists = await Promise.all(seeds.slice(0, 25).map((s) => releases(s.id).catch(() => [])));
  const seen = new Set();
  return lists.flat().filter((a) => a?.id && a.released && a.released >= since && !seen.has(String(a.id)) && seen.add(String(a.id)))
    .sort((a, b) => b.released.localeCompare(a.released)).slice(0, limit);
}
