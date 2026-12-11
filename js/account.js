// Spot+ account (3.0): sign in with a username and an authenticator app, and everything follows you: library and
// playlists, settings and themes, listening history, and your Moments identity (so your posts are yours on every
// device). The server is Spot+'s own Cloudflare worker (canvas-bridge/accounts.js).
//
// Sync is per section. Each section carries the time it last changed; the newer copy wins. Library and history are
// merged instead (nothing you added on either device is lost); settings and Moments take the newer copy.
import {STATS_URL} from './live-stats.js';
import {mergeLibraries} from './library-sync.js';

export const ACCOUNT_URL = STATS_URL + '/account/';
export const SECTIONS = ['library', 'settings', 'history', 'moments'];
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
  if (name === 'settings') return {settings: store.getSettings(), themes: store.getThemes()};
  if (name === 'history') return {recent: store.getRecent(), plays: store.getPlays(), searches: store.getSearches()};
  if (name === 'moments') {
    let key = '', nick = '';
    try { key = JSON.parse(storage.getItem(MOMENTS_KEY) || '""'); nick = JSON.parse(storage.getItem(MOMENTS_NAME) || '""'); } catch { /* none yet */ }
    return /^[a-f0-9]{64}$/.test(key) ? {key, name: String(nick || '')} : null;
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
  return remote; // settings, moments: the account's copy
}

export function applySection(name, v, store, storage = ls) {
  if (!v) return;
  if (name === 'library') {
    store.replaceLibrary(v);
    if (Array.isArray(v.pins)) store.writeSynced('pins', v.pins.filter((p) => typeof p === 'string'));
    if (Array.isArray(v.spotifyLinks)) store.writeSynced('spotifyLinks', v.spotifyLinks);
  } else if (name === 'settings') {
    if (v.settings && typeof v.settings === 'object') store.setSettings(v.settings);
    if (Array.isArray(v.themes)) store.writeSynced('themes', v.themes.filter((t) => t && typeof t.id === 'string'));
  } else if (name === 'history') {
    if (Array.isArray(v.recent)) store.writeSynced('recent', v.recent);
    if (v.plays && typeof v.plays === 'object') store.writeSynced('plays', v.plays);
    if (Array.isArray(v.searches)) store.writeSynced('searches', v.searches.filter((q) => typeof q === 'string'));
  } else if (name === 'moments' && /^[a-f0-9]{64}$/.test(v.key || '')) {
    try { storage.setItem(MOMENTS_KEY, JSON.stringify(v.key)); storage.setItem(MOMENTS_NAME, JSON.stringify(String(v.name || '').slice(0, 40))); } catch { /* storage blocked */ }
  }
}

/** Which store keys belong to which section (a change marks that section for upload). */
export function sectionFor(key) {
  if (['likes', 'playlists', 'albums', 'artists', 'folders', 'pins', 'spotifyLinks'].includes(key)) return 'library';
  if (['settings', 'themes'].includes(key)) return 'settings';
  if (['recent', 'plays', 'searches'].includes(key)) return 'history';
  return '';
}

/**
 * One sync round: download what changed on your other devices, merge or adopt it, then upload what changed here.
 * `dirty` is a Set of section names changed on this device since the last round; `first` uploads/merges every
 * section (right after signing in). Returns the sections changed on this device by the download.
 */
export async function syncAccount({store, dirty = new Set(), first = false, call = request, now = Date.now(), storage = ls}) {
  const state = accountState(storage);
  if (!state?.token) return [];
  const at = state.at || {};
  const remote = await call('pull', {token: state.token});
  const changedHere = [];
  const upload = new Set(first ? SECTIONS : dirty);
  // Moments name/key changes don't go through the store: notice them by comparing with what was last uploaded.
  const momentsNow = JSON.stringify(localSection('moments', store, storage));
  if (momentsNow !== 'null' && momentsNow !== state.momentsSig) upload.add('moments');
  for (const name of SECTIONS) {
    const r = remote.sections?.[name];
    if (r && r.at > (at[name] || 0)) {
      const local = localSection(name, store, storage);
      const merging = upload.has(name) && (name === 'library' || name === 'history');
      const next = merging ? mergeSection(name, local, r.v) : r.v;
      applySection(name, next, store, storage);
      changedHere.push(name);
      at[name] = r.at;
      if (!merging) upload.delete(name); // the account's newer copy replaced this device's change
    }
  }
  const sections = {};
  for (const name of upload) {
    const v = localSection(name, store, storage);
    if (v) sections[name] = {at: now, v};
  }
  if (Object.keys(sections).length) {
    await call('push', {token: state.token, sections});
    for (const name of Object.keys(sections)) at[name] = now;
  }
  saveAccountState({...state, at, syncedAt: now, momentsSig: JSON.stringify(localSection('moments', store, storage))}, storage);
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
export const newBackupCodes = (code) => request('codes', {token: accountState()?.token || '', code});
export async function deleteAccount(code) {
  await request('delete', {token: accountState()?.token || '', code});
  saveAccountState(null);
}
