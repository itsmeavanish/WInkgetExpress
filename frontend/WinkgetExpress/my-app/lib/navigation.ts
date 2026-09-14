/**
 * Captain Turn-by-Turn Navigation — JavaScript engine.
 *
 * Reliable in-app navigation built on @rnmapbox/maps + real Mapbox Directions
 * maneuver data + native voice (expo-speech). No standalone Mapbox Navigation
 * SDK (which conflicted with @rnmapbox's Maps SDK version).
 *
 * This is REAL navigation (not faked): it consumes genuine Mapbox route steps +
 * maneuver coordinates and the captain's live GPS to drive progress, voice
 * prompts, and off-route rerouting. Haversine is used only for proximity /
 * arrival thresholds (rule #21). Road distance/ETA come from the routing
 * provider (rule #20).
 *
 * Guarantees:
 * - Only ONE active session at a time
 * - stop() is idempotent
 * - Voice prompt per maneuver (pre-announcement + on-reach), no spam
 * - Off-route detection + automatic reroute
 */
import * as Speech from 'expo-speech';
import { fetchRoute, Route, RouteStep } from './routing';
import { MapMatcher, distanceAlongPolyline, SnapResult } from './mapMatching';

// --- Types (kept compatible with the previous native module surface) ---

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
  /** Mapbox maneuver type for the current step (e.g. 'turn-left', 'fork-right'). */
  currentManeuverType?: string;
  /** Instruction text for the step after the current one (for next-next preview). */
  nextStepInstruction?: string;
  /** Distance in meters to the maneuver of the step after the current one. */
  nextStepDistanceMeters?: number;
  /** Maneuver type for the next step. */
  nextStepManeuverType?: string;
  /** True when within APPROACHING_TURN_M of the next maneuver (camera hint). */
  isApproachingTurn?: boolean;
}

export interface MatchedLocation {
  latitude: number;
  longitude: number;
  bearing: number;
  speed: number;
}

export type NavigationState = 'idle' | 'routing' | 'navigating' | 'arrived' | 'error';

export interface NavigationEvent {
  type: 'progress' | 'offRoute' | 'reroute' | 'arrival' | 'locationMatched' | 'error' | 'stateChange' | 'approachingTurn';
  data: any;
}

export type NavigationEventCallback = (event: NavigationEvent) => void;

// --- Tunables ---

const STEP_REACHED_M = 30;           // within this of a maneuver point → step done
const VOICE_PRE_ANNOUNCE_M = 90;     // speak the upcoming maneuver at this distance (close)
const VOICE_FAR_ANNOUNCE_M = 500;    // G18: far pre-announcement ("In 500 meters, turn left")
const APPROACHING_TURN_M = 200;      // G2/G16: camera zoom hint distance
const ARRIVE_M = 35;                 // within this of the last maneuver → arrived
const OFF_ROUTE_M = 90;              // farther than this from the route → off-route
const OFF_ROUTE_MIN_FIXES = 3;       // consecutive off-route fixes before alert/reroute

// --- Geo helpers (Haversine — proximity only, per rule #21) ---

const R_EARTH_M = 6371000;
function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// --- Navigation Session Singleton ---

class NavigationSession {
  private state: NavigationState = 'idle';
  private callback: NavigationEventCallback | null = null;
  private route: Route | null = null;
  private destination: NavigationDestination | null = null;
  private steps: RouteStep[] = [];
  private currentStepIndex = 0;
  /** G18: Track far (500m) and close (90m) announcements separately. */
  private farAnnouncedSteps = new Set<number>();
  private closeAnnouncedSteps = new Set<number>();
  private offRouteFixes = 0;
  private rerouting = false;
  private totalDistanceM = 0;
  private totalDurationS = 0;
  private voiceEnabled = false;
  /** G2/G16: Track whether we already emitted approachingTurn for the current step. */
  private approachingTurnEmitted = false;
  /** Road-snapping matcher (mapMatching.ts) — keeps the puck on the road. */
  private matcher = new MapMatcher();
  /** Last snapped fix, for speed estimation on locationMatched events. */
  private lastMatched: { lat: number; lng: number; t: number } | null = null;

  setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
  }

  getRoute(): Route | null {
    return this.route;
  }

  getState(): NavigationState {
    return this.state;
  }

  isActive(): boolean {
    return this.state === 'navigating' || this.state === 'routing';
  }

  isAvailable(): boolean {
    return true; // JS engine — always available
  }

  private setState(s: NavigationState) {
    if (this.state === s) return;
    this.state = s;
    this.emit({ type: 'stateChange', data: { state: s } });
  }

  private emit(event: NavigationEvent) {
    if (this.callback) this.callback(event);
  }

  /**
   * Start navigation. Fetches a road route, then the caller feeds live GPS via
   * updateLocation(). If already active, stops first (single session).
   */
  async start(
    origin: NavigationOrigin,
    destination: NavigationDestination,
    callback: NavigationEventCallback
  ): Promise<boolean> {
    if (this.isActive()) await this.stop();

    this.callback = callback;
    this.destination = destination;
    this.setState('routing');

    try {
      const { route } = await fetchRoute(
        { lat: origin.latitude, lng: origin.longitude },
        { lat: destination.latitude, lng: destination.longitude }
      );
      if (!route || !route.geometry.length) {
        this.setState('error');
        this.emit({ type: 'error', data: { error: 'No route' } });
        return false;
      }
      this.setRoute(route);
      this.setState('navigating');
      // Speak the first instruction (depart).
      this.announceCurrent();
      // Show the HUD immediately — don't wait for the captain to move before
      // the first turn instruction + ETA appear (tapping "Navigate" must
      // visibly do something even while stationary).
      this.emitProgress(origin.latitude, origin.longitude, null);
      return true;
    } catch (err: any) {
      this.setState('error');
      this.emit({ type: 'error', data: { error: err?.message || 'Route fetch failed' } });
      return false;
    }
  }

  private setRoute(route: Route) {
    this.route = route;
    this.steps = (route.steps || []).filter((s) => s && s.instruction);
    this.currentStepIndex = 0;
    this.farAnnouncedSteps.clear();
    this.closeAnnouncedSteps.clear();
    this.offRouteFixes = 0;
    this.rerouting = false;
    this.approachingTurnEmitted = false;
    this.totalDistanceM = route.distanceMeters || 0;
    this.totalDurationS = route.durationSeconds || 0;
    this.matcher.setRoute(route.geometry);
    this.lastMatched = null;
  }

  /**
   * Feed a live GPS fix. Snap it to the route (road matching), then compute
   * progress, voice, off-route and emit the snapped position so the map puck
   * drives on the road instead of across buildings.
   */
  updateLocation(latitude: number, longitude: number, heading?: number | null): void {
    if (!this.isActive() || !this.route) return;

    // 0) Road-snapping.
    const snap = this.matcher.snap(latitude, longitude, heading ?? undefined);
    const progressLat = snap.isSnapped ? snap.snappedLat : latitude;
    const progressLng = snap.isSnapped ? snap.snappedLng : longitude;
    if (snap.isSnapped) {
      const now = Date.now();
      let speed = 0;
      if (this.lastMatched) {
        const dt = (now - this.lastMatched.t) / 1000;
        if (dt > 0.5) {
          speed = haversineMeters(
            this.lastMatched.lat, this.lastMatched.lng,
            snap.snappedLat, snap.snappedLng
          ) / dt;
        }
      }
      this.lastMatched = { lat: snap.snappedLat, lng: snap.snappedLng, t: now };
      const matched: MatchedLocation = {
        latitude: snap.snappedLat,
        longitude: snap.snappedLng,
        bearing: snap.snappedHeading,
        speed,
      };
      this.emit({ type: 'locationMatched', data: matched });
    } else {
      this.lastMatched = null;
    }

    // 1) Advance through completed maneuver points (snapped position when
    //    available — sharper around intersections).
    while (this.currentStepIndex < this.steps.length) {
      const step = this.steps[this.currentStepIndex];
      const mp = step.maneuverLocation;
      const reached =
        !mp || haversineMeters(progressLat, progressLng, mp.lat, mp.lng) <= STEP_REACHED_M;
      if (!reached) break;
      this.currentStepIndex++;
    }

    // 2) Off-route detection (distance from the road = snap distance).
    const offDist = snap.snapDistanceMeters;
    if (offDist > OFF_ROUTE_M) {
      this.offRouteFixes++;
      if (this.offRouteFixes >= OFF_ROUTE_MIN_FIXES) {
        this.emit({ type: 'offRoute', data: { distance: offDist } });
        this.tryReroute(latitude, longitude);
      }
    } else {
      this.offRouteFixes = 0;
    }

    // 3) Arrival.
    const dest = this.destination;
    if (dest) {
      const toDest = haversineMeters(progressLat, progressLng, dest.latitude, dest.longitude);
      if (toDest <= ARRIVE_M || this.currentStepIndex >= this.steps.length) {
        this.setState('arrived');
        this.emit({ type: 'arrival', data: {} });
        this.speak('You have arrived at your destination.');
        this.stop();
        return;
      }
    }

    // 4) Voice pre-announcement for the upcoming maneuver.
    this.maybeAnnounce(progressLat, progressLng);

    // 5) Emit progress.
    this.emitProgress(progressLat, progressLng, snap.isSnapped ? snap : null);
  }

  private announceCurrent() {
    const step = this.steps[this.currentStepIndex];
    if (step && !this.closeAnnouncedSteps.has(this.currentStepIndex)) {
      this.speak(step.instruction);
      this.closeAnnouncedSteps.add(this.currentStepIndex);
      this.farAnnouncedSteps.add(this.currentStepIndex);
    }
  }

  /**
   * G18: Multi-distance voice announcements.
   * Far announce at ~500m: "In 500 meters, turn left onto MG Road"
   * Close announce at ~90m: "Turn left onto MG Road"
   */
  private maybeAnnounce(lat: number, lng: number) {
    const step = this.steps[this.currentStepIndex];
    if (!step) return;
    const mp = step.maneuverLocation;
    if (!mp) {
      // No maneuver point to gauge distance — announce once when it becomes current.
      if (!this.closeAnnouncedSteps.has(this.currentStepIndex)) {
        this.speak(step.instruction);
        this.closeAnnouncedSteps.add(this.currentStepIndex);
        this.farAnnouncedSteps.add(this.currentStepIndex);
      }
      return;
    }
    const dist = haversineMeters(lat, lng, mp.lat, mp.lng);

    // Far pre-announcement at ~500m
    if (dist <= VOICE_FAR_ANNOUNCE_M && !this.farAnnouncedSteps.has(this.currentStepIndex)) {
      const distText = dist > 100 ? `In ${Math.round(dist / 100) * 100} meters` : 'In about 100 meters';
      this.speak(`${distText}, ${step.instruction}`);
      this.farAnnouncedSteps.add(this.currentStepIndex);
    }

    // Close pre-announcement at ~90m
    if (dist <= VOICE_PRE_ANNOUNCE_M && !this.closeAnnouncedSteps.has(this.currentStepIndex)) {
      this.speak(step.instruction);
      this.closeAnnouncedSteps.add(this.currentStepIndex);
    }
  }

  private emitProgress(lat: number, lng: number, snap: SnapResult | null) {
    const step = this.steps[this.currentStepIndex];
    const mp = step?.maneuverLocation || null;
    const distanceToNextManeuver = mp
      ? haversineMeters(lat, lng, mp.lat, mp.lng)
      : 0;

    // Traveled distance: exact along-polyline measurement when the fix is
    // snapped; otherwise fall back to the step-based approximation.
    let traveledM: number;
    if (snap && this.route) {
      traveledM = distanceAlongPolyline(this.route.geometry, snap.segmentIndex, snap.segmentFraction);
    } else {
      traveledM = 0;
      for (let i = 0; i < this.currentStepIndex && i < this.steps.length; i++) {
        traveledM += this.steps[i].distanceMeters || 0;
      }
      if (step) {
        const stepLen = step.distanceMeters || 0;
        const doneInStep = Math.max(0, stepLen - distanceToNextManeuver);
        traveledM += doneInStep;
      }
    }
    traveledM = Math.max(0, Math.min(traveledM, this.totalDistanceM));
    const total = this.totalDistanceM || traveledM || 1;
    const fractionTraveled = Math.max(0, Math.min(1, traveledM / total));
    const distanceRemaining = Math.max(0, this.totalDistanceM - traveledM);
    const durationRemaining =
      this.totalDurationS > 0
        ? Math.max(0, this.totalDurationS * (1 - fractionTraveled))
        : 0;

    // G1: Current maneuver type
    const currentManeuverType = step?.maneuverType || undefined;

    // G3: Next-next step preview
    const nextStep = this.steps[this.currentStepIndex + 1];
    let nextStepInstruction: string | undefined;
    let nextStepDistanceMeters: number | undefined;
    let nextStepManeuverType: string | undefined;
    if (nextStep) {
      nextStepInstruction = nextStep.instruction;
      nextStepDistanceMeters = nextStep.distanceMeters;
      nextStepManeuverType = nextStep.maneuverType;
    }

    // G2/G16: Approaching turn detection
    const isApproachingTurn = distanceToNextManeuver > 0 && distanceToNextManeuver <= APPROACHING_TURN_M;
    if (isApproachingTurn && !this.approachingTurnEmitted) {
      this.approachingTurnEmitted = true;
      this.emit({ type: 'approachingTurn', data: { distanceToNextManeuver } });
    } else if (!isApproachingTurn) {
      this.approachingTurnEmitted = false;
    }

    const progress: RouteProgress = {
      distanceRemaining,
      durationRemaining,
      distanceToNextManeuver,
      currentStepInstruction: step?.instruction || '',
      fractionTraveled,
      currentLegIndex: 0,
      currentStepIndex: this.currentStepIndex,
      currentManeuverType,
      nextStepInstruction,
      nextStepDistanceMeters,
      nextStepManeuverType,
      isApproachingTurn,
    };
    this.emit({ type: 'progress', data: progress });
  }

  private async tryReroute(lat: number, lng: number) {
    if (this.rerouting || !this.destination) return;
    this.rerouting = true;
    try {
      const { route } = await fetchRoute(
        { lat, lng },
        { lat: this.destination.latitude, lng: this.destination.longitude }
      );
      if (route && route.geometry.length) {
        this.setRoute(route);
        this.emit({ type: 'reroute', data: { geometry: route.geometry } });
        this.speak('Rerouting.');
      }
    } catch {
      // ignore — keep the old route
    } finally {
      this.rerouting = false;
    }
  }

  /** Update destination (e.g. pickup → drop transition). Re-fetches the route. */
  async updateDestination(
    origin: NavigationOrigin,
    destination: NavigationDestination
  ): Promise<boolean> {
    if (!this.isActive()) return false;
    this.destination = destination;
    try {
      const { route } = await fetchRoute(
        { lat: origin.latitude, lng: origin.longitude },
        { lat: destination.latitude, lng: destination.longitude }
      );
      if (!route) return false;
      this.setRoute(route);
      this.announceCurrent();
      return true;
    } catch {
      return false;
    }
  }

  async stop(): Promise<void> {
    try {
      Speech.stop();
    } catch {
      // ignore
    }
    this.route = null;
    this.steps = [];
    this.destination = null;
    this.currentStepIndex = 0;
    this.farAnnouncedSteps.clear();
    this.closeAnnouncedSteps.clear();
    this.approachingTurnEmitted = false;
    this.offRouteFixes = 0;
    this.setState('idle');
    this.callback = null;
  }

  private speak(text: string) {
    if (!this.voiceEnabled || !text) return;
    try {
      Speech.speak(text, { language: 'en', rate: 0.98, pitch: 1.0 });
    } catch {
      // TTS unavailable — navigation still works visually.
    }
  }
}

// Singleton instance
export const navigationSession = new NavigationSession();

/** JS engine is always available (no native module required). */
export function isNavigationAvailable(): boolean {
  return navigationSession.isAvailable();
}
