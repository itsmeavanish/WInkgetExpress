/**
 * MapMapbox — Mapbox (Mapbox impl, @rnmapbox/maps) renderer for the Captain App.
 *
 * Public props match the existing Map component interface so the dispatcher
 * (Map.tsx) can swap renderers without touching callers:
 *   { pickup, drop, currentLocation, vehicleType, theme, style, routeCoordinates }
 *
 * Phase 2 scope = MAP RENDERING only:
 *   - captain location puck (heading-aware, smoothly animated, ISOLATED so the
 *     map/screen never re-renders on high-frequency location updates)
 *   - pickup marker, destination marker
 *   - camera follow infrastructure (imperative setCamera on captain updates)
 *   - route-polyline-ready (renders routeCoordinates; no routing logic added)
 *
 * NOTE: @rnmapbox/maps coordinate arrays are [longitude, latitude] (GeoJSON).
 * No native turn-by-turn navigation in this phase.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import MapboxGL from '@rnmapbox/maps';
import { useAnimatedLocation } from '../hooks/useAnimatedLocation';
import { normalizeHeading } from '../utils/heading';

interface LatLng {
  lat: number;
  lng: number;
  heading?: number | null;
}
interface MapProps {
  pickup?: LatLng | null;
  drop?: LatLng | null;
  currentLocation?: LatLng | null;
  vehicleType?: string;
  theme?: 'light' | 'dark';
  style?: any;
  routeCoordinates?: { lat: number; lng: number }[] | null;
}

const toLngLat = (p?: LatLng | null): [number, number] | null =>
  p && p.lat != null && p.lng != null ? [p.lng, p.lat] : null;
const toLngLatArr = (coords?: { lat: number; lng: number }[] | null): [number, number][] =>
  Array.isArray(coords) ? coords.map((c) => [c.lng, c.lat]) : [];

/* Isolated captain puck: animates its own position/heading (~60fps local state)
   so the surrounding MapView never re-renders on movement. */
const CaptainPuck = React.memo(function CaptainPuck({ location }: { location: LatLng }) {
  const target = useMemo(
    () => ({ latitude: location.lat, longitude: location.lng, heading: location.heading ?? null }),
    [location.lat, location.lng, location.heading]
  );
  const { coordinate, heading } = useAnimatedLocation(target);
  if (!coordinate) return null;
  const rot = normalizeHeading(heading) ?? 0;
  return (
    <MapboxGL.MarkerView
      coordinate={[coordinate.longitude, coordinate.latitude]}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View style={styles.puckWrap}>
        <View style={[styles.puckArrow, { transform: [{ rotate: `${rot}deg` }] }]} />
        <View style={styles.puckDot} />
      </View>
    </MapboxGL.MarkerView>
  );
});

export default function MapMapbox({
  pickup,
  drop,
  currentLocation,
  theme = 'light',
  style,
  routeCoordinates,
}: MapProps) {
  const cameraRef = useRef<any>(null);
  const framedRouteRef = useRef<string | null>(null);

  const styleURL = theme === 'dark'
    ? 'mapbox://styles/mapbox/navigation-night-v1'
    : 'mapbox://styles/mapbox/streets-v12';

  // Frame an active route once per route/destination change. Previously an
  // available captain position prevented fitting entirely, leaving the pickup
  // or drop off-screen; repeated GPS updates then forced the camera to zoom 16.
  useEffect(() => {
    if (!cameraRef.current) return;
    const captain = toLngLat(currentLocation);
    const pts = [captain, toLngLat(pickup), toLngLat(drop)].filter(Boolean) as [number, number][];
    if (pts.length === 0 || !cameraRef.current) return;
    const routeKey = [
      pickup?.lat, pickup?.lng, drop?.lat, drop?.lng,
      routeCoordinates?.length || 0,
      routeCoordinates?.[0]?.lat, routeCoordinates?.[0]?.lng,
      routeCoordinates?.[routeCoordinates.length - 1]?.lat,
      routeCoordinates?.[routeCoordinates.length - 1]?.lng,
    ].join(':');
    if (framedRouteRef.current === routeKey) return;
    framedRouteRef.current = routeKey;

    if (pts.length === 1) {
      cameraRef.current.setCamera({ centerCoordinate: pts[0], zoomLevel: 14, animationDuration: 600 });
    } else {
      const lats = pts.map((p) => p[1]);
      const lngs = pts.map((p) => p[0]);
      cameraRef.current.fitBounds(
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
        60,
        800
      );
    }
    // Captain coordinates are intentionally excluded: location updates move the
    // puck without constantly resetting the driver's chosen map viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, !!currentLocation, routeCoordinates]);

  const routeFeature = useMemo(() => {
    const coords = toLngLatArr(routeCoordinates);
    if (coords.length < 2) return null;
    return {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: coords },
      properties: {},
    } as any;
  }, [routeCoordinates]);

  const center = useMemo(() => {
    const c =
      toLngLat(currentLocation) || toLngLat(pickup) || toLngLat(drop) || [72.8777, 19.076];
    return c as [number, number];
  }, [currentLocation, pickup, drop]);

  return (
    <View style={[styles.container, style]}>
      <MapboxGL.MapView
        style={styles.map}
        styleURL={styleURL}
        logoEnabled={false}
        attributionEnabled={false}
        compassEnabled={false}
      >
        <MapboxGL.Camera
          ref={cameraRef}
          centerCoordinate={center}
          zoomLevel={14}
          animationDuration={600}
        />

        {pickup && (
          <MapboxGL.MarkerView coordinate={toLngLat(pickup)!} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.pin, styles.pickupPin]} />
          </MapboxGL.MarkerView>
        )}
        {drop && (
          <MapboxGL.MarkerView coordinate={toLngLat(drop)!} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.pin, styles.dropPin]} />
          </MapboxGL.MarkerView>
        )}

        {currentLocation && <CaptainPuck location={currentLocation} />}

        {routeFeature && (
          <MapboxGL.ShapeSource id="routeSource" shape={routeFeature}>
            <MapboxGL.LineLayer
              id="routeLine"
              style={{
                lineColor: theme === 'dark' ? '#60A5FA' : '#2563EB',
                lineWidth: 4,
                lineOpacity: 0.9,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </MapboxGL.ShapeSource>
        )}
      </MapboxGL.MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%', overflow: 'hidden', backgroundColor: '#fff' },
  map: { flex: 1 },
  pin: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff' },
  pickupPin: { backgroundColor: '#22C55E' },
  dropPin: { backgroundColor: '#EF4444' },
  puckWrap: { alignItems: 'center', justifyContent: 'center' },
  puckDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#000000',
    borderWidth: 3,
    borderColor: '#fff',
    position: 'absolute',
  },
  puckArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#000000',
    marginTop: -12,
  },
});
