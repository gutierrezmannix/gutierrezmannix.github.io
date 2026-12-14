#!/usr/bin/env node
// Writes src/themes/themes.css and src/themes/picker.json from src/themes/themes.mjs, src/themes/skeleton.mjs and
// src/theme-fonts/fonts.json. tools/shell_themes.py (run by tools/build.py) puts them into the page.
//   node calculator/tools/themes/build-themes.mjs          write the files
//   node calculator/tools/themes/build-themes.mjs --check  exit 1 when they are out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { THEMES } from '../../src/themes/themes.mjs';
import { themeCss, pickerData } from '../../src/themes/skeleton.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fonts = JSON.parse(readFileSync(join(ROOT, 'src/theme-fonts/fonts.json'), 'utf8'));
const files = {
  'src/themes/themes.css': themeCss(THEMES, fonts),
  'src/themes/picker.json': JSON.stringify(pickerData(THEMES), null, 1) + '\n'
};
let stale = 0;
for (const [rel, text] of Object.entries(files)) {
  const p = join(ROOT, rel);
  let old = ''; try { old = readFileSync(p, 'utf8'); } catch (e) { /* new */ }
  if (old === text) continue;
  stale++;
  if (process.argv.includes('--check')) console.error('out of date: ' + rel);
  else { writeFileSync(p, text); console.log('wrote ' + rel + ' (' + text.length + ' bytes)'); }
}
if (process.argv.includes('--check') && stale) process.exit(1);
if (!stale) console.log('themes: up to date');
