/**
 * Mapbox (Mapbox impl via @rnmapbox/maps) runtime configuration (Captain App).
 *
 * Runtime token: EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN (client credential).
 * Build-time secret: MAPBOX_DOWNLOADS_TOKEN supplied via EAS env (never committed).
 * Native Mapbox does NOT work in Expo Go; isMapboxAvailable() gates the
 * dispatcher so the app falls back to the legacy WebView renderer there.
 */
import Constants from 'expo-constants';

let _initialized = false;

function isExpoGo(): boolean {
  return Constants.executionEnvironment === 'storeClient';
}

export function getMapboxAccessToken(): string {
  return (
    (Constants.expoConfig?.extra as any)?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    ''
  );
}

/** True only when a dev/standalone build runs AND a token is configured. */
export function isMapboxAvailable(): boolean {
  return !isExpoGo() && !!getMapboxAccessToken();
}

export function initMapbox(): void {
  if (_initialized) return;
  _initialized = true;
  const token = getMapboxAccessToken();
  if (!token) return;
  try {
    // Lazy require so Expo Go / web never import the native module at startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: MapboxGL } = require('@rnmapbox/maps');
    if (MapboxGL && typeof MapboxGL.setAccessToken === 'function') {
      MapboxGL.setAccessToken(token);
    }
  } catch {
    // Native module unavailable (e.g. Expo Go). Legacy renderer handles rendering.
  }
}
