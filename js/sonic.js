// Sonic Engine: the readable description of the path that already plays audio.
// It does not start a second player. Pure Audio is a bypass of the existing
// equalizer and effects. Stream quality names map onto files this app can
// actually request. Nothing here turns a lossy stream into a lossless master.

import { getDSP, normalizeDSP, plannedHeadroom } from './dsp.js';

export const QUALITY_MODES = Object.freeze([
  { id: 'auto', label: 'Automatic' },
  { id: 'max', label: 'Highest available' },
  { id: 'high', label: 'High' },
  { id: 'standard', label: 'Standard' },
  { id: 'low', label: 'Data saver' },
]);

const KNOWN = new Set(QUALITY_MODES.map((m) => m.id));

/** Map a saved quality setting onto the relay file this browser can play. */
export function resolveStreamQuality(quality, { apple = false, opus = false } = {}) {
  const mode = KNOWN.has(quality) ? quality : 'high';
  if (mode === 'low') {
    const format = !apple && opus ? 'low-opus' : 'low';
    return {
      mode,
      format,
      bitrate: format === 'low-opus' ? 50000 : 48000,
      lossless: false,
      note: 'A small stream, about 48 kbps. It is still lossy.',
    };
  }
  if (mode === 'standard') {
    return {
      mode,
      format: 'aac',
      bitrate: 128000,
      lossless: false,
      note: 'AAC at about 128 kbps. On an iPhone this is the same file High uses.',
    };
  }
  const format = !apple && opus ? 'opus' : 'aac';
  const same = mode === 'max' || mode === 'auto';
  return {
    mode,
    format,
    bitrate: format === 'opus' ? 160000 : 128000,
    lossless: false,
    note: same
      ? 'The best stream this source offers. It is not a lossless master. Automatic uses this same file.'
      : (format === 'opus' ? 'Opus at about 160 kbps.' : 'AAC at about 128 kbps.'),
  };
}

/**
 * Stages from the current song outward. "reported" means the source said so.
 * "unknown" means the browser did not expose it. Never invent hardware.
 */
export function signalStages({ source = null, dsp = null, audioContext = '', session = null, sampleRate = 0 } = {}) {
  const sound = dsp || getDSP();
  const plan = plannedHeadroom(sound);
  const processingOn = !sound.pureAudio && plan.active;
  const mime = String(source?.mime || '').split(';')[0];
  const kbps = source?.bitrate ? `${Math.round(source.bitrate / 1000)} kbps, as reported` : '';
  return [
    {
      name: 'Source',
      state: source?.kind ? 'on' : 'unknown',
      detail: source?.kind
        ? [source.engineLabel || source.kind, source.lossless ? 'marked lossless by the source' : 'lossy unless the source says otherwise'].filter(Boolean).join(' · ')
        : 'Unknown until a song is playing.',
    },
    {
      name: 'Decoder',
      state: mime ? 'reported' : 'unknown',
      detail: mime
        ? [mime, kbps, 'Spot+ cannot see whether the browser resampled it.'].filter(Boolean).join(' · ')
        : 'Unknown. The browser does not report the decoded format.',
    },
    {
      name: 'Processing',
      state: sound.pureAudio ? 'off' : (processingOn ? 'on' : 'off'),
      detail: sound.pureAudio
        ? 'Pure Audio is on, so the equalizer, headphone correction, and effects are bypassed.'
        : (processingOn
          ? `Effects are in the path. Estimated peak boost ${plan.peakDb} dB. Preamp ${plan.preampDb} dB.`
          : 'No extra processing. The phone and the browser mixer can still change the sound.'),
    },
    {
      name: 'Browser output',
      state: audioContext && audioContext !== 'uninitialized' ? 'on' : 'unknown',
      detail: [
        audioContext && audioContext !== 'uninitialized' ? `Audio engine ${audioContext}.` : 'Audio engine not started.',
        session?.gaplessArmed ? 'Gapless handoff is armed.' : '',
        session?.bufferHeadroomSec > 0 ? `${session.bufferHeadroomSec} s buffered ahead.` : '',
        sampleRate > 0 ? `Processing sample rate ${Math.round(sampleRate)} Hz. The speaker rate is not exposed.` : 'Output sample rate and the speaker are not exposed.',
      ].filter(Boolean).join(' '),
    },
  ];
}

export function exportAudioPack(dspState = getDSP()) {
  return { app: 'spotplus-audio', version: 1, dsp: normalizeDSP(dspState) };
}

export function importAudioPack(raw) {
  const text = String(raw || '');
  if (text.length > 20000) throw new Error('This sound file is too large.');
  if (/[<>]|javascript:|expression\s*\(/i.test(text)) throw new Error('This is not a Spot+ sound file.');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a Spot+ sound file.'); }
  if (!data || data.app !== 'spotplus-audio' || data.version !== 1 || !data.dsp || typeof data.dsp !== 'object') {
    throw new Error('Choose a Spot+ sound file.');
  }
  return normalizeDSP(data.dsp);
}
