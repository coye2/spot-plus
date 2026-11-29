// Spot+ is 100% free and unlimited — no daily limits, no ads, no paywalls.
// This hub makes it effortless to spread the word (native share, Story card, QR code)
// and support the project (GitHub star, Discord, ratings, optional Supporter badge).
import { DISCORD, REPO } from './access-policy.js';
import {
  discordStartUrl, githubStartUrl, isFeatureRestricted, onAccessChange,
  snapshot, startAccessSync, verifyUsername, consumeStarQuery,
} from './access.js';
import {
  SPOTPLUS_URL, buildAppSharePayload, getSupportStats, noteSupportPrompt, recordSupportAction,
} from './support-prompts.js';
import { shareAppCard, shareLink } from './share-card.js';

const REASONS = {
  'not-starred': 'That GitHub account has no public star on ' + REPO.full + ' yet. Star the repo, then verify again.',
  'not-found': 'No GitHub account uses that username.',
  invalid: 'That GitHub username didn’t check out.',
  'rate-limited': 'Too many checks right now. Wait a few minutes and try again.',
  unavailable: 'Spot+ couldn’t finish that check. Try again in a moment.',
  incomplete: 'Star the repo again so it is the most recent star, then verify.',
  'device-cap': 'That supporter account is already linked on 3 devices.',
  denied: 'Sign-in was cancelled before Spot+ could check.',
  'not-member': 'That Discord account isn’t in the Spot+ server yet. Join, then verify again.',
  ok: '',
};

let toastFn = () => {};
let onChange = () => {};
let qrProvider = () => '';
let contextProvider = () => ({ topTracks: [], totalPlays: 0, topTrack: null, topArtist: '', accent: '#1ed760' });
let rateHandler = null;
let dialog;
let activeMilestone = 0;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function isSupporterBadgeActive() {
  const s = snapshot();
  const stats = getSupportStats();
  return !!(s.login || stats.supporter);
}

export async function shareSpotPlus() {
  const ctx = contextProvider() || {};
  const payload = buildAppSharePayload({
    topTrack: ctx.topTrack,
    topArtist: ctx.topArtist,
    totalPlays: ctx.totalPlays,
    url: SPOTPLUS_URL,
  });
  const res = await shareLink(payload);
  if (res === 'shared' || res === 'copied') {
    recordSupportAction(res === 'shared' ? 'share' : 'copy');
    toastFn(res === 'shared' ? 'Thanks for sharing Spot+!' : 'Spot+ invite link copied — pass it on!');
    onChange(snapshot());
  }
  return res;
}

export async function shareSpotPlusCard() {
  const ctx = contextProvider() || {};
  toastFn('Making your Spot+ Story card…');
  try {
    const res = await shareAppCard({
      topTracks: ctx.topTracks || [],
      totalPlays: ctx.totalPlays || 0,
      accent: ctx.accent || '#1ed760',
    });
    if (res === 'shared' || res === 'downloaded') {
      recordSupportAction('card');
      toastFn(res === 'shared' ? 'Story card shared — thank you!' : 'Story card saved — ready to post!');
      onChange(snapshot());
    }
    return res;
  } catch {
    toastFn('Could not create the card right now. Try sharing the link instead.');
    return 'error';
  }
}

export function accessSettingsHtml() {
  const s = snapshot();
  const stats = getSupportStats();
  const badge = s.login
    ? `<span class="supporter-badge">★ Verified Supporter · @${esc(s.login)}</span>`
    : stats.supporter
      ? '<span class="supporter-badge">★ Spot+ Supporter</span>'
      : '';
  const sharedLine = stats.shares > 0
    ? ` You’ve shared Spot+ <b>${stats.shares}</b> time${stats.shares === 1 ? '' : 's'} — thank you.`
    : '';
  return `<section class="box" id="accessSettings">
    <div class="support-head"><h2>Support &amp; Spread Spot+</h2>${badge}</div>
    <p class="settings-note">Spot+ is <b>100% free and unlimited</b> — no daily caps, no ads, no paywalls. Word of mouth is how Spot+ grows.${sharedLine}</p>
    <div class="row-btns">
      <button type="button" class="btn small primary" data-act="share-spotplus">Share Spot+</button>
      <button type="button" class="btn small" data-act="share-spotplus-card">Story card</button>
      <button type="button" class="btn small" data-act="access-unlock">QR &amp; Support</button>
      <a class="btn small" href="${esc(REPO.url)}" target="_blank" rel="noopener noreferrer" data-support-link="github">Star on GitHub</a>
      <a class="btn small" href="${esc(DISCORD.invite)}" target="_blank" rel="noopener noreferrer" data-support-link="discord">Discord</a>
    </div>
  </section>`;
}

function ensureDialog() {
  if (dialog?.isConnected) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'accessDlg';
  dialog.className = 'access-dlg';
  dialog.innerHTML = `<div class="access-sheet">
    <p class="access-kicker" id="accessKicker">100% free · No limits · Powered by word of mouth</p>
    <h3 id="accessTitle">Help Spot+ grow</h3>
    <p class="access-copy" id="accessCopy"></p>

    <section class="access-way">
      <h4>Pass Spot+ to a friend</h4>
      <div class="support-grid">
        <button type="button" class="btn primary" id="supportShareLink">Share Spot+ link</button>
        <button type="button" class="btn" id="supportShareCard">Share Story card</button>
        <button type="button" class="btn" id="supportCopyLink">Copy invite link</button>
        <button type="button" class="btn" id="supportToggleQr">Show QR code</button>
      </div>
      <div class="support-qr-box" id="supportQrBox" hidden>
        <div class="support-qr-svg" id="supportQrSvg"></div>
        <p class="support-qr-cap">Scan with any phone camera to open <b>coye2.github.io/spot-plus</b></p>
      </div>
      <p class="support-counter" id="supportCounter" hidden></p>
    </section>

    <section class="access-way">
      <h4>Back the project</h4>
      <div class="support-grid support-grid-3">
        <a class="btn" id="supportGithub" href="${esc(REPO.url)}" target="_blank" rel="noopener noreferrer">★ Star GitHub</a>
        <a class="btn" id="supportDiscord" href="${esc(DISCORD.invite)}" target="_blank" rel="noopener noreferrer">Join Discord</a>
        <button type="button" class="btn" id="supportRate">★ Rate Spot+</button>
      </div>
    </section>

    <details class="access-verify-more" id="supportBadgeMore">
      <summary>Claim a Supporter badge (optional)</summary>
      <p class="access-help">Already starred <b>${esc(REPO.full)}</b> or joined Discord? Verify once to show a Supporter badge on your profile.</p>
      <label class="access-login">GitHub username<input name="login" maxlength="39" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="username" aria-label="GitHub username"></label>
      <div class="row-btns">
        <button type="button" class="btn small primary" id="accessVerify">Verify GitHub star</button>
        <button type="button" class="btn small" id="accessOauth" hidden>Verify with GitHub</button>
        <button type="button" class="btn small" id="accessDiscord" hidden>Verify Discord</button>
      </div>
    </details>

    <p class="access-error" id="accessError" hidden></p>
    <div class="dlg-btns">
      <button type="button" class="btn small" id="accessNever" hidden>Don’t ask again</button>
      <button type="button" class="btn" id="accessLater">Done</button>
    </div>
  </div>`;
  document.body.append(dialog);

  dialog.querySelector('#supportShareLink').addEventListener('click', async () => {
    const r = await shareSpotPlus();
    if (r === 'shared' || r === 'copied') {
      if (activeMilestone) noteSupportPrompt('done', { milestone: activeMilestone });
      syncCounter();
    }
  });
  dialog.querySelector('#supportShareCard').addEventListener('click', async () => {
    const r = await shareSpotPlusCard();
    if (r === 'shared' || r === 'downloaded') {
      if (activeMilestone) noteSupportPrompt('done', { milestone: activeMilestone });
      syncCounter();
    }
  });
  dialog.querySelector('#supportCopyLink').addEventListener('click', async () => {
    const payload = buildAppSharePayload({ url: SPOTPLUS_URL });
    try {
      await navigator.clipboard?.writeText(`${payload.text} ${payload.url}`);
      recordSupportAction('copy');
      toastFn('Invite message & link copied!');
      onChange(snapshot());
      syncCounter();
    } catch {
      toastFn(SPOTPLUS_URL);
    }
  });
  dialog.querySelector('#supportToggleQr').addEventListener('click', () => {
    const box = dialog.querySelector('#supportQrBox');
    const btn = dialog.querySelector('#supportToggleQr');
    const opening = box.hidden;
    if (opening) {
      const svg = qrProvider(SPOTPLUS_URL);
      dialog.querySelector('#supportQrSvg').innerHTML = svg || `<p class="muted">${esc(SPOTPLUS_URL)}</p>`;
      recordSupportAction('qr');
      onChange(snapshot());
      syncCounter();
    }
    box.hidden = !opening;
    btn.textContent = opening ? 'Hide QR code' : 'Show QR code';
  });
  dialog.querySelector('#supportGithub').addEventListener('click', () => {
    recordSupportAction('github');
    onChange(snapshot());
  });
  dialog.querySelector('#supportDiscord').addEventListener('click', () => {
    recordSupportAction('discord');
    onChange(snapshot());
  });
  dialog.querySelector('#supportRate').addEventListener('click', () => {
    dialog.close();
    if (typeof rateHandler === 'function') rateHandler();
  });
  dialog.querySelector('#accessLater').addEventListener('click', () => {
    if (activeMilestone) noteSupportPrompt('later', { milestone: activeMilestone });
    dialog.close();
  });
  dialog.querySelector('#accessNever').addEventListener('click', () => {
    noteSupportPrompt('never', { milestone: activeMilestone });
    dialog.close();
  });
  dialog.querySelector('#accessVerify').addEventListener('click', () => submitVerify(dialog.querySelector('input[name="login"]').value));
  dialog.querySelector('#accessOauth').addEventListener('click', () => { location.href = githubStartUrl(location.href); });
  dialog.querySelector('#accessDiscord').addEventListener('click', () => { location.href = discordStartUrl(location.href); });
  dialog.addEventListener('close', () => { activeMilestone = 0; });
  return dialog;
}

function syncCounter() {
  const el = dialog?.querySelector('#supportCounter');
  if (!el) return;
  const stats = getSupportStats();
  if (stats.shares > 0) {
    el.hidden = false;
    el.textContent = `You’ve shared Spot+ ${stats.shares} time${stats.shares === 1 ? '' : 's'} — thank you for spreading the word!`;
  } else {
    el.hidden = true;
  }
}

function setError(message) {
  const el = dialog?.querySelector('#accessError');
  if (!el) return;
  el.hidden = !message;
  el.textContent = message || '';
}

function celebrate(login) {
  recordSupportAction('verified');
  dialog?.close();
  const who = login && login !== 'a friend' ? ' for @' + login : '';
  toastFn('Supporter badge verified' + who + '. Thank you for backing Spot+!');
  onChange(snapshot());
}

export function openAccessPrompt({ milestone = 0, headline = '', body = '', error = '', showQr = false } = {}) {
  const s = snapshot();
  const dlg = ensureDialog();
  activeMilestone = Number(milestone) || 0;
  dlg.querySelector('#accessKicker').textContent = activeMilestone
    ? `${activeMilestone} songs on Spot+ · 100% free & unlimited`
    : '100% free · No limits · Powered by word of mouth';
  dlg.querySelector('#accessTitle').textContent = headline || 'Help Spot+ grow';
  dlg.querySelector('#accessCopy').textContent = body || 'Spot+ is 100% free with no daily caps and no ads. The best way to support it is passing the name to a friend, posting a Story card, or starring it on GitHub.';
  dlg.querySelector('#accessOauth').hidden = !s.oauth;
  dlg.querySelector('#accessDiscord').hidden = !s.discord;
  dlg.querySelector('#accessNever').hidden = !activeMilestone;
  dlg.querySelector('#accessLater').textContent = activeMilestone ? 'Not now' : 'Done';
  const qrBox = dlg.querySelector('#supportQrBox');
  const qrBtn = dlg.querySelector('#supportToggleQr');
  if (showQr) {
    dlg.querySelector('#supportQrSvg').innerHTML = qrProvider(SPOTPLUS_URL) || `<p class="muted">${esc(SPOTPLUS_URL)}</p>`;
    qrBox.hidden = false;
    qrBtn.textContent = 'Hide QR code';
  } else {
    qrBox.hidden = true;
    qrBtn.textContent = 'Show QR code';
  }
  syncCounter();
  setError(error);
  if (!dlg.open) dlg.showModal();
}

async function submitVerify(login) {
  const button = dialog.querySelector('#accessVerify');
  button.disabled = true;
  button.textContent = 'Checking GitHub…';
  setError('');
  const result = await verifyUsername(login);
  button.disabled = false;
  button.textContent = 'Verify GitHub star';
  if (result?.ok) { celebrate(result.login); return; }
  setError(REASONS[result?.reason] || REASONS.unavailable);
}

function syncBanner() {
  const banner = document.getElementById('accessBanner');
  if (banner) banner.hidden = true;
  document.documentElement.dataset.access = 'full';
}

export function startAccess({
  toast = () => {},
  onChange: change = () => {},
  qr = () => '',
  getContext = () => ({}),
  onRate = null,
} = {}) {
  toastFn = toast;
  onChange = change;
  qrProvider = typeof qr === 'function' ? qr : () => '';
  contextProvider = typeof getContext === 'function' ? getContext : () => ({});
  rateHandler = typeof onRate === 'function' ? onRate : null;

  onAccessChange((snap) => { syncBanner(); change(snap); });
  const star = consumeStarQuery();
  startAccessSync({ fetchRemote: !!star }).then((snap) => {
    syncBanner();
    if (star === 'ok') {
      recordSupportAction('verified');
      toastFn('Supporter badge verified' + (snap?.login ? ' for @' + snap.login : '') + '. Thank you for supporting Spot+!');
      change(snap);
    } else if (star && star !== 'ok') {
      openAccessPrompt({ error: REASONS[star] || REASONS.unavailable });
    }
  });
  syncBanner();
}

export { isFeatureRestricted, openAccessPrompt as showAccessPrompt, openAccessPrompt as openSupportHub };
