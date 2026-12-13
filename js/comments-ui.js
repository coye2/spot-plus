/* comments-ui.js — the Comments tab in Now Playing (4.4). Data and safety rules live in song-comments.js. */
import * as cm from './song-comments.js';
import { identity, displayName, setDisplayName } from './moments-social.js';

const QUICK = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
let box = null, deps = {}, key = '', track = null, state = null, stop = null, sort = 'top', replyTo = null, attach = null, gen = 0;
const openReplies = new Set();
const revealed = new Set();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { const s = Math.max(1, (Date.now() - t) / 1000); return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : s < 604800 ? `${Math.floor(s / 86400)}d` : `${Math.floor(s / 604800)}w`; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const hue = (pk) => parseInt(pk.slice(0, 6), 16) % 360;
const heart = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.6 5c2 0 3.4 1.1 4.2 2.4h2.4C14 6.1 15.4 5 17.4 5 21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21z" ${on ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.8"'}/></svg>`;

/** Set up once. deps: {toast, openSheet, position(), seek(s)} */
export function init(el, d) {
  box = el; deps = d;
  box.innerHTML = `
    <div class="cm-head"><b>Comments</b><span class="cm-count"></span>
      <div class="cm-sort" role="tablist"><button type="button" data-cm="sort" data-sort="top" class="on">Top</button><button type="button" data-cm="sort" data-sort="new">Newest</button></div></div>
    <div class="cm-list" role="list"><p class="cm-empty">Loading comments…</p></div>
    <form class="cm-compose" autocomplete="off">
      <div class="cm-quick">${QUICK.map((e) => `<button type="button" data-cm="quick" aria-label="Add ${e}">${e}</button>`).join('')}</div>
      <div class="cm-replying" hidden><span></span><button type="button" data-cm="cancel-reply" aria-label="Cancel reply">✕</button></div>
      <div class="cm-attach" hidden><div class="cm-preview"><img alt=""><button type="button" data-cm="drop-media" aria-label="Remove photo">✕</button></div><div class="cm-filters"></div></div>
      <div class="cm-row">
        <button type="button" class="cm-add" data-cm="add" aria-label="Add a photo or GIF"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4z M4 16l5-5 4 4 2-2 5 5 M15.5 9.5a1.5 1.5 0 1 0 0-.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>
        <button type="button" class="cm-moment" data-cm="moment" aria-pressed="false" title="Pin your comment to this moment in the song">0:00</button>
        <textarea rows="1" maxlength="500" placeholder="Add a comment…" aria-label="Write a comment"></textarea>
        <button type="submit" class="cm-send" disabled>Post</button>
      </div>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic" hidden>
    </form>`;
  const form = box.querySelector('form'), ta = form.querySelector('textarea'), send = form.querySelector('.cm-send'), file = form.querySelector('input[type=file]');
  const sync = () => { send.disabled = !ta.value.trim() && !attach; ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
  ta.addEventListener('input', sync);
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(ta, sync); });
  file.addEventListener('change', () => { const f = file.files?.[0]; file.value = ''; if (f) pick(f, sync); });
  box.addEventListener('click', (e) => onClick(e, { ta, sync, file }));
  box.addEventListener('dblclick', (e) => { const it = e.target.closest('.cm-item'); if (it && !e.target.closest('button')) toggleLike(it.dataset.id, true, it); });
  // iPhone: a double tap is two quick taps
  let lastTap = 0, lastId = '';
  box.addEventListener('touchend', (e) => {
    const it = e.target.closest('.cm-item'); if (!it || e.target.closest('button,img.cm-media')) return;
    const now = Date.now();
    if (lastId === it.dataset.id && now - lastTap < 320) { toggleLike(it.dataset.id, true, it); lastTap = 0; } else { lastTap = now; lastId = it.dataset.id; }
  }, { passive: true });
  setInterval(() => { const b = box.querySelector('.cm-moment'); if (b && b.getAttribute('aria-pressed') !== 'true') b.textContent = clock(deps.position?.() || 0); }, 1000);
}

/** Show the comments for this song (call when the tab opens or the song changes). */
export async function show(t) {
  if (!box) return;
  const k = cm.songKey(t);
  if (k === key && state) { render(); return; }
  stop?.(); stop = null;
  key = k; track = t; state = null; replyTo = null; openReplies.clear();
  const mine = ++gen;
  box.querySelector('.cm-list').innerHTML = `<p class="cm-empty">${k ? 'Loading comments…' : 'Comments aren’t available for this song.'}</p>`;
  updateReplying();
  if (!k) return;
  const s = await cm.load(k).catch(() => null);
  if (mine !== gen) return;
  state = s || { comments: [], likes: new Map(), reports: new Map(), gone: new Set() };
  render();
  stop = cm.live(k, {
    onComment: (c) => { if (!state.comments.some((x) => x.id === c.id)) { state.comments.push(c); render(); } },
    onReaction: (ev) => { if (cm.absorb(state, ev)) render(); },
  });
}

export function hideTab() { stop?.(); stop = null; key = ''; state = null; }
export const count = () => (state ? cm.visible(state).length : 0);

function render() {
  if (!box || !state) return;
  const list = box.querySelector('.cm-list'), me = identity().pubkey;
  const all = cm.visible(state), top = all.filter((c) => !c.parent || !all.some((p) => p.id === c.parent));
  const likes = (c) => state.likes.get(c.id)?.size || 0;
  top.sort(sort === 'top' ? (a, b) => likes(b) - likes(a) || b.created - a.created : (a, b) => b.created - a.created);
  box.querySelector('.cm-count').textContent = all.length ? String(all.length) : '';
  deps.onCount?.(all.length);
  if (!top.length) { list.innerHTML = '<p class="cm-empty"><b>No comments yet</b><br>Start the conversation.</p>'; return; }
  const item = (c, isReply = false) => {
    const n = likes(c), liked = state.likes.get(c.id)?.has(me), reports = state.reports.get(c.id)?.size || 0;
    const replies = isReply ? [] : all.filter((r) => r.parent === c.id).sort((a, b) => a.created - b.created);
    const hiddenText = c.slur && !revealed.has(c.id);
    const blurMedia = c.media && reports > 0 && c.pubkey !== me && !revealed.has(c.id + ':m');
    return `<div class="cm-item${isReply ? ' reply' : ''}" role="listitem" data-id="${c.id}">
      <div class="cm-av" style="--h:${hue(c.pubkey)}" aria-hidden="true">${esc((c.name || '?').trim()[0]?.toUpperCase() || '?')}</div>
      <div class="cm-body">
        <div class="cm-meta"><b>${esc(c.name)}</b><span>${ago(c.created)}</span>${c.at != null ? `<button type="button" class="cm-at-chip" data-cm="seek" data-at="${c.at}">${clock(c.at)}</button>` : ''}</div>
        ${hiddenText ? `<div class="cm-text cm-hidden">This comment may be offensive. <button type="button" data-cm="reveal" data-what="${c.id}">Show</button></div>`
          : c.text ? `<div class="cm-text">${esc(cm.maskWords(c.text))}</div>` : ''}
        ${c.media && !hiddenText ? `<div class="cm-media-wrap${blurMedia ? ' blurred' : ''}"${c.media.w ? ` style="aspect-ratio:${c.media.w}/${c.media.h}"` : ''}><img class="cm-media" src="${esc(c.media.urls[0])}" data-fallbacks="${esc(c.media.urls.slice(1).join(' '))}" alt="${c.media.gif ? 'GIF' : 'Photo'} from ${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" decoding="async">${blurMedia ? `<button type="button" data-cm="reveal" data-what="${c.id}:m">Reported. Tap to view</button>` : ''}${c.media.gif ? '<i class="cm-gif">GIF</i>' : ''}</div>` : ''}
        <div class="cm-actions">${n ? `<span>${n} like${n === 1 ? '' : 's'}</span>` : ''}<button type="button" data-cm="reply">Reply</button><button type="button" data-cm="more" aria-label="More options">•••</button></div>
        ${replies.length ? `<button type="button" class="cm-show-replies" data-cm="replies">${openReplies.has(c.id) ? 'Hide replies' : `View ${replies.length} repl${replies.length === 1 ? 'y' : 'ies'}`}</button>` : ''}
        ${replies.length && openReplies.has(c.id) ? `<div class="cm-replies">${replies.map((r) => item(r, true)).join('')}</div>` : ''}
      </div>
      <button type="button" class="cm-like${liked ? ' on' : ''}" data-cm="like" aria-pressed="${!!liked}" aria-label="${liked ? 'Unlike' : 'Like'}">${heart(liked)}${n ? `<span>${n}</span>` : ''}</button>
    </div>`;
  };
  const keep = list.scrollTop;
  list.innerHTML = top.map((c) => item(c)).join('');
  list.scrollTop = keep;
  for (const img of list.querySelectorAll('img.cm-media')) img.addEventListener('error', () => {
    const next = (img.dataset.fallbacks || '').split(' ').filter(Boolean);
    if (next.length) { img.dataset.fallbacks = next.slice(1).join(' '); img.src = next[0]; } else img.closest('.cm-media-wrap')?.remove();
  }, { once: false });
}

async function toggleLike(id, forceOn, el) {
  const c = state?.comments.find((x) => x.id === id); if (!c) return;
  const me = identity().pubkey, set = state.likes.get(id) || new Set(), on = forceOn ?? !set.has(me);
  if (on === set.has(me)) { if (forceOn) pop(el); return; }
  if (on) set.add(me); else set.delete(me);
  state.likes.set(id, set); render(); if (on) pop(box.querySelector(`.cm-item[data-id="${id}"]`));
  cm.like(c, on).catch(() => deps.toast?.('Couldn’t save your like. Check your connection.'));
}
function pop(el) {
  if (!el) return;
  const h = document.createElement('span'); h.className = 'cm-pop'; h.innerHTML = heart(true);
  el.appendChild(h); setTimeout(() => h.remove(), 700);
}

function onClick(e, { ta, sync, file }) {
  const b = e.target.closest('[data-cm]'); if (!b) return;
  const it = b.closest('.cm-item'), c = it && state?.comments.find((x) => x.id === it.dataset.id);
  switch (b.dataset.cm) {
    case 'sort': sort = b.dataset.sort; box.querySelectorAll('.cm-sort button').forEach((x) => x.classList.toggle('on', x === b)); render(); break;
    case 'quick': ta.value += b.textContent; sync(); ta.focus(); break;
    case 'add': file.click(); break;
    case 'drop-media': attach = null; updateAttach(); sync(); break;
    case 'filter': if (attach) { attach.filter = b.dataset.f; updateAttach(); } break;
    case 'moment': { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.dataset.at = String(Math.round(deps.position?.() || 0)); b.textContent = clock(Number(b.dataset.at)); break; }
    case 'seek': deps.seek?.(Number(b.dataset.at)); break;
    case 'like': toggleLike(c?.id); break;
    case 'reply': if (c) { replyTo = c.parent ? state.comments.find((x) => x.id === c.parent) || c : c; openReplies.add(replyTo.id); updateReplying(); ta.value = c.parent ? `@${c.name} ` : ''; ta.focus(); sync(); } break;
    case 'cancel-reply': replyTo = null; updateReplying(); break;
    case 'replies': if (c) { openReplies.has(c.id) ? openReplies.delete(c.id) : openReplies.add(c.id); render(); } break;
    case 'reveal': revealed.add(b.dataset.what); render(); break;
    case 'more': if (c) more(c); break;
  }
}

function more(c) {
  const mine = c.pubkey === identity().pubkey;
  const items = mine
    ? [{ label: 'Delete comment', fn: async () => { state.gone.add(c.id); render(); await cm.remove(c).catch(() => deps.toast?.('Couldn’t delete it. Try again.')); } }]
    : [
        ...[['spam', 'Spam'], ['profanity', 'Hate or harassment'], ['nudity', 'Nudity or sexual content'], ['illegal', 'Something dangerous or illegal'], ['other', 'Something else']]
          .map(([r, label]) => ({ label: `Report: ${label}`, fn: () => { cm.report(c, r); render(); deps.toast?.('Thanks. It’s hidden for you, and for everyone once others report it too.'); } })),
        { label: `Block ${c.name}`, fn: () => { cm.blockPersonById(c.pubkey); render(); deps.toast?.(`You won’t see ${c.name} anymore.`); } },
      ];
  deps.openSheet?.({ items });
}

function updateReplying() {
  const r = box?.querySelector('.cm-replying'); if (!r) return;
  r.hidden = !replyTo; if (replyTo) r.querySelector('span').textContent = `Replying to ${replyTo.name}`;
}

async function pick(f, sync) {
  if (!/^image\//.test(f.type) && !/\.(heic|gif|jpe?g|png|webp)$/i.test(f.name)) { deps.toast?.('Choose a photo or a GIF.'); return; }
  if (f.size > 25 * 1024 * 1024) { deps.toast?.('That file is too big.'); return; }
  attach = { file: f, gif: f.type === 'image/gif' || /\.gif$/i.test(f.name), filter: 'normal', url: URL.createObjectURL(f) };
  updateAttach(); sync();
}
let previewToken = 0;
async function updateAttach() {
  const a = box.querySelector('.cm-attach'), img = a.querySelector('img'), fl = a.querySelector('.cm-filters');
  a.hidden = !attach;
  if (!attach) { img.removeAttribute('src'); return; }
  fl.innerHTML = attach.gif ? '<small>GIFs are posted as they are.</small>' : cm.FILTERS.map((f) => `<button type="button" data-cm="filter" data-f="${f.id}" class="${attach.filter === f.id ? 'on' : ''}">${f.name}</button>`).join('');
  if (attach.gif || attach.filter === 'normal') { img.src = attach.url; return; }
  const mine = ++previewToken;
  try {
    const p = await cm.preparePhoto(attach.file, attach.filter);
    if (mine === previewToken && attach) img.src = URL.createObjectURL(p.blob);
  } catch { img.src = attach.url; }
}

async function submit(ta, sync) {
  const text = ta.value, send = box.querySelector('.cm-send');
  const why = cm.canPost(text); if (why) { deps.toast?.(why); return; }
  if (!displayName()) {
    const n = (globalThis.prompt?.('Pick a name for your comments', '') || '').trim().slice(0, 40);
    if (!n) return; setDisplayName(n);
  }
  send.disabled = true; send.textContent = attach ? 'Uploading…' : 'Posting…';
  try {
    let media = null;
    if (attach) {
      const prepared = attach.gif ? await cm.prepareGif(attach.file) : await cm.preparePhoto(attach.file, attach.filter);
      media = await cm.uploadMedia(prepared);
    }
    const mb = box.querySelector('.cm-moment'), at = mb.getAttribute('aria-pressed') === 'true' ? Number(mb.dataset.at) : null;
    const c = await cm.post({ key, track, text, parent: replyTo, at, media });
    if (c && state && !state.comments.some((x) => x.id === c.id)) state.comments.push(c);
    if (c?.parent) openReplies.add(c.parent);
    ta.value = ''; attach = null; replyTo = null; mb.setAttribute('aria-pressed', 'false');
    updateAttach(); updateReplying(); render();
    box.querySelector('.cm-list').scrollTop = 0;
  } catch (e) { deps.toast?.(e.message || 'Couldn’t post. Try again.'); }
  finally { send.textContent = 'Post'; sync(); }
}
