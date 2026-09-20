#!/usr/bin/env node
/**
 * Phase 3's guard rail: no colour outside the theme.
 *
 * The palette swap in Phase 1 was a one-file change, and that was only true
 * because no other file held a raw hex. Fourteen had crept in anyway — the
 * seed file carried a second copy of the whole palette, so a fresh install
 * and an upgraded one would have shown different colours for the same three
 * categories. Nothing caught it because nothing was looking.
 *
 * Run it in CI, or before a release. Exits non-zero with the offending lines.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const THEME = join(SRC, 'theme');

/** Six-digit hex, the form every colour in this app is written in. */
const HEX = /#[0-9a-fA-F]{6}\b/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const offences = [];
for (const path of walk(SRC)) {
  // The theme is where colour is allowed to be literal; tests seed fixtures.
  if (path.startsWith(THEME) || path.includes('__tests__')) continue;

  readFileSync(path, 'utf8').split('\n').forEach((line, at) => {
    if (HEX.test(line)) offences.push(`${relative(ROOT, path)}:${at + 1}  ${line.trim()}`);
  });
}

if (offences.length > 0) {
  console.error(`\n${offences.length} colour literal(s) outside src/theme:\n`);
  for (const offence of offences) console.error(`  ${offence}`);
  console.error('\nEvery colour belongs to a token. See docs/theming.md.\n');
  process.exit(1);
}

console.log('No colour literals outside src/theme.');
