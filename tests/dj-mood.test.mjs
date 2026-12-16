import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
// dj.js needs a browser; test its plain-words parser on its own.
const src = readFileSync(new URL('../js/dj.js', import.meta.url), 'utf8');
const file = join(mkdtempSync(join(tmpdir(), 'mood-')), 'mood.mjs');
writeFileSync(file, src.slice(src.indexOf('const MOODS=['), src.indexOf('export function uniqueTracks(tracks){')));
const {moodFor} = await import(file);
test('the DJ suggestions mean what they say', () => {
  assert.equal(moodFor('Hype me up for the gym').query, 'workout');
  assert.equal(moodFor('Upbeat songs for a drive').query, 'road trip');
  assert.equal(moodFor('Throwbacks from 2010 to 2017').query, '2010s hits');
  assert.equal(moodFor('90s rock').query, '1990s rock hits');
  assert.equal(moodFor('Something like what I played last night', {recent: [{id: 1, artist: 'Whiskey Myers'}]}).query, 'Whiskey Myers');
  assert.equal(moodFor('Songs I haven’t heard in a while', {recent: [{id: 1}], likes: [{id: 1}, {id: 2}]}).tracks.map((t) => t.id).join(), '2');
});
test('plain artist and song requests are left alone', () => {
  assert.equal(moodFor('play drake'), null);
  assert.equal(moodFor('Whiskey Myers Stone'), null);
});

test('the DJ takes requests in Spanish', () => {
  assert.equal(moodFor('pon algo para el gimnasio').query, 'workout');
  assert.equal(moodFor('canciones tranqui para desconectarte').query, 'chill');
  assert.equal(moodFor('clásicos de reggaetón de los 2000').query, '2000s reggaeton hits');
  assert.equal(moodFor('música para estudiar').query, 'focus');
  assert.equal(moodFor('canciones de los 90').query, '1990s hits');
});
