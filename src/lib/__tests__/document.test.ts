import { parseDocument } from '../document';

/**
 * The privacy policy is shown in the app straight from its Markdown file, so
 * a mis-read line is a sentence missing from a legal text, or two run into
 * one — and the screen would still look fine.
 */
describe('parseDocument', () => {
  const text = [
    '# A policy',
    '',
    'Last updated: today.',
    '',
    '## What is kept',
    '',
    'Everything you log stays',
    'on your phone.',
    '',
    '- Location, only while recording.',
    '- Notifications, for run alerts and',
    '  the daily reminder.',
    '',
    '## Deleting it',
    '',
    'Settings, then Delete all data.',
  ].join('\n');

  it('reads the title, the opening and each section in order', () => {
    const document = parseDocument(text);
    expect(document.title).toBe('A policy');
    expect(document.intro).toEqual(['Last updated: today.']);
    expect(document.sections.map((section) => section.heading)).toEqual(['What is kept', 'Deleting it']);
  });

  it('joins a wrapped paragraph and a wrapped point back into one each', () => {
    expect(parseDocument(text).sections[0].blocks).toEqual([
      { kind: 'paragraph', text: 'Everything you log stays on your phone.' },
      { kind: 'point', text: 'Location, only while recording.' },
      { kind: 'point', text: 'Notifications, for run alerts and the daily reminder.' },
    ]);
  });

  it('reads Windows line endings the same', () => {
    expect(parseDocument(text.replace(/\n/g, '\r\n'))).toEqual(parseDocument(text));
  });

  it('keeps a line it has no rule for as text rather than dropping it', () => {
    const document = parseDocument('## Notes\n\n### A smaller heading\n\n> quoted');
    expect(document.sections[0].blocks).toEqual([
      { kind: 'paragraph', text: '### A smaller heading' },
      { kind: 'paragraph', text: '> quoted' },
    ]);
  });
});
