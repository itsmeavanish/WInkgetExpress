export const SERVICE_CONFIG = {
  bike: {
    maxDistanceKm: 30,
    label: 'Bike Ride',
    limitMessage: 'Bike rides are available for intra-city trips only (max 30km)',
  },
  cab: {
    maxDistanceKm: 100,
    label: 'Cab Booking',
    limitMessage: 'Cab bookings are limited to 100km',
  },
  local_parcel: {
    maxDistanceKm: 30,
    label: 'Local Parcel',
    limitMessage: 'Local parcel delivery is limited to 30km',
  },
  truck: {
    maxDistanceKm: null,
    label: 'Truck Booking',
  },
  all_india_parcel: {
    maxDistanceKm: null,
    label: 'All India Parcel',
  },
  packers: {
    maxDistanceKm: null,
    label: 'Packers & Movers',
  },
};

export function getDistanceLimit(serviceKey) {
  const config = SERVICE_CONFIG[serviceKey];
  return config?.maxDistanceKm || null;
}

export function getDistanceLimitMessage(serviceKey) {
  const config = SERVICE_CONFIG[serviceKey];
  return config?.limitMessage || null;
}
