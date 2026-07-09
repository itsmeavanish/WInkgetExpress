const Transport = require('../models/Transport');
const { getIO } = require('../utils/socket');
const { clearCaptainCache } = require('../utils/redis');
const { calculateDistance } = require('../utils/geo');
const { getServiceTypeFromTransport, getConfigForService } = require('../utils/serviceConfig');
const { emitTripCancellation } = require('../sockets/captain.socket');
const { Captain } = require('../models/Captain.model');

// Wrapper to match existing call sites: haversineKm({lat, lng}, {lat, lng})
// Uses 1.4 road multiplier for approximate road distance
function haversineKm(a, b) {
	return calculateDistance(a.lat, a.lng, b.lat, b.lng, 1.4);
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
		const distanceKm = haversineKm(pickup, destination);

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

		const fareEstimate = estimateFareKm(distanceKm, vehicleType);
		const doc = await Transport.create({
			userRef: req.user.id,
			pickup,
			destination,
			vehicleType,
			vehicleSubType,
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
		const distanceKm = haversineKm(pickup, destination);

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
		const { status, captainRef } = req.body;
		const doc = await Transport.findById(id);
		if (!doc) return res.status(404).json({ message: 'Not found' });
		if (String(doc.userRef) !== String(req.user.id)) return res.status(403).json({ message: 'Forbidden' });
		if (typeof captainRef !== 'undefined') doc.captainRef = captainRef;
		if (status) {
			doc.status = status;
			doc.rideAccepted = status === 'accepted' || status === 'in_progress' || status === 'completed';
		}
		await doc.save();
		// Invalidate captain cache if a captain is assigned
		if (doc.captainRef) {
			await clearCaptainCache(String(doc.captainRef), 'stats');
			await clearCaptainCache(String(doc.captainRef), 'wallet');
		}
		const io = getIO();
		io?.to(`ride:${id}`).emit('ride-updated', { ride: doc });
		if (doc.rideAccepted) io?.to(`ride:${id}`).emit('ride-accepted', { ride: doc });
		return res.json(doc);
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

async function cancelRide(req, res) {
	try {
		const { id } = req.params;
		const doc = await Transport.findById(id);
		if (!doc) return res.status(404).json({ message: 'Not found' });
		if (String(doc.userRef) !== String(req.user.id)) return res.status(403).json({ message: 'Forbidden' });

		const captainId = doc.captainRef ? String(doc.captainRef) : null;

		if (captainId) {
			await clearCaptainCache(captainId, 'stats');
			await clearCaptainCache(captainId, 'wallet');
			await Captain.findByIdAndUpdate(captainId, {
				$inc: { activeTrips: -1 }
			});
			await Captain.updateOne(
				{ _id: captainId, activeTrips: { $lt: 0 } },
				{ $set: { activeTrips: 0 } }
			);
		}

		await Transport.deleteOne({ _id: id });

		const io = getIO();
		if (io) {
			io.to(`ride:${id}`).emit('ride-cancelled', { rideId: id });
			emitTripCancellation(io, id);
			if (captainId) {
				io.of('/captain').to(`captain_${captainId}`).emit('trip:cancelled', { tripId: id, reason: 'cancelled_by_user' });
			}
		}

		return res.json({ success: true });
	} catch (err) {
		return res.status(500).json({ message: 'Server error' });
	}
}

module.exports = { create, listByUser, estimate, getById, updateStatus, cancelRide };


/* UI Improv */