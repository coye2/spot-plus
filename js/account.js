// Spot+ account (3.0): sign in with a username and an authenticator app, and everything follows you: library and
// playlists, settings and themes, listening history, and your Moments identity (so your posts are yours on every
// device). The server is Spot+'s own Cloudflare worker (canvas-bridge/accounts.js).
//
// Sync is per section. Each section carries the time it last changed; the newer copy wins. Library and history are
// merged instead (nothing you added on either device is lost); settings and Moments take the newer copy.
import {STATS_URL} from './live-stats.js';
import {mergeLibraries} from './library-sync.js';
import {compactHistory,mergeCompact,expandHistory,historyForBackup,saveHistory} from './listening-history.js';
// The listening history this sync read (compact), or null when it couldn't be read: then it is never uploaded.
let lifeNow = null;

export const ACCOUNT_URL = STATS_URL + '/account/';
export const SECTIONS = ['library', 'settings', 'history', 'moments', 'spotify', 'downloads'];

/* Downloads: the audio stays on each device; the account keeps every device's list of downloaded songs and kept
   lists, so another device can offer to download the same music. Each device only ever changes its own entry. */
/* Settings that belong to one device: where its audio comes from and its own setup. They never travel, so a
   choice that works on an iPhone can't break playback on an Android phone (and the reverse). */
export const DEVICE_SETTINGS = ['source', 'quality', 'customPiped', 'customInvidious', 'customHifi', 'spotifyClientId', 'spotifyRelayUrl', 'sidebarWidth', 'preloadNext', 'gapless'];
export function shareableSettings(settings = {}) {
  const out = {...settings};
  for (const k of DEVICE_SETTINGS) delete out[k];
  if (out.scene && out.scene.kind !== 'catalog') delete out.scene; // a photo uploaded on one device isn't on the others
  return out;
}
const DEVICE = 'spotplus.deviceId', KNOWN = 'spotplus.accountDownloads', KEEP = 'spotplus.keepDownloaded';
export function deviceId(storage = ls) {
  let id = ''; try { id = storage.getItem(DEVICE) || ''; } catch { /* storage blocked */ }
  if (!/^[a-f0-9]{16}$/.test(id)) { id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); try { storage.setItem(DEVICE, id); } catch { /* storage blocked */ } }
  return id;
}
const readJSON = (storage, key, def) => { try { return JSON.parse(storage.getItem(key) || 'null') ?? def; } catch { return def; } };
export function deviceName(ua = globalThis.navigator?.userAgent || '') {
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android phone' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : 'Computer';
}
/** Songs and kept lists downloaded on your other devices that aren't on this one. */
export function missingDownloads(store, storage = ls) {
  const me = deviceId(storage), devices = readJSON(storage, KNOWN, {}), here = new Set(store.getDownloads().map((t) => String(t.id)));
  const keptHere = new Set(readJSON(storage, KEEP, []));
  const songs = new Map(), kept = new Set();
  for (const [id, d] of Object.entries(devices)) {
    if (id === me || !d) continue;
    for (const t of d.songs || []) if (t?.id != null && !t.local && !here.has(String(t.id))) songs.set(String(t.id), t);
    for (const k of d.kept || []) if (typeof k === 'string' && !keptHere.has(k)) kept.add(k);
  }
  return {songs: [...songs.values()], kept: [...kept]};
}

/* The Spotify import can be 12 MB of JSON: it travels gzip-compressed (song lists shrink 6-8×). */
const toB64 = (bytes) => { let out = ''; for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out); };
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export async function pack(value) {
  const stream = new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream('gzip'));
  return {gz: toB64(new Uint8Array(await new Response(stream).arrayBuffer()))};
}
export async function unpack(v) {
  if (!v?.gz) return v ?? null;
  const stream = new Blob([fromB64(v.gz)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
const STATE = 'spotplus.account';
const MOMENTS_KEY = 'spotplus.momentsKey', MOMENTS_NAME = 'spotplus.momentsName';

const ls = globalThis.localStorage;
export function accountState(storage = ls) { try { return JSON.parse(storage.getItem(STATE) || 'null'); } catch { return null; } }
export function saveAccountState(value, storage = ls) {
  try { value ? storage.setItem(STATE, JSON.stringify(value)) : storage.removeItem(STATE); } catch { /* storage blocked */ }
}
export const signedIn = () => !!accountState()?.token;

/** Call the account server. Throws an Error with the server's own message (and .status). */
export async function request(action, body = {}, {fetcher = fetch} = {}) {
  let res;
  try {
    // text/plain keeps this a "simple" request: no CORS preflight round trip.
    res = await fetcher(ACCOUNT_URL + action, {method: 'POST', body: JSON.stringify(body), headers: {'Content-Type': 'text/plain'}, credentials: 'omit'});
  } catch {
    throw Object.assign(new Error('Can’t reach Spot+ right now. Check your connection.'), {status: 0});
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Account server error (${res.status})`), {status: res.status});
  return data;
}

/* ---------- sections: what each one holds on this device ---------- */
const byId = (list) => new Map((list || []).filter((x) => x && x.id != null).map((x) => [String(x.id), x]));
const unionBy = (a = [], b = []) => { const out = byId(a); for (const [id, x] of byId(b)) if (!out.has(id)) out.set(id, x); return [...out.values()]; };

export function localSection(name, store, storage = ls) {
  if (name === 'library') return {...store.librarySnapshot(), pins: store.getPins(), spotifyLinks: store.getSpotifyLinks()};
  if (name === 'settings') return {settings: shareableSettings(store.getSettings()), themes: store.getThemes()};
  if (name === 'history') return {recent: store.getRecent(), plays: store.getPlays(), searches: store.getSearches()};
  if (name === 'downloads') {
    const devices = {...readJSON(storage, KNOWN, {})};
    devices[deviceId(storage)] = {name: deviceName(), songs: store.getDownloads().filter((t) => !t.local), kept: readJSON(storage, KEEP, [])};
    return {devices};
  }
  if (name === 'spotify') {
    const account = store.getSpotifyAccount?.() || null;
    const adds = store.readSynced('spotifyAdds', {}), covers = store.readSynced('plCovers', {});
    if (!account && !Object.keys(adds).length && !Object.keys(covers).length && !lifeNow?.plays?.length) return null;
    return {account, adds, covers, ...(lifeNow?.plays?.length ? {life: lifeNow} : {})};
  }
  if (name === 'moments') {
    let key = '', nick = '';
    try { key = JSON.parse(storage.getItem(MOMENTS_KEY) || '""'); nick = JSON.parse(storage.getItem(MOMENTS_NAME) || '""'); } catch { /* none yet */ }
    const following = readJSON(storage, 'spotplus.momentsFollowing', []);
    return /^[a-f0-9]{64}$/.test(key) ? {key, name: String(nick || ''), following: Array.isArray(following) ? following.slice(-500) : []} : null;
  }
  return null;
}

/** Combine this device's copy with the account's (for sections where nothing should be lost). */
export function mergeSection(name, local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  if (name === 'library') {
    const lib = mergeLibraries(local, remote);
    return {...lib, pins: [...new Set([...(remote.pins || []), ...(local.pins || [])])], spotifyLinks: unionBy(remote.spotifyLinks, local.spotifyLinks)};
  }
  if (name === 'history') {
    const plays = {...(remote.plays || {})};
    for (const [id, p] of Object.entries(local.plays || {})) {
      const r = plays[id];
      plays[id] = !r ? p : {...(p.last > r.last ? p : r), n: Math.max(p.n || 0, r.n || 0)};
    }
    const recent = unionBy(local.recent, remote.recent).slice(0, 200);
    return {recent, plays, searches: [...new Set([...(local.searches || []), ...(remote.searches || [])])].slice(0, 50)};
  }
  if (name === 'downloads') {
    // Every other device's entry from the account; this device's own entry from here.
    const me = deviceId();
    return {devices: {...(local.devices || {}), ...(remote.devices || {}), [me]: local.devices?.[me]}};
  }
  if (name === 'spotify') {
    // The newer Spotify import wins (the same Spotify account); added songs and custom covers are combined.
    const a = local.account, b = remote.account;
    const account = a && b && a.account?.id === b.account?.id ? ((a.capturedAt || 0) > (b.capturedAt || 0) ? a : b) : b || a || null;
    const adds = {...(local.adds || {})};
    for (const [id, list] of Object.entries(remote.adds || {})) adds[id] = unionBy(list, adds[id]);
    // Listening history: every listen from both copies (an imported Spotify lifetime history is never lost).
    const life = local.life && remote.life ? mergeCompact(local.life, remote.life) : (local.life || remote.life);
    return {account, adds, covers: {...(local.covers || {}), ...(remote.covers || {})}, ...(life ? {life} : {})};
  }
  if (name === 'moments') {
    // Same Moments identity as the account; the people you follow on either device are combined.
    const seen = new Set(), following = [];
    for (const f of [...(remote.following || []), ...(local.following || [])]) if (f?.pubkey && !seen.has(f.pubkey)) { seen.add(f.pubkey); following.push(f); }
    return {...remote, following};
  }
  return remote; // settings: the account's copy
}

export function applySection(name, v, store, storage = ls) {
  if (!v) return;
  if (name === 'library') {
    store.replaceLibrary(v);
    if (Array.isArray(v.pins)) store.writeSynced('pins', v.pins.filter((p) => typeof p === 'string'));
    if (Array.isArray(v.spotifyLinks)) store.writeSynced('spotifyLinks', v.spotifyLinks);
  } else if (name === 'settings') {
    if (v.settings && typeof v.settings === 'object') store.setSettings(shareableSettings(v.settings));
    if (Array.isArray(v.themes)) store.writeSynced('themes', v.themes.filter((t) => t && typeof t.id === 'string'));
  } else if (name === 'history') {
    if (Array.isArray(v.recent)) store.writeSynced('recent', v.recent);
    if (v.plays && typeof v.plays === 'object') store.writeSynced('plays', v.plays);
    if (Array.isArray(v.searches)) store.writeSynced('searches', v.searches.filter((q) => typeof q === 'string'));
  } else if (name === 'downloads') {
    if (v.devices && typeof v.devices === 'object') {
      const me = deviceId(storage), devices = {...v.devices};
      delete devices[me]; // this device's own list is its real downloads, never the account's copy
      try { storage.setItem(KNOWN, JSON.stringify(devices)); } catch { /* storage full */ }
    }
  } else if (name === 'spotify') {
    const mine = store.getSpotifyAccount?.();
    if (v.account && (!mine || mine.account?.id !== v.account.account?.id || (v.account.capturedAt || 0) > (mine.capturedAt || 0))) {
      try { if (mine && mine.account?.id !== v.account.account?.id) store.clearSpotifyAccount(); store.setSpotifyAccount(v.account); } catch { /* not a usable copy: keep this device's */ }
    }
    if (v.adds && typeof v.adds === 'object') store.writeSynced('spotifyAdds', v.adds);
    if (v.covers && typeof v.covers === 'object') store.writeSynced('plCovers', v.covers);
    if (v.life) { const records = expandHistory(v.life); if (records.length) saveHistory(records).catch(() => {}); }
  } else if (name === 'moments' && /^[a-f0-9]{64}$/.test(v.key || '')) {
    try {
      storage.setItem(MOMENTS_KEY, JSON.stringify(v.key)); storage.setItem(MOMENTS_NAME, JSON.stringify(String(v.name || '').slice(0, 40)));
      if (Array.isArray(v.following)) storage.setItem('spotplus.momentsFollowing', JSON.stringify(v.following.filter((f) => /^[a-f0-9]{64}$/.test(f?.pubkey || '')).slice(-500)));
    } catch { /* storage blocked */ }
  }
}

/** Which store keys belong to which section (a change marks that section for upload). */
export function sectionFor(key) {
  if (['likes', 'playlists', 'albums', 'artists', 'folders', 'pins', 'spotifyLinks'].includes(key)) return 'library';
  if (['settings', 'themes'].includes(key)) return 'settings';
  if (['recent', 'plays', 'searches'].includes(key)) return 'history';
  if (['spotifyAccount', 'spotifyAdds', 'plCovers'].includes(key)) return 'spotify';
  if (key === 'downloads') return 'downloads';
  return '';
}

/**
 * One sync round: download what changed on your other devices, merge or adopt it, then upload what changed here.
 * `dirty` is a Set of section names changed on this device since the last round; `first` uploads/merges every
 * section (right after signing in). Returns the sections changed on this device by the download.
 */
export function noteSyncError(message, storage = ls) {
  const s = accountState(storage); if (s) saveAccountState({...s, lastError: String(message || '').slice(0, 200), lastErrorAt: Date.now()}, storage);
}
export async function syncAccount({store, dirty = new Set(), first = false, call = request, now = Date.now(), storage = ls}) {
  const state = accountState(storage);
  if (!state?.token) return [];
  const at = state.at || {};
  const remote = await call('pull', {token: state.token, have: first ? {} : at});
  const changedHere = [];
  const upload = new Set(first ? SECTIONS : dirty);
  // A section this device has never synced (e.g. new in this version) is sent once, merged with the account's copy.
  for (const name of SECTIONS) if (!(name in at)) upload.add(name);
  // Moments name/key changes don't go through the store: notice them by comparing with what was last uploaded.
  const momentsNow = JSON.stringify(localSection('moments', store, storage));
  if (momentsNow !== 'null' && momentsNow !== state.momentsSig) upload.add('moments');
  // Listening history backup: read it once per sync; upload it after an import (50+ new listens) or once a day.
  const life = await historyForBackup();
  lifeNow = life ? compactHistory(life) : null;
  const lifeN = lifeNow?.plays.length || 0;
  if (lifeNow && lifeN && (state.lifeN === undefined || lifeN - state.lifeN >= 50 || (lifeN !== state.lifeN && now - (state.lifeAt || 0) > 864e5))) upload.add('spotify');
  const keptNow = JSON.stringify(readJSON(storage, KEEP, []));
  if (state.keptSig !== undefined && keptNow !== state.keptSig) upload.add('downloads');
  for (const name of SECTIONS) {
    const r = remote.sections?.[name];
    if (r && r.at > (at[name] || 0)) {
      const local = localSection(name, store, storage);
      const merging = upload.has(name) && ['library', 'history', 'spotify', 'downloads', 'moments'].includes(name);
      const theirs = name === 'spotify' ? await unpack(r.v) : r.v;
      const next = merging ? mergeSection(name, local, theirs) : theirs;
      applySection(name, next, store, storage);
      if (name === 'spotify' && theirs?.life) lifeNow = lifeNow ? mergeCompact(lifeNow, theirs.life) : null;
      changedHere.push(name);
      at[name] = r.at;
      if (!merging) upload.delete(name); // the account's newer copy replaced this device's change
    }
  }
  // Never send the Spotify section without the history when the account has one and this phone couldn't read its own.
  if (!lifeNow) upload.delete('spotify'); // try again next sync rather than risk replacing the account's history
  const sections = {};
  for (const name of upload) {
    const v = localSection(name, store, storage);
    if (!v && !(name in at)) at[name] = 0; // nothing here to send; remember the section is known
    if (v) sections[name] = {at: now, v: name === 'spotify' ? await pack(v) : v};
  }
  if (Object.keys(sections).length) {
    await call('push', {token: state.token, sections});
    for (const name of Object.keys(sections)) at[name] = now;
  }
  if (sections.spotify && lifeNow) { state.lifeN = lifeNow.plays.length; state.lifeAt = now; }
  saveAccountState({...state, at, syncedAt: now, lastError: '', momentsSig: JSON.stringify(localSection('moments', store, storage)), keptSig: JSON.stringify(readJSON(storage, KEEP, []))}, storage);
  return changedHere;
}

/* ---------- sign-in flow ---------- */
export const startSignup = (username) => request('start', {username});
export async function finishSignup(username, code) {
  const r = await request('create', {username, code});
  saveAccountState({username: r.username, token: r.token, at: {}, syncedAt: 0});
  return r;
}
export async function signIn(username, code) {
  const r = await request('login', {username, code});
  saveAccountState({username: r.username, token: r.token, at: {}, syncedAt: 0});
  return r;
}
export async function signOut() {
  const s = accountState();
  saveAccountState(null);
  if (s?.token) await request('logout', {token: s.token}).catch(() => {});
}
export const accountInfo = () => request('me', {token: accountState()?.token || ''});
export const listDevices = () => request('devices', {token: accountState()?.token || ''});
export const revokeDevice = (id) => request('revoke', {token: accountState()?.token || '', id});
export const newBackupCodes = (code) => request('codes', {token: accountState()?.token || '', code});
export async function deleteAccount(code) {
  await request('delete', {token: accountState()?.token || '', code});
  saveAccountState(null);
}
