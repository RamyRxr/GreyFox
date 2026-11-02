import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { restOverFeedback } from '@/features/native/haptics';
import {
  finishedJustNow, pauseRest, remainingAt, resumeRest, startRest, type RestClock,
} from '@/lib/rest-clock';

interface RestTimer {
  /** When it ends (running) or what it held (paused). Null when no timer is set. */
  clock: RestClock | null;
  /** Seconds left, read from `clock` at the last tick. Null when no timer is set. */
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
  /**
   * The end time of the last rest that ran out on its own, as opposed to
   * being stopped. Its notification is due and must not be cancelled; a
   * stopped rest's must be. See `useRestAlert`.
   */
  finishedAt: number | null;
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
 * **It keeps the end time, not a count** — see `lib/rest-clock.ts` for why a
 * count froze whenever the phone was locked. Each tick re-reads the clock, so
 * a tick that comes late, or after the app slept, is simply correct.
 *
 * **Pause is not stop.** Pausing holds the remaining seconds and only `stop`
 * discards them — which is what the two words mean.
 *
 * The interval is owned by `useRestTimerTick`, mounted once at the root, so
 * the countdown continues with no screen mounted at all.
 */
export const useRestTimer = create<RestTimer>((set, get) => ({
  clock: null,
  remaining: null,
  duration: 90,
  paused: false,
  runId: 0,
  finishedAt: null,

  start: (seconds) => {
    const clock = startRest(seconds, Date.now());
    set((state) => ({
      clock,
      remaining: seconds,
      duration: seconds,
      paused: false,
      runId: state.runId + 1,
    }));
  },

  pause: () => {
    const { clock } = get();
    if (clock === null) return;
    const held = pauseRest(clock, Date.now());
    set({ clock: held, remaining: held.heldSeconds, paused: true });
  },

  resume: () => {
    const { clock } = get();
    if (clock === null) return;
    set({ clock: resumeRest(clock, Date.now()), paused: false });
  },

  stop: () => set({ clock: null, remaining: null, paused: false }),

  tick: () => {
    const { clock, remaining } = get();
    if (clock === null || clock.endsAt === null) return;
    const now = Date.now();
    const left = remainingAt(clock, now);
    if (left !== null) {
      if (left !== remaining) set({ remaining: left });
      return;
    }
    // Over. Buzz only if the app was there to see it; a rest that ended while
    // the phone was locked has already rung through its notification.
    if (finishedJustNow(clock, now)) restOverFeedback();
    set({ clock: null, remaining: null, paused: false, finishedAt: clock.endsAt });
  },
}));

/**
 * Drives the rest timer from the root, so it keeps counting no matter which
 * screen is mounted — the whole point of a rest timer is that you can leave
 * the set-logger and come back to it.
 *
 * The interval only exists while a timer is actually running. Coming back to
 * the app ticks at once, so the clock is right the instant the screen is,
 * rather than up to a second later.
 */
export function useRestTimerTick() {
  const running = useRestTimer((state) => state.clock !== null && !state.paused);
  const tick = useRestTimer((state) => state.tick);

  useEffect(() => {
    if (!running) return;
    // A quarter-second tick: the clock is read, not counted, so a faster tick
    // only makes the digit change closer to the true second.
    const id = setInterval(tick, 250);
    const wake = AppState.addEventListener('change', (next) => {
      if (next === 'active') tick();
    });
    return () => {
      clearInterval(id);
      wake.remove();
    };
  }, [running, tick]);
}
