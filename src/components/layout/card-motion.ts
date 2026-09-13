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
