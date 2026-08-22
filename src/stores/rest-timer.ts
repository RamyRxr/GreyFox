import { create } from 'zustand';

interface RestTimer {
  /** Seconds left, or null when the timer is not running. */
  remaining: number | null;
  duration: number;
  start: (seconds: number) => void;
  stop: () => void;
  tick: () => void;
}

/**
 * The gym rest timer.
 *
 * It lives in a store rather than in the screen because it has to keep running
 * while the user navigates away — checking the Today tab between sets must not
 * reset the countdown. Screen state would be destroyed on unmount; this is not.
 *
 * The interval itself is owned by `useRestTimerTick`, mounted once at the root,
 * so the countdown continues with no screen mounted at all.
 */
export const useRestTimer = create<RestTimer>((set, get) => ({
  remaining: null,
  duration: 90,

  start: (seconds) => set({ remaining: seconds, duration: seconds }),
  stop: () => set({ remaining: null }),

  tick: () => {
    const { remaining } = get();
    if (remaining === null) return;
    set({ remaining: remaining <= 1 ? null : remaining - 1 });
  },
}));
