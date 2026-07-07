// NOTE: This module requires 'expo-task-manager' to be installed.
// Run: npx expo install expo-task-manager
// Without it, the background task registration will fail at runtime.

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { getSocket } from './socket';

const BACKGROUND_LOCATION_TASK = 'captain-background-location';

// Define the background task
TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }: { data: any; error: any }) => {
  if (error) {
    console.error('Background location error:', error);
    return;
  }
  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const location = locations[0];
    if (location) {
      const socket = getSocket();
      if (socket?.connected) {
        socket.emit('captain:location', {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        });
      }
    }
  }
});

export async function startBackgroundLocation(): Promise<boolean> {
  try {
    const { status } = await Location.requestBackgroundPermissionsAsync();
    if (status !== 'granted') {
      return false;
    }

    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
    if (isRegistered) return true;

    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 10000,
      distanceInterval: 50,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Winkget Express',
        notificationBody: 'Tracking your location for active trip',
        notificationColor: '#4CAF50',
      },
    });
    return true;
  } catch (error) {
    console.error('Failed to start background location:', error);
    return false;
  }
}

export async function stopBackgroundLocation(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
    if (isRegistered) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (error) {
    console.error('Failed to stop background location:', error);
  }
}
