#!/usr/bin/env node
// Bundle budget gate — verifies the Kovina Performance Standard JS budgets against dist/.
// Usage: node scripts/check-bundle.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const manifestPath = join(ROOT, 'dist/.vite/manifest.json');
if (!existsSync(manifestPath)) {
  console.error('Missing dist/.vite/manifest.json — run `npm run build` first.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function gzipSize(file) {
  return gzipSync(readFileSync(join(ROOT, 'dist', file))).length;
}

function collect(entryKey) {
  const seen = new Set();
  const visit = (key) => {
    const entry = manifest[key];
    if (!entry || seen.has(key)) return;
    seen.add(key);
    for (const imp of entry.imports ?? []) visit(imp);
  };
  visit(entryKey);
  return [...seen].filter((key) => manifest[key].file.endsWith('.js'));
}

const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry);
if (!entryKey) {
  console.error('No entry point in manifest.');
  process.exit(1);
}

const homeChunk = 'src/ui/pages/DeskPage.tsx';
const editorChunk = 'src/ui/pages/EditorPage.tsx';

const homeKeys = new Set([entryKey, ...collect(homeChunk)]);
const editorKeys = new Set([entryKey, ...collect(editorChunk)]);

const homeJs = [...homeKeys].reduce((sum, key) => sum + gzipSize(manifest[key].file), 0);
const editorJs = [...editorKeys].reduce((sum, key) => sum + gzipSize(manifest[key].file), 0);

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

console.log('OpenDoodle bundle budget');
console.log(`  Desk route (first paint, gzip JS):   ${kb(homeJs)}  (budget 150 KB mobile / 200 KB desktop)`);
console.log(`  Editor route (loaded on draw, gzip): ${kb(editorJs)}  (budget 250 KB)`);

let failed = false;
if (homeJs > 150 * 1024) {
  console.error(`✗ Desk route JS ${kb(homeJs)} exceeds the 150 KB mobile budget.`);
  failed = true;
}
if (editorJs > 250 * 1024) {
  console.error(`✗ Editor route JS ${kb(editorJs)} exceeds the 250 KB route budget.`);
  failed = true;
}
if (!failed) console.log('✓ All JS budgets met.');
process.exit(failed ? 1 : 0);
