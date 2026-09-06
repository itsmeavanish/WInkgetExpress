/** Shared, defensive coordinate normalization for Captain trip data. */
export interface CaptainCoordinates {
  lat: number;
  lng: number;
}

/**
 * Captain APIs currently return both {lat,lng} and {coords:{lat,lng}} shapes.
 * Never substitute a real-world fallback position for invalid trip coordinates:
 * doing so creates a route to an unrelated location.
 */
export function normalizeCoordinates(value: any): CaptainCoordinates | null {
  const source = value?.coords ?? value;
  if (!source) return null;

  const lat = Number(source.lat ?? source.latitude);
  const lng = Number(source.lng ?? source.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}
