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
  const key = new Request(`https://dj-voice.spot-plus.invalid/${voice}/${digest}.wav`);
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
  const headers = {...CORS, 'Content-Type': 'audio/wav', 'Cache-Control': 'public, max-age=2592000, immutable', 'X-DJ-Voice': 'new'};
  waitUntil?.(cache?.put(key, new Response(audio, {headers})));
  return new Response(audio, {headers});
}
