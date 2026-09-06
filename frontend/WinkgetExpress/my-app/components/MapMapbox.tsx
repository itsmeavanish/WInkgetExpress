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
import { View, StyleSheet, Platform, TouchableOpacity, Text, Animated as RNAnimated, useWindowDimensions } from 'react-native';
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
  /** Route distance in meters — drives the ETA chip. */
  routeDistanceMeters?: number | null;
  /** Route duration in seconds — drives the ETA chip. */
  routeDurationSeconds?: number | null;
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

/** How long a fresh route leg stays in overview before auto-follow resumes. */
const ROUTE_PREVIEW_MS = 2800;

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

// ─── G8: Labeled Marker Component (Google Maps style) ───────────────────────

const LabeledMarker = React.memo(({
  id,
  coordinate,
  label,
  title,
  color,
  icon,
}: {
  id: string;
  coordinate: [number, number];
  label?: string;
  title?: string;
  color: string;
  icon: string;
}) => {
  // Responsive: label card never exceeds ~42% of the screen width so both
  // pickup and drop cards stay readable on small phones.
  const { width } = useWindowDimensions();
  const labelMaxWidth = Math.min(Math.round(width * 0.42), 190);

  return (
    <MapboxGL.MarkerView id={id} coordinate={coordinate} anchor={{ x: 0.5, y: 1 }}>
      <View style={markerStyles.container}>
        <View style={[markerStyles.pinBody, { backgroundColor: color }]}>
          <Ionicons name={icon as any} size={15} color="#FFF" />
        </View>
        <View style={[markerStyles.pinTail, { borderTopColor: color }]} />
        {label ? (
          <View style={[markerStyles.labelContainer, { maxWidth: labelMaxWidth }]}>
            {title ? (
              <Text style={[markerStyles.labelTitle, { color }]} numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            <Text style={markerStyles.labelText} numberOfLines={2}>
              {label}
            </Text>
          </View>
        ) : null}
      </View>
    </MapboxGL.MarkerView>
  );
});

const markerStyles = StyleSheet.create({
  container: { alignItems: 'center' },
  pinBody: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  pinTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  // Google Maps style destination card: white surface, colored caps header,
  // two-line address, soft shadow.
  labelContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 5,
    minWidth: 84,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 5,
    alignSelf: 'center',
  },
  labelTitle: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 1,
  },
  labelText: {
    color: '#1F2937',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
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
  routeDistanceMeters,
  routeDurationSeconds,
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

  // Rapido parity: the camera ALWAYS follows the captain by default — idle,
  // riding to pickup, and in transit. Gestures break follow; the re-center
  // FAB and Navigate button restore it. Navigation mode additionally rotates
  // and pitches the camera (course-up 3D).
  const [isFollowing, setIsFollowing] = useState(true);
  const [isOverviewMode, setIsOverviewMode] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(0);
  // Read inside the empty-deps rAF loop — must be a ref, not state.
  const mapHeightRef = useRef(400);
  // Google-Maps start-of-trip behavior: after fitting a new route leg, hold
  // the overview briefly, then drop back into the live follow cam.
  const overviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userGesturedRef = useRef(false);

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
    // Camera heading is tracked separately from the puck heading: in
    // north-up (non-navigation) follow mode the camera stays at 0 while the
    // puck keeps pointing along the captain's true course.
    camHeading: 0,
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
    setGpsAccuracy((prev: number) =>
      Math.abs(prev - st.gpsAccuracy) > 3 ? st.gpsAccuracy : prev
    );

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

        // 2. Update Camera (Imperative) — Rapido-style ALWAYS-follow.
        //    navigationMode: course-up 3D follow cam (rotates + pitches).
        //    otherwise:      north-up flat follow cam (idle / riding to pickup).
        if (st.isFollowing && !st.isOverviewMode && cameraRef.current) {
          const speed = st.speedMps;
          let targetZ: number;
          let targetP: number;
          let targetH: number;

          if (st.navigationMode) {
            // G2/G16: course-up 3D — zoom in harder when approaching a turn
            targetH = st.currHeading;
            if (st.isApproachingTurn) {
              targetZ = 19.5; targetP = 45;
            } else if (speed < 2) {
              targetZ = 19; targetP = 35; // Stopped
            } else if (speed < 10) {
              targetZ = 17; targetP = 55; // City
            } else if (speed < 22) {
              targetZ = 15.5; targetP = 65; // Fast
            } else {
              targetZ = 14; targetP = 70; // Highway
            }
          } else {
            // North-up tracking (Rapido home / en-route without navigation)
            targetH = 0;
            targetP = 0;
            if (speed < 2) targetZ = 16.8;
            else if (speed < 10) targetZ = 16;
            else if (speed < 22) targetZ = 15;
            else targetZ = 14;
          }

          const camFactor = Math.min(dt * 1.2, 1.0);
          st.currZoom = lerp(st.currZoom, targetZ, camFactor);
          st.currPitch = lerp(st.currPitch, targetP, camFactor);
          st.camHeading = shortestAngle(st.camHeading, targetH, camFactor);

          // Anchor the puck in the lower third of the map so upcoming route
          // stays visible (same anchor feel as Rapido's follow cam).
          const bottomPad = st.navigationMode
            ? Math.round(mapHeightRef.current * 0.38)
            : Math.round(mapHeightRef.current * 0.28);

          cameraRef.current.setCamera({
            centerCoordinate: [st.currLng, st.currLat],
            heading: st.camHeading,
            pitch: st.currPitch,
            zoomLevel: st.currZoom,
            padding: { paddingBottom: bottomPad, paddingTop: 0, paddingLeft: 0, paddingRight: 0 },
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
      userGesturedRef.current = true;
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
        // Captain explicitly chose the overview — cancel any pending
        // auto-return to follow.
        userGesturedRef.current = true;
        if (overviewTimerRef.current) {
          clearTimeout(overviewTimerRef.current);
          overviewTimerRef.current = null;
        }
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
  // Google-Maps start-of-trip behavior: when a NEW route leg appears (trip
  // accepted → route to pickup, in transit → route to drop), fit the whole
  // leg once so both endpoints are visible, then automatically drop back
  // into the live follow cam so the map keeps working like a navigation app.
  // A captain gesture during the preview cancels the auto-return.
  useEffect(() => {
    if (!mapReady || !cameraRef.current) return;
    if (navState.current.navigationMode) return; // follow cam owns the view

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

    userGesturedRef.current = false;
    if (overviewTimerRef.current) clearTimeout(overviewTimerRef.current);
    setIsFollowing(false);
    navState.current.isFollowing = false;

    if (pts.length === 1) {
      cameraRef.current.setCamera({ centerCoordinate: pts[0], zoomLevel: 15, animationDuration: 600 });
    } else {
      const lats = pts.map(p => p[1]);
      const lngs = pts.map(p => p[0]);
      cameraRef.current.fitBounds(
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
        120,
        800
      );
    }

    // Preview over — resume the live follow cam unless the captain took
    // over the viewport or navigation started meanwhile.
    overviewTimerRef.current = setTimeout(() => {
      overviewTimerRef.current = null;
      if (userGesturedRef.current || navState.current.navigationMode) return;
      setIsFollowing(true);
      navState.current.isFollowing = true;
    }, ROUTE_PREVIEW_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, !!currentLocation, routeCoordinates]);

  // Clear the pending preview timer on unmount.
  useEffect(() => {
    return () => {
      if (overviewTimerRef.current) clearTimeout(overviewTimerRef.current);
    };
  }, []);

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
    <View
      style={[styles.container, style]}
      onLayout={(e) => { mapHeightRef.current = e.nativeEvent.layout.height || 400; }}
    >
      <MapboxGL.MapView
        style={styles.map}
        styleURL={styleURL}
        logoEnabled={false}
        attributionEnabled={false}
        compassEnabled={false}
        onRegionWillChange={onRegionWillChange}
        onDidFinishLoadingMap={() => setMapReady(true)}
      >
        <MapboxGL.Camera
          ref={cameraRef}
          defaultSettings={{
            centerCoordinate: center,
            zoomLevel: 14,
          }}
        />

        {/* Vehicle Icon — registered via MapboxGL.Image (a raw View child of
            Images is silently dropped, which left the captain puck invisible) */}
        <MapboxGL.Images>
          <MapboxGL.Image name="puck-image">
            <View style={styles.puckWrap}>
              <View style={styles.puckRing} />
              <View style={styles.puckChevron} />
            </View>
          </MapboxGL.Image>
        </MapboxGL.Images>

        {/* G9: Accuracy Circle */}
        <AccuracyCircle coordinate={vehicleCoord} accuracy={gpsAccuracy} />

        {/* G8: Labeled Pickup Marker */}
        {pickup && (
          <LabeledMarker
            id="pickup"
            coordinate={toLngLat(pickup)!}
            label={pickupLabel}
            title="PICKUP"
            color="#0F9D58"
            icon="location"
          />
        )}

        {/* G8: Labeled Drop Marker */}
        {drop && (
          <LabeledMarker
            id="drop"
            coordinate={toLngLat(drop)!}
            label={dropLabel}
            title="DROP OFF"
            color="#D93025"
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

      {/* G11: Re-center FAB — visible in ANY mode once the captain pans away */}
      {!isFollowing && !isOverviewMode && (
        <TouchableOpacity
          style={[styles.recenterFab, isDark && styles.recenterFabDark]}
          onPress={handleRecenter}
          activeOpacity={0.85}
        >
          <Ionicons name="locate" size={22} color={isDark ? '#60A5FA' : '#2563EB'} />
        </TouchableOpacity>
      )}

      {/* G13: ETA chip — Google Maps style bottom pill; tap to toggle
          full-route overview ↔ follow cam */}
      {!navigationMode && (routeDistanceMeters != null || routeDurationSeconds != null) && (
        <TouchableOpacity
          style={[styles.etaChip, isDark && styles.etaChipDark]}
          onPress={handleToggleOverview}
          activeOpacity={0.85}
        >
          <Ionicons name="navigate-circle" size={17} color={isDark ? '#60A5FA' : '#1A73E8'} />
          <Text style={[styles.etaChipText, isDark && styles.etaChipTextDark]} numberOfLines={1}>
            {formatDuration(routeDurationSeconds)}
            {routeDistanceMeters != null && formatDistance(routeDistanceMeters)
              ? ` · ${formatDistance(routeDistanceMeters)}`
              : ''}
          </Text>
          <Ionicons
            name={isOverviewMode ? 'close-circle' : 'map-outline'}
            size={14}
            color={isDark ? '#93C5FD' : '#5F6368'}
          />
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Formatting Helpers ─────────────────────────────────────────────────────

const formatDistance = (m: number | null | undefined): string => {
  if (m == null || !Number.isFinite(m) || m <= 0) return '';
  if (m >= 1000) {
    const km = m / 1000;
    return `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km`;
  }
  return `${Math.round(m)} m`;
};

const formatDuration = (s: number | null | undefined): string => {
  if (s == null || !Number.isFinite(s) || s <= 0) return '';
  const min = Math.max(1, Math.round(s / 60));
  if (min >= 60) {
    const h = Math.floor(min / 60);
    return `${h}h ${min % 60}m`;
  }
  return `${min} min`;
};

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%', overflow: 'hidden', backgroundColor: '#fff' },
  map: { flex: 1 },
  // Rapido-style captain puck: dark navy dot + white course chevron. The
  // SymbolLayer rotates it via iconRotate/iconRotationAlignment.
  puckWrap: { alignItems: 'center', justifyContent: 'center', width: 44, height: 44 },
  puckRing: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0F172A',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 7,
  },
  puckChevron: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#FFFFFF',
    marginTop: -6,
  },
  // G11: Re-center button — positioned up from the bottom sheet so it stays
  // visible in every screen layout (idle card, active-trip map, trip details).
  recenterFab: {
    position: 'absolute',
    bottom: '42%',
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
  // G13: ETA / route-overview chip — anchored bottom-center like Google Maps'
  // nav pill; sits at the map's lower edge, above any bottom sheet.
  etaChip: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.08)',
    maxWidth: '64%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
    elevation: 6,
  },
  etaChipDark: {
    backgroundColor: '#1E293B',
    borderColor: 'rgba(148,163,184,0.25)',
  },
  etaChipText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  etaChipTextDark: {
    color: '#E2E8F0',
  },
});
