import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMocks} from './helpers.mjs';
browserMocks();

const matches = [
  {id: 'aaaaaaaaaaa', title: 'Song (Official Audio)', channel: 'Artist - Topic', duration: 200, why: 'official Topic channel'},
  {id: 'bbbbbbbbbbb', title: 'Song', channel: 'Artist', duration: 201},
];
const track = {id: 't1', title: 'Song', artist: 'Artist', duration: 200};

test('relay: a refused region rests and the next try goes through another region', async () => {
  // Health checks answer; the hedge requests to other regions stay pending (they neither warm nor rest a region).
  globalThis.fetch = (url, init = {}) => init.method === 'HEAD' ? new Promise(() => {}) : Promise.resolve(new Response(JSON.stringify({relay: true})));
  const {relayStream, restRelayRegion, RELAY_REGIONS} = await import('../js/api.js');
  await relayStream(track, undefined, matches); // starts the region health checks
  await new Promise((ok) => setTimeout(ok, 20));
  const first = await relayStream(track, undefined, matches);
  assert.equal(first.relayRegion, RELAY_REGIONS[0]);
  assert.ok(first.url.startsWith(RELAY_REGIONS[0] + '/yta?'));
  restRelayRegion(first.relayRegion);
  const second = await relayStream(track, undefined, matches);
  assert.equal(second.relayRegion, RELAY_REGIONS[1]);
  restRelayRegion(second.relayRegion);
  assert.equal((await relayStream(track, undefined, matches)).relayRegion, RELAY_REGIONS[2]);
  assert.equal(first.instance, second.instance, 'one relay as far as source fallback is concerned');
});

test('relay: a region that is not deployed is never tried', async () => {
  const {relayRegionsUp, RELAY_REGIONS} = await import('../js/api.js');
  assert.ok(relayRegionsUp().includes(RELAY_REGIONS[0]));
});

test('relay: the next song is warmed ahead in several regions and plays from the first region that has it', async () => {
  const {warmRelaySource, relayStream, onRelayReady, RELAY_REGIONS} = await import('../js/api.js');
  const ready = RELAY_REGIONS[3];
  globalThis.fetch = (url, init = {}) => init.method !== 'HEAD' ? Promise.resolve(new Response(JSON.stringify({relay: true})))
    : Promise.resolve(new Response(null, {status: String(url).startsWith(ready) ? 206 : 502}));
  const next = {id: 'warm-1', title: 'Song', artist: 'Artist', duration: 200};
  const heard = [];
  const off = onRelayReady((id, region) => heard.push([id, region]));
  const source = {kind: 'ytrelay', url: RELAY_REGIONS[0] + '/yta?id=aaaaaaaaaaa&fmt=aac', relayRegion: RELAY_REGIONS[0]};
  await warmRelaySource(next, source, {regions: 5});
  off();
  assert.equal(source.relayRegion, ready);
  assert.ok(source.url.startsWith(ready + '/yta?id=aaaaaaaaaaa'));
  assert.deepEqual(heard, [['warm-1', ready]]);
  // Playing it later uses the warmed region straight away.
  assert.equal((await relayStream(next, undefined, matches)).relayRegion, ready);
});

test('relay: a late successful probe cannot replace the first winner', async () => {
  const api = await import('../js/api.js');
  for (const r of api.RELAY_REGIONS) api.restRelayRegion(r, -1);
  const waiting = new Map();
  globalThis.fetch = (url, init = {}) => init.method === 'HEAD'
    ? new Promise(resolve => waiting.set(new URL(url).origin, {resolve, signal: init.signal}))
    : Promise.resolve(new Response('{}'));
  const t = {...track, id: 'first-winner'};
  const src = {kind: 'ytrelay', url: api.RELAY_REGIONS[0] + '/yta?id=aaaaaaaaaaa&fmt=aac'};
  const events = [];
  const off = api.onRelayReady((id, region) => { if (id === t.id) events.push(region); });
  const job = api.warmRelaySource(t, src, {regions: 5});
  const [first, second] = [...waiting.keys()];
  waiting.get(first).resolve(new Response(null, {status: 206}));
  await job;
  assert.equal(waiting.get(second).signal.aborted, true);
  // Simulate a response that was already in flight when cancellation happened.
  waiting.get(second).resolve(new Response(null, {status: 206}));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await api.relayStream(t, undefined, matches, {prewarm: true})).relayRegion, first);
  assert.deepEqual(events, [first]);
  api.refuseRelayRegion(t.id, first);
  const retry = await api.relayStream(t, undefined, matches, {prewarm: true});
  assert.notEqual(retry.relayRegion, first, 'a refused warmed region must not be reused');
  off();
});

test('relay: warming clears a previous unavailable result', async () => {
  const api = await import('../js/api.js');
  for (const r of api.RELAY_REGIONS) api.restRelayRegion(r, -1);
  globalThis.fetch = async () => new Response(null, {status: 206});
  const src = {kind: 'ytrelay', url: api.RELAY_REGIONS[0] + '/yta?id=aaaaaaaaaaa&fmt=aac', unready: true};
  await api.warmRelaySource({...track, id: 'warm-again'}, src);
  assert.equal(src.warm, true);
  assert.equal(src.unready, undefined);
});
