/**
 * useNavigation — hook binding the NavigationSession to authoritative ride state.
 *
 * Destination logic (from authoritative ride lifecycle):
 * - accepted / reached_pickup → destination = pickup
 * - in_progress / in_transit → destination = drop
 * - completed / delivered / cancelled → stop navigation
 *
 * Guarantees:
 * - Only one active navigation session (singleton)
 * - Automatically starts/updates/stops based on trip status
 * - Terminal states always stop navigation
 * - Does not start if native navigation unavailable (returns status info)
 * - Production-grade state management, GPS throttling, and progress smoothing
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import {
  navigationSession,
  isNavigationAvailable,
  NavigationEvent,
  RouteProgress,
  MatchedLocation,
  NavigationState,
} from '../lib/navigation';

interface TripCoords {
  lat: number;
  lng: number;
  /** GPS heading in degrees, when the tracker provides one. */
  heading?: number | null;
}

interface UseNavigationProps {
  tripStatus: string | null;
  pickup: TripCoords | null;
  drop: TripCoords | null;
  currentLocation: TripCoords | null;
  enabled?: boolean;
  autoStart?: boolean;
}

interface UseNavigationResult {
  navigationState: NavigationState;
  isAvailable: boolean;
  progress: RouteProgress | null;
  route: any | null; // Route object
  matchedLocation: MatchedLocation | null;
  isOffRoute: boolean;
  isApproachingTurn: boolean;
  routeGeometry: any[] | null;
  currentInstruction: string | null;
  distanceRemaining: number | null;
  durationRemaining: number | null;
  voiceEnabled: boolean;
  setVoiceEnabled: (enabled: boolean) => void;
  start: () => Promise<boolean>;
  stop: () => Promise<void>;
}

const TERMINAL_STATUSES = new Set([
  'completed', 'delivered', 'cancelled', 'rejected',
]);

const PICKUP_NAV_STATUSES = new Set([
  'accepted', 'payment_confirmed', 'enroute_pickup',
]);

const DROP_NAV_STATUSES = new Set([
  'in_progress', 'in_transit', 'enroute_drop',
]);

/** Haversine distance in meters (proxity gating only). */
function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// --- Utilities ---
const log = (...args: any[]) => {
  if (__DEV__) {
    console.log('[NavigationEngine]', ...args);
  }
};

class GPSUpdateManager {
  private lastLat = 0;
  private lastLng = 0;
  private lastTime = 0;

  // Configurable thresholds for GPS updates
  private MIN_TIME_MS = 1000; // 1 second
  private MIN_DIST_M = 3; // 3 meters

  shouldUpdate(lat: number, lng: number): boolean {
    const now = Date.now();
    const timeDiff = now - this.lastTime;
    
    // Ignore updates that happen too quickly
    if (timeDiff < this.MIN_TIME_MS) return false;

    // First update
    if (this.lastLat === 0 && this.lastLng === 0) {
      this.updateLast(lat, lng, now);
      return true;
    }

    // Ignore tiny jitter
    const dist = this.haversine(lat, lng, this.lastLat, this.lastLng);
    if (dist < this.MIN_DIST_M) return false;

    this.updateLast(lat, lng, now);
    return true;
  }

  private updateLast(lat: number, lng: number, time: number) {
    this.lastLat = lat;
    this.lastLng = lng;
    this.lastTime = time;
  }
  
  reset() {
    this.lastLat = 0;
    this.lastLng = 0;
    this.lastTime = 0;
  }

  private haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371e3; // metres
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}

class ProgressManager {
  private lastDistance: number | null = null;
  private lastDuration: number | null = null;
  private lastInstruction: string | null = null;

  // Thresholds to reduce React state updates
  private DIST_THRESHOLD = 30; // meters
  private DUR_THRESHOLD = 20; // seconds

  shouldUpdate(newProgress: RouteProgress): boolean {
    if (this.lastDistance === null || this.lastDuration === null || this.lastInstruction === null) {
      this.updateLast(newProgress);
      return true;
    }

    // Always update if the instruction changes (next maneuver)
    if (newProgress.currentStepInstruction !== this.lastInstruction) {
      this.updateLast(newProgress);
      return true;
    }

    const distDiff = Math.abs(newProgress.distanceRemaining - this.lastDistance);
    const durDiff = Math.abs(newProgress.durationRemaining - this.lastDuration);

    // Only update state if meaningful progress was made
    if (distDiff > this.DIST_THRESHOLD || durDiff > this.DUR_THRESHOLD) {
      this.updateLast(newProgress);
      return true;
    }

    return false;
  }

  private updateLast(progress: RouteProgress) {
    this.lastDistance = progress.distanceRemaining;
    this.lastDuration = progress.durationRemaining;
    this.lastInstruction = progress.currentStepInstruction;
  }

  reset() {
    this.lastDistance = null;
    this.lastDuration = null;
    this.lastInstruction = null;
  }
}

class VoiceGuidanceManager {
  private lastSpoken: string | null = null;

  speak(instruction: string, voiceEnabled: boolean) {
    if (!voiceEnabled || !instruction || this.lastSpoken === instruction) {
      return;
    }

    log('Speaking instruction:', instruction);
    
    // Stop any currently playing audio so the latest instruction is heard immediately
    Speech.stop().then(() => {
      Speech.speak(instruction, {
        language: 'en-US',
        rate: 1.0,
      });
    });
    
    this.lastSpoken = instruction;
  }

  reset() {
    this.lastSpoken = null;
    Speech.stop();
  }
}

export function useNavigation({
  tripStatus,
  pickup,
  drop,
  currentLocation,
  enabled = true,
  autoStart = true,
}: UseNavigationProps): UseNavigationResult {
  // --- Core State ---
  const [navigationState, setNavigationState] = useState<NavigationState>('idle');
  const [progress, setProgress] = useState<RouteProgress | null>(null);
  const [matchedLocation, setMatchedLocation] = useState<MatchedLocation | null>(null);
  const [route, setRoute] = useState<any | null>(null);
  const [voiceEnabled, setVoiceEnabledState] = useState(false);
  const [isOffRoute, setIsOffRouteState] = useState(false);
  const [isApproachingTurn, setIsApproachingTurn] = useState(false);
  const [routeGeometry, setRouteGeometry] = useState<any[] | null>(null);
  
  // --- Mutable Refs to prevent useCallback recreation ---
  const isOffRouteRef = useRef(false);
  const voiceEnabledRef = useRef(false);
  const lastStatusRef = useRef<string | null>(null);
  const matchedLocRef = useRef<MatchedLocation | null>(null);

  // --- Internal Managers ---
  const gpsManager = useRef(new GPSUpdateManager());
  const progressManager = useRef(new ProgressManager());
  const voiceManager = useRef(new VoiceGuidanceManager());
  
  const isAvailable = isNavigationAvailable();

  const setIsOffRoute = useCallback((value: boolean) => {
    if (isOffRouteRef.current !== value) {
      isOffRouteRef.current = value;
      setIsOffRouteState(value);
    }
  }, []);

  const setVoiceEnabled = useCallback((enabled: boolean) => {
    navigationSession.setVoiceEnabled(enabled);
    setVoiceEnabledState(enabled);
    voiceEnabledRef.current = enabled;
    
    if (!enabled) {
      voiceManager.current.reset();
    }
  }, []);

  // --- Navigation Event Handler ---
  const handleNavigationEvent = useCallback((event: NavigationEvent) => {
    switch (event.type) {
      case 'progress':
        if (progressManager.current.shouldUpdate(event.data)) {
          setProgress(event.data);
        }
        
        // Auto-recover from off route state if progress resumes
        if (isOffRouteRef.current) {
          log('Recovered from off-route');
          setIsOffRoute(false);
        }

        // Voice Guidance
        voiceManager.current.speak(event.data.currentStepInstruction, voiceEnabledRef.current);
        break;
      
      case 'offRoute':
        if (!isOffRouteRef.current) {
          log('Off-route detected');
          setIsOffRoute(true);
        }
        break;
      
      case 'reroute':
        log('Reroute successful');
        setIsOffRoute(false);
        setIsApproachingTurn(false);
        const newRoute = navigationSession.getRoute();
        setRoute(newRoute);
        setRouteGeometry(newRoute?.geometry || null);
        
        // Force a progress update on a new route
        progressManager.current.reset();
        break;
      
      case 'locationMatched': {
        // Rate-limit: only re-render when the snapped position meaningfully
        // changed (≥5 m or ≥5° bearing) — raw fixes arrive every few seconds
        // and each setState here re-renders the whole home screen.
        const d = event.data as MatchedLocation;
        const prev = matchedLocRef.current;
        const moved = prev
          ? haversineM(prev.latitude, prev.longitude, d.latitude, d.longitude)
          : Infinity;
        const bearingDelta = prev != null
          ? Math.abs(((d.bearing - prev.bearing + 540) % 360) - 180)
          : Infinity;
        if (!prev || moved >= 15 || bearingDelta >= 10) {
          matchedLocRef.current = d;
          setMatchedLocation(d);
        }
        break;
      }
      
      case 'approachingTurn':
        setIsApproachingTurn(true);
        break;
      
      case 'arrival':
        log('Arrival detected');
        setIsApproachingTurn(false);
        break;
      
      case 'stateChange':
        log('Navigation state changed:', event.data.state);
        setNavigationState(event.data.state);
        break;
      
      case 'error':
        log('Navigation error:', event.data.error);
        break;
    }
  }, [setIsOffRoute]);

  // --- Core Actions ---
  const startNavigation = useCallback(async (): Promise<boolean> => {
    const origin = currentLocation || pickup;
    if (!isAvailable || !enabled || !origin) return false;

    const status = tripStatus?.toLowerCase() || '';
    let destination: TripCoords | null = null;

    if (PICKUP_NAV_STATUSES.has(status) && pickup) {
      destination = pickup;
    } else if (DROP_NAV_STATUSES.has(status) && drop) {
      destination = drop;
    }

    if (!destination) return false;

    log('Starting navigation to:', destination);
    
    // Reset internal managers for new session
    gpsManager.current.reset();
    progressManager.current.reset();
    voiceManager.current.reset();
    
    await navigationSession.start(
      { latitude: origin.lat, longitude: origin.lng },
      { latitude: destination.lat, longitude: destination.lng },
      handleNavigationEvent
    );

    const startedRoute = navigationSession.getRoute();
    setRoute(startedRoute);
    setRouteGeometry(startedRoute?.geometry || null);
    return !!startedRoute;
  }, [isAvailable, enabled, currentLocation, tripStatus, pickup, drop, handleNavigationEvent]);

  const stopNavigation = useCallback(async () => {
    log('Stopping navigation');
    await navigationSession.stop();
    setProgress(null);
    setRoute(null);
    setRouteGeometry(null);
    setMatchedLocation(null);
    setIsOffRoute(false);
    setIsApproachingTurn(false);
    setNavigationState('idle');
    
    voiceManager.current.reset();
  }, [setIsOffRoute]);

  // --- Auto-manage navigation based on trip status changes ---
  useEffect(() => {
    if (!enabled || !isAvailable) return;

    const status = tripStatus?.toLowerCase() || '';
    const prevStatus = lastStatusRef.current;
    
    if (status === prevStatus) return; // Prevent duplicate transitions
    lastStatusRef.current = status;

    log(`Trip status changed: ${prevStatus || 'none'} -> ${status}`);

    // Terminal state: always stop
    if (TERMINAL_STATUSES.has(status)) {
      stopNavigation();
      return;
    }

    // Idle/Waiting states: stop navigation
    if (!status || status === 'reached_pickup' || status === 'at_pickup' ||
        status === 'reached_destination' || status === 'at_destination') {
      stopNavigation();
      return;
    }

    const isPickupNav = PICKUP_NAV_STATUSES.has(status);
    const isDropNav = DROP_NAV_STATUSES.has(status);
    const wasPickupNav = prevStatus ? PICKUP_NAV_STATUSES.has(prevStatus) : false;

    if (!isPickupNav && !isDropNav) return;

    // Transition from pickup nav to drop nav: update destination seamlessly
    if (isDropNav && wasPickupNav && navigationSession.isActive() && currentLocation && drop) {
      log('Seamless destination update to drop-off');
      navigationSession.updateDestination(
        { latitude: currentLocation.lat, longitude: currentLocation.lng },
        { latitude: drop.lat, longitude: drop.lng }
      ).then((success) => {
        if (success) {
          const updatedRoute = navigationSession.getRoute();
          setRoute(updatedRoute);
          setRouteGeometry(updatedRoute?.geometry || null);
          progressManager.current.reset();
        } else {
          log('Destination update failed, restarting navigation');
          startNavigation();
        }
      });
      return;
    }

    // Start navigation if not already active
    const startPoint = currentLocation || pickup;
    if (autoStart && !navigationSession.isActive() && startPoint) {
      startNavigation();
    }
  }, [tripStatus, enabled, isAvailable, currentLocation, pickup, drop, startNavigation, stopNavigation, autoStart]);

  // --- GPS Update Throttling ---
  useEffect(() => {
    if (!enabled || !isAvailable || !currentLocation) return;
    if (navigationState !== 'navigating') return;

    // Only update if it passes distance/time throttling thresholds
    if (gpsManager.current.shouldUpdate(currentLocation.lat, currentLocation.lng)) {
      navigationSession.updateLocation(
        currentLocation.lat,
        currentLocation.lng,
        currentLocation.heading ?? undefined
      );
    }
  }, [currentLocation, enabled, isAvailable, navigationState]);

  // --- Cleanup on unmount ---
  useEffect(() => {
    return () => {
      navigationSession.stop();
      voiceManager.current.reset();
    };
  }, []);

  return {
    navigationState,
    isAvailable,
    progress,
    route,
    matchedLocation,
    isOffRoute,
    isApproachingTurn,
    routeGeometry,
    currentInstruction: progress?.currentStepInstruction || null,
    distanceRemaining: progress?.distanceRemaining ?? null,
    durationRemaining: progress?.durationRemaining ?? null,
    voiceEnabled,
    setVoiceEnabled,
    start: startNavigation,
    stop: stopNavigation,
  };
}
