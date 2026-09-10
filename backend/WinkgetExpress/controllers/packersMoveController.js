const mongoose = require('mongoose');
const PackersMove = require('../models/PackersMove');
const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const { notifyCaptainsNewPackers } = require('../utils/notificationService');
const { clearCaptainCache } = require('../utils/redis');
const { calculateDistance } = require('../utils/geo');
const { getIO } = require('../utils/socket');
const { emitTripCancellation, invalidateCaptainTripCache } = require('../sockets/captain.socket');
const { Captain } = require('../models/Captain.model');

const ACTIVE_STATUSES = ['pending', 'accepted', 'reached_pickup', 'in_transit', 'in_progress'];

async function hasActiveTrip(userId) {
  const [transport, parcel, packers] = await Promise.all([
    Transport.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
    Parcel.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
    PackersMove.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
  ]);
  return transport || parcel || packers;
}

// Wrapper to match existing call sites: haversineKm({lat, lng}, {lat, lng})
function haversineKm(a, b) {
  return calculateDistance(a.lat, a.lng, b.lat, b.lng, 1.0);
}

function estimateFare(distanceKm, selectedItems = {}) {
  const base = 2000;
  const itemCount = Object.values(selectedItems || {}).reduce((s, n) => s + Number(n || 0), 0);
  const itemFare = itemCount * 150;
  const distanceFare = (distanceKm || 0) * 25;
  return Math.round((base + itemFare + distanceFare) * 100) / 100;
}

async function estimate(req, res) {
  try {
    const { pickup, delivery, selectedItems } = req.body;
    if (!pickup?.lat || !pickup?.lng || !delivery?.lat || !delivery?.lng) {
      return res.status(400).json({ message: 'Missing coordinates' });
    }
    const km = haversineKm(pickup, delivery);
    const fare = estimateFare(km, selectedItems);
    return res.json({ distanceKm: km, fare });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

async function create(req, res) {
  try {
    const { pickup, delivery, receiverName, receiverContact, receiverAddress, additionalNotes, selectedItems, fareEstimate, serviceName } = req.body;
    if (!pickup || !delivery || !receiverName || !receiverContact || fareEstimate == null) {
      return res.status(400).json({ message: 'Missing fields' });
    }

    const existingTrip = await hasActiveTrip(req.user.id);
    if (existingTrip) {
      return res.status(409).json({
        message: 'You already have an active trip. Please complete or cancel it before creating a new one.',
        code: 'ACTIVE_TRIP_EXISTS',
        activeTripId: existingTrip._id,
      });
    }

    const distanceKm = haversineKm(pickup, delivery);
    const doc = await PackersMove.create({
      userRef: req.user.id,
      pickup,
      delivery,
      receiverName,
      receiverContact,
      receiverAddress,
      additionalNotes,
      selectedItems: selectedItems || {},
      fareEstimate,
      distanceKm,
      serviceName,
      status: 'pending',
      accepted: false,
    });
    
    // Notify captains of the new packers move request
    notifyCaptainsNewPackers(doc._id.toString(), {
      pickup: doc.pickup,
      delivery: doc.delivery,
      receiverName: doc.receiverName,
      receiverContact: doc.receiverContact,
      receiverAddress: doc.receiverAddress,
      selectedItems: doc.selectedItems,
      fareEstimate: doc.fareEstimate,
      distanceKm: doc.distanceKm,
      status: doc.status,
      userRef: doc.userRef
    });

    return res.status(201).json(doc);
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

async function getById(req, res) {
  try {
    const booking = await PackersMove.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Not found' });
    if (booking.userRef.toString() !== req.user.id) return res.status(403).json({ message: 'Forbidden' });
    return res.json(booking);
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

async function getHistory(req, res) {
  try {
    const bookings = await PackersMove.find({ userRef: req.user.id }).sort({ createdAt: -1 }).limit(50);
    return res.json({ bookings });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

async function updateStatus(req, res) {
  try {
    const { status } = req.body;
    const allowed = ['pending', 'accepted', 'in_transit', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const booking = await PackersMove.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Not found' });
    if (booking.userRef.toString() !== req.user.id) return res.status(403).json({ message: 'Forbidden' });

    // Users can only cancel; other transitions are driven by the captain
    if (status !== 'cancelled') {
      return res.status(403).json({ message: 'Users can only cancel a booking. Other status changes must be performed by the captain.' });
    }
    if (['delivered', 'cancelled'].includes(booking.status)) {
      return res.status(400).json({ message: 'Cannot update a completed or already-cancelled booking' });
    }

    booking.status = status;
    if (status === 'accepted') booking.accepted = true;
    await booking.save();
    // Invalidate captain cache if a captain was assigned
    if (booking.captainRef) {
      await clearCaptainCache(String(booking.captainRef), 'stats');
      await clearCaptainCache(String(booking.captainRef), 'wallet');
    }
    return res.json({ success: true, booking });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

async function cancelPackers(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};
    const doc = await PackersMove.findById(id);
    if (!doc) return res.status(404).json({ message: 'Not found' });
    if (String(doc.userRef) !== String(req.user.id))
      return res.status(403).json({ message: 'Forbidden' });
    if (['delivered', 'cancelled'].includes(doc.status))
      return res.status(400).json({ message: 'Cannot cancel a completed order' });

        // Atomic status-guarded cancel: a captain accepting between our read and
    // the write makes this update fail to match, instead of resurrecting a
    // cancelled trip and double-decrementing the captain's activeTrips.
    const updatedDoc = await PackersMove.findOneAndUpdate(
        { _id: id, status: { $nin: ['delivered', 'cancelled'] } },
        { $set: {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancellationReason: typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : 'Not specified',
        } },
        { new: true }
    );
    if (!updatedDoc) {
        return res.status(400).json({ message: 'Cannot cancel a ride that is already completed or cancelled.' });
    }

    const captainId = updatedDoc.captainRef ? String(updatedDoc.captainRef) : null;

    if (captainId) {
        await clearCaptainCache(captainId, 'stats');
        await clearCaptainCache(captainId, 'wallet');
        invalidateCaptainTripCache(captainId);
        await Captain.findByIdAndUpdate(captainId, {
            $inc: { activeTrips: -1 }
        });
        await Captain.updateOne(
            { _id: captainId, activeTrips: { $lt: 0 } },
            { $set: { activeTrips: 0 } }
        );
    }

    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-cancelled', { rideId: id, reason: doc.cancellationReason });
      emitTripCancellation(io, id);
      if (captainId) {
        io.of('/captain').to(`captain_${captainId}`).emit('trip:cancelled', {
          tripId: id,
          reason: 'cancelled_by_user',
          reasonText: doc.cancellationReason,
        });
      }
    }

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
}

module.exports = { estimate, create, getById, getHistory, updateStatus, cancelPackers };


