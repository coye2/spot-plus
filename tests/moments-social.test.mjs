import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage ??= {getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }};
const social = await import('../js/moments-social.js');

test('posts round-trip: signed, tagged, with fallbacks and the song', () => {
  const id = social.identity();
  const ev = social.buildPost({secret: id.secret, video: {hash: 'a'.repeat(64), urls: ['https://h1/x.mp4', 'https://h2/x.mp4']}, thumb: {urls: ['https://h1/t.jpg']}, caption: 'hi', track: {id: 1, title: 'Stone', artist: 'Whiskey Myers'}, length: 30, name: 'Lee'});
  assert.equal(ev.kind, 22);
  assert.ok(social.verify(ev));
  const p = social.readPost(ev);
  assert.equal(p.url, 'https://h1/x.mp4'); assert.deepEqual(p.fallbacks, ['https://h2/x.mp4']);
  assert.equal(p.image, 'https://h1/t.jpg'); assert.equal(p.song.title, 'Stone'); assert.equal(p.name, 'Lee'); assert.equal(p.length, 30);
  assert.equal(social.verify({...ev, content: 'tampered'}), false);
});

test('the feed ignores posts that are not Spot+ Moments or not https', () => {
  const id = social.identity();
  const other = social.buildPost({secret: id.secret, video: {hash: 'b'.repeat(64), urls: ['https://h/x.mp4']}});
  assert.ok(social.readPost(other));
  assert.equal(social.readPost({...other, tags: other.tags.filter((t) => t[1] !== social.TAG)}), null);
  assert.equal(social.readPost({...other, tags: other.tags.map((t) => t[0] === 'imeta' ? ['imeta', 'url javascript:alert(1)'] : t)}), null);
});

test('posting key stays the same on this device', () => {
  assert.equal(social.identity().pubkey, social.identity().pubkey);
});
