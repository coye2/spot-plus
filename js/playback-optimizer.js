// playback-optimizer.js — pure, testable playback speed & iOS fluency primitives.
// Zero network side effects, zero DOM requirements, zero fake telemetry.

/**
 * Configure iOS 17+ Safari / standalone PWA AudioSession to 'playback' so Spot+ is treated
 * as a first-class music player (ignores hardware silent switch and integrates cleanly with
 * iOS Now Playing, AirPlay, and lock-screen audio routing). Safe no-op elsewhere.
 */
export function configureAudioSession(nav = globalThis.navigator) {
  try {
    const session = nav?.audioSession;
    if (!session || typeof session !== 'object') return { supported: false, type: '' };
    if (session.type !== 'playback') session.type = 'playback';
    return { supported: true, type: String(session.type || 'playback') };
  } catch {
    return { supported: false, type: '' };
  }
}

/**
 * Pick up to `limit` unique HTTPS relay origins to preconnect early, prioritizing the
 * top-ranked active regions so the first song avoids TCP + TLS handshake latency.
 */
export function selectPreconnectOrigins(regions = [], limit = 2) {
  const out = [];
  const seen = new Set();
  const max = Math.max(0, Number(limit) || 0);
  if (!max || !Array.isArray(regions)) return out;
  for (const raw of regions) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      const origin = new URL(raw).origin;
      if (!origin.startsWith('https://') || seen.has(origin)) continue;
      seen.add(origin);
      out.push(origin);
      if (out.length >= max) break;
    } catch { /* ignore malformed url */ }
  }
  return out;
}

/**
 * Compute the exact buffered fraction [0..1] around the active playhead so scrubbers
 * can display real buffer headroom without guessing.
 */
export function bufferedFraction(media, knownDuration = 0) {
  if (!media) return 0;
  const dur = (Number.isFinite(media.duration) && media.duration > 0)
    ? media.duration
    : (Number.isFinite(knownDuration) && knownDuration > 0 ? knownDuration : 0);
  if (!dur) return 0;
  const buf = media.buffered;
  if (!buf || !buf.length) return 0;
  const cur = Number.isFinite(media.currentTime) ? Math.max(0, media.currentTime) : 0;
  let end = 0;
  try {
    for (let i = 0; i < buf.length; i++) {
      const s = buf.start(i);
      const e = buf.end(i);
      if (cur >= s - 0.5 && cur <= e + 0.25) {
        if (e > end) end = e;
      }
    }
    if (end === 0 && cur < 0.25) {
      end = buf.end(0);
    }
  } catch {
    return 0;
  }
  return Math.max(0, Math.min(1, end / dur));
}

/**
 * Coalesces rapid consecutive seeks (double-tap ±10s bursts, keyboard scrubs, rapid taps)
 * while keeping single seeks instant (0ms). Prevents flooding the YouTube relay with
 * overlapping cancelled HTTP Range requests on iOS cellular.
 */
export class SeekCoalescer {
  constructor({ windowMs = 110, now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id) } = {}) {
    this.windowMs = Math.max(0, Number(windowMs) || 0);
    this._now = now;
    this._setTimer = setTimer;
    this._clearTimer = clearTimer;
    this._lastCommitAt = 0;
    this._timer = null;
    this._pending = null;
  }

  /**
   * Schedule a seek commit. The first seek outside `windowMs` runs immediately (0ms);
   * subsequent seeks inside `windowMs` coalesce and fire once with the latest target.
   */
  schedule(targetSec, commit) {
    if (!Number.isFinite(targetSec) || typeof commit !== 'function') return false;
    const t = this._now();
    const elapsed = t - this._lastCommitAt;
    if (this._timer) {
      this._clearTimer(this._timer);
      this._timer = null;
    }
    if (!this.windowMs || this._lastCommitAt === 0 || elapsed >= this.windowMs) {
      this._pending = null;
      this._lastCommitAt = t;
      commit(targetSec);
      return true;
    }
    this._pending = { targetSec, commit };
    const wait = Math.max(10, this.windowMs - elapsed);
    this._timer = this._setTimer(() => {
      this._timer = null;
      const p = this._pending;
      this._pending = null;
      if (!p) return;
      this._lastCommitAt = this._now();
      p.commit(p.targetSec);
    }, wait);
    this._timer?.unref?.();
    return false;
  }

  /** Immediately execute any pending coalesced seek. */
  flush() {
    if (!this._pending) return false;
    if (this._timer) { this._clearTimer(this._timer); this._timer = null; }
    const p = this._pending;
    this._pending = null;
    this._lastCommitAt = this._now();
    p.commit(p.targetSec);
    return true;
  }

  /** Cancel pending seeks (called on track change / pause / stop). */
  cancel() {
    if (this._timer) { this._clearTimer(this._timer); this._timer = null; }
    this._pending = null;
    this._lastCommitAt = 0;
  }

  hasPending() {
    return !!this._pending;
  }
}

/**
 * Precision gapless transition timing calculator & scheduler.
 * Standard HTMLMediaElement `timeupdate` only ticks ~4x/sec (every 250ms), so naive checks
 * often miss the end-of-track handoff window and cause a 250-500ms dead silence gap.
 * When remaining time drops below `armThresholdSec`, this schedules a high-precision timer
 * targeting `leadSec` before track end (scaled by `playbackRate`).
 */
export function computeGaplessDelayMs({
  currentTime = 0,
  duration = 0,
  playbackRate = 1,
  armThresholdSec = 2.0,
  leadSec = 0.14,
} = {}) {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 1.5) return null;
  const rate = Number.isFinite(playbackRate) && playbackRate > 0.25 ? playbackRate : 1;
  const remainingSec = duration - Math.max(0, currentTime);
  if (remainingSec <= 0.01 || remainingSec > armThresholdSec * rate) return null;
  const fireInSec = (remainingSec - leadSec * rate) / rate;
  return Math.max(0, Math.round(fireInSec * 1000));
}

export class GaplessScheduler {
  constructor({ setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id) } = {}) {
    this._setTimer = setTimer;
    this._clearTimer = clearTimer;
    this._timer = null;
    this._armedKey = '';
  }

  arm(key, timing, onFire) {
    if (!key || typeof onFire !== 'function') { this.cancel(); return false; }
    const delayMs = computeGaplessDelayMs(timing);
    if (delayMs === null) {
      if (this._armedKey === key) this.cancel();
      return false;
    }
    this.cancel();
    this._armedKey = key;
    this._timer = this._setTimer(() => {
      this._timer = null;
      this._armedKey = '';
      onFire();
    }, delayMs);
    this._timer?.unref?.();
    return true;
  }

  cancel() {
    if (this._timer) {
      this._clearTimer(this._timer);
      this._timer = null;
    }
    this._armedKey = '';
  }

  isArmed() {
    return this._timer !== null;
  }
}

/**
 * Guards touch/pointerdown speculative pre-warming so tapping a song starts resolving
 * 80–220ms before `click` fires (huge win on iOS Safari), while scrolling, rapid flings,
 * data-saver networks, and restricted modes never trigger wasted Worker requests.
 */
export class IntentPrewarmGuard {
  constructor({
    dedupeMs = 15_000,
    minIntervalMs = 220,
    maxPerMinute = 14,
    now = () => Date.now(),
  } = {}) {
    this.dedupeMs = dedupeMs;
    this.minIntervalMs = minIntervalMs;
    this.maxPerMinute = maxPerMinute;
    this._now = now;
    this._recent = new Map();
    this._lastAt = 0;
    this._stamps = [];
  }

  shouldPrewarm(trackId, {
    saveData = false,
    effectiveType = '',
    restricted = false,
    currentTrackId = '',
    isLocal = false,
    isDirect = false,
    isPointerScrolling = false,
  } = {}) {
    if (!trackId || isLocal || isDirect || restricted || saveData || isPointerScrolling) return false;
    if (/2g/i.test(String(effectiveType || ''))) return false;
    const id = String(trackId);
    if (currentTrackId && String(currentTrackId) === id) return false;

    const t = this._now();
    if (t - this._lastAt < this.minIntervalMs) return false;
    const seenAt = this._recent.get(id) || 0;
    if (seenAt && t - seenAt < this.dedupeMs) return false;

    const cutoff = t - 60_000;
    while (this._stamps.length && this._stamps[0] < cutoff) this._stamps.shift();
    if (this._stamps.length >= this.maxPerMinute) return false;

    this._lastAt = t;
    this._stamps.push(t);
    this._recent.set(id, t);
    if (this._recent.size > 120) {
      const oldest = this._recent.keys().next().value;
      if (oldest !== undefined) this._recent.delete(oldest);
    }
    return true;
  }

  reset() {
    this._recent.clear();
    this._lastAt = 0;
    this._stamps.length = 0;
  }
}
