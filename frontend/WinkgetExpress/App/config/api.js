// Single source of truth for the backend base URL.
// The frontend must talk ONLY to this backend:
const FALLBACK_API_BASE = 'https://winkgetexpress-lk56.onrender.com';

export const getApiBase = () => {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE;
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.trim().replace(/\/+$/, '');
  }
  return FALLBACK_API_BASE;
};

export const API_BASE = getApiBase();
