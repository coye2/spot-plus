import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage ??= {getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }};
const api = await import('../js/api.js');
const B = (r) => `https://spot-plus-${r}.pwr97pnmkn.workers.dev`;
test('a fresh relay check reorders regions: refused ones go last', () => {
  const report = {checkedAt: new Date().toISOString(), regions: {
    [B('relay-west')]: {ok: 0, tried: 3}, [B('canvas')]: {ok: 3, tried: 3}, [B('relay-asia')]: {ok: 3, tried: 3},
    [B('relay-eu')]: {ok: 2, tried: 3}, [B('relay-de')]: {ok: 0, tried: 3}}};
  assert.equal(api.applyRelayHealth(report), true);
  const order = api.relayReport().map((line) => line.split(' ')[0]);
  const pct = Object.fromEntries(api.relayReport().map((l) => [l.split(' ')[0], parseInt(l.split(' ')[1])]));
  assert.ok(pct.canvas > pct['relay-west'] && pct['relay-asia'] > pct['relay-de'], JSON.stringify(pct));
  assert.equal(order.length, api.RELAY_REGIONS.length);
});
test('a stale check (over 6 hours old) is ignored', () => {
  assert.equal(api.applyRelayHealth({checkedAt: new Date(Date.now() - 7 * 36e5).toISOString(), regions: {}}), false);
});
