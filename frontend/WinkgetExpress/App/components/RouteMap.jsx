/**
 * RouteMap — public map entry point for the User App.
 *
 * Phase 2: dispatches to the Mapbox (Mapbox impl, @rnmapbox/maps) renderer when
 * the native module + access token are available (dev/standalone build with
 * EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN), and otherwise falls back to the proven
 * WebView+Leaflet renderer (RouteMapLegacy) so the app never goes blank —
 * including in Expo Go, where native Mapbox cannot run (rule #16).
 *
 * Public props are identical across both renderers and unchanged from before:
 *   { pickup, drop, style, captainLocation, routeCoordinates }
 * Callers (e.g. ServiceFlowDrawer) are untouched.
 */
import React from 'react';
import { isMapboxAvailable, initMapbox } from '../config/mapbox';

const USE_MAPBOX = isMapboxAvailable();
// Apply the access token BEFORE any Mapbox MapView mounts.
if (USE_MAPBOX) initMapbox();

// Lazy-require so Expo Go / token-less builds never load the @rnmapbox/maps
// native module.
const RouteMapMapbox = USE_MAPBOX ? require('./RouteMapMapbox').default : null;
const RouteMapLegacy = require('./RouteMapLegacy').default;

export default function RouteMap(props) {
  if (USE_MAPBOX && RouteMapMapbox) {
    return <RouteMapMapbox {...props} />;
  }
  return <RouteMapLegacy {...props} />;
}
