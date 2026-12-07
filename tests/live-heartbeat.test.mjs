import test from 'node:test';
import assert from 'node:assert/strict';
const sent = [];
globalThis.localStorage = {store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = String(v); }};
globalThis.fetch = async (url, opts) => { sent.push(JSON.parse(opts.body).playing); return {ok: true, status: 200, json: async () => ({})}; };
const {heartbeat} = await import('../js/live-stats.js');
const tick = () => new Promise((r) => setTimeout(r, 30));
test('a song start that flickers playing on and off sends one check-in', async () => {
  heartbeat(true); await tick();
  for (let i = 0; i < 4; i++) { heartbeat(false, {stopDelayMs: 50}); heartbeat(true); }
  await new Promise((r) => setTimeout(r, 120));
  assert.deepEqual(sent, [true]);
});
test('a real stop is reported once, after the delay', async () => {
  sent.length = 0;
  heartbeat(false, {stopDelayMs: 40}); heartbeat(false, {stopDelayMs: 40});
  await new Promise((r) => setTimeout(r, 120));
  assert.deepEqual(sent, [false]);
});
