import test from 'node:test';
import assert from 'node:assert/strict';
const cm = await import('../js/song-comments.js');
const {signEvent} = await import('../js/jam-mesh.js');
const {bytesToHex} = await import('../js/vendor/nostr-sign.js');
const key = () => crypto.getRandomValues(new Uint8Array(32));

test('one song, one comment thread, whatever the source calls it', () => {
  const a = cm.songKey({title: 'Pull Me From The Floor', artist: 'Moose Blood'});
  assert.equal(a, cm.songKey({title: 'Pull Me From the Floor (Remastered)', artist: 'Moose Blood, Someone'}));
  assert.equal(cm.songKey({title: 'Orlando', artist: 'XXXTENTACION'}), cm.songKey({title: 'Orlando feat. Someone', artist: 'xxxtentacion'}));
  assert.notEqual(a, cm.songKey({title: 'Orlando', artist: 'XXXTENTACION'}));
  assert.equal(cm.songKey({title: ''}), '');
});

test('filter masks strong words and spots slurs written around the filter', () => {
  assert.equal(cm.maskWords('this is fucking great'), 'this is f•••••• great');
  assert.equal(cm.maskWords('sh1t happens'), 's••• happens');
  assert.equal(cm.maskWords('classic song'), 'classic song');
  assert.equal(cm.hasSlur('you r3tard'), true);
  assert.equal(cm.hasSlur('great harmonies'), false);
});

function comment(secret, extra = [], content = 'nice', k = cm.songKey({title: 'A', artist: 'B'})) {
  return signEvent(secret, {kind: 1111, content, tags: [['i', k], ['t', cm.TAG], ['spotplus-name', 'Sam'], ...extra]});
}

test('a comment reads back, and media must be a known host carrying its own hash', () => {
  const s = key(), x = 'a'.repeat(64);
  const ok = cm.readComment(comment(s, [['imeta', `url https://blossom.primal.net/${x}.jpg`, 'm image/jpeg', `x ${x}`, 'dim 800x600']]));
  assert.equal(ok.media.urls[0], `https://blossom.primal.net/${x}.jpg`);
  assert.equal(ok.media.w, 800);
  const evil = cm.readComment(comment(s, [['imeta', `url https://tracker.example/${x}.jpg`, 'm image/jpeg', `x ${x}`]]));
  assert.equal(evil.media, null, 'unknown host is dropped');
  const wrong = cm.readComment(comment(s, [['imeta', `url https://blossom.primal.net/${'b'.repeat(64)}.jpg`, 'm image/jpeg', `x ${x}`]]));
  assert.equal(wrong.media, null, 'hash must match the file');
  const svg = cm.readComment(comment(s, [['imeta', `url https://blossom.primal.net/${x}.svg`, 'm image/svg+xml', `x ${x}`]]));
  assert.equal(svg.media, null, 'only photos and GIFs');
  assert.equal(cm.readComment(signEvent(s, {kind: 1111, content: 'x', tags: [['i', 'k']]})), null, 'not a Spot+ comment');
});

test('only the author can remove a comment; reports from 3 people hide it', () => {
  const a = key(), b = key();
  const c = cm.readComment(comment(a));
  const state = {comments: [c], likes: new Map(), reports: new Map(), gone: new Set()};
  cm.absorb(state, signEvent(b, {kind: 5, content: '', tags: [['e', c.id]]}));
  assert.equal(state.gone.has(c.id), false, 'someone else cannot remove it');
  for (let i = 0; i < 2; i++) cm.absorb(state, signEvent(key(), {kind: 1984, content: '', tags: [['e', c.id, 'spam']]}));
  assert.equal(cm.visible(state).length, 1);
  cm.absorb(state, signEvent(key(), {kind: 1984, content: '', tags: [['e', c.id, 'spam']]}));
  assert.equal(cm.visible(state).length, 0, 'hidden after 3 reports');
  cm.absorb(state, signEvent(a, {kind: 5, content: '', tags: [['e', c.id]]}));
  assert.equal(state.gone.has(c.id), true);
  cm.absorb(state, signEvent(b, {kind: 7, content: '❤️', tags: [['e', c.id]]}));
  assert.equal(state.likes.get(c.id).size, 1);
});

test('filters change the photo', () => {
  const px = new Uint8ClampedArray([200, 100, 50, 255]);
  const ctx = {getImageData: () => ({data: px}), putImageData() {}};
  cm.applyFilter(ctx, 1, 1, cm.FILTERS.find((f) => f.id === 'mono').m);
  assert.ok(Math.abs(px[0] - px[1]) < 2 && Math.abs(px[1] - px[2]) < 2, 'mono is grey');
});
