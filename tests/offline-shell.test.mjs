// Every script the app can load must be in the service worker's offline list (sw.js SHELL). A missing one breaks
// the installed app: the shell is served from its cache, the missing module is fetched from the network, and offline
// (or mid-update, when the network copy is a different release) the import fails or mixes versions.
// 2.2.50: js/seamless-stream.js (imported by player.js) was missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('every module reachable from the app is in the offline shell', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  const shell = new Set([...sw.matchAll(/'\.\/(js\/[^']+\.js)'/g)].map((m) => m[1]));
  const seen = new Set();
  const stack = ['js/boot.js', 'js/shell.js', 'js/gate.js', 'js/app.js'];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file) || !fs.existsSync(file)) continue;
    seen.add(file);
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.{1,2}\/[^'"]+\.js)['"]/g)) stack.push(path.normalize(path.join(path.dirname(file), m[1])));
  }
  assert.ok(seen.size > 50, `module graph looks too small (${seen.size})`);
  const missing = [...seen].filter((f) => !shell.has(f)).sort();
  assert.deepEqual(missing, [], `add these to SHELL in sw.js: ${missing.join(', ')}`);
});
