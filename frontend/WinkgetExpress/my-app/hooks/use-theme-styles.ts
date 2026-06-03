import { useColorScheme } from './use-color-scheme';
import { useMemo } from 'react';

export function useThemeStyles<T>(stylesFactory: (theme: 'light' | 'dark') => T): T {
  const theme = useColorScheme();
  return useMemo(() => stylesFactory(theme), [theme]);
}
