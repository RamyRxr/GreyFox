/**
 * Searching a list by name.
 *
 * The libraries were a handful of a person's own foods, where "does the name
 * contain what I typed" was enough. A thousand foods named the way nutrition
 * tables name them — "Cheese, cheddar", "Queso añejo cheese" — need three
 * things that rule could not do:
 *
 * - **Words in any order.** "cheddar cheese" finds "Cheese, cheddar". Every
 *   word typed has to appear; the order they appear in does not matter.
 * - **No accents, no case.** "anejo" finds "añejo". Nobody types accents into
 *   a search box on a phone keyboard.
 * - **Best matches first.** "egg" matches "Egg, whole" and "Bread, egg"
 *   alike; the one that *starts* with egg is the one you meant.
 *
 * Pure, so it is tested on its own rather than through a screen.
 */

/** Lower-case, accents removed: "Añejo" → "anejo". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** The words of a query. Commas count as spaces, so "beef,ground" is two words. */
function words(query: string): string[] {
  return fold(query).split(/[\s,]+/).filter(Boolean);
}

/** True when every word of `query` appears in `text`. An empty query matches all. */
export function matchesQuery(text: string, query: string): boolean {
  const name = fold(text);
  return words(query).every((word) => name.includes(word));
}

/**
 * How well `text` matches, lowest first — or null for no match.
 *
 * 0: the name starts with the first word typed.
 * 1: every word typed starts a word of the name.
 * 2: every word typed is somewhere inside the name.
 */
function rankOf(text: string, query: string): number | null {
  const typed = words(query);
  const name = fold(text);
  if (!typed.every((word) => name.includes(word))) return null;
  if (name.startsWith(typed[0])) return 0;
  const nameWords = name.split(/[^a-z0-9%]+/).filter(Boolean);
  const startsWords = typed.every((word) => nameWords.some((part) => part.startsWith(word)));
  return startsWords ? 1 : 2;
}

/**
 * The items that match, best first, keeping the list's own order among equals.
 *
 * Keeping that order matters: the list arrives pinned-first, so among equally
 * good matches a pinned food still comes before one that is not. An empty
 * query returns the list untouched.
 */
export function rankMatches<T>(items: readonly T[], textOf: (item: T) => string, query: string): T[] {
  if (words(query).length === 0) return [...items];
  const ranked: { item: T; rank: number; at: number }[] = [];
  items.forEach((item, at) => {
    const rank = rankOf(textOf(item), query);
    if (rank !== null) ranked.push({ item, rank, at });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.at - b.at);
  return ranked.map((entry) => entry.item);
}
