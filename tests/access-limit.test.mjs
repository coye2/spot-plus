import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS_ENABLED, addUsage, quotaView, utcDay } from '../js/access-policy.js';
import { hardwareKey, judgeReferral, normalizeCode } from '../js/referral.js';
import { createLedger } from '../js/access.js';
import { ALLOWED_ID_HASHES, createSessionToken, isOwnerProof } from '../js/maintenance.js';
import { handleAccess } from '../canvas-bridge/access.js';
import { storageMock } from './helpers.mjs';

function mem() {
  const m = new Map();
  const api = {
    get: async (k) => m.get(k),
    put: async (o) => { for (const [k, v] of Object.entries(o)) m.set(k, v); },
    list: async ({ prefix } = {}) => {
      const out = new Map();
      for (const [k, v] of m) if (!prefix || String(k).startsWith(prefix)) out.set(k, v);
      return out;
    },
    delete: async (keys) => { for (const k of keys) m.delete(k); },
  };
  api.transaction = async (fn) => fn(api);
  return api;
}

const dev = (ch) => ch.repeat(32);
const ip = (ch) => ch.repeat(16);
const secret = (ch) => ch.repeat(32);
const phone = { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', platform: 'iPhone', timezone: 'America/New_York', language: 'en-US', cores: 6, memory: 4, touch: 5, width: 390, height: 844, dpr: 3, color: 24, standalone: true };
const laptop = { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0', platform: 'Win32', timezone: 'America/Chicago', language: 'en-US', cores: 8, memory: 8, touch: 0, width: 1920, height: 1080, dpr: 1, color: 24, standalone: true };

function post(path, body, { address = ip('a'), owner = '', origin = 'https://coye2.github.io', household = '' } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Client': address, 'X-App-Origin': origin };
  if (owner) headers['X-Spotplus-Owner'] = owner;
  if (household) headers['X-Spotplus-Household'] = household;
  return new Request('https://counter' + path, { method: 'POST', headers, body: JSON.stringify(body) });
}

test('daily playback limits are disabled and everyone gets full unlimited access', () => {
  assert.equal(LIMITS_ENABLED, false);
  const view = quotaView({ deviceUsed: 500, ipUsed: 500, unlocked: false });
  assert.equal(view.tier, 'full');
  assert.equal(view.limited, false);
  assert.equal(view.allowed, true);
  assert.equal(view.remaining, null);
  const added = addUsage({ deviceUsed: 300, ipUsed: 300, unlocked: false }, 50);
  assert.equal(added.allowed, true);
  assert.equal(added.limited, false);
  assert.equal(added.charged, 0);
});

test('the on-device ledger never blocks playback even past 500 actions and queues zero quota posts', () => {
  const ledger = createLedger(storageMock(), () => Date.parse('2026-11-29T15:00:00Z'));
  for (let i = 0; i < 500; i++) {
    const r = ledger.consume(i % 2 ? 'skip' : 'insta-play');
    assert.equal(r.allowed, true);
    assert.equal(r.notice, '');
  }
  assert.equal(ledger.consume('insta-choose').allowed, true);
  assert.equal(ledger.pending(), null);
  ledger.applyServer({ day: '2026-11-29', deviceUsed: 999, ipUsed: 999, unlocked: false }, { authoritative: true });
  assert.equal(ledger.snapshot().limited, false);
  assert.equal(ledger.snapshot().tier, 'full');
});

test('an owner session is recognized and is not a blank string', () => {
  const origin = 'https://coye2.github.io';
  const token = createSessionToken(ALLOWED_ID_HASHES[0], { origin, now: 1_700_000_000_000 });
  assert.equal(isOwnerProof(token, { origin, now: 1_700_000_000_000 }), true);
  assert.equal(isOwnerProof('not-the-owner', { origin }), false);
  assert.equal(isOwnerProof('', { origin }), false);
});

test('worker /access returns unlimited full access with zero usage charged', async () => {
  const storage = mem();
  const origin = 'https://coye2.github.io';
  const now = Date.parse('2026-11-29T16:00:00Z');
  const listener = dev('b');
  const address = ip('c');
  const res = await (await handleAccess(post('/access', { device: listener, action: 'skip', n: 300, nonce: 'cc'.repeat(8) }, { address, origin }), { storage, now })).json();
  assert.equal(res.tier, 'full');
  assert.equal(res.limited, false);
  assert.equal(res.allowed, true);
  assert.equal(res.charged, 0);
  assert.equal(res.deviceUsed, 0);
});

test('friend referral signals validation remains intact', () => {
  const mine = { device: dev('a'), mark: 'mark-a', hardware: hardwareKey(phone), browser: 'browser-a', family: 'ios', screen: '400x840@3', ip: ip('a') };
  assert.equal(judgeReferral({ referrer: mine, friend: { ...mine }, standalone: true }).reason, 'self');
  const otherBrowser = { ...mine, device: dev('b'), mark: 'mark-b', browser: 'browser-b', ip: ip('d') };
  assert.equal(judgeReferral({ referrer: mine, friend: otherBrowser, standalone: true }).reason, 'same-device');
  const friend = { device: dev('c'), mark: 'mark-c', hardware: hardwareKey(laptop), browser: 'browser-c', family: 'windows', screen: '1920x1080@1', ip: ip('e') };
  assert.equal(judgeReferral({
    referrer: mine, friend, standalone: true, codeCreatedAt: 100, friendFirstSeen: 0,
  }).ok, true);
  assert.equal(normalizeCode('nope'), '');
  assert.equal(normalizeCode('ab23-cd45'), 'AB23CD45');
});

test('utc day formats the ISO calendar date cleanly', () => {
  assert.equal(utcDay(Date.parse('2026-11-25T23:30:00Z')), '2026-11-25');
  assert.equal(utcDay(Date.parse('2026-11-26T00:30:00Z')), '2026-11-26');
});
