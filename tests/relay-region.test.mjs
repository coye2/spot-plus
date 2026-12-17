import test from 'node:test';
import assert from 'node:assert/strict';
import { relayRegionKept } from '../js/api.js';

const de = 'https://spot-plus-relay-de.pwr97pnmkn.workers.dev';
const eu = 'https://spot-plus-relay-eu.pwr97pnmkn.workers.dev';
const west = 'https://spot-plus-relay-west.pwr97pnmkn.workers.dev';

test('a relay with no history on this phone is still asked', () => {
  assert.equal(relayRegionKept(de, { odds: 0.2, samples: 0 }), true);
  assert.equal(relayRegionKept(west, { odds: 0.2, samples: 3 }), true);
});

test('Germany is left out after it has been losing, and Europe rests when its answers are poor', () => {
  assert.equal(relayRegionKept(de, { odds: 0.2, samples: 10 }), false);
  assert.equal(relayRegionKept(de, { odds: 0.8, samples: 10 }), true);
  assert.equal(relayRegionKept(eu, { odds: 0.44, samples: 10 }), false);
  assert.equal(relayRegionKept(eu, { odds: 0.7, samples: 10 }), true);
});

test('any relay that keeps losing on this phone is skipped, but never the main server', () => {
  assert.equal(relayRegionKept(west, { odds: 0.32, samples: 10 }), false);
  assert.equal(relayRegionKept(west, { odds: 0.58, samples: 10 }), true);
  assert.equal(relayRegionKept('https://spot-plus-canvas.pwr97pnmkn.workers.dev', { odds: 0.1, samples: 20 }), true);
});

test("Spot+'s own servers need no CORS check before a song (AutoEq starts)", async () => {
  const {corsOK} = await import('../js/cors-probe.js');
  let asked = 0;
  const fetcher = async () => { asked++; return new Response('', {status: 206}); };
  assert.equal(await corsOK('https://spot-plus-relay-asia.pwr97pnmkn.workers.dev/yta?id=1', fetcher), true);
  assert.equal(await corsOK('https://spot-plus-canvas.pwr97pnmkn.workers.dev/yta?id=1', fetcher), true);
  assert.equal(asked, 0);
});
