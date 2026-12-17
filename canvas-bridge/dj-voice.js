// /dj-voice?v=<voice>&t=<text>[&m=2] (Spot+ 5.6, Aura-2 in 5.7): the DJ's spoken lines, made with Workers AI (Deepgram
// Aura-2, or Aura-1 for voices Aura-2 doesn't have, like the Irish one) on the account's free daily allowance. Each line is cached for 30 days, so a line said again
// (hellos, "Switching it up") costs nothing. Only the DJ's voices and short lines are accepted. When the day's free
// allowance is used up, Workers AI refuses and the app shows the DJ's words instead.
export const DJ_VOICES = ['asteria', 'luna', 'stella', 'athena', 'hera', 'orion', 'arcas', 'perseus', 'angus', 'orpheus', 'helios', 'zeus'];
export const DJ_VOICES_2 = ['amalthea', 'andromeda', 'apollo', 'arcas', 'aries', 'asteria', 'athena', 'atlas', 'aurora', 'callista', 'cora', 'cordelia', 'delia', 'draco', 'electra', 'harmonia', 'helena', 'hera', 'hermes', 'hyperion', 'iris', 'janus', 'juno', 'jupiter', 'luna', 'mars', 'minerva', 'neptune', 'odysseus', 'ophelia', 'orion', 'orpheus', 'pandora', 'phoebe', 'pluto', 'saturn', 'thalia', 'theia', 'vesta', 'zeus'];
const MAX_TEXT = 320;
const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-DJ-Voice'};
const fail = (status, error) => new Response(JSON.stringify({error}), {status, headers: {...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});

export async function djVoice(request, {env, cache, waitUntil}) {
  const url = new URL(request.url);
  const voice = url.searchParams.get('v') || '';
  const two = url.searchParams.get('m') === '2';
  const text = (url.searchParams.get('t') || '').replace(/\s+/g, ' ').trim();
  if (!(two ? DJ_VOICES_2 : DJ_VOICES).includes(voice)) return fail(400, 'Unknown voice');
  if (!text || text.length > MAX_TEXT) return fail(400, 'Text must be 1 to 320 characters');
  if (!env?.AI) return fail(503, 'The DJ voice is not set up on this server');
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wav24:' + (two ? '2:' : '') + voice + '\n' + text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = new Request(`https://dj-voice.spot-plus.invalid/v2/${voice}/${digest}.wav`);
  const hit = await cache?.match(key);
  if (hit) { const headers = new Headers(hit.headers); for (const [k, v] of Object.entries(CORS)) headers.set(k, v); headers.set('X-DJ-Voice', 'cached'); return new Response(hit.body, {headers}); }
  let audio;
  try {
    // Full-quality audio (24 kHz WAV): MP3 from Aura comes at a low bitrate that makes the voices sound tinny and robotic.
    const out = await env.AI.run(two ? '@cf/deepgram/aura-2-en' : '@cf/deepgram/aura-1', {text, speaker: voice, encoding: 'linear16', container: 'wav', sample_rate: 24000}, {returnRawResponse: true});
    if (!out || (out instanceof Response && !out.ok)) return fail(503, 'The DJ voice is resting');
    audio = await (out instanceof Response ? out : new Response(out)).arrayBuffer();
  } catch (error) {
    // Out of today's free allowance, or Workers AI is busy: the app falls back to the DJ's words.
    return fail(503, String(error?.message || 'The DJ voice is resting').slice(0, 120));
  }
  if (!audio || audio.byteLength < 500) return fail(503, 'The DJ voice came back empty');
  audio = polishWav(audio);
  const headers = {...CORS, 'Content-Type': 'audio/wav', 'Cache-Control': 'public, max-age=2592000, immutable', 'X-DJ-Voice': 'new'};
  waitUntil?.(cache?.put(key, new Response(audio, {headers})));
  return new Response(audio, {headers});
}

/**
 * Broadcast-style polish for a 16-bit PCM WAV line (5.7.4): bring it to a steady loudness so the DJ is as present as a
 * song, round off peaks with a soft limiter instead of clipping, and fade the first and last few milliseconds so a line
 * never starts or ends with a click. Anything that isn't plain 16-bit PCM is returned untouched.
 */
export function polishWav(buf) {
  try {
    const v = new DataView(buf);
    if (v.getUint32(0, false) !== 0x52494646 || v.getUint32(8, false) !== 0x57415645) return buf; // RIFF....WAVE
    let off = 12, fmt = null, data = null;
    while (off + 8 <= buf.byteLength) {
      const id = v.getUint32(off, false), size = v.getUint32(off + 4, true), body = off + 8;
      if (id === 0x666d7420) fmt = {format: v.getUint16(body, true), channels: v.getUint16(body + 2, true), rate: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true)};
      if (id === 0x64617461) { data = {start: body, length: Math.min(size === 0xffffffff || size === 0 ? buf.byteLength - body : size, buf.byteLength - body)}; break; }
      off = body + size + (size & 1);
    }
    if (!fmt || !data || fmt.format !== 1 || fmt.bits !== 16) return buf;
    const n = Math.floor(data.length / 2), s = new Int16Array(buf, data.start, n);
    let sum = 0, count = 0;
    for (let i = 0; i < n; i++) { const x = s[i] / 32768; if (Math.abs(x) > 0.003) { sum += x * x; count++; } } // speech only, not the silences
    if (!count) return buf;
    const rms = Math.sqrt(sum / count), target = 0.16; // about -16 dBFS: a radio voice next to modern music
    const gain = Math.min(6, Math.max(0.5, target / rms));
    const fade = Math.min(Math.floor(fmt.rate * fmt.channels * 0.012), Math.floor(n / 4));
    for (let i = 0; i < n; i++) {
      let x = (s[i] / 32768) * gain;
      x = Math.abs(x) <= 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((Math.abs(x) - 0.7) / 0.27)); // soft knee, tops out near -0.3 dBFS
      if (i < fade) x *= i / fade; else if (i >= n - fade) x *= (n - 1 - i) / fade;
      s[i] = Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
    }
    return buf;
  } catch { return buf; }
}
