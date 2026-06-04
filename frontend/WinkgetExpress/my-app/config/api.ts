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
  return '10.227.42.139'; // Standard Host IP to support sandbox & devices
};

const HOST_IP = getHostIp();

export const API_CONFIG = {
  BASE_URL: `http://${HOST_IP}:5000`,
  CAPTAIN_API_BASE: `http://${HOST_IP}:5000`,
  SOCKET_URL: `http://${HOST_IP}:5000`,
};



