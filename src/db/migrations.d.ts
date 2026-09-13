/**
 * `drizzle/migrations.js` is generated JavaScript with no types of its own.
 *
 * Declared here rather than left as an implicit `any`, so the one import that
 * carries every schema change into the app is not the one thing TypeScript is
 * not checking.
 */
declare module '*/drizzle/migrations' {
  const migrations: {
    journal: { entries: { idx: number; when: number; tag: string; breakpoints: boolean }[] };
    migrations: Record<string, string>;
  };
  export default migrations;
}

/** The raw `.sql` files, turned into strings by `babel-plugin-inline-import`. */
declare module '*.sql' {
  const content: string;
  export default content;
}
