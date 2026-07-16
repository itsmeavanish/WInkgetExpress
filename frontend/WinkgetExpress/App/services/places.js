/**
 * Places / geocoding provider service for the User App.
 *
 * Responsibility: turn external provider responses (Google Places (New),
 * MapTiler Geocoding, Nominatim) into the NormalizedPlace model defined in
 * utils/location.js. External response shapes are NEVER returned to callers.
 *
 * Design:
 *   - Google is the PREFERRED provider when EXPO_PUBLIC_GOOGLE_PLACES_API_KEY is
 *     configured. Autocomplete previews do NOT include coordinates; a follow-up
 *     placeDetails() call resolves them within the SAME session token (so the
 *     pair bills as one Autocomplete session).
 *   - MapTiler (then Nominatim) is the FALLBACK when the Google key is absent
 *     or a Google request fails. Fallback previews already include coordinates,
 *     so no second request is needed for them.
 *   - Every request is cancellable (AbortSignal) and guarded by a timeout.
 *
 * Key handling (rule #28): the key is a mobile-restricted Google Places client
 * credential exposed via EXPO_PUBLIC_GOOGLE_PLACES_API_KEY (expo extra). It is
 * NOT a server secret. See MAPS_IMPLEMENTATION_STATE.md §Phase 1.
 */
import Constants from 'expo-constants';
import {
  makeNormalizedPlace,
  splitAddressLine,
  validateCoordinate,
} from '../utils/location';

const DEFAULT_TIMEOUT_MS = 6000;

function getGoogleKey() {
  const k =
    Constants.expoConfig?.extra?.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ||
    '';
  return k && k.trim();
}

function getMaptilerKey() {
  const k =
    Constants.expoConfig?.extra?.EXPO_PUBLIC_MAPTILER_KEY ||
    process.env.EXPO_PUBLIC_MAPTILER_KEY ||
    '';
  return k && k.trim();
}

export function hasGooglePlaces() {
  return !!getGoogleKey();
}

/**
 * Generate a UUID v4 for Google Places session tokens. Uses
 * crypto.getRandomValues when available, Math.random otherwise. This is a
 * session correlation id, not a security primitive.
 */
export function newSessionToken() {
  const rand =
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
      ? (buf) => {
          const a = new Uint8Array(16);
          globalThis.crypto.getRandomValues(a);
          for (let i = 0; i < 16; i++) buf[i] = a[i];
          return buf;
        }
      : (buf) => {
          for (let i = 0; i < 16; i++) {
            buf[i] = Math.floor(Math.random() * 256);
          }
          return buf;
        };

  const b = rand(new Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  const hex = b.map((x) => x.toString(16).padStart(2, '0'));
  return (
    hex.slice(0, 4).join('') +
    '-' +
    hex.slice(4, 6).join('') +
    '-' +
    hex.slice(6, 8).join('') +
    '-' +
    hex.slice(8, 10).join('') +
    '-' +
    hex.slice(10, 16).join('')
  );
}

/**
 * fetch() with a timeout and external abort. Throws Error objects carrying a
 * stable `code` field: 'timeout' | 'aborted' | 'network' | 'http' | 'parse'.
 */
async function fetchJson(url, options, timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs || DEFAULT_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      const e = new Error('Aborted');
      e.code = 'aborted';
      throw e;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let res;
  try {
    res = await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      const e = new Error('Request timed out');
      e.code = 'timeout';
      throw e;
    }
    if (err && err.name === 'AbortError') {
      const e = new Error('Aborted');
      e.code = 'aborted';
      throw e;
    }
    const e = new Error((err && err.message) || 'Network error');
    e.code = 'network';
    throw e;
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }

  if (!res.ok) {
    const e = new Error(`HTTP ${res.status}`);
    e.code = 'http';
    e.status = res.status;
    throw e;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const e = new Error('Non-JSON response');
    e.code = 'parse';
    throw e;
  }
  try {
    return await res.json();
  } catch (_err) {
    const e = new Error('Bad JSON response');
    e.code = 'parse';
    throw e;
  }
}

/* ---------------------------- Google adapters ---------------------------- */

function googlePreviewToNormalized(p) {
  const placeId = p?.placeId || null;
  const structured = p?.structuredFormat || null;
  const mainText = structured?.mainText?.text || '';
  const secText = structured?.secondaryText?.text || '';
  const fullText = p?.text?.text || (structured ? [mainText, secText].filter(Boolean).join(', ') : '');
  return makeNormalizedPlace({
    placeId,
    latitude: null,
    longitude: null,
    formattedAddress: fullText,
    primaryText: mainText || fullText,
    secondaryText: secText,
    provider: 'google',
  });
}

async function googleAutocomplete({ query, sessionToken, location, radiusM, signal, timeoutMs }) {
  const key = getGoogleKey();
  if (!key) throw Object.assign(new Error('No Google key'), { code: 'config' });

  const body = {
    input: query,
    includedRegionCodes: ['IN'],
    languageCode: 'en',
  };
  if (sessionToken) body.sessionToken = sessionToken;
  if (location) {
    body.locationBias = {
      circle: {
        center: { latitude: location.latitude, longitude: location.longitude },
        radius: radiusM || 50000,
      },
    };
  }

  const data = await fetchJson(
    'https://places.googleapis.com/v1/places:autocomplete',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
    signal
  );

  const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
  return suggestions
    .map((s) => s?.placePrediction)
    .filter(Boolean)
    .map(googlePreviewToNormalized);
}

async function googlePlaceDetails({ placeId, sessionToken, signal, timeoutMs }) {
  const key = getGoogleKey();
  if (!key) throw Object.assign(new Error('No Google key'), { code: 'config' });

  // Places (New) Place Details: field mask is a HEADER (X-Goog-FieldMask), not
  // a query param (the `fields` query param belongs to the legacy API).
  const params = new URLSearchParams();
  params.set('languageCode', 'en');
  if (sessionToken) params.set('sessionToken', sessionToken);

  const data = await fetchJson(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?${params.toString()}`,
    {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'location,formattedAddress',
      },
    },
    timeoutMs,
    signal
  );

  const loc = data?.location;
  const coords = loc ? validateCoordinate(loc.latitude, loc.longitude) : null;
  return makeNormalizedPlace({
    placeId,
    latitude: coords ? coords.latitude : null,
    longitude: coords ? coords.longitude : null,
    formattedAddress: data?.formattedAddress || '',
    primaryText: data?.formattedAddress ? splitAddressLine(data.formattedAddress).primaryText : '',
    secondaryText: data?.formattedAddress ? splitAddressLine(data.formattedAddress).secondaryText : '',
    provider: 'google',
  });
}

async function googleReverseGeocode({ latitude, longitude, signal, timeoutMs }) {
  const key = getGoogleKey();
  if (!key) throw Object.assign(new Error('No Google key'), { code: 'config' });

  const params = new URLSearchParams({
    latlng: `${latitude},${longitude}`,
    key,
    language: 'en',
    result_type: 'street_address|route|neighborhood|political|plus_code',
  });

  const data = await fetchJson(
    `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`,
    { method: 'GET' },
    timeoutMs,
    signal
  );

  if (data?.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    const e = new Error(`Google Geocoding status: ${data.status}`);
    e.code = 'http';
    throw e;
  }
  const top = Array.isArray(data?.results) && data.results[0];
  if (!top) return null;
  const { primaryText, secondaryText } = splitAddressLine(top.formatted_address || '');
  return makeNormalizedPlace({
    placeId: top.place_id || null,
    latitude,
    longitude,
    formattedAddress: top.formatted_address || '',
    primaryText,
    secondaryText,
    provider: 'google',
  });
}

/* --------------------------- MapTiler adapters --------------------------- */

async function maptilerAutocomplete({ query, signal, timeoutMs }) {
  const key = getMaptilerKey();
  if (!key) throw Object.assign(new Error('No MapTiler key'), { code: 'config' });
  const url =
    `https://api.maptiler.com/geocoding/${encodeURIComponent(query)}.json` +
    `?key=${encodeURIComponent(key)}&limit=5&country=in&language=en&autocomplete=true`;
  const data = await fetchJson(url, { method: 'GET' }, timeoutMs, signal);
  const features = Array.isArray(data?.features) ? data.features : [];
  return features.map((f) => {
    const lat = Array.isArray(f.center) ? f.center[1] : null;
    const lng = Array.isArray(f.center) ? f.center[0] : null;
    const addr = f.place_name || f.text || '';
    const { primaryText, secondaryText } = splitAddressLine(addr);
    return makeNormalizedPlace({
      placeId: f.id != null ? String(f.id) : null,
      latitude: lat,
      longitude: lng,
      formattedAddress: addr,
      primaryText: f.text || primaryText,
      secondaryText: secondaryText,
      provider: 'maptiler',
    });
  });
}

async function maptilerReverseGeocode({ latitude, longitude, signal, timeoutMs }) {
  const key = getMaptilerKey();
  if (!key) throw Object.assign(new Error('No MapTiler key'), { code: 'config' });
  const url =
    `https://api.maptiler.com/geocoding/${encodeURIComponent(longitude)},${encodeURIComponent(
      latitude
    )}.json?key=${encodeURIComponent(key)}&limit=1&language=en`;
  const data = await fetchJson(url, { method: 'GET' }, timeoutMs, signal);
  const f = Array.isArray(data?.features) && data.features[0];
  if (!f) return null;
  const addr = f.place_name || f.text || '';
  const { primaryText, secondaryText } = splitAddressLine(addr);
  return makeNormalizedPlace({
    placeId: f.id != null ? String(f.id) : null,
    latitude,
    longitude,
    formattedAddress: addr,
    primaryText: f.text || primaryText,
    secondaryText,
    provider: 'maptiler',
  });
}

/* --------------------------- Nominatim adapter --------------------------- */

const NOMINATIM_HEADERS = {
  'Accept-Language': 'en',
  'User-Agent': 'WinkgetExpress/1.0 (user-app)',
};

async function nominatimAutocomplete({ query, signal, timeoutMs }) {
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}` +
    `&limit=5&addressdetails=1&countrycodes=in`;
  const list = await fetchJson(url, { method: 'GET', headers: NOMINATIM_HEADERS }, timeoutMs, signal);
  if (!Array.isArray(list)) return [];
  return list.map((item) => {
    const addr = item.display_name || '';
    const { primaryText, secondaryText } = splitAddressLine(addr);
    return makeNormalizedPlace({
      placeId: item.place_id != null ? String(item.place_id) : null,
      latitude: item.lat != null ? parseFloat(item.lat) : null,
      longitude: item.lon != null ? parseFloat(item.lon) : null,
      formattedAddress: addr,
      primaryText,
      secondaryText,
      provider: 'nominatim',
    });
  });
}

async function nominatimReverseGeocode({ latitude, longitude, signal, timeoutMs }) {
  const url =
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;
  const data = await fetchJson(url, { method: 'GET', headers: NOMINATIM_HEADERS }, timeoutMs, signal);
  if (!data) return null;
  const addr = data.display_name || '';
  const { primaryText, secondaryText } = splitAddressLine(addr);
  return makeNormalizedPlace({
    placeId: data.place_id != null ? String(data.place_id) : null,
    latitude,
    longitude,
    formattedAddress: addr,
    primaryText,
    secondaryText,
    provider: 'nominatim',
  });
}

/* ------------------------------ Public API ----------------============== */

/**
 * Autocomplete search. Returns NormalizedPlace previews (Google previews have
 * no coordinates; fallback previews do). Always returns an array (possibly
 * empty); throws on hard provider failure so the caller can show an error state.
 *
 * @param {Object} args
 * @param {string} args.query
 * @param {string} [args.sessionToken] Google session token.
 * @param {{ latitude: number, longitude: number } | null} [args.location] User-location bias.
 * @param {number} [args.radiusM]
 * @param {AbortSignal} [args.signal]
 * @param {number} [args.timeoutMs]
 * @returns {Promise<NormalizedPlace[]>}
 */
export async function placeAutocomplete({
  query,
  sessionToken,
  location = null,
  radiusM = 50000,
  signal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const q = (query || '').trim();
  if (q.length < 2) return [];

  if (hasGooglePlaces()) {
    try {
      return await googleAutocomplete({ query: q, sessionToken, location, radiusM, signal, timeoutMs });
    } catch (err) {
      if (err && (err.code === 'aborted' || err.code === 'timeout')) throw err;
      // fall through to MapTiler / Nominatim on any non-abort Google failure
    }
  }
  if (getMaptilerKey()) {
    try {
      return await maptilerAutocomplete({ query: q, signal, timeoutMs });
    } catch (err) {
      if (err && (err.code === 'aborted' || err.code === 'timeout')) throw err;
    }
  }
  return nominatimAutocomplete({ query: q, signal, timeoutMs });
}

/**
 * Resolve coordinates for a Google Autocomplete preview, within the same
 * session. For non-Google previews (which already carry coords) this is a
 * no-op that returns the preview as a fully-formed NormalizedPlace.
 *
 * @param {{ placeId: string|null, provider?: string|null, latitude?: number|null, longitude?: number|null, formattedAddress?: string, primaryText?: string, secondaryText?: string }} preview
 */
export async function placeDetails({ preview, sessionToken, signal, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!preview) return null;
  // Fallback providers already returned coordinates with the preview.
  if (preview.provider !== 'google' && preview.latitude != null && preview.longitude != null) {
    return makeNormalizedPlace(preview);
  }
  if (!preview.placeId) {
    return makeNormalizedPlace(preview);
  }
  if (hasGooglePlaces()) {
    try {
      const resolved = await googlePlaceDetails({
        placeId: preview.placeId,
        sessionToken,
        signal,
        timeoutMs,
      });
      // Keep the friendly Autocomplete display text when the details formattedAddress is empty.
      if (!resolved.formattedAddress && preview.formattedAddress) {
        resolved.formattedAddress = preview.formattedAddress;
        if (!resolved.primaryText) resolved.primaryText = preview.primaryText;
        if (!resolved.secondaryText) resolved.secondaryText = preview.secondaryText;
      }
      return resolved;
    } catch (err) {
      if (err && (err.code === 'aborted' || err.code === 'timeout')) throw err;
      // fall through
    }
  }
  return makeNormalizedPlace(preview);
}

/**
 * Reverse geocode coordinates to a NormalizedPlace. Prefers Google (location
 * consistency per rules §12), then MapTiler, then Nominatim. Returns null only
 * if every provider returns nothing usable; callers decide how to degrade.
 */
export async function reverseGeocode({
  latitude,
  longitude,
  signal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const coords = validateCoordinate(latitude, longitude);
  if (!coords) throw Object.assign(new Error('Invalid coordinates'), { code: 'config' });

  if (hasGooglePlaces()) {
    try {
      const np = await googleReverseGeocode({ ...coords, signal, timeoutMs });
      if (np) return np;
    } catch (err) {
      if (err && (err.code === 'aborted' || err.code === 'timeout')) throw err;
    }
  }
  if (getMaptilerKey()) {
    try {
      const np = await maptilerReverseGeocode({ ...coords, signal, timeoutMs });
      if (np) return np;
    } catch (err) {
      if (err && (err.code === 'aborted' || err.code === 'timeout')) throw err;
    }
  }
  return nominatimReverseGeocode({ ...coords, signal, timeoutMs });
}
