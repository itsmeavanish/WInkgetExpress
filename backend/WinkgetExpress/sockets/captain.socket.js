const jwt = require('jsonwebtoken');
const { Captain } = require('../models/Captain.model');
const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');
const { addCaptainLocation, removeCaptainLocation, initGeoRedis } = require('../utils/captainGeo');

// In-memory throttling for location writes (Fix 6)
const lastLocationWrite = new Map(); // captainId -> { time, lat, lng }
const LOCATION_WRITE_INTERVAL = 30000; // 30 seconds
const LOCATION_DISTANCE_THRESHOLD = 0.05; // ~50 meters in km

// Track disconnect timers per captain for grace period (Fix 1)
const disconnectTimers = new Map(); // captainId -> timerId

// Burst shield: socket.io clients buffer emits while disconnected and flush
// them ALL on reconnect — a captain driving through a dead zone used to dump
// hundreds of back-to-back updateLocation events into this handler (each
// fanned out to the ride room, plus a per-event ack that crossed the RN
// bridge and froze the app). Cap accepted updates at 1/sec per captain; the
// latest fix always wins, so nothing of value is lost.
const lastAcceptedLocation = new Map(); // captainId -> server-time ms
const LOCATION_MIN_INTERVAL_MS = 1000;

// Phase 5: active trip cache per captain (avoids DB lookup on every location update)
// Issue #13: Entries now carry a timestamp and are lazily evicted after
// CAPTAIN_TRIP_CACHE_TTL_MS so that external DB mutations (admin cancel, legacy
// endpoints, manual DB edits) are eventually reflected even if
// invalidateCaptainTripCache is not explicitly called.
const captainActiveTrip = new Map(); // captainId -> { value: { tripId } | null, setAt: number }
const CAPTAIN_TRIP_CACHE_TTL_MS = 60_000; // 60 seconds
// Phase 5: last emitted timestamp per captain (monotonicity guard)
const lastEmitTimestamp = new Map(); // captainId -> number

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

// Phase 5: coordinate validation (rule #22)
function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180
  );
}

// Phase 5: look up the captain's active trip (cached with TTL, refreshed on accept/complete)
async function resolveCaptainActiveTrip(captainId) {
  // Issue #13: check TTL before trusting the cache entry.
  const entry = captainActiveTrip.get(captainId);
  if (entry && Date.now() - entry.setAt < CAPTAIN_TRIP_CACHE_TTL_MS) {
    return entry.value;
  }
  if (entry) captainActiveTrip.delete(captainId);

  const activeStatuses = ['accepted', 'reached_pickup', 'in_progress', 'in_transit', 'reached_destination'];
  const [transport, parcel, packers] = await Promise.all([
    Transport.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).select('_id').lean(),
    Parcel.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).select('_id').lean(),
    PackersMove.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).select('_id').lean(),
  ]);
  const active = transport || parcel || packers;
  const result = active ? { tripId: active._id.toString() } : null;
  captainActiveTrip.set(captainId, { value: result, setAt: Date.now() });
  return result;
}

let captainNs = null; // Store namespace reference for emitStatsUpdate

function initCaptainSockets(io) {
  initGeoRedis();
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
    if (captain.isApproved !== false && (captain.activeTrips || 0) === 0) {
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

    // Fix 6: Location updates with throttling + Phase 5 ride-scoped fanout
    // NOTE: no per-event acks — 'locationUpdated' was emitted for EVERY
    // update (including rejected ones) and nothing in any client consumed
    // it; during reconnect buffer flushes it became an event storm across
    // the React Native bridge.
    socket.on('updateLocation', async (coords) => {
      try {
        const { lat, lng, heading, speed, timestamp } = coords;

        // Phase 5: validate coordinates (rule #22)
        if (!isValidCoord(lat, lng)) {
          return;
        }

        // Phase 5: reject stale/out-of-order updates
        const now = Date.now();
        const rawTs = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : now;
        // Clamp future timestamps to prevent DoS (attacker sending MAX_SAFE_INTEGER)
        const ts = Math.min(rawTs, now + 60000);
        const lastTs = lastEmitTimestamp.get(captainId) || 0;
        if (ts < lastTs) {
          return;
        }
        lastEmitTimestamp.set(captainId, ts);

        // Burst shield (reconnect buffer flushes) — see comment at definition.
        const lastAccepted = lastAcceptedLocation.get(captainId) || 0;
        if (now - lastAccepted < LOCATION_MIN_INTERVAL_MS) {
          return;
        }
        lastAcceptedLocation.set(captainId, now);

        const last = lastLocationWrite.get(captainId);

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

        // Broadcast to legacy tracking room (captain namespace)
        socket.to(`track:${captainId}`).emit('captain:location:update', { lat, lng });

        // Phase 5: ride-scoped fanout to the user on the root namespace
        const activeTrip = await resolveCaptainActiveTrip(captainId);
        if (activeTrip) {
          io.to(`ride:${activeTrip.tripId}`).emit('captain:live-location', {
            lat,
            lng,
            heading: typeof heading === 'number' && Number.isFinite(heading) ? heading : null,
            speed: typeof speed === 'number' && Number.isFinite(speed) ? speed : null,
            timestamp: ts,
            captainId,
          });
          // Phase 6: captain has active trip — NOT available for new rides
          removeCaptainLocation(captainId);
        } else {
          // Phase 6: captain is available — update GEO position
          addCaptainLocation(captainId, lng, lat, {
            vehicleType: captain.vehicleType,
            vehicleSubType: captain.vehicleSubType,
          });
        }
      } catch (error) {
        console.error('[Captain Socket] updateLocation error:', error.message);
      }
    });

    // Also listen for 'captain:location' event (alternative event name)
    socket.on('captain:location', async (data) => {
      try {
        const { lat, lng, heading, speed, timestamp } = data;

        if (!isValidCoord(lat, lng)) return;

        const now = Date.now();
        const ts = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : now;
        const lastTs = lastEmitTimestamp.get(captainId) || 0;
        if (ts < lastTs) return;
        lastEmitTimestamp.set(captainId, ts);

        // Burst shield (reconnect buffer flushes)
        const lastAccepted = lastAcceptedLocation.get(captainId) || 0;
        if (now - lastAccepted < LOCATION_MIN_INTERVAL_MS) {
          return;
        }
        lastAcceptedLocation.set(captainId, now);

        const last = lastLocationWrite.get(captainId);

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

        // Broadcast to legacy tracking room
        socket.to(`track:${captainId}`).emit('captain:location:update', { lat, lng });

        // Phase 5: ride-scoped fanout
        const activeTrip = await resolveCaptainActiveTrip(captainId);
        if (activeTrip) {
          io.to(`ride:${activeTrip.tripId}`).emit('captain:live-location', {
            lat,
            lng,
            heading: typeof heading === 'number' && Number.isFinite(heading) ? heading : null,
            speed: typeof speed === 'number' && Number.isFinite(speed) ? speed : null,
            timestamp: ts,
            captainId,
          });
          removeCaptainLocation(captainId);
        } else {
          addCaptainLocation(captainId, lng, lat, {
            vehicleType: captain.vehicleType,
            vehicleSubType: captain.vehicleSubType,
          });
        }
      } catch (error) {
        console.error('[Captain Socket] Location update error:', error.message);
      }
    });

    // Trip accepted — invalidate active trip cache so fanout picks up new trip
    socket.on('tripAccepted', async (tripId) => {
      captainActiveTrip.delete(captainId);

      // Captain is now busy with an active trip, leave available captains pool
      socket.leave('available_captains');

      // Phase 8: Verify trip is actually in accepted state (prevent stale events reviving cancelled/completed rides)
      const trip = await Transport.findById(tripId).lean()
        || await Parcel.findById(tripId).lean()
        || await PackersMove.findById(tripId).lean();
      if (!trip || !['accepted', 'reached_pickup', 'in_progress', 'in_transit'].includes(trip.status)) {
        console.log(`[Captain Socket] tripAccepted: stale event for ${tripId} (status=${trip?.status || 'deleted'}), ignoring`);
        return;
      }

      // Only remove from GEO after confirming trip is valid (avoids premature removal on stale events)
      removeCaptainLocation(captainId);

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

      io.to(`ride:${tripId}`).emit('ride-accepted', payload);
      io.to(`ride:${tripId}`).emit('ride-updated', payload);
      console.log(`[Socket] tripAccepted: Emitted ride-accepted/updated to ride:${tripId}`);

      // Dismiss offer only for OTHER available captains
      socket.to('available_captains').emit('trip:cancelled', { tripId, reason: 'accepted_by_other' });
    });

    // Trip completed — invalidate active trip cache
    socket.on('tripCompleted', async (tripId) => {
      captainActiveTrip.delete(captainId);

      // Rejoin available captains pool if captain is online
      socket.join('available_captains');

      // Phase 8: Verify trip is in a completable state (prevent stale events reviving cancelled rides)
      const trip = await Transport.findById(tripId).lean()
        || await Parcel.findById(tripId).lean()
        || await PackersMove.findById(tripId).lean();
      if (!trip || ['cancelled', 'completed', 'delivered'].includes(trip.status)) {
        console.log(`[Captain Socket] tripCompleted: stale event for ${tripId} (status=${trip?.status || 'deleted'}), ignoring`);
        return;
      }

      const payload = {
        ride: {
          _id: tripId,
          status: 'delivered'
        }
      };

      io.to(`ride:${tripId}`).emit('ride-updated', payload);
      console.log(`[Socket] tripCompleted: Emitted ride-updated to ride:${tripId}`);
    });

    // Fix 5: Captain sync event for reconnection
    socket.on('captain:sync', async () => {
      try {
        const captainData = await Captain.findById(captainId);
        // Find active trip across all collections
        const [transport, parcel, packers] = await Promise.all([
          Transport.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_progress', 'reached_destination'] } }),
          Parcel.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_transit', 'reached_destination'] } }),
          PackersMove.findOne({ captainRef: captainId, status: { $in: ['accepted', 'reached_pickup', 'in_transit', 'reached_destination'] } }),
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
          lastEmitTimestamp.delete(captainId);
          captainActiveTrip.delete(captainId);
          // Phase 6: remove from GEO set on session expiry
          removeCaptainLocation(captainId);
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

// Phase 5: Invalidate the in-memory active trip cache for a captain.
// Called by HTTP trip controllers (accept, complete, cancel) to ensure
// the location fanout picks up state changes immediately.
function invalidateCaptainTripCache(captainId) {
  if (captainId) captainActiveTrip.delete(String(captainId));
}

module.exports = {
  initCaptainSockets,
  emitTripToCaptain,
  emitTripCancellation,
  emitStatsUpdate,
  invalidateCaptainTripCache
};
