import test from 'node:test';
import assert from 'node:assert/strict';
import { storageMock } from './helpers.mjs';
import { makeTasteCode, readTasteCode, myTaste, blendOf, saveBlend, savedBlends, removeBlend } from '../js/blend.js';

const song = (title, artist, id) => ({ title, artist, id, artistId: artist.length });
const me = myTaste({ name: 'Coye', likes: [song('Juicy', 'Biggie', 1), song('Alright', 'Kendrick Lamar', 2), song('Nights', 'Frank Ocean', 3)], recent: [song('Juicy', 'Biggie', 1)], history: [{ title: 'Nights', artist: 'Frank Ocean', ms: 200000 }] });
const them = myTaste({ name: 'Sam', likes: [song('HUMBLE.', 'Kendrick Lamar', 4), song('Juicy', 'Biggie', 1), song('Dancing Queen', 'ABBA', 5)] });

test('a taste code round-trips through a link and stays small', () => {
  const code = makeTasteCode(me);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.ok(code.length < 1500);
  const back = readTasteCode(code);
  assert.equal(back.name, 'Coye');
  assert.equal(back.songs.length, 3);
  assert.equal(back.songs.find((s) => s.title === 'Juicy').id, '1');
});

test('garbage is not a taste code', () => {
  for (const bad of ['', 'abc', '!!!!!!!!!!', 'A'.repeat(40), null]) assert.equal(readTasteCode(bad), null);
});

test('the Blend puts shared songs first, then shared artists, then turns', () => {
  const b = blendOf(me, readTasteCode(makeTasteCode(them)));
  assert.equal(b.tracks[0].title, 'Juicy');
  assert.equal(b.tracks[0].from, 'both');
  assert.ok(b.shared.includes('Kendrick Lamar'));
  const titles = b.tracks.map((t) => t.title);
  assert.ok(titles.indexOf('Alright') < titles.indexOf('Dancing Queen'));
  assert.equal(new Set(titles).size, titles.length);
  assert.ok(b.match > 0 && b.match <= 100);
  assert.equal(blendOf(me, { name: 'x', artists: [{ name: 'Nobody' }], songs: [] }).match, 0);
});

test('saved blends are remembered by friend, newest first', () => {
  const s = storageMock();
  saveBlend('code1', { name: 'Sam' }, s);
  saveBlend('code2', { name: 'Alex' }, s);
  saveBlend('code3', { name: 'Sam' }, s);
  assert.deepEqual(savedBlends(s).map((b) => b.code), ['code3', 'code2']);
  removeBlend('code2', s);
  assert.deepEqual(savedBlends(s).map((b) => b.name), ['Sam']);
});
