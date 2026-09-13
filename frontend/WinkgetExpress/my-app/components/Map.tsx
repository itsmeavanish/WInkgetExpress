/**
 * Map — public map entry point for the Captain App (native).
 *
 * Primary renderer: MapboxWebMap — mapbox-gl-js (the web SDK) running inside
 * the app's WebView, which delivers the full Google-Maps-style navigation
 * experience (vector maps, 3D follow camera, traffic-colored route, route
 * arrows, labeled pins) with zero native build requirements.
 *
 * Fallback renderer: MapLegacy — the proven WebView+Leaflet raster map. It
 * takes over automatically when Mapbox GL JS cannot start (no token, CDN
 * unreachable, no WebGL in the device WebView) so the map never goes blank.
 *
 * The native @rnmapbox/maps path remains out of the build: the proprietary
 * Mapbox SDK requires a MAPBOX_DOWNLOADS_TOKEN secret at gradle time that this
 * project has never had (see MAPS_IMPLEMENTATION_STATE.md R20). The WebView
 * approach now ships the real mapbox-gl-js runtime instead (Phase 10).
 *
 * Public props are unchanged across renderers, so callers (home, trip detail)
 * are untouched. (Web builds resolve Map.web.tsx automatically.)
 */
import React, { useCallback, useState } from 'react';
import MapLegacy from './MapLegacy';
import MapboxWebMap, { getMapboxJsToken } from './map/MapboxWebMap';

export default function Map(props: any) {
  const [mapboxFailed, setMapboxFailed] = useState(false);
  const handleFallback = useCallback(() => setMapboxFailed(true), []);

  // No public token configured → nothing to load from Mapbox; go straight to
  // the Leaflet renderer (same behavior as before Phase 10).
  if (!getMapboxJsToken() || mapboxFailed) {
    return <MapLegacy {...props} />;
  }

  return <MapboxWebMap {...props} onFallback={handleFallback} />;
}
