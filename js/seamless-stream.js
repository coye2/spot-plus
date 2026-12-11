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
  }

  get active() { return !!this.media; }
  get current() { return this.segments[this.cur] || null; }
  get upcoming() { return this.segments[this.cur + 1] || null; }
  hasNext(key) { return !!key && this.upcoming?.key === key && this.upcoming.end > this.upcoming.start; }
  rawTime() { return this.media ? native.currentTime.get.call(this.media) : 0; }

  /** Start the stream on `media` with the first song's complete audio. Returns the object URL to assign as src. */
  begin(media, blob, key, meta = {}) {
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
      this.ms.addEventListener('sourceopen', resolve, {once: true});
      setTimeout(() => reject(new Error('stream did not open')), 3000); // fall back quickly if this phone won't open it
    });
    this.queue = opened.then(() => {
      if (gen !== this.generation) return;
      URL.revokeObjectURL(this.url); // the element holds it now
      this.sb = this.ms.addSourceBuffer(AAC);
      this.sb.mode = 'sequence';
      this.sb.addEventListener('error', () => this.fail(new Error('stream buffer error')));
    }).then(() => this.appendBlob(gen, blob, key, meta)).catch(e => this.fail(e));
    return this.url;
  }

  /** Put the next song right behind the current one. Only one song is kept ahead. */
  append(blob, key, meta = {}) {
    if (!this.active || this.hasNext(key)) return this.queue;
    const gen = this.generation;
    this.queue = this.queue.then(() => this.dropFutureNow(gen)).then(() => this.appendBlob(gen, blob, key, meta)).catch(e => this.fail(e));
    return this.queue;
  }

  /** Remove any song after the current one (the queue changed). */
  dropFuture() {
    if (!this.active || !this.upcoming) return this.queue;
    const gen = this.generation;
    this.queue = this.queue.then(() => this.dropFutureNow(gen)).catch(e => this.fail(e));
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
    while (this.upcoming && raw >= this.upcoming.start - 0.03 && this.upcoming.end > this.upcoming.start) {
      this.cur++;
      const skipped = this.skipping;
      this.skipping = false;
      this.evictOld();
      this.hooks.onBoundary?.(this.current, {skipped});
      if (!this.active) return;
    }
    const seg = this.current;
    if (seg && !this.upcoming && !this.ended && seg.end > seg.start && raw >= seg.end - 0.25) {
      this.ended = true;
      this.hooks.onEnd?.(seg);
    }
  }

  /** Near the end of the last song with nothing after it (a 'waiting' here is the end, not a stall). */
  atEnd() {
    const seg = this.current;
    return !!(seg && !this.upcoming && seg.end > seg.start && this.rawTime() >= seg.end - 1.0);
  }

  /** Leave the stream: give the element back its normal properties. The caller then assigns a normal src. */
  detach() {
    if (!this.media) return;
    const media = this.media;
    this.generation++;
    this.removeShims(media);
    if (this.remoteWas !== null) { try { media.disableRemotePlayback = this.remoteWas; } catch { /* ignore */ } }
    this.remoteWas = null;
    this.media = null;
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
    try {
      await this.whenIdle(() => this.sb.appendBuffer(bytes));
    } catch (e) {
      if (e?.name !== 'QuotaExceededError') throw e;
      // Memory is full: drop everything before the current song and try once more.
      this.evictOld(true);
      await this.whenIdle(() => {});
      await this.whenIdle(() => this.sb.appendBuffer(bytes));
    }
    if (gen !== this.generation) return;
    const end = this.bufferedEnd();
    if (!(end > start + 1)) throw new Error('song did not append');
    this.segments.push({key, start, end, meta});
    this.ended = false;
    this.hooks.log?.(`gapless: queued "${meta.title || key}" (${Math.round(end - start)} s)`);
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

  /** Keep the previous song (for a quick restart) and drop anything older; `hard` drops the previous one too. */
  evictOld(hard = false) {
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
        const done = () => { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); resolve(); };
        const bad = () => { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); reject(new Error('stream update failed')); };
        sb.addEventListener('updateend', done);
        sb.addEventListener('error', bad);
        try { action(); if (!sb.updating) done(); } catch (e) { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); reject(e); }
      };
      if (sb.updating) sb.addEventListener('updateend', run, {once: true}); else run();
    });
  }

  fail(err) {
    if (!this.active) return;
    this.hooks.log?.(`gapless: ${err?.message || err} — back to normal playback`);
    this.hooks.onError?.(err);
  }

  offset() { return this.current?.start || 0; }

  installShims(media) {
    const self = this;
    Object.defineProperty(media, 'currentTime', {
      configurable: true,
      get() { return Math.max(0, native.currentTime.get.call(media) - self.offset()); },
      set(v) {
        const seg = self.current;
        const len = seg ? seg.end - seg.start : Infinity;
        native.currentTime.set.call(media, self.offset() + Math.max(0, Math.min(Number(v) || 0, len - 0.05)));
      },
    });
    Object.defineProperty(media, 'duration', {
      configurable: true,
      get() {
        const seg = self.current;
        return seg && seg.end > seg.start ? seg.end - seg.start : native.duration.get.call(media);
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
