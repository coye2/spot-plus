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

// Niche artists (Belmont, 2026-12-11): real search results for three songs that picked the wrong upload.
test('Belmont: a fan concert video without the word "live" is not the song', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [
    {id: 'aaaaaaaaaaa', title: 'Belmont - Hollowed Out - Buffalo, NY - 06/09/2023', channel: 'Buffalo Shows', duration: 179},
    {id: 'bbbbbbbbbbb', title: 'Belmont - Hollowed Out (Official Music Video)', channel: 'Mutant League Records', duration: 186},
    {id: 'ccccccccccc', title: 'Belmont "Hollowed Out" (Acoustic)', channel: 'Pure Noise Records', duration: 199},
    {id: 'ddddddddddd', title: 'Belmont - Write Me Off (Live in Orlando, FL 6-2-23)', channel: 'IFM RAW', duration: 204},
  ];
  const r = rankAudioMatches(items, {title: 'Hollowed Out', artist: 'Belmont', duration: 180});
  assert.ok(!r.some((x) => x.id === 'aaaaaaaaaaa'), 'concert video left out');
  assert.equal(r[0].id, 'bbbbbbbbbbb');
});
test('Belmont: the label’s official upload beats a subtitled fan copy', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [
    {id: 'aaaaaaaaaaa', title: 'Belmont - All Bite (Sub. Español)', channel: 'A Kid Lost In His Twenties', duration: 187},
    {id: 'bbbbbbbbbbb', title: 'Belmont "All Bite"', channel: 'Pure Noise Records', duration: 188},
    {id: 'ccccccccccc', title: 'Belmont - All Bite (Live @ Warehouse Live, Houston)', channel: 'Regularwill92', duration: 195},
  ];
  assert.equal(rankAudioMatches(items, {title: 'All Bite', artist: 'Belmont', duration: 187})[0].id, 'bbbbbbbbbbb');
});
test('the Topic channel’s studio track beats its own live version', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [
    {id: 'aaaaaaaaaaa', title: 'Overstepping (Live)', channel: 'Belmont - Topic', duration: 241},
    {id: 'bbbbbbbbbbb', title: 'Overstepping', channel: 'Belmont - Topic', duration: 244},
    {id: 'ccccccccccc', title: 'Belmont - Overstepping', channel: 'BelmontVEVO', duration: 251},
  ];
  const r = rankAudioMatches(items, {title: 'Overstepping', artist: 'Belmont', duration: 243});
  assert.equal(r[0].id, 'bbbbbbbbbbb');
  assert.ok(!r.some((x) => x.id === 'aaaaaaaaaaa'));
});
test('a song that is itself a live recording still finds its live upload', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [{id: 'aaaaaaaaaaa', title: 'Hollowed Out (Live)', channel: 'Belmont - Topic', duration: 188}];
  assert.equal(rankAudioMatches(items, {title: 'Hollowed Out (Live)', artist: 'Belmont', duration: 188, album: 'Live from Rax Trax, Chicago'})[0]?.id, 'aaaaaaaaaaa');
});
test('Belmont "Bowser\'s Castle": a city in brackets on a fan upload is not the song; clean uploads still win', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [
    {id: 'aaaaaaaaaaa', title: "Belmont - Bowser's Castle (Des Moines)", channel: 'howdy', duration: 182},
    {id: 'bbbbbbbbbbb', title: "Belmont - Bowser's Castle", channel: 'M D', duration: 172},
    {id: 'ccccccccccc', title: 'Belmont "Bowser\'s Castle" Instrumental', channel: 'Pure Noise Records', duration: 178},
    {id: 'ddddddddddd', title: "Belmont - Bowser's Castle (Karaoke)", channel: 'Oculus Karaoke', duration: 180},
  ];
  assert.equal(rankAudioMatches(items, {title: "Bowser's Castle", artist: 'Belmont', duration: 177})[0].id, 'bbbbbbbbbbb');
});
test('harmless brackets and brackets in the song’s own title are fine', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  for (const [title, own] of [['Belmont - Overstepping (Official Audio)', 'Overstepping'], ['Belmont - Overstepping (feat. Somebody)', 'Overstepping'], ['Belmont - Overstepping [HQ]', 'Overstepping'], ['Belmont - Overstepping (2018)', 'Overstepping'], ['Belmont - Stay (Interlude)', 'Stay (Interlude)']]) {
    const r = rankAudioMatches([{id: 'aaaaaaaaaaa', title, channel: 'Some Uploader', duration: 200}, {id: 'bbbbbbbbbbb', title: 'Belmont - ' + own + ' (Brooklyn)', channel: 'Other Uploader', duration: 200}], {title: own, artist: 'Belmont', duration: 200});
    assert.equal(r[0]?.id, 'aaaaaaaaaaa', title);
  }
});
test('an upload found by the song’s ISRC wins, even titled "(Live Video)"', async () => {
  const {rankAudioMatches} = await import('../js/audio-selection.js');
  const items = [
    {id: 'aaaaaaaaaaa', title: 'Movements - Nineteen', channel: 'none', duration: 227},
    {id: 'bbbbbbbbbbb', title: 'Movements - Nineteen (Live Video)', channel: 'Fearless Records', duration: 244},
    {id: 'ccccccccccc', title: 'Nineteen', channel: 'Movements: Official', duration: 242, isrc: true},
  ];
  assert.equal(rankAudioMatches(items, {title: 'Nineteen', artist: 'Movements', duration: 241})[0].id, 'ccccccccccc');
  // An ISRC hit of the wrong length (a different edit) gets no special treatment.
  const far = rankAudioMatches([{...items[2], duration: 300}, items[0]], {title: 'Nineteen', artist: 'Movements', duration: 241});
  assert.notEqual(far[0]?.score, 1000);
});
