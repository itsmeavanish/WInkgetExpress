import { useColorScheme } from './use-color-scheme';
import { useMemo } from 'react';

export function useThemeStyles<T>(
  stylesFactory: (theme: 'light' | 'dark') => T,
  providedTheme?: 'light' | 'dark'
): T {
  const hookTheme = useColorScheme();
  const theme = providedTheme || hookTheme;
  return useMemo(() => stylesFactory(theme), [theme]);
}
