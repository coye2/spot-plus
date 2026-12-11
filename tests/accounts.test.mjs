// Spot+ accounts (3.0): authenticator-only sign-in, backup codes, sessions and sync, against the real AccountStore
// with an in-memory stand-in for Durable Object storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {AccountStore, totpAt, matchTotp, base32, unbase32, validUsername, routeAccount} from '../canvas-bridge/accounts.js';

function memoryStorage() {
  const m = new Map();
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    map: m,
    async get(k) { return clone(m.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) m.set(a, clone(b)); else m.set(k, clone(v)); },
    async delete(k) { for (const key of [].concat(k)) m.delete(key); return true; },
  };
}
function setup() {
  const store = new AccountStore({storage: memoryStorage()});
  let now = Date.UTC(2026, 11, 11, 12, 0, 0);
  store.now = now;
  const call = async (action, body, client = 'c1') => {
    store.now = now;
    const res = await store.fetch(new Request('https://accounts/account/' + action, {method: 'POST', body: JSON.stringify(body), headers: {'X-Client': client, 'X-Device': 'iPhone'}}));
    return {status: res.status, ...(await res.json())};
  };
  const code = async (secret, offsetSteps = 0) => totpAt(secret, Math.floor(now / 1000 / 30) + offsetSteps);
  return {store, call, code, tick: (ms) => { now += ms; }, get now() { return now; }};
}

test('TOTP matches the RFC 6238 test vector', async () => {
  // RFC 6238 SHA-1 secret "12345678901234567890"; T=59 s → 94287082 (8 digits) → last 6 digits 287082.
  const secret = base32(new TextEncoder().encode('12345678901234567890'));
  assert.equal(await totpAt(secret, 1), '287082');
  assert.equal(await totpAt(secret, Math.floor(1111111109 / 30)), '081804');
  assert.deepEqual([...unbase32(secret)], [...new TextEncoder().encode('12345678901234567890')]);
  assert.equal(await matchTotp(secret, '287082', 59_000), 1);
  assert.equal(await matchTotp(secret, '000000', 59_000), -1);
});

test('usernames', () => {
  for (const ok of ['coye', 'dj.kat', 'a_b_c', '123abc']) assert.ok(validUsername(ok), ok);
  for (const bad of ['ab', '_lead', 'a..b', 'dot.', 'has space', 'x'.repeat(21), 'Émile']) assert.ok(!validUsername(bad), bad);
});

test('sign up, sign in with codes, backup codes, lockout, sync, sign out, delete', async () => {
  const t = setup();
  const start = await t.call('start', {username: 'Coye'});
  assert.equal(start.status, 200);
  assert.equal(start.username, 'coye');
  assert.match(start.uri, /^otpauth:\/\/totp\/Spot%2B:coye\?secret=[A-Z2-7]{32}&issuer=Spot%2B/);
  assert.equal((await t.call('start', {username: 'coye'}, 'other')).status, 409, 'someone else cannot grab a name mid-sign-up');
  assert.equal((await t.call('create', {username: 'coye', code: '000000'})).status, 401);
  const created = await t.call('create', {username: 'coye', code: await t.code(start.secret)});
  assert.equal(created.status, 200);
  assert.equal(created.backup.length, 10);
  assert.match(created.backup[0], /^[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.match(created.token, /^[a-f0-9]{64}$/);
  assert.equal((await t.call('start', {username: 'coye'})).status, 409, 'name is taken now');
  // Nothing secret is stored in the clear.
  const raw = JSON.stringify([...t.store.storage.map.entries()]);
  assert.ok(!raw.includes(created.token) && !raw.includes(created.backup[0]));

  // The sign-up code can't be reused; the next one works.
  assert.equal((await t.call('login', {username: 'coye', code: await t.code(start.secret)})).status, 401);
  t.tick(30_000);
  const login = await t.call('login', {username: 'COYE ', code: await t.code(start.secret)});
  assert.equal(login.status, 200);
  assert.equal(login.backupLeft, 10);
  // A backup code works once.
  const viaBackup = await t.call('login', {username: 'coye', code: created.backup[3].toUpperCase()});
  assert.equal(viaBackup.status, 200);
  assert.equal(viaBackup.backupLeft, 9);
  assert.equal((await t.call('login', {username: 'coye', code: created.backup[3]})).status, 401);

  // Sync: newer sections win, older never overwrite.
  const pushed = await t.call('push', {token: login.token, sections: {library: {at: 100, v: {likes: [{id: 1}]}}, settings: {at: 50, v: {theme: 'amber'}}}});
  assert.equal(pushed.changed, true);
  assert.equal((await t.call('push', {token: created.token, sections: {library: {at: 90, v: {likes: []}}}})).changed, false);
  const pulled = await t.call('pull', {token: created.token});
  assert.deepEqual(pulled.sections.library.v, {likes: [{id: 1}]});
  assert.equal(pulled.sections.settings.v.theme, 'amber');
  assert.equal((await t.call('pull', {token: 'f'.repeat(64)})).status, 401);
  const me = await t.call('me', {token: created.token});
  assert.equal(me.username, 'coye');
  assert.equal(me.devices, 3);

  // Six wrong codes in 15 minutes (one above: the reused backup code; a successful sign-in clears the count) lock sign-in,
  // even for the right code.
  for (let i = 0; i < 5; i++) assert.equal((await t.call('login', {username: 'coye', code: '111111'})).status, 401);
  assert.equal((await t.call('login', {username: 'coye', code: '111111'})).status, 429);
  t.tick(30_000);
  const locked = await t.call('login', {username: 'coye', code: await t.code(start.secret)});
  assert.equal(locked.status, 429);
  t.tick(15 * 60_000);
  assert.equal((await t.call('login', {username: 'coye', code: await t.code(start.secret)})).status, 200);

  // Sign out ends only that device.
  assert.equal((await t.call('logout', {token: viaBackup.token})).ok, true);
  assert.equal((await t.call('me', {token: viaBackup.token})).status, 401);
  assert.equal((await t.call('me', {token: login.token})).status, 200);

  // Delete needs a fresh code, then everything is gone.
  assert.equal((await t.call('delete', {token: login.token, code: '123456'})).status, 401);
  t.tick(30_000);
  assert.equal((await t.call('delete', {token: login.token, code: await t.code(start.secret)})).ok, true);
  assert.equal((await t.call('me', {token: created.token})).status, 401);
  assert.equal(t.store.storage.map.has('u:coye') || t.store.storage.map.has('d:coye'), false);
});

test('sign-up pending expires and signups are limited per network', async () => {
  const t = setup();
  const s = await t.call('start', {username: 'slowpoke'});
  t.tick(11 * 60_000);
  assert.equal((await t.call('create', {username: 'slowpoke', code: await t.code(s.secret)})).status, 410);
  for (let i = 0; i < 5; i++) assert.equal((await t.call('start', {username: 'name' + i}, 'net')).status, 200);
  assert.equal((await t.call('start', {username: 'name9'}, 'net')).status, 200);
  assert.equal((await t.call('start', {username: 'name10'}, 'net')).status, 429);
});

test('worker says clearly when accounts are not deployed yet', async () => {
  const res = await routeAccount(new Request('https://x/account/me', {method: 'POST', body: '{}'}), {}, async () => 'h');
  assert.equal(res.status, 503);
});

test('two devices sync through the account: library merges, settings follow, Moments identity follows', async () => {
  const {syncAccount, saveAccountState, accountState} = await import('../js/account.js');
  const t = setup();
  const call = async (action, body) => { const r = await t.call(action, body); if (r.status !== 200) throw Object.assign(new Error(r.error), {status: r.status}); return r; };
  const mem = () => { const m = new Map(); return {getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k)}; };
  const device = (likes, theme) => {
    const d = {likes, playlists: [], albums: [], artists: [], folders: [], pins: [], links: [], settings: {theme}, themes: [], recent: [], plays: {}, searches: []};
    return {
      librarySnapshot: () => ({likes: d.likes, playlists: d.playlists, albums: d.albums, artists: d.artists, folders: d.folders}),
      replaceLibrary: (l) => Object.assign(d, {likes: l.likes, playlists: l.playlists, albums: l.albums, artists: l.artists, folders: l.folders}),
      getPins: () => d.pins, getSpotifyLinks: () => d.links, getSettings: () => d.settings, setSettings: (p) => { d.settings = {...d.settings, ...p}; },
      getThemes: () => d.themes, getRecent: () => d.recent, getPlays: () => d.plays, getSearches: () => d.searches,
      writeSynced: (k, v) => { d[k === 'spotifyLinks' ? 'links' : k] = v; }, d,
    };
  };
  const s = await t.call('start', {username: 'twophones'});
  const c = await t.call('create', {username: 'twophones', code: await t.code(s.secret)});
  const phoneA = device([{id: 'a1'}], 'amber'), lsA = mem();
  lsA.setItem('spotplus.momentsKey', JSON.stringify('a'.repeat(64))); lsA.setItem('spotplus.momentsName', JSON.stringify('Coye'));
  saveAccountState({username: 'twophones', token: c.token, at: {}}, lsA);
  await syncAccount({store: phoneA, first: true, call, now: t.now, storage: lsA});

  t.tick(30_000);
  const l = await t.call('login', {username: 'twophones', code: await t.code(s.secret)});
  const phoneB = device([{id: 'b1'}], 'ocean'), lsB = mem();
  lsB.setItem('spotplus.momentsKey', JSON.stringify('b'.repeat(64)));
  saveAccountState({username: 'twophones', token: l.token, at: {}}, lsB);
  t.tick(1000);
  const changed = await syncAccount({store: phoneB, first: true, call, now: t.now, storage: lsB});
  assert.deepEqual(changed.sort(), ['history', 'library', 'moments', 'settings']);
  assert.deepEqual(phoneB.d.likes.map((x) => x.id).sort(), ['a1', 'b1'], 'nothing liked on either phone is lost');
  assert.equal(phoneB.d.settings.theme, 'amber', 'the account’s settings come over');
  assert.equal(JSON.parse(lsB.getItem('spotplus.momentsKey')), 'a'.repeat(64), 'same Moments identity on both phones');
  assert.equal(JSON.parse(lsB.getItem('spotplus.momentsName')), 'Coye');

  // Phone A picks up B's like on its next round; then a change on A reaches B.
  t.tick(1000);
  await syncAccount({store: phoneA, call, now: t.now, storage: lsA});
  assert.deepEqual(phoneA.d.likes.map((x) => x.id).sort(), ['a1', 'b1']);
  phoneA.d.settings = {theme: 'violet'};
  t.tick(1000);
  await syncAccount({store: phoneA, dirty: new Set(['settings']), call, now: t.now, storage: lsA});
  t.tick(1000);
  await syncAccount({store: phoneB, call, now: t.now, storage: lsB});
  assert.equal(phoneB.d.settings.theme, 'violet');
  assert.ok(accountState(lsB).syncedAt > 0);
});
