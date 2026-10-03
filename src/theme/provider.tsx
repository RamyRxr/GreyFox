import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  StyleSheet, useColorScheme,
  type ImageStyle, type TextStyle, type ViewStyle,
} from 'react-native';

import {
  applyColorScheme, categoryColors, chart, dataPalette, darkColors,
  layout, lightColors, quadrantColors, radius, spacing, typography,
  type ColorScheme, type Colors,
} from './tokens';

/** What `settings.theme` can hold. `system` follows the phone. */
export type ThemePreference = 'dark' | 'light' | 'system';

export interface Theme {
  colors: Colors;
  categoryColors: readonly string[];
  dataPalette: readonly string[];
  quadrantColors: typeof quadrantColors;
  chart: typeof chart;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  layout: typeof layout;
  /** Which ramp is actually in force, after `system` has been resolved. */
  scheme: ColorScheme;
}

const ThemeContext = createContext<Theme | null>(null);

/**
 * Makes the palette available, and keeps the live `colors` object in step.
 *
 * **Two mechanisms, because there are two kinds of colour reference.**
 *
 * A `colors.x` written inside JSX is read on every render, so mutating the
 * shared object and re-rendering updates all 1,325 of them without a single
 * edit — that is what `applyColorScheme` is for, and it runs during render
 * rather than in an effect so the first paint after a change is already
 * correct.
 *
 * A `StyleSheet.create` block is evaluated once when its module is imported
 * and can never see a later change. Those go through `makeStyles`, which
 * rebuilds them per scheme. That conversion is the actual work of light
 * mode; this file is only what it hangs from.
 *
 * **"Read on every render" holds only without the React Compiler.** The
 * compiler caches JSX and treats an imported `colors` as a constant, so it
 * kept every icon in the colour of the theme it was first drawn in. It is off
 * in `app.json`, and `check:theme` fails if it comes back. See
 * `docs/theming.md`.
 */
export function ThemeProvider({
  preference, children,
}: {
  preference: ThemePreference;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const scheme: ColorScheme = preference === 'system'
    ? (system === 'light' ? 'light' : 'dark')
    : preference;

  /*
    During render, not in an effect. An effect runs after the first paint, so
    the frame in which the scheme changes would draw with the old values and
    correct itself a tick later — a visible flash on every toggle.
  */
  applyColorScheme(scheme);

  const value = useMemo<Theme>(() => ({
    colors: scheme === 'light' ? lightColors : darkColors,
    categoryColors,
    dataPalette,
    quadrantColors,
    chart,
    spacing,
    radius,
    typography,
    layout,
    scheme,
  }), [scheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * The theme in force.
 *
 * Falls back to dark rather than throwing when there is no provider above —
 * the error boundary and the migration gate in `app/_layout.tsx` render
 * before one exists, and a theme hook is not the thing that should decide
 * whether those can draw.
 */
export function useTheme(): Theme {
  return useContext(ThemeContext) ?? {
    colors: darkColors,
    categoryColors,
    dataPalette,
    quadrantColors,
    chart,
    spacing,
    radius,
    typography,
    layout,
    scheme: 'dark',
  };
}

/**
 * The same generic shape `StyleSheet.create` uses.
 *
 * `Record<string, object>` looked equivalent and was not: it widens every
 * literal, so `overflow: 'hidden'` infers as `string` and stops being
 * assignable to a style prop. Constraining against `T` itself is what keeps
 * the literals.
 */
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * A stylesheet that follows the theme.
 *
 * Replaces `const styles = StyleSheet.create({ … })` with
 * `const useStyles = makeStyles((t) => ({ … }))` and one
 * `const styles = useStyles()` inside the component. The bodies do not
 * change; `colors.x` becomes `t.colors.x`.
 *
 * **Both schemes are built once, on first use, and then reused.** A
 * stylesheet rebuilt on every render would allocate a new object per frame
 * and break the referential equality that `React.memo` and Reanimated rely
 * on — which would be a performance regression dressed up as a theming fix.
 * There are exactly two possible answers, so both are cached and the hook
 * picks one.
 */
export function makeStyles<T extends NamedStyles<T> | NamedStyles<unknown>>(
  build: (theme: Theme) => T,
): () => T {
  const cache = new Map<ColorScheme, T>();

  return function useStyles(): T {
    const theme = useTheme();
    const cached = cache.get(theme.scheme);
    if (cached) return cached;

    const created = StyleSheet.create(build(theme));
    cache.set(theme.scheme, created);
    return created;
  };
}
