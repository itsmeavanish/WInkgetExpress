/**
 * Map — public map entry point for the Captain App (native).
 *
 * Renders the proven WebView+Leaflet renderer (MapLegacy). The native
 * @rnmapbox/maps path was removed from the build: the proprietary Mapbox
 * SDK requires a MAPBOX_DOWNLOADS_TOKEN secret at gradle time that this
 * project has never had (the native path was never runtime-verified — see
 * MAPS_IMPLEMENTATION_STATE.md R20), and the library dropped its MapLibre
 * implementation entirely.
 *
 * Native-map follow-up: port MapMapbox to @maplibre/maplibre-react-native
 * (keyless, Maven Central) — see PAR-0 in TICKETS.md. Until then this
 * dispatcher is the single switch to flip back to a native renderer.
 *
 * Public props are identical across renderers and unchanged:
 *   { pickup, drop, currentLocation, vehicleType, theme, style, routeCoordinates }
 * Callers are untouched.
 *
 * (Web builds resolve Map.web.tsx automatically; this file is native-only.)
 */
import React from 'react';
import MapLegacy from './MapLegacy';

export default function Map(props: any) {
  return <MapLegacy {...props} />;
}
