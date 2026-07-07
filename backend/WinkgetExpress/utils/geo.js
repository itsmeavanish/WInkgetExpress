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

module.exports = { calculateDistance, validateCoordinates };
