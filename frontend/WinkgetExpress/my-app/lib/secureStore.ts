import { Platform } from 'react-native';
import * as ExpoSecureStore from 'expo-secure-store';

export async function setItemAsync(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // console.warn('localStorage setItem failed:', e);
    }
  } else {
    await ExpoSecureStore.setItemAsync(key, value);
  }
}

export async function getItemAsync(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      // console.warn('localStorage getItem failed:', e);
      return null;
    }
  } else {
    // Wrap native secure store call in try-catch to be safe
    try {
      return await ExpoSecureStore.getItemAsync(key);
    } catch (e) {
      // console.warn('SecureStore getItemAsync failed on native:', e);
      return null;
    }
  }
}

export async function deleteItemAsync(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // console.warn('localStorage removeItem failed:', e);
    }
  } else {
    await ExpoSecureStore.deleteItemAsync(key);
  }
}
