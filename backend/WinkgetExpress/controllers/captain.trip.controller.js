const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');
const { Trip } = require('../models/Trip.model');
const { generateOtp, hashOtp, verifyOtp } = require('../utils/otp.helpers');
const Agent = require('../models/Agent');
/*corrected*/

const getModelByType = (type) => {
  switch (type) {
    case 'transport': return Transport;
    case 'parcel': return Parcel;
    case 'packers': return PackersMove;
    default: throw new Error('Invalid trip type');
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

    const trip = await Model.findOneAndUpdate(
      { _id: id, status: 'pending', captainRef: null },
      { status: 'accepted', captainRef: captain._id },
      { new: true }
    );

    if (!trip) {
      return res.status(400).json({ success: false, message: 'Trip already taken or invalid.' });
    }

    // Generate dummy OTPs
    const pickupOtp = generateOtp();
    const dropOtp = generateOtp();

    await Model.findByIdAndUpdate(id, {
      otpPickupHash: hashOtp(pickupOtp),
      otpDropHash: hashOtp(dropOtp),
    });

    // Increment captain activeTrips
    await Agent.findByIdAndUpdate(captain._id, { $inc: { activeTrips: 1 } });

    res.json({
      success: true,
      message: 'Trip accepted successfully',
      trip,
      otps: { pickup: pickupOtp, drop: dropOtp },
    });
  } catch (error) {
    console.error('acceptTrip error:', error);
    res.status(500).json({ success: false, message: error.message });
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
    const trip = await Model.findOneAndUpdate(
      { _id: id, captainRef: captain._id, status: 'accepted' },
      { status: 'reached_pickup' },
      { new: true }
    );
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found or invalid.' });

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

    const trip = await Model.findOne({ _id: id, captainRef: captain._id });

    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    if (phase !== 'pickup') {
      return res.status(400).json({ success: false, message: 'Only pickup OTP supported for now' });
    }

    if (!trip.otpPickupHash) {
      return res.status(400).json({ success: false, message: 'No OTP found for this trip yet' });
    }

    const isValid = verifyOtp(otp, trip.otpPickupHash);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });

    await Model.findByIdAndUpdate(id, { status: 'in_transit' });

    return res.json({
      success: true,
      message: 'Pickup OTP verified, trip started',
      status: 'in_transit'
    });
  } catch (error) {
    console.error('verifyTripOtp error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error during OTP verification',
      error: error.message
    });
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

    const trip = await Model.findOneAndUpdate(
      { _id: id, captainRef: captain._id, status: 'in_transit' },
      { status: 'delivered' },
      { new: true }
    );

    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found or invalid.' });

    const fare = Number(trip.fareEstimate || 0);
    const earnings = Math.round(fare * 0.7);

    await Agent.findByIdAndUpdate(captain._id, {
      $inc: { activeTrips: -1, todayTrips: 1, todayEarnings: earnings },
    });

    // Emit socket update
    const io = getIO();
    if (io && captain.socketId) {
      io.of('/captain').to(captain.socketId).emit('stats:updated', {
        todayTrips: 1,
        todayEarnings: earnings,
      });
    }

    res.json({ success: true, message: 'Trip completed successfully', trip });
  } catch (error) {
    console.error('reachedDestination error:', error);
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

    // Helper function to check if captain can handle this service
    const canHandleService = (serviceType, vehicleType, vehicleSubType) => {
      // Check if captain's vehicle type matches
      if (captain.vehicleType !== vehicleType) return false;
      
      // Check if captain offers this service
      if (!captain.servicesOffered.includes(serviceType)) return false;
      
      // Check vehicle subtype if provided
      if (vehicleSubType && captain.vehicleSubType && captain.vehicleSubType !== vehicleSubType) {
        return false;
      }
      
      return true;
    };

    // Helper function to filter and format trips
    const filterAndFormatTrips = (trips, tripType) => {
      return trips
        .filter(trip => {
          const distance = calculateDistance(latitude, longitude, trip.pickup.lat, trip.pickup.lng);
          return distance <= radiusKm;
        })
        .map(trip => ({
          id: trip._id,
          type: tripType,
          pickup: trip.pickup,
          delivery: trip.destination || trip.delivery,
          vehicleType: trip.vehicleType,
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
        }))
        .filter(trip => canHandleService(
          tripType === 'parcel' ? 'local_parcel' : 
          tripType === 'packers' ? 'packers_movers' :
          tripType === 'transport' ? (
            trip.vehicleType === 'bike' ? 'bike_ride' : 
            trip.vehicleType === 'cab' ? 'cab_booking' : 
            trip.vehicleType === 'truck' ? 'intra_truck' : ''
          ) : '',
          trip.vehicleType,
          trip.vehicleSubType
        ));
    };

    // Search across all models
    const [transportTrips, parcelTrips, packersTrips] = await Promise.all([
      Transport.find({ status: 'pending' }).limit(50),
      Parcel.find({ status: 'pending' }).limit(50),
      PackersMove.find({ status: 'pending' }).limit(50)
    ]);

    console.log(`[CaptainTrips] Found ${transportTrips.length} transport, ${parcelTrips.length} parcel, ${packersTrips.length} packers trips`);

    // Filter and format all trips
    const allTrips = [
      ...filterAndFormatTrips(transportTrips, 'transport'),
      ...filterAndFormatTrips(parcelTrips, 'parcel'),
      ...filterAndFormatTrips(packersTrips, 'packers')
    ];

    // Sort by distance and limit results
    const nearbyTrips = allTrips
      .sort((a, b) => {
        const distanceA = calculateDistance(latitude, longitude, a.pickup.lat, a.pickup.lng);
        const distanceB = calculateDistance(latitude, longitude, b.pickup.lat, b.pickup.lng);
        return distanceA - distanceB;
      })
      .slice(0, 20);

    console.log(`[CaptainTrips] Returning ${nearbyTrips.length} nearby trips for captain`);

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
  verifyTripOtp,
  reachedDestination,
  resendOtp
};
