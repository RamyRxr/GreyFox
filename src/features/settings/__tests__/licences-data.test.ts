import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { OPEN_SOURCE_LICENCES } from '../licences-data';

/**
 * The licences screen is generated, so it goes stale the moment a dependency
 * is added and `npm run make:licences` is forgotten — with nothing on screen
 * to say so.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

describe('the open-source licences', () => {
  it('list every package the app depends on directly', () => {
    const listed = new Set(OPEN_SOURCE_LICENCES.map((entry) => entry.name));
    const missing = Object.keys(manifest.dependencies).filter((name) => !listed.has(name));
    // Run `npm run make:licences`.
    expect(missing).toEqual([]);
  });

  it('carry a licence and its text for every package', () => {
    for (const entry of OPEN_SOURCE_LICENCES) {
      expect(entry.licence).not.toBe('UNKNOWN');
      expect(entry.text.trim()).not.toBe('');
    }
  });

  /*
    The app is closed source, so a licence that obliges it to publish its own
    code cannot ship in it. A dual licence with a permissive choice is fine —
    node-forge is BSD-3-Clause OR GPL-2.0, and is used under BSD.
  */
  it('include nothing that is only available under a copyleft licence', () => {
    const copyleftOnly = OPEN_SOURCE_LICENCES.filter((entry) => {
      const choices = entry.licence.replace(/[()]/g, '').split(/\s+OR\s+/);
      return choices.every((choice) => /GPL|EUPL|MPL|CDDL|EPL/i.test(choice));
    });
    expect(copyleftOnly.map((entry) => `${entry.name}: ${entry.licence}`)).toEqual([]);
  });
});
