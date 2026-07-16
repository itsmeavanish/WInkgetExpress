/**
 * Provider-agnostic location model for the User App.
 *
 * External provider response shapes (Google Places, MapTiler, Nominatim) are
 * NEVER allowed to spread through application state. Every caller consumes the
 * NormalizedPlace shape defined here. See MAPS_IMPLEMENTATION_RULES.md.
 */

/**
 * @typedef {Object} NormalizedPlace
 * @property {string|null} placeId           Provider-stable id (Google placeId, MapTiler feature id, Nominatim place_id). Null when none.
 * @property {number|null} latitude          WGS-84 latitude, or null until resolved (Google Autocomplete previews have no coords).
 * @property {number|null} longitude         WGS-84 longitude, or null until resolved.
 * @property {string}     formattedAddress   Single-line address (the canonical display/interchange string).
 * @property {string}     primaryText        Primary display line (e.g. venue/street). Falls back to formattedAddress.
 * @property {string}     secondaryText      Secondary display line (e.g. city/region). May be ''.
 * @property {string|null} provider          'google' | 'maptiler' | 'nominatim' | 'device' | null.
 */

export function isValidLatitude(lat) {
  const n = typeof lat === 'string' ? parseFloat(lat) : lat;
  return typeof n === 'number' && Number.isFinite(n) && n >= -90 && n <= 90;
}

export function isValidLongitude(lng) {
  const n = typeof lng === 'string' ? parseFloat(lng) : lng;
  return typeof n === 'number' && Number.isFinite(n) && n >= -180 && n <= 180;
}

/**
 * Validate a coordinate pair.
 * @returns {{ latitude: number, longitude: number } | null}
 */
export function validateCoordinate(lat, lng) {
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return { latitude: Number(lat), longitude: Number(lng) };
}

/**
 * Factory for the canonical NormalizedPlace. Coercion + validation happens here,
 * so callers cannot construct an invalid place. (Rule: validate lat/lng.)
 * @param {Partial<NormalizedPlace>} input
 * @returns {NormalizedPlace}
 */
export function makeNormalizedPlace(input = {}) {
  const {
    placeId = null,
    latitude = null,
    longitude = null,
    formattedAddress = '',
    primaryText = '',
    secondaryText = '',
    provider = null,
  } = input || {};

  const coords =
    latitude != null && longitude != null ? validateCoordinate(latitude, longitude) : null;

  const address = typeof formattedAddress === 'string' ? formattedAddress.trim() : '';
  const primary = typeof primaryText === 'string' && primaryText.trim() ? primaryText.trim() : address;

  return {
    placeId: placeId != null && placeId !== '' ? String(placeId) : null,
    latitude: coords ? coords.latitude : null,
    longitude: coords ? coords.longitude : null,
    formattedAddress: address,
    primaryText: primary,
    secondaryText: typeof secondaryText === 'string' ? secondaryText.trim() : '',
    provider: provider || null,
  };
}

/**
 * Bridge NormalizedPlace -> the legacy `{ lat, lng, address }` point shape that
 * explore.jsx state, ServiceFlowDrawer props, RouteMap and the backend already
 * speak. The normalized fields are carried through (optional) so the normalized
 * model is available throughout state WITHOUT breaking existing consumers.
 *
 * @param {NormalizedPlace} np
 * @param {{ carryNormalized?: boolean }} [opts]
 */
export function normalizedPlaceToLegacyPoint(np, opts = {}) {
  const { carryNormalized = true } = opts;
  if (!np) return null;
  const point = {
    lat: np.latitude,
    lng: np.longitude,
    address: np.formattedAddress || np.primaryText || '',
  };
  if (carryNormalized) {
    point.placeId = np.placeId || null;
    point.primaryText = np.primaryText || '';
    point.secondaryText = np.secondaryText || '';
    point.formattedAddress = np.formattedAddress || '';
  }
  return point;
}

/**
 * Inverse bridge: legacy point (possibly already carrying normalized fields
 * from a prior selection) -> NormalizedPlace.
 */
export function legacyPointToNormalized(point) {
  if (!point) return null;
  return makeNormalizedPlace({
    placeId: point.placeId || null,
    latitude: point.lat,
    longitude: point.lng,
    formattedAddress: point.address || point.formattedAddress || '',
    primaryText: point.primaryText || point.address || '',
    secondaryText: point.secondaryText || '',
    provider: point.provider || null,
  });
}

/**
 * Split a single-line address into primary / secondary display text on the
 * first comma. Used for providers that only return a single address line.
 */
export function splitAddressLine(address) {
  if (!address || typeof address !== 'string') {
    return { primaryText: '', secondaryText: '' };
  }
  const idx = address.indexOf(',');
  if (idx === -1) {
    return { primaryText: address.trim(), secondaryText: '' };
  }
  return {
    primaryText: address.slice(0, idx).trim(),
    secondaryText: address.slice(idx + 1).trim(),
  };
}
