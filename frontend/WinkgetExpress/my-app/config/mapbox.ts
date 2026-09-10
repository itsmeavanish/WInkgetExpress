/**
 * MapLibre/Mapbox runtime configuration (Captain App).
 *
 * Build: the app builds against the OPEN-SOURCE MapLibre GL Native renderer
 * (RNMapboxMapsImpl: "maplibre" in app.json) — it resolves from Maven Central
 * and needs no proprietary Mapbox download secret at gradle time.
 *
 * Runtime styles: vector styles are served KEYLESS by OpenFreeMap
 * (https://openfreemap.org — free, no API key, no rate limit), with a dark
 * variant for the navigation night mode. A Mapbox access token is still used
 * for the Directions HTTP API (routing), which is REST, not the native SDK.
 *
 * Native map rendering does NOT work in Expo Go; isMapboxAvailable() gates
 * the dispatcher so the app falls back to the legacy WebView renderer there.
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

// Keyless vector styles (MapLibre-compatible, no mapbox:// scheme).
const OFM_DAY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const OFM_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/**
 * The style URL for the native renderer. When a Mapbox token AND the
 * proprietary impl are in play (EAS builds with MAPBOX_DOWNLOADS_TOKEN),
 * prefer Mapbox's navigation styles; otherwise use the keyless OpenFreeMap
 * styles which work with the MapLibre renderer.
 */
export function getNativeMapStyle(theme?: 'light' | 'dark'): string {
  const token = getMapboxAccessToken();
  if (token && process.env.EXPO_PUBLIC_USE_MAPBOX_STYLES === '1') {
    return theme === 'dark'
      ? 'mapbox://styles/mapbox/navigation-night-v1'
      : 'mapbox://styles/mapbox/navigation-day-v1';
  }
  return theme === 'dark' ? OFM_DARK_STYLE : OFM_DAY_STYLE;
}

/** True in any dev/standalone build — the MapLibre renderer needs no token. */
export function isMapboxAvailable(): boolean {
  return !isExpoGo();
}

/**
 * Apply the Mapbox access token to the native SDK when configured. Used only
 * for the proprietary impl; a safe no-op under MapLibre. Safe to call on
 * every app start.
 */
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
