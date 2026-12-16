import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutId, layoutStyles, styleGroup } from '../js/ui-engine.js';

test('a finish belongs to its layout, and the settings list does not repeat finishes', () => {
  assert.equal(layoutId('pocket-blue'), 'pocket');
  assert.equal(styleGroup('pocket-gold'), 'classic');
  assert.equal(styleGroup('original'), 'spotplus');
  assert.equal(styleGroup('paper-black'), 'modern');
  assert.equal(styleGroup('carry-silver'), 'retro');
  const ids = layoutStyles().map((s) => s.id);
  assert.equal(ids.filter((id) => id.startsWith('pocket')).length, 1);
  assert.ok(ids.includes('original') && ids.includes('spotplus') && ids.includes('pocket'));
  assert.equal(ids.includes('pocket-blue'), false);
});

test('Studio has ten independent layouts, with no duplicates in the gallery', async () => {
  const {browseLayouts, normalizeUISettings} = await import('../js/ui-engine.js');
  const ids = browseLayouts('', 'studio').map(s => s.id);
  assert.equal(new Set(ids).size, 10);
  for (const uiStyle of ids) {
    assert.equal(normalizeUISettings({uiStyle}).uiStyle, uiStyle);
    assert.equal(browseLayouts().filter(s => s.id === uiStyle).length, 1);
  }
});

test('search can reach a specific finish without filling the gallery with swatches', async () => {
  const {browseLayouts} = await import('../js/ui-engine.js');
  assert.deepEqual(browseLayouts('  GrEeN neon ').map(s => s.id), ['pocket-oledgreen', 'wave-oledgreen']);
  assert.equal(browseLayouts('AMOLED', 'classic').filter(s => s.glass).length, 16);
  assert.equal(browseLayouts('pocket').filter(s => s.color).length, 0);
  assert.deepEqual(browseLayouts('no-such-layout'), []);
});

test('Pocket, Stick and Wave color pickers include the original and every finish', async () => {
  const {layoutColors, UI_STYLES} = await import('../js/ui-engine.js');
  for (const [base, total] of [['pocket', 23], ['stick', 14], ['wave', 16]]) {
    const choices = layoutColors(base);
    assert.equal(choices[0].id, base);
    assert.equal(new Set(choices.map(f => f.id)).size, total);
    assert.ok(choices.every(f => f.swatch && layoutId(f.id) === base));
    assert.deepEqual(layoutColors(choices.at(-1).id), choices);
    assert.ok(Object.values(UI_STYLES).filter(f => f.skin === base).every(f => choices.includes(f)));
  }
  assert.equal(layoutColors('pocket').filter(f => f.glass).length, 8);
});

test('Wave colors keep the waveform layout and a specific search finds just that player', async () => {
  const {browseLayouts, layoutColors, applyUIEngine} = await import('../js/ui-engine.js');
  assert.deepEqual(browseLayouts('Wave Neon Green').map(s => s.id), ['wave-oledgreen']);
  const node = () => ({dataset:{}, style:{setProperty(){}}});
  const doc = {body:node(), documentElement:node()};
  for (const option of layoutColors('wave')) {
    applyUIEngine({uiStyle:option.id}, {doc, storage:null});
    assert.equal(doc.body.dataset.ui, 'wave');
    assert.equal(doc.body.dataset.finish, option.color);
  }
  applyUIEngine({uiStyle:'original'}, {doc, storage:null});
  assert.equal(doc.body.dataset.finish, undefined);
});
