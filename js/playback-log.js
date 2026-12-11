// A short, private log of what the player did (song loads, where audio came from, stalls, errors, screen on/off).
// Kept on this device only, and it survives the app being closed or frozen by iOS, so after "it stopped playing"
// the steps that led there can be copied from Settings and shared. Song titles only, no account details.
const KEY = 'spotplus.playbackLog';
const MAX = 150;
let lines = null;

function loadLines() {
  if (lines) return lines;
  try { lines = JSON.parse(globalThis.localStorage?.getItem(KEY) || '[]'); } catch { lines = []; }
  if (!Array.isArray(lines)) lines = [];
  return lines;
}

let saveTimer = 0;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = 0;
    try { globalThis.localStorage?.setItem(KEY, JSON.stringify(lines)); } catch { /* full or private mode */ }
  }, 400);
  saveTimer.unref?.();
}

const two = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${two(d.getMonth() + 1)}-${two(d.getDate())} ${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, '0')}`;

const watchers = new Set();
/** Hear every new log line (the Playback check counts refills, recoveries and errors from them). */
export const onPlaybackLog = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };

export function logPlayback(message) {
  const list = loadLines();
  list.push(`${stamp()} ${String(message).replace(/\s+/g, ' ').slice(0, 220)}`);
  for (const fn of watchers) { try { fn(String(message)); } catch { /* a watcher's problem */ } }
  if (list.length > MAX) list.splice(0, list.length - MAX);
  save();
}

export const playbackLog = () => [...loadLines()];

export function clearPlaybackLog() {
  lines = [];
  try { globalThis.localStorage?.removeItem(KEY); } catch { /* ignore */ }
}
