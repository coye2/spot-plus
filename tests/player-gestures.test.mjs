import test from 'node:test';
import assert from 'node:assert/strict';
import { resistedOffset, shouldDismissPlayer, shouldSkipTrack } from '../js/player-gestures.js';

test('player dismisses intentional downward drags and flicks, not horizontal or upward gestures', () => {
  assert.equal(shouldDismissPlayer(8, 140, 900, 844), true);
  assert.equal(shouldDismissPlayer(2, 60, 60, 844), true);
  assert.equal(shouldDismissPlayer(100, 60, 60, 844), false);
  assert.equal(shouldDismissPlayer(0, -140, 200, 844), false);
  assert.equal(shouldDismissPlayer(0, 20, 300, 844), false);
  assert.equal(shouldDismissPlayer(0, 60, 900, 844), false);
});

test('a flick skips and a short drag does not', () => {
  assert.equal(shouldSkipTrack(-40, 4, 40, 390), 'next');
  assert.equal(shouldSkipTrack(48, 2, 50, 390), 'prev');
  assert.equal(shouldSkipTrack(-20, 2, 200, 390), null);
  assert.equal(shouldSkipTrack(-80, 90, 80, 390), null);
});

test('the cover tracks the finger across the frame', () => {
  assert.equal(resistedOffset(-30, 390), -30);
  assert.equal(resistedOffset(-200, 390), -200);
  const past = resistedOffset(-500, 390);
  assert.ok(past < -300 && past > -500);
});

test('release eases over a bounded time, with less travel for short or fast drags', async () => {
  const {glideTime} = await import('../js/player-gestures.js');
  assert.ok(glideTime(240,0) > glideTime(240,2));
  assert.equal(glideTime(240,2),glideTime(240,-2));
  assert.ok(glideTime(240,0) > glideTime(45,0));
  assert.ok(glideTime(900,0)<=300);
  assert.ok(glideTime(1,5)>=100);
});
