import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { buildTheme, type Theme } from './tokens';

const LIGHT = buildTheme('light');
const DARK = buildTheme('dark');

const ThemeContext = createContext<Theme>(LIGHT);

export interface AppThemeProviderProps {
  children: ReactNode;
  /** Forces a scheme (tests / previews). Defaults to the device setting. */
  scheme?: 'light' | 'dark';
}

export function AppThemeProvider({ children, scheme }: AppThemeProviderProps) {
  const system = useColorScheme();
  const resolved = scheme ?? (system === 'dark' ? 'dark' : 'light');
  const theme = resolved === 'dark' ? DARK : LIGHT;
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** Memoised themed StyleSheet: `const styles = useThemedStyles(createStyles)`. */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
