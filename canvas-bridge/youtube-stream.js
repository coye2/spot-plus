// /stream: resolve a YouTube video id to a direct audio URL from Cloudflare's edge.
// Browser clients can no longer rely on public Invidious/Piped CORS mirrors (most are
// down or return 403). The bridge talks to YouTube InnerTube (VISIONOS, then ANDROID_VR / IOS) and
// server-side Invidious/Piped mirrors, returning direct URLs + mirror alternatives.
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};
const reply = (data, status = 200, maxAge = 0) => new Response(JSON.stringify(data), {
  status,
  headers: {...headers, 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store'},
});

// YouTube keeps changing which app identities it serves full audio to without extra tokens. yt-dlp tracks
// this closely: since Aug 17, 2026 links issued to ANDROID_VR 1.65.10 are refused, and IOS links stop after
// the first chunk unless the request carries a PO token. VISIONOS needs neither YouTube's JavaScript nor a
// PO token, so it goes first; the others stay as fallbacks, and callers can check a link before using it.
const VISIONOS_VERSION = '1.02';
const VISIONOS_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
// 1.43.32, not 1.65.x: newer ANDROID_VR versions get SABR-only streams (as Metrolist's InnerTubeX notes).
const ANDROID_VR_VERSION = '1.43.32';
const ANDROID_VR_UA = `com.google.android.apps.youtube.vr.oculus/${ANDROID_VR_VERSION} (Linux; U; Android 12; en_US; Quest 3; Build/SQ3A.220605.009.A1; Cronet/107.0.5284.2)`;
const IOS_VERSION = '21.26.4';
const IOS_UA = `com.google.ios.youtube/${IOS_VERSION} (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)`;
const API_UA = 'SpotPlus/2.0 (https://coye2.github.io/spot-plus/)';
const PLAYER = 'https://www.youtube.com/youtubei/v1/player';
const VISITOR = 'https://youtubei.googleapis.com/youtubei/v1/visitor_id';

const PROFILES = {
  visionos: {number: '101', ua: VISIONOS_UA, client: {clientName: 'VISIONOS', clientVersion: VISIONOS_VERSION, deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', osName: 'visionOS', osVersion: '26.5.23O471', userAgent: VISIONOS_UA}},
  android_vr: {number: '28', ua: ANDROID_VR_UA, client: {clientName: 'ANDROID_VR', clientVersion: ANDROID_VR_VERSION, deviceMake: 'Oculus', deviceModel: 'Quest 3', androidSdkVersion: 32, osName: 'Android', osVersion: '12', userAgent: ANDROID_VR_UA}},
  ios: {number: '5', ua: IOS_UA, client: {clientName: 'IOS', clientVersion: IOS_VERSION, deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82', userAgent: IOS_UA}},
};
// VISIONOS first; ANDROID_VR 1.43.32 as the fallback (1.65.10 was refused from 2026-08-17). IOS links need a
// PO token to stream past the first chunk, so it is no longer asked: it only made refused songs slow to fail.
// Every link is still checked at the end of the file before use (see youtube-relay.js).
export const PROFILE_ORDER = ['visionos', 'android_vr'];

// Prefer AAC for InstantPlay on iPhone; Opus is fine elsewhere when the client asks.
export const AUDIO_ITAGS = {aac: 140, opus: 251, opus70: 250, opus50: 249, aacLow: 139};

let visitorData = '';
let visitorFetched = 0;

function clientContext(profile = 'visionos', visitor = visitorData) {
  const client = {...(PROFILES[profile] || PROFILES.visionos).client, hl: 'en', gl: 'US'};
  if (visitor) client.visitorData = visitor;
  return {client};
}

export async function ensureVisitor(fetcher = fetch, {force = false, signal} = {}) {
  if (visitorData && !force && Date.now() - visitorFetched < 6 * 3600e3) return visitorData;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetcher(VISITOR, {
      method: 'POST',
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      headers: {'Content-Type': 'application/json', 'User-Agent': VISIONOS_UA},
      body: JSON.stringify({context: {client: {clientName: 'VISIONOS', clientVersion: VISIONOS_VERSION}}}),
    });
    if (!response.ok) return visitorData;
    const data = await response.json();
    const next = data?.responseContext?.visitorData || '';
    if (next) { visitorData = next; visitorFetched = Date.now(); }
    return visitorData;
  } catch { return visitorData; }
  finally { clearTimeout(timer); }
}

export function pickAudioFormat(formats, {preferAac = false, order: wanted = null} = {}) {
  const direct = (formats || []).filter(f =>
    typeof f?.url === 'string' && f.url.startsWith('https://') &&
    String(f.mimeType || f.type || '').toLowerCase().startsWith('audio/'));
  if (!direct.length) return null;
  const order = wanted || (preferAac
    ? [AUDIO_ITAGS.aac, AUDIO_ITAGS.opus, AUDIO_ITAGS.opus70, AUDIO_ITAGS.opus50]
    : [AUDIO_ITAGS.opus, AUDIO_ITAGS.aac, AUDIO_ITAGS.opus70, AUDIO_ITAGS.opus50]);
  for (const itag of order) {
    const hit = direct.find(f => Number(f.itag) === itag);
    if (hit) return hit;
  }
  return direct.sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0))[0];
}

function asAlt(format, fallbackEngine = 'bridge') {
  return {
    url: format.url,
    mime: String(format.mimeType || format.type || 'audio/mp4'),
    bitrate: Number(format.bitrate) || (Number(format.itag) === 251 ? 160000 : 128000),
    itag: Number(format.itag) || null,
    kind: 'bridge',
    instance: 'https://spot-plus-canvas.pwr97pnmkn.workers.dev',
    engine: fallbackEngine,
    fast: true,
  };
}

export function shapeStream(format, videoId, engine = 'bridge', alternatives = []) {
  const mime = String(format.mimeType || format.type || 'audio/mp4');
  return {
    url: format.url,
    mime,
    bitrate: Number(format.bitrate) || (Number(format.itag) === 251 ? 160000 : 128000),
    itag: Number(format.itag) || null,
    length: Number(format.contentLength) || 0,
    duration: Number(format.approxDurationMs) > 0 ? Number(format.approxDurationMs) / 1000 : 0,
    videoId,
    kind: 'bridge',
    instance: 'https://spot-plus-canvas.pwr97pnmkn.workers.dev',
    engine,
    fast: true,
    alternatives,
  };
}

// validate(stream) -> true when the link really serves the whole file; a link that fails it is skipped
// and the next client is tried.
/** A new YouTube visitor identity of its own (not shared), for a parallel lookup. '' if YouTube didn't give one. */
export async function freshVisitor(fetcher = fetch, {signal} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetcher(VISITOR, {method: 'POST', signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      headers: {'Content-Type': 'application/json', 'User-Agent': VISIONOS_UA},
      body: JSON.stringify({context: {client: {clientName: 'VISIONOS', clientVersion: VISIONOS_VERSION}}})});
    if (!response.ok) return '';
    return (await response.json())?.responseContext?.visitorData || '';
  } catch { return ''; } finally { clearTimeout(timer); }
}

// visitor: use this visitor identity instead of the shared one (parallel lookups each bring their own).
// retryLogin: on a bot check, fetch a new shared identity and ask again (off for parallel lookups).
export async function innertubeStream(videoId, {fetcher, preferAac, order = null, validate = null, profiles = PROFILE_ORDER, signal, visitor, retryLogin = true, rounds = 3, budgetMs = 9000}) {
  if (visitor === undefined) await ensureVisitor(fetcher, {signal});
  const vd = () => (visitor === undefined ? visitorData : visitor);
  const attempt = async (profile) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const {ua, number, client} = PROFILES[profile];
    try {
      const response = await fetcher(PLAYER, {
        method: 'POST',
        signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': ua,
          'X-YouTube-Client-Name': number,
          'X-YouTube-Client-Version': client.clientVersion,
          'Origin': 'https://www.youtube.com',
          'Accept-Language': 'en-US,en;q=0.9',
          ...(vd() ? {'X-Goog-Visitor-Id': vd()} : {}),
        },
        body: JSON.stringify({
          context: clientContext(profile, vd()),
          videoId,
          contentCheckOk: true,
          racyCheckOk: true,
        }),
      });
      if (!response.ok) return {error: `HTTP ${response.status}`};
      const data = await response.json();
      const status = data?.playabilityStatus?.status || '';
      if (status && status !== 'OK') {
        return {error: status, reason: data?.playabilityStatus?.reason || '', login: status === 'LOGIN_REQUIRED'};
      }
      const formats = data?.streamingData?.adaptiveFormats || data?.streamingData?.formats || [];
      const picked = pickAudioFormat(formats, {preferAac, order});
      if (!picked) return {error: 'No direct audio URL'};
      // Include a companion AAC fallback when Opus was chosen so Safari/constrained decoders stay covered.
      const extra = [];
      if (!preferAac && Number(picked.itag) !== AUDIO_ITAGS.aac) {
        const aac = pickAudioFormat(formats, {preferAac: true});
        if (aac && aac.url !== picked.url) extra.push(asAlt(aac, `innertube-${profile}`));
      }
      const stream = shapeStream(picked, videoId, `innertube-${profile}`, extra);
      // Prefer the player-reported timeline over file-size estimates on Safari.
      const seconds = Number(data?.videoDetails?.lengthSeconds) || stream.duration;
      if (Number.isFinite(seconds) && seconds > 0 && seconds < 86400) stream.duration = seconds;
      return {stream};
    } catch (error) {
      return {error: String(error?.message || error).slice(0, 160)};
    } finally { clearTimeout(timer); }
  };

  // YouTube's bot check ("Sign in to confirm you're not a bot", LOGIN_REQUIRED) is aimed at Cloudflare's addresses,
  // and each request leaves from a different one: about 7 in 10 get through (live sample, 2026-12-11). So a refused
  // song gets up to `rounds` passes over the clients, each with a fresh visitor, inside a time budget. A video that
  // is truly unavailable (UNPLAYABLE, ERROR) is not retried.
  let firstFailure = null;
  const started = Date.now();
  const names = profiles.filter(name => PROFILES[name]);
  for (let round = 0; round < (retryLogin ? rounds : 1); round++) {
    let refusedByBotCheck = false;
    for (const profile of names) {
      if (signal?.aborted) return {error: 'Playback request cancelled'};
      if (round > 0 && Date.now() - started > budgetMs) return firstFailure || {error: 'No audio'};
      let result = await attempt(profile);
      if (result.login && retryLogin) {
        refusedByBotCheck = true;
        await ensureVisitor(fetcher, {force: true, signal});
        result = await attempt(profile);
      }
      if (result.stream && validate && !(await Promise.resolve(validate(result.stream)).catch(() => false))) {
        result = {error: `YouTube refused the ${profile} link past the first chunk`, login: true};
        refusedByBotCheck = true;
      }
      if (result.stream) { if (round > 0) result.stream.retries = round; return result; }
      if (result.login) refusedByBotCheck = true;
      firstFailure ||= result;
    }
    if (!refusedByBotCheck) break; // unavailable, not refused: another round won't help
    await ensureVisitor(fetcher, {force: true, signal});
  }
  return firstFailure || {error: 'No audio'};
}

const MIRROR_BASES = [
  ['invidious', 'https://yt.chocolatemoo53.com'],
  ['invidious', 'https://inv.nadeko.net'],
  ['invidious', 'https://invidious.nerdvpn.de'],
  ['invidious', 'https://yewtu.be'],
  ['piped', 'https://pipedapi.adminforge.de'],
  ['piped', 'https://api.piped.private.coffee'],
  ['piped', 'https://pipedapi.kavin.rocks'],
  ['piped', 'https://pipedapi.reallyaweso.me'],
];

async function mirrorStream(videoId, {fetcher, preferAac}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const attempts = MIRROR_BASES.map(async ([kind, base]) => {
      if (kind === 'invidious') {
        const response = await fetcher(`${base}/api/v1/videos/${videoId}?fields=adaptiveFormats,title,error`, {
          signal: controller.signal,
          headers: {'Accept': 'application/json', 'User-Agent': API_UA},
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const formats = (data.adaptiveFormats || [])
          .filter(f => String(f.type || '').startsWith('audio/'))
          .map(f => ({
            url: f.url || `${base}/latest_version?id=${videoId}&itag=${f.itag}&local=true`,
            mimeType: f.type,
            bitrate: Number(f.bitrate) || 0,
            itag: Number(f.itag) || 0,
          }));
        const picked = pickAudioFormat(formats, {preferAac});
        if (!picked) throw new Error('No audio');
        return shapeStream(picked, videoId, base);
      }
      const response = await fetcher(`${base}/streams/${videoId}`, {
        signal: controller.signal,
        headers: {'Accept': 'application/json', 'User-Agent': API_UA},
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const formats = (data.audioStreams || []).map(s => ({
        url: s.url,
        mimeType: s.mimeType || '',
        bitrate: Number(s.bitrate) || 0,
        itag: Number(s.itag) || 0,
      }));
      const picked = pickAudioFormat(formats, {preferAac});
      if (!picked) throw new Error('No audio');
      return shapeStream(picked, videoId, base);
    });
    return {stream: await Promise.any(attempts.map(p => p.then(stream => {
      if (!stream?.url) throw new Error('empty');
      return stream;
    })))};
  } catch (error) {
    return {error: String(error?.message || error).slice(0, 160)};
  } finally { clearTimeout(timer); }
}

export async function youtubeStream(request, {fetcher = fetch, cache, waitUntil = () => {}} = {}) {
  const url = new URL(request.url);
  const id = (url.searchParams.get('id') || '').trim();
  if (!/^[\w-]{11}$/.test(id)) return reply({error: 'Provide a YouTube video id'}, 400);
  const preferAac = url.searchParams.get('aac') === '1' || url.searchParams.get('format') === 'aac';
  const key = new Request(`${url.origin}/stream?id=${id}&aac=${preferAac ? '1' : '0'}`);
  const cached = await cache?.match(key);
  if (cached) return cached;

  // Run InnerTube and server-side mirror fallback together; prefer InnerTube when both answer,
  // and attach mirror fallback as an alternative in case googlevideo URLs are IP-restricted.
  const mirrorPromise = mirrorStream(id, {fetcher, preferAac}).catch(() => ({error: 'mirror failed'}));
  const innertube = await innertubeStream(id, {fetcher, preferAac});
  const mirror = await (innertube.stream
    ? Promise.race([mirrorPromise, new Promise(resolve => setTimeout(() => resolve(null), 150))])
    : mirrorPromise);

  let stream = innertube.stream || mirror?.stream || null;
  if (innertube.stream && mirror?.stream && mirror.stream.url !== innertube.stream.url) {
    stream = {
      ...innertube.stream,
      alternatives: [
        ...(innertube.stream.alternatives || []),
        asAlt({url: mirror.stream.url, mimeType: mirror.stream.mime, bitrate: mirror.stream.bitrate, itag: mirror.stream.itag}, mirror.stream.engine),
      ],
    };
  }
  if (!stream) return reply({error: 'No audio server answered', detail: mirror?.error || innertube.error || ''}, 503);

  const result = reply(stream, 200, 300);
  if (cache) waitUntil(cache.put(key, result.clone()).catch(() => {}));
  return result;
}
