import { DevSettings } from 'react-native';

/**
 * Starts the app's JavaScript again, as if it had just been opened. Resolves
 * `false` when this build cannot, and the screen asks for it to be reopened.
 *
 * After a restore or "Delete all data" every screen still holds queries
 * against a database connection that has been closed, so carrying on is not
 * an option. An installed app restarts through `expo-updates`; a development
 * build has updates switched off and restarts through the developer menu's
 * own reload instead.
 *
 * **`expo-updates` is loaded here, at the moment of restarting, not at the
 * top of the file.** A build made before it was added has no native half for
 * it, and importing it at load time threw while the app was starting — every
 * screen reaches this file. Asked for inside the `try`, a build without it
 * simply falls through to the next way.
 */
export async function restartApp(): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberately late; see above.
    const Updates: typeof import('expo-updates') = require('expo-updates');
    await Updates.reloadAsync();
    return true;
  } catch {
    // Not available in this build; try the development reload below.
  }
  if (__DEV__) {
    DevSettings.reload();
    return true;
  }
  return false;
}
