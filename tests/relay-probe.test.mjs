import test from 'node:test';
import assert from 'node:assert/strict';
import {probeFullStream} from '../scripts/relay-probe.mjs';
const headers = {'content-length': '4', 'content-range': 'bytes 0-3/4'};
test('relay health requires a complete body, not just successful headers', async () => {
  const run = body => probeFullStream('https://relay/yta', {fetcher: async () => new Response(body, {status: 206, headers})});
  assert.equal((await run('song')).ok, true);
  assert.equal((await run('so')).ok, false);
  assert.equal((await run('song-extra')).ok, false);
  const stream = new ReadableStream({start(c) { c.enqueue(new Uint8Array(2)); c.error(new Error('connection reset')); }});
  assert.equal((await run(stream)).ok, false);
});
test('relay health rejects errors and partial-file responses', async () => {
  for (const response of [new Response('bad', {status: 502}), new Response('song', {status: 206, headers: {...headers, 'content-range': 'bytes 0-3/400'}})]) {
    assert.equal((await probeFullStream('https://relay/yta', {fetcher: async () => response})).ok, false);
  }
});
