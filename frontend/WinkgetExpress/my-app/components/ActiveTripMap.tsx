/**
 * ActiveTripMap — the active-trip navigation surface, isolated from the home
 * screen on purpose.
 *
 * The navigation engine (useNavigation) and the live GPS feed live INSIDE
 * this component and re-render only it (a handful of views), never the
 * ~4,700-line home screen. That isolation is what keeps the app responsive
 * and crash-free while driving: GPS fixes arrive ~every 1–3 s and progress
 * updates every ~30 m — cheap here, fatal when they re-rendered all of home.
 *
 * Contains: the map (MapboxWebMap via the Map dispatcher), the turn-by-turn
 * HUD (NavigationOverlay), the To Pickup/To Drop FAB (with GPS and
 * already-at-destination guards), the voice-guidance toggle (persisted), and
 * the fullscreen toggle. Route geometry/ETA come from the parent's race-safe
 * useRoute hook.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Map from './Map';
import NavigationOverlay from './NavigationOverlay';
import { useNavigation } from '../hooks/useNavigation';
import { subscribeBridgeLocation } from '../lib/locationBridge';

interface Coords {
  lat: number;
  lng: number;
}

interface ActiveTripMapProps {
  tripStatus: string;
  pickup: Coords | null;
  drop: Coords | null;
  pickupLabel?: string | null;
  dropLabel?: string | null;
  vehicleType?: string;
  theme: 'light' | 'dark';
  routeGeometry: { lat: number; lng: number }[] | null;
  congestionSegments: string[] | null;
  routeDistanceMeters: number | null;
  routeDurationSeconds: number | null;
  /** Coarse location seed from the home screen until bridge fixes arrive. */
  coarseLocation: Coords | null;
  isMapFullscreen: boolean;
  onToggleFullscreen: () => void;
  /** "Open in Google Maps" escape hatch (used when routing fails). */
  onOpenExternalMaps: (target: 'pickup' | 'destination') => void;
}

const ARRIVED_PROXIMITY_M = 60;

function haversineM(a: Coords, b: Coords): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function ActiveTripMap({
  tripStatus,
  pickup,
  drop,
  pickupLabel,
  dropLabel,
  vehicleType,
  theme,
  routeGeometry,
  congestionSegments,
  routeDistanceMeters,
  routeDurationSeconds,
  coarseLocation,
  isMapFullscreen,
  onToggleFullscreen,
  onOpenExternalMaps,
}: ActiveTripMapProps) {
  const insets = useSafeAreaInsets();
  const isDark = theme === 'dark';
  const styles = useMemo(() => getStyles(isDark), [isDark]);

  // Live GPS at full tracker cadence — state changes here re-render ONLY
  // this small component.
  const [fineLocation, setFineLocation] = useState<
    (Coords & { heading?: number | null }) | null
  >(coarseLocation);
  const sawBridgeFixRef = useRef(false);
  useEffect(() => {
    return subscribeBridgeLocation((loc) => {
      sawBridgeFixRef.current = true;
      setFineLocation({ lat: loc.lat, lng: loc.lng, heading: loc.heading });
    });
  }, []);
  useEffect(() => {
    // Seed from the coarse copy only until the bridge delivers a real fix.
    if (!sawBridgeFixRef.current && coarseLocation) {
      setFineLocation(coarseLocation);
    }
  }, [coarseLocation]);

  const navigation = useNavigation({
    tripStatus,
    pickup,
    drop,
    currentLocation: fineLocation,
    enabled: true,
    autoStart: false,
  });

  // Destination phase for the FAB: accepted → pickup ; in_transit → drop.
  const navDestination = useMemo(() => {
    const st = String(tripStatus || '').toLowerCase();
    if (st === 'accepted' || st === 'payment_confirmed' || st === 'enroute_pickup') {
      return { label: 'Pickup', point: pickup };
    }
    if (st === 'in_transit' || st === 'in_progress' || st === 'enroute_drop') {
      return { label: 'Drop', point: drop };
    }
    return null;
  }, [tripStatus, pickup, drop]);

  // ── Voice guidance preference (persisted) ─────────────────────────────────
  const [voiceGuidance, setVoiceGuidance] = useState(false);
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem('captain.voiceGuidance')
      .then((v) => {
        if (mounted && v === '1') setVoiceGuidance(true);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setNavVoiceEnabled = navigation.setVoiceEnabled;
  useEffect(() => {
    setNavVoiceEnabled(voiceGuidance);
  }, [voiceGuidance, setNavVoiceEnabled]);

  const toggleVoiceGuidance = useCallback(() => {
    setVoiceGuidance((v) => {
      const next = !v;
      AsyncStorage.setItem('captain.voiceGuidance', next ? '1' : '0').catch(() => {});
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
      return next;
    });
  }, []);

  // ── Start / stop navigation with friendly guards ──────────────────────────
  const [navStarting, setNavStarting] = useState(false);
  const handleToggleNavigation = useCallback(async () => {
    if (navigation.navigationState === 'navigating' || navigation.navigationState === 'routing') {
      navigation.stop();
      return;
    }
    if (!navDestination?.point) return;

    // Guard 1: no GPS fix yet (typical right after accepting a trip — the
    // tracker is still warming up). Routing from the pickup itself makes
    // Mapbox return "no route", which used to look like a broken button.
    if (!fineLocation) {
      Alert.alert(
        'Getting your location',
        'Your GPS position is still loading. Wait a few seconds and tap again.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Guard 2: already at (or extremely near) the destination — starting a
    // route here is meaningless; tell the captain what to do next instead.
    if (haversineM(fineLocation, navDestination.point) <= ARRIVED_PROXIMITY_M) {
      Alert.alert(
        `You are at the ${navDestination.label.toLowerCase()}`,
        navDestination.label === 'Pickup'
          ? 'Tap ARRIVED AT PICKUP to continue with the verification code.'
          : 'Complete the trip from the trip panel below.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      setNavStarting(true);
      const ok = await navigation.start();
      if (!ok) {
        Alert.alert(
          'Navigation unavailable',
          "Couldn't calculate a route right now. Check your connection and try again.",
          [
            {
              text: 'Open in Google Maps',
              onPress: () => onOpenExternalMaps(navDestination.label === 'Pickup' ? 'pickup' : 'destination'),
            },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
      }
    } finally {
      setNavStarting(false);
    }
  }, [navigation, navDestination, fineLocation, onOpenExternalMaps]);

  // While turn-by-turn owns routing, draw ITS route (including reroutes) in
  // preference to the parent's snapshot: the parent stops re-anchoring the
  // displayed route while navigation is active (see home.tsx route-sync
  // effect), so the navigation engine's geometry is the authoritative one.
  const navRoute = navigation.route as any;
  const liveGeometry = navRoute?.geometry?.length ? navRoute.geometry : routeGeometry;
  const liveCongestion = navRoute?.congestion?.length ? navRoute.congestion : congestionSegments;
  const liveDistanceMeters = navRoute?.distanceMeters ?? routeDistanceMeters;
  const liveDurationSeconds = navRoute?.durationSeconds ?? routeDurationSeconds;

  return (
    <>
      <Map
        pickup={pickup}
        drop={drop}
        currentLocation={
          navigation.matchedLocation
            ? {
                lat: navigation.matchedLocation.latitude,
                lng: navigation.matchedLocation.longitude,
                heading: navigation.matchedLocation.bearing,
              }
            : fineLocation
        }
        vehicleType={vehicleType}
        theme={theme}
        routeCoordinates={liveGeometry}
        navigationMode={navigation.navigationState === 'navigating'}
        isApproachingTurn={navigation.isApproachingTurn}
        congestionSegments={liveCongestion}
        routeDistanceMeters={liveDistanceMeters}
        routeDurationSeconds={liveDurationSeconds}
        pickupLabel={pickupLabel}
        dropLabel={dropLabel}
        style={StyleSheet.absoluteFillObject}
      />
      <NavigationOverlay
        progress={navigation.progress}
        isOffRoute={navigation.isOffRoute}
        navigationState={navigation.navigationState}
        theme={theme}
      />

      {/* Start/Stop turn-by-turn — top-right. Destination is contextual. */}
      {navDestination && (
        <TouchableOpacity
          style={[
            styles.mapNavFab,
            navigation.navigationState === 'navigating' ? styles.mapNavFabActive : styles.mapNavFabIdle,
            { top: (insets.top || 44) + 8 },
          ]}
          activeOpacity={0.85}
          onPress={handleToggleNavigation}
          disabled={navStarting}
        >
          <Feather
            name={navigation.navigationState === 'navigating' ? 'square' : 'navigation'}
            size={20}
            color={navigation.navigationState === 'navigating' ? '#FFFFFF' : '#1A73E8'}
          />
          <Text
            style={[
              styles.mapNavFabLabel,
              navigation.navigationState === 'navigating' && styles.mapNavFabLabelActive,
            ]}
            numberOfLines={1}
          >
            {navigation.navigationState === 'navigating'
              ? 'Stop'
              : navDestination.label === 'Pickup'
                ? 'To Pickup'
                : 'To Drop'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Voice guidance toggle — directly under the nav FAB */}
      {navigation.isAvailable && (
        <TouchableOpacity
          style={[styles.mapNavFab, styles.mapNavFabIdle, { top: (insets.top || 44) + 60 }]}
          activeOpacity={0.85}
          onPress={toggleVoiceGuidance}
        >
          <Feather
            name={voiceGuidance ? 'volume-2' : 'volume-x'}
            size={17}
            color={voiceGuidance ? '#16A34A' : '#64748B'}
          />
          <Text
            style={[styles.mapNavFabLabel, { color: voiceGuidance ? '#16A34A' : '#64748B' }]}
            numberOfLines={1}
          >
            {voiceGuidance ? 'Voice On' : 'Voice Off'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Fullscreen map toggle — top-left */}
      <TouchableOpacity
        style={[
          styles.mapNavFab,
          styles.mapNavFabIdle,
          styles.mapFullscreenFab,
          { top: (insets.top || 44) + 8 },
        ]}
        activeOpacity={0.85}
        onPress={onToggleFullscreen}
      >
        <Feather name={isMapFullscreen ? 'minimize-2' : 'maximize-2'} size={17} color="#1A73E8" />
        <Text style={styles.mapNavFabLabel} numberOfLines={1}>
          {isMapFullscreen ? 'Exit' : 'Full Screen'}
        </Text>
      </TouchableOpacity>
    </>
  );
}

function getStyles(isDark: boolean) {
  const cardBg = isDark ? '#131926' : '#FFFFFF';
  const borderColor = isDark ? '#1F2E4D' : '#EAEAEA';
  return StyleSheet.create({
    mapNavFab: {
      position: 'absolute',
      right: 12,
      zIndex: 200,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
      height: 44,
      borderRadius: 22,
      flexDirection: 'row',
      gap: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 4,
    },
    mapNavFabIdle: {
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderColor,
    },
    mapNavFabActive: {
      backgroundColor: '#DC2626',
    },
    mapNavFabLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: '#1A73E8',
    },
    mapNavFabLabelActive: {
      color: '#FFFFFF',
    },
    mapFullscreenFab: {
      left: 12,
      right: undefined,
    },
  });
}

export default React.memo(ActiveTripMap);
