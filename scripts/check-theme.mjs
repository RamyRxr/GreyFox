#!/usr/bin/env node
/**
 * Phase 3's guard rail: no colour outside the theme.
 *
 * The palette swap in Phase 1 was a one-file change, and that was only true
 * because no other file held a raw hex. Fourteen had crept in anyway — the
 * seed file carried a second copy of the whole palette, so a fresh install
 * and an upgraded one would have shown different colours for the same three
 * categories. Nothing caught it because nothing was looking.
 *
 * Run it in CI, or before a release. Exits non-zero with the offending lines.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const THEME = join(SRC, 'theme');
/** Route files: the components a navigator mounts and keeps mounted. */
const APP = join(SRC, 'app');

/** Six-digit hex, the form every colour in this app is written in. */
const HEX = /#[0-9a-fA-F]{6}\b/;

/**
 * The third way colour goes wrong: reaching past the semantic names.
 *
 * The ramp steps exist so `text`, `textMuted`, `textFaint` and `divider` can
 * be built from them. A component that takes one directly gets a value with
 * no promise attached — `neutral700` is 1.8:1 on a recessed fill in light and
 * 2.4:1 in dark, and three styles were writing *text* in it.
 *
 * Matched against `t.colors.neutral…` specifically, which is the `makeStyles`
 * form — so this sees style objects and nothing else. A bare `colors.neutral…`
 * is a JSX prop, and a ramp step is a perfectly reasonable pie slice, legend
 * swatch, gridline or ring track. Narrow on purpose: a guard that fires on
 * things that are fine is a guard people learn to skip.
 */
const RAMP_AS_TEXT = /\b(?:color|placeholderTextColor):\s*t\.colors\.neutral\d/;

/**
 * The second thing that silently defeats a palette swap: reading a colour
 * once, while the module is being imported.
 *
 * `colors` is a live binding that `applyColorScheme` reassigns. A `colors.x`
 * written inside JSX, or inside the function `makeStyles` is given, is read on
 * every render and therefore follows the scheme. A `colors.x` evaluated at
 * module scope is read exactly once — when `colors` is still the dark ramp —
 * and keeps that value for the life of the process.
 *
 * Three of these were live at once and none of them was visible as a bug:
 * chart gridlines frozen near-black on a near-white card, a panel divider the
 * same, and a colour picker offering dark-mode greys whose hex then went into
 * the database. All three looked like colours, just the wrong ones, which is
 * exactly the kind of wrong nobody reports.
 *
 * The check asks, of each `colors.` in a top-level declaration, whether it
 * sits inside something that defers it — an arrow body, a `function`, a
 * getter. See `eagerColourRead`.
 */
const TOP_LEVEL_DECL = /^(?:export\s+)?(?:const|let|var)\s/;
const MODULE_STYLESHEET = /^(?:export\s+)?const\s+\w+\s*=\s*StyleSheet\.create\(/;

/**
 * Does this declaration read `colors.` anywhere that is *not* deferred?
 *
 * **Per occurrence, not per declaration, and the difference is the whole
 * point.** The first version of this asked two questions of the same blob of
 * text — "does it mention `colors.`" and "does it contain a function" — and
 * passed the declaration if both were true. So a single object literal
 * holding a getter *and* a frozen sibling read would be waved through on the
 * strength of the getter, which is precisely the bug this guard exists to
 * catch, one property along:
 *
 * ```js
 * const chart = {
 *   get grid() { return colors.neutral800; },  // fine
 *   axis: colors.divider,                      // frozen — and unreported
 * };
 * ```
 *
 * So instead: walk the text, track which spans are inside a deferred body,
 * and only flag a `colors.` that falls outside all of them.
 *
 * A deferred span opens at `=>`, `function`, `get x(` or `set x(`. A braced
 * body closes with its brace. A concise arrow body — `build: (t) =>
 * t.colors.text,` — has no brace, so it closes at the next comma or semicolon
 * at its own depth.
 *
 * Known gap: an object shorthand method (`grid() { … }`) has no keyword to
 * key on and would be treated as eager. None exists in this codebase, and a
 * false *positive* is the safe direction for a guard — it asks a human to
 * look rather than staying quiet.
 */
function eagerColourRead(text) {
  const OPEN = '([{';
  const CLOSE = ')]}';

  let depth = 0;
  /**
   * Open deferred bodies, as `{ at, concise }`.
   *
   * A braced body ends with its brace. A *concise* arrow body has no brace to
   * end it — `build: (t) => t.colors.text,` — so it runs to the next comma or
   * semicolon at its own depth, whichever comes first. Without that, one
   * concise arrow early in an object literal would defer every property after
   * it, which is the same masking bug in a different costume.
   */
  const deferred = [];
  /** Waiting for a `{` to open a body — `function`, `get`, `set`, `=> {`. */
  let awaitingBrace = false;
  /** Just saw `=>`; the next non-space character decides which kind it is. */
  let awaitingArrow = false;
  let arrowDepth = 0;

  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];

    if (awaitingArrow && !/\s/.test(char)) {
      if (char === '{') awaitingBrace = true;
      else deferred.push({ at: arrowDepth, concise: true });
      awaitingArrow = false;
    }

    if (OPEN.includes(char)) {
      depth += 1;
      if (awaitingBrace && char === '{') {
        deferred.push({ at: depth, concise: false });
        awaitingBrace = false;
      }
      continue;
    }

    if (CLOSE.includes(char)) {
      depth -= 1;
      while (deferred.length > 0 && depth < deferred[deferred.length - 1].at) deferred.pop();
      continue;
    }

    if (char === ',' || char === ';') {
      const open = deferred[deferred.length - 1];
      if (open && open.concise && depth === open.at) deferred.pop();
      continue;
    }

    if (text.startsWith('=>', at)) {
      awaitingArrow = true;
      arrowDepth = depth;
      at += 1;
      continue;
    }

    if (/^(?:function\b|(?:get|set)\s+[\w$]+\s*\()/.test(text.slice(at))) {
      awaitingBrace = true;
      continue;
    }

    // `colors.` or `t.colors.` — the read itself, if nothing defers it.
    if (deferred.length === 0 && /^colors\s*\./.test(text.slice(at))) {
      const before = text[at - 1];
      // Not the tail of some other identifier, e.g. `categoryColors.`
      if (before === undefined || !/[\w$]/.test(before)) return true;
    }
  }

  return false;
}

/**
 * The fourth way colour goes wrong: rendering it without subscribing.
 *
 * `applyColorScheme` swaps the live `colors` object, but swapping it repaints
 * nothing on its own — a component shows the new values only when React
 * re-renders it. What subscribes a component is reading the theme context,
 * and in practice that means calling the hook `makeStyles` returns.
 *
 * For most components that is automatic: they are rendered by a parent that
 * does subscribe, so they re-render with it. **A route is the exception.**
 * The navigator keeps every screen mounted and re-renders one only when its
 * own state or a context it reads changes — so a screen that renders colour
 * but has no styles of its own is never told. It sits there holding the
 * scheme it was last painted in.
 *
 * That shipped: the Settings hub is a dozen rows and their icons with no
 * `StyleSheet` anywhere, so it subscribed to nothing, and changing the theme
 * from Settings → General left a page of light-mode icons on a dark page
 * until the app was reloaded.
 *
 * **Scoped to the default export of a file under `src/app/`**, which is
 * exactly the set of independently-mounted components. A narrower rule than
 * "any component" on purpose: the broad version flagged thirty-two things,
 * of which thirty were children that repaint with their parent anyway, and a
 * check that is wrong thirty times out of thirty-two is a check people learn
 * to skip.
 */
const ROUTE_DEFAULT = /^export\s+default\s+function\s+([A-Za-z0-9_]+)/m;
const RENDERS_JSX = /return\s*\(?\s*</;
const SUBSCRIBES = /\buseStyles\s*\(\)|\buseTheme\s*\(/;
const READS_COLOUR = /(?<![\w$.])colors\s*\./;

/** Comments are prose here, and prose names tokens. Strip before matching. */
function withoutComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

/**
 * The body of a file's default-exported route component.
 *
 * From its `export default function` to the next top-level declaration —
 * good enough, because a route component is always the last thing before the
 * file's helpers and its `useStyles`.
 */
function routeBody(source) {
  const code = withoutComments(source);
  const match = ROUTE_DEFAULT.exec(code);
  if (!match) return null;

  const after = code.slice(match.index + match[0].length);
  const next = after.search(/^(?:export\s+)?(?:function|const)\s/m);
  return {
    name: match[1],
    startLine: code.slice(0, match.index).split('\n').length,
    body: next === -1 ? after : after.slice(0, next),
  };
}

/**
 * Top-level declarations, as `{ startLine, text }`, by bracket depth.
 *
 * Depth is counted over the whole file rather than per line, so a declaration
 * spanning forty lines is still one unit — which is the only way to tell a
 * `colors.` at module scope from one nested inside a callback.
 */
function topLevelDeclarations(source) {
  const lines = source.split('\n');
  const found = [];
  let depth = 0;
  let current = null;

  lines.forEach((line, at) => {
    if (depth === 0 && current === null && TOP_LEVEL_DECL.test(line)) {
      current = { startLine: at + 1, text: '' };
    }
    if (current) current.text += `${line}\n`;

    for (const char of line) {
      if ('([{'.includes(char)) depth += 1;
      else if (')]}'.includes(char)) depth -= 1;
    }

    if (current && depth <= 0) {
      found.push(current);
      current = null;
      depth = 0;
    }
  });

  if (current) found.push(current);
  return found;
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const literals = [];
const frozen = [];
const rawRamp = [];
const unsubscribed = [];

/*
  The fifth way colour goes wrong: a compiler that caches what it reads.

  Everything above assumes a `colors.x` written in JSX is read again on every
  render — that is how one shared object repaints the whole app when the
  scheme changes. The React Compiler breaks that assumption without a sound.
  It memoises JSX and treats anything imported at module level as a constant,
  so `<CaretLeftIcon color={colors.text} />` was built once and reused after
  the theme had changed: every icon kept its old colour until a reload, while
  the stylesheets around it (which come from a hook, and so do count as
  changing) switched correctly. Checked here because the failure is invisible
  in every test and in either theme on its own — only the switch shows it.
*/
const appConfig = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8'));
const compilerOn = appConfig.expo?.experiments?.reactCompiler === true;

for (const path of walk(SRC)) {
  // The theme is where colour is allowed to be literal; tests seed fixtures.
  if (path.startsWith(THEME) || path.includes('__tests__')) continue;

  const source = readFileSync(path, 'utf8');
  const where = relative(ROOT, path);

  source.split('\n').forEach((line, at) => {
    if (HEX.test(line)) literals.push(`${where}:${at + 1}  ${line.trim()}`);
    if (RAMP_AS_TEXT.test(line)) rawRamp.push(`${where}:${at + 1}  ${line.trim()}`);
  });

  if (path.startsWith(APP)) {
    const route = routeBody(source);
    if (route
      && RENDERS_JSX.test(route.body)
      && READS_COLOUR.test(route.body)
      && !SUBSCRIBES.test(route.body)) {
      unsubscribed.push(`${where}:${route.startLine}  ${route.name}()`);
    }
  }

  for (const decl of topLevelDeclarations(source)) {
    const first = decl.text.split('\n')[0].trim();

    if (MODULE_STYLESHEET.test(first)) {
      frozen.push(`${where}:${decl.startLine}  ${first}   (use makeStyles)`);
      continue;
    }
    if (eagerColourRead(decl.text)) {
      frozen.push(`${where}:${decl.startLine}  ${first}   (read at import)`);
    }
  }
}

if (literals.length > 0) {
  console.error(`\n${literals.length} colour literal(s) outside src/theme:\n`);
  for (const offence of literals) console.error(`  ${offence}`);
  console.error('\nEvery colour belongs to a token. See docs/theming.md.\n');
}

if (frozen.length > 0) {
  console.error(`\n${frozen.length} colour(s) frozen at module scope:\n`);
  for (const offence of frozen) console.error(`  ${offence}`);
  console.error(
    '\n`colors` is reassigned by applyColorScheme, so a read at import keeps\n'
    + 'the dark ramp for good. Move it inside makeStyles, into JSX, or behind\n'
    + 'a function. See docs/theming.md.\n',
  );
}

if (rawRamp.length > 0) {
  console.error(`\n${rawRamp.length} text colour(s) taken from the raw ramp:\n`);
  for (const offence of rawRamp) console.error(`  ${offence}`);
  console.error(
    '\nThe neutral steps build the semantic tokens; they are not text colours\n'
    + 'themselves. Use text / textSecondary / textMuted / textFaint.\n',
  );
}

if (unsubscribed.length > 0) {
  console.error(`\n${unsubscribed.length} component(s) render colour without subscribing:\n`);
  for (const offence of unsubscribed) console.error(`  ${offence}`);
  console.error(
    '\nSwapping the palette does not repaint anything by itself. A component\n'
    + 'that renders `colors.x` but never reads the theme keeps the scheme\n'
    + 'it was last painted in. Call useTheme(), or take it as a prop.\n',
  );
}

if (compilerOn) {
  console.error(
    '\napp.json turns the React Compiler on (expo.experiments.reactCompiler).\n\n'
    + 'It treats the shared `colors` object as a constant and caches every JSX\n'
    + 'element that reads it, so switching between light and dark leaves icons\n'
    + 'and buttons in the old colours until the app reloads. Keep it off while\n'
    + 'colour is read from `colors` — see docs/theming.md.\n',
  );
}

if (literals.length > 0 || frozen.length > 0 || rawRamp.length > 0
  || unsubscribed.length > 0 || compilerOn) process.exit(1);

console.log(
  'Colour is clean: no literals outside src/theme, none frozen at module '
  + 'scope, no raw ramp steps used as text, every component that renders '
  + 'colour subscribes to the theme, and no compiler caches it.',
);
