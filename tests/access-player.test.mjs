import test from 'node:test';
import assert from 'node:assert/strict';
import { browserMocks, settle } from './helpers.mjs';

test('every listener has full unlimited playback, skipping, seeking, and features with no daily cap', async () => {
  browserMocks();
  const { applyServerSnapshot, snapshot, isFeatureRestricted, allowRestricted } = await import('../js/access.js');
  const { utcDay } = await import('../js/access-policy.js');
  const player = await import('../js/player.js');
  const day = utcDay();
  // Even if a stale server payload reports 300+ actions and unlocked:false, playback stays 100% unlimited.
  applyServerSnapshot({ day, deviceUsed: 300, ipUsed: 300, unlocked: false, exempt: false }, { authoritative: true });
  assert.equal(snapshot().limited, false);
  assert.equal(snapshot().tier, 'full');
  for (const feature of ['skip', 'insta-play', 'insta-choose', 'seek', 'download', 'repeat', 'canvas', 'preload']) {
    assert.equal(isFeatureRestricted(feature), false);
    assert.equal(allowRestricted(feature), true);
  }
  const tracks = ['one', 'two', 'three'].map((id) => ({ id, title: id, artist: 'Unit', duration: 180, local: true }));
  assert.equal(player.playList(tracks, 0, { intent: 'insta-play' }), true);
  assert.equal(player.current().id, 'one');
  assert.notEqual(player.next(true), false);
  assert.equal(player.current().id, 'two');
  assert.equal(player.playList(tracks, 2, { intent: 'insta-choose' }), true);
  assert.equal(player.current().id, 'three');
  await settle();
});
