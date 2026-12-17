import test from 'node:test';
import assert from 'node:assert/strict';
const {SeamlessStream} = await import('../js/seamless-stream.js');

// A SourceBuffer that holds at most `cap` seconds (1 byte = 1 second here), like an iPhone's small audio memory.
function fakeBuffer(cap) {
  const ranges = [];
  const sb = {
    updating: false, timestampOffset: 0, removed: [],
    buffered: {get length() { return ranges.length; }, start: i => ranges[i][0], end: i => ranges[i][1]},
    addEventListener(type, fn) { (this['on' + type] ||= []).push(fn); },
    removeEventListener(type, fn) { this['on' + type] = (this['on' + type] || []).filter(f => f !== fn); },
    appendBuffer(bytes) {
      const held = ranges.reduce((n, [s, e]) => n + e - s, 0);
      if (held + bytes.byteLength > cap) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }
      const s = this.timestampOffset; ranges.push([s, s + bytes.byteLength]); this.timestampOffset = s + bytes.byteLength;
    },
    remove(from, to) {
      this.removed.push([from, to]);
      for (let i = ranges.length - 1; i >= 0; i--) {
        const [s, e] = ranges[i];
        if (e <= from || s >= to) continue;
        if (s < from) ranges[i] = [s, from]; else if (e > to) ranges[i] = [to, e]; else ranges.splice(i, 1);
      }
    },
  };
  return sb;
}

function stream(cap, playedTo) {
  const logs = [];
  const st = new SeamlessStream({log: l => logs.push(l)});
  st.sb = fakeBuffer(cap); st.generation = 1; st.media = {};
  st.rawTime = () => playedTo;
  return {st, logs};
}

test('a full buffer frees the audio already played, then appends', async () => {
  const {st} = stream(300, 0);
  await st.appendWithRoom(new Uint8Array(160));          // song 1: 0-160
  st.segments = [{start: 0, end: 160, complete: true}]; st.cur = 0;
  await st.appendWithRoom(new Uint8Array(120));          // song 2: 160-280
  st.segments.push({start: 160, end: 280, complete: true}); st.cur = 1;
  st.rawTime = () => 200;                                // playing song 2
  await st.appendWithRoom(new Uint8Array(150));          // song 3 needs song 1 cleared first
  assert.deepEqual(st.sb.removed, [[0, 185]]);
  assert.equal(st.bufferedEnd(), 430);
  assert.equal(st.sb.buffered.start(0), 185);
});

test('no room for the next song: it is left out, the stream keeps going', async () => {
  const {st, logs} = stream(200, 10);
  await st.appendWithRoom(new Uint8Array(160));
  st.segments = [{start: 0, end: 160, complete: true}]; st.cur = 0;
  await st.appendBlob(1, new Blob([new Uint8Array(150)]), 'next', {title: 'Save Me'});
  assert.equal(st.segments.length, 1);
  assert.ok(logs.some(l => /no room to queue "Save Me"/.test(l)));
  const before = logs.length;
  await st.append(new Blob([new Uint8Array(150)]), 'next', {title: 'Save Me'});
  assert.equal(logs.length, before, 'no second try within 30 s');
});

test('Safari refusing to move the buffer does not end the stream', async () => {
  const errors = [];
  const {st, logs} = stream(500, 20);
  st.hooks.onError = (e) => errors.push(e);
  st.segments = [{start: 0, end: 200, complete: true, blob: new Blob([new Uint8Array(10)]), meta: {title: 'Edward 40hands'}}];
  st.cur = 0;
  st.covered = () => false;
  Object.defineProperty(st.sb, 'timestampOffset', {
    configurable: true,
    get() { return 200; },
    set() { const e = new Error('The object is in an invalid state.'); e.name = 'InvalidStateError'; throw e; },
  });
  st.heal('missing audio at the playhead');
  await st.queue;
  assert.equal(errors.length, 0);
  assert.deepEqual(st.sb.removed, []);
  assert.ok(logs.some(l => /refill skipped/.test(l)));
});

test('a region that becomes ready joins the running race at once', async () => {
  const st = new SeamlessStream({});
  st.generation = 1;
  const asked = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (u, {signal}) => {
    asked.push(u);
    if (u === 'slow') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
    return Promise.resolve(new Response(new Uint8Array([1, 2, 3])));
  };
  try {
    const t0 = Date.now();
    const race = st.race(1, ['slow', 'backup']);
    await new Promise(r => setTimeout(r, 50));
    assert.equal(st.joinRace('ready'), true);
    const won = await race;
    assert.equal(won.from, 'ready');
    assert.ok(Date.now() - t0 < 1000, 'did not wait for the hedge timer');
    assert.deepEqual(asked, ['slow', 'ready']);
    assert.equal(st.joinRace, null);
  } finally { globalThis.fetch = realFetch; }
});

test('a new stream that is full for a moment waits and retries instead of failing', async () => {
  const {st} = stream(300, 0);
  let blocked = 2;
  const append = st.sb.appendBuffer.bind(st.sb);
  st.sb.appendBuffer = (bytes) => {
    if (blocked-- > 0) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }
    append(bytes);
  };
  await st.appendWithRoom(new Uint8Array(100));
  assert.equal(st.bufferedEnd(), 100);
});

test('the playing song waits for the music to catch up instead of giving up when memory is full', async () => {
  const {st, logs} = stream(100, 0);
  await st.appendWithRoom(new Uint8Array(90));
  st.segments = [{start: 0, end: 90}]; st.cur = 0;
  let now = 0;
  st.rawTime = () => now;
  const timer = setInterval(() => { now += 10; }, 100);        // the music moves on
  try {
    const realSet = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...a) => realSet(fn, Math.min(ms, 50), ...a);  // fast clock for the 2 s waits
    try { await st.appendWithRoom(new Uint8Array(40), {pace: true}); } finally { globalThis.setTimeout = realSet; }
    assert.equal(st.bufferedEnd(), 130, 'the rest of the song went in');
    assert.ok(st.sb.removed.length >= 1, 'heard audio was freed first');
  } finally { clearInterval(timer); }
  assert.ok(Array.isArray(logs));
});

test('Safari refusing to move the buffer does not end the stream', async () => {
  const errors = [];
  const {st, logs} = stream(500, 20);
  st.hooks.onError = (e) => errors.push(e);
  st.segments = [{start: 0, end: 200, complete: true, blob: new Blob([new Uint8Array(10)]), meta: {title: 'Edward 40hands'}}];
  st.cur = 0;
  st.covered = () => false;
  Object.defineProperty(st.sb, 'timestampOffset', {
    configurable: true,
    get() { return 200; },
    set() { const e = new Error('The object is in an invalid state.'); e.name = 'InvalidStateError'; throw e; },
  });
  st.heal('missing audio at the playhead');
  await st.queue;
  assert.equal(errors.length, 0);
  assert.deepEqual(st.sb.removed, []);
  assert.ok(logs.some(l => /refill skipped/.test(l)));
});

test('a delayed quota retry cannot append the skipped song to a replacement buffer', async () => {
  const {st} = stream(0, 0);
  const pending = st.appendWithRoom(new Uint8Array(30));
  await new Promise(resolve => setTimeout(resolve, 10));
  st.generation++;
  st.sb = fakeBuffer(300);
  await pending;
  assert.equal(st.sb.buffered.length, 0);
});

test('a song that does not fit yet is tried again sooner as the current song ends', async () => {
  const {roomRetryMs} = await import('../js/seamless-stream.js');
  assert.equal(roomRetryMs(200), 30000);
  assert.equal(roomRetryMs(90), 10000);
  assert.equal(roomRetryMs(20), 3000);
  assert.ok(roomRetryMs(0) <= 3000);
});
