import Constants from 'expo-constants';

const ORS_BASE = 'https://api.openrouteservice.org/v2/directions/driving-car';

function getApiKey(): string {
  return Constants.expoConfig?.extra?.EXPO_PUBLIC_ORS_API_KEY || '';
}

export interface RouteResult {
  coordinates: { lat: number; lng: number }[];
  distanceKm: number;
  durationMin: number;
}

export async function fetchRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<RouteResult | null> {
  const apiKey = getApiKey();

  if (!apiKey) {
    // Fallback to OSRM public demo if no ORS key
    return fetchRouteOSRM(from, to);
  }

  try {
    const res = await fetch(ORS_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: apiKey,
      },
      body: JSON.stringify({
        coordinates: [
          [from.lng, from.lat],
          [to.lng, to.lat],
        ],
      }),
    });

    if (!res.ok) {
      return fetchRouteOSRM(from, to);
    }

    const data = await res.json();
    const route = data.routes?.[0];
    if (!route) return null;

    const coords = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => ({ lat, lng })
    );

    return {
      coordinates: coords,
      distanceKm: route.summary.distance / 1000,
      durationMin: route.summary.duration / 60,
    };
  } catch (err) {
    console.warn('[routing] ORS failed, falling back to OSRM:', (err as Error).message);
    return fetchRouteOSRM(from, to);
  }
}

async function fetchRouteOSRM(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<RouteResult | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes?.length) return null;

    const route = data.routes[0];
    const coords = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => ({ lat, lng })
    );

    return {
      coordinates: coords,
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
    };
  } catch (err) {
    console.warn('[routing] OSRM fallback failed:', (err as Error).message);
    return null;
  }
}
