// Music videos (5.7): the song's official video, watched in full inside Spot+ with its own sound, like a video switch.
// Plays in the official embedded video player (HD, and allowed to play inside apps); a video that can't be embedded falls
// back to a direct video file. The song pauses underneath and carries on when you close the video: from the same point
// when the video is the same length as the song (it's in sync), or from where you left it.
import * as api from './api.js';
import * as player from './player.js';
import {logPlayback} from './playback-log.js';

const ORIGINS = new Set(['https://www.youtube-nocookie.com', 'https://www.youtube.com']);
let overlay = null, frame = null, video = null, session = null, poll = 0;

export const isOpen = () => !!session;
/** The official video for this song, if it has one (cached). */
export const find = (track, opts) => api.findMusicVideo(track, opts);

function build() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.className = 'mv';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Music video');
  overlay.innerHTML = `<div class="mv-top"><button class="icon mv-close" type="button" aria-label="Close the video">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg></button>
    <div class="mv-meta"><b class="mv-title"></b><span class="mv-artist"></span></div><span class="mv-badge">Music video</span></div>
    <div class="mv-stage"><div class="mv-frame"></div><p class="mv-note" hidden></p></div>
    <div class="mv-foot"><button class="btn mv-back" type="button">Back to the song</button></div>`;
  document.body.append(overlay);
  overlay.querySelector('.mv-close').addEventListener('click', () => close());
  overlay.querySelector('.mv-back').addEventListener('click', () => close());
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  window.addEventListener('message', onMessage);
  return overlay;
}

function note(text) { const n = overlay.querySelector('.mv-note'); n.hidden = !text; n.textContent = text || ''; }

/** Open the video for the current song. Resolves false (with a note) when there's no video to play. */
export async function open(track = player.current()) {
  if (!track) return false;
  build();
  const wasPlaying = player.isPlaying(), at = player.position(), id = track.id;
  overlay.querySelector('.mv-title').textContent = track.title || '';
  overlay.querySelector('.mv-artist').textContent = track.artist || '';
  overlay.hidden = false; document.body.classList.add('mv-open');
  note('Finding the music video…');
  overlay.querySelector('.mv-close').focus();
  const mv = await find(track);
  if (!overlay || overlay.hidden) return false;
  if (!mv) { note('This song doesn’t have a music video yet.'); return false; }
  const songLength = Number(track.duration) || 0;
  // Same length (give or take a few seconds): the video is in sync with the song, so it picks up where you are.
  const synced = mv.duration > 0 && songLength > 0 && Math.abs(mv.duration - songLength) <= 4;
  const start = synced ? Math.max(0, Math.floor(at)) : 0;
  session = {track, id, mv, synced, wasPlaying, at, time: start, ended: false, fallback: false};
  if (player.isPlaying()) player.pause();
  note('');
  logPlayback(`music video: "${mv.title}" (${synced ? 'in sync with the song' : 'from the start'})`);
  embed(mv.videoId, start);
  return true;
}

function embed(videoId, start) {
  const box = overlay.querySelector('.mv-frame');
  box.replaceChildren();
  frame = document.createElement('iframe');
  const params = new URLSearchParams({autoplay: '1', playsinline: '1', rel: '0', modestbranding: '1', enablejsapi: '1', start: String(start), origin: location.origin});
  frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.setAttribute('allowfullscreen', '');
  frame.title = 'Music video';
  frame.addEventListener('load', () => { try { frame.contentWindow.postMessage(JSON.stringify({event: 'listening', id: 'mv'}), '*'); } catch {} });
  box.append(frame);
  clearInterval(poll);
  // Ask the player for updates (time, ended, errors) until it answers.
  poll = setInterval(() => { try { frame?.contentWindow?.postMessage(JSON.stringify({event: 'listening', id: 'mv'}), '*'); } catch {} }, 1500);
}

function nativeVideo(videoId, start) {
  const url = api.musicVideoFile(videoId);
  if (!url) { note('This video can’t play here. Try again later.'); return; }
  session.fallback = true;
  const box = overlay.querySelector('.mv-frame');
  box.replaceChildren();
  frame = null; clearInterval(poll);
  video = document.createElement('video');
  video.playsInline = true; video.controls = true; video.autoplay = true; video.preload = 'auto';
  video.src = url + (start ? `#t=${start}` : '');
  video.addEventListener('timeupdate', () => { if (session) session.time = video.currentTime; });
  video.addEventListener('ended', () => { if (session) { session.ended = true; close(); } });
  video.addEventListener('error', () => note('This video can’t play right now. Try again later.'));
  box.append(video);
  video.play().catch(() => note('Tap the video to play it.'));
  logPlayback('music video: the embedded player refused it, playing the video file instead');
}

function onMessage(e) {
  if (!session || !frame || !ORIGINS.has(e.origin) || e.source !== frame.contentWindow) return;
  let data; try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
  if (!data || typeof data !== 'object') return;
  if (data.event === 'initialDelivery' || data.event === 'infoDelivery') clearInterval(poll);
  const info = data.info;
  if (data.event === 'infoDelivery' && info && typeof info === 'object') {
    if (Number.isFinite(info.currentTime)) session.time = info.currentTime;
    if (info.playerState === 0) { session.ended = true; close(); }
  }
  if (data.event === 'onStateChange' && info === 0) { session.ended = true; close(); }
  // 101/150: the owner doesn't allow playing it in other apps. 100: removed. 2/5: can't play here.
  if (data.event === 'onError') nativeVideo(session.mv.videoId, Math.floor(session.time || 0));
}

/** Close the video and carry on with the music. */
export function close() {
  if (!overlay || overlay.hidden) return;
  const s = session;
  session = null; clearInterval(poll);
  overlay.hidden = true; document.body.classList.remove('mv-open');
  try { video?.pause(); } catch {}
  overlay.querySelector('.mv-frame').replaceChildren(); frame = null; video = null;
  if (!s) return;
  if (player.current()?.id !== s.id) return; // something else is playing now
  if (s.ended) { player.next(false); return; }
  // In sync: carry on from where the video got to. Otherwise: from where the song was.
  const to = s.synced ? Math.max(0, s.time || s.at) : s.at;
  player.seek(to);
  if (!player.isPlaying()) player.toggle();
}
