import { matchesQuery, rankMatches } from '../search';

describe('matchesQuery', () => {
  it('matches everything when the query is empty', () => {
    expect(matchesQuery('Banana', '   ')).toBe(true);
  });

  it('finds the words in any order', () => {
    expect(matchesQuery('Cheese, cheddar', 'cheddar cheese')).toBe(true);
  });

  it('needs every word, not just one', () => {
    expect(matchesQuery('Cheese, cheddar', 'cheddar milk')).toBe(false);
  });

  it('ignores case and accents', () => {
    expect(matchesQuery('Queso añejo cheese', 'ANEJO')).toBe(true);
  });

  it('treats commas in the query as spaces', () => {
    expect(matchesQuery('Beef, ground, 85% lean', 'beef,ground')).toBe(true);
  });

  it('matches part of a word', () => {
    expect(matchesQuery('Chicken breast', 'chick')).toBe(true);
  });
});

describe('rankMatches', () => {
  const names = [
    'Bread, egg',
    'Eggplant, raw',
    'Egg, whole, raw',
    'Eggnog',
    'Salad, egg',
  ];

  it('returns everything, in its own order, for an empty query', () => {
    expect(rankMatches(names, (name) => name, '')).toEqual(names);
  });

  it('puts names that start with the query first', () => {
    const ranked = rankMatches(names, (name) => name, 'egg');
    expect(ranked.slice(0, 3)).toEqual(['Eggplant, raw', 'Egg, whole, raw', 'Eggnog']);
  });

  it('keeps the list order among equally good matches', () => {
    const ranked = rankMatches(names, (name) => name, 'egg');
    expect(ranked.slice(3)).toEqual(['Bread, egg', 'Salad, egg']);
  });

  it('ranks a word-start match above a match inside a word', () => {
    const ranked = rankMatches(['Sweet potato', 'Potato, white'], (name) => name, 'tato');
    expect(ranked).toEqual(['Sweet potato', 'Potato, white']);
    const byWord = rankMatches(['Hot potato', 'Potatoes, mashed'], (name) => name, 'pot');
    expect(byWord).toEqual(['Potatoes, mashed', 'Hot potato']);
  });

  it('drops what does not match', () => {
    expect(rankMatches(names, (name) => name, 'nog')).toEqual(['Eggnog']);
  });
});
