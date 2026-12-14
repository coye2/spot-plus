// High-accuracy studio audio matcher & format selector.
// Normalizes stylized artist names (Ke$ha, P!nk, A$AP, Ty Dolla $ign, MØ, H.E.R., etc.),
// strictly rejects live performances and unauthorized edits unless explicitly requested,
// and strongly prioritizes official studio / Topic audio over music videos or fan uploads.

export function normalizeStylized(value) {
  return String(value || '')
    .replace(/\$/g, 's')
    .replace(/(\p{L})!(\p{L})/gu, '$1i$2')
    .replace(/(\p{L})@(\p{L})/gu, '$1a$2')
    .replace(/[øØ]/g, 'o')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[ß]/g, 'ss')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐ]/g, 'd')
    .replace(/[’'`´]/g, "'");
}

const collapseInitials = value => String(value || '').replace(/\b(?:[a-z]\.){2,}[a-z]?\.?/gi, m => m.replace(/\./g, ''));

export const clean = value =>
  collapseInitials(normalizeStylized(value))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const ARTIST_ALIASES = Object.freeze({
  'machine gun kelly': 'mgk',
  'kanye west': 'ye',
  'the weeknd': 'weeknd',
  'twenty one pilots': '21 pilots',
  'chvrches': 'churches',
  'alvvays': 'always',
  '2pac': 'tupac',
  'the notorious b i g': 'notorious big',
  'notorious b i g': 'notorious big',
  'the notorious big': 'notorious big',
  'p diddy': 'diddy',
  'puff daddy': 'diddy',
});

export function normalizeArtist(value) {
  let out = clean(String(value || '').replace(/(?:vevo|music|official|records)$/i, ''))
    .replace(/\b(official|topic|vevo|music|records)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (ARTIST_ALIASES[out]) out = ARTIST_ALIASES[out];
  return out;
}

const artist = normalizeArtist;

export const baseTitle = value =>
  clean(
    String(value || '')
      .replace(/\([^)]*\b(?:feat\.?|ft\.?|with)\b[^)]*\)/gi, '')
      .replace(/\[[^\]]*\b(?:feat\.?|ft\.?|with)\b[^\]]*\]/gi, '')
      .replace(/\b(?:feat\.?|ft\.?)\s+.*$/i, '')
  );

// Alternate versions / edits rejected unless the requested track title asks for that exact edition.
const EDITIONS = [
  'live', 'remix', 'edit', 're edit', 'reedit', 'radio edit', 'club edit', 'tiktok edit',
  'fan edit', 'clean edit', 'short edit', 'tv edit', 'vip edit', 'audio edit', 'video edit',
  'acoustic', 'stripped', 'unplugged', 'instrumental', 'karaoke', 'backing track', 'minus one',
  'no vocals', 'vocals only', 'acapella', 'a cappella',
  'sped up', 'speed up', 'slowed', 'slowed down', 'nightcore', 'daycore', 'reverb',
  '8d', '16d', '3d audio', 'binaural', '432hz', '432 hz', '528hz', '528 hz',
  'pitched', 'pitch shifted', 'chipmunk', 'vaporwave', 'lofi', 'lo fi',
  'cover', 'tribute', 'parody', 'kidz bop', 'piano version', 'guitar version', 'violin version',
  'drum cover', 'orchestral', 'symphonic', 'music box', 'lullaby',
  'demo', 'extended', 'extended mix', 'club mix', 'dub mix', 'dance mix', 'vip mix', 'dj mix',
  'clean', 'clean version', 'censored', 'edited', 'radio version',
  'alternate', 'rework', 'reimagined', 'flip', 'bootleg',
];

const EDITION_REGEXES = EDITIONS.map(word => ({
  word,
  re: new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`),
}));

// Live performance indicators in video title (rejected unless track title itself says live/unplugged/concert/session).
const LIVE_TITLE_RE = /\b(?:live|concert|tour|festival|unplugged|tiny desk|colors show|a colors show|live lounge|bbc radio 1|vevo dscvr|vevo ctrl|vevo lift|vevo live|vevo presents|npr music|kexp|audiotree|mahogany|siriusxm|snl|saturday night live|tonight show|jimmy fallon|jimmy kimmel|late show|stephen colbert|late night|james corden|good morning america|gma|grammys?|vmas?|amas?|billboard music awards|halftime|super bowl|coachella|glastonbury|lollapalooza|rolling loud|iheartradio|jingle ball|capital fm|mtv push|mtv unplugged|performance|performing|performs|on stage|fancam|fan cam|encore|in studio|live session|acoustic session|piano session|stripped session|sessions?|open mic)\b/;

// Live performance channels (even if the video title omits the word "live").
const LIVE_CHANNEL_RE = /\b(?:npr music|colors|a colors show|bbc radio 1|kexp|audiotree|mahogany|vevo live|vevo dscvr|vevo ctrl|the tonight show|jimmy kimmel|the late show|late night with|saturday night live|good morning america|siriusxm|capital fm|genius open mic)\b/;

// Non-song / edit / junk title patterns (always rejected unless explicitly in track title).
const US_STATE = '(?:A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKNR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]|ON|QC|BC|UK)';
const SHOW_RE = new RegExp(String.raw`\b\d{1,2}[/.-]\d{1,2}[/.-](?:\d{2}|\d{4})\b|,\s?${US_STATE}\b|\bfull\s+(?:set|show|concert)\b|\b(?:tour|festival|fest)\s+(?:19|20)\d{2}\b|\b(?:19|20)\d{2}\s+(?:tour|festival)\b|\bin\s+concert\b|\bpro[\s-]?shot\b|\bfront\s+row\b|\bbarricade\b`, 'i');
// Re-uploads with subtitles or translations: someone else's copy of the song, usually re-encoded.
export const FAN_COPY_RE = /\b(?:sub(?:\.|s)?\s*(?:espa[nñ]ol|ingl[eé]s|english|pt|br)|subtitulad[ao]|traducid[ao]|traduç[aã]o|legendad[ao]|letra|lyrics?\s+(?:español|em\s+portugu[eê]s)|nightcore|sped\s+up|slowed)\b/i;
const HARMLESS_TAG_RE = /^(?:official\s*(?:audio|video|music\s*video|lyric\s*video|visuali[sz]er)?|audio|hq|hd|4k|lyrics?|lyric\s*video|explicit|clean|remaster(?:ed)?(?:\s*\d{4})?|\d{4}\s*remaster(?:ed)?|music\s*video|video|visuali[sz]er|full\s*song|album\s*version|single|from\s.+|prod\.?\s.+|feat\.?\s.+|ft\.?\s.+|with\s.+|[0-9]{4})$/i;
function unexplainedTag(rawTitle, track) {
  const mine = String(track?.title || '').toLowerCase();
  const tags = [...String(rawTitle || '').matchAll(/[([]([^)\]]{2,60})[)\]]/g)].map((m) => m[1].trim());
  return tags.some((tag) => !HARMLESS_TAG_RE.test(tag) && !mine.includes(tag.toLowerCase()) && !String(track?.artist || '').toLowerCase().includes(tag.toLowerCase()));
}
const LABEL_CHANNEL_RE = /\b(?:records|recordings|music group|entertainment|label)\b/i;
const UNWANTED_TITLE_RE = /\b(?:empty arena|in an empty|other room|another room|crowd sounds|mashup|mash up|medley|megamix|bootleg|blend|versus|vs|reaction|tutorial|lesson|chords|tabs|synthesia|midi|bass boosted|bass boost|earrape|ear rape|muffled|underwater|from another room|in a bathroom|rain sounds|car bass|tiktok version|tiktok audio|fan made|fanmade|unofficial|amv|gmv|mmv|snippet|teaser|trailer|review|interview|behind the scenes|making of|breakdown|explained|1 hour|10 hours|full album|looped|loop)\b/;

// Benign studio release tags stripped when checking single-word title ambiguity.
const BENIGN_PARENS_RE = /[([【][^)\]】]*(?:\b(?:official\s+audio|official\s+music\s+video|official\s+video|official\s+lyric\s+video|official\s+visuali[sz]er|lyric\s+video|lyrics?|visuali[sz]er|audio|explicit|album\s+version|original\s+version|studio\s+version|single\s+version|remaster(?:ed)?|hd|hq|4k|single|official|high\s+quality|full\s+song|music\s+video|on\s+screen|with\s+lyrics|from\s+the\s+motion\s+picture|from\s+rainbow|subtitulada|traducida)\b|\b(?:19|20)\d{2}\b)[^)\]】]*[)\]】]/gi;

const BENIGN_TRAILING_RE = /\b(?:official\s+audio|official\s+music\s+video|official\s+video|official\s+lyric\s+video|official\s+visuali[sz]er|lyric\s+video|lyrics?\s+on\s+screen|with\s+lyrics|lyrics?|visuali[sz]er|audio|explicit|album\s+version|original\s+version|studio\s+version|single\s+version|remaster(?:ed)?|hd|hq|4k|single|official|music\s+video|subtitulada(?:\s+al\s+espanol)?|traducida(?:\s+al\s+espanol)?)\b/g;

function stripBenignTags(raw, wantedTitle) {
  const withoutPipe = String(raw || '').split(/\s*[|•]\s*/)[0];
  const withoutParens = withoutPipe.replace(BENIGN_PARENS_RE, ' ');
  let cleaned = baseTitle(withoutParens);
  if (cleaned === wantedTitle) return cleaned;
  // Only strip trailing benign words that are NOT part of the requested song title itself.
  const stripped = cleaned.replace(BENIGN_TRAILING_RE, m => (
    new RegExp(`\\b${m.trim().replace(/\s+/g, '\\s+')}\\b`).test(wantedTitle) ? m : ' '
  )).replace(/\s+/g, ' ').trim();
  return stripped || cleaned;
}

// "(Devonshire Mix)", "- 2011 Mono Mix", "(Choir Version)", "[Spanish Version]": a different recording of the song,
// unless the requested title names that same mix or version. The normal song's own labels are fine.
const BENIGN_MIX_RE = /\b(?:original|album|main|single|radio|explicit|clean|remaster(?:ed)?|\d{4} remaster(?:ed)?|stereo)\s+(?:mix|version)\b|\b(?:taylor'?s|z&e'?s)\s+version\b/i;
export function altMixOrVersion(itemTitle, trackTitle) {
  const tags = String(itemTitle || '').match(/[([][^)\]]*\b(?:mix|version)\b[^)\]]*[)\]]|\s[-–—]\s[^-–—]*\b(?:mix|version)\b.*$/gi) || [];
  const want = clean(trackTitle || '');
  return tags.some((tag) => {
    const words = clean(tag);
    if (!words || BENIGN_MIX_RE.test(tag)) return false;
    return !want.includes(words);
  });
}

/** Deezer calls many standard singles "Radio Edit" / "Single Version"; the usual upload of the same length is that song. */
const RADIO_EDIT_RE = /\b(?:radio edit|radio version|single version|edit)\b/i;

/** True when a candidate represents a live performance or edit that was NOT requested by `track`. */
export function isLiveOrEdit(item, track) {
  const trackText = clean(`${track?.title || ''} ${track?.album || ''}`);
  const itemTitle = clean(item?.title || '');
  const itemChannel = clean(item?.channel || item?.author || '');
  const rawTitle = String(item?.title || '');

  // 1. Live performance detection (title, venue stamp, or live-session channel).
  const trackWantsLive = /\b(?:live|unplugged|concert|tiny desk|session|sessions|acoustic)\b/.test(trackText);
  if (!trackWantsLive) {
    if (LIVE_TITLE_RE.test(itemTitle)) return true;
    if (LIVE_CHANNEL_RE.test(itemChannel)) return true;
    if (/\b(?:live\s+at|live\s+from|live\s+in|live\s+on|live\s+4k|live\s+hd)\b/i.test(rawTitle)) return true;
    if (/@\s*[A-Za-z]{3,}/.test(rawTitle) && !/@/.test(String(track?.title || ''))) return true;
    // Fan concert videos that never say "live" (Belmont "Hollowed Out - Buffalo, NY - 06/09/2023", 2026-12-11): a show
    // date, a "City, ST" place, a full set, a tour or festival stamp.
    if (SHOW_RE.test(rawTitle) && !SHOW_RE.test(String(track?.title || ''))) return true;
  }

  // 2. Conflicting editions / edits (check full title including parentheticals).
  const fullTitleClean = clean(track?.title || '');
  for (const { re } of EDITION_REGEXES) {
    if (re.test(itemTitle) && !re.test(fullTitleClean)) return true;
  }
  if (UNWANTED_TITLE_RE.test(itemTitle) && !UNWANTED_TITLE_RE.test(trackText)) return true;
  if (altMixOrVersion(rawTitle, track?.title)) return true;

  return false;
}

/**
 * Clean, high-hit-rate search queries for a track (primary + fallback).
 * Normalizes stylized artist names (Ke$ha -> Kesha, P!nk -> Pink, Ty Dolla $ign -> Ty Dolla Sign)
 * and strips noisy Deezer parentheticals on fallback so every searched song resolves reliably.
 */
export function buildMatchQueries(track) {
  const rawArtist = String(track?.artist || '').trim();
  const rawTitle = String(track?.title || '').trim();
  const shortTitle = String(track?.searchTitle || '').trim();
  const normArtist = normalizeStylized(rawArtist)
    .replace(/\s*(?:,|&|\bfeat\.?|\bft\.?)\s*.*$/i, '')
    .trim() || normalizeStylized(rawArtist).trim();
  const cleanTitle = (shortTitle || rawTitle)
    .replace(/\([^)]*\b(?:feat\.?|ft\.?|with|remaster(?:ed)?|deluxe|explicit|bonus|from\s+the)\b[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || rawTitle;

  const primary = `${normArtist} ${cleanTitle}`.replace(/\s+/g, ' ').trim();
  const fallbackRaw = `${rawArtist} ${rawTitle}`.replace(/\s+/g, ' ').trim();
  const fallbackOfficial = `${normArtist} ${cleanTitle} official audio`.replace(/\s+/g, ' ').trim();
  const out = [];
  const add = q => {
    const k = q.toLowerCase();
    if (q.length >= 2 && !out.some(x => x.toLowerCase() === k)) out.push(q);
  };
  add(primary);
  if (fallbackOfficial.toLowerCase() !== primary.toLowerCase()) add(fallbackOfficial);
  if (fallbackRaw.toLowerCase() !== primary.toLowerCase()) add(fallbackRaw);
  // Wider net for niche songs (4.9): uploads that only exist as lyric videos, fan uploads titled "Song - Artist",
  // or under the album name. Only tried when the searches above found nothing usable.
  const noBrackets = cleanTitle.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim() || cleanTitle;
  add(`${noBrackets} ${normArtist}`.trim());
  add(`${normArtist} ${noBrackets} lyrics`.trim());
  add(`${noBrackets} ${normArtist} audio`.trim());
  const album = String(track?.album || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  if (album && album.toLowerCase() !== noBrackets.toLowerCase()) add(`${normArtist} ${album} ${noBrackets}`.trim());
  return out;
}

/**
 * A second search when the song is credited to people the library listing left off.
 * "Church" by Promoting Sounds is uploaded as "Promoting Sounds & Tommy Ice - Church",
 * and searching only the label name returns church bells. Empty when there is no extra name.
 */
export function creditedSearch(track, artists = []) {
  const title = String(track?.searchTitle || track?.title || '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) return '';
  const names = [];
  const add = (n) => {
    const whole = String(n || '').trim();
    if (whole.length < 2 || names.some((x) => x.toLowerCase() === whole.toLowerCase())) return;
    names.push(whole);
  };
  add(String(track?.artist || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?)\s*/i)[0]);
  for (const name of artists) add(name);
  if (names.length < 2) return '';
  return `${names.slice(0, 2).join(' ')} ${title}`.replace(/\s+/g, ' ').trim();
}

export function rankAudioMatches(items, track) {
  const title = baseTitle(track?.title);
  const shortTitle = track?.searchTitle ? baseTitle(track.searchTitle) : '';
  const wantedTitles = [...new Set([title, shortTitle].filter(Boolean))];
  const who = artist(track?.artist);
  const expected = Number(track?.duration) || 0;
  if (!title || !who) return [];

  // Songs with several artists ("Jala, Buba Corelli", "Kesha, Dolly Parton"): any primary artist counts.
  const crew = [...new Set([
    who,
    clean(track?.artist),
    ...String(track?.artist || '')
      .split(/\s*(?:,|&|\band\b|\bfeat\.?|\bft\.?|\bwith\b|\s[x×]\s)\s*/i)
      .map(artist)
      .filter(a => a && a.length > 1),
  ].filter(Boolean))];
  const crewCompact = crew.map(a => a.replace(/ /g, ''));

  return (items || []).map(item => {
    // Found by the recording's ISRC (its official code) and the right length: this is the album recording, whatever
    // its title says ("Nineteen (Live Video)" carries the studio audio). It outranks every title-based guess (3.7).
    if (item?.isrc && (!expected || Math.abs((Number(item.duration) || 0) - expected) <= 8)) {
      return { ...item, why: 'the official recording (matched by its ISRC code)', score: 1000 - Math.abs((Number(item.duration) || 0) - expected) };
    }
    const rawTitle = String(item?.title || '');
    const rawChannel = String(item?.channel || item?.author || '');
    const name = baseTitle(rawTitle);
    const fullNameClean = clean(rawTitle);
    const channel = artist(rawChannel);
    const channelCompact = channel.replace(/ /g, '');
    const duration = Number(item?.duration) || 0;

  // The requested artist counts when they are anywhere in the credit list, not only first
  // ("Tommy Ice, Promoting Sounds, guardin" is still Promoting Sounds' song).
  const listed = (hay, needle) => !!needle && (hay === needle || (' ' + hay + ' ').includes(' ' + needle + ' '));
  const exactArtist = crew.some((a, i) =>
    listed(channel, a) ||
    channelCompact === crewCompact[i] ||
    channelCompact.startsWith(crewCompact[i] + 'music') ||
    channelCompact.startsWith(crewCompact[i] + 'vevo')
  );
    const artistInTitle = crew.some(a => (' ' + name + ' ').includes(' ' + a + ' ')) ||
      (' ' + fullNameClean + ' ').includes(' ' + clean(track?.artist) + ' ');
    const matchedTitle = wantedTitles.find(wt => (' ' + name + ' ').includes(' ' + wt + ' ')) || '';
    const titleInName = !!matchedTitle;

    const liveOrEdit = isLiveOrEdit(item, track);
    const lengthClose = expected && duration && Math.abs(expected - duration) <= 8;
    const radioEditAsked = RADIO_EDIT_RE.test(String(track?.title || '')) && lengthClose;
    const conflicting = EDITION_REGEXES.some(({ re, word }) => {
      const inItem = re.test(fullNameClean), inTrack = re.test(clean(track?.title));
      // The request says "Radio Edit"/"Edit" and this upload is the same length: it is that song, not missing an edit.
      if (!inItem && inTrack && radioEditAsked && /\b(?:edit|radio edit|radio version|edited)\b/.test(word)) return false;
      return inItem !== inTrack;
    });

    const delta = expected && duration ? Math.abs(expected - duration) : 0;
    const wrongLength = duration < 20 || (expected && delta > Math.max(25, expected * 0.14));

    // Mashups, medleys and "song x song" blends contain the title and artist but are a different recording.
    const songPart = rawTitle.toLowerCase().split(/\s[-–—]\s/).slice(1).join(' - ') || rawTitle.toLowerCase();
    const blend = /\b(mashup|mash up|medley|megamix|bootleg|blend|vs|versus)\b/.test(fullNameClean) ||
      (/\s(x|×)\s/.test(` ${songPart.split(String(track?.artist || '').toLowerCase()).join(' ')} `) &&
        !/\s(x|×)\s/.test(` ${String(track?.title || '').toLowerCase()} `) &&
        !crew.some(a => songPart.includes(a)));
    const unwanted = liveOrEdit || blend || (UNWANTED_TITLE_RE.test(fullNameClean) && !UNWANTED_TITLE_RE.test(clean(track?.title)));

    // Single-word title disambiguation ("Boots" must not match "Boots & Boys",
    // but "Kesha - Boots (Audio)" and "Kesha - Rainbow - Audio" DO match).
    const afterDash = rawTitle.split(/\s[-–—]\s/).slice(1).join(' ');
    let core = stripBenignTags(afterDash || rawTitle, matchedTitle || title);
    for (const prefix of [...crew, clean(track?.artist)]) {
      if (prefix && core.startsWith(prefix + ' ')) core = core.slice(prefix.length + 1).trim();
    }
    const checkTitle = matchedTitle || title;
    const ambiguous = checkTitle.split(' ').length === 1 && core !== checkTitle;

    const valid = titleInName && (exactArtist || artistInTitle) && !conflicting && !wrongLength && !unwanted && !ambiguous;

    // Official studio audio signals vs music video / fan lyric signals.
    const isTopic = /\btopic\b/i.test(rawChannel);
    const isOfficialAudio = /\b(?:official\s+audio|audio)\b/i.test(rawTitle) && !/\b(?:music\s+video|official\s+video)\b/i.test(rawTitle);
    const isMusicVideo = /\b(?:official\s+(?:music\s+)?video|music\s+video|from\s+.*\bfilm\b)\b/i.test(rawTitle);
    const isFanLyrics = !exactArtist && /\b(?:lyrics?|lyric\s+video|subtitulada|traducida)\b/i.test(rawTitle);
    const isFanCopy = !exactArtist && FAN_COPY_RE.test(rawTitle) && !FAN_COPY_RE.test(String(track?.title || ''));
    // An upload by someone other than the artist, their label or YouTube's studio channel that adds unexplained
    // words in brackets is a different recording more often than not: "Bowser's Castle (Des Moines)" was a concert
    // video (Belmont, 2026-12-11). Harmless additions (Official Audio, HQ, Lyrics, Explicit…) don't count.
    const extraTag = !exactArtist && !isTopic && unexplainedTag(rawTitle, track);
    // A record label's channel with the band in the title is an official upload (Pure Noise Records, Mutant League).
    const isLabel = !exactArtist && artistInTitle && LABEL_CHANNEL_RE.test(rawChannel);

    const why = valid
      ? [
          exactArtist ? 'artist’s own channel' : 'artist in title',
          isTopic ? 'official Topic channel' : '',
          isOfficialAudio ? 'official audio' : '',
          isMusicVideo ? 'music video' : '',
          delta ? `${Math.round(delta)} s length difference` : 'same length',
        ].filter(Boolean).join(', ')
      : [
          !titleInName ? 'title differs' : '',
          !(exactArtist || artistInTitle) ? 'different artist' : '',
          liveOrEdit || conflicting ? 'live performance or edit' : '',
          wrongLength ? 'wrong length' : '',
          blend ? 'not the song (mashup, reaction…)' : '',
          ambiguous ? 'ambiguous title' : '',
        ].filter(Boolean).join(', ');

    let score = 0;
    if (valid) {
      // The artist's own upload titled with just the song name and the same length is their official art track.
      const artTrack = exactArtist && !isMusicVideo && (core === checkTitle || name === checkTitle) && delta <= 3;
      score = 100
        + (exactArtist ? 35 : 0)
        + (isTopic ? 40 : 0)
        + (artTrack ? 30 : 0)
        + (isOfficialAudio ? (exactArtist || isTopic ? 28 : 10) : 0)
        + (item.verified ? 6 : 0)
        + (delta <= 2 ? 22 : delta <= 4 ? 16 : delta <= 10 ? 8 : 0)
        - (isMusicVideo ? 24 : 0)
        - (isFanLyrics ? 14 : 0)
        - (isFanCopy ? 30 : 0)
        - (extraTag ? 45 : 0)
        + (isLabel ? 18 : 0)
        // Seconds off the real length usually mean a video intro/outro or a different edit: each one past 3 counts triple.
        - delta - Math.max(0, delta - 3) * 2;
      if (score < 1) score = 1;
    }

    return { ...item, why, score };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
}

export function chooseAudioFormat(formats, { quality = 'high', canPlay = () => true } = {}) {
  const list = formats.filter(f =>
    /^audio\//.test(f.mime || '') &&
    /^https:\/\//.test(f.url || '') &&
    canPlay(f.mime + (f.codec && !f.mime.includes('codecs=') ? `; codecs="${f.codec}"` : ''))
  );
  const effective = f => (Number(f.bitrate) || 0) * (/opus/.test(f.mime + ' ' + f.codec) ? 1.15 : 1);
  list.sort((a, b) => effective(b) - effective(a));
  if (quality === 'low') return list.at(-1) || null;
  if (quality === 'standard') {
    const mid = list.filter((f) => { const b = Number(f.bitrate) || 0; return b >= 64000 && b <= 160000; });
    return mid[0] || list.at(-1) || list[0] || null;
  }
  return list[0] || null;
}

// A bounded race expands to additional servers only when earlier ones fail.
// A low-bitrate result stays available as a last resort instead of winning first.
export function raceAudioSources(sources, attempt, { signal, concurrency = 4, quality = 'high', qualityWait = 900 } = {}) {
  return new Promise((resolve, reject) => {
    let cursor = 0, active = 0, finished = false, fallback = null, qualityTimer;
    const cleanup = () => { clearTimeout(qualityTimer); signal?.removeEventListener('abort', abort); };
    const win = value => { if (finished) return; finished = true; cleanup(); resolve(value); };
    const abort = () => { if (finished) return; finished = true; cleanup(); reject(new DOMException('Playback cancelled', 'AbortError')); };
    const pump = () => {
      if (finished) return;
      if (signal?.aborted) { abort(); return; }
      while (active < concurrency && cursor < sources.length) {
        const source = sources[cursor++]; active++;
        Promise.resolve().then(() => attempt(source)).then(value => {
          if (finished || !value) return;
          const mid = quality === 'standard' && value.bitrate >= 96000 && value.bitrate <= 160000;
          if (quality === 'low' || mid || ((quality !== 'standard') && (value.bitrate >= 96000 || value.lossless))) win(value);
          else {
            if (!fallback || value.bitrate > fallback.bitrate) fallback = value;
            if (!qualityTimer) qualityTimer = setTimeout(() => win(fallback), qualityWait);
          }
        }, () => {}).finally(() => {
          active--;
          if (finished) return;
          if (cursor === sources.length && active === 0) {
            if (fallback) win(fallback);
            else { finished = true; cleanup(); reject(new Error('No matching playable source')); }
          } else pump();
        });
      }
      if (!sources.length) { finished = true; cleanup(); reject(new Error('No audio sources configured')); }
    };
    signal?.addEventListener('abort', abort, { once: true });
    pump();
  });
}
