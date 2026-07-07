import { emitInAppNotification } from '../components/InAppNotification';

export async function setupNotificationHandler() {
  // No-op on Web
}

export async function registerForPushNotificationsAsync(): Promise<string | undefined> {
  // No-op on Web — push notifications are not supported in this web context
  return undefined;
}

export function addNotificationReceivedListener(callback: (notification: any) => void) {
  return { remove: () => {} };
}

export function addNotificationResponseReceivedListener(callback: (response: any) => void) {
  return { remove: () => {} };
}

export async function scheduleLocalNotification(title: string, body: string, data?: any) {
  try {
    emitInAppNotification(title, body, '#2563EB', 'bell', 4000);
  } catch (error) {
    // Silently fail on web if in-app notification component is not mounted
  }
}

export type NotificationType =
  | 'trip_nearby'
  | 'trip_accepted'
  | 'trip_arrived'
  | 'trip_started'
  | 'trip_completed'
  | 'daily_goal_achieved'
  | 'earnings_milestone'
  | 'rating_improved';

const NOTIFICATION_TITLES: Record<NotificationType, string> = {
  trip_nearby: 'New Trip Available!',
  trip_accepted: 'Trip Accepted!',
  trip_arrived: 'Arrived at Pickup',
  trip_started: 'Trip Started!',
  trip_completed: 'Trip Completed!',
  daily_goal_achieved: 'Daily Goal Achieved!',
  earnings_milestone: 'Earnings Milestone!',
  rating_improved: 'Rating Improved!',
};

const NOTIFICATION_COLORS: Record<NotificationType, string> = {
  trip_nearby: '#007AFF',
  trip_accepted: '#16A34A',
  trip_arrived: '#0891B2',
  trip_started: '#7C3AED',
  trip_completed: '#16A34A',
  daily_goal_achieved: '#B8860B',
  earnings_milestone: '#F59E0B',
  rating_improved: '#FBBF24',
};

const NOTIFICATION_ICONS: Record<NotificationType, string> = {
  trip_nearby: 'navigation',
  trip_accepted: 'check-circle',
  trip_arrived: 'map-pin',
  trip_started: 'zap',
  trip_completed: 'award',
  daily_goal_achieved: 'target',
  earnings_milestone: 'trending-up',
  rating_improved: 'star',
};

function getNotificationBody(type: NotificationType, data?: any): string {
  switch (type) {
    case 'trip_nearby':
      return data?.fare
        ? `Fare: ${data.fare} | ${data.distance || 'Nearby'}`
        : 'New ride request nearby';
    case 'trip_accepted':
      return data?.pickupAddress
        ? `Navigate to: ${data.pickupAddress}`
        : 'Navigate to pickup location';
    case 'trip_arrived':
      return 'Waiting for customer. Request OTP to start the trip.';
    case 'trip_started':
      return data?.dropAddress
        ? `Heading to: ${data.dropAddress}`
        : 'Trip in progress. Drive safely!';
    case 'trip_completed':
      return data?.earnings
        ? `You earned ${data.earnings}! Total today: ${data.tripCount || 1} trips`
        : 'Great job! Trip completed successfully.';
    case 'daily_goal_achieved':
      return data?.goalAmount
        ? `You reached ${data.goalAmount} today!`
        : 'Amazing work! You hit your daily target!';
    case 'earnings_milestone':
      return data?.earnings
        ? `You've earned ${data.earnings} today! Keep it up!`
        : 'Great progress on your earnings today!';
    case 'rating_improved':
      return data?.rating
        ? `Your rating is now ${data.rating.toFixed(1)}`
        : 'Your rating has improved!';
    default:
      return 'You have a new update';
  }
}

export async function showRichNotification(type: NotificationType, data?: any) {
  try {
    const title = NOTIFICATION_TITLES[type] || 'Winkget Express';
    const body = getNotificationBody(type, data);
    const color = NOTIFICATION_COLORS[type] || '#2563EB';
    const icon = NOTIFICATION_ICONS[type] || 'bell';
    const duration = ['trip_nearby', 'daily_goal_achieved'].includes(type) ? 6000 : 4000;

    emitInAppNotification(title, body, color, icon, duration);
  } catch (error) {
    // Silently fail on web if in-app notification component is not mounted
  }
}

