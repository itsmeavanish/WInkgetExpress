/**
 * RouteMap — public map entry point for the User App.
 *
 * Renders the proven WebView+Leaflet renderer (RouteMapLegacy). The native
 * @rnmapbox/maps path was removed from the build: the proprietary Mapbox
 * SDK requires a MAPBOX_DOWNLOADS_TOKEN secret at gradle time that this
 * project has never had, and the library dropped its MapLibre
 * implementation entirely.
 *
 * Native-map follow-up: port RouteMapMapbox to @maplibre/maplibre-react-native
 * (keyless, Maven Central) — see PAR-0 in TICKETS.md.
 *
 * Public props are identical across renderers and unchanged from before:
 *   { pickup, drop, style, captainLocation, routeCoordinates }
 * Callers (e.g. ServiceFlowDrawer) are untouched.
 */
import React from 'react';
import RouteMapLegacy from './RouteMapLegacy';

export default function RouteMap(props) {
  return <RouteMapLegacy {...props} />;
}
