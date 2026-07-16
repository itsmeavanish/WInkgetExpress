/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lng1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lng2 - Longitude of point 2
 * @param {number} roadMultiplier - Multiplier for road distance (default 1.0)
 * @returns {number} Distance in kilometers
 */
function calculateDistance(lat1, lng1, lat2, lng2, roadMultiplier = 1.0) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c * roadMultiplier;
}

/**
 * Validate latitude and longitude values
 * @param {number|string} lat - Latitude value
 * @param {number|string} lng - Longitude value
 * @returns {{ lat: number, lng: number } | null} Parsed coordinates or null if invalid
 */
function validateCoordinates(lat, lng) {
  lat = parseFloat(lat);
  lng = parseFloat(lng);
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

/**
 * Calculate the ROAD distance between two coordinates using an external routing
 * service (OSRM or ORS). Falls back to Haversine × ROAD_DISTANCE_MULTIPLIER
 * (default 1.4) when no service is configured or the request fails.
 *
 * Issue #10: Replaces the static Haversine × 1.4 approximation used for fare
 * calculation with actual road-network distance when a routing provider is
 * available, yielding accurate fares.
 *
 * Routing provider is selected via environment variables:
 *   - OSRM_API_URL  e.g. http://localhost:5000  (self-hosted OSRM, no key)
 *   - ORS_API_URL   e.g. https://api.openrouteservice.org  (requires ORS_API_KEY)
 *   - ROAD_DISTANCE_MULTIPLIER  fallback multiplier (default 1.4)
 *
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 * @returns {Promise<number>} Distance in kilometres
 */
async function calculateRoadDistanceKm(lat1, lng1, lat2, lng2) {
  const axios = require('axios');
  const osrmUrl = process.env.OSRM_API_URL;
  const orsUrl = process.env.ORS_API_URL;
  const orsKey = process.env.ORS_API_KEY;
  const fallbackMultiplier = parseFloat(process.env.ROAD_DISTANCE_MULTIPLIER) || 1.4;

  // --- Try OSRM (self-hosted, no API key needed) ---
  if (osrmUrl) {
    try {
      const resp = await axios.get(
        `${osrmUrl.replace(/\/$/, '')}/route/v1/driving/${lng1},${lat1};${lng2},${lat2}`,
        { params: { overview: 'false' }, timeout: 3000 }
      );
      const dist = resp.data?.routes?.[0]?.distance;
      if (typeof dist === 'number') return dist / 1000;
    } catch (_) { /* fall through */ }
  }

  // --- Try ORS (requires API key) ---
  if (orsUrl && orsKey) {
    try {
      const resp = await axios.get(
        `${orsUrl.replace(/\/$/, '')}/v2/directions/driving-car`,
        {
          params: { api_key: orsKey, start: `${lng1},${lat1}`, end: `${lng2},${lat2}` },
          timeout: 3000,
        }
      );
      const dist = resp.data?.routes?.[0]?.summary?.distance;
      if (typeof dist === 'number') return dist / 1000;
    } catch (_) { /* fall through */ }
  }

  // --- Fallback: Haversine × configurable multiplier ---
  return calculateDistance(lat1, lng1, lat2, lng2, fallbackMultiplier);
}

module.exports = { calculateDistance, validateCoordinates, calculateRoadDistanceKm };
