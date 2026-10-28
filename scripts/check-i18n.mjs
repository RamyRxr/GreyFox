#!/usr/bin/env node
/**
 * Fails if a screen still says something in English that should come from
 * `src/i18n`.
 *
 * The French dictionary is checked by the compiler — it must have every key
 * the English one has. This checks the other half: that a screen asks the
 * dictionary at all, instead of writing the words into its JSX. Run with
 * `npm run check:i18n`.
 *
 * It reads each file with the TypeScript parser, so text across several
 * lines and labels inside conditions are seen as what they are. It reports:
 *
 *   - text written between tags: <Text>Save</Text>
 *   - text in props that carry words: title, label, hint, placeholder,
 *     subtitle, caption, accessibilityLabel… — and object keys of those names
 *   - the title, message and buttons of `Alert.alert`
 *   - `new Error('…')`, whose message the app shows when something fails
 *
 * A string counts only if it has letters left once units and names are taken
 * out (kg, km, kcal, GreyFox…). A line that is genuinely not for people —
 * an error no user sees — is skipped with `// i18n-ignore` on it or above it.
 *
 * Files still waiting for their page are listed in `scripts/i18n-pending.txt`
 * and skipped. The list only shrinks: a listed file with nothing left to
 * translate fails the check until it is taken off.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

const PENDING_FILE = join(ROOT, 'scripts', 'i18n-pending.txt');

/** Not screens: the dictionaries themselves, pure logic with English defaults, tests, generated data. */
const SKIP = [
  'src/i18n/',
  'src/lib/',
  'src/theme/',
  'src/types/',
  '/__tests__/',
  // The first-run seed's names are data, translated where they are shown.
  'src/db/seed.ts',
  'src/db/library-data.ts',
  'src/db/library-images.ts',
  'src/db/library-types.ts',
  'src/db/library-v1-names.ts',
  'src/features/settings/licences-data.ts',
];

/** Props and keys whose string values are read by people. */
const TEXT_KEYS = new Set([
  'title', 'subtitle', 'label', 'sub', 'hint', 'placeholder', 'caption', 'detail',
  'emptyHint', 'newLabel', 'accessibilityLabel', 'accessibilityHint', 'text', 'message',
  'description', 'confirmLabel', 'cancelLabel', 'deleteVerb', 'body', 'name',
]);

/** Words that read the same in both languages: units, and the names of things. */
const SAME_IN_EVERY_LANGUAGE = [
  'GreyFox', 'RepDB', 'repdb.co', 'USDA', 'OpenStreetMap', 'OpenFreeMap', 'MapLibre', 'Expo',
  'Google', 'Android', 'iOS', 'Phosphor', 'Drizzle', 'SQLite', 'Kcal', 'kcal', 'kg', 'km', 'h',
  'min', 'g', 'mg', 'L', 'ml', 'm', 's', 'km/h', 'min/km', 'OK', 'AM', 'PM',
];

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

const posix = (path) => relative(ROOT, path).split(sep).join('/');

/** Whether a piece of text still has words in it once the shared ones are gone. */
function hasWords(text) {
  let rest = ` ${text} `;
  for (const word of SAME_IN_EVERY_LANGUAGE) {
    rest = rest.replace(new RegExp(`(^|[^A-Za-z])${word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?=$|[^A-Za-z])`, 'g'), '$1');
  }
  return /[A-Za-zÀ-ÿ]{2,}/.test(rest);
}

/** The static text of a string literal or template, with `${…}` holes removed. */
function literalText(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ');
  }
  return null;
}

/** Every string literal inside an expression, not descending into functions. */
function literalsIn(node, found = []) {
  const text = literalText(node);
  if (text !== null) {
    found.push({ node, text });
    if (!ts.isTemplateExpression(node)) return found;
  }
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return found;
  // A call's arguments are its own business — `styles.x`, a route — except
  // the calls that produce words, which are their own findings anyway.
  ts.forEachChild(node, (child) => literalsIn(child, found));
  return found;
}

function check(path) {
  const source = readFileSync(path, 'utf8');
  const lines = source.split('\n');
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const findings = [];

  const ignored = (node) => {
    const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line;
    return /i18n-ignore/.test(lines[line] ?? '') || /i18n-ignore/.test(lines[line - 1] ?? '');
  };
  const report = (node, text) => {
    if (ignored(node) || !hasWords(text)) return;
    const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
    findings.push(`${posix(path)}:${line}  ${JSON.stringify(text.trim().replace(/\s+/g, ' ').slice(0, 70))}`);
  };

  const visit = (node) => {
    // <Text>Words</Text>
    if (ts.isJsxText(node)) report(node, node.text);

    // {cond ? 'Words' : 'Other'} as a child
    if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) {
      for (const { node: literal, text } of literalsIn(node.expression)) report(literal, text);
    }

    // title="Words", label={`Words ${x}`}
    // `name` is a route or an icon on a component — words only as an object key.
    const prop = node.name?.getText?.(file);
    if (ts.isJsxAttribute(node) && prop !== 'name' && TEXT_KEYS.has(prop) && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      if (value) for (const { node: literal, text } of literalsIn(value)) report(literal, text);
    }

    // { title: 'Words' } — tab options, alert buttons, notification content
    if (ts.isPropertyAssignment(node) && TEXT_KEYS.has(node.name.getText(file).replace(/['"]/g, ''))) {
      for (const { node: literal, text } of literalsIn(node.initializer)) report(literal, text);
    }

    // Alert.alert('Title', 'Message', …) and new Error('Message')
    const isAlert = ts.isCallExpression(node) && node.expression.getText(file) === 'Alert.alert';
    const isError = ts.isNewExpression(node) && node.expression.getText(file) === 'Error';
    if ((isAlert || isError) && node.arguments) {
      for (const argument of node.arguments.slice(0, 2)) {
        for (const { node: literal, text } of literalsIn(argument)) report(literal, text);
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(file);
  return findings;
}

const pending = existsSync(PENDING_FILE)
  ? readFileSync(PENDING_FILE, 'utf8').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
  : [];

const files = sourceFiles(join(ROOT, 'src'))
  .map(posix)
  .filter((path) => !SKIP.some((skip) => path.includes(skip)));

const failures = [];
const finished = [];
let waiting = 0;
for (const path of files) {
  const findings = check(join(ROOT, path));
  if (pending.includes(path)) {
    if (findings.length === 0) finished.push(path);
    else waiting += 1;
    continue;
  }
  failures.push(...findings);
}
const missing = pending.filter((path) => !files.includes(path));

if (process.argv.includes('--list')) {
  // Every file that still has English in it, pending or not — used to build the list.
  for (const path of files) if (check(join(ROOT, path)).length > 0) console.log(path);
  process.exit(0);
}

if (failures.length > 0) {
  console.error(`${failures.length} English string(s) outside src/i18n:\n`);
  for (const failure of failures) console.error(`  ${failure}`);
}
if (finished.length > 0) {
  console.error('\nTranslated — take these off scripts/i18n-pending.txt:');
  for (const path of finished) console.error(`  ${path}`);
}
if (missing.length > 0) {
  console.error('\nListed in scripts/i18n-pending.txt but no longer there:');
  for (const path of missing) console.error(`  ${path}`);
}
if (failures.length + finished.length + missing.length > 0) process.exit(1);

console.log(
  waiting === 0
    ? 'Every screen speaks through src/i18n.'
    : `Translated files are clean. ${waiting} file(s) still waiting for their page in scripts/i18n-pending.txt.`,
);
