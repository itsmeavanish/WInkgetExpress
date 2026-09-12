/**
 * usePlacesSearch — debounced, cancellation-safe place autocomplete for the
 * User App.
 *
 * Guarantees (see MAPS_IMPLEMENTATION_RULES.md / Phase 1):
 *   - Debounce: typed input is only sent after `debounceMs` of inactivity.
 *   - Stale-response protection: a monotonic request id guards every search;
 *     only the most recent search's response is committed. An older search
 *     response can never overwrite a newer one.
 *   - Selection protection: a monotonic selection id guards place-details
 *     resolution; an older Place Details response can never overwrite a newer
 *     user selection.
 *   - Session token lifecycle: a Google Places session token is created per
 *     session and rotated after a selection terminates the session.
 *   - User-location bias: pass `bias` (current location) to bias results.
 *   - States: exposes idle | loading | success | empty | error for the UI.
 *
 * This hook owns search RESULTS + state only. The calling component owns the
 * input text (so existing controlled TextInput value/onChangeText contracts are
 * preserved). Selection returns a NormalizedPlace; the caller bridges it to the
 * legacy point shape via utils/location.normalizedPlaceToLegacyPoint.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { newSessionToken, placeAutocomplete, placeDetails } from '../services/places';
import { makeNormalizedPlace, validateCoordinate } from '../utils/location';

export const PLACES_STATUS = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCESS: 'success',
  EMPTY: 'empty',
  ERROR: 'error',
});

/**
 * @param {Object} [opts]
 * @param {{ latitude: number, longitude: number } | null} [opts.bias] User-location bias.
 * @param {number} [opts.debounceMs=350]
 * @param {number} [opts.minLength=3]
 * @param {number} [opts.timeoutMs=6000]
 */
export function usePlacesSearch(opts = {}) {
  const { bias = null, debounceMs = 300, minLength = 2, timeoutMs = 6000 } = opts || {};

  const [results, setResults] = useState([]);
  const [status, setStatus] = useState(PLACES_STATUS.IDLE);
  const [error, setError] = useState(null);

  const reqIdRef = useRef(0); // search stale-protection counter
  const selectIdRef = useRef(0); // selection stale-protection counter
  const abortRef = useRef(null); // current AbortController
  const debounceTimerRef = useRef(null);
  const sessionRef = useRef(newSessionToken());

  const biasRef = useRef(bias);
  biasRef.current = bias;
  const timeoutRef = useRef(timeoutMs);
  timeoutRef.current = timeoutMs;
  const minLenRef = useRef(minLength);
  minLenRef.current = minLength;

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      try {
        abortRef.current.abort();
      } catch (_) {
        /* noop */
      }
      abortRef.current = null;
    }
  }, []);

  const runSearch = useCallback(async (query, { immediate = false } = {}) => {
    const q = (query || '').trim();
    if (q.length < minLenRef.current) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      cancelInFlight();
      reqIdRef.current++; // invalidate any earlier in-flight search
      setResults([]);
      setStatus(PLACES_STATUS.IDLE);
      setError(null);
      return [];
    }

    const fire = async () => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      const myId = ++reqIdRef.current;
      setStatus(PLACES_STATUS.LOADING);
      setError(null);
      try {
        const biasCoord = biasRef.current
          ? validateCoordinate(biasRef.current.latitude, biasRef.current.longitude)
          : null;
        const items = await placeAutocomplete({
          query: q,
          sessionToken: sessionRef.current,
          location: biasCoord,
          signal: controller.signal,
          timeoutMs: timeoutRef.current,
        });
        if (myId !== reqIdRef.current) return null; // stale
        setResults(items);
        setStatus(items.length > 0 ? PLACES_STATUS.SUCCESS : PLACES_STATUS.EMPTY);
        return items;
      } catch (e) {
        if (myId !== reqIdRef.current) return null; // stale
        if (e && e.code === 'aborted') return null; // superseded by a newer search
        setResults([]);
        setStatus(PLACES_STATUS.ERROR);
        setError((e && e.code) || 'error');
        return null;
      }
    };

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (immediate) {
      return (await fire()) || [];
    }
    debounceTimerRef.current = setTimeout(() => {
      fire();
    }, debounceMs);
    return [];
  }, [cancelInFlight, debounceMs]);

  /** Debounced search, wired to onChangeText. */
  const search = useCallback((text) => {
    runSearch(text, { immediate: false });
  }, [runSearch]);

  /** Immediate (non-debounced) search, for onSubmitEditing. */
  const searchImmediate = useCallback((text) => {
    runSearch(text, { immediate: true });
  }, [runSearch]);

  /**
   * Resolve a selected preview to a full NormalizedPlace (with coordinates) and
   * terminate the search session. Stale-response safe: a newer selection can
   * never be overwritten by an older details response. Returns null if a newer
   * selection superseded this one (callers should ignore null).
   */
  const selectPlace = useCallback(
    async (preview) => {
      if (!preview) return null;
      const mySelectId = ++selectIdRef.current;

      let np;
      try {
        np = await placeDetails({
          preview,
          sessionToken: sessionRef.current,
          timeoutMs: timeoutRef.current,
        });
      } catch (e) {
        if (mySelectId !== selectIdRef.current) return null; // superseded
        setStatus(PLACES_STATUS.ERROR);
        setError((e && e.code) || 'error');
        throw e;
      }
      if (mySelectId !== selectIdRef.current) return null; // stale details

      const resolved = np || makeNormalizedPlace(preview);

      // Google Autocomplete session terminates on Place Details -> rotate token.
      sessionRef.current = newSessionToken();

      // Invalidate any in-flight autocomplete so a late search response can
      // never overwrite this selection (or repopulate the dropdown).
      reqIdRef.current++;
      cancelInFlight();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setResults([]);
      setStatus(PLACES_STATUS.IDLE);
      setError(null);
      return resolved;
    },
    [cancelInFlight]
  );

  const clear = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    cancelInFlight();
    reqIdRef.current++;
    setResults([]);
    setStatus(PLACES_STATUS.IDLE);
    setError(null);
  }, [cancelInFlight]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortRef.current) {
        try {
          abortRef.current.abort();
        } catch (_) {
          /* noop */
        }
      }
    };
  }, []);

  return {
    search,
    searchImmediate,
    selectPlace,
    clear,
    results,
    status,
    error,
    STATUS: PLACES_STATUS,
  };
}
