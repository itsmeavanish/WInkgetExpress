/**
 * Captain Turn-by-Turn Navigation Session
 *
 * Single abstraction for native Mapbox Navigation SDK integration.
 *
 * Guarantees (per MAPS_IMPLEMENTATION_RULES):
 * - Only ONE active navigation session at any time
 * - Duplicate start() does not duplicate observers
 * - stop() is idempotent
 * - Native subscriptions are cleaned on stop/destroy
 * - Terminal ride state (completed/cancelled/delivered) cannot retain navigation
 * - Never fakes native turn-by-turn in JavaScript (rule #17)
 *
 * Architecture:
 * - Uses the native MapboxNavigationModule (Kotlin) when available (dev/APK build)
 * - Emits structured progress events via callback
 * - Integrates with Phase 3 routing (Mapbox Directions API) for route data
 * - Navigation destination derives from authoritative ride state
 */
import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import { fetchRoute } from './routing';

// --- Types ---

export interface NavigationDestination {
  latitude: number;
  longitude: number;
}

export interface NavigationOrigin {
  latitude: number;
  longitude: number;
}

export interface RouteProgress {
  distanceRemaining: number;
  durationRemaining: number;
  distanceToNextManeuver: number;
  currentStepInstruction: string;
  fractionTraveled: number;
  currentLegIndex: number;
  currentStepIndex: number;
}

export interface MatchedLocation {
  latitude: number;
  longitude: number;
  bearing: number;
  speed: number;
}

export type NavigationState = 'idle' | 'routing' | 'navigating' | 'arrived' | 'error';

export interface NavigationEvent {
  type: 'progress' | 'offRoute' | 'reroute' | 'arrival' | 'locationMatched' | 'error' | 'stateChange';
  data: any;
}

export type NavigationEventCallback = (event: NavigationEvent) => void;

// --- Native Module ---

const MapboxNavigationNative = NativeModules.MapboxNavigationModule;

/**
 * Check if the native Mapbox Navigation module is available.
 * False in Expo Go or when native module isn't linked.
 */
export function isNavigationAvailable(): boolean {
  return Platform.OS === 'android' && MapboxNavigationNative != null;
}

// --- Navigation Session Singleton ---

class NavigationSession {
  private state: NavigationState = 'idle';
  private callback: NavigationEventCallback | null = null;
  private eventEmitter: NativeEventEmitter | null = null;
  private subscriptions: Array<{ remove: () => void }> = [];
  private currentDestination: NavigationDestination | null = null;
  private lastRouteJson: string | null = null;

  getState(): NavigationState {
    return this.state;
  }

  isActive(): boolean {
    return this.state === 'navigating' || this.state === 'routing';
  }

  /**
   * Start navigation to a destination.
   * If already navigating, stops the current session first (no duplicate observers).
   *
   * @param origin Captain's current position
   * @param destination Pickup or drop coordinates (from authoritative ride state)
   * @param callback Event listener for progress/maneuvers/arrival
   */
  async start(
    origin: NavigationOrigin,
    destination: NavigationDestination,
    callback: NavigationEventCallback
  ): Promise<boolean> {
    if (!isNavigationAvailable()) {
      this.emitEvent(callback, {
        type: 'error',
        data: { error: 'Native navigation not available. Requires dev/APK build.' },
      });
      return false;
    }

    // If already active, stop first (guarantees single session)
    if (this.isActive()) {
      await this.stop();
    }

    this.callback = callback;
    this.currentDestination = destination;
    this.setState('routing');

    try {
      // Phase 3 routing: fetch route via Mapbox Directions API
      const result = await fetchRoute(
        { lat: origin.latitude, lng: origin.longitude },
        { lat: destination.latitude, lng: destination.longitude }
      );

      if (!result.route) {
        this.setState('error');
        this.emitEvent(callback, {
          type: 'error',
          data: { error: result.error || 'Failed to fetch route' },
        });
        return false;
      }

      // Get the raw Mapbox Directions response for the native SDK
      // The native SDK needs the DirectionsRoute JSON
      const routeJson = await this.fetchDirectionsRouteJson(origin, destination);
      if (!routeJson) {
        this.setState('error');
        this.emitEvent(callback, {
          type: 'error',
          data: { error: 'Failed to fetch navigation route data' },
        });
        return false;
      }

      this.lastRouteJson = routeJson;

      // Register native event listeners BEFORE starting navigation
      this.registerNativeListeners();

      // Start native navigation
      await MapboxNavigationNative.startNavigation(routeJson);
      this.setState('navigating');

      return true;
    } catch (err: any) {
      this.setState('error');
      this.emitEvent(callback, {
        type: 'error',
        data: { error: err.message || 'Navigation start failed' },
      });
      this.cleanupListeners();
      return false;
    }
  }

  /**
   * Stop navigation. Idempotent — safe to call multiple times or when not navigating.
   */
  async stop(): Promise<void> {
    this.cleanupListeners();
    this.currentDestination = null;
    this.lastRouteJson = null;

    if (isNavigationAvailable() && (this.state === 'navigating' || this.state === 'routing')) {
      try {
        await MapboxNavigationNative.stopNavigation();
      } catch {
        // Idempotent: ignore errors on stop
      }
    }

    this.setState('idle');
    this.callback = null;
  }

  /**
   * Update the navigation route (e.g., when switching from pickup to drop destination).
   * Does NOT create a new session — reuses the existing one.
   */
  async updateDestination(
    origin: NavigationOrigin,
    destination: NavigationDestination
  ): Promise<boolean> {
    if (!this.isActive() || !isNavigationAvailable()) return false;

    this.currentDestination = destination;

    try {
      const routeJson = await this.fetchDirectionsRouteJson(origin, destination);
      if (!routeJson) return false;

      this.lastRouteJson = routeJson;
      await MapboxNavigationNative.updateRoute(routeJson);
      return true;
    } catch {
      return false;
    }
  }

  // --- Private ---

  private setState(newState: NavigationState) {
    if (this.state === newState) return;
    this.state = newState;
    if (this.callback) {
      this.emitEvent(this.callback, { type: 'stateChange', data: { state: newState } });
    }
  }

  private emitEvent(callback: NavigationEventCallback | null, event: NavigationEvent) {
    if (callback) callback(event);
  }

  private registerNativeListeners() {
    if (this.subscriptions.length > 0) return; // No duplicates

    if (!MapboxNavigationNative) return;
    this.eventEmitter = new NativeEventEmitter(MapboxNavigationNative);

    this.subscriptions.push(
      this.eventEmitter.addListener('onRouteProgress', (data: RouteProgress) => {
        if (this.callback) {
          this.emitEvent(this.callback, { type: 'progress', data });
        }
      })
    );

    this.subscriptions.push(
      this.eventEmitter.addListener('onOffRoute', (data: { isOffRoute: boolean }) => {
        if (this.callback && data.isOffRoute) {
          this.emitEvent(this.callback, { type: 'offRoute', data });
        }
      })
    );

    this.subscriptions.push(
      this.eventEmitter.addListener('onArrival', () => {
        this.setState('arrived');
        if (this.callback) {
          this.emitEvent(this.callback, { type: 'arrival', data: {} });
        }
      })
    );

    this.subscriptions.push(
      this.eventEmitter.addListener('onReroute', (data: { newRouteGeometry: string }) => {
        if (this.callback) {
          this.emitEvent(this.callback, { type: 'reroute', data });
        }
      })
    );

    this.subscriptions.push(
      this.eventEmitter.addListener('onLocationMatched', (data: MatchedLocation) => {
        if (this.callback) {
          this.emitEvent(this.callback, { type: 'locationMatched', data });
        }
      })
    );

    this.subscriptions.push(
      this.eventEmitter.addListener('onNavigationError', (data: { error: string }) => {
        this.setState('error');
        if (this.callback) {
          this.emitEvent(this.callback, { type: 'error', data });
        }
      })
    );
  }

  private cleanupListeners() {
    for (const sub of this.subscriptions) {
      sub.remove();
    }
    this.subscriptions = [];
    this.eventEmitter = null;
  }

  private async fetchDirectionsRouteJson(
    origin: NavigationOrigin,
    destination: NavigationDestination
  ): Promise<string | null> {
    try {
      const Constants = require('expo-constants').default;
      const token =
        Constants?.expoConfig?.extra?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
        process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
        '';

      if (!token) return null;

      const coords = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}?` +
        `access_token=${token}&geometries=geojson&overview=full&steps=true&` +
        `annotations=maxspeed,congestion&voice_instructions=true&banner_instructions=true`;

      const response = await fetch(url, { method: 'GET' });
      if (!response.ok) return null;

      const data = await response.json();
      if (!data.routes || data.routes.length === 0) return null;

      // Return the raw route JSON for the native Navigation SDK
      return JSON.stringify(data.routes[0]);
    } catch {
      return null;
    }
  }
}

// Singleton instance
export const navigationSession = new NavigationSession();
