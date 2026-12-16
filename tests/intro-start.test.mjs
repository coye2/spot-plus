import test from 'node:test';
import assert from 'node:assert/strict';
const {SeamlessStream, continueUrl} = await import('../js/seamless-stream.js');
const {saveIntro, getIntro, getIntroAsync, promoteIntro, loadIntros, joinPieces, INTRO_BYTES, _resetIntroCacheForTests} = await import('../js/intro-cache.js');

function fakeBuffer() {
  const ranges = [];
  return {
    updating: false, timestampOffset: 0, appended: [],
    buffered: {get length() { return ranges.length; }, start: i => ranges[i][0], end: i => ranges[i][1]},
    addEventListener() {}, removeEventListener() {},
    appendBuffer(bytes) {
      this.appended.push(bytes.byteLength);
      const s = this.timestampOffset; ranges.push([s, s + bytes.byteLength / 1024]); this.timestampOffset = s + bytes.byteLength / 1024;
    },
    remove() {},
  };
}

function fakeIndexedDB(rows, {hangGet = false} = {}) {
  const map = new Map(rows.map((r) => [r.k, r]));
  const store = {
    openCursor() {
      const req = {};
      const list = [...map.values()];
      let idx = 0;
      const step = () => {
        if (idx < list.length) {
          req.result = {value: list[idx++], continue: () => queueMicrotask(step)};
        } else {
          req.result = null;
        }
        req.onsuccess?.();
      };
      queueMicrotask(step);
      return req;
    },
    get(k) {
      const req = {};
      if (!hangGet) {
        queueMicrotask(() => { req.result = map.get(k); req.onsuccess?.(); });
      }
      return req;
    },
    put(rec) { map.set(rec.k, rec); return {}; },
    delete(k) { map.delete(k); return {}; },
  };
  return {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          createObjectStore() {},
          transaction() { return {objectStore: () => store}; },
        };
        req.onsuccess?.();
      });
      return req;
    },
  };
}

const VID = 'abcdefghijk';
const TOTAL = INTRO_BYTES + 300000;
const relayHeaders = (start, end) => ({
  'content-range': `bytes ${start}-${end}/${TOTAL}`, 'x-spotplus-video': VID, 'x-spotplus-itag': '140',
});

function streamWith(fetchImpl) {
  const logs = [];
  const st = new SeamlessStream({log: l => logs.push(l)});
  st.sb = fakeBuffer(); st.generation = 1; st.media = {}; st.rawTime = () => 0;
  globalThis.fetch = fetchImpl;
  return {st, logs};
}

test('continueUrl pins the exact upload and drops alternates', () => {
  const u = continueUrl('https://r.example/yta?id=zzzzzzzzzzz&alt=a,b&fmt=aac', VID);
  assert.match(u, /id=abcdefghijk/);
  assert.doesNotMatch(u, /alt=/);
  assert.match(u, /fmt=aac/);
});

test('saveIntro keeps only a byte-0 response of a known upload', () => {
  const h = new Headers(relayHeaders(0, INTRO_BYTES - 1));
  assert.equal(saveIntro('t1', 'aac', h, new Uint8Array(INTRO_BYTES)), true);
  const r = getIntro('t1', 'aac');
  assert.equal(r.vid, VID); assert.equal(r.total, TOTAL); assert.equal(r.bytes.byteLength, INTRO_BYTES);
  assert.equal(saveIntro('t2', 'aac', new Headers(relayHeaders(5, INTRO_BYTES + 4)), new Uint8Array(INTRO_BYTES)), false);
  assert.equal(joinPieces([new Uint8Array(INTRO_BYTES - 10), new Uint8Array(500)]).byteLength, INTRO_BYTES);
});

test('the saved opening is in the buffer before the rest of the file is appended', async () => {
  const realFetch = globalThis.fetch;
  let release;
  const gate = new Promise((r) => { release = r; });
  const {st} = streamWith(() => gate.then(() => new Response(new Uint8Array(300000), {status: 206, headers: relayHeaders(INTRO_BYTES, TOTAL - 1)})));
  let openingAppended = 0;
  const intro = {bytes: new Uint8Array(INTRO_BYTES).buffer, vid: VID, itag: '140', total: TOTAL};
  const pending = st.appendStream(1, 'https://r.example/yta?id=abcdefghijk&fmt=aac', 'k', {
    title: 'Song', intro, onOpening() { openingAppended = st.sb.appended.length; },
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(openingAppended, 1);
  assert.equal(st.sb.appended.length, 1);
  release();
  await pending;
  assert.ok(st.sb.appended.length > 1);
  globalThis.fetch = realFetch;
});

test('a saved opening plays first, then only the rest of the same file is fetched', async () => {
  const realFetch = globalThis.fetch;
  const asked = [];
  const {st, logs} = streamWith((u, init) => {
    asked.push({u, range: init?.headers?.Range});
    return Promise.resolve(new Response(new Uint8Array(300000), {status: 206, headers: relayHeaders(INTRO_BYTES, TOTAL - 1)}));
  });
  try {
    const intro = {bytes: new Uint8Array(INTRO_BYTES).buffer, vid: VID, itag: '140', total: TOTAL};
    await st.appendStream(1, 'https://r.example/yta?id=other000000&alt=x&fmt=aac', 'k', {title: 'Song', intro});
    assert.equal(st.sb.appended[0], INTRO_BYTES, 'the saved opening went in first');
    assert.equal(asked[0].range, `bytes=${INTRO_BYTES}-`);
    assert.match(asked[0].u, /id=abcdefghijk/);
    assert.equal(st.segments[0].complete, true);
    assert.equal(st.segments[0].blob.size, TOTAL, 'the kept copy is the whole song');
    assert.ok(logs.some(l => /saved opening/.test(l)));
  } finally { globalThis.fetch = realFetch; }
});

test('a continuation from a different file is refused and the opening dropped', async () => {
  const realFetch = globalThis.fetch;
  let dropped = '';
  const {st} = streamWith(() => Promise.resolve(new Response(new Uint8Array(1000), {status: 206,
    headers: {...relayHeaders(INTRO_BYTES, TOTAL - 1), 'x-spotplus-video': 'zzzzzzzzzzz'}})));
  try {
    const intro = {bytes: new Uint8Array(INTRO_BYTES).buffer, vid: VID, itag: '140', total: TOTAL};
    await assert.rejects(st.appendStream(1, 'https://r.example/yta?id=abcdefghijk&fmt=aac', 'k',
      {title: 'Song', intro, onIntroBad: (why) => { dropped = why; }}), /no longer matches/);
    assert.match(dropped, /no longer matches/);
  } finally { globalThis.fetch = realFetch; }
});

test('a normal stream saves its opening once enough has arrived', async () => {
  const realFetch = globalThis.fetch;
  let saved = null;
  const {st} = streamWith(() => Promise.resolve(new Response(new Uint8Array(TOTAL), {status: 206, headers: relayHeaders(0, TOTAL - 1)})));
  try {
    await st.appendStream(1, 'https://r.example/yta?id=abcdefghijk&fmt=aac', 'k',
      {title: 'Song', onIntro: (headers, pieces) => { saved = {vid: headers.get('x-spotplus-video'), size: joinPieces(pieces).byteLength}; }});
    assert.deepEqual(saved, {vid: VID, size: INTRO_BYTES});
  } finally { globalThis.fetch = realFetch; }
});

test('saved openings evicted past HOT_MAX still load from IndexedDB and start instantly via introPromise', async () => {
  const realIDB = globalThis.indexedDB;
  const realFetch = globalThis.fetch;
  const rows = [];
  for (let i = 0; i < 60; i++) {
    rows.push({
      k: `cold-${i}|aac`, trackId: `cold-${i}`, fmt: 'aac', vid: VID, itag: '140', total: TOTAL,
      bytes: new Uint8Array(INTRO_BYTES).buffer, at: 1000 + i, used: 1000 + i,
    });
  }
  globalThis.indexedDB = fakeIndexedDB(rows);
  _resetIntroCacheForTests();
  const asked = [];
  let usedCalled = false;
  const {st, logs} = streamWith((u, init) => {
    asked.push({u, range: init?.headers?.Range});
    return Promise.resolve(new Response(new Uint8Array(300000), {status: 206, headers: relayHeaders(INTRO_BYTES, TOTAL - 1)}));
  });
  try {
    const count = await loadIntros();
    assert.equal(count, 60);
    // cold-0 is older than the 40-slot hot RAM window: sync getIntro misses, async getIntroAsync hits!
    assert.equal(getIntro('cold-0', 'aac'), null);
    const introPromise = getIntroAsync('cold-0', 'aac');
    await st.appendStream(1, 'https://r.example/yta?id=other000000&alt=x&fmt=aac', 'k', {
      title: 'Cold Saved Song', introPromise, onIntroUsed: () => { usedCalled = true; },
    });
    assert.equal(usedCalled, true, 'onIntroUsed fires when IndexedDB opening is applied');
    assert.equal(st.sb.appended[0], INTRO_BYTES, 'evicted saved opening played first');
    assert.equal(asked[0].range, `bytes=${INTRO_BYTES}-`);
    assert.ok(logs.some(l => /saved opening/.test(l)));
  } finally {
    globalThis.indexedDB = realIDB;
    globalThis.fetch = realFetch;
    _resetIntroCacheForTests();
  }
});

test('promoteIntro works before loadIntros completes and getIntroAsync bounds a hung IndexedDB', async () => {
  const realIDB = globalThis.indexedDB;
  const row = {
    k: 'early-1|aac', trackId: 'early-1', fmt: 'aac', vid: VID, itag: '140', total: TOTAL,
    bytes: new Uint8Array(INTRO_BYTES).buffer, at: 5000, used: 5000,
  };
  try {
    // 1. Pre-boot promoteIntro works even before loadIntros() finishes.
    globalThis.indexedDB = fakeIndexedDB([row]);
    _resetIntroCacheForTests();
    assert.equal(await promoteIntro('early-1', 'aac'), true);
    assert.equal(getIntro('early-1', 'aac')?.vid, VID);

    // 2. Hung IndexedDB resolves null cleanly within timeoutMs without stalling playback.
    globalThis.indexedDB = fakeIndexedDB([row], {hangGet: true});
    _resetIntroCacheForTests();
    const t0 = Date.now();
    const res = await getIntroAsync('early-1', 'aac', {timeoutMs: 35});
    assert.equal(res, null);
    assert.ok(Date.now() - t0 < 500, 'bounded timeout returns promptly');
  } finally {
    globalThis.indexedDB = realIDB;
    _resetIntroCacheForTests();
  }
});

test('truncated relay reply is marked as network error instead of blaming the audio engine', async () => {
  const realFetch = globalThis.fetch;
  const {st} = streamWith(() => Promise.resolve(new Response(new Uint8Array(128), {status: 206, headers: relayHeaders(0, 127)})));
  try {
    let caught = null;
    try { await st.appendStream(1, 'https://r.example/yta?id=abcdefghijk&fmt=aac', 'k', {title: 'Truncated'}); } catch (e) { caught = e; }
    assert.ok(caught, 'expected append error on truncated reply');
    assert.equal(caught.network, true, 'truncated reply is classified as network error');
  } finally { globalThis.fetch = realFetch; }
});

test('a large first network chunk starts playback without waiting on a second chunk', async () => {
  let reads = 0;
  const st = new SeamlessStream();
  st.generation = 1;
  st.sb = fakeBuffer();
  st.race = async () => ({from: 'first', first: new Uint8Array(65536), reader: {
    read() { reads++; assert.deepEqual(st.sb.appended, [65536]); return {done: true}; },
  }});
  await st.appendStream(1, 'first', 'new', {});
  assert.equal(reads, 1);
});
