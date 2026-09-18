import { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

/**
 * How a card moves when it is pinned, unpinned or deleted.
 *
 * `LinearTransition.springify()` is the important half: it animates the
 * *reorder* when a card jumps to the top of its section. A list that silently
 * reshuffles leaves you hunting for the thing you just pinned.
 *
 * Exit is quicker than entry, as everywhere else in this app: arriving should
 * be noticed, leaving should not.
 *
 * Lives in its own module because Foods & Meals and Gym both spread it onto
 * their cards, and two copies of a spring config drift the moment one is
 * tuned.
 */
export const CARD_MOTION = {
  layout: LinearTransition.springify().damping(20).stiffness(380).mass(0.8),
  entering: FadeIn.duration(200),
  exiting: FadeOut.duration(140),
};

/**
 * How a window resizes when what is in it grows or shrinks.
 *
 * A window's height is its contents' height, so opening a disclosure inside
 * one used to make the whole thing jump to a new size between two frames —
 * which reads as the window being replaced rather than as it growing. A spring
 * on the layout keeps the edges connected to what caused them to move.
 *
 * Softer and slower than `CARD_MOTION`: this moves the frame of everything on
 * screen, and the same spring that feels lively on a card feels nervous on a
 * whole window.
 */
export const WINDOW_MOTION = {
  layout: LinearTransition.springify().damping(22).stiffness(240).mass(0.9),
};

/**
 * How a panel that unfolds inside a form arrives and leaves.
 *
 * Plain fades, with the size change carried by the window's own layout spring
 * above — a panel that also slides is two motions describing one event, and
 * they never quite agree.
 */
export const PANEL_MOTION = {
  layout: LinearTransition.springify().damping(20).stiffness(320),
  entering: FadeIn.duration(200),
  exiting: FadeOut.duration(130),
};
