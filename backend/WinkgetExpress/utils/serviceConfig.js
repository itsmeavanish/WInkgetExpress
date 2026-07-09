const SERVICE_CONFIG = {
  bike_ride: {
    maxDistanceKm: 30,
    needsReceiverInfo: false,
    otpAtPickup: true,
    otpAtDrop: false,
    vehicleType: 'bike',
    label: 'Bike Ride',
  },
  cab_booking: {
    maxDistanceKm: 100,
    needsReceiverInfo: false,
    otpAtPickup: true,
    otpAtDrop: false,
    vehicleType: 'cab',
    label: 'Cab Booking',
  },
  intra_truck: {
    maxDistanceKm: null,
    needsReceiverInfo: true,
    otpAtPickup: true,
    otpAtDrop: true,
    vehicleType: 'truck',
    label: 'Truck Booking',
  },
  local_parcel: {
    maxDistanceKm: 30,
    needsReceiverInfo: true,
    otpAtPickup: true,
    otpAtDrop: true,
    vehicleType: 'bike',
    label: 'Local Parcel',
  },
  all_india_parcel: {
    maxDistanceKm: null,
    needsReceiverInfo: true,
    otpAtPickup: true,
    otpAtDrop: true,
    vehicleType: 'truck',
    label: 'All India Parcel',
  },
  packers_movers: {
    maxDistanceKm: null,
    needsReceiverInfo: true,
    otpAtPickup: true,
    otpAtDrop: true,
    vehicleType: 'truck',
    label: 'Packers & Movers',
  },
};

function getServiceTypeFromTransport(vehicleType) {
  if (vehicleType === 'bike') return 'bike_ride';
  if (vehicleType === 'cab') return 'cab_booking';
  if (vehicleType === 'truck') return 'intra_truck';
  return null;
}

function getServiceTypeFromParcel(vehicleType) {
  if (vehicleType === 'bike') return 'local_parcel';
  if (vehicleType === 'truck' || vehicleType === 'admin') return 'all_india_parcel';
  return 'local_parcel';
}

function getConfigForService(serviceType) {
  return SERVICE_CONFIG[serviceType] || null;
}

module.exports = {
  SERVICE_CONFIG,
  getServiceTypeFromTransport,
  getServiceTypeFromParcel,
  getConfigForService,
};
