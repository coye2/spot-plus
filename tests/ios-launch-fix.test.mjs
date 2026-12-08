import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {needsReinstallTip, markTipSeen, isIOS} from '../js/ios-launch-fix.js';
const mem = () => { const s = {}; return {getItem: (k) => s[k] ?? null, setItem: (k, v) => { s[k] = String(v); }}; };

test('manifest has a stable bare id and a start_url that marks new installs', () => {
  const m = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url)));
  assert.equal(m.id, 'spot-plus');
  assert.match(m.start_url, /\?app=2#\/home$/);
});

test('icons added after the fix never see the tip, even when a later launch has no marker', () => {
  const st = mem();
  assert.equal(needsReinstallTip({search: '?app=2', standalone: true, ios: true, storage: st}), false);
  assert.equal(needsReinstallTip({search: '', standalone: true, ios: true, storage: st}), false);
});

test('old iPhone icons see it once; Safari tabs and other phones never do', () => {
  const st = mem();
  assert.equal(needsReinstallTip({search: '', standalone: false, ios: true, storage: st}), false);
  assert.equal(needsReinstallTip({search: '', standalone: true, ios: false, storage: st}), false);
  assert.equal(needsReinstallTip({search: '', standalone: true, ios: true, storage: st}), true);
  markTipSeen(st);
  assert.equal(needsReinstallTip({search: '', standalone: true, ios: true, storage: st}), false);
});

test('iPad desktop-mode user agents count as iOS', () => {
  assert.equal(isIOS('Mozilla/5.0 (Macintosh)', 'MacIntel', 5), true);
  assert.equal(isIOS('Mozilla/5.0 (Macintosh)', 'MacIntel', 0), false);
});
