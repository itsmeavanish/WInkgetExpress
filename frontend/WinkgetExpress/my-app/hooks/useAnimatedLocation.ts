/**
 * useAnimatedLocation — production-grade vehicle animation engine (Captain App).
 *
 * Implements continuous animation loop, dead reckoning, velocity estimation,
 * GPS noise filtering, heading smoothing, and predictive positioning.
 */
import { useEffect, useRef, useState } from 'react';
import {
  bearingBetween,
  easeInOutCubic,
  interpolateHeading,
  lerp,
  normalizeHeading,
} from '../utils/heading';

const DEFAULT_DURATION_MS = 1000;
const GPS_NOISE_THRESHOLD_METERS = 2; // 5. Ignore tiny GPS jitter
const MAX_PREDICTION_MS = 2000; // 7. Stop dead reckoning after 2s
const MIN_SPEED_MPS = 0.5; // m/s, below this considered stationary
const FAST_SPEED_MPS = 5.0; // m/s, above this we reduce smoothing for linear glide

export interface LatLng {
  latitude: number;
  longitude: number;
  heading?: number | null;
}

// Haversine distance helper for real-world metrics
const toRad = (val: number) => (val * Math.PI) / 180;

function distanceInMeters(a: LatLng, b: LatLng): number {
  const R = 6371e3;
  const φ1 = toRad(a.latitude);
  const φ2 = toRad(b.latitude);
  const Δφ = toRad(b.latitude - a.latitude);
  const Δλ = toRad(b.longitude - a.longitude);

  const a_val =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a_val), Math.sqrt(1 - a_val));

  return R * c;
}

function coordEqual(a: LatLng | null, b: LatLng | null): boolean {
  return !!a && !!b && a.latitude === b.latitude && a.longitude === b.longitude;
}

export function useAnimatedLocation(
  target: LatLng | null,
  opts: { durationMs?: number } = {}
): { coordinate: LatLng | null; heading: number | null } {
  const durationMs = opts.durationMs || DEFAULT_DURATION_MS;

  const [frame, setFrame] = useState<{ coordinate: LatLng | null; heading: number | null }>({
    coordinate: null,
    heading: null,
  });

  // 16. Internal Architecture: State Machine Refs
  const engineStateRef = useRef<{
    status: 'PAUSED' | 'CATCHING_UP' | 'DEAD_RECKONING';
    lastGpsUpdateMs: number;
    lastGpsTarget: LatLng | null;
    visualPosition: LatLng | null;
    visualHeading: number | null;
    catchupStartMs: number;
    catchupDurationMs: number;
    startPosition: LatLng | null;
    startHeading: number | null;
    targetHeading: number | null;
    velocityLat: number; // deg/sec
    velocityLng: number; // deg/sec
    speedMps: number; // m/s
  }>({
    status: 'PAUSED',
    lastGpsUpdateMs: 0,
    lastGpsTarget: null,
    visualPosition: null,
    visualHeading: null,
    catchupStartMs: 0,
    catchupDurationMs: durationMs,
    startPosition: null,
    startHeading: null,
    targetHeading: null,
    velocityLat: 0,
    velocityLng: 0,
    speedMps: 0,
  });

  const rafRef = useRef<number | null>(null);

  // 1. Process incoming GPS targets
  useEffect(() => {
    if (!target) return;
    const engine = engineStateRef.current;
    const now = Date.now();
    
    // Seed first valid target without animation
    if (!engine.lastGpsTarget) {
      engine.lastGpsTarget = { latitude: target.latitude, longitude: target.longitude };
      engine.lastGpsUpdateMs = now;
      engine.visualPosition = { latitude: target.latitude, longitude: target.longitude };
      engine.visualHeading = normalizeHeading(target.heading);
      engine.status = 'PAUSED';
      setFrame({ coordinate: engine.visualPosition, heading: engine.visualHeading });
      return;
    }

    const toCoord: LatLng = { latitude: target.latitude, longitude: target.longitude };
    if (coordEqual(engine.lastGpsTarget, toCoord)) return;

    const dist = distanceInMeters(engine.lastGpsTarget, toCoord);
    
    // 5 & 12. Noise Filtering & Pause Detection
    if (dist < GPS_NOISE_THRESHOLD_METERS && engine.speedMps < MIN_SPEED_MPS) {
      return; 
    }

    const timeDeltaMs = now - engine.lastGpsUpdateMs;
    
    // 3 & 4. Velocity Estimation & Adaptive Animation Duration
    if (timeDeltaMs > 100) { // Require min time delta for stable velocity
      const dtSec = timeDeltaMs / 1000;
      engine.speedMps = dist / dtSec;
      engine.velocityLat = (toCoord.latitude - engine.lastGpsTarget.latitude) / dtSec;
      engine.velocityLng = (toCoord.longitude - engine.lastGpsTarget.longitude) / dtSec;
      // Clamp duration between 200ms and 2000ms for responsiveness and recovery
      engine.catchupDurationMs = Math.max(200, Math.min(timeDeltaMs, 2000));
    } else if (engine.speedMps === 0) {
      engine.catchupDurationMs = durationMs;
    }

    // 13. Recovery: always animate smoothly from current visual position
    engine.startPosition = engine.visualPosition ? { ...engine.visualPosition } : { ...engine.lastGpsTarget };
    engine.startHeading = engine.visualHeading;
    
    // 6. Heading Smoothing
    let newTargetHeading = engine.targetHeading;
    if (target.heading != null) {
      newTargetHeading = normalizeHeading(target.heading);
    } else if (dist > GPS_NOISE_THRESHOLD_METERS) {
      // Only infer heading from bearing if movement is substantial
      const calculatedHeading = bearingBetween(
        engine.startPosition.latitude,
        engine.startPosition.longitude,
        toCoord.latitude,
        toCoord.longitude
      );
      if (calculatedHeading != null) {
        newTargetHeading = calculatedHeading;
      }
    }
    
    if (newTargetHeading == null) {
      newTargetHeading = engine.startHeading;
    }

    engine.targetHeading = newTargetHeading;
    engine.lastGpsTarget = toCoord;
    engine.lastGpsUpdateMs = now;
    engine.catchupStartMs = now;
    engine.status = 'CATCHING_UP';

  }, [target?.latitude, target?.longitude, target?.heading, durationMs]);

  // 2. Continuous Animation Loop
  useEffect(() => {
    let lastRenderedCoord: LatLng | null = null;
    let lastRenderedHeading: number | null = null;

    const tick = () => {
      const engine = engineStateRef.current;
      const now = Date.now();
      let active = true;

      if (engine.status === 'CATCHING_UP') {
        const t = Math.min(1, (now - engine.catchupStartMs) / engine.catchupDurationMs);
        
        // 11. Adaptive Smoothing
        let eased = t;
        if (engine.speedMps < FAST_SPEED_MPS) {
          // Blend between easeInOut and linear based on speed
          const speedFactor = Math.max(0, Math.min(1, engine.speedMps / FAST_SPEED_MPS));
          eased = lerp(easeInOutCubic(t), t, speedFactor);
        }

        if (engine.startPosition && engine.lastGpsTarget) {
          engine.visualPosition = {
            latitude: lerp(engine.startPosition.latitude, engine.lastGpsTarget.latitude, eased),
            longitude: lerp(engine.startPosition.longitude, engine.lastGpsTarget.longitude, eased),
          };
        }

        if (engine.startHeading != null && engine.targetHeading != null) {
          engine.visualHeading = interpolateHeading(engine.startHeading, engine.targetHeading, eased);
        } else if (engine.targetHeading != null) {
          engine.visualHeading = engine.targetHeading;
        }

        if (t >= 1) {
          if (engine.speedMps > MIN_SPEED_MPS) {
            engine.status = 'DEAD_RECKONING';
          } else {
            engine.status = 'PAUSED';
          }
        }
      } else if (engine.status === 'DEAD_RECKONING') {
        // 7. Predictive Positioning
        const timeSinceCatchupEnd = now - (engine.catchupStartMs + engine.catchupDurationMs);
        if (timeSinceCatchupEnd > MAX_PREDICTION_MS) {
          engine.status = 'PAUSED';
        } else {
          if (engine.lastGpsTarget) {
             const dtSec = timeSinceCatchupEnd / 1000;
             engine.visualPosition = {
               latitude: engine.lastGpsTarget.latitude + engine.velocityLat * dtSec,
               longitude: engine.lastGpsTarget.longitude + engine.velocityLng * dtSec,
             };
          }
        }
      }

      if (engine.status === 'PAUSED') {
        active = false;
      }

      // 9. Minimize React Re-renders
      if (engine.visualPosition) {
         // Render if moved > 10cm or rotated > 0.5 deg, or loop is pausing
         const coordChanged = !lastRenderedCoord || distanceInMeters(lastRenderedCoord, engine.visualPosition) > 0.1;
         const headingChanged = engine.visualHeading != null && (lastRenderedHeading == null || Math.abs(engine.visualHeading - lastRenderedHeading) > 0.5);
         
         if (coordChanged || headingChanged || !active) {
            lastRenderedCoord = { ...engine.visualPosition };
            lastRenderedHeading = engine.visualHeading;
            setFrame({ coordinate: lastRenderedCoord, heading: lastRenderedHeading });
         }
      }

      // 8. Frame Independence
      if (active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (engineStateRef.current.status !== 'PAUSED' && !rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }

    // 14. Cleanup
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [target?.latitude, target?.longitude, target?.heading]);

  return { coordinate: frame.coordinate, heading: frame.heading };
}
