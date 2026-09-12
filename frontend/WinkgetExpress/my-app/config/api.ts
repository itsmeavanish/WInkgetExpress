import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Dynamically extract the Metro host IP to automatically support
// physical devices, emulators, and local development.
export const getHostIp = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any).manifest?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost') return ip;
  }

  // Fallbacks if hostUri is unavailable
  if (Platform.OS === 'android') {
    return '10.0.2.2'; // Standard Android emulator loopback
  }
  return 'localhost'; // Fallback for non-Android local dev
};

export const getApiBase = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any).manifest?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost') {
      return `http://${ip}:5000`;
    }
  }

  if (process.env.EXPO_PUBLIC_API_BASE && process.env.EXPO_PUBLIC_API_BASE.trim()) {
    return process.env.EXPO_PUBLIC_API_BASE.trim().replace(/\/+$/, '');
  }

  const hostIp = getHostIp();
  return `http://${hostIp}:5000`;
};

const BASE_URL = getApiBase();

export const API_CONFIG = {
  BASE_URL: BASE_URL,
  CAPTAIN_API_BASE: BASE_URL,
  SOCKET_URL: BASE_URL,
};



