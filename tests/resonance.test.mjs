import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAudioCaps, planJourney, playlistHealth, timeCapsule, capsuleYears,
  saveNote, noteFor, buildDoctorReport, normalizeHomeLayout, toggleHomeModule,
  moveHomeModule, listeningProfile, duplicateQueueIndexes, readAb, writeAbSlot,
} from '../js/resonance.js';
import { DSP_DEFAULTS, normalizeDSP, plannedHeadroom, setPairGain, pairGains } from '../js/dsp.js';

const memory = () => {
  const bag = new Map();
  return { getItem: (k) => (bag.has(k) ? bag.get(k) : null), setItem: (k, v) => bag.set(k, String(v)) };
};

test('audio capability detection does not invent support', () => {
  const caps = detectAudioCaps({});
  assert.equal(caps.mediaElement, false);
  assert.equal(caps.webAudio, false);
  assert.equal(caps.webCodecs, false);
  assert.equal(caps.formats.flac, 'unknown');
});

test('journey uses play counts and stays inside the time budget', () => {
  const tracks = [
    { id: '1', title: 'Often', artist: 'A', duration: 200 },
    { id: '2', title: 'Rare', artist: 'B', duration: 200 },
    { id: '3', title: 'Often', artist: 'A', duration: 200 },
    { id: '4', title: 'New', artist: 'C', duration: 200 },
  ];
  const plays = { 1: { n: 9 }, 2: { n: 1 } };
  const familiar = planJourney({ tracks, plays, minutes: 6, familiarity: 1 });
  assert.equal(familiar.tracks[0].id, '1');
  assert.equal(familiar.tracks.some((t) => t.id === '3'), false);
  assert.ok(familiar.seconds <= 6 * 60 + 20);
  const fresh = planJourney({ tracks, plays, minutes: 30, familiarity: 0 });
  assert.equal(fresh.tracks[0].id, '4');
  const mixed = planJourney({ tracks, plays, minutes: 30, familiarity: 0.5 });
  assert.equal(mixed.tracks[0].id, '1');
  assert.equal(mixed.tracks[1].id, '4');
});

test('playlist check finds repeated titles and a queue marks the later copy', () => {
  const health = playlistHealth([
    { id: '1', title: 'Song', artist: 'Ada', duration: 100, explicit: true },
    { id: '2', title: 'Song', artist: 'Ada', duration: 0 },
    { id: '3', title: 'Other', artist: 'Bea', duration: 80 },
  ]);
  assert.equal(health.duplicates.length, 1);
  assert.equal(health.explicit, 1);
  assert.equal(health.missingDuration, 1);
  assert.equal(health.seconds, 180);
  const dups = duplicateQueueIndexes([
    { title: 'Song', artist: 'Ada' },
    { title: 'Other', artist: 'Bea' },
    { title: 'song', artist: 'ada' },
  ]);
  assert.deepEqual([...dups], [2]);
});

test('time capsule keeps one year and ignores short plays', () => {
  const records = [
    { artist: 'A', title: 'One', endedAt: Date.parse('2020-06-01T12:00:00Z'), ms: 60000 },
    { artist: 'A', title: 'One', endedAt: Date.parse('2020-07-01T12:00:00Z'), ms: 40000 },
    { artist: 'B', title: 'Two', endedAt: Date.parse('2021-06-01T12:00:00Z'), ms: 60000 },
    { artist: 'C', title: 'Skip', endedAt: Date.parse('2020-06-01T12:00:00Z'), ms: 1000 },
  ];
  const cap = timeCapsule(records, 2020);
  assert.equal(cap.entries, 2);
  assert.equal(cap.tracks.length, 1);
  assert.equal(cap.tracks[0].plays, 2);
  assert.deepEqual(capsuleYears(records, Date.parse('2026-01-01T00:00:00Z')), [2021, 2020]);
});

test('private notes drop tags and a doctor report drops account fields', () => {
  const storage = memory();
  assert.equal(saveNote('t1', '<b>hello</b>', storage), 'hello');
  assert.equal(noteFor('t1', storage), 'hello');
  assert.equal(saveNote('t1', '   ', storage), '');
  assert.equal(noteFor('t1', storage), '');
  const report = buildDoctorReport({
    version: '5.1.0',
    settings: { quality: 'high', spotifyClientId: 'secret-token', displayName: 'Coye', automix: '6' },
    dspState: { pureAudio: true, enabled: true, eqPreset: 'flat' },
  });
  const text = JSON.stringify(report);
  assert.equal(text.includes('secret-token'), false);
  assert.equal(text.includes('Coye'), false);
  assert.equal(report.playback.quality, 'high');
  assert.equal(report.playback.crossfadeSeconds, 6);
  assert.equal(report.sound.pureAudio, true);
});

test('home layout keeps one section and listening profiles are explicit', () => {
  const layout = normalizeHomeLayout({ order: ['trending', 'made'], hidden: [] });
  assert.equal(layout.order[0], 'trending');
  assert.equal(layout.order.includes('recent'), true);
  let hidden = layout;
  for (const id of layout.order) hidden = toggleHomeModule(hidden, id);
  assert.equal(hidden.hidden.length, layout.order.length - 1);
  const moved = moveHomeModule({ order: ['made', 'recent'], hidden: [] }, 'recent', -1);
  assert.equal(moved.order[0], 'recent');
  assert.equal(listeningProfile('pure').dsp.pureAudio, true);
  assert.equal(listeningProfile('night').preset, 'lateNight');
  assert.equal(listeningProfile('nope'), null);
});

test('A and B comparison stores the sound setup and a low-pass boost is not treated as gain', () => {
  const storage = memory();
  writeAbSlot('a', { ...DSP_DEFAULTS, enabled: true, preampDb: -2 }, storage);
  assert.equal(readAb(storage).a.preampDb, -2);
  assert.equal(readAb(storage).b, null);
  const bands = setPairGain(DSP_DEFAULTS.bands, 1, 4);
  assert.equal(bands[2].gain, 4);
  assert.equal(bands[3].gain, 4);
  assert.equal(pairGains(bands)[1], 4);
  const lowpass = normalizeDSP({
    ...DSP_DEFAULTS,
    enabled: true,
    eqEnabled: true,
    bands: DSP_DEFAULTS.bands.map((b, i) => (i === 4 ? { ...b, type: 'lowpass', gain: 12 } : b)),
  });
  assert.equal(lowpass.bands[4].type, 'lowpass');
  assert.equal(plannedHeadroom(lowpass).peakDb, 0);
});
