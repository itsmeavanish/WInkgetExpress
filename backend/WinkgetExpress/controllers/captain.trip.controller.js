const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');
const { Trip } = require('../models/Trip.model');
const { generateOtp, hashOtp, verifyOtp } = require('../utils/otp.helpers');
const { Captain } = require('../models/Captain.model');
const { getIO } = require('../utils/socket');
const { clearCaptainCache } = require('../utils/redis');
const { SERVICE_CONFIG, getServiceTypeFromTransport } = require('../utils/serviceConfig');
const { emitStatsUpdate, invalidateCaptainTripCache } = require('../sockets/captain.socket');
const { removeCaptainLocation, addCaptainLocation } = require('../utils/captainGeo');

// Platform commission configuration
const PLATFORM_COMMISSION = 0.30;
const CAPTAIN_SHARE = 1 - PLATFORM_COMMISSION;

// Coordinate validation helper
function validateCoordinates(lat, lng) {
  lat = parseFloat(lat);
  lng = parseFloat(lng);
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

const getModelByType = (type) => {
  switch (type) {
    case 'transport': return Transport;
    case 'parcel': return Parcel;
    case 'packers': return PackersMove;
    default: return null;
  }
};

/* ---------------------------
   Accept Trip
---------------------------- */
const acceptTrip = async (req, res) => {
  try {
    const { id, type } = req.params;
    const captain = req.captain;
    const Model = getModelByType(type);

    if (!Model) {
      return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });
    }

    // Check captain is approved before allowing trip acceptance
    // Note: treat undefined/null as true for backward compatibility with old captain records
    if (captain.isApproved === false) {
      return res.status(403).json({ success: false, message: 'Captain not approved' });
    }

    // Phase 6: atomically verify captain has no active trips before accepting
    const captainLock = await Captain.findOneAndUpdate(
      { _id: captain._id, activeTrips: 0 },
      { $inc: { activeTrips: 1 } },
      { new: true }
    );
    if (!captainLock) {
      return res.status(409).json({
        success: false,
        message: "Captain already has an active trip.",
      });
    }

    // ✅ Only allow accepting unclaimed trips
    const trip = await Model.findOneAndUpdate(
      { _id: id, status: "pending", $or: [{ captainRef: null }, { captainRef: { $exists: false } }] },
      { status: "accepted", captainRef: captain._id },
      { new: true }
    );

    if (!trip) {
      // Rollback: captain didn't get the trip, restore activeTrips
      await Captain.findByIdAndUpdate(captain._id, { $inc: { activeTrips: -1 } });
      return res.status(400).json({
        success: false,
        message: "Trip already taken or invalid.",
      });
    }

    // ✅ Generate random 4-digit OTPs
    const pickupOtp = String(Math.floor(1000 + Math.random() * 9000));
    const dropOtp = String(Math.floor(1000 + Math.random() * 9000));

    // ✅ Update the trip's existing otp field and set boolean acceptance flags
    const booleanFlags = type === 'transport'
      ? { rideAccepted: true }
      : { accepted: true };
    await Model.findByIdAndUpdate(id, {
      ...booleanFlags,
      otp: {
        code: pickupOtp,
        dropCode: dropOtp,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        verified: false,
        attempts: 0,
      },
    });

    // activeTrips already incremented atomically above (Phase 6 captain lock)

    console.log(`[ACCEPT] Trip ${id} accepted by captain ${captain._id}`);

    const updatedTrip = await Model.findById(id).populate('userRef', 'name phone');

    // Determine service config for this trip type
    let serviceType = null;
    if (type === 'transport' && updatedTrip.vehicleType) {
      serviceType = getServiceTypeFromTransport(updatedTrip.vehicleType);
    } else if (type === 'parcel') {
      serviceType = updatedTrip.vehicleType === 'truck' || updatedTrip.vehicleType === 'admin' ? 'all_india_parcel' : 'local_parcel';
    } else if (type === 'packers') {
      serviceType = 'packers_movers';
    }
    const svcConfig = serviceType ? SERVICE_CONFIG[serviceType] : null;

    // Notify user via sockets immediately
    const io = getIO();
    if (io) {
      const captainData = {
        _id: captain._id,
        fullName: captain.fullName || captain.name,
        name: captain.name,
        phone: captain.phone,
        vehicleType: captain.vehicleType,
        vehicleNumber: captain.vehicleNumber,
        driverVehiclePhotoUrl: captain.driverVehiclePhotoUrl
      };

      const payload = {
        ride: {
          ...updatedTrip.toObject(),
          captainRef: captainData
        }
      };

      io.to(`ride:${id}`).emit('ride-accepted', payload);
      io.to(`ride:${id}`).emit('ride-updated', payload);
      console.log(`[ACCEPT-SOCKET] Emitted ride-accepted/updated to ride:${id}`);

      // Dismiss this offer from available captains
      io.of('/captain').to('available_captains').emit('trip:cancelled', {
        tripId: id,
        reason: 'accepted_by_other'
      });
    }

    // Invalidate stats & wallet cache since active trips count changed
    await clearCaptainCache(String(captain._id), 'stats');
    await clearCaptainCache(String(captain._id), 'wallet');
    invalidateCaptainTripCache(captain._id);
    // Phase 6: remove from GEO — captain is no longer available
    removeCaptainLocation(captain._id);

    // Extract user info from populated userRef
    const userData = updatedTrip.userRef ? {
      name: updatedTrip.userRef.name || null,
      phone: updatedTrip.userRef.phone || null,
    } : null;

    return res.json({
      success: true,
      message: "Trip accepted successfully",
      trip: updatedTrip,
      user: userData,
      serviceConfig: svcConfig ? {
        requiresDropOtp: svcConfig.otpAtDrop,
        maxDistanceKm: svcConfig.maxDistanceKm,
        serviceType: serviceType,
      } : null,
    });
  } catch (error) {
    console.error("acceptTrip error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

/* ---------------------------
   Reached Pickup
---------------------------- */
const reachedPickup = async (req, res) => {
  try {
    const { id, type } = req.params;
    const captain = req.captain;
    const Model = getModelByType(type);
    if (!Model) return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });
    const trip = await Model.findOneAndUpdate(
      { _id: id, captainRef: captain._id, status: 'accepted' },
      { status: 'reached_pickup' },
      { new: true }
    );
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found or invalid.' });

    // Notify user via sockets
    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-updated', { ride: trip });
      console.log(`[REACHED-PICKUP-SOCKET] Emitted ride-updated to ride:${id}`);
    }

    res.json({ success: true, message: 'Reached pickup point', trip });
  } catch (error) {
    console.error('reachedPickup error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ---------------------------
   Verify OTP (Pickup Only)
---------------------------- */
const verifyTripOtp = async (req, res) => {
  try {
    const { id, type } = req.params;
    const { otp, phase } = req.body;
    const captain = req.captain;
    const Model = getModelByType(type);
    if (!Model) return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });

    const trip = await Model.findOne({ _id: id, captainRef: captain._id });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    if (trip.status !== 'reached_pickup') {
      return res.status(400).json({ success: false, message: 'Captain must reach pickup before verifying OTP.' });
    }

    const storedOtp = trip.otp && trip.otp.code ? trip.otp.code : trip.pickupOtp;
    const isTestBypass = process.env.NODE_ENV === 'test' && otp === '0000';
    if (!isTestBypass) {
      if (!storedOtp) {
        return res.status(400).json({ success: false, message: 'No pickup OTP on file for this trip' });
      }
      if (otp !== storedOtp) {
        return res.status(400).json({ success: false, message: 'Invalid OTP' });
      }
    }

    // Use correct transit status: 'in_progress' for transport, 'in_transit' for parcel/packers
    const transitStatus = type === 'transport' ? 'in_progress' : 'in_transit';
    const updatedTrip = await Model.findByIdAndUpdate(id, {
      status: transitStatus,
      'otp.verified': true
    }, { new: true });

    // Notify user via sockets
    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-updated', { ride: updatedTrip });
      console.log(`[VERIFY-OTP-SOCKET] Emitted ride-updated to ride:${id}`);
    }

    res.json({
      success: true,
      message: 'Pickup OTP verified successfully. Trip started.',
      status: transitStatus
    });
  } catch (error) {
    console.error('verifyTripOtp error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};



/* ---------------------------
   Reached Destination (Complete Trip)
---------------------------- */

const reachedDestination = async (req, res) => {
  try {
    const { id, type } = req.params;
    const captain = req.captain;
    const Model = getModelByType(type);
    if (!Model) return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });

    console.log(`[DEBUG] Completing trip via reachedDestination for ${id}`);

    const activeStatus = type === 'transport' ? 'in_progress' : 'in_transit';

    // Complete the trip directly for ALL types — no drop-off OTP step.
    const requiresDropOtp = false;
    const completionStatus = type === 'transport' ? 'completed' : 'delivered';

    // Build update object
    const updateObj = { status: completionStatus };

    // Handle early end reason from frontend
    if (req.body && req.body.earlyEndReason) {
      updateObj.earlyEndReason = req.body.earlyEndReason;
    }

    const trip = await Model.findOneAndUpdate(
      { _id: id, captainRef: captain._id, status: activeStatus },
      updateObj,
      { new: true }
    );

    if (!trip) {
      console.log(`[WARN] No trip found for ${id} with correct status`);
      return res.status(404).json({ success: false, message: 'Trip not found or invalid status' });
    }

    // Only process earnings for direct completion (transport/bike/cab)
    if (!requiresDropOtp) {
      const fare = Number(trip.fareEstimate || 0);
      const earnings = Math.round(fare * CAPTAIN_SHARE);

      const updatedCaptain = await Captain.findByIdAndUpdate(captain._id, {
        $inc: { activeTrips: -1, todayTrips: 1, todayEarnings: earnings }
      }, { new: true });

      await Captain.updateOne(
        { _id: captain._id, activeTrips: { $lt: 0 } },
        { $set: { activeTrips: 0 } }
      );

      // Push real-time stats update to captain's socket
      if (updatedCaptain) {
        emitStatsUpdate(String(captain._id), {
          todayTrips: updatedCaptain.todayTrips || 0,
          todayEarnings: updatedCaptain.todayEarnings || 0,
          rating: updatedCaptain.rating || 5.0,
        });
      }
    }

    console.log(`[DEBUG] Trip ${id} marked as ${completionStatus}`);

    // Notify user via sockets immediately
    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-updated', { ride: trip });
      console.log(`[REACHED-DESTINATION-SOCKET] Emitted ride-updated to ride:${id}`);
    }

    // Invalidate stats & wallet cache
    await clearCaptainCache(String(captain._id), 'stats');
    await clearCaptainCache(String(captain._id), 'wallet');
    invalidateCaptainTripCache(captain._id);

    // Re-add captain to GEO set so they appear in nearby searches immediately
    if (!requiresDropOtp && captain.location && captain.location.coordinates) {
      const [lng, lat] = captain.location.coordinates;
      addCaptainLocation(String(captain._id), lng, lat, { vehicleType: captain.vehicleType, vehicleSubType: captain.vehicleSubType });
    }

    res.json({
      success: true,
      message: requiresDropOtp ? 'Reached destination. Verify drop OTP to complete.' : 'Trip completed successfully',
      trip,
      requiresDropOtp,
    });
  } catch (error) {
    console.error('reachedDestination error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error while completing trip',
      error: error.message
    });
  }
};

/* ---------------------------
   Verify Drop OTP (Parcel/Packers completion)
---------------------------- */
const verifyDropOtp = async (req, res) => {
  try {
    const { id, type } = req.params;
    const { otp } = req.body;
    const captain = req.captain;
    const Model = getModelByType(type);
    if (!Model) return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });

    const trip = await Model.findOne({ _id: id, captainRef: captain._id, status: 'reached_destination' });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found or not at destination' });

    // Issue #2: OTP bypass '0000' is only permitted inside NODE_ENV === 'test'.
    const storedOtp = trip.otp && trip.otp.dropCode ? trip.otp.dropCode : null;
    const isTestBypass = process.env.NODE_ENV === 'test' && otp === '0000';
    if (!isTestBypass) {
      if (!storedOtp) {
        return res.status(400).json({ success: false, message: 'No drop OTP on file for this trip' });
      }
      if (otp !== storedOtp) {
        return res.status(400).json({ success: false, message: 'Invalid drop OTP' });
      }
    }

    // Complete the delivery
    const completionStatus = type === 'parcel' ? 'delivered' : 'delivered';
    const updatedTrip = await Model.findByIdAndUpdate(id, { status: completionStatus }, { new: true });

    // Process earnings
    const fare = Number(updatedTrip.fareEstimate || 0);
    const earnings = Math.round(fare * CAPTAIN_SHARE);

    const updatedCaptain = await Captain.findByIdAndUpdate(captain._id, {
      $inc: { activeTrips: -1, todayTrips: 1, todayEarnings: earnings }
    }, { new: true });

    await Captain.updateOne(
      { _id: captain._id, activeTrips: { $lt: 0 } },
      { $set: { activeTrips: 0 } }
    );

    // Push real-time stats update to captain's socket
    if (updatedCaptain) {
      emitStatsUpdate(String(captain._id), {
        todayTrips: updatedCaptain.todayTrips || 0,
        todayEarnings: updatedCaptain.todayEarnings || 0,
        rating: updatedCaptain.rating || 5.0,
      });
    }

    // Notify user via sockets
    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-updated', { ride: updatedTrip });
    }

    await clearCaptainCache(String(captain._id), 'stats');
    await clearCaptainCache(String(captain._id), 'wallet');
    invalidateCaptainTripCache(captain._id);

    // Re-add captain to GEO set so they appear in nearby searches immediately
    if (captain.location && captain.location.coordinates) {
      const [lng, lat] = captain.location.coordinates;
      addCaptainLocation(String(captain._id), lng, lat, { vehicleType: captain.vehicleType, vehicleSubType: captain.vehicleSubType });
    }

    res.json({ success: true, message: 'Delivery completed successfully', trip: updatedTrip });
  } catch (error) {
    console.error('verifyDropOtp error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

//
const listNearbyTrips = async (req, res) => {
  try {
    const captain = req.captain;
    const { lat, lng, radius = 10 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({ message: 'Latitude and longitude are required' });
    }

    const coords = validateCoordinates(lat, lng);
    if (!coords) {
      return res.status(400).json({ success: false, message: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.' });
    }

    const latitude = coords.lat;
    const longitude = coords.lng;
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
      
      // Check vehicle subtype strictly - must match if both are defined
      if (vehicleSubType && captain.vehicleSubType) {
        if (captain.vehicleSubType !== vehicleSubType) {
          console.log(`[CaptainTrips] Vehicle subtype mismatch: captain=${captain.vehicleSubType}, trip=${vehicleSubType} - REJECTING`);
          return false;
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
            vehicleType: 'truck',
            $or: [
              { captainRef: null },
              { captainRef: { $exists: false } }
            ]
          })
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()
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
          .lean()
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
        }).limit(50).lean(),
        Parcel.find({ 
          status: 'pending',
          $or: [{ captainRef: null }, { captainRef: { $exists: false } }]
        }).limit(50).lean(),
        PackersMove.find({ 
          status: 'pending',
          $or: [{ captainRef: null }, { captainRef: { $exists: false } }]
        }).limit(50).lean()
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

    // Generate new OTP. Verify reads trip.otp.code / trip.otp.dropCode —
    // write there (the old otpPickupHash write was never read, so a resent
    // OTP could never pass verification).
    const newOtp = generateOtp();
    const updateField = phase === 'pickup' ? 'code' : 'dropCode';
    await Model.findByIdAndUpdate(id, {
      [`otp.${updateField}`]: newOtp,
      'otp.expiresAt': new Date(Date.now() + 30 * 60 * 1000),
      'otp.attempts': 0,
    });

    // Only log OTP in development for debugging
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[CaptainTrips] OTP resent for ${type} trip ${id}, phase: ${phase}, otp: ${newOtp}`);
    } else {
      console.log(`[CaptainTrips] OTP resent for ${type} trip ${id}, phase: ${phase}`);
    }

    res.json({
      success: true,
      message: 'OTP resent successfully'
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

/* ---------------------------
   Skip/Reject Trip
---------------------------- */
const skipTrip = async (req, res) => {
  try {
    const { id, type } = req.params;
    const { reason } = req.body;
    const captain = req.captain;
    const Model = getModelByType(type);
    if (!Model) return res.status(400).json({ success: false, message: `Invalid trip type: ${type}` });

    const trip = await Model.findOne({ _id: id, status: 'pending' });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found or already taken' });

    await Model.findByIdAndUpdate(id, {
      $push: { rejectedBy: { captainRef: captain._id, reason: reason || 'skipped', at: new Date() } }
    });

    const updatedTrip = await Model.findById(id);
    const rejectionCount = updatedTrip.rejectedBy ? updatedTrip.rejectedBy.length : 0;

    const io = getIO();
    if (io) {
      const { getNearbyCaptainCount, getNotifiedCaptainCount } = require('../utils/notificationService');
      const pickup = updatedTrip.pickup;
      const nearbyCaptains = await getNearbyCaptainCount(pickup, updatedTrip.vehicleType, updatedTrip.vehicleSubType);
      const totalNotified = await getNotifiedCaptainCount(pickup, updatedTrip.vehicleType, updatedTrip.vehicleSubType);
      io.to(`ride:${id}`).emit('ride:search-update', {
        tripId: id,
        nearbyCaptains,
        totalNotified,
        rejections: rejectionCount,
      });
    }

    res.json({ success: true, message: 'Trip skipped' });
  } catch (error) {
    console.error('skipTrip error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  listNearbyTrips,
  acceptTrip,
  reachedPickup,
  verifyTripOtp,
  reachedDestination,
  verifyDropOtp,
  resendOtp,
  skipTrip
};
