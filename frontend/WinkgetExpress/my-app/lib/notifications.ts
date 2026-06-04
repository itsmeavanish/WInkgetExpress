import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const isExpoGoAndroid = Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;
if (!isExpoGoAndroid) {
  try {
    Notifications = require('expo-notifications');
  } catch (e) {
    // console.warn('[WARN] Failed to load expo-notifications:', e);
  }
}

export function setupNotificationHandler() {
  if (!Notifications) {
    // console.warn('[WARN] setupNotificationHandler: expo-notifications is disabled in Expo Go on Android.');
    return;
  }
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    } as any),
  });
}

export async function registerForPushNotificationsAsync(): Promise<string | undefined> {
  if (!Notifications) {
    // console.warn('[WARN] registerForPushNotificationsAsync: expo-notifications is disabled in Expo Go on Android.');
    return undefined;
  }
  let token;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    // console.warn('[WARN] Failed to get push token for push notification!');
    return undefined;
  }

  try {
    token = (await Notifications.getExpoPushTokenAsync()).data;
  } catch (e) {
    // console.error('[ERROR] Getting push token failed:', e);
  }
  return token;
}

export function addNotificationReceivedListener(callback: (notification: any) => void) {
  if (!Notifications) {
    return {
      remove: () => {},
    };
  }
  return Notifications.addNotificationReceivedListener(callback);
}

export function addNotificationResponseReceivedListener(callback: (response: any) => void) {
  if (!Notifications) {
    return {
      remove: () => {},
    };
  }
  return Notifications.addNotificationResponseReceivedListener(callback);
}

export async function scheduleLocalNotification(title: string, body: string, data?: any) {
  if (!Notifications) {
    // // console.log('[NOTIFICATION MOCK]', title, body, data);
    return;
  }
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: true,
      },
      trigger: null,
    });
  } catch (error) {
    // console.error('[ERROR] Failed to schedule local notification:', error);
  }
}

