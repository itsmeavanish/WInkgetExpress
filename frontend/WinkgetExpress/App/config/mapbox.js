/**
 * Mapbox (Mapbox impl via @rnmapbox/maps) runtime configuration.
 *
 * Architecture (Phase 2):
 *   - Runtime: a public Mapbox access token is supplied via
 *     EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN (a client credential — NOT a server
 *     secret) and applied with MapboxGL.setAccessToken at app start.
 *   - Build-time: the proprietary Mapbox native SDK is downloaded using a
 *     SECRET download token supplied as the MAPBOX_DOWNLOADS_TOKEN EAS env var
 *     at build time. That secret is NEVER committed (rule #28).
 *   - Mapbox native rendering does NOT work in Expo Go. isMapboxAvailable()
 *     returns true only when we are in a dev/standalone build (not Expo Go)
 *     AND a runtime access token is configured. The map components use this to
 *     fall back to the legacy WebView renderer so the app never goes blank.
 *
 * Do not claim Expo Go compatibility for native Mapbox (rule #16).
 */
import Constants from 'expo-constants';

let _initialized = false;

function isExpoGo() {
  // 'storeClient' === Expo Go. Dev/standalone builds report other values.
  return Constants.executionEnvironment === 'storeClient';
}

export function getMapboxAccessToken() {
  return (
    Constants.expoConfig?.extra?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    ''
  );
}

/**
 * True only when the Mapbox native renderer can actually be used:
 * a non-Expo-Go build AND a configured access token.
 */
export function isMapboxAvailable() {
  return !isExpoGo() && !!getMapboxAccessToken();
}

/**
 * Apply the access token to the Mapbox native SDK. Safe to call on every app
 * start; it is a no-op when no token is configured (legacy renderer is used).
 */
export function initMapbox() {
  if (_initialized) return;
  _initialized = true;
  const token = getMapboxAccessToken();
  if (!token) return;
  try {
    // Lazy require so Expo Go / web never crash importing native code.
    const { default: MapboxGL } = require('@rnmapbox/maps');
    if (MapboxGL && typeof MapboxGL.setAccessToken === 'function') {
      MapboxGL.setAccessToken(token);
    }
  } catch (_) {
    // Native module unavailable (e.g. Expo Go). Legacy renderer handles rendering.
  }
}
