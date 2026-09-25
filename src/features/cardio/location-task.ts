import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { CARDIO_LOCATION_TASK, ingestLocations, reportLocationError } from './recorder';

/**
 * The background task the location service delivers fixes to.
 *
 * **Defined at module scope, and imported by the root layout for that side
 * effect alone.** `expo-task-manager` requires a task to be defined before the
 * OS next delivers to it, and after a relaunch that can be before any screen
 * exists; a definition inside a component would not be there yet, and the
 * fixes would go nowhere.
 *
 * An `error` is the OS saying updates failed — location switched off, or
 * permission withdrawn mid-run. It is reported, so the live window says
 * location is unavailable instead of "searching" for fixes that are not
 * coming.
 */
TaskManager.defineTask<{ locations: LocationObject[] }>(
  CARDIO_LOCATION_TASK,
  async ({ data, error }) => {
    if (error) {
      reportLocationError();
      return;
    }
    if (!data) return;
    ingestLocations(data.locations);
  },
);
