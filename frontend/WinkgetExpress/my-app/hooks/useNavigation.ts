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
 */
import { useCallback, useEffect, useRef, useState } from 'react';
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
  matchedLocation: MatchedLocation | null;
  isOffRoute: boolean;
  currentInstruction: string | null;
  distanceRemaining: number | null;
  durationRemaining: number | null;
  start: () => Promise<void>;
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

export function useNavigation({
  tripStatus,
  pickup,
  drop,
  currentLocation,
  enabled = true,
  autoStart = true,
}: UseNavigationProps): UseNavigationResult {
  const [navigationState, setNavigationState] = useState<NavigationState>('idle');
  const [progress, setProgress] = useState<RouteProgress | null>(null);
  const [matchedLocation, setMatchedLocation] = useState<MatchedLocation | null>(null);
  const [isOffRoute, setIsOffRoute] = useState(false);
  const lastStatusRef = useRef<string | null>(null);
  const isAvailable = isNavigationAvailable();

  const handleNavigationEvent = useCallback((event: NavigationEvent) => {
    switch (event.type) {
      case 'progress':
        setProgress(event.data);
        setIsOffRoute(false);
        break;
      case 'offRoute':
        setIsOffRoute(true);
        break;
      case 'reroute':
        setIsOffRoute(false);
        break;
      case 'locationMatched':
        setMatchedLocation(event.data);
        break;
      case 'arrival':
        break;
      case 'stateChange':
        setNavigationState(event.data.state);
        break;
      case 'error':
        break;
    }
  }, []);

  const startNavigation = useCallback(async () => {
    if (!isAvailable || !enabled || !currentLocation) return;

    const status = tripStatus?.toLowerCase() || '';
    let destination: TripCoords | null = null;

    if (PICKUP_NAV_STATUSES.has(status) && pickup) {
      destination = pickup;
    } else if (DROP_NAV_STATUSES.has(status) && drop) {
      destination = drop;
    }

    if (!destination) return;

    await navigationSession.start(
      { latitude: currentLocation.lat, longitude: currentLocation.lng },
      { latitude: destination.lat, longitude: destination.lng },
      handleNavigationEvent
    );
  }, [isAvailable, enabled, currentLocation, tripStatus, pickup, drop, handleNavigationEvent]);

  const stopNavigation = useCallback(async () => {
    await navigationSession.stop();
    setProgress(null);
    setMatchedLocation(null);
    setIsOffRoute(false);
    setNavigationState('idle');
  }, []);

  // Auto-manage navigation based on trip status changes
  useEffect(() => {
    if (!enabled || !isAvailable) return;

    const status = tripStatus?.toLowerCase() || '';
    const prevStatus = lastStatusRef.current;
    lastStatusRef.current = status;

    // Terminal state: always stop
    if (TERMINAL_STATUSES.has(status)) {
      stopNavigation();
      return;
    }

    // No status or reached_pickup (waiting at pickup): stop navigation
    if (!status || status === 'reached_pickup' || status === 'at_pickup' ||
        status === 'reached_destination' || status === 'at_destination') {
      stopNavigation();
      return;
    }

    // Status changed — update destination
    const isPickupNav = PICKUP_NAV_STATUSES.has(status);
    const isDropNav = DROP_NAV_STATUSES.has(status);
    const wasPickupNav = prevStatus ? PICKUP_NAV_STATUSES.has(prevStatus) : false;

    if (!isPickupNav && !isDropNav) return;

    // Transition from pickup nav to drop nav: update destination
    if (isDropNav && wasPickupNav && navigationSession.isActive() && currentLocation && drop) {
      navigationSession.updateDestination(
        { latitude: currentLocation.lat, longitude: currentLocation.lng },
        { latitude: drop.lat, longitude: drop.lng }
      );
      return;
    }

    // Start navigation if not already active (only when auto-start is enabled;
    // otherwise the captain starts it manually via the on-map Navigate button)
    if (autoStart && !navigationSession.isActive() && currentLocation) {
      startNavigation();
    }
  }, [tripStatus, enabled, isAvailable, currentLocation, pickup, drop, startNavigation, stopNavigation, autoStart]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      navigationSession.stop();
    };
  }, []);

  return {
    navigationState,
    isAvailable,
    progress,
    matchedLocation,
    isOffRoute,
    currentInstruction: progress?.currentStepInstruction || null,
    distanceRemaining: progress?.distanceRemaining ?? null,
    durationRemaining: progress?.durationRemaining ?? null,
    start: startNavigation,
    stop: stopNavigation,
  };
}
