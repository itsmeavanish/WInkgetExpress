/**
 * useAnimatedLocation — smoothly ease a marker toward incoming target
 * coordinates/heading using requestAnimationFrame + heading interpolation.
 *
 * Phase 2 design rule: "high-frequency coordinate updates must not trigger
 * unnecessary full-screen rerenders." This hook is intended to live INSIDE an
 * isolated, memoized puck component (see components/CaptainPuck*). It owns its
 * own animation state, so only the puck re-renders at ~60fps — the surrounding
 * MapView tiles and other markers never re-render on movement.
 *
 * Heading is interpolated along the shortest angular path (crosses 0/360
 * correctly) via utils/heading.interpolateHeading. When a target omits a
 * heading, one is derived from the bearing of the movement itself.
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

function coordEqual(a, b) {
  return (
    a && b && a.latitude === b.latitude && a.longitude === b.longitude
  );
}

/**
 * @param {{ latitude: number, longitude: number, heading?: number|null }|null} target
 * @param {{ durationMs?: number }} [opts]
 * @returns {{ coordinate: {latitude:number, longitude:number}|null, heading: number|null }}
 */
export function useAnimatedLocation(target, opts = {}) {
  const durationMs = opts.durationMs || DEFAULT_DURATION_MS;
  const [frame, setFrame] = useState({ coordinate: null, heading: null });

  const fromRef = useRef(null); // { coordinate, heading } at animation start
  const rafRef = useRef(null);

  // Seed from the first valid target so the marker doesn't snap from (0,0).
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
    const toCoord = { latitude: target.latitude, longitude: target.longitude };
    if (coordEqual(fromCoord, toCoord)) return; // nothing to animate

    const toHeading =
      target.heading != null
        ? normalizeHeading(target.heading)
        : bearingBetween(fromCoord.latitude, fromCoord.longitude, toCoord.latitude, toCoord.longitude);

    const start = Date.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / durationMs);
      const eased = easeInOutCubic(t);
      const coordinate = {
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
