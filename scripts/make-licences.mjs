// Writes the open-source licences the app shows in Settings → About.
//
//   npm run make:licences
//
// Every package that ships with the app (`npm ls --omit=dev --all`), each
// with its own licence text: the file it publishes, or — for the few that
// publish none — the standard text of the licence it declares, naming its
// author. Most of these licences, MIT above all, ask that their notice travels
// with the software; this is how it does. Run it again whenever a dependency
// changes; a test fails if a direct dependency is missing from the output.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'src', 'features', 'settings', 'licences-data.ts');

function productionTree() {
  try {
    // `--long` adds each package's real folder: npm nests a copy under the package
    // that needs it when two versions are wanted, so the top level is not always it.
    return execSync('npm ls --omit=dev --all --json --long', { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 }).toString();
  } catch (error) {
    // `npm ls` exits non-zero over a peer-dependency warning while still printing the whole tree.
    if (error.stdout?.length) return error.stdout.toString();
    throw error;
  }
}

function collect(tree) {
  const found = new Map();
  const walk = (dependencies) => {
    for (const [name, info] of Object.entries(dependencies ?? {})) {
      if (!info.version || found.has(name)) continue;
      found.set(name, { version: info.version, path: info.path ?? join(ROOT, 'node_modules', name) });
      walk(info.dependencies);
    }
  };
  walk(tree.dependencies);
  return found;
}

function declaredLicence(manifest) {
  if (typeof manifest.license === 'string') return manifest.license;
  if (manifest.license?.type) return manifest.license.type;
  if (Array.isArray(manifest.licenses)) return manifest.licenses.map((entry) => entry.type).join(' OR ');
  return 'UNKNOWN';
}

function authorName(manifest, name) {
  const author = typeof manifest.author === 'string' ? manifest.author : manifest.author?.name;
  const plain = author?.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, '').trim();
  return plain || `the ${name} authors`;
}

function standardText(licence, holder) {
  if (licence === 'MIT') {
    return [
      `Copyright (c) ${holder}`,
      '',
      'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
      '',
      'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
      '',
      'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
    ].join('\n');
  }
  if (licence === 'Apache-2.0') {
    return [
      `Copyright ${holder}`,
      '',
      'Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at',
      '',
      'http://www.apache.org/licenses/LICENSE-2.0',
      '',
      'Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.',
    ].join('\n');
  }
  throw new Error(`No standard text for "${licence}" — add one, or check the package by hand.`);
}

/**
 * Licence files are wrapped at 80 columns for a terminal; on a phone those
 * breaks land mid-sentence. Each paragraph is joined back into one line —
 * except where a line starts a numbered or bulleted clause, which keeps its
 * own. Only whitespace changes; not a word of the licence does.
 */
function reflow(text) {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.split('\n').map((line) => line.trim()).filter(Boolean)
      .reduce((joined, line, index) => {
        if (index === 0) return line;
        return /^(\d+[.)]|[-*•]|\([a-z0-9]+\))\s/i.test(line) ? `${joined}\n${line}` : `${joined} ${line}`;
      }, ''))
    .filter(Boolean)
    .join('\n\n');
}

function licenceText(name, directory, manifest, licence) {
  const file = readdirSync(directory)
    .filter((entry) => /^(licen[cs]e|copying)([.-]|$)/i.test(entry))
    .sort((a, b) => a.length - b.length)[0];
  if (file) return reflow(readFileSync(join(directory, file), 'utf8').replace(/\r\n/g, '\n'));
  return standardText(licence, authorName(manifest, name));
}

const packages = [...collect(JSON.parse(productionTree())).entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([name, { version, path }]) => {
    const manifestPath = join(path, 'package.json');
    if (!existsSync(manifestPath)) throw new Error(`${name} is in the tree but not installed — run npm install.`);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const licence = declaredLicence(manifest);
    return { name, version, licence, text: licenceText(name, path, manifest, licence) };
  });

const body = packages.map((entry) => `  ${JSON.stringify(entry)},`).join('\n');
writeFileSync(OUT, `/**
 * Every open-source package that ships with GreyFox, with its licence.
 *
 * **Generated** by \`scripts/make-licences.mjs\` — never edit by hand; run
 * \`npm run make:licences\` after changing a dependency.
 */

export interface OpenSourceLicence {
  name: string;
  version: string;
  /** The licence the package declares, as an SPDX name: \`MIT\`, \`Apache-2.0\`… */
  licence: string;
  text: string;
}

export const OPEN_SOURCE_LICENCES: readonly OpenSourceLicence[] = [
${body}
];
`);

const tally = packages.reduce((counts, entry) => ({ ...counts, [entry.licence]: (counts[entry.licence] ?? 0) + 1 }), {});
console.log(`${packages.length} packages → ${OUT}`);
console.log(tally);
