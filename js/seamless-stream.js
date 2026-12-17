// seamless-stream.js — Gapless playback: every song goes into ONE continuous audio stream.
//
// Why: on iPhone each new song used to be a new `src` on the <audio> element. That always leaves a gap, and with
// the screen locked iOS can refuse to start the new source. Here the element plays a (Managed)MediaSource and the
// next song's audio (already downloaded in full by track-prefetch) is appended right behind the current one, so
// the element never stops: no gap, no new source in the background, and an instant skip to a ready song.
//
// The player keeps thinking in songs: while the stream is active, the element's currentTime, duration and buffered
// are reported relative to the current song (own-property accessors that shadow HTMLMediaElement's), and the
// player is told when playback crosses into the next song.
//
// Proven before it was built: two complete relay songs (4.0 MB + 5.8 MB AAC) appended in 'sequence' mode formed one
// 608 s range, and playback crossed the 248.7 s boundary with no pause and no 'waiting' event (Chromium, 2026-12-11).

const AAC = 'audio/mp4; codecs="mp4a.40.2"';

function mediaSourceClass(win = globalThis) {
  // Safari (iPhone 17.1+) has ManagedMediaSource; desktop and Android browsers have MediaSource.
  return win.ManagedMediaSource || win.MediaSource || null;
}

/** Can this browser play songs back to back from one stream? Only AAC/MP4 is used (it plays everywhere). */
export function seamlessSupported(win = globalThis) {
  const MS = mediaSourceClass(win);
  try { return !!(MS && typeof MS.isTypeSupported === 'function' && MS.isTypeSupported(AAC)); } catch { return false; }
}

/** Only MP4/AAC songs go into the stream (Opus/WebM songs keep the classic path). */
export function streamableMime(mime = '', blobType = '') {
  const t = String(mime || blobType || '').toLowerCase();
  return !t || /mp4|m4a|aac/.test(t);
}

const proto = globalThis.HTMLMediaElement?.prototype;
const native = proto ? {
  currentTime: Object.getOwnPropertyDescriptor(proto, 'currentTime'),
  duration: Object.getOwnPropertyDescriptor(proto, 'duration'),
  buffered: Object.getOwnPropertyDescriptor(proto, 'buffered'),
} : null;

const isQuota = (e) => e?.name === 'QuotaExceededError' || /quota/i.test(String(e?.message || ''));
/** Safari throws this when a SourceBuffer will not move, not because the stream itself is broken. */
export const isInvalidState = (e) => e?.name === 'InvalidStateError' || /invalid state/i.test(String(e?.message || ''));

const INTRO_SAVE_BYTES = 196608; // matches intro-cache.js INTRO_BYTES

/** The relay URL for the rest of one exact upload: that video id, no other uploads to switch to. */
export function continueUrl(u, vid) {
  try {
    const url = new URL(u);
    url.searchParams.set('id', vid);
    url.searchParams.delete('alt');
    return url.toString();
  } catch { return u; }
}

/** How long to wait before trying to queue the next song again, given the seconds left in the current one. */
export function roomRetryMs(left) {
  if (!(left > 0)) return 2000;
  return left > 120 ? 30000 : left > 45 ? 10000 : 3000;
}

export class SeamlessStream {
  /**
   * @param {object} hooks
   *   onBoundary(segment, {skipped}) — playback crossed into `segment` (the player switches to that song)
   *   onEnd(segment) — the last song in the stream reached its end and nothing follows it
   *   onError(err) — the stream broke; the player falls back to its classic path
   *   log(text) — playback report line
   */
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.media = null;
    this.ms = null;
    this.sb = null;
    this.url = '';
    this.segments = []; // {key, start, end, meta}
    this.cur = -1;
    this.queue = Promise.resolve();
    this.ended = false;
    this.skipping = false;
    this.generation = 0;
    this.remoteWas = null;
    this.download = null;
    this.pendingKey = '';
    this.streaming = false;
    this.openTimer = 0;
  }

  get active() { return !!this.media; }
  get current() { return this.segments[this.cur] || null; }
  get upcoming() { return this.segments[this.cur + 1] || null; }
  hasNext(key) { return !!key && this.upcoming?.key === key && this.upcoming.end > this.upcoming.start; }
  rawTime() { return this.media ? native.currentTime.get.call(this.media) : 0; }

  /** Start the stream on `media` with the first song's complete audio. Returns the object URL to assign as src. */
  begin(media, blob, key, meta = {}) {
    const gen = this.open(media);
    this.streaming = false;
    this.firstKey = key;
    this.queue = this.queue.then(() => this.appendBlob(gen, blob, key, meta)).catch(e => this.failIf(gen, e));
    return this.url;
  }

  /**
   * Start the stream on `media` while the first song is still downloading: Spot+ fetches it in ONE request and
   * appends each piece as it arrives, so playback starts on the first chunk. (On iPhone, a plain `src` makes Safari
   * probe the relay with a 2-byte request first and hold back a big reserve before it plays.)
   */
  beginStreaming(media, url, key, meta = {}) {
    const gen = this.open(media);
    this.streaming = true;
    this.firstKey = key;
    this.queue = this.queue.then(() => this.appendStream(gen, url, key, meta)).catch(e => this.failIf(gen, e));
    return this.url;
  }

  open(media) {
    this.detach();
    const MS = mediaSourceClass();
    if (!MS || !native) throw new Error('no MediaSource');
    const gen = ++this.generation;
    this.media = media;
    this.ms = new MS();
    this.segments = [];
    this.cur = 0;
    this.ended = false;
    // ManagedMediaSource on iPhone only opens when the element won't hand itself to AirPlay as a video stream.
    // (Spot+ never uses the stream while AirPlay or Cast is active.)
    if (globalThis.ManagedMediaSource && this.ms instanceof globalThis.ManagedMediaSource) {
      this.remoteWas = media.disableRemotePlayback;
      try { media.disableRemotePlayback = true; } catch { /* older Safari */ }
    }
    this.url = URL.createObjectURL(this.ms);
    this.installShims(media);
    const opened = new Promise((resolve, reject) => {
      const done = () => { clearTimeout(this.openTimer); this.openTimer = 0; resolve(); };
      this.ms.addEventListener('sourceopen', done, {once: true});
      this.openTimer = setTimeout(() => {
        this.openTimer = 0;
        const e = new Error('stream did not open');
        e.transient = true; // a slow wake or rapid skip should fall back once, not ban streaming all session
        reject(e);
      }, 4500);
      this.openTimer.unref?.();
    });
    this.queue = opened.then(() => {
      if (gen !== this.generation) return;
      URL.revokeObjectURL(this.url); // the element holds it now
      this.sb = this.ms.addSourceBuffer(AAC);
      this.sb.mode = 'sequence';
      this.hooks.onOpen?.();
      this.sb.addEventListener('error', () => this.failIf(gen, new Error('stream buffer error')));
      // iPhone (ManagedMediaSource) may drop buffered audio when memory is short: refill before playback gets there.
      this.sb.addEventListener('bufferedchange', () => this.heal('iOS dropped buffered audio'));
    });
    return gen;
  }

  /** Put the next song right behind the current one. Only one song is kept ahead. */
  append(blob, key, meta = {}) {
    if (!this.active || this.hasNext(key) || this.pendingKey === key) return this.queue;
    if (this.noRoom?.key === key && Date.now() < this.noRoom.until) return this.queue; // tried just now, still full
    const gen = this.generation;
    this.pendingKey = key; // the current song may still be downloading: queue this once, not on every check
    const settle = () => { if (this.pendingKey === key) this.pendingKey = ''; };
    this.queue = this.queue.then(() => this.dropFutureNow(gen)).then(() => this.appendBlob(gen, blob, key, meta))
      .then(settle, (e) => { settle(); this.failIf(gen, e); });
    return this.queue;
  }

  /** Remove any song after the current one (the queue changed). */
  dropFuture() {
    if (!this.active || !this.upcoming) return this.queue;
    const gen = this.generation;
    this.queue = this.queue.then(() => this.dropFutureNow(gen)).catch(e => this.failIf(gen, e));
    return this.queue;
  }

  /** Jump to the start of the next song (instant skip). */
  skipToNext() {
    const next = this.upcoming;
    if (!this.active || !next || !(next.end > next.start)) return false;
    this.skipping = true;
    native.currentTime.set.call(this.media, next.start + 0.001);
    this.tick();
    return true;
  }

  /** Call on every timeupdate (and on 'waiting'): moves to the next song when playback crosses into it. */
  tick() {
    if (!this.active || this.cur < 0) return;
    const raw = this.rawTime();
    if (!this.covered(raw)) this.heal('missing audio at the playhead');
    while (this.upcoming && raw >= this.upcoming.start - 0.03 && this.upcoming.end > this.upcoming.start) {
      this.cur++;
      const skipped = this.skipping;
      this.skipping = false;
      this.evictOld();
      this.hooks.onBoundary?.(this.current, {skipped});
      if (!this.active) return;
    }
    const seg = this.current;
    if (seg && seg.complete && !this.upcoming && !this.ended && seg.end > seg.start && raw >= seg.end - 0.25) {
      this.ended = true;
      this.hooks.onEnd?.(seg);
    }
  }

  /** Is there audio from `raw` to the end of the current song (or the next 20 s)? */
  covered(raw = this.rawTime()) {
    const seg = this.current;
    if (!seg || !seg.complete || !this.sb || raw >= seg.end - 0.3) return true;
    const want = Math.min(seg.end - 0.3, raw + 20);
    const b = native.buffered.get.call(this.media);
    for (let i = 0; i < b.length; i++) if (b.start(i) <= raw + 0.25 && b.end(i) >= want) return true;
    return false;
  }

  /** Put back audio iOS removed: the current song (and the queued one) are appended again in place. */
  heal(why) {
    const seg = this.current;
    if (!this.active || !seg?.complete || !seg.blob || this.healing || this.covered()) return;
    if (Date.now() - (this.lastHeal || 0) < 2500) return;
    this.healing = true; this.lastHeal = Date.now();
    const gen = this.generation;
    this.hooks.log?.(`gapless: ${why}, refilling "${seg.meta?.title || seg.key}"`);
    this.queue = this.queue.then(async () => {
      if (gen !== this.generation || !this.sb) return;
      if (seg !== this.current) return;
      const keep = this.segments.slice(this.cur);
      // Safari may reject a seek while parsing a segment. Verify placement
      // before removing playable bytes. Never truncate metadata on refusal.
      const sb = this.sb;
      try {
        await this.whenIdle(() => {
          if (gen !== this.generation || seg !== this.current) return;
          sb.timestampOffset = seg.start;
          sb.remove(seg.start, Infinity);
        });
      } catch (e) {
        if (e?.name !== 'InvalidStateError' && !/invalid state/i.test(e?.message || '')) throw e;
        this.hooks.log?.('gapless: refill skipped, Safari kept the buffer');
        return;
      }
      if (gen !== this.generation || sb !== this.sb || seg !== this.current) return;
      this.segments.length = this.cur;
      for (const part of keep) {
        if (!part.blob || gen !== this.generation) break;
        const bytes = await part.blob.arrayBuffer();
        if (gen !== this.generation || !this.sb) return;
        const start = this.bufferedEnd();
        try { await this.appendWithRoom(bytes); } catch (e) {
          if (isQuota(e) && part !== keep[0]) { this.hooks.log?.('gapless: no room to refill the next song, it will start normally'); break; }
          throw e;
        }
        this.segments.push({...part, start: this.segments.length === this.cur ? seg.start : start, end: this.bufferedEnd()});
      }
      this.ended = false;
      if (this.media && this.covered()) native.currentTime.set.call(this.media, this.rawTime()); // nudge a stalled element on
    }).catch((e) => this.failIf(gen, e)).finally(() => { this.healing = false; });
  }

  /** Near the end of the last song with nothing after it (a 'waiting' here is the end, not a stall). */
  atEnd() {
    const seg = this.current;
    return !!(seg && seg.complete && !this.upcoming && seg.end > seg.start && this.rawTime() >= seg.end - 1.0);
  }

  /** Leave the stream: give the element back its normal properties. The caller then assigns a normal src. */
  detach() {
    if (!this.media) return;
    const media = this.media;
    this.generation++;
    clearTimeout(this.openTimer);
    this.openTimer = 0;
    try { this.download?.abort(); } catch { /* already done */ }
    this.download = null;
    this.pendingKey = '';
    this.removeShims(media);
    if (this.remoteWas !== null) { try { media.disableRemotePlayback = this.remoteWas; } catch { /* ignore */ } }
    this.remoteWas = null;
    this.media = null;
    this.joinRace = null;
    // Give the audio memory back now: iPhones count buffers of streams not yet garbage-collected, and skipping
    // through songs quickly filled it ("The quota has been exceeded", 2026-12-12).
    try { if (this.sb && this.ms?.readyState === 'open') { if (this.sb.updating) this.sb.abort(); this.ms.removeSourceBuffer(this.sb); } } catch { /* already closing */ }
    this.sb = null;
    try { if (this.ms?.readyState === 'open') this.ms.endOfStream(); } catch { /* closing anyway */ }
    this.ms = null;
    this.segments = [];
    this.cur = -1;
    this.skipping = false;
  }

  // ---------- internals ----------

  async appendBlob(gen, blob, key, meta) {
    if (gen !== this.generation || !this.sb) return;
    const bytes = await blob.arrayBuffer();
    if (gen !== this.generation || !this.sb) return;
    const start = this.bufferedEnd();
    const upcoming = this.cur >= 0 && this.segments.length > this.cur;
    try {
      await this.appendWithRoom(bytes);
    } catch (e) {
      // No room for the next song even after clearing played audio (iPhones keep little, less with the screen off):
      // leave it out. It then starts the normal way, from memory, instead of the whole stream giving up (2026-12-12).
      if (!isQuota(e) || !upcoming) throw e;
      if (gen !== this.generation || !this.sb) return;
      try { this.sb.timestampOffset = this.bufferedEnd(); } catch { /* updating */ }
      // Room frees as the current song plays. Try again sooner as its end nears, so the next song is queued the moment
      // it fits: with the screen off, iOS may not let a song start any other way (5.5.4).
      const left = this.current ? this.current.end - this.rawTime() : 60, wait = roomRetryMs(left);
      const again = this.noRoom?.key === key;
      this.noRoom = {key, until: Date.now() + wait, warned: again && !!this.noRoom.warned};
      if (!again) this.hooks.log?.(`gapless: no room to queue "${meta.title || key}" yet, trying again as the song plays`);
      else if (left < 30 && !this.noRoom.warned) { this.noRoom.warned = true; this.hooks.log?.(`gapless: still no room for "${meta.title || key}" with ${Math.round(left)} s left`); }
      return;
    }
    if (gen !== this.generation) return;
    const end = this.bufferedEnd();
    if (!(end > start + 1)) throw new Error('song did not append');
    this.segments.push({key, start, end, meta, complete: true, blob});
    this.ended = false;
    this.hooks.log?.(`gapless: queued "${meta.title || key}" (${Math.round(end - start)} s)`);
  }

  async appendStream(gen, url, key, meta) {
    if (gen !== this.generation || !this.sb) return;
    const t0 = Date.now();
    // Spot+ 4.0/5.2.1: the song's opening may be in hot RAM or IndexedDB (read in parallel with sourceopen).
    // Play it now; fetch only the rest of the SAME file behind it.
    let intro = meta.intro && meta.intro.bytes?.byteLength ? meta.intro : null;
    if (!intro && meta.introPromise) {
      try {
        const fetched = await meta.introPromise;
        if (gen !== this.generation || !this.sb) return;
        if (fetched && fetched.bytes?.byteLength) intro = fetched;
      } catch { /* proceed with normal stream */ }
    }
    const from = intro ? intro.bytes.byteLength : 0;
    const urls = [url, ...(meta.hedge || [])].map((u) => (intro ? continueUrl(u, intro.vid) : u));
    const start = this.bufferedEnd();
    const seg = {key, start, end: start, meta, complete: false};
    this.segments.push(seg);
    const all = []; // the whole song, kept to refill the stream if iOS drops buffered audio
    if (intro) {
      const head = new Uint8Array(intro.bytes);
      await this.appendWithRoom(head);
      if (gen !== this.generation) return;
      seg.end = Math.max(seg.end, this.bufferedEnd());
      all.push(head);
      meta.onIntroUsed?.(intro);
      this.hooks.log?.(`gapless: first audio from the saved opening in ${Date.now() - t0} ms`);
      try { meta.onOpening?.(); } catch { /* the player starts from these bytes */ }
    }
    // Fetch the rest now, but do not append it until Safari has a chance to play the opening.
    // Keeping the buffer updating through the whole file held the playing event until the download finished
    // (iPhone report, 2026-12-14: bytes at 86 ms, sound at 1,361 ms).
    const [won] = await Promise.all([
      this.race(gen, urls, {from, intro, onResponse: meta.onResponse}),
      intro && this.letPlaybackStart(gen),
    ]).catch((e) => {
      if (gen === this.generation && intro && e?.introMismatch) meta.onIntroBad?.(e.message);
      throw e;
    });
    if (!won) return;
    const {reader, first, from: winner, headers} = won;
    if (winner !== urls[0]) this.hooks.log?.(`gapless: ${new URL(winner).host.split('.')[0]} answered first`);
    let parts = [first], size = first.byteLength, isFirst = !intro;
    all.push(first);
    let saved = !!intro || !meta.onIntro;
    const stop = () => { reader.cancel().catch(() => {}); };
    const flush = async () => {
      if (!size) return;
      const buf = new Uint8Array(size);
      let at = 0;
      for (const p of parts) { buf.set(p, at); at += p.byteLength; }
      parts = []; size = 0;
      await this.appendWithRoom(buf, {pace: this.segments[this.cur] === seg});
      if (gen === this.generation) seg.end = Math.max(seg.end, this.bufferedEnd());
    };
    let got = first.byteLength;
    for (;;) {
      if (!saved && got >= INTRO_SAVE_BYTES) { saved = true; try { meta.onIntro(headers, all); } catch { /* storage full */ } }
      // The first read can already contain several seconds of audio. Do not
      // block playback on the next network chunk in that case.
      if (size >= (isFirst ? 40960 : 262144)) {
        await flush();
        if (gen !== this.generation) return stop();
        if (isFirst) {
          this.hooks.log?.(`gapless: first audio in ${Date.now() - t0} ms`);
          try { meta.onOpening?.(); } catch { /* player retries play */ }
          await this.letPlaybackStart(gen);
        }
        isFirst = false;
      }
      const {done, value} = await reader.read();
      if (gen !== this.generation) return stop();
      if (done) break;
      parts.push(value); all.push(value); size += value.byteLength; got += value.byteLength;
    }
    await flush();
    if (gen !== this.generation) return;
    if (!(seg.end > seg.start + 1)) {
      const e = new Error('song did not append');
      if (got < 32768) e.network = true; // truncated server reply, not a broken browser decoder
      throw e;
    }
    if (!saved && got >= INTRO_SAVE_BYTES) { try { meta.onIntro(headers, all); } catch { /* storage full */ } }
    seg.complete = true;
    seg.blob = new Blob(all, {type: 'audio/mp4'});
    this.download = null;
    this.ended = false;
    this.hooks.log?.(`gapless: streamed "${meta.title || key}" (${Math.round(seg.end - seg.start)} s in ${Date.now() - t0} ms${intro ? ', opening from the phone' : ''})`);
  }

  /**
   * Ask the first URL; if it hasn't sent any audio within HEDGE_MS, also ask the next one (and so on). The first to
   * deliver audio wins and the others are cancelled. A relay that hangs used to cost up to 12 s (WebKit, 2026-12-11).
   */
  race(gen, urls, {from = 0, intro = null, onResponse} = {}) {
    const HEDGE_MS = intro ? 1600 : 700; // A local opening already covers the wait.
    return new Promise((resolve, reject) => {
      const live = new Map(); let done = false, launched = 0, failed = 0, timer = 0;
      const finish = (value, err) => {
        if (done) return; done = true; clearTimeout(timer); clearTimeout(deadline); this.joinRace = null;
        for (const [u, c] of live) if (!value || u !== value.from) { try { c.abort(); } catch { /* gone */ } }
        if (value) { this.download = live.get(value.from); resolve(value); } else { this.download = null; reject(err); }
      };
      const launch = () => {
        if (done || launched >= urls.length) return;
        const u = urls[launched++], ctrl = new AbortController();
        live.set(u, ctrl);
        (async () => {
          const res = await fetch(u, {signal: ctrl.signal, cache: 'no-store', ...(from ? {headers: {Range: `bytes=${from}-`}} : {})});
          if (done || gen !== this.generation) { ctrl.abort(); return; }
          if (!res.ok || !res.body) {
            res.body?.cancel?.().catch?.(() => {});
            onResponse?.(u, res.status, res.headers?.get?.('retry-after'));
            throw new Error(`stream download failed (${res.status})`);
          }
          if (intro) {
            // The rest must be the same file as the saved opening: same upload, format and length, starting where it ends.
            const range = res.headers.get('content-range') || '';
            const vid = res.headers.get('x-spotplus-video') || '';
            const itag = res.headers.get('x-spotplus-itag') || '';
            if (res.status !== 206 || range.indexOf(`bytes ${from}-`) !== 0 || !range.endsWith(`/${intro.total}`)
              || (vid && vid !== intro.vid) || (itag && intro.itag && itag !== intro.itag)) {
              res.body.cancel?.().catch?.(() => {});
              const e = new Error(`saved opening no longer matches (${res.status} ${range || 'no range'} ${vid})`);
              e.introMismatch = true;
              throw e;
            }
          }
          const reader = res.body.getReader();
          let chunk;
          do { chunk = await reader.read(); } while (!chunk.done && !chunk.value?.byteLength);
          if (chunk.done) throw new Error('stream sent no audio');
          if (gen !== this.generation) { ctrl.abort(); return finish(null, new Error('replaced')); }
          if (done) { reader.cancel().catch(() => {}); return; }
          onResponse?.(u, res.status);
          finish({reader, first: chunk.value, from: u, headers: res.headers});
        })().catch((e) => {
          if (e && typeof e === 'object') e.network = true; // a server or connection failure, not the audio engine
          live.delete(u);
          if (done) return;
          if (++failed >= urls.length) {
            if (!intro) e.triedUrls = urls.slice(0, launched);
            finish(null, e);
          }
          else { clearTimeout(timer); launch(); arm(); } // a fast failure moves straight on to the next region
        });
      };
      const arm = () => { clearTimeout(timer); if (launched < urls.length) timer = setTimeout(() => { launch(); arm(); }, HEDGE_MS); };
      // Detaching must stop every pending request and disarm the hedge timer.
      const deadline = setTimeout(() => finish(null, Object.assign(new Error('audio response timed out'),
        {network: true, triedUrls: intro ? null : urls.slice(0, launched)})), intro ? 8500 : 5500);
      this.download = {abort: () => finish(null, new Error('replaced'))};
      // A region that just said it has the song ready joins the race at once (instead of restarting the stream).
      this.joinRace = (u) => {
        if (done || !u || live.has(u)) return false;
        if (intro) u = continueUrl(u, intro.vid);
        const at = urls.indexOf(u, launched);
        if (at >= 0) urls.splice(at, 1);
        else if (urls.slice(0, launched).includes(u)) return false;
        urls.splice(launched, 0, u);
        launch(); arm();
        return true;
      };
      launch(); arm();
    });
  }

  async dropFutureNow(gen) {
    if (gen !== this.generation || !this.sb) return;
    const cur = this.current;
    if (!cur || !this.upcoming) return;
    await this.whenIdle(() => this.sb.remove(cur.end, Infinity));
    this.segments.length = this.cur + 1;
    this.sb.timestampOffset = cur.end; // the next append starts right where the current song ends
    this.ended = false;
  }

  /** Give the element one turn to start from bytes already appended, before the next append keeps the buffer busy. */
  letPlaybackStart(gen) {
    const media = this.media;
    if (!media?.addEventListener || gen !== this.generation) return Promise.resolve();
    if (!media.paused && (media.readyState || 0) >= 2) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        media.removeEventListener('playing', finish);
        media.removeEventListener('canplay', finish);
        resolve();
      };
      const timer = setTimeout(finish, 400);
      media.addEventListener('playing', finish, {once: true});
      media.addEventListener('canplay', finish, {once: true});
    });
  }

  /** Append; if memory is full, remove the audio already played (right now, not after this task) and try once more. */
  async appendWithRoom(bytes, {pace = false} = {}) {
    const sb = this.sb;
    try {
      await this.whenIdle(() => this.sb.appendBuffer(bytes));
    } catch (e) {
      if (!isQuota(e) || !sb || this.sb !== sb) throw e;
      // Keep only the last 15 s already heard (for a quick look back); the rest of what was played goes, even of the
      // current song: iPhones often hold just one song (2026-12-12 report). The song's copy in memory refills it.
      const raw = this.media ? this.rawTime() : 0;
      const keepFrom = raw - 15;
      if (keepFrom > 1) await this.whenIdle(() => this.sb.remove(0, keepFrom));
      // Nothing heard to clear: iPhones free the last stream's memory a moment after it closes, so a brand-new
      // stream can be "full" for a second (2026-12-12 report). Wait and retry instead of falling back (2.6 s+).
      for (let tries = keepFrom > 1 ? 1 : 3; ; tries--) {
        if (sb !== this.sb) return;
        try { await this.whenIdle(() => sb.appendBuffer(bytes)); return; } catch (again) {
          if (!isQuota(again) || !this.sb) throw again;
          if (tries <= 1 && pace) { await this.paceAppend(bytes, again); return; }
          if (tries <= 1) throw again;
          await new Promise((r) => setTimeout(r, 350));
          if (!this.sb) throw again;
        }
      }
    }
  }

  /**
   * Still full, but there is plenty of song buffered ahead of the playhead (a long song, or iOS's small audio memory):
   * the download is simply ahead of the music. Wait for the music to catch up, free what was heard, and append then,
   * instead of abandoning the stream (2026-12-13 report: "the cure", 297 s, fell back and stalled with the screen off).
   * Gives up only when little is left to play and there is still no room.
   */
  async paceAppend(bytes, quotaError) {
    const sb = this.sb;
    const ahead = () => this.bufferedEnd() - (this.media ? this.rawTime() : 0);
    let waited = 0;
    while (this.sb === sb && ahead() > 8 && waited < 600000) {
      await new Promise((r) => setTimeout(r, 2000));
      waited += 2000;
      if (this.sb !== sb) return;
      const heardTo = (this.media ? this.rawTime() : 0) - 15;
      try {
        if (heardTo > 1) await this.whenIdle(() => this.sb.remove(0, heardTo));
        await this.whenIdle(() => this.sb.appendBuffer(bytes));
        if (waited >= 4000) this.hooks.log?.(`gapless: memory full, waited ${Math.round(waited / 1000)} s for the music to catch up`);
        return;
      } catch (again) {
        if (!isQuota(again)) throw again;
      }
    }
    if (this.sb !== sb) return;
    throw quotaError;
  }

  /** Keep the previous song (for a quick restart) and drop anything older; `hard` drops the previous one too. */
  evictOld(hard = false) {
    // Songs already played give back their in-memory copy too (each is a whole song, 3–8 MB). Keeping them all made a
    // long gapless session grow until iOS closed the app in the background and Apple Music took over the lock screen
    // (2026-12-13 report: playback stopped silently ~4 min into "Without You", came back at 0 s).
    for (let i = 0; i < this.cur - (hard ? 0 : 1); i++) if (this.segments[i]) this.segments[i].blob = null;
    const keepFrom = this.segments[Math.max(0, this.cur - (hard ? 0 : 1))]?.start || 0;
    if (!this.sb || keepFrom < 5) return;
    this.queue = this.queue.then(() => this.whenIdle(() => this.sb?.remove(0, keepFrom - 1))).catch(() => {});
  }

  bufferedEnd() {
    const b = this.sb?.buffered;
    return b && b.length ? b.end(b.length - 1) : (this.segments.at(-1)?.end || 0);
  }

  whenIdle(action) {
    return new Promise((resolve, reject) => {
      const sb = this.sb;
      if (!sb) return resolve();
      const run = () => {
        if (sb !== this.sb) return resolve();
        const done = () => { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); resolve(); };
        const bad = () => { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); reject(new Error('stream update failed')); };
        sb.addEventListener('updateend', done);
        sb.addEventListener('error', bad);
        try { action(); if (!sb.updating) done(); } catch (e) { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); reject(e); }
      };
      if (sb.updating) sb.addEventListener('updateend', run, {once: true}); else run();
    });
  }

  /** An error from a stream that was already replaced (a new song started) is not this stream's error. */
  failIf(gen, err) { if (gen === this.generation) this.fail(err); }

  fail(err) {
    if (!this.active) return;
    this.hooks.log?.(`gapless: ${err?.message || err} — back to normal playback`);
    this.hooks.onError?.(err);
  }

  offset() { return this.current?.start || 0; }

  /** A song's length: what's in the stream once complete; while it downloads, its known length. */
  segLength(seg) {
    if (seg.complete) return seg.end - seg.start;
    const known = Number(seg.meta?.duration) || 0;
    return known > 0 ? known : Infinity;
  }

  installShims(media) {
    const self = this;
    Object.defineProperty(media, 'currentTime', {
      configurable: true,
      get() { return Math.max(0, native.currentTime.get.call(media) - self.offset()); },
      set(v) {
        const seg = self.current;
        const len = seg ? self.segLength(seg) : Infinity;
        native.currentTime.set.call(media, self.offset() + Math.max(0, Math.min(Number(v) || 0, len - 0.05)));
      },
    });
    Object.defineProperty(media, 'duration', {
      configurable: true,
      get() {
        const seg = self.current;
        const len = seg ? self.segLength(seg) : 0;
        return len > 0 && Number.isFinite(len) ? len : native.duration.get.call(media);
      },
    });
    Object.defineProperty(media, 'buffered', {
      configurable: true,
      get() {
        const seg = self.current;
        const raw = native.buffered.get.call(media);
        if (!seg) return raw;
        const ranges = [];
        for (let i = 0; i < raw.length; i++) {
          const s = Math.max(raw.start(i), seg.start), e = Math.min(raw.end(i), seg.end);
          if (e > s) ranges.push([s - seg.start, e - seg.start]);
        }
        return {length: ranges.length, start: i => ranges[i][0], end: i => ranges[i][1]};
      },
    });
  }

  removeShims(media) {
    for (const name of ['currentTime', 'duration', 'buffered']) {
      try { delete media[name]; } catch { /* not ours */ }
    }
  }
}
