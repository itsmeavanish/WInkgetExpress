const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');
const { getIO } = require('../utils/socket');
const { clearCaptainCache } = require('../utils/redis');
const { calculateDistance, calculateRoadDistanceKm } = require('../utils/geo');
const { getServiceTypeFromTransport, getConfigForService } = require('../utils/serviceConfig');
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

// Issue #10: Use real road-network distance (OSRM/ORS with Haversine fallback)
// instead of the static Haversine × 1.4 approximation.
async function roadDistanceKm(a, b) {
	return calculateRoadDistanceKm(a.lat, a.lng, b.lat, b.lng);
}

function estimateFareKm(distanceKm, vehicleType = 'bike', typeOfDelivery = 'standard') {
	const base = vehicleType === 'truck' ? 50 : vehicleType === 'cab' ? 30 : 20;
	const perKm = vehicleType === 'truck' ? 20 : vehicleType === 'cab' ? 12 : 8;
	
	let fare = base + distanceKm * perKm;
	
	if (typeOfDelivery === 'express') {
		fare = fare * 1.5;
	}
	
	return Math.round(fare * 100) / 100;
}

async function create(req, res) {
	try {
		const { pickup, destination, vehicleType, vehicleSubType, serviceName } = req.body;
		if (!pickup?.lat || !pickup?.lng || !destination?.lat || !destination?.lng || !vehicleType) {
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

		const distanceKm = await roadDistanceKm(pickup, destination);

		// Enforce distance limits per service type
		const serviceType = getServiceTypeFromTransport(vehicleType);
		const serviceConfig = serviceType ? getConfigForService(serviceType) : null;
		if (serviceConfig && serviceConfig.maxDistanceKm && distanceKm > serviceConfig.maxDistanceKm) {
			return res.status(400).json({
				message: `${serviceConfig.label} is limited to ${serviceConfig.maxDistanceKm}km (intra-city only). Your distance: ${distanceKm.toFixed(1)}km.`,
				code: 'DISTANCE_EXCEEDED',
				maxAllowed: serviceConfig.maxDistanceKm,
				actualDistance: Math.round(distanceKm * 10) / 10,
			});
		}

		const normalizedSubType = vehicleType === 'bike'
			? 'Bike Standard'
			: (vehicleSubType || undefined);

		const fareEstimate = estimateFareKm(distanceKm, vehicleType);
		const doc = await Transport.create({
			userRef: req.user.id,
			pickup,
			destination,
			vehicleType,
			vehicleSubType: normalizedSubType,
			fareEstimate,
			distanceKm,
			serviceName,
			rideAccepted: false,
			status: 'pending',
		});
		
		// Notify user
		const io = getIO();
		io?.to(`user:${req.user.id}`).emit('ride-created', { ride: doc });
		
		// Notify captains of new trip
		const { notifyCaptainsNewTransport } = require('../utils/notificationService');
		notifyCaptainsNewTransport(doc._id.toString(), {
			vehicleType: doc.vehicleType,
			vehicleSubType: doc.vehicleSubType,
			fareEstimate: doc.fareEstimate,
			pickup: doc.pickup,
			destination: doc.destination,
			distanceKm: doc.distanceKm,
			status: doc.status,
			userRef: doc.userRef
		});
		
		return res.status(201).json(doc);
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function listByUser(req, res) {
	try {
		const { userId } = req.params;
		if (userId !== req.user.id) return res.status(403).json({ message: 'Forbidden' });
		const items = await Transport.find({ userRef: userId }).sort({ createdAt: -1 }).limit(100);
		return res.json({ transports: items });
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function estimate(req, res) {
	try {
		const { pickup, destination, vehicleType } = req.body;
		if (!pickup?.lat || !pickup?.lng || !destination?.lat || !destination?.lng) {
			return res.status(400).json({ message: 'Missing coordinates' });
		}
		const distanceKm = await roadDistanceKm(pickup, destination);

		// Enforce distance limits per service type
		const serviceType = getServiceTypeFromTransport(vehicleType);
		const serviceConfig = serviceType ? getConfigForService(serviceType) : null;
		if (serviceConfig && serviceConfig.maxDistanceKm && distanceKm > serviceConfig.maxDistanceKm) {
			return res.status(400).json({
				message: `${serviceConfig.label} is limited to ${serviceConfig.maxDistanceKm}km (intra-city only). Your distance: ${distanceKm.toFixed(1)}km.`,
				code: 'DISTANCE_EXCEEDED',
				maxAllowed: serviceConfig.maxDistanceKm,
				actualDistance: Math.round(distanceKm * 10) / 10,
			});
		}

		const fare = estimateFareKm(distanceKm, vehicleType);
		return res.json({ distanceKm, fare });
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function getById(req, res) {
	try {
		const { id } = req.params;
		const doc = await Transport.findById(id);
		if (!doc) return res.status(404).json({ message: 'Not found' });
		if (String(doc.userRef) !== String(req.user.id)) return res.status(403).json({ message: 'Forbidden' });
		return res.json(doc);
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function updateStatus(req, res) {
	try {
		const { id } = req.params;
		const { status } = req.body;
		const doc = await Transport.findById(id);
		if (!doc) return res.status(404).json({ message: 'Not found' });
		if (String(doc.userRef) !== String(req.user.id)) return res.status(403).json({ message: 'Forbidden' });

		// Issue #4: Users may no longer set an arbitrary status or assign a captainRef.
		// captainRef is stripped entirely (captain assignment happens atomically via
		// the captain accept-trip endpoint). The only user-initiated transition is
		// cancellation; all other lifecycle transitions are driven by the captain.
		if (status !== 'cancelled') {
			return res.status(403).json({
				message: 'Users can only cancel a ride. Other status changes must be performed by the captain.',
			});
		}
		if (['completed', 'cancelled'].includes(doc.status)) {
			return res.status(400).json({ message: 'Cannot cancel a completed or already-cancelled ride' });
		}

				// Atomic status-guarded cancel: a captain accepting between our read and
		// the write makes this update fail to match, instead of resurrecting a
		// cancelled trip and double-decrementing the captain's activeTrips.
		const updatedDoc = await Transport.findOneAndUpdate(
				{ _id: id, status: { $nin: ['completed', 'cancelled'] } },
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

		// Invalidate captain cache if a captain was assigned
		if (captainId) {
			await clearCaptainCache(captainId, 'stats');
			await clearCaptainCache(captainId, 'wallet');
			invalidateCaptainTripCache(captainId);
			await Captain.findByIdAndUpdate(captainId, { $inc: { activeTrips: -1 } });
			await Captain.updateOne(
				{ _id: captainId, activeTrips: { $lt: 0 } },
				{ $set: { activeTrips: 0 } }
			);
		}

		const io = getIO();
		if (io) {
			io.to(`ride:${id}`).emit('ride-updated', { ride: doc });
			io.to(`ride:${id}`).emit('ride-cancelled', { rideId: id });
			if (captainId) {
				io.of('/captain').to(`captain_${captainId}`).emit('trip:cancelled', { tripId: id, reason: 'cancelled_by_user' });
			}
		}
		return res.json(doc);
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function cancelRide(req, res) {
	try {
		const { id } = req.params;
		const { reason } = req.body || {};
		const doc = await Transport.findById(id);
		if (!doc) return res.status(404).json({ message: 'Not found' });
		if (String(doc.userRef) !== String(req.user.id)) return res.status(403).json({ message: 'Forbidden' });
		if (['completed', 'cancelled'].includes(doc.status)) {
			return res.status(400).json({ message: 'Cannot cancel a ride that is already completed or cancelled.' });
		}

		const captainId = doc.captainRef ? String(doc.captainRef) : null;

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

		// Issue #11: Soft-delete (set status=cancelled) instead of hard-deleting the
		// document, preserving the audit trail for disputes, earnings, and analytics.
		doc.status = 'cancelled';
		doc.cancelledAt = new Date();
		doc.cancellationReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : 'Not specified';
		await doc.save();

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

module.exports = { create, listByUser, estimate, getById, updateStatus, cancelRide };


/* UI Improv */