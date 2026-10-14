/** A Markdown file, turned into its text at build time by `babel-plugin-inline-import`. */
declare module '*.md' {
  const content: string;
  export default content;
}
