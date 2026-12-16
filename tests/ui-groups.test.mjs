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
