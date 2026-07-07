import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { emitInAppNotification } from '../components/InAppNotification';

const isExpoGoAndroid = Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;
if (!isExpoGoAndroid) {
  try {
    Notifications = require('expo-notifications');
  } catch (e) {
    // console.warn('[WARN] Failed to load expo-notifications:', e);
  }
}

export async function setupNotificationHandler() {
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

  // Set up Android notification channels
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('trip_requests', {
        name: 'Trip Requests',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 100, 300],
        lightColor: '#007AFF',
        description: 'Notifications for new trip requests',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });

      await Notifications.setNotificationChannelAsync('trip_updates', {
        name: 'Trip Updates',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#16A34A',
        description: 'Updates for ongoing trips',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });

      await Notifications.setNotificationChannelAsync('earnings', {
        name: 'Earnings',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 100, 200, 100, 200],
        lightColor: '#16A34A',
        description: 'Earnings and trip completion notifications',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });

      await Notifications.setNotificationChannelAsync('achievements', {
        name: 'Achievements',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 100, 300, 100, 300, 100, 300],
        lightColor: '#B8860B',
        description: 'Daily goals and milestone achievements',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });
    } catch (error) {
      console.error('[ERROR] Failed to set up notification channels:', error);
    }
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | undefined> {
  if (!Notifications) {
    // console.warn('[WARN] registerForPushNotificationsAsync: expo-notifications is disabled in Expo Go on Android.');
    return undefined;
  }

  try {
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
      return undefined;
    }

    token = (await Notifications.getExpoPushTokenAsync()).data;
    return token;
  } catch (error) {
    console.error('[ERROR] registerForPushNotificationsAsync failed:', error);
    return undefined;
  }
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
    emitInAppNotification(title, body, '#2563EB', 'bell', 4000);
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
    emitInAppNotification(title, body, '#2563EB', 'bell', 4000);
  }
}

// --- Beautiful Rich Notifications for Trip Events ---

export type NotificationType =
  | 'trip_nearby'
  | 'trip_accepted'
  | 'trip_arrived'
  | 'trip_started'
  | 'trip_completed'
  | 'daily_goal_achieved'
  | 'earnings_milestone'
  | 'rating_improved';

interface NotificationConfig {
  title: string;
  body: string;
  icon?: string;
  color?: string;
  priority?: 'default' | 'high' | 'max';
  vibrationPattern?: number[];
  categoryId?: string;
}

const NOTIFICATION_ICON_MAP: Record<NotificationType, string> = {
  trip_nearby: 'navigation',
  trip_accepted: 'check-circle',
  trip_arrived: 'map-pin',
  trip_started: 'zap',
  trip_completed: 'award',
  daily_goal_achieved: 'target',
  earnings_milestone: 'trending-up',
  rating_improved: 'star',
};

export async function showRichNotification(
  type: NotificationType,
  data?: {
    fare?: number;
    earnings?: number;
    distance?: string;
    serviceName?: string;
    pickupAddress?: string;
    dropAddress?: string;
    rating?: number;
    tripCount?: number;
    goalAmount?: number;
  }
) {
  const config = getNotificationConfig(type, data);

  if (!Notifications) {
    emitInAppNotification(
      config.title,
      config.body,
      config.color || '#2563EB',
      NOTIFICATION_ICON_MAP[type] || 'bell',
      config.priority === 'max' ? 6000 : config.priority === 'high' ? 5000 : 4000
    );
    return;
  }

  try {
    if (Platform.OS === 'android') {
      const channelId = config.categoryId || 'default';
      await Notifications.setNotificationChannelAsync(channelId, {
        name: channelId,
        importance:
          config.priority === 'max' ? Notifications.AndroidImportance.MAX :
          config.priority === 'high' ? Notifications.AndroidImportance.HIGH :
          Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: config.vibrationPattern || [0, 250, 250, 250],
        lightColor: config.color || '#007AFF',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: config.title,
        body: config.body,
        data: { type, ...data },
        sound: true,
        priority: config.priority === 'max' ? 'max' : config.priority === 'high' ? 'high' : 'default',
        vibrate: config.vibrationPattern || [0, 250, 250, 250],
        badge: 1,
        ...(Platform.OS === 'android' && {
          channelId: config.categoryId || 'default',
          color: config.color,
        }),
      },
      trigger: null,
    });
  } catch (error) {
    emitInAppNotification(
      config.title,
      config.body,
      config.color || '#2563EB',
      NOTIFICATION_ICON_MAP[type] || 'bell',
      config.priority === 'max' ? 6000 : config.priority === 'high' ? 5000 : 4000
    );
  }
}

function getNotificationConfig(type: NotificationType, data?: any): NotificationConfig {
  switch (type) {
    case 'trip_nearby':
      return {
        title: '🚗 New Trip Available!',
        body: data?.serviceName
          ? `${data.serviceName} - ₹${data.fare || 150} • ${data.distance || '5 km'} away\n📍 ${data.pickupAddress || 'Nearby location'}`
          : `New ride request nearby • ₹${data.fare || 150} estimated fare`,
        color: '#007AFF',
        priority: 'max',
        vibrationPattern: [0, 300, 100, 300],
        categoryId: 'trip_requests',
      };

    case 'trip_accepted':
      return {
        title: '✅ Trip Accepted!',
        body: `Navigate to pickup location\n📍 ${data?.pickupAddress || 'Pickup location'}`,
        color: '#16A34A',
        priority: 'high',
        vibrationPattern: [0, 200, 100, 200],
        categoryId: 'trip_updates',
      };

    case 'trip_arrived':
      return {
        title: '📍 Arrived at Pickup',
        body: 'Waiting for customer. Request OTP to start the trip.',
        color: '#0891B2',
        priority: 'default',
        vibrationPattern: [0, 250],
        categoryId: 'trip_updates',
      };

    case 'trip_started':
      return {
        title: '🚀 Trip Started!',
        body: data?.dropAddress
          ? `Heading to destination\n📍 ${data.dropAddress}`
          : 'Trip in progress. Drive safely!',
        color: '#7C3AED',
        priority: 'default',
        vibrationPattern: [0, 200],
        categoryId: 'trip_updates',
      };

    case 'trip_completed':
      return {
        title: '🎉 Trip Completed!',
        body: data?.earnings
          ? `You earned ₹${data.earnings.toFixed(2)}! Total today: ${data.tripCount || 1} trips`
          : 'Great job! Trip completed successfully.',
        color: '#16A34A',
        priority: 'high',
        vibrationPattern: [0, 200, 100, 200, 100, 200],
        categoryId: 'earnings',
      };

    case 'daily_goal_achieved':
      return {
        title: '🏆 Daily Goal Achieved!',
        body: data?.goalAmount
          ? `Congratulations! You've reached ₹${data.goalAmount} today 🎯\nTotal earnings: ₹${data.earnings || data.goalAmount}`
          : 'Amazing work! You hit your daily target! 🌟',
        color: '#B8860B',
        priority: 'max',
        vibrationPattern: [0, 300, 100, 300, 100, 300, 100, 300],
        categoryId: 'achievements',
      };

    case 'earnings_milestone':
      return {
        title: '💰 Earnings Milestone!',
        body: data?.earnings
          ? `You've earned ₹${data.earnings} today! Keep up the great work! 🚀`
          : 'Great progress on your earnings today!',
        color: '#F59E0B',
        priority: 'high',
        vibrationPattern: [0, 250, 100, 250, 100, 250],
        categoryId: 'achievements',
      };

    case 'rating_improved':
      return {
        title: '⭐ Rating Improved!',
        body: data?.rating
          ? `Your rating is now ${data.rating.toFixed(1)} ⭐\nCustomers love your service!`
          : 'Your rating has improved! Keep delivering excellent service!',
        color: '#FBBF24',
        priority: 'default',
        vibrationPattern: [0, 200, 100, 200],
        categoryId: 'achievements',
      };

    default:
      return {
        title: 'Winkget Express',
        body: 'You have a new update',
        color: '#007AFF',
        priority: 'default',
        vibrationPattern: [0, 250],
        categoryId: 'default',
      };
  }
}

