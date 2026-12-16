import test from 'node:test';
import assert from 'node:assert/strict';
const {SeamlessStream, continueUrl} = await import('../js/seamless-stream.js');
const {saveIntro, getIntro, joinPieces, INTRO_BYTES} = await import('../js/intro-cache.js');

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
