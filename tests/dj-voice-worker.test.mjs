import test from 'node:test';
import assert from 'node:assert/strict';
import {djVoice} from '../canvas-bridge/dj-voice.js';

const store = new Map();
const cache = {match: async (k) => store.get(k.url)?.clone(), put: async (k, r) => { store.set(k.url, r); }};
let runs = 0;
const env = {AI: {run: async (model, input) => { runs++; assert.equal(model, '@cf/deepgram/aura-1'); assert.equal(input.encoding, 'linear16'); assert.equal(input.container, 'wav'); return new Response(new Uint8Array(2000), {headers: {'content-type': 'audio/mpeg'}}); }}};
const ask = (v, t, e = env) => djVoice(new Request(`https://x.dev/dj-voice?v=${v}&t=${encodeURIComponent(t)}`), {env: e, cache, waitUntil: (p) => p});

test('the DJ voice makes a line once, then serves it from the cache', async () => {
  const a = await ask('asteria', 'Hey, it’s Sunny.');
  assert.equal(a.status, 200);
  assert.equal(a.headers.get('content-type'), 'audio/wav');
  await new Promise((r) => setTimeout(r, 10));
  const b = await ask('asteria', 'Hey, it’s Sunny.');
  assert.equal(b.headers.get('x-dj-voice'), 'cached');
  assert.equal(runs, 1);
});

test('only the DJ voices and short lines are accepted', async () => {
  assert.equal((await ask('nobody', 'hi')).status, 400);
  assert.equal((await ask('luna', 'x'.repeat(400))).status, 400);
  assert.equal((await ask('luna', '')).status, 400);
});

test('no AI binding or an exhausted allowance answers 503, so the app shows words', async () => {
  assert.equal((await ask('luna', 'Hello', {})).status, 503);
  const tired = {AI: {run: async () => { throw new Error('daily free allocation exceeded'); }}};
  assert.equal((await ask('luna', 'Hello there', tired)).status, 503);
});

test('Aura-2 voices are used when asked for, and checked against their own list', async () => {
  let model = '';
  const env2 = {AI: {run: async (m) => { model = m; return new Response(new Uint8Array(2000)); }}};
  const r = await djVoice(new Request('https://x.dev/dj-voice?v=draco&m=2&t=Cheers'), {env: env2, cache, waitUntil: (p) => p});
  assert.equal(r.status, 200); assert.equal(model, '@cf/deepgram/aura-2-en');
  assert.equal((await djVoice(new Request('https://x.dev/dj-voice?v=angus&m=2&t=Hi'), {env: env2, cache})).status, 400);
});

test('a quiet line is brought up to a steady level, without clipping or clicks', async () => {
  const {polishWav} = await import('../canvas-bridge/dj-voice.js');
  const rate = 24000, n = rate, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  const s = new Int16Array(buf, 44, n);
  for (let i = 0; i < n; i++) s[i] = Math.round(Math.sin(i / 12) * 1600); // a quiet voice, about -26 dBFS
  const rms = (a) => Math.sqrt(a.reduce((t, x) => t + (x / 32768) ** 2, 0) / a.length);
  const before = rms(s);
  polishWav(buf);
  assert.ok(rms(s) > before * 2.5, 'louder');
  assert.ok(Math.max(...s.map(Math.abs)) < 32767, 'no clipping');
  assert.equal(s[0], 0, 'fades in');
  assert.equal(polishWav(new ArrayBuffer(20)).byteLength, 20, 'not a WAV: left alone');
});
