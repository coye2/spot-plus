// Playback check scoring: starts, gaps between songs, stalls, failures and screen-off time from a recorded session.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= {getItem: () => null, setItem: () => {}, removeItem: () => {}};
const {analyze, reportText} = await import('../js/session-check.js').catch(async () => {
  // session-check imports the player (browser-only); load just the scoring by stubbing those imports.
  const src = (await import('node:fs')).readFileSync(new URL('../js/session-check.js', import.meta.url), 'utf8')
    .replace(/^import .*$/gm, '').replace(/^/, 'const player = {}; const onPlaybackLog = () => () => {};\n');
  return import('data:text/javascript,' + encodeURIComponent(src));
});

function session() {
  const t0 = Date.UTC(2026, 11, 11, 12), ev = [];
  const at = (s) => t0 + s * 1000;
  ev.push({t: at(0), k: 'vis', hidden: false});
  ev.push({t: at(1), k: 'log', text: 'playing "Song A" after 420 ms via ytrelay/network relay-west'});
  ev.push({t: at(5), k: 'vis', hidden: true}); // screen locked
  // Song A: 0..180 s, ticks every 10 s; finishes at 180 s.
  for (let s = 0; s <= 178; s += 10) ev.push({t: at(1 + s), k: 'tick', key: 'A', pos: s, dur: 180, playing: true, hidden: s > 4});
  ev.push({t: at(1 + 179.5), k: 'tick', key: 'A', pos: 179.5, dur: 180, playing: true, hidden: true});
  // Song B starts gaplessly (first sound right at A's end), then stalls 4 s at 60 s.
  ev.push({t: at(181.2), k: 'tick', key: 'B', pos: 0.2, dur: 200, playing: true, hidden: true});
  for (let s = 10; s <= 60; s += 10) ev.push({t: at(181 + s), k: 'tick', key: 'B', pos: s, dur: 200, playing: true, hidden: true});
  ev.push({t: at(181 + 74), k: 'tick', key: 'B', pos: 70, dur: 200, playing: true, hidden: true}); // 14 s wall, 10 s audio
  ev.push({t: at(181 + 74 + 126), k: 'tick', key: 'B', pos: 199, dur: 200, playing: true, hidden: true});
  // Song C begins 2.5 s after B ends (a slow change), one song fails, one refill.
  ev.push({t: at(181 + 74 + 126 + 1 + 2.5 + 1), k: 'tick', key: 'C', pos: 1, dur: 240, playing: true, hidden: true});
  ev.push({t: at(500), k: 'log', text: 'gapless: iOS dropped buffered audio, refilling "C"'});
  ev.push({t: at(600), k: 'log', text: 'couldn\'t load "D": No audio server answered'});
  for (let s = 10; s <= 230; s += 10) ev.push({t: at(383.5 + s), k: 'tick', key: 'C', pos: 1 + s, dur: 240, playing: true, hidden: true});
  return {running: false, started: t0, ended: at(900), device: 'iPhone', version: '3.0.8', events: ev};
}

test('scores a recorded session: start, gaps, stalls, failures, screen-off time', () => {
  const a = analyze(session());
  assert.equal(a.minutes, 15);
  assert.equal(a.hiddenMinutes, 15);
  assert.equal(a.startMedian, 420);
  assert.equal(a.gaps, 2);
  assert.ok(a.detail.gaps[0].ms <= 400, 'the A→B crossing was gapless: ' + JSON.stringify(a.detail.gaps));
  assert.ok(a.gapWorst >= 2000 && a.gapWorst <= 3000, 'B→C waited about 2.5 s: ' + a.gapWorst);
  assert.equal(a.stalls, 1);
  assert.ok(a.stallSeconds >= 3.5 && a.stallSeconds <= 4.5);
  assert.equal(a.failures, 1);
  assert.equal(a.refills, 1);
  assert.equal(a.songs, 3);
  assert.equal(a.passed, false);
  assert.ok(a.score < 9 && a.score > 4, 'score ' + a.score);
  const text = reportText(session(), a);
  assert.match(text, /Score: \d/);
  assert.match(text, /Stalls: 1/);
});

test('a clean screen-off session passes', () => {
  const s = session();
  s.events = s.events.filter((e) => !(e.k === 'log' && /couldn't load/.test(e.text)) && e.key !== 'C');
  s.events = s.events.filter((e) => !(e.key === 'B' && e.pos === 70));
  s.ended = s.started + 12 * 60000;
  const a = analyze(s);
  assert.equal(a.stalls, 0);
  assert.equal(a.failures, 0);
  assert.equal(a.passed, true, JSON.stringify(a));
  assert.ok(a.score >= 9.5);
});
