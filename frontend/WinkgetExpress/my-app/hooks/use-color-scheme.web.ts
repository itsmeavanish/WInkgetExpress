import { useEffect, useState } from 'react';
import { useAppTheme } from '@/context/ThemeContext';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  let appTheme: 'light' | 'dark' = 'dark';
  try {
    const { theme } = useAppTheme();
    appTheme = theme;
  } catch (error) {
    // fallback
  }

  if (hasHydrated) {
    return appTheme;
  }

  return 'dark';
}
