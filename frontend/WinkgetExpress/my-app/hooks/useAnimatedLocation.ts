/**
 * useAnimatedLocation — smoothly ease a captain puck toward incoming target
 * coordinates/heading (Captain App).
 *
 * Lives INSIDE an isolated, memoized puck component so high-frequency captain
 * updates animate only the puck (~60fps local state), never the whole map /
 * screen (Phase 2 requirement). Heading interpolation crosses 0/360 correctly.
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

export interface LatLng {
  latitude: number;
  longitude: number;
  heading?: number | null;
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

  const fromRef = useRef<{ coordinate: LatLng; heading: number | null } | null>(null);
  const rafRef = useRef<number | null>(null);

  // Seed from first valid target so the marker doesn't snap from (0,0).
  useEffect(() => {
    if (!target || fromRef.current) return;
    const seed = {
      coordinate: { latitude: target.latitude, longitude: target.longitude },
      heading: normalizeHeading(target.heading),
    };
    fromRef.current = seed;
    setFrame(seed);
  }, [target]);

  useEffect(() => {
    if (!target || !fromRef.current) return;
    const fromCoord = fromRef.current.coordinate;
    const fromHeading = fromRef.current.heading;
    const toCoord: LatLng = { latitude: target.latitude, longitude: target.longitude };
    if (coordEqual(fromCoord, toCoord)) return;

    const toHeading =
      target.heading != null
        ? normalizeHeading(target.heading)
        : bearingBetween(fromCoord.latitude, fromCoord.longitude, toCoord.latitude, toCoord.longitude);

    const start = Date.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / durationMs);
      const eased = easeInOutCubic(t);
      const coordinate: LatLng = {
        latitude: lerp(fromCoord.latitude, toCoord.latitude, eased),
        longitude: lerp(fromCoord.longitude, toCoord.longitude, eased),
      };
      const heading =
        fromHeading != null && toHeading != null
          ? interpolateHeading(fromHeading, toHeading, eased)
          : fromHeading != null
            ? fromHeading
            : toHeading;
      setFrame({ coordinate, heading });
      fromRef.current = { coordinate, heading };
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // Field-level deps: animate only when the target coordinate/heading changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.latitude, target?.longitude, target?.heading, durationMs]);

  return { coordinate: frame.coordinate, heading: frame.heading };
}
