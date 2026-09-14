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

const BASE_URL = getApiBase();

export const API_CONFIG = {
  BASE_URL: BASE_URL,
  CAPTAIN_API_BASE: BASE_URL,
  SOCKET_URL: BASE_URL,
};
