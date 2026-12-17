/* Moments: make music videos and collages from any song, and keep them in your own feed.
   Everything happens on this device: the video is drawn on a canvas while the song plays
   into it, and recorded with MediaRecorder (MP4 on iPhone). Length is up to you, up to the
   whole song; recording runs in real time, so a 3-minute Moment takes 3 minutes. */
import * as social from './moments-social.js';
import { analyzeSong, bestSegment, autoMood, planScenes, sceneAt, saliency, focusRect, motionAt, ease, nearestDownbeat } from './moments-director.js';
import { MOODS, MOOD_KEYS, LAYOUTS, moodSettings, BeatDetector, collageCells, coverRect, lyricAt, wrapText, pickRecorderType, clampRange, fmtTime } from './moments-engine.js';

const W = 1080, H = 1920;
const UPLOAD = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 20h14v-2H5v2zm7-16-7 7h4v6h6v-6h4l-7-7z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 5.2 3 1.8-1.9 3.2-3 5.2-3 3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z"/></svg>';
const SPEAKER = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
let markReady; const ready = new Promise((r) => { markReady = r; });
let D = null;                 // app deps: { player, api, store, findVisualLoop, toast, esc, I, go, openSheet }
let pendingTrack = null;      // song chosen before opening the editor
let session = null;           // the open editor
let feedUrls = [];

export function initMoments(deps) {
  D = deps; markReady();
  addEventListener('hashchange', () => {
    if (!/^#\/moments\/new/.test(location.hash)) closeEditor();
    if (!/^#\/moments$/.test(location.hash)) { feedUrls.forEach(URL.revokeObjectURL); feedUrls = []; }
  });
}

export function openMomentEditor(track) {
  pendingTrack = track || null;
  if (location.hash === '#/moments/new') { D.go('#/moments'); setTimeout(() => D.go('#/moments/new'), 0); } else D.go('#/moments/new');
}

/* ---------------- Storage (IndexedDB) ---------------- */
const DB = 'spotplus-moments', STORE = 'moments', POOL = 'pictures';
function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' }); if (!d.objectStoreNames.contains(POOL)) d.createObjectStore(POOL, { keyPath: 'id' }); };
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
  });
}
async function tx(mode, fn, store = STORE) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode), s = t.objectStore(store); let out;
    Promise.resolve(fn(s)).then((v) => { out = v; });
    t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error);
  });
}
const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
export async function listMoments() { try { return (await tx('readonly', (s) => req(s.getAll()))).sort((a, b) => b.created - a.created); } catch { return []; } }
async function saveMoment(m) { await tx('readwrite', (s) => req(s.put(m))); }
async function deleteMoment(id) { await tx('readwrite', (s) => req(s.delete(id))); }
async function getMoment(id) { return tx('readonly', (s) => req(s.get(id))); }
/* Your pictures: kept once, used in every Moment until you remove them. */
async function poolList() { try { return (await tx('readonly', (s) => req(s.getAll()), POOL)).sort((a, b) => b.added - a.added); } catch { return []; } }
async function poolAdd(file) { const id = 'p' + Date.now() + Math.random().toString(36).slice(2, 6); await tx('readwrite', (s) => req(s.put({ id, blob: file, type: file.type, added: Date.now() })), POOL); return id; }
async function poolRemove(id) { await tx('readwrite', (s) => req(s.delete(id)), POOL); }

/* ---------------- Feed ---------------- */
let feedTab = 'public', publicPosts = [], publicCursor = null;
let stopLive = null, friendsNow = [];
// 5.8.3: the feed never holds the page: after 6 s it shows what it has (the page sat on “Loading music…”).
const within = (p, ms, fallback) => Promise.race([Promise.resolve(p).catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);
export async function viewMoments(tab) {
  await ready;
  if (tab === 'yours' || tab === 'public' || tab === 'following') feedTab = tab;
  const { esc, I } = D;
  const later = (html) => { setTimeout(mountFeed, 0); return html; };
  const head = `<div class="mo-head"><h1>Moments</h1><div class="mo-head-btns"><label class="btn small">Add a video<input type="file" id="moImport" accept="video/*" hidden></label><button class="btn primary small" data-mo="new">${I.plus}<span>New Moment</span></button></div></div>
  <div class="chips mo-tabs"><button class="chip${feedTab === 'public' ? ' on' : ''}" data-tab="public">For you</button><button class="chip${feedTab === 'following' ? ' on' : ''}" data-tab="following">Following</button><button class="chip${feedTab === 'yours' ? ' on' : ''}" data-tab="yours">Yours</button></div>`;
  if (feedTab === 'following') {
    const people = social.following();
    const [posts, listening] = await Promise.all([within(social.fetchFeed({ authors: people.map((f) => f.pubkey) }), 6000, []), within(social.friendsListening(), 6000, [])]);
    publicPosts = posts; publicCursor = null;
    const share = `<label class="mo-share"><input type="checkbox" id="moShare"${social.sharingListening() ? ' checked' : ''}><span><b>Share what I’m playing</b><small>Anyone on Moments can see the song you’re playing right now, under your Moments name. Off unless you turn it on.</small></span></label>`;
    const strip = listening.length ? `<div class="mo-listening"><h2>Listening now</h2><div class="mo-listening-row">${listening.map((f, i) => `<button class="mo-friend" data-friend="${i}">${f.song.cover ? `<img src="${esc(f.song.cover)}" alt="">` : `<span class="mo-friend-blank">${I.note}</span>`}<b>${esc(f.name)}</b><small>${esc(f.song.title)}${f.song.artist ? ' · ' + esc(f.song.artist) : ''}</small></button>`).join('')}</div></div>` : '';
    friendsNow = listening;
    if (!people.length) return later(`${head}${share}<div class="empty mo-empty">${I.note}<h2>Follow people you like</h2><p class="muted">Tap ⋯ on someone’s Moment and choose Follow. Their Moments show up here, and if they share what they’re playing, you’ll see that too.</p></div>`);
    if (!posts.length) return later(`${head}${share}${strip}<div class="empty mo-empty">${I.note}<h2>No Moments yet</h2><p class="muted">People you follow haven’t posted yet.</p></div>`);
    return later(`${head}${share}${strip}<div class="mo-feed" id="moFeed" data-kind="following">${posts.map(publicCard).join('')}</div>`);
  }
  if (feedTab === 'public') {
    publicPosts = await within(social.fetchFeed(), 6000, []);
    publicCursor = publicPosts.length ? Math.floor(publicPosts[publicPosts.length - 1].created / 1000) - 1 : null;
    if (!publicPosts.length) return later(`${head}<div class="empty mo-empty">${I.note}<h2>Be the first to post</h2><p class="muted">Moments people post from Spot+ show up here. Make one and tap Post.</p><button class="btn white" data-mo="new">Make a Moment</button></div>`);
    return later(`${head}<div class="mo-feed" id="moFeed" data-kind="public">${publicPosts.map(publicCard).join('')}</div><div class="mo-more" id="moMore"></div>`);
  }
  const all = await listMoments();
  if (!all.length) return later(`${head}<div class="empty mo-empty">${I.note}<h2>Make your first Moment</h2><p class="muted">Turn any song into a video: your photos and clips, the album art, synced lyrics and beat-matched effects. Pick a mood and Spot+ does the editing.</p><button class="btn white" data-mo="new">Start with ${esc(D.player.current()?.title || 'a song')}</button></div>`);
  return later(`${head}<div class="mo-feed" id="moFeed" data-kind="yours">${all.map((m) => `<article class="mo-card" data-id="${esc(m.id)}">
    <video playsinline loop muted preload="metadata" ${m.thumb ? `poster="${esc(m.thumb)}"` : ''}></video>
    <div class="mo-card-info"><span>${esc(new Date(m.created).toLocaleDateString())}${m.length ? ' · ' + fmtTime(m.length) : ''}${m.posted ? ' · Posted' : ''}</span></div>
    <div class="mo-card-btns">
      <button class="icon" data-mo="sound" aria-label="Sound on">${SPEAKER}</button>
      ${m.track && !m.posted ? `<button class="icon" data-mo="post" aria-label="Post to Moments">${UPLOAD}</button>` : ''}
      ${m.track ? `<button class="icon" data-mo="song" aria-label="Play this song in Spot+">${I.note}</button>` : ''}
      <button class="icon" data-mo="share" aria-label="Share or save">${I.share || I.download}</button>
      ${m.track ? `<button class="icon" data-mo="remix" aria-label="Make another with this song">${I.plus}</button>` : ''}
      <button class="icon" data-mo="delete" aria-label="Delete">${I.trash || I.close}</button>
    </div></article>`).join('')}</div>`);
}

function publicCard(p) {
  const { esc, I } = D, mine = p.pubkey === social.identity().pubkey;
  return `<article class="mo-card" data-pid="${esc(p.id)}">
    <video playsinline loop muted preload="none" ${p.image ? `poster="${esc(p.image)}"` : ''}></video>
    <div class="mo-card-info"><b>${esc(p.name || 'Spot+ listener')}${mine ? ' · You' : ''}</b>${p.caption ? `<span>${esc(p.caption)}</span>` : ''}${p.song ? `<span class="mo-song-tag">♪ ${esc(p.song.title)} · ${esc(p.song.artist)}</span>` : ''}</div>
    <div class="mo-card-btns">
      <button class="icon" data-mo="sound" aria-label="Sound on">${SPEAKER}</button>
      <button class="icon mo-like" data-mo="like" aria-label="Like">${HEART}<small>0</small></button>
      ${p.song ? `<button class="icon" data-mo="song" aria-label="Play this song in Spot+">${I.note}</button><button class="icon" data-mo="remix" aria-label="Make one with this song">${I.plus}</button>` : ''}
      <button class="icon" data-mo="more" aria-label="More">${I.more || '⋯'}</button>
    </div></article>`;
}

function videoSources(p) {
  const hosts = social.HOSTS.map((h) => `${h}/${p.hash}${/webm/.test(p.mime) ? '.webm' : '.mp4'}`);
  return [...new Set([p.url, ...p.fallbacks, ...(p.hash ? hosts : [])])];
}

function mountFeed() {
  const feed = document.getElementById('moFeed'), view = document.querySelector('main') || document;
  view.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { feedTab = b.dataset.tab; D.route({ keepScroll: false }); }));
  document.getElementById('moImport')?.addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    await saveMoment({ id: 'm' + Date.now(), created: Date.now(), title: f.name.replace(/\.[^.]+$/, ''), artist: 'Added video', blob: f, type: f.type });
    feedTab = 'yours'; D.toast('Added to your Moments'); D.route({ keepScroll: true });
  });
  view.querySelectorAll('[data-mo=new]').forEach((b) => b.addEventListener('click', () => openMomentEditor(D.player.current())));
  document.getElementById('moShare')?.addEventListener('change', (e) => {
    social.setSharingListening(e.target.checked);
    D.toast(e.target.checked ? 'Sharing the song you’re playing on Moments' : 'Stopped sharing what you’re playing');
    if (e.target.checked && D.player.current()) social.publishNowPlaying(D.player.current(), { seconds: Math.max(60, (D.player.duration?.() || 0) - (D.player.position?.() || 0)) });
  });
  view.querySelectorAll('[data-friend]').forEach((b) => b.addEventListener('click', async () => {
    const f = friendsNow[Number(b.dataset.friend)]; if (!f?.song) return;
    const hit = (await D.api.search(`${f.song.artist} ${f.song.title}`).catch(() => null))?.tracks?.[0];
    if (hit) D.player.playList([hit], 0); else D.toast('Couldn’t find that song');
  }));
  if (!feed) return;
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) { const v = en.target.querySelector('video'); if (en.isIntersecting && en.intersectionRatio > 0.6) { if (!v.src && v.dataset.srcs) loadSrc(v); v.play().catch(() => {}); } else v.pause(); }
  }, { threshold: [0, 0.6, 1] });
  const onSound = (v, b) => { v.muted = !v.muted; b.classList.toggle('on', !v.muted); if (!v.muted) { D.player.pause(); feed.querySelectorAll('video').forEach((o) => { if (o !== v) o.muted = true; }); feed.querySelectorAll('[data-mo=sound]').forEach((o) => { if (o !== b) o.classList.remove('on'); }); } };
  if (feed.dataset.kind === 'public') { mountPublic(feed, io, onSound); return; }
  feed.querySelectorAll('.mo-card').forEach(async (card) => {
    const m = await getMoment(card.dataset.id); if (!m?.blob) return;
    const url = URL.createObjectURL(m.blob); feedUrls.push(url);
    card.querySelector('video').src = url; io.observe(card);
    card.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-mo]'), v = card.querySelector('video');
      if (!b) { v.paused ? v.play() : v.pause(); return; }
      const act = b.dataset.mo;
      if (act === 'sound') onSound(v, b);
      if (act === 'song' && m.track) D.player.playList([m.track], 0);
      if (act === 'remix' && m.track) openMomentEditor(m.track);
      if (act === 'share') shareBlob(m.blob, m.title);
      if (act === 'post') postLocal(m, b);
      if (act === 'delete' && confirm('Delete this Moment from this phone?')) { await deleteMoment(m.id); card.remove(); }
    });
  });
}

function loadSrc(v) {
  const list = JSON.parse(v.dataset.srcs || '[]'); let i = Number(v.dataset.i || 0);
  if (i >= list.length) return; v.dataset.i = String(i + 1); v.src = list[i];
}

async function mountPublic(feed, io, onSound) {
  const byId = new Map(publicPosts.map((p) => [p.id, p]));
  const wire = (card) => {
    const p = byId.get(card.dataset.pid), v = card.querySelector('video'); if (!p) return;
    v.dataset.srcs = JSON.stringify(videoSources(p));
    v.addEventListener('error', () => loadSrc(v));
    io.observe(card);
    card.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-mo]');
      if (!b) { v.paused ? v.play() : v.pause(); return; }
      const act = b.dataset.mo;
      if (act === 'sound') onSound(v, b);
      if (act === 'song' && p.song) D.player.playList([p.song], 0);
      if (act === 'remix' && p.song) openMomentEditor(p.song);
      if (act === 'like' && !b.classList.contains('on')) { b.classList.add('on'); const n = b.querySelector('small'); n.textContent = String(+n.textContent + 1); social.like(p).catch(() => { b.classList.remove('on'); n.textContent = String(+n.textContent - 1); D.toast('Couldn’t like it. Try again.'); }); }
      if (act === 'more') moreSheet(p, card);
    });
  };
  feed.querySelectorAll('.mo-card').forEach(wire);
  // Live: new Moments appear as they're posted (straight in at the top, or behind a "new" pill when you've scrolled).
  stopLive?.();
  const fresh = [];
  const pill = document.createElement('button');
  pill.className = 'mo-new-pill'; pill.hidden = true; pill.type = 'button';
  feed.before(pill);
  const scroller = () => document.scrollingElement || document.documentElement;
  const showFresh = () => {
    while (fresh.length) { const p = fresh.pop(); publicPosts.unshift(p); feed.insertAdjacentHTML('afterbegin', publicCard(p)); wire(feed.firstElementChild); feed.firstElementChild.classList.add('mo-fresh'); }
    pill.hidden = true;
  };
  pill.addEventListener('click', () => { showFresh(); feed.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  stopLive = social.liveFeed({
    since: publicPosts[0]?.created ? publicPosts[0].created + 1000 : Date.now() - 60000,
    shownIds: () => [...byId.keys()],
    onPost: (p) => {
      if (byId.has(p.id) || !document.body.contains(feed)) return;
      if (feed.dataset.kind === 'following' && !social.isFollowing(p.pubkey)) return;
      byId.set(p.id, p); fresh.push(p);
      if (scroller().scrollTop < 120) showFresh();
      else { pill.hidden = false; pill.textContent = `↑ ${fresh.length} new Moment${fresh.length === 1 ? '' : 's'}`; }
    },
    onGone: (id, pubkey) => { const p = byId.get(id); if (!p || p.pubkey !== pubkey) return; feed.querySelector(`[data-pid="${CSS.escape(id)}"]`)?.remove(); },
  });
  const leave = () => { if (location.hash.startsWith('#/moments') && document.body.contains(feed)) return; stopLive?.(); stopLive = null; window.removeEventListener('hashchange', leave); };
  window.addEventListener('hashchange', leave);
  social.fetchLikes(publicPosts.map((p) => p.id)).then((likes) => {
    for (const [id, l] of likes) { const b = feed.querySelector(`[data-pid="${CSS.escape(id)}"] .mo-like`); if (b) { b.querySelector('small').textContent = String(l.n); b.classList.toggle('on', l.mine); } }
  }).catch(() => {});
  // Older posts load as you reach the end.
  const more = document.getElementById('moMore'); let busy = false;
  if (more && publicCursor) new IntersectionObserver(async ([en]) => {
    if (!en.isIntersecting || busy || !publicCursor) return; busy = true;
    const older = (await social.fetchFeed({ until: publicCursor }).catch(() => [])).filter((p) => !byId.has(p.id));
    publicCursor = older.length ? Math.floor(older[older.length - 1].created / 1000) - 1 : null;
    older.forEach((p) => { byId.set(p.id, p); publicPosts.push(p); feed.insertAdjacentHTML('beforeend', publicCard(p)); wire(feed.lastElementChild); });
    busy = false;
  }, { rootMargin: '600px' }).observe(more);
}

function moreSheet(p, card) {
  const mine = p.pubkey === social.identity().pubkey;
  D.openSheet({ head: '<div class="sheet-title">Moment</div>', items: [
    { icon: D.I.share || D.I.download, label: 'Share link to the video', fn: async () => { try { await navigator.share({ url: p.url, title: p.song ? `${p.song.title} — Spot+ Moment` : 'Spot+ Moment' }); } catch { navigator.clipboard?.writeText(p.url); D.toast('Link copied'); } } },
    mine && { icon: D.I.trash || D.I.close, label: 'Remove my post', sub: 'Takes it off the feed and the video hosts', fn: async () => { try { await social.removePost(p); card.remove(); D.toast('Post removed'); } catch (e) { D.toast(e.message); } } },
    !mine && (social.isFollowing(p.pubkey)
      ? { icon: D.I.check || D.I.close, label: `Unfollow ${p.name || 'this listener'}`, fn: () => { social.unfollow(p.pubkey); D.toast('Unfollowed'); } }
      : { icon: D.I.plus, label: `Follow ${p.name || 'this listener'}`, sub: 'See their Moments in Following', fn: () => { social.follow(p.pubkey, p.name); D.toast(`Following ${p.name || 'this listener'}`); } }),
    !mine && { icon: D.I.close, label: 'Not interested', sub: 'Hide this Moment', fn: () => { social.hide(p.id); card.remove(); } },
    !mine && { icon: D.I.close, label: `Hide everything from ${p.name || 'this listener'}`, fn: () => { social.block(p.pubkey); D.route({ keepScroll: true }); } },
    !mine && { icon: D.I.close, label: 'Report', sub: 'Hides it and flags it to the relays', fn: async () => { social.hide(p.id); card.remove(); await social.report(p).catch(() => {}); D.toast('Reported. Thanks.'); } },
  ].filter(Boolean) });
}

async function postLocal(m, btn) {
  if (!social.displayName()) {
    const name = await D.ask({ title: 'Your name on Moments', message: 'Shown on Moments you post. You can use a nickname.', placeholder: 'Nickname', ok: 'Continue', allowEmpty: true });
    if (name === null) return; social.setDisplayName(name || 'Spot+ listener');
  }
  const caption = await D.ask({ title: 'Post to Moments', message: 'Anyone using Spot+ can see posted Moments. The video is stored on free public video hosts, and you can remove it later.', placeholder: 'Add a caption (optional)', ok: 'Post', allowEmpty: true });
  if (caption === null) return;
  const t = D.toast('Posting…', { sticky: true }); btn && (btn.disabled = true);
  try {
    const thumbBlob = m.thumb ? await (await fetch(m.thumb)).blob() : null;
    const ev = await social.postMoment({ blob: m.blob, thumbBlob, caption: caption || '', track: m.track, length: m.length, onStep: (s) => t.set(s) });
    await saveMoment({ ...m, posted: ev.id });
    t.set('Posted to Moments'); t.close(2500); btn?.remove();
  } catch (e) { t.set(e.message || 'Couldn’t post. Try again.'); t.close(4500); btn && (btn.disabled = false); }
}

async function shareBlob(blob, title = 'Moment') {
  const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm';
  const file = new File([blob], `${String(title).replace(/[^\w\- ]+/g, '').trim() || 'Moment'}.${ext}`, { type: blob.type || 'video/mp4' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  D.toast('Video saved to your downloads');
}

/* ---------------- Editor ---------------- */
export async function viewMomentNew() {
  await ready;
  const t = pendingTrack || D.player.current(); pendingTrack = null;
  setTimeout(() => mountEditor(t), 0);
  const { esc } = D;
  const moods = MOOD_KEYS.map((k) => `<button class="chip" data-mood="${k}">${MOODS[k].label}</button>`).join('');
  const layouts = Object.entries(LAYOUTS).map(([k, v]) => `<button class="chip" data-layout="${k}">${v}</button>`).join('');
  return `<div class="mo-editor">
  <div class="mo-stage"><canvas id="moCanvas" width="${W}" height="${H}"></canvas><button class="mo-play" id="moPlay" aria-label="Preview">${D.I.play}</button><div class="mo-rec" id="moRec" hidden><b id="moRecText">Making your Moment…</b><div class="mo-bar"><i id="moRecBar"></i></div><button class="btn small" id="moCancel">Cancel</button></div></div>
  <div class="mo-panel">
    <div class="mo-song" id="moSong"></div>
    <div class="mo-find" id="moFind" hidden><input id="moQ" placeholder="Search for any song" autocomplete="off"><div id="moResults"></div></div>
    <div class="mo-sec"><h3>Style</h3><div class="chips">${moods}</div></div>
    <div class="mo-sec"><h3>Part of the song</h3>
      <label class="mo-range">Start <span id="moStartT">0:00</span><input type="range" id="moStart" min="0" max="100" step="1" value="0"></label>
      <label class="mo-range">End <span id="moEndT">0:30</span><input type="range" id="moEnd" min="1" max="100" step="1" value="30"></label>
      <div class="chips"><button class="chip" data-len="all">Whole song</button><button class="chip" data-len="60">Best 1 min</button><button class="chip" data-len="30">Best 30s</button><button class="chip" data-len="15">Best 15s</button></div>
    </div>
    <div class="mo-sec"><h3>Pictures</h3><p class="muted mo-hint">Spot+ adds the artist’s photos and covers for you. Photos you add are kept for every Moment.</p><div class="mo-media" id="moMedia"></div><label class="btn small">Add your photos or clips<input type="file" id="moFiles" accept="image/*,video/*" multiple hidden></label></div>
    <div class="mo-sec"><h3>Layout</h3><div class="chips">${layouts}</div></div>
    <div class="mo-sec"><h3>On screen</h3>
      <label class="mo-toggle"><input type="checkbox" id="moLyrics"> Synced lyrics</label>
      <label class="mo-toggle"><input type="checkbox" id="moTitle" checked> Song name</label>
      <label class="mo-toggle">Visualizer <select id="moViz"><option value="none">None</option><option value="bars">Bars</option><option value="wave">Wave</option><option value="ring">Ring</option></select></label>
      <label class="mo-toggle">Cuts <select id="moCut"><option value="beat">On the beat</option><option value="slow">Slow</option></select></label>
      <input id="moCaption" maxlength="80" placeholder="Add a caption">
    </div>
    <button class="btn primary mo-make" id="moMake">Make Moment</button>
    <p class="muted mo-note" id="moSmart"></p><p class="muted mo-note">Recording happens on your phone in real time. Keep Spot+ open until it finishes.</p>
  </div></div>`;
}

function closeEditor() {
  if (!session) return;
  session.stopped = true;
  cancelAnimationFrame(session.raf);
  try { session.rec?.state === 'recording' && session.rec.stop(); } catch {}
  try { session.audio.pause(); } catch {}
  session.media.forEach((m) => { try { m.el.pause?.(); } catch {} if (m.own) URL.revokeObjectURL(m.url); });
  if (session.audioUrl) URL.revokeObjectURL(session.audioUrl);
  try { session.ac?.close(); } catch {}
  session = null;
}

async function mountEditor(track) {
  closeEditor();
  const canvas = document.getElementById('moCanvas'); if (!canvas) return;
  const s = session = {
    canvas, ctx: canvas.getContext('2d'), track: null, media: [], lines: null, opts: { ...moodSettings('clean'), layout: 'full', lyrics: false, title: true, caption: '', start: 0, end: 30 },
    audio: new Audio(), beat: new BeatDetector(), clock: null, grain: makeGrain(), freq: null, wave: null, stopped: false,
  };
  s.audio.preload = 'auto'; s.audio.setAttribute('playsinline', '');
  const $ = (id) => document.getElementById(id);
  const sync = () => {
    document.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('on', b.dataset.mood === s.opts.mood));
    document.querySelectorAll('[data-layout]').forEach((b) => b.classList.toggle('on', b.dataset.layout === s.opts.layout));
    $('moViz').value = s.opts.viz; $('moCut').value = s.opts.cut;
    const d = s.track?.duration || 30;
    $('moStart').max = Math.max(1, Math.floor(d - 1)); $('moEnd').max = Math.floor(d);
    $('moStart').value = s.opts.start; $('moEnd').value = s.opts.end;
    $('moStartT').textContent = fmtTime(s.opts.start); $('moEndT').textContent = `${fmtTime(s.opts.end)} · ${fmtTime(s.opts.end - s.opts.start)} long`;
    const lenKey = !s.userRange ? (s.wantLen === Infinity ? 'all' : String(s.wantLen)) : '';
    document.querySelectorAll('[data-len]').forEach((b) => b.classList.toggle('on', b.dataset.len === lenKey));
    $('moMake').textContent = `Make Moment · ${fmtTime(s.opts.end - s.opts.start)}`;
    replan();
    renderMediaList(); draw(s.opts.start + 0.6);
  };
  s.sync = sync;
  document.querySelector('.mo-editor').addEventListener('click', (e) => {
    const m = e.target.closest('[data-mood]'), l = e.target.closest('[data-layout]'), len = e.target.closest('[data-len]');
    if (m) { s.userMood = true; s.opts = { ...s.opts, ...moodSettings(m.dataset.mood), layout: s.opts.layout }; sync(); }
    if (l) { s.opts.layout = l.dataset.layout; sync(); }
    if (len) {
      const d = s.track?.duration || 30, v = len.dataset.len;
      s.userRange = false;
      if (v === 'all') { s.wantLen = Infinity; s.opts.start = 0; s.opts.end = d; }
      else { if (v !== 'best') s.wantLen = Number(v); autoRange(); }
      sync();
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) { const [gone] = s.media.splice(Number(rm.dataset.rm), 1); if (gone?.own) URL.revokeObjectURL(gone.url); if (gone?.poolId) poolRemove(gone.poolId).catch(() => {}); sync(); }
    if (e.target.closest('#moRetry') && s.track) setTrack(s.track);
    if (e.target.closest('#moChange')) { $('moFind').hidden = !$('moFind').hidden; $('moQ').focus(); }
  });
  // Dragging snaps to the nearest bar once the song has been analyzed, so edits stay on the beat.
  const snap = (v) => (s.analysis ? nearestDownbeat(s.analysis, +v) : +v);
  $('moStart').addEventListener('input', (e) => { s.userRange = true; const r = clampRange(snap(e.target.value), Math.max(s.opts.end, +e.target.value + 1), s.track?.duration); s.opts.start = r.start; s.opts.end = r.end; sync(); });
  $('moEnd').addEventListener('input', (e) => { s.userRange = true; const r = clampRange(s.opts.start, snap(e.target.value), s.track?.duration); s.opts.end = r.end; sync(); });
  $('moViz').addEventListener('change', (e) => { s.opts.viz = e.target.value; draw(s.opts.start); });
  $('moCut').addEventListener('change', (e) => { s.opts.cut = e.target.value; s.userMood = true; sync(); });
  $('moLyrics').addEventListener('change', (e) => { s.opts.lyrics = e.target.checked; draw(s.opts.start); });
  $('moTitle').addEventListener('change', (e) => { s.opts.title = e.target.checked; draw(s.opts.start); });
  $('moCaption').addEventListener('input', (e) => { s.opts.caption = e.target.value; draw(s.opts.start); });
  $('moFiles').addEventListener('change', async (e) => { for (const f of e.target.files) await addFile(f); e.target.value = ''; sync(); D.toast('Saved for your next Moments too'); });
  $('moPlay').addEventListener('click', togglePreview);
  $('moMake').addEventListener('click', record);
  $('moCancel').addEventListener('click', () => { s.cancelled = true; if (s.rec && s.rec.state !== 'inactive') s.rec.stop(); else if (s.rec) { s.audio.pause(); s.rec.onstop?.(); } });
  let qTimer;
  $('moQ').addEventListener('input', (e) => {
    clearTimeout(qTimer); const q = e.target.value.trim();
    qTimer = setTimeout(async () => {
      if (!q) { $('moResults').innerHTML = ''; return; }
      const list = (await D.api.searchTracks(q).catch(() => [])).slice(0, 6);
      $('moResults').innerHTML = list.map((t, i) => `<button class="mo-result" data-i="${i}"><img src="${D.esc(t.cover || '')}" alt=""><span><b>${D.esc(t.title)}</b><small>${D.esc(t.artist)}</small></span></button>`).join('');
      $('moResults').onclick = (ev) => { const b = ev.target.closest('[data-i]'); if (b) { $('moFind').hidden = true; setTrack(list[+b.dataset.i]); } };
    }, 300);
  });
  sync();
  if (track) setTrack(track); else { $('moFind').hidden = false; renderSong(); }
}

function renderSong() {
  const s = session, el = document.getElementById('moSong'); if (!el) return;
  const t = s.track;
  el.innerHTML = t ? `<img src="${D.esc(t.cover || '')}" alt=""><span><b>${D.esc(t.title)}</b><small>${D.esc(t.artist)}${s.status ? ' · ' + D.esc(s.status) : ''}</small></span>${!s.ready && /Retry/.test(s.status || '') ? '<button class="btn small" id="moRetry">Retry</button>' : ''}<button class="btn small" id="moChange">Change song</button>`
    : `<span><b>Pick a song</b><small>Any song on Spot+</small></span><button class="btn small" id="moChange">Search</button>`;
}

async function setTrack(t) {
  const s = session; if (!s) return;
  s.track = t; s.lines = null; s.status = 'Getting the song…'; s.ready = false;
  s.media.filter((m) => m.auto).forEach((m) => m.el.pause?.());
  s.media = s.media.filter((m) => !m.auto);
  s.analysis = null; s.userRange = false; s.userMood = false; s.wantLen = s.wantLen || Infinity;
  s.opts.start = 0; s.opts.end = t.duration || 30;
  renderSong(); s.sync();
  const mine = s;
  // Album art first (instant), then lyrics, the Canvas loop and the audio in parallel.
  const art = await loadImage(t.coverXl || t.cover).catch(() => null);
  if (session !== mine) return;
  if (art) s.media.unshift({ kind: 'image', el: art, auto: true, label: 'Album art', fit: true });
  s.sync();
  if (!s.poolLoaded) {
    s.poolLoaded = true;
    poolList().then(async (items) => { for (const it of items.slice(0, 20)) { if (session !== mine) return; await addFile(new File([it.blob], 'saved', { type: it.type }), it.id); } s.sync(); });
  }
  artistPictures(t).then(async (urls) => {
    for (const [i, u] of urls.entries()) { const img = await loadImage(u).catch(() => null); if (session !== mine || s.track !== t) return; if (img) s.media.push({ kind: 'image', el: img, auto: true, label: i === 0 ? 'Artist photo' : 'Cover', fit: i > 0 }); }
    s.sync();
  }).catch(() => {});
  D.api.lyrics(t).then((r) => { if (session === mine && r?.synced?.length) { s.lines = r.synced; if (s.analysis && !s.userRange) autoRange(); s.sync(); } }).catch(() => {});
  D.findVisualLoop(t).then(async (loop) => {
    if (session !== mine || !loop?.url) return;
    const v = await loadVideo(loop.url).catch(() => null);
    if (v && session === mine) { s.media.splice(art ? 1 : 0, 0, { kind: 'video', el: v, auto: true, label: 'Canvas' }); s.sync(); }
  }).catch(() => {});
  const ok = await attachSong(s, t, () => session === mine);
  if (session !== mine) return;
  s.ready = ok; s.status = ok ? '' : 'Couldn’t get this song right now. Tap Retry or pick another.';
  renderSong();
  if (ok) listen(s, mine);
}

/* Listen to the whole song once (in the background) and let the director decide the best
   part, the mood and the edit. The editor works before this finishes. */
async function listen(s, mine) {
  const note = (txt) => { const el = document.getElementById('moSmart'); if (el && session === mine) el.textContent = txt; };
  note('Listening to the song to find the best part and the beat…');
  try {
    const res = await fetch(s.audio.currentSrc || s.audio.src);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    if (session !== mine) return;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OAC(1, 22050, 22050);
    const audio = await new Promise((resolve, reject) => { const p = oc.decodeAudioData(buf, resolve, reject); p?.then?.(resolve, reject); });
    if (session !== mine) return;
    const a = analyzeSong(audio.getChannelData(0), audio.sampleRate);
    s.analysis = a;
    if (!s.userRange) autoRange();
    s.sync();
    note(`${Math.round(a.feel || a.bpm)} BPM · cuts follow the beat`);
  } catch (e) { console.warn('Moments analysis', e); note(''); }
}

function autoRange() {
  const s = session; if (!s?.track) return;
  const d = s.analysis?.duration || s.track.duration || 30, len = Math.min(s.wantLen || Infinity, d);
  if (s.analysis) { const seg = bestSegment(s.analysis, len, s.lines); s.opts.start = seg.start; s.opts.end = seg.end; }
  else { s.opts.start = 0; s.opts.end = len; }
}

function replan() {
  const s = session; if (!s) return;
  const mood = s.opts.cut === 'slow' && !['cinematic', 'lofi'].includes(s.opts.mood) ? 'cinematic' : s.opts.mood;
  s.plan = planScenes(s.analysis, s.opts.start, s.opts.end, { mood, count: s.opts.layout === 'lyrics' ? 1 : s.media.length });
}

/* Get the song playing in the editor as fast as possible: from this phone if it's saved or
   playing, otherwise streamed from the same source the player uses (no waiting for a full
   download), and only as a last resort downloaded whole. The audio must be readable by the
   page (CORS) so it can be recorded; sources that aren't are skipped. */
async function attachSong(s, t, alive) {
  const a = s.audio;
  a.crossOrigin = 'anonymous';
  const tryUrl = (url, own = false) => new Promise((resolve) => {
    if (!alive()) return resolve(false);
    let done = false;
    const finish = (ok) => { if (done) return; done = true; clearTimeout(tm); a.removeEventListener('loadedmetadata', yes); a.removeEventListener('error', no); if (!ok && own) URL.revokeObjectURL(url); if (ok && own) { if (s.audioUrl) URL.revokeObjectURL(s.audioUrl); s.audioUrl = url; } resolve(ok); };
    const yes = () => finish(true), no = () => finish(false), tm = setTimeout(() => finish(false), 15000);
    a.addEventListener('loadedmetadata', yes); a.addEventListener('error', no);
    a.src = url; a.load();
  });
  const playable = (r) => r && r.url && !r.preview && r.kind !== 'youtube-embed';
  const local = await D.player.localSongUrl(t).catch(() => null);
  if (local && await tryUrl(local, true)) return true;
  s.status = 'Getting the song…'; renderSong();
  const first = await D.api.resolve(t).catch(() => null);
  if (playable(first) && await tryUrl(first.url)) return true;
  const readable = await D.api.resolve(t, { cors: true }).catch(() => null);
  if (playable(readable) && readable.url !== first?.url && await tryUrl(readable.url)) return true;
  try { const blob = await D.player.songBlob(t); if (await tryUrl(URL.createObjectURL(blob), true)) return true; } catch (e) { console.warn('Moments audio', e); }
  return false;
}

function renderMediaList() {
  const s = session, el = document.getElementById('moMedia'); if (!el) return;
  el.innerHTML = s.media.map((m, i) => `<div class="mo-thumb"><span>${D.esc(m.label || (m.kind === 'video' ? 'Clip' : 'Photo'))}</span><button class="icon" data-rm="${i}" aria-label="Remove">${D.I.close}</button></div>`).join('') || '<p class="muted">Pictures load in a moment…</p>';
  const th = el.querySelectorAll('.mo-thumb');
  s.media.forEach((m, i) => { const c = document.createElement('canvas'); c.width = 96; c.height = 170; const x = c.getContext('2d'); try { const sw = m.el.videoWidth || m.el.naturalWidth, sh = m.el.videoHeight || m.el.naturalHeight; if (sw) { const f = focusOf(m), r = focusRect(sw, sh, { x: 0, y: 0, w: 96, h: 170 }, 1, f.x, f.y); x.drawImage(m.el, r.x, r.y, r.w, r.h); } } catch {} th[i]?.prepend(c); });
}

async function addFile(f, poolId = null) {
  const url = URL.createObjectURL(f);
  try {
    const item = f.type.startsWith('video/') ? { kind: 'video', el: await loadVideo(url), url, own: true, label: 'Your clip' } : { kind: 'image', el: await loadImage(url), url, own: true, label: 'Your photo' };
    item.poolId = poolId || await poolAdd(f).catch(() => null);
    // Your pictures go first, ahead of the artist's.
    const firstAuto = session.media.findIndex((m) => m.auto && m.label !== 'Album art');
    session.media.splice(firstAuto < 0 ? session.media.length : firstAuto, 0, item);
    return item;
  } catch { URL.revokeObjectURL(url); if (!poolId) D.toast('That file couldn’t be opened'); return null; }
}

/* The artist's photo and their other covers, so a Moment looks good with no picking. */
async function artistPictures(t) {
  let id = t.artistId;
  if (!id) id = (await D.api.searchArtists(String(t.artist || '').split(/,|&| feat/i)[0].trim(), 1).catch(() => []))[0]?.id;
  if (!id) return [];
  const d = await D.api.artist(id).catch(() => null); if (!d) return [];
  const seen = new Set([t.coverXl, t.cover].filter(Boolean));
  const urls = [d.artist.pictureXl || d.artist.picture, ...d.albums.map((a) => a.coverXl || a.cover)].filter((u) => u && !seen.has(u) && !/\/images\/(artist|cover)\/\//.test(u) && (seen.add(u), true));
  return urls.slice(0, 7);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    if (!url) return reject(new Error('no image'));
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('image failed')); img.src = url;
  });
}
function loadVideo(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const done = () => { v.play().catch(() => {}); resolve(v); };
    v.onloadeddata = done; v.onerror = () => reject(new Error('video failed')); v.src = url;
    setTimeout(() => reject(new Error('video timeout')), 12000);
  });
}

function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}

/* ---------------- Audio graph ---------------- */
function ensureGraph() {
  const s = session; if (s.ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  s.ac = new AC();
  s.src = s.ac.createMediaElementSource(s.audio);
  s.an = s.ac.createAnalyser(); s.an.fftSize = 1024; s.an.smoothingTimeConstant = 0.6;
  s.out = s.ac.createGain(); s.out.gain.value = 1;
  s.dest = s.ac.createMediaStreamDestination();
  s.fade = s.ac.createGain();
  s.src.connect(s.an); s.src.connect(s.fade); s.fade.connect(s.dest); s.fade.connect(s.out); s.out.connect(s.ac.destination);
  s.freq = new Uint8Array(s.an.frequencyBinCount); s.wave = new Uint8Array(s.an.fftSize);
}

function analyse(now) {
  const s = session; if (!s.an) return false;
  s.an.getByteFrequencyData(s.freq); s.an.getByteTimeDomainData(s.wave);
  let bass = 0; for (let i = 1; i < 12; i++) bass += s.freq[i]; bass /= 11;
  return s.beat.push(bass, now);
}

async function togglePreview() {
  const s = session; if (!s?.ready) { D.toast(s?.status || 'Pick a song first'); return; }
  if (s.recording) return;
  if (!s.audio.paused) { s.audio.pause(); cancelAnimationFrame(s.raf); setPlayIcon(false); return; }
  ensureGraph(); await s.ac.resume().catch(() => {});
  D.player.pause();
  s.out.gain.value = 1;
  if (s.audio.currentTime < s.opts.start || s.audio.currentTime >= s.opts.end) s.audio.currentTime = s.opts.start;
  replan();
  await s.audio.play().catch(() => {}); setPlayIcon(true);
  const loop = () => {
    if (!session || s.stopped) return;
    const t = s.audio.currentTime;
    if (t >= s.opts.end) { s.audio.currentTime = s.opts.start; }
    draw(t, analyse(t));
    if (!s.audio.paused) s.raf = requestAnimationFrame(loop); else setPlayIcon(false);
  };
  loop();
}
function setPlayIcon(on) { const b = document.getElementById('moPlay'); if (b) { b.innerHTML = on ? D.I.pause : D.I.play; b.classList.toggle('playing', on); } }

/* ---------------- Recording ---------------- */
async function record() {
  const s = session; if (!s?.ready) { D.toast(s?.status || 'Pick a song first'); return; }
  const type = pickRecorderType();
  if (!type || !s.canvas.captureStream) { D.toast('This browser can’t record video. Update iOS or try Chrome.'); return; }
  ensureGraph(); await s.ac.resume().catch(() => {});
  D.player.pause(); s.audio.pause(); cancelAnimationFrame(s.raf); setPlayIcon(false);
  const length = s.opts.end - s.opts.start;
  let stream;
  try { stream = s.canvas.captureStream(30); s.dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr)); }
  catch { D.toast('Recording isn’t allowed for this picture. Remove the Canvas clip and try again.'); return; }
  const chunks = [];
  const rec = s.rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 160_000 });
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  s.recording = true; s.cancelled = false; s.out.gain.value = 0.0001;   // record quietly; the phone stays silent
  const ui = document.getElementById('moRec'); ui.hidden = false;
  const bar = document.getElementById('moRecBar'), txt = document.getElementById('moRecText');
  replan(); s.beat = new BeatDetector();
  s.media.forEach((m) => { if (m.kind === 'video') { try { m.el.currentTime = 0; m.el.play(); } catch {} } });
  // Start recording only once the song is actually playing from the start point, and pause
  // the recording whenever a streamed song stops to buffer, so the video never freezes.
  txt.textContent = 'Getting ready…';
  await new Promise((resolve) => { const done = () => { s.audio.removeEventListener('seeked', done); resolve(); }; s.audio.addEventListener('seeked', done); s.audio.currentTime = s.opts.start; setTimeout(done, 8000); });
  const finished = new Promise((resolve) => { rec.onstop = resolve; });
  const onWait = () => { if (rec.state === 'recording') rec.pause(); };
  const onPlay = () => { if (rec.state === 'paused') rec.resume(); else if (rec.state === 'inactive' && !s.cancelled) rec.start(1000); };
  s.audio.addEventListener('waiting', onWait); s.audio.addEventListener('playing', onPlay);
  await s.audio.play().catch(() => {});
  if (rec.state === 'inactive' && !s.audio.paused) rec.start(1000);
  const wake = await navigator.wakeLock?.request?.('screen').catch(() => null);
  const loop = () => {
    if (!session || s.stopped || s.cancelled) return;
    if (rec.state !== 'recording') { s.raf = requestAnimationFrame(loop); return; }
    const t = s.audio.currentTime;
    draw(t, analyse(t));
    const p = Math.min(1, (t - s.opts.start) / length);
    bar.style.width = `${Math.round(p * 100)}%`; txt.textContent = `Making your Moment… ${fmtTime(t - s.opts.start)} of ${fmtTime(length)}`;
    if (t >= s.opts.end || s.audio.ended) { rec.stop(); return; }
    s.raf = requestAnimationFrame(loop);
  };
  loop();
  await finished;
  s.audio.removeEventListener('waiting', onWait); s.audio.removeEventListener('playing', onPlay);
  wake?.release?.().catch(() => {});
  s.audio.pause(); s.out.gain.value = 1; s.recording = false; ui.hidden = true;
  if (s.cancelled || !session) { D.toast('Moment cancelled'); return; }
  const blob = new Blob(chunks, { type: type.split(';')[0] });
  if (blob.size < 20000) { D.toast('The recording came out empty. Keep Spot+ on screen while it records.'); return; }
  const t = s.track, id = 'm' + Date.now();
  const saved = { id, created: Date.now(), title: t.title, artist: t.artist, length, type: blob.type, blob, thumb: thumbnail(), track: slimTrack(t) };
  await saveMoment(saved);
  D.openSheet({ head: '<div class="sheet-title">Your Moment is ready</div>', items: [
    { icon: UPLOAD, label: 'Post to Moments', sub: 'Everyone on Spot+ can watch it in For you', fn: () => postLocal(saved, null) },
    { icon: D.I.share || D.I.download, label: 'Share or save to Photos', sub: 'TikTok, Instagram, Messages and more', fn: () => shareBlob(blob, t.title) },
    { icon: D.I.note, label: 'Open Moments', sub: 'Your feed of everything you’ve made', fn: () => D.go('#/moments') },
    { icon: D.I.plus, label: 'Make another', fn: () => {} },
  ] });
}

function thumbnail() { const c = document.createElement('canvas'); c.width = 270; c.height = 480; c.getContext('2d').drawImage(session.canvas, 0, 0, 270, 480); try { return c.toDataURL('image/jpeg', 0.7); } catch { return ''; } }
const slimTrack = (t) => t && ({ id: t.id, title: t.title, artist: t.artist, album: t.album, cover: t.cover, coverXl: t.coverXl, duration: t.duration, searchTitle: t.searchTitle, artistId: t.artistId, albumId: t.albumId, explicit: t.explicit });

/* ---------------- Drawing ---------------- */
const FONTS = { heavy: '900 {s}px system-ui, -apple-system, sans-serif', serif: 'italic 600 {s}px Georgia, "Times New Roman", serif', light: '300 {s}px system-ui, -apple-system, sans-serif' };
const font = (kind, size) => (FONTS[kind] || FONTS.heavy).replace('{s}', size);

/* Where the subject of a picture is. Photos are measured once; clips every couple of seconds
   so the framing follows them. */
const probe = document.createElement('canvas'); probe.width = 48; probe.height = 48;
function focusOf(m, now = performance.now()) {
  if (m.focus && (m.kind !== 'video' || now - (m.focusAt || 0) < 2000)) return m.focus;
  const el = m.el, sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight;
  if (!sw) return m.focus || { x: 0.5, y: 0.45 };
  try {
    const x = probe.getContext('2d', { willReadFrequently: true }); x.drawImage(el, 0, 0, 48, 48);
    const f = saliency(x.getImageData(0, 0, 48, 48).data, 48, 48);
    // Clips move smoothly toward a new subject instead of jumping.
    m.focus = m.focus && m.kind === 'video' ? { ...f, x: m.focus.x * 0.6 + f.x * 0.4, y: m.focus.y * 0.6 + f.y * 0.4 } : f;
  } catch { m.focus = { x: 0.5, y: 0.45 }; }
  m.focusAt = now; return m.focus;
}

/* A soft, dark copy of a picture to sit behind it (tiny then stretched: a blur that works on
   every phone). */
function backdropOf(m) {
  if (m.backdrop) return m.backdrop;
  const c = document.createElement('canvas'); c.width = 18; c.height = 32;
  const x = c.getContext('2d'); try { x.drawImage(m.el, 0, 0, 18, 32); } catch {}
  x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 18, 32);
  return (m.backdrop = c);
}

function drawMedia(ctx, m, cell, zoom = 1, fx, fy) {
  const el = m.el, sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight;
  if (!sw || !sh) return;
  if (m.fit) {
    // Covers stay whole: centered over a blurred copy of themselves, so no words get cut.
    ctx.save(); ctx.beginPath(); ctx.rect(cell.x, cell.y, cell.w, cell.h); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    try { ctx.drawImage(backdropOf(m), cell.x - cell.w * 0.1, cell.y - cell.h * 0.1, cell.w * 1.2, cell.h * 1.2); } catch {}
    const w = Math.min(cell.w * 0.84, cell.h * 0.84 * sw / sh) * zoom, h = w * sh / sw;
    const x = cell.x + (cell.w - w) / 2, y = cell.y + (cell.h - h) / 2 - cell.h * 0.03;
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
    try { ctx.drawImage(el, x, y, w, h); } catch {}
    ctx.restore(); return;
  }
  const f = focusOf(m);
  const r = focusRect(sw, sh, cell, zoom, fx ?? f.x, fy ?? f.y);
  ctx.save(); ctx.beginPath(); ctx.rect(cell.x, cell.y, cell.w, cell.h); ctx.clip();
  try { ctx.drawImage(el, r.x, r.y, r.w, r.h); } catch {}
  ctx.restore();
}

/* One shot of the plan at time t: its picture(s) moving the way the director chose. */
function drawShot(ctx, sc, t, cells, media, alpha = 1, dx = 0, scale = 1) {
  if (!sc || !media.length) return;
  const p = (t - sc.t) / Math.max(0.5, sc.end - sc.t);
  ctx.save(); ctx.globalAlpha = alpha;
  if (scale !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2); }
  cells.forEach((cell, i) => {
    const m = media[(sc.media + i) % media.length], f = focusOf(m);
    const mv = motionAt(i % 2 ? (sc.motion === 'in' ? 'out' : 'in') : sc.motion, p, sc.energy, f);
    drawMedia(ctx, m, { ...cell, x: cell.x + dx }, mv.zoom, mv.fx, mv.fy);
  });
  ctx.restore();
}

function draw(t, beat = false) {
  const s = session; if (!s) return;
  const ctx = s.ctx, o = s.opts, media = s.media;
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const pulse = s.beat.pulse;
  const tt = Math.max(o.start, Math.min(t, o.end));

  if (o.layout === 'lyrics') {
    const bg = media[0], prog = (tt - o.start) / Math.max(1, o.end - o.start);
    if (bg) { drawMedia(ctx, bg, { x: -60, y: -60, w: W + 120, h: H + 120 }, 1.15 + 0.08 * prog); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H); }
    const art = media.find((m) => m.kind === 'image') || media[0];
    if (art) { const cell = { x: 140, y: 260, w: 800, h: 800 }; ctx.save(); roundRect(ctx, cell.x, cell.y, cell.w, cell.h, 36); ctx.clip(); drawMedia(ctx, art, cell, 1 + 0.02 * pulse); ctx.restore(); }
  } else if (media.length && s.plan?.length) {
    const cells = collageCells(o.layout, media.length);
    const i = sceneAt(s.plan, tt), sc = s.plan[i], prev = s.plan[i - 1];
    const tr = sc.transition, p = tr.dur ? (tt - sc.t) / tr.dur : 1;
    if (p < 1 && prev && tr.kind !== 'fade') {
      const e = ease(p);
      if (tr.kind === 'dissolve') { drawShot(ctx, prev, tt, cells, media); drawShot(ctx, sc, tt, cells, media, e); }
      else if (tr.kind === 'push') { drawShot(ctx, prev, tt, cells, media, 1, -W * e); drawShot(ctx, sc, tt, cells, media, 1, W * (1 - e)); }
      else if (tr.kind === 'zoom') { drawShot(ctx, prev, tt, cells, media, 1 - e, 0, 1 + 0.25 * e); drawShot(ctx, sc, tt, cells, media, e, 0, 1.12 - 0.12 * e); }
      else { drawShot(ctx, sc, tt, cells, media, 1, 0, 1.08 - 0.08 * e); if (tr.kind === 'punch') { ctx.fillStyle = `rgba(255,255,255,${0.32 * (1 - e)})`; ctx.fillRect(0, 0, W, H); } }
    } else drawShot(ctx, sc, tt, cells, media, 1, 0, 1 + 0.012 * pulse * (sc.energy || 0.5));
  } else {
    ctx.fillStyle = o.tint && o.tint !== '#000000' ? o.tint : '#222'; ctx.fillRect(0, 0, W, H);
  }

  // Color grade: mood tint, optional fade toward black-and-white, grain, vignette.
  if (o.mono) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = o.mono; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); }
  if (o.tintMix) { ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = Math.min(1, o.tintMix * 2.2); ctx.fillStyle = o.tint; ctx.fillRect(0, 0, W, H); }
  if (o.grain) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = o.grain; const p = ctx.createPattern(s.grain, 'repeat'); ctx.save(); ctx.translate((Math.random() * 256) | 0, (Math.random() * 256) | 0); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (o.vignette) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${o.vignette})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

  drawViz(ctx, o, s);
  if (o.lyrics && s.lines) drawLyrics(ctx, o, s, t);
  if (o.caption) { ctx.font = font(o.font, 58); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; wrapText(o.caption, 26).forEach((row, i) => ctx.fillText(row, W / 2, 190 + i * 70)); ctx.shadowBlur = 0; }
  if (o.title && s.track) drawTitle(ctx, o, s);
  // Open from black and close to black, ending on the music.
  const fin = Math.min(1, (t - o.start) / 0.5), fout = o.end - t < 1.2 ? Math.max(0, (o.end - t) / 1.2) : 1, f = Math.min(fin, fout);
  if (f < 1 && !s.audio.paused) { ctx.globalAlpha = 1 - Math.max(0, f); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (s.fade) s.fade.gain.value = Math.max(0.0001, Math.min(Math.min(1, (t - o.start) / 0.35), o.end - t < 1.6 ? Math.max(0, (o.end - t) / 1.6) : 1));
}

function drawViz(ctx, o, s) {
  if (!s.freq || o.viz === 'none') return;
  ctx.save(); ctx.fillStyle = ctx.strokeStyle = 'rgba(255,255,255,.55)';
  if (o.viz === 'bars') {
    const n = 48, bw = W / n;
    for (let i = 0; i < n; i++) { const v = s.freq[2 + Math.floor(i * 3.2)] / 255, h = Math.max(4, v * v * 200); ctx.fillRect(i * bw + 5, H - 232 - h, bw - 10, h); }
  } else if (o.viz === 'wave') {
    ctx.lineWidth = 6; ctx.beginPath();
    for (let i = 0; i < s.wave.length; i += 4) { const x = (i / s.wave.length) * W, y = H - 420 + ((s.wave[i] - 128) / 128) * 140; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  } else if (o.viz === 'ring') {
    const cx = W / 2, cy = H / 2, r = 300; ctx.lineWidth = 8;
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, v = s.freq[2 + i] / 255, r2 = r + v * 180; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke(); }
  }
  ctx.restore();
}

function drawLyrics(ctx, o, s, t) {
  const cur = lyricAt(s.lines, t); if (!cur || !cur.text) return;
  const card = o.layout === 'lyrics';
  const size = card ? 74 : (o.mood === 'clean' ? 62 : 72), rows = wrapText(cur.text, card ? 20 : 24);
  const fadeIn = Math.min(1, cur.since / 0.25), fadeOut = Math.min(1, cur.until / 0.25);
  const a = Math.max(0, Math.min(fadeIn, fadeOut)), rise = (1 - fadeIn) * 30;
  const sc = s.plan?.[sceneAt(s.plan, t)], m = sc && s.media.length ? s.media[sc.media % s.media.length] : null, fy = m?.focus?.y ?? 0.45;
  // Keep words off the subject: low on the frame when the subject is high, and the other way round.
  const baseY = card ? 1220 : (o.layout === 'full' && fy > 0.58 ? H * 0.24 : H * 0.66);
  ctx.save(); ctx.textAlign = card ? 'left' : 'center'; ctx.font = font(o.font, size);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20;
  rows.forEach((row, i) => { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillText(row, card ? 140 : W / 2, baseY + rise + i * (size * 1.18)); });
  if (card) {
    const next = s.lines[cur.index + 1]?.text; ctx.shadowBlur = 0;
    if (next) { ctx.globalAlpha = 0.45; ctx.font = font(o.font, 56); wrapText(next, 26).slice(0, 2).forEach((row, i) => ctx.fillText(row, 140, baseY + rows.length * size * 1.18 + 40 + i * 66)); }
  }
  ctx.restore();
}

function drawTitle(ctx, o, s) {
  // Quiet credit, bottom left: song and artist in small type, no box.
  const t = s.track, y = H - 120;
  ctx.save(); ctx.textAlign = 'left'; ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = '600 38px system-ui, -apple-system, sans-serif'; ctx.fillText(clip(ctx, t.title, 820), 72, y - 22);
  ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = '400 32px system-ui, -apple-system, sans-serif'; ctx.fillText(clip(ctx, t.artist, 820), 72, y + 22);
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = '600 26px system-ui, -apple-system, sans-serif'; ctx.fillText('Spot+', W - 64, y + 22);
  ctx.restore();
}
function clip(ctx, text, max) { text = String(text || ''); if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text + '…'; }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
