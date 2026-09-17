/**
 * Captain Adaptive Location Tracking (Phase 4).
 *
 * Single coherent location tracking architecture for the Captain App.
 * Replaces the inline watcher in home.tsx and the dead backgroundLocation.ts.
 *
 * Operational states (per MAPS_IMPLEMENTATION_RULES.md rule #23):
 *   OFFLINE    — no tracking (captain not online)
 *   AVAILABLE  — moderate tracking (captain online, waiting for trips)
 *   ACTIVE     — navigation-grade (captain has an active trip)
 *   BACKGROUND — app backgrounded during a trip: the foreground watcher
 *                stays attached and rides Android's background grace
 *                period. Deliberately NO OS background task (its mandatory
 *                tray notification and deferred-permission behavior caused
 *                the crash/prompt cycle reported on device).
 *
 * Guarantees:
 *   - One foreground watcher at a time (idempotent start/stop)
 *   - One background task at a time (idempotent start/stop)
 *   - Normalized CaptainLocation output (lat, lng, heading, speed, accuracy, timestamp)
 *   - Coordinate, numeric, and timestamp validation
 *   - Movement/time/accuracy policy per state (not raw GPS spam)
 *   - Correct transitions on ride accept / complete / cancel / background / foreground
 */
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, AppStateStatus } from 'react-native';

// --- Types ---

export type TrackingState = 'OFFLINE' | 'AVAILABLE' | 'ACTIVE' | 'BACKGROUND';

export interface CaptainLocation {
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  timestamp: number;
}

export interface TrackingPolicy {
  accuracy: Location.Accuracy;
  timeInterval: number;
  distanceInterval: number;
}

export type LocationCallback = (location: CaptainLocation) => void;

// --- Constants ---

const BACKGROUND_TASK_NAME = 'captain-active-ride-location';
const STALE_THRESHOLD_MS = 30000;
const MIN_ACCURACY_METERS = 500;

const POLICIES: Record<Exclude<TrackingState, 'OFFLINE'>, TrackingPolicy> = {
  AVAILABLE: {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 15000,
    distanceInterval: 50,
  },
  ACTIVE: {
    accuracy: Location.Accuracy.High,
    timeInterval: 3000,
    distanceInterval: 5,
  },
  BACKGROUND: {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 10000,
    distanceInterval: 30,
  },
};

// --- Emit throttle policy (prevents flooding the backend) ---

interface EmitPolicy {
  minIntervalMs: number;
  minDistanceMeters: number;
}

const EMIT_POLICIES: Record<Exclude<TrackingState, 'OFFLINE'>, EmitPolicy> = {
  AVAILABLE: { minIntervalMs: 30000, minDistanceMeters: 100 },
  ACTIVE: { minIntervalMs: 5000, minDistanceMeters: 10 },
  BACKGROUND: { minIntervalMs: 15000, minDistanceMeters: 50 },
};

// --- Validation ---

function isValidLatitude(lat: number): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

function isValidLongitude(lng: number): boolean {
  return typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

function isValidTimestamp(ts: number): boolean {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return false;
  const age = Date.now() - ts;
  return age < STALE_THRESHOLD_MS && age > -5000;
}

function normalizeLocation(raw: Location.LocationObject): CaptainLocation | null {
  const { latitude, longitude } = raw.coords;
  if (!isValidLatitude(latitude) || !isValidLongitude(longitude)) return null;

  const accuracy = raw.coords.accuracy;
  if (accuracy != null && accuracy > MIN_ACCURACY_METERS) return null;

  const ts = raw.timestamp;
  if (!isValidTimestamp(ts)) return null;

  return {
    latitude,
    longitude,
    heading: raw.coords.heading != null && raw.coords.heading >= 0 ? raw.coords.heading : null,
    speed: raw.coords.speed != null && raw.coords.speed >= 0 ? raw.coords.speed : null,
    accuracy: accuracy != null ? accuracy : null,
    timestamp: ts,
  };
}

// --- Haversine (meters) for emit throttle ---

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// --- Background task definition (must be at module top-level) ---

let _bgCallback: LocationCallback | null = null;

TaskManager.defineTask(BACKGROUND_TASK_NAME, async ({ data, error }) => {
  if (error) return;
  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const latest = locations[locations.length - 1];
    if (latest && _bgCallback) {
      const normalized = normalizeLocation(latest);
      if (normalized) _bgCallback(normalized);
    }
  }
});

// ── Boot heal ────────────────────────────────────────────────────────────────
// Older versions of this app started an OS-level background location task
// whose foreground-service notification ("Tracking your location for active
// trip") could outlive the process that started it. The task is no longer
// used — the moment this module loads, stop any registration an old version
// left behind so its tray notification disappears immediately, without
// waiting for the user to toggle anything.
(async () => {
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME)) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_TASK_NAME);
      console.log('[Tracker] Stopped legacy background location task (boot heal)');
    }
  } catch {
    // ignore (e.g. web platform, task manager unavailable)
  }
})();

// --- Tracker class ---

class CaptainLocationTracker {
  private _state: TrackingState = 'OFFLINE';
  private _foregroundSub: Location.LocationSubscription | null = null;
  private _bgRunning = false;
  private _callback: LocationCallback | null = null;
  private _appStateSubscription: any = null;
  private _lastEmit: { lat: number; lng: number; ts: number } = { lat: 0, lng: 0, ts: 0 };
  private _hasActiveTrip = false;

  get state(): TrackingState {
    return this._state;
  }

  /**
   * Register the callback that receives validated, throttled location updates.
   * The callback is shared with the background task.
   */
  setCallback(cb: LocationCallback | null): void {
    this._callback = cb;
    _bgCallback = cb;
  }

  private _transitionLock: Promise<void> = Promise.resolve();

  /**
   * Transition to a new tracking state. Idempotent — calling with the same
   * state is a no-op. Serialized to prevent foreground/background race.
   * The chain swallows errors: a single failed transition (e.g. a transient
   * permission error) must never poison the chain — a rejected lock promise
   * used to skip every future transition and surface as an unhandled
   * rejection, which is FATAL in release builds (direct app close).
   */
  async transition(newState: TrackingState): Promise<void> {
    this._transitionLock = this._transitionLock
      .then(() => this._doTransition(newState))
      .catch((e: any) => {
        // Reset to a known state so the next transition can proceed.
        this._state = 'OFFLINE';
        this._foregroundSub = null;
        console.warn('[Tracker] transition failed, resetting to OFFLINE:', e?.message || e);
      });
    return this._transitionLock;
  }

  private async _doTransition(newState: TrackingState): Promise<void> {
    if (newState === this._state) return;

    this._state = newState;

    // Re-baseline the emit throttle so the first fix after a policy change
    // (e.g. AVAILABLE → ACTIVE when a trip is accepted) is delivered
    // immediately instead of being swallowed by the previous state's window.
    this._lastEmit = { lat: 0, lng: 0, ts: 0 };

    if (newState === 'OFFLINE') {
      await this._stopForeground();
      await this._stopBackground();
      this._hasActiveTrip = false;
      return;
    }

    if (newState === 'ACTIVE') {
      this._hasActiveTrip = true;
      await this._stopBackground();
      await this._startForeground(POLICIES.ACTIVE);
      this._listenAppState();
      return;
    }

    if (newState === 'AVAILABLE') {
      this._hasActiveTrip = false;
      await this._stopBackground();
      await this._startForeground(POLICIES.AVAILABLE);
      this._unlistenAppState();
      return;
    }

    if (newState === 'BACKGROUND') {
      // No OS background task is started anymore (see the note above
      // _stopBackground). Keep the foreground watcher attached: Android
      // lets a just-backgrounded app keep receiving fixes for a grace
      // period, and the watcher seamlessly takes over again on resume —
      // with no permission prompt and no tray notification, ever.
      this._listenAppState();
      return;
    }
  }

  /**
   * Convenience: derive the correct state from captain operational inputs.
   * Call this whenever isOnline/currentTrip/appState changes.
   */
  async update(params: {
    isOnline: boolean;
    hasActiveTrip: boolean;
    isAppActive: boolean;
  }): Promise<void> {
    const { isOnline, hasActiveTrip, isAppActive } = params;

    if (!isOnline) {
      await this.transition('OFFLINE');
      return;
    }

    if (hasActiveTrip) {
      if (isAppActive) {
        await this.transition('ACTIVE');
      } else {
        await this.transition('BACKGROUND');
      }
      return;
    }

    await this.transition('AVAILABLE');
  }

  /**
   * Check if foreground location permission is granted.
   */
  async hasForegroundPermission(): Promise<boolean> {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === 'granted';
  }

  /**
   * Request foreground location permission.
   * Returns true if granted.
   */
  async requestForegroundPermission(): Promise<boolean> {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  }

  /**
   * Check if background location permission is granted.
   */
  async hasBackgroundPermission(): Promise<boolean> {
    const { status } = await Location.getBackgroundPermissionsAsync();
    return status === 'granted';
  }

  /**
   * Request background location permission (required for BACKGROUND state).
   * Returns true if granted.
   */
  async requestBackgroundPermission(): Promise<boolean> {
    const { status } = await Location.requestBackgroundPermissionsAsync();
    return status === 'granted';
  }

  /**
   * Get one-shot current location (for UI init, doesn't affect tracking state).
   */
  async getCurrentLocation(): Promise<CaptainLocation | null> {
    try {
      const granted = await this.hasForegroundPermission();
      if (!granted) return null;
      const raw = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return normalizeLocation(raw);
    } catch {
      return null;
    }
  }

  /**
   * Whether the last emit should be suppressed by the throttle policy.
   */
  private _shouldEmit(loc: CaptainLocation): boolean {
    const policy = EMIT_POLICIES[this._state as Exclude<TrackingState, 'OFFLINE'>];
    if (!policy) return false;

    const timeDelta = loc.timestamp - this._lastEmit.ts;
    if (timeDelta < policy.minIntervalMs) {
      const dist = haversineMeters(
        this._lastEmit.lat,
        this._lastEmit.lng,
        loc.latitude,
        loc.longitude
      );
      if (dist < policy.minDistanceMeters) return false;
    }
    return true;
  }

  private _onLocation = (raw: Location.LocationObject) => {
    const loc = normalizeLocation(raw);
    if (!loc) return;
    if (!this._shouldEmit(loc)) return;

    this._lastEmit = { lat: loc.latitude, lng: loc.longitude, ts: loc.timestamp };
    this._callback?.(loc);
  };

  // --- Foreground watcher ---

  private async _startForeground(policy: TrackingPolicy): Promise<void> {
    let granted = false;
    try {
      granted = await this.requestForegroundPermission();
    } catch (e: any) {
      // Permission calls can throw transiently; this must never escape as
      // an unhandled rejection (fatal in release builds).
      console.warn('[Tracker] foreground permission check failed:', e?.message || e);
      return;
    }
    if (!granted) return;

    // Already watching with same config — skip
    if (this._foregroundSub) {
      await this._stopForeground();
    }

    try {
      this._foregroundSub = await Location.watchPositionAsync(
        {
          accuracy: policy.accuracy,
          timeInterval: policy.timeInterval,
          distanceInterval: policy.distanceInterval,
        },
        this._onLocation
      );
    } catch {
      this._foregroundSub = null;
    }
  }

  private async _stopForeground(): Promise<void> {
    if (this._foregroundSub) {
      this._foregroundSub.remove();
      this._foregroundSub = null;
    }
  }

  // --- Background task ---
  // The OS-level background location task (startLocationUpdatesAsync) has
  // been REMOVED by design: Android requires a visible foreground-service
  // notification for it ("Tracking your location for active trip"), and the
  // deferred permission dialogs + zombie services around it caused the
  // crash/prompt/notification cycle reported on device. Trip tracking runs
  // on the foreground watcher; when the app is backgrounded it simply rides
  // Android's grace period and resumes on return. _stopBackground remains
  // as a cleaner: it kills any task that an OLDER version of the app left
  // registered so its tray notification disappears.

  private async _stopBackground(): Promise<void> {
    // Always ask the OS, never trust the in-memory flag: if a previous app
    // version (or a killed process) left the background task registered, it
    // keeps running natively with its "Tracking your location" tray
    // notification — stop it whenever any transition touches this.
    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_TASK_NAME);
      }
    } catch {
      // ignore (e.g. web platform)
    }
    this._bgRunning = false;
  }

  // --- AppState listener (foreground <-> background during active trip) ---

  private _listenAppState(): void {
    if (this._appStateSubscription) return;
    this._appStateSubscription = AppState.addEventListener('change', this._onAppStateChange);
  }

  private _unlistenAppState(): void {
    if (this._appStateSubscription) {
      this._appStateSubscription.remove();
      this._appStateSubscription = null;
    }
  }

  private _onAppStateChange = async (nextState: AppStateStatus) => {
    if (!this._hasActiveTrip) return;

    if (nextState === 'active') {
      await this.transition('ACTIVE');
    } else if (nextState === 'background' || nextState === 'inactive') {
      await this.transition('BACKGROUND');
    }
  };

  /**
   * Full teardown — call when unmounting or logging out.
   */
  async destroy(): Promise<void> {
    await this._stopForeground();
    await this._stopBackground();
    this._unlistenAppState();
    this._callback = null;
    _bgCallback = null;
    this._state = 'OFFLINE';
    this._hasActiveTrip = false;
  }
}

// --- Singleton ---

export const captainTracker = new CaptainLocationTracker();
