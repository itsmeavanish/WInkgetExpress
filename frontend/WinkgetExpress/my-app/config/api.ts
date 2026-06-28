import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Dynamically extract the Metro host IP to automatically support
// physical devices, emulators, and local development.
const getHostIp = () => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) return ip;
  }
  
  // Fallbacks if hostUri is unavailable
  if (Platform.OS === 'android') {
    return '10.0.2.2'; // Standard Android emulator loopback
  }
  return 'localhost'; // Fallback for non-Android local dev
  
};

const HOST_IP = getHostIp();

// Production Base URL hosted on Render
const PROD_URL = 'https://winkgetexpress-lk56.onrender.com';

// Choose environment base URL, fallback to Render production url, fallback to local host IP
const BASE_URL = (process.env.EXPO_PUBLIC_API_BASE && process.env.EXPO_PUBLIC_API_BASE.trim()) || PROD_URL || `http://${HOST_IP}:5000`;

export const API_CONFIG = {
  BASE_URL: BASE_URL,
  CAPTAIN_API_BASE: BASE_URL,
  SOCKET_URL: BASE_URL,
};



