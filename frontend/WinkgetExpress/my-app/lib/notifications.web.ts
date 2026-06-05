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

export async function scheduleLocalNotification(title: string, body: string, data?: any) {
  // // console.log('[NOTIFICATION MOCK WEB]', title, body, data);
}

