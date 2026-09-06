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

const CONFIG = {
  REROUTE_DISTANCE_THRESHOLD_METERS: 20,
  DESTINATION_DISTANCE_TOLERANCE_METERS: 5,
  CACHE_TTL_MS: 3 * 60 * 1000, // 3 minutes
  DEBOUNCE_DELAY_MS: 300,
  MAX_RETRIES: 2,
  REQUEST_TIMEOUT_MS: 10000,
  IS_DEV: process.env.NODE_ENV === 'development',
};

type RouteState = 'idle' | 'loading' | 'success' | 'error';

// --- INTERNAL MODULES ---

const Logger = {
  log: (msg: string, ...args: any[]) => {
    if (CONFIG.IS_DEV) {
      console.log(`[useRoute] ${msg}`, ...args);
    }
  },
};

const RouteComparator = {
  degreesToRadians(degrees: number) {
    return (degrees * Math.PI) / 180;
  },

  haversineDistance(p1: LatLng, p2: LatLng): number {
    const R = 6371000;
    const dLat = this.degreesToRadians(p2.lat - p1.lat);
    const dLon = this.degreesToRadians(p2.lng - p1.lng);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.degreesToRadians(p1.lat)) *
        Math.cos(this.degreesToRadians(p2.lat)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  },

  roundCoord(coord: number, decimals: number = 4): number {
    return Number(coord.toFixed(decimals));
  },

  isSameDestination(dest1: LatLng, dest2: LatLng): boolean {
    return this.haversineDistance(dest1, dest2) <= CONFIG.DESTINATION_DISTANCE_TOLERANCE_METERS;
  },

  hasOriginDeviated(orig1: LatLng, orig2: LatLng): boolean {
    return this.haversineDistance(orig1, orig2) > CONFIG.REROUTE_DISTANCE_THRESHOLD_METERS;
  }
};

class RouteCache {
  private cache = new Map<string, { route: Route; ts: number }>();

  private makeKey(from: LatLng, to: LatLng): string {
    return `${RouteComparator.roundCoord(from.lat)},${RouteComparator.roundCoord(from.lng)}-${RouteComparator.roundCoord(to.lat)},${RouteComparator.roundCoord(to.lng)}`;
  }

  get(from: LatLng, to: LatLng): Route | null {
    const key = this.makeKey(from, to);
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.ts > CONFIG.CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }
    return entry.route;
  }

  set(from: LatLng, to: LatLng, route: Route) {
    const key = this.makeKey(from, to);
    this.cache.set(key, { route, ts: Date.now() });
  }

  clear() {
    this.cache.clear();
  }
}

const globalCache = new RouteCache();

class RetryManager {
  static async execute(
    fn: () => Promise<RouteResult>,
    isActive: () => boolean,
    retryCount: number = 0
  ): Promise<RouteResult | null> {
    if (!isActive()) return { route: null, error: 'aborted' };

    try {
      const result = await fn();
      const transientErrors = ['network', 'timeout', 'server_error'];

      if (result.error && transientErrors.includes(result.error) && retryCount < CONFIG.MAX_RETRIES) {
        if (!isActive()) return { route: null, error: 'aborted' };
        Logger.log(`Retry attempt ${retryCount + 1} for transient error: ${result.error}`);
        const delay = Math.pow(2, retryCount) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.execute(fn, isActive, retryCount + 1);
      }

      return result;
    } catch (e: any) {
      if (e.name === 'AbortError') return { route: null, error: 'aborted' };
      return { route: null, error: 'unknown' };
    }
  }
}

class TimeoutControllerManager {
  static createCombinedSignal(externalSignal?: AbortSignal): AbortController {
    const controller = new AbortController();
    if (externalSignal) {
      const onAbort = () => controller.abort();
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onAbort, { once: true });
      }
    }
    return controller;
  }
}

// --- HOOK ---

export function useRoute() {
  const [state, setState] = useState<RouteState>('idle');
  const [route, setRoute] = useState<Route | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  
  // Keep track of the currently active route to prevent UI flicker
  const activeRouteRef = useRef<Route | null>(null);
  const activeFromRef = useRef<LatLng | null>(null);
  const activeToRef = useRef<LatLng | null>(null);
  
  // Throttle/Debounce timer
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeSetState = useCallback((newState: RouteState) => {
    setState((prev) => (prev !== newState ? newState : prev));
  }, []);

  const safeSetError = useCallback((newError: string | null) => {
    setError((prev) => (prev !== newError ? newError : prev));
  }, []);

  const clearPendingRequests = useCallback(() => {
    reqIdRef.current++;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    Logger.log('Request cancelled via clear()');
    clearPendingRequests();

    activeRouteRef.current = null;
    activeFromRef.current = null;
    activeToRef.current = null;

    setRoute(null);
    safeSetError(null);
    safeSetState('idle');
  }, [clearPendingRequests, safeSetState, safeSetError]);

  useEffect(() => {
    return () => {
      clearPendingRequests();
    };
  }, [clearPendingRequests]);

  const calculate = useCallback((from: LatLng, to: LatLng, opts?: FetchRouteOptions): Promise<Route | null> => {
    return new Promise((resolve) => {
      const thisReqId = ++reqIdRef.current;
      Logger.log(`Request started [ID: ${thisReqId}]`);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // 1. Intelligent Rerouting & Deduplication
      if (activeRouteRef.current && activeFromRef.current && activeToRef.current) {
        if (RouteComparator.isSameDestination(to, activeToRef.current)) {
          if (!RouteComparator.hasOriginDeviated(from, activeFromRef.current)) {
            Logger.log(`Reroute avoided (stale): origin deviation within threshold [ID: ${thisReqId}]`);
            safeSetState('success');
            resolve(activeRouteRef.current);
            return;
          }
        }
      }

      // 2. Cache Hit
      if (!opts?.skipCache) {
        const cachedRoute = globalCache.get(from, to);
        if (cachedRoute) {
          Logger.log(`Cache hit [ID: ${thisReqId}]`);
          
          activeRouteRef.current = cachedRoute;
          activeFromRef.current = from;
          activeToRef.current = to;
          
          setRoute(cachedRoute);
          safeSetError(null);
          safeSetState('success');
          resolve(cachedRoute);
          return;
        }
      }

      // Prepare for loading (Cache Miss)
      Logger.log(`Cache miss, preparing to fetch [ID: ${thisReqId}]`);
      safeSetState('loading');
      safeSetError(null);

      // 3. Debounce network request
      debounceTimerRef.current = setTimeout(async () => {
        if (thisReqId !== reqIdRef.current) {
          Logger.log(`Request rejected (stale) before fetch [ID: ${thisReqId}]`);
          resolve(null);
          return;
        }

        if (abortRef.current) {
          abortRef.current.abort();
        }

        const controller = TimeoutControllerManager.createCombinedSignal(opts?.signal);
        abortRef.current = controller;

        const fetchOpts: FetchRouteOptions = {
          ...opts,
          signal: controller.signal,
          timeoutMs: opts?.timeoutMs || CONFIG.REQUEST_TIMEOUT_MS,
        };

        const isActive = () => thisReqId === reqIdRef.current;
        const fetchTask = () => fetchRoute(from, to, fetchOpts);

        // 4. Retry Logic
        const result = await RetryManager.execute(fetchTask, isActive);

        if (!isActive()) {
          Logger.log(`Request rejected (stale) after fetch [ID: ${thisReqId}]`);
          resolve(null);
          return;
        }

        if (!result) {
          resolve(null);
          return;
        }

        const { route: fetchedRoute, error: errCode } = result;

        if (errCode === 'aborted') {
          Logger.log(`Request cancelled via signal [ID: ${thisReqId}]`);
          resolve(null);
          return;
        }

        if (fetchedRoute) {
          Logger.log(`Route accepted [ID: ${thisReqId}]`);
          globalCache.set(from, to, fetchedRoute);
          
          activeRouteRef.current = fetchedRoute;
          activeFromRef.current = from;
          activeToRef.current = to;
          
          setRoute(fetchedRoute);
          safeSetError(null);
          safeSetState('success');
          resolve(fetchedRoute);
          return;
        }

        Logger.log(`Route error [ID: ${thisReqId}]: ${errCode}`);
        if (errCode === 'timeout') {
          Logger.log(`Timeout occurred [ID: ${thisReqId}]`);
        }

        // On failure, clear the active route to accurately reflect error state
        activeRouteRef.current = null;
        setRoute(null);
        safeSetError(errCode || 'no_route');
        safeSetState('error');
        resolve(null);
      }, CONFIG.DEBOUNCE_DELAY_MS);
    });
  }, [safeSetState, safeSetError]);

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
