/* Song comments (4.4): Instagram-style comments on any song, inside the player. Spot+ only.
   Like Moments, there's no Spot+ server: comments are signed Nostr events (NIP-22 kind 1111) on public relays,
   scoped to the song by an "i" tag and to Spot+ by a "t" tag, so the official Spotify app never sees them.
   Photos and GIFs go to the same free Blossom media hosts as Moments. Likes are NIP-25 reactions, reports NIP-56,
   removals NIP-09.

   Safety:
   - every event's signature is checked (query/subscribe verify) and text is only ever shown as text;
   - media must be a Blossom URL on a known host whose hash matches the "x" tag; no other links load anything;
   - photos are redrawn on the phone before upload, which drops location and camera data (EXIF);
   - words on the filter list are masked, and comments with slurs are hidden unless you choose to see them;
   - posting is rate-limited, repeated text is refused, people you block disappear, reported comments are hidden for
     you at once and for everyone once 3 different people report them. */
import { identity, displayName, blocked, block as blockPerson, hidden, hide, query, subscribe, publish, uploadBlob, HOSTS } from './moments-social.js';
import { signEvent } from './jam-mesh.js';
import { sha256, bytesToHex } from './vendor/nostr-sign.js';

export const TAG = 'spotpluscomments';
const KIND = 1111;
const MAX_TEXT = 500;
const REPORTS_TO_HIDE = 3;
const enc = new TextEncoder();

/** The song's comment key: same for everyone, whatever source plays it (artist + title, tidied). */
export function songKey(track) {
  const norm = (s) => String(s || '').toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/\b(feat|ft|with)\b\.?.*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const artist = norm(String(track?.artist || '').split(/,|&| x /i)[0]);
  const title = norm(track?.title);
  if (!title) return '';
  return 'spotplus:song:' + bytesToHex(sha256(enc.encode(`${artist}|${title}`))).slice(0, 32);
}

/* ---------- filter: masked words and hidden slurs ---------- */
const MASK = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'cock', 'asshole', 'bastard', 'whore', 'slut'];
// Slurs: comments that contain one are hidden (with a "show anyway" choice). Kept short and obfuscation-aware.
const SLURS = ['nigg', 'fagg', 'retard', 'tranny', 'chink', 'spic', 'kike', 'wetback', 'gook'];
const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't')
  .replace(/(.)\1{2,}/g, '$1$1');
export function hasSlur(text) { const f = fold(text).replace(/[^a-z]/g, ''); return SLURS.some((w) => f.includes(w)); }
export function maskWords(text) {
  return String(text).replace(/[\p{L}\p{N}@$!|]+/gu, (word) => {
    const f = fold(word).replace(/[^a-z]/g, '');
    return MASK.some((w) => f.includes(w)) ? word[0] + '•'.repeat(Math.max(2, word.length - 1)) : word;
  });
}

/* ---------- reading ---------- */
const tag = (ev, name) => ev.tags.find((t) => t[0] === name)?.[1];
const okHost = (u) => { try { const h = new URL(u); return h.protocol === 'https:' && HOSTS.some((x) => new URL(x).host === h.host); } catch { return false; } };

function readMedia(ev) {
  const im = ev.tags.find((t) => t[0] === 'imeta');
  if (!im) return null;
  const f = Object.fromEntries(im.slice(1).map((p) => [p.split(' ')[0], p.slice(p.indexOf(' ') + 1)]));
  const x = String(f.x || '');
  if (!/^[a-f0-9]{64}$/.test(x)) return null;
  const urls = [f.url, ...im.slice(1).filter((p) => p.startsWith('fallback ')).map((p) => p.slice(9))]
    .filter((u) => okHost(u) && String(u).includes(x));
  if (!urls.length || !/^image\/(jpeg|png|webp|gif)$/.test(f.m || '')) return null;
  const [w, h] = String(f.dim || '').split('x').map(Number);
  return { urls, mime: f.m, gif: f.m === 'image/gif', w: w || 0, h: h || 0 };
}

export function readComment(ev) {
  if (ev?.kind !== KIND || !ev.tags.some((t) => t[0] === 't' && t[1] === TAG)) return null;
  const text = String(ev.content || '').slice(0, MAX_TEXT);
  const media = readMedia(ev);
  if (!text.trim() && !media) return null;
  const parent = ev.tags.find((t) => t[0] === 'e')?.[1] || '';
  const at = Number(tag(ev, 'spotplus-at'));
  return {
    id: ev.id, pubkey: ev.pubkey, created: ev.created_at * 1000,
    name: String(tag(ev, 'spotplus-name') || 'Spot+ listener').slice(0, 40),
    text, media, parent, at: Number.isFinite(at) && at >= 0 ? at : null,
    slur: hasSlur(text),
  };
}

/** Everything for one song: {comments, likes: Map(id → Set(pubkey)), reports: Map(id → Set(pubkey)), gone: Set(id)} */
export async function load(key) {
  if (!key) return { comments: [], likes: new Map(), reports: new Map(), gone: new Set() };
  const evs = await query([{ kinds: [KIND], '#i': [key], limit: 300 }], { timeout: 4500 });
  const comments = evs.map(readComment).filter(Boolean);
  const ids = comments.map((c) => c.id);
  const extra = ids.length ? await query([{ kinds: [7, 1984, 5], '#e': ids.slice(0, 300) }], { timeout: 3000 }) : [];
  const state = { comments, likes: new Map(), reports: new Map(), gone: new Set() };
  for (const ev of extra) absorb(state, ev);
  return state;
}

/** Fold a like, report or removal into the state. Returns true when something changed. */
export function absorb(state, ev) {
  const target = ev.tags.find((t) => t[0] === 'e')?.[1];
  if (!target) return false;
  if (ev.kind === 7 && ev.content !== '-') { const s = state.likes.get(target) || new Set(); s.add(ev.pubkey); state.likes.set(target, s); return true; }
  if (ev.kind === 1984) { const s = state.reports.get(target) || new Set(); s.add(ev.pubkey); state.reports.set(target, s); return true; }
  if (ev.kind === 5) {
    // Only the comment's own author can remove it.
    for (const t of ev.tags) if (t[0] === 'e' && state.comments.some((c) => c.id === t[1] && c.pubkey === ev.pubkey)) state.gone.add(t[1]);
    return true;
  }
  return false;
}

/** Comments you should see, given blocks, your hides, removals and community reports. */
export function visible(state) {
  const bl = blocked(), hd = hidden(), me = identity().pubkey;
  return state.comments.filter((c) => !bl.has(c.pubkey) && !hd.has(c.id) && !state.gone.has(c.id)
    && (c.pubkey === me || (state.reports.get(c.id)?.size || 0) < REPORTS_TO_HIDE));
}

/** Live: new comments and reactions for this song while the panel is open. Returns stop(). */
export function live(key, { onComment, onReaction }) {
  if (!key) return () => {};
  const since = Math.floor(Date.now() / 1000) - 5;
  return subscribe([{ kinds: [KIND], '#i': [key], since }, { kinds: [7, 1984, 5], '#t': [TAG], since }], (ev) => {
    if (ev.kind === KIND) { const c = readComment(ev); if (c) onComment?.(c); } else onReaction?.(ev);
  });
}

/* ---------- writing ---------- */
let lastPost = 0, lastText = '';
export function canPost(text) {
  const wait = 8000 - (Date.now() - lastPost);
  if (wait > 0) return `Slow down a little: you can comment again in ${Math.ceil(wait / 1000)} s.`;
  if (text && text.trim().toLowerCase() === lastText) return 'You just posted that.';
  return '';
}

/** Post a comment (optionally a reply, a moment in the song, and one photo or GIF already uploaded). */
export async function post({ key, track, text = '', parent = null, at = null, media = null }) {
  text = String(text || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);
  if (!text && !media) throw new Error('Write something or add a photo or GIF.');
  const why = canPost(text); if (why) throw new Error(why);
  const name = displayName() || 'Spot+ listener';
  const tags = [
    ['I', key], ['K', 'spotplus:song'], ['i', key], ['k', 'spotplus:song'], ['t', TAG], ['spotplus-name', name.slice(0, 40)],
    ['spotplus-song', JSON.stringify({ title: String(track?.title || '').slice(0, 120), artist: String(track?.artist || '').slice(0, 120) })],
  ];
  if (parent) tags.push(['e', parent.id, '', 'reply'], ['p', parent.pubkey]);
  if (Number.isFinite(at) && at >= 0) tags.push(['spotplus-at', String(Math.round(at))]);
  if (media) tags.push(['imeta', `url ${media.urls[0]}`, `m ${media.mime}`, `x ${media.hash}`, ...(media.w ? [`dim ${media.w}x${media.h}`] : []), ...media.urls.slice(1).map((u) => `fallback ${u}`)]);
  const ev = signEvent(identity().secret, { kind: KIND, content: text, tags });
  await publish(ev);
  lastPost = Date.now(); lastText = text.toLowerCase();
  return readComment(ev);
}

export async function like(comment, on = true) {
  const ev = signEvent(identity().secret, { kind: 7, content: on ? '❤️' : '-', tags: [['e', comment.id], ['p', comment.pubkey], ['t', TAG]] });
  await publish(ev);
  return ev;
}

export async function report(comment, reason = 'spam') {
  hide(comment.id);
  const ev = signEvent(identity().secret, { kind: 1984, content: '', tags: [['e', comment.id, reason], ['p', comment.pubkey], ['t', TAG]] });
  await publish(ev).catch(() => {});
  return ev;
}

export async function remove(comment) {
  const ev = signEvent(identity().secret, { kind: 5, content: 'removed', tags: [['e', comment.id], ['t', TAG]] });
  await publish(ev);
  return ev;
}

export const blockPersonById = (pubkey) => blockPerson(pubkey);

/* ---------- photos and GIFs ---------- */
export const FILTERS = [
  { id: 'normal', name: 'Normal', m: null },
  { id: 'pop', name: 'Pop', m: { c: 1.18, s: 1.35, b: 1.02 } },
  { id: 'warm', name: 'Warm', m: { c: 1.06, s: 1.12, r: 1.08, g: 1.0, bl: 0.9 } },
  { id: 'cool', name: 'Cool', m: { c: 1.05, s: 1.05, r: 0.92, g: 1.0, bl: 1.1 } },
  { id: 'mono', name: 'Mono', m: { c: 1.12, s: 0 } },
  { id: 'fade', name: 'Fade', m: { c: 0.82, s: 0.85, lift: 28 } },
  { id: 'vintage', name: 'Vintage', m: { c: 0.95, s: 0.7, r: 1.1, g: 1.02, bl: 0.82, lift: 14 } },
  { id: 'night', name: 'Night', m: { c: 1.25, s: 1.1, b: 0.9, r: 0.95, bl: 1.12 } },
];

/** Draw a photo at most 1440 px, with a filter, as a fresh JPEG (no location or camera data survives). */
export async function preparePhoto(file, filterId = 'normal') {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('That photo couldn’t be opened.');
  const scale = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const f = FILTERS.find((x) => x.id === filterId)?.m;
  if (f) applyFilter(ctx, w, h, f);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error('That photo couldn’t be prepared.');
  return { blob, w, h, mime: 'image/jpeg' };
}

export function applyFilter(ctx, w, h, f) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  const c = f.c ?? 1, s = f.s ?? 1, b = f.b ?? 1, R = f.r ?? 1, G = f.g ?? 1, B = f.bl ?? 1, lift = f.lift || 0;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * R * b, g = d[i + 1] * G * b, bl = d[i + 2] * B * b;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    r = l + (r - l) * s; g = l + (g - l) * s; bl = l + (bl - l) * s;
    r = (r - 128) * c + 128 + lift * (1 - r / 255); g = (g - 128) * c + 128 + lift * (1 - g / 255); bl = (bl - 128) * c + 128 + lift * (1 - bl / 255);
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
  }
  ctx.putImageData(img, 0, 0);
}

/** A GIF is kept as it is (redrawing would stop the animation), up to 8 MB. */
export async function prepareGif(file) {
  if (file.size > 8 * 1024 * 1024) throw new Error('That GIF is over 8 MB.');
  const head = new Uint8Array(await file.slice(0, 6).arrayBuffer());
  if (String.fromCharCode(...head).slice(0, 3) !== 'GIF') throw new Error('That isn’t a GIF.');
  const bmp = await createImageBitmap(file).catch(() => null);
  const w = bmp?.width || 0, h = bmp?.height || 0; bmp?.close?.();
  return { blob: file.slice(0, file.size, 'image/gif'), w, h, mime: 'image/gif' };
}

export async function uploadMedia(prepared, onProgress) {
  const { hash, urls } = await uploadBlob(prepared.blob, { want: 2, onProgress });
  return { hash, urls, mime: prepared.mime, w: prepared.w, h: prepared.h };
}
