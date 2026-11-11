/**
 * A PNG import. Metro turns it into an asset id — a plain number — at build
 * time, which `expo-image` takes as a `source`.
 */
declare module '*.png' {
  const assetId: number;
  export default assetId;
}
