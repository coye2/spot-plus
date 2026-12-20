import test from 'node:test';
import assert from 'node:assert/strict';
import { storageMock } from './helpers.mjs';
import { songInfo, creditsFrom, samplesFrom, pickRecording } from '../js/song-info.js';

const ac = (name) => [{ name, artist: { name } }];
const recording = { id: 'rec1', title: 'Juicy', length: 305000, 'artist-credit': ac('The Notorious B.I.G.') };
const full = {
  id: 'rec1', 'first-release-date': '1994-08-09', genres: [{ name: 'hip hop', count: 9 }, { name: 'east coast hip hop', count: 3 }],
  relations: [
    { 'target-type': 'artist', type: 'producer', artist: { name: 'Pete Rock' } },
    { 'target-type': 'artist', type: 'producer', artist: { name: 'Sean Combs' } },
    { 'target-type': 'artist', type: 'vocal', attributes: ['lead vocals'], artist: { name: 'The Notorious B.I.G.' } },
    { 'target-type': 'artist', type: 'instrument', attributes: ['bass guitar'], artist: { name: 'Someone' } },
    { 'target-type': 'recording', type: 'samples material', direction: 'forward', recording: { title: 'Juicy Fruit', 'artist-credit': ac('Mtume') } },
    { 'target-type': 'recording', type: 'samples material', direction: 'backward', recording: { title: 'Later Song', 'artist-credit': ac('Someone Else') } },
    { 'target-type': 'work', type: 'performance', work: { id: 'w1' } },
  ],
};
const work = { relations: [{ 'target-type': 'artist', type: 'writer', artist: { name: 'Christopher Wallace' } }, { 'target-type': 'url', type: 'wikidata', url: { resource: 'https://www.wikidata.org/wiki/Q1' } }] };

function fakeFetch(log) {
  return async (url) => {
    log.push(url);
    const json = (v) => ({ ok: true, status: 200, json: async () => v });
    if (url.includes('/isrc/')) return json({ recordings: [recording] });
    if (url.includes('/recording/rec1')) return json(full);
    if (url.includes('/work/w1')) return json(work);
    if (url.includes('wikidata')) return json({ entities: { Q1: { sitelinks: { enwiki: { title: 'Juicy (The Notorious B.I.G. song)' } } } } });
    if (url.includes('page/summary')) return json({ title: 'Juicy', description: '1994 single by The Notorious B.I.G.', extract: 'Juicy is the debut single by American rapper The Notorious B.I.G.', content_urls: { mobile: { page: 'https://en.m.wikipedia.org/wiki/Juicy' } } });
    return { ok: false, status: 500, json: async () => ({}) };
  };
}

test('credits, samples, genres and the story from MusicBrainz and Wikipedia', async () => {
  const log = [], storage = storageMock();
  const info = await songInfo({ title: 'Juicy', artist: 'The Notorious B.I.G.', duration: 304 }, { isrc: 'USBB49400102', fetchImpl: fakeFetch(log), storage, wait: false });
  assert.deepEqual(info.credits.map((c) => c.role), ['Written by', 'Produced by', 'Vocals', 'Musicians']);
  assert.deepEqual(info.credits[1].people.map((p) => p.name), ['Pete Rock', 'Sean Combs']);
  assert.equal(info.credits[3].people[0].detail, 'bass guitar');
  assert.deepEqual(info.samples.uses, [{ title: 'Juicy Fruit', artist: 'Mtume' }]);
  assert.equal(info.samples.usedBy[0].title, 'Later Song');
  assert.deepEqual(info.genres, ['hip hop', 'east coast hip hop']);
  assert.equal(info.released, '1994-08-09');
  assert.match(info.story.text, /debut single/);
  // Cached: a second call makes no requests.
  const before = log.length;
  await songInfo({ title: 'Juicy', artist: 'The Notorious B.I.G.' }, { fetchImpl: fakeFetch(log), storage, wait: false });
  assert.equal(log.length, before);
});

test('a Wikipedia page that is not about the song is not shown', async () => {
  const storage = storageMock();
  const f = fakeFetch([]);
  const fetchImpl = async (url) => url.includes('page/summary') ? { ok: true, json: async () => ({ title: 'Juicy', description: 'fruit drink', extract: 'Juicy is a brand of juice.' }) } : f(url);
  const info = await songInfo({ title: 'Juicy', artist: 'The Notorious B.I.G.' }, { isrc: 'USBB49400102', fetchImpl, storage, wait: false });
  assert.equal(info.story, null);
  assert.equal(info.credits.length, 4);
});

test('picks the recording with the right title, artist and length', () => {
  const t = { title: 'Juicy', artist: 'The Notorious B.I.G.', duration: 305 };
  const pick = pickRecording([{ id: 'a', title: 'Juicy (remix)', length: 300000, 'artist-credit': ac('The Notorious B.I.G.') }, { id: 'b', title: 'Juicy', length: 200000, 'artist-credit': ac('Other') }, { id: 'c', title: 'Juicy', length: 304000, 'artist-credit': ac('The Notorious B.I.G.') }], t);
  assert.equal(pick.id, 'c');
  assert.equal(pickRecording([], t), null);
});

test('credit and sample parsing ignore unknown relations', () => {
  assert.deepEqual(creditsFrom([{ 'target-type': 'artist', type: 'publisher', artist: { name: 'X' } }]), []);
  assert.deepEqual(samplesFrom([{ 'target-type': 'recording', type: 'remix', recording: { title: 'x' } }]), { uses: [], usedBy: [] });
});
