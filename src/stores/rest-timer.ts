import { useEffect } from 'react';
import { create } from 'zustand';

interface RestTimer {
  /** Seconds left. Null when no timer is set at all. */
  remaining: number | null;
  duration: number;
  /** Held, with `remaining` intact. Distinct from having no timer. */
  paused: boolean;
  /**
   * Counts up every time the timer is started or restarted.
   *
   * Restarting a running timer changes none of the other fields — same
   * duration, still active, still unpaused — so an effect watching them
   * cannot tell it happened, and the ring kept sweeping from wherever it
   * was instead of snapping back to full. This is what it watches.
   */
  runId: number;
  start: (seconds: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  tick: () => void;
}

/**
 * The gym rest timer.
 *
 * It lives in a store rather than in the screen because it has to keep running
 * while the user navigates away — checking Today between sets must not reset
 * the countdown. Screen state would be destroyed on unmount; this is not.
 *
 * **Pause is not stop.** An earlier version had only `stop`, so the pause
 * button cleared `remaining` and the timer restarted from full on the next
 * press. Pausing now holds the remaining seconds and only `stop` discards
 * them — which is what the two words mean.
 *
 * The interval is owned by `useRestTimerTick`, mounted once at the root, so
 * the countdown continues with no screen mounted at all.
 */
export const useRestTimer = create<RestTimer>((set, get) => ({
  remaining: null,
  duration: 90,
  paused: false,
  runId: 0,

  start: (seconds) =>
    set((state) => ({
      remaining: seconds,
      duration: seconds,
      paused: false,
      runId: state.runId + 1,
    })),

  pause: () => set((state) => (state.remaining === null ? state : { paused: true })),

  resume: () => set((state) => (state.remaining === null ? state : { paused: false })),

  stop: () => set({ remaining: null, paused: false }),

  tick: () => {
    const { remaining, paused } = get();
    if (remaining === null || paused) return;
    set({ remaining: remaining <= 1 ? null : remaining - 1 });
  },
}));

/**
 * Drives the rest timer from the root, so it keeps counting no matter which
 * screen is mounted — the whole point of a rest timer is that you can leave
 * the set-logger and come back to it.
 *
 * The interval only exists while a timer is actually running.
 */
export function useRestTimerTick() {
  const running = useRestTimer((state) => state.remaining !== null && !state.paused);
  const tick = useRestTimer((state) => state.tick);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [running, tick]);
}
