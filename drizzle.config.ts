import type { Config } from 'drizzle-kit';

/**
 * How `drizzle-kit generate` finds the schema and where it writes migrations.
 *
 * `driver: 'expo'` is the part that matters: it makes the kit emit a
 * `migrations.js` alongside the raw `.sql`, which is what `useMigrations` reads
 * on device. Generating without it produces migrations that cannot be bundled.
 *
 * Migrations in `drizzle/` are committed. They are not build output — they are
 * the record of what every shipped version did to the database, and a phone
 * upgrading from v1.0 replays them in order.
 */
export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
