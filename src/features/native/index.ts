import { isRunningInExpoGo } from 'expo';

/**
 * The two native modules the app uses that Expo Go does not have — loaded only
 * where they exist.
 *
 * Expo Go is one app with a fixed set of native code built in. Everything
 * GreyFox needs is in it except MapLibre (the cardio route map) and the parts
 * of `expo-notifications` the app uses (run alerts and the daily reminder):
 * importing either inside Expo Go throws while the file loads, and since every
 * screen reaches them through `@/components` or the root layout, the whole app
 * failed to start.
 *
 * Expo Go matters because it is the only way to run the app on an iPhone
 * without a Mac or a paid Apple developer account. So both are asked for here,
 * once, with `require` — Metro still bundles them, but a module's code only
 * runs when `require` is reached — and outside Expo Go they load exactly as an
 * `import` would. Inside it they are `null`, and the screens that use them say
 * the feature needs the installed app instead of crashing.
 *
 * The installed app (a development or preview build) has both, always.
 */
export const IN_EXPO_GO = isRunningInExpoGo();

/* eslint-disable @typescript-eslint/no-require-imports -- deliberately not loaded inside Expo Go; see above. */

/** `expo-notifications`, or `null` inside Expo Go. */
export const notificationsModule: typeof import('expo-notifications') | null =
  IN_EXPO_GO ? null : require('expo-notifications');

/** MapLibre, or `null` inside Expo Go. */
export const mapLibreModule: typeof import('@maplibre/maplibre-react-native') | null =
  IN_EXPO_GO ? null : require('@maplibre/maplibre-react-native');

/* eslint-enable @typescript-eslint/no-require-imports */

export { restartApp } from './restart';
