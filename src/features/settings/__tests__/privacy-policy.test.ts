import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseDocument } from '@/lib/document';

/**
 * The privacy policy makes promises about the app, and the app can change
 * under it without anyone rereading it. These hold the two that are written
 * down in config, where a change would otherwise make the policy false in
 * silence.
 *
 * The French policy is a translation of the English one and makes the same
 * promises, so it is held to the same checks, in its own words.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const APP = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;

/** What each language calls the parts of the policy these checks read. */
interface PolicyWords {
  file: string;
  permissions: string;
  keeps: string;
  /** How the policy names each kind of permission. */
  location: string;
  notifications: string;
  backupOff: string;
  deleting: string;
  deleteAll: string;
}

const POLICIES: PolicyWords[] = [
  {
    file: 'privacy-policy.md',
    permissions: 'Permissions',
    keeps: 'What the app keeps, and where',
    location: 'Location',
    notifications: 'Notifications',
    backupOff: 'automatic app backup is switched off',
    deleting: 'Deleting your data',
    deleteAll: 'Delete all data',
  },
  {
    file: 'privacy-policy.fr.md',
    permissions: 'Autorisations',
    keeps: "Ce que l'application conserve, et où",
    location: 'Localisation',
    notifications: 'Notifications',
    backupOff: 'sauvegarde automatique des applications',
    deleting: 'Suppression de vos données',
    // The button's own label on the French screen.
    deleteAll: 'Supprimer toutes les données',
  },
];

/**
 * What each Android permission is — the key of the word the policy's
 * Permissions section uses for it — or `null` for one that touches no
 * personal data.
 */
const DESCRIBED_AS: Record<string, 'location' | 'notifications' | null> = {
  ACCESS_COARSE_LOCATION: 'location',
  ACCESS_FINE_LOCATION: 'location',
  FOREGROUND_SERVICE: 'location',
  FOREGROUND_SERVICE_LOCATION: 'location',
  POST_NOTIFICATIONS: 'notifications',
  // Lets the location service's background job be scheduled at all; it reads nothing.
  RECEIVE_BOOT_COMPLETED: null,
};

function sectionOf(file: string) {
  const policy = parseDocument(readFileSync(join(ROOT, 'docs', file), 'utf8'));
  return (heading: string): string => {
    const found = policy.sections.find((candidate) => candidate.heading === heading);
    if (!found) throw new Error(`${file} has no "${heading}" section`);
    return found.blocks.map((block) => block.text).join('\n');
  };
}

describe.each(POLICIES)('the privacy policy ($file)', (words) => {
  const section = sectionOf(words.file);

  it('explains every permission the app asks Android for', () => {
    const permissions: string[] = APP.android.permissions;
    const unexplained = permissions.filter((permission) => !(permission in DESCRIBED_AS));
    // A new permission needs a line in each policy, then an entry above.
    expect(unexplained).toEqual([]);

    const said = section(words.permissions);
    for (const permission of permissions) {
      const kind = DESCRIBED_AS[permission];
      if (kind) expect(said).toContain(words[kind]);
    }
  });

  it('says Android does not back the app up only while that is true', () => {
    expect(APP.android.allowBackup).toBe(false);
    expect(section(words.keeps)).toContain(words.backupOff);
  });

  it('says how to delete everything', () => {
    expect(section(words.deleting)).toContain(words.deleteAll);
  });
});

describe('the French privacy policy', () => {
  it('has the same sections, in the same order, as the English one', () => {
    const shape = (file: string) => {
      const policy = parseDocument(readFileSync(join(ROOT, 'docs', file), 'utf8'));
      return policy.sections.map((section) => section.blocks.map((block) => block.kind));
    };
    expect(shape('privacy-policy.fr.md')).toEqual(shape('privacy-policy.md'));
  });
});
