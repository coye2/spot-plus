import test from 'node:test';
import assert from 'node:assert/strict';
import {tasteProfile, segmentPlan, buildSegment, nextSegment, factsFor, promptIdeas, trackKey} from '../js/dj-session.js';
import {line, segmentIntro} from '../js/dj-script.js';
import {HOSTS, validHost, hostLang} from '../js/dj-hosts.js';

const now = Date.UTC(2026, 11, 16);
const rec = (artist, title, when, ms = 200000) => ({artist, title, endedAt: when, ms, source: 'spotify'});
const history = [];
for (let i = 0; i < 30; i++) history.push(rec('Moose Blood', ['Honey', 'Cherry', 'Gum', 'Bukowski'][i % 4], Date.UTC(2019, i % 12, 3)));
for (let i = 0; i < 12; i++) history.push(rec('Belmont', ['731', 'Hollow', 'Vacant'][i % 3], now - (i + 1) * 864e5));
const song = (id, artist, title) => ({id, artist, title, artistId: artist === 'Belmont' ? 7 : 9});
const likes = [song(1, 'Real Friends', 'Sixteen'), song(2, 'Real Friends', 'Late Nights'), song(3, 'Knuckle Puck', 'Swing'), song(4, 'Knuckle Puck', 'Pretense')];
const recent = [song(5, 'Belmont', '731'), song(6, 'Belmont', 'Hollow'), song(7, 'Belmont', 'Vacant')];
let next = 100;
const lookup = {
  resolve: async (artist, title) => ({id: next++, artist, title}),
  artistId: async () => 7,
  artistRadio: async () => Array.from({length: 12}, (_, i) => song(200 + i, 'New Band ' + i, 'Song ' + i)),
  artistTop: async () => Array.from({length: 20}, (_, i) => song(300 + i, 'Belmont', 'Track ' + i)),
  artistReleases: async () => [{id: 55, released: '2026-10-01'}],
  album: async () => ({tracks: [song(400, 'Belmont', 'New One'), song(401, 'Belmont', 'New Two')]}),
};
const profile = tasteProfile({history, likes, recent, now});

test('the DJ knows your taste: top artists, what you play lately, throwback years', () => {
  assert.equal(profile.topArtists[0].name, 'Moose Blood');
  assert.equal(profile.lately[0].name, 'Belmont');
  assert.deepEqual(profile.years.map((y) => y.year), [2019]);
  assert.equal(factsFor({artist: 'Moose Blood', title: 'Honey'}, profile).firstYear, 2019);
});

test('every kind of block builds with real reasons on each song', async () => {
  for (const kind of ['onrepeat', 'throwback', 'discover', 'deepcuts', 'rediscover', 'fresh']) {
    const seg = await buildSegment(kind, profile, lookup, {rnd: () => 0.3});
    assert.ok(seg, kind);
    assert.ok(seg.tracks.length >= 2 && seg.tracks.length <= 5, kind);
    assert.ok(seg.tracks.every((t) => t.why), kind);
  }
  const tb = await buildSegment('throwback', profile, lookup, {rnd: () => 0});
  assert.equal(tb.year, 2019);
  assert.match(tb.tracks[0].why, /2019/);
  const deep = await buildSegment('deepcuts', profile, lookup, {rnd: () => 0});
  assert.ok(deep.tracks.every((t) => Number(t.title.split(' ')[1]) >= 8), 'deep cuts skip the top 8 hits');
  const disc = await buildSegment('discover', profile, lookup, {rnd: () => 0});
  assert.ok(disc.tracks.every((t) => t.artist.startsWith('New Band')), 'discoveries are artists you don’t know');
});

test('a session never repeats a song and always has something to play', async () => {
  const avoid = new Set(), plan = segmentPlan(profile);
  for (let i = 0; i < 6; i++) {
    const seg = await nextSegment(profile, lookup, {plan, index: i, avoid});
    for (const t of seg.tracks) { assert.ok(!avoid.has(trackKey(t))); avoid.add(trackKey(t)); }
  }
  const empty = tasteProfile({now});
  const dead = {...lookup, artistId: async () => null, resolve: async () => null};
  const seg = await nextSegment(empty, dead, {plan: segmentPlan(empty), avoid: new Set(), fallback: async () => [song(9, 'Pop Star', 'Hit')]});
  assert.equal(seg.tracks[0].title, 'Hit');
});

test('the DJ talks like itself, in its own language, with real facts', () => {
  assert.equal(HOSTS.length, 12);
  assert.ok(HOSTS.every((h) => /^[ab][fm]_[a-z]+$/.test(h.voice)), 'every host has a backup voice');
  assert.ok(HOSTS.every((h) => (['draco', 'theia', 'hyperion', 'janus'].includes(h.cloud)) === (h.accent !== 'American')), 'accents match the voices');
  assert.ok(HOSTS.every((h) => h.model === 2 && !['pandora', 'delia', 'juno', 'cora'].includes(h.cloud)), 'no breathy or older voices');
  assert.ok(['Milo', 'Ollie'].every((n) => HOSTS.some((h) => h.name === n)), 'Milo and Ollie stay');
  assert.equal(new Set(HOSTS.map((h) => h.cloud)).size, HOSTS.length, 'every host sounds different');
  assert.equal(validHost('nope'), 'daylight');
  assert.equal(hostLang('london'), 'en');
  const seg = {kind: 'throwback', year: 2019, tracks: [{artist: 'Moose Blood', title: 'Honey'}]};
  assert.match(segmentIntro(seg, 'london', {rnd: () => 0}), /2019/);
  assert.match(line('welcome', 'dublin', {}, {rnd: () => 0, hour: 9}), /Harper/);
  const disc = {kind: 'discover', subject: 'Belmont', tracks: [{artist: 'New Band', title: 'Song'}]};
  const intro = segmentIntro(disc, 'afterhours', {facts: {plays: 40, firstYear: 2020}, rnd: () => 0});
  assert.match(intro, /New Band|Belmont/);
  assert.doesNotMatch(intro, /\{|undefined/);
});

test('ideas come from what you actually play', () => {
  const ideas = promptIdeas(profile, {hour: 21});
  assert.ok(ideas.includes('More like Belmont'));
  assert.ok(ideas.includes('What I was playing in 2019'));
  assert.ok(promptIdeas(profile, {lang: 'es'}).some((x) => /Más como/.test(x)));
});

test('the DJ says song names like a person would', async () => {
  const {sayable} = await import('../js/dj-script.js');
  assert.equal(sayable('Island in the Sun (feat. Cory Castro of Free Throw)'), 'Island in the Sun');
  assert.equal(sayable('Here Comes the Sun - Remastered 2009'), 'Here Comes the Sun');
  assert.equal(sayable('clarity in kerosene (one take)'), 'clarity in kerosene');
  assert.equal(sayable('731'), '731');
});

test('the voice reads titles and symbols like a person', async () => {
  const {forVoice} = await import('../js/dj-script.js');
  assert.equal(forVoice('Here’s PILLOWTALK, from ZAYN.'), "Here's Pillowtalk, from Zayn.");
  assert.equal(forVoice('Spot+ & BTS'), 'Spot Plus and BTS');
});

test('every DJ host has an on-device voice from Phonon’s English catalog', async () => {
  const {HOSTS} = await import('../js/dj-hosts.js');
  const english = ['Zoey','Juniper','Everly','Harper','Hadley','Delia','Easton','Micah','Trevor','Russell','Preston','Miles','Maeve','Freya','Pippa','Elodie-Rose','Imogen','Lottie','Alfie','Hugh','Edwin','Spencer','Toby','Teddy','Bryony'];
  for (const h of HOSTS) assert.ok(english.includes(h.device), `${h.name}: ${h.device}`);
  const names = HOSTS.map(h => h.name);
  assert.ok(names.includes('Milo') && names.includes('Ollie'));
});

test('on-device lines come out as level 16-bit WAV with no click at the start', async () => {
  const {wav} = await import('../js/device-voice.js');
  const n = 24000, s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = Math.sin(i / 10) * 0.05;
  const b = wav(s, 24000), v = new DataView(await b.arrayBuffer());
  assert.equal(b.type, 'audio/wav');
  assert.equal(v.getInt16(44, true), 0);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(v.getInt16(44 + i * 2, true)));
  assert.ok(peak > 0.05 * 32767 * 2 && peak < 32767);
});
