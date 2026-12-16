import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMocks} from './helpers.mjs';
browserMocks();
const api = await import('../js/api.js');
const {saveIntro, INTRO_BYTES} = await import('../js/intro-cache.js');
const {SeamlessStream} = await import('../js/seamless-stream.js');
const track = {id:'saved', title:'Song', artist:'Artist', duration:200};

test('saved upload starts without catalog access on a cold resolve', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected request'); });
  const headers = new Headers({'x-spotplus-video':'abcdefghijk','content-range':'bytes 0-196607/999999'});
  assert.ok(saveIntro(track.id, api.relayFormat(), headers, new Uint8Array(INTRO_BYTES)));
  const src = await api.resolve(track, {opening:true});
  assert.equal(src.videoId, 'abcdefghijk');
  assert.equal(fetch.mock.callCount(), 0);
});

test('one 429 rests just that server and a 502 only affects this song', async (t) => {
  const [a,b,c] = api.RELAY_REGIONS;
  const url = (base) => base+'/yta?id=abcdefghijk&fmt=aac';
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  assert.equal(api.retryDelay(new Date(60000).toUTCString(),1000),59000);
  api.relayResponse('song',url(a),429,'15');
  assert.equal(api.workerLimited(),false);
  api.relayResponse('song',url(b),502);
  assert.equal(api.retryRelaySource({url:url(a),kind:'ytrelay'},'song').url,url(c));
  assert.equal(api.retryRelaySource({url:url(a),kind:'ytrelay'},'song',api.RELAY_REGIONS.map(url)),null);
  assert.ok(api.relayHedgeUrls(url(c),'another').includes(url(b)));
  assert.ok(!api.relayHedgeUrls(url(c),'another').includes(url(a)));
  now += 15001;
  assert.ok(api.relayHedgeUrls(url(c),'another').includes(url(a)));
});

test('a fast 502 immediately hands off to the first server with audio', async (t) => {
  t.mock.method(globalThis,'fetch',async (url) => url==='bad' ? new Response(null,{status:502}) : new Response('audio'));
  const stream = new SeamlessStream(), seen = [];
  const result = await stream.race(stream.generation,['bad','good'],{onResponse:(url,status)=>seen.push([url,status])});
  assert.equal(result.from,'good');
  assert.deepEqual(seen,[['bad',502],['good',200]]);
});

test('skipping cancels all outstanding downloads without starting another backup', async (t) => {
  const signals = [];
  t.mock.method(globalThis,'fetch',(_, {signal}) => new Promise((resolve,reject) => {
    signals.push(signal);
    signal.addEventListener('abort',()=>reject(signal.reason));
  }));
  const stream = new SeamlessStream();
  const pending = stream.race(stream.generation,['first','ready','unused']);
  assert.ok(stream.joinRace('ready'));
  stream.download.abort();
  await assert.rejects(pending,/replaced/);
  assert.equal(signals.length,2);
  assert.ok(signals.every(s=>s.aborted));
  assert.equal(stream.joinRace,null);
});

test('a hung relay starts a backup then times out even without a response', async (t) => {
  t.mock.timers.enable({apis:['setTimeout']});
  const signals = [];
  t.mock.method(globalThis,'fetch',(_, {signal}) => { signals.push(signal); return new Promise(()=>{}); });
  const stream = new SeamlessStream();
  const pending = stream.race(stream.generation,['first','second']);
  t.mock.timers.tick(750);
  assert.equal(signals.length,2);
  t.mock.timers.tick(5000);
  await assert.rejects(pending, {network:true,triedUrls:['first','second']});
  assert.ok(signals.every(s=>s.aborted));
});
