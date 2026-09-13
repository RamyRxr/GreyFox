const { getDefaultConfig } = require('expo/metro-config');

/**
 * Metro config — also only here for Drizzle's migrations.
 *
 * `.sql` is not a source extension Metro knows, so the generated migration
 * files are invisible to the bundler until it is told they are source. Paired
 * with the `inline-import` Babel plugin, which turns them into strings.
 */
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql');

module.exports = config;
