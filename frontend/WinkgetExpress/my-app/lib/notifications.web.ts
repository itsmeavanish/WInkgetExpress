export function setupNotificationHandler() {
  // No-op on Web
}

export async function registerForPushNotificationsAsync(): Promise<string | undefined> {
  // No-op on Web
  return undefined;
}

export function addNotificationReceivedListener(callback: (notification: any) => void) {
  return { remove: () => {} };
}

export function addNotificationResponseReceivedListener(callback: (response: any) => void) {
  return { remove: () => {} };
}
