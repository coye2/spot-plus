// Spot+ service worker: offline app shell, cached cover art, and HTTP Range support for cached audio.
// v40 includes version 2 account snapshots and incomplete-collection preservation.
const SHELL_CACHE = 'spotplus-shell-v6040';
const IMG_CACHE = 'spotplus-img-v1';
const AUDIO_CACHE = 'spotplus-audio-v1';
const KEEP = [SHELL_CACHE, IMG_CACHE, AUDIO_CACHE, 'spotplus-live-voice-v1'];
const SHELL = [
  './js/gate.js', './js/maintenance.js', './js/automix.js', './js/connectivity.js', './js/feature-flags.js', './js/request-scheduler.js',
  './js/vehicle/drive-bridge.js', './js/vehicle/gateway-pairing.js', './js/vehicle/microbridge-protocol.js', './js/vehicle/microbridge-client.js',
  './js/playback/spotify-capabilities.js', './js/playback/spotify-auth.js', './js/playback/spotify-device.js', './js/playback/spotify-provider.js',
  './js/ui-engine.js', './js/interface-rules.js', './js/theme-pack.js', './js/cover-flow.js', './js/autoeq.js', './js/dsp.js', './js/sonic.js', './js/resonance.js', './js/lyrics-engine.js', './js/lyrics-lookup.js', './js/ios-launch-fix.js', './js/moments.js', './js/moments-engine.js', './js/moments-social.js', './js/moments-director.js', './css/moments.css', './js/visualizer.js', './js/audio-studio-ui.js', './css/spotplus-ui.css',
  './css/ui-shared.css', './css/ui-new.css', './css/ui-tints.css', './css/music-video.css', './css/ui-vinyl.css', './css/ui-neon.css', './css/ui-minimal.css', './css/ui-amp.css', './css/ui-pocket.css', './css/ui-tape.css', './css/ui-aero.css', './css/ui-glass.css', './css/ui-stream.css', './css/ui-hifi.css', './css/ui-wave.css', './css/ui-pulse.css', './css/ui-atlas.css', './css/ui-radio.css', './css/ui-jukebox.css', './css/ui-media.css', './css/ui-infinity.css', './css/ui-controls.css', './css/studio.css', './css/ui-editions.css', './fonts/vt323.woff2', './fonts/permanent-marker.woff2', './fonts/oswald.woff2', './fonts/fraunces.woff2', './css/now-dj.css', './css/dj-session.css', './css/settings.css',
  './js/playback-telemetry.js', './js/source-router.js', './js/memory-engine.js', './js/buffer-engine.js', './js/predictive-pipeline.js',
  './js/profile-photo.js', './js/backgrounds.js', './js/background-catalog.js', './css/backgrounds.css',
  './js/audio-selection.js','./js/player-colors.js','./js/spotify-stats.js','./js/listening-history.js','./js/history-import-worker.js','./js/rewind.js','./js/stats-api.js','./js/canvas-cache.js','./js/jam.js','./js/jam-mesh.js','./js/relay-sync.js','./js/spotify-links.js','./js/vendor/nostr-sign.js','./js/onboarding.js','./js/notify.js','./js/landing.js','./js/fx.js','./js/spoken.js','./js/generator.js','./js/mixes.js','./js/library-sync.js','./js/live-stats.js','./js/access-policy.js','./js/access.js','./js/access-ui.js','./js/support-prompts.js','./js/referral.js','./js/changelog.js','./js/cors-probe.js','./js/pitch-worklet.js','./js/boot.js','./css/landing.css','./icons/shot-home.webp','./icons/shot-coll.webp','./icons/shot-jam.webp','./js/vendor/qrcode.js','./css/rewind.css','./css/polish.css',
  './js/playback-policy.js', './js/playback-optimizer.js',
  './js/canvas.js','./js/video-loops.js','./js/player-gestures.js','./js/account-setup.js','./js/dj-recognition.js','./js/live-voice.js','./js/live-voice-worker.js','./js/device-voice.js','./js/version.js','./js/vendor/phonon/phonon.js','./js/vendor/phonon/cpu/remote-76VW7A46.js','./js/dj-dialogue.js','./js/vendor/supertonic-text.js',
  ...['afterhours','daylight','classic'].map(host=>'./audio/dj/'+host+'/preview.mp3'),
  './css/app-shell.css','./css/dj-voice.css','./css/dj-polish.css','./css/ui-fixes.css','./css/v6.css','./js/week.js','./js/taste.js','./js/song-info.js','./js/blend.js','./js/shell.js','./js/dj-voice.js','./js/dj-hosts.js','./js/audio-buffer.js','./js/seamless-stream.js', './js/intro-cache.js', './js/intro-warm.js', './js/song-comments.js', './js/comments-ui.js', './css/comments.css', './js/account.js', './js/session-check.js', './js/discovery.js',
  './js/folders.js',
  './css/account.css', './js/spotify-account.js', './js/spotify-reader.js',
  './', './index.html', './css/style.css', './css/experience.css', './css/themes.css', './css/refinements.css', './css/fonts.css', './fonts/inter-latin-wght-normal.woff2', './js/app.js', './js/api.js', './js/player.js', './js/track-prefetch.js', './js/playback-log.js', './js/yt-embed.js','./js/sponsorblock.js', './js/search-rank.js', './js/feed.js', './js/playlist-art.js', './js/spotify-artists.js', './js/rating.js', './js/snake.js', './js/share-card.js', './js/spotify-open.js', './js/search-suggest.js', './js/store.js', './js/library.js', './js/dj.js', './js/music-video.js', './js/dj-session.js', './js/dj-script.js', './js/local-model.js', './js/model-worker.js', './js/themes.js', './js/spotify.js', './js/spotify-import.js', './js/spotify-import-worker.js', './js/vendor/fflate.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
];
const SHELL_PATHS = new Set(SHELL.map((path) => new URL(path, self.location.href).pathname));

function parseByteRange(header, total) {
  if (!header || !/^bytes=/i.test(header)) return null;
  const spec = header.replace(/^bytes=/i, '').split(',')[0].trim();
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match || (!match[1] && !match[2])) return { invalid: true };
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true };
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
    return { unsatisfiable: true };
  }
  return { start, end };
}

async function serveCachedAudioRange(req) {
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(req.url);
  if (!hit) return new Response('Not found', { status: 404 });
  const rangeHeader = req.headers?.get?.('Range');
  const contentType = hit.headers?.get?.('Content-Type') || 'audio/mp4';
  if (!rangeHeader) {
    const headers = new Headers(hit.headers);
    headers.set('Accept-Ranges', 'bytes');
    return new Response(hit.body, { status: 200, headers });
  }
  const blob = await hit.blob();
  const total = blob.size;
  const parsed = parseByteRange(rangeHeader, total);
  if (!parsed || parsed.invalid || parsed.unsatisfiable) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}`, 'Accept-Ranges': 'bytes' },
    });
  }
  const slice = blob.slice(parsed.start, parsed.end + 1, contentType);
  return new Response(slice, {
    status: 206,
    headers: {
      'Content-Type': contentType,
      'Content-Range': `bytes ${parsed.start}-${parsed.end}/${total}`,
      'Content-Length': String(parsed.end - parsed.start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('install', (e) => {
  // A new shell must bypass the browser's still-fresh copies from the old release.
  const fresh = SHELL.map(path => new Request(new URL(path,self.location.href),{cache:'reload'}));
  // 4.7.2: check every file arrived whole before keeping it, so a download cut off on a weak connection can't leave a
  // broken app in the offline copy (a failed install just keeps the previous version until next time).
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => Promise.all(fresh.map(async (r) => {
    const res = await fetch(r);
    if (!res.ok) throw new Error(`install: ${res.status} ${r.url}`);
    const body = await res.clone().arrayBuffer();
    // Only refuse an empty file: Safari can report a compressed length, so comparing sizes could block every update.
    if (!body.byteLength) throw new Error(`install: empty ${r.url}`);
    await c.put(r, res);
  }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('spotplus-') && !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()).then(() => self.clients.matchAll({type: 'window'})).then((cs) => Promise.all(cs.map((c) => c.navigate(c.url).catch(() => null)))));
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Versioned app shell: open immediately from cache; a new worker installs the next complete version.
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/__preview_worker/')) return;
    if (url.pathname.includes('/__offline/')) {
      e.respondWith(serveCachedAudioRange(req));
      return;
    }
    // Opening a userscript is a document navigation too. It must return the
    // actual script, never the app shell (which renders broken at a /js/ URL).
    // Ignore both old cache entries and HTTP cache when installing/updating it.
    const base = new URL('./', self.location.href);
    if (['js/spotplus-spotify.user.js','js/spotplus-spotify.meta.js'].some(path => url.pathname === new URL(path,base).pathname)) {
      e.respondWith(fetch(new Request(req,{cache:'no-store'})).catch(() => new Response('The Spot+ helper could not download. Go back to Spot+, check your connection, and try again.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));
      return;
    }
    e.respondWith((async () => {
      const appDocument = req.mode === 'navigate' && [base.pathname,new URL('index.html',base).pathname].includes(url.pathname);
      if (!SHELL_PATHS.has(url.pathname) && !appDocument) {
        try { return await fetch(req); } catch { return new Response('Offline', { status: 503 }); }
      }
      const cache = await caches.open(SHELL_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true }) || (appDocument ? await cache.match('./index.html') : null);
      if (hit && !(req.mode==='cors' && hit.type==='opaque')) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) { try { await cache.put(req, res.clone()); } catch { /* iOS quota full */ } }
        return res;
      } catch { return new Response('Offline', { status: 503 }); }
    })());
    return;
  }

  // Cover art from Deezer's CDN: cache-first so your library looks right offline.
  if (/(^|\.)dzcdn\.net$/.test(url.hostname) && req.destination === 'image') {
    e.respondWith((async () => {
      const cache = await caches.open(IMG_CACHE);
      const hit = await cache.match(req);
      if (hit && !(req.mode==='cors' && hit.type==='opaque')) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone()).then(() => trim(IMG_CACHE, 600)).catch(() => {});
        return res;
      } catch { return Response.error(); }
    })());
  }
  // Everything else (Deezer API, audio streams, lyrics) goes straight to the network.
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '#/home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const win = list[0];
    if (win) { win.postMessage({ type: 'open', url }); return win.focus(); }
    return self.clients.openWindow('./' + url);
  }));
});
