import { Image } from 'expo-image';

import { eraseAllData } from '@/db/backup';
import { mapLibreModule, restartApp } from '@/features/native';

/**
 * "Delete all data", end to end: the caches first, then the database and
 * every photo and clip (`eraseAllData`), then a fresh start — the app comes
 * back exactly as a new install does, with the first-run defaults and the
 * starting library.
 *
 * **The caches are part of "all".** The image loader keeps its own copies of
 * the photos it has shown, and the map keeps the tiles of every area a route
 * was drawn over — a rough record of where the runs were. Neither is in the
 * database, so deleting the database alone would leave both behind. They go
 * first because they are the part that cannot be finished at the next launch.
 *
 * Resolves `false` when the app could not restart itself, and the screen asks
 * for it to be reopened; the deletion is complete by then either way.
 */
export async function eraseEverything(): Promise<boolean> {
  await Promise.allSettled([
    Image.clearDiskCache(),
    Image.clearMemoryCache(),
    mapLibreModule?.OfflineManager.clearAmbientCache() ?? Promise.resolve(),
  ]);
  eraseAllData();
  return restartApp();
}
