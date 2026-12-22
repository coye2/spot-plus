import test from 'node:test';
import assert from 'node:assert/strict';
import { storageMock } from './helpers.mjs';

globalThis.localStorage ??= storageMock();
const { pipedTextSearch } = await import('../js/api.js');

const piped = (items, status = 200) => async () => ({ ok: status === 200, status, json: async () => ({ items }) });

test('Piped results become the same match items the Spot+ server returns', async () => {
  const fetchImpl = piped([
    { url: '/watch?v=wVyggTKDcOE', type: 'stream', title: 'James Blunt - Goodbye My Lover (Official Music Video)', uploaderName: 'James Blunt', duration: 235, uploaderVerified: true },
    { url: '/channel/UCx', type: 'channel', title: 'James Blunt' },
    { url: '/watch?v=live0000000', type: 'stream', title: 'Live stream', uploaderName: 'x', duration: -1 },
  ]);
  const items = await pipedTextSearch('James Blunt Goodbye My Lover', undefined, { fetchImpl, bases: ['https://p.example'] });
  assert.deepEqual(items, [{ id: 'wVyggTKDcOE', title: 'James Blunt - Goodbye My Lover (Official Music Video)', channel: 'James Blunt', duration: 235, verified: true }]);
});

test('a failing Piped server is skipped for the next one', async () => {
  const asked = [];
  const fetchImpl = async (url) => { asked.push(new URL(url).host); return url.includes('bad') ? { ok: false, status: 500 } : piped([{ url: '/watch?v=abcdefghijk', type: 'stream', title: 't', uploaderName: 'c', duration: 100 }])(); };
  const items = await pipedTextSearch('q', undefined, { fetchImpl, bases: ['https://bad.example', 'https://good.example'] });
  assert.equal(items[0].id, 'abcdefghijk');
  assert.deepEqual(asked, ['bad.example', 'good.example']);
  await assert.rejects(pipedTextSearch('q', undefined, { fetchImpl, bases: ['https://bad.example'] }));
});
