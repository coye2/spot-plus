/* Lyrics lookup against LRCLIB, tolerant of messy catalog metadata.
   Order: exact /get with the track as-is -> /get with a cleaned title and the
   primary artist (no album) -> /search by fields -> /search free text.
   Search results are only accepted when title, artist and length agree, so a
   miss shows "no lyrics" instead of another song's words. */

const fold = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’`]/g, "'").replace(/&/g, ' and ').replace(/[^a-z0-9']+/g, ' ').replace(/'/g, '').trim();

const TAG = /\b(feat|ft|featuring|with|prod|remaster(ed)?|radio edit|single version|album version|explicit|clean|official|music video|lyric video|lyrics|audio|visuali[sz]er|from|bonus track|mono|stereo|\d{4} mix)\b/i;

export function cleanLyricTitle(title) {
  let s = String(title || '');
  s = s.replace(/\s*[([][^)\]]*[)\]]/g, (m) => (TAG.test(m) ? '' : m));          // (feat. X) [Official Video] (2004 Remaster)
  s = s.replace(/\s+-\s+([^-]*)$/, (m, tail) => (TAG.test(tail) ? '' : m));       // "Dreams - 2004 Remaster"
  s = s.replace(/\s+(feat|ft)\.?\s.+$/i, '');
  return s.replace(/\s{2,}/g, ' ').trim() || String(title || '').trim();
}

export function primaryArtist(artist) {
  const a = String(artist || '').replace(/\s+-\s+topic$/i, '');
  return a.split(/\s*(?:,|;| & | x | feat\.? | ft\.? | featuring | with )\s*/i)[0].trim() || a.trim();
}

function shape(r) {
  if (!r) return null;
  if (r.syncedLyrics || r.plainLyrics) return { syncedLyrics: r.syncedLyrics || null, plainLyrics: r.plainLyrics || null, instrumental: !!r.instrumental, trackName: r.trackName, artistName: r.artistName, duration: r.duration };
  if (r.instrumental) return { syncedLyrics: null, plainLyrics: null, instrumental: true, trackName: r.trackName, artistName: r.artistName, duration: r.duration };
  return null;
}

/* Does an LRCLIB row describe this track? Title must match after cleaning,
   one artist word must overlap, and lengths must be within 8s when both known. */
export function rowMatches(row, t) {
  const want = fold(cleanLyricTitle(t.searchTitle || t.title));
  const got = fold(cleanLyricTitle(row.trackName));
  if (!want || !got) return false;
  // Uploaders sometimes put "Artist - Title" in the title field.
  const titleOk = got === want || got.endsWith(' ' + want) || (want.length >= 6 && got.startsWith(want + ' '));
  if (!titleOk) return false;
  const mine = new Set(fold(t.artist).split(' ').filter((w) => w.length > 1 && w !== 'and' && w !== 'the'));
  const theirs = fold(`${row.artistName} ${row.trackName}`).split(' ');
  if (mine.size && !theirs.some((w) => mine.has(w))) return false;
  const d = Number(t.duration) || 0, rd = Number(row.duration) || 0;
  return !(d && rd && Math.abs(d - rd) > 8);
}

function best(rows, t) {
  const d = Number(t.duration) || 0;
  return (Array.isArray(rows) ? rows : [])
    .filter((x) => (x.syncedLyrics || x.plainLyrics || x.instrumental) && rowMatches(x, t))
    .sort((a, b) => (!!b.syncedLyrics - !!a.syncedLyrics) || (d ? Math.abs(a.duration - d) - Math.abs(b.duration - d) : 0))[0] || null;
}

/* getJSON(url) must resolve to parsed JSON, resolve null for 404, and throw on
   network trouble. Returns { result, reachable } so callers can skip caching
   when LRCLIB could not be reached at all. */
export async function findLyrics(t, getJSON, base = 'https://lrclib.net/api') {
  let reachable = false;
  const call = async (path, params) => {
    try { const r = await getJSON(`${base}${path}?${new URLSearchParams(params)}`); reachable = true; return r; }
    catch (e) { if (e && e.status && e.status < 500) reachable = true; return null; }
  };
  const title = t.searchTitle || t.title || '';
  const dur = Math.round(Number(t.duration) || 0);
  const pArtist = primaryArtist(t.artist);
  let cTitle = cleanLyricTitle(title);
  // YouTube uploads often read "Artist - Song"; search for the song part.
  const dash = cTitle.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dash && fold(dash[1]).includes(fold(pArtist))) cTitle = dash[2].trim();
  const done = (r) => ({ result: shape(r), reachable: true });

  let r = await call('/get', { artist_name: t.artist || '', track_name: title, album_name: t.album || '', duration: dur });
  if (shape(r) && (r.syncedLyrics || !dur)) return done(r);
  const plainExact = shape(r);

  // Cleaned exact lookup and field search run together; both are cheap.
  const cleanedDiffers = cTitle !== title || pArtist !== t.artist || t.album;
  const [r2, rows] = await Promise.all([
    cleanedDiffers && dur ? call('/get', { artist_name: pArtist, track_name: cTitle, duration: dur }) : null,
    call('/search', { track_name: cTitle, artist_name: pArtist }),
  ]);
  if (r2?.syncedLyrics) return done(r2);
  let pick = best(rows, t);
  if (pick?.syncedLyrics) return done(pick);

  if (!pick && !shape(r2) && !plainExact) {
    pick = best(await call('/search', { q: `${pArtist} ${cTitle}` }), t);
  }
  const found = pick || (shape(r2) && r2) || (plainExact && r) || null;
  return { result: shape(found), reachable };
}
