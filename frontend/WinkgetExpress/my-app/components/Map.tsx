/**
 * Map — public map entry point for the Captain App (native).
 *
 * Phase 2: dispatches to the Mapbox (Mapbox impl, @rnmapbox/maps) renderer when
 * the native module + access token are available (dev/standalone build with
 * EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN), and otherwise falls back to the proven
 * WebView+Leaflet renderer (MapLegacy) so the app never goes blank — including
 * in Expo Go, where native Mapbox cannot run (rule #16).
 *
 * Public props are identical across both renderers and unchanged from before:
 *   { pickup, drop, currentLocation, vehicleType, theme, style, routeCoordinates }
 * Callers are untouched.
 *
 * (Web builds resolve Map.web.tsx automatically; this file is native-only.)
 */
import React from 'react';
import { isMapboxAvailable, initMapbox } from '../config/mapbox';
import MapLegacy from './MapLegacy';

const USE_MAPBOX = isMapboxAvailable();
// Apply the access token BEFORE any Mapbox MapView mounts.
if (USE_MAPBOX) initMapbox();

// Lazy-require so Expo Go / token-less builds never load the @rnmapbox/maps
// native module.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MapMapbox = USE_MAPBOX ? require('./MapMapbox').default : null;

export default function Map(props: any) {
  if (USE_MAPBOX && MapMapbox) {
    return <MapMapbox {...props} />;
  }
  return <MapLegacy {...props} />;
}
