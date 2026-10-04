import { pickingOrder, recentFoodIds } from '../food-picking';

describe('recentFoodIds', () => {
  const meals = [
    { id: 'm1', entryDate: '2026-10-01', createdAt: '2026-10-01T08:00:00.000Z' },
    { id: 'm2', entryDate: '2026-10-03', createdAt: '2026-10-03T08:00:00.000Z' },
    { id: 'm3', entryDate: '2026-10-03', createdAt: '2026-10-03T13:00:00.000Z' },
    // Logged today, but for a day last week: it was eaten then, not now.
    { id: 'm4', entryDate: '2026-09-25', createdAt: '2026-10-03T20:00:00.000Z' },
  ];
  const items = [
    { mealId: 'm1', foodId: 'oats' },
    { mealId: 'm2', foodId: 'eggs' },
    { mealId: 'm2', foodId: 'toast' },
    { mealId: 'm3', foodId: 'rice' },
    { mealId: 'm3', foodId: 'eggs' },
    { mealId: 'm4', foodId: 'pizza' },
  ];

  it('lists foods by the day they were last eaten, newest first', () => {
    expect(recentFoodIds(meals, items, 10)).toEqual(['rice', 'eggs', 'toast', 'oats', 'pizza']);
  });

  it('names each food once, at its most recent', () => {
    const ids = recentFoodIds(meals, items, 10);
    expect(ids.filter((id) => id === 'eggs')).toHaveLength(1);
  });

  it('stops at the limit', () => {
    expect(recentFoodIds(meals, items, 2)).toEqual(['rice', 'eggs']);
  });

  it('ignores items whose meal is gone', () => {
    expect(recentFoodIds([], items, 10)).toEqual([]);
  });
});

describe('pickingOrder', () => {
  const foods = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));

  it('puts pinned first in pin order, then recent, then the rest in list order', () => {
    const order = pickingOrder(foods, ['d', 'b'], ['e', 'b', 'a']).map((food) => food.id);
    expect(order).toEqual(['d', 'b', 'e', 'a', 'c']);
  });

  it('skips ids that are not in the list', () => {
    const order = pickingOrder(foods, ['zz'], ['yy', 'c']).map((food) => food.id);
    expect(order).toEqual(['c', 'a', 'b', 'd', 'e']);
  });

  it('leaves the list as it was with nothing pinned or recent', () => {
    expect(pickingOrder(foods, [], []).map((food) => food.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
