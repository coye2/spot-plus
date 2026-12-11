// Playback check: proves playback on a real phone. Start it, lock the screen and listen; Spot+ records how fast each
// song started, the gap between songs, every stall, every audio refill and every failure, then scores the session.
// The record is saved as it goes, so it survives the page being reloaded in the background.
import * as player from './player.js';
import {onPlaybackLog} from './playback-log.js';

const KEY = 'spotplus.playbackCheck';
const MAX_EVENTS = 6000;
let rec = null, stopFns = [], saveTimer = 0, lastTick = 0, lastKey = '';

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const save = () => { try { if (rec) localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* storage full: keep in memory */ } };
const push = (e) => { if (!rec) return; rec.events.push({t: Date.now(), ...e}); if (rec.events.length > MAX_EVENTS) rec.events.splice(0, rec.events.length - MAX_EVENTS); };
const keyOf = (t) => (t ? `${t.id}` : '');

export const checkState = () => rec || load();
export const isRunning = () => !!(rec || load())?.running;

function listen() {
  stopFns.forEach((f) => f()); stopFns = [];
  const onTime = () => {
    const t = player.current(), key = keyOf(t), now = Date.now();
    if (key !== lastKey) { lastKey = key; push({k: 'song', key, title: t?.title || '', artist: t?.artist || ''}); }
    if (now - lastTick < 900) return; // about once a second is enough to see stalls
    lastTick = now;
    push({k: 'tick', key, pos: Math.round(player.position() * 100) / 100, dur: Math.round((player.duration?.() || t?.duration || 0) * 10) / 10, playing: player.isPlaying(), hidden: document.hidden});
  };
  player.on('time', onTime); player.on('state', onTime);
  stopFns.push(() => { player.off?.('time', onTime); player.off?.('state', onTime); });
  stopFns.push(onPlaybackLog((text) => { if (/playing ".*" after|refilling|couldn't load|RECOVERING|error |gapless: (stream on|first audio|streamed|crossed|skip)|skipping|stall/i.test(text)) push({k: 'log', text: text.slice(0, 200)}); }));
  const vis = () => { push({k: 'vis', hidden: document.hidden}); save(); };
  document.addEventListener('visibilitychange', vis);
  stopFns.push(() => document.removeEventListener('visibilitychange', vis));
  clearInterval(saveTimer); saveTimer = setInterval(save, 5000);
  // Ticks while the screen is locked may be rare: also sample on a timer when the browser allows it.
  const sampler = setInterval(onTime, 2000);
  stopFns.push(() => clearInterval(sampler));
}

export function startCheck(version = '') {
  rec = {running: true, started: Date.now(), ended: 0, device: navigator.userAgent, version, events: []};
  push({k: 'vis', hidden: document.hidden});
  listen(); save();
  return rec;
}
export function stopCheck() {
  if (!rec) rec = load();
  if (!rec) return null;
  rec.running = false; rec.ended = Date.now();
  stopFns.forEach((f) => f()); stopFns = []; clearInterval(saveTimer);
  save();
  return rec;
}
/** After a reload in the background: carry on recording a check that was running. */
export function resumeCheck() {
  const saved = load();
  if (!saved?.running || rec) return false;
  rec = saved; push({k: 'log', text: 'page reloaded during the check'}); listen(); save();
  return true;
}
export function clearCheck() { stopCheck(); rec = null; try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

/* ---------- scoring (pure: tested in tests/session-check.test.mjs) ---------- */
const median = (xs) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

export function analyze(r) {
  const ev = r?.events || [];
  const end = r?.ended || ev.at(-1)?.t || Date.now();
  const starts = [], gaps = [], stalls = [], failures = [], refills = [], recoveries = [], reloads = [];
  let hiddenMs = 0, hiddenSince = 0;
  for (const e of ev) {
    if (e.k === 'vis') { if (e.hidden && !hiddenSince) hiddenSince = e.t; if (!e.hidden && hiddenSince) { hiddenMs += e.t - hiddenSince; hiddenSince = 0; } }
    if (e.k === 'log') {
      const m = /playing "(.*)" after (\d+) ms/.exec(e.text);
      if (m) starts.push({title: m[1], ms: Number(m[2]), hidden: false});
      else if (/refilling/.test(e.text)) refills.push(e);
      else if (/couldn't load|skipping/i.test(e.text)) failures.push(e);
      else if (/RECOVERING/.test(e.text)) recoveries.push(e);
      else if (/page reloaded/.test(e.text)) reloads.push(e);
    }
  }
  if (hiddenSince) hiddenMs += end - hiddenSince;
  // Stalls: playing, same song, yet the song's clock fell behind the wall clock by more than 1.5 s.
  // Gaps: a song that ran to its end, then the next song's first sound.
  const ticks = ev.filter((e) => e.k === 'tick');
  for (let i = 1; i < ticks.length; i++) {
    const a = ticks[i - 1], b = ticks[i];
    if (a.key === b.key && a.playing && b.playing && b.pos >= a.pos) {
      const lost = (b.t - a.t) - (b.pos - a.pos) * 1000;
      if (lost > 1500) stalls.push({at: b.t, ms: Math.round(lost), hidden: !!b.hidden, key: b.key});
    }
  }
  const bySong = [];
  for (const t of ticks) { const last = bySong.at(-1); if (!last || last.key !== t.key) bySong.push({key: t.key, first: t, last: t, firstSound: t.playing && t.pos > 0 ? t : null}); else { last.last = t; if (!last.firstSound && t.playing && t.pos > 0) last.firstSound = t; } }
  for (let i = 1; i < bySong.length; i++) {
    const a = bySong[i - 1], b = bySong[i];
    // Finished (not skipped): within 6 s of its listed length; real audio often runs a few seconds shorter.
    if (!(a.last.dur > 0) || a.last.dur - a.last.pos > 6 || !b.firstSound) continue;
    const endedAt = Math.min(a.last.t + Math.max(0, a.last.dur - a.last.pos) * 1000, b.first.t);
    const soundAt = b.firstSound.t - b.firstSound.pos * 1000;
    gaps.push({ms: Math.max(0, Math.round(soundAt - endedAt)), hidden: !!b.firstSound.hidden});
  }
  const songs = new Set(ticks.filter((t) => t.playing && t.pos > 1).map((t) => t.key)).size;
  const listened = ticks.reduce((n, t, i) => (i && t.playing && ticks[i - 1].playing && t.key === ticks[i - 1].key ? n + Math.max(0, t.pos - ticks[i - 1].pos) : n), 0);
  const startMedian = median(starts.map((s) => s.ms)), gapWorst = Math.max(0, ...gaps.map((g) => g.ms)), stallMs = stalls.reduce((n, s) => n + s.ms, 0);
  // Score out of 10: starts, gaps between songs, stalls and failures, each costing what a listener would feel.
  let score = 10;
  score -= startMedian > 3000 ? 2 : startMedian > 1500 ? 1 : startMedian > 800 ? 0.5 : 0;
  score -= Math.min(3, gaps.filter((g) => g.ms > 1500).length * 1 + gaps.filter((g) => g.ms > 400 && g.ms <= 1500).length * 0.3);
  score -= Math.min(3, stalls.length * 0.75);
  score -= Math.min(3, failures.length * 1);
  score = Math.max(0, Math.round(score * 10) / 10);
  const minutes = Math.round((end - (r?.started || end)) / 60000);
  const passed = minutes >= 10 && hiddenMs >= 5 * 60000 && failures.length === 0 && stalls.length === 0 && gaps.every((g) => g.ms <= 500);
  return {score, passed, minutes, hiddenMinutes: Math.round(hiddenMs / 60000), songs, listenedMinutes: Math.round(listened / 60),
    startMedian, startWorst: Math.max(0, ...starts.map((s) => s.ms)), starts: starts.length,
    gaps: gaps.length, gapMedian: median(gaps.map((g) => g.ms)), gapWorst, stalls: stalls.length, stallSeconds: Math.round(stallMs / 100) / 10,
    failures: failures.length, refills: refills.length, recoveries: recoveries.length, reloads: reloads.length,
    detail: {stalls: stalls.slice(0, 20), gaps: gaps.slice(0, 40), failures: failures.slice(0, 10).map((f) => f.text)}};
}

export function reportText(r, a = analyze(r)) {
  const when = r?.started ? new Date(r.started).toString().slice(0, 21) : '';
  return [
    `Spot+ ${r?.version || ''} playback check · ${when} · ${a.minutes} min (${a.hiddenMinutes} min with the screen off)`,
    `Score: ${a.score}/10 ${a.passed ? '· PASSED' : ''}`,
    `Songs played: ${a.songs} (${a.listenedMinutes} min of music)`,
    `Start time: median ${a.startMedian} ms, slowest ${a.startWorst} ms (${a.starts} starts)`,
    `Gaps between songs: ${a.gaps ? `median ${a.gapMedian} ms, worst ${a.gapWorst} ms (${a.gaps} changes)` : 'none measured'}`,
    `Stalls: ${a.stalls}${a.stalls ? ` (${a.stallSeconds} s in all)` : ''} · failures: ${a.failures} · audio refills: ${a.refills} · recoveries: ${a.recoveries}${a.reloads ? ` · page reloads: ${a.reloads}` : ''}`,
    ...a.detail.failures.map((f) => `  failed: ${f}`),
    ...a.detail.stalls.map((s) => `  stall: ${new Date(s.at).toTimeString().slice(0, 8)} ${s.ms} ms${s.hidden ? ' (screen off)' : ''}`),
    `Device: ${r?.device || ''}`,
  ].join('\n');
}
