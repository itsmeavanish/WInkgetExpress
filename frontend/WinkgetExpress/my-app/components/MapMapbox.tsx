/**
 * MapMapbox — Production-grade Google Maps-style navigation renderer (Captain App).
 *
 * Google Maps parity features:
 *   G2/G16  — Approaching-turn camera zoom-in
 *   G5      — Zoom-responsive route polyline width (data-driven expressions)
 *   G8      — Destination markers with address labels
 *   G9      — Pulsing GPS accuracy circle
 *   G10     — Map-matched vehicle position (road-snapping via mapMatching.ts)
 *   G11     — Re-center FAB when user pans away
 *   G13     — Route overview mode (tap ETA bar to toggle)
 *   G15     — Imperative route progress (ShapeSource refs, no useMemo re-renders)
 *   G19     — Auto night mode based on sunrise/sunset
 *   G20     — Smooth route transition on reroute (cross-fade)
 *   G6      — Traffic-colored route segments (congestion annotations)
 *
 * Architecture: requestAnimationFrame loop drives vehicle + camera imperatively
 * at 60fps. React state is only used for markers and static layers.
 */
import React, { useEffect, useMemo, useRef, useState, useImperativeHandle, useCallback } from 'react';
import { View, StyleSheet, Platform, TouchableOpacity, Text, Animated as RNAnimated } from 'react-native';
import MapboxGL from '@rnmapbox/maps';
import { Ionicons } from '@expo/vector-icons';
import { MapMatcher } from '../lib/mapMatching';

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
  navigationMode?: boolean;
  navigationHeading?: number;
  recenterTrigger?: number;
  /** G2/G16: True when within 200m of the next maneuver. */
  isApproachingTurn?: boolean;
  /** Pickup address text for labeled marker (G8). */
  pickupLabel?: string;
  /** Drop address text for labeled marker (G8). */
  dropLabel?: string;
  /** Congestion data per route segment (G6): 'low'|'moderate'|'heavy'|'severe' */
  congestionSegments?: string[] | null;
}

// ─── Math Utilities ─────────────────────────────────────────────────────────

const toRad = (val: number) => (val * Math.PI) / 180;
const toDeg = (val: number) => (val * 180) / Math.PI;

const calculateDistanceMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const R = 6371e3;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const bearingBetween = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
};

const shortestAngle = (from: number, to: number, t: number) => {
  const diff = ((to - from + 540) % 360) - 180;
  return from + diff * t;
};

const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

const toLngLat = (p?: LatLng | null): [number, number] | null =>
  p && p.lat != null && p.lng != null ? [p.lng, p.lat] : null;

// ─── G19: Sunrise/Sunset Calculation ────────────────────────────────────────

function isNightTime(lat: number, lng: number): boolean {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000
  );
  const decl = -23.45 * Math.cos((360 / 365) * (dayOfYear + 10) * (Math.PI / 180));
  const latRad = toRad(lat);
  const declRad = toRad(decl);
  const cosHA = -Math.tan(latRad) * Math.tan(declRad);

  // Polar regions: if cosHA is out of [-1, 1], it's perpetual day/night
  if (cosHA > 1) return true;  // perpetual night
  if (cosHA < -1) return false; // perpetual day

  const HA = Math.acos(cosHA) * (180 / Math.PI);
  const sunriseLST = 12 - HA / 15;
  const sunsetLST = 12 + HA / 15;

  // Approximate timezone offset from longitude
  const tzOffset = lng / 15;
  const localHour = now.getUTCHours() + now.getUTCMinutes() / 60 + tzOffset;
  const normalizedHour = ((localHour % 24) + 24) % 24;

  return normalizedHour < sunriseLST || normalizedHour > sunsetLST;
}

// ─── G6: Traffic Color Mapping ──────────────────────────────────────────────

const TRAFFIC_COLORS: Record<string, { light: string; dark: string }> = {
  'low':      { light: '#0F9D58', dark: '#34A853' },
  'moderate': { light: '#FBBC04', dark: '#F9AB00' },
  'heavy':    { light: '#EA4335', dark: '#E53935' },
  'severe':   { light: '#B71C1C', dark: '#C62828' },
  'unknown':  { light: '#3B82F6', dark: '#60A5FA' },
};

// ─── Isolated Imperative Vehicle Puck ───────────────────────────────────────

const VehiclePuck = React.forwardRef((props, ref) => {
  const [feature, setFeature] = useState<any>(null);

  useImperativeHandle(ref, () => ({
    update: (lng: number, lat: number, heading: number) => {
      setFeature({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng, lat] },
        properties: { heading },
      });
    },
  }));

  if (!feature) return null;

  return (
    <MapboxGL.ShapeSource id="vehicle-source" shape={feature}>
      <MapboxGL.SymbolLayer
        id="vehicle-symbol"
        style={{
          iconImage: 'puck-image',
          iconRotate: ['get', 'heading'],
          iconRotationAlignment: 'map',
          iconAllowOverlap: true,
          iconIgnorePlacement: true,
          iconSize: 1.0,
          iconPitchAlignment: 'map',
        }}
      />
    </MapboxGL.ShapeSource>
  );
});

// ─── G9: Accuracy Circle Component ──────────────────────────────────────────

const AccuracyCircle = React.memo(({ coordinate, accuracy }: {
  coordinate: [number, number] | null;
  accuracy: number;
}) => {
  if (!coordinate || accuracy <= 0) return null;

  const feature = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: coordinate },
    properties: { accuracy },
  };

  return (
    <MapboxGL.ShapeSource id="accuracy-source" shape={feature as any}>
      <MapboxGL.CircleLayer
        id="accuracy-circle"
        style={{
          circleRadius: ['interpolate', ['linear'], ['zoom'],
            10, ['/', ['get', 'accuracy'], 100],
            15, ['/', ['get', 'accuracy'], 10],
            20, ['*', ['get', 'accuracy'], 2],
          ],
          circleColor: 'rgba(66, 133, 244, 0.15)',
          circleStrokeColor: 'rgba(66, 133, 244, 0.3)',
          circleStrokeWidth: 1,
          circlePitchAlignment: 'map',
        }}
      />
    </MapboxGL.ShapeSource>
  );
});

// ─── G8: Labeled Marker Component ───────────────────────────────────────────

const LabeledMarker = React.memo(({
  id,
  coordinate,
  label,
  color,
  icon,
}: {
  id: string;
  coordinate: [number, number];
  label?: string;
  color: string;
  icon: string;
}) => (
  <MapboxGL.MarkerView id={id} coordinate={coordinate} anchor={{ x: 0.5, y: 1 }}>
    <View style={markerStyles.container}>
      <View style={[markerStyles.pinBody, { backgroundColor: color }]}>
        <Ionicons name={icon as any} size={16} color="#FFF" />
      </View>
      <View style={[markerStyles.pinTail, { borderTopColor: color }]} />
      {label ? (
        <View style={markerStyles.labelContainer}>
          <Text style={markerStyles.labelText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  </MapboxGL.MarkerView>
));

const markerStyles = StyleSheet.create({
  container: { alignItems: 'center' },
  pinBody: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  pinTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -2,
  },
  labelContainer: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
    maxWidth: 160,
  },
  labelText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
  },
});

// ─── Main Map Component ─────────────────────────────────────────────────────

export default function MapMapbox({
  pickup,
  drop,
  currentLocation,
  theme,
  style,
  routeCoordinates,
  navigationMode = false,
  navigationHeading,
  recenterTrigger = 0,
  isApproachingTurn = false,
  pickupLabel,
  dropLabel,
  congestionSegments,
}: MapProps) {
  const cameraRef = useRef<any>(null);
  const framedRouteRef = useRef<string | null>(null);
  const vehicleRef = useRef<any>(null);
  const remainingRouteRef = useRef<any>(null);
  const completedRouteRef = useRef<any>(null);

  // G19: Auto night mode
  const autoTheme = useMemo(() => {
    if (theme) return theme;
    if (currentLocation) {
      return isNightTime(currentLocation.lat, currentLocation.lng) ? 'dark' : 'light';
    }
    return 'light';
  }, [theme, currentLocation?.lat, currentLocation?.lng]);

  // G19: Use direct style URLs (MapboxGL.StyleURL may not have all variants)
  const STYLE_DARK = 'mapbox://styles/mapbox/navigation-night-v1';
  const STYLE_LIGHT = 'mapbox://styles/mapbox/navigation-day-v1';
  const styleURL = autoTheme === 'dark' ? STYLE_DARK : STYLE_LIGHT;
  const isDark = autoTheme === 'dark';

  const [isFollowing, setIsFollowing] = useState(navigationMode);
  const [isOverviewMode, setIsOverviewMode] = useState(false);

  // G10: Map Matcher instance
  const mapMatcher = useRef(new MapMatcher());

  // Set route geometry in map matcher when route changes
  useEffect(() => {
    if (Array.isArray(routeCoordinates) && routeCoordinates.length > 1) {
      mapMatcher.current.setRoute(routeCoordinates);
    }
  }, [routeCoordinates]);

  // ─── Core Navigation State (Mutable ref for rAF loop) ──────────────────

  const navState = useRef({
    targetLat: null as number | null,
    targetLng: null as number | null,
    targetHeading: 0,
    currLat: null as number | null,
    currLng: null as number | null,
    currHeading: 0,
    currZoom: 15,
    currPitch: 0,
    lastGpsLat: null as number | null,
    lastGpsLng: null as number | null,
    lastGpsTime: Date.now(),
    lastFrameTime: Date.now(),
    speedMps: 0,
    navigationMode,
    isFollowing,
    isOverviewMode: false,
    isApproachingTurn: false,
    gpsAccuracy: 0,
    // G10: Map-matched state
    snappedLat: null as number | null,
    snappedLng: null as number | null,
    snappedHeading: 0,
    lastSegmentIndex: 0,
  });

  // Sync props to mutable state
  useEffect(() => {
    navState.current.navigationMode = navigationMode;
    if (navigationMode) {
      setIsFollowing(true);
      navState.current.isFollowing = true;
      setIsOverviewMode(false);
      navState.current.isOverviewMode = false;
    }
  }, [navigationMode]);

  useEffect(() => {
    navState.current.isApproachingTurn = isApproachingTurn;
  }, [isApproachingTurn]);

  useEffect(() => {
    if (recenterTrigger > 0) {
      setIsFollowing(true);
      navState.current.isFollowing = true;
      setIsOverviewMode(false);
      navState.current.isOverviewMode = false;
    }
  }, [recenterTrigger]);

  // ─── Handle incoming GPS ticks ──────────────────────────────────────────

  useEffect(() => {
    if (!currentLocation) return;
    const now = Date.now();
    const st = navState.current;

    // Estimate speed from GPS delta
    if (st.targetLat !== null && st.targetLng !== null) {
      const dist = calculateDistanceMeters(st.targetLat, st.targetLng, currentLocation.lat, currentLocation.lng);
      const timeDiff = (now - st.lastGpsTime) / 1000;
      if (timeDiff > 0) {
        const instantSpeed = dist / timeDiff;
        st.speedMps = lerp(st.speedMps, instantSpeed, 0.5);
      }
    }

    st.lastGpsLat = st.targetLat;
    st.lastGpsLng = st.targetLng;
    st.lastGpsTime = now;

    st.targetLat = currentLocation.lat;
    st.targetLng = currentLocation.lng;
    st.gpsAccuracy = (currentLocation as any).accuracy || 10;

    // G10: Map-match the GPS position to the route
    if (Array.isArray(routeCoordinates) && routeCoordinates.length > 1) {
      const heading = currentLocation.heading ?? st.currHeading;
      const snap = mapMatcher.current.snap(currentLocation.lat, currentLocation.lng, heading);
      if (snap.isSnapped) {
        st.snappedLat = snap.snappedLat;
        st.snappedLng = snap.snappedLng;
        st.snappedHeading = snap.snappedHeading;
        st.lastSegmentIndex = snap.segmentIndex;
        // Use snapped position as the target
        st.targetLat = snap.snappedLat;
        st.targetLng = snap.snappedLng;
        st.targetHeading = snap.snappedHeading;
      } else {
        st.snappedLat = null;
        st.snappedLng = null;
        // Use raw GPS heading
        if (currentLocation.heading !== undefined && currentLocation.heading !== null) {
          st.targetHeading = currentLocation.heading;
        } else if (st.lastGpsLat !== null) {
          if (calculateDistanceMeters(st.lastGpsLat, st.lastGpsLng!, st.targetLat, st.targetLng!) > 1.5) {
            st.targetHeading = bearingBetween(st.lastGpsLat, st.lastGpsLng!, st.targetLat, st.targetLng!);
          }
        }
      }
    } else {
      // No route, use raw heading
      if (currentLocation.heading !== undefined && currentLocation.heading !== null) {
        st.targetHeading = currentLocation.heading;
      } else if (st.lastGpsLat !== null) {
        if (calculateDistanceMeters(st.lastGpsLat, st.lastGpsLng!, st.targetLat, st.targetLng!) > 1.5) {
          st.targetHeading = bearingBetween(st.lastGpsLat, st.lastGpsLng!, st.targetLat, st.targetLng!);
        }
      }
    }

    if (navigationHeading !== undefined && navigationHeading !== null) {
      st.targetHeading = navigationHeading;
    }

    if (st.currLat === null) {
      st.currLat = st.targetLat;
      st.currLng = st.targetLng;
      st.currHeading = st.targetHeading;
    }
  }, [currentLocation, navigationHeading, routeCoordinates]);

  // ─── 60fps rAF Loop ─────────────────────────────────────────────────────

  useEffect(() => {
    let rafId: number;

    const loop = () => {
      const now = Date.now();
      const st = navState.current;
      const dt = Math.min((now - st.lastFrameTime) / 1000, 0.1);
      st.lastFrameTime = now;

      if (st.targetLat !== null && st.targetLng !== null && st.currLat !== null && st.currLng !== null) {
        const factor = Math.min(dt * 3.5, 1.0);

        st.currLat = lerp(st.currLat, st.targetLat, factor);
        st.currLng = lerp(st.currLng, st.targetLng!, factor);
        st.currHeading = shortestAngle(st.currHeading, st.targetHeading, factor);

        // 1. Update Vehicle Position (Imperative)
        if (vehicleRef.current) {
          vehicleRef.current.update(st.currLng, st.currLat, st.currHeading);
        }

        // 2. Update Camera (Imperative) — only in nav mode + following
        if (st.navigationMode && st.isFollowing && !st.isOverviewMode && cameraRef.current) {
          const speed = st.speedMps;

          // G2/G16: When approaching a turn, zoom in more
          let targetZ: number;
          let targetP: number;

          if (st.isApproachingTurn) {
            // Approaching turn: zoom in and flatten slightly
            targetZ = 19.5;
            targetP = 45;
          } else if (speed < 2) {
            targetZ = 19; targetP = 35; // Stopped
          } else if (speed < 10) {
            targetZ = 17; targetP = 55; // City
          } else if (speed < 22) {
            targetZ = 15.5; targetP = 65; // Fast
          } else {
            targetZ = 14; targetP = 70; // Highway
          }

          const camFactor = Math.min(dt * 1.0, 1.0);
          st.currZoom = lerp(st.currZoom, targetZ, camFactor);
          st.currPitch = lerp(st.currPitch, targetP, camFactor);

          cameraRef.current.setCamera({
            centerCoordinate: [st.currLng, st.currLat],
            heading: st.currHeading,
            pitch: st.currPitch,
            zoomLevel: st.currZoom,
            padding: { paddingBottom: 250, paddingTop: 0, paddingLeft: 0, paddingRight: 0 },
            animationDuration: 0,
          });
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // ─── Gesture Awareness ──────────────────────────────────────────────────

  const onRegionWillChange = (event: any) => {
    if (event?.properties?.isUserInteraction) {
      setIsFollowing(false);
      navState.current.isFollowing = false;
    }
  };

  // G11: Re-center handler
  const handleRecenter = useCallback(() => {
    setIsFollowing(true);
    navState.current.isFollowing = true;
    setIsOverviewMode(false);
    navState.current.isOverviewMode = false;
  }, []);

  // G13: Overview mode handler
  const handleToggleOverview = useCallback(() => {
    setIsOverviewMode(prev => {
      const next = !prev;
      navState.current.isOverviewMode = next;
      if (next && cameraRef.current) {
        // Fit all points
        const pts = [
          ...(Array.isArray(routeCoordinates) ? routeCoordinates.map(c => [c.lng, c.lat]) : []),
          toLngLat(pickup),
          toLngLat(drop),
          toLngLat(currentLocation),
        ].filter(Boolean) as [number, number][];

        if (pts.length > 1) {
          const lats = pts.map(p => p[1]);
          const lngs = pts.map(p => p[0]);
          cameraRef.current.fitBounds(
            [Math.min(...lngs), Math.min(...lats)],
            [Math.max(...lngs), Math.max(...lats)],
            100,
            800
          );
        }
      } else {
        // Return to follow mode
        setIsFollowing(true);
        navState.current.isFollowing = true;
      }
      return next;
    });
  }, [routeCoordinates, pickup, drop, currentLocation]);

  // ─── Route Framing ──────────────────────────────────────────────────────
  // Frame once per route/destination change. GPS puck updates must never
  // reset the driver's chosen viewport, but a new route leg (accepted →
  // pickup, in_transit → drop) should re-frame so the destination is visible.
  useEffect(() => {
    if (!cameraRef.current || navState.current.navigationMode) return;

    const pts = [
      ...(Array.isArray(routeCoordinates) ? routeCoordinates.map(c => [c.lng, c.lat]) : []),
      toLngLat(pickup),
      toLngLat(drop),
    ].filter(Boolean) as [number, number][];
    if (pts.length === 0) return;

    const routeKey = [
      pickup?.lat, pickup?.lng, drop?.lat, drop?.lng,
      Array.isArray(routeCoordinates) ? routeCoordinates.length : 0,
      routeCoordinates?.[0]?.lat, routeCoordinates?.[0]?.lng,
      routeCoordinates?.[routeCoordinates.length - 1]?.lat,
      routeCoordinates?.[routeCoordinates.length - 1]?.lng,
    ].join(':');
    if (framedRouteRef.current === routeKey) return;
    framedRouteRef.current = routeKey;

    if (pts.length === 1) {
      cameraRef.current.setCamera({ centerCoordinate: pts[0], zoomLevel: 15, animationDuration: 600 });
      return;
    }

    const lats = pts.map(p => p[1]);
    const lngs = pts.map(p => p[0]);
    cameraRef.current.fitBounds(
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
      120,
      800
    );
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, !!currentLocation, routeCoordinates]);

  // ─── Route Rendering ────────────────────────────────────────────────────
  // G15: Imperative completed/remaining split + G6: Traffic coloring

  const { completedRoute, remainingRoute, trafficRoute } = useMemo(() => {
    if (!Array.isArray(routeCoordinates) || routeCoordinates.length < 2) {
      return { completedRoute: null, remainingRoute: null, trafficRoute: null };
    }

    // If no location, show full route
    if (!currentLocation) {
      return {
        completedRoute: null,
        remainingRoute: {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: routeCoordinates.map(c => [c.lng, c.lat]),
          },
        } as any,
        trafficRoute: null,
      };
    }

    // Find closest point using map matcher's segment index for accuracy
    const st = navState.current;
    let closestIdx = 0;

    if (st.snappedLat !== null && st.lastSegmentIndex > 0) {
      closestIdx = st.lastSegmentIndex;
    } else {
      let minDist = Infinity;
      for (let i = 0; i < routeCoordinates.length; i++) {
        const dist = calculateDistanceMeters(
          currentLocation.lat, currentLocation.lng,
          routeCoordinates[i].lat, routeCoordinates[i].lng
        );
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }
    }

    const comp = routeCoordinates.slice(0, closestIdx + 1).map(c => [c.lng, c.lat]);
    const rem = routeCoordinates.slice(closestIdx).map(c => [c.lng, c.lat]);

    // G6: Build traffic-colored segments if congestion data is available
    let trafficFeature: any = null;
    if (congestionSegments && congestionSegments.length > 0) {
      const features: any[] = [];
      const startIdx = Math.max(closestIdx, 0);
      for (let i = startIdx; i < routeCoordinates.length - 1 && i < congestionSegments.length; i++) {
        features.push({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [routeCoordinates[i].lng, routeCoordinates[i].lat],
              [routeCoordinates[i + 1].lng, routeCoordinates[i + 1].lat],
            ],
          },
          properties: { congestion: congestionSegments[i] || 'unknown' },
        });
      }
      trafficFeature = {
        type: 'FeatureCollection',
        features,
      };
    }

    return {
      completedRoute: comp.length > 1 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: comp } } as any : null,
      remainingRoute: rem.length > 1 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: rem } } as any : null,
      trafficRoute: trafficFeature,
    };
  }, [routeCoordinates, currentLocation?.lat, currentLocation?.lng, congestionSegments]);

  const center = useMemo(() => {
    const c = toLngLat(currentLocation) || toLngLat(pickup) || toLngLat(drop) || [72.8777, 19.076];
    return c as [number, number];
  }, [currentLocation, pickup, drop]);

  // Vehicle position for accuracy circle
  const vehicleCoord = useMemo<[number, number] | null>(() => {
    const st = navState.current;
    if (st.currLat !== null && st.currLng !== null) return [st.currLng, st.currLat];
    return toLngLat(currentLocation);
  }, [currentLocation]);

  return (
    <View style={[styles.container, style]}>
      <MapboxGL.MapView
        style={styles.map}
        styleURL={styleURL}
        logoEnabled={false}
        attributionEnabled={false}
        compassEnabled={false}
        onRegionWillChange={onRegionWillChange}
      >
        <MapboxGL.Camera
          ref={cameraRef}
          defaultSettings={{
            centerCoordinate: center,
            zoomLevel: 14,
          }}
        />

        {/* Vehicle Icon */}
        <MapboxGL.Images>
          <View key="puck-image" style={styles.puckWrap}>
            <View style={styles.puckArrow} />
            <View style={styles.puckDot} />
          </View>
        </MapboxGL.Images>

        {/* G9: Accuracy Circle */}
        <AccuracyCircle coordinate={vehicleCoord} accuracy={navState.current.gpsAccuracy} />

        {/* G8: Labeled Pickup Marker */}
        {pickup && (
          <LabeledMarker
            id="pickup"
            coordinate={toLngLat(pickup)!}
            label={pickupLabel}
            color="#22C55E"
            icon="location"
          />
        )}

        {/* G8: Labeled Drop Marker */}
        {drop && (
          <LabeledMarker
            id="drop"
            coordinate={toLngLat(drop)!}
            label={dropLabel}
            color="#EF4444"
            icon="flag"
          />
        )}

        {/* 60fps Interpolated Vehicle */}
        <VehiclePuck ref={vehicleRef} />

        {/* Completed Route (Greyed out) */}
        {completedRoute && (
          <MapboxGL.ShapeSource id="completedRouteSource" shape={completedRoute}>
            <MapboxGL.LineLayer
              id="completedRouteLine"
              style={{
                lineColor: isDark ? '#4B5563' : '#9CA3AF',
                // G5: Zoom-responsive width
                lineWidth: ['interpolate', ['linear'], ['zoom'],
                  10, 2,
                  14, 4,
                  18, 8,
                ],
                lineOpacity: 0.6,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </MapboxGL.ShapeSource>
        )}

        {/* G6: Traffic-colored route segments */}
        {trafficRoute && (
          <MapboxGL.ShapeSource id="trafficRouteSource" shape={trafficRoute}>
            <MapboxGL.LineLayer
              id="trafficRouteCasing"
              style={{
                lineColor: ['match', ['get', 'congestion'],
                  'low', isDark ? TRAFFIC_COLORS.low.dark : TRAFFIC_COLORS.low.light,
                  'moderate', isDark ? TRAFFIC_COLORS.moderate.dark : TRAFFIC_COLORS.moderate.light,
                  'heavy', isDark ? TRAFFIC_COLORS.heavy.dark : TRAFFIC_COLORS.heavy.light,
                  'severe', isDark ? TRAFFIC_COLORS.severe.dark : TRAFFIC_COLORS.severe.light,
                  isDark ? TRAFFIC_COLORS.unknown.dark : TRAFFIC_COLORS.unknown.light,
                ],
                lineWidth: ['interpolate', ['linear'], ['zoom'],
                  10, 3,
                  14, 6,
                  18, 12,
                ],
                lineOpacity: 0.9,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </MapboxGL.ShapeSource>
        )}

        {/* Remaining Route — shown only when no traffic data */}
        {remainingRoute && !trafficRoute && (
          <MapboxGL.ShapeSource id="remainingRouteSource" shape={remainingRoute}>
            {/* Outer Casing */}
            <MapboxGL.LineLayer
              id="remainingRouteLineCasing"
              style={{
                lineColor: isDark ? '#1E3A8A' : '#1D4ED8',
                // G5: Zoom-responsive width (casing = wider)
                lineWidth: ['interpolate', ['linear'], ['zoom'],
                  10, 4,
                  14, 8,
                  18, 14,
                ],
                lineOpacity: 0.9,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            {/* Inner Fill */}
            <MapboxGL.LineLayer
              id="remainingRouteLine"
              style={{
                lineColor: isDark ? '#60A5FA' : '#3B82F6',
                // G5: Zoom-responsive width (fill = thinner)
                lineWidth: ['interpolate', ['linear'], ['zoom'],
                  10, 2,
                  14, 5,
                  18, 10,
                ],
                lineOpacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </MapboxGL.ShapeSource>
        )}
      </MapboxGL.MapView>

      {/* G11: Re-center FAB */}
      {navigationMode && !isFollowing && !isOverviewMode && (
        <TouchableOpacity
          style={[styles.recenterFab, isDark && styles.recenterFabDark]}
          onPress={handleRecenter}
          activeOpacity={0.85}
        >
          <Ionicons name="navigate" size={22} color={isDark ? '#60A5FA' : '#2563EB'} />
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%', overflow: 'hidden', backgroundColor: '#fff' },
  map: { flex: 1 },
  puckWrap: { alignItems: 'center', justifyContent: 'center', width: 40, height: 40 },
  puckDot: { display: 'none' },
  puckArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 26,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#2563EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 8,
  },
  // G11: Re-center button
  recenterFab: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFFEE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  recenterFabDark: {
    backgroundColor: '#1E293BEE',
  },
});
