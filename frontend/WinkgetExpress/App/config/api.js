import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const getHostIp = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoClient?.hostUri ||
    Constants.manifest?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost') return ip;
  }

  if (Platform.OS === 'android') {
    return '10.0.2.2';
  }
  return 'localhost';
};

export const getApiBase = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoClient?.hostUri ||
    Constants.manifest?.debuggerHost;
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

export const API_BASE = getApiBase();

