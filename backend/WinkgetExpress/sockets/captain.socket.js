const jwt = require('jsonwebtoken');
const { Captain } = require('../models/Captain.model');
const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');

// In-memory throttling for location writes (Fix 6)
const lastLocationWrite = new Map(); // captainId -> { time, lat, lng }
const LOCATION_WRITE_INTERVAL = 30000; // 30 seconds
const LOCATION_DISTANCE_THRESHOLD = 0.05; // ~50 meters in km

// Track disconnect timers per captain for grace period (Fix 1)
const disconnectTimers = new Map(); // captainId -> timerId

// Simple Haversine distance in km
function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

let captainNs = null; // Store namespace reference for emitStatsUpdate

function initCaptainSockets(io) {
  const captainNamespace = io.of('/captain');
  captainNs = captainNamespace;

  // JWT authentication middleware
  captainNamespace.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token provided'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // Support both new tokens (captainId + role) and legacy tokens (id)
      const captainId = decoded.captainId || decoded.id;
      if (!captainId) return next(new Error('Invalid token payload'));

      const captain = await Captain.findById(captainId);
      if (!captain) return next(new Error('Captain not found'));

      socket.data.captainId = captain._id.toString();
      socket.data.captain = captain;
      next();
    } catch (error) {
      console.error('[Captain Socket] Auth failed:', error.message);
      next(new Error('Authentication failed'));
    }
  });

  // Handle connection
  captainNamespace.on('connection', async (socket) => {
    const captainId = socket.data.captainId;
    const captain = socket.data.captain;
    console.log(`[Captain Socket] Connected: ${captainId}`);

    // Fix 1: Cancel any pending disconnect timer for this captain on reconnect
    if (disconnectTimers.has(captainId)) {
      clearTimeout(disconnectTimers.get(captainId));
      disconnectTimers.delete(captainId);
      console.log(`[Captain Socket] Cancelled disconnect timer for: ${captainId}`);
    }

    // Store captainId on socket for later lookup
    socket.captainId = captainId;

    // Join captain-specific room
    socket.join(`captain_${captainId}`);

    // Join vehicle-specific room
    if (captain && captain.vehicleType) {
      socket.join(`vehicle_${captain.vehicleType}`);
      console.log(`Captain ${captainId} joined vehicle room: vehicle_${captain.vehicleType}`);
    }

    // Join vehicle subtype room
    if (captain && captain.vehicleSubType) {
      socket.join(`vehicle_subtype_${captain.vehicleSubType}`);
      console.log(`Captain ${captainId} joined vehicle subtype room: vehicle_subtype_${captain.vehicleSubType}`);
    }

    // Fix 2: Only join available_captains if approved and no active trips
    if (captain.isApproved && captain.activeTrips === 0) {
      socket.join('available_captains');
      console.log(`Captain ${captainId} joined room: available_captains`);
    } else {
      console.log(`Captain ${captainId} connected but not added to available_captains (approved: ${captain.isApproved}, activeTrips: ${captain.activeTrips})`);
    }

    // Update captain's socket ID & active status
    await Captain.findByIdAndUpdate(captainId, {
      socketId: socket.id,
      isActive: true
    });

    // Fix 6: Location updates with throttling
    socket.on('updateLocation', async (coords) => {
      try {
        const { lat, lng } = coords;
        const last = lastLocationWrite.get(captainId);
        const now = Date.now();

        // Only write to DB if moved significantly or enough time passed
        const shouldWrite = !last ||
          (now - last.time > LOCATION_WRITE_INTERVAL) ||
          (calculateDistanceKm(last.lat, last.lng, lat, lng) > LOCATION_DISTANCE_THRESHOLD);

        if (shouldWrite) {
          lastLocationWrite.set(captainId, { time: now, lat, lng });
          await Captain.findByIdAndUpdate(captainId, {
            location: {
              type: 'Point',
              coordinates: [lng, lat]
            }
          });
        }

        // Always broadcast to tracking room (real-time for passengers) without DB write
        socket.to(`track:${captainId}`).emit('captain:location:update', { lat, lng });
        socket.emit('locationUpdated', { success: true });
      } catch (error) {
        socket.emit('locationUpdated', { success: false, error: 'Failed to update location' });
      }
    });

    // Also listen for 'captain:location' event (alternative event name)
    socket.on('captain:location', async (data) => {
      try {
        const { lat, lng } = data;
        const last = lastLocationWrite.get(captainId);
        const now = Date.now();

        const shouldWrite = !last ||
          (now - last.time > LOCATION_WRITE_INTERVAL) ||
          (calculateDistanceKm(last.lat, last.lng, lat, lng) > LOCATION_DISTANCE_THRESHOLD);

        if (shouldWrite) {
          lastLocationWrite.set(captainId, { time: now, lat, lng });
          await Captain.findByIdAndUpdate(captainId, {
            location: {
              type: 'Point',
              coordinates: [lng, lat]
            }
          });
        }

        // Always broadcast to tracking room
        socket.to(`track:${captainId}`).emit('captain:location:update', { lat, lng });
      } catch (error) {
        console.error('[Captain Socket] Location update error:', error.message);
      }
    });

    // Trip accepted
    socket.on('tripAccepted', (tripId) => {
      const payload = {
        ride: {
          _id: tripId,
          status: 'accepted',
          captainRef: {
            _id: captainId,
            fullName: captain.fullName || captain.name,
            name: captain.name,
            phone: captain.phone,
            vehicleType: captain.vehicleType,
            vehicleNumber: captain.vehicleNumber,
            driverVehiclePhotoUrl: captain.driverVehiclePhotoUrl
          }
        }
      };

      // Notify user via root namespace
      io.to(`ride:${tripId}`).emit('ride-accepted', payload);
      io.to(`ride:${tripId}`).emit('ride-updated', payload);
      console.log(`[Socket] tripAccepted: Emitted ride-accepted/updated to ride:${tripId}`);

      // Fix 3: Only notify captains in available_captains room, with reason
      captainNamespace.to('available_captains').emit('trip:cancelled', { tripId, reason: 'accepted_by_other' });
    });

    // Trip completed
    socket.on('tripCompleted', (tripId) => {
      const payload = {
        ride: {
          _id: tripId,
          status: 'delivered'
        }
      };

      // Notify user via root namespace
      io.to(`ride:${tripId}`).emit('ride-updated', payload);
      console.log(`[Socket] tripCompleted: Emitted ride-updated to ride:${tripId}`);
    });

    // Fix 5: Captain sync event for reconnection
    socket.on('captain:sync', async () => {
      try {
        const captainData = await Captain.findById(captainId);
        // Find active trip across all collections
        const [transport, parcel, packers] = await Promise.all([
          Transport.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_progress'] } }),
          Parcel.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_transit'] } }),
          PackersMove.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_transit'] } }),
        ]);
        const activeTrip = transport || parcel || packers;
        socket.emit('captain:sync:response', {
          isActive: captainData?.isActive,
          activeTrip: activeTrip
            ? {
                id: activeTrip._id.toString(),
                _id: activeTrip._id.toString(),
                type: transport ? 'transport' : parcel ? 'parcel' : 'packers',
                status: activeTrip.status
              }
            : null,
        });
      } catch (err) {
        console.error('[Captain Socket] Sync error:', err.message);
        socket.emit('captain:sync:response', { error: 'Failed to sync' });
      }
    });

    // Handle reconnect
    socket.on('reconnect', () => {
      console.log(`[Captain Socket] Reconnected: ${captainId}`);
    });

    // Fix 1: Handle disconnect with 30-second grace period
    socket.on('disconnect', () => {
      console.log(`[Captain Socket] Disconnected: ${captainId}`);

      const disconnectTimer = setTimeout(async () => {
        try {
          const captainData = await Captain.findById(captainId);
          // Don't go offline if captain has active trip
          if (captainData && captainData.activeTrips === 0) {
            captainData.isActive = false;
            captainData.socketId = null;
            await captainData.save();
          }
        } catch (err) {
          console.error('[Captain Socket] Disconnect handler error:', err.message);
        } finally {
          disconnectTimers.delete(captainId);
          // Clean up location throttle entry
          lastLocationWrite.delete(captainId);
        }
      }, 30000); // 30 second grace period

      // Store timer so we can cancel on reconnect
      disconnectTimers.set(captainId, disconnectTimer);
    });
  });
}

// Emit trip to a specific captain
function emitTripToCaptain(io, captainId, trip) {
  // Fix 9: Normalize trip data shape
  const tripData = {
    ...trip,
    id: (trip._id || trip.id || '').toString(),
    _id: (trip._id || trip.id || '').toString(),
  };
  io.of('/captain').to(`captain_${captainId}`).emit('trip:assigned', tripData);
}

// Emit trip cancellation to available captains only
function emitTripCancellation(io, tripId) {
  io.of('/captain').to('available_captains').emit('trip:cancelled', { tripId, reason: 'cancelled' });
}

// Fix 4: Emit stats update to a specific captain
function emitStatsUpdate(captainId, stats) {
  if (!captainNs) return;
  const sockets = [...captainNs.sockets.values()];
  const captainSocket = sockets.find(s => s.captainId?.toString() === captainId.toString());
  if (captainSocket) {
    captainSocket.emit('stats:updated', stats);
  }
}

module.exports = {
  initCaptainSockets,
  emitTripToCaptain,
  emitTripCancellation,
  emitStatsUpdate
};
