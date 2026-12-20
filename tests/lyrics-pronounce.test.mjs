import test from 'node:test';
import assert from 'node:assert/strict';
import { needsPronunciation, romanizeLines } from '../js/lyrics-engine.js';

const lines = (...t) => t.map((text, i) => ({ t: i, text }));

test('only lyrics mostly in another script need pronunciation', () => {
  assert.equal(needsPronunciation(lines('Hello', 'World')), false);
  assert.equal(needsPronunciation(lines('사랑해', '보고 싶어', 'oh oh')), true);
  assert.equal(needsPronunciation(lines('Ты моя', 'любовь')), true);
  assert.equal(needsPronunciation(null), false);
});

test('one request for the batch; Latin lines stay empty', async () => {
  const urls = [];
  const fetchImpl = async (url) => { urls.push(url); return { ok: true, json: async () => [[[null, null, null, 'saranghae\nbogo sipeo']]] }; };
  const out = await romanizeLines(lines('사랑해', 'oh oh', '보고 싶어'), { fetchImpl });
  assert.deepEqual(out, ['saranghae', '', 'bogo sipeo']);
  assert.equal(urls.length, 1);
  assert.match(urls[0], /dt=rm/);
});

test('line breaks lost: asks one line at a time; a failure is null', async () => {
  let n = 0;
  const fetchImpl = async (url) => { n++; const q = decodeURIComponent(url.split('q=')[1]); return { ok: true, json: async () => [[[null, null, null, q.includes('\n') ? 'merged' : q === 'Ты' ? 'Ty' : 'moya']]] }; };
  assert.deepEqual(await romanizeLines(lines('Ты', 'моя!'), { fetchImpl }), ['Ty', 'moya']);
  assert.equal(n, 3);
  assert.equal(await romanizeLines(lines('東京', '大阪'), { fetchImpl: async () => ({ ok: false, status: 429 }) }), null);
});
