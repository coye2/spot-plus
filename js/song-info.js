// About this song (6.0): credits, samples and the story behind a song, like Spotify's SongDNA and About the Song.
// Sources: MusicBrainz (credits, samples, works) and Wikipedia (the story), both free, public and CORS-enabled.
// Looked up only when you open it; results are kept on this device for 30 days.
const MB = 'https://musicbrainz.org/ws/2';
const CACHE_KEY = 'spotplus.songinfo.v1';
const TTL = 30 * 86400000;
const MAX_CACHED = 150;

const fold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const credit = (ac) => (Array.isArray(ac) ? ac.map((c) => (c.name || c.artist?.name || '') + (c.joinphrase || '')).join('') : '');
export const cacheKey = (t) => `${fold(t?.artist)}|${fold(t?.title)}`;

// MusicBrainz asks for at most one request a second from a client.
let lastMb = 0;
async function mb(path, { fetchImpl = globalThis.fetch, signal, wait = true } = {}) {
  if (wait) { const gap = lastMb + 1100 - Date.now(); if (gap > 0) await new Promise((r) => setTimeout(r, gap)); }
  lastMb = Date.now();
  const res = await fetchImpl(`${MB}${path}${path.includes('?') ? '&' : '?'}fmt=json`, { signal, headers: { Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  return res.json();
}

// Relationship types → the headings people know from album credits.
const ROLE = {
  composer: 'Written by', lyricist: 'Written by', writer: 'Written by', librettist: 'Written by',
  producer: 'Produced by', 'co-producer': 'Produced by',
  mix: 'Mixed by', mastering: 'Mastered by', engineer: 'Engineered by', recording: 'Engineered by', audio: 'Engineered by', sound: 'Engineered by',
  arranger: 'Arranged by', 'instrument arranger': 'Arranged by', 'vocal arranger': 'Arranged by', orchestrator: 'Arranged by',
  vocal: 'Vocals', instrument: 'Musicians', performer: 'Musicians', 'performing orchestra': 'Musicians', conductor: 'Musicians',
  programming: 'Programming', remixer: 'Remixed by',
};
const ORDER = ['Written by', 'Produced by', 'Vocals', 'Musicians', 'Programming', 'Arranged by', 'Remixed by', 'Mixed by', 'Engineered by', 'Mastered by'];

/** Turns MusicBrainz relations into credit groups: [{role, people: [{name, detail}]}]. */
export function creditsFrom(relations = []) {
  const groups = new Map();
  for (const r of relations) {
    if (r?.['target-type'] !== 'artist' || !r.artist?.name) continue;
    const role = ROLE[r.type];
    if (!role) continue;
    const attrs = (r.attributes || []).filter((a) => !['additional', 'guest', 'solo', 'co', 'executive', 'assistant', 'lead vocals', 'background vocals'].includes(a));
    const detail = role === 'Musicians' ? attrs.join(', ') : role === 'Vocals' ? (r.attributes || []).filter((a) => /vocal/.test(a)).join(', ') : '';
    const list = groups.get(role) || [];
    const seen = list.find((p) => p.name === r.artist.name);
    if (seen) { if (detail && !seen.detail.includes(detail)) seen.detail = [seen.detail, detail].filter(Boolean).join(', '); }
    else list.push({ name: r.artist.name, detail });
    groups.set(role, list);
  }
  return ORDER.filter((role) => groups.has(role)).map((role) => ({ role, people: groups.get(role) }));
}

/** Samples this song uses, and songs that sample it. */
export function samplesFrom(relations = []) {
  const uses = [], usedBy = [];
  for (const r of relations) {
    if (r?.['target-type'] !== 'recording' || r.type !== 'samples material' || !r.recording?.title) continue;
    const item = { title: r.recording.title, artist: credit(r.recording['artist-credit']) };
    (r.direction === 'backward' ? usedBy : uses).push(item);
  }
  return { uses: uses.slice(0, 12), usedBy: usedBy.slice(0, 12) };
}

/** Picks the recording that is this song: same title, the artist in its credit, a length within 10 s if known. */
export function pickRecording(recordings = [], t) {
  const title = fold(t.title), artist = fold(String(t.artist || '').split(/,|&|feat/i)[0]), len = Number(t.duration) || 0;
  const ok = recordings.filter((r) => fold(r.title) === title && (!artist || fold(credit(r['artist-credit'])).includes(artist)));
  ok.sort((a, b) => (len ? Math.abs((a.length || 0) / 1000 - len) - Math.abs((b.length || 0) / 1000 - len) : 0) || (b.score || 0) - (a.score || 0));
  const best = ok[0];
  if (best && len && best.length && Math.abs(best.length / 1000 - len) > 10 && ok.length > 1) return ok.find((r) => !r.length) || best;
  return best || null;
}

function readCache(storage) { try { return JSON.parse(storage.getItem(CACHE_KEY) || '{}'); } catch { return {}; } }
function writeCache(key, value, storage, now) {
  try {
    const all = readCache(storage); all[key] = { at: now, value };
    const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
    for (const k of keys.slice(MAX_CACHED)) delete all[k];
    storage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch { /* no room: it is looked up again next time */ }
}

async function wikiStory({ wikidata, title, artist }, { fetchImpl = globalThis.fetch, signal } = {}) {
  let page = '';
  if (wikidata) {
    try {
      const q = wikidata.match(/Q\d+/)?.[0];
      const d = q && await (await fetchImpl(`https://www.wikidata.org/wiki/Special:EntityData/${q}.json`, { signal })).json();
      page = d?.entities?.[q]?.sitelinks?.enwiki?.title || '';
    } catch { page = ''; }
  }
  if (!page) {
    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&origin=*&srsearch=${encodeURIComponent(`${title} ${artist} song`)}`;
      const hits = (await (await fetchImpl(url, { signal })).json())?.query?.search || [];
      page = hits.find((h) => fold(h.title).startsWith(fold(title)))?.title || '';
    } catch { page = ''; }
  }
  if (!page) return null;
  const s = await (await fetchImpl(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, '_'))}`, { signal })).json();
  const text = `${s?.description || ''} ${s?.extract || ''}`;
  // Only a page about this song: it names the artist and calls itself a song or single.
  if (!s?.extract || s.type === 'disambiguation' || !fold(text).includes(fold(String(artist).split(/,|&|feat/i)[0])) || !/\b(song|single|track|recording)\b/i.test(text)) return null;
  return { title: s.title, text: s.extract, url: s.content_urls?.mobile?.page || s.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}` };
}

/**
 * Everything known about a song. t: {title, artist, duration?}; isrc: optional, from the catalog.
 * Returns {recording, credits, samples, genres, released, story} (any part may be empty).
 */
export async function songInfo(t, { isrc = '', fetchImpl = globalThis.fetch, signal, storage = globalThis.localStorage, now = Date.now(), wait = true } = {}) {
  const key = cacheKey(t);
  const hit = readCache(storage)[key];
  if (hit && now - hit.at < TTL) return hit.value;
  const opts = { fetchImpl, signal, wait };
  let recs = [];
  if (/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc || '')) recs = (await mb(`/isrc/${isrc}?inc=artist-credits`, opts))?.recordings || [];
  let rec = pickRecording(recs, t);
  if (!rec) {
    const q = `recording:"${String(t.title).replace(/"/g, '')}" AND artist:"${String(t.artist).split(/,|&|feat/i)[0].replace(/"/g, '').trim()}"`;
    recs = (await mb(`/recording?limit=8&query=${encodeURIComponent(q)}`, opts))?.recordings || [];
    rec = pickRecording(recs, t);
  }
  const value = { recording: null, credits: [], samples: { uses: [], usedBy: [] }, genres: [], released: '', story: null };
  if (rec) {
    const full = await mb(`/recording/${rec.id}?inc=artist-credits+artist-rels+work-rels+recording-rels+genres+releases`, opts);
    const rels = full?.relations || [];
    const workRel = rels.find((r) => r['target-type'] === 'work' && r.work?.id);
    let workRels = [];
    if (workRel) workRels = (await mb(`/work/${workRel.work.id}?inc=artist-rels+url-rels`, opts).catch(() => null))?.relations || [];
    value.recording = { id: rec.id, url: `https://musicbrainz.org/recording/${rec.id}` };
    value.credits = creditsFrom([...workRels, ...rels]);
    value.samples = samplesFrom(rels);
    value.genres = (full?.genres || []).sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 5).map((g) => g.name);
    value.released = (full?.['first-release-date'] || '').slice(0, 10);
    const wikidata = workRels.find((r) => r.type === 'wikidata')?.url?.resource || '';
    value.story = await wikiStory({ wikidata, title: t.title, artist: t.artist }, opts).catch(() => null);
  } else {
    value.story = await wikiStory({ title: t.title, artist: t.artist }, opts).catch(() => null);
  }
  writeCache(key, value, storage, now);
  return value;
}
