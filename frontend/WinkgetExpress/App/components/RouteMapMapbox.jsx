/**
 * RouteMapMapbox — Mapbox (Mapbox impl, @rnmapbox/maps) renderer for the User App.
 *
 * Public props match the existing RouteMap interface so the dispatcher
 * (RouteMap.jsx) can swap renderers without touching callers (ServiceFlowDrawer):
 *   { pickup, drop, style, captainLocation, routeCoordinates }
 *
 * Phase 2 scope = MAP RENDERING only:
 *   - current user location, pickup marker, drop marker
 *   - camera positioning + camera fit (fitBounds)
 *   - route-polyline-ready (renders routeCoordinates OR fetches via existing
 *     utils/routing to preserve the prior UX; no new routing logic)
 *   - assigned captain marker (heading-aware, smoothly animated, isolated so it
 *     never triggers a full-screen rerender)
 *
 * NOTE: @rnmapbox/maps coordinate arrays are [longitude, latitude] (GeoJSON).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import MapboxGL from '@rnmapbox/maps';
import { fetchRoute } from '../utils/routing';
import { Colors } from '../constants/colors';
import { useAnimatedLocation } from '../hooks/useAnimatedLocation';
import { normalizeHeading } from '../utils/heading';

// ROUTE_REQ_ID moved to useRef inside component to prevent cross-instance interference

const toLngLat = (p) => (p && p.lat != null && p.lng != null ? [p.lng, p.lat] : null);
const toLngLatArr = (coords) =>
  Array.isArray(coords) ? coords.map((c) => [c.lng, c.lat]) : [];

/* Isolated captain puck: animates its own position/heading so the parent map
   never re-renders on high-frequency updates. */
const CaptainPuckMapbox = React.memo(function CaptainPuckMapbox({ location }) {
  const target = useMemo(
    () =>
      location
        ? { latitude: location.lat, longitude: location.lng, heading: location.heading ?? null }
        : null,
    // Field-level deps: avoid re-running when the parent passes a new object
    // instance with identical coordinates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [location?.lat, location?.lng, location?.heading]
  );
  const { coordinate, heading } = useAnimatedLocation(target);
  if (!coordinate) return null;
  const rot = normalizeHeading(heading) ?? 0;
  return (
    <MapboxGL.MarkerView coordinate={[coordinate.longitude, coordinate.latitude]} anchor={{ x: 0.5, y: 0.5 }}>
      <View style={styles.captainWrap}>
        <View style={[styles.captainPin, { transform: [{ rotate: `${rot}deg` }] }]}>
          <View style={styles.captainArrow} />
        </View>
        <View style={styles.captainDot} />
      </View>
    </MapboxGL.MarkerView>
  );
});

export default function RouteMapMapbox({ pickup, drop, style, captainLocation, routeCoordinates }) {
  const cameraRef = useRef(null);
  const routeReqId = useRef(0);
  const [resolvedRoute, setResolvedRoute] = useState(null); // { coordinates:[{lat,lng}] }
  const [routeLoading, setRouteLoading] = useState(false);

  useEffect(() => {
    if (routeCoordinates && routeCoordinates.length > 1) {
      setResolvedRoute({ coordinates: routeCoordinates });
      return;
    }
    if (!pickup || !drop) {
      setResolvedRoute(null);
      return;
    }
    const thisReqId = ++routeReqId.current;
    const controller = new AbortController();
    setRouteLoading(true);
    fetchRoute(pickup, drop, { signal: controller.signal })
      .then(({ route }) => {
        if (thisReqId !== routeReqId.current) return;
        setResolvedRoute(route && route.geometry ? { coordinates: route.geometry } : null);
      })
      .catch(() => {
        if (thisReqId !== routeReqId.current) return;
        setResolvedRoute(null);
      })
      .finally(() => {
        if (thisReqId === routeReqId.current) setRouteLoading(false);
      });
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, routeCoordinates]);

  // Camera fit: frame all present markers.
  useEffect(() => {
    const pts = [];
    if (pickup) pts.push(toLngLat(pickup));
    if (drop) pts.push(toLngLat(drop));
    if (captainLocation) pts.push(toLngLat(captainLocation));
    const valid = pts.filter(Boolean);
    if (valid.length === 0 || !cameraRef.current) return;
    if (valid.length === 1) {
      cameraRef.current.setCamera({
        centerCoordinate: valid[0],
        zoomLevel: 14,
        animationDuration: 600,
      });
    } else {
      const lats = valid.map((c) => c[1]);
      const lngs = valid.map((c) => c[0]);
      cameraRef.current.fitBounds(
        [Math.min(...lngs), Math.min(...lats)], // sw [lng,lat]
        [Math.max(...lngs), Math.max(...lats)], // ne [lng,lat]
        60, // padding (px)
        800 // animation ms
      );
    }
    // Field-level deps: re-fit only when marker coordinates actually change.
    // Intentionally omitting captainLocation so it doesn't trigger endless animations and freeze the UI
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  const routeLineCoords = useMemo(() => {
    const src = resolvedRoute && resolvedRoute.coordinates ? resolvedRoute.coordinates : null;
    return toLngLatArr(src);
  }, [resolvedRoute]);

  const routeFeature = useMemo(() => {
    if (!routeLineCoords || routeLineCoords.length < 2) return null;
    return {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: routeLineCoords },
      properties: {},
    };
  }, [routeLineCoords]);

  const center = useMemo(() => {
    const p = toLngLat(pickup) || toLngLat(drop) || toLngLat(captainLocation);
    return p || [77.209, 28.6139];
  }, [pickup, drop, captainLocation]);

  return (
    <View style={[styles.container, style]}>
      <MapboxGL.MapView
        style={styles.map}
        styleURL={MapboxGL.Style.Street}
        logoEnabled={false}
        attributionEnabled={false}
        compassEnabled={false}
      >
        <MapboxGL.Camera
          ref={cameraRef}
          centerCoordinate={center}
          zoomLevel={13}
          animationDuration={600}
        />

        {pickup && (
          <MapboxGL.MarkerView coordinate={toLngLat(pickup)} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.pin, styles.pickupPin]} />
          </MapboxGL.MarkerView>
        )}
        {drop && (
          <MapboxGL.MarkerView coordinate={toLngLat(drop)} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.pin, styles.dropPin]} />
          </MapboxGL.MarkerView>
        )}

        {captainLocation && <CaptainPuckMapbox location={captainLocation} />}

        {routeFeature && (
          <MapboxGL.ShapeSource id="routeSource" shape={routeFeature}>
            <MapboxGL.LineLayer
              id="routeLine"
              style={{ lineColor: '#6366F1', lineWidth: 4, lineOpacity: 0.9, lineCap: 'round', lineJoin: 'round' }}
            />
          </MapboxGL.ShapeSource>
        )}
      </MapboxGL.MapView>

      {routeLoading && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={Colors.primary} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 200, borderRadius: 12, backgroundColor: '#f0f0f0', overflow: 'hidden' },
  map: { flex: 1 },
  pin: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff' },
  pickupPin: { backgroundColor: '#22C55E' },
  dropPin: { backgroundColor: '#EF4444' },
  loadingOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 16,
    padding: 6,
  },
  captainWrap: { alignItems: 'center', justifyContent: 'center' },
  captainDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    borderWidth: 3,
    borderColor: '#fff',
    position: 'absolute',
  },
  captainPin: { width: 30, height: 30, alignItems: 'center', justifyContent: 'flex-start' },
  captainArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#0F172A',
    marginTop: -10,
  },
});
