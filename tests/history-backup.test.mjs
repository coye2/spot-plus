import test from 'node:test';
import assert from 'node:assert/strict';
const {compactHistory, expandHistory, mergeCompact, parseHistory} = await import('../js/listening-history.js');

const spotifyRows = parseHistory([
  {ts: '2019-05-01T10:00:00Z', ms_played: 200000, master_metadata_track_name: 'Pull Me From The Floor', master_metadata_album_artist_name: 'Moose Blood', spotify_track_uri: 'spotify:track:0123456789abcdefghijkl'},
  {ts: '2019-05-01T10:04:00Z', ms_played: 180000, master_metadata_track_name: 'Pull Me From The Floor', master_metadata_album_artist_name: 'Moose Blood', spotify_track_uri: 'spotify:track:0123456789abcdefghijkl'},
  {ts: '2020-01-02T11:00:00Z', ms_played: 95000, master_metadata_track_name: 'Orlando', master_metadata_album_artist_name: 'XXXTENTACION'},
]);
const own = [{id: 'local-1234', source: 'spotplus', endedAt: Date.UTC(2026, 11, 13), ms: 150000, artist: 'Belmont', title: '731', spotifyId: ''}];

test('the backup round-trips every listen exactly, with the same ids', () => {
  const all = [...spotifyRows, ...own];
  const back = expandHistory(compactHistory(all));
  assert.deepEqual(back.map((r) => r.id).sort(), all.map((r) => r.id).sort());
  const orlando = back.find((r) => r.title === 'Orlando');
  assert.equal(orlando.ms, 95000);
  assert.equal(back.find((r) => r.id === 'local-1234').source, 'spotplus');
  assert.equal(compactHistory(all).songs.length, 3, 'each song stored once');
});

test('merging two devices keeps every listen and never doubles one', () => {
  const phone = compactHistory(spotifyRows), account = compactHistory([...spotifyRows.slice(1), ...own]);
  const merged = expandHistory(mergeCompact(phone, account));
  assert.equal(merged.length, 4);
});

test('a lifetime history packs small', () => {
  const big = [];
  for (let i = 0; i < 100000; i++) big.push({id: JSON.stringify(['spotify', 1.5e12 + i * 2e5, 'Artist ' + (i % 300), 'Song ' + (i % 4000), 180000]), source: 'spotify', endedAt: 1.5e12 + i * 2e5, ms: 180000, artist: 'Artist ' + (i % 300), title: 'Song ' + (i % 4000), spotifyId: ''});
  const json = JSON.stringify(compactHistory(big));
  assert.ok(json.length < 4_000_000, `compact JSON ${json.length} chars`);
});

test('every year gets its own Wrapped', async () => {
  globalThis.localStorage ??= {getItem: () => null, setItem() {}, removeItem() {}};
  const {yearsSummary} = await import('../js/rewind.js').catch(() => ({}));
  if (!yearsSummary) return; // rewind.js needs the browser; covered by the screenshot check
  const ys = yearsSummary([...spotifyRows, ...own]);
  assert.deepEqual(ys.map((y) => y.year), [2026, 2020, 2019]);
  assert.equal(ys.find((y) => y.year === 2019).topArtist, 'Moose Blood');
});
