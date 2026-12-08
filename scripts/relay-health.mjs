// Hourly relay check (GitHub Actions): ask every relay region for a few real songs and publish how each did.
// Phones read the result (relay-health.json on the relay-health branch) to try healthy regions first, so a region
// YouTube is refusing (Germany refused every song on 2026-12-07) stops costing new devices seconds per song.
import {writeFileSync} from 'node:fs';
import {probeFullStream} from './relay-probe.mjs';

const REGIONS = ['relay-west', 'canvas', 'relay-asia', 'relay-eu', 'relay-de', 'relay-east', 'relay-au', 'relay-br'];
const base = (r) => `https://spot-plus-${r}.pwr97pnmkn.workers.dev`;
const SONGS = ['Sabrina Carpenter Espresso', 'The Weeknd Blinding Lights', 'Dua Lipa Levitating', 'Billie Eilish Birds of a Feather',
  'Chappell Roan Good Luck Babe', 'Hozier Too Sweet', 'Teddy Swims Lose Control', 'Benson Boone Beautiful Things', 'Kendrick Lamar Not Like Us',
  'Taylor Swift Cruel Summer', 'SZA Kill Bill', 'Harry Styles As It Was', 'Miley Cyrus Flowers', 'Olivia Rodrigo Vampire', 'Tate McRae Greedy',
  'Doja Cat Paint The Town Red', 'Tyla Water', 'Morgan Wallen Last Night', 'Zach Bryan Something in the Orange', 'Bad Bunny Titi Me Pregunto',
  'Post Malone I Had Some Help', 'Shaboozey A Bar Song', 'Gracie Abrams That\'s So True', 'Lady Gaga Die With A Smile', 'ROSE APT',
  'Linkin Park The Emptiness Machine', 'Tommy Richman Million Dollar Baby', 'Djo End of Beginning', 'Noah Kahan Stick Season', 'Coldplay Yellow'];
const headers = {Origin: 'https://coye2.github.io', 'User-Agent': 'spotplus-relay-health'};
const pick = (n) => [...SONGS].sort(() => Math.random() - 0.5).slice(0, n);

async function timed(url, init, ms = 15000) {
  const started = Date.now();
  try {
    const res = await fetch(url, {...init, headers: {...headers, ...(init?.headers || {})}, signal: AbortSignal.timeout(ms)});
    return {status: res.status, ms: Date.now() - started, res};
  } catch {
    return {status: 0, ms: Date.now() - started};
  }
}

const ids = [];
for (const q of pick(3)) {
  const m = await timed(`${base('canvas')}/match?q=${encodeURIComponent(q)}`);
  const top = m.status === 200 ? (await m.res.json()).items?.[0]?.id : '';
  if (/^[\w-]{11}$/.test(top || '')) ids.push(top);
}
if (!ids.length) { console.log('No songs matched; leaving the last result in place.'); process.exit(0); }

const regions = {};
await Promise.all(REGIONS.map(async (r) => {
  const runs = await Promise.all(ids.map((id) => probeFullStream(`${base(r)}/yta?id=${id}&fmt=aac`, {headers})));
  const ok = runs.filter((x) => x.ok);
  const times = ok.map((x) => x.firstByteMs).sort((a, b) => a - b);
  regions[base(r)] = {ok: ok.length, tried: runs.length, medianMs: times.length ? times[Math.floor(times.length / 2)] : null};
  console.log(r.padEnd(11), `${ok.length}/${runs.length}`, runs.map((x) => `${x.status}:${x.ms}ms:${x.bytes}B:${x.ok ? 'complete' : 'failed'}`).join(' '));
}));
writeFileSync('relay-health.json', JSON.stringify({checkedAt: new Date().toISOString(), songs: ids.length, regions}, null, 1) + '\n');
