/* Moments: make music videos and collages from any song, and keep them in your own feed.
   Everything happens on this device: the video is drawn on a canvas while the song plays
   into it, and recorded with MediaRecorder (MP4 on iPhone). Length is up to you, up to the
   whole song; recording runs in real time, so a 3-minute Moment takes 3 minutes. */
import * as social from './moments-social.js';
import { MOODS, MOOD_KEYS, LAYOUTS, moodSettings, BeatDetector, SceneClock, collageCells, coverRect, lyricAt, wrapText, pickRecorderType, clampRange, fmtTime } from './moments-engine.js';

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
const DB = 'spotplus-moments', STORE = 'moments';
function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE); let out;
    Promise.resolve(fn(s)).then((v) => { out = v; });
    t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error);
  });
}
const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
export async function listMoments() { try { return (await tx('readonly', (s) => req(s.getAll()))).sort((a, b) => b.created - a.created); } catch { return []; } }
async function saveMoment(m) { await tx('readwrite', (s) => req(s.put(m))); }
async function deleteMoment(id) { await tx('readwrite', (s) => req(s.delete(id))); }
async function getMoment(id) { return tx('readonly', (s) => req(s.get(id))); }

/* ---------------- Feed ---------------- */
let feedTab = 'public', publicPosts = [], publicCursor = null;
export async function viewMoments(tab) {
  await ready;
  if (tab === 'yours' || tab === 'public') feedTab = tab;
  const { esc, I } = D;
  const later = (html) => { setTimeout(mountFeed, 0); return html; };
  const head = `<div class="mo-head"><h1>Moments</h1><div class="mo-head-btns"><label class="btn small">Add a video<input type="file" id="moImport" accept="video/*" hidden></label><button class="btn primary small" data-mo="new">${I.plus}<span>New Moment</span></button></div></div>
  <div class="chips mo-tabs"><button class="chip${feedTab === 'public' ? ' on' : ''}" data-tab="public">For you</button><button class="chip${feedTab === 'yours' ? ' on' : ''}" data-tab="yours">Yours</button></div>`;
  if (feedTab === 'public') {
    publicPosts = await social.fetchFeed().catch(() => []);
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
    !mine && { icon: D.I.close, label: 'Not interested', sub: 'Hide this Moment', fn: () => { social.hide(p.id); card.remove(); } },
    !mine && { icon: D.I.close, label: `Hide everything from ${p.name || 'this listener'}`, fn: () => { social.block(p.pubkey); D.route({ keepScroll: true }); } },
    !mine && { icon: D.I.close, label: 'Report', sub: 'Hides it and flags it to the relays', fn: async () => { social.hide(p.id); card.remove(); await social.report(p).catch(() => {}); D.toast('Reported. Thanks.'); } },
  ].filter(Boolean) });
}

async function postLocal(m, btn) {
  if (!social.displayName()) {
    const name = await D.ask({ title: 'Your name on Moments', message: 'Shown on Moments you post. You can use a nickname.', placeholder: 'Nickname', ok: 'Continue' });
    if (name === null) return; social.setDisplayName(name || 'Spot+ listener');
  }
  const caption = await D.ask({ title: 'Post to Moments', message: 'Anyone using Spot+ can see posted Moments. The video is stored on free public video hosts, and you can remove it later.', placeholder: 'Add a caption (optional)', ok: 'Post' });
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
    <div class="mo-sec"><h3>Mood</h3><div class="chips">${moods}</div></div>
    <div class="mo-sec"><h3>Part of the song</h3>
      <label class="mo-range">Start <span id="moStartT">0:00</span><input type="range" id="moStart" min="0" max="100" step="1" value="0"></label>
      <label class="mo-range">End <span id="moEndT">0:30</span><input type="range" id="moEnd" min="1" max="100" step="1" value="30"></label>
      <div class="chips"><button class="chip" data-len="15">15s</button><button class="chip" data-len="30">30s</button><button class="chip" data-len="60">1 min</button><button class="chip" data-len="all">Whole song</button><button class="chip" data-len="chorus">Lyrics start</button></div>
    </div>
    <div class="mo-sec"><h3>Photos and clips</h3><div class="mo-media" id="moMedia"></div><label class="btn small">Add from your phone<input type="file" id="moFiles" accept="image/*,video/*" multiple hidden></label></div>
    <div class="mo-sec"><h3>Layout</h3><div class="chips">${layouts}</div></div>
    <div class="mo-sec"><h3>On screen</h3>
      <label class="mo-toggle"><input type="checkbox" id="moLyrics" checked> Synced lyrics</label>
      <label class="mo-toggle"><input type="checkbox" id="moTitle" checked> Song name</label>
      <label class="mo-toggle">Visualizer <select id="moViz"><option value="none">None</option><option value="bars">Bars</option><option value="wave">Wave</option><option value="ring">Ring</option></select></label>
      <label class="mo-toggle">Cuts <select id="moCut"><option value="beat">On the beat</option><option value="slow">Slow</option></select></label>
      <input id="moCaption" maxlength="80" placeholder="Add a caption">
    </div>
    <button class="btn primary mo-make" id="moMake">Make Moment</button>
    <p class="muted mo-note">Recording happens on your phone in real time. Keep Spot+ open until it finishes.</p>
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
    canvas, ctx: canvas.getContext('2d'), track: null, media: [], lines: null, opts: { ...moodSettings('dreamy'), layout: 'full', lyrics: true, title: true, caption: '', start: 0, end: 30 },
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
    s.clock = new SceneClock({ count: s.media.length, cut: s.opts.cut });
    renderMediaList(); draw(s.opts.start);
  };
  s.sync = sync;
  document.querySelector('.mo-editor').addEventListener('click', (e) => {
    const m = e.target.closest('[data-mood]'), l = e.target.closest('[data-layout]'), len = e.target.closest('[data-len]');
    if (m) { s.opts = { ...s.opts, ...moodSettings(m.dataset.mood) }; sync(); }
    if (l) { s.opts.layout = l.dataset.layout; sync(); }
    if (len) {
      const d = s.track?.duration || 30, v = len.dataset.len;
      if (v === 'all') { s.opts.start = 0; s.opts.end = Math.floor(d); }
      else if (v === 'chorus') { const first = s.lines?.find((x) => x.text)?.t || 0; s.opts.start = Math.floor(first); s.opts.end = Math.floor(Math.min(d, first + 30)); }
      else { const r = clampRange(s.opts.start, s.opts.start + Number(v), d); s.opts.start = Math.floor(r.start); s.opts.end = Math.floor(r.end); }
      sync();
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) { const [gone] = s.media.splice(Number(rm.dataset.rm), 1); if (gone?.own) URL.revokeObjectURL(gone.url); sync(); }
    if (e.target.closest('#moRetry') && s.track) setTrack(s.track);
    if (e.target.closest('#moChange')) { $('moFind').hidden = !$('moFind').hidden; $('moQ').focus(); }
  });
  $('moStart').addEventListener('input', (e) => { const r = clampRange(e.target.value, Math.max(s.opts.end, +e.target.value + 1), s.track?.duration); s.opts.start = Math.floor(r.start); s.opts.end = Math.floor(r.end); sync(); });
  $('moEnd').addEventListener('input', (e) => { const r = clampRange(s.opts.start, e.target.value, s.track?.duration); s.opts.end = Math.floor(r.end); sync(); });
  $('moViz').addEventListener('change', (e) => { s.opts.viz = e.target.value; draw(s.opts.start); });
  $('moCut').addEventListener('change', (e) => { s.opts.cut = e.target.value; sync(); });
  $('moLyrics').addEventListener('change', (e) => { s.opts.lyrics = e.target.checked; draw(s.opts.start); });
  $('moTitle').addEventListener('change', (e) => { s.opts.title = e.target.checked; draw(s.opts.start); });
  $('moCaption').addEventListener('input', (e) => { s.opts.caption = e.target.value; draw(s.opts.start); });
  $('moFiles').addEventListener('change', async (e) => { for (const f of e.target.files) await addFile(f); e.target.value = ''; sync(); });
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
  s.opts.start = 0; s.opts.end = Math.min(30, Math.floor(t.duration || 30));
  renderSong(); s.sync();
  const mine = s;
  // Album art first (instant), then lyrics, the Canvas loop and the audio in parallel.
  const art = await loadImage(t.coverXl || t.cover).catch(() => null);
  if (session !== mine) return;
  if (art) s.media.unshift({ kind: 'image', el: art, auto: true, label: 'Album art' });
  s.sync();
  D.api.lyrics(t).then((r) => { if (session === mine && r?.synced?.length) { s.lines = r.synced; s.sync(); } }).catch(() => {});
  D.findVisualLoop(t).then(async (loop) => {
    if (session !== mine || !loop?.url) return;
    const v = await loadVideo(loop.url).catch(() => null);
    if (v && session === mine) { s.media.splice(art ? 1 : 0, 0, { kind: 'video', el: v, auto: true, label: 'Canvas' }); s.sync(); }
  }).catch(() => {});
  const ok = await attachSong(s, t, () => session === mine);
  if (session !== mine) return;
  s.ready = ok; s.status = ok ? '' : 'Couldn’t get this song right now. Tap Retry or pick another.';
  renderSong();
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
  el.innerHTML = s.media.map((m, i) => `<div class="mo-thumb"><span>${D.esc(m.label || (m.kind === 'video' ? 'Clip' : 'Photo'))}</span><button class="icon" data-rm="${i}" aria-label="Remove">${D.I.close}</button></div>`).join('') || '<p class="muted">Album art and the Canvas loop are added for you.</p>';
  const th = el.querySelectorAll('.mo-thumb');
  s.media.forEach((m, i) => { const c = document.createElement('canvas'); c.width = 96; c.height = 170; const x = c.getContext('2d'); try { const sw = m.el.videoWidth || m.el.naturalWidth, sh = m.el.videoHeight || m.el.naturalHeight; if (sw) { const r = coverRect(sw, sh, { x: 0, y: 0, w: 96, h: 170 }); x.drawImage(m.el, r.x, r.y, r.w, r.h); } } catch {} th[i]?.prepend(c); });
}

async function addFile(f) {
  const url = URL.createObjectURL(f);
  try {
    if (f.type.startsWith('video/')) session.media.push({ kind: 'video', el: await loadVideo(url), url, own: true, label: 'Clip' });
    else session.media.push({ kind: 'image', el: await loadImage(url), url, own: true, label: 'Photo' });
  } catch { URL.revokeObjectURL(url); D.toast('That file couldn’t be opened'); }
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
  s.src.connect(s.an); s.src.connect(s.dest); s.src.connect(s.out); s.out.connect(s.ac.destination);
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
  s.clock = new SceneClock({ count: s.media.length, cut: s.opts.cut });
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
  s.clock = new SceneClock({ count: s.media.length, cut: s.opts.cut }); s.beat = new BeatDetector();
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

function drawMedia(ctx, m, cell, zoom, panX, panY) {
  const el = m.el, sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight;
  if (!sw || !sh) return;
  const r = coverRect(sw, sh, cell, zoom, panX, panY);
  ctx.save(); ctx.beginPath(); ctx.rect(cell.x, cell.y, cell.w, cell.h); ctx.clip();
  try { ctx.drawImage(el, r.x, r.y, r.w, r.h); } catch {}
  ctx.restore();
}

function draw(t, beat = false) {
  const s = session; if (!s) return;
  const ctx = s.ctx, o = s.opts, media = s.media;
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const idx = s.clock ? s.clock.tick(t, beat) : 0, prog = s.clock ? s.clock.progress(t) : 0, pulse = s.beat.pulse;
  const zoom = 1 + (o.zoom || 0) * prog + (o.zoom || 0) * 0.6 * pulse;
  const shake = (o.shake || 0) * pulse * 14;
  const jx = shake ? (Math.random() - 0.5) * shake : 0, jy = shake ? (Math.random() - 0.5) * shake : 0;

  if (o.layout === 'lyrics') {
    const bg = media[0]; if (bg) { drawMedia(ctx, bg, { x: -60, y: -60, w: W + 120, h: H + 120 }, 1.15 + 0.05 * prog, 0, 0); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H); }
    const art = media.find((m) => m.kind === 'image') || media[0];
    if (art) { const cell = { x: 140, y: 260, w: 800, h: 800 }; ctx.save(); roundRect(ctx, cell.x, cell.y, cell.w, cell.h, 36); ctx.clip(); drawMedia(ctx, art, cell, 1 + 0.03 * pulse, 0, 0); ctx.restore(); }
  } else if (media.length) {
    const cells = collageCells(o.layout, media.length);
    cells.forEach((cell, i) => {
      const m = media[(idx + i) % media.length];
      const c = { ...cell, x: cell.x + jx, y: cell.y + jy };
      drawMedia(ctx, m, c, zoom, Math.sin((t + i) * 0.15) * 0.5, Math.cos((t + i) * 0.12) * 0.5);
    });
  } else {
    ctx.fillStyle = o.tint || '#222'; ctx.fillRect(0, 0, W, H);
  }

  // Color grade: mood tint, optional fade toward black-and-white, grain, vignette.
  if (o.mono) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = o.mono; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); }
  if (o.tintMix) { ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = Math.min(1, o.tintMix * 2.2); ctx.fillStyle = o.tint; ctx.fillRect(0, 0, W, H); }
  if (o.grain) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = o.grain; const p = ctx.createPattern(s.grain, 'repeat'); ctx.save(); ctx.translate((Math.random() * 256) | 0, (Math.random() * 256) | 0); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (o.vignette) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${o.vignette})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (pulse > 0.6 && o.cut === 'beat') { ctx.fillStyle = `rgba(255,255,255,${(pulse - 0.6) * 0.18})`; ctx.fillRect(0, 0, W, H); }

  drawViz(ctx, o, s);
  if (o.lyrics && s.lines) drawLyrics(ctx, o, s, t);
  if (o.caption) { ctx.font = font(o.font, 58); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; wrapText(o.caption, 26).forEach((row, i) => ctx.fillText(row, W / 2, 190 + i * 70)); ctx.shadowBlur = 0; }
  if (o.title && s.track) drawTitle(ctx, o, s);
}

function drawViz(ctx, o, s) {
  if (!s.freq || o.viz === 'none') return;
  ctx.save(); ctx.fillStyle = ctx.strokeStyle = 'rgba(255,255,255,.85)';
  if (o.viz === 'bars') {
    const n = 48, bw = W / n;
    for (let i = 0; i < n; i++) { const v = s.freq[2 + Math.floor(i * 3.2)] / 255, h = Math.max(6, v * 360); ctx.fillRect(i * bw + 4, H - 250 - h, bw - 8, h); }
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
  const size = card ? 78 : 84, rows = wrapText(cur.text, card ? 20 : 18);
  const fadeIn = Math.min(1, cur.since / 0.25), fadeOut = Math.min(1, cur.until / 0.25);
  const a = Math.max(0, Math.min(fadeIn, fadeOut)), rise = (1 - fadeIn) * 30;
  const baseY = card ? 1220 : H * 0.62;
  ctx.save(); ctx.textAlign = card ? 'left' : 'center'; ctx.font = font(o.font, size);
  ctx.shadowColor = o.glow ? (o.tint || '#fff') : 'rgba(0,0,0,.7)'; ctx.shadowBlur = o.glow ? 40 : 24;
  rows.forEach((row, i) => { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillText(row, card ? 140 : W / 2, baseY + rise + i * (size * 1.18)); });
  if (card) {
    const next = s.lines[cur.index + 1]?.text; ctx.shadowBlur = 0;
    if (next) { ctx.globalAlpha = 0.45; ctx.font = font(o.font, 56); wrapText(next, 26).slice(0, 2).forEach((row, i) => ctx.fillText(row, 140, baseY + rows.length * size * 1.18 + 40 + i * 66)); }
  }
  ctx.restore();
}

function drawTitle(ctx, o, s) {
  const t = s.track, y = H - 150;
  ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(ctx, 60, y - 60, W - 120, 120, 60); ctx.fill();
  const art = s.media.find((m) => m.auto && m.kind === 'image');
  if (art) { ctx.save(); roundRect(ctx, 80, y - 44, 88, 88, 14); ctx.clip(); try { ctx.drawImage(art.el, 80, y - 44, 88, 88); } catch {} ctx.restore(); }
  ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.font = '700 40px system-ui, -apple-system, sans-serif'; ctx.fillText(clip(ctx, t.title, 680), 192, y - 4);
  ctx.globalAlpha = 0.75; ctx.font = '400 32px system-ui, -apple-system, sans-serif'; ctx.fillText(clip(ctx, t.artist, 560), 192, y + 38);
  ctx.globalAlpha = 0.7; ctx.textAlign = 'right'; ctx.font = '700 30px system-ui, -apple-system, sans-serif'; ctx.fillText('Spot+', W - 92, y + 12);
  ctx.restore();
}
function clip(ctx, text, max) { text = String(text || ''); if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text + '…'; }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
