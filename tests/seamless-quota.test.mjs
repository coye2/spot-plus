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
  assert.deepEqual(st.sb.removed, [[0, 160]]);
  assert.equal(st.bufferedEnd(), 430);
});

test('no room for the next song: it is left out, the stream keeps going', async () => {
  const {st, logs} = stream(200, 10);
  await st.appendWithRoom(new Uint8Array(160));
  st.segments = [{start: 0, end: 160, complete: true}]; st.cur = 0;
  await st.appendBlob(1, new Blob([new Uint8Array(150)]), 'next', {title: 'Save Me'});
  assert.equal(st.segments.length, 1);
  assert.ok(logs.some(l => /no room to queue "Save Me"/.test(l)));
});
