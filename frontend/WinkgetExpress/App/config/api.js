import Constants from 'expo-constants';
import { Platform } from 'react-native';

const getHostIp = () => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) return ip;
  }

  if (Platform.OS === 'android') {
    return '10.0.2.2';
  }
  return 'localhost';
};

const HOST_IP = getHostIp();
const PROD_URL = 'https://winkgetexpress-lk56.onrender.com';

export const API_BASE =
  (process.env.EXPO_PUBLIC_API_BASE && process.env.EXPO_PUBLIC_API_BASE.trim()) ||
  `http://${HOST_IP}:5000` ||
  PROD_URL;
