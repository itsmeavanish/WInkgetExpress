/**
 * useRoute — Race-safe route lifecycle hook (User App).
 *
 * Protects against stale route responses: if Route A starts, the destination
 * changes, Route B completes, and then Route A finishes later, Route A's result
 * is discarded (it cannot overwrite Route B).
 *
 * Mechanism: a monotonically incrementing request ID. Each fetch captures the
 * current ID at call time; only the response matching the latest ID commits.
 * Previous in-flight requests are also aborted via AbortController.
 *
 * States: idle | loading | success | error
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { fetchRoute, routeToLegacy } from '../utils/routing';

export function useRoute() {
  const [state, setState] = useState('idle'); // idle | loading | success | error
  const [route, setRoute] = useState(null);   // normalized route model
  const [error, setError] = useState(null);   // error code string
  const reqIdRef = useRef(0);
  const abortRef = useRef(null);

  const calculate = useCallback(async (from, to, opts = {}) => {
    // Increment request ID — this is the race guard
    const thisReqId = ++reqIdRef.current;

    // Abort any previous in-flight request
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

    // Stale-response guard: if a newer request has been issued, discard this one
    if (thisReqId !== reqIdRef.current) return null;

    if (errCode === 'aborted') {
      // Externally aborted (destination changed) — don't update state
      return null;
    }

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

  return {
    state,
    route,
    error,
    calculate,
    clear,
    // Convenience accessors
    get distanceMeters() { return route?.distanceMeters ?? null; },
    get durationSeconds() { return route?.durationSeconds ?? null; },
    get geometry() { return route?.geometry ?? null; },
    get legacy() { return routeToLegacy(route); },
  };
}
