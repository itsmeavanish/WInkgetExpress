/**
 * Get valid services for a given vehicle type based on business rules
 */
function getValidServicesForVehicle(vehicleType) {
  switch (vehicleType) {
    case 'bike':
      return ['Local Parcel', 'Bike Ride'];
    case 'truck':
      return ['Truck Booking', 'All India Parcel', 'Packers Movers'];
    case 'cab':
      return ['Cab Booking'];
    default:
      return [];
  }
}

/**
 * Validate if a captain can offer specific services based on their vehicle type
 */
function validateServicesForVehicle(vehicleType, servicesOffered) {
  const validServices = getValidServicesForVehicle(vehicleType);
  return servicesOffered.every(service => validServices.includes(service));
}

module.exports = {
  getValidServicesForVehicle,
  validateServicesForVehicle
};

