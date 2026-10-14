/**
 * A plain Markdown document, read into the parts a screen draws.
 *
 * Only what the app's own documents use — a `#` title, `##` sections,
 * paragraphs and `-` lists — not Markdown at large. Anything else is kept as
 * the text it was written as, so a document that grows a feature this does
 * not know shows it literally rather than dropping it.
 */

export interface DocumentSection {
  heading: string;
  /** Paragraphs and list points, in order. */
  blocks: { kind: 'paragraph' | 'point'; text: string }[];
}

export interface ParsedDocument {
  title: string | null;
  /** Paragraphs before the first `##`. */
  intro: string[];
  sections: DocumentSection[];
}

export function parseDocument(markdown: string): ParsedDocument {
  const document: ParsedDocument = { title: null, intro: [], sections: [] };
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(' ');
    paragraph = [];
    const section = document.sections[document.sections.length - 1];
    if (section) section.blocks.push({ kind: 'paragraph', text });
    else document.intro.push(text);
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '') {
      flush();
    } else if (line.startsWith('## ')) {
      flush();
      document.sections.push({ heading: line.slice(3).trim(), blocks: [] });
    } else if (line.startsWith('# ') && document.title === null) {
      flush();
      document.title = line.slice(2).trim();
    } else if (line.startsWith('- ')) {
      flush();
      const point = { kind: 'point' as const, text: line.slice(2).trim() };
      const section = document.sections[document.sections.length - 1];
      if (section) section.blocks.push(point);
      else document.intro.push(point.text);
    } else {
      // A wrapped line belongs to the paragraph — or, straight after a point, to that point.
      const section = document.sections[document.sections.length - 1];
      const last = section?.blocks[section.blocks.length - 1];
      if (paragraph.length === 0 && last?.kind === 'point' && raw.startsWith('  ')) {
        last.text = `${last.text} ${line}`;
      } else {
        paragraph.push(line);
      }
    }
  }
  flush();
  return document;
}
