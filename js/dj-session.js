// DJ sessions (5.5): the DJ plays short themed blocks ("segments") of 5 songs, each with its own spoken intro and a
// reason on every song ("On repeat lately", "Throwback to 2019", "New to you"), and keeps adding blocks so the music
// never runs out. Everything here is plain data in, plain data out: catalog lookups are passed in, so it is testable.

const DAY = 864e5;
export const SEGMENT_SIZE = 5;
export const KINDS = ['onrepeat', 'throwback', 'discover', 'deepcuts', 'rediscover', 'fresh'];
export const LABELS = {
  welcome: 'DJ', onrepeat: 'On repeat lately', throwback: 'Throwbacks', discover: 'New to you', deepcuts: 'Deep cuts',
  rediscover: 'From your past', fresh: 'New releases', request: 'Your request',
};
const key = (artist, title) => `${String(artist || '').toLowerCase().trim()}\u0001${String(title || '').toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, ' ').trim()}`;
export const trackKey = (t) => key(t?.artist, t?.title);

/** What the DJ knows about your taste: from your listening history (imported Spotify years + Spot+ plays), likes and recent plays. */
export function tasteProfile({history = [], likes = [], recent = [], now = Date.now()} = {}) {
  const songs = new Map(), artists = new Map();
  for (const r of history) {
    if (!r?.artist || !r?.title || !(r.ms >= 30000)) continue;
    const k = key(r.artist, r.title), year = new Date(r.endedAt).getFullYear();
    const s = songs.get(k) || {artist: r.artist, title: r.title, plays: 0, ms: 0, first: r.endedAt, last: r.endedAt, years: new Map()};
    s.plays++; s.ms += r.ms; s.first = Math.min(s.first, r.endedAt); s.last = Math.max(s.last, r.endedAt);
    s.years.set(year, (s.years.get(year) || 0) + 1); songs.set(k, s);
    const a = artists.get(r.artist.toLowerCase()) || {name: r.artist, plays: 0, ms: 0, first: r.endedAt, recent: 0};
    a.plays++; a.ms += r.ms; a.first = Math.min(a.first, r.endedAt); if (r.endedAt > now - 30 * DAY) a.recent++;
    artists.set(r.artist.toLowerCase(), a);
  }
  // Likes and recent plays count too, so a brand-new listener still gets a real DJ.
  for (const [list, weight] of [[recent, 3], [likes, 2]]) for (const t of list) {
    if (!t?.artist) continue;
    const a = artists.get(t.artist.toLowerCase()) || {name: t.artist, plays: 0, ms: 0, first: now, recent: 0, id: t.artistId};
    a.plays += weight; if (list === recent) a.recent += weight; a.id ||= t.artistId; artists.set(t.artist.toLowerCase(), a);
  }
  const topArtists = [...artists.values()].sort((a, b) => b.plays - a.plays);
  const lately = [...artists.values()].filter((a) => a.recent).sort((a, b) => b.recent - a.recent);
  // Throwback years: years with real listening that ended over 6 months ago, most-played first.
  const byYear = new Map();
  for (const s of songs.values()) for (const [y, n] of s.years) {
    if (y >= new Date(now - 182 * DAY).getFullYear()) continue;
    const list = byYear.get(y) || []; list.push({...s, yearPlays: n}); byYear.set(y, list);
  }
  const years = [...byYear.entries()].map(([year, list]) => ({year, songs: list.sort((a, b) => b.yearPlays - a.yearPlays)}))
    .filter((y) => y.songs.length >= 3).sort((a, b) => b.songs.length - a.songs.length);
  return {songs, topArtists, lately, years, likes, recent, hasHistory: songs.size > 0, now};
}

/** Facts the DJ can say about a song you know: how often you've played it and since when. */
export function factsFor(track, profile) {
  const s = profile?.songs?.get(trackKey(track));
  if (!s) return null;
  return {plays: s.plays, firstYear: new Date(s.first).getFullYear(), lastPlayed: s.last, daysSince: Math.floor(((profile.now || Date.now()) - s.last) / DAY)};
}

/** Order of blocks for a session: start familiar, then mix the old and the new, like a radio show. */
export function segmentPlan(profile, seed = 0) {
  const plan = ['onrepeat', profile.years.length ? 'throwback' : 'rediscover', 'discover', 'deepcuts', 'rediscover', 'fresh', 'discover', 'throwback'];
  const rotated = plan.slice(seed % plan.length).concat(plan.slice(0, seed % plan.length));
  return rotated.filter((k) => k !== 'throwback' || profile.years.length);
}

const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/**
 * Build one block. `lookup` holds the catalog calls: {resolve(artist,title), artistId(name), artistRadio(id), artistTop(id),
 * artistReleases(id,name), album(id)}. `avoid` is a Set of track keys already in the session or heard recently.
 * Returns {kind,label,title,subject,year,tracks:[{...track, why}]} or null when this kind has nothing to play.
 */
export async function buildSegment(kind, profile, lookup, {avoid = new Set(), rnd = Math.random, size = SEGMENT_SIZE} = {}) {
  const fresh = (list) => list.filter((t) => t?.id && !avoid.has(trackKey(t)));
  const take = (list, why) => { const out = []; for (const t of list) { const k = trackKey(t); if (avoid.has(k) || out.some((x) => trackKey(x) === k)) continue; out.push({...t, why}); if (out.length >= size) break; } return out; };
  const resolveAll = async (songs) => (await Promise.all(songs.map((s) => lookup.resolve(s.artist, s.title).catch(() => null)))).filter(Boolean);
  const artistIdOf = async (a) => a.id || await lookup.artistId(a.name).catch(() => null);
  let out = null;
  if (kind === 'onrepeat') {
    const recent = fresh(profile.recent || []);
    const lately = [...profile.songs.values()].filter((s) => s.last > profile.now - 30 * DAY).sort((a, b) => b.plays - a.plays).slice(0, 12);
    let list = recent.slice(0, 12);
    if (list.length < size && lately.length) list = list.concat(await resolveAll(lately.filter((s) => !avoid.has(key(s.artist, s.title))).slice(0, size * 2)));
    const tracks = take(shuffle(list, rnd), LABELS.onrepeat);
    if (tracks.length >= 3) out = {kind, label: LABELS.onrepeat, title: 'Songs you’ve had on repeat', subject: tracks[0].artist, tracks};
  } else if (kind === 'throwback') {
    const year = pick(profile.years.slice(0, 4), rnd);
    if (year) {
      const songs = year.songs.filter((s) => !avoid.has(key(s.artist, s.title)) && s.last < profile.now - 60 * DAY).slice(0, size * 3);
      const tracks = take(shuffle(await resolveAll(shuffle(songs, rnd).slice(0, size + 3)), rnd), `Throwback to ${year.year}`);
      if (tracks.length >= 3) out = {kind, label: `Throwbacks · ${year.year}`, title: `Throwbacks from ${year.year}`, year: year.year, tracks};
    }
  } else if (kind === 'rediscover') {
    const recentIds = new Set((profile.recent || []).map((t) => String(t.id)));
    const likes = fresh(profile.likes || []).filter((t) => !recentIds.has(String(t.id)));
    const tracks = take(shuffle(likes, rnd), LABELS.rediscover);
    if (tracks.length >= 3) out = {kind, label: LABELS.rediscover, title: 'Favorites you haven’t played in a while', tracks};
  } else if (kind === 'discover' || kind === 'deepcuts' || kind === 'fresh') {
    const pool = (profile.lately.length ? profile.lately : profile.topArtists).slice(0, 6);
    for (const a of shuffle(pool, rnd).slice(0, 3)) {
      const id = await artistIdOf(a); if (!id) continue;
      if (kind === 'discover') {
        const known = new Set(profile.topArtists.slice(0, 40).map((x) => x.name.toLowerCase()));
        const radio = fresh(await lookup.artistRadio(id).catch(() => []));
        const newArtists = radio.filter((t) => !known.has(String(t.artist).toLowerCase()));
        const tracks = take(shuffle(newArtists.length >= 3 ? newArtists : radio, rnd), LABELS.discover);
        if (tracks.length >= 3) { out = {kind, label: LABELS.discover, title: `New to you, if you like ${a.name}`, subject: a.name, tracks}; break; }
      } else if (kind === 'deepcuts') {
        // Past an artist's biggest hits: their top 40, minus the songs you already know and the top 8 everyone knows.
        const top = fresh(await lookup.artistTop(id).catch(() => [])).slice(8);
        const tracks = take(shuffle(top, rnd), `Deep cut · ${a.name}`);
        if (tracks.length >= 3) { out = {kind, label: `Deep cuts · ${a.name}`, title: `Deep cuts from ${a.name}`, subject: a.name, tracks}; break; }
      } else {
        const releases = (await lookup.artistReleases(id, a.name).catch(() => [])).filter((r) => r.released && Date.parse(r.released) > profile.now - 365 * DAY)
          .sort((x, y) => Date.parse(y.released) - Date.parse(x.released)).slice(0, 2);
        const tracks = [];
        for (const r of releases) { const al = await lookup.album(r.id).catch(() => null); tracks.push(...take(fresh(al?.tracks || []).slice(0, 3), `New from ${a.name}`)); }
        if (tracks.length >= 2) { out = {kind, label: LABELS.fresh, title: `New music from ${a.name}`, subject: a.name, tracks: tracks.slice(0, size)}; break; }
      }
    }
  }
  return out;
}

/** Build the next block, trying the planned kind first and falling back through the others; a last resort always plays. */
export async function nextSegment(profile, lookup, {plan, index = 0, avoid, rnd = Math.random, fallback} = {}) {
  const order = plan.slice(index % plan.length).concat(plan.slice(0, index % plan.length));
  for (const kind of [...new Set([...order, ...KINDS])]) {
    const seg = await buildSegment(kind, profile, lookup, {avoid, rnd});
    if (seg) return seg;
  }
  if (fallback) { const list = (await fallback().catch(() => [])).filter((t) => t?.id && !avoid?.has(trackKey(t))).slice(0, SEGMENT_SIZE); if (list.length) return {kind: 'discover', label: LABELS.discover, title: 'A fresh mix to get you started', tracks: list.map((t) => ({...t, why: LABELS.discover}))}; }
  return null;
}

/** Personalized request ideas, built from what you actually play and the time of day. */
export function promptIdeas(profile, {hour = new Date().getHours(), lang = 'en', limit = 6} = {}) {
  const es = lang === 'es', ideas = [];
  const top = profile.topArtists.slice(0, 5), late = profile.lately[0] || top[0];
  if (hour < 11) ideas.push(es ? 'Algo tranqui para empezar el día' : 'Easy songs to start my morning');
  else if (hour < 17) ideas.push(es ? 'Música para concentrarme' : 'Music to help me focus');
  else if (hour < 22) ideas.push(es ? 'Algo con energía para la noche' : 'Upbeat songs for tonight');
  else ideas.push(es ? 'R&B para la madrugada' : 'Late night R&B');
  if (late) ideas.push(es ? `Más como ${late.name}` : `More like ${late.name}`);
  const year = profile.years[0]?.year;
  if (year) ideas.push(es ? `Lo que escuchaba en ${year}` : `What I was playing in ${year}`);
  if (top[1]) ideas.push(es ? `Canciones menos conocidas de ${top[1].name}` : `Deep cuts from ${top[1].name}`);
  ideas.push(es ? 'Canciones que no escucho hace tiempo' : 'Songs I haven’t heard in a while');
  ideas.push(es ? 'Música nueva para mí' : 'New music I’d like');
  ideas.push(es ? 'Para el gimnasio' : 'Hype me up for the gym');
  return [...new Set(ideas)].slice(0, limit);
}
