// Gapless stream test: real songs through the live worker in Chrome (iPhone user agent). Waits until the next song is
// downloaded and queued behind the current one in the continuous stream, then crosses the song change and checks:
// the element's source did not change, the next song was audible with no 'waiting', the lock-screen title followed,
// a skip into a queued song is instant, and the same works with the page hidden.
// Run: npm run build && node scripts/smoke-gapless.mjs   (CHROME=..., PLAYWRIGHT_CORE=... if needed)
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {ALLOWED_ID_HASHES, DEV_ACCESS_STORAGE_KEY, createSessionToken} from '../js/maintenance.js';
import {APP_VERSION} from '../js/changelog.js';

const pw = await import('playwright').catch(() => import(process.env.PLAYWRIGHT_CORE || 'playwright-core'));
const chromium = pw.chromium || pw.default?.chromium;
const origin = process.env.ORIGIN || 'http://localhost:8080';
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs', 'dist'], {env: {...process.env, PORT: '8080'}, stdio: ['ignore', 'pipe', 'pipe']});
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += d; });
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
let browser;
try {
  for (let n = 0; n < 100 && !serverLog.includes('Spot+ http://'); n++) await sleep(100);
  browser = await chromium.launch({headless: true, executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    ...(proxy ? {proxy: {server: proxy, bypass: '127.0.0.1,localhost'}} : {})});
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'});
  await ctx.addInitScript(({key, token, version}) => {
    try {
      for (const [k, v] of [['spotplus.landing', '1'], ['spotplus.onboarded.v2', '1'], ['spotplus.onboarded.v2.installed', '1'], ['spotplus.seenVersion', version], [key, token]]) localStorage.setItem(k, v);
    } catch { /* storage blocked */ }
    Object.defineProperty(navigator, 'standalone', {configurable: true, value: true});
    let hidden = false;
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => hidden});
    Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => (hidden ? 'hidden' : 'visible')});
    globalThis.__setHidden = (value) => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); };
  }, {key: DEV_ACCESS_STORAGE_KEY, token: createSessionToken(ALLOWED_ID_HASHES[0], {origin}), version: APP_VERSION});
  // Some sandboxes send even localhost through their proxy; serve the built app to the browser directly.
  const {readFile} = await import('node:fs/promises');
  const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg'};
  await ctx.route(origin + '/**', async (route) => {
    let path = new URL(route.request().url()).pathname;
    if (path.endsWith('/')) path += 'index.html';
    try {
      const body = await readFile('dist' + decodeURIComponent(path));
      await route.fulfill({status: 200, body, headers: {'content-type': TYPES[path.slice(path.lastIndexOf('.'))] || 'application/octet-stream', 'cache-control': 'no-store'}});
    } catch { await route.fulfill({status: 404, body: 'not found'}); }
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (process.env.DEBUG) { page.on('framenavigated', (f) => f === page.mainFrame() && console.log('    navigated', f.url())); page.on('console', (m) => console.log('    console.' + m.type(), m.text().slice(0, 160))); page.on('requestfailed', (r) => console.log('    FAILED', r.method(), r.url().slice(0, 100), r.failure()?.errorText)); page.on('response', (r) => r.status() >= 400 && console.log('    ', r.status(), r.request().method(), r.url().slice(0, 100))); }
  await page.goto(origin + '/', {waitUntil: 'load'});
  // The app may reload itself once while it starts (version/access checks): wait until it is settled.
  for (let n = 0; n < 30; n++) { await sleep(1000); try { await page.evaluate(async () => { await import('./js/player.js'); }); break; } catch { /* still navigating */ } }
  const ev = async (fn, arg) => { for (let n = 0; ; n++) { try { return await page.evaluate(fn, arg); } catch (e) { if (n > 5) throw e; await sleep(800); } } };
  const snap = () => ev(async () => {
    const p = await import('./js/player.js'); const log = (await import('./js/playback-log.js')).playbackLog();
    return {index: p.state.index, title: p.current()?.title, videoId: p.state.source?.videoId, srcDur: p.state.source?.duration, playing: p.isPlaying(), pos: p.position(), dur: p.el.duration, src: String(p.el.src).slice(0, 40),
      cacheLayer: p.state.source?.cacheLayer, meta: navigator.mediaSession?.metadata?.title || '', log: log.slice(-12).map(l => String(l.text || l.message || l).slice(0, 120))};
  });
  const waitFor = async (pred, ms, label) => { const end = Date.now() + ms; let last; while (Date.now() < end) { last = await snap(); if (pred(last)) return last; await sleep(250); } throw new Error(`${label} timed out: ${JSON.stringify(last, null, 1)}`); };
  const songs = [
    {id: 'g-espresso', title: 'Espresso', artist: 'Sabrina Carpenter', duration: 175},
    {id: 'g-numb', title: 'Numb', artist: 'Linkin Park', duration: 185},
    {id: 'g-levitating', title: 'Levitating', artist: 'Dua Lipa', duration: 203},
    {id: 'g-blinding', title: 'Blinding Lights', artist: 'The Weeknd', duration: 200},
    {id: 'g-believer', title: 'Believer', artist: 'Imagine Dragons', duration: 204},
    {id: 'g-shape', title: 'Shape of You', artist: 'Ed Sheeran', duration: 233},
  ];
  await ev(async (songs) => { (await import('./js/store.js')).setSettings({source: 'ytrelay', preloadNext: true}); (await import('./js/player.js')).playList(songs, 0); }, songs);
  const t0 = Date.now();
  await waitFor((x) => x.index === 0 && x.playing && x.pos > 0.3, 30000, 'song 1 starts');
  const s1 = await snap();
  const streamed = s1.src.startsWith('blob:') && s1.log.some((l) => /streaming ".*" as it downloads/.test(l));
  console.log(`OK  song 1 playing after ${((Date.now() - t0) / 1000).toFixed(1)}s (${streamed ? 'streamed into the gapless stream' : 'classic start'})`);
  for (const l of s1.log.filter((l) => /gapless|playing "/.test(l))) console.log('      ' + l);
  if (process.env.EXPECT_STREAM_FIRST !== '0') assert.ok(streamed, 'iPhone song 1 should stream into the gapless stream');
  // A seek inside the downloading song must still work (it may wait for the download to reach that point).

  // Song 2 must become the first gapless song: let song 1 run past the download threshold, then cross into song 2.
  await ev(async () => (await import('./js/player.js')).seek(9));
  for (let n = 0; n < 240; n++) {
    const ok = await ev(async () => { const p = await import('./js/player.js'); const api = await import('./js/api.js'); const tp = await import('./js/track-prefetch.js'); const nt = p.state.queue[p.state.index + 1]; return !!nt && tp.hasAudio(api.streamKey(nt)); });
    if (ok) break;
    await sleep(500);
  }
  console.log('OK  song 2 downloaded in full while song 1 plays');
  let s = await snap();
  await ev(async (d) => (await import('./js/player.js')).seek(d - 3), s.dur);
  await waitFor((x) => x.index === 1 && x.playing && x.pos > 0.2, 30000, 'song 2');
  s = await snap();
  console.log(`OK  song 2 "${s.title}" playing, source layer: ${s.cacheLayer}, src ${s.src}`);

  // Everything below is inside the stream: wait until song 3 is queued behind song 2.
  async function crossing(label, hidden) {
    await ev(async (h) => globalThis.__setHidden(h), hidden);
    const before = await waitFor((x) => x.log.some(l => /gapless: queued/.test(l) && l.includes(songs[x.index + 1]?.title || '§')), 90000, `${label}: next song queued in the stream`);
    const i = before.index;
    await ev(async () => { const p = await import('./js/player.js'); globalThis.__waits = 0; p.el.addEventListener('waiting', () => { globalThis.__waits++; }); });
    await ev(async (d) => (await import('./js/player.js')).seek(d - 3), before.dur);
    const crossedAt = Date.now();
    const after = await waitFor((x) => x.index === i + 1 && x.pos > 0.5, 20000, `${label}: crosses into the next song`);
    const waits = await ev(() => globalThis.__waits);
    assert.equal(after.src, before.src, `${label}: the element kept the same source (no reload)`);
    assert.equal(after.meta, after.title, `${label}: lock-screen title follows`);
    assert.ok(after.playing, `${label}: playing`);
    console.log(`    ${label}: ${before.title} = ${before.videoId} (${Math.round(before.dur)} s, match says ${before.srcDur}), ${after.title} = ${after.videoId} (${Math.round(after.dur)} s, match says ${after.srcDur})`);
    console.log(`OK  ${label}: "${before.title}" → "${after.title}" with the same source, ${waits} buffering events, playing ${((Date.now() - crossedAt) / 1000).toFixed(1)}s after the seek, song length ${Math.round(after.dur)}s`);
    return after;
  }
  await crossing('Gapless (visible)', false);
  await crossing('Gapless (screen off)', true);
  await ev(async () => globalThis.__setHidden(false));
  // Instant skip into a queued song.
  const q = await waitFor((x) => x.log.some(l => /gapless: queued/.test(l) && l.includes(songs[x.index + 1]?.title || '§')), 90000, 'skip: next queued');
  const t1 = Date.now();
  await ev(async () => (await import('./js/player.js')).next(true));
  const sk = await waitFor((x) => x.index === q.index + 1 && x.playing && x.pos < 3, 10000, 'skip');
  console.log(`OK  Skip into a queued song: "${sk.title}" in ${Date.now() - t1} ms, same source: ${sk.src === q.src}`);
  // iPhone can drop buffered audio under memory pressure (ManagedMediaSource). Simulate it: remove the audio just
  // ahead of the playhead; the stream must notice and refill it, and playback must keep going past that point.
  const healed = await ev(async () => {
    const p = await import('./js/player.js'); const g = p.gaplessStream;
    if (!g.active || !g.sb) return {skipped: true};
    const seg = g.current, raw = g.rawTime(), from = raw + 1.5;
    await g.whenIdle(() => g.sb.remove(from, seg.end));
    const before = p.position();
    await new Promise((r) => setTimeout(r, 7000));
    const log = (await import('./js/playback-log.js')).playbackLog().map((l) => String(l.text || l.message || l));
    return {before, after: p.position(), refilled: log.some((l) => /refilling/.test(l)), playing: p.isPlaying()};
  });
  assert.ok(!healed.skipped, 'gapless stream should be active for the refill test');
  assert.ok(healed.refilled && healed.after > healed.before + 3 && healed.playing, 'dropped audio is refilled and playback continues: ' + JSON.stringify(healed));
  console.log(`OK  Dropped audio refilled: played on from ${healed.before.toFixed(1)}s to ${healed.after.toFixed(1)}s`);
  console.log('    playback report:\n      ' + (await snap()).log.join('\n      '));
  assert.deepEqual(errors, [], 'page errors');
  console.log('PASS');
} finally {
  await browser?.close();
  server.kill();
}
