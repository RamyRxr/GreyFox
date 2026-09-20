/**
 * The theme, as one import.
 *
 * A barrel over two modules and nothing else. The values used to live here
 * with `export * from './provider'` bolted on the end, which meant
 * `provider.tsx` imported its own barrel and Metro reported a require cycle:
 * `index -> provider -> index`. Cycles are allowed and they are also how a
 * module ends up reading a token that has not been assigned yet — the
 * failure is a colour that is `undefined` at first paint, depending on which
 * file the bundler happened to evaluate first.
 *
 * Splitting the values into `tokens.ts` makes both arrows point the same way:
 * `index -> tokens`, `index -> provider -> tokens`.
 */
export * from './tokens';
export * from './provider';
