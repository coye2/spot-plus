import { buildFeed } from './feed.js';
import { needsReinstallTip, markTipSeen, isIOS } from './ios-launch-fix.js';
import { initMoments, viewMoments, viewMomentNew, openMomentEditor } from './moments.js';
const LAUNCH_SEARCH = location.search;
import { rankSearch } from './search-rank.js';
import {CanvasPlayer,canvasEnabled,setCanvasEnabled,findVisualLoop} from './canvas.js';
import {audioHasHeadroom} from './playback-policy.js';
import {IntentPrewarmGuard} from './playback-optimizer.js';
import {PlayerColors} from './player-colors.js';
import {getTrackStats,matchPlayCount,hydrateStatistics} from './spotify-stats.js';
import {rewindView,importRewind,filters as rewindFilters,hydrateRewind,warmRewind,openRewindStory} from './rewind.js';
import {ListeningMeter,saveHistory,readHistory,clearHistory} from './listening-history.js';
import {recentPlaysAsHistory} from './stats-api.js';
import {fetchSnapshot,newSyncKey,validSyncKey} from './relay-sync.js';
// app.js — Spot+ UI: router, views, player bar, now-playing screen.
import * as api from './api.js';
import { warmIntros, warmLiked } from './intro-warm.js';
import { introCount, promoteIntro, promoteIntros } from './intro-cache.js';
import * as notify from './notify.js';
import * as fx from './fx.js';
import * as dsp from './dsp.js';
import { QUALITY_MODES, signalStages, exportAudioPack, importAudioPack } from './sonic.js';
import {
  HOME_MODULES, LISTENING_PROFILES, listeningProfile, detectAudioCaps, normalizeHomeLayout,
  moveHomeModule, toggleHomeModule, planJourney, playlistHealth, duplicateQueueIndexes,
  capsuleYears, timeCapsule, noteFor, saveNote, readAb, writeAbSlot, buildDoctorReport,
} from './resonance.js';
import * as autoeq from './autoeq.js';
import * as uiEngine from './ui-engine.js';
import { matchRule, RULE_PRESETS } from './interface-rules.js';
import { exportPack, importPack } from './theme-pack.js';
import { coverAlbums, mountCoverFlow } from './cover-flow.js';
import * as lyricsEngine from './lyrics-engine.js';
import { MusicVisualizer } from './visualizer.js';
import { renderAudioStudio, renderEQCurveSVG } from './audio-studio-ui.js';
import * as automix from './automix.js';
import * as live from './live-stats.js';
import * as mixes from './mixes.js';
import * as discovery from './discovery.js';
import * as libsync from './library-sync.js';
import * as account from './account.js';
import * as pcheck from './session-check.js';
import * as gen from './generator.js';
import * as spoken from './spoken.js';
import {APP_VERSION} from './version.js';
// 5.8.1: the full changelog (120 KB) loads only when What's new opens, not on every launch.
const changelogMod=()=>import('./changelog.js');
import * as store from './store.js';
await store.ready(); // Load the Spotify account copy from IndexedDB before the first render.
import * as player from './player.js';
import { libraryItems, visibleTracks, parseRoute } from './library.js';
import * as dj from './dj.js';
import * as spotify from './spotify.js';
import * as themes from './themes.js';
import * as scene from './backgrounds.js';
import * as photo from './profile-photo.js';
import {coverFromFile} from './playlist-art.js';
import * as spArtists from './spotify-artists.js';
import * as rating from './rating.js';
import * as snake from './snake.js';
import { weekModel, weekLabel, renderWeekCard } from './week.js';
import * as taste from './taste.js';
import { songInfo } from './song-info.js';
import * as blend from './blend.js';
import * as share from './share-card.js';
import {parseSpotify,routeFor,isShortLink} from './spotify-open.js';
import * as suggest from './search-suggest.js';
import {clipSource,hasLocalClip,prefetchClips} from './canvas-cache.js';
import {Jam,jamLink,validJamCode} from './jam.js';
// The QR library (55 KB) loads after startup, not before the first screen; share sheets that need it come later.
let qrcode=null;const loadQR=()=>qrcode?Promise.resolve():import('./vendor/qrcode.js').then(m=>{qrcode=m.default;}).catch(()=>{});
setTimeout(()=>(globalThis.requestIdleCallback||setTimeout)(loadQR),4000);
import {shouldOnboard,showOnboarding} from './onboarding.js';
import {shouldShowLanding,showLanding} from './landing.js';
import {addLinks,syncLinks,loadLinks,cachedLinks,clearLinks,madeForYou,fetchPublic,rememberProfileAvatar} from './spotify-links.js';
import {bindPlayerDismiss} from './player-gestures.js';
import {accessSettingsHtml, isFeatureRestricted, isSupporterBadgeActive, openAccessPrompt, shareSpotPlus, shareSpotPlusCard, startAccess} from './access-ui.js';
import {buildPlaylistShareText, buildSongShareText, noteSupportPrompt, noteSupportVisit, recordSupportAction, shouldPromptSupport} from './support-prompts.js';
import {COMPANION_INSTALL_URL,connectionDevice,setupHtml,spotifyConnectionURLs,helperInstallHtml,copyHelperInstallLink,spotifyProfileHtml,markStep} from './account-setup.js';
let accountDevice=connectionDevice(navigator.userAgent,navigator.platform,navigator.maxTouchPoints);
import {validateAccountSnapshot,isAccountMessage,ACCOUNT_FILE_LIMIT,accountReadNotice} from './spotify-account.js';
import {decodeLibraryText,isLibraryText} from './spotify-reader.js';
// iOS can leave IndexedDB hanging; never hold start-up for the profile photo longer than 1.5 s (4.8.0).
await Promise.race([photo.loadPhoto().catch(()=>''),new Promise(r=>setTimeout(r,1500))]);

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const fmtNum = (n) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(n || 0);
const total = (ts) => { const m = Math.round(ts.reduce((a, t) => a + (t.duration || 0), 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------------- Icons ---------------- */
const P = {
  info: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm-1-11h2v8h-2zm0-4h2v2h-2z"/>',
  hide: '<path d="M12 6a9.8 9.8 0 019 6 9.9 9.9 0 01-2.6 3.6l1.4 1.4A11.9 11.9 0 0023 12 11.8 11.8 0 0012 4a11.6 11.6 0 00-3.6.6l1.6 1.6A9.7 9.7 0 0112 6zM2.7 3.3L1.3 4.7l2.9 2.9A11.8 11.8 0 001 12a11.8 11.8 0 0015.3 6.7l3 3 1.4-1.4zM12 18a9.8 9.8 0 01-9-6 9.9 9.9 0 012.6-3l2.1 2.1A4 4 0 0012 16a4 4 0 001-.1l1.7 1.7A9.4 9.4 0 0112 18z"/>',
  blend: '<path d="M9 4a8 8 0 100 16 8 8 0 000-16zm0 14a6 6 0 01-2.6-11.4A8 8 0 006.5 17 5.9 5.9 0 019 18zm6-14a8 8 0 00-3 .6 10 10 0 010 14.8A8 8 0 1015 4z"/>',
  chart: '<path d="M4 20h16v2H4zM6 10h3v8H6zm5-6h3v14h-3zm5 9h3v5h-3z"/>',
  image: '<path d="M4 4h16v16H4zm2 2v9.6l3.5-3.5 3 3 4-4L19 13.6V6zm0 12h13v-1.6l-2.5-2.5-4 4-3-3L6 17.4zm9-9.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z"/>',
  mic: '<path d="M12 15a3 3 0 003-3V5a3 3 0 00-6 0v7a3 3 0 003 3zm-5-3H5a7 7 0 006 6.93V22h2v-3.07A7 7 0 0019 12h-2a5 5 0 01-10 0z"/>',
  folder: '<path d="M3 4h7l2 2h9v14H3zm2 4v10h14V8h-8l-2-2H5z"/>',
  arrowUpRight: '<path d="M7 5v2h8.6L5.3 17.3l1.4 1.4L17 8.4V17h2V5z"/>',
  arrow: '<path d="m12 4-1.4 1.4 5.6 5.6H3v2h13.2l-5.6 5.6L12 20l8-8z"/>',
  back: '<path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>',
  share: '<path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 1 0 15 5c0 .24.04.47.09.7L8.04 9.81a3 3 0 1 0 0 4.38l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z"/>',
  jam: '<path d="M9 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm6.5 1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9 11c3.3 0 6 1.6 6 4v3H3v-3c0-2.4 2.7-4 6-4zm6.6.1c2.6.3 4.4 1.6 4.4 3.4V18h-3v-3c0-1.5-.5-2.8-1.4-3.9z"/>',
  sun: '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM2 13h2a1 1 0 0 0 0-2H2a1 1 0 0 0 0 2zm18 0h2a1 1 0 0 0 0-2h-2a1 1 0 0 0 0 2zM11 2v2a1 1 0 0 0 2 0V2a1 1 0 0 0-2 0zm0 18v2a1 1 0 0 0 2 0v-2a1 1 0 0 0-2 0z"/>',
  sort: '<path d="M3 5h18v2H3zm0 6h12v2H3zm0 6h6v2H3z"/>',
  pin: '<path d="m15 2 7 7-2 2-2-1-4 4v3l-2 2-3-3-6 6-1-1 6-6-3-3 2-2h3l4-4-1-2z"/>',
  device: '<path d="M3 3h15v8h-2V5H5v12h5v2H3zm10 10h8v9h-8zm2 2v5h4v-5zM7 21h3v2H7z"/>',
  now: '<path d="M3 3h18v18H3zm2 2v14h14V5zm3 2 8 5-8 5z"/>',
  history: '<path d="M12 3a9 9 0 1 1-8.5 12h2.2A7 7 0 1 0 6 8h3v2H2V3h2v3a9 9 0 0 1 8-3zm-1 4h2v5l4 2-1 2-5-3z"/>',
  up: '<path d="m6 15 6-6 6 6 1.4-1.4L12 6.2l-7.4 7.4z"/>',
  dj: [4,8,12,16,20].map((x,i)=>'<rect class="dj-eq-bar" style="--beat:'+i+'" x="'+(x-1)+'" y="'+[5,8,2,7,4][i]+'" width="2" height="'+[14,8,20,10,16][i]+'" rx="1"/>').join(''),
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  next: '<path d="M6 18l8.5-6L6 6v12zm10-12v12h2V6h-2z"/>',
  prev: '<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>',
  shuffle: '<path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/>',
  repeat: '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>',
  repeat1: '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z"/>',
  heart: '<path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z"/>',
  heartFill: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>',
  more: '<path d="M6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"/>',
  home: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
  search: '<path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
  library: '<path d="M4 6H2v14a2 2 0 002 2h14v-2H4V6zm16-4H8a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2zm-2 5h-3v5.5a2.5 2.5 0 11-1-2V5h4v2z"/>',
  settings: '<path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 00.12-.61l-1.92-3.32a.49.49 0 00-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 00-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 00-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 00-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z"/>',
  download: '<path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/>',
  check: '<path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>',
  down: '<path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z"/>',
  plus: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>',
  radio: '<path d="M12 10a2 2 0 100 4 2 2 0 000-4zm-6.36-3.64A8.95 8.95 0 003 12c0 2.48 1 4.73 2.64 6.36l1.41-1.41A6.96 6.96 0 015 12c0-1.94.79-3.69 2.05-4.95L5.64 6.36zm12.72 0l-1.41 1.41A6.96 6.96 0 0119 12c0 1.93-.79 3.68-2.05 4.95l1.41 1.41A8.95 8.95 0 0021 12c0-2.48-1-4.73-2.64-6.36zM8.46 9.17A3.97 3.97 0 008 12c0 1.1.45 2.1 1.17 2.83l1.41-1.41A1.99 1.99 0 0110 12c0-.55.22-1.05.59-1.41L9.17 9.17zm6.37 0l-1.41 1.41c.36.36.58.86.58 1.42 0 .55-.22 1.05-.59 1.41l1.41 1.41A3.97 3.97 0 0016 12c0-1.1-.45-2.1-1.17-2.83z"/>',
  queue: '<path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/>',
  lyrics: '<path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z"/>',
  close: '<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>',
  note: '<path d="M12 3v10.55A4 4 0 1014 17V7h4V3h-6z"/>',
  trash: '<path d="M6 19a2 2 0 002 2h8a2 2 0 002-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>',
  edit: '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
  swap: '<path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/>',
  album: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 14.5a4.5 4.5 0 110-9 4.5 4.5 0 010 9zm0-5.5a1 1 0 100 2 1 1 0 000-2z"/>',
  person: '<path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>',
  vol: '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06a7 7 0 010 13.42v2.06A9 9 0 0014 3.23z"/>',
  import: '<path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>',
  mix: '<path d="M3 17h4.2c1.1 0 2.1-.5 2.8-1.4l4-5.2c.4-.5 1-.8 1.6-.8H21v2h-5.4l-4 5.2C10.5 18.2 8.9 19 7.2 19H3v-2zm0-10h4.2c1.7 0 3.3.8 4.4 2.2l.8 1-1.3 1.7-.8-1C9.5 9.8 8.4 9 7.2 9H3V7zm12.6 7.4L14.3 12.7l1.3-1.7.8 1c.4.5 1 .8 1.6.8H21v2h-3c-1 0-1.9-.4-2.4-.4z"/>',
};
const I = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));
const setIcon = (el, name) => { if (el && el.dataset.cur !== name) { el.dataset.cur = name; el.innerHTML = I[name]; } };

/* ---------------- Small UI helpers ---------------- */
const main = $('#main');
const view = $('#view');

function toast(msg, { sticky = false, action = null } = {}) {
  const active = !sticky && !action && [...$('#toasts').children].find((x) => x.dataset.msg === String(msg) && x.classList.contains('show'));
  if (active) return { set: (m) => { active.textContent = m; active.dataset.msg = String(m); }, close: () => {} };
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.msg = String(msg);
  el.textContent = msg;
  if (action) { const b = document.createElement('button'); b.className = 'toast-action'; b.textContent = action.label; b.onclick = () => { action.run(); el.remove(); }; el.append(b); }
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const close = (ms = 0) => setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
  if (!sticky) close(3200);
  return { set: (m) => { el.dataset.msg = String(m); if (action && el.firstChild) el.firstChild.textContent = m; else el.textContent = m; }, close };
}

function ask({ title, message = '', value = '', placeholder = '', ok = 'OK', input = true, allowEmpty = false }) {
  return new Promise((resolve) => {
    const d = $('#dlg'), form = $('#dlgForm'), inp = $('#dlgInput'), cancel = $('#dlgCancel');
    $('#dlgTitle').textContent = title;
    $('#dlgMsg').textContent = message;
    $('#dlgMsg').hidden = !message;
    inp.hidden = !input; inp.value = value; inp.placeholder = placeholder;
    $('#dlgOk').textContent = ok;
    const finish = (v) => { form.removeEventListener('submit', onSubmit); cancel.removeEventListener('click', onCancel); d.removeEventListener('cancel', onCancel); if (d.open) d.close(); resolve(v); };
    const onSubmit = (e) => { e.preventDefault(); finish(input ? inp.value.trim() || (allowEmpty ? '' : null) : true); };
    const onCancel = (e) => { e?.preventDefault?.(); finish(null); };
    form.addEventListener('submit', onSubmit);
    cancel.addEventListener('click', onCancel);
    d.addEventListener('cancel', onCancel);
    d.showModal();
    if (input) setTimeout(() => { inp.focus(); inp.select(); }, 50);
  });
}
const confirmBox = (title, message, ok = 'Delete') => ask({ title, message, ok, input: false });

const sheet = $('#sheet');
let sheetFns = [];
function openSheet({ head = '', items = [], body = '' }) {
  const list = items.filter(Boolean);
  sheetFocus=document.activeElement;
  sheetFns = list.map((x) => x.fn);
  $('#sheetPanel').classList.remove('dj-sheet');
  $('#sheetPanel').innerHTML = `<div class="grab"></div><button class="icon sheet-close" data-act="sheet-close" aria-label="Close menu">${I.close}</button>${head}${body}<div class="sheet-list">${list.map((x, i) =>
    `<button class="sheet-item" data-act="sheet-pick" data-si="${i}">${x.icon || ''}<span>${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></button>`).join('')}</div>`;
  sheet.hidden = false;
  $('.app').inert=true;
  if(npOpen)np.inert=true;
  $('#sheetPanel button')?.focus();
  requestAnimationFrame(() => sheet.classList.add('open'));
}
// Playback details: the technical side of the source label (engine, server, format, recording), kept out of
// the normal player. Opened by tapping the source line under the song.
function showPlaybackDetails() {
  const src = player.state.source;
  if (!src) return;
  const row = (k, v) => v ? `<div class="pd-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>` : '';
  const health = player.getMetrics?.().router || {};
  const relayHealth = (Array.isArray(health) ? health.find((h) => h?.base === src.instance || h?.instance === src.instance) : health[src.instance]) || null;
  const session = player.getAudioSessionInfo?.() || {};
  const cacheLabels = {
    memory: 'Instant (memory)',
    prewarm: 'Prewarmed',
    coalesced: 'Coalesced',
    disk: 'Cached on device',
    direct: 'Direct stream',
    network: 'Live network',
  };
  const delivery = player.state.offline ? 'On this device' : (cacheLabels[src.cacheLayer] || (src.warm ? 'Warmed relay' : ''));
  const ctxState = fx.getAudioContextState?.();
  const body = `<div class="pd">${[
    row('Source', src.kind === 'ytrelay' ? 'Spot+ Relay' : src.engineLabel || src.kind),
    row('Engine', src.engine || src.kind),
    row('Relay region', src.relayRegion ? api.host(src.relayRegion) : ''),
    row('Server', src.instance ? api.host(src.instance) : ''),
    row('Delivery', delivery),
    row('Start latency', player.state.startupMs != null ? `${player.state.startupMs} ms` : ''),
    row('Buffer ahead', session.bufferHeadroomSec > 0 ? `${session.bufferHeadroomSec.toFixed(1)} s` : ''),
    row('Format', [String(src.mime || '').split(';')[0], src.bitrate ? Math.round(src.bitrate / 1000) + ' kbps' : ''].filter(Boolean).join(' · ')),
    row('Audio session', session.supported ? session.type : ''),
    row('Audio engine', ctxState && ctxState !== 'uninitialized' ? ctxState : ''),
    ...signalStages({ source: src, dsp: dsp.getDSP(), audioContext: ctxState, session, sampleRate: fx.getOutputSampleRate?.() || 0 }).map((stage) => row(stage.name, `${stage.state === 'unknown' ? 'Unknown' : stage.state === 'reported' ? 'Reported' : stage.state === 'on' ? 'On' : 'Off'} · ${stage.detail}`)),
    row('Recording', src.videoId ? `YouTube ${src.videoId}` : src.catalogId || ''),
    row('Upload', [src.title, src.channel].filter(Boolean).join(' — ')),
    row('Why this upload', src.why || ''),
    row('Length', src.duration ? fmt(src.duration) : ''),
    row('Server health', relayHealth && src.kind === 'ytrelay' ? JSON.stringify(relayHealth).slice(0, 120) : ''),
    row('Last error', player.state.error || ''),
  ].join('')}</div>`;
  openSheet({head: '<h3 class="sheet-title">Playback details</h3>', body});
}
document.getElementById('npSrc')?.addEventListener('click', showPlaybackDetails);
function closeSheet() { if(sheet.hidden)return;sheet.classList.remove('open');sheet.hidden=true;$('.app').inert=npOpen&&matchMedia(MOBILE_QUERY).matches;np.inert=false;sheetFocus?.isConnected&&sheetFocus.focus(); }
const sheetHead = (t) => `<div class="sheet-head">${t.cover ? `<img src="${esc(t.cover)}" alt="">` : `<div class="ph-cover" style="width:52px;height:52px;border-radius:8px">${I.note}</div>`}<div><b>${esc(t.title)}</b><span>${esc(t.artist)}${t.album ? ' · ' + esc(t.album) : ''}</span></div></div>`;

/* ---------------- List registry (lets rows know which list they belong to) ---------------- */
const lists = new Map();
let listSeq = 0;
function reg(tracks, meta = {}) { const k = 'l' + ++listSeq; lists.set(k, { tracks, meta }); return k; }
const listOf = (k) => lists.get(k) || { tracks: [], meta: {} };

/* ---------------- Renderers ---------------- */
const img = (src, cls = '') => !src ? `<div class="${cls} ph-cover">${I.note}</div>` : `<img class="${cls}" loading="lazy" src="${esc(safeImage(src))}" alt="">`;
function trackRows(tracks, key, { numbered = false } = {}) {
  if (!tracks.length) return '<p class="muted pad">No songs here yet.</p>';
  const cur = player.current()?.id;
  return `<div class="tracks">${tracks.map((t, i) => `
    <div class="trow${cur === t.id ? ' playing' : ''}" data-list="${key}" data-i="${i}" data-id="${esc(t.id)}">
      ${numbered ? `<span class="tnum">${i + 1}</span>` : ''}${img(t.cover, 'tcover')}
      <div class="tmeta"><div class="ttitle">${t.explicit ? '<span class="e">E</span>' : ''}${esc(t.title)}</div>
      <div class="tsub">${esc(t.artist)}${!numbered && t.album ? ' · ' + esc(t.album) : ''}</div>${t.addedBy?.name ? `<div class="tadded">${t.addedBy.avatar ? `<img src="${esc(safeImage(t.addedBy.avatar))}" alt="">` : ''}Added by ${esc(t.addedBy.name)}</div>` : ''}<div class="tplays" data-counter="track" data-track-id="${esc(t.id)}" data-spotify-id="${esc(t.spotifyId||'')}" data-artist-id="${esc(t.artistId||'')}" data-title="${esc(t.title)}" data-duration="${t.duration||0}"></div></div>
      <button class="sr-only" data-act="track-play" data-key="${key}" data-i="${i}" aria-label="Play ${esc(t.title)} by ${esc(t.artist)}">Play</button>
      <span class="talbum">${esc(t.album)}</span>
      ${store.isDownloaded(t.id) ? `<span class="dl-mark" title="Downloaded">${I.download}</span>` : ''}
      <span class="tdur">${t.duration?fmt(t.duration):'—'}</span>
      <button class="icon tmore" data-act="more" aria-label="More options for ${esc(t.title)}">${I.more}</button>
    </div>`).join('')}</div>`;
}
const albumCard = (a) => `<a class="card" href="#/album/${a.id}">${img(a.cover)}<div class="ctitle">${esc(a.title)}</div><div class="csub">${esc([a.year, a.artist].filter(Boolean).join(' · '))}</div></a>`;
const artistCard = (a) => { const pic = a.picture || spArtists.photoFor(a.id, a.name); return `<a class="card round" href="#/artist/${a.id}"${pic ? '' : ` data-needs-photo data-artist-id="${esc(a.id)}" data-name="${esc(a.name)}"`}>${img(pic)}<div class="ctitle">${esc(a.name)}</div><div class="csub">Artist</div></a>`; };
const playlistCard = (p) => `<a class="card" href="#/playlist/${p.id}">${img(p.cover)}<div class="ctitle">${esc(p.title)}</div><div class="csub">${esc(p.by || plural(p.count, 'song'))}</div></a>`;
const trackCard = (t, key, i) => `<button class="card" data-act="track-play" data-key="${key}" data-i="${i}" data-id="${esc(t.id)}" aria-label="Play ${esc(t.title)} by ${esc(t.artist)}">${img(t.cover)}<span class="card-play">${I.play}</span><div class="ctitle">${esc(t.title)}</div><div class="csub">${esc(t.artist)}</div></button>`;
const shelf = (title, cards) => (cards.length ? `<section><h2>${esc(title)}</h2><div class="shelf">${cards.join('')}</div></section>` : '');

function mosaic(tracks) {
  const covers = [...new Set(tracks.map((t) => t.cover).filter(Boolean))].slice(0, 4);
  if (covers.length >= 4) return `<div class="mosaic">${covers.map((c) => img(c)).join('')}</div>`;
  if (covers.length) return img(covers[0]);
  return `<div class="ph-cover">${I.note}</div>`;
}
function header({ cover, coverHtml, kicker, title, sub }) {
  return `<header class="phead"><div class="phead-art">${coverHtml || img(cover)}</div>
    <div class="phead-meta"><div class="kicker">${esc(kicker)}</div><h1>${esc(title)}</h1><div class="sub">${sub || ''}</div></div></header>`;
}
const mixLabel = () => {
  const m = automix.normalizeMixSettings(store.getSettings());
  return m.enabled ? `Mix · ${m.seconds}s` : 'Mix';
};
const actions = (key, extra = '') => {
  const m = automix.normalizeMixSettings(store.getSettings());
  return `<div class="actions">
  <button class="btn primary" data-act="play-all" data-key="${key}" aria-label="Play all">${I.play}<span>Play</span></button>
  <button class="btn" data-act="shuffle-all" data-key="${key}">${I.shuffle}<span>Shuffle</span></button>
  <button class="btn mix-btn${m.enabled ? ' on' : ''}" data-act="mix-sheet" data-key="${key}" aria-pressed="${m.enabled}">${I.mix}<span>${mixLabel()}</span></button>${extra}</div>`;
};
const loadingHtml = '<div class="loading" role="status"><div class="spin" aria-hidden="true"></div><span class="muted">Loading music…</span></div>';
const errorHtml = (e) => `<div class="empty" role="alert"><h2>Something went wrong</h2><p class="muted">${esc(e?.message || e)}</p><button class="btn" data-act="retry">Try again</button></div>`;

/* ---------------- Daily Mixes & Smart Radio ---------------- */
let mixList = mixes.cachedMixes() || [], mixBuild = null;
const mixCard = m => `<a class="card mix-card" href="#/mix/${m.id}" style="--mix:${m.color}"><div class="mix-cover">${m.picture?`<img src="${esc(m.picture)}" alt="" loading="lazy">`:''}<span>${esc(m.title)}</span></div><div class="ctitle">${esc(m.title)}</div><div class="csub">${esc(m.subtitle)}</div></a>`;
function mixCards(){ensureMixes();return mixList.map(mixCard);}
// The living feed (daylist, On Repeat, Discover Weekly, Release Radar, holidays): cached per period, rebuilt in the
// background when a period turns over, then the home screen refreshes.
let feed=null,feedBuild=null,feedAt=0;
function ensureFeed(){
  if(feedBuild||(feed&&Date.now()-feedAt<15*60e3))return feedBuild;
  feedBuild=(async()=>{
    // Every taste signal, including the Spotify import (whose songs have no catalog artist id): artists found by name.
    const sp=store.getSpotifyAccount?.(),stats=store.getSpotifyStats?.()?.stats||null,skips=mixes.loadSkips();
    const taste=await discovery.withIds(discovery.tasteArtists({history:taste.cleanHistory(await readHistory().catch(()=>[])),likes:store.getLikes(),recent:store.getRecent(),onRepeat:store.getOnRepeat(),
      spotifyLikes:sp?.likes||[],spotifyStats:stats,skips}),api.findArtist).catch(()=>null);
    return buildFeed({api:{...api,skips},onRepeat:store.getOnRepeat(),recent:store.getRecent(),likes:[...store.getLikes(),...(sp?.likes||[]).slice(0,300)],taste});
  })().then(f=>{const first=!feed;feed=f;feedAt=Date.now();if(first&&['','#/','#/home'].includes(location.hash))route({keepScroll:true});}).catch(()=>{}).finally(()=>{feedBuild=null;});
  return feedBuild;
}
const feedMixes=()=>feed?[feed.daylist,feed.onRepeat,feed.discover].filter(Boolean):[];
function ensureMixes(){
  if(mixList.length||mixBuild)return mixBuild;
  mixBuild=(async()=>{
    const built=await mixes.buildMixes({history:taste.cleanHistory(await readHistory().catch(()=>[])),likes:[...store.getLikes(),...(store.getSpotifyAccount?.()?.likes||[]).slice(0,300)],recent:store.getRecent(),findArtist:api.findArtist,artistRadio:api.artistRadio}).catch(()=>[]);
    if(built.length){mixList=built;mixes.saveMixes(built);if(['','#/','#/home'].includes(location.hash))route({keepScroll:true});}
  })().finally(()=>{mixBuild=null;});
  return mixBuild;
}
async function viewMix(id){
  if(!mixList.length)await ensureMixes();
  if(!/^\d$/.test(id)&&!feed)await ensureFeed();
  const m=mixList.find(x=>x.id===id)||feedMixes().find(x=>x.id===id);
  if(!m)return '<div class="empty"><h2>Your mixes are on the way</h2><p class="muted">Play a few songs or like some, and Spot+ makes Daily Mixes for you.</p><a class="btn" href="#/home">Back home</a></div>';
  const mt=taste.filterRecommended(m.tracks),k=reg(mt,{name:m.title}); // 6.0: excluded songs and snoozed artists stay out
  return header({coverHtml:`<div class="mix-cover big" style="--mix:${m.color}">${m.picture?`<img src="${esc(m.picture)}" alt="">`:''}<span>${esc(m.title)}</span></div>`,kicker:'Made for you',title:m.title,sub:`${esc(m.subtitle)} · ${plural(mt.length,'song')}${/^\d$/.test(id)?' · New every day':''}`})
    +actions(k,`${dlButton(k)}<button class="icon" data-act="save-list" data-key="${k}" aria-label="Save as playlist">${I.plus}</button>`)+trackRows(mt,k);
}
player.setQueueHooks({
  continueQueue:queue=>store.getSettings().smartRadio===false?null:Promise.resolve(mixes.radioAfter(queue,{artistRadio:api.artistRadio,findArtist:api.findArtist,artistRelated:api.artistRelated,artistTop:api.artistTop,onRepeat:store.getOnRepeat(),library:[...store.getLikes(),...store.getPlaylists().flatMap(p=>p.tracks||[])]})).then(r=>Array.isArray(r)?taste.filterRecommended(r):r),
  onSkip:(t,sec)=>{if(!spoken.isSpoken(t))mixes.recordSkip(t,sec);},
  onFinish:t=>{if(!spoken.isSpoken(t))mixes.recordFinish(t);},
  resumeAt:t=>spoken.resumeAt(t),
});
const initMix = automix.normalizeMixSettings(store.getSettings());
player.setAutoMix(initMix.seconds, initMix.preferredStyle, initMix.curve);
player.spotifyPlayback.onStatusChange = () => { if (location.hash.startsWith('#/settings')) route({ keepScroll: true }); };
player.spotifyPlayback.init().catch(() => {});

/* ---------------- Your devices & shared playlists ---------------- */
const appBase=()=>new URL('./',location.href).href;
let libDirty=false,libTimer=0,applyingRemote=false;
store.migrateSavedSource();
// Popular artists for instant search completion, fetched in the background soon after start (refreshed weekly).
setTimeout(()=>api.refreshPopularArtists(),4000);
store.onChange(key=>{if(applyingRemote)return;if(['likes','playlists','albums','artists','folders'].includes(key)){libDirty=true;clearTimeout(libTimer);libTimer=setTimeout(()=>runLibrarySync(),4000);}
  if(key==='playlists'){clearTimeout(collabTimer);collabTimer=setTimeout(()=>runCollabSync(),2500);}});
async function runLibrarySync(){
  if(!libsync.syncState()||!navigator.onLine)return;
  const dirty=libDirty;libDirty=false;
  try{applyingRemote=true;const changed=await libsync.syncLibrary({secret:syncKey(),store,dirty});applyingRemote=false;if(changed){renderSidebar?.();route({keepScroll:true});}}
  catch{applyingRemote=false;libDirty=libDirty||dirty;}
}
setInterval(()=>{if(!document.hidden)runLibrarySync();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(runLibrarySync,1500);});setTimeout(runLibrarySync,5000);
/* ---------------- Spot+ account sync (3.0) ---------------- */
const accDirty=new Set();let accTimer=0,applyingAccount=false,accBusy=false,accFirst=false;
store.onChange(key=>{if(applyingAccount||!account.signedIn())return;const sec=account.sectionFor(key);if(!sec)return;accDirty.add(sec);clearTimeout(accTimer);accTimer=setTimeout(()=>runAccountSync(),3000);});
async function runAccountSync({first=false,quiet=true}={}){
  if(!account.signedIn()||!navigator.onLine)return false;
  if(accBusy){accFirst=accFirst||first;return false;}
  accBusy=true;const dirty=new Set(accDirty);accDirty.clear();first=first||accFirst;accFirst=false;
  try{
    applyingAccount=true;
    const changed=await account.syncAccount({store,dirty,first});
    applyingAccount=false;
    if(changed.includes('downloads')||first)setTimeout(offerAccountDownloads,first?1500:300);
    if(changed.length){if(changed.includes('settings'))applyPreferences();renderSidebar?.();if(!/^#\/(account|moments\/new)/.test(location.hash))route({keepScroll:true});}
    return true;
  }catch(e){
    applyingAccount=false;for(const d of dirty)accDirty.add(d);
    if(e.status===401){account.saveAccountState(null);toast('You were signed out of your Spot+ account. Sign in again to keep syncing.');}
    else{account.noteSyncError(e.message);if(!quiet)toast(e.message);}
    return false;
  }finally{accBusy=false;}
}
// Music downloaded on your other devices: ask once (it can be gigabytes), then download it here too.
function offerAccountDownloads(){
  if(!account.signedIn()||dlJob)return;
  const {songs,kept}=account.missingDownloads(store);
  const listed=new Set(kept.flatMap(k=>keptTracks(k).map(t=>String(t.id))));
  const singles=songs.filter(t=>!listed.has(String(t.id)));
  const total=new Set([...songs.map(t=>String(t.id)),...listed]).size;
  if(!total)return;
  const sig=account.deviceId()+':'+total+':'+kept.join(',');
  try{if(localStorage.getItem('spotplus.accountDownloadsAsked')===sig)return;}catch{}
  const ask=()=>{try{localStorage.setItem('spotplus.accountDownloadsAsked',sig);}catch{}};
  openSheet({head:`<div class="sheet-title">Download your music here too?</div><p class="muted pad">${plural(total,'song')} ${kept.length?`(including ${plural(kept.length,'downloaded list')}) `:''}${total===1?'is':'are'} downloaded on your other devices. Downloads stay on each device, so Spot+ fetches them again here. Best on Wi-Fi.</p>`,items:[
    {icon:I.download,label:`Download ${plural(total,'song')}`,sub:'You can keep using Spot+ while it works',fn:()=>{ask();for(const k of kept)setKept(k,true);if(singles.length)downloadTracks(singles);else topUpKept();}},
    {icon:I.close,label:'Not now',sub:'Download songs and lists from Your Library any time',fn:ask},
  ]});
}
setInterval(()=>{if(!document.hidden)runAccountSync();},45000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(runAccountSync,800);else if(accDirty.size)runAccountSync();});
setTimeout(runAccountSync,2500);
pcheck.resumeCheck();
// Moments "Share what I'm playing" (off unless turned on): post a status that expires with the song.
let nowShared='';
player.on('state',()=>{
  let on=false;try{on=localStorage.getItem('spotplus.momentsShareListening')==='true';}catch{}
  const t=player.current();
  if(!on||!t||!player.isPlaying()||String(t.id)===nowShared||spoken.isSpoken?.(t))return;
  nowShared=String(t.id);
  import('./moments-social.js').then(m=>m.publishNowPlaying(t,{seconds:Math.max(60,(player.duration()||t.duration||240)-player.position())})).catch(()=>{});
});
// One-time repair (3.0.6): before 3.0.3, signing in copied another device's audio source, quality and server setup
// onto this one (an iPhone's settings broke playback on an Android phone). Put this device's own back to defaults.
try{
  if(account.signedIn()&&!localStorage.getItem('spotplus.deviceSettingsRepaired')){
    localStorage.setItem('spotplus.deviceSettingsRepaired','1');
    const cur=store.getSettings(),patch={};
    for(const k of account.DEVICE_SETTINGS)patch[k]=store.settingDefault(k);
    store.setSettings(patch);
    const after=store.getSettings(),changed=account.DEVICE_SETTINGS.filter(k=>JSON.stringify(cur[k])!==JSON.stringify(after[k]));
    if(changed.length)setTimeout(()=>toast('Spot+ reset this device’s audio settings (source, quality, servers) to Automatic. Your account had copied them from another device.'),3000);
  }
}catch{ /* storage blocked */ }

let acct={mode:'signin',step:'name',username:'',secret:'',uri:'',backup:[],error:'',busy:false,info:null};
function acctQR(text){if(!qrcode){loadQR().then(()=>{if(location.hash==='#/account')route({keepScroll:true});});return '';}try{const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:5,margin:2,scalable:true});}catch{return '';}}
const acctErr=()=>acct.error?`<p class="acct-error" role="alert">${esc(acct.error)}</p>`:'';
const codeInput=(id,label='6-digit code')=>`<label class="acct-field"><span>${label}</span><input id="${id}" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" placeholder="123456" enterkeyhint="go"></label>`;
async function viewAccount(){
  const st=account.accountState();
  if(acct.step==='codes')return `<div class="acct"><h1>Save your backup codes</h1>
    <p class="muted">If you lose the phone with your authenticator app, each of these codes signs you in once. This is the only time they're shown. Keep them somewhere safe, like your password manager or Notes.</p>
    <ol class="acct-codes">${acct.backup.map(c=>`<li><code>${esc(c)}</code></li>`).join('')}</ol>
    <div class="acct-btns"><button class="btn" data-act="acct-copy-codes">Copy codes</button><button class="btn" data-act="acct-save-codes">Save as a file</button></div>
    <button class="btn primary wide" data-act="acct-done">I saved them</button></div>`;
  if(st?.token){
    const i=acct.info;
    if(!i){account.accountInfo().then(x=>{acct.info=x;if(location.hash==='#/account')route({keepScroll:true});}).catch(e=>{if(e.status===401){account.saveAccountState(null);route();}});}
    if(!acct.devices){acct.devices=[];account.listDevices().then(x=>{acct.devices=x.devices||[];if(location.hash==='#/account')route({keepScroll:true});}).catch(()=>{acct.devices=null;});}
    const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<2?'now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':new Date(t).toLocaleDateString([], {month:'short',day:'numeric'});};
    const syncedParts=['library','spotify','downloads','settings','history','moments'].filter(k=>(st.at||{})[k]>0);
    const names={library:'liked songs & playlists',spotify:'Spotify library',downloads:'downloads',settings:'themes & settings',history:'listening history',moments:'Moments name'};
    const synced=st.syncedAt?new Date(st.syncedAt).toLocaleString([], {dateStyle:'medium',timeStyle:'short'}):'not yet';
    return `<div class="acct"><div class="acct-badge" aria-hidden="true">${esc(st.username.slice(0,1).toUpperCase())}</div><h1>@${esc(st.username)}</h1>
      <p class="muted">Your liked songs and playlists, your Spotify import, downloads, settings and themes, listening history and your Moments name follow this account to every device you sign in on.</p>
      <div class="acct-facts"><div><b>${esc(synced)}</b><small>Last synced</small></div><div><b>${i?i.devices:'…'}</b><small>Signed-in devices</small></div><div><b>${i?i.backupLeft:'…'}</b><small>Backup codes left</small></div></div>
      ${acctErr()}${st.lastError?`<p class="acct-error" role="alert">Last sync didn’t finish: ${esc(st.lastError)}</p>`:''}
      <button class="btn primary wide" data-act="acct-sync"${acct.busy?' disabled':''}>Sync now</button>
      ${syncedParts.length?`<p class="muted acct-small">Synced: ${syncedParts.map(k=>names[k]).join(', ')}.</p>`:''}
      <section class="set-group acct-more"><h2>Your devices</h2>
        ${(acct.devices||[]).map(d=>`<div class="acct-device"><div><b>${esc(d.device)}${d.current?' · this device':''}</b><small>Signed in ${esc(ago(d.created))} · last seen ${esc(ago(d.last))}</small></div>${d.current?'':`<button class="btn small" data-act="acct-revoke" data-id="${esc(d.id)}">Sign out</button>`}</div>`).join('')||'<p class="muted acct-small">Loading…</p>'}
      </section>
      <section class="set-group acct-more"><h2>Security</h2>
        ${codeInput('acctCode','Code from your authenticator (for the buttons below)')}
        <div class="acct-btns"><button class="btn" data-act="acct-newcodes">New backup codes</button><button class="btn danger" data-act="acct-delete">Delete account</button></div>
      </section>
      <button class="btn wide" data-act="acct-signout">Sign out on this device</button></div>`;
  }
  const signup=acct.mode==='signup';
  if(signup&&acct.step==='scan')return `<div class="acct"><h1>Add Spot+ to your authenticator</h1>
    <p class="muted">Scan this with Google Authenticator, Authy, 1Password, Apple Passwords or any authenticator app. On this phone, tap <b>Open in authenticator</b> instead.</p>
    <div class="pair-qr acct-qr">${acctQR(acct.uri)}</div>
    <div class="acct-btns"><a class="btn" href="${esc(acct.uri)}">Open in authenticator</a><button class="btn" data-act="acct-copy-secret">Copy setup key</button></div>
    <p class="acct-key"><small>Setup key</small><code>${esc(acct.secret.replace(/(.{4})/g,'$1 ').trim())}</code></p>
    ${codeInput('acctCode','Then type the 6-digit code it shows')}${acctErr()}
    <button class="btn primary wide" data-act="acct-create"${acct.busy?' disabled':''}>Create account</button>
    <button class="btn wide ghost" data-act="acct-mode" data-mode="signup">Use a different username</button></div>`;
  return `<div class="acct"><div class="acct-badge" aria-hidden="true">+</div><h1>${signup?'Create your Spot+ account':'Sign in to Spot+'}</h1>
    <p class="muted">${signup?'Pick a username. You sign in with a code from an authenticator app. No email, no password, no phone number.':'Your username and the 6-digit code from your authenticator app, or one of your backup codes.'}</p>
    <div class="acct-tabs" role="tablist"><button role="tab" aria-selected="${!signup}" class="${signup?'':'on'}" data-act="acct-mode" data-mode="signin">Sign in</button><button role="tab" aria-selected="${signup}" class="${signup?'on':''}" data-act="acct-mode" data-mode="signup">Create account</button></div>
    <label class="acct-field"><span>Username</span><input id="acctUser" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" value="${esc(acct.username)}" placeholder="yourname" enterkeyhint="${signup?'next':'next'}"></label>
    ${signup?'':`<label class="acct-field"><span>Code</span><input id="acctCode" autocomplete="one-time-code" autocapitalize="none" maxlength="12" placeholder="123456 or a backup code" enterkeyhint="go"></label>`}
    ${acctErr()}
    <button class="btn primary wide" data-act="${signup?'acct-start':'acct-signin'}"${acct.busy?' disabled':''}>${signup?'Continue':'Sign in'}</button>
    <p class="muted acct-small">Already using “Sync another device”? It keeps working; an account adds settings, history and Moments, and works with just your username.</p></div>`;
}
async function acctRun(fn){
  acct.error='';acct.busy=true;route({keepScroll:true});
  try{await fn();}catch(e){acct.error=e.message||String(e);}
  acct.busy=false;route({keepScroll:true});
}
const acctVal=id=>($('#'+id)?.value||'').trim();
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||location.hash!=='#/account')return;const t=e.target;if(!(t instanceof HTMLInputElement)||!/^acct/.test(t.id))return;e.preventDefault();$('.acct .btn.primary')?.click();});

/* ---------------- Playback check ---------------- */
let pcheckTimer=0;
function viewPlaybackCheck(){
  clearInterval(pcheckTimer);
  const r=pcheck.checkState(),running=!!r?.running,a=r?pcheck.analyze(r):null;
  if(running)pcheckTimer=setInterval(()=>{if(location.hash==='#/playback-check')route({keepScroll:true});else clearInterval(pcheckTimer);},3000);
  const stat=(v,l,bad)=>`<div class="${bad?'pc-bad':''}"><b>${v}</b><small>${l}</small></div>`;
  return `<div class="acct pcheck"><h1>Playback check</h1>
    <p class="muted">Proves playback on this phone. Tap Start, play a playlist or album, then lock your phone and listen for at least 10 minutes. Spot+ records how fast each song starts, the gap between songs, every stall and every audio refill.</p>
    ${a?`<div class="pc-score${a.passed?' pass':''}"><b>${a.score}</b><small>/10${a.passed?' · passed':running?' so far':''}</small></div>
    <div class="acct-facts pc-facts">
      ${stat(a.minutes+' min',a.hiddenMinutes+' min screen off')}${stat(a.songs,'songs played')}${stat(a.starts?a.startMedian+' ms':'–','typical start',a.startMedian>1500)}
      ${stat(a.gaps?a.gapWorst+' ms':'–','worst gap',a.gapWorst>500)}${stat(a.stalls,'stalls',a.stalls>0)}${stat(a.failures,'songs failed',a.failures>0)}
    </div>
    <p class="muted acct-small">${a.refills} audio refill${a.refills===1?'':'s'} · ${a.recoveries} recover${a.recoveries===1?'y':'ies'}${a.reloads?` · ${a.reloads} page reload${a.reloads===1?'':'s'}`:''}. ${running?'Keep listening; this page updates by itself.':a.passed?'Playback held up with the screen off.':(a.minutes<10||a.hiddenMinutes<5)?'For a full check, listen at least 10 minutes, 5 of them with the screen off.':'Copy the result and send it so it can be fixed.'}</p>`:''}
    ${running?`<button class="btn primary wide" data-act="pcheck-stop">Stop and score</button>`:`<button class="btn primary wide" data-act="pcheck-start">${r?'Start a new check':'Start'}</button>`}
    ${r&&!running?`<button class="btn wide" data-act="pcheck-copy">Copy result</button>`:''}
  </div>`;
}

function devicesSheet(){
  const link=libsync.pairLink(appBase(),syncKey()),on=!!libsync.syncState();
  if(!on){try{localStorage.setItem('spotplus.librarySync',JSON.stringify({syncedAt:0}));}catch{}libDirty=true;runLibrarySync();}
  openSheet({head:'<div class="sheet-title">Link your devices</div>',body:`<div class="pair-sheet"><p>Open this on your other phone or computer: scan the code, or send yourself the link. Your likes, playlists and saved music stay the same everywhere.</p><div class="pair-qr">${landingQR(link)}</div><button class="btn primary" data-act="copy-pair">Copy link</button><p class="settings-note">Keep this link private: anyone with it can see and change your library. Everything is encrypted and there’s no account.</p><button class="link" data-act="stop-sync">Stop syncing on this device</button></div>`});
}
async function viewPair(key){
  const mine=syncKey();
  if(key===mine)return '<div class="empty"><h2>This device is already linked</h2><a class="btn" href="#/library">Go to your library</a></div>';
  return `<div class="empty pair-join"><h2>Link this device?</h2><p class="muted">Your library here and on your other device will be combined and stay in sync from now on.</p><button class="btn primary" data-act="pair-confirm" data-key="${key}">Link this device</button><a class="btn" href="#/home">Not now</a></div>`;
}
let collabTimer=0;
async function runCollabSync(){
  if(!navigator.onLine)return;
  for(const p of store.getPlaylists().filter(x=>libsync.validShareCode(x.collab)).slice(0,8)){
    try{
      const remote=await libsync.fetchShared(p.collab);
      const {playlist,publish}=libsync.applyShared(p,remote);
      if(playlist!==p){applyingRemote=true;store.updatePlaylist(p.id,x=>Object.assign(x,{name:playlist.name,tracks:playlist.tracks,syncedAt:playlist.syncedAt,updated:playlist.updated}),{remote:true});applyingRemote=false;if(location.hash==='#/my/'+p.id)route({keepScroll:true});}
      if(publish){const now=Date.now();await libsync.publishShared(p.collab,store.getPlaylist(p.id),{now});store.updatePlaylist(p.id,x=>{x.syncedAt=now;x.updated=now;},{remote:true});}
    }catch{applyingRemote=false;}
  }
}
setInterval(()=>{if(!document.hidden)runCollabSync();},20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(runCollabSync,2000);});setTimeout(runCollabSync,6000);
function ensureCollabLink(id){
  let p=store.getPlaylist(id);if(!p)return null;
  if(!libsync.validShareCode(p.collab)){const code=libsync.newShareCode(),now=Date.now();store.updatePlaylist(id,x=>{x.collab=code;x.syncedAt=now;x.updated=now;},{remote:true});p=store.getPlaylist(id);libsync.publishShared(code,p,{now}).catch(()=>{});}
  return {playlist:p,link:libsync.shareLink(appBase(),p.collab)};
}
async function shareSheet(id){
  const res=ensureCollabLink(id);if(!res)return;
  const {playlist:p,link}=res;
  openSheet({head:`<div class="sheet-title">Edit “${esc(p.name)}” together</div>`,body:`<div class="pair-sheet"><p>Anyone you send this to can add, remove and reorder songs. Changes show up for everyone within seconds. No accounts.</p><div class="pair-qr">${landingQR(link)}</div><button class="btn primary" data-act="copy-collab" data-link="${esc(link)}">Copy invite link</button><button class="link" data-act="stop-collab" data-id="${esc(id)}">Stop sharing on this device</button></div>`});
}
async function viewCollab(code){
  const have=store.getPlaylists().find(p=>p.collab===code);
  if(have){setTimeout(()=>go('#/my/'+have.id),0);return loadingHtml;}
  const remote=await libsync.fetchShared(code).catch(()=>null);
  if(!remote)return '<div class="empty"><h2>Playlist not found</h2><p class="muted">The link may be wrong, or the playlist hasn’t synced yet. Try again in a minute.</p><a class="btn" href="#/home">Back home</a></div>';
  const p=store.createPlaylist(remote.name||'Shared playlist',remote.tracks||[]);
  store.updatePlaylist(p.id,x=>{x.collab=code;x.syncedAt=remote.updatedAt;x.updated=remote.updatedAt;},{remote:true});
  setTimeout(()=>{go('#/my/'+p.id);toast('You joined “'+(remote.name||'Shared playlist')+'”. Edits sync with everyone.');},0);
  return loadingHtml;
}

/* ---------------- Playlist generator ---------------- */
let genOpts=(()=>{try{return {...gen.DEFAULTS,...JSON.parse(localStorage.getItem('spotplus.generator')||'{}'),name:''};}catch{return {...gen.DEFAULTS};}})();
let genResult=null,genBusy=false,genGenres=null;
const saveGen=()=>{try{localStorage.setItem('spotplus.generator',JSON.stringify({...genOpts,name:''}));}catch{}};
function genSegment(key,opts){return `<div class="gen-seg" role="radiogroup">${opts.map(([v,l])=>`<button class="${genOpts[key]===v?'on':''}" role="radio" aria-checked="${genOpts[key]===v}" data-act="gen-set" data-key="${key}" data-value="${v}">${l}</button>`).join('')}</div>`;}
function genSlider(key,left,right){return `<div class="gen-slider"><input type="range" min="0" max="1" step="0.05" value="${genOpts[key]}" data-gen="${key}" aria-label="${left} to ${right}"><div><span>${left}</span><span>${right}</span></div></div>`;}
function genSeedChips(){
  const chip=(type,i,label,img)=>`<span class="gen-seed">${img?`<img src="${esc(img)}" alt="">`:''}${esc(label)}<button data-act="gen-remove" data-type="${type}" data-i="${i}" aria-label="Remove ${esc(label)}">${I.close}</button></span>`;
  return [...genOpts.artists.map((a,i)=>chip('artists',i,a.name,a.picture)),...genOpts.songs.map((s,i)=>chip('songs',i,`${s.title} · ${s.artist}`,s.cover)),...genOpts.genres.map((g,i)=>chip('genres',i,g.name,''))].join('');
}
async function viewGenerate(){
  if(!genGenres)api.genres().then(g=>{genGenres=g;if(location.hash==='#/generate')route({keepScroll:true});}).catch(()=>{});
  const o=genOpts,quickGenres=(genGenres||[]).slice(0,14);
  const results=genResult?(()=>{const k=reg(genResult.tracks,{name:genResult.name});return `<section class="gen-result" id="genResult"><div class="gen-result-head"><div><div class="kicker">Your new playlist</div><h2>${esc(genResult.name)}</h2><p class="muted">${plural(genResult.tracks.length,'song')}, ${total(genResult.tracks)}</p></div></div>
    <div class="actions"><button class="btn primary" data-act="play-all" data-key="${k}">${I.play}<span>Play</span></button><button class="btn" data-act="gen-save">${I.plus}<span>Save playlist</span></button><button class="btn" data-act="gen-run" data-again="1">${I.shuffle}<span>Regenerate</span></button></div>${trackRows(genResult.tracks,k)}</section>`;})():'';
  return `<div class="gen"><div class="kicker">Create</div><h1>Playlist generator</h1><p class="muted">Pick as much or as little as you like. Spot+ does the rest.</p>
  <section class="gen-block"><h3>Start from</h3>
    <label class="gen-taste"><input type="checkbox" data-gen-check="useTaste" ${o.useTaste?'checked':''}><span><b>My taste</b><small>Use what you play and like</small></span></label>
    <div class="gen-search"><input id="genSearch" type="search" placeholder="Add artists, songs or genres" autocomplete="off" aria-label="Add artists, songs or genres"><div id="genFound" class="gen-found" hidden></div></div>
    <div class="gen-seeds">${genSeedChips()}</div>
    ${quickGenres.length?`<div class="gen-chips">${quickGenres.map(g=>`<button class="chip${o.genres.some(x=>x.id===g.id)?' on':''}" data-act="gen-genre" data-id="${g.id}" data-name="${esc(g.name)}">${esc(g.name)}</button>`).join('')}</div>`:''}
  </section>
  <section class="gen-block"><h3>Vibe <small>pick any</small></h3><div class="gen-chips">${Object.entries(gen.VIBES).map(([k,v])=>`<button class="chip${o.vibes.includes(k)?' on':''}" data-act="gen-vibe" data-vibe="${k}">${v.label}</button>`).join('')}</div></section>
  <section class="gen-block"><h3>Sound</h3>${genSlider('discovery','Familiar','Discover new')}${genSlider('popularity','Deep cuts','Big hits')}</section>
  <section class="gen-block"><h3>Length</h3>${genSegment('length',[[15,'15'],[30,'30'],[50,'50'],[100,'100']])}</section>
  <section class="gen-block"><h3>Songs per artist</h3>${genSegment('perArtist',[[1,'1'],[2,'2'],[3,'3'],[0,'Any']])}</section>
  <section class="gen-block"><h3>Order</h3>${genSegment('order',[['flow','Smooth flow'],['shuffle','Shuffled'],['popular','Biggest first']])}</section>
  <section class="gen-block"><label class="gen-taste"><input type="checkbox" data-gen-check="clean" ${o.clean?'checked':''}><span><b>Clean only</b><small>Leave out explicit songs</small></span></label>
    <label class="gen-name"><span>Name</span><input id="genName" maxlength="80" placeholder="${esc(gen.suggestName(o))}" value="${esc(o.name)}"></label></section>
  <button class="btn primary gen-go" data-act="gen-run" ${genBusy?'disabled':''}>${genBusy?'Building your playlist…':'Generate playlist'}</button>
  ${results}</div>`;
}
async function runGenerator(again){
  if(genBusy)return;genBusy=true;genOpts.name=$('#genName')?.value||genOpts.name;saveGen();route({keepScroll:true});
  try{
    const you={history:await readHistory().catch(()=>[]),likes:store.getLikes(),recent:store.getRecent(),skips:mixes.loadSkips()};
    const r=await gen.generate(genOpts,{artistRadio:api.artistRadio,artistTop:api.artistTop,genreArtists:api.genreArtists,vibeTracks:api.vibeTracks,findArtist:api.findArtist},you,again?Date.now():Date.now());
    genResult=visibleTracks(r.tracks,store.getSettings()).length?{...r,tracks:visibleTracks(r.tracks,store.getSettings())}:null;
    if(!genResult)toast('Couldn’t find enough songs. Try fewer filters.');
  }catch(e){toast(e.message||'Couldn’t build a playlist right now.');}
  genBusy=false;await route({keepScroll:true});$('#genResult')?.scrollIntoView({behavior:'smooth',block:'start'});
}
let genSearchTimer=0;
document.addEventListener('input',e=>{
  if(e.target.dataset?.gen){genOpts[e.target.dataset.gen]=Number(e.target.value);saveGen();}
  if(e.target.id==='genName')genOpts.name=e.target.value;
  if(e.target.id!=='genSearch')return;
  clearTimeout(genSearchTimer);const q=e.target.value.trim(),box=$('#genFound');
  if(q.length<2){box.hidden=true;return;}
  genSearchTimer=setTimeout(async()=>{
    const [artists,songs]=await Promise.all([api.searchArtists(q,4).catch(()=>[]),api.searchTracks(q).then(t=>t.slice(0,4)).catch(()=>[])]);
    const genres=(genGenres||[]).filter(g=>g.name.toLowerCase().includes(q.toLowerCase())).slice(0,3);
    if($('#genSearch')?.value.trim()!==q)return;
    genFound={artists,songs,genres};
    box.innerHTML=[...genres.map((g,i)=>`<button data-act="gen-add" data-type="genres" data-i="${i}"><span class="gen-type">Genre</span>${esc(g.name)}</button>`),
      ...artists.map((a,i)=>`<button data-act="gen-add" data-type="artists" data-i="${i}">${a.picture?`<img src="${esc(a.picture)}" alt="" class="round">`:''}<span class="gen-type">Artist</span>${esc(a.name)}</button>`),
      ...songs.map((s,i)=>`<button data-act="gen-add" data-type="songs" data-i="${i}">${s.cover?`<img src="${esc(s.cover)}" alt="">`:''}<span class="gen-type">Song</span>${esc(s.title)} · ${esc(s.artist)}</button>`)].join('')||'<p class="muted">Nothing found</p>';
    box.hidden=false;
  },250);
});
document.addEventListener('change',e=>{const k=e.target.dataset?.genCheck;if(k){genOpts[k]=e.target.checked;saveGen();}});
let genFound={artists:[],songs:[],genres:[]};

/* ---------------- Dev credits (live Discord picture) ---------------- */
let devCache=(()=>{try{return JSON.parse(localStorage.getItem('spotplus.dev')||'null');}catch{return null;}})(),devFetched=0;
async function refreshDev(){
  if(Date.now()-devFetched<600000)return;devFetched=Date.now();
  try{
    // Discord answers the Spot+ site directly (it blocks Cloudflare's servers); the bridge is the backup.
    let d=null;
    try{const r=await fetch('https://discord.com/api/v10/invites/DbhTQD7jW?with_counts=true',{credentials:'omit'});if(r.ok){const x=await r.json(),u=x.inviter||{};
      const avatar=/^(a_)?[a-f0-9]{32}$/.test(u.avatar||'')&&/^\d{5,25}$/.test(u.id||'')?`https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith('a_')?'gif':'png'}?size=256`:'';
      d={name:String(u.global_name||u.username||'').slice(0,60),username:String(u.username||'').slice(0,40),avatar,members:Number(x.approximate_member_count)||0,online:Number(x.approximate_presence_count)||0,invite:'https://discord.gg/DbhTQD7jW'};}}catch{ /* try the bridge */ }
    if(!d?.name){const r=await fetch(live.STATS_URL+'/dev',{credentials:'omit'});if(!r.ok)return;d=await r.json();}
    if(!d?.name)return;
    devCache=d;try{localStorage.setItem('spotplus.dev',JSON.stringify(d));}catch{}
    const box=$('#devCredits');if(box)box.textContent=`${d.members?`${live.formatCount(d.members)} members · `:''}Bugs, ideas, music talk`;
  }catch{ /* offline: keep the last copy */ }
}

/* ---------------- Podcasts & audiobooks ---------------- */
const fmtLong=s=>{s=Math.round(s||0);const h=Math.floor(s/3600),m=Math.round(s%3600/60);return h?`${h} hr ${m} min`:`${m} min`;};
const fmtDate=ms=>ms?new Date(ms).toLocaleDateString(undefined,{month:'short',day:'numeric',year:new Date(ms).getFullYear()===new Date().getFullYear()?undefined:'numeric'}):'';
const showHref=s=>'#/show/'+encodeURIComponent(s.feed);
const showCard=s=>`<a class="card" href="${showHref(s)}">${img(s.image)}<div class="ctitle">${esc(s.title)}</div><div class="csub">${esc(s.author||'Podcast')}</div></a>`;
const bookCard=b=>`<a class="card" href="#/book/${esc(b.id)}">${img(b.image)}<div class="ctitle">${esc(b.title)}</div><div class="csub">${esc(b.author||'Audiobook')}</div></a>`;
function spokenRows(tracks,key){
  return `<div class="ep-list">${tracks.map((t,i)=>{const p=spoken.progress(t.id),pct=p?Math.min(100,Math.round(p.pos/(p.dur||t.duration||1)*100)):0;
    return `<div class="ep-row${player.current()?.id===t.id?' playing':''}" data-id="${esc(t.id)}"><button class="ep-main" data-act="track-play" data-key="${key}" data-i="${i}">
      <span class="ep-title">${esc(t.title)}</span><span class="ep-meta">${[t.kind==='episode'?fmtDate(t.date):'',t.duration?fmtLong(t.duration):'',p?.done?'Played':p&&pct>1?`${fmtLong((p.dur||t.duration)-p.pos)} left`:''].filter(Boolean).join(' · ')}</span>
      ${t.notes&&t.kind==='episode'?`<span class="ep-notes">${esc(t.notes.slice(0,160))}</span>`:''}${pct>1&&!p?.done?`<span class="ep-bar"><i style="width:${pct}%"></i></span>`:''}</button>
      <button class="icon ep-play" data-act="track-play" data-key="${key}" data-i="${i}" aria-label="Play ${esc(t.title)}">${I.play}</button></div>`;}).join('')}</div>`;
}
function spokenSearch(kind,q){return `<form class="dj-request spoken-search" data-spoken-search="${kind}"><input type="search" name="q" value="${esc(q||'')}" placeholder="${kind==='podcasts'?'Search podcasts':'Search audiobooks by title or author'}" aria-label="Search ${kind}"><button class="btn primary">Search</button></form>`;}
async function viewPodcasts(q=''){
  q=decodeURIComponent(q||'');
  const cont=spoken.continueListening(),ck=reg(cont.map(p=>p.track),{name:'Continue listening'});
  const shows=await spoken.searchShows(q).catch(e=>{toast(e.message);return [];});
  return `<div class="spoken-head"><div class="kicker">Listen</div><h1>Podcasts</h1><p class="muted">Every public podcast, free. Spotify-only shows aren’t available outside Spotify.</p></div>${spokenSearch('podcasts',q)}
    ${!q&&cont.length?`<section><h2>Continue listening</h2>${spokenRows(cont.map(p=>p.track),ck)}</section>`:''}
    ${!q&&spoken.followed().length?shelf('Your shows',spoken.followed().map(showCard)):''}
    ${shows.length?`<section><h2>${q?'Results':'Top podcasts'}</h2><div class="grid">${shows.map(showCard).join('')}</div></section>`:q?'<p class="muted">No podcasts found.</p>':''}
    <p class="settings-note"><a href="#/audiobooks">Looking for audiobooks? →</a></p>`;
}
async function viewShow(feed){
  feed=decodeURIComponent(feed);
  const s=await spoken.show(feed).catch(()=>null);
  if(!s?.episodes?.length)return '<div class="empty"><h2>This podcast isn’t available right now</h2><a class="btn" href="#/podcasts">Back to podcasts</a></div>';
  const tracks=s.episodes.map(ep=>spoken.episodeTrack(ep,{...s,feed})),k=reg(tracks,{name:s.title});
  const following=spoken.isFollowing(feed);
  return header({cover:s.image,kicker:'Podcast',title:s.title,sub:`${esc(s.author||'')}${s.episodes.length?` · ${plural(s.episodes.length,'episode')}`:''}`})
    +`<div class="actions"><button class="btn primary" data-act="track-play" data-key="${k}" data-i="0">${I.play}<span>Latest episode</span></button><button class="btn" data-act="follow-show" data-feed="${esc(feed)}" aria-pressed="${following}">${following?I.check:I.plus}<span>${following?'Following':'Follow'}</span></button></div>
    ${s.description?`<p class="muted spoken-desc">${esc(s.description)}</p>`:''}${spokenRows(tracks,k)}`;
}
async function viewAudiobooks(q=''){
  q=decodeURIComponent(q||'');
  const books=await spoken.searchBooks(q).catch(e=>{toast(e.message);return [];});
  return `<div class="spoken-head"><div class="kicker">Listen</div><h1>Audiobooks</h1><p class="muted">Thousands of classic books, read by LibriVox volunteers and free to keep. Spotify’s paid audiobooks aren’t available outside Spotify.</p></div>${spokenSearch('audiobooks',q)}
    ${books.length?`<section><h2>${q?'Results':'Most popular'}</h2><div class="grid">${books.map(bookCard).join('')}</div></section>`:q?'<p class="muted">No audiobooks found.</p>':''}`;
}
async function viewBook(id){
  const b=await spoken.book(id);
  if(!b?.chapters?.length)return '<div class="empty"><h2>This audiobook isn’t available</h2><a class="btn" href="#/audiobooks">Back to audiobooks</a></div>';
  const tracks=b.chapters.map(ch=>spoken.chapterTrack(ch,b)),k=reg(tracks,{name:b.title});
  const resume=tracks.findIndex(t=>{const p=spoken.progress(t.id);return p&&!p.done;}),start=resume>=0?resume:0;
  return header({cover:b.image,kicker:'Audiobook',title:b.title,sub:`${esc(b.author||'')} · ${plural(tracks.length,'chapter')}${tracks.some(t=>t.duration)?' · '+fmtLong(tracks.reduce((n,t)=>n+t.duration,0)):''}`})
    +`<div class="actions"><button class="btn primary" data-act="track-play" data-key="${k}" data-i="${start}">${I.play}<span>${resume>=0?'Resume':'Start listening'}</span></button></div>${b.description?`<p class="muted spoken-desc">${esc(b.description)}</p>`:''}${spokenRows(tracks,k)}`;
}
document.addEventListener('submit',e=>{const kind=e.target.dataset?.spokenSearch;if(!kind)return;e.preventDefault();const q=e.target.q.value.trim();go(q?`#/${kind}/search/${encodeURIComponent(q)}`:`#/${kind}`);});
// Remember where you are in every episode and chapter.
let lastProgress=0;
player.on('time',()=>{const t=player.current();if(!spoken.isSpoken(t)||Date.now()-lastProgress<5000)return;lastProgress=Date.now();spoken.saveProgress(t,player.position(),player.duration());});
player.on('state',()=>{const t=player.current();$('#np')?.classList.toggle('spoken',spoken.isSpoken(t));if(spoken.isSpoken(t)&&player.isPaused())spoken.saveProgress(t,player.position(),player.duration());});

/* ---------------- Views ---------------- */
async function viewHome() {
  const recent = store.getRecent();
  const rk = reg(recent);
  const plCover=p=>store.getPlaylistCover(p.id)?img(store.getPlaylistCover(p.id)):p.tracks[0]?.cover?img(p.tracks[0].cover):`<div class="ph-cover">${I.note}</div>`;
  const mine=[
    `<a class="quick-item" href="#/liked"><div class="ph-cover grad">${I.heartFill}</div><b>Liked Songs</b></a>`,
    ...feedMixes().slice(0,2).map(m=>`<a class="quick-item" href="#/mix/${m.id}"><div class="ph-cover" style="background:${esc(m.color||'#333')}">${I.radio}</div><b>${esc(m.title)}</b></a>`),
    ...[...store.getPlaylists()].sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,4).map(p=>`<a class="quick-item" href="#/my/${p.id}">${plCover(p)}<b>${esc(p.name)}</b></a>`),
    ...recent.slice(0,8).map((t,i)=>`<button class="quick-item" data-act="track-play" data-key="${rk}" data-i="${i}">${img(t.cover)}<b>${esc(t.title)}</b></button>`),
  ];
  // Shortcuts only fill a nearly empty grid (a new library); the DJ has its own bar right below.
  const tools=[`<a class="quick-item" href="#/spotify"><div class="ph-cover grad2">${I.library}</div><b>Spotify collections</b></a>`,`<a class="quick-item" href="#/podcasts"><div class="ph-cover grad3">${I.mic}</div><b>Podcasts</b></a>`,`<a class="quick-item" href="#/audiobooks"><div class="ph-cover grad4">${I.library}</div><b>Audiobooks</b></a>`];
  // Like Spotify: a greeting, then eight tiles — your music first, Spot+ tools fill any space left.
  const greet=(h=>h<5?'Good night':h<12?'Good morning':h<18?'Good afternoon':'Good evening')(new Date().getHours());
  const shortcuts = `<h1 class="home-greeting">${greet}</h1><div class="quick-grid">${[...mine.slice(0,8),...tools].slice(0,8).join('')}</div>`;
  const toolbar = `<div class="view-toolbar"><button class="avatar home-profile" data-act="profile" aria-label="Profile and settings">${esc((store.getSettings().displayName[0]||'S').toUpperCase())}</button><button class="chip on" data-act="home-filter" data-filter="all" aria-pressed="true">All</button><button class="chip" data-act="home-filter" data-filter="music" aria-pressed="false">Music</button><a class="chip" href="#/dj">DJ</a><span class="spacer"></span><span class="source-note">Music discovery · Deezer</span></div>`;
  // Clean home: the DJ bar, then your music. Rewind lives in Made for you; live counts stay off the home screen.
  const requestBar = homeDJ();
  const rewindCard = `<a class="card mix-card" href="#/rewind" style="--mix:#4c1d95"><div class="mix-cover"><span>Your Rewind</span></div><div class="ctitle">Your Rewind</div><div class="csub">Your top music, updated automatically</div></a>`;
  const weekCard = `<a class="card mix-card" href="#/week" style="--mix:#0f766e"><div class="mix-cover"><span>Your week</span></div><div class="ctitle">Your week</div><div class="csub">Top songs, minutes and highlights</div></a>`;
  const blendCard = `<a class="card mix-card" href="#/blend" style="--mix:#b45309"><div class="mix-cover"><span>Blend</span></div><div class="ctitle">Blend</div><div class="csub">One playlist from you and a friend</div></a>`;
  if(document.body.dataset.page==='home')view.innerHTML=toolbar+shortcuts+requestBar+shelf('Jump back in',recent.slice(0,12).map((t,i)=>trackCard(t,rk,i)))+loadingHtml;
  let d;
  try { d = await api.home(); } catch (e) {
    return toolbar + shortcuts + requestBar + shelf('Recently played', recent.slice(0, 14).map((t, i) => trackCard(t, rk, i))) + errorHtml(e);
  }
  d.tracks = visibleTracks(d.tracks,store.getSettings());
  const tk = reg(d.tracks);
  const linked=cachedLinks(),mfy=madeForYou(linked).map(p=>`<a class="card" href="#/linked/${p.id}">${img(p.cover)}<div class="ctitle">${esc(p.name)}</div><div class="csub">From your Spotify</div></a>`),pub=(linked?.profile?.playlists||[]).map(p=>`<a class="card" href="#/linked/${p.id}">${img(p.cover)}<div class="ctitle">${esc(p.name)}</div><div class="csub">Your playlist</div></a>`);
  ensureFeed();
  const fm=feedMixes(),seasonal=(feed?.seasonal||[]).slice(0,1).map(s=>shelf(s.title,s.playlists.map(playlistCard))).join('');
  const parts = {
    made: shelf('Made for you', [weekCard, ...fm.filter(m=>m.id!=='discover-weekly').map(mixCard), ...mixCards(), ...fm.filter(m=>m.id==='discover-weekly').map(mixCard), blendCard, rewindCard, ...mfy]),
    recent: shelf('Jump back in', recent.slice(0, 12).map((t, i) => trackCard(t, rk, i))),
    spotify: shelf('Your Spotify playlists', pub),
    radar: shelf('Release Radar: new from your artists', (feed?.releaseRadar||[]).map(albumCard)) + seasonal,
    artists: shelf('Your top artists', (feed?.people?.yours||[]).map(artistCard)) + (feed?.people?.because||[]).map(b=>shelf(`Because you listen to ${b.seed.name}`, b.artists.map(artistCard))).join(''),
    trending: shelf('Trending songs', d.tracks.slice(0,12).map((t,i)=>trackCard(t,tk,i))),
    popularArtists: shelf('Popular artists', d.artists.slice(0,12).map(artistCard)),
    releases: shelf('New releases', d.releases.slice(0,12).map(albumCard)),
    albums: shelf('Popular albums', d.albums.slice(0,12).map(albumCard)),
    explore: shelf('Playlists to explore', d.playlists.slice(0,12).map(playlistCard)),
  };
  const homeLayout = normalizeHomeLayout(store.getSettings().homeLayout);
  const homeBody = homeLayout.order.filter((id) => !homeLayout.hidden.includes(id)).map((id) => parts[id] || '').join('');
  return toolbar + shortcuts + requestBar + homeBody;
}

let searchTimer = 0, searchTok = 0;
// Results for recent queries: typing back over a query (or the next letter of one) shows something at once.
const searchCache = new Map();
function knownForSearch() {
  const tracks = [...store.getRecent(), ...store.getLikes()];
  return {knownTracks: new Set(tracks.map((t) => String(t.id))),
    knownArtists: new Set([...tracks.map((t) => String(t.artistId || '')), ...store.getArtists().map((a) => String(a.id))].filter(Boolean))};
}
function topResultCard(top) {
  if (!top) return '';
  const {kind, item} = top;
  if (kind === 'artist') return `<a class="top-result" href="#/artist/${item.id}">${img(item.picture, 'top-art round')}<b>${esc(item.name)}</b><small>Artist</small></a>`;
  if (kind === 'album') return `<a class="top-result" href="#/album/${item.id}">${img(item.cover, 'top-art')}<b>${esc(item.title)}</b><small>Album · ${esc(item.artist)}</small></a>`;
  const k = reg([item]);
  return `<button class="top-result" data-act="track-play" data-key="${k}" data-i="0" aria-label="Play ${esc(item.title)} by ${esc(item.artist)}">${img(item.cover, 'top-art')}<b>${esc(item.title)}</b><small>Song · ${esc(item.artist)}</small></button>`;
}
function renderSearchResults(box, raw, q) {
  for (const k of ['deepsongs', 'deepartists', 'deepalbums']) delete box.dataset[k];
  const d = rankSearch({...raw, tracks: visibleTracks(raw.tracks, store.getSettings())}, q, knownForSearch());
  const none = !d.tracks.length && !d.artists.length && !d.albums.length && !d.playlists.length;
  // A one-letter slip in a small artist's name ("alestorm" for Alastorm): their song arrives a moment later, on top.
  const renderToken = box.dataset.renderToken = String(Math.random());
  raw.spelled?.then((found) => {
    const list = visibleTracks(found || [], store.getSettings());
    if (!list.length || !box.isConnected || box.dataset.renderToken !== renderToken) return;
    const sk = reg(list), html = `<section class="search-spelled"><h2>Did you mean ${esc(list[0].artist)}?</h2>${trackRows(list, sk)}</section>`;
    if (box.querySelector('.empty')) box.innerHTML = html; else box.insertAdjacentHTML('afterbegin', html);
    scheduleListPrewarm(view);
  });
  if (none) { box.innerHTML = `<div class="empty"><p class="muted">Nothing found for “${esc(q)}”.</p></div>`; return; }
  const k = reg(d.tracks);
  // With a Top result, "All" shows four songs beside it; the full list is under the Songs filter.
  const songs = d.tracks.length ? `<section data-search-section="${d.top ? 'songs-full' : 'songs'}"${d.top ? ' hidden' : ''}><h2>Songs</h2>${trackRows(d.tracks, k)}</section>` : '';
  const artists = `<div data-search-section="artists">${shelf('Artists', d.artists.map(artistCard))}</div>`;
  const albums = `<div data-search-section="albums">${shelf('Albums', d.albums.map(albumCard))}</div>`;
  const playlists = `<div data-search-section="playlists" data-q="${esc(q)}">${shelf('Playlists', [...matchingCollections(q).map(spotifyCard), ...d.playlists.map(playlistCard), buildCard(q)])}</div>`;
  const order = d.intent === 'songs' ? [songs, artists, albums, playlists] : d.intent === 'albums' ? [albums, songs, artists, playlists] : [artists, songs, albums, playlists];
  // Spotify-style head: the Top result beside the first few songs.
  const firstSongs = d.tracks.slice(0, 4);
  const head = d.top ? `<div class="search-top" data-search-section="all"><section><h2>Top result</h2>${topResultCard(d.top)}</section>${firstSongs.length ? `<section><h2>Songs</h2>${trackRows(firstSongs, k)}</section>` : ''}</div>` : '';
  box.innerHTML = `
      <div class="chips search-filters">${['All','Songs','Artists','Albums','Playlists'].map((name,i)=>`<button class="chip${i?'':' on'}" data-act="search-filter" data-filter="${name.toLowerCase()}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
      ${q.toLowerCase()==='dj'?'<p><a class="btn primary" href="#/dj">Open Spot+ DJ</a></p>':''}
      ${head}<div id="lyricSlot"></div>${order.join('')}`;
  hydrateStatistics(box);spArtists.fillPhotos(box);
  // An artist as the Top result: their own popular songs go beside it, like Spotify (search results may have none).
  if (d.top?.kind === 'artist' && !firstSongs.some((t) => String(t.artistId) === String(d.top.item.id))) {
    const my = searchTok;
    api.artistTop(d.top.item.id, 4).then((top) => {
      const list = box.querySelector('.search-top section:nth-child(2)') || null;
      if (my !== searchTok || !top.length) return;
      const tk = reg(top), html = `<h2>Songs</h2>${trackRows(visibleTracks(top, store.getSettings()), tk)}`;
      if (list) list.innerHTML = html; else box.querySelector('.search-top')?.insertAdjacentHTML('beforeend', `<section>${html}</section>`);
      scheduleListPrewarm(view);
    }).catch(() => {});
  }
  scheduleListPrewarm(view);
}
function viewSearch(q = '') {
  api.refreshPopularArtists()?.then(() => { const q2 = $('#q')?.value.trim(); if (q2 && location.hash.startsWith('#/search')) runSearch(q2); });
  setTimeout(() => {
    const inp = matchMedia('(min-width:768px)').matches?$('#globalQ'):$('#q');
    $('#globalQ').value=q;$('#globalClear').hidden=!q;
    if (!inp) return;
    if (q) runSearch(q);
    else if (!matchMedia('(pointer: coarse)').matches) inp.focus();
  }, 0);
  return `<h1 class="settings-top">Search</h1><form id="catalogSearch" class="searchbox" role="search">${I.search}<input id="q" type="search" aria-label="Search songs, artists, albums and playlists" placeholder="Songs, artists, albums…" value="${esc(q)}" autocomplete="off" enterkeyhint="search"><button class="icon search-clear" id="searchClear" type="button" data-act="search-clear" aria-label="Clear search" ${q?'':'hidden'}>×</button></form>
    <div id="results">${q ? loadingHtml : browseHome()}</div>`;
}
function highlightLyric(line,q){
  const want=new Set(q.toLowerCase().split(/\s+/).map(w=>w.replace(/[^\p{L}\p{N}']/gu,'')).filter(Boolean));
  // Start near the first matching word, so the part you typed is what shows on one line.
  const words=String(line||'').split(/\s+/),first=words.findIndex(w=>want.has(w.toLowerCase().replace(/[^\p{L}\p{N}']/gu,'')));
  if(first>3)line='… '+words.slice(first-2).join(' ');
  return line.split(/(\s+)/).map(part=>{const w=part.toLowerCase().replace(/[^\p{L}\p{N}']/gu,'');return want.has(w)?`<mark>${esc(part)}</mark>`:esc(part);}).join('');
}
/* Lyrics in search, Spotify-style (3.8): only when the words aren't simply a song's title and artist, below the Top
   result and songs (never on top), at most three songs, none already listed above, one short matching line each. */
const lyricWords=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').split(/[^\p{L}\p{N}']+/u).filter(w=>w.length>1);
function queryIsATitle(q,results){
  const want=lyricWords(q);if(!want.length)return true;
  const top=[...(results?.tracks||[]).slice(0,5).map(t=>`${t.title} ${t.artist} ${t.album||''}`),...(results?.artists||[]).slice(0,2).map(a=>a.name)];
  return top.some(text=>{const have=new Set(lyricWords(text));return want.filter(w=>have.has(w)).length/want.length>=0.75;});
}
function renderLyricMatches(found,q){
  const box=$('#lyricMatches');if(!box)return;
  // A song already in the results (or a live/remix/cover version of it) isn't listed again; if it's the Top result,
  // its matching line goes under it instead, the way Spotify shows why a song came up.
  const base=t=>String(t.title||'').toLowerCase().replace(/\s*[([].*$/,'').replace(/\s+-\s+.*$/,'').trim();
  const listedTitles=new Set([...[...document.querySelectorAll('#results .top-result b')].map(n=>n.textContent),...[...document.querySelectorAll('#results .trow .ttitle')].map(n=>n.lastChild?.textContent||'')].map(title=>base({title})));
  const want=lyricWords(q),overlap=t=>{const have=new Set(lyricWords(t.lyricSnippet));return want.filter(w=>have.has(w)).length/Math.max(1,want.length);};
  found=visibleTracks(found,store.getSettings());
  const top=$('#results .search-top .top-result, #results .search-top .top-card, #results .search-top section:first-child > *:last-child');
  const hitTop=found.filter(t=>listedTitles.has(base(t))&&t.lyricSnippet&&overlap(t)>=0.5).sort((a,b)=>overlap(b)-overlap(a))[0];
  if(top&&hitTop&&!top.querySelector('.lyric-under'))top.insertAdjacentHTML('beforeend',`<q class="lyric-under">${highlightLyric(hitTop.lyricSnippet,q)}</q>`);
  const seenBase=new Set(listedTitles);
  found=found.filter(t=>{const b=base(t);if(seenBase.has(b))return false;seenBase.add(b);return true;}).slice(0,3);
  if(!found.length){box.remove();return;}
  const k=reg(found);
  box.innerHTML=`<h2>From the lyrics</h2>${found.map((t,i)=>`<button class="lyric-match" data-act="track-play" data-key="${k}" data-i="${i}" aria-label="Play ${esc(t.title)} by ${esc(t.artist)}">${img(t.cover,'tcover')}<div><b>${esc(t.title)}</b><small>${esc(t.artist)}</small><q>${highlightLyric(t.lyricSnippet,q)}</q></div></button>`).join('')}`;
}
async function runSearch(q) {
  // A pasted Spotify link opens its page in Spot+ instead of searching for the link's text.
  if (/spotify/i.test(q) && openSpotifyText(q)) return;
  const my = ++searchTok;
  const box = $('#results');
  if (!box) return;
  history.replaceState(history.state, '', q ? `#/search/${encodeURIComponent(q)}` : '#/search');
  if (!q) { box.innerHTML = browseHome(); return; }
  // Show the closest cached results at once (this query, or the longest earlier query it extends), then refresh.
  const cachedKey = [...searchCache.keys()].filter((c) => q.toLowerCase().startsWith(c)).sort((x, y) => y.length - x.length)[0];
  // Nothing cached yet: popular artists whose name starts with the query show at once while the search runs.
  const instant = cachedKey ? null : api.localArtistMatches(q, store.getArtists());
  if (cachedKey) renderSearchResults(box, searchCache.get(cachedKey), q);
  else if (instant.length) renderSearchResults(box, {tracks: [], artists: instant, albums: [], playlists: []}, q);
  else box.innerHTML = loadingHtml;
  // Lyrics search runs alongside the normal search and fills in on top when ready.
  const lyricJob=api.looksLikeLyrics(q)?api.lyricsSearch(q).catch(()=>[]):null;
  try {
    const d = await api.search(q);
    if (my !== searchTok) return;
    searchCache.set(q.toLowerCase(), d);
    if (searchCache.size > 40) searchCache.delete(searchCache.keys().next().value);
    store.addSearch(q);
    renderSearchResults(box, d, q);
    if(lyricJob&&!queryIsATitle(q,d)){$('#lyricSlot').outerHTML='<section class="lyrics-matches" data-search-section="songs" id="lyricMatches"><h2>From the lyrics</h2><div class="lyric-loading"><span></span></div></section>';lyricJob.then(found=>{if(my===searchTok)renderLyricMatches(found,q);});}
  } catch (e) { if (my === searchTok) box.innerHTML = errorHtml(e); }
}

async function viewArtist(id) {
  const d = await api.artist(id);
  activeArtist=d.artist;
  d.top=visibleTracks(d.top,store.getSettings());
  const k = reg(d.top), a=d.artist, following=store.hasArtist(id);
  const releases=d.albums.slice(0,8).map((x,i)=>`<a class="release-row${i>=4?' more-row':''}" href="#/album/${x.id}">${img(x.cover,'release-cover')}<div><b>${esc(x.title)}</b><small>${i===0?'<span class="latest">Latest release</span> · ':''}${esc([x.year,x.type?x.type[0].toUpperCase()+x.type.slice(1):''].filter(Boolean).join(' · '))}</small></div></a>`).join('');
  setTimeout(()=>enrichArtist(d),0);
  return `<div class="artist-page" data-artist="${esc(a.id)}">
  <div class="artist-sticky"><span class="artist-sticky-bg" aria-hidden="true"></span><button class="artist-back" data-act="go-back" aria-label="Back">${I.back}</button><b class="artist-sticky-title" aria-hidden="true">${esc(a.name)}</b></div>
  <header class="artist-hero"><img src="${esc(safeImage(a.pictureXl||a.picture))}" alt="" fetchpriority="high" decoding="async"><div class="artist-hero-fade"></div><h1>${esc(a.name)}</h1></header>
  <p class="artist-listeners spotify-counter" data-counter="artist" data-artist-id="${esc(a.id)}">${fmtNum(a.fans)} fans</p>
  <div class="artist-actions">
    <button class="btn small follow-btn" data-act="follow-artist" aria-pressed="${following}">${following?'Following':'Follow'}</button>
    <button class="icon" data-act="artist-more" data-id="${esc(a.id)}" aria-label="More options for ${esc(a.name)}">${I.more}</button>
    <span class="spacer"></span>
    <button class="icon" data-act="shuffle-all" data-key="${k}" aria-label="Shuffle ${esc(a.name)}">${I.shuffle}</button>
    <button class="play-fab" data-act="play-all" data-key="${k}" aria-label="Play ${esc(a.name)}">${I.play}</button>
  </div>
  ${d.top.length?`<section class="artist-popular collapsible"><h2>Popular</h2>${trackRows(d.top.slice(0,10), k, {numbered:true})}${d.top.length>5?'<button class="see-more" data-act="expand-section">See more</button>':''}</section>`:''}
  ${releases?`<section class="artist-releases collapsible"><h2>Popular releases</h2>${releases}${d.albums.length>4?'<button class="see-more" data-act="expand-section">See more</button>':''}</section>`:''}
  ${discographyShelf(a, d.albums)}
  <div class="artist-related">${shelf('Fans also like', d.related.map(artistCard))}</div>
  <div class="artist-extra"></div>
  ${artistCollections(a)}
  <section class="artist-about"><h2>About</h2><a class="about-card" href="#/radio/${a.id}" style="--about:url('${esc(safeImage(a.pictureXl||a.picture)).replace(/'/g,'')}')"><div><b class="spotify-counter" data-counter="artist" data-artist-id="${esc(a.id)}">${fmtNum(a.fans)} fans</b><span>Start ${esc(a.name)} Radio for an endless mix of their music and similar artists.</span></div></a></section>
  </div>`;
}
// Spotify's discography: Popular releases, Albums, Singles and EPs, Compilations — as a row on the artist page and
// as a full page ("Show all") with every release.
const RELEASE_KINDS=[['all','Popular releases'],['album','Albums'],['single','Singles and EPs'],['compile','Compilations']];
const releaseKind=x=>x.type==='compile'?'compile':x.type==='album'?'album':'single';
function uniqueReleases(list){const seen=new Set();return list.filter(x=>{const k=releaseKind(x)+'|'+String(x.title||'').toLowerCase().replace(/\s*[([](explicit|clean|deluxe edition)[)\]]/g,'').trim();if(seen.has(k))return false;seen.add(k);return true;});}
const releaseCard=x=>`<a class="card" href="${x.spotify?'#/spotify/album/'+x.id:'#/album/'+x.id}" data-kind="${releaseKind(x)}">${img(x.cover)}<div class="ctitle">${esc(x.title)}</div><div class="csub">${esc([x.year,{album:'Album',single:x.type==='ep'?'EP':'Single',compile:'Compilation'}[releaseKind(x)]].filter(Boolean).join(' • '))}</div></a>`;
function discographyShelf(a,albums){
  const list=uniqueReleases(albums);if(!list.length)return '';
  const kinds=RELEASE_KINDS.filter(([k])=>k==='all'||list.some(x=>releaseKind(x)===k));
  return `<section class="discography" data-kind="all"><div class="sec-head"><h2>Discography</h2>${a.id?`<a class="link" href="#/artist/${a.id}/discography">Show all</a>`:''}</div><div class="chips disco-chips">${kinds.map(([k,label],i)=>`<button class="chip${i?'':' on'}" data-act="disco-kind" data-kind="${k}">${label}</button>`).join('')}</div><div class="shelf">${list.slice(0,40).map(releaseCard).join('')}</div></section>`;
}
// Spotify's own data on top of the Deezer page: Spotify photo, monthly listeners, Spotify's popular songs first,
// releases Deezer is missing, Spotify's related artists, bio and the artist's playlists.
async function enrichArtist(d){
  const a=d.artist,page=()=>document.querySelector(`.artist-page[data-artist="${CSS.escape(String(a.id))}"]`);
  spArtists.learnFromAccount(store.getSpotifyAccount());
  const spId=await spArtists.spotifyIdFor(a);if(!spId||!page())return;
  let sp;try{sp=await spArtists.spotifyArtist(spId);}catch{return;}
  const root=page();if(!root)return;
  root.dataset.spotify=spId;activeArtist={...activeArtist,spotifyId:spId};
  if(sp.picture){const im=root.querySelector('.artist-hero img');if(im)im.src=safeImage(sp.header||sp.picture);}
  if(sp.verified)root.querySelector('.artist-hero h1')?.insertAdjacentHTML('beforebegin','<div class="verified">'+(I.check||'')+'Verified Artist</div>');
  if(sp.monthlyListeners)root.querySelectorAll('.spotify-counter[data-counter="artist"]').forEach(n=>{n.textContent=sp.monthlyListeners.toLocaleString()+' monthly listeners';n.dataset.spotifyArtistId=spId;});
  // Popular: Spotify's order, then Deezer's to fill ten. Play counts come from Spotify.
  const seen=new Set(),popular=[];
  for(const t of sp.top){const k=spArtists.fold(t.title);if(seen.has(k))continue;seen.add(k);const dz=d.top.find(x=>spArtists.fold(x.title)===k);popular.push({...(dz||{}),id:dz?.id||'spotify:'+t.spotifyId,spotifyId:t.spotifyId,title:dz?.title||t.title,searchTitle:t.title,artist:t.artist||a.name,artistIds:t.artistIds,artistId:dz?.artistId||a.id,cover:dz?.cover||t.cover,coverXl:dz?.coverXl||t.cover,duration:dz?.duration||t.duration,explicit:t.explicit});}
  for(const t of d.top){if(popular.length>=10)break;const k=spArtists.fold(t.title);if(!seen.has(k)){seen.add(k);popular.push(t);}}
  const pop=root.querySelector('.artist-popular');
  if(pop&&popular.length){const k=reg(visibleTracks(popular,store.getSettings()));pop.innerHTML=`<h2>Popular</h2>${trackRows(listOf(k).tracks.slice(0,10),k,{numbered:true})}${popular.length>5?'<button class="see-more" data-act="expand-section">See more</button>':''}`;root.querySelectorAll('[data-act=play-all],[data-act=shuffle-all]').forEach(b=>b.dataset.key=k);
    const plays=new Map(sp.top.map(t=>[t.spotifyId,t.plays]));pop.querySelectorAll('.tplays[data-spotify-id]').forEach(n=>{const v=plays.get(n.dataset.spotifyId);n.removeAttribute('data-counter');n.textContent=v?v.toLocaleString():'';});}
  // Discography: every Deezer release, plus Spotify releases Deezer doesn't have; Spotify's popular ones first.
  const dz=uniqueReleases(d.albums),byTitle=new Map(dz.map(x=>[spArtists.fold(x.title),x]));
  const spRel=[...sp.popular,...sp.albums,...sp.singles,...sp.compilations].map(r=>({id:r.id,title:r.title,cover:r.cover,year:String(r.year||''),type:r.type==='compilation'?'compile':r.type,spotify:true}));
  const ordered=[],used=new Set();
  for(const r of spRel){const m=byTitle.get(spArtists.fold(r.title));const x=m||r;const key=(m?'d':'s')+x.id;if(used.has(key))continue;used.add(key);ordered.push(x);}
  for(const x of dz){if(!used.has('d'+x.id)){used.add('d'+x.id);ordered.push(x);}}
  const disco=root.querySelector('.discography');
  if(disco){const fresh=document.createElement('div');fresh.innerHTML=discographyShelf(a,ordered);disco.replaceWith(fresh.firstElementChild||fresh);}
  if(sp.related.length){const rel=root.querySelector('.artist-related');if(rel)rel.innerHTML=shelf('Fans also like',sp.related.map(r=>`<a class="card round" href="#/sartist/${r.id}">${img(r.picture)}<div class="ctitle">${esc(r.name)}</div><div class="csub">Artist</div></a>`));}
  const extra=root.querySelector('.artist-extra');
  if(extra)extra.innerHTML=shelf('Appears on',sp.appearsOn.map(r=>`<a class="card" href="#/spotify/album/${r.id}">${img(r.cover)}<div class="ctitle">${esc(r.title)}</div><div class="csub">${esc(String(r.year||''))}</div></a>`))+shelf(`Featuring ${a.name}`,sp.playlists.map(p=>`<a class="card" href="#/linked/${p.id}">${img(p.cover)}<div class="ctitle">${esc(p.title)}</div><div class="csub">${esc(p.by||'Spotify')}</div></a>`));
  const about=root.querySelector('.artist-about .about-card');
  if(about&&(sp.bio||sp.monthlyListeners)){about.querySelector('div').innerHTML=`<b>${sp.monthlyListeners.toLocaleString()} monthly listeners</b>${sp.worldRank?`<span>#${sp.worldRank} in the world</span>`:''}<span>${esc(sp.bio||'')}</span>`;if(sp.picture)about.style.setProperty('--about',`url('${safeImage(sp.picture).replace(/'/g,'')}')`);}
}
// An artist from Spotify (a playlist, a related artist): open their Spot+ page, matched by name on Deezer.
async function viewSpotifyArtist(spId){
  const sp=await spArtists.spotifyArtist(spId);
  const found=await api.searchArtists(sp.name,8).catch(()=>[]);
  const same=found.filter(x=>spArtists.fold(x.name)===spArtists.fold(sp.name)).sort((x,y)=>(y.fans||0)-(x.fans||0))[0];
  if(same){spArtists.learn(sp.name,spId,same.id);setTimeout(()=>location.replace('#/artist/'+same.id),0);return loadingHtml;}
  const tracks=sp.top.map(t=>({id:'spotify:'+t.spotifyId,spotifyId:t.spotifyId,title:t.title,searchTitle:t.title,artist:t.artist||sp.name,artistIds:t.artistIds,cover:t.cover,coverXl:t.cover,duration:t.duration,explicit:t.explicit}));
  const k=reg(visibleTracks(tracks,store.getSettings()));
  return `<div class="artist-page"><header class="artist-hero"><img src="${esc(safeImage(sp.header||sp.picture))}" alt=""><div class="artist-hero-fade"></div><h1>${esc(sp.name)}</h1></header><p class="artist-listeners">${sp.monthlyListeners.toLocaleString()} monthly listeners</p>${actions(k)}<section class="artist-popular"><h2>Popular</h2>${trackRows(listOf(k).tracks,k,{numbered:true})}</section>${discographyShelf({id:''},[...sp.popular,...sp.albums,...sp.singles].map(r=>({...r,year:String(r.year||''),spotify:true})))}${shelf('Fans also like',sp.related.map(r=>`<a class="card round" href="#/sartist/${r.id}">${img(r.picture)}<div class="ctitle">${esc(r.name)}</div><div class="csub">Artist</div></a>`))}</div>`;
}
async function viewDiscography(id){
  const d=await api.artist(id);const list=uniqueReleases(d.albums);
  const kinds=RELEASE_KINDS.filter(([k])=>k==='all'||list.some(x=>releaseKind(x)===k));
  return `<div class="discography-page discography" data-kind="all"><a class="link" href="#/artist/${id}">← ${esc(d.artist.name)}</a><h1>Discography</h1><p class="muted">${plural(list.length,'release')}</p><div class="chips disco-chips">${kinds.map(([k,label],i)=>`<button class="chip${i?'':' on'}" data-act="disco-kind" data-kind="${k}">${k==='all'?'All':label}</button>`).join('')}</div><div class="grid">${list.map(releaseCard).join('')}</div></div>`;
}
/** Opens the song's artist page; songs from Spotify or YouTube carry only a name, so it's looked up by name. */
async function openArtistOf(t) {
  if (t.artistId && /^\d+$/.test(String(t.artistId))) { go(`#/artist/${t.artistId}`); return; }
  if (Array.isArray(t.artistIds) && /^[A-Za-z0-9]{22}$/.test(t.artistIds[0] || '')) { go(`#/sartist/${t.artistIds[0]}`); return; }
  const name = String(t.artist || '').split(/,|\s+(?:feat\.?|ft\.?|x|&)\s+/i)[0].trim();
  if (!name) return;
  try {
    const found = await api.searchArtists(name, 5);
    const pick = found.find((a) => a.name.toLowerCase() === name.toLowerCase()) || found[0];
    if (pick) go(`#/artist/${pick.id}`); else toast(`Couldn’t find ${name}’s page`);
  } catch { toast(`Couldn’t find ${name}’s page`); }
}
// Playlist search: Spotify collections that match, then a deep Deezer search, and always a playlist Spot+ builds.
const buildCard=q=>`<a class="card build-card" href="#/build/${encodeURIComponent(q)}"><div class="ph-cover grad">${I.shuffle}</div><div class="ctitle">${esc(q)}</div><div class="csub">Built by Spot+ for you</div></a>`;
function matchingCollections(q){const w=String(q||'').toLowerCase().split(/\s+/).filter(x=>x.length>1);if(!w.length)return [];return spotify.collections.filter(c=>{const t=`${c.title} ${c.category||''} ${c.artist||''}`.toLowerCase();return w.every(x=>t.includes(x));}).slice(0,12);}
// A filter chip shows everything of that kind, not just the few on the All tab: up to 100 songs, or a grid of
// artists or albums, best matches first.
async function deepSearch(kind){
  const q=decodeURIComponent((location.hash.split('#/search/')[1]||'')).trim(),results=$('#results');
  if(!q||!results||results.dataset['deep'+kind]===q)return;
  results.dataset['deep'+kind]=q;
  const my=searchTok;
  let list=await api.searchKind(q,kind).catch(()=>null);
  if(!list||my!==searchTok)return;
  const ranked=rankSearch({tracks:kind==='songs'?visibleTracks(list,store.getSettings()):[],artists:kind==='artists'?list:[],albums:kind==='albums'?list:[],playlists:[]},q,knownForSearch());
  if(kind==='songs'){
    const k=reg(ranked.tracks),html=`<h2>Songs</h2>${trackRows(ranked.tracks,k)}`;
    let sec=results.querySelector('[data-search-section="songs-full"]')||results.querySelector('[data-search-section="songs"]');
    if(!sec){results.insertAdjacentHTML('beforeend','<section data-search-section="songs-full"></section>');sec=results.querySelector('[data-search-section="songs-full"]');}
    sec.innerHTML=html;sec.hidden=false;hydrateStatistics(sec);
  }else{
    const sec=results.querySelector(`[data-search-section="${kind}"]`);
    if(sec){sec.innerHTML=`<section><h2>${kind==='artists'?'Artists':'Albums'}</h2><div class="grid">${(kind==='artists'?ranked.artists.map(artistCard):ranked.albums.map(albumCard)).join('')}</div></section>`;spArtists.fillPhotos(sec);}
  }
}
async function deepPlaylists(box){
  if(!box||box.dataset.deep)return;box.dataset.deep='1';const q=box.dataset.q||'';
  const mine=store.getPlaylists().filter(p=>p.name.toLowerCase().includes(q.toLowerCase()));
  box.innerHTML=`<section><h2>Playlists</h2>${loadingHtml}</section>`;
  let found=await api.searchPlaylistsDeep(q).catch(()=>[]);
  // No playlist has every word in its title: show the closest ones (fewer words), like Spotify does.
  for(const form of api.looserQueries(q).slice(1)){if(found.length>=12)break;const more=await api.searchPlaylistsDeep(form,30).catch(()=>[]);for(const p of more)if(!found.some(x=>x.id===p.id))found.push(p);}
  const cards=[buildCard(q),...mine.map(p=>`<a class="card" href="#/my/${p.id}">${store.getPlaylistCover(p.id)?img(store.getPlaylistCover(p.id)):mosaic(p.tracks)}<div class="ctitle">${esc(p.name)}</div><div class="csub">Your playlist</div></a>`),...matchingCollections(q).map(spotifyCard),...found.map(playlistCard)];
  box.innerHTML=`<section><h2>Playlists</h2>${found.length?'':`<p class="muted">No playlists called “${esc(q)}” yet. Spot+ can build one for you.</p>`}<div class="grid">${cards.join('')}</div></section>`;
}
async function viewBuild(q){
  q=decodeURIComponent(q);const r=await api.buildPlaylist(q);const tracks=visibleTracks(r.tracks,store.getSettings());
  if(!tracks.length)return emptyState(`Nothing for “${q}” yet`,'Try other words: a mood, a genre, an artist or an era.','Search','#/search');
  const key=reg(tracks,{name:q});
  return header({coverHtml:mosaic(tracks),kicker:'Built by Spot+',title:q,sub:`${plural(tracks.length,'song')}${r.from.length?' · from '+r.from.slice(0,2).map(p=>esc(p.title)).join(', ')+' and a song search':''}`})+actions(key,`<button class="btn act-round" data-act="save-list" data-key="${key}" aria-label="Save as playlist">${I.plus}<span>Save as playlist</span></button>`)+trackRows(tracks,key);
}
async function viewAlbum(id) {
  const { album: a, tracks } = await api.album(id);
  activeAlbum=a;
  const allowed=visibleTracks(tracks,store.getSettings());
  const k = reg(allowed, { name: a.title });
  return header({ cover: a.coverXl || a.cover, kicker: a.type || 'Album', title: a.title,
      sub: `<a href="#/artist/${a.artistId}">${esc(a.artist)}</a> · ${esc(a.year)} · ${plural(tracks.length, 'song')}, ${total(tracks)}` })
    + actions(k, `<button class="btn save-album act-round" data-act="save-album" aria-pressed="${store.hasAlbum(id)}" aria-label="${store.hasAlbum(id)?'Saved to your library':'Save album'}">${store.hasAlbum(id)?I.check:I.plus}<span>${store.hasAlbum(id)?'Saved':'Save album'}</span></button><button class="icon" data-act="save-list" data-key="${k}" aria-label="Copy album to a playlist">${I.more}</button>
      ${dlButton(k)}`)
    + trackRows(allowed, k, { numbered: true });
}

async function viewPlaylist(id) {
  const { playlist: p, tracks } = await api.playlist(id);
  const k = reg(tracks, { name: p.title, kind: 'deezer', id, cover: p.coverXl || p.cover, subtitle: `${p.by ? p.by + ' · ' : ''}${plural(tracks.length, 'song')}` });
  return header({ cover: p.coverXl || p.cover, kicker: 'Playlist', title: p.title,
      sub: `${p.by ? esc(p.by) + ' · ' : ''}${plural(tracks.length, 'song')}, ${total(tracks)}` })
    + (p.description ? `<p class="muted desc">${esc(p.description)}</p>` : '')
    + actions(k, `<button class="btn" data-act="save-list" data-key="${k}">${I.plus}<span>Save</span></button>
      ${dlButton(k)}<button class="btn icon-only" data-act="playlist-menu" data-kind="deezer" data-id="${esc(id)}" data-key="${k}" aria-label="More options for ${esc(p.title)}">${I.more}</button>`)
    + trackRows(tracks, k);
}

function viewLibrary() {
  return `<div class="lib-list-header"><h1>Your Library</h1><button class="icon" data-act="create-menu" aria-label="Create playlist or import">${I.plus}</button></div><div class="view-toolbar chips">${libraryFilters()}</div><div class="list-tools"><input id="pageLibraryQ" type="search" aria-label="Search library" placeholder="Search your library"><button class="link" data-act="library-sort">${store.getSettings().librarySort==='name'?'Alphabetical':store.getSettings().librarySort==='type'?'Type':'Recently added'} ${I.sort}</button></div><div id="pageLibraryItems" class="library-list">${renderLibraryItems()}</div>`;
}

function viewFolder(id){
  const folder=store.getFolder(id);
  if(!folder)return emptyState('Folder not found','Your playlists are still in Your Library.','Back to library','#/library');
  return `<a class="link folder-back" href="#/library">${I.prev}Your Library</a><div class="folder-heading"><div class="ph-cover">${I.folder}</div><div><div class="kicker">Folder · On this device</div><h1>${esc(folder.name)}</h1></div></div><p class="settings-note">Organize your Spot+ library. Spotify playlists stay unchanged on Spotify.</p><div class="folder-actions"><button class="btn white" data-act="folder-add" data-id="${id}">${I.plus}Add playlists</button><button class="btn" data-act="new-playlist">New playlist</button><button class="icon" data-act="library-menu" data-id="${id}" aria-label="Folder options for ${esc(folder.name)}">${I.more}</button></div><div class="list-tools"><input id="folderQ" type="search" placeholder="Search this folder" aria-label="Search this folder"></div><div id="folderItems" class="library-list" data-folder-id="${id}">${renderLibraryItems({folderId:id,query:''})}</div>`;
}

function viewLiked() {
  const likes = store.getLikes();
  const k = reg(likes);
  return header({ coverHtml: `<div class="ph-cover grad big">${I.heartFill}</div>`, kicker: 'Playlist', title: 'Liked Songs', sub: `${plural(likes.length, 'song')}${likes.length ? ', ' + total(likes) : ''}` })
    + (likes.length ? actions(k, dlButton(k,'liked')) : '')
    + (likes.length?trackRows(likes,k):emptyState('Songs you like will appear here','Save a song using its options menu. You can find it here whenever you want to listen.', 'Search music', '#/search'));
}

function viewMy(id) {
  const p = store.getPlaylist(id);
  if (!p) return '<div class="empty"><h2>Playlist not found</h2><a class="btn" href="#/library">Back to library</a></div>';
  const k = reg(p.tracks, { playlistId: p.id, name: p.name });
  const own = store.getPlaylistCover(p.id);
  return header({ cover: own, coverHtml: own ? '' : mosaic(p.tracks), kicker: 'Your playlist', title: p.name, sub: `${plural(p.tracks.length, 'song')}${p.tracks.length&&p.tracks.every(t=>t.duration>0) ? ', ' + total(p.tracks) : ''}` })
    + actions(k, `${dlButton(k,'pl:'+p.id)}<button class="btn icon-only${p.collab?' collab-on':''}" data-act="share-pl" data-id="${p.id}" aria-label="${p.collab?'Shared playlist: invite more people':'Edit together with friends'}">${I.share||I.plus}</button>
      <button class="btn icon-only" data-act="folder-move" data-id="${p.id}" aria-label="Move to folder">${I.folder}</button>
      <button class="btn icon-only" data-act="cover-pl" data-id="${p.id}" aria-label="${own?'Change or remove cover photo':'Add a cover photo'}">${I.image}</button>
      <button class="btn icon-only" data-act="rename-pl" data-id="${p.id}" aria-label="Rename">${I.edit}</button>
      <button class="btn icon-only" data-act="delete-pl" data-id="${p.id}" aria-label="Delete">${I.trash}</button>
      <button class="btn" data-act="pl-health" data-id="${p.id}">Check</button>
      <button class="btn icon-only" data-act="playlist-menu" data-kind="my" data-id="${p.id}" data-key="${k}" aria-label="More options for ${esc(p.name)}">${I.more}</button>`)
    + (p.tracks.length ? trackRows(p.tracks, k) : '<p class="muted pad">Empty for now. Use ⋯ on any song → “Add to playlist”.</p>');
}

function viewDownloads() {
  const dls = store.getDownloads();
  const k = reg(dls, { downloads: true });
  const lists = renderLibraryItems({ filter: 'downloaded', flat: true, query: '', skip: 'downloads' });
  return header({ coverHtml: `<div class="ph-cover grad2 big">${I.download}</div>`, kicker: 'Folder · Offline', title: 'Downloaded music', sub: `${plural(dls.length, 'song')} saved on this device` })
    + `<div class="pad dl-all-lib"><button class="btn white" data-act="download-library">${I.download}<span>Download my whole library</span></button></div>`
    + (dls.length ? actions(k) : '')
    + (dls.length ? `<p class="muted pad dl-storage" id="dlStorage" aria-live="polite"></p>` : '')
    + (lists.includes('library-item') ? `<section class="dl-folder"><h2>Downloaded playlists</h2><div class="library-list">${lists}</div></section>` : '')
    + (dls.length ? `${lists ? '<h2 class="dl-all-head">All downloaded songs</h2>' : ''}${trackRows(dls, k)}` : '<p class="muted pad">Tap the download button on Liked Songs or any playlist, like on Spotify, to keep it on this device. New songs you add download by themselves.</p>');
}
// How much room downloads take, and whether the phone has promised to keep them (Safari can clear site data
// of web apps that aren't installed after a week unused).
// Opening a playlist or album: after a short look, find the first song's audio so the big Play button starts like a
// skip instead of a cold start. One song per page, only when the page stays open, never on data saver.
let listPrewarmTimer = 0;
function scheduleListPrewarm(view) {
  clearTimeout(listPrewarmTimer);
  // A list page's Play button, or on search results the top song (the one people tap most).
  const btn = view.querySelector('[data-act="play-all"]') || (location.hash.startsWith('#/search/') ? view.querySelector('[data-act="track-play"][data-key]') : null);
  if (!btn || store.getSettings().preloadNext === false || navigator.connection?.saveData || isFeatureRestricted('preload')) return;
  const here = location.hash;
  // Pull any already-saved openings on this page into hot RAM immediately (local IndexedDB only, zero network).
  try { promoteIntros(visibleTracks(listOf(btn.dataset.key)?.tracks || [], store.getSettings()).slice(0, 12)); } catch { /* ignore */ }
  listPrewarmTimer = setTimeout(() => {
    if (location.hash !== here || !btn.isConnected) return;
    const tracks = listOf(btn.dataset.key)?.tracks || [];
    const first = btn.dataset.act === 'track-play' ? tracks[+btn.dataset.i || 0] : visibleTracks(tracks, store.getSettings())[0];
    if (first && !first.local && !store.isDownloaded(first.id) && player.current()?.id !== first.id) api.prewarm(first);
    // Spot+ 4.0: save the openings of the first songs on this list so a tap starts at once (iPhone).
    if (btn.dataset.act === 'play-all') warmIntros(visibleTracks(tracks, store.getSettings()), {front: true, limit: 8});
  }, 650);
}
async function fillDownloadStorage() {
  const el = $('#dlStorage'); if (!el) return;
  try {
    const [est, kept] = await Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]);
    if (!est) return;
    const mb = (n) => n >= 1073741824 ? `${(n / 1073741824).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1048576))} MB`;
    el.textContent = `Using ${mb(est.usage || 0)} of about ${mb(est.quota || 0)} available.${kept ? ' Your phone will keep these.' : isStandalone() ? '' : ' Add Spot+ to your Home Screen so Safari doesn’t clear them.'}`;
  } catch { /* not supported */ }
}

let installEvt = null;
async function viewSettings() {
  const s = store.getSettings();
  const spotifyAccount = store.getSpotifyAccount();
  const conn = player.connectivity.getSnapshot();
  const sp = player.spotifyPlayback.getStatusSnapshot();
  let storage = '';
  try { const e = await navigator.storage?.estimate?.(); if (e) storage = ` · ${(e.usage / 1048576).toFixed(0)} MB used`; } catch {}
  const sel = (k, opts) => `<select data-setting="${k}">${opts.map(([v, l]) => `<option value="${v}"${s[k] === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const toggle = (key, label, detail = '') => `<label class="field"><span>${label}<small>${detail}</small></span><input type="checkbox" role="switch" data-setting="${key}" ${s[key] ? 'checked' : ''}></label>`;
  const capLine = sp.capabilities
    ? (sp.capabilities.sdkSupported
        ? `Browser SDK: Supported (${sp.capabilities.supportedKeySystems.join(', ') || 'EME'})`
        : `Browser SDK: Unsupported (${sp.capabilities.sdkCaveat || 'No EME'})`)
    : 'Checking browser EME & Web Playback SDK capabilities…';
  const wirelessActionLabel = conn.airPlay.supported
    ? (conn.airPlay.active ? 'AirPlay connected · Change speaker' : 'Choose AirPlay speaker')
    : conn.remotePlayback.supported
      ? (conn.remotePlayback.state === 'connected' ? 'Wireless speaker connected · Change' : 'Choose wireless speaker')
      : '';

  const CHEV = '<svg class="set-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // One Spotify-style row: a link (href) or an action button (act), with an optional one-line detail.
  const row = (label, {href = '', act = '', detail = '', extra = ''} = {}) => href
    ? `<a class="set-row" href="${href}"${extra}><span>${label}${detail ? `<small>${detail}</small>` : ''}</span>${CHEV}</a>`
    : `<button type="button" class="set-row" data-act="${act}"${extra}><span>${label}${detail ? `<small>${detail}</small>` : ''}</span>${CHEV}</button>`;
  const short = (key, label, detail = '') => toggle(key, label, detail);
  const dlCount = store.getDownloads().length;
  const notifyNote = notify.permission() === 'unsupported' ? '<p class="set-note">Add Spot+ to your Home Screen to get notifications.</p>'
    : notify.permission() === 'granted' ? ''
    : notify.permission() === 'denied' ? '<p class="set-note">Notifications are blocked. Allow them in your phone settings.</p>'
    : '<button class="btn primary small set-inline-btn" data-act="notify-enable">Turn on notifications</button>';

  return `<div class="settings-page settings-v2">
  <h1 class="settings-top">Settings</h1>
  <section class="set-group" data-settings-find>
    <label class="field"><span>Find a setting<small>Filters this page.</small></span><input id="settingsQ" type="search" placeholder="Quality, downloads, journey" aria-label="Find a setting"></label>
  </section>

  <section class="set-group set-profile">
    <button type="button" class="avatar" data-act="profile-photo-change" aria-label="Change profile photo">${esc((profileName()[0] || 'S').toUpperCase())}</button>
    <div class="set-profile-main">
      <input class="set-name" maxlength="60" data-setting="displayName" value="${esc(s.displayName && s.displayName !== 'Your library' ? s.displayName : '')}" aria-label="Display name" placeholder="${esc(profileName())}">
      <a class="set-profile-link" href="#/profile">View profile</a>
    </div>
  </section>

  <section class="set-group"><h2>Playback</h2>
    ${short('preloadNext', 'Prepare the next song', 'Next song starts instantly. Off on data saver.')}
    ${short('gapless', 'Gapless playback', 'Songs flow into each other with no pause, even with the screen off. Turn off if songs stop between tracks.')}
    ${short('keepFavorites', 'Keep favorites on this device', 'Your 30 most-played songs download by themselves (not on mobile data), so they start instantly and play offline.')}
    ${short('downloadLiked', 'Download liked songs', 'Your liked songs download by themselves, newest first, so they play offline and start instantly. Skipped on data saver. iPhone can’t tell Wi-Fi from mobile data, so this uses data while Spot+ is open.')}
    ${s.downloadLiked ? `<label class="field"><span>Space for liked songs<small>About 200 songs per GB.</small></span>${sel('likedCap', [['500', '500 MB'], ['1000', '1 GB'], ['2500', '2.5 GB'], ['5000', '5 GB']])}</label>` : ''}
    <label class="field"><span>Crossfade<small>${player.crossfadeSupported ? 'Blend songs into each other.' : 'Not supported in this browser.'}</small></span>${sel('automix', [['0', 'Off'], ['3', '3 s'], ['6', '6 s'], ['9', '9 s'], ['12', '12 s']])}</label>
    ${short('smartRadio', 'Smart Radio', 'Keep playing similar songs when your queue ends.')}
    ${short('showExplicit', 'Allow explicit content')}
    <label class="field"><span>Streaming quality<small>These are lossy streams. Highest available is the best file the source has, not a lossless master. Automatic uses that same file.</small></span>${sel('quality', QUALITY_MODES.map((m) => [m.id, m.label]))}</label>
    <label class="field"><span>Pure Audio<small>Bypasses the equalizer, headphone correction, and sound effects. Your settings stay saved. The phone can still change the sound.</small></span><input type="checkbox" role="switch" id="pureAudio" ${dsp.getDSP().pureAudio ? 'checked' : ''}></label>
    ${row('Save sound setup', {act: 'audio-export', detail: 'A file of the equalizer and effects'})}
    ${row('Open sound setup', {act: 'audio-import'})}
    ${row('Listening profiles', {href: '#/profiles', detail: 'Everyday, Pure Audio, night, podcast'})}
    ${row('Journey', {href: '#/journey', detail: 'A session from songs on this device'})}
    ${row('Time capsule', {href: '#/capsule', detail: 'A year from your listening history'})}
    ${row('Home layout', {href: '#/home-layout', detail: 'Show, hide, and reorder Home'})}
    <input id="audioPackFile" type="file" accept="application/json,.json" hidden>
    ${row('Equalizer &amp; sound', {act: 'np-fx'})}
    ${row('Sleep timer', {act: 'sleep-timer'})}
  </section>

  <section class="set-group"><h2>Appearance</h2>
    ${themeModeSwitch(s)}
    <label class="field"><span>Interface style</span><select data-setting="uiStyle">${uiEngine.layoutStyles().map((st) => `<option value="${st.id}"${uiEngine.layoutId(s.uiStyle)===st.id?' selected':''}>${esc(st.name)}</option>`).join('')}</select></label>
    ${row('Themes', {href: '#/themes'})}
    ${row('Background', {href: '#/backgrounds'})}
    <label class="field"><span>Text size</span>${sel('textSize', [['normal', 'Default'], ['large', 'Larger']])}</label>
  </section>

  <section class="set-group"><h2>Spot+ account</h2>
    ${account.signedIn() ? row('@' + esc(account.accountState().username), {href: '#/account', detail: 'Signed in · your library, settings and history sync'}) : row('Sign in or create an account', {href: '#/account', detail: 'Everything on every device. Just an authenticator app, no email or password.'})}
  </section>

  <section class="set-group"><h2>Your music</h2>
    ${row(spotifyAccount || cachedLinks() ? 'Spotify account' : 'Connect Spotify', {href: '#/spotify-account', detail: spotifyAccount || cachedLinks() ? 'Your playlists, likes and stats' : 'Bring your playlists and likes'})}
    ${row('Downloaded music', {href: '#/downloads', detail: `${plural(dlCount, 'song')}${storage}`})}
    ${row('Add local audio files', {act: 'import-local'})}
    ${isIOS(navigator.userAgent,navigator.platform,navigator.maxTouchPoints)?`<div class="set-pair"><span>Lock-screen player<small>If tapping it opens a different web app.</small></span><div class="set-pair-btns"><button class="btn small" data-act="lockscreen-fix">Fix</button></div></div>`:''}<div class="set-pair"><span>Backup<small>Library, playlists, themes and settings.</small></span><div class="set-pair-btns"><button class="btn small" data-act="export">Export</button><label class="btn small">Import<input type="file" id="importFile" accept="application/json,.json" hidden></label></div></div>
  </section>

  <section class="set-group"><h2>Devices</h2>
    ${wirelessActionLabel ? row(esc(wirelessActionLabel), {act: 'wireless-output'}) : ''}
    ${row(libsync.syncState() ? 'Synced devices' : 'Sync another device', {act: 'link-devices'})}
    ${row(jam.active ? 'Open your Jam' : 'Start a Jam', {href: '#/jam', detail: 'Listen together in real time.'})}
  </section>

  <section class="set-group"><h2>Notifications</h2>
    ${notifyNote}
    ${short('notifyReleases', 'New releases', 'From artists you follow.')}
    ${short('notifyStats', 'Weekly recap', 'Sunday evening.')}
    ${short('notifyUpdates', 'App updates')}
  </section>

  <section class="set-group"><h2>DJ</h2>
    ${short('djVoice', 'DJ voice', 'The DJ talks between songs.')}
    ${row('Open DJ', {href: '#/dj'})}
  </section>

  <section class="set-group"><h2>About</h2>
    <div class="set-pair"><span>Spot+ ${esc(APP_VERSION)}<small>${isStandalone() ? 'Installed on this device' : 'Running in the browser'}</small></span><div class="set-pair-btns">${isStandalone() ? '' : '<button class="btn small" data-act="open-landing">Install</button>'}<button class="btn small primary" data-act="check-update">Check for updates</button></div></div>
    ${row('Spot+ Doctor', {href: '#/doctor', detail: 'What this browser can play, and a report you can copy'})}
    ${row('What’s new', {act: 'changelog'})}
    ${row('Playback check', {href: '#/playback-check', detail: pcheck.isRunning() ? 'Running now. Tap to see how it’s going.' : 'Lock your phone and listen; Spot+ scores every start, gap and stall.'})}
    ${row('Copy playback report', {act: 'playback-report', detail: 'A song stopped or started slowly? Copy this and send it to the developer.'})}
    ${row(rating.myRating() ? `You rated ${'★'.repeat(rating.myRating())}` : 'Rate Spot+', {act: 'rate'})}
    ${row('Share Spot+', {act: 'share-spotplus'})}
    <a class="set-row" href="${esc(devCache?.invite || 'https://discord.gg/DbhTQD7jW')}" target="_blank" rel="noopener"><span>Discord community<small id="devCredits">${devCache?.members ? `${live.formatCount(devCache.members)} members · ` : ''}Bugs, ideas, music talk</small></span>${CHEV}</a>
    <a class="set-row" href="https://github.com/coye2/spot-plus" target="_blank" rel="noopener"><span>GitHub</span>${CHEV}</a>
    <div class="community set-live" data-live-box hidden><div><b data-live="listening">0</b><span>listening now</span></div><div><b data-live="installs">0</b><span>installs</span></div><div><span data-live="rating-stars">${rating.starsHtml(0)}</span><b data-live="rating">–</b><span data-live="rating-count">rating</span></div></div>
  </section>

  <details class="set-group set-advanced"><summary><h2>Advanced</h2><small>Audio source, mixing, Spotify developer playback, custom servers</small></summary>
    <label class="field"><span>Audio source<small>Automatic tries the Spot+ Relay first, then other full-song sources.</small></span>${((cur) => `<select data-setting="source">${[['ytrelay', 'Spot+ Relay'], ['auto', 'Automatic'], ['spotify', 'Spotify — Official Playback'], ...(api.soundcloudAvailable() || cur === 'soundcloud' ? [['soundcloud', 'SoundCloud']] : []), ['hifi', 'HiFi / Monochrome'], ['jiosaavn', 'JioSaavn'], ['audius', 'Audius']].map(([v, l]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)(s.source)}</label>
    <label class="field"><span>Mix style</span>${sel('mixStyle', [['smart', 'Smart Mix'], ['blend', 'DJ Blend'], ['fade', 'Smooth Fade']])}</label>
    <label class="field"><span>Transition curve</span>${sel('mixCurve', [['equal-power', 'Equal Power'], ['smooth-s', 'Smooth S-Curve'], ['linear', 'Linear']])}</label>
    <label class="field"><span>Spacing</span>${sel('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']])}</label>
    <label class="field"><span>Motion</span>${sel('motion', [['system', 'Follow system'], ['reduced', 'Reduced']])}</label>
    <div class="set-sub">Spotify official playback (Premium, developer)</div>
    <div class="spotify-official-box" id="spotifyOfficialBox">
      <div class="spotify-official-head"><b>Status</b><span class="connect-state${sp.status === 'ready' || sp.status === 'playing' ? ' active' : ''}" data-spotify-status="${esc(sp.status)}">${esc(sp.label)}</span></div>
      <p class="settings-note">${esc(sp.detail || capLine)}</p>
      ${sp.profile ? `<p class="settings-note">Account: <b>${esc(sp.profile.displayName)}</b> · ${esc(sp.profile.isPremium ? 'Premium' : sp.profile.product || 'Free')}${sp.deviceName ? ` · ${esc(sp.deviceName)}` : ''}</p>` : ''}
      <label class="field"><span>Spotify App Client ID<small>From developer.spotify.com (PKCE, no secret).</small></span><input maxlength="64" data-setting="spotifyClientId" value="${esc(s.spotifyClientId || '')}" placeholder="32-character Client ID"></label>
      <div class="settings-note spotify-redirect-note">Redirect URI: <code>${esc(sp.redirectUri)}</code></div>
      <div class="row-btns">
        <button type="button" class="btn small primary" data-act="spotify-pkce-connect">${sp.profile ? 'Reconnect' : 'Connect'}</button>
        ${sp.profile || sp.status === 'auth-expired' ? '<button type="button" class="btn small" data-act="spotify-pkce-disconnect">Disconnect</button>' : ''}
        <button type="button" class="btn small" data-act="spotify-copy-redirect">Copy Redirect URI</button>
      </div>
    </div>
    <div class="set-sub">Custom servers</div>
    <label class="field col"><span>Spotify control-plane relay URL</span><input data-setting="spotifyRelayUrl" value="${esc(s.spotifyRelayUrl || '')}" placeholder="https://spot-plus-spotify-relay.workers.dev"></label>
    <label class="field col"><span>HiFi / lossless servers <small>(one per line)</small></span><textarea data-setting="customHifi" rows="2" placeholder="https://hifi-api.example.com">${esc(s.customHifi)}</textarea></label>
    <label class="field col"><span>Piped API servers <small>(one per line)</small></span><textarea data-setting="customPiped" rows="2" placeholder="https://pipedapi.example.com">${esc(s.customPiped)}</textarea></label>
    <label class="field col"><span>Invidious servers <small>(one per line)</small></span><textarea data-setting="customInvidious" rows="2" placeholder="https://invidious.example.com">${esc(s.customInvidious)}</textarea></label>
    <div class="row-btns"><button class="btn small" data-act="test-sources">Test audio servers</button><button class="btn small" data-act="clear-matches">Reset song matches</button><button class="btn small" data-act="clear-downloads">Delete downloads</button><button class="btn small" data-act="dj-live-remove">Remove DJ downloads</button></div>
    <div id="testOut"></div>
    <div class="set-sub">Devices</div>
    <p class="settings-note">Lock screen &amp; Bluetooth: ${esc(conn.mediaSession.supported ? 'active' : 'unavailable')}. ${esc(conn.platform.isIOS ? conn.carPlay.detail : conn.platform.isAndroid ? conn.androidAuto.detail : 'Car Bluetooth and Now Playing work automatically.')}</p>
    <div class="set-sub">Keyboard shortcuts</div>
    <p class="settings-note">Space: play/pause · Alt + →/←: next/previous · Ctrl/⌘ + K: search · Esc: close.</p>
    <div class="set-sub">Support &amp; access</div>
    ${accessSettingsHtml()}
    <p class="settings-note">Full songs play through Spot+ Relay, with Monochrome as the backup. Catalog from Deezer, artist stats from Spotify’s public pages, lyrics from LRCLIB. Your library stays on your device.</p>
  </details>
  </div>`;
}

function viewProfiles() {
  const current = store.getSettings().listeningProfile || '';
  const cards = LISTENING_PROFILES.map((p) => `<button type="button" class="set-row" data-act="apply-profile" data-profile="${p.id}"><span>${esc(p.label)}<small>${current === p.id ? 'In use. ' : ''}${esc(p.detail)}</small></span></button>`).join('');
  return `<div class="settings-page"><h1 class="settings-top">Listening profiles</h1><p class="settings-note">A profile changes when you tap it. It does not change by itself.</p><section class="set-group">${cards}</section></div>`;
}

function viewJourney() {
  const plays = store.getPlays();
  const pool = [];
  const seen = new Set();
  for (const t of [...store.getLikes(), ...store.getRecent(), ...Object.values(plays).map((p) => p.t)]) {
    if (!t?.id || seen.has(String(t.id))) continue;
    seen.add(String(t.id));
    pool.push(t);
  }
  const s = store.getSettings();
  const minutes = [20, 45, 90].includes(Number(s.journeyMinutes)) ? Number(s.journeyMinutes) : 45;
  const familiarity = ['0', '0.5', '1'].includes(String(s.journeyFamiliarity)) ? String(s.journeyFamiliarity) : '1';
  const plan = planJourney({ tracks: pool, plays, minutes, familiarity });
  const k = reg(plan.tracks, { name: 'Journey' });
  const sel = (name, value, opts) => `<select data-setting="${name}">${opts.map(([v, l]) => `<option value="${v}"${String(value) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="settings-page"><h1 class="settings-top">Journey</h1>
    <p class="settings-note">${esc(plan.reason)} Nothing here is a measured mood or tempo.</p>
    <section class="set-group">
      <label class="field"><span>Length</span>${sel('journeyMinutes', minutes, [['20', '20 min'], ['45', '45 min'], ['90', '90 min']])}</label>
      <label class="field"><span>Familiarity<small>Uses play counts saved on this device.</small></span>${sel('journeyFamiliarity', familiarity, [['1', 'More familiar'], ['0.5', 'A mix'], ['0', 'Less familiar']])}</label>
    </section>
    ${plan.tracks.length ? `<div class="row-btns"><button class="btn primary" data-act="play-all" data-key="${k}">Play this journey</button></div>${plan.assumed ? '<p class="settings-note">Some songs have no saved length, so the total is approximate.</p>' : ''}${trackRows(plan.tracks, k)}` : '<p class="muted pad">Play or like a few songs first.</p>'}
  </div>`;
}

async function viewCapsule(year) {
  let records = [];
  try { records = await readHistory(); } catch { records = []; }
  const years = capsuleYears(records);
  const picked = years.includes(Number(year)) ? Number(year) : years[0];
  const cap = picked ? timeCapsule(records, picked) : { tracks: [], entries: 0 };
  const chips = years.map((y) => `<a class="chip${y === picked ? ' on' : ''}" href="#/capsule/${y}">${y}</a>`).join('');
  const rows = cap.tracks.map((t) => `<a class="trow" href="#/search/${encodeURIComponent(`${t.title} ${t.artist}`)}"><div class="tmeta"><div class="ttitle">${esc(t.title)}</div><div class="tsub">${esc(t.artist)} · ${t.plays} ${t.plays === 1 ? 'play' : 'plays'}</div></div></a>`).join('');
  return `<div class="settings-page"><h1 class="settings-top">Time capsule</h1>
    <p class="settings-note">Plays of at least 30 seconds from history on this device. A year with none is left out. Tap a song to search for it. This does not guess which recording you meant.</p>
    <div class="chips">${chips}</div>
    ${picked ? `<p class="settings-note">${cap.entries} plays in ${picked}.</p>${rows || '<p class="muted pad">Nothing long enough in that year.</p>'}` : '<p class="muted pad">No listening history yet. Import it from Rewind, or listen in Spot+.</p>'}
  </div>`;
}

function viewHomeLayout() {
  const layout = normalizeHomeLayout(store.getSettings().homeLayout);
  const hidden = new Set(layout.hidden);
  const rows = layout.order.map((id) => {
    const mod = HOME_MODULES.find((m) => m.id === id);
    return `<div class="set-pair"><span>${esc(mod?.label || id)}${hidden.has(id) ? '<small>Hidden</small>' : ''}</span><div class="set-pair-btns"><button type="button" class="btn small" data-act="home-move" data-id="${id}" data-dir="-1">Up</button><button type="button" class="btn small" data-act="home-move" data-id="${id}" data-dir="1">Down</button><button type="button" class="btn small" data-act="home-hide" data-id="${id}">${hidden.has(id) ? 'Show' : 'Hide'}</button></div></div>`;
  }).join('');
  return `<div class="settings-page"><h1 class="settings-top">Home</h1><p class="settings-note">At least one section stays visible. Playback is not affected.</p><section class="set-group">${rows}<button type="button" class="btn small" data-act="home-reset">Reset</button></section></div>`;
}

async function viewDoctor() {
  const caps = detectAudioCaps();
  let estimate = null;
  try { estimate = await navigator.storage?.estimate?.(); } catch { estimate = null; }
  const report = buildDoctorReport({ version: APP_VERSION, caps, settings: store.getSettings(), dspState: dsp.getDSP(), storage: estimate });
  const yn = (v) => v ? 'Yes' : 'No';
  const formats = Object.entries(caps.formats).map(([name, support]) => `<div class="set-pair"><span>${esc(name)}</span><b>${esc(support)}</b></div>`).join('');
  const mb = estimate ? `${Math.round((estimate.usage || 0) / 1048576)} MB used` : 'Unknown';
  return `<div class="settings-page"><h1 class="settings-top">Spot+ Doctor</h1>
    <p class="settings-note">Spot+ ${esc(APP_VERSION)}. A blank answer means this browser did not say. The speaker and headphone model are not listed, because the browser does not expose them.</p>
    <section class="set-group"><h2>Playback</h2>
      <div class="set-pair"><span>Web Audio</span><b>${yn(caps.webAudio)}</b></div>
      <div class="set-pair"><span>Audio worklet</span><b>${yn(caps.audioWorklet)}</b></div>
      <div class="set-pair"><span>Media Source</span><b>${yn(caps.mediaSource)}</b></div>
      <div class="set-pair"><span>WebCodecs</span><b>${yn(caps.webCodecs)}</b></div>
      <div class="set-pair"><span>Storage</span><b>${esc(mb)}</b></div>
    </section>
    <section class="set-group"><h2>Formats this browser reports</h2>${formats}<p class="settings-note">probably and maybe come from the browser. unknown means it could not be asked.</p></section>
    <button type="button" class="btn" data-act="doctor-export">Copy a report</button>
    <pre class="settings-note" id="doctorReport">${esc(JSON.stringify(report, null, 2))}</pre>
  </div>`;
}

function filterSettings(q) {
  const query = String(q || '').trim().toLowerCase();
  document.querySelectorAll('.settings-page .set-group').forEach((group) => {
    if (group.hasAttribute('data-settings-find')) { group.hidden = false; return; }
    group.hidden = !!query && !group.textContent.toLowerCase().includes(query);
  });
}

/* ---------------- Router ---------------- */

/* ---------------- 6.0: Your week, Taste profile, Blend, About this song ---------------- */
// Songs from history (title + artist only) become playable catalog tracks; six lookups at a time, remembered.
const playableMemo = new Map();
async function playableTracks(list, limit = 6) {
  const out = new Array(list.length).fill(null);
  let next = 0;
  const one = async (t) => {
    const k = `${t.id || ''}|${String(t.artist).toLowerCase()}|${String(t.title).toLowerCase()}`;
    if (!playableMemo.has(k)) playableMemo.set(k, (t.id ? api.trackById(t.id).catch(() => null) : Promise.resolve(null))
      .then((x) => x || api.matchCatalogTrack({ artist: t.artist, title: t.title }).catch(() => null)));
    return playableMemo.get(k);
  };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => { while (next < list.length) { const i = next++; out[i] = await one(list[i]); } }));
  return out.filter(Boolean);
}
async function playFound(list, index, name) {
  toast('Finding your songs…');
  const first = await playableTracks([list[index]]);
  if (!first.length) return toast('That song couldn’t be found in the catalog.');
  player.playList(first, 0, { shuffle: false, intent: 'insta-choose' });
  const rest = await playableTracks([...list.slice(index + 1), ...list.slice(0, index)]);
  for (const t of rest) if (t.id !== first[0].id) player.addToQueue(t);
  if (rest.length) toast(`${name}: ${plural(rest.length + 1, 'song')} queued`);
}


// 6.0.1: history plays often have no cover (imported Spotify history, Last.fm, older Spot+ plays). Covers come
// from your library first, then one catalog lookup per song or artist, remembered on this device.
const ART_KEY = 'spotplus.artcache.v1';
const artFold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function libraryArt() {
  const songs = new Map(), artists = new Map();
  const add = (t) => { if (!t?.cover) return; const k = artFold(t.artist) + '|' + artFold(t.title); if (!songs.has(k)) songs.set(k, t.cover); if (!artists.has(artFold(t.artist))) artists.set(artFold(t.artist), ''); };
  [...store.getRecent(), ...store.getLikes(), ...store.getPlaylists().flatMap((p) => p.tracks || [])].forEach(add);
  for (const a of store.getArtists()) if (a?.picture) artists.set(artFold(a.name), a.picture);
  return { song: (t) => songs.get(artFold(t.artist) + '|' + artFold(t.title)) || '', artist: (name) => artists.get(artFold(name)) || '' };
}
function artCache() { try { return JSON.parse(localStorage.getItem(ART_KEY) || '{}'); } catch { return {}; } }
function saveArt(key, url) {
  try { const c = artCache(); c[key] = url; const keys = Object.keys(c); if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete c[k]; localStorage.setItem(ART_KEY, JSON.stringify(c)); } catch { /* full: looked up again next time */ }
}
/** Covers and artist photos already known: library first, then earlier lookups. */
function knownArt({ artist = '', title = '' }) {
  const lib = libraryArt(), cache = artCache();
  return title ? lib.song({ artist, title }) || cache['s:' + artFold(artist) + '|' + artFold(title)] || ''
    : lib.artist(artist) || spArtists.photoFor('', artist) || cache['a:' + artFold(artist)] || '';
}
/** Fills placeholders marked data-art-artist (+ data-art-title for a song) with a looked-up image, four at a time. */
async function fillArt(root) {
  const els = [...(root?.querySelectorAll?.('[data-art-artist]') || [])].filter((el) => el.querySelector('.ph-cover')).slice(0, 24);
  let next = 0;
  const one = async (el) => {
    const artist = el.dataset.artArtist, title = el.dataset.artTitle || '';
    const key = title ? 's:' + artFold(artist) + '|' + artFold(title) : 'a:' + artFold(artist);
    let url = artCache()[key];
    if (url === undefined) {
      url = title ? (await api.trackArtwork(artist, title).catch(() => null))?.cover || '' : await api.artistPicture(artist).catch(() => '');
      if (url || navigator.onLine !== false) saveArt(key, url);
    }
    url ||= el.dataset.artFallback || '';
    const ph = el.querySelector('.ph-cover');
    if (url && ph && el.isConnected) { const im = Object.assign(document.createElement('img'), { src: safeImage(url), alt: '', loading: 'lazy' }); im.className = ph.className.replace(/\bph-cover\b/, '').trim(); ph.replaceWith(im); }
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < els.length) await one(els[next++]); }));
}

let weekState = null;
async function viewWeek() {
  let records = [];
  try { records = await readHistory(); } catch { records = []; }
  const m = weekState = weekModel(records);
  for (const t of m.topSongs) t.cover ||= knownArt(t);
  for (const a of m.topArtists) { a.fallback = a.cover; a.cover = knownArt({ artist: a.name }); }
  for (const a of m.discoveries) a.cover = knownArt({ artist: a.name }) || a.cover;
  for (const h of m.highlights) if (h.kind === 'repeat' && m.topSongs[0]) h.cover = m.topSongs[0].cover; else if (h.kind === 'new' && m.discoveries[0]) h.cover = m.discoveries[0].cover;
  const top = `<div class="v6-top"><div class="kicker">Your listening stats</div><h1>Your week</h1><p class="muted">${esc(weekLabel(m))} · updated as you listen</p></div>`;
  if (m.empty) return `<div class="v6-page">${top}${emptyState('No listening this week yet', 'Play a few songs in Spot+ and your week fills in by itself: top songs, artists, minutes and highlights.', 'Search music', '#/search')}</div>`;
  const max = Math.max(1, ...m.days.map((d) => d.minutes));
  const change = m.change == null ? '' : `<span class="v6-delta ${m.change >= 0 ? 'up' : 'down'}">${m.change >= 0 ? '▲' : '▼'} ${Math.abs(m.change)}% vs last week</span>`;
  const bars = m.days.map((d) => `<div class="v6-bar${d.minutes === max && max > 1 ? ' top' : ''}" style="--h:${Math.max(4, Math.round((d.minutes / max) * 100))}%" title="${d.minutes} min"><div class="v6-track"><i></i></div><span>${esc(d.label.slice(0, 2))}</span></div>`).join('');
  const hlArt = (h) => h.kind === 'repeat' && m.topSongs[0] ? ` data-art-artist="${esc(m.topSongs[0].artist)}" data-art-title="${esc(m.topSongs[0].title)}"` : h.kind === 'new' && m.discoveries[0] ? ` data-art-artist="${esc(m.discoveries[0].name)}"` : '';
  const hl = m.highlights.map((h) => `<div class="v6-hl v6-hl-${h.kind}"${hlArt(h)}>${h.cover ? img(h.cover, 'v6-hl-art') : h.kind === 'repeat' || h.kind === 'new' ? img('', 'v6-hl-art') : `<div class="v6-hl-art v6-hl-glyph">${h.kind === 'streak' ? '🔥' : h.kind === 'day' ? '📅' : '✨'}</div>`}<div><b>${esc(h.title)}</b><span>${esc(h.text)}</span></div></div>`).join('');
  const songs = m.topSongs.map((t, i) => `<button class="v6-row" data-act="week-play" data-i="${i}" data-art-artist="${esc(t.artist)}" data-art-title="${esc(t.title)}"><span class="v6-rank">${i + 1}</span>${img(t.cover, 'tcover')}<span class="tmeta"><span class="ttitle">${esc(t.title)}</span><span class="tsub">${esc(t.artist)} · ${plural(t.plays, 'play')}</span></span></button>`).join('');
  const artists = m.topArtists.map((a) => `<a class="v6-artist" href="#/search/${encodeURIComponent(a.name)}" data-art-artist="${esc(a.name)}" data-art-fallback="${esc(a.fallback || '')}">${img(a.cover)}<b>${esc(a.name)}</b><small>${plural(a.plays, 'play')}</small></a>`).join('');
  const tmax = Math.max(1, ...m.trend);
  const trend = m.trend.map((v, i) => `<div class="v6-trend-bar${i === 3 ? ' now' : ''}" style="--h:${Math.max(6, Math.round((v / tmax) * 100))}%"><b>${v}</b><div class="v6-track"><i></i></div><span>${i === 3 ? 'This week' : `${3 - i}w ago`}</span></div>`).join('');
  const who = persona(m.topHour);
  return `<div class="v6-page">${top}
    <section class="v6-hero"><div class="v6-big">${m.minutes}<small>minutes</small></div>${change}
      <div class="v6-facts"><span><b>${m.plays}</b> plays</span><span><b>${m.songs}</b> songs</span><span><b>${m.artistsCount}</b> artists</span>${m.streak > 1 ? `<span><b>${m.streak}</b>-day streak</span>` : ''}</div>
      <div class="v6-bars" aria-label="Minutes per day">${bars}</div></section>
    <div class="v6-actions"><button class="btn primary" data-act="week-play" data-i="0">${I.play}<span>Play your top songs</span></button><button class="btn" data-act="week-share">${I.share}<span>Share</span></button></div>
    ${hl ? `<section><h2>Highlights</h2><div class="v6-hls">${hl}</div></section>` : ''}
    <section><h2>Top songs</h2><div class="v6-list">${songs}</div></section>
    ${artists ? `<section><h2>Top artists</h2><div class="v6-artists">${artists}</div></section>` : ''}
    ${who ? `<section class="v6-card v6-persona"><div class="kicker">Most of your listening at ${esc(new Date(2024, 0, 1, m.topHour).toLocaleTimeString(undefined, { hour: 'numeric' }))}</div><b>${esc(who.name)}</b><p class="muted">${esc(who.line)}</p></section>` : ''}
    <section><h2>Last four weeks</h2><div class="v6-trend">${trend}</div><p class="settings-note">Minutes from plays of 30 seconds or more on this device. <a href="#/rewind">See your Rewind</a> for longer ranges.</p></section>
  </div>`;
}
function persona(hour) {
  if (hour == null) return null;
  if (hour >= 5 && hour < 11) return { name: 'Early bird', line: 'Your week starts with the sunrise.' };
  if (hour >= 11 && hour < 17) return { name: 'Daytime listener', line: 'You soundtrack your days.' };
  if (hour >= 17 && hour < 22) return { name: 'Evening groover', line: 'Your music comes alive after work.' };
  return { name: 'Night owl', line: 'Your best listening happens after dark.' };
}
async function shareWeek() {
  if (!weekState || weekState.empty) return;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ed760';
  const blob = await renderWeekCard(weekState, { accent, name: store.getSettings().displayName === 'Your library' ? '' : store.getSettings().displayName });
  if (!blob) return toast('The image couldn’t be made in this browser.');
  const file = new File([blob], 'spotplus-week.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'My week in music' }).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'spotplus-week.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function viewTaste() {
  let records = [];
  try { records = await readHistory(); } catch { records = []; }
  const m = taste.tasteSummary(records, { likes: store.getLikes() });
  const ctl = taste.activeControls();
  const artistTile = (a, note) => `<button class="v6-artist" data-act="taste-artist" data-name="${esc(a.name)}" data-art-artist="${esc(a.name)}" data-art-fallback="${esc(a.cover || '')}">${img(knownArt({ artist: a.name }))}<b>${esc(a.name)}</b><small>${esc(note(a))}</small></button>`;
  const hrs = (ms) => (ms >= 3600000 ? `${Math.round(ms / 3600000)} h` : `${Math.max(1, Math.round(ms / 60000))} min`);
  const top = `<div class="v6-top"><div class="kicker">How Spot+ sees your taste</div><h1>Taste profile</h1><p class="muted">Built from what you play and like on this device. It shapes Daily Mixes, Smart Radio, Discover Weekly and the DJ. Tap an artist to snooze or hide them.</p></div>`;
  const controls = (ctl.artists.length || ctl.songs.length) ? `<section><h2>Your adjustments</h2><div class="v6-list">
      ${ctl.artists.map((a) => `<div class="v6-row v6-ctl"><span class="tmeta"><span class="ttitle">${esc(a.name)}</span><span class="tsub">${a.until ? `Snoozed until ${esc(new Date(a.until).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}` : 'Hidden from recommendations'}</span></span><button class="btn small" data-act="taste-show" data-name="${esc(a.name)}">Undo</button></div>`).join('')}
      ${ctl.songs.map((t, i) => `<div class="v6-row v6-ctl">${img(t.cover, 'tcover')}<span class="tmeta"><span class="ttitle">${esc(t.title)}</span><span class="tsub">${esc(t.artist)} · Left out of your taste</span></span><button class="btn small" data-act="taste-include" data-i="${i}">Undo</button></div>`).join('')}
    </div></section>` : '';
  if (m.empty) return `<div class="v6-page">${top}${controls}${emptyState('Your taste profile is empty', 'Like songs or listen for a while, and Spot+ will show the artists and eras that define your taste.', 'Search music', '#/search')}</div>`;
  // Each artist shows once: your core six first, then risers and faders that aren't in it.
  const core = m.core.slice(0, 6), inCore = new Set(core.map((a) => a.name)), rising = m.rising.filter((a) => !inCore.has(a.name)), fading = m.fading.filter((a) => !inCore.has(a.name));
  const eras = m.eras.map((e) => `<div class="v6-era"><b>${e.decade}s</b><i style="--w:${e.share}%"></i><span>${e.share}%</span></div>`).join('');
  return `<div class="v6-page">${top}
    <section class="v6-hero v6-taste-hero"><div class="v6-facts"><span><b>${m.hours}</b> hours analysed</span>${m.newShare != null ? `<span><b>${m.newShare}%</b> new artists lately</span>` : ''}${ctl.artists.length + ctl.songs.length ? `<span><b>${ctl.artists.length + ctl.songs.length}</b> ${ctl.artists.length + ctl.songs.length === 1 ? 'adjustment' : 'adjustments'}</span>` : ''}</div>
      <p class="muted">${m.newShare == null ? 'Listen this month to see how adventurous you are.' : m.newShare >= 35 ? 'You’re exploring: over a third of your recent listening is artists new to you.' : m.newShare >= 12 ? 'A healthy mix of favorites and new finds.' : 'You know what you like: mostly favorites lately. Try Discover Weekly.'}</p></section>
    <section><h2>Your core</h2><div class="v6-artists">${core.map((a) => artistTile(a, (x) => hrs(x.all))).join('')}</div></section>
    ${rising.length ? `<section><h2>On the rise</h2><p class="settings-note">Much more of them in the last four weeks.</p><div class="v6-artists">${rising.map((a) => artistTile(a, (x) => `+${hrs(x.recent)} lately`)).join('')}</div></section>` : ''}
    ${fading.length ? `<section><h2>Fading out</h2><p class="settings-note">Big for you before, quiet lately.</p><div class="v6-artists">${fading.map((a) => artistTile(a, () => 'Quiet lately')).join('')}</div></section>` : ''}
    ${eras ? `<section><h2>Your eras</h2><div class="v6-eras">${eras}</div><p class="settings-note">From the release years of your liked songs.</p></section>` : ''}
    ${controls}
    <p class="settings-note">To leave one song out, open its menu (⋯) and choose “Exclude from your taste profile”. Your playlists and likes are never changed.</p>
  </div>`;
}
function tasteArtistSheet(name) {
  const hidden = taste.artistHidden(name);
  openSheet({ head: `<div class="sheet-title">${esc(name)}</div>`, items: [
    hidden ? { icon: I.check, label: 'Show in recommendations again', fn: () => { taste.showArtist(name); toast(`${name} is back in your recommendations`); route({ keepScroll: true }); } }
      : { icon: I.hide, label: 'Snooze for 30 days', sub: 'Kept out of mixes, radio, DJ and Discover Weekly for a month', fn: () => { taste.hideArtist(name); toast(`${name} snoozed for 30 days`); route({ keepScroll: true }); } },
    !hidden && { icon: I.hide, label: 'Hide from recommendations', sub: 'Until you undo it on Taste profile', fn: () => { taste.hideArtist(name, { days: null }); toast(`${name} won’t be recommended`); route({ keepScroll: true }); } },
    { icon: I.search, label: 'Search this artist', fn: () => go('#/search/' + encodeURIComponent(name)) },
  ] });
}

let blendView = null;
function myBlendTaste(history) {
  const name = store.getSettings().displayName;
  return blend.myTaste({ name: name === 'Your library' ? '' : name, history, likes: store.getLikes(), recent: store.getRecent(), onRepeat: store.getOnRepeat?.() || [] });
}
async function blendLink(history) {
  let h = history;
  if (!h) { try { h = await readHistory(); } catch { h = []; } }
  const mine = myBlendTaste(h);
  if (!mine.songs.length && !mine.artists.length) return '';
  return `${location.origin}${location.pathname}#/blend/${blend.makeTasteCode(mine)}`;
}
async function inviteBlend() {
  const url = await blendLink();
  if (!url) return toast('Like or play a few songs first, so your Blend has something to share.');
  if (navigator.share) return navigator.share({ title: 'Blend with me on Spot+', text: 'Open this to make a Blend of our music on Spot+.', url }).catch(() => {});
  navigator.clipboard?.writeText(url).then(() => toast('Blend link copied. Send it to a friend.'), () => toast('Couldn’t copy the link'));
}
async function viewBlend(code) {
  if (!code) {
    const saved = blend.savedBlends();
    return `<div class="v6-page"><div class="v6-top"><div class="kicker">Listen with a friend</div><h1>Blend</h1><p class="muted">One playlist from both your tastes: the songs you share first, then turns from each of you, plus a taste match score. Your link carries only your top artists and songs. No account, no server.</p></div>
      <div class="v6-blend-art">${I.blend}</div>
      <div class="v6-actions"><button class="btn primary" data-act="blend-invite">${I.share}<span>Invite a friend</span></button></div>
      ${saved.length ? `<section><h2>Your Blends</h2><div class="v6-list">${saved.map((b) => `<a class="v6-row" href="#/blend/${esc(b.code)}"><span class="v6-dot">${esc((b.name[0] || '?').toUpperCase())}</span><span class="tmeta"><span class="ttitle">You + ${esc(b.name)}</span><span class="tsub">Opened ${esc(new Date(b.at).toLocaleDateString())}</span></span></a>`).join('')}</div></section>` : '<p class="settings-note">When a friend sends you their Blend link, open it here and your Blend appears instantly.</p>'}
    </div>`;
  }
  const friend = blend.readTasteCode(code);
  if (!friend) return emptyState('This Blend link doesn’t work', 'It may have been cut off when it was copied. Ask your friend to send it again.', 'Blend', '#/blend');
  let history = [];
  try { history = await readHistory(); } catch { history = []; }
  const mine = myBlendTaste(history);
  const b = blend.blendOf(mine, friend);
  blend.saveBlend(code, friend);
  blendView = { code, friend, b, history };
  const me = mine.name || 'You';
  const rows = b.tracks.map((t, i) => `<button class="v6-row" data-act="blend-play" data-i="${i}"><span class="v6-from v6-from-${t.from}">${t.from === 'both' ? 'Both' : t.from === 'you' ? esc((me[0] || 'Y').toUpperCase()) : esc((friend.name[0] || '?').toUpperCase())}</span><span class="tmeta"><span class="ttitle">${esc(t.title)}</span><span class="tsub">${esc(t.artist)}</span></span></button>`).join('');
  return `<div class="v6-page"><section class="v6-blend-head">
      <div class="v6-pair"><span class="v6-dot big">${esc((me[0] || 'Y').toUpperCase())}</span><span class="v6-dot big them">${esc((friend.name[0] || '?').toUpperCase())}</span></div>
      <div class="kicker">Blend</div><h1>You + ${esc(friend.name)}</h1>
      <div class="v6-match"><b>${b.match}%</b> taste match</div>
      ${b.shared.length ? `<p class="muted">You both love ${esc(b.shared.slice(0, 3).join(', '))}${b.shared.length > 3 ? ` and ${b.shared.length - 3} more` : ''}.</p>` : '<p class="muted">Different tastes: a great way to find something new.</p>'}
    </section>
    <div class="v6-actions"><button class="btn primary" data-act="blend-play" data-i="0">${I.play}<span>Play</span></button><button class="btn" data-act="blend-save">${I.plus}<span>Save as playlist</span></button><button class="btn" data-act="blend-back">${I.share}<span>Send yours back</span></button></div>
    ${b.tracks.length ? `<div class="v6-list">${rows}</div>` : '<p class="muted pad">Nothing to blend yet. Like or play a few songs, then open this link again.</p>'}
  </div>`;
}

async function showSongInfo(t) {
  if (!t || t.local || spoken.isSpoken(t)) return toast('No details for this one.');
  openSheet({ head: sheetHead(t), body: '<div class="v6-info"><p class="muted pad center">Looking up credits and the story behind it…</p></div>' });
  const isrc = await Promise.race([api.trackIsrc(t), new Promise((r) => setTimeout(() => r(''), 2500))]).catch(() => '');
  let info;
  try { info = await songInfo(t, { isrc }); } catch { info = null; }
  const box = $('#sheetPanel .v6-info');
  if (!box) return;
  if (!info || (!info.credits.length && !info.story && !info.samples.uses.length && !info.samples.usedBy.length)) {
    box.innerHTML = '<p class="muted pad center">No credits or story found for this song yet.</p>';
    return;
  }
  const people = (g) => g.people.map((p) => `<a href="#/search/${encodeURIComponent(p.name)}">${esc(p.name)}</a>${p.detail ? ` <small>${esc(p.detail)}</small>` : ''}`).join(', ');
  const samples = (list, label) => list.length ? `<div class="v6-info-block"><h4>${label}</h4>${list.map((x) => `<a class="v6-sample" href="#/search/${encodeURIComponent(`${x.title} ${x.artist}`)}">${I.note}<span><b>${esc(x.title)}</b>${x.artist ? `<small>${esc(x.artist)}</small>` : ''}</span></a>`).join('')}</div>` : '';
  box.innerHTML = `
    ${info.story ? `<div class="v6-info-block"><h4>About this song</h4><p>${esc(info.story.text)}</p><a class="link" href="${esc(info.story.url)}" target="_blank" rel="noopener">Read more on Wikipedia</a></div>` : ''}
    ${info.credits.length ? `<div class="v6-info-block"><h4>Credits</h4>${info.credits.map((g) => `<div class="v6-credit"><span>${esc(g.role)}</span><div>${people(g)}</div></div>`).join('')}</div>` : ''}
    ${samples(info.samples.uses, 'Samples')}${samples(info.samples.usedBy, 'Sampled in')}
    ${info.genres.length || info.released ? `<div class="v6-info-block v6-tags">${info.released ? `<span class="chip">Released ${esc(info.released.slice(0, 4))}</span>` : ''}${info.genres.map((g) => `<a class="chip" href="#/search/${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}</div>` : ''}
    <p class="settings-note">Credits from <a href="${esc(info.recording?.url || 'https://musicbrainz.org')}" target="_blank" rel="noopener">MusicBrainz</a>, the open music encyclopedia.</p>`;
  box.querySelectorAll('a[href^="#/"]').forEach((a) => a.addEventListener('click', () => { closeSheet(); if (npOpen) closeNP(); }));
}

const routes = [
  [/^#\/?(home)?$/, viewHome],
  [/^#\/search(?:\/(.*))?$/, viewSearch],
  [/^#\/artist\/(\d+)$/, viewArtist],
  [/^#\/artist\/(\d+)\/discography$/, viewDiscography],
  [/^#\/build\/(.{1,120})$/, viewBuild],
  [/^#\/sartist\/([A-Za-z0-9]{22})$/, viewSpotifyArtist],
  [/^#\/song\/(\d{1,15})$/, viewSong],
  [/^#\/sptrack\/([A-Za-z0-9]{22})$/, viewSpTrack],
  [/^#\/spalbum\/([A-Za-z0-9]{22})$/, viewSpAlbum],
  [/^#\/album\/(\d+)$/, viewAlbum],
  [/^#\/playlist\/(\d+)$/, viewPlaylist],
  [/^#\/library$/, viewLibrary],
  [/^#\/folder\/(folder[\w-]+)$/, viewFolder],
  [/^#\/liked$/, viewLiked],
  [/^#\/my\/(\w+)$/, viewMy],
  [/^#\/downloads$/, viewDownloads],
  [/^#\/moments$/, viewMoments],
  [/^#\/moments\/new$/, viewMomentNew],
  [/^#\/settings$/, viewSettings],
  [/^#\/profiles$/, viewProfiles],
  [/^#\/journey$/, viewJourney],
  [/^#\/capsule(?:\/(\d{4}))?$/, viewCapsule],
  [/^#\/week$/, viewWeek],
  [/^#\/taste$/, viewTaste],
  [/^#\/blend(?:\/([A-Za-z0-9_-]{8,6000}))?$/, viewBlend],
  [/^#\/home-layout$/, viewHomeLayout],
  [/^#\/doctor$/, viewDoctor],
  [/^#\/account$/, viewAccount],
  [/^#\/playback-check$/, viewPlaybackCheck],
  [/^#\/profile$/, viewProfile],
  [/^#\/recent$/, viewRecent],
  [/^#\/rewind$/, rewindView],
  [/^#\/mix\/([\w-]{1,40})$/, viewMix],
  [/^#\/generate$/, viewGenerate],
  [/^#\/podcasts(?:\/search\/(.*))?$/, viewPodcasts],
  [/^#\/show\/(.+)$/, viewShow],
  [/^#\/audiobooks(?:\/search\/(.*))?$/, viewAudiobooks],
  [/^#\/book\/([\w.-]+)$/, viewBook],
  [/^#\/pair\/([a-f0-9]{64})$/, viewPair],
  [/^#\/collab\/([a-z2-9]{12})$/, viewCollab],
  [/^#\/local$/, viewLocal],
  [/^#\/dj$/, viewDJ],
  [/^#\/radio\/(\d+)$/, viewRadio],
  [/^#\/essentials\/(\d+)$/, viewEssentials],
  [/^#\/spotify$/, viewSpotify],
  [/^#\/spotify-account$/, viewSpotifyAccount],
  [/^#\/spotify-account\/helper$/, viewSpotifyHelper],
  [/^#\/spotify-account\/receive\/([a-f0-9]{32})$/, receiveSpotifyAccount],
  [/^#\/spotify-account\/(likes)$/, viewSpotifyAccountList],
  [/^#\/spotify-account\/playlist\/([a-zA-Z0-9]{22})$/, viewSpotifyAccountList],
  [/^#\/spotify\/(playlist|album|artist|track)\/([a-zA-Z0-9]{22})$/, viewSpotifyCollection],
  [/^#\/themes(?:\/([a-z-]+))?$/, viewThemes],
  [/^#\/flow$/, viewCoverFlow],
  [/^#\/backgrounds(?:\/([A-Za-z0-9-]+))?$/, viewBackgrounds],
  [/^#\/linked\/([A-Za-z0-9]{22})$/, viewLinked],
  [/^#\/jam$/, viewJam],
  [/^#\/jam\/([A-Za-z0-9]{6})$/, joinJamFromLink],
];
let routeTok = 0;
async function route({ keepScroll = false } = {}) {
  const h = parseRoute(location.hash);
  if(!/^#\/themes(\/|$)/.test(h))themeUndo=null;
  document.body.dataset.page = /^#\/?(home)?$/.test(h) ? 'home' : h.split('/')[1];
  // 5.8.1: a back arrow on every page but the three main tabs (the artist page has its own).
  document.body.dataset.sub = String(!['home','search','library','artist'].includes(document.body.dataset.page));
  // 6.0: a background refresh (keepScroll: Home filling in once mixes and the feed arrive) no longer closes
  // an open sheet or Now Playing. "What's new" used to vanish a moment after it opened.
  if (!keepScroll) {
    if (npOpen && matchMedia(MOBILE_QUERY).matches) closeNP({ nav: true });
    closeSheet();
  }
  const my = ++routeTok;
  ++searchTok;
  clearTimeout(searchTimer);
  const scroll = main.scrollTop;
  const startSeq = listSeq;
  $$('.nav a').forEach((a) => a.classList.toggle('on', h.startsWith(a.getAttribute('href')) || (a.getAttribute('href') === '#/home' && /^#\/?(home)?$/.test(h)) || (a.getAttribute('href') === '#/library' && /^#\/(liked|my|downloads|folder)/.test(h))));
  for (const [re, fn] of routes) {
    const m = h.match(re);
    if (!m) continue;
    if (!keepScroll) view.innerHTML = loadingHtml;
    try {
      const args = re === routes[0][0] ? [] : m.slice(1).map((x) => (x ? decodeURIComponent(x) : x));
      const html = await fn(...args);
      if (my !== routeTok) return;
      lists.forEach((_, k) => { if (+k.slice(1) <= startSeq) lists.delete(k); });
      view.innerHTML = html;
      scene.mount(view, { onFocus: (focus) => { const cur = scene.normalizeScene(store.getSettings().scene); if (cur) store.setSettings({ scene: { ...cur, x: focus.x, y: focus.y } }); } });
      hydrateStatistics(view);if(view.querySelector("#dlStorage"))fillDownloadStorage();if(view.querySelector("[data-live]"))refreshLive();scheduleListPrewarm(view);spArtists.fillPhotos(view);if(view.querySelector('[data-art-artist]'))fillArt(view);syncAvatars();if(view.querySelector('[data-live]'))refreshLive();if(view.querySelector('#devCredits'))refreshDev();if(location.hash==='#/rewind')hydrateRewind(view);
      syncVoices();
      view.setAttribute('aria-busy','false');
      renderSidebar();
      syncPlayer();
      main.scrollTop = keepScroll ? scroll : 0;
    } catch (e) {
      if (my === routeTok) view.innerHTML = errorHtml(e);
    }
    return;
  }
  location.replace('#/home');
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
// Pages opened inside the app this session, so Back never leaves Spot+ (a page opened from a link goes Home).
const pageTrail=[location.hash];
window.addEventListener('hashchange',()=>{const h=location.hash;if(pageTrail.length>1&&pageTrail[pageTrail.length-2]===h)pageTrail.pop();else if(pageTrail[pageTrail.length-1]!==h)pageTrail.push(h);if(pageTrail.length>60)pageTrail.shift();});
window.addEventListener('hashchange', event => {
  const parent=new URL(event.oldURL).hash;
  if (!history.state && location.hash.startsWith('#/themes/') &&
      (parent==='#/themes' || (parent==='#/themes/layouts' && location.hash!=='#/themes/layouts'))) {
    history.replaceState({themeParent:parent}, '');
  }
  route();
});

/* ---------------- Actions ---------------- */
async function startRadio(t) {
  if (!t || t.local) return toast('No mix available for local files');
  const tt = toast('Starting song mix…');
  try {
    let artistId = t.artistId;
    if (!artistId && t.artist) {
      const primary = String(t.artist).split(/[,&]|feat\.|ft\./i)[0].trim();
      const found = primary ? await api.findArtist(primary).catch(() => null) : null;
      artistId = found?.id || null;
    }
    if (!artistId) return tt.set('No song mix found for this track');
    const r = await api.artistRadio(artistId);
    const list = [t, ...r.filter((x) => String(x.id) !== String(t.id))];
    if (player.playList(list, 0, { shuffle: false, mix: true }) === false) { tt.close?.(); return; }
    tt.set(`Song Mix based on ${t.title}`);
  } catch (e) { tt.set(`Couldn't start song mix: ${e.message}`); }
}

/* ---------------- Downloads (Spotify-style toggle) ---------------- */
// One job at a time, 3 songs at once. The header button fills up as it goes and turns green when done.
let dlJob = null;
const KEEP_KEY='spotplus.keepDownloaded';
const keptLists=()=>{try{return JSON.parse(localStorage.getItem(KEEP_KEY)||'[]');}catch{return [];}};
const setKept=(id,on)=>{const set=new Set(keptLists());on?set.add(id):set.delete(id);try{localStorage.setItem(KEEP_KEY,JSON.stringify([...set]));}catch{}try{renderSidebar();}catch{}if(account.signedIn()){accDirty.add('downloads');clearTimeout(accTimer);accTimer=setTimeout(()=>runAccountSync(),3000);}};
const keptTracks=id=>{
  if(id==='liked')return store.getLikes();
  if(id.startsWith('pl:'))return store.getPlaylist(id.slice(3))?.tracks||[];
  if(id.startsWith('sp:')){const a=store.getSpotifyAccount();if(!a)return [];const sid=id.slice(3);if(sid==='likes')return a.likes||[];const p=a.playlists.find(x=>x.id===sid);return p?[...p.tracks,...store.getSpotifyAdds(sid).filter(t=>!p.tracks.some(x=>x.id===t.id))]:[];}
  return [];
};
function dlState(tracks,keep){
  const list=tracks.filter(t=>!t.local);
  if(dlJob&&(dlJob.keep?dlJob.keep===keep:false))return {state:'busy',pct:dlJob.total?Math.round(dlJob.done/dlJob.total*100):0};
  if(list.length&&list.every(t=>store.isDownloaded(t.id)))return {state:'done',pct:100};
  return {state:'',pct:0};
}
function dlButton(k,keep=''){
  const {state,pct}=dlState(listOf(k).tracks,keep||k);
  const label=state==='busy'?`Downloading, ${pct}%. Tap to stop`:state==='done'?'Downloaded. Tap to remove':'Download';
  return `<button class="btn icon-only dl-toggle ${state}" data-act="download-list" data-key="${k}" data-keep="${esc(keep)}" style="--p:${pct}" aria-label="${label}">${state==='done'?I.check:I.download}</button>`;
}
function refreshDl(){
  for(const b of $$('.dl-toggle')){
    const keep=b.dataset.keep||b.dataset.key,{state,pct}=dlState(listOf(b.dataset.key).tracks,keep);
    b.className=`btn icon-only dl-toggle ${state}`;b.style.setProperty('--p',pct);
    b.setAttribute('aria-label',state==='busy'?`Downloading, ${pct}%. Tap to stop`:state==='done'?'Downloaded. Tap to remove':'Download');
    b.innerHTML=state==='done'?I.check:I.download;
  }
}
async function downloadTracks(tracks,{keep='',quiet=false}={}) {
  if (isFeatureRestricted('download')) { if (!quiet) openAccessPrompt({ feature: 'download' }); return; }
  const todo = tracks.filter((t) => !t.local && !store.isDownloaded(t.id));
  if(['preview', 'deezer'].includes(store.getSettings().source)){if(!quiet)toast('Preview mode cannot download full songs. Choose a full audio source in Settings.');return;}
  if (!todo.length) { if(!quiet)toast('Already downloaded'); refreshDl(); return; }
  if (dlJob) { if(!quiet)toast('Another download is still running'); return; }
  const controller=new AbortController();
  dlJob={keep,done:0,failed:0,total:todo.length,controller};refreshDl();
  const tt=quiet?null:toast(`Downloading ${plural(todo.length,'song')}…`,{sticky:true});
  let cursor=0;
  const worker=async()=>{while(cursor<todo.length&&!controller.signal.aborted){const t=todo[cursor++];
    try{await player.download(t,()=>{},controller.signal);}catch(e){if(!controller.signal.aborted){dlJob.failed++;console.warn('Download failed',t.title,e);}}
    dlJob.done++;tt?.set(`Downloading ${dlJob.done}/${dlJob.total}`);refreshDl();$$(`.trow[data-id="${CSS.escape(String(t.id))}"]`).forEach(row=>{if(store.isDownloaded(t.id)&&!row.querySelector('.dl-mark'))row.querySelector('.tdur')?.insertAdjacentHTML('beforebegin',`<span class="dl-mark" title="Downloaded">${I.download}</span>`);});}};
  await Promise.all([worker(),worker(),worker()]);
  const {failed,done}=dlJob,stopped=controller.signal.aborted;dlJob=null;refreshDl();
  if(tt){tt.set(stopped?'Download stopped':failed?`Downloaded ${done-failed}, ${failed} couldn’t download (try again later)`:`Downloaded ${plural(done,'song')}`);tt.close(3500);}
}
/* Your favourites, kept on the device (3.3): On Repeat plus your most-played songs, up to 30, downloaded quietly in
   the background so they start instantly and play without YouTube or a signal. A song that stops being a favourite is
   removed again, unless you downloaded it yourself or it's in a list you keep downloaded. */
const FAV_MAX=30,AUTO_KEY='spotplus.autoKept';
function favouriteTracks(){
  const seen=new Set(),out=[];
  const add=t=>{if(t&&!t.local&&!t.direct&&!seen.has(String(t.id))&&out.length<FAV_MAX){seen.add(String(t.id));out.push(t);}};
  store.getOnRepeat({days:30,limit:25}).forEach(add);
  Object.values(store.getPlays()).filter(p=>p.n>=3&&p.t).sort((a,b)=>b.n-a.n).slice(0,FAV_MAX).forEach(p=>add(p.t));
  return out;
}
/* 4.11: "Download liked songs" — newest likes first, up to the storage cap you pick (about 5 MB a song). */
function likedForDownload(){
  const set=store.getSettings();
  if(set.downloadLiked!==true)return [];
  const max=Math.max(20,Math.floor((Number(set.likedCap)||1000)/5));
  return store.getLikes().filter(t=>t&&!t.local&&!t.direct).slice(0,max);
}
async function enoughRoom(){
  try{const e=await navigator.storage?.estimate?.();if(!e?.quota)return true;return e.quota-e.usage>400*1024*1024;}catch{return true;}
}
async function keepFavourites(){
  try{
    const c=navigator.connection,set=store.getSettings();
    if((set.keepFavorites===false&&set.downloadLiked!==true)||dlJob||!navigator.onLine||c?.saveData||c?.type==='cellular'||isFeatureRestricted('download'))return;
    if(!(await enoughRoom()))return;
    const want=[...(set.keepFavorites===false?[]:favouriteTracks()),...likedForDownload()];
    const favs=[...new Map(want.map(t=>[String(t.id),t])).values()],favIds=new Set(favs.map(t=>String(t.id)));
    let auto=[];try{auto=JSON.parse(localStorage.getItem(AUTO_KEY)||'[]');}catch{}
    // Tidy up: songs saved automatically that aren't favourites any more (and aren't in a list you keep).
    const keptIds=new Set(keptLists().flatMap(k=>keptTracks(k).map(t=>String(t.id))));
    for(const id of auto.filter(id=>!favIds.has(id)&&!keptIds.has(id)))await player.removeDownload(id).catch(()=>{});
    auto=auto.filter(id=>favIds.has(id)||keptIds.has(id));
    const todo=favs.filter(t=>!store.isDownloaded(t.id));
    try{localStorage.setItem(AUTO_KEY,JSON.stringify([...new Set([...auto,...todo.map(t=>String(t.id))])]));}catch{}
    if(todo.length)await downloadTracks(todo,{keep:'fav',quiet:true});
  }catch{/* try again later */}
}
setTimeout(keepFavourites,45000);
// A new like starts its download soon (and an unliked song's automatic download is tidied away), not just at start-up.
{let likeTimer=0;store.onChange(k=>{if(k==='likes'&&store.getSettings().downloadLiked===true){clearTimeout(likeTimer);likeTimer=setTimeout(keepFavourites,20000);}});}

/* Re-check downloads after the matching rules change (3.6.1): a song downloaded before a fix may hold the wrong
   recording (a live video for a Belmont song). Each download is matched again with the current rules; only songs
   that now get a different upload are downloaded again, one at a time, never on mobile data. Songs you picked
   yourself ("Pick another version") are left alone. */
async function recheckDownloads(){
  const KEY='spotplus.dlRecheck';
  try{if(Number(localStorage.getItem(KEY)||0)>=api.MATCH_VERSION)return;}catch{return;}
  const c=navigator.connection;
  if(c?.saveData||c?.type==='cellular'||!navigator.onLine||dlJob)return;
  let fixed=0;
  for(const t of store.getDownloads()){
    if(t.local||t.direct)continue;
    const known=store.getVideoCache(t.id);
    if(known?.manual||known?.matchVersion>=api.MATCH_VERSION)continue;
    if(document.hidden||!navigator.onLine||dlJob)return; // carry on next time the app is open
    try{
      const best=(await api.candidates(t))[0];
      if(best?.id&&best.id!==known?.id){
        store.setVideoCache(t.id,null); // forget the old pick so the download takes the new one
        await player.download(t);fixed++;
      } else if(best?.id) store.setVideoCache(t.id,{...(known||{}),id:best.id,matchVersion:api.MATCH_VERSION});
    }catch{/* try this one again next time */ return;}
    await new Promise(r=>setTimeout(r,1500));
  }
  try{localStorage.setItem(KEY,String(api.MATCH_VERSION));}catch{}
  if(fixed)toast(`Fixed ${plural(fixed,'downloaded song')}: they now have the right recording.`);
}
setTimeout(recheckDownloads,60000);
setInterval(()=>{if(!document.hidden)recheckDownloads();},20*60e3);
setInterval(()=>{if(!document.hidden)keepFavourites();},30*60e3);

/* Every list in the library, kept downloaded: Liked Songs, your playlists and your Spotify copies. */
function libraryKeepKeys(){
  const keys=['liked',...store.getPlaylists().map(p=>'pl:'+p.id)];
  const a=store.getSpotifyAccount();if(a){keys.push('sp:likes',...a.playlists.map(p=>'sp:'+p.id));}
  return keys;
}
async function downloadWholeLibrary(){
  const keys=libraryKeepKeys(),seen=new Set(),all=[];
  for(const k of keys)for(const t of keptTracks(k))if(t&&!t.local&&!seen.has(String(t.id))){seen.add(String(t.id));all.push(t);}
  const todo=all.filter(t=>!store.isDownloaded(t.id));
  if(!todo.length){toast('Your whole library is already downloaded');return;}
  if(!await ask({title:`Download ${plural(todo.length,'song')}?`,message:`Liked Songs and all ${plural(keys.length-1,'playlist')} will stay downloaded, including songs you add later. Best on Wi-Fi; you can keep using Spot+ while it works.`,ok:'Download',input:false}))return;
  keys.forEach(k=>setKept(k,true));
  try{await navigator.storage?.persist?.();}catch{}
  downloadTracks(todo);
}
async function toggleListDownload(k,keep){
  const tracks=listOf(k).tracks,{state}=dlState(tracks,keep||k);
  if(state==='busy'){dlJob?.controller.abort();return;}
  if(state==='done'){
    openSheet({head:'<div class="sheet-title">Remove download?</div>',items:[{icon:I.trash||I.close,label:'Remove from this device',sub:'You can still stream these songs',fn:async()=>{for(const t of tracks)if(store.isDownloaded(t.id))await player.removeDownload(t.id);if(keep)setKept(keep,false);toast('Download removed');route({keepScroll:true});}}]});
    return;
  }
  if(keep)setKept(keep,true);
  downloadTracks(tracks,{keep:keep||k});
}
// Lists you turned downloading on for stay downloaded: new songs download quietly in the background.
function topUpKept(){if(dlJob||!navigator.onLine)return;for(const id of keptLists()){const tracks=keptTracks(id);if(tracks.some(t=>!t.local&&!store.isDownloaded(t.id))){downloadTracks(tracks,{keep:id,quiet:true});return;}}}
setTimeout(topUpKept,12000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(topUpKept,4000);});

function playlistPicker(tracks) {
  openSheet({
    head: `<div class="sheet-title">Add ${tracks.length > 1 ? plural(tracks.length, 'song') : 'to playlist'}</div>`,
    items: [
      { icon: I.plus, label: 'New playlist…', fn: async () => {
        const name = await ask({ title: 'New playlist', placeholder: 'Playlist name', ok: 'Create' });
        if (name) { store.createPlaylist(name, tracks); toast(`Added to ${name}`); }
      } },
      ...store.getPlaylists().map((p) => ({ icon: I.note, label: p.name, sub: plural(p.tracks.length, 'song'), fn: () => {
        const n = store.addToPlaylist(p.id, tracks);
        toast(n ? `Added to ${p.name}` : 'Already in that playlist');
      } })),
      // Spotify playlists you synced: the songs are kept in Spot+ and shown at the end (Spotify itself isn't changed).
      ...(store.getSpotifyAccount()?.playlists || []).map((p) => ({ icon: I.library, label: p.title, sub: `Spotify · ${plural(p.tracks.length + store.getSpotifyAdds(p.id).length, 'song')}`, fn: () => {
        const n = store.addToSpotifyPlaylist(p.id, tracks, p.tracks);
        toast(n ? `Added to ${p.title}` : 'Already in that playlist');
        if (n && location.hash === '#/spotify-account/playlist/' + p.id) route({ keepScroll: true });
      } })),
    ],
  });
}

async function pickMatch(t) {
  openSheet({ head: `${sheetHead(t)}<div class="sheet-title">Finding other versions…</div>${loadingHtml}` });
  try {
    const c = await api.candidates(t);
    const curId = store.getVideoCache(t.id)?.id;
    openSheet({
      head: `${sheetHead(t)}<div class="sheet-title">Pick the right version</div>`,
      items: c.map((x) => ({ icon: x.id === curId ? I.check : I.note, label: x.title, sub: `${x.channel || 'YouTube'} · ${fmt(x.duration)}`, fn: async () => {
        if (player.current()?.id === t.id) player.useMatch(x.id);
        else store.setVideoCache(t.id, { id: x.id, manual: true, matchVersion: api.MATCH_VERSION });
        // A downloaded song keeps playing its saved audio: download the chosen version in its place.
        if (store.isDownloaded(t.id)) {
          toast('Downloading this version in place of the old one…');
          try { await player.download(t); toast('Saved. This version plays from now on, offline too.'); } catch (e) { toast('Couldn’t download this version: ' + e.message); }
        } else toast('Saved. This version will be used from now on.');
      } })),
    });
  } catch (e) { closeSheet(); toast(e.message); }
}

// Share a song three ways: a Spot+ card (a story-sized picture), the song on Spotify, or a link that opens it in Spot+.
function songShareSheet(t) {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ed760';
  const said = (r, what) => { if (r === 'copied') toast(`${what} copied`); else if (r === 'downloaded') toast('Card saved to your downloads'); };
  openSheet({
    head: sheetHead(t) + '<div class="sheet-note">Share this song</div>',
    items: [
      { icon: I.image, label: 'Share Spot+ card', sub: 'A picture for your story, with the cover and the Spot+ link', fn: async () => {
        toast('Making your card…');
        try { said(await share.shareCard(t, { accent }), 'Card'); } catch { toast('The card couldn’t be made. Try sharing the link instead.'); }
      } },
      { icon: I.library, label: 'Share Spotify link', sub: /^[A-Za-z0-9]{22}$/.test(t.spotifyId || '') ? 'Opens this song on Spotify' : 'Opens the song in Spotify’s search', fn: async () =>
        said(await share.shareLink({ title: t.title, text: `${t.title} by ${t.artist}`, url: share.spotifyLink(t) }), 'Spotify link') },
      { icon: I.share, label: 'Share Spot+ link', sub: 'Opens and plays it free in Spot+', fn: async () =>
        said(await share.shareLink({ title: t.title, text: buildSongShareText(t), url: share.spotPlusLink(t) }), 'Spot+ link') },
      { icon: I.edit, label: 'Copy Spotify link', fn: async () => { await navigator.clipboard?.writeText(share.spotifyLink(t)); toast('Spotify link copied'); } },
    ],
  });
}
function playlistShareSheet(pl) {
  if (!pl) return;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ed760';
  const said = (r, what) => { if (r === 'copied') toast(`${what} copied`); else if (r === 'downloaded') toast('Card saved to your downloads'); };
  const resolveSpotPlusUrl = () => {
    if (pl.kind === 'my') {
      const res = ensureCollabLink(pl.id);
      if (res) { pl = { ...pl, collab: res.playlist.collab }; return res.link; }
    }
    return share.spotPlusPlaylistLink(pl, { base: appBase() });
  };
  const spUrl = share.spotifyPlaylistLink(pl);
  const thumb = pl.cover || pl.covers?.[0] || '';
  const head = `<div class="sheet-head">${thumb ? img(thumb) : `<div class="ph-cover">${I.note}</div>`}<div><b>${esc(pl.title || 'Playlist')}</b><small>${esc(pl.subtitle || 'Playlist')}</small></div></div><div class="sheet-note">Share this playlist</div>`;
  openSheet({
    head,
    items: [
      { icon: I.image, label: 'Share Spot+ card', sub: 'A picture for your story, with the cover and the Spot+ link', fn: async () => {
        toast('Making your card…');
        try {
          const url = resolveSpotPlusUrl();
          said(await share.sharePlaylistCard(pl, { accent, url, base: appBase() }), 'Card');
        } catch { toast('The card couldn’t be made. Try sharing the link instead.'); }
      } },
      { icon: I.share, label: 'Share Spot+ link', sub: pl.kind === 'my' ? 'Creates a live link anyone can open free in Spot+' : 'Opens and plays this playlist free in Spot+', fn: async () => {
        const url = resolveSpotPlusUrl();
        said(await share.shareLink({ title: pl.title, text: buildPlaylistShareText(pl), url }), 'Spot+ link');
      } },
      spUrl && { icon: I.library, label: 'Share Spotify link', sub: 'Opens this playlist on Spotify', fn: async () =>
        said(await share.shareLink({ title: pl.title, text: pl.title, url: spUrl }), 'Spotify link') },
      { icon: I.edit, label: 'Copy playlist link', fn: async () => {
        const url = resolveSpotPlusUrl();
        await navigator.clipboard?.writeText(url);
        toast('Playlist link copied');
      } },
      pl.kind === 'my' && { icon: I.qr || I.share, label: 'Edit together (QR & invite)', sub: pl.collab ? 'Manage shared playlist link' : 'Let friends add and reorder songs', fn: () => setTimeout(() => shareSheet(pl.id), 0) },
    ],
  });
}
function playlistDescriptorFromLibrary(id) {
  const mine = store.getPlaylist(id);
  if (mine) {
    return {
      kind: 'my',
      id: mine.id,
      title: mine.name,
      subtitle: plural(mine.tracks.length, 'song'),
      cover: store.getPlaylistCover(mine.id) || '',
      covers: [...new Set(mine.tracks.map(t => t.coverXl || t.cover).filter(Boolean))].slice(0, 4),
      collab: mine.collab || '',
    };
  }
  if (String(id).startsWith('spotify-account-')) {
    const spId = String(id).slice('spotify-account-'.length);
    const p = store.getSpotifyAccount()?.playlists?.find(x => x.id === spId);
    if (p) {
      return {
        kind: 'spotify-account',
        id: spId,
        spotifyId: spId,
        title: p.title,
        subtitle: `${p.owner ? p.owner + ' · ' : ''}${plural(p.tracks.length, 'song')}`,
        cover: store.getPlaylistCover('sp:' + spId) || p.cover || '',
        covers: [...new Set(p.tracks.map(t => t.coverXl || t.cover).filter(Boolean))].slice(0, 4),
      };
    }
  }
  if (String(id).startsWith('spotify-')) {
    const spId = String(id).slice('spotify-'.length);
    const p = store.getSpotifyLinks().find(x => x.id === spId && x.type === 'playlist');
    if (p) return { kind: 'spotify', id: spId, spotifyId: spId, title: p.title, subtitle: 'Spotify playlist', cover: p.cover || '' };
  }
  return null;
}
function playlistMenu({ kind, id, key }) {
  const regEntry = key ? listOf(key) : null;
  const tracks = regEntry?.tracks || [];
  const meta = regEntry?.meta || {};
  if (kind === 'my') {
    const pl = playlistDescriptorFromLibrary(id);
    const p = store.getPlaylist(id);
    if (!p || !pl) return;
    const own = store.getPlaylistCover(p.id);
    openSheet({
      head: `<div class="sheet-title">${esc(p.name)}</div>`,
      items: [
        { icon: I.share, label: 'Share playlist', sub: 'Share Spot+ link, story card or invite', fn: () => setTimeout(() => playlistShareSheet(pl), 0) },
        { icon: I.share, label: p.collab ? 'Edit together (shared)' : 'Edit together with friends', fn: () => setTimeout(() => shareSheet(p.id), 0) },
        tracks.length && { icon: I.queue, label: 'Add all to queue', fn: () => { player.addToQueue(tracks); toast(`Added ${plural(tracks.length, 'song')} to queue`); } },
        { icon: I.folder, label: 'Move to folder', fn: () => setTimeout(() => folderPicker(p.id), 0) },
        { icon: I.image, label: own ? 'Change or remove cover photo' : 'Add a cover photo', fn: () => setTimeout(() => { const b = document.querySelector(`[data-act="cover-pl"][data-id="${CSS.escape(p.id)}"]`); b?.click(); }, 0) },
        { icon: I.edit, label: 'Rename playlist', fn: async () => { const name = await ask({ title: 'Rename playlist', value: p.name, ok: 'Save' }); if (name) store.renamePlaylist(p.id, name); } },
        { icon: I.trash, label: 'Delete playlist', fn: async () => { if (await confirmBox('Delete playlist?', `“${p.name}” will be removed from this device.`)) { store.deletePlaylist(p.id); go('#/library'); } } },
      ],
    });
    return;
  }
  if (kind === 'spotify-account') {
    const libId = 'spotify-account-' + id;
    const pl = playlistDescriptorFromLibrary(libId);
    if (!pl) return;
    const own = store.getPlaylistCover('sp:' + id);
    openSheet({
      head: `<div class="sheet-title">${esc(pl.title)}</div>`,
      items: [
        { icon: I.share, label: 'Share playlist', sub: 'Share Spot+ link, Spotify link or card', fn: () => setTimeout(() => playlistShareSheet(pl), 0) },
        tracks.length && { icon: I.queue, label: 'Add all to queue', fn: () => { player.addToQueue(tracks); toast(`Added ${plural(tracks.length, 'song')} to queue`); } },
        tracks.length && { icon: I.plus, label: 'Make editable copy', fn: () => { const created = store.createPlaylist(pl.title, tracks); toast(`Saved “${pl.title}”`); go('#/my/' + created.id); } },
        { icon: I.folder, label: 'Move to folder', fn: () => setTimeout(() => folderPicker(libId), 0) },
        { icon: I.image, label: own ? 'Change or remove cover photo' : 'Add a cover photo', fn: () => setTimeout(() => { const b = document.querySelector(`[data-act="cover-pl"][data-id="sp:${CSS.escape(id)}"]`); b?.click(); }, 0) },
        { icon: I.arrow, label: 'Open in Spotify', fn: () => { const a = Object.assign(document.createElement('a'), { href: share.spotifyPlaylistLink(pl), target: '_blank', rel: 'noopener' }); a.click(); } },
      ],
    });
    return;
  }
  const pl = kind === 'deezer'
    ? { kind: 'deezer', id, title: meta.name || 'Playlist', subtitle: meta.subtitle || plural(tracks.length, 'song'), cover: meta.cover || '', covers: [...new Set(tracks.map(t => t.coverXl || t.cover).filter(Boolean))].slice(0, 4) }
    : { kind: 'spotify', id, spotifyId: id, title: meta.name || store.getSpotifyLinks().find(x => x.id === id)?.title || spotify.collections.find(x => x.id === id)?.title || 'Spotify playlist', subtitle: meta.subtitle || (tracks.length ? plural(tracks.length, 'song') : 'Spotify playlist'), cover: meta.cover || spotify.collections.find(x => x.id === id)?.cover || '', covers: [...new Set(tracks.map(t => t.coverXl || t.cover).filter(Boolean))].slice(0, 4) };
  openSheet({
    head: `<div class="sheet-title">${esc(pl.title)}</div>`,
    items: [
      { icon: I.share, label: 'Share playlist', sub: 'Share Spot+ link, story card or copy link', fn: () => setTimeout(() => playlistShareSheet(pl), 0) },
      tracks.length && { icon: I.plus, label: 'Save as playlist', fn: () => { const created = store.createPlaylist(pl.title, tracks); toast(`Saved “${pl.title}”`); go('#/my/' + created.id); } },
      tracks.length && { icon: I.queue, label: 'Add all to queue', fn: () => { player.addToQueue(tracks); toast(`Added ${plural(tracks.length, 'song')} to queue`); } },
      pl.spotifyId && { icon: I.arrow, label: 'Open in Spotify', fn: () => { const a = Object.assign(document.createElement('a'), { href: share.spotifyPlaylistLink(pl), target: '_blank', rel: 'noopener' }); a.click(); } },
    ],
  });
}
// A shared Spot+ song link: show the song and play it with one tap.
async function viewSong(id) {
  const t = await api.trackById(id);
  const k = reg([t], { name: t.title });
  return header({ cover: t.coverXl || t.cover, kicker: 'Song', title: t.title, sub: `${esc(t.artist)}${t.album ? ' · ' + esc(t.album) : ''}` }) + actions(k, `<button class="btn" data-act="share-song" data-key="${k}">${I.share}Share</button>`) + trackRows([t], k);
}
function trackSheet(t, meta = {}) {
  const liked = store.isLiked(t.id), dl = store.isDownloaded(t.id);
  const src = player.current()?.id === t.id && player.state.source ? `Streaming via ${api.host(player.state.source.instance)}` : '';
  openSheet({
    head: sheetHead(t) + (src ? `<div class="sheet-note">${esc(src)}</div>` : ''),
    items: [
      { icon: I.queue, label: 'Play next', fn: () => { player.playNext(t); toast('Playing next'); } },
      { icon: I.queue, label: 'Add to queue', fn: () => { player.addToQueue(t); toast('Added to queue'); } },
      { icon: liked ? I.heartFill : I.heart, label: liked ? 'Remove from Liked Songs' : 'Add to Liked Songs', fn: () => toast(store.toggleLike(t) ? 'Added to Liked Songs' : 'Removed from Liked Songs') },
      { icon: I.plus, label: 'Add to playlist…', fn: () => playlistPicker([t]) },
      { icon: I.edit, label: noteFor(t.id) ? 'Edit private note' : 'Add a private note', sub: 'Stays on this device', fn: async () => {
        const text = await ask({ title: 'Private note', message: 'Only this device keeps it. It is not posted.', value: noteFor(t.id), placeholder: 'A memory about this song', ok: 'Save', allowEmpty: true });
        if (text == null) return;
        saveNote(t.id, text);
        toast(text ? 'Note saved on this device' : 'Note removed');
      } },
      !t.local && { icon: I.share, label: 'Share', fn: () => setTimeout(() => songShareSheet(t), 0) },
      /^[A-Za-z0-9]{22}$/.test(t.spotifyId||'') && {icon:I.arrow,label:'Open Spotify player',fn:()=>go('#/spotify/track/'+t.spotifyId)},
      !t.local && { icon: I.mix, label: 'Start song mix', fn: () => startRadio(t) },
      !t.local && { icon: dl ? I.check : I.download, label: dl ? 'Remove download' : 'Download for offline', fn: () => (dl ? player.removeDownload(t.id).then(() => toast('Download removed')) : downloadTracks([t])) },
      { icon: I.plus, label: 'Make a Moment', sub: 'A music video with your photos, lyrics and effects', fn: () => openMomentEditor(t) },
      !t.local && !spoken.isSpoken(t) && { icon: I.info, label: 'Credits & story', sub: 'Who wrote and produced it, samples, and the story behind it', fn: () => setTimeout(() => showSongInfo(t), 0) },
      !t.local && !spoken.isSpoken(t) && (taste.isSongExcluded(t, taste.tasteControls())
        ? { icon: I.check, label: 'Include in your taste profile', fn: () => { taste.includeSong(t); toast('This song shapes your recommendations again'); } }
        : { icon: I.hide, label: 'Exclude from your taste profile', sub: 'It stops shaping your mixes, radio and DJ', fn: () => { taste.excludeSong(t); toast('Excluded from your taste profile', { action: { label: 'Undo', fn: () => taste.includeSong(t) } }); } }),
      !t.local && { icon: I.swap, label: 'Wrong song? Pick another version', fn: () => pickMatch(t) },
      t.local && {icon:I.trash,label:'Remove local copy',fn:async()=>{if(await confirmBox('Remove local audio?', 'The imported copy will be removed from this browser. Your original file is kept.')){await player.removeLocalFile(t.id);toast('Local copy removed');}}},
      t.artistId && { icon: I.person, label: 'Go to artist', fn: () => go(`#/artist/${t.artistId}`) },
      t.albumId && { icon: I.album, label: 'Go to album', fn: () => go(`#/album/${t.albumId}`) },
      meta.playlistId && meta.index>0 && {icon:I.up,label:'Move up in playlist',fn:()=>store.updatePlaylist(meta.playlistId,p=>{[p.tracks[meta.index-1],p.tracks[meta.index]]=[p.tracks[meta.index],p.tracks[meta.index-1]];})},
      meta.playlistId && meta.index<store.getPlaylist(meta.playlistId).tracks.length-1 && {icon:I.down,label:'Move down in playlist',fn:()=>store.updatePlaylist(meta.playlistId,p=>{[p.tracks[meta.index+1],p.tracks[meta.index]]=[p.tracks[meta.index],p.tracks[meta.index+1]];})},
      meta.playlistId && { icon: I.trash, label: 'Remove from this playlist', fn: () => store.removeFromPlaylist(meta.playlistId, meta.index) },
      meta.spotifyPlaylistId && store.getSpotifyAdds(meta.spotifyPlaylistId).some(x=>x.id===t.id) && { icon: I.trash, label: 'Remove from this playlist', fn: () => { store.removeSpotifyAdd(meta.spotifyPlaylistId, t.id); toast('Removed'); route({ keepScroll: true }); } },
    ].filter(Boolean),
  });
}

async function handleAct(act, el) {
  const key = el?.dataset?.key;
  switch (act) {
    case 'spotify-open-player': player.el.pause();$('#spotifyPlayer').innerHTML=`<iframe class="spotify-embed" title="Spotify player" src="https://open.spotify.com/embed/${el.dataset.type}/${el.dataset.id}?theme=0" width="100%" height="352" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;el.hidden=true;break;
    case 'spotify-save': {const item=await spotify.metadata({type:el.dataset.type,id:el.dataset.id});store.saveSpotifyLink({...item,saved:Date.now()});toast('Spotify link saved to your library');break;}
    case 'spotify-import': $('#spotifyImport').click();break;
    case 'account-connect': beginSpotifyConnection();break;
    case 'account-helper': go('#/spotify-account/helper');break;
    case 'account-helper-copy': await copyHelperInstallLink({clipboard:navigator.clipboard,field:$('#helperInstallLink'),status:$('#helperCopyStatus')});break;
    case 'account-file': $('#spotifyAccountImport').click();break;
    case 'account-paste': await pasteSpotifyAccount();break;
    case 'account-install-helper': openInSafari(COMPANION_INSTALL_URL);break;
    case 'account-paste-field': {const text=$('#accountPasteField')?.value||'';closeSheet();await applyPastedLibrary(text);break;}
    case 'account-disconnect': if(await confirmBox('Remove this Spotify connection?', 'This removes the Spotify library copy from this device. Your local Spot+ music and Spotify account are kept.')){pendingAccount=null;store.clearSpotifyAccount();toast('Spotify copy removed from this device');}break;
    case 'theme-accent': {const s0=store.getSettings(),p0=themes.palette(s0);store.setSettings({themeCustom:{accent:el.dataset.color,surface:p0.surface,raised:p0.raised}});applyPreferences();route({keepScroll:true});break;}
    case 'theme-text-reset': {store.setSettings({textColor:'',textHalo:'auto'});applyPreferences();route({keepScroll:true});toast('Text color and shadow are back to the theme defaults.');break;}
    case 'theme-text': {store.setSettings({textColor:el.dataset.color||''});applyPreferences();route({keepScroll:true});break;}
    case 'theme-preset': {const t=themes.presets.find(x=>x.id===el.dataset.id);store.setSettings({themePreset:el.dataset.id,themeCustom:null,...(t?.mode?{themeMode:t.mode}:{})});route({keepScroll:true});break;}
    case 'go-back': if(pageTrail.length>1)history.back();else go('#/home');break;
    case 'disco-kind': {const sec=el.closest('.discography');sec.dataset.kind=el.dataset.kind;sec.querySelectorAll('.disco-chips .chip').forEach(c=>c.classList.toggle('on',c===el));sec.querySelector('.shelf')?.scrollTo({left:0});break;}
    case 'expand-section': {const sec=el.closest('.collapsible');const open=!sec.classList.contains('expanded');sec.classList.toggle('expanded',open);el.textContent=open?'See less':(sec.classList.contains('artist-releases')?'See discography':'See more');break;}
    case 'artist-more': {const a=activeArtist;if(!a)break;openSheet({head:`<div class="sheet-title">${esc(a.name)}</div>`,items:[{icon:I.library,label:a.spotifyId?'Change linked Spotify page':'Link their Spotify page',sub:'Paste the artist’s Spotify link once for monthly listeners and their full Spotify page',fn:async()=>{const text=await ask({title:`${a.name} on Spotify`,placeholder:'https://open.spotify.com/artist/…',ok:'Link'});const spId=spArtists.parseArtistLink(text);if(!spId){if(text)toast('That isn’t a Spotify artist link');return;}try{const sp=await spArtists.spotifyArtist(spId);spArtists.learn(sp.name,spId,a.id);spArtists.learn(a.name,spId,a.id);toast(`Linked to ${sp.name} on Spotify`);route({keepScroll:true});}catch{toast('That Spotify page couldn’t be read. Try again in a minute.');}}},{icon:I.radio,label:'Go to artist radio',fn:()=>go('#/radio/'+a.id)},{icon:I.play,label:'Play essentials',fn:()=>go('#/essentials/'+a.id)},{icon:I.share||I.arrow,label:'Share',fn:()=>{const url=location.origin+location.pathname+'#/artist/'+a.id;if(navigator.share)navigator.share({title:a.name,url}).catch(()=>{});else navigator.clipboard?.writeText(url).then(()=>toast('Link copied'));}},{icon:I.arrow,label:'Find on Spotify',fn:()=>window.open('https://open.spotify.com/search/'+encodeURIComponent(a.name)+'/artists','_blank','noopener')}]});break;}
    case 'theme-mode': store.setSettings({themeMode:el.dataset.mode});route({keepScroll:true});break;
    case 'theme-undo': if(themeUndo){store.setSettings(themeUndo);studio.detail='';route({keepScroll:true});toast('Restored your previous look');}break;
    case 'theme-remix': {const color=themes.presets[Math.floor(Math.random()*themes.presets.length)];store.setSettings({themePreset:color.id,themeCustom:null,cornerRadius:[0,8,16][Math.floor(Math.random()*3)]});route({keepScroll:true});break;}
    case 'theme-save': {const name=await ask({title:'Save your theme',placeholder:'Theme name',ok:'Save'});if(name){const s=store.getSettings();store.saveTheme({id:'theme'+Date.now(),name,settings:themeSettings(s)});route({keepScroll:true});toast('Theme saved');}break;}
    case 'theme-load': {const saved=store.getThemes().find(t=>t.id===el.dataset.id);if(saved){store.setSettings(readLook({app:'spotplus-theme',settings:saved.settings}));route({keepScroll:true});}break;}
    case 'theme-export': downloadJson({app:'spotplus-theme',version:1,settings:themeSettings(store.getSettings())},'spotplus-theme.json');break;
    case 'theme-import': $('#themeImport').click();break;
    case 'focus-main': $('#main').focus();break;
    case 'track-play': {if(jam.active&&!jam.host){const t=listOf(key).tracks[+el.dataset.i];if(t){jam.add(t);toast(`Added “${t.title}” to the Jam`);}break;}dj.stop();const tracks=visibleTracks(listOf(key).tracks,store.getSettings());const track=listOf(key).tracks[+el.dataset.i];const index=tracks.findIndex(t=>t.id===track?.id);if(index<0)return toast('Explicit content is turned off in Settings.');if(player.current()?.id===track.id)player.toggle();else player.playList(tracks,index,{shuffle:false,intent:'insta-choose'});break;}
    case 'profile': profileMenu(); break;
    case 'rewind-import': $('#rewindImport').click();break;
    case 'rewind-range': rewindFilters.range=el.dataset.value;route({keepScroll:true});break;
    case 'rewind-story': openRewindStory({icons:I,canPlayPreview:()=>!player.isPlaying()&&!jam.active});break;
    case 'rewind-export': {
      const records=await readHistory(),url=URL.createObjectURL(new Blob([JSON.stringify({app:'spotplus-rewind',version:1,records})],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='SpotPlus-Rewind.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);break;
    }
    case 'rewind-clear': if(await confirmBox('Clear Rewind history?','This removes imported Spotify history and Spot+ listening stats from this device. Your music library stays saved.')){await clearHistory('all');listeningMeter.reset();route({keepScroll:true});}break;
    case 'create-menu': createMenu(); break;
    case 'history': go('#/recent');break;
    case 'devices': deviceMenu();break;
    case 'wireless-output': {
      const res = await player.showWirelessOutputPicker();
      if (!res?.ok && res?.reason !== 'cancelled') {
        toast(player.canAirPlay() ? 'Open Control Center to choose an AirPlay speaker.' : 'Use your device’s system audio controls to choose a wireless speaker.');
      }
      break;
    }
    case 'sleep-timer': sleepMenu();break;
    case 'import-local': $('#localFilesInput').click();break;
    case 'collapse-library': store.setSettings({libraryCollapsed:!store.getSettings().libraryCollapsed});applyPreferences();break;
    case 'pin': store.togglePin(el.dataset.id);break;
    case 'library-filter': store.setSettings({libraryFilter:el.dataset.filter});renderSidebar();if(location.hash==='#/library')route({keepScroll:true});break;
    case 'library-sort': openSheet({head:'<div class="sheet-title">Sort your library</div>',items:[['recent','Recently added'],['name','Alphabetical'],['type','Type']].map(([value,label])=>({icon:store.getSettings().librarySort===value?I.check:I.sort,label,fn:()=>{store.setSettings({librarySort:value});renderSidebar();if(location.hash==='#/library')route({keepScroll:true});}}))});break;
    case 'follow-artist': if(activeArtist){const on=store.toggleArtist(activeArtist);el.textContent=on?'Following':'Follow';el.setAttribute('aria-pressed',String(on));toast(on?'Artist added to your library':'Artist removed from your library');}break;
    case 'save-album': if(activeAlbum){const on=store.toggleAlbum(activeAlbum);el.innerHTML=`${on?I.check:I.plus}<span>${on?'Saved':'Save album'}</span>`;el.setAttribute('aria-label',on?'Saved to your library':'Save album');el.setAttribute('aria-pressed',String(on));toast(on?'Album added to your library':'Album removed from your library');}break;
    case 'home-filter': $$('[data-act=home-filter]').forEach(b=>{b.classList.toggle('on',b===el);b.setAttribute('aria-pressed',String(b===el));});$$('[data-home-section=recent]').forEach(x=>x.hidden=el.dataset.filter==='music');break;
    case 'search-filter': if(el.dataset.filter==='playlists')deepPlaylists($('[data-search-section=playlists]'));else if(['songs','artists','albums'].includes(el.dataset.filter))deepSearch(el.dataset.filter);$$('[data-act=search-filter]').forEach(b=>{b.classList.toggle('on',b===el);b.setAttribute('aria-pressed',String(b===el));});$$('[data-search-section]').forEach(x=>{const f=el.dataset.filter,sec=x.dataset.searchSection;x.hidden=f==='all'?sec==='songs-full':!(sec===f||(f==='songs'&&sec==='songs-full'));});break;
    case 'clear-searches': store.clearSearches();if($('#results'))$('#results').innerHTML=browseHome();break;
    case 'mute': if(player.el.volume>0){lastVolume=player.el.volume;player.setVolume(0);}else player.setVolume(lastVolume||.7);vol.value=player.el.volume*100;vol.style.setProperty('--p',vol.value+'%');el.setAttribute('aria-label',player.el.volume?'Mute':'Unmute');el.classList.toggle('on',!player.el.volume);break;
    case 'retry-playback': player.retry();break;
    case 'dismiss-playback-error': player.state.error=null;syncPlayer();break;
    case 'yt-preview': player.fallbackToPreview('', { allowPreview: true });break;
    case 'yt-hide': player.hideEmbed(true);break;
    case 'np-lyrics': openNP('lyrics');break;
    case 'q-up': player.moveQueue(+el.dataset.qi,+el.dataset.qi-1);break;
    case 'q-down': player.moveQueue(+el.dataset.qi,+el.dataset.qi+1);break;
    case 'dj-mic': if(location.hash!=='#/dj'&&!$('#djSheetForm'))openDJSheet();dj.voice.listen();break;
    case 'dj-sheet': openDJSheet();break;
    case 'dj-sheet-send': await sendDJSheet(el.dataset.prompt);break;
    case 'dj-expand': closeSheet();go('#/dj');break;
    case 'dj-suggestion': await dj.start(el.dataset.prompt);break;
    case 'dj-host': await dj.voice.preview(el.dataset.host);syncDJVoice();break;
    case 'search-clear': clearTimeout(searchTimer);$('#globalQ').value='';$('#globalClear').hidden=true;if($('#q')){$('#q').value='';$('#searchClear').hidden=true;runSearch('');}else go('#/search');(matchMedia('(min-width:768px)').matches?$('#globalQ'):$('#q'))?.focus();break;
    case 'connect-step': {const on=el.getAttribute('aria-pressed')!=='true';markStep(el.dataset.device,el.dataset.step,on);if($('#accountSetup'))$('#accountSetup').innerHTML=setupHtml(el.dataset.device);break;}
    case 'account-device': accountDevice=el.dataset.device;if($('#helperSetup'))$('#helperSetup').innerHTML=helperInstallHtml(accountDevice);else $('#accountSetup').innerHTML=setupHtml(accountDevice);break;
    case 'dj-live-remove': dj.disableLive();await dj.liveVoice.removeDownloads();await dj.localModel.removeModel();toast('DJ downloads removed. Your music is kept.');break;
    case 'dj-edit': dj.stop();$('#djPrompt').value=dj.voice.state.transcript;$('#djPrompt').focus();break;
    case 'dj-live-enable': await dj.enableLive().catch(e=>toast(e.message));break;
    case 'dj-live-stop': dj.disableLive();syncLiveDJ();break;
    case 'dj-start': await dj.start();break;
    case 'dj-change': await dj.switchUp();break;
    case 'dj-session': await dj.startSession();break;
    case 'music-video': { const mv=await import('./music-video.js'); await mv.open(player.current()); break; }
    case 'dj-pick': dj.voice.unlockAudio();openDJPicker();break;
    case 'dj-lang': openDJPicker(el.dataset.lang);break;
    case 'dj-talk': store.setSettings({djCommentary:el.dataset.value==='full'});$$('[data-act="dj-talk"]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));break;
    case 'model-load': await dj.localModel.load().catch(e=>toast(e.message));break;
    case 'model-stop': dj.localModel.release();break;
    case 'model-remove': await dj.localModel.removeModel();break;
    case 'more': {
      const row = el.closest('[data-list]');
      const { tracks, meta } = listOf(row.dataset.list);
      const i = +row.dataset.i;
      if (tracks[i]) trackSheet(tracks[i], { ...meta, index: i });
      break;
    }
    case 'play-all': dj.stop();player.playList(visibleTracks(listOf(key).tracks,store.getSettings()), 0, { shuffle: false, intent: 'insta-play' }); break;
    case 'shuffle-all': dj.stop();player.playList(visibleTracks(listOf(key).tracks,store.getSettings()), 0, { shuffle: true, intent: 'insta-play' }); break;
    case 'artist-radio': {
      const tt = toast('Starting radio…');
      try { player.playList(await api.artistRadio(el.dataset.id), 0, { shuffle: false, intent: 'insta-play' }); tt.close(); } catch (e) { tt.set(e.message); }
      break;
    }
    case 'save-list': {
      const { tracks, meta } = listOf(key);
      const name = await ask({ title: 'Save to your library', value: meta.name || 'Playlist', ok: 'Save' });
      if (name) { const p = store.createPlaylist(name, tracks); toast('Saved'); go(`#/my/${p.id}`); }
      break;
    }
    case 'download-list': toggleListDownload(key, el.dataset.keep||''); break;
    case 'new-playlist': {
      const folderId=location.hash.match(/^#\/folder\/(folder[\w-]+)$/)?.[1];
      const name = await ask({ title: 'New playlist', placeholder: 'Playlist name', ok: 'Create' });
      if (name) {const p=store.createPlaylist(name);if(folderId&&store.getFolder(folderId))store.moveToFolder(p.id,folderId);go(`#/my/${p.id}`);}
      break;
    }
    case 'cover-pl': {
      const coverKey=el.dataset.id;
      const choose=()=>{const input=document.createElement('input');input.type='file';input.accept='image/*';
        input.onchange=async()=>{const file=input.files?.[0];if(!file)return;
          try{const url=await coverFromFile(file);if(!store.setPlaylistCover(coverKey,url))throw new Error('That photo couldn’t be saved.');toast('Cover photo updated');route({keepScroll:true});}
          catch(e){toast(e.message||'That photo couldn’t be used');}};
        input.click();};
      if(!store.getPlaylistCover(coverKey)){choose();break;}
      openSheet({head:'<div class="sheet-title">Cover photo</div>',items:[{icon:I.image,label:'Choose a new photo',fn:choose},{icon:I.trash,label:'Remove cover photo',fn:()=>{store.setPlaylistCover(coverKey,null);toast('Cover photo removed');route({keepScroll:true});}}]});
      break;
    }
    case 'rate': await askRating(); break;
    case 'lyric-share': {
      const t = player.current(); if (!t) break;
      const i = Math.max(0, lyr.active), lines = lyr.lines?.length ? lyr.lines.slice(i, i + 2).map((l) => l.text).filter(Boolean) : lyrPlain.split('\n').filter(Boolean).slice(0, 2);
      const accent = getComputedStyle($('#np')).getPropertyValue('--song-color').trim() || '#1ed760';
      toast('Making your lyrics card…');
      try { const r = await share.shareCard(t, { accent, lyric: lines.join('\n') }); if (r === 'downloaded') toast('Lyrics card saved to your downloads'); } catch { toast('The lyrics card couldn’t be made'); }
      break;
    }
    case 'share-song': { const t = listOf(el.dataset.key)?.tracks?.[0]; if (t) songShareSheet(t); break; }
    case 'snake': openSnake(); break;
    case 'new-folder': {const name=await ask({title:'New folder',placeholder:'Folder name',ok:'Create'});if(name)go('#/folder/'+store.createFolder(name).id);break;}
    case 'library-menu': libraryMenu(el.dataset.id);break;
    case 'playlist-menu': playlistMenu({ kind: el.dataset.kind, id: el.dataset.id, key: el.dataset.key }); break;
    case 'folder-move': folderPicker(el.dataset.id);break;
    case 'folder-add': folderAddPicker(el.dataset.id);break;
    case 'import-playlist': {
      const link = await ask({ title: 'Import a Deezer playlist', message: 'Paste a deezer.com playlist link or its number.', placeholder: 'https://www.deezer.com/playlist/…', ok: 'Import' });
      if (!link) break;
      const id = api.parseDeezerPlaylist(link);
      if (!id) { toast('That doesn’t look like a Deezer playlist link'); break; }
      const tt = toast('Importing…', { sticky: true });
      try { const { playlist: p, tracks } = await api.playlist(id); const mine = store.createPlaylist(p.title, tracks); tt.set(`Imported ${plural(tracks.length, 'song')}`); go(`#/my/${mine.id}`); }
      catch (e) { tt.set(`Import failed: ${e.message}`); }
      tt.close(3000);
      break;
    }
    case 'rename-pl': {
      const p = store.getPlaylist(el.dataset.id);
      const name = p && (await ask({ title: 'Rename playlist', value: p.name, ok: 'Save' }));
      if (name) store.renamePlaylist(p.id, name);
      break;
    }
    case 'delete-pl': {
      const p = store.getPlaylist(el.dataset.id);
      if (p && (await confirmBox('Delete playlist?', `“${p.name}” will be removed from this device.`))) { store.deletePlaylist(p.id); go('#/library'); }
      break;
    }
    case 'sheet-pick': { const fn = sheetFns[+el.dataset.si]; closeSheet(); if(fn)await fn(); break; }
    case 'sheet-close': closeSheet(); break;
    case 'retry': route(); break;
    // player
    case 'toggle': if(!jamGuestControl('toggle'))player.toggle(); break;
    case 'next': if(!jamGuestControl('next'))player.next(); break;
    case 'prev': if(!jamGuestControl('prev'))player.prev(); break;
    case 'jam-start': {const p=jamProfile();jam.start(p);go('#/jam');break;}
    case 'jam-join': {const code=($('#jamCode')?.value||'').trim().toUpperCase();if(!validJamCode(code))return toast('Enter the 6-character Jam code.');jam.join(code,jamProfile());go('#/jam');break;}
    case 'jam-leave': if(await confirmBox(jam.host?'End this Jam?':'Leave this Jam?',jam.host?'Everyone will stop listening along.':'Your music keeps playing on this device.',jam.host?'End Jam':'Leave'))jam.leave();break;
    case 'jam-share': {const url=jamLink(jam.code);if(navigator.share)navigator.share({title:'Join my Jam on Spot+',text:'Listen along with me: code '+jam.code,url}).catch(()=>{});else navigator.clipboard?.writeText(url).then(()=>toast('Jam link copied'));break;}
    case 'links-add': {const field=$('#spotifyLinksField'),status=$('#linksStatus');if(!field?.value.trim())return toast('Paste a Spotify link first.');el.disabled=true;status.textContent='Reading from Spotify…';
      try{const added=await addLinks(field.value);field.value='';toast('Linked: '+added.join(', '));await route({keepScroll:true});syncAvatars();}catch(e){status.textContent=e.message;}finally{el.disabled=false;}break;}
    case 'links-paste': {const field=$('#spotifyLinksField');try{const text=await navigator.clipboard.readText();if(!/spotify/i.test(text))return toast('Copy a Spotify link first, then tap Paste.');field.value=(field.value.trim()+'\n'+text).trim();$('[data-act="links-add"]')?.click();}catch{toast('Long-press the box and choose Paste.');field.focus();}break;}
    case 'notify-enable': {const p=await Notification.requestPermission().catch(()=>'denied');toast(p==='granted'?'Notifications are on.':'Notifications stay off. You can allow them later in your settings.');if(p==='granted')notify.show({title:'Notifications are on',body:'You’ll hear about new releases and your weekly recap.'},'welcome');route({keepScroll:true});break;}
    case 'open-landing': showLanding({qr:landingQR,getPrompt:()=>installEvt,usedPrompt:()=>{installEvt=null;},standalone:isStandalone(),onShow:()=>refreshLive()});break;
    case 'links-clear': if(await confirmBox('Remove Spotify links?','Rewind keeps the history it already saved.','Remove')){await clearLinks();route({keepScroll:true});}break;
    case 'jam-open': closeSheet();go('#/jam');break;
    case 'jam-react': jam.react(el.dataset.emoji);break;
    case 'shuffle': player.toggleShuffle(); break;
    case 'repeat': player.cycleRepeat(); break;
    case 'access-unlock': openAccessPrompt(); break;
    case 'share-spotplus': shareSpotPlus(); break;
    case 'share-spotplus-card': shareSpotPlusCard(); break;
    case 'like-current': { const t = player.current(); if (t) toast(store.toggleLike(t) ? 'Added to Liked Songs' : 'Removed from Liked Songs'); break; }
    case 'np-open': openNP(); break;
    case 'np-close': closeNP(); break;
    case 'studio-back':
      if(history.state?.themeParent)history.back();
      else go('#/themes');
      break;
    case 'studio-reset':
      studio.search='';
      route();
      break;
    case 'ui-style': {
      const style=uiEngine.normalizeUISettings({uiStyle:el.dataset.style}).uiStyle;
      store.setSettings({uiStyle:style});
      applyPreferences();
      $$('.st-room [data-act="ui-style"]').forEach(button=>{
        const on=button.dataset.style===style;
        button.setAttribute('aria-pressed',String(on));
        if(button.classList.contains('st-card')){
          const title=button.querySelector('.st-name');
          title.querySelector('b')?.remove();
          if(on)title.insertAdjacentHTML('beforeend','<b>✓</b>');
        }
      });
      $$('.st-card[aria-current]').forEach(link=>link.removeAttribute('aria-current'));
      break;
    }
    case 'drive-toggle': {
      const on = !store.getSettings().drivingMode;
      store.setSettings({ drivingMode: on });
      applyPreferences();
      el.setAttribute('aria-pressed', String(on));
      toast(on ? 'Driving layout on. This is not CarPlay or Android Auto.' : 'Driving layout off');
      break;
    }
    case 'immersive-toggle': {
      const on = !store.getSettings().immersive;
      store.setSettings({ immersive: on });
      applyPreferences();
      el.setAttribute('aria-pressed', String(on));
      toast(on ? 'Quieter player on. Tap the cover to show the controls.' : 'Quieter player off');
      break;
    }
    case 'pack-export': {
      const s = store.getSettings();
      downloadJson(exportPack(s, Object.keys(uiEngine.UI_STYLES)), 'spotplus-theme.json');
      break;
    }
    case 'pack-import':
      document.getElementById('themePackFile')?.click();
      break;
    case 'interface-rule': {
      const rules = RULE_PRESETS[el.dataset.rule] || [];
      store.setSettings({ interfaceRules: rules });
      ruleContext = '';
      applyInterfaceRule();
      route({keepScroll:true});
      toast(rules.length ? 'Automatic look on' : 'Automatic look off');
      break;
    }
    case 'np-fx': fxSheet(); break;
    case 'audio-export': downloadJson(exportAudioPack(dsp.getDSP()), 'spotplus-sound.json'); break;
    case 'audio-import': document.getElementById('audioPackFile')?.click(); break;
    case 'apply-profile': {
      const profile = listeningProfile(el.dataset.profile);
      if (!profile) break;
      store.setSettings({ ...profile.settings, listeningProfile: profile.id });
      if (profile.preset) dsp.applyEQPreset(profile.preset);
      if (profile.dsp && Object.keys(profile.dsp).length) dsp.setDSP(profile.dsp);
      applyPreferences();
      toast(profile.label);
      if (location.hash.startsWith('#/profiles')) route({ keepScroll: true });
      break;
    }
    case 'ab-save': {
      try { writeAbSlot(el.dataset.slot, dsp.getDSP()); toast(`Saved ${String(el.dataset.slot || '').toUpperCase()}`); }
      catch (err) { toast(err.message || 'Could not save that side'); }
      break;
    }
    case 'ab-hear': {
      const saved = readAb()[el.dataset.slot];
      if (!saved) { toast('Save that side first'); break; }
      dsp.setDSP(saved);
      fxSheet(true);
      toast(`Hearing ${String(el.dataset.slot || '').toUpperCase()}`);
      break;
    }
    case 'eq-bands': audioStudioState.simple = el.dataset.mode === '5'; fxSheet(true); break;
    case 'fx-speed': fx.set({ speed: Number(el.dataset.speed) }); fxSheet(true); break;
    case 'pl-health': {
      const list = store.getPlaylist(el.dataset.id);
      if (!list) break;
      const health = playlistHealth(list.tracks);
      const names = health.duplicates.slice(0, 8).map((d) => `${d.title} — ${d.artist}`).join('\n');
      openSheet({
        head: '<div class="sheet-title">Playlist check</div>',
        body: `<p>${health.count} songs. ${health.duplicates.length} repeat the same title and artist. ${health.explicit} marked explicit. ${health.missingDuration} have no length.</p>${names ? `<pre class="settings-note">${esc(names)}</pre>` : ''}<p class="settings-note">Nothing was removed. This does not check whether a song will play.</p>`,
      });
      break;
    }
    case 'home-move': {
      store.setSettings({ homeLayout: moveHomeModule(store.getSettings().homeLayout, el.dataset.id, Number(el.dataset.dir)) });
      route({ keepScroll: true });
      break;
    }
    case 'home-hide': {
      store.setSettings({ homeLayout: toggleHomeModule(store.getSettings().homeLayout, el.dataset.id) });
      route({ keepScroll: true });
      break;
    }
    case 'home-reset': store.setSettings({ homeLayout: null }); route({ keepScroll: true }); break;
    case 'doctor-export': {
      let estimate = null;
      try { estimate = await navigator.storage?.estimate?.(); } catch { estimate = null; }
      const report = buildDoctorReport({ version: APP_VERSION, caps: detectAudioCaps(), settings: store.getSettings(), dspState: dsp.getDSP(), storage: estimate });
      const text = JSON.stringify(report, null, 2);
      try { await navigator.clipboard.writeText(text); toast('Report copied. It leaves out your name and account.'); }
      catch { downloadJson(report, 'spotplus-doctor.json'); }
      break;
    }
    case 'dsp-tab': audioStudioState.tab = el.dataset.tab || 'eq'; fxSheet(true); break;
    case 'eq-select-band': audioStudioState.selectedBand = Number(el.dataset.band) || 0; fxSheet(true); break;
    case 'eq-preset': dsp.applyEQPreset(el.dataset.preset); fxSheet(true); break;
    case 'eq-reset': dsp.applyEQPreset('flat'); fxSheet(true); toast('Equalizer reset to flat'); break;
    case 'eq-save-preset': {
      const name = await ask({ title: 'Save EQ preset', placeholder: 'e.g. Late Night Bass', ok: 'Save' });
      if (name) { dsp.saveUserEQPreset(name, dsp.getDSP().bands); fxSheet(true); toast(`Saved "${name}"`); }
      break;
    }
    case 'autoeq-form': audioStudioState.autoEqForm = el.dataset.form || ''; fxSheet(true); break;
    case 'autoeq-pick': {
      const id = el.dataset.id;
      const cur = dsp.getDSP();
      if (cur.autoEqEnabled && cur.autoEqId === id) {
        dsp.applyAutoEqProfile('');
        toast('Headphone correction off');
      } else {
        dsp.applyAutoEqProfile(id);
        const p = autoeq.findProfile(id);
        if (p) toast(`Applied ${p.name}`);
      }
      fxSheet(true);
      break;
    }
    case 'autoeq-clear': dsp.applyAutoEqProfile(''); fxSheet(true); toast('Headphone correction off'); break;
    case 'autoeq-import': {
      const raw = await ask({ title: 'Import AutoEq ParametricEQ.txt', message: 'Paste Preamp and Filter lines from any AutoEq profile.', placeholder: 'Preamp: -4.2 dB\nFilter 1: ON PK Fc 105 Hz Gain -2.0 dB Q 0.7', ok: 'Import' });
      if (raw) {
        try {
          const parsed = autoeq.parseParametricEQText(raw, 'Custom Headphones');
          const saved = autoeq.saveCustomProfile(parsed);
          dsp.applyAutoEqProfile(saved.id);
          fxSheet(true);
          toast(`Imported ${saved.name}`);
        } catch (err) { toast(err.message); }
      }
      break;
    }
    case 'dsp-reset': dsp.resetDSP(); fxSheet(true); toast('All DSP settings reset'); break;
    case 'ly-translate': {
      const cur = store.getSettings().lyricsTranslation || 'off';
      const next = cur === 'off' ? 'bilingual' : cur === 'bilingual' ? 'translated' : 'off';
      store.setSettings({ lyricsTranslation: next });
      applyPreferences();
      await renderActiveLyricsBody();
      break;
    }
    case 'week-play': { const list = weekState?.topSongs || []; if (list.length) await playFound(list, Math.min(+el.dataset.i || 0, list.length - 1), 'Your week'); break; }
    case 'week-share': await shareWeek(); break;
    case 'taste-artist': tasteArtistSheet(el.dataset.name || ''); break;
    case 'taste-show': taste.showArtist(el.dataset.name || ''); toast('Back in your recommendations'); route({ keepScroll: true }); break;
    case 'taste-include': { const t = taste.activeControls().songs[+el.dataset.i]; if (t) { taste.includeSong(t); toast('Back in your taste profile'); route({ keepScroll: true }); } break; }
    case 'blend-invite': await inviteBlend(); break;
    case 'blend-back': { const url = await blendLink(blendView?.history); if (!url) { toast('Like or play a few songs first.'); break; } const text = `My side of our Spot+ Blend${blendView ? ` (${blendView.b.match}% match)` : ''}`; if (navigator.share) navigator.share({ title: 'Our Spot+ Blend', text, url }).catch(() => {}); else navigator.clipboard?.writeText(url).then(() => toast('Your Blend link is copied')); break; }
    case 'blend-play': { const list = blendView?.b.tracks || []; if (list.length) await playFound(list, Math.min(+el.dataset.i || 0, list.length - 1), 'Blend'); break; }
    case 'blend-save': { if (!blendView) break; toast('Building your Blend playlist…'); const tracks = await playableTracks(blendView.b.tracks); if (!tracks.length) { toast('No songs could be found.'); break; } const pl = store.createPlaylist(`You + ${blendView.friend.name}`, tracks); toast(`Saved “${pl.name}” with ${plural(tracks.length, 'song')}`, { action: { label: 'Open', fn: () => go('#/my/' + pl.id) } }); break; }
    case 'np-info': { const t = player.current(); if (t) showSongInfo(t); break; }
    case 'ly-pronounce': {
      store.setSettings({ lyricsPronounce: store.getSettings().lyricsPronounce === false });
      await renderActiveLyricsBody();
      break;
    }
    case 'ly-delay': {
      const steps = [-200, 0, 200, 400, 600];
      const cur = Number(store.getSettings().lyricsDelayMs) || 0;
      const next = steps[(steps.indexOf(cur) + 1) % steps.length];
      store.setSettings({ lyricsDelayMs: next });
      applyPreferences();
      await renderActiveLyricsBody();
      toast(next ? `Lyrics offset: ${next > 0 ? '+' : ''}${next} ms` : 'Lyrics timing synced');
      break;
    }
    case 'ly-size': {
      const sizes = ['small', 'medium', 'large', 'xlarge'];
      const cur = store.getSettings().lyricsSize || 'medium';
      const next = sizes[(sizes.indexOf(cur) + 1) % sizes.length];
      store.setSettings({ lyricsSize: next });
      applyPreferences();
      break;
    }
    case 'fx-preset': fx.usePreset(el.dataset.preset); fxSheet(true); break;
    case 'fx-room': fx.set({room:el.dataset.room}); fxSheet(true); break;
    case 'fx-toggle': fx.set({[el.dataset.key]:!fx.get()[el.dataset.key]}); fxSheet(true); break;
    case 'mix-sheet': mixSheet(key || ''); break;
    case 'mix-toggle': {
      const cur = automix.normalizeMixSettings(store.getSettings());
      const nextSec = cur.enabled ? 0 : (lastMixSec || 6);
      applyMixSettings(nextSec, cur.preferredStyle, cur.curve);
      mixSheet(el.dataset.key || '', true);
      break;
    }
    case 'mix-style': {
      const cur = automix.normalizeMixSettings(store.getSettings());
      const nextSec = cur.enabled ? cur.seconds : (lastMixSec || 6);
      applyMixSettings(nextSec, el.dataset.style, cur.curve);
      mixSheet(el.dataset.key || '', true);
      break;
    }
    case 'mix-curve': {
      const cur = automix.normalizeMixSettings(store.getSettings());
      const nextSec = cur.enabled ? cur.seconds : (lastMixSec || 6);
      applyMixSettings(nextSec, cur.preferredStyle, el.dataset.curve);
      mixSheet(el.dataset.key || '', true);
      break;
    }
    case 'mix-play-list': {
      const tracks = visibleTracks(listOf(key).tracks, store.getSettings());
      if (!tracks.length) return toast('No playable songs in this list');
      const cur = automix.normalizeMixSettings(store.getSettings());
      if (!cur.enabled) applyMixSettings(lastMixSec || 6, cur.preferredStyle);
      dj.stop();
      closeSheet();
      if (player.playList(tracks, 0, { shuffle: false, mix: true, intent: 'insta-play' }) === false) break;
      toast(`Mixing ${tracks.length} songs · ${automix.MIX_MODES[cur.preferredStyle]?.label || 'Smart Mix'}`);
      break;
    }
    case 'mix-queue': {
      const cur = automix.normalizeMixSettings(store.getSettings());
      if (!cur.enabled) applyMixSettings(lastMixSec || 6, cur.preferredStyle);
      const reordered = player.mixQueue();
      closeSheet();
      toast(reordered ? 'Queue mixed for smooth flow' : 'Mix transitions enabled for upcoming songs');
      break;
    }
    case 'mix-song-radio': {
      const t = player.current();
      closeSheet();
      if (t) {
        const cur = automix.normalizeMixSettings(store.getSettings());
        if (!cur.enabled) applyMixSettings(lastMixSec || 6, cur.preferredStyle);
        await startRadio(t);
      }
      break;
    }
    case 'sing-along': {const on=fx.get().vocals>0;fx.set(on?{vocals:0,preset:'custom'}:{...fx.fromPreset('karaoke')});const b=$('.sing-btn');if(b){b.classList.toggle('on',!on);b.querySelector('span').textContent=!on?'Singing along':'Sing along';}karaokeLoop();if(!on&&fx.isBlocked())toast('This song’s audio server doesn’t allow the vocal remover. Lyrics still highlight as you sing.');break;}
    case 'link-devices': devicesSheet(); break;
    case 'copy-pair': navigator.clipboard?.writeText(libsync.pairLink(appBase(),syncKey())).then(()=>toast('Link copied. Open it on your other device.'),()=>toast('Couldn’t copy. Scan the code instead.')); break;
    case 'stop-sync': libsync.stopSync(); closeSheet(); toast('This device stopped syncing.'); break;
    case 'pcheck-start': pcheck.startCheck(APP_VERSION);toast('Playback check started. Play some music, lock your phone and listen.');route({keepScroll:true});break;
    case 'pcheck-stop': pcheck.stopCheck();route({keepScroll:true});break;
    case 'pcheck-copy': {const r=pcheck.checkState();const text=pcheck.reportText(r)+'\n\n'+(await import('./playback-log.js')).playbackLog().slice(-40).join('\n');navigator.clipboard?.writeText(text).then(()=>toast('Result copied. Paste it to the developer.'),()=>openSheet({title:'Playback check',body:`<textarea class="report-text" readonly rows="14">${esc(text)}</textarea>`}));break;}
    case 'acct-mode': acct={...acct,mode:el.dataset.mode,step:'name',error:'',username:acctVal('acctUser')||acct.username};route({keepScroll:true});break;
    case 'acct-start': {const u=acctVal('acctUser');acct.username=u;await acctRun(async()=>{const r=await account.startSignup(u);acct={...acct,username:r.username,secret:r.secret,uri:r.uri,step:'scan'};});break;}
    case 'acct-create': {const c=acctVal('acctCode');await acctRun(async()=>{const r=await account.finishSignup(acct.username,c);acct={...acct,backup:r.backup,step:'codes',secret:'',uri:''};runAccountSync({first:true});});break;}
    case 'acct-signin': {const u=acctVal('acctUser'),c=acctVal('acctCode');acct.username=u;await acctRun(async()=>{const r=await account.signIn(u,c);acct={...acct,step:'name',info:null};toast(r.usedBackup?`Signed in with a backup code. ${r.backupLeft} left; make new ones on this page.`:'Signed in. Bringing your stuff over…');await runAccountSync({first:true,quiet:false});});break;}
    case 'acct-copy-codes': navigator.clipboard?.writeText('Spot+ backup codes for @'+acct.username+'\n'+acct.backup.join('\n')).then(()=>toast('Backup codes copied'),()=>toast('Couldn’t copy. Save them as a file instead.'));break;
    case 'acct-save-codes': {const b=new Blob(['Spot+ backup codes for @'+(acct.username||account.accountState()?.username||'')+'\nEach code signs you in once.\n\n'+acct.backup.join('\n')+'\n'],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='spotplus-backup-codes.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break;}
    case 'acct-done': acct={...acct,backup:[],step:'name',info:null,devices:null};toast('You’re all set. Sign in with the same username on your other devices.');route();break;
    case 'acct-copy-secret': navigator.clipboard?.writeText(acct.secret).then(()=>toast('Setup key copied. Paste it into your authenticator app.'),()=>toast('Couldn’t copy. Type the key in instead.'));break;
    case 'acct-revoke': {const id=el.dataset.id;await acctRun(async()=>{await account.revokeDevice(id);acct.devices=null;toast('That device is signed out.');});break;}
    case 'acct-sync': await acctRun(async()=>{const ok=await runAccountSync({quiet:false});acct.info=null;if(ok)toast('Synced');});break;
    case 'acct-signout': await account.signOut();acct={mode:'signin',step:'name',username:'',secret:'',uri:'',backup:[],error:'',busy:false,info:null};toast('Signed out on this device. Your music here stays.');route();break;
    case 'acct-newcodes': {const c=acctVal('acctCode');await acctRun(async()=>{const r=await account.newBackupCodes(c);acct={...acct,backup:r.backup,step:'codes',username:account.accountState()?.username||''};});break;}
    case 'acct-delete': {const c=acctVal('acctCode');if(!/^\d{6}$/.test(c)){acct.error='Type the current 6-digit code from your authenticator first.';route({keepScroll:true});break;}if(!confirm('Delete your Spot+ account? Your synced copy is erased. The music on this device stays.'))break;await acctRun(async()=>{await account.deleteAccount(c);acct={...acct,info:null};toast('Your account is deleted.');});break;}
    case 'pair-confirm': {try{localStorage.setItem('spotplus.syncKey',el.dataset.key);localStorage.setItem('spotplus.librarySync',JSON.stringify({syncedAt:0}));}catch{}libDirty=true;toast('Linking…');await runLibrarySync();pullSpotifyStats({force:true});toast('This device is linked. Your library stays in sync.');go('#/library');break;}
    case 'share-pl': shareSheet(el.dataset.id); break;
    case 'copy-collab': navigator.clipboard?.writeText(el.dataset.link).then(()=>toast('Invite link copied'),()=>toast('Couldn’t copy. Scan the code instead.')); break;
    case 'stop-collab': store.updatePlaylist(el.dataset.id,x=>{delete x.collab;},{remote:true}); closeSheet(); toast('Stopped sharing on this device'); route({keepScroll:true}); break;
    case 'gen-run': runGenerator(!!el.dataset.again); break;
    case 'gen-set': {const raw=el.dataset.value;genOpts[el.dataset.key]=/^\d+$/.test(raw)?Number(raw):raw;saveGen();route({keepScroll:true});break;}
    case 'gen-vibe': {const v=el.dataset.vibe;genOpts.vibes=genOpts.vibes.includes(v)?genOpts.vibes.filter(x=>x!==v):[...genOpts.vibes,v];saveGen();route({keepScroll:true});break;}
    case 'gen-genre': {const id=Number(el.dataset.id);genOpts.genres=genOpts.genres.some(g=>g.id===id)?genOpts.genres.filter(g=>g.id!==id):[...genOpts.genres,{id,name:el.dataset.name}];saveGen();route({keepScroll:true});break;}
    case 'gen-add': {const item=genFound[el.dataset.type]?.[+el.dataset.i];if(item){const list=genOpts[el.dataset.type];if(!list.some(x=>String(x.id)===String(item.id)))list.push(el.dataset.type==='songs'?{id:item.id,title:item.title,artist:item.artist,artistId:item.artistId,cover:item.cover,duration:item.duration}:el.dataset.type==='artists'?{id:item.id,name:item.name,picture:item.picture}:{id:item.id,name:item.name});saveGen();}route({keepScroll:true});break;}
    case 'gen-remove': {genOpts[el.dataset.type].splice(+el.dataset.i,1);saveGen();route({keepScroll:true});break;}
    case 'gen-save': {if(!genResult)break;const p=store.createPlaylist(genResult.name,genResult.tracks);toast(`Saved “${genResult.name}”`);go('#/my/'+p.id);break;}
    case 'changelog': changelogMod().then(m=>whatsNew(m.CHANGELOG)).catch(()=>{}); break;
    case 'playback-report': {
      const [{telemetry},{playbackLog}]=await Promise.all([import('./playback-telemetry.js'),import('./playback-log.js')]);
      const snap=telemetry.snapshot(),set=store.getSettings(),cur=player.current();
      const lat=Object.entries(snap.latencies).filter(([,v])=>v.n).map(([k,v])=>`${k}: median ${Math.round(v.p50)} ms, p95 ${Math.round(v.p95)} ms (${v.n})`);
      const c=snap.counters;
      const text=[`Spot+ ${APP_VERSION} playback report, ${new Date().toString().slice(0,24)}`,
        `Device: ${navigator.userAgent}`,`Installed: ${isStandalone()?'yes':'no'} · online: ${navigator.onLine!==false} · screen: ${document.hidden?'off':'on'}`,
        `Settings: source ${set.source||'auto'}, preload next ${set.preloadNext!==false?'on':'off'}, quality ${set.quality||'high'}, crossfade ${set.automix||'0'} s`,
        `Audio effects: ${(()=>{try{const d=dsp.getDSP(),on=[];if(d.enabled&&!d.pureAudio){if(d.autoEqEnabled&&d.autoEqId)on.push('AutoEq');if(d.eqEnabled&&d.bands?.some(b=>Math.abs(b.gain)>=.05))on.push('EQ');if(Math.abs(d.preampDb||0)>=.05)on.push('preamp');if(d.loudnessNorm)on.push('volume leveling');if(d.compressorEnabled)on.push('compressor');if((d.bassEnhanceDb||0)>=.1)on.push('bass boost');if(Math.abs((d.stereoWidth??100)-100)>=1)on.push('stereo width');if(d.crossfeedEnabled)on.push('crossfeed');if(Math.abs(d.balance||0)>=.02)on.push('balance');}const f=fx.get();if(f.bass)on.push('bass');if(f.reverb)on.push('reverb');if(f.eightD)on.push('8D');if(f.lofi)on.push('lo-fi');if(f.vocals)on.push('sing-along');if(f.speed&&f.speed!==1)on.push('speed '+f.speed+'×');return on.length?on.join(', ')+' (the song switches players when the screen locks)':'none';}catch{return '?';}})()}`,
        `Now: ${cur?`"${cur.title}" by ${cur.artist}, ${player.isPlaying()?'playing':'paused'} at ${Math.round(player.position())}s, phase ${player.state.phase}, via ${player.state.source?.kind||'-'}`:'nothing loaded'}`,
        `Instant starts (under 0.5 s): ${c.fastStarts}/${c.startsSucceeded} · from a saved opening: ${c.introStarts} · openings saved: ${introCount()}`,
        `Starts: ${c.startsSucceeded}/${c.startsAttempted} · stalls ${c.stalls} · recoveries ${c.recoveriesSucceeded}/${c.recoveriesAttempted} · failures ${JSON.stringify(c.failureBreakdown)}`,
        `Storage: ${(()=>{let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||'').length;}}catch{}return Math.round(n/1024)+' KB in local storage';})()} · account: ${account.signedIn()?'signed in, synced '+(account.accountState()?.syncedAt?new Date(account.accountState().syncedAt).toTimeString().slice(0,8):'never')+(account.accountState()?.lastError?', last error: '+account.accountState().lastError:''):'signed out'} · library: ${store.getLikes().length} likes, ${store.getPlaylists().length} playlists, Spotify import ${store.getSpotifyAccount()?'yes':'no'}`,
        ...lat,'Relay regions: '+api.relayReport().join(' · '),'','Recent player steps (newest first):',...playbackLog().reverse()].join('\n');
      try{await navigator.clipboard.writeText(text);toast('Playback report copied. Paste it to the developer.');}
      catch{openSheet({title:'Playback report',body:`<textarea class="report-text" readonly rows="14">${esc(text)}</textarea><p class="settings-note">Select all and copy.</p>`});}
      break;
    }
    case 'check-update': {
      const t=toast('Checking for updates…',{sticky:true});
      const isNewer=(a,b)=>{const pa=String(a||'').split('.').map(Number),pb=String(b||'').split('.').map(Number);for(let i=0;i<Math.max(pa.length,pb.length);i++){const d=(pa[i]||0)-(pb[i]||0);if(d)return d>0;}return false;};
      try{
        const parseVer=txt=>txt.match(/version:\s*'([\d.]+)'/)?.[1]||null;
        const [localVer,remoteVer]=await Promise.all([
          fetch('./js/changelog.js',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(parseVer).catch(()=>null),
          fetch('https://raw.githubusercontent.com/coye2/spot-plus/main/js/changelog.js',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.text():'').then(parseVer).catch(()=>null),
        ]);
        // Only the version the website actually serves can be installed. GitHub can be ahead of the site while a
        // release is still publishing (or GitHub's publishing is down): then say it's on its way instead of
        // clearing the app's files and reloading into the same version.
        const latest=localVer;
        const reg=await navigator.serviceWorker?.getRegistration();
        if(remoteVer&&isNewer(remoteVer,APP_VERSION)&&!(latest&&isNewer(latest,APP_VERSION))){
          t.set(`${remoteVer} is on its way. It installs by itself as soon as it’s live, usually within a few minutes.`);t.close(5000);
        }else if(latest&&isNewer(latest,APP_VERSION)){
          t.set(`Updating to ${latest}…`);
          if('caches' in window){const ks=await caches.keys().catch(()=>[]);await Promise.all(ks.filter(k=>k.startsWith('spotplus-shell-')).map(k=>caches.delete(k).catch(()=>{})));}
          const ready=new Promise(res=>{navigator.serviceWorker?.addEventListener('controllerchange',res,{once:true});setTimeout(res,window.__SPOTPLUS_PREVIEW__?1200:8000);});
          await reg?.update().catch(()=>{});await ready;location.reload();
        }else if(window.__SPOTPLUS_PREVIEW__){
          await reg?.update().catch(()=>{});
          t.set(`You’re on the latest preview (${APP_VERSION})`);t.close(2500);
        }else{t.set(`You’re up to date (${APP_VERSION})`);t.close(2500);}
      }catch{t.set('Couldn’t check right now. Try again in a moment.');t.close(3000);}
      break;}
    case 'follow-show': {const s=await spoken.show(el.dataset.feed).catch(()=>null);if(s){const on=spoken.toggleFollow({...s,feed:el.dataset.feed});toast(on?'Following':'Unfollowed');route({keepScroll:true});}break;}
    case 'skip-back': player.seek(player.position()-15); break;
    case 'skip-fwd': player.seek(player.position()+30); break;
    case 'np-more': { const t = player.current(); if (t) trackSheet(t); break; }
    case 'np-tab': setNPMode(el.dataset.mode); break;
    case 'canvas-cover': canvasPreference=false;setCanvasEnabled(false);setNPMode('art');break;
    case 'canvas-enable': canvasPreference=true;setCanvasEnabled(true);setNPMode('art',{retryCanvas:true});break;
    case 'np-queue': openNP('queue'); break;
    case 'np-artist': { const t = player.current(); if (t) await openArtistOf(t); break; }
    // Desktop player bar: the artist name opens their page and the title opens the album, like Spotify. On phones
    // the whole bar still opens Now Playing.
    case 'bar-artist': case 'bar-title': {
      const t = player.current();
      if (!t || !matchMedia('(min-width: 768px)').matches) { handleAct('np-open', el); break; }
      if (act === 'bar-title' && t.albumId) go(`#/album/${t.albumId}`); else await openArtistOf(t);
      break;
    }
    case 'q-jump': player.playIndex(+el.dataset.qi); break;
    case 'q-remove': player.removeAt(+el.dataset.qi); break;
    case 'q-clear': player.clearUpNext(); break;
    case 'ly-seek': player.seek(+el.dataset.t); lyrUserScroll = 0; break;
    // settings
    case 'test-sources': {
      const out = $('#testOut');
      out.innerHTML = '<p class="muted">Testing…</p>';
      try {
        const r = await api.testInstances();
        out.innerHTML = `<div class="tests">${r.map((x) => `<div class="${x.ok ? 'ok' : 'bad'}"><span>${x.ok ? '●' : '○'} ${esc(api.host(x.base))}</span><small>${x.kind} · ${x.ok ? x.ms + ' ms' : esc(x.err)}</small></div>`).join('')}</div>`;
      } catch (e) { out.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
      break;
    }
    case 'clear-matches': api.clearStreamCache();store.clearVideoCache(); toast('Song matches reset'); break;
    case 'export': exportBackup(); break;
    case 'lockscreen-fix': showLockScreenFix(); break;
    case 'download-library': downloadWholeLibrary(); break;
    case 'clear-downloads':
      if (await confirmBox('Delete all downloads?', 'Downloaded songs will need internet again.')) { await player.clearDownloads(); toast('Downloads deleted'); route({ keepScroll: true }); }
      break;
    case 'install':
      if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; el.hidden = true; }
      break;
    case 'profile-photo-change':
      $('#profilePhotoInput')?.click();
      break;
    case 'profile-photo-spotify':
      await photo.clearPhoto();
      syncAvatars();
      await route({keepScroll:true});
      toast('Spotify profile photo restored');
      break;
    case 'bg-pick': {
      const cur = scene.normalizeScene(store.getSettings().scene);
      const next = scene.sceneFor(el.dataset.kind, el.dataset.id, cur);
      store.setSettings({ scene: next });
      // Update in place so the list keeps its scroll spot and live search results.
      scene.apply(store.getSettings());
      scene.markPicked(document, next);
      break;
    }
    case 'bg-link': {
      // Pinterest and Google have no public search for other apps: paste a pin or an image result instead.
      const link = await ask({ title: 'Add a picture from a link', placeholder: 'Pinterest pin, Google Images result, or image link', ok: 'Use as background' });
      if (!link) break;
      try {
        const item = await scene.pictureFromLink(link);
        const next = scene.sceneFor('catalog', item.id, scene.normalizeScene(store.getSettings().scene));
        store.setSettings({ scene: next });
        scene.apply(store.getSettings());
        toast(`${item.category} picture set as your background`);
        route({ keepScroll: true });
      } catch (e) { toast(e.message || 'That link couldn’t be used'); }
      break;
    }
    case 'bg-clear':
      store.setSettings({ scene: null });
      route({ keepScroll: true });
      break;
    case 'bg-upload':
      $('#bgUpload').click();
      break;
    case 'bg-delete': {
      const id = el.dataset.id;
      await scene.removeUpload(id);
      if (store.getSettings().scene?.id === id) store.setSettings({ scene: null });
      route({ keepScroll: true });
      toast('Background removed');
      break;
    }
    case 'bg-reset-search': {
      const search = $('#bgSearch');
      if (search) {
        search.value = '';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        search.focus();
      }
      break;
    }
    case 'spotify-pkce-connect': {
      const clientId = (store.getSettings().spotifyClientId || '').trim();
      try {
        const res = await player.spotifyPlayback.connectAccount({ clientId });
        if (res?.flow !== 'redirect') {
          toast(`Spotify: ${res.label}`);
          route({ keepScroll: true });
        }
      } catch (err) {
        toast(err?.message || 'Could not connect Spotify.');
      }
      break;
    }
    case 'spotify-pkce-disconnect':
      player.spotifyPlayback.disconnectAccount();
      toast('Spotify Official Playback disconnected');
      route({ keepScroll: true });
      break;
    case 'spotify-copy-redirect': {
      const uri = player.spotifyPlayback.getStatusSnapshot().redirectUri;
      try {
        await navigator.clipboard?.writeText(uri);
        toast('Redirect URI copied');
      } catch {
        toast(uri);
      }
      break;
    }
  }
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (a) { e.preventDefault(); Promise.resolve(handleAct(a.dataset.act, a)).catch(err=>toast(err.message)); return; }
  const row = e.target.closest('[data-list]');
  if (row && !e.target.closest('a')) {
    const { tracks } = listOf(row.dataset.list);
    const i = +row.dataset.i;
    if(tracks[i])handleAct('track-play',{dataset:{key:row.dataset.list,i:String(i)}}).catch(err=>toast(err.message));
  }
});
document.addEventListener('change',e=>{if(e.target.id==='jamControl')jam.setGuestControl(e.target.checked);});
document.addEventListener('input', (e) => {
  if (['q','globalQ'].includes(e.target.id)) {clearTimeout(searchTimer);const q=e.target.value.trim();if($('#q')&&e.target.id!=='q')$('#q').value=q;if(e.target.id!=='globalQ')$('#globalQ').value=q;$('#globalClear').hidden=!q;if($('#searchClear'))$('#searchClear').hidden=!q;if($('#results')){++searchTok;searchTimer=setTimeout(()=>runSearch(q),q.length<3?160:110);}}
  if(e.target.id==='folderQ'&&$('#folderItems'))$('#folderItems').innerHTML=renderLibraryItems({folderId:$('#folderItems').dataset.folderId,query:e.target.value});
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if(t.dataset.rewindFilter){rewindFilters[t.dataset.rewindFilter]=t.value;route({keepScroll:true});return;}
  if(t.id==='rewindImport'&&t.files.length){
    t.disabled=true;const status=$('#rewindImportStatus');
    try{const n=await importRewind([...t.files],message=>{status.textContent=message;});await route({keepScroll:true});toast(`Added ${n.toLocaleString()} listens. Duplicates skipped.`);}catch(error){status.textContent=error.message;t.disabled=false;t.value='';}return;
  }
  if (t.id === 'pureAudio') { dsp.setDSP({ pureAudio: !!t.checked }); toast(t.checked ? 'Pure Audio on' : 'Pure Audio off'); return; }
  if (t.dataset.setting) { try { const val = t.type==='checkbox'?t.checked:(t.type==='range'||t.type==='number'?Number(t.value):t.value.trim()); store.setSettings({ [t.dataset.setting]: val }); if(['automix','mixStyle','mixCurve'].includes(t.dataset.setting)){const m=automix.normalizeMixSettings(store.getSettings());player.setAutoMix(m.seconds,m.preferredStyle,m.curve);mixBadge();} if(t.dataset.setting==='downloadLiked'){ if(val) setTimeout(keepFavourites,1500); setTimeout(()=>{ route({keepScroll:true}).catch?.(()=>{}); },0); } if(t.dataset.setting==='journeyMinutes'||t.dataset.setting==='journeyFamiliarity'){ route({keepScroll:true}); } applyPreferences(); toast('Saved'); } catch(err) { toast(err.message); } }
  if (['importFile','welcomeBackup'].includes(t.id) && t.files[0]) {
    try { if(t.id==='welcomeBackup')dismissWelcome();if(t.files[0].size>30*1024*1024)throw new Error('Choose a Spot+ backup smaller than 30 MB.');const result=store.importData(JSON.parse(await t.files[0].text()));toast(result.spotifyAccount==='different-account-kept'?'Backup imported. Your current Spotify account copy was kept; the backup belongs to another account.':result.spotifyAccount==='newer-copy-kept'?'Backup imported. Your newer Spotify library copy was kept.':'Backup imported');if(result.redownload?.length)setTimeout(()=>openSheet({head:`<div class="sheet-title">Download your ${result.redownload.length} songs again?</div><p class="muted pad">Downloaded songs stay on the phone they were saved on, so Spot+ fetches them again. Best on Wi-Fi.</p>`,items:[{icon:I.download,label:`Download ${plural(result.redownload.length,'song')}`,sub:'You can keep using Spot+ while it works',fn:()=>downloadTracks(result.redownload)},{icon:I.close,label:'Not now',sub:'Find them later in Downloaded music',fn:()=>{}}]}),600); }
    catch (err) { toast(`Import failed: ${err.message}`); }
    t.value = '';
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#dlg').open) { if (!sheet.hidden) {e.preventDefault();closeSheet();} else if (npOpen) {e.preventDefault();closeNP();} return; }
  if (e.target.closest('input,textarea,select,button,a') || $('#dlg').open) return;
  if (e.code === 'Space') { e.preventDefault(); player.toggle(); }
});

/* ---------------- Player bar ---------------- */
const bar = $('#bar');
function syncPlayer() {
  const t = player.current();
  const s = player.state;
  bar.hidden = false;
  bar.dataset.startupMs = s.startupMs == null ? '' : String(s.startupMs);
  bar.dataset.playing = String(player.isPlaying());
  bar.classList.toggle('bar-empty',!t);
  document.body.classList.toggle('has-bar', !!t);
  const error=$('#playbackError');error.hidden=!s.error;
  if(s.error)error.innerHTML=`<p>${esc(s.error)}</p><button class="btn small" data-act="retry-playback">Retry</button><a class="btn small" href="#/settings">Audio sources</a><button class="icon" data-act="dismiss-playback-error" aria-label="Dismiss playback error">${I.close}</button>`;
  $$('[data-role=play]').forEach(b=>{setIcon(b,player.isPlaying()?'pause':'play');b.disabled=!t;b.setAttribute('aria-label',s.loading?'Cancel loading':player.isPlaying()?'Pause':'Play');});
  $$('[data-role=like],[data-role=shuffle],[data-role=repeat],[data-act=prev],[data-act=next],[data-act=np-open],[data-act=np-lyrics]').forEach(b=>b.disabled=!t);
  $$('[data-role=seek]').forEach(b=>b.disabled=!t||!player.canSeek());
  const ytDock=$('#ytDock');
  if(ytDock){const embed=player.isEmbed()&&['youtube','auto'].includes(store.getSettings().source);ytDock.hidden=!embed;ytDock.classList.toggle('visible',embed&&s.needsTap&&!s.ytHidden);}
  if (!t) {$('#barArt').src='icons/icon-192.png';$('#barTitle').textContent='Choose something to play';$('#barArtist').textContent='Spot+';$$('[data-role=like]').forEach(b=>setIcon(b,'plus'));$$('[data-role=repeat]').forEach(b=>setIcon(b,'repeat'));return;}
  if (bar.dataset.id !== t.id) {
    bar.dataset.id = t.id;
    $('#barArt').src = t.cover || 'icons/icon-192.png';
    $('#barTitle').textContent = t.title;
    $('#barArtist').textContent = t.artist;
  }
  if (!s.loading && bar.dataset.colorId !== t.id) {
    bar.dataset.colorId = t.id;
    // requestIdleCallback takes an options object, not a delay: a number throws and stopped the rest of this update.
    const tint = () => { if (player.current()?.id === t.id) playerColors.setTrack(t); };
    if (globalThis.requestIdleCallback) globalThis.requestIdleCallback(tint, {timeout: 500}); else setTimeout(tint, 0);
  }
  const playing = player.isPlaying();
  np.dataset.playing = String(playing);
  $$('[data-role=play]').forEach((b) => setIcon(b, playing ? 'pause' : 'play'));
  $$('[data-role=like]').forEach((b) => { const on = store.isLiked(t.id); setIcon(b, on ? 'check' : 'plus'); b.classList.toggle('on', on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Remove from Liked Songs':'Add to Liked Songs'); });
  $$('[data-role=shuffle]').forEach((b) => {b.classList.toggle('on', s.shuffle);b.setAttribute('aria-pressed',String(s.shuffle));});
  $$('[data-role=repeat]').forEach((b) => { setIcon(b, s.repeat === 'one' ? 'repeat1' : 'repeat'); b.classList.toggle('on', s.repeat !== 'off');b.setAttribute('aria-label',`Repeat: ${s.repeat}`);b.setAttribute('aria-pressed',String(s.repeat!=='off')); });
  document.body.classList.toggle('is-loading', s.loading);
  $$('.trow[data-id], .card[data-id]').forEach((r) => r.classList.toggle('playing', r.dataset.id === t.id));
  document.title = playing ? `${t.title} · ${t.artist}` : 'Spot+';
  const wirelessBtn = $('#npWireless');
  if (wirelessBtn) {
    const conn = player.connectivity.getSnapshot();
    wirelessBtn.hidden = !conn.canPickWireless;
    wirelessBtn.classList.toggle('on', !!conn.wirelessActive);
    wirelessBtn.setAttribute('aria-pressed', String(!!conn.wirelessActive));
    wirelessBtn.setAttribute('aria-label', conn.airPlay.active ? 'AirPlay active · Change speaker' : conn.airPlay.supported ? 'AirPlay speakers' : 'Wireless audio output');
  }
  if (npOpen) syncNP();
  syncVisualizer();
  syncTimeLoop();
}
let seeking = false;
const barProgEl = $('#barProg');
const seekEls = $$('[data-role=seek]');
const curEls = $$('[data-role=cur]');
const durEls = $$('[data-role=dur]');
let lastCurSec = -1;
let lastDurSec = -1;
let timeRaf = 0;

function syncTime() {
  const d = player.duration();
  const c = player.position() || player.restoredPosition() || 0;
  const ratio = d ? Math.max(0, Math.min(1, c / d)) : 0;
  const pct = ratio * 100;
  const bufPct = Math.round(player.bufferedRatio() * 1000) / 10;
  if (barProgEl) barProgEl.style.setProperty('--p-scale', ratio.toFixed(4));
  if (!seeking) {
    const val = d ? Math.round(ratio * 1000) : 0;
    const pctStr = pct.toFixed(2) + '%';
    const bufStr = bufPct + '%';
    for (const r of seekEls) {
      if (Number(r.value) !== val) r.value = val;
      r.style.setProperty('--p', pctStr);
      r.style.setProperty('--buf', bufStr);
    }
  }
  const curSec = Math.floor(c);
  if (curSec !== lastCurSec) {
    lastCurSec = curSec;
    const text = fmt(c);
    for (const x of curEls) x.textContent = text;
  }
  const durSec = Math.floor(d);
  if (durSec !== lastDurSec) {
    lastDurSec = durSec;
    const text = fmt(d);
    for (const x of durEls) x.textContent = text;
  }
  syncLyrics();
}
function syncTimeLoop() {
  const shouldAnimate = npOpen && !document.hidden && !seeking && player.isPlaying() && !player.state.loading;
  if (!shouldAnimate) {
    if (timeRaf) { cancelAnimationFrame(timeRaf); timeRaf = 0; }
    return;
  }
  if (timeRaf) return;
  const tick = () => {
    timeRaf = 0;
    if (!npOpen || document.hidden || seeking || !player.isPlaying() || player.state.loading) return;
    syncTime();
    timeRaf = requestAnimationFrame(tick);
  };
  timeRaf = requestAnimationFrame(tick);
}
for (const r of seekEls) {
  r.addEventListener('input', () => {
    seeking = true;
    syncTimeLoop();
    const d = player.duration();
    const sec = (r.value / 1000) * d;
    r.style.setProperty('--p', r.value / 10 + '%');
    lastCurSec = Math.floor(sec);
    const text = fmt(sec);
    for (const x of curEls) x.textContent = text;
  });
  r.addEventListener('change', () => {
    player.seek((r.value / 1000) * player.duration(), { immediate: true });
    seeking = false;
    syncTimeLoop();
  });
}

// Gesture-intent speculative pre-warm: on touch/pointerdown over a playable song, begin
// resolving its audio URL 80–220ms before 'click' fires (coalesces cleanly into resolve()).
const intentPrewarm = new IntentPrewarmGuard();
let lastPointerDragAt = 0;
let dragStart = null;
document.addEventListener('pointermove', (e) => {
  if (!dragStart) return;
  if (Math.abs(e.clientY - dragStart.y) > 10 || Math.abs(e.clientX - dragStart.x) > 10) {
    lastPointerDragAt = Date.now();
    dragStart = null;
  }
}, { passive: true });
document.addEventListener('pointerup', () => { dragStart = null; }, { passive: true });
document.addEventListener('pointercancel', () => { dragStart = null; }, { passive: true });
document.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  dragStart = { x: e.clientX, y: e.clientY };
  if (Date.now() - lastPointerDragAt < 260) return;
  const target = e.target?.closest?.('[data-act="track-play"], [data-act="play-all"], [data-act="q-jump"], .trow[data-list]');
  if (!target || e.target?.closest?.('[data-act="more"], .q-actions')) return;
  let track = null;
  const act = target.dataset.act;
  if (act === 'q-jump') {
    track = player.state.queue[+target.dataset.qi] || null;
  } else if (act === 'play-all') {
    const key = target.dataset.key;
    track = visibleTracks(listOf(key).tracks, store.getSettings())[0] || null;
  } else {
    const key = target.dataset.key || target.dataset.list;
    const idx = +target.dataset.i;
    track = listOf(key).tracks[idx] || null;
  }
  if (!track || store.isDownloaded(track.id)) return;
  if (track.id) { promoteIntro(track.id, 'aac'); promoteIntro(track.id, 'low'); }
  const conn = navigator.connection;
  const ok = intentPrewarm.shouldPrewarm(track.id, {
    saveData: !!conn?.saveData,
    effectiveType: conn?.effectiveType || '',
    restricted: isFeatureRestricted('preload'),
    currentTrackId: player.current()?.id || '',
    isLocal: !!track.local,
    isDirect: !!track.direct,
  });
  if (ok) api.prewarm(track, { interactive: true });
}, { passive: true });

const vol = $('#vol');
vol.value = Math.round(player.el.volume * 100);
vol.addEventListener('input', () => {player.setVolume(vol.value / 100);vol.style.setProperty('--p',vol.value+'%');});

/* ---------------- Now playing ---------------- */
const MOBILE_QUERY='(max-width:767px), (max-width:950px) and (max-height:500px) and (orientation:landscape)';
const np = $('#np');
let npOpen = false;
let npMode = 'art';
let currentSongPalette={color:'#1b5e46',surface:'#103829',deep:'#06150f'};
function paintedHex(el){
  if(!el)return '';
  const bg=getComputedStyle(el).backgroundColor||'';
  const m=bg.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/);
  if(!m)return '';
  const alpha=m[4]===undefined?1:Number(m[4]);
  if(alpha<0.85)return '';
  return '#'+[m[1],m[2],m[3]].map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join('');
}
function tokenHex(name){
  const v=getComputedStyle(document.body).getPropertyValue(name).trim();
  return /^#[0-9a-fA-F]{6}$/.test(v)?v:'';
}
function syncStatusColor(){
  const mobile=matchMedia(MOBILE_QUERY).matches;
  const ui=document.body.dataset.ui||'';
  const theme=themes.palette(store.getSettings()).canvas;
  // The status bar is its own strip. It has to be the color at the top of the
  // page. The home-indicator strip stays the color at the bottom.
  const page=paintedHex(document.body)||tokenHex('--shell-head')||tokenHex('--paper')||theme;
  let top=paintedHex(document.querySelector('.mobile-top'))||page;
  let bottom=paintedHex(document.querySelector('.nav'))||page;
  if(ui==='spotplus'){top=page;bottom=page;}
  if(npOpen&&mobile&&(ui==='spotplus'||ui==='original'||!ui)){
    top=currentSongPalette.color||page;
    bottom=currentSongPalette.deep||currentSongPalette.surface||top;
  }
  const scene=document.body.dataset.scene==='on'&&!(npOpen&&mobile);
  document.documentElement.style.setProperty('--chrome-color',scene?'transparent':top);
  document.documentElement.style.setProperty('--edge',bottom);
  // iOS reads the status-bar color from this tag, and often ignores an in-place
  // edit. Replacing the tag, and remembering the color, is what changes the top bar.
  if(/^#[0-9a-fA-F]{6}$/.test(top)){
    const prev=document.querySelector('meta[name="theme-color"]');
    const meta=document.createElement('meta');
    meta.setAttribute('name','theme-color');
    meta.setAttribute('content',top);
    if(prev)prev.replaceWith(meta);else document.head.appendChild(meta);
    try{
      const saved=JSON.parse(localStorage.getItem('spotplus.chrome')||'{}')||{};
      const edge=/^#[0-9a-fA-F]{6}$/.test(bottom)?bottom:top;
      localStorage.setItem('spotplus.chrome',JSON.stringify({...saved,status:top,edge,launchAccent:tokenHex('--mark')||tokenHex('--accent')}));
    }catch{ /* Private mode. */ }
  }
}
themes.onThemeApplied(()=>syncStatusColor());
const playerColors=new PlayerColors(p=>{
  currentSongPalette=p;
  for(const node of [np,bar])for(const [key,value]of Object.entries(p))node.style.setProperty('--song-'+key,value);
  syncStatusColor();
});
const listeningMeter=new ListeningMeter(record=>saveHistory([record]).catch(()=>{}));
const trackListening=()=>spoken.isSpoken(player.current())?null:listeningMeter.tick(player.current(),{sessionKey:player.current()?.id+':'+player.state.playbackId,time:player.position(),playing:player.isPlaying()&&!player.state.loading});
player.on('time',trackListening);player.on('state',trackListening);
document.addEventListener('visibilitychange',()=>{if(document.hidden)listeningMeter.flush();});
window.addEventListener('pagehide',()=>listeningMeter.flush());
function openNP(mode) {
  if (!player.current() && mode!=='queue') return;
  if (!npOpen) {
    npFocus=document.activeElement;
    np.hidden = false;
    requestAnimationFrame(() => np.classList.add('open'));
    npOpen = true;
    document.body.classList.add('has-panel');
    if(matchMedia(MOBILE_QUERY).matches){$('.app').inert=true;np.setAttribute('role','dialog');np.setAttribute('aria-modal','true');np.focus();}
    if(matchMedia(MOBILE_QUERY).matches)history.pushState({ np: 1 }, '');
    np.classList.add('show-chrome');
  }
  setNPMode(mode || 'art');
  syncNP();
  // The lyric preview in the cover view needs the lyrics too, not only the Lyrics tab.
  if ((mode || 'art') === 'art') loadLyrics();
  syncStatusColor();
  syncVisualizer();
  syncTimeLoop();
}
function closeNP({ fromPop = false, nav = false } = {}) {
  if (!npOpen) return;
  npOpen = false;
  syncStatusColor();
  canvasPlayer.clear();
  syncVisualizer();
  syncTimeLoop();
  document.body.classList.remove('has-panel');
  $('.app').inert=false;
  np.removeAttribute('aria-modal');np.removeAttribute('role');
  npFocus?.isConnected&&npFocus.focus();
  np.classList.remove('open');
  setTimeout(() => { if (!npOpen) np.hidden = true; }, 250);
  if (!fromPop && history.state?.np) { if (nav) history.replaceState(null, ''); else history.back(); }
}
window.addEventListener('popstate', () => { if (npOpen && matchMedia(MOBILE_QUERY).matches) closeNP({ fromPop: true }); });
matchMedia(MOBILE_QUERY).addEventListener('change',()=>{if(!npOpen)return;const mobile=matchMedia(MOBILE_QUERY).matches;syncStatusColor();$('.app').inert=mobile;if(mobile){np.setAttribute('role','dialog');np.setAttribute('aria-modal','true');np.focus();}else{np.removeAttribute('role');np.removeAttribute('aria-modal');}});
function setNPMode(mode,{retryCanvas=false}={}) {
  if (mode === npMode && mode !== 'art' && matchMedia(MOBILE_QUERY).matches && np.dataset.mode===mode && np.classList.contains('open')) mode = 'art';
  npMode = mode;
  np.dataset.mode = mode;
  const curTrack = player.current();
  const isSpUI = document.body.dataset.ui === 'spotplus';
  $('.np-label').textContent = mode==='comments'?'Comments':mode==='queue'?'Queue':mode==='lyrics'?(isSpUI && curTrack?.album ? curTrack.album : 'Lyrics'):(isSpUI && curTrack?.album ? curTrack.album : 'Now playing');
  $$('.np-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  syncCanvas(retryCanvas);
  syncVisualizer();
  if (mode === 'queue') renderQueue();
  if (mode === 'comments') commentsUI().then((m) => { if (curTrack) m.show(curTrack); }); else commentsMod?.then((m) => m.hideTab());
  if (mode === 'lyrics') { loadLyrics(); lyrUserScroll = 0; lyr.active = -1; lyr.word = -1; syncLyrics(); }
}
function syncNP() {
  const t = player.current();
  if (!t) {if(npMode==='queue')renderQueue();return;}
  const s = player.state;
  np.dataset.playing = String(player.isPlaying());
  if (np.dataset.id !== t.id) {
    np.dataset.id = t.id;
    const artUrl = t.coverXl || t.cover || 'icons/icon-512.png';
    if (np.dataset.swipeLock !== '1') $('#npArt').src = artUrl;
    $('#npBg').style.backgroundImage = `url("${safeImage(artUrl).replace(/"/g, '')}")`;
    $('#npTitle').textContent = t.title; { const art = $('#np .np-art'); if (art) art.dataset.caption = t.title || ''; }
    $('#npArtist').textContent = t.artist;
    if (npMode === 'comments') commentsUI().then((m) => m.show(t));
    if ($('#npMiniArt')) $('#npMiniArt').src = t.cover || artUrl;
    if ($('#npMiniTitle')) $('#npMiniTitle').textContent = t.title;
    if ($('#npMiniArtist')) $('#npMiniArtist').textContent = t.artist;
    if (document.body.dataset.ui === 'spotplus' && npMode !== 'queue') {
      $('.np-label').textContent = t.album || 'Now playing';
    }
    $('#npPlays').textContent='';
  }
  const wirelessBtn = $('#npWireless');
  if (wirelessBtn) {
    const conn = player.connectivity.getSnapshot();
    wirelessBtn.hidden = !conn.canPickWireless;
    wirelessBtn.classList.toggle('on', !!conn.wirelessActive);
    wirelessBtn.setAttribute('aria-pressed', String(!!conn.wirelessActive));
  }
  if (!s.loading && np.dataset.statsId !== t.id) {
    np.dataset.statsId = t.id;
    const deferStats = () => {
      if (player.current()?.id !== t.id) return;
      getTrackStats(t).then(data => { if (player.current()?.id !== t.id) return; const count = matchPlayCount(t, data); $('#npPlays').textContent = count ? count.plays.toLocaleString() + ' plays on Spotify' : ''; });
    };
    if (globalThis.requestIdleCallback) globalThis.requestIdleCallback(deferStats, { timeout: 900 });
    else setTimeout(deferStats, 120);
  }
  $('#npSrc').title = s.source ? 'Playback details' : '';
  $('#npSrc').textContent = s.offline ? (t.local?'Local audio · On this device':'Downloaded audio · On this device') : s.source?.preview ? `30-second preview · ${s.source.engineLabel || 'Deezer'}` : s.source?.kind === 'youtube-embed' ? (s.needsTap ? 'Tap ▶ in the YouTube box below once to unlock full songs' : 'Full track · YouTube player') : s.source?.kind === 'ytrelay' ? 'Spot+ Relay' : s.source?.engineLabel ? s.source.engineLabel : s.source ? `Audio · ${api.host(s.source.instance)}` : s.loading ? 'Finding audio… Tap play to cancel.' : s.error?'Audio unavailable. Retry or change audio source.':'Ready to play';
  syncCanvas();
  syncVisualizer();
  if (npMode === 'queue') renderQueue();
  if (!s.loading) {
    if (globalThis.requestIdleCallback) globalThis.requestIdleCallback(() => { if (npOpen && player.current()?.id === t.id) loadLyrics(); }, { timeout: 600 });
    else loadLyrics();
  }
}
const visualizer = new MusicVisualizer({
  canvas: $('#npViz'),
  glowTarget: $('.np-art'),
  ambientTarget: np,
  getAnalyser: fx.getAnalyser,
  isBlocked: fx.isBlocked,
  isPlaying: () => player.isPlaying() && !player.state.loading,
  getPalette: () => currentSongPalette,
});
visualizer.onStatusChange = (status) => {
  const note = $('#npVizNote');
  if (!note) return;
  if (status === 'cors-blocked' && npOpen && visualizer.mode !== 'off') {
    note.textContent = 'Live visualizer unavailable on this audio server';
    note.hidden = false;
  } else {
    note.hidden = true;
  }
};
function syncVisualizer() {
  const s = uiEngine.normalizeUISettings(store.getSettings());
  const effectiveMode = s.playerBg === 'visualizer'
    ? (s.visualizerMode === 'off' ? 'hills' : s.visualizerMode)
    : (s.uiStyle === 'spotplus' || s.visualizerMode !== 'hills' ? s.visualizerMode : 'off');
  const shouldRun = npOpen && !document.hidden && npMode !== 'queue' && effectiveMode !== 'off';
  fx.requestAnalyser(shouldRun);
  visualizer.setMode(effectiveMode);
  visualizer.setActive(shouldRun);
}
document.addEventListener('visibilitychange', () => {
  syncVisualizer();
  if (!document.hidden && npOpen) syncTime();
  syncTimeLoop();
});
window.addEventListener('pageshow', () => { if (npOpen) syncTime(); syncTimeLoop(); });
// Artwork gestures: double-tap left/right to seek ±10s, press-and-hold for 2x speed preview.
(() => {
  const artWrap = $('.np-art');
  if (!artWrap) return;
  let lastTap = 0, holdTimer = 0, holding2x = false, prevSpeed = 1;
  const endHold = () => {
    clearTimeout(holdTimer);
    if (holding2x) {
      holding2x = false;
      if ($('#npSpeedPill')) $('#npSpeedPill').hidden = true;
      try { player.el.playbackRate = prevSpeed; } catch { /* ignore */ }
    }
  };
  artWrap.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || npMode !== 'art' || !player.isPlaying()) return;
    const ui = uiEngine.normalizeUISettings(store.getSettings());
    if (ui.playerHold2x) {
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (!player.isPlaying()) return;
        holding2x = true;
        prevSpeed = player.el.playbackRate || fx.get().speed || 1;
        try { player.el.playbackRate = 2; } catch { /* ignore */ }
        if ($('#npSpeedPill')) $('#npSpeedPill').hidden = false;
      }, 420);
    }
  });
  artWrap.addEventListener('spotplus-swipe', () => { lastTap=0; endHold(); });
  artWrap.addEventListener('pointerup', (e) => {
    const wasHold = holding2x;
    const swiped = artWrap.dataset.swiping === '1';
    endHold();
    if (wasHold || swiped || npMode !== 'art') return;
    const ui = uiEngine.normalizeUISettings(store.getSettings());
    if (!ui.playerDoubleTapSeek) return;
    const now = Date.now();
    if (now - lastTap < 310) {
      lastTap = 0;
      const rect = artWrap.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (rel < 0.35) { player.seek(Math.max(0, player.position() - 10), { coalesce: true }); toast('−10s'); }
      else if (rel > 0.65) { player.seek(Math.min(player.duration() || 0, player.position() + 10), { coalesce: true }); toast('+10s'); }
    } else {
      lastTap = now;
    }
  });
  artWrap.addEventListener('pointercancel', endHold);
  artWrap.addEventListener('pointerleave', endHold);
})();
let canvasPreference=canvasEnabled({reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches||document.body.dataset.motion==='reduced',saveData:navigator.connection?.saveData});
// The background loop is silent decoration: iOS must never offer it to AirPlay, or the TV gets a muted looping
// clip instead of the music (a Roku TV sat on "Connected to iPhone" with a spinner).
{const v=$('#npCanvas');if(v){v.disableRemotePlayback=true;v.setAttribute('x-webkit-airplay','deny');v.setAttribute('disableremoteplayback','');}}
const canvasPlayer=new CanvasPlayer($('#npCanvas'),{media:clipSource,lookup:(track,signal,options)=>findVisualLoop(track,signal,{...options,source:player.state.source}),onState:(state,clip)=>{
  // No loop for this song: show a living cover instead (slowly moving artwork), so every song has visuals.
  const living=canvasPreference&&npMode==='art'&&['missing','error'].includes(state)&&!!player.current()?.cover&&!spoken.isSpoken(player.current());
  np.classList.toggle('has-canvas',state==='ready'||living);
  np.classList.toggle('living',living);
  if(living)np.style.setProperty('--np-cover',`url("${String(player.current().coverXl||player.current().cover).replace(/["\\]/g,'')}")`);
  np.dataset.canvasState=state;
  np.dataset.visualKind=living?'living':clip?.kind || '';
  const status=$('#npCanvasStatus');
  status.textContent=({loading:'Finding a loop…',fallback:'Finding a matching video…',deferred:player.isPlaying()?'Starting your music first…':'Loops play with your music',waiting:'Loop ready · Press play',ready:clip?.kind==='music-video'?`${clip.height?clip.height+'p · ':''}Music video loop · `:'Spotify Canvas',missing:'No matching clip found · Cover shown',error:'Clips unavailable right now · Cover shown',blocked:'Tap Loops to start the clip'})[state]||'';
  if(state==='ready'&&clip?.kind==='music-video'){const link=document.createElement('a');link.href=clip.sourceURL;link.target='_blank';link.rel='noopener';link.textContent='Watch video';status.append(link);}
}});
// 5.8.3: on framed layouts (Pocket and the rest) a loop sits exactly in the cover's slot: measured, not guessed.
const FULL_BLEED_LOOPS=new Set(['original','spotplus']);
function frameLoop(){
 const np=$('#np'),box=np?.querySelector('.np-art'),img=$('#npArt');if(!np||!box)return;
 // The visible cover picture (inside a device frame on Carry, Cartridge…), else the cover's box.
 const art=img&&img.getBoundingClientRect().width>=40?img:box;
 const framed=np.classList.contains('has-canvas')&&np.dataset.mode==='art'&&matchMedia('(max-width:767px)').matches&&!FULL_BLEED_LOOPS.has(document.body.dataset.ui||'original');
 const r=art.getBoundingClientRect(),n=np.getBoundingClientRect();
 if(!framed||r.width<40||r.height<40){np.classList.remove('loop-framed');return;}
 np.style.setProperty('--loop-x',`${r.left-n.left}px`);np.style.setProperty('--loop-y',`${r.top-n.top}px`);
 np.style.setProperty('--loop-w',`${r.width}px`);np.style.setProperty('--loop-h',`${r.height}px`);
 const ui=document.body.dataset.ui||'';np.style.setProperty('--loop-radius',/^(disc|orbit)/.test(ui)?'50%':(getComputedStyle(art).borderRadius||'8px'));
 np.classList.add('loop-framed');
}
{const np=$('#np');if(np){new MutationObserver(()=>requestAnimationFrame(frameLoop)).observe(np,{attributes:true,attributeFilter:['class','data-mode','data-visual-kind']});
 const art=np.querySelector('.np-art');if(art&&globalThis.ResizeObserver)new ResizeObserver(()=>requestAnimationFrame(frameLoop)).observe(art);
 addEventListener('resize',()=>requestAnimationFrame(frameLoop));}}
function syncCanvas(retry=false){
  const inCover=npMode==='art';
  $('#npCoverButton').classList.toggle('on',inCover&&!canvasPreference);
  $('#npCoverButton').setAttribute('aria-pressed',String(inCover&&!canvasPreference));
  $('#npCanvasButton').classList.toggle('on',inCover&&canvasPreference);
  $('#npCanvasButton').setAttribute('aria-pressed',String(inCover&&canvasPreference));
  canvasPlayer.sync(player.current(),{visible:npOpen&&inCover&&!document.hidden,enabled:canvasPreference&&!isFeatureRestricted('canvas')&&!spoken.isSpoken(player.current()),playing:player.isPlaying()&&!player.state.loading,networkReady:hasLocalClip(player.current())||(!player.state.loading&&audioHasHeadroom(player.el)),retry});
}
player.on('state',()=>syncCanvas());
// Look up the next song's loop while this one plays, so it starts instantly.
let loopPrefetched='';
player.on('state',()=>{
  if(!canvasPreference||isFeatureRestricted('canvas')||!player.isPlaying()||!player.scheduler.canRun(7))return;
  const next=player.state.queue[player.state.index+1];
  if(!next||spoken.isSpoken(next)||next.id===loopPrefetched)return;
  loopPrefetched=next.id;
  setTimeout(()=>{ if(player.scheduler.canRun(7)) findVisualLoop(next,undefined,{source:player.state.source}).catch(()=>{}); },4000);
});
// Download Canvas clips for this song and the next two while music plays, so opening
// the player (or skipping ahead) shows the loop immediately.
let prefetchedFor='';
player.on('state',()=>{
  const t=player.current();if(!t||!canvasPreference||t.id===prefetchedFor||!player.scheduler.canRun(7))return;
  prefetchedFor=t.id;const s=player.state;
  setTimeout(()=>{ if(player.scheduler.canRun(7)) prefetchClips([t,s.queue[s.index+1],s.queue[s.index+2]]); },player.isPlaying()?1500:0);
});
let lastCanvasSample=0;
player.on('time',()=>{if(!npOpen||!canvasPreference||document.hidden)return;if(np.dataset.canvasState==='deferred'||np.dataset.canvasState==='waiting')syncCanvas();const now=Date.now();if(np.classList.contains('has-canvas')&&now-lastCanvasSample>=2000){lastCanvasSample=now;playerColors.sampleVideo($('#npCanvas'));}});
document.addEventListener('visibilitychange',()=>syncCanvas());
function qRow(t, idx, cur, dups = new Set()) {
  return `<div class="trow${cur ? ' playing' : ''}" data-act="q-jump" data-qi="${idx}">${img(t.cover, 'tcover')}
    <div class="tmeta"><div class="ttitle">${esc(t.title)}</div><div class="tsub">${esc(t.artist)}${dups.has(idx) ? ' · Also in the queue' : ''}</div></div>
    <button class="sr-only" data-act="q-jump" data-qi="${idx}" aria-label="Play ${esc(t.title)}">Play</button>${cur ? '' : `<div class="q-actions"><button class="icon" data-act="q-up" data-qi="${idx}" aria-label="Move ${esc(t.title)} up" ${idx<=player.state.index+1?'disabled':''}>${I.up}</button><button class="icon" data-act="q-down" data-qi="${idx}" aria-label="Move ${esc(t.title)} down" ${idx===player.state.queue.length-1?'disabled':''}>${I.down}</button><button class="icon" data-act="q-remove" data-qi="${idx}" aria-label="Remove ${esc(t.title)} from queue">${I.close}</button></div>`}</div>`;
}
let queueSignature='';
function renderQueue() {
  const { queue, index } = player.state;
  const up = queue.slice(index + 1, index + 151);
  const dups = duplicateQueueIndexes(queue);
  // Re-rendering recreates every cover image (a visible blink), so only rebuild on change.
  const signature=index+'|'+queue.slice(index,index+151).map(t=>t.id).join(',')+'|'+player.current()?.id;
  if(signature===queueSignature&&$('#npQueue').childElementCount)return;
  queueSignature=signature;
  $('#npQueue').innerHTML = `<div class="q-head">Now playing</div>${queue[index] ? qRow(queue[index], index, true, dups) : ''}
    <div class="q-head">Up next <span class="q-head-actions"><button class="link snake-link" data-act="snake">🐍 Play Snake</button>${up.length ? '<button class="link" data-act="q-clear">Clear</button>' : ''}</span></div>
    ${up.length ? up.map((t, j) => qRow(t, index + 1 + j, false, dups)).join('') : '<p class="muted pad">Nothing queued.</p>'}`;
}

let lyr = { id: null, lines: null, translations: null, active: -1, word: -1 };
let lyrUserScroll = 0;
async function renderActiveLyricsBody() {
  const box = $('#npLyrics');
  if (!box || !lyr.lines?.length) return;
  const ui = uiEngine.normalizeUISettings(store.getSettings());
  const transMode = ui.lyricsTranslation;
  if (transMode !== 'off' && !lyr.translations) {
    const idAtStart = lyr.id;
    const tr = await lyricsEngine.translateLines(lyr.lines, ui.lyricsTargetLang);
    if (lyr.id !== idAtStart) return;
    lyr.translations = tr;
  }
  // 6.0: pronunciation for lyrics in another script, in Latin letters under each line.
  const canPronounce = lyricsEngine.needsPronunciation(lyr.lines), pronounceOn = canPronounce && store.getSettings().lyricsPronounce !== false;
  if (pronounceOn && lyr.pronounce === undefined) {
    const idAtStart = lyr.id;
    const pr = await lyricsEngine.romanizeLines(lyr.lines);
    if (lyr.id !== idAtStart) return;
    lyr.pronounce = pr;
  }
  const hasWords = lyricsEngine.hasWordTiming(lyr.lines);
  const transLabel = transMode === 'off' ? 'Translate' : transMode === 'bilingual' ? 'Bilingual' : 'Translated';
  const delayLabel = ui.lyricsDelayMs ? `${ui.lyricsDelayMs > 0 ? '+' : ''}${ui.lyricsDelayMs}ms` : 'Sync 0ms';
  const toolbar = `<div class="ly-toolbar">
    <button class="chip${fx.get().vocals>0?' on':''}" data-act="sing-along" title="Turns down the center of a stereo mix. It does not pull the vocal out by itself.">${I.mic||''}<span>${fx.get().vocals>0?'Singing':'Sing along'}</span></button>
    <button class="chip${transMode!=='off'?' on':''}" data-act="ly-translate">${transLabel}</button>
    ${canPronounce ? `<button class="chip${pronounceOn?' on':''}" data-act="ly-pronounce" aria-pressed="${pronounceOn}">Pronunciation</button>` : ''}
    <button class="chip${ui.lyricsDelayMs?' on':''}" data-act="ly-delay">${delayLabel}</button>
    <button class="chip" data-act="ly-size">Aa</button>
    ${hasWords ? '<span class="chip on" aria-label="Word-by-word synced">Word sync</span>' : ''}
  </div>`;
  const linesHtml = lyr.lines.map((l, i) => {
    const trText = lyr.translations?.[i] || '', prText = pronounceOn ? lyr.pronounce?.[i] || '' : '';
    const pron = prText ? `<span class="ly-pron">${esc(prText)}</span>` : '';
    const mainHtml = Array.isArray(l.words) && l.words.length
      ? l.words.map((w, wi) => `<span class="ly-word" data-wi="${wi}">${esc(w.text)}</span>`).join('')
      : esc(l.text) || '♪';
    const content = transMode === 'translated' && trText
      ? esc(trText)
      : (transMode === 'bilingual' && trText ? `${mainHtml}${pron}<span class="ly-trans">${esc(trText)}</span>` : mainHtml + pron);
    return `<p class="ly" data-act="ly-seek" data-t="${l.t}" data-li="${i}">${content}</p>`;
  }).join('');
  box.innerHTML = `${toolbar}<div class="ly-pad"></div>${linesHtml}<div class="ly-pad"></div>`;
  lyr.active = -1;
  lyr.word = -1;
  updateLyricPreview(-1);
  syncLyrics();
}
async function loadLyrics() {
  const t = player.current();
  if (!t || !npOpen || lyr.id === t.id) return;
  lyr = { id: t.id, lines: null, translations: null, pronounce: undefined, active: -1, word: -1 };
  lyrPlain = '';
  updateLyricPreview(-1);
  const box = $('#npLyrics');
  if (spoken.isSpoken(t)) { box.innerHTML = `<div class="ly-plain"><h3>${t.kind==='episode'?'Episode notes':'About this book'}</h3>${esc(t.notes||'No notes for this one.')}</div>`; return; }
  box.innerHTML = '<p class="muted pad center">Loading lyrics…</p>';
  const r = await api.lyrics(t).catch(() => null);
  if (lyr.id !== t.id) return;
  if (!r) box.innerHTML = '<p class="muted pad center">No lyrics found for this song.</p>';
  else if (r.synced?.length) {
    lyr.lines = r.synced;
    await renderActiveLyricsBody();
  } else if (r.plain) { lyrPlain = r.plain; updateLyricPreview(-1); box.innerHTML = `<div class="ly-plain">${esc(r.plain).replace(/\n/g, '<br>')}</div><p class="muted center small">Lyrics aren’t time-synced for this one.</p>`; }
  else box.innerHTML = '<p class="muted pad center">♪ Instrumental ♪</p>';
}
// Spotify-style lyric preview in the player: the line being sung, large, above the title; and a Lyrics card
// further down (scroll the player) with the lines around it, a share button and a button to open full lyrics.
let lyrPlain = '';
function updateLyricPreview(i = lyr.active) {
  const line = $('#npLyricLine'), card = $('#npLyricsCard'), linesBox = $('#npLyricsCardLines');
  if (!line || !card) return;
  const t = player.current();
  if (!t || lyr.id !== t.id || (!lyr.lines?.length && !lyrPlain)) { line.hidden = true; card.hidden = true; return; }
  if (lyr.lines?.length) {
    const text = i >= 0 ? String(lyr.lines[i]?.text || '').trim() : '';
    if (line.dataset.text !== text) {
      line.dataset.text = text;
      line.classList.remove('in');
      line.textContent = text;
      line.hidden = !text;
      if (text) requestAnimationFrame(() => line.classList.add('in'));
    }
    // Spotify-style: every line laid out once; the list glides so the line being sung sits near the top.
    const sig = `${t.id}:${lyr.lines.length}`;
    if (linesBox.dataset.sig !== sig) {
      linesBox.dataset.sig = sig;
      linesBox.innerHTML = `<div class="nlc-track">${lyr.lines.map((l, n) => `<p data-n="${n}">${esc(l.text || '♪')}</p>`).join('')}</div>`;
    }
    const track = linesBox.firstElementChild;
    track.querySelector('p.on')?.classList.remove('on');
    track.querySelectorAll('p').forEach((p) => p.classList.toggle('past', Number(p.dataset.n) < i));
    const on = i >= 0 ? track.querySelector(`p[data-n="${i}"]`) : null;
    on?.classList.add('on');
    const prev = on?.previousElementSibling;
    track.style.transform = `translateY(${-Math.max(0, (prev || on)?.offsetTop || 0)}px)`;
  } else {
    line.hidden = true;
    const sig = `${t.id}:plain`;
    if (linesBox.dataset.sig !== sig) {
      linesBox.dataset.sig = sig;
      linesBox.innerHTML = `<div class="nlc-track">${lyrPlain.split('\n').filter(Boolean).slice(0, 12).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
    }
  }
  card.hidden = false;
}
function syncLyrics() {
  if (!lyr.lines || !npOpen || npMode === 'queue' || player.current()?.id !== lyr.id) return;
  const ui = uiEngine.normalizeUISettings(store.getSettings());
  const { lineIndex: i, wordIndex: wi } = lyricsEngine.resolveActiveLyric(lyr.lines, player.position(), { delayMs: ui.lyricsDelayMs, lookaheadSec: 0.25 });
  const box = $('#npLyrics');
  if (i !== lyr.active) {
    box.querySelector('.ly.on')?.classList.remove('on');
    $$('.ly.near', box).forEach((n) => n.classList.remove('near'));
    lyr.active = i;
    lyr.word = -1;
    updateLyricPreview(i);
    const el = i >= 0 ? box.querySelector(`[data-li="${i}"]`) : null;
    if (el) {
      el.classList.add('on');
      box.querySelector(`[data-li="${i - 1}"]`)?.classList.add('near');
      box.querySelector(`[data-li="${i + 1}"]`)?.classList.add('near');
      karaokeLoop();
      if (Date.now() - lyrUserScroll > 3500) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
    }
  }
  // True per-word highlighting ONLY when genuine word timestamps exist in the LRC source.
  if (i >= 0 && wi !== lyr.word && Array.isArray(lyr.lines[i]?.words)) {
    lyr.word = wi;
    const el = box.querySelector(`[data-li="${i}"]`);
    if (el) {
      $$('.ly-word', el).forEach((sp, idx) => {
        sp.classList.toggle('sung', idx <= wi);
        sp.classList.toggle('current', idx === wi);
      });
    }
  }
}
['wheel', 'touchmove'].forEach((ev) => $('#npLyrics').addEventListener(ev, () => { lyrUserScroll = Date.now(); }, { passive: true }));
// Sing-along: the current line fills in smoothly when vocal-remover mode is active.
let karaokeFrame = 0;
function karaokeLoop() {
  cancelAnimationFrame(karaokeFrame);
  const box = $('#npLyrics'), singing = fx.get().vocals > 0;
  box.classList.toggle('karaoke', singing);
  if (!singing || !lyr.lines) return;
  const tick = () => {
    const i = lyr.active, line = box.querySelector(`[data-li="${i}"]`);
    if (!line || !npOpen || player.current()?.id !== lyr.id) return;
    const start = lyr.lines[i].t, end = lyr.lines[i + 1]?.t ?? start + 4, now = player.position();
    line.style.setProperty('--k', Math.max(0, Math.min(1, (now - start) / Math.max(0.5, (end - start) * 0.92))).toFixed(3));
    if (!player.isPaused()) karaokeFrame = requestAnimationFrame(tick);
  };
  tick();
}

/* ---------------- Shared desktop and mobile experience ---------------- */
let activeArtist=null, activeAlbum=null, libraryQuery='', sheetFocus=null, npFocus=null;
let lastVolume=.7, sleepTimer=null;
const libraryFilterNames=[['all','All'],['playlists','Playlists'],['artists','Artists'],['albums','Albums'],['downloaded','Downloaded']];
function safeImage(url) { if(/^data:image\/(jpeg|png|webp);base64,/.test(String(url||'')))return url; try { const u=new URL(url,location.href);return ['https:','http:','blob:'].includes(u.protocol)?u.href:'icons/icon-192.png'; } catch { return 'icons/icon-192.png'; } }
function emptyState(title,description,label,href){return `<div class="empty">${I.note}<h2>${esc(title)}</h2><p class="muted">${esc(description)}</p>${label?`<a class="btn white" href="${href}">${esc(label)}</a>`:''}</div>`;}
function libraryFilters(){return libraryFilterNames.map(([key,label])=>`<button class="chip${store.getSettings().libraryFilter===key?' on':''}" data-act="library-filter" data-filter="${key}" aria-pressed="${store.getSettings().libraryFilter===key}">${label}</button>`).join('');}
function libraryData(){return {kept:keptLists(),likes:store.getLikes(),downloads:store.getDownloads(),playlists:store.getPlaylists(),albums:store.getAlbums(),artists:store.getArtists(),localFiles:store.getLocalFiles(),spotifyLinks:store.getSpotifyLinks(),spotifyAccount:store.getSpotifyAccount(),folders:store.getFolders()};}
function renderLibraryItems({folderId=null,query=libraryQuery,filter=null,flat=false,skip=''}={}){
  const s=store.getSettings(),pins=store.getPins();
  const items=libraryItems(libraryData(),{filter:filter||(folderId?'all':s.libraryFilter),sort:s.librarySort,query,pins,folderId,flat}).filter(x=>x.id!==skip).map(x=>{const m=/^#\/my\/(\w+)$/.exec(x.route||'')||/^#\/spotify-account\/playlist\/(\w+)$/.exec(x.route||'');const own=m&&store.getPlaylistCover(x.route.startsWith('#/my/')?m[1]:'sp:'+m[1]);return own?{...x,cover:own}:x;});
  return items.map(x=>`<div class="library-item${location.hash===x.route?' active':''}" data-library-id="${esc(x.id)}"><a href="${x.route}" title="${esc(x.title)}"><div class="library-art${x.type==='artists'?' artist':''}">${x.cover?img(x.cover):`<div class="ph-cover ${x.className||''}">${I[x.icon]||I.note}</div>`}</div><div class="library-copy"><b>${esc(x.title)}</b><small>${pins.includes(x.id)?I.pin:''}${esc(x.subtitle)}${query&&x.folderName?' · '+esc(x.folderName):''}</small></div></a><button class="icon pin-button${pins.includes(x.id)?' on':''}" data-act="pin" data-id="${esc(x.id)}" aria-label="${pins.includes(x.id)?'Unpin':'Pin'} ${esc(x.title)}" aria-pressed="${pins.includes(x.id)}">${I.pin}</button>${x.folderable||x.isFolder?`<button class="icon library-menu" data-act="library-menu" data-id="${esc(x.id)}" aria-label="Options for ${esc(x.title)}">${I.more}</button>`:''}</div>`).join('') || `<p class="muted pad">${folderId&&!query?'No playlists yet. Add one above, or create a new playlist.':'No matching items in your library.'}</p>`;
}
function renderSidebar(){
  $('#sideFilters').innerHTML=libraryFilters();
  $('#libraryItems').innerHTML=renderLibraryItems()+(!store.getPlaylists().length && !libraryQuery && store.getSettings().libraryFilter==='all'?`<div class="library-empty"><b>Create your first playlist</b><p>Make a home for your favorites.</p><button class="btn small white" data-act="new-playlist">Create playlist</button></div>`:'');
  if($('#pageLibraryItems'))$('#pageLibraryItems').innerHTML=renderLibraryItems();
  if($('#folderItems'))$('#folderItems').innerHTML=renderLibraryItems({folderId:$('#folderItems').dataset.folderId,query:$('#folderQ')?.value||''});
}

function libraryMenu(id){
  const folder=store.getFolder(id);
  if(folder){
    openSheet({head:`<div class="sheet-title">${esc(folder.name)}</div>`,items:[
      {icon:I.plus,label:'Add playlists',fn:()=>folderAddPicker(id)},
      {icon:I.pin,label:store.getPins().includes(id)?'Unpin folder':'Pin folder',fn:()=>store.togglePin(id)},
      {icon:I.edit,label:'Rename folder',fn:async()=>{const name=await ask({title:'Rename folder',value:folder.name,ok:'Save'});if(name)store.renameFolder(id,name);}},
      {icon:I.trash,label:'Remove folder',sub:'Keep all playlists in Your Library',fn:async()=>{if(await confirmBox('Remove folder?',`“${folder.name}” will be removed. Every playlist inside stays in Your Library.`,'Remove folder')){store.deleteFolder(id);go('#/library');toast('Folder removed. Your playlists were kept.');}}}
    ]});return;
  }
  const item=libraryItems(libraryData(),{flat:true}).find(x=>x.id===id&&x.folderable);if(!item)return;
  const pl=playlistDescriptorFromLibrary(id);
  openSheet({head:`<div class="sheet-title">${esc(item.title)}</div>`,items:[
    pl&&{icon:I.share,label:'Share playlist',sub:'Share link, story card or invite',fn:()=>setTimeout(()=>playlistShareSheet(pl),0)},
    {icon:I.folder,label:'Move to folder',sub:item.folderName?'In '+item.folderName:'Organize in Spot+',fn:()=>folderPicker(id)},
    ...(item.folderId?[{icon:I.close,label:'Remove from folder',sub:'Keep in Your Library',fn:()=>{store.moveToFolder(id);toast('Moved to Your Library');}}]:[]),
    {icon:I.pin,label:store.getPins().includes(id)?'Unpin playlist':'Pin playlist',fn:()=>store.togglePin(id)}
  ]});
}
function folderPicker(itemId){
  const current=store.getFolders().find(f=>f.items.includes(itemId));
  openSheet({head:'<div class="sheet-title">Move to folder</div>',items:[
    {icon:I.plus,label:'New folder',fn:async()=>{const name=await ask({title:'New folder',placeholder:'Folder name',ok:'Create'});if(name){const folder=store.createFolder(name);store.moveToFolder(itemId,folder.id);toast('Moved to '+folder.name);}}},
    ...(current?[{icon:I.library,label:'Your Library',sub:'Remove from '+current.name,fn:()=>{store.moveToFolder(itemId);toast('Moved to Your Library');}}]:[]),
    ...store.getFolders().map(f=>({icon:f.id===current?.id?I.check:I.folder,label:f.name,sub:f.id===current?.id?'Current folder':'',fn:()=>{store.moveToFolder(itemId,f.id);toast('Moved to '+f.name);}}))
  ]});
}
function folderAddPicker(id){
  const folder=store.getFolder(id);if(!folder)return;
  const items=libraryItems(libraryData(),{flat:true}).filter(x=>x.folderable&&x.folderId!==id);
  openSheet({head:`<div class="sheet-title">Add to ${esc(folder.name)}</div>`,body:items.length?'':'<p class="sheet-note">All your saved playlists are already here. Create another playlist to add more music.</p>',items:[
    ...items.map(x=>({icon:I.note,label:x.title,sub:x.folderName?'Move from '+x.folderName:x.subtitle,fn:()=>{store.moveToFolder(x.id,id);toast('Added to '+folder.name);}})),
    {icon:I.plus,label:'Create a new playlist',fn:async()=>{const name=await ask({title:'New playlist',placeholder:'Playlist name',ok:'Create'});if(name){const p=store.createPlaylist(name);store.moveToFolder(p.id,id);go('#/my/'+p.id);}}}
  ]});
}
function applyPreferences(){
  const s=store.getSettings();
  document.body.dataset.density=s.density;delete document.body.dataset.accent;document.body.dataset.motion=s.motion;document.body.dataset.textSize=s.textSize;
  const palette=themes.applyTheme(s);
  document.body.dataset.customPalette=s.themeCustom?"yes":"no";
  uiEngine.applyUIEngine(s);
  if (s.drivingMode) document.body.dataset.drive = 'on'; else delete document.body.dataset.drive;
  if (s.immersive) document.body.dataset.immersive = 'on'; else delete document.body.dataset.immersive;
  if(typeof syncStatusColor==='function')queueMicrotask(()=>syncStatusColor());
  syncStatusColor();
  if(typeof syncVisualizer==='function')syncVisualizer();
  if($('#themeLiveName'))$('#themeLiveName').textContent=s.themeCustom?'Your mix':palette.name;
  if($('#themeContrast'))$('#themeContrast').textContent=themes.contrast(palette.accentText,palette.raised).toFixed(1)+':1 accent text contrast';
  const width=Math.max(224,Math.min(420,Number(s.sidebarWidth)||288));
  document.documentElement.style.setProperty('--sidebar',`${width}px`);
  $('#libraryResize').setAttribute('aria-valuenow',String(width));
  document.body.classList.toggle('library-collapsed',!!s.libraryCollapsed);
  scene.install(() => store.getSettings());
  syncAvatars();
  $('#networkNotice').hidden=navigator.onLine;
  renderSidebar();
}
function browseHome(){
  const cats=[['Pop','#8d1766'],['Hip-Hop','#b4431f'],['Rock','#c4283c'],['Electronic','#216078'],['Jazz','#875a2a'],['R&B','#7352a8'],['Classical','#56652d'],['Country','#466d7a']];
  return `${store.getSearches().length?`<div class="sec-head"><h2>Recent searches</h2><button class="link" data-act="clear-searches">Clear</button></div><div class="recent-searches">${store.getSearches().map(q=>`<a class="chip" href="#/search/${encodeURIComponent(q)}">${esc(q)}</a>`).join('')}</div>`:''}<section><h2>Browse music</h2><div class="browse-grid"><a class="browse-card" href="#/spotify" style="--tile:var(--accent)">Spotify collections<small>Official playlists & your library</small>${I.library}</a><a class="browse-card" href="#/dj" style="--tile:#16436b">Made for you<small>Spot+ DJ</small>${I.dj}</a>${cats.map(([name,color])=>`<a class="browse-card" href="#/search/${encodeURIComponent(name)}" style="--tile:${color}">${name}<small>Explore songs & artists</small>${I.note}</a>`).join('')}</div></section>`;
}
// The custom photo stays only on this device; Jams share HTTPS Spotify avatars, never blob URLs.
let refreshedSpotifyId = '', refreshedSpotifyURL = '', photoRefreshInFlight = null;
function spotifyPhoto(){
  const account = store.getSpotifyAccount()?.account;
  const stats = store.getSpotifyStats().account;
  const linked = cachedLinks()?.profile;
  const id = account?.id || stats?.id || linked?.id || '';
  const existing = account?.avatar || stats?.avatar || linked?.avatar || '';
  return refreshedSpotifyId === id && refreshedSpotifyURL ? refreshedSpotifyURL : (/^https:\/\//.test(existing) ? existing : '');
}
async function refreshSpotifyPhoto({force = false} = {}){
  if (photoRefreshInFlight || !navigator.onLine) return photoRefreshInFlight;
  const account = store.getSpotifyAccount()?.account;
  const stats = store.getSpotifyStats().account;
  const linked = cachedLinks()?.profile;
  const id = account?.id || stats?.id || linked?.id || '';
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(id)) return null;
  const key = 'spotplus.photoChecked.' + id;
  let checkedAt = 0;
  try { checkedAt = Number(localStorage.getItem(key)) || 0; } catch { /* private mode */ }
  if (!photo.shouldRefreshPhoto({id, avatar:spotifyPhoto(), checkedAt, force})) return null;
  photoRefreshInFlight = (async()=>{
    try {
      const fresh = await fetchPublic({user:id});
      if (!/^https:\/\//.test(fresh?.avatar || '')) return;
      refreshedSpotifyId = id;
      refreshedSpotifyURL = fresh.avatar;
      if (account?.id === id) store.rememberAccountAvatar(fresh.avatar);
      if (linked?.id === id) await rememberProfileAvatar(fresh.avatar);
      syncAvatars();
    } catch { /* Keep the cached avatar. */ }
    finally {
      try { localStorage.setItem(key,String(Date.now())); } catch { /* private mode */ }
    }
  })().finally(()=>{photoRefreshInFlight = null;});
  return photoRefreshInFlight;
}
function profileName(){const s=store.getSettings(),custom=s.displayName&&s.displayName!=='Your library'?s.displayName.trim():'';return custom||store.getSpotifyAccount()?.account?.name||cachedLinks()?.profile?.name||'Listener';}
function profilePhoto(){const url=photo.customPhotoURL()||spotifyPhoto();return url?safeImage(url):'';}
function syncAvatars(){
  const photo=profilePhoto(),letter=(profileName().trim()[0]||'S').toUpperCase();
  $$('.avatar').forEach(el=>{
    if(photo&&el.dataset.photo!==photo){el.dataset.photo=photo;el.replaceChildren();const im=new Image();im.alt='';im.decoding='async';im.src=photo;im.onerror=()=>{if(el.dataset.photo!==photo)return;el.dataset.photo='';el.classList.remove('has-photo');el.textContent=letter;};el.append(im);el.classList.add('has-photo');}
    else if(!photo){el.dataset.photo='';el.classList.remove('has-photo');el.textContent=letter;}
  });
}
function profilePhotoControls(){
  const spotify = spotifyPhoto();
  return `<div class="profile-edit-actions"><button type="button" class="btn small" data-act="profile-photo-change">Change photo</button>${photo.hasCustomPhoto()?`<button type="button" class="btn small" data-act="profile-photo-spotify">${spotify?'Use Spotify photo':'Remove custom photo'}</button>`:''}</div>`;
}
function viewProfile(){
  const spotifyProfile=store.getSpotifyAccount()?.account;
  const badge=isSupporterBadgeActive()?' <span class="supporter-badge">★ Supporter</span>':'';
  return `<div class="profile-hero"><button type="button" class="avatar" data-act="profile-photo-change" aria-label="Change profile photo">${esc((profileName()[0]||'S').toUpperCase())}</button><div><div class="kicker">Profile${badge}</div><h1>${esc(profileName())}</h1>${profilePhotoControls()}<div class="row-btns"><a class="btn small" href="#/settings">Edit profile</a><button type="button" class="btn small" data-act="access-unlock">Share Spot+</button></div></div></div><div class="stat-row"><div><b>${store.getPlaylists().length}</b>Playlists</div><div><b>${store.getLikes().length}</b>Liked songs</div><div><b>${store.getArtists().length}</b>Following</div></div><p class="muted">Your library and custom profile photo are saved on this device.</p>${spotifyProfile?`<section class="box">${spotifyProfileHtml(spotifyProfile)}<a class="link" href="#/spotify-account">Manage Spotify library</a></section>`:''}${shelf('Following',store.getArtists().map(artistCard))}<h2>Your playlists</h2>${renderLibraryItems()}`;
}
function viewRecent(){const recent=store.getRecent(),k=reg(recent);return `<h1 class="settings-top">Recently played</h1>${recent.length?trackRows(recent,k):emptyState('Your listening starts here','Play something and it will appear here.','Browse music','#/search')}`;}
function viewLocal(){const tracks=store.getLocalFiles(),k=reg(tracks);return `<h1 class="settings-top">Local files</h1><p class="muted">Audio you choose from your phone or computer, stored in this browser.</p><button class="btn white" data-act="import-local">Add audio files</button>${tracks.length?actions(k)+trackRows(tracks,k):emptyState('Bring your own music','Choose audio files you have permission to play. They stay on this device.')}`;}
// Spotify's "Tell Spotify what to play": one pill with the dotted AI mark, the prompt, a Beta tag and the mic.
const DJ_DOTS=`<svg viewBox="0 0 24 24" aria-hidden="true">${[[4,4,.35,1.6],[12,4,1,2.3],[20,4,.35,1.6],[4,12,1,2.3],[12,12,1,2.9],[20,12,1,2.3],[4,20,.35,1.6],[12,20,1,2.3],[20,20,.35,1.6]].map(([x,y,o,r],i)=>`<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}" style="--d:${i*90}ms"/>`).join('')}</svg>`;
function homeDJ(){return `<div class="home-dj dj-pill-wrap"><div class="dj-pill" id="homeDJRequest"><span class="dj-dots" aria-hidden="true">${DJ_DOTS}</span><button type="button" class="dj-pill-open" data-act="dj-sheet" aria-label="Tell Spot+ what to play">Tell Spot+ what to play</button><button type="button" class="dj-pill-play" data-act="dj-session" aria-label="Start your DJ">${I.play}<span>DJ</span></button><button class="icon dj-mic" type="button" data-act="dj-mic" aria-label="Talk to DJ">${I.mic}</button></div></div>`;}
const DJ_SUGGEST=['Something like what I played last night','Upbeat songs for a drive','Chill music to help me focus','Throwbacks from 2010 to 2017','Sad songs for a rainy day','Hype me up for the gym','Late night R&B','Songs I haven’t heard in a while'];
const DJ_EXPAND='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function openDJSheet(){
  const ideas=dj.state.ideas.length?dj.state.ideas:DJ_SUGGEST;dj.getProfile().catch(()=>{});
  const used=new Set(djRecent().map(x=>x.toLowerCase())),pool=ideas.filter(x=>!used.has(x.toLowerCase())),s=(pool.length?pool:ideas)[Math.floor(Math.random()*(pool.length||ideas.length))];
  openSheet({body:`<div class="djs"><div class="djs-top"><button type="button" class="djs-suggest" data-act="dj-sheet-send" data-prompt="${esc(s)}"><span>${esc(s)}</span></button><button type="button" class="icon djs-expand" data-act="dj-expand" aria-label="Open the full DJ">${DJ_EXPAND}</button></div><form id="djSheetForm" class="djs-form"><label class="sr-only" for="djSheetPrompt">Talk to Spot+</label><input id="djSheetPrompt" maxlength="300" placeholder="Talk to Spot+" enterkeyhint="go" autocomplete="off"><button class="icon dj-mic" type="button" data-act="dj-mic" aria-label="Talk to DJ">${I.mic}</button></form><p class="djs-status" id="djSheetStatus" role="status" aria-live="polite"></p><div class="djs-chat" id="djSheetChat" role="status" aria-live="polite" hidden></div>${djRecent().length?`<div class="djs-recent" aria-label="Recent requests">${djRecent().map(p=>`<button type="button" class="djs-chip" data-act="dj-sheet-send" data-prompt="${esc(p)}">${esc(p)}</button>`).join('')}</div>`:''}</div>`});
  $('#sheetPanel').classList.add('dj-sheet');
  $('#djSheetPrompt')?.focus();
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DJ_RECENT='spotplus.djRecent';
const djRecent=()=>{try{const l=JSON.parse(localStorage.getItem(DJ_RECENT)||'[]');return Array.isArray(l)?l.filter(x=>typeof x==='string').slice(0,5):[];}catch{return [];}};
const rememberDJ=p=>{try{localStorage.setItem(DJ_RECENT,JSON.stringify([p,...djRecent().filter(x=>x.toLowerCase()!==p.toLowerCase())].slice(0,5)));}catch{}};
let djSheetCloseTimer=0;
async function sendDJSheet(prompt){
  prompt=(prompt||'').trim();if(!prompt)return;
  clearTimeout(djSheetCloseTimer);
  const chat=$('#djSheetChat'),input=$('#djSheetPrompt');
  if(input){input.value='';input.blur();}
  const say=(html,state='')=>{const st=$('#djSheetStatus');if(st)st.textContent='';if(chat){chat.innerHTML=`<p class="djs-you">${esc(prompt)}</p><p class="djs-dj ${state}">${html}</p>`;chat.hidden=false;}};
  say('<span class="djs-typing" aria-label="Thinking"><i></i><i></i><i></i></span>');
  const before=player.current()?.id;
  dj.start(prompt).catch(()=>{});
  for(let i=0;i<200&&dj.state.busy;i++)await sleep(100);
  const now=player.current();
  if(dj.state.active&&now&&now.id!==before){
    rememberDJ(prompt);
    say(`${esc(dj.state.message||'Here you go.')} First up: <b>${esc(now.title)}</b> by ${esc(now.artist)}.`,'ok');
    djSheetCloseTimer=setTimeout(()=>{if($('#djSheetChat')&&!$('#djSheetPrompt')?.value)closeSheet();},2600);
  }else say(esc(dj.state.message||'The DJ couldn’t find that. Try an artist, a song or a mood.'),'err');
}
function djHostChip(){const h=dj.voice.HOSTS.find(x=>x.id===dj.voice.host())||dj.voice.HOSTS[0];return `<button class="dj-host-chip" data-act="dj-pick" aria-label="Pick your DJ. Now: ${esc(h.name)}"><span class="dj-host-face" aria-hidden="true">${esc(h.name[0])}</span><span><b>${esc(h.name)}</b><small>${esc(h.description)}</small></span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>`;}
function djIdeasHtml(){const ideas=dj.state.ideas.length?dj.state.ideas:['Upbeat songs for a drive','Music to help me focus','Songs I haven’t heard in a while','Hype me up for the gym'];return `<div class="dj-ideas" id="djIdeas" role="list" aria-label="Ideas for you">${ideas.map(x=>`<button role="listitem" class="dj-idea" data-act="dj-suggestion" data-prompt="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;}
// The session, block by block, the way a radio show is laid out: each block's theme, then its songs.
function djSessionHtml(){
 if(!dj.state.segments.length)return `<ol class="dj-how" aria-label="How your DJ works"><li><span aria-hidden="true">${I.play}</span><b>Sets with a theme</b><small>What you’ve had on repeat, throwbacks and new finds, a few songs at a time.</small></li><li><span aria-hidden="true">${I.swap}</span><b>Tap to switch it up</b><small>Tap the DJ button on Now Playing for something different.</small></li><li><span aria-hidden="true">${I.mic}</span><b>Hold to ask</b><small>Hold the DJ button, or use the mic, and ask for anything.</small></li></ol>`;
 const now=dj.currentSegment();
 return dj.state.segments.map(seg=>`<section class="dj-seg ${seg===now?'now':''}"><header class="dj-seg-head"><span class="dj-seg-tag">${esc(seg.label)}</span><b>${esc(seg.title)}</b>${seg===now?'<small>Playing now</small>':''}</header>${trackRows(seg.tracks,reg(seg.tracks))}</section>`).join('');
}
function viewDJ(){
 const s=store.getSettings(),v=dj.voice.state,on=dj.isOn(),seg=dj.currentSegment();
 dj.getProfile().then(()=>{const el=$('#djIdeas');if(el)el.outerHTML=djIdeasHtml();}).catch(()=>{});
 // Get the DJ's on-device voice ready while you look around, so it can talk as soon as you start (5.8.1: Phonon,
 // 44 MB once, instead of the 92 MB Kokoro fallback).
 if(s.djVoice!==false&&s.djDeviceVoice!==false)dj.voice.deviceVoice?.ensure?.();
 return `<section class="dj-stage" id="djStage" data-phase="${v.phase}" data-on="${on}"><div class="dj-stage-top"><span class="dj-dots dj-stage-dots" aria-hidden="true">${DJ_DOTS}</span><h1>DJ</h1>${djHostChip()}</div><p class="dj-voice-note" id="djVoiceNote" hidden></p><div class="dj-wave" aria-hidden="true">${Array.from({length:9},(_,i)=>'<i style="--i:'+i+'"></i>').join('')}</div><div class="dj-now" id="djNow">${on&&seg?`<span>${esc(seg.label)}</span>`:''}</div><div class="dj-live-state" id="djPhase" ${v.phase==='idle'?'hidden':''}>${v.phase==='idle'?'':esc(v.phase)}</div><div class="dj-caption" id="djCaption" role="status">${esc(v.caption)}</div><div class="dj-transcript" id="djTranscript">${esc(v.transcript)}</div><button class="dj-edit" id="djEdit" data-act="dj-edit" ${v.transcript?'':'hidden'}>Edit what I heard</button>
 <div class="dj-controls"><button class="btn primary dj-go" id="djGo" data-act="${on?'dj-change':'dj-session'}">${on?I.swap+'<span>Switch it up</span>':I.play+'<span>Start DJ</span>'}</button><button class="icon mic-button" data-act="dj-mic" aria-label="Talk to DJ" aria-pressed="${v.phase==='listening'}">${I.mic}<span data-mic-label class="sr-only">Talk to DJ</span></button></div></section>
 <section class="dj-ask"><h2>Ask your DJ</h2>${djIdeasHtml()}
 <div class="dj-request-wrap"><form id="djRequest" class="dj-request"><label class="sr-only" for="djPrompt">Ask the DJ</label><input id="djPrompt" maxlength="300" placeholder="A mood, an artist, a moment…" value="${esc(dj.state.request)}" enterkeyhint="send"><button class="btn white" type="submit">Ask</button></form></div></section>
 <section class="dj-session"><h2>Your session</h2><div id="djTracks">${djSessionHtml()}</div></section>
<details class="dj-options"><summary><span>Voice and settings</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
 <div class="live-dj-setup" id="liveDJSetup">${liveDJHtml()}</div>
 <button class="btn small dj-pick-open" data-act="dj-pick">Pick your DJ</button>
 <label class="field"><span>Spoken replies</span><input type="checkbox" role="switch" data-setting="djVoice" ${s.djVoice?'checked':''}></label>
 <label class="field"><span>Talk between songs<small>Off: the DJ only says hello and switches. No chat between songs.</small></span><input type="checkbox" role="switch" data-setting="djCommentary" ${s.djCommentary!==false?'checked':''}></label>
 <label class="field"><span>Keep listening after replies<small>Ask follow-ups without tapping the mic again.</small></span><input type="checkbox" role="switch" id="djConversation" ${v.conversation?'checked':''}></label>
 <button class="btn small" data-act="sleep-timer">Sleep timer</button>
 <p class="dj-privacy">Music pauses while you talk, and the mic turns off when you leave the app. Voice input works best in Safari on iPhone and Chrome on Android.</p></details>`;
}
/* Pick your DJ: language, voice (with a preview) and how much the DJ talks. */
function openDJPicker(lang){
 const current=dj.voice.HOSTS.find(h=>h.id===dj.voice.host());lang||=current.lang.slice(0,2);
 const hosts=dj.voice.HOSTS,talk=store.getSettings().djCommentary!==false;
 const voiceNote=()=>'';dj.voice.ensureNatural();
 openSheet({head:'<div class="sheet-title">Pick your DJ</div>',body:`<div class="djp">
  <div class="djp-hosts">${hosts.map(h=>`<button class="host-choice djp-host ${h.id===current.id?'selected':''}" data-act="dj-host" data-host="${h.id}" aria-pressed="${h.id===current.id}"><span class="dj-host-face" aria-hidden="true">${esc(h.name[0])}</span><span class="djp-host-text"><b>${esc(h.name)}</b><span>${esc(h.accent)} · ${esc(h.description)}</span>${voiceNote(h.id)}</span><small>${I.play}Preview</small></button>`).join('')}</div>
  <h3 class="djp-sub">Commentary</h3>
  <div class="djp-talk" role="group" aria-label="Commentary">
   <button data-act="dj-talk" data-value="full" aria-pressed="${talk}"><b>Talk between songs</b><span>Intros for each set, facts about your music.</span></button>
   <button data-act="dj-talk" data-value="less" aria-pressed="${!talk}"><b>Less talk, more music</b><span>Just a quick hello and when you switch it up.</span></button></div>
  <p class="settings-note" id="djpVoiceState">${esc(djVoiceStatus())}</p></div>`});
 $('#sheetPanel').classList.add('djp-sheet');
}
/* The natural DJ voice runs on this phone: it downloads once (about 400 MB, then it's saved), so say where it's at. */
function djVoiceStatus(){if(store.getSettings().djVoice===false)return 'Spoken DJ is off. Turn on “Spoken replies” to hear your DJ.';
 const dv=dj.voice.deviceVoice?.state;if(store.getSettings().djDeviceVoice!==false){if(dv?.phase==='ready')return 'Natural voices made right on this device. No account, nothing sent anywhere.';if(dv?.phase==='loading')return `Getting the DJ’s on-device voice ready… ${dv.percent||0}% (one-time, about 44 MB). The DJ uses the server voice until then.`;}
 return dj.voice.voiceAvailable?.()?'Natural, human-sounding voices, made on the Spot+ server. Nothing to download.':'Your DJ’s voice is resting right now, so its words show on screen. It’ll talk again soon.';}
function syncDJVoiceNote(){const note=$('#djVoiceNote'),lv=dj.liveVoice.state;if(note){const show=lv.phase==='loading'||lv.phase==='error';note.hidden=!show;if(show)note.textContent=djVoiceStatus();}const p=$('#djpVoiceState');if(p)p.textContent=djVoiceStatus();}
dj.liveVoice.onChange(syncDJVoiceNote);
dj.voice.deviceVoice?.onChange(syncDJVoiceNote);
/* Music videos (5.7): the Video button shows on Now Playing when the song has an official video. Looked up only while
   Now Playing is open, once per song. */
let mvChecked='';
async function syncMusicVideo(){
 const btn=$('#npVideo'),np=$('#np'),t=player.current();if(!btn)return;
 if(!t||np?.hidden){return;}
 if(mvChecked===String(t.id))return;mvChecked=String(t.id);btn.hidden=true;
 const mv=await import('./music-video.js');const found=await mv.find(t).catch(()=>null);
 if(player.current()?.id===t.id)btn.hidden=!found;
}
player.on('state',()=>{if(!$('#np')?.hidden)void syncMusicVideo();});
new MutationObserver(()=>{if(!$('#np')?.hidden)void syncMusicVideo();}).observe($('#np'),{attributes:true,attributeFilter:['hidden']});
/* The DJ button on Now Playing: tap to switch it up, press and hold (beep) to ask for something. */
function syncNPDJ(){
 const row=$('#npDJ');if(!row)return;const t=player.current(),on=dj.isOn();
 row.hidden=!on;if(!on)return;
 const why=dj.whyFor(t?.id),v=dj.voice.state,talking=v.phase==='speaking';
 $('#npDJWhy').textContent=talking&&v.lastVoice?`${v.lastVoice} is talking`:why?`DJ · ${why}`:'DJ';
 row.dataset.busy=String(!!dj.state.busy);row.dataset.talking=String(talking);
 // What the DJ is saying, as subtitles on Now Playing (like a radio host's caption).
 const says=$('#npDJSays');if(says){says.hidden=!talking||!v.caption;if(talking&&says.textContent!==v.caption)says.textContent=v.caption;}
}
(()=>{
 const btn=$('#npDJBtn');if(!btn)return;btn.innerHTML=`<span class="dj-dots" aria-hidden="true">${DJ_DOTS}</span>`;let timer=0,held=false;
 const hold=()=>{held=true;dj.voice.beep();btn.classList.add('held');openDJSheet();if(dj.voice.canListen())dj.voice.listen();};
 btn.addEventListener('pointerdown',e=>{dj.voice.unlockAudio();held=false;btn.setPointerCapture?.(e.pointerId);clearTimeout(timer);timer=setTimeout(hold,450);});
 const up=()=>{clearTimeout(timer);btn.classList.remove('held');if(!held)void dj.switchUp();held=true;};
 btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',()=>{clearTimeout(timer);held=true;btn.classList.remove('held');});
 btn.addEventListener('contextmenu',e=>e.preventDefault());
 btn.addEventListener('click',e=>{if(e.detail===0)void dj.switchUp();});
 player.on('state',syncNPDJ);dj.onChange(syncNPDJ);dj.voice.onChange(syncNPDJ);
})();
function liveDJHtml(){
 const voice=dj.liveVoice.state,model=dj.localModel.status,ready=dj.liveReady(),loading=voice.phase==='loading'||model.phase==='loading';
 const message=ready?'Ready. Replies are generated on this device.':loading?(voice.phase==='loading'?voice.message:model.message):voice.phase==='error'?voice.message:model.phase==='error'?model.message:'Have a real conversation with your DJ. Runs on this device; one-time 600 MB download (use Wi-Fi).';
 return '<div><b>'+(ready?'Live DJ is on':'Live conversation')+'</b><p>'+esc(message)+'</p></div>'+(loading?'<progress aria-label="Preparing live DJ" max="100" value="'+(voice.phase==='loading'?Math.round(voice.progress*.67):67+Math.round(model.progress*.33))+'"></progress><button class="btn small" data-act="dj-live-stop">Cancel setup</button>':ready?'<button class="btn small" data-act="dj-live-stop">End live session</button>':'<button class="btn primary" data-act="dj-live-enable">Enable live DJ</button>');
}
function syncLiveDJ(){if($('#liveDJSetup'))$('#liveDJSetup').innerHTML=liveDJHtml();}
dj.liveVoice.onChange(syncLiveDJ);dj.localModel.onChange(syncLiveDJ);
function syncDJVoice(){
 const v=dj.voice.state,phase=v.phase==='idle'&&dj.state.busy?'thinking':v.phase;
 if($('#djStage')){const stage=$('#djStage');stage.dataset.phase=phase;stage.dataset.voice=v.lastVoice;stage.dataset.responseMs=String(v.responseMs);}
 if($('#djPhase')){const label={listening:'Listening…',thinking:'Thinking…',speaking:'Speaking'}[phase]||phase;$('#djPhase').textContent=phase==='idle'?'':label;$('#djPhase').hidden=phase==='idle';}
 if($('#djCaption'))$('#djCaption').textContent=v.caption;
 if($('#djSheetStatus')&&phase!=='idle'){const lbl={listening:'Listening…',thinking:'Picking your music…',speaking:''}[phase]??'';$('#djSheetStatus').textContent=v.transcript||lbl;if(v.transcript&&$('#djSheetPrompt'))$('#djSheetPrompt').value=v.transcript;}
 if($('#djTranscript'))$('#djTranscript').textContent=v.transcript;
 if($('#djEdit'))$('#djEdit').hidden=!v.transcript;
 $$('[data-act="dj-mic"]').forEach(b=>{b.setAttribute('aria-pressed',String(v.phase==='listening'));b.setAttribute('aria-label',v.phase==='listening'?'Stop listening':'Talk to DJ');const label=b.querySelector('[data-mic-label]');if(label)label.textContent=v.phase==='listening'?'Stop listening':'Talk to DJ';});
 if($('#djConversation'))$('#djConversation').checked=v.conversation;
 if($('#voiceStatus'))$('#voiceStatus').textContent=v.error;
 $$('[data-act="dj-host"]').forEach(b=>{const selected=b.dataset.host===dj.voice.host();b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
}
dj.voice.onChange(syncDJVoice);
function modelStatusHtml(){const s=dj.localModel.status;return `<p class="settings-note">${esc(s.message)}</p>${s.phase==='loading'?`<progress class="model-progress" max="100" value="${s.progress}"></progress>`:''}<div class="row-btns">${s.phase==='idle'||s.phase==='error'?'<button class="btn small white" data-act="model-load">Download & enable local AI</button>':'<button class="btn small" data-act="model-stop">Use lighter DJ</button>'}<button class="btn small" data-act="model-remove">Remove downloaded model</button></div>`;}
function syncVoices(){syncDJVoice();}


function createMenu(){openSheet({head:'<div class="sheet-title">Create</div>',items:[{icon:I.shuffle,label:'Generate a playlist',sub:'Pick artists, genres and a vibe. Spot+ builds it.',fn:()=>go('#/generate')},{icon:I.plus,label:'Create a playlist',sub:'Collect your favorite tracks',fn:()=>handleAct('new-playlist',{})},{icon:I.folder,label:'Create a folder',sub:'Organize playlists in your library',fn:()=>handleAct('new-folder',{})},{icon:I.library,label:'Spotify account & collections',sub:'Connect your account or explore playlists',fn:()=>go('#/spotify')},{icon:I.import,label:'Import a Deezer playlist',fn:()=>handleAct('import-playlist',{})},{icon:I.note,label:'Add local audio files',sub:'From this phone or computer',fn:()=>$('#localFilesInput').click()},{icon:I.dj,label:'Start a DJ session',fn:()=>go('#/dj')},{icon:I.jam,label:'Start a Jam',sub:'Listen together in real time',fn:()=>go('#/jam')}]});}
function profileMenu(){openSheet({head:`<div class="sheet-title">${esc(store.getSettings().displayName)}</div>`,items:[{icon:I.person,label:'Profile',sub:'Your library on this device',fn:()=>go('#/profile')},{icon:I.chart,label:'Your week',sub:'This week’s top songs, minutes and highlights',fn:()=>go('#/week')},{icon:I.history,label:'Your Rewind',sub:'Your listening, all year round',fn:()=>go('#/rewind')},{icon:I.radio,label:'Taste profile',sub:'See and steer what Spot+ recommends',fn:()=>go('#/taste')},{icon:I.blend,label:'Blend',sub:'One playlist from you and a friend',fn:()=>go('#/blend')},{icon:I.history,label:'Listening history',fn:()=>go('#/recent')},{icon:I.settings,label:'Theme Studio',sub:'Make Spot+ yours',fn:()=>go('#/themes')},{icon:I.share,label:'Share Spot+',sub:'Invite a friend, QR code, or Story card',fn:()=>openAccessPrompt()},{icon:I.library,label:'Spotify account',fn:()=>go('#/spotify-account')},{icon:I.settings,label:'Settings',fn:()=>go('#/settings')},{icon:I.dj,label:'Spot+ DJ',fn:()=>go('#/dj')}]});}
function deviceMenu(){
  const conn = player.connectivity.getSnapshot();
  const airPlayOn = conn.airPlay.active;
  const remoteOn = conn.remotePlayback.state === 'connected';
  const items = [];
  if (conn.airPlay.supported) {
    items.push({
      icon: I.device,
      label: 'AirPlay & wireless speakers',
      sub: airPlayOn ? 'Connected via AirPlay' : 'Stream directly to HomePod, Apple TV, or AirPlay speakers',
      fn: () => { if (!player.showAirPlayPicker()) toast('Open Control Center to choose an AirPlay speaker.'); },
    });
  } else if (conn.remotePlayback.supported) {
    items.push({
      icon: I.device,
      label: 'Wireless speakers & Cast',
      sub: remoteOn ? 'Connected to wireless speaker' : conn.remotePlayback.label,
      fn: async () => {
        const res = await player.showWirelessOutputPicker();
        if (!res?.ok && res?.reason !== 'cancelled') toast('No wireless receivers found on this network.');
      },
    });
  }
  if (conn.audioOutputSelectSupported) {
    items.push({
      icon: I.device,
      label: 'Choose audio output',
      sub: 'Switch headphones, speakers, or external DAC',
      fn: async () => {
        const res = await player.connectivity.selectAudioOutput();
        if (res.ok) toast('Audio output changed');
        else toast(res.reason === 'cancelled' ? 'Audio output selection was cancelled.' : res.reason);
      },
    });
  }
  const activeTitle = airPlayOn ? 'AirPlay speaker' : remoteOn ? 'Wireless speaker' : 'This device';
  const activeSub = airPlayOn
    ? 'Streaming wirelessly via AirPlay (direct audio)'
    : remoteOn
      ? 'Streaming via Remote Playback'
      : 'Current audio output · Bluetooth & Lock Screen controls active';
  const note = conn.airPlay.supported
    ? 'Tap AirPlay & wireless speakers below, or use Control Center on iPhone and iPad. Audio effects pause automatically during AirPlay so sound streams directly without Screen Mirroring.'
    : conn.remotePlayback.supported
      ? 'Choose a nearby wireless receiver below, or use your device’s Bluetooth and system audio controls.'
      : 'Use your phone or computer’s audio controls for Bluetooth, car audio, or AirPlay.';
  openSheet({
    head: '<div class="sheet-title">Connect</div>',
    body: `<button class="jam-entry" data-act="jam-open">${I.jam}<div><b>${jam.active ? 'Jam · ' + esc(jam.code) : 'Start a Jam'}</b><small>${jam.active ? jam.members.length + ' listening' : 'Listen together with friends, live'}</small></div>${I.arrow}</button><div class="device-card">${I.device}<div><b>${activeTitle}</b><small>${activeSub}</small></div></div><p class="sheet-note">${note}</p>`,
    items,
  });
}
/* ---------------- Audio, Parametric EQ, AutoEq & DSP Studio ---------------- */
const fxFmt={vocals:v=>v>0?'−'+Math.round(v*100)+'%':'Off',speed:v=>Number(v).toFixed(2).replace(/0$/,'')+'×',pitch:v=>(v>0?'+':'')+v+' st',reverb:v=>Math.round(v*100)+'%',bass:v=>(v>0?'+':'')+v+' dB'};
const audioStudioState={tab:'eq',selectedBand:0,autoEqQuery:'',autoEqForm:'',simple:false};
function buildFxBody(){
  const s=fx.get(),slider=(key,label,min,max,step)=>`<label class="fx-slider"><span>${label}<b id="fxv-${key}">${fxFmt[key](s[key])}</b></span><input type="range" data-fx="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}" aria-label="${label}"></label>`;
  const chip=(act,attr,label,on)=>`<button class="chip${on?' on':''}" data-act="${act}" ${attr}>${esc(label)}</button>`;
  return `<div class="fx">
    <div class="fx-presets">${Object.entries(fx.PRESETS).map(([k,p])=>chip('fx-preset',`data-preset="${k}"`,p.label,s.preset===k)).join('')}</div>
    ${slider('speed','Speed',0.5,1.5,0.01)}
    <div class="fx-row">${[0.75, 1, 1.25, 1.5].map((v) => chip('fx-speed', `data-speed="${v}"`, `${v}×`, Math.abs(s.speed - v) < 0.001)).join('')}</div>
    ${slider('pitch','Pitch',-12,12,1)}
    <div class="fx-row">${chip('fx-toggle','data-key="keepPitch"',s.keepPitch?'Speed keeps pitch':'Speed changes pitch (vinyl)',!s.keepPitch)}</div>
    ${slider('reverb','Reverb',0,1,0.01)}
    <div class="fx-row">${Object.entries(fx.ROOMS).map(([k,room])=>chip('fx-room',`data-room="${k}"`,room.label,s.room===k)).join('')}</div>
    ${slider('bass','Bass',-6,12,1)}
    ${slider('vocals','Center vocal cut',0,1,0.05)}
    <p class="settings-note">Turns down the center of a stereo song. It does not separate the vocal from the instruments.</p>
    <div class="fx-row">${chip('fx-toggle','data-key="eightD"','8D audio',s.eightD)}${chip('fx-toggle','data-key="lofi"','Lo-fi',s.lofi)}</div></div>`;
}
function fxSheet(refresh=false){
  const body=renderAudioStudio({...audioStudioState,simpleEq:audioStudioState.simple,fxBodyHtml:buildFxBody()});
  if(refresh&&!sheet.hidden&&$('#sheetPanel .dsp-studio')){
    const curTab=$('#sheetPanel .dsp-studio').dataset.dspActiveTab;
    if(curTab==='fx'&&audioStudioState.tab==='fx'&&$('#sheetPanel .fx')){syncFx();return;}
    const activeEl=document.activeElement?.id==='autoEqSearch'?{selStart:document.activeElement.selectionStart}:null;
    $('#sheetPanel .dsp-studio').outerHTML=body;
    if(activeEl&&$('#autoEqSearch')){$('#autoEqSearch').focus();try{$('#autoEqSearch').setSelectionRange(activeEl.selStart,activeEl.selStart);}catch{/*ignore*/}}
    return;
  }
  fx.warmUp();
  openSheet({head:'<div class="sheet-title">Audio Studio</div>',body});
}
// Update the open Effects pane in place (no redraw, so a slider being dragged is never interrupted).
function syncFx(){
  const s=fx.get(),panel=$('#sheetPanel .fx');if(!panel)return;
  for(const input of $$('input[data-fx]',panel)){const k=input.dataset.fx;if(document.activeElement!==input)input.value=s[k];const label=$('#fxv-'+k);if(label)label.textContent=fxFmt[k](s[k]);}
  $$('[data-preset]',panel).forEach(c=>c.classList.toggle('on',c.dataset.preset===s.preset));
  $$('[data-room]',panel).forEach(c=>c.classList.toggle('on',c.dataset.room===s.room));
  $$('[data-key]',panel).forEach(c=>{const k=c.dataset.key;c.classList.toggle('on',k==='keepPitch'?!s.keepPitch:!!s[k]);if(k==='keepPitch')c.textContent=s.keepPitch?'Speed keeps pitch':'Speed changes pitch (vinyl)';});
}
let fxFrame=0,fxPending={};
document.addEventListener('input',e=>{
  if(e.target.id==='autoEqSearch'){
    audioStudioState.autoEqQuery=e.target.value;
    fxSheet(true);
    return;
  }
  if(e.target.id==='settingsQ'){filterSettings(e.target.value);return;}
  if(e.target.dataset?.eqPair!==undefined){
    const pair=Number(e.target.dataset.eqPair),val=Number(e.target.value);
    const bands=dsp.setPairGain(dsp.getDSP().bands,pair,val);
    dsp.setDSP({enabled:true,eqEnabled:true,eqPreset:'custom',bands});
    const lbl=$(`#eqPair-${pair}`);if(lbl)lbl.textContent=`${val>0?'+':''}${val.toFixed(1)}`;
    const curveBox=$('#sheetPanel .eq-curve-box');
    if(curveBox)curveBox.outerHTML=renderEQCurveSVG(dsp.getDSP());
    return;
  }
  if(e.target.dataset?.eqGain!==undefined){
    const idx=Number(e.target.dataset.eqGain),val=Number(e.target.value);
    const cur=dsp.getDSP();
    const bands=cur.bands.map((b,i)=>i===idx?{...b,gain:val}:b);
    dsp.setDSP({enabled:true,eqEnabled:true,eqPreset:'custom',bands});
    const lbl=$(`#eqGain-${idx}`);if(lbl)lbl.textContent=`${val>0?'+':''}${val.toFixed(1)}`;
    const curveBox=$('#sheetPanel .eq-curve-box');
    if(curveBox)curveBox.outerHTML=renderEQCurveSVG(dsp.getDSP());
    return;
  }
  if(e.target.dataset?.dspRange){
    const key=e.target.dataset.dspRange,val=Number(e.target.value);
    dsp.setDSP({enabled:true,[key]:val});
    const lbl=$(`#dspv-${key}`);
    if(lbl){
      if(key==='preampDb'||key==='bassEnhanceDb')lbl.textContent=`${val>0?'+':''}${val.toFixed(1)} dB`;
      else if(key==='compressorThreshold')lbl.textContent=`${Math.round(val)} dB`;
      else if(key==='compressorRatio')lbl.textContent=`${val.toFixed(1)}:1`;
      else if(key==='stereoWidth')lbl.textContent=val===0?'Mono':val===100?'Natural (100%)':`${Math.round(val)}%`;
      else if(key==='crossfeedLevel')lbl.textContent=`${Math.round(val)}%`;
      else if(key==='balance')lbl.textContent=Math.abs(val)<0.03?'Center':val<0?`${Math.round(-val*100)}% L`:`${Math.round(val*100)}% R`;
    }
    return;
  }
  if(e.target.dataset?.mixSec!==undefined){
    const sec=Math.max(0,Math.min(12,Math.round(Number(e.target.value)||0)));
    const cur=automix.normalizeMixSettings(store.getSettings());
    applyMixSettings(sec,cur.preferredStyle,cur.curve);
    const lbl=$('#mixSecVal');if(lbl)lbl.textContent=sec?`${sec}s`:'Off';
    const tog=$('#mixToggleInput');if(tog)tog.checked=sec>0;
    return;
  }
  const key=e.target.dataset?.fx;if(!key)return;const v=Number(e.target.value);fxPending[key]=v;if(!fxFrame)fxFrame=requestAnimationFrame(()=>{fxFrame=0;const patch=fxPending;fxPending={};fx.set(patch);});const label=$('#fxv-'+key);if(label)label.textContent=fxFmt[key](v);$$('.fx-presets .chip').forEach(c=>c.classList.remove('on'));
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset?.dspToggle){
    const key=t.dataset.dspToggle,on=t.checked;
    if(key==='enabled')dsp.setDSP({enabled:on});
    else dsp.setDSP({enabled:on?true:dsp.getDSP().enabled,[key]:on});
    fxSheet(true);
    return;
  }
  if(t.dataset?.eqProp){
    const idx=Number(t.dataset.band),prop=t.dataset.eqProp;
    const cur=dsp.getDSP();
    const val=prop==='type'?t.value:Number(t.value);
    const bands=cur.bands.map((b,i)=>i===idx?{...b,[prop]:val}:b);
    dsp.setDSP({enabled:true,eqEnabled:true,eqPreset:'custom',bands});
    fxSheet(true);
  }
});
let lastMixSec=6;
function applyMixSettings(seconds, style='smart', curve='equal-power'){
  const sec=Math.max(0,Math.min(12,Math.round(Number(seconds)||0)));
  if(sec>0)lastMixSec=sec;
  const cleanStyle=automix.MIX_STYLE_IDS.includes(style)?style:'smart';
  const cleanCurve=automix.MIX_CURVES.some(c=>c.id===curve)?curve:'equal-power';
  store.setSettings({automix:String(sec),mixStyle:cleanStyle,mixCurve:cleanCurve});
  player.setAutoMix(sec,cleanStyle,cleanCurve);
  mixBadge();
}
function mixBadge(){
  const m=automix.normalizeMixSettings(store.getSettings());
  $('.np-mix')?.classList.toggle('on',m.enabled);
  $('.np-mix')?.setAttribute('aria-pressed',String(m.enabled));
  $$('.mix-btn').forEach(b=>{
    b.classList.toggle('on',m.enabled);
    b.setAttribute('aria-pressed',String(m.enabled));
    const span=b.querySelector('span');
    if(span)span.textContent=m.enabled?`Mix · ${m.seconds}s`:'Mix';
  });
}
function mixSheet(listKey='', refresh=false){
  const m=automix.normalizeMixSettings(store.getSettings());
  if(m.seconds>0)lastMixSec=m.seconds;
  const curTrack=player.current();
  const hasList=!!(listKey&&listOf(listKey).tracks.length>1);
  const modes=automix.MIX_STYLE_IDS.map(id=>{
    const mode=automix.MIX_MODES[id];
    const on=m.enabled&&m.preferredStyle===id;
    return `<button class="mix-mode${on?' on':''}" data-act="mix-style" data-style="${id}" data-key="${esc(listKey)}" aria-pressed="${on}"><b>${esc(mode.label)}</b><small>${esc(mode.short==='Smart'?'Auto timing':mode.short==='DJ Blend'?'Bass-swap EQ':'Equal-power')}</small></button>`;
  }).join('');
  const curves=automix.MIX_CURVES.map(c=>`<button class="chip${m.curve===c.id?' on':''}" data-act="mix-curve" data-curve="${c.id}" data-key="${esc(listKey)}">${esc(c.label)}</button>`).join('');
  const body=`<div class="mix-sheet">
    <div class="mix-toggle-row"><div><b>Smooth song transitions</b><small>${m.enabled?`${automix.MIX_MODES[m.preferredStyle]?.label||'Smart Mix'} · ${m.seconds}s overlap`:'Blend songs seamlessly with smooth transitions'}</small></div><input id="mixToggleInput" type="checkbox" role="switch" data-act="mix-toggle" data-key="${esc(listKey)}" ${m.enabled?'checked':''} aria-label="Toggle song mix transitions"></div>
    <div class="mix-modes">${modes}</div>
    <label class="fx-slider"><span>Transition overlap<b id="mixSecVal">${m.enabled?`${m.seconds}s`:'Off'}</b></span><input type="range" data-mix-sec min="0" max="12" step="1" value="${m.seconds}" aria-label="Mix transition length in seconds"></label>
    <div class="fx-row" aria-label="Fade curve">${curves}</div>
    <p class="settings-note">${esc(automix.MIX_MODES[m.enabled?m.preferredStyle:'smart'].desc)} Works on iPhone, iPad, Android, and desktop in the app; background/lock-screen playback keeps smooth gapless handoff.</p>
    <div class="mix-actions">
      ${hasList?`<button class="btn primary" data-act="mix-play-list" data-key="${esc(listKey)}">${I.mix}<span>Mix this playlist</span></button>`:''}
      ${player.state.queue.length-player.state.index>2?`<button class="btn" data-act="mix-queue">${I.shuffle}<span>Smooth-order Up Next</span></button>`:''}
      ${curTrack&&!curTrack.local?`<button class="btn" data-act="mix-song-radio">${I.radio}<span>Start song mix</span></button>`:''}
    </div>
  </div>`;
  if(refresh&&!sheet.hidden&&$('#sheetPanel .mix-sheet')){
    $('#sheetPanel .mix-sheet').outerHTML=body;
    return;
  }
  openSheet({head:'<div class="sheet-title">Mix</div>',body});
}
let fxEl=null;
const fxBind=()=>{if(player.el!==fxEl){fxEl=player.el;fx.bind(player.el);}};
player.setEffectsHooks({
  effectsOn:()=>fx.needsAudioGraph(fx.get()),
  isCaptured:fx.isCaptured,
  prepareElement:fx.prepare,
  corsKnown:fx.knownCors,
  canWebAudioCrossfade:fx.canWebAudioCrossfade,
  crossfadeElements:fx.crossfadeElements,
  syncPlaybackState:fx.syncPlaybackState,
});
player.on('time',()=>{if(player.el===fxEl&&!fx.isCaptured(fxEl)&&!player.isAirPlayActive()&&fx.needsAudioGraph(fx.get()))fx.bind(fxEl);});
const fxBadge=()=>{$('.np-fx')?.classList.toggle('on',fx.isAnyAudioActive(fx.get()));const note=$('#sheetPanel .fx-note');if(note&&fx.isBlocked())note.textContent='This song’s audio server restricts cross-origin audio processing, so EQ/DSP is bypassed on this track and resumes automatically on the next compatible track.';};
$('.np-fx')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();fxSheet();});
player.on('state',fxBind);player.on('state',mixBadge);fx.onChange(fxBadge);fxBadge();mixBadge();
addEventListener('spotplus:music-play',fx.resume);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&player.isPlaying()){fx.resume();fx.restoreAfterBackground(player.el);}});
function sleepMenu(){openSheet({head:'<div class="sheet-title">Sleep timer</div>',items:[...[5,15,30,60].map(minutes=>({icon:I.history,label:`${minutes} minutes`,fn:()=>{clearTimeout(sleepTimer);sleepTimer=setTimeout(()=>{player.pause();dj.stop();toast('Sleep timer ended');},minutes*60000);toast(`Playback will pause in ${minutes} minutes`);}})),{icon:I.close,label:'Turn off timer',fn:()=>{clearTimeout(sleepTimer);sleepTimer=null;toast('Sleep timer off');}}]});}
function trapFocus(e,root){if(e.key!=='Tab')return;const focusable=$$('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]',root).filter(el=>el.getClientRects().length);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
document.addEventListener('keydown',e=>{if(!sheet.hidden)trapFocus(e,sheet);else if(npOpen&&matchMedia(MOBILE_QUERY).matches)trapFocus(e,np);if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();go('#/search');}if(!e.target.closest('input,textarea,select,button')&&e.altKey){if(e.key==='ArrowRight'){e.preventDefault();player.next();}if(e.key==='ArrowLeft'){e.preventDefault();player.prev();}}});
document.addEventListener('submit',e=>{if(e.target.id==='catalogSearch'){e.preventDefault();clearTimeout(searchTimer);runSearch($('#q').value.trim());$('#q').blur();}});
$('#globalSearch').addEventListener('submit',e=>{e.preventDefault();go(`#/search/${encodeURIComponent($('#globalQ').value.trim())}`);});
document.addEventListener('submit',e=>{if(e.target.id==='djSheetForm'){e.preventDefault();sendDJSheet(e.target.querySelector('input').value);return;}if(['djRequest','homeDJRequest'].includes(e.target.id)){e.preventDefault();const prompt=e.target.querySelector('input').value.trim();if(e.target.id==='homeDJRequest')go('#/dj');dj.start(prompt);}});
document.addEventListener('change',e=>{if(e.target.id==='djConversation')dj.voice.toggleConversation();});
document.addEventListener('input',e=>{if(['libraryQ','pageLibraryQ'].includes(e.target.id)){libraryQuery=e.target.value;renderSidebar();}});
$('#localFilesInput').addEventListener('change',async e=>{const files=[...e.target.files];if(!files.length)return;const progress=toast('Importing local audio…',{sticky:true});try{for(const file of files)await player.importLocalFile(file);progress.set(`Added ${plural(files.length,'audio file')}`);go('#/local');}catch(err){progress.set(err.message);}finally{progress.close(4000);e.target.value='';}});
$('#spotifyImport').addEventListener('change',async e=>{
  const files=[...e.target.files];if(!files.length)return;
  const progress=toast('Reading your Spotify music library…',{sticky:true});
  try{
    if(files.length>100||files.reduce((sum,f)=>sum+f.size,0)>80*1024*1024)throw new Error('Choose music export files totaling under 80 MB.');
    const bundle={likes:[],playlists:[]};
    for(const file of files){const data=await spotify.importFile(file);bundle.likes.push(...data.likes);bundle.playlists.push(...data.playlists);}
    bundle.likes=[...new Map(bundle.likes.map(t=>[t.id,t])).values()];
    progress.close();
    const confirmed=await ask({title:'Import your Spotify library?',message:`Found ${plural(bundle.likes.length,'saved song')} and ${plural(bundle.playlists.length,'playlist')}. Merge these into your library? Existing music is kept.`,input:false,ok:'Import music'});
    if(!confirmed)return;
    const added=store.importSpotify(bundle);toast(`Imported ${plural(added.liked,'new liked song')} and ${plural(added.playlists,'new playlist')}. Existing playlists were updated.`);go('#/library');
  }catch(error){progress.set(error.message);progress.close(6000);}finally{e.target.value='';}
});
$('#themeImport').addEventListener('change',async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw new Error('Choose a Spot+ theme JSON file under 100 KB.');store.setSettings(readLook(JSON.parse(await file.text())));route({keepScroll:true});toast('Theme applied');}catch(error){toast(error.message);}finally{e.target.value='';}});
$('#profilePhotoInput').addEventListener('change',async e=>{
  const file=e.target.files?.[0];
  e.target.value='';
  if(!file)return;
  try { await photo.savePhoto(file);syncAvatars();await route({keepScroll:true});toast('Profile photo saved on this device'); }
  catch(error){toast(error.message);}
});
$('#bgUpload').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const rec=await scene.saveUpload(file);store.setSettings({scene:{kind:'upload',id:rec.id,x:0.5,y:0.42}});route({keepScroll:true});toast('Background saved');}catch(err){toast(err.message);}});
// Start finding the audio the moment a finger or mouse touches a song, before the tap finishes.
// On computers, hovering a song for a moment also starts finding it.
let hoverTimer=0;document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const row=e.target.closest?.('.trow[data-list]');clearTimeout(hoverTimer);if(!row)return;hoverTimer=setTimeout(()=>{const t=listOf(row.dataset.list)?.tracks?.[Number(row.dataset.i)];if(t)api.prewarm(t);},180);},{passive:true});
document.addEventListener('pointerdown',e=>{const row=e.target.closest('.trow[data-list]');if(!row)return;const t=listOf(row.dataset.list)?.tracks?.[Number(row.dataset.i)];if(t){if(t.id){promoteIntro(t.id,'aac');promoteIntro(t.id,'low');}api.prewarm(t,{interactive:true});}},{passive:true,capture:true});
document.addEventListener('contextmenu',e=>{const libraryRow=e.target.closest('[data-library-id]');if(libraryRow?.querySelector('[data-act="library-menu"]')){e.preventDefault();libraryMenu(libraryRow.dataset.libraryId);return;}const row=e.target.closest('[data-list]');if(row){const {tracks,meta}=listOf(row.dataset.list),index=+row.dataset.i;if(tracks[index]){e.preventDefault();trackSheet(tracks[index],{...meta,index});}}});
$('#libraryResize').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();const bar=e.currentTarget;bar.setPointerCapture(e.pointerId);const move=ev=>{const width=Math.max(224,Math.min(420,ev.clientX-8));document.documentElement.style.setProperty('--sidebar',`${width}px`);bar.setAttribute('aria-valuenow',String(width));};const end=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',end);bar.removeEventListener('pointercancel',end);store.setSettings({sidebarWidth:Number(bar.getAttribute('aria-valuenow'))});};bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);});
$('#libraryResize').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();store.setSettings({sidebarWidth:Math.max(224,Math.min(420,Number($('#libraryResize').getAttribute('aria-valuenow'))+(e.key==='ArrowRight'?16:-16)))});applyPreferences();}});
for(const event of ['online','offline'])window.addEventListener(event,()=>{$('#networkNotice').hidden=navigator.onLine;});
dj.onChange(()=>{if(location.hash==='#/dj'){const status=$('#djStatus');if(status)status.textContent=dj.state.message;const engine=$('#djEngine');if(engine)engine.textContent=dj.state.engine;syncDJVoice();if($('#djTracks'))$('#djTracks').innerHTML=djSessionHtml();const on=dj.isOn(),seg=dj.currentSegment(),go=$('#djGo');if(go){go.dataset.act=on?'dj-change':'dj-session';go.innerHTML=on?I.swap+'<span>Switch it up</span>':I.play+'<span>Start DJ</span>';}if($('#djNow'))$('#djNow').innerHTML=on&&seg?`<span>${esc(seg.label)}</span>`:'';if($('#djStage'))$('#djStage').dataset.on=String(on);}});
player.on('state',()=>{if(location.hash!=='#/dj'||!dj.state.active)return;const seg=dj.currentSegment();if($('#djNow'))$('#djNow').innerHTML=dj.isOn()&&seg?`<span>${esc(seg.label)}</span>`:'';});
dj.localModel.onChange(()=>{if($('#modelState'))$('#modelState').innerHTML=modelStatusHtml();});

/* ---------------- Spotify collections and Theme Studio ---------------- */
let themeUndo=null;
let pendingAccount=null,accountReviewBusy=false;
function accountStatus(message){const status=$('#accountConnectionStatus');if(status)status.textContent=message;}
function beginSpotifyConnection(){
  const nonce=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const urls=spotifyConnectionURLs(location.origin,nonce,syncKey()),phone=accountDevice!=='computer',browser=accountDevice==='iphone'?'Safari':accountDevice==='android'?'Firefox':'your browser';
  pendingAccount={nonce,window:null,started:Date.now()};
  const copy={icon:I.copy,label:'Copy Spotify browser link',sub:`Paste into ${browser}’s address bar to stay on the website.`,fn:async()=>{
    try{await navigator.clipboard.writeText(urls.browser);accountStatus(accountDevice==='iphone'?'Link copied. Paste it in Safari, sign in, tap Copy for Spot+, then come back and tap Paste from Spotify.':`Link copied. Paste it in ${browser}, sign in, then use the Spot+ helper’s Send to Spot+ button.`);toast('Browser link copied');}
    catch{openSheet({head:'<div class="sheet-title">Copy this browser link</div>',body:`<p class="sheet-note">Select and copy this link into ${browser}’s address bar.</p><input class="connection-link" aria-label="Spotify browser link" readonly value="${esc(urls.browser)}">`});}
  }};
  const login={icon:I.person,label:'Open Spotify sign-in',sub:'Sign in on accounts.spotify.com. Keep the helper enabled.',fn:()=>{
    const win=window.open(urls.login,'spotplus-spotify');pendingAccount.window=win;
    if(!win){accountStatus('The browser blocked the sign-in tab. Choose Copy Spotify browser link instead.');toast('Use Copy Spotify browser link');return;}
    accountStatus('Spotify sign-in opened. Waiting for the Spot+ helper on Spotify’s website…');
    setTimeout(()=>{if(pendingAccount?.nonce===nonce&&!pendingAccount.helperReady)accountStatus('No helper detected yet. If Spotify opened its app, return here and use Copy Spotify browser link. Enable the Spot+ helper in Safari/Firefox, then reload Spotify’s website.');},15000);
  }};
  if(accountDevice==='iphone'){
    // One tap. In Safari, open Spotify in a tab so the library returns by itself.
    // In the Home Screen app, jump to real Safari (extensions don't run in-app) and
    // offer Paste the moment the user comes back.
    navigator.clipboard?.writeText(urls.browser).catch(()=>{});
    awaitingPaste=true;
    if(isStandalone()){location.href='x-safari-'+urls.browser;accountStatus('Opening Safari… When the Spot+ panel says ready, tap Copy for Spot+ and come back.');return;}
    const win=window.open(urls.browser,'spotplus-spotify');pendingAccount.window=win;
    accountStatus(win?'Spotify opened. Sign in — your library comes back here by itself.':'Link copied. Paste it into Safari’s address bar.');
    return;
  }
  // Android and computer: one tap, same as iPhone. Spotify opens in a new tab with a
  // link back to this one, so the helper sends the library here automatically.
  navigator.clipboard?.writeText(urls.browser).catch(()=>{});
  if(phone)awaitingPaste=true;
  const win=window.open(urls.browser,'spotplus-spotify');pendingAccount.window=win;
  if(!win){copy.fn();return;}
  accountStatus(phone?'Spotify opened. Sign in, and your library comes back here. If the Spotify app opened instead, paste the copied link into Firefox.':'Spotify opened in a new tab. Sign in, and your library comes back here by itself.');
  setTimeout(()=>{if(pendingAccount?.nonce===nonce&&!pendingAccount.helperReady)accountStatus('Still waiting for the Spot+ helper on Spotify. Check that it’s installed and enabled, then reload Spotify.');},20000);
  void login;
}
let awaitingPaste=false;
function exportBackup(){
  const blob = new Blob([JSON.stringify(store.exportData(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `spotplus-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Lock-screen player opening another web app: a one-time fix guide for Home Screen icons added before 2.2.36.
function showLockScreenFix(){
  markTipSeen(localStorage);
  openSheet({
    head:`<div class="sheet-head fix-head"><div><b>Fix the lock-screen player</b><small>On iPhone, tapping Spot+ on the lock screen can open a different web app. This Spot+ icon was added before the fix; adding it again links the lock screen to Spot+.</small></div></div>`,
    body:`<ol class="fix-steps"><li>Tap <b>Save a backup</b> below. Your library and settings live inside this icon, and the backup also lists your downloaded songs.</li><li>Delete the Spot+ icon from your Home Screen.</li><li>Open <b>coye2.github.io/spot-plus</b> in Safari, then Share → <b>Add to Home Screen</b>.</li><li>Open the new icon and bring your backup back: <b>Settings → Backup → Import</b>. Spot+ then offers to download your songs again (they can’t move between icons, so this takes a while on Wi-Fi).</li></ol>`,
    items:[
      {label:'Save a backup',sub:'Library, playlists and settings',fn:()=>{exportBackup();toast('Backup saved to Files');}},
      {label:'Not now',sub:'Find this later in Settings',fn:()=>{}},
    ]});
}
function isStandalone(){return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;}
function openInSafari(url){if(isStandalone())location.href='x-safari-'+url;else window.open(url,'_blank','noopener');}
// Coming back from Spotify: one tap pastes (iOS requires the tap for clipboard access).
// Coming back from Spotify: show the paste box straight away.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!awaitingPaste||accountReviewBusy||!sheet.hidden)return;
  showPasteSheet('Welcome back',false);
});
// iPhone's programmatic clipboard read shows a small Paste bubble that is easy to
// miss, so on iPhone we use a paste box: tap it, tap Paste, and the paste event hands
// us the text directly (the multi-MB text never has to sit in the field).
const IOS_DEVICE=connectionDevice(navigator.userAgent,navigator.platform,navigator.maxTouchPoints)==='iphone';
async function pasteSpotifyAccount(){
  if(!IOS_DEVICE&&navigator.clipboard?.readText){
    try{const text=await navigator.clipboard.readText();if(isLibraryText(text))return applyPastedLibrary(text);}catch{ /* Denied; use the paste box. */ }
  }
  showPasteSheet('Paste your Spotify library',true);
}
function showPasteSheet(title,focus){
  openSheet({head:`<div class="sheet-title">${esc(title)}</div>`,body:`<p class="sheet-note">On Spotify, tap <b>Copy for Spot+</b>. Then tap the box below and choose <b>Paste</b>.</p><textarea id="accountPasteField" class="connection-link paste-box" rows="3" aria-label="Paste your copied Spotify library" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="Tap here, then Paste"></textarea><p class="sheet-note" id="accountPasteStatus" role="status"></p>`});
  const field=$('#accountPasteField'),note=$('#accountPasteStatus');
  let done=false;
  const take=text=>{
    if(done)return true;
    if(!isLibraryText(text)){note.textContent=text?'That isn’t a Spot+ library. On Spotify, tap Copy for Spot+ again, then paste here.':'';return false;}
    done=true;field.value='';note.textContent='Library pasted';closeSheet();applyPastedLibrary(text);return true;
  };
  field.addEventListener('paste',event=>{
    const text=event.clipboardData?.getData('text/plain')||event.clipboardData?.getData('text')||'';
    if(text){event.preventDefault();take(text);}
  });
  field.addEventListener('input',()=>take(field.value));
  if(focus)field.focus();
}
async function applyPastedLibrary(text){
  try{accountStatus('Opening your copied library…');const raw=await decodeLibraryText(text);accountStatus('Library received. Review it before applying.');await reviewSpotifyAccount(raw);}
  catch(e){accountStatus(e.message);toast(e.message);}
}
function receiveSpotifyAccount(nonce){
  if(window.opener){pendingAccount={nonce,window:window.opener,started:Date.now()};setTimeout(()=>window.opener?.postMessage({type:'spotplus-receiver-ready',nonce},'https://open.spotify.com'),0);}
  return viewSpotifyAccount()+`<p class="connection-feedback" role="status">${window.opener?'Waiting for your library from Spotify. Keep its tab open.':'The browser disconnected the Spotify tab. Use Save library file on Spotify, then Import library file here.'}</p>`;
}
// Spotify's phone website hides the library from the helper. The helper still knows who you are, so read your
// public playlists from your public Spotify profile through Spot+'s own server instead.
async function fillFromPublicProfile(raw){
  accountStatus('Spotify hid your library on its phone site. Bringing in your public playlists…');
  const profile=await fetchPublic({user:raw.account.id}).catch(()=>null);
  const lists=(profile?.playlists||[]).slice(0,60);
  if(!lists.length)throw new Error('Spotify’s phone site hid your library, and your profile has no public playlists. On Spotify’s website tap ᴀA → Request Desktop Website, then Read library again.');
  if(!raw.account.name&&profile.name)raw.account.name=profile.name;
  const out=new Array(lists.length);let done=0;
  const one=async i=>{const p=lists[i];
    try{const d=await fetchPublic({playlist:p.id});
      const tracks=(d.tracks||[]).filter(t=>t?.spotifyId).map(t=>({id:'spotify:'+t.spotifyId,spotifyId:t.spotifyId,provider:'spotify-import',title:t.title,artist:t.artist,album:t.album||'',cover:t.cover||'',coverXl:t.cover||'',duration:t.duration||0,explicit:!!t.explicit,externalUrl:'https://open.spotify.com/track/'+t.spotifyId}));
      out[i]={id:p.id,type:'playlist',title:d.name||p.name,cover:d.cover||p.cover||'',owner:d.owner||'',tracks,status:'ready'};
    }catch{out[i]={id:p.id,type:'playlist',title:p.name,cover:p.cover||'',owner:'',tracks:[],status:'unavailable'};}
    accountStatus(`Bringing in your public playlists: ${++done} of ${lists.length}`);};
  for(let i=0;i<lists.length;i+=4)await Promise.all([i,i+1,i+2,i+3].filter(k=>k<lists.length).map(one));
  raw.playlists=out.filter(Boolean);
}
async function reviewSpotifyAccount(raw){
  if(accountReviewBusy)return false;
  accountReviewBusy=true;
  try{
    if(raw?.publicOnly&&raw.account?.id)await fillFromPublicProfile(raw);
    const snapshot=validateAccountSnapshot(raw),previous=store.getSpotifyAccount();
    const changed=previous&&previous.account.id!==snapshot.account.id;
    const readNotice=accountReadNotice(snapshot);
    const message=`${snapshot.account.name}: ${plural(snapshot.likes.length,'liked song')}, ${plural(snapshot.playlists.length,'playlist')}, ${plural(snapshot.albums.length,'album')} and ${plural(snapshot.artists.length,'artist')}. ${changed?'This replaces the other Spotify account’s copy on this device. ':''}${readNotice?readNotice+' ':''}Complete collections replace the Spotify copy, including removed songs. Your local Spot+ playlists and likes are kept. No changes are sent to Spotify.`;
    if(!await confirmBox('Apply this Spotify library?',message,'Apply library'))return false;
    store.setSpotifyAccount(snapshot);await store.flushSpotifyAccount();
    saveHistory(recentPlaysAsHistory(store.getSpotifyAccount())).catch(()=>{}); // Rewind grows automatically.awaitingPaste=false;toast('Spotify library saved on this device');go('#/spotify-account');return true;
  }catch(e){toast(e.message);return false;}finally{accountReviewBusy=false;}
}
window.addEventListener('message',async event=>{
  if(isAccountMessage(event,pendingAccount,'spotplus-connection-status')){
    pendingAccount.helperReady=true;
    const phase=event.data.phase;
    accountStatus(({ready:'Helper connected. Reading your Spotify library…',reading:'Reading your Spotify library…',done:'Library received. Review it before applying.',error:'The helper needs attention. Return to Spotify’s website to see its message.'})[phase]||'Spotify helper connected.');return;
  }
  if(!isAccountMessage(event,pendingAccount))return;
  const request=pendingAccount;
  if(await reviewSpotifyAccount(event.data.library)){
    event.source.postMessage({type:'spotplus-library-applied',nonce:request.nonce,syncKey:syncKey()},'https://open.spotify.com');
    if(pendingAccount===request)pendingAccount=null;
  }
});
$('#spotifyAccountImport').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  try{if(file.size>ACCOUNT_FILE_LIMIT)throw new Error('Choose a companion library file under 12 MB.');await reviewSpotifyAccount(JSON.parse(await file.text()));}catch(e){toast(e instanceof SyntaxError?'That file is not a valid JSON library.':e.message);}
});
function viewSpotifyHelper(){return `<div class="helper-page"><a class="link helper-back" href="#/spotify-account">← Spotify setup</a><div class="connect-heading"><span class="account-badge">Your music, together</span><h1>Install the Spot+ helper</h1><p>Add your library with a free browser extension.</p></div><div id="helperSetup">${helperInstallHtml(accountDevice)}</div></div>`;}
/* ---------------- Spotify links: no login, no install ---------------- */
function linksSetupHtml(){
  const state=cachedLinks(),lists=state?Object.values(state.playlists):[],has=role=>lists.some(p=>p.role===role);
  const chip=(on,label)=>`<span class="link-chip${on?' on':''}">${label}</span>`;
  const canPaste=!!navigator.clipboard?.readText;
  return `<section class="box links-setup"><span class="account-badge">No login · Nothing to install</span><h2>${state?'Spotify is connected':'Two links, one minute'}</h2>
  <p class="settings-note">${state?'Rewind, your profile and Made For You update by themselves. Add more links anytime.':'Copy two links from the Spotify app and paste them here. That’s it — Rewind, your profile and Made For You then update by themselves.'}</p>
  <ol class="links-steps"><li><b>Your profile:</b> in Spotify, tap your picture → <b>View profile</b> → <b>⋯</b> → <b>Copy link</b>.</li><li><b>On Repeat:</b> search “On Repeat” in Spotify → <b>⋯</b> → <b>Share</b> → <b>Copy link</b>.</li></ol>
  <p class="settings-note">Want more? Do the same for Your Top Songs, daylist or Discover Weekly.</p>
  <div class="links-paste"><textarea id="spotifyLinksField" rows="2" placeholder="Paste Spotify links here" aria-label="Spotify links" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>${canPaste?`<button class="btn" data-act="links-paste">Paste</button>`:''}<button class="btn primary" data-act="links-add">Add</button></div>
  <p class="connection-feedback" id="linksStatus" role="status"></p>
  <div class="link-chips">${chip(!!state?.profile,'Profile')}${chip(has('onRepeat'),'On Repeat')}${chip(has('topSongs'),'Your Top Songs')}${chip(has('daylist'),'daylist')}${chip(has('discoverWeekly'),'Discover Weekly')}</div>
  ${state?`<button class="link" data-act="links-clear">Disconnect Spotify</button>`:''}</section>`;
}
// Spotify links opened in Spot+: a song or an album, with Spotify's own names and covers, playable here.
const spTrack=(t,cover)=>({id:'spotify:'+t.spotifyId,spotifyId:t.spotifyId,title:t.title,searchTitle:t.title,artist:t.artist,album:t.album||'',duration:t.duration,explicit:t.explicit,cover:t.cover||cover||'',coverXl:t.cover||cover||'',...(t.artistIds?.length?{artistIds:t.artistIds}:{})});
async function viewSpTrack(id){
  let d;try{d=await fetchPublic({track:id});}catch{return (await viewSpotifyCollection('track',id))+'<p class="settings-note">Showing Spotify’s player because the song couldn’t load in Spot+ right now.</p>';}
  const t=spTrack(d);spArtists.learnFromTracks([t]);
  const k=reg([t],{name:t.title});
  const by=t.artistIds?.[0]?`<a href="#/sartist/${t.artistIds[0]}"><b>${esc(t.artist)}</b></a>`:`<b>${esc(t.artist)}</b>`;
  setTimeout(()=>{if(location.hash==='#/sptrack/'+id&&!player.isPlaying())player.playList([t],0,{intent:'insta-choose'});},50);
  return header({cover:t.coverXl,kicker:'Song · from a Spotify link',title:t.title,sub:`${by}${d.year?' · '+d.year:''}`})+actions(k,`<button class="btn" data-act="share-song" data-key="${k}">${I.share}Share</button>`)+trackRows([t],k);
}
async function viewSpAlbum(id){
  let d;try{d=await fetchPublic({album:id});}catch{return (await viewSpotifyCollection('album',id))+'<p class="settings-note">Showing Spotify’s player because the album couldn’t load in Spot+ right now.</p>';}
  const tracks=visibleTracks(d.tracks.map(t=>spTrack({...t,album:d.name},d.cover)),store.getSettings()),k=reg(tracks,{name:d.name});
  return header({cover:d.cover,kicker:'Album · from a Spotify link',title:d.name,sub:`<b>${esc(d.owner)}</b> · ${plural(tracks.length,'song')}`})+actions(k,`${dlButton(k)}<button class="btn act-round" data-act="save-list" data-key="${k}" aria-label="Save as playlist">${I.plus}<span>Save as playlist</span></button>`)+trackRows(tracks,k,{numbered:true});
}
/** Opens a Spotify link found in text. Returns true when it handled it. */
function openSpotifyText(text){
  const link=parseSpotify(text);
  if(link){const r=routeFor(link);if(r){go(r);return true;}toast('Spotify profiles open on Spotify');return true;}
  if(isShortLink(text)){toast('That’s a short Spotify link. Open it in Spotify, then Share → Copy link and paste that here.');return true;}
  return false;
}
async function viewLinked(id){
  const state=await loadLinks();
  let p=state?.playlists?.[id];
  if(!p){
    let data=null;try{data=await fetchPublic({playlist:id});}catch{ /* Bridge not updated yet: use Spotify's own player. */ }
    if(!data)return (await viewSpotifyCollection('playlist',id))+'<p class="settings-note">Showing Spotify’s player because the song list couldn’t load right now.</p>';
    const known=spotify.collections.find(c=>c.id===id);
    p={id,name:data.name,cover:known?.cover||data.cover,tracks:data.tracks,owner:data.owner,ownerId:data.ownerId,ownerAvatar:data.ownerAvatar,followers:data.followers};
    spArtists.learnFromTracks(data.tracks);
  }
  // Spotify's own album art when the page gave it; otherwise look it up.
  const tracks=await Promise.all(p.tracks.slice(0,100).map(async t=>{const a=t.cover?null:await api.trackArtwork(t.artist.split(',')[0],t.title).catch(()=>null);return {id:'spotify:'+t.spotifyId,spotifyId:t.spotifyId,title:t.title,searchTitle:t.title,artist:t.artist,album:t.album||'',duration:t.duration,explicit:t.explicit,cover:t.cover||a?.cover||'',coverXl:t.cover||a?.coverXl||'',preview:a?.preview||'',...(t.artistIds?{artistIds:t.artistIds}:{}),...(t.addedBy?{addedBy:t.addedBy}:{})};}));
  const list=visibleTracks(tracks,store.getSettings()),k=reg(list,{name:p.name,cover:p.cover||list[0]?.coverXl||'',subtitle:`${p.owner?p.owner+' · ':''}${plural(list.length,'song')}`});
  // Who made it, like Spotify: their photo and name (linking to their profile), then followers and length.
  const by=p.owner?`${p.ownerAvatar?`<img class="owner-pic" src="${esc(safeImage(p.ownerAvatar))}" alt="">`:''}${p.ownerId?`<a href="https://open.spotify.com/user/${encodeURIComponent(p.ownerId)}" target="_blank" rel="noopener"><b>${esc(p.owner)}</b></a>`:`<b>${esc(p.owner)}</b>`}${contributors(list)}${p.followers?` · ${p.followers.toLocaleString()} saves`:''} · `:'';
  return header({cover:p.cover||list[0]?.coverXl,kicker:p.owner&&p.owner!=='Spotify'?'Playlist':'From Spotify',title:p.name,sub:`${by}${list.length} songs`})+actions(k,`${dlButton(k,'spl:'+id)}<button class="btn icon-only" data-act="playlist-menu" data-kind="spotify" data-id="${esc(id)}" data-key="${k}" aria-label="More options for ${esc(p.name)}">${I.more}</button>`)+trackRows(list,k,{numbered:p.role==='onRepeat'||p.role==='topSongs'});
}
function viewSpotifyAccount(){
 const account=store.getSpotifyAccount();
 return `<div class="connect-heading"><span class="account-badge">Your music, together</span><h1>${account||cachedLinks()?'Your Spotify':'Connect Spotify'}</h1><p>${account?'Your profile and music, saved on this device.':'Your top music, profile and Rewind, kept up to date for you.'}</p></div>
  ${account?`<section class="box"><div class="kicker">Library saved on this device</div>${spotifyProfileHtml(account.account)}<p class="muted">Last read from Spotify: ${esc(new Date(account.capturedAt).toLocaleString())}</p><div class="account-stats">${[['Liked songs',account.likes.length],['Playlists',account.playlists.length],['Albums',account.albums.length],['Artists',account.artists.length]].map(([label,n])=>`<div class="account-stat"><b>${n}</b><span>${label}</span></div>`).join('')}</div><div class="account-actions"><a class="btn primary" href="#/spotify-account/likes">${I.heartFill}Spotify Liked Songs</a><button class="btn" data-act="account-connect">Refresh from Spotify</button>${accountDevice==='iphone'?'<button class="btn" data-act="account-paste">Paste from Spotify</button>':''}<button class="btn" data-act="account-disconnect">Remove connection</button></div><p class="settings-note">This is your last saved library copy. Refresh while Spotify is open to get changes. Edits in Spot+ stay in Spot+.</p>${accountReadNotice(account)?`<p class="account-status">${esc(accountReadNotice(account))}</p>`:''}${account.skipped?`<p class="settings-note">${account.skipped} unsupported or unavailable items were skipped. The companion currently reads music tracks.</p>`:''}</section>`:''}

 <div class="connect-choose">
 ${linksSetupHtml()}
 <section class="box connect-full"><span class="account-badge">Liked Songs & every playlist</span><h2>${account?'Keep your library in sync':'Bring your whole library'}</h2><p class="settings-note">A small free helper reads your Spotify library on Spotify’s website and hands it to Spot+. Three steps, about five minutes, once. We picked your device; switch if needed.</p><div id="accountSetup">${setupHtml(accountDevice)}</div></section>
 </div>
 <details class="connection-help"><summary>No helper? Use Spotify’s data download</summary><p class="settings-note">Request <b>Account data</b> on <a href="https://www.spotify.com/account/privacy/" target="_blank" rel="noopener">Spotify’s privacy page</a>. When Spotify emails the ZIP (a few days), choose it here.</p><button class="btn" data-act="spotify-import">${I.import}Choose Spotify ZIP</button></details>
  ${account?.playlists.length?`<section><h2>Your Spotify playlists</h2><div class="account-cards">${account.playlists.map(p=>`<a class="card" href="#/spotify-account/playlist/${p.id}">${img(p.cover)}<div class="ctitle">${esc(p.title)}</div><div class="csub">${p.status==='unavailable'&&!p.tracks.length?'Tracks unavailable':p.tracks.length+' songs'}${p.status==='unavailable'&&p.tracks.length?' · Saved copy':p.status==='partial'?' · Incomplete read':''}</div></a>`).join('')}</div></section>`:''}

 `;
}
function viewSpotifyAccountList(id){
  const account=store.getSpotifyAccount();if(!account)return emptyState('Connect your Spotify library','Connect Spotify to see your saved music here.','Spotify account','#/spotify-account');
  const p=id==='likes'?{title:'Spotify Liked Songs',tracks:account.likes,status:account.likesUnreadable?'partial':'ready',unreadable:account.likesUnreadable}:account.playlists.find(x=>x.id===id);
  if(!p)return emptyState('Playlist not in this copy','Refresh your Spotify library to check for changes.','Spotify account','#/spotify-account');
  const added=id==='likes'?[]:store.getSpotifyAdds(id).filter(t=>!p.tracks.some(x=>x.id===t.id));
  const tracks=visibleTracks([...p.tracks,...added],store.getSettings()),key=reg(tracks,{name:p.title,spotifyPlaylistId:id==='likes'?'':id});
  const own=id==='likes'?'':store.getPlaylistCover('sp:'+id),cover=own||p.cover;
  return header({cover,coverHtml:cover?'':mosaic(tracks),kicker:'Spotify library copy',title:p.title,sub:`${esc(p.owner||account.account.name)}${contributors(tracks)} · ${plural(tracks.length,'song')} · Updated ${esc(new Date(account.capturedAt).toLocaleDateString())}`})+(tracks.length?actions(key,`${dlButton(key,'sp:'+id)}<button class="btn" data-act="save-list" data-key="${key}">${I.plus}Make editable copy</button>${id==='likes'?'':`<button class="btn icon-only" data-act="cover-pl" data-id="sp:${esc(id)}" aria-label="${own?'Change or remove cover photo':'Add a cover photo'}">${I.image}</button><button class="btn icon-only" data-act="playlist-menu" data-kind="spotify-account" data-id="${esc(id)}" data-key="${key}" aria-label="More options for ${esc(p.title)}">${I.more}</button>`}<a class="btn" href="#/spotify-account">Refresh & account</a>`):'<div class="account-actions"><a class="btn" href="#/spotify-account">Refresh & account</a></div>')+(p.status==='unavailable'?'<p class="account-status">Spotify could not return this playlist on the last refresh. Any previous tracks have been kept.</p>':p.status==='partial'?'<p class="account-status">Song entries with incomplete details: '+p.unreadable+'. An existing copy of this collection is kept; otherwise, only readable songs are shown. Refresh from Spotify to try again.</p>':'')+(added.length?`<p class="settings-note">${plural(added.length,'song')} added in Spot+ ${added.length>1?'are':'is'} at the end. Spotify itself isn’t changed.</p>`:'')+trackRows(tracks,key);
}
// Blends and shared playlists: everyone who added songs, like Spotify's "You and Alex".
function contributors(tracks){const names=[...new Set(tracks.map(t=>t.addedBy?.name).filter(Boolean))];return names.length>1?' · with '+esc(names.slice(0,4).join(', '))+(names.length>4?` and ${names.length-4} more`:''):'';}
function spotifyCard(p){const type=p.type||'playlist';return `<a class="card spotify-card" href="${type==='playlist'?'#/linked/'+p.id:'#/spotify/'+type+'/'+p.id}">${img(p.cover)}<div class="ctitle">${esc(p.title)}</div><div class="csub">Spotify · ${esc(p.category||'Shared link')}</div></a>`;}
function artistCollections(a){const official=spotify.collections.find(p=>p.artist?.toLowerCase()===a.name.toLowerCase());return `<section><h2>Featuring ${esc(a.name)}</h2><div class="artist-collections"><a class="collection-tile" href="#/radio/${a.id}">${img(a.picture)}<div><b>${esc(a.name)} Radio</b><small>Spot+ mix · Powered by Deezer</small></div>${I.radio}</a>${official?`<a class="collection-tile" href="#/spotify/playlist/${official.id}">${img(official.cover||a.picture)}<div><b>${esc(official.title)}</b><small>Official Spotify playlist</small></div>${I.arrow}</a>`:`<a class="collection-tile" href="#/essentials/${a.id}">${img(a.picture)}<div><b>${esc(a.name)} essentials</b><small>Popular tracks · Deezer</small></div>${I.play}</a>`}</div><a class="link" href="https://open.spotify.com/search/${encodeURIComponent('This Is '+a.name)}" target="_blank" rel="noopener">Find more artist playlists on Spotify ${I.arrow}</a></section>`;}
async function viewRadio(id){const [d,radio]=await Promise.all([api.artist(id),api.artistRadio(id)]);const tracks=visibleTracks(radio,store.getSettings()),key=reg(tracks,{name:d.artist.name+' Radio'});return header({cover:d.artist.pictureXl||d.artist.picture,kicker:'Artist radio · Spot+',title:d.artist.name+' Radio',sub:`A mix from Deezer’s artist radio · ${plural(tracks.length,'song')}`})+actions(key,`<button class="btn act-round" data-act="save-list" data-key="${key}" aria-label="Save as playlist">${I.plus}<span>Save as playlist</span></button>`)+trackRows(tracks,key);}
async function viewEssentials(id){const d=await api.artist(id),tracks=visibleTracks(d.top,store.getSettings()),key=reg(tracks,{name:d.artist.name+' essentials'});return header({cover:d.artist.picture,kicker:'Artist essentials · Deezer',title:d.artist.name+' essentials',sub:'Popular tracks from the Deezer catalog.'})+actions(key,`<button class="btn act-round" data-act="save-list" data-key="${key}" aria-label="Save as playlist">${I.plus}<span>Save as playlist</span></button>`)+trackRows(tracks,key);}
async function viewSpotify(){
  const linked=cachedLinks(),groups=['Charts','Editorial','Moods','Decades','This Is'];
  return `<div class="spotify-heading"><div><div class="kicker">Spotify</div><h1>Spotify collections</h1><p class="muted">Spotify’s playlists, playable in Spot+. No login needed.</p></div></div>
  ${linked?'':`<a class="link-cta" href="#/spotify-account"><span>${I.library}</span><div><b>Connect Spotify</b><small>Takes a minute. No login, nothing to install.</small></div>${I.arrow}</a>`}
  <form id="spotifyLinkForm" class="dj-request"><label class="sr-only" for="spotifyLink">Spotify playlist, artist, album or track link</label><input id="spotifyLink" type="url" required placeholder="Paste any Spotify playlist link"><button class="btn primary">Open</button></form>
  ${groups.map(g=>shelf(g,spotify.collections.filter(p=>p.category===g).map(spotifyCard))).join('')}
  ${store.getSpotifyLinks().length?shelf('Saved links',store.getSpotifyLinks().map(spotifyCard)):''}`;
}
async function viewSpotifyCollection(type,id){const known=spotify.collections.find(p=>p.id===id)||store.getSpotifyLinks().find(p=>p.id===id);let p;try{p=await spotify.metadata({type,id,...known});}catch{p={type,id,title:known?.title||'Spotify '+type,cover:known?.cover||''};}return header({cover:p.cover,kicker:'Spotify · '+type,title:p.title,sub:'Official Spotify player · Content and playback are provided by Spotify.'})+(type==='artist'?'<p class="spotify-counter" data-counter="artist" data-spotify-artist-id="'+id+'">Loading Spotify listeners…</p>':'')+`<div class="actions"><button class="btn white spotify-open" data-act="spotify-open-player" data-type="${type}" data-id="${id}">${I.play}Open Spotify player</button><button class="btn" data-act="spotify-save" data-type="${type}" data-id="${id}">${I.plus}Save link</button><a class="btn" href="${spotify.urlFor({type,id})}" target="_blank" rel="noopener">Open in Spotify ${I.arrow}</a>${type==='playlist'?`<button class="btn icon-only" data-act="playlist-menu" data-kind="spotify" data-id="${esc(id)}" aria-label="More options for ${esc(p.title)}">${I.more}</button>`:''}</div><div id="spotifyPlayer"></div><p class="settings-note">Spotify’s player has its own queue. To bring your own playlist tracks into the Spot+ player, import your Spotify data from <a href="#/spotify">Spotify collections</a>.</p>`;}
function lookPreferences(s){
  const prefs=uiEngine.normalizeUISettings(s);
  for(const key of ['lyricsDelayMs','lyricsTranslation','lyricsTargetLang','playerDoubleTapSeek','playerHold2x'])delete prefs[key];
  return prefs;
}
function themeSettings(s){const p=themes.palette(s);return {...lookPreferences(s),usePreset:!s.themeCustom,themeMode:s.themeMode||p.mode,themePreset:s.themePreset||'pine',themeCustom:{accent:p.accent,surface:p.surface,raised:p.raised},amoled:s.amoled!==false,cornerRadius:p.radius,coverStyle:s.coverStyle||'square',density:s.density,textSize:s.textSize,motion:s.motion,textColor:s.textColor||'',textHalo:s.textHalo||'auto'};}
function downloadJson(data,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function themeModeSwitch(s){
  const mode=themes.MODES.includes(s.themeMode)?s.themeMode:(themes.presets.find(t=>t.id===s.themePreset)?.mode||'dark');
  return `<div class="mode-switch" role="group" aria-label="Appearance">${[['light','Light'],['dark','Dark'],['system','Auto'],['clear','Clear']].map(([value,label])=>`<button data-act="theme-mode" data-mode="${value}" aria-pressed="${mode===value}">${label}</button>`).join('')}</div>`;
}
function themePresetGroups(s,p){
  const groups=[[studio.colors,paletteGroups[studio.colors]]];
  return groups.map(([title,test])=>`<section><div class="theme-presets">${themes.presets.filter(test).map(t=>{const x=themes.palette({...s,themePreset:t.id,themeCustom:null,themeMode:t.mode||s.themeMode});const on=!s.themeCustom&&t.id===p.id;return `<button class="theme-preset${on?' selected':''}" data-act="theme-preset" data-id="${t.id}" aria-pressed="${on}"><div class="theme-swatch" style="--swatch-surface:${x.surface};--swatch-raised:${x.raised};--swatch-accent:${x.accent}"><span></span><i></i><b></b></div><strong>${t.name}</strong><small>${t.note}</small></button>`;}).join('')}</div></section>`).join('');
}
async function viewBackgrounds(category = "") {
  await scene.loadCatalog();
  return scene.page({ category, settings: store.getSettings(), uploads: scene.listUploads(), esc });
}
const studio = {search:'', colors:'Signature', detail:''};
const families = uiEngine.layoutStyles();
const paletteGroups = {Signature:t=>!t.material&&!t.mode, Material:t=>t.material&&!t.mode, Light:t=>t.mode==='light'};
const themeSections = {layouts:'All layouts',colors:'App colors',adjust:'Customize',saved:'Saved looks'};
/** Every layout that comes in colors: the one in use first, then Pocket, Stick and Wave, then the rest A to Z. */
function colorFamilies(active){
  const current=uiEngine.layoutId(active?.id||'');
  const withColors=families.filter(f=>uiEngine.layoutColors(f.id).length>1).map(f=>f.id);
  const lead=[current,'pocket','stick','wave'].filter((id,i,a)=>withColors.includes(id)&&a.indexOf(id)===i);
  return [...lead,...withColors.filter(id=>!lead.includes(id))];
}
function themeHome(ui, palette) {
  const active=uiEngine.UI_STYLES[ui.uiStyle];
  const tile=id=>{
    const choices=uiEngine.layoutColors(id);
    const own=choices.filter(f=>id==='pocket'?f.glass:!f.glass&&!f.tint),tints=choices.filter(f=>f.tint);
    // Layouts with the shared range: show five colors spread across it (mint, cobalt, violet, coral, lemon).
    const samples=(own.length>=5||!tints.length?own:[...own,...tints.filter((_,i)=>i%2===0)]).slice(0,5);
    return `<a class="st-direct" href="#/themes/${id}">
      <strong>${choices[0].name} colors</strong>
      <span class="st-dots" aria-hidden="true">${samples.map(f=>`<i style="--dot:${f.swatch}"></i>`).join('')}</span>
      <small>${choices.length} colors <b aria-hidden="true">›</b></small>
    </a>`;
  };
  const row=(id,subtitle,icon)=>`<a class="st-link" href="#/themes/${id}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>
    <span><strong>${themeSections[id]}</strong><small>${esc(subtitle)}</small></span><b aria-hidden="true">›</b></a>`;
  return `<div class="st-current"><span>Using <strong>${esc(active.name)}</strong></span><button data-act="theme-undo">Undo</button></div>
    <div class="st-players" role="list" aria-label="Layouts with colors">${colorFamilies(active).map(tile).join('')}</div>
    <div class="st-links">
      ${row('layouts',families.length+' layouts · Search by name','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}
      ${row('colors',palette+' · Light or dark','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3v18M16 7v10M19 10v4')}
      ${row('adjust','Artwork, fonts, glass and gestures','M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z')}
      ${row('saved','Apply, import or export','M6 3h12v18l-6-4-6 4z')}
    </div>`;
}
function layoutPicker(id,ui) {
  const choices=uiEngine.layoutColors(id);
  const base=choices[0];
  const buttons=items=>items.map(f=>{
    const label=f===base ? (id==='wave'?'Orange':['pocket','stick'].includes(id)?'Silver':'Original') : f.name.replace(/^(Pocket|Wave) Glass · /,'').replace(base.name+' ','');
    return `<button data-act="ui-style" data-style="${f.id}" aria-pressed="${ui.uiStyle===f.id}">
      <i class="${f.glass?'st-glass':''}" style="--dot:${f.swatch}"></i>${esc(label)}</button>`;
  }).join('');
  const glass=choices.filter(f=>f.glass);
  return `<p class="st-hint">Tap a color to apply ${base.name}.</p>
    <div class="st-finishes">
    ${glass.length?`<h3>AMOLED Liquid Glass</h3>${buttons(glass)}<h3>${id==='wave'?'Light &amp; dark':'Metallic'}</h3>`:''}
    ${buttons(choices.filter(f=>!f.glass))}
    </div>`;
}
function studioResults(ui) {
  const query=studio.search.trim();
  const all=uiEngine.browseLayouts(query);
  const selected=uiEngine.layoutId(ui.uiStyle);
  if(!all.length)return '<p class="muted">No matches. Try Pocket, Stick or a color.</p><button class="btn" data-act="studio-reset">Clear search</button>';
  const grid=items=>`<div class="st-grid">${items.map(s=>{
    const base=uiEngine.layoutId(s.id), on=s.color ? ui.uiStyle===s.id : selected===base;
    const item=on ? uiEngine.UI_STYLES[ui.uiStyle] : s;
    const count=s.color?0:uiEngine.layoutColors(base).length;
    const tag=count>1?'a':'button';
    const action=count>1?`href="#/themes/${base}"${on?' aria-current="true"':''}`:`data-act="ui-style" data-style="${item.id}" aria-pressed="${on}"`;
    return `<${tag} class="st-card" ${action} title="${esc(s.tagline||s.name)}">
      <span aria-hidden="true" class="ui-mini-preview ui-mini-player ui-mini-${base} ui-mini-${item.id}" style="--sample:${item.swatch||'var(--accent)'}"><i></i><b></b><span></span></span>
      <span class="st-name">${esc(s.name)}${count>1?`<small>${count} colors ›</small>`:on?'<b>✓</b>':''}</span>
    </${tag}>`;
  }).join('')}</div>`;
  if(query)return grid(all);
  return uiEngine.UI_GROUP_ORDER.map(g=>{
    const items=all.filter(s=>uiEngine.styleGroup(s.id)===g.id);
    return `<details class="st-group" name="collections" ${studio.group===g.id?'open':''} data-group="${g.id}">
      <summary><strong>${g.title}</strong><small>${items.length}</small></summary>${grid(items)}</details>`;
  }).join('');
}
function studioLayouts(ui) {
  return `<div class="st-tools"><input id="stFind" type="search" aria-label="Search layouts and colors" placeholder="Search layouts and colors" value="${esc(studio.search)}"></div>
    <div id="stResults">${studioResults(ui)}</div>`;
}
document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.st-group[open]') && e.target.isConnected)studio.group=e.target.dataset.group;
},true);
document.addEventListener('input',e=>{
  if(e.target.id!=='stFind')return;
  studio.search=e.target.value;
  $('#stResults').innerHTML=studioResults(uiEngine.normalizeUISettings(store.getSettings()));
});
document.addEventListener('change',e=>{
  if(e.target.id==='stCollection'){
    studio.colors=e.target.value;
    route({keepScroll:true});
  }
});

function fold(title, body) {
  return `<details class="st-fold" ${studio.detail===title?'open':''}><summary>${title}</summary>${body}</details>`;
}
document.addEventListener('toggle',e=>{
  if(!e.target.matches?.('.st-fold'))return;
  const name=e.target.querySelector('summary').textContent;
  if(e.target.open){
    studio.detail=name;
    $$('.st-fold').forEach(d=>{if(d!==e.target)d.open=false;});
  }else if(studio.detail===name)studio.detail='';
},true);
function readLook(data) {
  const result=themes.normalizeTheme(data);
  if(typeof data.settings.uiStyle==='string' && uiEngine.UI_STYLES[data.settings.uiStyle]?.id===data.settings.uiStyle){
    Object.assign(result,lookPreferences(data.settings));
    if(data.settings.usePreset)result.themeCustom=null;
    if(data.settings.textColor==='')result.textColor='';
  }
  return result;
}
function viewCoverFlow(){
  const albums = coverAlbums(store.getRecent());
  setTimeout(() => mountCoverFlow(document.getElementById('flow'), albums, { onOpen: (item) => { if (item.href) go(item.href); } }), 0);
  if (!albums.length) return `<h1>Album flow</h1><p class="empty">Play a few songs and their albums show up here, from listening already saved on this device.</p>`;
  return `<h1>Album flow</h1><p class="ui-collection-note">Drag, or use the arrows and the keyboard. Only the nearby covers are drawn.</p><div id="flow" class="flow" tabindex="0"><div class="flow-nav"><button type="button" data-flow="prev" aria-label="Previous album">Prev</button><button type="button" data-flow="next" aria-label="Next album">Next</button></div><div class="flow-stage"></div><div class="flow-meta"><b data-flow="title"></b><span data-flow="artist"></span></div></div>`;
}
function viewThemes(section){
  const s=store.getSettings(),p=themes.palette(s),ui=uiEngine.normalizeUISettings(s);
  if(!themeUndo){
    themeUndo={...themeSettings(s),...ui,themeCustom:s.themeCustom||null,interfaceRules:s.interfaceRules||[],drivingMode:s.drivingMode,immersive:s.immersive};
    delete themeUndo.usePreset;
    studio.colors=Object.keys(paletteGroups).find(g=>themes.presets.some(t=>t.id===p.id&&paletteGroups[g](t)))||'Signature';
    Object.assign(studio,{detail:'',search:'',group:uiEngine.styleGroup(ui.uiStyle)});
  }
  const selUI=(key,opts)=>`<select data-setting="${key}">${opts.map(([v,l])=>`<option value="${v}"${ui[key]===v?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
  const tools=`<div class="ui-pack-row"><a class="btn" href="#/flow">Album flow</a><button type="button" class="btn" data-act="drive-toggle" aria-pressed="${store.getSettings().drivingMode?'true':'false'}">Driving layout</button><button type="button" class="btn" data-act="immersive-toggle" aria-pressed="${store.getSettings().immersive?'true':'false'}">Quieter player</button></div><h3>Automatic layout</h3><div class="ui-rule-row">${[['off','Off'],['night-paper','Paper at night'],['wide-desk','Desk on a wide screen'],['phone-stick','Stick on a phone']].map(([id,label])=>`<button type="button" class="btn" data-act="interface-rule" data-rule="${id}" aria-pressed="${JSON.stringify(s.interfaceRules||[])===JSON.stringify(RULE_PRESETS[id])}">${label}</button>`).join('')}</div>`;
  const packs=`<button type="button" class="btn" data-act="pack-export">Export pack</button><button type="button" class="btn" data-act="pack-import">Import pack</button><input id="themePackFile" type="file" accept="application/json,.json" hidden>`;
  const uiCustomSection=`${fold('Artwork and visualizer',`<div class="sp-custom-grid">
          <label class="field"><span>Player background<small>Fluid art, frosted blur, loops, visualizer, or AMOLED.</small></span>${selUI('playerBg',uiEngine.PLAYER_BACKGROUNDS.map(b=>[b.id,b.label]))}</label>
          <label class="field"><span>Music visualizer<small>Web Audio spectrum, Fluid Hills, or artwork glow.</small></span>${selUI('visualizerMode',uiEngine.VISUALIZER_MODES.map(v=>[v.id,v.label]))}</label>
          <label class="field"><span>Artwork roundness<small><b data-range-value="artRadius">${ui.artRadius}px</b> cover corners.</small></span><input type="range" min="0" max="28" step="2" value="${ui.artRadius}" data-setting="artRadius" aria-label="Artwork corner radius"></label>
        </div>`)}
${fold('Fonts, glass and animation',`<div class="sp-custom-grid">
          <label class="field"><span>Typography<small>Font pairing across menus, titles, and lyrics.</small></span>${selUI('fontChoice',uiEngine.FONT_PAIRINGS.map(f=>[f.id,f.label]))}</label>
          <label class="field"><span>Animation feel<small>Spring transitions and drifting backgrounds.</small></span>${selUI('animIntensity',[['full','Full fluid'],['subtle','Subtle'],['reduced','Reduced']])}</label>
          <label class="field"><span>Glass tint strength<small><b data-range-value="glassIntensity">${ui.glassIntensity}%</b> surface opacity.</small></span><input type="range" min="20" max="100" step="4" value="${ui.glassIntensity}" data-setting="glassIntensity" aria-label="Glass intensity"></label>
          <label class="field"><span>Glass blur radius<small><b data-range-value="blurIntensity">${ui.blurIntensity}px</b> backdrop frost.</small></span><input type="range" min="4" max="44" step="2" value="${ui.blurIntensity}" data-setting="blurIntensity" aria-label="Glass blur radius"></label>
          <label class="field"><span>Tab bar labels<small>Show captions under icons in Spot+ UI’s floating bar.</small></span><input type="checkbox" role="switch" data-setting="tabBarLabels" ${ui.tabBarLabels?'checked':''}></label>
        </div>`)}
${fold('Lyrics and gestures',`<div class="sp-custom-grid">
          <label class="field"><span>Lyrics font size<small>Live synced lyrics text scale.</small></span>${selUI('lyricsSize',[['small','Compact'],['medium','Standard'],['large','Large'],['xlarge','Extra Large']])}</label>
          <label class="field"><span>Lyrics soft focus blur<small>Softens inactive lines behind the active verse.</small></span><input type="checkbox" role="switch" data-setting="lyricsBlur" ${ui.lyricsBlur?'checked':''}></label>
          <label class="field"><span>Hold artwork for 2× speed<small>Press and hold cover art to fast-preview.</small></span><input type="checkbox" role="switch" data-setting="playerHold2x" ${ui.playerHold2x?'checked':''}></label>
          <label class="field"><span>Double-tap cover to seek<small>Double-tap left or right edge to jump ±10s.</small></span><input type="checkbox" role="switch" data-setting="playerDoubleTapSeek" ${ui.playerDoubleTapSeek?'checked':''}></label>
        </div>`)}`;
  const family=families.find(f=>f.id===section && uiEngine.layoutColors(f.id).length>1);
  const heading=family ? family.name+' colors' : Object.hasOwn(themeSections,section) ? themeSections[section] : '';
  const panel=!heading?themeHome(ui,s.themeCustom?'Custom':p.name)
    :family?layoutPicker(section,ui)
    :section==='layouts'?studioLayouts(ui)
    :section==='colors'?`${themeModeSwitch(s)}
      <label class="st-collection"><strong>Palette collection</strong><select id="stCollection">${Object.keys(paletteGroups).map(name=>`<option ${name===studio.colors?'selected':''}>${name}</option>`).join('')}</select></label>
      ${fold('Custom colors and surfaces',`<section class="studio-controls"><label class="field"${p.mode==='light'?' hidden':''}><span>Pure black<small>True black backgrounds for OLED screens.</small></span><input type="checkbox" role="switch" data-setting="amoled" ${s.amoled!==false?'checked':''}></label><div class="color-controls">${[['accent','Accent',p.accent],['surface','Surface tint',p.surface],['raised','Control tint',p.raised]].map(([key,label,value])=>`<label><span>${label}</span><input type="color" data-theme-color="${key}" value="${value}" aria-label="${label} color"><small data-color-value="${key}">${value.toUpperCase()}</small></label>`).join('')}</div><div class="text-color-field"><span>Accent color<small>${esc(themes.ACCENT_COLORS.find(([h])=>h===p.accent.toLowerCase())?.[1]||"Custom")} · buttons, highlights and progress bars. Use the Accent box above for any color.</small></span><div class="text-swatches dots" role="radiogroup" aria-label="Accent color">${themes.ACCENT_COLORS.map(([hex,name])=>`<button type="button" role="radio" class="text-swatch${p.accent.toLowerCase()===hex?' on':''}" data-act="theme-accent" data-color="${hex}" aria-checked="${p.accent.toLowerCase()===hex}" title="${name}" style="--sw:${hex}"><i></i><b>${name}</b></button>`).join('')}</div></div><div class="text-color-field"><span>Text color<small>${esc(themes.TEXT_COLORS.find(([h])=>h===(s.textColor||""))?.[1]||"Custom")} · titles and labels; subtitles use a softer shade. Spot+ keeps it readable on every theme.</small></span><div class="text-swatches dots" role="radiogroup" aria-label="Text color">${themes.TEXT_COLORS.map(([hex,name])=>`<button type="button" role="radio" class="text-swatch${(s.textColor||'')===hex?' on':''}" data-act="theme-text" data-color="${hex}" aria-checked="${(s.textColor||'')===hex}" title="${name}" style="${hex?`--sw:${hex}`:''}"><i></i><b>${name}</b></button>`).join('')}<label class="text-swatch custom${s.textColor&&!themes.TEXT_COLORS.some(([h])=>h===s.textColor)?' on':''}" title="Any color"><input type="color" data-theme-text value="${themes.validHex(s.textColor)?s.textColor:'#a8dcff'}" aria-label="Pick any text color"><i style="--sw:${themes.validHex(s.textColor)?s.textColor:'#a8dcff'}"></i><b>Any</b></label></div></div><div class="row-btns" style="margin:4px 0 10px"><button type="button" class="btn small" data-act="theme-text-reset"${!s.textColor&&(s.textHalo||"auto")==="auto"?" disabled":""}>Reset text to default</button></div><label class="field"><span>Text over backgrounds<small>A soft shadow behind text so it stays readable on wallpapers and moving scenes.</small></span><select data-setting="textHalo"><option value="auto" ${(s.textHalo||'auto')==='auto'?'selected':''}>Automatic</option><option value="soft" ${s.textHalo==='soft'?'selected':''}>Always soft</option><option value="strong" ${s.textHalo==='strong'?'selected':''}>Strong</option><option value="off" ${s.textHalo==='off'?'selected':''}>Off</option></select></label><label class="field"><span>Corner shape<small><b data-range-value="cornerRadius">${p.radius}px</b> roundness.</small></span><input type="range" min="0" max="24" step="2" value="${p.radius}" data-setting="cornerRadius" aria-label="Corner roundness"></label><label class="field"><span>Album artwork</span><select data-setting="coverStyle"><option value="square" ${s.coverStyle!=='disc'?'selected':''}>Original square</option><option value="disc" ${s.coverStyle==='disc'?'selected':''}>Record circles</option></select></label><button class="btn studio-remix-btn" data-act="theme-remix">${I.shuffle}Remix a theme</button></section>`)}
      ${fold('Preview and contrast',`<section class="studio-preview"><div class="studio-preview-top"><b id="themeLiveName">${s.themeCustom?'Your mix':p.name}</b><span class="studio-live-label">Live preview</span></div><div class="mini-workspace" aria-hidden="true"><div class="mini-sidebar"><span class="mini-dot"></span><i></i><i></i><i></i></div><div class="mini-main"><span class="mini-chip">Your library</span><h3>Made for your music</h3><div class="mini-art-row">${img(player.current()?.cover||'icons/icon-512.png')}${img(store.getLikes()[0]?.cover||'icons/icon-512.png')}</div><div class="mini-track"><span></span><b>Spot+</b><i>${I.play}</i></div></div></div><div class="studio-preview-bottom"><span id="themeContrast">${themes.contrast(p.accentText,p.raised).toFixed(1)}:1 contrast</span><span>Auto readable</span></div></section>`)}
      ${themePresetGroups(s,p)}`
    :section==='adjust'?`${uiCustomSection}
      ${fold('Text, spacing and motion',`<section class="box"><div class="studio-comfort"><label class="field"><span>Spacing</span><select data-setting="density"><option value="comfortable" ${s.density==='comfortable'?'selected':''}>Comfortable</option><option value="compact" ${s.density==='compact'?'selected':''}>Compact</option></select></label><label class="field"><span>Text</span><select data-setting="textSize"><option value="normal" ${s.textSize==='normal'?'selected':''}>Default</option><option value="large" ${s.textSize==='large'?'selected':''}>Larger</option></select></label><label class="field"><span>Motion</span><select data-setting="motion"><option value="system" ${s.motion==='system'?'selected':''}>Follow system</option><option value="reduced" ${s.motion==='reduced'?'selected':''}>Reduced</option></select></label></div></section>`)}
      ${fold('Player shortcuts and automatic layouts',tools)}
      <a class="btn" href="#/backgrounds">Backgrounds</a>`
    :`<section class="box"><div class="sec-head"><h2>Saved looks</h2><div class="row-btns"><button class="btn small" data-act="theme-import">Import</button><button class="btn small" data-act="theme-export">Export</button></div></div>${store.getThemes().length?`<div class="saved-themes">${store.getThemes().map(t=>`<button class="btn" data-act="theme-load" data-id="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>`:'<p class="muted">Tap Save look to keep your current layout and colors here.</p>'}</section>
      ${fold('Layout packs',`<p>Share a layout with its automatic rules and driving preferences.</p><div class="row-btns">${packs}</div>`)}`;
  return `<section class="st-room">
    <div class="st-head">${heading?'<button class="st-back" data-act="studio-back" aria-label="Back">‹</button>':''}<h1>${esc(heading||'Themes')}</h1>
      ${heading?'<button data-act="theme-undo">Undo</button>':'<button class="btn primary" data-act="theme-save">Save look</button>'}
    </div>
    ${panel}
  </section>`;
}
document.addEventListener('input',e=>{const input=e.target;if(input.dataset.themeText!==undefined&&themes.validHex(input.value)){store.setSettings({textColor:input.value});applyPreferences();input.nextElementSibling?.style.setProperty('--sw',input.value);return;}if(input.dataset.themeColor){const s=store.getSettings(),p=themes.palette(s);store.setSettings({themeCustom:{accent:p.accent,surface:p.surface,raised:p.raised,[input.dataset.themeColor]:input.value}});const readout=$(`[data-color-value="${input.dataset.themeColor}"]`);if(readout)readout.textContent=input.value.toUpperCase();$$('.theme-preset').forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false');});}if(['cornerRadius','artRadius','glassIntensity','blurIntensity'].includes(input.dataset.setting)){const n=Number(input.value);store.setSettings({[input.dataset.setting]:n});const out=$(`[data-range-value="${input.dataset.setting}"]`);if(out)out.textContent=input.dataset.setting==='glassIntensity'?`${n}%`:`${n}px`;}});
document.addEventListener('submit',e=>{if(e.target.id==='spotifyLinkForm'){e.preventDefault();const parsed=spotify.parseSpotifyLink($('#spotifyLink').value);if(!parsed)return toast('Paste a full open.spotify.com playlist, artist, album or track link.');go(parsed.type==='playlist'?`#/linked/${parsed.id}`:`#/spotify/${parsed.type}/${parsed.id}`);}});

/* ---------------- Automatic Spotify stats ----------------
   The helper publishes encrypted snapshots whenever a Spotify web tab is open; Spot+
   picks up the newest on launch and when you come back to the app. */
function syncKey(){
  try{let key=localStorage.getItem('spotplus.syncKey');if(!validSyncKey(key)){key=newSyncKey();localStorage.setItem('spotplus.syncKey',key);}return key;}catch{return '';}
}
let lastPull=0;
async function pullSpotifyStats({force=false}={}){
  let key='';try{key=localStorage.getItem('spotplus.syncKey');}catch{ /* Ignore. */ }
  if(!validSyncKey(key)||(!force&&Date.now()-lastPull<5*60*1000)||!navigator.onLine)return false;
  lastPull=Date.now();
  const snapshot=await fetchSnapshot(key).catch(()=>null);
  if(!snapshot?.stats)return false;
  const changed=await store.setSyncedStats(snapshot);
  if(changed){
    saveHistory(recentPlaysAsHistory({stats:store.getSpotifyStats().stats})).catch(()=>{});
    if(location.hash==='#/rewind')route({keepScroll:true});
  }
  return changed;
}
setTimeout(()=>pullSpotifyStats(),1200);
setTimeout(()=>refreshSpotifyPhoto(),1600);
loadLinks().then(state=>{if(!state)return;syncAvatars();refreshSpotifyPhoto();if(location.hash===''||location.hash==='#/home')route({keepScroll:true});
  syncLinks().then(changed=>{if(changed&&['#/rewind','#/home',''].includes(location.hash))route({keepScroll:true});syncAvatars();refreshSpotifyPhoto();}).catch(()=>{});});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLinks().then(changed=>{if(changed&&location.hash==='#/rewind')route({keepScroll:true});}).catch(()=>{});});
// Load listening history in the background so Rewind opens instantly.
(window.requestIdleCallback||setTimeout)(()=>warmRewind(),{timeout:3000});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){pullSpotifyStats();refreshSpotifyPhoto();}});

/* ---------------- Jam ---------------- */
const jam=new Jam(player,{onToast:msg=>toast(msg),onChange:()=>{document.body.dataset.jam=jam.active?(jam.host?'host':'guest'):'';syncJamChip();if(location.hash==='#/jam')route({keepScroll:true});}});
function jamProfile(){return {name:profileName().slice(0,40),avatar:spotifyPhoto()};}
function jamGuestControl(action){
  if(!jam.active||jam.host)return false;
  if(!jam.guestControl){toast('Only the host can control playback in this Jam.');return true;}
  jam.control(action);return true;
}
function landingQR(url){if(!qrcode){loadQR();return '';}try{const q=qrcode(0,'M');q.addData(url);q.make();return q.createSvgTag({cellSize:5,margin:1,scalable:true});}catch{return '';}}
function jamQR(code){if(!qrcode){loadQR();return '';}try{const q=qrcode(0,'M');q.addData(jamLink(code));q.make();return q.createSvgTag({cellSize:5,margin:2,scalable:true});}catch{return '';}}
function syncJamChip(){
  let chip=$('#jamChip');
  if(!jam.active){chip?.remove();return;}
  if(!chip){chip=document.createElement('a');chip.id='jamChip';chip.className='jam-chip';chip.href='#/jam';document.body.append(chip);}
  chip.innerHTML=`${I.jam}<span>${jam.status==='connecting'?'Connecting…':'Jam · '+jam.members.length}</span>`;
}
function joinJamFromLink(code){
  code=code.toUpperCase();
  if(jam.code!==code)try{jam.join(code,jamProfile());}catch(e){toast(e.message);}
  history.replaceState(null,'','#/jam');
  return viewJam();
}
function viewJam(){
  if(!jam.active)return `<div class="jam-page"><section class="jam-hero"><div class="jam-orbs" aria-hidden="true"><span></span><span></span><span></span></div><p class="kicker">Spot+ Jam</p><h1>Listen together</h1><p>Start a Jam and everyone hears the same music at the same time, on their own phone. Friends can add songs to the queue.</p><p class="jam-private">No accounts and no servers. Phones connect directly through an encrypted network.</p><button class="btn primary big" data-act="jam-start">${I.jam}<span>Start a Jam</span></button></section>
  <section class="box jam-join"><h2>Join a Jam</h2><p class="settings-note">Enter the code from the host’s screen, or scan their QR code with your camera.</p><div class="jam-join-row"><input id="jamCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" aria-label="Jam code" inputmode="text"><button class="btn primary" data-act="jam-join">Join</button></div></section></div>`;
  const people=jam.members.map(m=>`<li>${m.avatar?`<img src="${esc(safeImage(m.avatar))}" alt="">`:`<span class="jam-initial">${esc((m.name[0]||'?').toUpperCase())}</span>`}<b>${esc(m.name)}</b>${m.host?'<small>Host</small>':''}</li>`).join('');
  const now=player.current();
  return `<div class="jam-page"><section class="jam-hero live"><p class="kicker">${jam.status==='connecting'?'Connecting…':'Live now'}</p><h1>${jam.host?'Your Jam':'You’re in a Jam'}</h1>
  ${jam.host?`<div class="jam-qr">${jamQR(jam.code)}</div><div class="jam-code" aria-label="Jam code ${esc(jam.code.split('').join(' '))}">${esc(jam.code)}</div><button class="btn primary" data-act="jam-share">${I.share}<span>Invite friends</span></button>`:`<p>${now?`Listening to <b>${esc(now.title)}</b> · ${esc(now.artist)}`:'Waiting for the host to play something…'}</p><p class="settings-note">Tap any song to add it to the shared queue.</p>`}
  <div class="jam-reacts">${['🔥','❤️','🙌','😂','🎶'].map(e=>`<button data-act="jam-react" data-emoji="${e}" aria-label="Send ${e}">${e}</button>`).join('')}</div></section>
  <section class="box"><h2>${jam.members.length} listening</h2><ul class="jam-people">${people}</ul>
  ${jam.host?`<label class="field"><span>Listeners can control playback<small>Play, pause and skip for everyone.</small></span><input type="checkbox" role="switch" id="jamControl" ${jam.guestControl?'checked':''}></label>`:''}
  <button class="btn" data-act="jam-leave">${jam.host?'End Jam':'Leave Jam'}</button></section></div>`;
}

/* Artist pages: the name slides into a solid top bar once the photo scrolls away. */
// Plain opacity values (no CSS math), so every browser draws it the same.
let scrollFrame=0;
$('#main').addEventListener('scroll',()=>{
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{
    scrollFrame=0;
    const main=$('#main'),top=main.scrollTop;
    main.classList.toggle('scrolled',top>4);
    const hero=$('.artist-hero');if(!hero)return;
    const progress=Math.min(1,Math.max(0,(top-hero.offsetHeight+150)/90));
    const bg=$('.artist-sticky-bg'),title=$('.artist-sticky-title');
    if(bg)bg.style.opacity=String(progress);
    if(title)title.style.opacity=String(progress);
    $('.artist-sticky')?.classList.toggle('solid',progress>.5);
    hero.querySelector('img')?.style.setProperty('transform',`translate3d(0,${Math.min(hero.offsetHeight,top*.35)}px,0) scale(1.03)`);
  });
},{passive:true});

/* ---------------- Instant navigation ----------------
   Start loading an artist, album or playlist the moment a finger touches the link
   (or a mouse hovers it), so the page is usually ready by the time it opens. */
const warmedPages=new Set();
function warmPage(target){
  const link=target?.closest?.('a[href^="#/artist/"],a[href^="#/album/"],a[href^="#/playlist/"]');
  const [,type,id]=link?.getAttribute('href').match(/^#\/(artist|album|playlist)\/(\d+)$/)||[];
  if(!type||warmedPages.has(type+id))return;
  warmedPages.add(type+id);api[type](id).catch(()=>warmedPages.delete(type+id));
}
document.addEventListener('pointerdown',e=>warmPage(e.target),{passive:true,capture:true});
document.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')warmPage(e.target);},{passive:true});

/* ---------------- Wire up ---------------- */
$$('[data-icon]').forEach((el) => setIcon(el, el.dataset.icon));
player.on('state', syncPlayer);
player.on('time', syncTime);
player.on('error', (msg) => { if (!/^Playback failed/.test(msg || '')) toast(msg); });
player.on('notice', (msg) => toast(msg));
store.onChange((key) => {
  const h = location.hash;
  if(key==='settings'){applyPreferences();if(!store.getSettings().djVoice)dj.voice.cancelSpeech();}
  if (key === 'likes') { syncPlayer(); if (h === '#/liked' || h === '#/library') route({ keepScroll: true }); }
  if (key === 'playlists' && (h === '#/library' || h.startsWith('#/my/') || h.startsWith('#/folder/'))) route({ keepScroll: true });
  if(key==='folders'&&(h==='#/library'||h.startsWith('#/folder/')))route({keepScroll:true});
  if (key === 'downloads' && (h === '#/downloads' || h === '#/library')) route({ keepScroll: true });
  if(['likes','playlists','folders','albums','artists','downloads','pins','localFiles','spotifyLinks','spotifyAccount'].includes(key))renderSidebar();
  if(key==='spotifyAccount'||key==='spotifyStats')syncAvatars();
  if(key==='spotifyAccount'&&(h.startsWith('#/spotify-account')||h==='#/library'||h==='#/settings'||h==='#/profile'))route({keepScroll:true});
  if(key==='localFiles'&&h==='#/local')route({keepScroll:true});
});
document.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement&&event.target.closest('.spotify-profile-photo'))event.target.hidden=true;},true);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const b = $('#installBtn'); if (b) b.hidden = false; });
// Look for a new version every time Spot+ comes back to the screen.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)navigator.serviceWorker?.getRegistration().then(r=>r?.update()).catch(()=>{});});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch((e) => console.warn('SW failed', e));
/* ---------------- Notifications ---------------- */
let hadController=!!navigator.serviceWorker?.controller,updateShown=false,pendingSwReload=false;
navigator.serviceWorker?.addEventListener('controllerchange',()=>{
  if(!hadController){hadController=true;return;}
  if(updateShown||!store.getSettings().notifyUpdates)return;updateShown=true;
  if(document.hidden){let st=notify.loadState();if(notify.canSend(st,'update')){notify.show({title:'Spot+ was updated',body:'Open Spot+ to get the newest version.'},'update');notify.saveState(notify.markSent(st,'update'));}}
  else toast(player.isPlaying()?'Update ready. Tap Update when you’re ready (music won’t be interrupted).':'A new version of Spot+ is ready.',{sticky:true,action:{label:'Update',run:()=>location.reload()}});
});
// Never interrupt active audio on background preview cache updates; apply once playback is idle.
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='open'&&e.data.url)go(e.data.url);else if(e.data?.type==='preview-updated'){if(player.isPlaying()||player.state.loading)pendingSwReload=true;else location.reload();}});
player.on('state',()=>{if(pendingSwReload&&!player.isPlaying()&&!player.state.loading){pendingSwReload=false;location.reload();}});
async function deliver(kind,msg){
  if(!msg)return;
  let st=notify.loadState();const visible=!document.hidden;
  if(!notify.canSend(st,kind,Date.now(),{visible}))return;
  const sent=visible?(toast(msg.title+' — '+msg.body,{action:{label:'Open',run:()=>go(msg.url)}}),true):await notify.show(msg,kind);
  if(sent)notify.saveState(notify.markSent(notify.loadState(),kind));
}
let notifyBusy=false;
async function runNotifyChecks(){
  if(notifyBusy||!navigator.onLine)return;notifyBusy=true;
  try{
    const s=store.getSettings();let st=notify.loadState();
    if(s.notifyReleases&&!(st.releasesChecked>Date.now()-12*3600000)){
      const artists=store.getArtists().slice(0,30),byArtist={};
      for(const a of artists){try{byArtist[a.id]=await api.artistReleases(a.id);}catch{/* skip this artist */}}
      const {fresh,seen}=notify.pickNewReleases(st.seen||{},byArtist);
      st={...notify.loadState(),seen,releasesChecked:Date.now()};notify.saveState(st);
      await deliver('release',notify.releaseMessage(fresh));
    }
    if(s.notifyStats&&new Date().getDay()===0&&new Date().getHours()>=17)await deliver('stats',notify.weeklyRecap(await readHistory().catch(()=>[])));
  }finally{notifyBusy=false;}
}
setTimeout(runNotifyChecks,8000);setInterval(runNotifyChecks,3*3600000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(runNotifyChecks,3000);});

player.restore({ ifIdle: true });
applyPreferences();
vol.value=Math.round(player.el.volume*100);
vol.style.setProperty('--p',vol.value+'%');
syncPlayer();
syncTime();
for (const media of player.mediaElements?.() || []) {
  if (!media) continue;
  for (const ev of ['timeupdate', 'seeked', 'play', 'pause', 'ratechange', 'playing']) {
    media.addEventListener(ev, () => { if (npOpen) syncLyrics(); });
  }
}
route();
api.instances().catch(() => {});

function dismissWelcome(){try{localStorage.setItem('spotplus.welcome','1');}catch{ /* Private mode. */ }}
// First launch (and first launch from the Home Screen): the tutorial slider.
{
  const standalone=isStandalone(),device=connectionDevice(navigator.userAgent,navigator.platform,navigator.maxTouchPoints);
  const deepLink=/spotify-account|#\/jam\//.test(location.hash);
  const landing=shouldShowLanding({standalone,hash:location.hash})?showLanding({qr:landingQR,getPrompt:()=>installEvt,usedPrompt:()=>{installEvt=null;},standalone,onShow:()=>refreshLive()}):Promise.resolve();
  if(!deepLink&&shouldOnboard({standalone}))landing.then(()=>setTimeout(()=>showOnboarding({icons:I,standalone,platform:device,currentMode:store.getSettings().themeMode||'dark',
    canInstall:()=>!!installEvt,install:async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;},
    onTheme:patch=>store.setSettings(patch),onConnect:()=>go('#/spotify-account'),onRestore:()=>$('#welcomeBackup').click()}),400));
  else if(needsReinstallTip({search:LAUNCH_SEARCH,standalone,ios:isIOS(navigator.userAgent,navigator.platform,navigator.maxTouchPoints),storage:localStorage}))
    {let tries=0;const t=setInterval(()=>{if(sheet.hidden&&!document.querySelector('dialog[open]')){clearInterval(t);showLockScreenFix();}else if(++tries>40)clearInterval(t);},3000);}
}
initMoments({ player, api, store, findVisualLoop, toast, esc, I, go, openSheet, route, ask });
window.dispatchEvent(new Event('spotplus-ready'));
/* ---------------- Live counters & organic growth ---------------- */
function supportShareContext(){
  const playsMap=store.getPlays();
  const totalPlays=Object.values(playsMap).reduce((n,v)=>n+(Number(v?.n)||0),0);
  const topTracks=[...store.getRecent().filter(x=>x&&x.title&&(x.cover||x.coverXl)),...store.getLikes()].slice(0,8);
  const cur=player.current();
  const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#1ed760';
  return {topTracks,totalPlays,topTrack:cur||topTracks[0]||null,topArtist:(cur||topTracks[0])?.artist||'',accent};
}
document.addEventListener('click',e=>{const link=e.target.closest?.('[data-support-link]');if(link){recordSupportAction(link.dataset.supportLink);if(location.hash.startsWith('#/settings')||location.hash.startsWith('#/profile'))route({keepScroll:true});}});
startAccess({
  toast:(msg)=>toast(msg),
  onChange:()=>{if(location.hash.startsWith('#/settings')||location.hash.startsWith('#/profile'))route({keepScroll:true});},
  qr:landingQR,
  getContext:supportShareContext,
  onRate:()=>askRating(),
});
live.countInstall({standalone:isStandalone()});
window.addEventListener('appinstalled',()=>live.countInstall({standalone:true}));
const beat=()=>live.heartbeat(player.isPlaying());
player.on('state',beat);setInterval(beat,240000);addEventListener('pagehide',()=>live.heartbeat(false));
function showRating(r){if(!r)return;$$('[data-live="rating"]').forEach(el=>{el.textContent=r.count?r.average.toFixed(1):'–';el.closest('[data-live-box]')?.removeAttribute('hidden');});$$('[data-live="rating-stars"]').forEach(el=>{el.innerHTML=rating.starsHtml(r.average||0);});$$('[data-live="rating-count"]').forEach(el=>{el.textContent=r.count?`${r.count.toLocaleString('en-US')} rating${r.count===1?'':'s'}`:'no ratings yet';});}
// Snake: the song playing now is the head, then your queue; topped up with Liked Songs and recent plays so
// there's always plenty to eat.
function openSnake(){
  const {queue,index}=player.state,seen=new Set(),songs=[];
  const add=t=>{if(t&&t.title&&!seen.has(t.id)&&(t.cover||t.coverXl)){seen.add(t.id);songs.push({...t,cover:t.cover||t.coverXl});}};
  queue.slice(Math.max(0,index),index+250).forEach(add);
  if(songs.length<40)[...store.getLikes(),...store.getRecent().filter(x=>x?.type!=="album"&&x?.title)].slice(0,200).forEach(add);
  if(songs.length<3){toast('Play a playlist first: Snake is made of its songs');return;}
  snake.open({songs,accent:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#1ed760',onPlay:list=>{if(player.playList(list,0,{intent:'insta-play'})===false)return;toast(`Playing the ${list.length} songs you ate`);}});
}
async function askRating(current=rating.myRating()){
  let submitted=false;
  const saveStars=async(stars)=>{if(submitted)return;submitted=true;const r=await rating.submit(stars);showRating(r);$$('[data-act="rate"]').forEach(b=>{b.textContent=`You rated ${'★'.repeat(stars)} · Change`;});};
  const answer=await rating.openDialog({current,onRate:saveStars,onShare:()=>openAccessPrompt()});
  if(typeof answer==='number')await saveStars(answer);
  else rating.noteAsked(answer);
}
// Ask now and then, at a natural moment: a new song has just started, nothing else is open, and only after
// Spot+ has been used for a few days (see rating.shouldAsk & support-prompts.js). At most once per visit.
rating.noteUse();
noteSupportVisit();
let ratingAsked=false,supportAsked=false,ratingTrack='';
player.on('state',()=>{
  const t=player.current();if(!t||t.id===ratingTrack||!player.isPlaying())return;ratingTrack=t.id;
  const plays=Object.values(store.getPlays()).reduce((n,v)=>n+(Number(v?.n)||0),0);
  if(rating.shouldAsk({plays,shownThisVisit:ratingAsked})){
    ratingAsked=true;
    setTimeout(()=>{if(!sheet.hidden||npOpen||document.querySelector('dialog[open]')||!player.isPlaying()){ratingAsked=false;return;}rating.noteAsked('shown');askRating();},6000);
    return;
  }
  const milestone=shouldPromptSupport({plays,shownThisVisit:supportAsked||ratingAsked});
  if(milestone.show){
    supportAsked=true;
    setTimeout(()=>{
      if(!sheet.hidden||npOpen||document.querySelector('dialog[open]')||!player.isPlaying()){supportAsked=false;return;}
      noteSupportPrompt('shown',{milestone:milestone.milestone});
      openAccessPrompt({milestone:milestone.milestone,headline:milestone.headline,body:milestone.body});
    },7500);
  }
});
async function refreshLive(){const data=await live.stats();if(!data)return;showRating(data.rating);$$('[data-live="listening"]').forEach(el=>{el.textContent=live.formatCount(data.listening);el.closest('[data-live-box]')?.removeAttribute('hidden');});$$('[data-live="installs"]').forEach(el=>{el.textContent=live.formatCount(data.installs);el.closest('[data-live-box]')?.removeAttribute('hidden');});}
setInterval(()=>{if(!document.hidden&&$('[data-live]'))refreshLive();},120000);
/* ---------------- What's new ---------------- */
function whatsNew(releases){
  const body=`<div class="whats-new">${releases.map(r=>`<section><h3>${esc(r.title)} <small>${esc(r.version)}</small></h3><ul>${r.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></section>`).join('')}<a class="link" href="https://github.com/coye2/spot-plus/blob/main/CHANGELOG.md" target="_blank" rel="noopener">Full changelog</a></div>`;
  openSheet({head:`<div class="sheet-title">What’s new in Spot+ ${esc(APP_VERSION)}</div>`,body});
}
setTimeout(()=>changelogMod().then(m=>{const fresh=m.unseen();if(fresh.length&&!$('.lp')&&sheet.hidden)whatsNew(fresh);m.markSeen();}).catch(()=>{}),2200);
let intentTimer;
document.addEventListener('pointerover',event=>{const target=event.target.closest('[data-act="track-play"]');if(!target||store.getSettings().preloadNext===false)return;clearTimeout(intentTimer);intentTimer=setTimeout(()=>api.prewarm(listOf(target.dataset.key).tracks[+target.dataset.i]),140);});
document.addEventListener('pointerdown',event=>{const target=event.target.closest('[data-act="track-play"]');if(target&&store.getSettings().preloadNext!==false){const t=listOf(target.dataset.key).tracks[+target.dataset.i];if(t?.id){promoteIntro(t.id,'aac');promoteIntro(t.id,'low');}api.prewarm(t,{interactive:true});}},{passive:true});

setTimeout(()=>dj.voice.warmVoice(),1200);

function queueNeighbor(dir){
  const q=player.state.queue||[], i=player.state.index||0;
  const t=dir==='next'?(q[i+1] || (player.state.repeat==='all' && q[0])):q[i-1];
  return t&&t!==player.current()?t:null;
}
function paintSwipeLabel(track){
  const t=track||player.current();
  if(!t)return;
  const title=$('#npTitle'), artist=$('#npArtist');
  if(title&&title.textContent!==t.title)title.textContent=t.title||'';
  if(artist&&artist.textContent!==t.artist)artist.textContent=t.artist||'';
}
bindPlayerDismiss(document.getElementById('np'),()=>closeNP(),{
  onArm:()=>{
    const q=player.state.queue||[], i=player.state.index||0;
    promoteIntros([q[i-1], q[i+1], q[i+2]]);
    for(const t of [q[i-1], q[i+1]]){
      const url=t&&t!==player.current()?(t.coverXl||t.cover):'';
      if(url){const img=new Image(); img.src=url;}
    }
  },
  coverFor:(dir)=>{
    const t=queueNeighbor(dir);
    return t?(t.coverXl||t.cover||'icons/icon-512.png'):'';
  },
  onSlide:(dir, shift, width)=>{
    paintSwipeLabel(dir && Math.abs(shift)>width*0.18 ? queueNeighbor(dir) : null);
  },
  onCommit:(dir)=>{
    const before=player.current();
    const accepted=dir==='next'?player.next(true):player.prev({swipe:true});
    return accepted!==false && player.current()!==before;
  },
  onSettled:()=>{
    // Skip restrictions, queue edits and automatic advances can all change
    // which track actually won while the artwork was moving.
    const t=player.current();
    if(!t)return;
    const img=$('#npArt'), src=t.coverXl||t.cover||'icons/icon-512.png';
    if(img.getAttribute('src')!==src)img.src=src;
    paintSwipeLabel(t);
  },
  onCancel:()=>paintSwipeLabel(null),
});

// Desktop: drag any sideways row (shelves, chips, collections) with the mouse, like Spotify. A drag never opens
// the card it started on, and links/images inside rows can't be picked up as browser drags.
(() => {
  let drag = null, swallow = 0;
  const scroller = (el) => {
    for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 4) { const o = getComputedStyle(n).overflowX; if (o === 'auto' || o === 'scroll') return n; }
    }
    return null;
  };
  document.addEventListener('dragstart', (e) => { if (scroller(e.target)) e.preventDefault(); });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('input,textarea,select,[contenteditable]')) return;
    const box = scroller(e.target);
    if (box) drag = {box, id: e.pointerId, x: e.clientX, left: box.scrollLeft, moved: false, last: e.clientX, t: performance.now(), v: 0};
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 6) return;
      drag.moved = true;
      drag.box.classList.add('drag-scrolling');
      try { drag.box.setPointerCapture(e.pointerId); } catch { /* already released */ }
    }
    const now = performance.now();
    drag.v = (drag.last - e.clientX) / Math.max(1, now - drag.t);
    drag.last = e.clientX; drag.t = now;
    drag.box.scrollLeft = drag.left - dx;
    e.preventDefault();
  });
  const end = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const {box, moved, v} = drag;
    drag = null;
    if (!moved) return;
    swallow = performance.now() + 400;
    // A little glide in the direction of the drag, then the row settles on a card edge again.
    box.scrollBy({left: Math.max(-600, Math.min(600, v * 220)), behavior: 'smooth'});
    setTimeout(() => box.classList.remove('drag-scrolling'), 360);
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  window.addEventListener('click', (e) => { if (performance.now() < swallow) { e.preventDefault(); e.stopPropagation(); swallow = 0; } }, true);
})();

// Spotify links from outside: shared to Spot+ (Android share sheet), opened as ?open=<link>, or pasted anywhere.
(() => {
  const params = new URLSearchParams(location.search);
  const incoming = ['open', 'url', 'text', 'title'].map((k) => params.get(k)).filter(Boolean).join(' ');
  if (incoming) {
    history.replaceState(history.state, '', location.pathname + location.hash);
    setTimeout(() => { if (!openSpotifyText(incoming)) toast('That link isn’t a Spotify song, album, playlist or artist'); }, 300);
  }
  document.addEventListener('paste', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    const text = e.clipboardData?.getData('text') || '';
    if (/spotify/i.test(text) && openSpotifyText(text)) e.preventDefault();
  });
})();

// Autocomplete on both search boxes (the page's and the desktop top bar's).
function suggestData(){
  const cachedArtists=[],cachedSongs=[];
  for(const d of searchCache.values()){cachedArtists.push(...(d.artists||[]));cachedSongs.push(...(d.tracks||[]));}
  const q=($('#q')?.value||$('#globalQ')?.value||'').trim();
  return {recents:store.getSearches(),artists:[...(q?api.localArtistMatches(q,store.getArtists()):[]),...store.getArtists(),...cachedArtists],songs:visibleTracks([...store.getRecent(),...store.getLikes(),...cachedSongs],store.getSettings())};
}
function pickSuggestion(it,input){
  if(it.kind==='spotify'){openSpotifyText(input.value);return;}
  if(it.href){go(it.href);return;}
  const q=it.query||it.text;input.value=q;
  if(input.id==='globalQ')go(`#/search/${encodeURIComponent(q)}`);else{clearTimeout(searchTimer);runSearch(q);input.blur();}
}
suggest.attach($('#globalQ'),{data:suggestData,pick:pickSuggestion});
new MutationObserver(()=>{const q=$('#q');if(q&&!q.dataset.suggest)suggest.attach(q,{data:suggestData,pick:pickSuggestion});}).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});

// Spot+ 4.0: once the app has settled, save the openings of the newest liked songs (iPhone, gently).
setTimeout(() => { try { warmLiked(25); } catch { /* not ready */ } }, 9000);

let ruleContext = '';
function applyInterfaceRule() {
  const s = store.getSettings();
  const rules = Array.isArray(s.interfaceRules) ? s.interfaceRules : [];
  if (!rules.length) return;
  const hour = new Date().getHours();
  const ctx = {
    hour,
    narrow: matchMedia('(max-width:767px)').matches,
    wide: matchMedia('(min-width:1100px)').matches,
    landscape: matchMedia('(orientation: landscape)').matches,
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
  };
  const key = `${hour >= 22 || hour < 6 ? 'night' : 'day'}|${ctx.narrow}|${ctx.wide}|${ctx.landscape}|${ctx.dark}`;
  if (key === ruleContext) return;
  ruleContext = key;
  const style = matchRule(rules, ctx);
  if (style && style !== s.uiStyle && uiEngine.UI_STYLES[style]) {
    store.setSettings({ uiStyle: style });
    applyPreferences();
  }
}
setTimeout(applyInterfaceRule, 1500);
setInterval(applyInterfaceRule, 600000);
document.getElementById('np')?.addEventListener('click', (e) => {
  if (document.body.dataset.immersive !== 'on') return;
  if (e.target.closest('button, a, input, label')) return;
  document.getElementById('np')?.classList.toggle('show-chrome');
});
document.addEventListener('change', async (e) => {
  if (e.target?.id === 'audioPackFile') {
    const sound = e.target.files?.[0];
    e.target.value = '';
    if (!sound) return;
    try { dsp.setDSP(importAudioPack(await sound.text())); toast('Sound setup applied'); if (document.querySelector('.settings-page')) viewSettings(); }
    catch (err) { toast(err.message || 'Could not read that sound file'); }
    return;
  }
  if (e.target?.id !== 'themePackFile') return;
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const pack = importPack(await file.text(), Object.keys(uiEngine.UI_STYLES));
    store.setSettings(pack);
    ruleContext = '';
    applyPreferences();
    applyInterfaceRule();
    route({keepScroll:true});
    toast('Theme applied');
  } catch (err) { toast(err.message || 'Could not read that theme'); }
});

/* Swipe a song right to add it to the queue (4.2, like Spotify). Only a clearly sideways drag counts, so scrolling
   the list is never affected; the row slides with the finger over a queue mark and springs back when released. */
(() => {
  let row = null, x0 = 0, y0 = 0, dx = 0, sideways = false, decided = false;
  const reset = (r) => { if (!r) return; r.classList.remove('swiping', 'swipe-armed'); r.style.removeProperty('--swipe'); };
  document.addEventListener('touchstart', (e) => {
    const r = e.target.closest?.('.trow[data-list][data-i]');
    if (!r || e.touches.length !== 1 || e.target.closest('button:not(.sr-only), a, input')) { row = null; return; }
    row = r; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; sideways = false; decided = false;
  }, {passive: true});
  document.addEventListener('touchmove', (e) => {
    if (!row) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!decided && (Math.abs(mx) > 10 || Math.abs(my) > 10)) { decided = true; sideways = mx > 0 && Math.abs(mx) > Math.abs(my) * 2; if (sideways) row.classList.add('swiping'); }
    if (!sideways) return;
    if (e.cancelable) e.preventDefault();
    dx = Math.max(0, Math.min(mx, 140));
    row.style.setProperty('--swipe', `${dx}px`);
    row.classList.toggle('swipe-armed', dx >= 80);
  }, {passive: false});
  const end = () => {
    if (!row) return;
    const r = row; row = null;
    if (!sideways) return;
    const t = listOf(r.dataset.list).tracks[Number(r.dataset.i)];
    if (dx >= 80 && t) { player.addToQueue(t); toast(`Added “${t.title}” to queue`); }
    requestAnimationFrame(() => reset(r));
    // A swipe is not a tap: swallow the click that follows it.
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    r.addEventListener('click', stop, {capture: true, once: true});
    setTimeout(() => r.removeEventListener('click', stop, {capture: true}), 400);
  };
  document.addEventListener('touchend', end, {passive: true});
  document.addEventListener('touchcancel', end, {passive: true});
})();

// 4.4: Comments in Now Playing (Spot+ only; see js/song-comments.js for how they're stored and kept safe).
// Loaded the first time the tab opens, so start-up stays as fast as before.
var commentsMod = null;
function commentsUI() {
  return commentsMod || (commentsMod = import('./comments-ui.js').then((m) => {
    m.init(document.getElementById('npComments'), {
      toast: (msg) => toast(msg),
      openSheet: (o) => openSheet(o),
      position: () => player.position(),
      seek: (sec) => player.seek(sec),
      onCount: (n) => { const el = document.getElementById('npCommentsCount'); if (el) el.textContent = n ? String(n > 999 ? '999+' : n) : ''; },
    });
    return m;
  }));
}
