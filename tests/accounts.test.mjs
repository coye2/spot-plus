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
      readSynced: (k, def) => d[k] ?? def,
      getDownloads: () => d.downloads || [], getSpotifyAccount: () => d.spotify || null, setSpotifyAccount: (x) => { d.spotify = x; }, clearSpotifyAccount: () => { d.spotify = null; },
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
  assert.deepEqual(changed.sort(), ['downloads', 'history', 'library', 'moments', 'settings']);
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

test('Spotify import, Spotify-playlist adds and covers follow the account (compressed, chunked)', async () => {
  const {syncAccount, saveAccountState} = await import('../js/account.js');
  const t = setup();
  const call = async (action, body) => { const r = await t.call(action, body); if (r.status !== 200) throw Object.assign(new Error(r.error), {status: r.status}); return r; };
  const mem = () => { const m = new Map(); return {getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k)}; };
  const phone = (spotify = null, extra = {}) => {
    const d = {likes: [], playlists: [], albums: [], artists: [], folders: [], pins: [], links: [], settings: {}, themes: [], recent: [], plays: {}, searches: [], spotify, spotifyAdds: {}, plCovers: {}, ...extra};
    return {d, librarySnapshot: () => ({likes: d.likes, playlists: d.playlists, albums: d.albums, artists: d.artists, folders: d.folders}), replaceLibrary: (l) => Object.assign(d, l),
      getPins: () => d.pins, getSpotifyLinks: () => d.links, getSettings: () => d.settings, setSettings: (p) => { d.settings = {...d.settings, ...p}; }, getThemes: () => d.themes,
      getRecent: () => d.recent, getPlays: () => d.plays, getSearches: () => d.searches, writeSynced: (k, v) => { d[k === 'spotifyLinks' ? 'links' : k] = v; }, readSynced: (k, def) => d[k] ?? def,
      getDownloads: () => d.downloads || [], getSpotifyAccount: () => d.spotify, setSpotifyAccount: (x) => { d.spotify = x; }, clearSpotifyAccount: () => { d.spotify = null; }};
  };
  // A big import: 12,000 liked songs plus 150 playlists of 60 songs (about 4 MB of JSON).
  const song = (i) => ({id: 'sp' + i, title: 'Song number ' + i, artist: 'Artist ' + (i % 300), album: 'Album ' + (i % 900), duration: 180 + (i % 90), cover: 'https://i.scdn.co/image/ab67616d0000b273' + String(i).padStart(24, '0')});
  const snapshot = {app: 'spotplus-account', version: 2, complete: true, capturedAt: 1000, account: {id: 'coye', name: 'Coye'}, likes: Array.from({length: 12000}, (_, i) => song(i)),
    playlists: Array.from({length: 150}, (_, p) => ({id: 'pl' + p, title: 'Playlist ' + p, status: 'ready', tracks: Array.from({length: 60}, (_, i) => song(p * 60 + i))})), albums: [], artists: []};
  const raw = JSON.stringify(snapshot).length;
  const s = await t.call('start', {username: 'spotfan'});
  const c = await t.call('create', {username: 'spotfan', code: await t.code(s.secret)});
  const a = phone(snapshot, {spotifyAdds: {pl1: [{id: 'x1', title: 'Added here'}]}, plCovers: {'spot-1': 'data:image/jpeg;base64,AAAA'}}), lsA = mem();
  saveAccountState({username: 'spotfan', token: c.token, at: {}}, lsA);
  await syncAccount({store: a, first: true, call, now: t.now, storage: lsA});
  const meta = (await t.store.storage.get('d:spotfan')).sections.spotify;
  assert.ok(meta.size < raw / 4, `compressed ${raw} → ${meta.size}`);
  // Force chunking by storing a section bigger than one chunk (history with many searches).
  t.tick(30_000);
  const l = await t.call('login', {username: 'spotfan', code: await t.code(s.secret)});
  const b = phone(null), lsB = mem();
  saveAccountState({username: 'spotfan', token: l.token, at: {}}, lsB);
  t.tick(1000);
  const changed = await syncAccount({store: b, first: true, call, now: t.now, storage: lsB});
  assert.ok(changed.includes('spotify'));
  assert.equal(b.d.spotify.likes.length, 12000, 'liked songs from the Spotify import arrive');
  assert.equal(b.d.spotify.playlists.length, 150, 'Spotify playlists arrive');
  assert.equal(b.d.spotifyAdds.pl1[0].title, 'Added here');
  assert.equal(b.d.plCovers['spot-1'], 'data:image/jpeg;base64,AAAA');
  // The next round downloads nothing that this phone already has.
  t.tick(1000);
  const pulled = await t.call('pull', {token: l.token, have: JSON.parse(lsB.getItem('spotplus.account')).at});
  assert.deepEqual(Object.keys(pulled.sections), []);
  // A newer Spotify sync on phone B reaches phone A; an older one never replaces it.
  b.d.spotify = {...snapshot, capturedAt: 2000, likes: snapshot.likes.slice(0, 10)};
  t.tick(1000);
  await syncAccount({store: b, dirty: new Set(['spotify']), call, now: t.now, storage: lsB});
  t.tick(1000);
  await syncAccount({store: a, call, now: t.now, storage: lsA});
  assert.equal(a.d.spotify.capturedAt, 2000);
  assert.equal(a.d.spotify.likes.length, 10);
});

test('big sections are split into chunks and read back whole', async () => {
  const t = setup();
  const s = await t.call('start', {username: 'chunky'});
  const c = await t.call('create', {username: 'chunky', code: await t.code(s.secret)});
  const big = 'x'.repeat(2_500_000);
  assert.equal((await t.call('push', {token: c.token, sections: {history: {at: 10, v: {blob: big}}}})).changed, true);
  const keys = [...t.store.storage.map.keys()].filter((k) => k.startsWith('c:chunky:history:'));
  assert.equal(keys.length, 3);
  assert.equal((await t.call('pull', {token: c.token})).sections.history.v.blob.length, 2_500_000);
  // Shrinking removes the extra chunks.
  await t.call('push', {token: c.token, sections: {history: {at: 20, v: {blob: 'small'}}}});
  assert.equal([...t.store.storage.map.keys()].filter((k) => k.startsWith('c:chunky:history:')).length, 1);
  t.tick(30_000);
  assert.equal((await t.call('delete', {token: c.token, code: await t.code(s.secret)})).ok, true);
  assert.equal([...t.store.storage.map.keys()].some((k) => k.includes('chunky')), false, 'deleting removes every chunk');
});

test('downloads: each device keeps its own list; other devices are offered the missing music', async () => {
  const {syncAccount, saveAccountState, missingDownloads} = await import('../js/account.js');
  const t = setup();
  const call = async (action, body) => { const r = await t.call(action, body); if (r.status !== 200) throw Object.assign(new Error(r.error), {status: r.status}); return r; };
  const mem = (deviceId) => { const m = new Map([['spotplus.deviceId', deviceId]]); return {getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k)}; };
  const phone = (downloads) => {
    const d = {likes: [], playlists: [], albums: [], artists: [], folders: [], pins: [], links: [], settings: {}, themes: [], recent: [], plays: {}, searches: [], downloads};
    return {d, librarySnapshot: () => ({likes: d.likes, playlists: d.playlists, albums: d.albums, artists: d.artists, folders: d.folders}), replaceLibrary: (l) => Object.assign(d, l),
      getPins: () => d.pins, getSpotifyLinks: () => d.links, getSettings: () => d.settings, setSettings: (p) => { d.settings = {...d.settings, ...p}; }, getThemes: () => d.themes,
      getRecent: () => d.recent, getPlays: () => d.plays, getSearches: () => d.searches, writeSynced: (k, v) => { d[k] = v; }, readSynced: (k, def) => d[k] ?? def,
      getDownloads: () => d.downloads, getSpotifyAccount: () => null};
  };
  const s = await t.call('start', {username: 'offline'});
  const c = await t.call('create', {username: 'offline', code: await t.code(s.secret)});
  const a = phone([{id: 'd1', title: 'traitor'}, {id: 'd2', title: 'drivers license'}, {id: 'loc', title: 'Voice memo', local: true}]);
  const lsA = mem('aaaaaaaaaaaaaaaa'); lsA.setItem('spotplus.keepDownloaded', JSON.stringify(['liked']));
  saveAccountState({username: 'offline', token: c.token, at: {}}, lsA);
  await syncAccount({store: a, first: true, call, now: t.now, storage: lsA});
  t.tick(30_000);
  const l = await t.call('login', {username: 'offline', code: await t.code(s.secret)});
  const b = phone([{id: 'd2', title: 'drivers license'}]), lsB = mem('bbbbbbbbbbbbbbbb');
  saveAccountState({username: 'offline', token: l.token, at: {}}, lsB);
  t.tick(1000);
  await syncAccount({store: b, first: true, call, now: t.now, storage: lsB});
  const miss = missingDownloads(b, lsB);
  assert.deepEqual(miss.songs.map((x) => x.id), ['d1'], 'only what this phone lacks; local files never travel');
  assert.deepEqual(miss.kept, ['liked']);
  assert.deepEqual(b.d.downloads.map((x) => x.id), ['d2'], 'this phone’s own downloads are untouched');
  // Phone B's upload keeps phone A's entry; A removing a song updates only A's entry.
  t.tick(1000);
  a.d.downloads = [{id: 'd2', title: 'drivers license'}];
  await syncAccount({store: a, dirty: new Set(['downloads']), call, now: t.now, storage: lsA});
  t.tick(1000);
  await syncAccount({store: b, call, now: t.now, storage: lsB});
  assert.deepEqual(missingDownloads(b, lsB).songs, []);
  // Turning on a kept list on B (outside the store) is noticed and uploaded.
  lsB.setItem('spotplus.keepDownloaded', JSON.stringify(['pl:road-trip']));
  t.tick(1000);
  await syncAccount({store: b, call, now: t.now, storage: lsB});
  t.tick(1000);
  await syncAccount({store: a, call, now: t.now, storage: lsA});
  assert.deepEqual(missingDownloads(a, lsA).kept, ['pl:road-trip']);
});

test('a phone signed in before 3.0.1 still uploads its Spotify import (sections new in an update are sent once)', async () => {
  const {syncAccount, saveAccountState} = await import('../js/account.js');
  const t = setup();
  const call = async (action, body) => { const r = await t.call(action, body); if (r.status !== 200) throw Object.assign(new Error(r.error), {status: r.status}); return r; };
  const mem = (id) => { const m = new Map([['spotplus.deviceId', id]]); return {getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k)}; };
  const phone = (spotify) => {
    const d = {likes: [], playlists: [], albums: [], artists: [], folders: [], pins: [], links: [], settings: {}, themes: [], recent: [], plays: {}, searches: [], downloads: [], spotify};
    return {d, librarySnapshot: () => ({likes: d.likes, playlists: d.playlists, albums: d.albums, artists: d.artists, folders: d.folders}), replaceLibrary: (l) => Object.assign(d, l),
      getPins: () => d.pins, getSpotifyLinks: () => d.links, getSettings: () => d.settings, setSettings: (p) => { d.settings = {...d.settings, ...p}; }, getThemes: () => d.themes,
      getRecent: () => d.recent, getPlays: () => d.plays, getSearches: () => d.searches, writeSynced: (k, v) => { d[k] = v; }, readSynced: (k, def) => d[k] ?? def,
      getDownloads: () => d.downloads, getSpotifyAccount: () => d.spotify, setSpotifyAccount: (x) => { d.spotify = x; }, clearSpotifyAccount: () => { d.spotify = null; }};
  };
  const s = await t.call('start', {username: 'oldphone'});
  const c = await t.call('create', {username: 'oldphone', code: await t.code(s.secret)});
  const import_ = {app: 'spotplus-account', version: 2, complete: true, capturedAt: 5, account: {id: 'coye'}, likes: [{id: 's1'}], playlists: [{id: 'p1', title: 'Midwest emo / Folk Punk', status: 'ready', tracks: [{id: 's2'}]}], albums: [], artists: []};
  const ios = phone(import_), lsI = mem('1111111111111111');
  // Signed in on 3.0.0: only the four old sections were ever synced.
  saveAccountState({username: 'oldphone', token: c.token, at: {library: 1, settings: 1, history: 1, moments: 1}}, lsI);
  await syncAccount({store: ios, call, now: t.now, storage: lsI});
  t.tick(30_000);
  const l = await t.call('login', {username: 'oldphone', code: await t.code(s.secret)});
  const android = phone(null), lsA = mem('2222222222222222');
  saveAccountState({username: 'oldphone', token: l.token, at: {}}, lsA);
  t.tick(1000);
  await syncAccount({store: android, first: true, call, now: t.now, storage: lsA});
  assert.equal(android.d.spotify?.playlists?.[0]?.title, 'Midwest emo / Folk Punk');
  assert.equal(android.d.spotify.likes.length, 1);
  // And it isn't re-sent every round afterwards.
  const pushes = [];
  const spy = async (action, body) => { if (action === 'push') pushes.push(Object.keys(body.sections)); return call(action, body); };
  t.tick(1000);
  await syncAccount({store: ios, call: spy, now: t.now, storage: lsI});
  assert.deepEqual(pushes, []);
});

test('device-only settings (audio source, servers, uploaded background) never travel between devices', async () => {
  const {shareableSettings, applySection, localSection} = await import('../js/account.js');
  const iphone = {source: 'spotify', quality: 'high', customHifi: 'https://x', spotifyClientId: 'abc', themePreset: 'amber', textColor: '#a8dcff', scene: {kind: 'upload', id: 'u1'}};
  const shared = shareableSettings(iphone);
  assert.deepEqual(shared, {themePreset: 'amber', textColor: '#a8dcff'});
  assert.deepEqual(shareableSettings({scene: {kind: 'catalog', id: '123'}}).scene, {kind: 'catalog', id: '123'});
  let android = {source: 'auto', themePreset: 'pine'};
  const store = {getSettings: () => android, getThemes: () => [], setSettings: (p) => { android = {...android, ...p}; }, writeSynced: () => {}};
  applySection('settings', {settings: iphone, themes: []}, store);
  assert.equal(android.source, 'auto', 'Android keeps its own audio source');
  assert.equal(android.themePreset, 'amber', 'looks still follow the account');
  assert.equal('source' in localSection('settings', {getSettings: () => iphone, getThemes: () => []}).settings, false);
});

test('devices: list every signed-in device and sign one out from another', async () => {
  const t = setup();
  const s = await t.call('start', {username: 'devs'});
  const a = await t.call('create', {username: 'devs', code: await t.code(s.secret)});
  t.tick(30_000);
  const b = await t.call('login', {username: 'devs', code: await t.code(s.secret)});
  const list = await t.call('devices', {token: a.token});
  assert.equal(list.devices.length, 2);
  assert.equal(list.devices[0].current, true);
  assert.equal(list.devices[0].device, 'iPhone');
  assert.match(list.devices[1].id, /^[a-f0-9]{12}$/);
  assert.equal((await t.call('revoke', {token: a.token, id: list.devices[0].id})).status, 400, 'not this device');
  assert.equal((await t.call('revoke', {token: a.token, id: list.devices[1].id})).ok, true);
  assert.equal((await t.call('me', {token: b.token})).status, 401, 'the other device is signed out');
  assert.equal((await t.call('devices', {token: a.token})).devices.length, 1);
});

test('Moments: who you follow on either device is combined; the account keeps one identity', async () => {
  const {mergeSection} = await import('../js/account.js');
  const merged = mergeSection('moments', {key: 'b'.repeat(64), name: 'phone', following: [{pubkey: '1'.repeat(64), name: 'Ana'}]},
    {key: 'a'.repeat(64), name: 'Coye', following: [{pubkey: '2'.repeat(64), name: 'Ben'}, {pubkey: '1'.repeat(64), name: 'Ana'}]});
  assert.equal(merged.key, 'a'.repeat(64));
  assert.deepEqual(merged.following.map((f) => f.name).sort(), ['Ana', 'Ben']);
});
