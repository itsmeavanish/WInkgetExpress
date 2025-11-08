const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');
const { Trip } = require('../models/Trip.model');
const { generateOtp, hashOtp, verifyOtp } = require('../utils/otp.helpers');

const listNearbyTrips = async (req, res) => {
  try {
    const captain = req.captain;
    const { lat, lng, radius = 10 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({ message: 'Latitude and longitude are required' });
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const radiusKm = parseFloat(radius);

    console.log(`[CaptainTrips] Searching for trips near captain ${captain._id} at (${latitude}, ${longitude}) within ${radiusKm}km`);
    console.log(`[CaptainTrips] Captain vehicle: ${captain.vehicleType}, subtype: ${captain.vehicleSubType}, services: ${captain.servicesOffered}`);

    // Helper function to calculate distance using Haversine formula
    const calculateDistance = (lat1, lng1, lat2, lng2) => {
      const R = 6371; // Earth's radius in km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    };

    // Helper function to normalize service names for comparison
    // Maps backend service types (cab_booking) to captain service names (Cab Booking)
    const normalizeServiceName = (serviceType) => {
      const serviceMap = {
        'cab_booking': 'Cab Booking',
        'bike_ride': 'Bike Ride',
        'local_parcel': 'Local Parcel',
        'packers_movers': 'Packers Movers',
        'intra_truck': 'Truck Booking',
        'all_india_parcel': 'All India Parcel'
      };
      return serviceMap[serviceType] || serviceType;
    };

    // Helper function to check if captain can handle this service
    const canHandleService = (serviceType, vehicleType, vehicleSubType) => {
      // Special handling for packers_movers service - it requires trucks
      // PackersMove model doesn't have vehicleType field, so we assume it's for trucks
      if (serviceType === 'packers_movers') {
        if (captain.vehicleType !== 'truck') {
          console.log(`[CaptainTrips] Packers & Movers service requires truck, captain has ${captain.vehicleType}`);
          return false;
        }
        // Check if truck driver has this service enabled
        if (captain.servicesOffered && captain.servicesOffered.length > 0) {
          const normalizedService = normalizeServiceName(serviceType);
          const serviceMatches = captain.servicesOffered.includes(normalizedService) || 
                                captain.servicesOffered.includes(serviceType) ||
                                captain.servicesOffered.some(s => 
                                  s.toLowerCase().replace(/\s+/g, '_') === serviceType.toLowerCase()
                                );
          if (!serviceMatches) {
            console.log(`[CaptainTrips] Truck driver does not have packers_movers enabled. Services: ${JSON.stringify(captain.servicesOffered)}`);
            return false;
          }
          console.log(`[CaptainTrips] Allowing packers_movers for truck driver (service enabled)`);
        } else {
          // If servicesOffered is empty, allow for backward compatibility
          console.log(`[CaptainTrips] No servicesOffered defined, allowing packers_movers for truck driver`);
        }
        return true;
      }
      
      // Special handling for all_india_parcel service (parcels with vehicleType='truck')
      // Truck parcels can be shown if either "All India Parcel" OR "Truck Booking" is enabled
      if (serviceType === 'all_india_parcel') {
        if (captain.vehicleType !== 'truck') {
          console.log(`[CaptainTrips] All India Parcel service requires truck, captain has ${captain.vehicleType}`);
          return false;
        }
        // Check if truck driver has "All India Parcel" OR "Truck Booking" enabled
        if (captain.servicesOffered && captain.servicesOffered.length > 0) {
          const hasAllIndiaParcel = captain.servicesOffered.includes('All India Parcel') || 
                                   captain.servicesOffered.some(s => 
                                     s.toLowerCase().replace(/\s+/g, '_') === 'all_india_parcel'
                                   );
          const hasTruckBooking = captain.servicesOffered.includes('Truck Booking') || 
                                 captain.servicesOffered.some(s => 
                                   s.toLowerCase().replace(/\s+/g, '_') === 'intra_truck'
                                 );
          
          if (!hasAllIndiaParcel && !hasTruckBooking) {
            console.log(`[CaptainTrips] Truck driver does not have all_india_parcel or truck_booking enabled. Services: ${JSON.stringify(captain.servicesOffered)}`);
            return false;
          }
          console.log(`[CaptainTrips] Allowing all_india_parcel for truck driver (All India Parcel: ${hasAllIndiaParcel}, Truck Booking: ${hasTruckBooking})`);
        } else {
          // If servicesOffered is empty, allow for backward compatibility
          console.log(`[CaptainTrips] No servicesOffered defined, allowing all_india_parcel for truck driver`);
        }
        return true;
      }
      
      // For other services, check if captain's vehicle type matches
      // If vehicleType is undefined (e.g., for some packers trips), skip this check
      if (vehicleType && captain.vehicleType !== vehicleType) {
        console.log(`[CaptainTrips] Vehicle type mismatch: captain=${captain.vehicleType}, trip=${vehicleType}`);
        return false;
      }
      
      // Check if captain offers this service
      // Distinguish between:
      // - servicesOffered is undefined/null → allow all (backward compatibility)
      // - servicesOffered is empty array [] → reject all (all services disabled)
      // - servicesOffered has items → check if service matches
      if (Array.isArray(captain.servicesOffered)) {
        if (captain.servicesOffered.length === 0) {
          // Empty array means all services are explicitly disabled
          console.log(`[CaptainTrips] All services disabled (empty array), rejecting service ${serviceType}`);
          return false;
        }
        // Array has items, check if this service is enabled
        const normalizedService = normalizeServiceName(serviceType);
        const serviceMatches = captain.servicesOffered.includes(normalizedService) || 
                              captain.servicesOffered.includes(serviceType) ||
                              captain.servicesOffered.some(s => 
                                s.toLowerCase().replace(/\s+/g, '_') === serviceType.toLowerCase()
                              );
        
        if (!serviceMatches) {
          console.log(`[CaptainTrips] Service not offered: captain services=${JSON.stringify(captain.servicesOffered)}, required=${serviceType} (normalized: ${normalizedService})`);
          return false;
        }
      } else {
        // If servicesOffered is undefined/null, allow all services for the vehicle type (backward compatibility)
        console.log(`[CaptainTrips] No servicesOffered defined, allowing service based on vehicle type match`);
      }
      
      // Check vehicle subtype only if both trip and captain have subtypes
      // If only one has a subtype, allow it (flexible matching)
      if (vehicleSubType && captain.vehicleSubType) {
        if (captain.vehicleSubType !== vehicleSubType) {
          console.log(`[CaptainTrips] Vehicle subtype mismatch: captain=${captain.vehicleSubType}, trip=${vehicleSubType}`);
          // Don't filter out - allow if vehicle type matches
        }
      }
      
      return true;
    };

    // Helper function to filter and format trips
    const filterAndFormatTrips = (trips, tripType) => {
      console.log(`[CaptainTrips] filterAndFormatTrips: Processing ${trips.length} ${tripType} trips`);
      
      // First filter by distance
      const withinDistance = trips.filter(trip => {
        if (!trip.pickup || !trip.pickup.lat || !trip.pickup.lng) {
          console.log(`[CaptainTrips] Trip ${trip._id} has invalid pickup location`);
          return false;
        }
        const distance = calculateDistance(latitude, longitude, trip.pickup.lat, trip.pickup.lng);
        const within = distance <= radiusKm;
        if (!within) {
          console.log(`[CaptainTrips] Trip ${trip._id} (${tripType}) is ${distance.toFixed(2)}km away (radius: ${radiusKm}km) - filtered out`);
        }
        return within;
      });
      console.log(`[CaptainTrips] After distance filter: ${withinDistance.length} ${tripType} trips within ${radiusKm}km`);
      
      // Map to formatted trips
      const formatted = withinDistance.map(trip => ({
        id: trip._id,
        type: tripType,
        pickup: trip.pickup,
        delivery: trip.destination || trip.delivery,
        // For packers trips, set vehicleType to 'truck' since PackersMove model doesn't have this field
        vehicleType: trip.vehicleType || (tripType === 'packers' ? 'truck' : undefined),
        vehicleSubType: trip.vehicleSubType,
        fareEstimate: trip.fareEstimate,
        distanceKm: trip.distanceKm || 0,
        status: trip.status,
        createdAt: trip.createdAt,
        // Service-specific fields
        ...(tripType === 'parcel' && {
          package: trip.package,
          receiverName: trip.receiverName,
          receiverContact: trip.receiverContact
        }),
        ...(tripType === 'packers' && {
          selectedItems: trip.selectedItems,
          receiverName: trip.receiverName,
          receiverContact: trip.receiverContact,
          receiverAddress: trip.receiverAddress
        }),
        ...(tripType === 'transport' && {
          // Transport-specific fields if any
        })
      }));
      
      // Determine service type for each trip
      const serviceTypeMap = formatted.map(trip => {
        let serviceType = '';
        if (tripType === 'parcel') {
          serviceType = trip.vehicleType === 'truck' ? 'all_india_parcel' : 'local_parcel';
        } else if (tripType === 'packers') {
          serviceType = 'packers_movers';
        } else if (tripType === 'transport') {
          serviceType = trip.vehicleType === 'bike' ? 'bike_ride' : 
                       trip.vehicleType === 'cab' ? 'cab_booking' : 
                       trip.vehicleType === 'truck' ? 'intra_truck' : '';
        }
        return { trip, serviceType };
      });
      
      // Filter by service matching
      const serviceFiltered = serviceTypeMap
        .filter(({ trip, serviceType }) => {
          const canHandle = canHandleService(serviceType, trip.vehicleType, trip.vehicleSubType);
          if (!canHandle) {
            console.log(`[CaptainTrips] Trip ${trip.id} (${tripType}, vehicleType=${trip.vehicleType}, serviceType=${serviceType}) filtered out by service matching`);
          }
          return canHandle;
        })
        .map(({ trip }) => trip);
      
      console.log(`[CaptainTrips] After service filter: ${serviceFiltered.length} ${tripType} trips match captain's services`);
      
      return serviceFiltered;
    };

    // First, check total pending trips (for debugging)
    const [totalTransportPending, totalParcelPending, totalPackersPending] = await Promise.all([
      Transport.countDocuments({ status: 'pending' }),
      Parcel.countDocuments({ status: 'pending' }),
      PackersMove.countDocuments({ status: 'pending' })
    ]);
    console.log(`[CaptainTrips] Total pending trips in DB: ${totalTransportPending} transport, ${totalParcelPending} parcel, ${totalPackersPending} packers`);

    // Declare nearbyTrips variable to be used after if-else block
    let nearbyTrips = [];

    // Special handling for truck drivers: fetch only truck parcels and all packers & movers
    if (captain.vehicleType === 'truck') {
      console.log(`[CaptainTrips] Truck driver detected - fetching trips based on enabled services`);
      console.log(`[CaptainTrips] Truck driver enabled services: ${JSON.stringify(captain.servicesOffered || [])}`);
      
      // Check which services are enabled
      const hasAllIndiaParcel = captain.servicesOffered && captain.servicesOffered.some(s => 
        s === 'All India Parcel' || s.toLowerCase().replace(/\s+/g, '_') === 'all_india_parcel'
      );
      const hasTruckBooking = captain.servicesOffered && captain.servicesOffered.some(s => 
        s === 'Truck Booking' || s.toLowerCase().replace(/\s+/g, '_') === 'intra_truck'
      );
      const hasPackersMovers = captain.servicesOffered && captain.servicesOffered.some(s => 
        s === 'Packers Movers' || s.toLowerCase().replace(/\s+/g, '_') === 'packers_movers'
      );
      
      // Truck parcels should be fetched if either "All India Parcel" OR "Truck Booking" is enabled
      const shouldFetchParcels = hasAllIndiaParcel || hasTruckBooking;
      
      console.log(`[CaptainTrips] Service status - All India Parcel: ${hasAllIndiaParcel}, Truck Booking: ${hasTruckBooking}, Packers Movers: ${hasPackersMovers}`);
      console.log(`[CaptainTrips] Should fetch parcels: ${shouldFetchParcels}`);
      
      // Check if servicesOffered is an empty array (all services explicitly disabled)
      const isServicesOfferedEmpty = Array.isArray(captain.servicesOffered) && captain.servicesOffered.length === 0;
      
      // If all services are explicitly disabled (empty array), return empty trips
      if (isServicesOfferedEmpty) {
        console.log(`[CaptainTrips] Truck driver has all services disabled (empty servicesOffered array), returning empty trips`);
        return res.json({ 
          success: true,
          trips: [],
          total: 0,
          captain: {
            id: captain._id,
            vehicleType: captain.vehicleType,
            vehicleSubType: captain.vehicleSubType,
            servicesOffered: captain.servicesOffered
          }
        });
      }
      
      // If servicesOffered exists but no relevant services are enabled, return empty trips
      if (captain.servicesOffered && captain.servicesOffered.length > 0 && !shouldFetchParcels && !hasPackersMovers) {
        console.log(`[CaptainTrips] Truck driver has no relevant services enabled, returning empty trips`);
        return res.json({ 
          success: true,
          trips: [],
          total: 0,
          captain: {
            id: captain._id,
            vehicleType: captain.vehicleType,
            vehicleSubType: captain.vehicleSubType,
            servicesOffered: captain.servicesOffered
          }
        });
      }
      
      // Use a larger radius for truck drivers (they can travel longer distances)
      const truckRadiusKm = Math.max(radiusKm, 50); // At least 50km for trucks
      console.log(`[CaptainTrips] Using radius: ${truckRadiusKm}km for truck driver (original: ${radiusKm}km)`);
      
      // First, check total counts without filters for debugging
      const [totalTruckParcels, totalPackers] = await Promise.all([
        Parcel.countDocuments({ status: 'pending', vehicleType: 'truck' }),
        PackersMove.countDocuments({ status: 'pending' })
      ]);
      console.log(`[CaptainTrips] Total in DB: ${totalTruckParcels} truck parcels, ${totalPackers} packers (all statuses)`);

      // Fetch trips based on enabled services
      // Fetch parcels if "All India Parcel" OR "Truck Booking" is enabled
      // Only fetch packers if "Packers Movers" is enabled
      // If servicesOffered is undefined/null, allow all for backward compatibility
      const fetchPromises = [];
      const allowAllServicesForFetch = !captain.servicesOffered || captain.servicesOffered === null;
      
      if (shouldFetchParcels || allowAllServicesForFetch) {
        fetchPromises.push(
          Parcel.find({ 
            status: 'pending',
            vehicleType: 'truck', // Only truck parcels
            $or: [
              { captainRef: null },
              { captainRef: { $exists: false } }
            ]
          })
          .sort({ createdAt: -1 })
          .limit(100)
        );
      } else {
        fetchPromises.push(Promise.resolve([]));
      }
      
      if (hasPackersMovers || allowAllServicesForFetch) {
        fetchPromises.push(
          PackersMove.find({ 
            status: 'pending',
            $or: [
              { captainRef: null },
              { captainRef: { $exists: false } }
            ]
          })
          .sort({ createdAt: -1 })
          .limit(100)
        );
      } else {
        fetchPromises.push(Promise.resolve([]));
      }
      
      const [parcelTrips, packersTrips] = await Promise.all(fetchPromises);

      console.log(`[CaptainTrips] Found ${parcelTrips.length} truck parcels, ${packersTrips.length} packers unassigned trips (before filtering)`);
      
      // Debug: Log sample trips to see their structure
      if (parcelTrips.length > 0) {
        console.log(`[CaptainTrips] Sample parcel:`, {
          id: parcelTrips[0]._id,
          vehicleType: parcelTrips[0].vehicleType,
          captainRef: parcelTrips[0].captainRef,
          status: parcelTrips[0].status,
          hasPickup: !!parcelTrips[0].pickup
        });
      }
      if (packersTrips.length > 0) {
        console.log(`[CaptainTrips] Sample packers:`, {
          id: packersTrips[0]._id,
          captainRef: packersTrips[0].captainRef,
          status: packersTrips[0].status,
          hasPickup: !!packersTrips[0].pickup
        });
      }

      // Create a modified filterAndFormatTrips that uses larger radius for trucks
      const filterAndFormatTripsForTruck = (trips, tripType) => {
        console.log(`[CaptainTrips] filterAndFormatTrips: Processing ${trips.length} ${tripType} trips`);
        
        // First filter by distance (using truck radius)
        const withinDistance = trips.filter(trip => {
          if (!trip.pickup || !trip.pickup.lat || !trip.pickup.lng) {
            console.log(`[CaptainTrips] Trip ${trip._id} has invalid pickup location`);
            return false;
          }
          const distance = calculateDistance(latitude, longitude, trip.pickup.lat, trip.pickup.lng);
          const within = distance <= truckRadiusKm;
          if (!within) {
            console.log(`[CaptainTrips] Trip ${trip._id} (${tripType}) is ${distance.toFixed(2)}km away (radius: ${truckRadiusKm}km) - filtered out`);
          }
          return within;
        });
        console.log(`[CaptainTrips] After distance filter: ${withinDistance.length} ${tripType} trips within ${truckRadiusKm}km`);
        
        // Map to formatted trips
        const formatted = withinDistance.map(trip => ({
          id: trip._id,
          type: tripType,
          pickup: trip.pickup,
          delivery: trip.destination || trip.delivery,
          vehicleType: trip.vehicleType || (tripType === 'packers' ? 'truck' : undefined),
          vehicleSubType: trip.vehicleSubType,
          fareEstimate: trip.fareEstimate,
          distanceKm: trip.distanceKm || 0,
          status: trip.status,
          createdAt: trip.createdAt,
          ...(tripType === 'parcel' && {
            package: trip.package,
            receiverName: trip.receiverName,
            receiverContact: trip.receiverContact
          }),
          ...(tripType === 'packers' && {
            selectedItems: trip.selectedItems,
            receiverName: trip.receiverName,
            receiverContact: trip.receiverContact,
            receiverAddress: trip.receiverAddress
          })
        }));
        
        // Determine service type for each trip
        const serviceTypeMap = formatted.map(trip => {
          let serviceType = '';
          if (tripType === 'parcel') {
            serviceType = trip.vehicleType === 'truck' ? 'all_india_parcel' : 'local_parcel';
          } else if (tripType === 'packers') {
            serviceType = 'packers_movers';
          }
          return { trip, serviceType };
        });
        
        // Filter by service matching
        const serviceFiltered = serviceTypeMap
          .filter(({ trip, serviceType }) => {
            const canHandle = canHandleService(serviceType, trip.vehicleType, trip.vehicleSubType);
            if (!canHandle) {
              console.log(`[CaptainTrips] Trip ${trip.id} (${tripType}, vehicleType=${trip.vehicleType}, serviceType=${serviceType}) filtered out by service matching`);
            }
            return canHandle;
          })
          .map(({ trip }) => trip);
        
        console.log(`[CaptainTrips] After service filter: ${serviceFiltered.length} ${tripType} trips match captain's services`);
        
        return serviceFiltered;
      };
      
      // Filter and format trips (using larger radius for trucks)
      // Only filter trips for enabled services - canHandleService will check servicesOffered
      const allowAllServicesForFilter = !captain.servicesOffered || captain.servicesOffered === null;
      const parcelFiltered = shouldFetchParcels || allowAllServicesForFilter
        ? filterAndFormatTripsForTruck(parcelTrips, 'parcel')
        : [];
      const packersFiltered = hasPackersMovers || allowAllServicesForFilter
        ? filterAndFormatTripsForTruck(packersTrips, 'packers')
        : [];
      
      console.log(`[CaptainTrips] After filtering: ${parcelFiltered.length} parcel, ${packersFiltered.length} packers trips`);
      
      // Combine both types (only trips from enabled services)
      const allTrips = [
        ...parcelFiltered,
        ...packersFiltered
      ];

      console.log(`[CaptainTrips] Combined trips: ${allTrips.length} total (before sorting)`);

      // Sort by creation time (latest first) - shows most recent trips from enabled services
      nearbyTrips = allTrips
        .sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA; // Descending order (newest first)
        })
        .slice(0, 20);
      
      console.log(`[CaptainTrips] Final nearby trips for truck driver: ${nearbyTrips.length} (based on enabled services)`);
    } else {
      // For bike and cab drivers: use existing logic
      
      // Check if servicesOffered is an empty array (all services explicitly disabled)
      const isServicesOfferedEmpty = Array.isArray(captain.servicesOffered) && captain.servicesOffered.length === 0;
      
      // If all services are explicitly disabled (empty array), return empty trips
      if (isServicesOfferedEmpty) {
        console.log(`[CaptainTrips] Driver has all services disabled (empty servicesOffered array), returning empty trips`);
        return res.json({ 
          success: true,
          trips: [],
          total: 0,
          captain: {
            id: captain._id,
            vehicleType: captain.vehicleType,
            vehicleSubType: captain.vehicleSubType,
            servicesOffered: captain.servicesOffered
          }
        });
      }
      
      const [transportTrips, parcelTrips, packersTrips] = await Promise.all([
        Transport.find({ 
          status: 'pending',
          $or: [{ captainRef: null }, { captainRef: { $exists: false } }]
        }).limit(50),
        Parcel.find({ 
          status: 'pending',
          $or: [{ captainRef: null }, { captainRef: { $exists: false } }]
        }).limit(50),
        PackersMove.find({ 
          status: 'pending',
          $or: [{ captainRef: null }, { captainRef: { $exists: false } }]
        }).limit(50)
      ]);

      console.log(`[CaptainTrips] Found ${transportTrips.length} transport, ${parcelTrips.length} parcel, ${packersTrips.length} packers unassigned trips (before filtering)`);

      // Filter and format all trips
      const transportFiltered = filterAndFormatTrips(transportTrips, 'transport');
      const parcelFiltered = filterAndFormatTrips(parcelTrips, 'parcel');
      const packersFiltered = filterAndFormatTrips(packersTrips, 'packers');
      
      console.log(`[CaptainTrips] After filtering: ${transportFiltered.length} transport, ${parcelFiltered.length} parcel, ${packersFiltered.length} packers trips`);
      
      const allTrips = [
        ...transportFiltered,
        ...parcelFiltered,
        ...packersFiltered
      ];

      // Sort by creation time (latest first), then by distance as secondary sort
      nearbyTrips = allTrips
        .sort((a, b) => {
          // Primary sort: by createdAt (latest first)
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          if (timeB !== timeA) {
            return timeB - timeA; // Descending order (newest first)
          }
          // Secondary sort: by distance (closest first)
          const distanceA = calculateDistance(latitude, longitude, a.pickup.lat, a.pickup.lng);
          const distanceB = calculateDistance(latitude, longitude, b.pickup.lat, b.pickup.lng);
          return distanceA - distanceB;
        })
        .slice(0, 20);
    }

    console.log(`[CaptainTrips] Returning ${nearbyTrips.length} nearby trips for captain (sorted by createdAt latest first, then by distance)`);
    if (nearbyTrips.length > 0) {
      console.log(`[CaptainTrips] Sample trip types:`, nearbyTrips.slice(0, 3).map(t => ({ type: t.type, id: t.id })));
    }

    res.json({ 
      success: true,
      trips: nearbyTrips,
      total: nearbyTrips.length,
      captain: {
        id: captain._id,
        vehicleType: captain.vehicleType,
        vehicleSubType: captain.vehicleSubType,
        servicesOffered: captain.servicesOffered
      }
    });
  } catch (error) {
    console.error('List nearby trips error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const acceptTrip = async (req, res) => {
  try {
    const { id, type } = req.params; // type: 'transport', 'parcel', 'packers'
    const captain = req.captain;

    console.log(`[CaptainTrips] Captain ${captain._id} accepting ${type} trip ${id}`);

    let result;
    let updateData = {
      status: 'accepted',
      captainRef: captain._id,
      accepted: true
    };

    // Handle different model types
    switch (type) {
      case 'transport':
        result = await Transport.findOneAndUpdate(
          { 
            _id: id, 
            status: 'pending',
            captainRef: null 
          },
          updateData,
          { new: true }
        );
        break;
      
      case 'parcel':
        result = await Parcel.findOneAndUpdate(
          { 
            _id: id, 
            status: 'pending',
            captainRef: null 
          },
          updateData,
          { new: true }
        );
        break;
      
      case 'packers':
        result = await PackersMove.findOneAndUpdate(
          { 
            _id: id, 
            status: 'pending',
            captainRef: null 
          },
          updateData,
          { new: true }
        );
        break;
      
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid trip type. Must be transport, parcel, or packers' 
        });
    }

    if (!result) {
      return res.status(400).json({ 
        success: false,
        message: 'Trip not available or already accepted' 
      });
    }

    // Generate OTPs for pickup and drop
    const pickupOtp = generateOtp();
    const dropOtp = generateOtp();
    
    const pickupOtpHash = hashOtp(pickupOtp);
    const dropOtpHash = hashOtp(dropOtp);

    // Update trip with OTP hashes (if the model supports it)
    const otpUpdateData = {
      otpPickupHash: pickupOtpHash,
      otpDropHash: dropOtpHash
    };

    switch (type) {
      case 'transport':
        await Transport.findByIdAndUpdate(id, otpUpdateData);
        break;
      case 'parcel':
        await Parcel.findByIdAndUpdate(id, otpUpdateData);
        break;
      case 'packers':
        await PackersMove.findByIdAndUpdate(id, otpUpdateData);
        break;
    }

    console.log(`[CaptainTrips] Trip ${id} accepted by captain ${captain._id}`);
    // Increment active trips counter for captain
    let updatedCaptain;
    try {
      const { Captain } = require('../models/Captain.model');
      updatedCaptain = await Captain.findByIdAndUpdate(captain._id, { $inc: { activeTrips: 1 } }, { new: true });
      
      // Emit stats update to captain via socket
      const { getIO } = require('../../utils/socket');
      const io = getIO();
      if (io && updatedCaptain?.socketId) {
        io.of('/captain').to(updatedCaptain.socketId).emit('stats:updated', {
          activeTrips: updatedCaptain.activeTrips
        });
      }
    } catch (e) {
      console.warn('Could not increment activeTrips for captain', e.message);
    }

    res.json({
      success: true,
      message: 'Trip accepted successfully',
      trip: {
        id: result._id,
        type: type,
        pickup: result.pickup,
        delivery: result.destination || result.delivery,
        vehicleType: result.vehicleType,
        vehicleSubType: result.vehicleSubType,
        fareEstimate: result.fareEstimate,
        status: result.status,
        captainRef: result.captainRef
      },
      otps: {
        pickup: pickupOtp,
        drop: dropOtp
      }
    });
  } catch (error) {
    console.error('Accept trip error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const reachedPickup = async (req, res) => {
  try {
    const { id, type } = req.params;
    const captain = req.captain;

    console.log(`[CaptainTrips] Captain ${captain._id} reached pickup for ${type} trip ${id}`);

    let trip;
    const updateData = { status: 'in_transit' };

    // Handle different model types
    switch (type) {
      case 'transport':
        trip = await Transport.findOneAndUpdate(
          { 
            _id: id, 
            captainRef: captain._id,
            status: 'accepted'
          },
          updateData,
          { new: true }
        );
        break;
      
      case 'parcel':
        trip = await Parcel.findOneAndUpdate(
          { 
            _id: id, 
            captainRef: captain._id,
            status: 'accepted'
          },
          updateData,
          { new: true }
        );
        break;
      
      case 'packers':
        trip = await PackersMove.findOneAndUpdate(
          { 
            _id: id, 
            captainRef: captain._id,
            status: 'accepted'
          },
          updateData,
          { new: true }
        );
        break;
      
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid trip type. Must be transport, parcel, or packers' 
        });
    }

    if (!trip) {
      return res.status(404).json({ 
        success: false,
        message: 'Trip not found or invalid status' 
      });
    }

    res.json({ 
      success: true,
      message: 'Status updated successfully', 
      trip: {
        id: trip._id,
        type: type,
        status: trip.status,
        pickup: trip.pickup,
        delivery: trip.destination || trip.delivery
      }
    });
  } catch (error) {
    console.error('Reached pickup error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const verifyTripOtp = async (req, res) => {
  try {
    const { id, type } = req.params;
    const { otp, phase } = req.body;
    const captain = req.captain;

    if (!otp || !phase) {
      return res.status(400).json({ 
        success: false,
        message: 'OTP and phase are required' 
      });
    }

    console.log(`[CaptainTrips] Verifying OTP for ${type} trip ${id}, phase: ${phase}`);

    let trip;
    let Model;

    // Get the appropriate model
    switch (type) {
      case 'transport':
        Model = Transport;
        break;
      case 'parcel':
        Model = Parcel;
        break;
      case 'packers':
        Model = PackersMove;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid trip type. Must be transport, parcel, or packers' 
        });
    }

    trip = await Model.findOne({ 
      _id: id, 
      captainRef: captain._id 
    });

    if (!trip) {
      return res.status(404).json({ 
        success: false,
        message: 'Trip not found' 
      });
    }

    let isValidOtp = false;
    let newStatus = '';

    if (phase === 'pickup') {
      isValidOtp = verifyOtp(otp, trip.otpPickupHash);
      newStatus = 'in_transit';
    } else if (phase === 'drop') {
      isValidOtp = verifyOtp(otp, trip.otpDropHash);
      newStatus = 'delivered';
    }

    if (!isValidOtp) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid OTP' 
      });
    }

    // Update trip status
    await Model.findByIdAndUpdate(id, { status: newStatus });

    console.log(`[CaptainTrips] OTP verified for ${type} trip ${id}, new status: ${newStatus}`);

    res.json({ 
      success: true,
      message: 'OTP verified successfully',
      status: newStatus,
      trip: {
        id: trip._id,
        type: type,
        status: newStatus
      }
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const reachedDestination = async (req, res) => {
  try {
    const { id, type } = req.params;
    const captain = req.captain;

    console.log(`[CaptainTrips] Captain ${captain._id} reached destination for ${type} trip ${id}`);

    let trip;
    let Model;

    // Get the appropriate model
    switch (type) {
      case 'transport':
        Model = Transport;
        break;
      case 'parcel':
        Model = Parcel;
        break;
      case 'packers':
        Model = PackersMove;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid trip type. Must be transport, parcel, or packers' 
        });
    }

    trip = await Model.findOneAndUpdate(
      { 
        _id: id, 
        captainRef: captain._id,
        status: 'in_transit'
      },
      { status: 'delivered' },
      { new: true }
    );

    if (!trip) {
      return res.status(404).json({ 
        success: false,
        message: 'Trip not found or invalid status' 
      });
    }

    console.log(`[CaptainTrips] Trip ${id} completed by captain ${captain._id}`);
    // Update captain counters: decrement activeTrips, increment todayTrips and todayEarnings (70% of fare)
    let updatedCaptain;
    try {
      const { Captain } = require('../models/Captain.model');
      const fare = Number(trip.fareEstimate || trip.fare || 0);
      const takeHome = Math.round(fare * 0.7);
      updatedCaptain = await Captain.findByIdAndUpdate(captain._id, {
        $inc: { activeTrips: -1, todayTrips: 1, todayEarnings: takeHome }
      }, { new: true });
      
      // Emit stats update to captain via socket
      const { getIO } = require('../../utils/socket');
      const io = getIO();
      if (io && updatedCaptain?.socketId) {
        io.of('/captain').to(updatedCaptain.socketId).emit('stats:updated', {
          todayTrips: updatedCaptain.todayTrips,
          todayEarnings: updatedCaptain.todayEarnings,
          activeTrips: updatedCaptain.activeTrips
        });
      }
    } catch (e) {
      console.warn('Could not update captain earnings/trips', e.message);
    }

    // Return payment QR info (mock data)
    res.json({ 
      success: true,
      message: 'Status updated successfully', 
      trip: {
        id: trip._id,
        type: type,
        status: trip.status,
        pickup: trip.pickup,
        delivery: trip.destination || trip.delivery,
        fareEstimate: trip.fareEstimate
      },
      paymentUrl: `https://payment.example.com/trip/${id}`
    });
  } catch (error) {
    console.error('Reached destination error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const resendOtp = async (req, res) => {
  try {
    const { id, type } = req.params;
    const { phase } = req.body;
    const captain = req.captain;

    if (!phase) {
      return res.status(400).json({ 
        success: false,
        message: 'Phase is required' 
      });
    }

    console.log(`[CaptainTrips] Resending OTP for ${type} trip ${id}, phase: ${phase}`);

    let trip;
    let Model;

    // Get the appropriate model
    switch (type) {
      case 'transport':
        Model = Transport;
        break;
      case 'parcel':
        Model = Parcel;
        break;
      case 'packers':
        Model = PackersMove;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid trip type. Must be transport, parcel, or packers' 
        });
    }

    trip = await Model.findOne({ 
      _id: id, 
      captainRef: captain._id 
    });

    if (!trip) {
      return res.status(404).json({ 
        success: false,
        message: 'Trip not found' 
      });
    }

    // Generate new OTP
    const newOtp = generateOtp();
    const newOtpHash = hashOtp(newOtp);

    // Update trip with new OTP hash
    const updateField = phase === 'pickup' ? 'otpPickupHash' : 'otpDropHash';
    await Model.findByIdAndUpdate(id, { [updateField]: newOtpHash });

    console.log(`[CaptainTrips] OTP resent for ${type} trip ${id}, phase: ${phase}`);

    res.json({ 
      success: true,
      message: 'OTP resent successfully',
      otp: newOtp,
      phase: phase
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

module.exports = {
  listNearbyTrips,
  acceptTrip,
  reachedPickup,
  verifyOtp: verifyTripOtp,
  reachedDestination,
  resendOtp
};
