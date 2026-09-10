/**
 * MapLibre/Mapbox runtime configuration.
 *
 * Build: the app builds against the OPEN-SOURCE MapLibre GL Native renderer
 * (RNMapboxMapsImpl: "maplibre" in app.json) — it resolves from Maven Central
 * and needs no proprietary Mapbox download secret at gradle time.
 *
 * Runtime styles: vector styles are served KEYLESS by OpenFreeMap
 * (https://openfreemap.org — free, no API key, no rate limit). A Mapbox
 * access token is still used for the Directions HTTP API (routing), which is
 * token-based REST, not the native SDK.
 *
 * isMapboxAvailable() returns true in any dev/standalone build (not Expo Go)
 * because the MapLibre renderer needs no runtime token. The map components
 * use this to fall back to the legacy WebView renderer so the app never goes
 * blank.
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

// Keyless vector styles (MapLibre-compatible, no mapbox:// scheme).
const OFM_DAY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const OFM_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/**
 * The style URL for the native renderer. When a Mapbox token AND the
 * proprietary impl are in play (EAS builds with MAPBOX_DOWNLOADS_TOKEN),
 * prefer Mapbox's navigation styles; otherwise use the keyless OpenFreeMap
 * styles which work with the MapLibre renderer.
 */
export function getNativeMapStyle(theme /* 'light' | 'dark' | undefined */) {
  const token = getMapboxAccessToken();
  if (token && process.env.EXPO_PUBLIC_USE_MAPBOX_STYLES === '1') {
    return theme === 'dark'
      ? 'mapbox://styles/mapbox/navigation-night-v1'
      : 'mapbox://styles/mapbox/navigation-day-v1';
  }
  return theme === 'dark' ? OFM_DARK_STYLE : OFM_DAY_STYLE;
}

/**
 * True when the native MapLibre/Mapbox renderer can actually be used:
 * any non-Expo-Go build (the MapLibre renderer needs no access token).
 */
export function isMapboxAvailable() {
  return !isExpoGo();
}

/**
 * Apply the Mapbox access token to the native SDK when configured. Used only
 * for the proprietary impl; a safe no-op under MapLibre. Safe to call on
 * every app start.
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
