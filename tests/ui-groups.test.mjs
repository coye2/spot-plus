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
  assert.deepEqual(browseLayouts('  GrEeN neon ').map(s => s.id), ['pocket-oledgreen']);
  assert.equal(browseLayouts('AMOLED', 'classic').filter(s => s.glass).length, 8);
  assert.equal(browseLayouts('pocket').filter(s => s.color).length, 0);
  assert.deepEqual(browseLayouts('no-such-layout'), []);
});
