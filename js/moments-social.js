/* Public Moments feed with no Spot+ server.
   Videos are stored on free public Blossom media hosts (content-addressed by SHA-256, so
   any copy on any host is the same file). Posts are NIP-71 short-video events (kind 22)
   on public Nostr relays, tagged "spotplusmoments" so the feed only shows Spot+ posts.
   Likes are NIP-25 reactions, reports NIP-56, removals NIP-09. Each phone has its own
   random posting key, stored on the device. */
import { signEvent, RELAYS } from './jam-mesh.js';
import { sha256, bytesToHex, hexToBytes, schnorr } from './vendor/nostr-sign.js';

export const HOSTS = ['https://blossom.primal.net', 'https://nostr.download', 'https://cdn.nostrcheck.me', 'https://blossom.band'];
export const TAG = 'spotplusmoments';
const KEY = 'spotplus.momentsKey', NAME = 'spotplus.momentsName', BLOCK = 'spotplus.momentsBlocked', HIDE = 'spotplus.momentsHidden';
const enc = new TextEncoder();
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

export function identity() {
  let hex = ls.get(KEY, '');
  if (!/^[a-f0-9]{64}$/.test(hex)) { hex = bytesToHex(crypto.getRandomValues(new Uint8Array(32))); ls.set(KEY, hex); }
  const secret = hexToBytes(hex);
  return { secret, pubkey: bytesToHex(schnorr.getPublicKey(secret)) };
}
export const displayName = () => ls.get(NAME, '');
export const setDisplayName = (n) => ls.set(NAME, String(n || '').slice(0, 40));
export const blocked = () => new Set(ls.get(BLOCK, []));
export const hidden = () => new Set(ls.get(HIDE, []));
export const block = (pubkey) => ls.set(BLOCK, [...blocked().add(pubkey)]);

/* Friends (3.4): who you follow (kept on the device and synced with your Spot+ account), and a "now playing" status
   that's shared only if you turn it on. Both use standard Nostr events: posts filtered by author, and NIP-38 user
   status (kind 30315, d = "music") that expires when the song ends. */
const FOLLOW = 'spotplus.momentsFollowing', SHARE = 'spotplus.momentsShareListening';
export const following = () => (ls.get(FOLLOW, []) || []).filter((f) => /^[a-f0-9]{64}$/.test(f?.pubkey || ''));
export const isFollowing = (pubkey) => following().some((f) => f.pubkey === pubkey);
export function follow(pubkey, name = '') { if (!isFollowing(pubkey)) ls.set(FOLLOW, [...following(), {pubkey, name: String(name || '').slice(0, 40), at: Date.now()}].slice(-500)); }
export function unfollow(pubkey) { ls.set(FOLLOW, following().filter((f) => f.pubkey !== pubkey)); }
export const sharingListening = () => ls.get(SHARE, false) === true;
export const setSharingListening = (on) => ls.set(SHARE, !!on);

let lastStatus = '';
/** Tell people who follow you what you're playing (only when sharing is on). The status expires with the song. */
export async function publishNowPlaying(track, { seconds = 0 } = {}) {
  if (!sharingListening() || !track?.title) return;
  const key = `${track.title}|${track.artist}`;
  if (key === lastStatus) return;
  lastStatus = key;
  const now = Math.floor(Date.now() / 1000), ends = now + Math.max(60, Math.min(1200, Math.round(seconds || track.duration || 240)));
  const song = JSON.stringify({ title: String(track.title).slice(0, 120), artist: String(track.artist || '').slice(0, 120), cover: /^https:\/\//.test(track.cover || '') ? track.cover : '', duration: track.duration || 0 });
  const ev = signEvent(identity().secret, { kind: 30315, content: `${track.title} – ${track.artist || ''}`.slice(0, 200), tags: [['d', 'music'], ['t', TAG], ['expiration', String(ends)], ['spotplus-song', song], ['spotplus-name', displayName() || 'Spot+ listener']] });
  await publish(ev).catch(() => {});
}
/** What the people you follow are playing now: [{pubkey, name, song, at}]. */
export async function friendsListening(pubkeys = following().map((f) => f.pubkey)) {
  if (!pubkeys.length) return [];
  const now = Math.floor(Date.now() / 1000);
  const evs = await query([{ kinds: [30315], authors: pubkeys.slice(0, 200), '#d': ['music'], since: now - 3600 }], { timeout: 4000 });
  const latest = new Map();
  for (const ev of evs) {
    const exp = Number(ev.tags.find((t) => t[0] === 'expiration')?.[1] || 0);
    if (exp && exp < now) continue;
    if ((latest.get(ev.pubkey)?.created_at || 0) < ev.created_at) latest.set(ev.pubkey, ev);
  }
  const names = new Map(following().map((f) => [f.pubkey, f.name]));
  return [...latest.values()].map((ev) => {
    let song = null; try { song = JSON.parse(ev.tags.find((t) => t[0] === 'spotplus-song')?.[1] || 'null'); } catch { /* not ours */ }
    return { pubkey: ev.pubkey, name: ev.tags.find((t) => t[0] === 'spotplus-name')?.[1] || names.get(ev.pubkey) || 'Spot+ listener', song: song || { title: ev.content, artist: '' }, at: ev.created_at * 1000 };
  }).filter((f) => f.song?.title).sort((a, b) => b.at - a.at);
}
export const hide = (id) => ls.set(HIDE, [...hidden().add(id)].slice(-500));

/* ---------- relays ---------- */
function open(url, timeout = 6000) {
  return new Promise((resolve) => {
    let ws; try { ws = new WebSocket(url); } catch { resolve(null); return; }
    const t = setTimeout(() => { try { ws.close(); } catch {} resolve(null); }, timeout);
    ws.onopen = () => { clearTimeout(t); resolve(ws); };
    ws.onerror = () => { clearTimeout(t); resolve(null); };
  });
}

/* Ask every relay; merge unique events; stop at EOSE or timeout. */
export async function query(filters, { timeout = 5000, relays = RELAYS, enough = 2 } = {}) {
  const seen = new Map();
  // Done when `enough` relays have answered fully (a moment later for stragglers), or at the timeout.
  let finished = 0, release; const early = new Promise((r) => { release = r; });
  const all = Promise.all(relays.map(async (url) => {
    const ws = await open(url); if (!ws) return;
    const sub = 'm' + Math.random().toString(36).slice(2, 8);
    await new Promise((resolve) => {
      const done = () => { try { ws.send(JSON.stringify(['CLOSE', sub])); ws.close(); } catch {} resolve(); };
      const t = setTimeout(done, timeout);
      ws.onmessage = (m) => {
        let msg; try { msg = JSON.parse(m.data); } catch { return; }
        if (msg[0] === 'EVENT' && msg[1] === sub && msg[2]?.id && verify(msg[2])) seen.set(msg[2].id, msg[2]);
        if (msg[0] === 'EOSE' && msg[1] === sub) { clearTimeout(t); done(); }
      };
      ws.onclose = () => { clearTimeout(t); resolve(); };
      ws.send(JSON.stringify(['REQ', sub, ...filters]));
    });
    if (++finished >= enough) setTimeout(release, 350);
  }));
  await Promise.race([all, early, new Promise((r) => setTimeout(r, timeout + 500))]);
  return [...seen.values()];
}

/* Live: keep the relays open and hand over each new, verified event as it is posted. Returns stop(). A dropped
   relay reconnects after a short wait while the feed is open. */
export function subscribe(filters, onEvent, { relays = RELAYS } = {}) {
  let stopped = false; const sockets = new Set(), seen = new Set();
  const connect = async (url, wait = 0) => {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (stopped) return;
    const ws = await open(url); if (!ws) { if (!stopped) connect(url, Math.min(30000, (wait || 2000) * 2)); return; }
    if (stopped) { try { ws.close(); } catch {} return; }
    sockets.add(ws);
    const sub = 'l' + Math.random().toString(36).slice(2, 8);
    ws.onmessage = (m) => {
      let msg; try { msg = JSON.parse(m.data); } catch { return; }
      const ev = msg[2];
      if (msg[0] === 'EVENT' && msg[1] === sub && ev?.id && !seen.has(ev.id) && verify(ev)) { seen.add(ev.id); try { onEvent(ev); } catch {} }
    };
    ws.onclose = () => { sockets.delete(ws); if (!stopped) connect(url, 3000); };
    try { ws.send(JSON.stringify(['REQ', sub, ...filters])); } catch {}
  };
  relays.forEach((url) => connect(url));
  return () => { stopped = true; for (const ws of sockets) { try { ws.close(); } catch {} } sockets.clear(); };
}

/** New Moments (and removals of shown ones) as they happen. onPost(post), onGone(id). */
export function liveFeed({ since, onPost, onGone, shownIds = () => [] }) {
  const bl = blocked(), hd = hidden();
  return subscribe([{ kinds: [22], '#t': [TAG], since: Math.floor((since || Date.now()) / 1000) }, { kinds: [5], since: Math.floor(Date.now() / 1000) }], (ev) => {
    if (ev.kind === 5) {
      const shown = new Set(shownIds());
      for (const t of ev.tags) if (t[0] === 'e' && shown.has(t[1])) onGone?.(t[1], ev.pubkey);
      return;
    }
    if (bl.has(ev.pubkey) || hd.has(ev.id)) return;
    const post = readPost(ev); if (post) onPost?.(post);
  });
}

export async function publish(event, { relays = RELAYS } = {}) {
  const results = await Promise.all(relays.map(async (url) => {
    const ws = await open(url); if (!ws) return false;
    return new Promise((resolve) => {
      const t = setTimeout(() => { try { ws.close(); } catch {} resolve(false); }, 6000);
      ws.onmessage = (m) => { try { const msg = JSON.parse(m.data); if (msg[0] === 'OK' && msg[1] === event.id) { clearTimeout(t); ws.close(); resolve(!!msg[2]); } } catch {} };
      ws.send(JSON.stringify(['EVENT', event]));
    });
  }));
  const ok = results.filter(Boolean).length;
  if (!ok) throw new Error('No relay accepted the post. Check your connection and try again.');
  return ok;
}

export function verify(ev) {
  try {
    const id = bytesToHex(sha256(enc.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]))));
    return id === ev.id && schnorr.verify(ev.sig, id, ev.pubkey);
  } catch { return false; }
}

/* ---------- media hosts ---------- */
export async function sha256Hex(blob) { return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))); }
const b64 = (s) => btoa(unescape(encodeURIComponent(s)));

export async function uploadBlob(blob, { hosts = HOSTS, want = 2, onProgress = () => {} } = {}) {
  const { secret } = identity(), hash = await sha256Hex(blob), now = Math.floor(Date.now() / 1000);
  const auth = signEvent(secret, { kind: 24242, content: 'Upload a Spot+ Moment', tags: [['t', 'upload'], ['x', hash], ['expiration', String(now + 900)]] });
  const header = 'Nostr ' + b64(JSON.stringify(auth));
  const urls = [], errors = [];
  for (const host of hosts) {
    if (urls.length >= want) break;
    try {
      const r = await fetch(`${host}/upload`, { method: 'PUT', headers: { Authorization: header, 'Content-Type': blob.type || 'application/octet-stream', 'X-SHA-256': hash }, body: blob });
      if (!r.ok) { errors.push(`${new URL(host).host}: ${r.headers.get('x-reason') || r.status}`); continue; }
      const j = await r.json().catch(() => ({}));
      const url = j.url || j.nip94_tags?.find?.((t) => t[0] === 'url')?.[1] || `${host}/${hash}`;
      urls.push(url); onProgress(urls.length / want);
    } catch (e) { errors.push(`${new URL(host).host}: ${e.message}`); }
  }
  if (!urls.length) throw new Error(`Couldn’t upload the video (${errors.slice(0, 2).join('; ') || 'no host answered'}).`);
  return { hash, urls };
}

/* ---------- posts ---------- */
export function buildPost({ secret, video, thumb, caption = '', track, length = 0, mime = 'video/mp4', name = '' }) {
  const imeta = ['imeta', `url ${video.urls[0]}`, `m ${mime}`, `x ${video.hash}`, 'dim 1080x1920'];
  if (thumb) imeta.push(`image ${thumb.urls[0]}`);
  for (const u of video.urls.slice(1)) imeta.push(`fallback ${u}`);
  if (length) imeta.push(`duration ${Math.round(length)}`);
  const tags = [['title', track ? `${track.title} — ${track.artist}` : 'Moment'], imeta, ['t', TAG], ['t', 'spotplus'], ['alt', `Spot+ Moment${track ? ` with ${track.title} by ${track.artist}` : ''}`]];
  if (track) tags.push(['spotplus-song', JSON.stringify({ id: track.id, title: track.title, artist: track.artist, album: track.album || '', cover: track.cover || '', coverXl: track.coverXl || '', duration: track.duration || 0, searchTitle: track.searchTitle || '', artistId: track.artistId || '', albumId: track.albumId || '' })]);
  if (name) tags.push(['spotplus-name', name.slice(0, 40)]);
  return signEvent(secret, { kind: 22, content: caption.slice(0, 280), tags });
}

export async function postMoment({ blob, thumbBlob, caption, track, length, onStep = () => {} }) {
  const id = identity();
  onStep('Uploading video…');
  const video = await uploadBlob(blob, { want: 2 });
  let thumb = null;
  if (thumbBlob) { onStep('Uploading cover…'); thumb = await uploadBlob(thumbBlob, { want: 1 }).catch(() => null); }
  onStep('Posting…');
  const ev = buildPost({ secret: id.secret, video, thumb, caption, track, length, mime: (blob.type || 'video/mp4').split(';')[0], name: displayName() });
  await publish(ev);
  return ev;
}

/* Turn a post event into what the feed shows. Returns null for anything malformed. */
export function readPost(ev) {
  if (ev?.kind !== 22 || !ev.tags?.some((t) => t[0] === 't' && t[1] === TAG)) return null;
  const im = ev.tags.find((t) => t[0] === 'imeta'); if (!im) return null;
  const f = {}; const fallbacks = [];
  for (const part of im.slice(1)) { const i = part.indexOf(' '); const k = part.slice(0, i), v = part.slice(i + 1); if (k === 'fallback') fallbacks.push(v); else f[k] = v; }
  if (!/^https:\/\//.test(f.url || '')) return null;
  let song = null; try { song = JSON.parse(ev.tags.find((t) => t[0] === 'spotplus-song')?.[1] || 'null'); } catch {}
  return { id: ev.id, pubkey: ev.pubkey, created: ev.created_at * 1000, caption: ev.content || '', url: f.url, fallbacks, hash: f.x || '', image: /^https:\/\//.test(f.image || '') ? f.image : '', length: Number(f.duration) || 0, mime: f.m || 'video/mp4', song, name: ev.tags.find((t) => t[0] === 'spotplus-name')?.[1] || '' };
}

export async function fetchFeed({ until, limit = 40, authors = null } = {}) {
  const filter = { kinds: [22], '#t': [TAG], limit }; if (until) filter.until = until;
  if (authors) { if (!authors.length) return []; filter.authors = authors.slice(0, 200); }
  const evs = await query([filter]);
  const deletions = evs.length ? await query([{ kinds: [5], '#e': evs.map((e) => e.id) }], { timeout: 2500 }) : [];
  const gone = new Set(deletions.flatMap((d) => d.tags.filter((t) => t[0] === 'e').map((t) => t[1] + ':' + d.pubkey)));
  const bl = blocked(), hd = hidden();
  return evs.filter((e) => !gone.has(e.id + ':' + e.pubkey) && !bl.has(e.pubkey) && !hd.has(e.id)).map(readPost).filter(Boolean).sort((a, b) => b.created - a.created);
}

export async function fetchLikes(ids) {
  if (!ids.length) return new Map();
  const evs = await query([{ kinds: [7], '#e': ids, limit: 2000 }], { timeout: 3500 });
  const me = identity().pubkey, out = new Map();
  for (const e of evs) { if (e.content === '-') continue; const id = e.tags.find((t) => t[0] === 'e')?.[1]; if (!id) continue; const v = out.get(id) || { n: 0, mine: false, who: new Set() }; if (!v.who.has(e.pubkey)) { v.who.add(e.pubkey); v.n++; if (e.pubkey === me) v.mine = true; } out.set(id, v); }
  return out;
}

export const like = (post) => publish(signEvent(identity().secret, { kind: 7, content: '+', tags: [['e', post.id], ['p', post.pubkey], ['k', '22']] }));
export const report = (post, why = 'other') => publish(signEvent(identity().secret, { kind: 1984, content: 'Reported from Spot+ Moments', tags: [['e', post.id, why], ['p', post.pubkey]] }));
export async function removePost(post) {
  const id = identity(); if (post.pubkey !== id.pubkey) throw new Error('You can only remove your own posts');
  await publish(signEvent(id.secret, { kind: 5, content: 'Removed from Spot+ Moments', tags: [['e', post.id], ['k', '22']] }));
  if (post.hash) {
    const now = Math.floor(Date.now() / 1000);
    const auth = 'Nostr ' + b64(JSON.stringify(signEvent(id.secret, { kind: 24242, content: 'Delete a Spot+ Moment', tags: [['t', 'delete'], ['x', post.hash], ['expiration', String(now + 600)]] })));
    await Promise.all([post.url, ...post.fallbacks].map((u) => { try { return fetch(`${new URL(u).origin}/${post.hash}`, { method: 'DELETE', headers: { Authorization: auth } }).catch(() => {}); } catch { return null; } }));
  }
}
