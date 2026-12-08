import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanLyricTitle, primaryArtist, rowMatches, findLyrics} from '../js/lyrics-lookup.js';

test('titles lose version and video tags but keep real words', () => {
  assert.equal(cleanLyricTitle('Dreams - 2004 Remaster'), 'Dreams');
  assert.equal(cleanLyricTitle('Get Lucky (feat. Pharrell Williams) - Radio Edit'), 'Get Lucky');
  assert.equal(cleanLyricTitle('Stone (Official Audio)'), 'Stone');
  assert.equal(cleanLyricTitle('Feathered Indians [Official Video]'), 'Feathered Indians');
  assert.equal(cleanLyricTitle('Hips Don’t Lie (Live Session)'), 'Hips Don’t Lie (Live Session)');
  assert.equal(cleanLyricTitle('Something in the Orange - Z&E\'s Version'), 'Something in the Orange - Z&E\'s Version');
});

test('primary artist drops features and YouTube Topic', () => {
  assert.equal(primaryArtist('Daft Punk, Pharrell Williams'), 'Daft Punk');
  assert.equal(primaryArtist('guardin - Topic'), 'guardin');
  assert.equal(primaryArtist('Simon & Garfunkel'), 'Simon');
});

test('search rows must be the same song', () => {
  const t = {title: 'I Miss You', artist: 'Alastorm', duration: 200};
  assert.equal(rowMatches({trackName: 'I Miss You', artistName: 'blink-182', duration: 227}, t), false);
  assert.equal(rowMatches({trackName: 'I Miss You', artistName: 'Alastorm', duration: 230}, t), false);
  assert.equal(rowMatches({trackName: 'I Miss You', artistName: 'Alastorm', duration: 203}, t), true);
  assert.equal(rowMatches({trackName: 'alastorm - I Miss You (Official Video)', artistName: 'someone', duration: 201}, t), true);
});

test('falls back past a miss to a verified search hit and prefers synced', async () => {
  const urls = [];
  const get = async (u) => {
    urls.push(u);
    if (u.includes('/get')) return null;
    if (u.includes('/search')) return [
      {trackName: 'Get Lucky', artistName: 'Someone Else', duration: 248, syncedLyrics: '[00:01.00]x'},
      {trackName: 'Get Lucky', artistName: 'Daft Punk', duration: 249, plainLyrics: 'p'},
      {trackName: 'Get Lucky', artistName: 'Daft Punk', duration: 247, syncedLyrics: '[00:01.00]y'},
    ];
  };
  const {result} = await findLyrics({title: 'Get Lucky (feat. Pharrell Williams) - Radio Edit', artist: 'Daft Punk, Pharrell Williams', duration: 248}, get, 'L');
  assert.equal(result.syncedLyrics, '[00:01.00]y');
  assert.ok(urls.some((u) => u.includes('track_name=Get+Lucky') && u.includes('artist_name=Daft+Punk')));
});

test('offline is reported as unreachable so it is not cached', async () => {
  const {result, reachable} = await findLyrics({title: 'X', artist: 'Y', duration: 100}, async () => { throw new Error('offline'); }, 'L');
  assert.equal(result, null);
  assert.equal(reachable, false);
});
