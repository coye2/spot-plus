import test from 'node:test';
import assert from 'node:assert/strict';
import {rankAudioMatches, altMixOrVersion} from '../js/audio-selection.js';
const pick = (items, track) => rankAudioMatches(items, track)[0]?.id || null;
test('a different mix of the song loses to the studio recording (Nirvana, real results 2026-12-07)', () => {
  const items = [
    {id: 'devonshire1', title: 'Smells Like Teen Spirit (Devonshire Mix)', channel: 'Nirvana', duration: 303, verified: true},
    {id: 'studio00001', title: 'Nirvana - Smells Like Teen Spirit (Audio)', channel: 'Nossa Música Nossa Vida', duration: 302},
    {id: 'emptyarena1', title: 'smells like teen spirit - nirvana (empty arena)', channel: 'pixie audio', duration: 302},
  ];
  assert.equal(pick(items, {title: 'Smells Like Teen Spirit', artist: 'Nirvana', duration: 301}), 'studio00001');
});
test('"Radio Edit" in the request matches the normal upload of the same length (Daft Punk)', () => {
  const items = [{id: 'getlucky001', title: 'Daft Punk - Get Lucky (Official Audio) ft. Pharrell Williams, Nile Rodgers', channel: 'Daft Punk', duration: 249}];
  assert.equal(pick(items, {title: 'Get Lucky (Radio Edit - feat. Pharrell Williams and Nile Rodgers)', artist: 'Daft Punk', duration: 248}), 'getlucky001');
});
test('a video 9 s longer (intro) loses to the exact-length audio (Kesha)', () => {
  const items = [
    {id: 'kesha-video', title: 'Tik Tok', channel: 'kesha', duration: 209, verified: true},
    {id: 'kesha-audio', title: 'Kesha  - Tik Tok  HQ (Audio)', channel: 'MusickLife', duration: 200},
  ];
  assert.equal(pick(items, {title: 'TiK ToK', artist: 'Ke$ha', duration: 200}), 'kesha-audio');
});
test('the artist’s own plain upload of the same length beats a fan "Official Audio"', () => {
  const items = [
    {id: 'fanofficial', title: 'Artist - Song (Official Audio)', channel: 'Some Fan Channel', duration: 200},
    {id: 'arttrack001', title: 'Song', channel: 'Artist', duration: 200},
  ];
  assert.equal(pick(items, {title: 'Song', artist: 'Artist', duration: 200}), 'arttrack001');
});
test('requested versions and remasters are kept; other versions are not', () => {
  assert.equal(altMixOrVersion('Something in the Orange (Z&E\'s Version)', 'Something in the Orange (Z&E\'s Version)'), false);
  assert.equal(altMixOrVersion('Fast Car (2023 Remastered)', 'Fast Car'), false);
  assert.equal(altMixOrVersion('Strobe (Original Mix)', 'Strobe'), false);
  assert.equal(altMixOrVersion('Take Me to Church (Choir Version)', 'Take Me to Church'), true);
  assert.equal(altMixOrVersion('Song - Mono Mix', 'Song'), true);
});
