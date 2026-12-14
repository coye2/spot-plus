import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rankAudioMatches,
  chooseAudioFormat,
  raceAudioSources,
  buildMatchQueries,
  creditedSearch,
  isLiveOrEdit,
  normalizeStylized,
} from '../js/audio-selection.js';

const track = { title: 'Blinding Lights', artist: 'The Weeknd', duration: 200 };

test('matching rejects covers, alternate editions, wrong artists and wrong lengths', () => {
  const item = { title: 'The Weeknd - Blinding Lights (Official Audio)', channel: 'The Weeknd', duration: 200 };
  const matches = rankAudioMatches([
    item,
    { ...item, channel: 'Other', title: 'Blinding Lights' },
    { ...item, title: item.title + ' live' },
    { ...item, title: item.title + ' cover' },
    { ...item, duration: 99 },
  ], track);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].title, item.title);
  assert.equal(rankAudioMatches([{ title: 'ETA full album', channel: 'NewJeans', duration: 151 }], { title: 'ETA', artist: 'NewJeans', duration: 151 }).length, 0);
});

test('requested editions are preserved and artist aliases match', () => {
  assert.equal(rankAudioMatches([{ title: 'Machine Gun Kelly - roll the windows up', channel: 'Machine Gun Kelly - Topic', duration: 180 }], { title: 'roll the windows up', artist: 'mgk', duration: 180 }).length, 1);
  assert.equal(rankAudioMatches([{ title: 'Song (Remix)', channel: 'Artist', duration: 200 }], { title: 'Song (Remix)', artist: 'Artist', duration: 200 }).length, 1);
});

test('Kesha Rainbow album & stylized artist names match official studio audio cleanly', () => {
  assert.equal(normalizeStylized('Ke$ha'), 'Kesha');
  assert.equal(normalizeStylized('P!nk'), 'Pink');
  assert.equal(normalizeStylized('A$AP Rocky'), 'AsAP Rocky'.replace('sAP', 'sAP'));
  assert.equal(normalizeStylized('Ty Dolla $ign'), 'Ty Dolla sign');

  // Single-word "(Audio)" uploads on official channel must match, while "Boots & Boys" and live acoustic must NOT.
  const boots = rankAudioMatches([
    { id: 'good', title: 'Kesha - Boots (Audio)', channel: 'kesha', duration: 186 },
    { id: 'other', title: 'Kesha - Boots & Boys (Audio)', channel: 'kesha', duration: 178 },
    { id: 'live', title: 'Kesha - Boots [Acoustic] [Live 4K] (Newport, Kentucky - August 29, 2021)', channel: 'Fan', duration: 184 },
  ], { title: 'Boots', searchTitle: 'Boots', artist: 'Ke$ha', duration: 184 });
  assert.deepEqual(boots.map((x) => x.id), ['good']);

  // Featured artist + "keshamusic" channel + single-word title
  const woman = rankAudioMatches([
    { id: 'studio', title: 'Kesha - Woman (Audio) ft. The Dap-Kings Horns', channel: 'keshamusic', duration: 198 },
    { id: 'clean', title: 'Kesha - Woman (Clean Version)', channel: 'Fan', duration: 196 },
  ], { title: 'Woman (feat. The Dap-Kings Horns)', searchTitle: 'Woman', artist: 'Ke$ha', duration: 196 });
  assert.deepEqual(woman.map((x) => x.id), ['studio']);

  // Other stylized artists (P!nk, A$AP Rocky, Ty Dolla $ign, MØ, H.E.R.)
  assert.equal(rankAudioMatches([{ id: '1', title: 'Pink - So What (Official Audio)', channel: 'Pink - Topic', duration: 215 }], { title: 'So What', artist: 'P!nk', duration: 215 }).length, 1);
  assert.equal(rankAudioMatches([{ id: '2', title: 'ASAP Rocky - Praise The Lord (Audio)', channel: 'ASAP Rocky', duration: 205 }], { title: 'Praise The Lord', artist: 'A$AP Rocky', duration: 205 }).length, 1);
  assert.equal(rankAudioMatches([{ id: '3', title: 'MO - Final Song (Official Audio)', channel: 'MO - Topic', duration: 235 }], { title: 'Final Song', artist: 'MØ', duration: 235 }).length, 1);
  assert.equal(rankAudioMatches([{ id: '4', title: 'HER - Focus (Official Audio)', channel: 'H.E.R. - Topic', duration: 200 }], { title: 'Focus', artist: 'H.E.R.', duration: 200 }).length, 1);
});

test('strictly rejects live performances, concert sessions, and all unauthorized edits', () => {
  const t = { title: 'Rainbow', artist: 'Ke$ha', duration: 218 };
  const bad = [
    { id: 'tiny', title: 'Kesha - Rainbow | Tiny Desk Concert', channel: 'NPR Music', duration: 218 },
    { id: 'colors', title: 'Kesha - Rainbow', channel: 'A COLORS SHOW', duration: 218 },
    { id: 'bbc', title: 'Kesha - Rainbow (BBC Radio 1 Live Lounge)', channel: 'BBC Radio 1', duration: 218 },
    { id: 'fallon', title: 'Kesha: Rainbow', channel: 'The Tonight Show Starring Jimmy Fallon', duration: 218 },
    { id: 'venue', title: 'Kesha - Rainbow @ Madison Square Garden', channel: 'ConcertVid', duration: 218 },
    { id: 'vevo-live', title: 'Kesha - Rainbow (Vevo DSCVR)', channel: 'Vevo', duration: 218 },
    { id: 'tiktok-edit', title: 'Kesha - Rainbow (TikTok Edit)', channel: 'Edits', duration: 218 },
    { id: 'radio-edit', title: 'Kesha - Rainbow (Radio Edit)', channel: 'kesha', duration: 218 },
    { id: 'clean-edit', title: 'Kesha - Rainbow (Clean Version)', channel: 'Sub', duration: 218 },
    { id: 'censored', title: 'Kesha - Rainbow (Censored)', channel: 'Sub', duration: 218 },
    { id: 'sped', title: 'Kesha - Rainbow (Sped Up)', channel: 'Night', duration: 218 },
    { id: 'slowed', title: 'Kesha - Rainbow (Slowed + Reverb)', channel: 'Vibes', duration: 218 },
    { id: '8d', title: 'Kesha - Rainbow (8D Audio)', channel: '8D', duration: 218 },
    { id: 'fanmade', title: 'Kesha - Rainbow (Fan Made Edit)', channel: 'Fan', duration: 218 },
    { id: 'acoustic', title: 'Kesha - Rainbow (Stripped)', channel: 'kesha', duration: 218 },
  ];
  for (const item of bad) {
    assert.equal(isLiveOrEdit(item, t), true, `expected rejection for: ${item.title} (${item.channel})`);
  }
  const studio = { id: 'studio', title: 'Kesha - Rainbow (Official Audio)', channel: 'Kesha - Topic', duration: 218 };
  const ranked = rankAudioMatches([...bad, studio], t);
  assert.deepEqual(ranked.map((x) => x.id), ['studio']);
});

test('official Topic and studio audio rank ahead of music videos and fan lyric uploads', () => {
  const t = { title: 'Praying', artist: 'Ke$ha', duration: 230 };
  const ranked = rankAudioMatches([
    { id: 'mv', title: 'Kesha - Praying (Official Video)', channel: 'kesha', duration: 235 },
    { id: 'fan', title: 'Kesha - Praying (Lyrics)', channel: 'Lyric Hub', duration: 230 },
    { id: 'topic', title: 'Praying', channel: 'Kesha - Topic', duration: 230 },
    { id: 'audio', title: 'Kesha - Praying (Official Audio)', channel: 'kesha', duration: 231 },
  ], t);
  assert.equal(ranked[0].id, 'topic');
  assert.equal(ranked[1].id, 'audio');
});

test('buildMatchQueries normalizes stylized names and provides clean official-audio fallback', () => {
  const qs = buildMatchQueries({
    title: "Let 'Em Talk (feat. Eagles of Death Metal)",
    searchTitle: "Let 'Em Talk",
    artist: 'Ke$ha',
  });
  assert.equal(qs[0], "Kesha Let 'Em Talk");
  assert.equal(qs[1], "Kesha Let 'Em Talk official audio");
  assert.ok(qs.length >= 2);
});

test('quality compares compatible codecs instead of blindly preferring Opus', () => {
  const list = [{ url: 'https://a/1', mime: 'audio/webm', codec: 'opus', bitrate: 64000 }, { url: 'https://a/2', mime: 'audio/mp4', bitrate: 256000 }, { url: 'https://a/4', mime: 'audio/mp4', bitrate: 128000 }, { url: 'https://a/3', mime: 'video/mp4', bitrate: 999000 }];
  assert.equal(chooseAudioFormat(list).bitrate, 256000);
  assert.equal(chooseAudioFormat(list, { quality: 'low' }).bitrate, 64000);
  assert.equal(chooseAudioFormat(list, { quality: 'standard' }).bitrate, 128000);
  assert.equal(chooseAudioFormat(list, { canPlay: (m) => !m.includes('webm') }).bitrate, 256000);
});

test('provider pool expands past dead servers with bounded concurrency', async () => {
  let active = 0, max = 0, attempts = 0;
  const winner = await raceAudioSources([1, 2, 3, 4, 5, 6], async (n) => {
    active++; max = Math.max(max, active); attempts++;
    await new Promise((r) => setTimeout(r, 2));
    active--;
    if (n < 6) throw new Error('offline');
    return { bitrate: 128000, n };
  }, { concurrency: 2 });
  assert.equal(winner.n, 6);
  assert.equal(max, 2);
  assert.equal(attempts, 6);
});

test('low bitrate does not beat a shortly arriving quality source; cancellation terminates the race', async () => {
  const result = await raceAudioSources([1, 2], async (n) => {
    if (n === 2) await new Promise((r) => setTimeout(r, 10));
    return { bitrate: n === 1 ? 48000 : 160000 };
  }, { qualityWait: 50 });
  assert.equal(result.bitrate, 160000);
  const controller = new AbortController();
  const promise = raceAudioSources([1], () => new Promise(() => {}), { signal: controller.signal });
  controller.abort();
  await assert.rejects(promise, { name: 'AbortError' });
});

test('niche songs get wider fallback searches (lyric videos, "Song Artist", album)', () => {
  const qs = buildMatchQueries({title: 'Ex-Girlfriend', artist: 'Esham', album: 'Repentance'});
  assert.equal(qs[0], 'Esham Ex-Girlfriend');
  assert.ok(qs.includes('Ex-Girlfriend Esham'));
  assert.ok(qs.includes('Esham Ex-Girlfriend lyrics'));
  assert.ok(qs.includes('Esham Repentance Ex-Girlfriend'));
  const ex = buildMatchQueries({title: 'Sex Trip (Explicit)', artist: 'Jay Park'});
  assert.equal(ex[0], 'Jay Park Sex Trip', 'the explicit tag is dropped from the main search');
  assert.ok(new Set(ex).size === ex.length, 'no repeated searches');
});

test('a label credit still finds the song uploaded under the other artists', () => {
  const church = { title: 'Church', artist: 'Promoting Sounds', duration: 145 };
  const items = [
    { id: 'bells', title: 'Church Bells Ringing 8 hours', channel: 'Cozy Cup Music', duration: 28808 },
    { id: 'hill', title: 'Church-Hill - NeverHeardOfYou', channel: 'Zero', duration: 148 },
    { id: 'other', title: 'Promoting Sounds & DEPTH - Gorgeous', channel: 'Promoting Sounds', duration: 137 },
    { id: 'official', title: 'Promoting Sounds & Tommy Ice - Church (ft. guardin)', channel: 'Promoting Sounds', duration: 148 },
    { id: 'reupload', title: 'Tommy Ice - Church (ft. guardin)', channel: 'Blackpearl Records', duration: 148 },
    { id: 'catalog', title: 'Church', channel: 'Tommy Ice, Promoting Sounds, guardin', duration: 148 },
  ];
  const stored = rankAudioMatches(items, church).map((x) => x.id);
  assert.ok(stored.includes('official'));
  assert.ok(stored.includes('catalog'), 'the label counts when it is not the first credit');
  assert.equal(stored.includes('bells'), false);
  assert.equal(stored.includes('hill'), false);
  assert.equal(stored.includes('other'), false);
  assert.equal(stored.includes('reupload'), false);
  const withCredits = rankAudioMatches(items, { ...church, artist: 'Promoting Sounds, Tommy Ice, guardin' });
  assert.equal(withCredits[0].id, 'official');
  assert.ok(withCredits.some((x) => x.id === 'reupload'));
  assert.equal(creditedSearch(church, ['Promoting Sounds', 'Tommy Ice', 'guardin']), 'Promoting Sounds Tommy Ice Church');
  assert.equal(creditedSearch(church, ['Promoting Sounds']), '');
});
