import test from 'node:test';
import assert from 'node:assert/strict';
import { relayRegionKept } from '../js/api.js';

const de = 'https://spot-plus-relay-de.pwr97pnmkn.workers.dev';
const eu = 'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev';
const west = 'https://spot-plus-relay-west.pwr97pnmkn.workers.dev';

test('a relay with no history on this phone is still asked', () => {
  assert.equal(relayRegionKept(de, { odds: 0.2, samples: 0 }), true);
  assert.equal(relayRegionKept(west, { odds: 0.2, samples: 8 }), true);
});

test('Germany is left out after it has been losing, and Europe rests when its answers are poor', () => {
  assert.equal(relayRegionKept(de, { odds: 0.2, samples: 10 }), false);
  assert.equal(relayRegionKept(de, { odds: 0.8, samples: 10 }), true);
  assert.equal(relayRegionKept(eu, { odds: 0.44, samples: 10 }), false);
  assert.equal(relayRegionKept(eu, { odds: 0.7, samples: 10 }), true);
});
