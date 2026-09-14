/* eslint-disable react-hooks/exhaustive-deps -- every effect here is a deliberate WebView injection keyed on
 * field-level deps (GPS/route/props), mirroring MapLegacy's cadence; listing whole objects
 * would re-inject on every parent render and spam the bridge. */
/**
 * MapboxWebMap — Mapbox GL JS renderer inside the WebView (native).
 *
 * Renders mapbox-gl-js (the web SDK from github.com/mapbox/mapbox-gl-js) in a
 * react-native-webview, giving the captain app a Google-Maps-grade navigation
 * map without any native build requirement: vector tiles/styles, 3D follow
 * camera (bearing + pitch) in navigation mode, traffic-congestion route
 * coloring, traveled-route dimming, route arrows, labeled pickup/drop pins and
 * a dead-reckoning vehicle puck — all driven from the same public Mapbox token
 * lib/routing.ts already uses.
 *
 * Failure containment: if the CDN script, WebGL context or Mapbox style fails
 * to load, the WebView posts `map:failed` and this component calls
 * `onFallback` so `components/Map.tsx` can swap in the proven Leaflet renderer
 * (MapLegacy). A React-side watchdog covers the case where no message ever
 * arrives.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import Constants from 'expo-constants';
import { useNetwork } from '../NetworkProvider';
import { buildMapboxHtml, MAPBOX_FAILED_MESSAGE, MAPBOX_READY_MESSAGE } from './mapboxHtml';

export interface CaptainMapProps {
  pickup?: { lat: number; lng: number } | null;
  drop?: { lat: number; lng: number } | null;
  currentLocation?: { lat: number; lng: number; heading?: number | null } | null;
  vehicleType?: string;
  theme?: 'light' | 'dark';
  style?: any;
  routeCoordinates?: { lat: number; lng: number }[] | null;
  /** Increment to re-center on the captain (used by app/trip/[id].tsx). */
  recenterTrigger?: number;
  /** True while turn-by-turn is active — enables the 3D follow camera. */
  navigationMode?: boolean;
  /** True when close to the next maneuver — nudges the camera in. */
  isApproachingTurn?: boolean;
  /** Per-segment congestion from Mapbox Directions annotations. */
  congestionSegments?: string[] | null;
  routeDistanceMeters?: number | null;
  routeDurationSeconds?: number | null;
  pickupLabel?: string | null;
  dropLabel?: string | null;
  /** Called when the Mapbox renderer cannot start; caller should fall back. */
  onFallback?: () => void;
}

/** Public token only (no secret is ever embedded client-side). */
export function getMapboxJsToken(): string {
  const extra = (Constants.expoConfig as any)?.extra?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
  return (typeof extra === 'string' && extra) || process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN || '';
}

const READY_WATCHDOG_MS = 20000;

export default function MapboxWebMap({
  pickup,
  drop,
  currentLocation,
  vehicleType = 'bike',
  theme = 'light',
  style,
  routeCoordinates,
  recenterTrigger,
  navigationMode = false,
  isApproachingTurn = false,
  congestionSegments = null,
  routeDistanceMeters = null,
  routeDurationSeconds = null,
  pickupLabel = null,
  dropLabel = null,
  onFallback,
}: CaptainMapProps) {
  const webViewRef = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isFailed, setIsFailed] = useState(false);
  // Renderer-crash recovery: remount a fresh WebView once; if it dies again,
  // hand the map over to the Leaflet fallback via onFallback.
  const [webviewKey, setWebviewKey] = useState(0);
  const rendererCrashesRef = useRef(0);
  const { isConnected } = useNetwork();

  const html = useMemo(() => buildMapboxHtml(getMapboxJsToken()), []);

  const pendingJsRef = useRef<string[]>([]);
  const injectedRef = useRef<Set<string>>(new Set());

  const injectSafe = (js: string) => {
    if (!isLoaded) {
      pendingJsRef.current.push(js);
      return;
    }
    if (Platform.OS === 'web') {
      try {
        const win = (webViewRef.current as any)?.contentWindow;
        if (win) win.eval(js);
      } catch {}
    } else if (webViewRef.current) {
      webViewRef.current.injectJavaScript(js);
    }
  };

  /** Inject once per unique key while the map stays mounted (config-style
   * updates such as theme/nav mode are keyed by value so they re-run). */
  const injectKeyed = (key: string, js: string) => {
    if (injectedRef.current.has(key)) return;
    injectedRef.current.add(key);
    injectSafe(js);
  };

  const handleFallback = () => {
    if (isFailed) return;
    setIsFailed(true);
    onFallback?.();
  };

  const handleRenderProcessGone = () => {
    // Android WebView renderer died (memory). One clean remount is usually
    // enough; repeated deaths mean this device can't hold the GL map.
    rendererCrashesRef.current += 1;
    if (rendererCrashesRef.current > 1) {
      handleFallback();
      return;
    }
    setIsLoaded(false);
    setWebviewKey((k) => k + 1);
  };

  // Flush queued JS when the WebView reports the map ready.
  useEffect(() => {
    if (isLoaded && pendingJsRef.current.length > 0) {
      const pending = pendingJsRef.current.splice(0);
      pending.forEach((js) => injectSafe(js));
    }
  }, [isLoaded]);

  // Watchdog: if the WebView never says ready, fall back to the legacy map.
  useEffect(() => {
    if (isFailed) return;
    const t = setTimeout(() => {
      if (!isLoaded) handleFallback();
    }, READY_WATCHDOG_MS);
    return () => clearTimeout(t);
  }, [isLoaded, isFailed]);

  // Pins + labels
  useEffect(() => {
    const pJson = pickup ? JSON.stringify({ lat: pickup.lat, lng: pickup.lng, label: pickupLabel || 'PICKUP' }) : 'null';
    const dJson = drop ? JSON.stringify({ lat: drop.lat, lng: drop.lng, label: dropLabel || 'DROP' }) : 'null';
    injectSafe(`if (window.setMarkers) { window.setMarkers(${pJson}, ${dJson}); } true;`);
  }, [isLoaded, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, pickupLabel, dropLabel]);

  // Route geometry + congestion
  useEffect(() => {
    const routeJson = routeCoordinates && routeCoordinates.length > 1 ? JSON.stringify(routeCoordinates) : 'null';
    const congestionJson = congestionSegments && congestionSegments.length ? JSON.stringify(congestionSegments) : 'null';
    injectKeyed(
      `route:${routeJson.length}:${congestionJson.length}:${routeCoordinates?.[0]?.lat}:${routeCoordinates?.[routeCoordinates.length - 1]?.lat}`,
      `if (window.updateRoute) { window.updateRoute(${routeJson}, ${congestionJson}); } true;`
    );
  }, [isLoaded, routeCoordinates, congestionSegments]);

  // Captain puck
  useEffect(() => {
    if (currentLocation && typeof currentLocation.lat === 'number' && typeof currentLocation.lng === 'number') {
      const heading = typeof currentLocation.heading === 'number' && currentLocation.heading >= 0 ? currentLocation.heading : 'null';
      injectSafe(`if (window.updateCaptain) { window.updateCaptain(${currentLocation.lat}, ${currentLocation.lng}, ${heading}, null); } true;`);
    } else {
      injectSafe(`if (window.updateCaptain) { window.updateCaptain(null, null, null, null); } true;`);
    }
  }, [isLoaded, currentLocation?.lat, currentLocation?.lng, currentLocation?.heading]);

  // Vehicle icon
  useEffect(() => {
    injectKeyed(`vehicle:${vehicleType}`, `if (window.setVehicleType) { window.setVehicleType("${vehicleType}"); } true;`);
  }, [isLoaded, vehicleType]);

  // Theme
  useEffect(() => {
    injectKeyed(`theme:${theme}`, `if (window.setTheme) { window.setTheme(${theme === 'dark'}); } true;`);
  }, [isLoaded, theme]);

  // Navigation camera mode
  useEffect(() => {
    injectKeyed(`navmode:${navigationMode}`, `if (window.setNavigationMode) { window.setNavigationMode(${!!navigationMode}); } true;`);
  }, [isLoaded, navigationMode]);

  // Approach-turn camera hint
  useEffect(() => {
    injectKeyed(`approach:${!!isApproachingTurn}`, `if (window.setApproachingTurn) { window.setApproachingTurn(${!!isApproachingTurn}); } true;`);
  }, [isLoaded, isApproachingTurn]);

  // External recenter trigger (trip screen)
  useEffect(() => {
    if (recenterTrigger && currentLocation) {
      injectSafe(`if (window.recenter) { window.recenter(); } true;`);
    }
  }, [recenterTrigger, currentLocation]);

  const hasRoute = !!(routeCoordinates && routeCoordinates.length > 1);
  const showRouteChip =
    !navigationMode && routeDistanceMeters != null && routeDurationSeconds != null && routeDistanceMeters > 0;

  if (isFailed) return null; // dispatcher replaces us with MapLegacy

  if (!isConnected) {
    return (
      <View style={[styles.container, styles.offlinePlaceholder, style]}>
        <Text style={styles.offlineIcon}>🗺️</Text>
        <Text style={styles.offlineText}>Map unavailable offline</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <WebView
        key={webviewKey}
        ref={webViewRef}
        source={{ html, baseUrl: 'https://cdn.jsdelivr.net' }}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        mixedContentMode="always"
        onLoadEnd={() => setIsLoaded(true)}
        onMessage={(e) => {
          const data = e.nativeEvent.data;
          if (typeof data === 'string' && data.startsWith(MAPBOX_READY_MESSAGE)) {
            setIsLoaded(true);
          } else if (typeof data === 'string' && data.startsWith(MAPBOX_FAILED_MESSAGE)) {
            handleFallback();
          }
        }}
        onError={() => handleFallback()}
        onRenderProcessGone={handleRenderProcessGone}
        style={styles.webview}
      />

      {/* Overview — fit the whole route; re-enter follow via recenter */}
      {isLoaded && hasRoute && (
        <TouchableOpacity
          style={[styles.fab, styles.fabOverview]}
          onPress={() => injectSafe('if (window.overview) { window.overview(); } true;')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>🗺️</Text>
        </TouchableOpacity>
      )}

      {/* Recenter on captain (re-enables the follow camera) */}
      {isLoaded && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => injectSafe('if (window.recenter) { window.recenter(); } true;')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>🎯</Text>
        </TouchableOpacity>
      )}

      {/* Route summary chip (distance + ETA when not navigating) */}
      {isLoaded && showRouteChip && (
        <View style={styles.routeChip}>
          <Text style={styles.routeChipText}>
            {(routeDistanceMeters / 1000).toFixed(1)} km · {Math.max(1, Math.round(routeDurationSeconds / 60))} min
          </Text>
        </View>
      )}

      {!isLoaded && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <ActivityIndicator size="large" color="#0F62FE" style={styles.spinner} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  webview: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  fab: {
    position: 'absolute',
    bottom: '42%',
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFFEE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  fabOverview: {
    bottom: '48.5%',
  },
  fabIcon: {
    fontSize: 20,
  },
  routeChip: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    backgroundColor: '#0F172AEE',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  routeChipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  spinner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  offlinePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  offlineIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  offlineText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
});
