import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { UI_STYLES, normalizeUISettings } from '../js/ui-engine.js';
import { matchRule, RULE_PRESETS } from '../js/interface-rules.js';
import { exportPack, importPack } from '../js/theme-pack.js';
import { coverAlbums, visibleWindow } from '../js/cover-flow.js';

const FAMILIES = ['carry', 'disc', 'poster', 'stick', 'mono', 'cartridge', 'tile', 'cross', 'tonal', 'glyph', 'float', 'journal', 'desk', 'bloom', 'bitmap', 'paper'];

test('the interface collection is registered and named as Spot+', async () => {
  const [html, sw, shared, css] = await Promise.all([
    readFile('index.html', 'utf8'),
    readFile('sw.js', 'utf8'),
    readFile('css/ui-shared.css', 'utf8'),
    readFile('css/ui-infinity.css', 'utf8'),
  ]);
  assert.match(html, /ui-infinity\.css/);
  assert.match(sw, /ui-infinity\.css/);
  for (const id of FAMILIES) {
    assert.equal(UI_STYLES[id].collection === 'Retro' || UI_STYLES[id].collection === 'Modern', true, id);
    assert.match(shared, new RegExp(`data-ui=${id}`));
    assert.match(css, new RegExp(`data-ui=${id}`));
    assert.doesNotMatch(UI_STYLES[id].name, /walkman|zune|ipod|sony|microsoft|nothing phone|pixel phone/i);
  }
  const silver = normalizeUISettings({ uiStyle: 'carry-silver' });
  assert.equal(silver.uiStyle, 'carry-silver');
});

test('all Pocket and Stick finishes are wired in UI_STYLES and CSS', async () => {
  const [pocketCss, infinityCss] = await Promise.all([
    readFile('css/ui-pocket.css', 'utf8'),
    readFile('css/ui-infinity.css', 'utf8'),
  ]);
  const pocketFinishes = Object.values(UI_STYLES).filter((s) => s.skin === 'pocket' && s.color);
  const stickFinishes = Object.values(UI_STYLES).filter((s) => s.skin === 'stick' && s.color);
  assert.ok(pocketFinishes.length >= 14, `expected at least 14 Pocket color finishes, got ${pocketFinishes.length}`);
  assert.ok(stickFinishes.length >= 13, `expected at least 13 Stick color finishes, got ${stickFinishes.length}`);
  for (const s of pocketFinishes) {
    assert.match(s.color, /^[a-z]+$/, s.id);
    assert.ok(s.swatch, `${s.id} should define a swatch`);
    assert.equal(normalizeUISettings({ uiStyle: s.id }).uiStyle, s.id);
    assert.match(pocketCss, new RegExp(`\\[data-pocket=${s.color}\\]`), s.id);
    assert.match(pocketCss, new RegExp(`\\.ui-mini-pocket-${s.color}\\b`), s.id);
  }
  for (const s of stickFinishes) {
    assert.match(s.color, /^[a-z]+$/, s.id);
    assert.ok(s.swatch, `${s.id} should define a swatch`);
    assert.equal(normalizeUISettings({ uiStyle: s.id }).uiStyle, s.id);
    assert.match(infinityCss, new RegExp(`body\\[data-ui=stick\\]\\[data-finish=${s.color}\\]`), s.id);
    assert.match(infinityCss, new RegExp(`\\.ui-mini-stick-${s.color}\\b`), s.id);
  }
});

test('automatic looks match one condition and ignore the rest', () => {
  assert.equal(matchRule(RULE_PRESETS['night-paper'], { hour: 23 }), 'paper');
  assert.equal(matchRule(RULE_PRESETS['night-paper'], { hour: 10 }), null);
  assert.equal(matchRule(RULE_PRESETS['phone-stick'], { hour: 10, narrow: true }), 'stick');
  assert.equal(matchRule(RULE_PRESETS.off, { hour: 23 }), null);
  assert.equal(matchRule([{ when: 'wide', style: 'desk', priority: 2 }, { when: 'night', style: 'paper', priority: 1 }], { hour: 23, wide: true }), 'paper');
});

test('a theme file is data and cannot carry markup', () => {
  const allowed = Object.keys(UI_STYLES);
  const pack = exportPack({ uiStyle: 'paper', themePreset: 'pine', themeMode: 'dark', drivingMode: true }, allowed);
  assert.equal(pack.format, 'spotplus-theme');
  assert.equal(importPack(JSON.stringify(pack), allowed).uiStyle, 'paper');
  assert.throws(() => importPack('{"format":"spotplus-theme","version":1,"uiStyle":"<script>"}', allowed));
  assert.throws(() => importPack('not json', allowed));
});

test('album flow keeps a short unique window', () => {
  const albums = coverAlbums([
    { id: '1', albumId: 'a', album: 'One', artist: 'A', cover: 'https://example.test/1.jpg' },
    { id: '2', albumId: 'a', album: 'One', artist: 'A', cover: 'https://example.test/1.jpg' },
    { id: '3', album: 'Two', artist: 'B' },
  ]);
  assert.equal(albums.length, 2);
  assert.equal(visibleWindow(albums, 0, 3).length, 2);
  assert.equal(visibleWindow(albums, 0, 3)[0].offset, 0);
});
