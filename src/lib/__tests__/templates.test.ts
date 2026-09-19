import { templateWasFollowed } from '../templates';

/**
 * Whether a session counts as a run of its template.
 *
 * Silent when wrong in the worst way: the number it feeds — a template's
 * "times done" — looks plausible at any value, so crediting too freely turns
 * "how often have I done Push A" into "how often have I opened Push A" with
 * nothing to show the difference.
 */
describe('templateWasFollowed', () => {
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  test('counts a session that kept everything', () => {
    expect(templateWasFollowed(eight, eight)).toBe(true);
  });

  test('counts a session one exercise short of the whole template', () => {
    // 7 of 8 is 0.875.
    expect(templateWasFollowed(eight, eight.slice(1))).toBe(true);
  });

  test('does not count a session three exercises short', () => {
    // 5 of 8 is 0.625 — the case in the brief.
    expect(templateWasFollowed(eight, eight.slice(3))).toBe(false);
  });

  test('counts exactly four fifths, because the line is inclusive', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(templateWasFollowed(five, ['a', 'b', 'c', 'd'])).toBe(true);
  });

  test('is not diluted by exercises added on top', () => {
    expect(templateWasFollowed(eight, [...eight, 'extra', 'another'])).toBe(true);
  });

  /*
    Swapping counts as removing. Eight in, eight done, but two of them are not
    the template's — that is six eighths of the template, and 0.75 is under
    the line however full the session looks.
  */
  test('does not count a session padded back up with substitutes', () => {
    const swapped = [...eight.slice(0, 6), 'sub1', 'sub2'];
    expect(templateWasFollowed(eight, swapped)).toBe(false);
  });

  test('is false for an empty template, which cannot be followed', () => {
    expect(templateWasFollowed([], ['a'])).toBe(false);
  });

  test('is false when nothing at all was performed', () => {
    expect(templateWasFollowed(eight, [])).toBe(false);
  });
});
