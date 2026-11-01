/**
 * Babel config — created solely so Drizzle's migrations can be bundled.
 *
 * The project had none, because SDK 53+ needs none: `babel-preset-expo` is the
 * default and applying it explicitly changes nothing. What does need declaring
 * is `inline-import`, which turns `import m from './0000_x.sql'` into the
 * file's text at build time.
 *
 * That matters because a migration is a *file on disk* at author time and has
 * to be a *string inside the bundle* at run time — there is no filesystem to
 * read it from on a phone. Without this plugin the import resolves to nothing
 * and migrations silently do not run, which is the worst possible failure mode
 * for the one mechanism that protects existing data.
 *
 * `.md` goes the same way, for the privacy policy: the app shows
 * `docs/privacy-policy.md` (and its French translation,
 * `docs/privacy-policy.fr.md`) rather than a copy inside the code that would
 * drift.
 */
module.exports = function babel(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [['inline-import', { extensions: ['.sql', '.md'] }]],
  };
};
