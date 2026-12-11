// Spot+ accounts: a username and an authenticator app. No email, no password, no phone number.
//
// Sign up: pick a username → scan the QR code into any authenticator app (Google Authenticator, Authy, 1Password,
// Apple Passwords…) → type the 6-digit code → get 10 one-time backup codes. Sign in: username + 6-digit code (or a
// backup code). Each device gets its own session token; only SHA-256 hashes of tokens and backup codes are stored.
//
// Everything lives in one Durable Object (SQLite storage, free tier). Routes (POST, JSON body sent as text/plain so
// browsers need no CORS preflight):
//   /account/start  {username}                 → {secret, uri}         reserve a name for 10 minutes
//   /account/create {username, code}           → {token, backup, username}
//   /account/login  {username, code}           → {token, username, backupLeft}   code = 6 digits or a backup code
//   /account/me     {token}                    → {username, created, backupLeft, devices}
//   /account/pull   {token, have}              → {sections, updatedAt}   only sections newer than have[name]
//   /account/push   {token, sections}          → {updatedAt}           sections: {name: {at, v}}
//   /account/codes  {token, code}              → {backup}              new backup codes (needs a current code)
//   /account/logout {token}                    → {ok}
//   /account/devices {token}                   → {devices: [{id, device, created, last, current}]}
//   /account/revoke {token, id}                → {ok}                  sign out another device (id from devices)
//   /account/delete {token, code}              → {ok}                  needs a current code

const STEP = 30, DIGITS = 6, WINDOW = 1;
const PENDING_MS = 10 * 60 * 1000;
const SESSION_MS = 400 * 864e5;
const MAX_SESSIONS = 20;
const FAIL_LIMIT = 6, FAIL_WINDOW = 15 * 60 * 1000;
const SIGNUPS_PER_DAY = 6;
// Synced data is stored per section, split into chunks (a SQLite Durable Object value holds up to 2 MB).
const CHUNK = 1_000_000;
const MAX_SECTION = 8_000_000; // characters of one section (the Spotify import arrives gzip-compressed)
const MAX_DATA = 16_000_000; // all sections of one account
export const MAX_BODY = 17_000_000;
const SECTIONS = ['library', 'settings', 'history', 'moments', 'spotify', 'downloads'];
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const enc = new TextEncoder();

export const normalizeUsername = (v) => String(v || '').trim().toLowerCase();
export const validUsername = (v) => /^[a-z0-9][a-z0-9_.]{2,19}$/.test(v) && !/\.\.|\.$/.test(v);
const RESERVED = new Set(['admin', 'administrator', 'spotplus', 'spot', 'support', 'help', 'root', 'system', 'owner', 'moderator', 'mod', 'staff', 'official']);

export function base32(bytes) {
  let bits = 0, value = 0, out = '';
  for (const b of bytes) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export function unbase32(text) {
  const clean = String(text || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0; const out = [];
  for (const ch of clean) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}

/** RFC 6238 TOTP (HMAC-SHA1, 30 s, 6 digits) for a given time step. */
export async function totpAt(secretB32, counter) {
  const key = await crypto.subtle.importKey('raw', unbase32(secretB32), {name: 'HMAC', hash: 'SHA-1'}, false, ['sign']);
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** DIGITS).padStart(DIGITS, '0');
}
/** The time step a code matches (±1 step for clock drift), or -1. */
export async function matchTotp(secretB32, code, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return -1;
  const step = Math.floor(now / 1000 / STEP);
  for (let d = -WINDOW; d <= WINDOW; d++) if (await totpAt(secretB32, step + d) === code) return step + d;
  return -1;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode('spotplus-account:' + text)));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
export function newBackupCodes(n = 10) {
  return Array.from({length: n}, () => {
    const r = crypto.getRandomValues(new Uint8Array(8));
    const s = [...r].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
    return s.slice(0, 4) + '-' + s.slice(4);
  });
}
const cleanBackup = (code) => String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const HEADERS = {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
const reply = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: HEADERS});
const oops = (status, error, extra = {}) => reply({error, ...extra}, status);

export class AccountStore {
  constructor(state) { this.state = state; this.storage = state.storage; }

  async fetch(request) {
    const url = new URL(request.url);
    const now = this.now || Date.now();
    const action = url.pathname.replace(/^\/account\//, '');
    if (request.method !== 'POST') return oops(405, 'POST only');
    const text = await request.text();
    if (text.length > MAX_BODY) return oops(413, 'Too much data');
    let body; try { body = JSON.parse(text || '{}'); } catch { return oops(400, 'Bad request'); }
    if (!body || typeof body !== 'object') return oops(400, 'Bad request');
    const client = request.headers.get('X-Client') || 'local';
    try {
      switch (action) {
        case 'start': return await this.start(body, client, now);
        case 'create': return await this.create(body, now, request);
        case 'login': return await this.login(body, now, request);
        case 'me': return await this.me(body, now);
        case 'pull': return await this.pull(body, now);
        case 'push': return await this.push(body, now, text.length);
        case 'codes': return await this.codes(body, now);
        case 'logout': return await this.logout(body, now);
        case 'devices': return await this.devices(body, now);
        case 'revoke': return await this.revoke(body, now);
        case 'delete': return await this.remove(body, now);
        default: return oops(404, 'Unknown account action');
      }
    } catch (e) {
      return oops(500, 'Account server error: ' + String(e?.message || e).slice(0, 100));
    }
  }

  async start(body, client, now) {
    const name = normalizeUsername(body.username);
    if (!validUsername(name)) return oops(400, 'Usernames are 3 to 20 letters, numbers, dots or underscores, starting with a letter or number.');
    if (RESERVED.has(name)) return oops(409, 'That username is taken.');
    if (await this.storage.get('u:' + name)) return oops(409, 'That username is taken.');
    const pending = await this.storage.get('p:' + name);
    if (pending && pending.until > now && pending.client !== client) return oops(409, 'Someone is signing up with that username right now. Try another one.');
    const dayKey = 'sd:' + client + ':' + new Date(now).toISOString().slice(0, 10);
    const today = (await this.storage.get(dayKey)) || 0;
    if (today >= SIGNUPS_PER_DAY) return oops(429, 'Too many new accounts from this network today. Try again tomorrow.');
    const secret = base32(crypto.getRandomValues(new Uint8Array(20)));
    await this.storage.put({['p:' + name]: {secret, until: now + PENDING_MS, client}, [dayKey]: today + 1});
    const uri = `otpauth://totp/Spot%2B:${encodeURIComponent(name)}?secret=${secret}&issuer=Spot%2B&algorithm=SHA1&digits=6&period=30`;
    return reply({secret, uri, username: name});
  }

  async create(body, now, request) {
    const name = normalizeUsername(body.username);
    const pending = await this.storage.get('p:' + name);
    if (!pending || pending.until < now) return oops(410, 'Sign-up timed out. Start again.');
    if (await this.storage.get('u:' + name)) return oops(409, 'That username is taken.');
    const step = await matchTotp(pending.secret, String(body.code || '').replace(/\s/g, ''), now);
    if (step < 0) return oops(401, 'That code didn’t match. Check the time on your phone is set automatically, and use the newest code.');
    const backup = newBackupCodes();
    const user = {name, secret: pending.secret, created: now, lastStep: step, backup: await Promise.all(backup.map((c) => sha('b:' + cleanBackup(c)))), fails: [], sessions: {}};
    const token = await this.addSession(user, now, request);
    await this.storage.put('u:' + name, user);
    await this.storage.delete('p:' + name);
    return reply({token, backup, username: name});
  }

  async login(body, now, request) {
    const name = normalizeUsername(body.username);
    const user = validUsername(name) ? await this.storage.get('u:' + name) : null;
    const code = String(body.code || '').trim();
    if (!user) return oops(401, 'Wrong username or code.');
    user.fails = (user.fails || []).filter((t) => now - t < FAIL_WINDOW);
    if (user.fails.length >= FAIL_LIMIT) {
      const wait = Math.ceil((user.fails[0] + FAIL_WINDOW - now) / 60000);
      return oops(429, `Too many wrong codes. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`);
    }
    let ok = false, usedBackup = false;
    const digits = code.replace(/\s/g, '');
    if (/^\d{6}$/.test(digits)) {
      const step = await matchTotp(user.secret, digits, now);
      if (step > (user.lastStep || 0)) { ok = true; user.lastStep = step; } // a code works once
    } else if (cleanBackup(code).length === 8) {
      const h = await sha('b:' + cleanBackup(code));
      const i = (user.backup || []).indexOf(h);
      if (i >= 0) { ok = true; usedBackup = true; user.backup.splice(i, 1); }
    }
    if (!ok) {
      user.fails.push(now);
      await this.storage.put('u:' + name, user);
      return oops(401, 'Wrong username or code.');
    }
    user.fails = [];
    const token = await this.addSession(user, now, request);
    await this.storage.put('u:' + name, user);
    return reply({token, username: name, backupLeft: user.backup.length, usedBackup});
  }

  async addSession(user, now, request) {
    const token = randomHex(32);
    const h = await sha('t:' + token);
    user.sessions = Object.fromEntries(Object.entries(user.sessions || {}).filter(([, s]) => s.until > now)
      .sort((a, b) => b[1].last - a[1].last).slice(0, MAX_SESSIONS - 1));
    user.sessions[h] = {created: now, last: now, until: now + SESSION_MS, device: String(request?.headers?.get('X-Device') || '').slice(0, 40)};
    await this.storage.put('t:' + h, user.name);
    return token;
  }

  /** The signed-in user for a token, or null. Refreshes the session's last-used time (at most hourly). */
  async who(body, now) {
    const token = String(body.token || '');
    if (!/^[a-f0-9]{64}$/.test(token)) return null;
    const h = await sha('t:' + token);
    const name = await this.storage.get('t:' + h);
    if (!name) return null;
    const user = await this.storage.get('u:' + name);
    const s = user?.sessions?.[h];
    if (!s || s.until < now) { await this.storage.delete('t:' + h); return null; }
    if (now - s.last > 3600e3) { s.last = now; await this.storage.put('u:' + name, user); }
    return {user, h};
  }

  async me(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    const data = await this.storage.get('d:' + w.user.name);
    return reply({username: w.user.name, created: w.user.created, backupLeft: w.user.backup.length,
      devices: Object.keys(w.user.sessions || {}).length, updatedAt: data?.updatedAt || 0});
  }

  async pull(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    const index = (await this.storage.get('d:' + w.user.name)) || {updatedAt: 0, sections: {}};
    const have = body.have && typeof body.have === 'object' ? body.have : {};
    const sections = {};
    for (const [name, meta] of Object.entries(index.sections || {})) {
      if (!(meta.at > (Number(have[name]) || 0))) continue; // the device already has this copy
      sections[name] = {at: meta.at, v: await this.readSection(w.user.name, name, meta)};
    }
    return reply({updatedAt: index.updatedAt, sections});
  }

  async readSection(user, name, meta) {
    if ('v' in meta) return meta.v; // stored before sections were chunked
    let text = '';
    for (let i = 0; i < (meta.chunks || 0); i++) text += (await this.storage.get(`c:${user}:${name}:${i}`)) || '';
    try { return JSON.parse(text); } catch { return null; }
  }

  chunkKeys(user, name, n) { return Array.from({length: n}, (_, i) => `c:${user}:${name}:${i}`); }

  async push(body, now, size) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    if (size > MAX_BODY) return oops(413, 'Your library is too big to sync in one go.');
    const user = w.user.name;
    const incoming = body.sections && typeof body.sections === 'object' ? body.sections : {};
    const index = (await this.storage.get('d:' + user)) || {updatedAt: 0, sections: {}};
    let changed = false;
    for (const name of SECTIONS) {
      const s = incoming[name];
      if (!s || typeof s !== 'object' || !(Number(s.at) > 0)) continue;
      const at = Math.min(Number(s.at), now + 60e3);
      const old = index.sections[name];
      if (at <= (old?.at || 0)) continue; // an older copy never replaces a newer one
      const text = JSON.stringify(s.v ?? null);
      if (text.length > MAX_SECTION) return oops(413, name === 'spotify' ? 'Your Spotify library is too big to sync.' : 'Your library is too big to sync.');
      const total = Object.entries(index.sections).reduce((n, [k, m]) => n + (k === name ? 0 : m.size || 0), 0) + text.length;
      if (total > MAX_DATA) return oops(413, 'Your account is full. Remove some playlists and try again.');
      const chunks = Math.ceil(text.length / CHUNK) || 1;
      const puts = {};
      for (let i = 0; i < chunks; i++) puts[`c:${user}:${name}:${i}`] = text.slice(i * CHUNK, (i + 1) * CHUNK);
      for (let i = 0; i < chunks; i += 100) await this.storage.put(Object.fromEntries(Object.entries(puts).slice(i, i + 100)));
      if (old && !('v' in old) && old.chunks > chunks) await this.storage.delete(this.chunkKeys(user, name, old.chunks).slice(chunks));
      index.sections[name] = {at, chunks, size: text.length};
      changed = true;
    }
    if (changed) {
      index.updatedAt = now;
      await this.storage.put('d:' + user, index);
    }
    return reply({updatedAt: index.updatedAt, changed});
  }

  async needsCode(w, body, now) {
    const step = await matchTotp(w.user.secret, String(body.code || '').replace(/\s/g, ''), now);
    if (step <= (w.user.lastStep || 0)) return false;
    w.user.lastStep = step;
    return true;
  }

  async codes(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    if (!(await this.needsCode(w, body, now))) return oops(401, 'Type the current code from your authenticator app.');
    const backup = newBackupCodes();
    w.user.backup = await Promise.all(backup.map((c) => sha('b:' + cleanBackup(c))));
    await this.storage.put('u:' + w.user.name, w.user);
    return reply({backup});
  }

  /** Every signed-in device: a short id (not the session), what kind of device, when it signed in and was last seen. */
  async devices(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    const list = Object.entries(w.user.sessions || {}).filter(([, s]) => s.until > now)
      .map(([h, s]) => ({id: h.slice(0, 12), device: s.device || 'Browser', created: s.created, last: s.last, current: h === w.h}))
      .sort((a, b) => Number(b.current) - Number(a.current) || b.last - a.last);
    return reply({devices: list});
  }

  async revoke(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    const id = String(body.id || '');
    const h = /^[a-f0-9]{12}$/.test(id) ? Object.keys(w.user.sessions || {}).find((k) => k.startsWith(id)) : null;
    if (!h) return oops(404, 'That device is already signed out.');
    if (h === w.h) return oops(400, 'Use “Sign out on this device” for this one.');
    delete w.user.sessions[h];
    await this.storage.delete('t:' + h);
    await this.storage.put('u:' + w.user.name, w.user);
    return reply({ok: true});
  }

  async logout(body, now) {
    const w = await this.who(body, now);
    if (!w) return reply({ok: true});
    delete w.user.sessions[w.h];
    await this.storage.delete('t:' + w.h);
    await this.storage.put('u:' + w.user.name, w.user);
    return reply({ok: true});
  }

  async remove(body, now) {
    const w = await this.who(body, now);
    if (!w) return oops(401, 'Signed out');
    if (!(await this.needsCode(w, body, now))) return oops(401, 'Type the current code from your authenticator app.');
    const name = w.user.name;
    const index = (await this.storage.get('d:' + name)) || {sections: {}};
    const chunks = Object.entries(index.sections || {}).flatMap(([sec, m]) => this.chunkKeys(name, sec, m.chunks || 0));
    const keys = [...Object.keys(w.user.sessions || {}).map((h) => 't:' + h), 'u:' + name, 'd:' + name, ...chunks];
    for (let i = 0; i < keys.length; i += 120) await this.storage.delete(keys.slice(i, i + 120));
    return reply({ok: true});
  }
}

/** Worker side: forward /account/* to the one AccountStore. */
export async function routeAccount(request, env, hash) {
  if (!env?.ACCOUNTS?.get) return oops(503, 'Accounts aren’t switched on on this server yet.');
  if (request.method !== 'POST') return oops(405, 'POST only');
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) return oops(413, 'Too much data');
  const body = await request.text();
  if (body.length > MAX_BODY) return oops(413, 'Too much data');
  const url = new URL(request.url);
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('accounts'));
  const headers = {'X-Client': await hash(request.headers.get('CF-Connecting-IP') || ''), 'X-Device': deviceLabel(request.headers.get('User-Agent') || '')};
  const res = await stub.fetch('https://accounts' + url.pathname, {method: 'POST', body, headers});
  return new Response(await res.text(), {status: res.status, headers: HEADERS});
}
export function deviceLabel(ua) {
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac OS X/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows PC';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Browser';
}
