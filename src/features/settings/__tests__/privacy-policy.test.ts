import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseDocument } from '@/lib/document';

/**
 * The privacy policy makes promises about the app, and the app can change
 * under it without anyone rereading it. These hold the two that are written
 * down in config, where a change would otherwise make the policy false in
 * silence.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const POLICY = parseDocument(readFileSync(join(ROOT, 'docs', 'privacy-policy.md'), 'utf8'));
const APP = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;

/**
 * What each Android permission is, in the words the policy's Permissions
 * section uses — or `null` for one that touches no personal data.
 */
const DESCRIBED_AS: Record<string, string | null> = {
  ACCESS_COARSE_LOCATION: 'Location',
  ACCESS_FINE_LOCATION: 'Location',
  FOREGROUND_SERVICE: 'Location',
  FOREGROUND_SERVICE_LOCATION: 'Location',
  POST_NOTIFICATIONS: 'Notifications',
  // Lets the location service's background job be scheduled at all; it reads nothing.
  RECEIVE_BOOT_COMPLETED: null,
};

function section(heading: string): string {
  const found = POLICY.sections.find((candidate) => candidate.heading === heading);
  if (!found) throw new Error(`The policy has no "${heading}" section`);
  return found.blocks.map((block) => block.text).join('\n');
}

describe('the privacy policy', () => {
  it('explains every permission the app asks Android for', () => {
    const permissions: string[] = APP.android.permissions;
    const unexplained = permissions.filter((permission) => !(permission in DESCRIBED_AS));
    // A new permission needs a line in the policy, then an entry above.
    expect(unexplained).toEqual([]);

    const said = section('Permissions');
    for (const permission of permissions) {
      const words = DESCRIBED_AS[permission];
      if (words) expect(said).toContain(words);
    }
  });

  it('says Android does not back the app up only while that is true', () => {
    expect(APP.android.allowBackup).toBe(false);
    expect(section('What the app keeps, and where')).toContain('automatic app backup is switched off');
  });

  it('says how to delete everything', () => {
    expect(section('Deleting your data')).toContain('Delete all data');
  });
});
