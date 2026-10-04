import { createContext, useMemo, type ReactNode } from 'react';

import { useRows } from '@/db/live';
import * as nutrition from '@/db/repositories/nutrition';
import type { Food } from '@/types';

/** The assembled library, or null outside the provider. */
export const FoodsContext = createContext<Food[] | null>(null);

/**
 * Reads the food library once, for the whole app.
 *
 * **One subscription instead of one per screen part.** \`useFoods\` used to
 * run its own two live queries wherever it was called — the Today panels, the
 * meal totals behind them, the Graphs tab, the day pages — around eighteen
 * places at launch. At twenty foods that was invisible. With the starting
 * library it was eighteen reads of a thousand foods and six thousand values,
 * queued in front of everything else the screens were waiting for: Today's
 * figures arrived over a second later than without the library.
 *
 * Now the two queries run once, here, and every \`useFoods\` reads the same
 * array — which also means the same object everywhere, so anything memoised
 * on it recomputes once per change rather than once per caller.
 *
 * Mounted below the migration gate in \`app/_layout.tsx\`: the tables it reads
 * do not exist until the migrations have run.
 */
export function FoodsProvider({ children }: { children: ReactNode }) {
  const rows = useRows(nutrition.foodsQuery());
  const values = useRows(nutrition.foodNutritionQuery());
  const foods = useMemo(() => nutrition.assembleFoods(rows, values), [rows, values]);
  return <FoodsContext.Provider value={foods}>{children}</FoodsContext.Provider>;
}
