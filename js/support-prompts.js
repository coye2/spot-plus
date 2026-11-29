// Organic growth & appreciation prompts for Spot+ (100% free, unlimited, no paywalls).
// Pure helpers accept injectable storage/clock so every rule is unit-tested cleanly.

export const SPOTPLUS_URL = 'https://coye2.github.io/spot-plus/';
export const SHARE_MILESTONES = Object.freeze([15, 50, 150, 500]);

const KEY = 'spotplus.support.v1';
const DAY = 86400e3;

const MILESTONE_COPY = Object.freeze({
  15: {
    headline: '15 songs in — enjoying Spot+?',
    body: 'Spot+ is 100% free with no ads and no daily limits. If it’s been treating you right, pass the link to a friend or drop a Story card.',
  },
  50: {
    headline: '50 songs on Spot+',
    body: 'No subscriptions, no caps, no ads. Word of mouth is the only way people find Spot+ — send it to someone who loves music.',
  },
  150: {
    headline: '150 songs played on Spot+',
    body: 'You’re one of the people Spot+ was built for. Sharing Spot+ or starring it on GitHub helps keep it free for everyone.',
  },
  500: {
    headline: '500 songs on Spot+ — legend',
    body: 'Thanks for making Spot+ your daily player. Post a Story card or invite a friend so more listeners can discover it.',
  },
});

function defaultState() {
  return {
    firstSeenAt: 0,
    shares: 0,
    cards: 0,
    supporter: false,
    actions: {},
    milestonesSeen: [],
    lastPromptAt: 0,
    snoozes: 0,
    never: false,
  };
}

function read(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem?.(KEY) || '');
    if (!raw || typeof raw !== 'object') return defaultState();
    return {
      firstSeenAt: Number(raw.firstSeenAt) || 0,
      shares: Math.max(0, Math.floor(Number(raw.shares) || 0)),
      cards: Math.max(0, Math.floor(Number(raw.cards) || 0)),
      supporter: !!raw.supporter,
      actions: raw.actions && typeof raw.actions === 'object' ? { ...raw.actions } : {},
      milestonesSeen: Array.isArray(raw.milestonesSeen) ? raw.milestonesSeen.filter((n) => SHARE_MILESTONES.includes(n)) : [],
      lastPromptAt: Number(raw.lastPromptAt) || 0,
      snoozes: Math.max(0, Math.floor(Number(raw.snoozes) || 0)),
      never: !!raw.never,
    };
  } catch {
    return defaultState();
  }
}

function write(state, storage = globalThis.localStorage) {
  try { storage?.setItem?.(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
}

/** Remember when this install first opened Spot+ so we never prompt on day one. */
export function noteSupportVisit(now = Date.now(), storage = globalThis.localStorage) {
  const s = read(storage);
  if (!s.firstSeenAt) {
    s.firstSeenAt = now;
    write(s, storage);
  }
  return s;
}

/** Read real local support stats (zero fake numbers). */
export function getSupportStats(storage = globalThis.localStorage) {
  return read(storage);
}

/** Record a real user support action: 'share', 'card', 'qr', 'github', 'discord', 'rate', or 'verified'. */
export function recordSupportAction(kind, { now = Date.now(), storage = globalThis.localStorage } = {}) {
  const clean = String(kind || '').trim().toLowerCase();
  if (!clean) return read(storage);
  const s = read(storage);
  if (!s.firstSeenAt) s.firstSeenAt = now;
  s.actions[clean] = (Number(s.actions[clean]) || 0) + 1;
  if (clean === 'share' || clean === 'copy' || clean === 'qr') s.shares += 1;
  if (clean === 'card') { s.cards += 1; s.shares += 1; }
  if (['share', 'copy', 'card', 'qr', 'github', 'discord', 'verified'].includes(clean)) {
    s.supporter = true;
  }
  write(s, storage);
  return s;
}

/**
 * Decide whether to show a gentle, non-blocking appreciation/share prompt at a milestone.
 * Rules:
 * - Never on day 1 (requires 2+ days since first visit).
 * - Never if already shown this visit or user picked "Don't ask again".
 * - Respects a 14-day cooldown (45 days after 2+ snoozes).
 * - Only triggers when crossing a real unseen listening milestone (15, 50, 150, 500 plays).
 */
export function shouldPromptSupport({
  plays = 0,
  firstSeenAt = 0,
  now = Date.now(),
  shownThisVisit = false,
  storage = globalThis.localStorage,
} = {}) {
  const s = read(storage);
  const first = firstSeenAt || s.firstSeenAt;
  if (shownThisVisit || s.never || !first) return { show: false };
  if (now - first < 2 * DAY) return { show: false };
  const cooldown = s.snoozes >= 2 ? 45 * DAY : 14 * DAY;
  if (s.lastPromptAt && now - s.lastPromptAt < cooldown) return { show: false };
  const total = Math.max(0, Math.floor(Number(plays) || 0));
  const unseen = SHARE_MILESTONES.filter((m) => total >= m && !s.milestonesSeen.includes(m));
  if (!unseen.length) return { show: false };
  const milestone = unseen[unseen.length - 1];
  const copy = MILESTONE_COPY[milestone] || MILESTONE_COPY[15];
  return {
    show: true,
    milestone,
    headline: copy.headline,
    body: copy.body,
  };
}

/** Record how the user responded to a support prompt ('shown', 'later', 'never', 'done'). */
export function noteSupportPrompt(answer, { milestone = 0, now = Date.now(), storage = globalThis.localStorage } = {}) {
  const s = read(storage);
  s.lastPromptAt = now;
  if (SHARE_MILESTONES.includes(milestone) && !s.milestonesSeen.includes(milestone)) {
    s.milestonesSeen.push(milestone);
  }
  if (answer === 'later') s.snoozes += 1;
  if (answer === 'never') s.never = true;
  write(s, storage);
  return s;
}

/** Natural, compelling share text for inviting friends to Spot+. */
export function buildAppSharePayload({ topTrack = null, topArtist = '', totalPlays = 0, url = SPOTPLUS_URL } = {}) {
  const title = 'Spot+ — Free, unlimited music';
  const cleanArtist = String(topArtist || topTrack?.artist || '').split(',')[0].trim();
  const cleanTrack = String(topTrack?.title || '').trim();
  let text = 'Try Spot+ — a free, unlimited music player with full songs, custom themes, and no ads.';
  if (cleanTrack && cleanArtist) {
    text = `Listening to ${cleanTrack} by ${cleanArtist} on Spot+ — free, unlimited music with no ads.`;
  } else if (totalPlays >= 25 && cleanArtist) {
    text = `I’ve been listening to ${cleanArtist} on Spot+ — free, unlimited music with no ads.`;
  }
  return { title, text, url: String(url || SPOTPLUS_URL) };
}

/** Clean share text for a song shared from Spot+. */
export function buildSongShareText(track) {
  const title = String(track?.title || 'this song').trim();
  const artist = String(track?.artist || '').trim();
  return artist ? `${title} by ${artist} — listen free on Spot+` : `${title} — listen free on Spot+`;
}

/** Clean share text for a playlist shared from Spot+. */
export function buildPlaylistShareText(playlist) {
  const title = String(playlist?.title || 'This playlist').trim();
  return `${title} — listen free on Spot+`;
}
