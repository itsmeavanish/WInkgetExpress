/**
 * useRoute — Race-safe route lifecycle hook (Captain App).
 *
 * Protects against stale route responses: if Route A starts, the destination
 * changes, Route B completes, and then Route A finishes later, Route A's result
 * is discarded (it cannot overwrite Route B).
 *
 * Mechanism: monotonically incrementing request ID + AbortController.
 *
 * States: idle | loading | success | error
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { fetchRoute, routeToLegacy, Route, RouteResult, FetchRouteOptions, LatLng, LegacyRouteResult } from '../lib/routing';

type RouteState = 'idle' | 'loading' | 'success' | 'error';

export function useRoute() {
  const [state, setState] = useState<RouteState>('idle');
  const [route, setRoute] = useState<Route | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const calculate = useCallback(async (from: LatLng, to: LatLng, opts?: FetchRouteOptions): Promise<Route | null> => {
    const thisReqId = ++reqIdRef.current;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setState('loading');
    setError(null);

    const { route: result, error: errCode } = await fetchRoute(from, to, {
      signal: controller.signal,
      ...opts,
    });

    if (thisReqId !== reqIdRef.current) return null;

    if (errCode === 'aborted') return null;

    if (result) {
      setRoute(result);
      setState('success');
      setError(null);
      return result;
    }

    setRoute(null);
    setError(errCode || 'no_route');
    setState('error');
    return null;
  }, []);

  // Abort in-flight request on unmount
  useEffect(() => {
    return () => {
      reqIdRef.current++;
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, []);

  const clear = useCallback(() => {
    reqIdRef.current++;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setRoute(null);
    setError(null);
    setState('idle');
  }, []);

  const distanceMeters = route?.distanceMeters ?? null;
  const durationSeconds = route?.durationSeconds ?? null;
  const geometry = route?.geometry ?? null;
  const legacy: LegacyRouteResult | null = routeToLegacy(route);

  return {
    state,
    route,
    error,
    calculate,
    clear,
    distanceMeters,
    durationSeconds,
    geometry,
    legacy,
  };
}
