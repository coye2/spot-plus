import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {contrast, palette, presets} from '../js/themes.js';

const boot = new Script(readFileSync(new URL('../js/boot.js', import.meta.url), 'utf8'));
function launch(saved) {
  const colors = {};
  const style = {setProperty(key, value) { colors[key] = value; }};
  boot.runInNewContext({
    history: {}, navigator: {standalone: true},
    localStorage: {getItem: key => key === 'spotplus.chrome' ? JSON.stringify(saved) : null},
    document: {documentElement: {style, dataset: {}}, querySelector: () => ({}), write() {}},
  });
  return colors;
}

test('launch mark has readable contrast before the theme modules start', () => {
  for (const {id} of presets) {
    for (const themeMode of ['light', 'dark']) {
      const {canvas, accent} = palette({themePreset: id, themeMode});
      const colors = launch({canvas, launchAccent: accent});
      assert.equal(colors['--launch-bg'], canvas);
      assert.ok(contrast(colors['--launch-mark'], canvas) >= 4.5, id + ' ' + themeMode);
      if (contrast(accent, canvas) >= 4.5) assert.equal(colors['--launch-mark'], accent);
    }
  }
});

test('existing saved launch colors work without an accent or with a bad value', () => {
  for (const launchAccent of [undefined, 'invalid', '#8b292e']) {
    const colors = launch({status: '#8b292e', edge: '#761e21', launchAccent});
    assert.equal(colors['--launch-mark'], '#ffffff');
    assert.equal(colors['--launch-edge'], '#761e21');
  }
});
