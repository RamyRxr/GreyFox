import { create } from 'zustand';

import type { RecordedPoint } from '@/db/repositories/cardio';
import type { AlertLedger, CardioTarget, RecordingClock, Rejection, TrackState } from '@/lib';
import type { CardioKind } from '@/types';

/**
 * Where the location stream stands, so a distance that is not moving always
 * has a stated reason.
 *
 * - `requesting` — the permission prompt is up.
 * - `denied` — refused. Time still records; distance and route cannot.
 * - `unavailable` — granted, but the phone would not start location updates.
 * - `searching` — subscribed, with no fix good enough to use yet.
 * - `tracking` — receiving usable fixes.
 * - `paused` — updates stopped on purpose.
 */
export type GpsState =
  | 'requesting' | 'denied' | 'unavailable' | 'searching' | 'tracking' | 'paused';

export interface ActiveRecording {
  /** The `cardio_sessions` row written at Start. */
  sessionId: string;
  typeId: string;
  typeName: string;
  kind: CardioKind;
  target: CardioTarget;
  /** Fixed at Start, so the live calories do not change under the runner. */
  weightKg: number;
  /** True when no weight was logged and the 70 kg default is standing in. */
  weightIsDefault: boolean;
  /** Epoch ms. */
  startedAt: number;
  clock: RecordingClock;
  /** The distance rule's running state — see `acceptFix`. */
  track: TrackState;
  /** Every accepted fix, in order: the route, and what the charts are built from. */
  points: readonly RecordedPoint[];
  gps: GpsState;
  /**
   * The phone refused the background service and a foreground watcher is
   * standing in: fixes stop when the screen does. Said on screen, because a
   * route with a hole in it and no explanation looks like a broken tracker.
   */
  foregroundOnly: boolean;
  /** The last write of the route or totals failed. Cleared by the next one that works. */
  saveFailing: boolean;
  /**
   * The km and target alerts already announced — so nothing is announced
   * twice. Rebuilt from the saved route when a killed session is put back.
   */
  ledger: AlertLedger;
  /** The latest alert, for the live window's banner. */
  lastAlert: { text: string; at: number } | null;
  /**
   * Notifications cannot be posted — refused, or failed — so alerts are shown
   * and spoken in the app only. Said on the live window.
   */
  alertsOnlyInApp: boolean;
  /** Accuracy of the most recent fix, accepted or not. Null before the first. */
  accuracyM: number | null;
  lastRejection: Rejection | null;
}

interface CardioRecordingState {
  /** The session being recorded, or null. There is only ever one. */
  active: ActiveRecording | null;
}

/**
 * The cardio session in progress.
 *
 * **In a store, not in a screen**, for the reason the gym rest timer is: the
 * live window can be closed with its X while the run goes on, and the Today
 * tab, the cardio page and the window all need to see the same session. State
 * inside the window would die with it, and so would the run.
 *
 * Only state lives here. What changes it — the location stream, the database
 * writes, Pause and Finish — is in `features/cardio/recorder.ts`, which is the
 * only writer. Screens read.
 */
export const useCardioRecording = create<CardioRecordingState>(() => ({ active: null }));
