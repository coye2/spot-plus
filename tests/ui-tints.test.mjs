import test from 'node:test';
import assert from 'node:assert/strict';
const ui = await import('../js/ui-engine.js');

test('every layout without its own range of colors gets the twelve shared colors', () => {
  for (const s of ui.layoutStyles()) {
    if (['original', 'spotplus', 'pocket', 'wave', 'stick'].includes(s.id)) continue;
    const tints = ui.layoutColors(s.id).filter((c) => c.tint);
    assert.equal(tints.length, 12, s.id);
  }
  assert.equal(ui.layoutColors('pocket').filter((c) => c.tint).length, 0, 'Pocket keeps its own colors');
});

test('light layouts use the deeper shade, and text on a color stays readable', () => {
  assert.equal(ui.UI_STYLES['journal-t-mint'].swatch, '#007a52');
  assert.equal(ui.UI_STYLES['orbit-t-mint'].swatch, '#4fe3a8');
  assert.equal(ui.inkOn('#4fe3a8'), '#0b0b0b');
  assert.equal(ui.inkOn('#7b2ab8'), '#ffffff');
});

test('the four new layouts are registered and searchable', () => {
  for (const id of ['deck', 'pivot', 'terminal', 'polaroid']) assert.ok(ui.UI_STYLES[id], id);
  assert.ok(ui.browseLayouts('terminal').some((s) => s.id === 'terminal'));
  assert.ok(ui.browseLayouts('deck coral').some((s) => s.id === 'deck-t-coral'));
});
