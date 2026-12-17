// Writes CHANGELOG.md from js/changelog.js so GitHub and the app always match.
import {writeFile} from 'node:fs/promises';
import {CHANGELOG} from '../js/changelog.js';
const md = ['# Changelog', '', 'Every Spot+ update. The app shows the newest ones in its “What’s new” screen.', '',
  ...CHANGELOG.flatMap(e => [`## ${e.version} — ${e.title}`, `_${e.date}_`, '', ...e.items.map(i => `- ${i}`), ''])].join('\n');
await writeFile(new URL('../CHANGELOG.md', import.meta.url), md);
await writeFile(new URL('../js/version.js', import.meta.url), `// Written by scripts/build-changelog.mjs from js/changelog.js: the version without loading the whole changelog.\nexport const APP_VERSION = ${JSON.stringify(CHANGELOG[0].version)};\n`);
console.log(`Wrote CHANGELOG.md (${CHANGELOG.length} releases, latest ${CHANGELOG[0].version})`);
