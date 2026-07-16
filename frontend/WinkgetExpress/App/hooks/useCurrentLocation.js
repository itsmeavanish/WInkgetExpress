/**
 * useCurrentLocation — foreground location permission + current position +
 * reverse geocode, with explicit states for every failure mode.
 *
 * States (MAPS_IMPLEMENTATION_STATE.md §Phase 1):
 *   idle | requesting_permission | locating | reverse_geocoding | success |
 *   permission_denied | location_unavailable | error
 *
 * Reverse-geocoding failure is NON-FATAL: we degrade to a raw-coordinate
 * NormalizedPlace (provider 'device') so the rest of the flow still works.
 */
import { useCallback, useState } from 'react';
import * as Location from 'expo-location';
import { reverseGeocode } from '../services/places';
import { makeNormalizedPlace, validateCoordinate } from '../utils/location';

export const CURRENT_LOCATION_STATUS = Object.freeze({
  IDLE: 'idle',
  REQUESTING_PERMISSION: 'requesting_permission',
  LOCATING: 'locating',
  REVERSE_GEOCODING: 'reverse_geocoding',
  SUCCESS: 'success',
  PERMISSION_DENIED: 'permission_denied',
  LOCATION_UNAVAILABLE: 'location_unavailable',
  ERROR: 'error',
});

/**
 * @param {Object} [opts]
 * @param {number} [opts.timeoutMs=6000] Provider timeout for reverse geocoding.
 * @param {boolean} [opts.reverseGeocodeEnabled=true] Set false to skip reverse geocoding.
 */
export function useCurrentLocation(opts = {}) {
  const { timeoutMs = 6000, reverseGeocodeEnabled = true } = opts || {};

  const [status, setStatus] = useState(CURRENT_LOCATION_STATUS.IDLE);
  const [place, setPlace] = useState(null);
  const [error, setError] = useState(null);

  const resolve = useCallback(async () => {
    setError(null);

    // 1. Foreground permission.
    setStatus(CURRENT_LOCATION_STATUS.REQUESTING_PERMISSION);
    let perm;
    try {
      perm = await Location.requestForegroundPermissionsAsync();
    } catch (_) {
      setStatus(CURRENT_LOCATION_STATUS.LOCATION_UNAVAILABLE);
      setError('permission_service_unavailable');
      return null;
    }
    const granted =
      perm &&
      (perm.status === 'granted' ||
        perm.granted === true ||
        perm.permissions?.location?.foregroundStatus === 'granted');
    if (!granted) {
      setStatus(CURRENT_LOCATION_STATUS.PERMISSION_DENIED);
      setError('permission_denied');
      return null;
    }

    // 2. Current position.
    setStatus(CURRENT_LOCATION_STATUS.LOCATING);
    let pos;
    try {
      pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    } catch (_) {
      setStatus(CURRENT_LOCATION_STATUS.LOCATION_UNAVAILABLE);
      setError('position_unavailable');
      return null;
    }

    const coords = validateCoordinate(pos?.coords?.latitude, pos?.coords?.longitude);
    if (!coords) {
      setStatus(CURRENT_LOCATION_STATUS.LOCATION_UNAVAILABLE);
      setError('invalid_coordinates');
      return null;
    }

    // 3. Reverse geocode (failure is non-fatal -> degrade to raw coords).
    if (reverseGeocodeEnabled) {
      setStatus(CURRENT_LOCATION_STATUS.REVERSE_GEOCODING);
      try {
        const np = await reverseGeocode({
          latitude: coords.latitude,
          longitude: coords.longitude,
          timeoutMs,
        });
        if (np) {
          setPlace(np);
          setStatus(CURRENT_LOCATION_STATUS.SUCCESS);
          return np;
        }
      } catch (_) {
        // fall through to raw-coordinate degradation
      }
    }

    const degraded = makeNormalizedPlace({
      latitude: coords.latitude,
      longitude: coords.longitude,
      formattedAddress: `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      primaryText: 'Current location',
      secondaryText: `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      provider: 'device',
    });
    setPlace(degraded);
    setStatus(CURRENT_LOCATION_STATUS.SUCCESS);
    return degraded;
  }, [reverseGeocodeEnabled, timeoutMs]);

  const reset = useCallback(() => {
    setStatus(CURRENT_LOCATION_STATUS.IDLE);
    setPlace(null);
    setError(null);
  }, []);

  return { status, place, error, resolve, reset, STATUS: CURRENT_LOCATION_STATUS };
}
