import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveStreamQuality, signalStages, exportAudioPack, importAudioPack } from '../js/sonic.js';
import { DSP_DEFAULTS, plannedHeadroom, normalizeDSP, isDSPActive, setDSP } from '../js/dsp.js';
import * as fx from '../js/fx.js';

test('stream quality stays lossy and keeps High on the best relay file', () => {
  const high = resolveStreamQuality('high', { apple: false, opus: true });
  const max = resolveStreamQuality('max', { apple: false, opus: true });
  const auto = resolveStreamQuality('auto', { apple: false, opus: true });
  assert.equal(high.format, 'opus');
  assert.equal(high.bitrate, 160000);
  assert.equal(high.lossless, false);
  assert.equal(max.format, high.format);
  assert.equal(auto.format, high.format);
  assert.equal(resolveStreamQuality('low', { apple: false, opus: true }).format, 'low-opus');
  assert.equal(resolveStreamQuality('low', { apple: true, opus: true }).bitrate, 48000);
  assert.equal(resolveStreamQuality('standard', { apple: false, opus: true }).format, 'aac');
  assert.equal(resolveStreamQuality('standard', { apple: false, opus: true }).lossless, false);
  assert.equal(resolveStreamQuality('nope', { apple: true, opus: false }).format, 'aac');
});

test('Pure Audio reports processing off even when an equalizer or sound effect is saved', () => {
  const dsp = normalizeDSP({ ...DSP_DEFAULTS, enabled: true, eqEnabled: true, pureAudio: true, bands: DSP_DEFAULTS.bands.map((b, i) => ({ ...b, gain: i === 0 ? 6 : 0 })) });
  assert.equal(isDSPActive({ ...dsp, pureAudio: false }), true);
  assert.equal(isDSPActive(dsp), false, 'Pure Audio must disable DSP so instant start and gapless stay active');
  setDSP(dsp);
  assert.equal(fx.needsAudioGraph({ ...fx.DEFAULTS, reverb: 0.4 }), false, 'Pure Audio must bypass Web Audio graph even with saved effects');
  setDSP({ ...DSP_DEFAULTS });
  const stages = signalStages({ dsp, source: { kind: 'ytrelay', mime: 'audio/webm', bitrate: 160000 }, audioContext: 'running' });
  assert.equal(stages.find((s) => s.name === 'Processing').state, 'off');
  assert.match(stages.find((s) => s.name === 'Processing').detail, /Pure Audio/);
  assert.equal(stages.find((s) => s.name === 'Decoder').state, 'reported');
  assert.match(stages.find((s) => s.name === 'Browser output').detail, /not exposed/);
  assert.equal(plannedHeadroom(dsp).active, false);
});

test('headroom pulls the preamp down when the equalizer boosts', () => {
  const dsp = normalizeDSP({
    ...DSP_DEFAULTS,
    enabled: true,
    eqEnabled: true,
    bands: DSP_DEFAULTS.bands.map((b, i) => ({ ...b, gain: i === 0 ? 9 : 0 })),
  });
  const plan = plannedHeadroom(dsp);
  assert.equal(plan.active, true);
  assert.equal(plan.peakDb, 9);
  assert.ok(plan.compensationDb < 0);
  assert.ok(plan.preampDb < 0);
});

test('a sound file rejects markup and keeps the equalizer', () => {
  const saved = normalizeDSP({ ...DSP_DEFAULTS, enabled: true, eqEnabled: true, preampDb: -3 });
  const pack = exportAudioPack(saved);
  assert.equal(pack.app, 'spotplus-audio');
  assert.equal(importAudioPack(JSON.stringify(pack)).preampDb, -3);
  assert.throws(() => importAudioPack('<script>'), /not a Spot\+ sound file/);
  assert.throws(() => importAudioPack(JSON.stringify({ app: 'other', version: 1, dsp: {} })), /Choose a Spot\+ sound file/);
});

test('an idle signal path says Unknown instead of inventing a source', () => {
  const stages = signalStages({});
  assert.equal(stages[0].state, 'unknown');
  assert.match(stages[0].detail, /Unknown/);
});
