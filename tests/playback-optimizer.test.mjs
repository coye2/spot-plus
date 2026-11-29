import test from 'node:test';
import assert from 'node:assert/strict';
import {
  configureAudioSession,
  selectPreconnectOrigins,
  bufferedFraction,
  SeekCoalescer,
  computeGaplessDelayMs,
  GaplessScheduler,
  IntentPrewarmGuard,
} from '../js/playback-optimizer.js';

function makeLocalStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

test('configureAudioSession sets playback mode on iOS 17+ Safari and stays safe when unsupported', () => {
  const iosNav = { audioSession: { type: 'auto' } };
  const res = configureAudioSession(iosNav);
  assert.deepEqual(res, { supported: true, type: 'playback' });
  assert.equal(iosNav.audioSession.type, 'playback');

  const unsupported = configureAudioSession({});
  assert.deepEqual(unsupported, { supported: false, type: '' });

  const throwingNav = {
    audioSession: {
      get type() { return 'ambient'; },
      set type(_) { throw new TypeError('read-only'); },
    },
  };
  assert.deepEqual(configureAudioSession(throwingNav), { supported: false, type: '' });
});

test('selectPreconnectOrigins deduplicates, filters HTTPS only, and caps to requested limit', () => {
  const origins = selectPreconnectOrigins([
    'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev/yta',
    'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev/match',
    'http://insecure.example.com',
    'not-a-url',
    'https://spot-plus-relay-de.pwr97pnmkn.workers.dev',
    'https://spot-plus-canvas.pwr97pnmkn.workers.dev',
  ], 2);
  assert.deepEqual(origins, [
    'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev',
    'https://spot-plus-relay-de.pwr97pnmkn.workers.dev',
  ]);
});

test('bufferedFraction measures accurate buffered headroom across multi-range buffers and Safari fallback duration', () => {
  const mkRanges = (pairs) => ({
    length: pairs.length,
    start: (i) => pairs[i][0],
    end: (i) => pairs[i][1],
  });

  // Active playhead inside second buffered range
  const media = {
    currentTime: 65,
    duration: 200,
    buffered: mkRanges([[0, 30], [50, 120]]),
  };
  assert.equal(bufferedFraction(media), 0.6);

  // Safari fragmented MP4 missing/NaN duration falls back to knownDuration
  const safariMedia = {
    currentTime: 10,
    duration: Number.NaN,
    buffered: mkRanges([[0, 45]]),
  };
  assert.equal(bufferedFraction(safariMedia, 180), 0.25);

  // Empty buffer returns 0
  assert.equal(bufferedFraction({ currentTime: 0, duration: 200, buffered: mkRanges([]) }), 0);
});

test('SeekCoalescer executes first seek immediately (0ms) and coalesces rapid burst seeks to latest target', () => {
  let clock = 1000;
  let nextTimerId = 1;
  const timers = new Map();
  const committed = [];

  const coalescer = new SeekCoalescer({
    windowMs: 110,
    now: () => clock,
    setTimer: (fn, ms) => {
      const id = nextTimerId++;
      timers.set(id, { fn, runAt: clock + ms });
      return id;
    },
    clearTimer: (id) => { timers.delete(id); },
  });

  // First seek fires immediately with 0ms delay
  assert.equal(coalescer.schedule(20, (t) => committed.push(t)), true);
  assert.deepEqual(committed, [20]);

  // Rapid burst within 110ms window coalesces to final target (50)
  clock = 1030;
  assert.equal(coalescer.schedule(30, (t) => committed.push(t)), false);
  clock = 1055;
  assert.equal(coalescer.schedule(40, (t) => committed.push(t)), false);
  clock = 1080;
  assert.equal(coalescer.schedule(50, (t) => committed.push(t)), false);
  assert.deepEqual(committed, [20]);
  assert.equal(coalescer.hasPending(), true);
  assert.equal(timers.size, 1);

  // Fire timer -> only latest position commits
  clock = 1120;
  for (const [id, entry] of [...timers]) { timers.delete(id); entry.fn(); }
  assert.deepEqual(committed, [20, 50]);
  assert.equal(coalescer.hasPending(), false);

  // Cancel discards pending seeks cleanly (e.g., track change)
  clock = 1150;
  coalescer.schedule(75, (t) => committed.push(t));
  coalescer.cancel();
  assert.equal(coalescer.hasPending(), false);
  assert.equal(timers.size, 0);
});

test('GaplessScheduler computes playbackRate-scaled handoff delay and fires accurately near track end', () => {
  // Too far from end (> 2.0s) -> null
  assert.equal(computeGaplessDelayMs({ currentTime: 100, duration: 180, playbackRate: 1 }), null);
  // Short track -> null
  assert.equal(computeGaplessDelayMs({ currentTime: 0.8, duration: 1.2, playbackRate: 1 }), null);
  // 1.0s left at 1x speed with 0.14s lead -> 860ms
  assert.equal(computeGaplessDelayMs({ currentTime: 179.0, duration: 180, playbackRate: 1 }), 860);
  // 1.0s left at 2x speed with 0.14s*2 lead -> (1.0 - 0.28)/2 = 360ms
  assert.equal(computeGaplessDelayMs({ currentTime: 179.0, duration: 180, playbackRate: 2 }), 360);

  const scheduled = [];
  let fired = 0;
  const scheduler = new GaplessScheduler({
    setTimer: (fn, ms) => { const token = { fn, ms, cleared: false }; scheduled.push(token); return token; },
    clearTimer: (tok) => { tok.cleared = true; },
  });

  assert.equal(scheduler.arm('next-1', { currentTime: 178.5, duration: 180, playbackRate: 1 }, () => { fired++; }), true);
  assert.equal(scheduler.isArmed(), true);
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].ms, 1360);

  // Re-arming cancels previous timer cleanly
  scheduler.arm('next-1', { currentTime: 179.5, duration: 180, playbackRate: 1 }, () => { fired++; });
  assert.equal(scheduled[0].cleared, true);
  assert.equal(scheduled[1].ms, 360);

  scheduled[1].fn();
  assert.equal(fired, 1);
  assert.equal(scheduler.isArmed(), false);
});

test('IntentPrewarmGuard allows crisp taps, dedupes repeats, and blocks scrolling/data-saver/restricted states', () => {
  let clock = 10_000;
  const guard = new IntentPrewarmGuard({ dedupeMs: 15_000, minIntervalMs: 220, maxPerMinute: 3, now: () => clock });

  // Clean tap on another track succeeds
  assert.equal(guard.shouldPrewarm('track-1', { currentTrackId: 'track-0' }), true);
  // Same track immediately deduped
  clock += 500;
  assert.equal(guard.shouldPrewarm('track-1', { currentTrackId: 'track-0' }), false);
  // Currently playing track never prewarmed
  assert.equal(guard.shouldPrewarm('track-0', { currentTrackId: 'track-0' }), false);
  // Save-data, 2G, restricted, scrolling, local/direct all blocked
  assert.equal(guard.shouldPrewarm('track-2', { saveData: true }), false);
  assert.equal(guard.shouldPrewarm('track-2', { effectiveType: 'slow-2g' }), false);
  assert.equal(guard.shouldPrewarm('track-2', { restricted: true }), false);
  assert.equal(guard.shouldPrewarm('track-2', { isPointerScrolling: true }), false);
  assert.equal(guard.shouldPrewarm('track-2', { isLocal: true }), false);
  assert.equal(guard.shouldPrewarm('track-2', { isDirect: true }), false);
  // Too rapid (<220ms) suppressed
  clock += 1000;
  assert.equal(guard.shouldPrewarm('track-2'), true);
  clock += 100;
  assert.equal(guard.shouldPrewarm('track-3'), false);
  // After min interval, hits cap of 3 per minute
  clock += 200;
  assert.equal(guard.shouldPrewarm('track-3'), true);
  clock += 500;
  assert.equal(guard.shouldPrewarm('track-4'), false);
});

test('store hot cache returns consistent settings, vcache, and download lookups even after external localStorage edits', async () => {
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = makeLocalStorage();
  try {
    const store = await import('../js/store.js?opt-cache-test');
    store.setSettings({ quality: 'low' });
    assert.equal(store.getSettings().quality, 'low');

    // External localStorage write must immediately invalidate raw-keyed cache
    globalThis.localStorage.setItem('spotplus.settings', JSON.stringify({ quality: 'high' }));
    assert.equal(store.getSettings().quality, 'high');

    store.setVideoCache('song-1', { id: 'dQw4w9WgXcQ', duration: 213 });
    assert.equal(store.getVideoCache('song-1')?.id, 'dQw4w9WgXcQ');
    globalThis.localStorage.setItem('spotplus.vcache', JSON.stringify({ 'song-1': { id: 'abcdefghijk', duration: 199 } }));
    assert.equal(store.getVideoCache('song-1')?.id, 'abcdefghijk');

    store.addDownload({ id: 'dl-1', title: 'Track', artist: 'Artist' });
    assert.equal(store.isDownloaded('dl-1'), true);
    assert.equal(store.isDownloaded('dl-2'), false);
    globalThis.localStorage.setItem('spotplus.downloads', JSON.stringify([{ id: 'dl-2', title: 'Other', artist: 'Artist' }]));
    assert.equal(store.isDownloaded('dl-1'), false);
    assert.equal(store.isDownloaded('dl-2'), true);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('fx.prepare skips blocking CORS probe when audio graph is inactive and element is uncaptured', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  globalThis.localStorage = makeLocalStorage();
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls++; return new Response(null, { status: 206 }); };
  try {
    const fx = await import('../js/fx.js?opt-fast-prepare');
    const attrs = new Map([['crossorigin', 'anonymous']]);
    const fakeMedia = {
      crossOrigin: 'anonymous',
      removeAttribute(k) { attrs.delete(k); if (k === 'crossorigin') this.crossOrigin = null; },
    };
    const ok = await fx.prepare(fakeMedia, 'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev/yta?id=dQw4w9WgXcQ&fmt=aac');
    assert.equal(ok, true);
    assert.equal(fetchCalls, 0);
    assert.equal(attrs.has('crossorigin'), false);
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
  }
});

test('api.warmRelaySource marks primary region warm and captures X-Spotplus-Duration header', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  globalThis.localStorage = makeLocalStorage();
  globalThis.fetch = async () => new Response(null, {
    status: 206,
    headers: { 'X-Spotplus-Duration': '242' },
  });
  try {
    const api = await import('../js/api.js?opt-warm-relay');
    const primary = api.relayRegionsUp()[0];
    const source = {
      kind: 'ytrelay',
      url: `${primary}/yta?id=dQw4w9WgXcQ&fmt=aac`,
      relayRegion: primary,
      videoId: 'dQw4w9WgXcQ',
      duration: 0,
      warm: false,
    };
    const warmed = await api.warmRelaySource({ id: 'trk-warm-1', title: 'Test', artist: 'Artist' }, source, { regions: 1 });
    assert.equal(warmed.warm, true);
    assert.equal(warmed.relayRegion, primary);
    assert.equal(warmed.duration, 242);
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.fetch = prevFetch;
  }
});
