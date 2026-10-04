import { choosePortions } from '../portion-editor';

describe('choosePortions', () => {
  const portions = [
    { foodId: 'rice', grams: '180' },
    { foodId: 'chicken', grams: '150' },
  ];

  it('keeps the weight already typed for a food that is still chosen', () => {
    expect(choosePortions(portions, ['rice', 'chicken'])).toEqual(portions);
  });

  it('adds a newly chosen food at 100 g, after the ones already there', () => {
    expect(choosePortions(portions, ['rice', 'chicken', 'broccoli'])).toEqual([
      ...portions,
      { foodId: 'broccoli', grams: '100' },
    ]);
  });

  it('drops a food that is no longer chosen', () => {
    expect(choosePortions(portions, ['chicken'])).toEqual([{ foodId: 'chicken', grams: '150' }]);
  });

  it('empties the meal when nothing is chosen', () => {
    expect(choosePortions(portions, [])).toEqual([]);
  });
});
