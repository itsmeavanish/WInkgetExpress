const { getIO } = require('./socket');
const { Captain } = require('../models/Captain.model');
const axios = require('axios');
const { findNearbyCaptains, verifyCandidates, isGeoAvailable } = require('./captainGeo');

// Fix 7: Push notifications with geo-filter
async function sendPushToCaptains(tripData) {
	try {
		const query = {
			expoPushToken: { $ne: null },
			isActive: true,
			isApproved: true,
		};

		if (tripData.vehicleSubType) {
			query.vehicleSubType = tripData.vehicleSubType;
		} else if (tripData.vehicleType) {
			query.vehicleType = tripData.vehicleType;
		}

		// Fix 7: If pickup location provided, filter by 15km radius
		if (tripData.pickupLat && tripData.pickupLng) {
			query.location = {
				$nearSphere: {
					$geometry: { type: 'Point', coordinates: [tripData.pickupLng, tripData.pickupLat] },
					$maxDistance: 15000 // 15km in meters
				}
			};
		}

		const captains = await Captain.find(query);
		const messages = [];

		for (const captain of captains) {
			messages.push({
				to: captain.expoPushToken,
				sound: captain.isActive ? 'default' : null,
				title: 'New Trip Available!',
				body: `A new ${tripData.type || 'ride'} trip is available near you.`,
				data: { tripData }
			});
		}

		if (messages.length > 0) {
			const chunks = [];
			for (let i = 0; i < messages.length; i += 100) {
				chunks.push(messages.slice(i, i + 100));
			}
			for (const chunk of chunks) {
				await axios.post('https://exp.host/--/api/v2/push/send', chunk, {
					headers: {
						Accept: 'application/json',
						'Accept-encoding': 'gzip, deflate',
						'Content-Type': 'application/json',
					},
				});
			}
			console.log(`[push] Sent push notifications to ${messages.length} captains`);
		}
	} catch (error) {
		console.error('[push] Error sending push notifications:', error.message);
	}
}

// Count nearby available captains for user visibility
async function getNearbyCaptainCount(pickup, vehicleType, vehicleSubType) {
	try {
		if (pickup && pickup.lat && pickup.lng && isGeoAvailable()) {
			const candidates = await findNearbyCaptains(pickup.lng, pickup.lat, {
				radiusKm: 5,
				limit: 50,
				vehicleType: vehicleSubType ? undefined : vehicleType,
				vehicleSubType: vehicleSubType || undefined,
			});
			if (candidates.length > 0) {
				const verified = await verifyCandidates(candidates, {
					vehicleType: vehicleSubType ? undefined : vehicleType,
					vehicleSubType: vehicleSubType || undefined,
				});
				return verified.length;
			}
			return 0;
		}
		// Fallback: MongoDB $nearSphere
		const query = {
			isActive: true,
			isApproved: true,
			activeTrips: 0,
		};
		if (vehicleSubType) {
			query.vehicleSubType = vehicleSubType;
		} else if (vehicleType) {
			query.vehicleType = vehicleType;
		}
		if (pickup && pickup.lat && pickup.lng) {
			query.location = {
				$nearSphere: {
					$geometry: { type: 'Point', coordinates: [pickup.lng, pickup.lat] },
					$maxDistance: 5000
				}
			};
		}
		return await Captain.countDocuments(query);
	} catch (err) {
		console.error('[notify] getNearbyCaptainCount error:', err.message);
		return 0;
	}
}

// Count total captains who were notified about a trip (within push notification radius)
async function getNotifiedCaptainCount(pickup, vehicleType, vehicleSubType) {
	try {
		const query = {
			isActive: true,
			isApproved: true,
		};
		if (vehicleSubType) {
			query.vehicleSubType = vehicleSubType;
		} else if (vehicleType) {
			query.vehicleType = vehicleType;
		}
		if (pickup && pickup.lat && pickup.lng) {
			query.location = {
				$nearSphere: {
					$geometry: { type: 'Point', coordinates: [pickup.lng, pickup.lat] },
					$maxDistance: 15000 // 15km - same as push notification radius
				}
			};
		}
		return await Captain.countDocuments(query);
	} catch (err) {
		console.error('[notify] getNotifiedCaptainCount error:', err.message);
		return 0;
	}
}

async function notifyCaptainsNewParcel(parcelId, meta) {
	console.log('[notify] New parcel available:', parcelId, meta);

	// Fix 9: Normalize trip data shape - always include both id and _id
	const tripData = {
		id: parcelId.toString(),
		_id: parcelId.toString(),
		...meta,
		type: 'parcel',
		// Fix 7: Pass pickup coords for geo-filtered push
		pickupLat: meta.pickup?.lat || null,
		pickupLng: meta.pickup?.lng || null,
	};

	const io = getIO();
	if (io) {
		// Issue #6: Removed emission to root-namespace "available-captains" room —
		// that room was joinable without authentication on the root namespace.
		// Captains now only receive new-trip via the authenticated /captain namespace.
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		if (meta.vehicleType) {
			io.of('/captain').to(`vehicle_${meta.vehicleType}`).emit('new-trip', tripData);
		}
		console.log('[socket] Broadcasted new parcel to captains');

		// Emit nearby captain count + total notified to user's ride room
		const nearbyCaptains = await getNearbyCaptainCount(meta.pickup, meta.vehicleType, meta.vehicleSubType);
		const totalNotified = await getNotifiedCaptainCount(meta.pickup, meta.vehicleType, meta.vehicleSubType);
		io.to(`ride:${parcelId}`).emit('ride:search-update', {
			tripId: parcelId.toString(),
			nearbyCaptains,
			totalNotified,
			rejections: 0,
		});
	}

	// Send push notifications
	sendPushToCaptains(tripData);
}

async function notifyCaptainsNewTransport(transportId, meta) {
	console.log('[notify] New transport available:', transportId, meta);
	console.log('[notify] Transport vehicle type:', meta.vehicleType);

	// Fix 9: Normalize trip data shape - always include both id and _id
	const tripData = {
		id: transportId.toString(),
		_id: transportId.toString(),
		...meta,
		type: 'transport',
		// Fix 7: Pass pickup coords for geo-filtered push
		pickupLat: meta.pickup?.lat || null,
		pickupLng: meta.pickup?.lng || null,
	};

	const io = getIO();
	if (io) {
		if (meta.vehicleSubType) {
			io.of('/captain').to(`vehicle_subtype_${meta.vehicleSubType}`).emit('new-trip', tripData);
		} else if (meta.vehicleType) {
			io.of('/captain').to(`vehicle_${meta.vehicleType}`).emit('new-trip', tripData);
		} else {
			io.of('/captain').to('available_captains').emit('new-trip', tripData);
		}
		console.log('[socket] Broadcasted new transport to captains');

		// Emit nearby captain count + total notified captains to user's ride room
		const nearbyCaptains = await getNearbyCaptainCount(meta.pickup, meta.vehicleType, meta.vehicleSubType);
		const totalNotified = await getNotifiedCaptainCount(meta.pickup, meta.vehicleType, meta.vehicleSubType);
		io.to(`ride:${transportId}`).emit('ride:search-update', {
			tripId: transportId.toString(),
			nearbyCaptains,
			totalNotified,
			rejections: 0,
		});
	} else {
		console.error('[socket] IO not available for broadcasting');
	}

	// Send push notifications
	sendPushToCaptains(tripData);
}

async function notifyCaptainsNewPackers(packersId, meta) {
	console.log('[notify] New packers available:', packersId, meta);

	// Fix 9: Normalize trip data shape - always include both id and _id
	const tripData = {
		id: packersId.toString(),
		_id: packersId.toString(),
		...meta,
		type: 'packers',
		vehicleType: 'truck',
		// Fix 7: Pass pickup coords for geo-filtered push
		pickupLat: meta.pickup?.lat || null,
		pickupLng: meta.pickup?.lng || null,
	};

	const io = getIO();
	if (io) {
		// Issue #6: Removed emission to root-namespace "available-captains" room.
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		io.of('/captain').to('vehicle_truck').emit('new-trip', tripData);
		console.log('[socket] Broadcasted new packers move to captains');

		// Emit nearby captain count + total notified to user's ride room
		const nearbyCaptains = await getNearbyCaptainCount(meta.pickup, 'truck', null);
		const totalNotified = await getNotifiedCaptainCount(meta.pickup, 'truck', null);
		io.to(`ride:${packersId}`).emit('ride:search-update', {
			tripId: packersId.toString(),
			nearbyCaptains,
			totalNotified,
			rejections: 0,
		});
	}

	// Send push notifications
	sendPushToCaptains(tripData);
}

// Fix 8: findAndAssignNearbyCaptains - used by captainMatching.js
async function findAndAssignNearbyCaptains(tripRequest) {
	const {
		serviceType,
		pickup,
		vehicleType,
		vehicleSubType,
	} = tripRequest;

	let captains = [];

	// Phase 6: use Redis GEO discovery as primary path
	if (pickup && pickup.lat && pickup.lng && isGeoAvailable()) {
		const candidates = await findNearbyCaptains(pickup.lng, pickup.lat, {
			radiusKm: 10,
			limit: 10,
			vehicleType: vehicleType || undefined,
			vehicleSubType: vehicleSubType || undefined,
		});
		if (candidates.length > 0) {
			const verified = await verifyCandidates(candidates, {
				vehicleType: vehicleType || undefined,
				vehicleSubType: vehicleSubType || undefined,
			});
			captains = verified.map(v => v.captain);
		}
	}

	// Fallback: MongoDB $nearSphere
	if (captains.length === 0) {
		const query = {
			isActive: true,
			isApproved: true,
			vehicleType: vehicleType,
			activeTrips: 0,
		};
		if (vehicleSubType) {
			query.vehicleSubType = vehicleSubType;
		}
		if (pickup && pickup.lat && pickup.lng) {
			query.location = {
				$nearSphere: {
					$geometry: { type: 'Point', coordinates: [pickup.lng, pickup.lat] },
					$maxDistance: 10000
				}
			};
		}
		captains = await Captain.find(query).limit(10).lean();
	}

	if (captains.length === 0) {
		return null;
	}

	// Notify nearby captains via socket
	const io = getIO();
	const tripData = {
		id: tripRequest.tripId || null,
		_id: tripRequest.tripId || null,
		type: serviceType,
		pickup,
		vehicleType,
		vehicleSubType,
		fareEstimate: tripRequest.fareEstimate,
	};

	if (io) {
		for (const captain of captains) {
			io.of('/captain').to(`captain_${captain._id}`).emit('new-trip', tripData);
		}
	}

	// Send push notifications to nearby captains
	sendPushToCaptains({
		...tripData,
		pickupLat: pickup?.lat,
		pickupLng: pickup?.lng,
	});

	// Return the first (nearest) captain as the assigned one
	return captains[0];
}

// Fix 8: handleCaptainAcceptance - used by captainMatching.js
async function handleCaptainAcceptance(captainId, tripData) {
	try {
		const captain = await Captain.findById(captainId);
		if (!captain) {
			return { success: false, error: 'Captain not found' };
		}

		// Notify other captains that this trip is taken
		const io = getIO();
		if (io) {
			const tripId = tripData.tripId || tripData._id || tripData.id;
			io.of('/captain').to('available_captains').emit('trip:cancelled', {
				tripId,
				reason: 'accepted_by_other'
			});
		}

		return { success: true, captainId, tripData };
	} catch (error) {
		console.error('[notificationService] handleCaptainAcceptance error:', error.message);
		return { success: false, error: error.message };
	}
}

module.exports = {
	sendPushToCaptains,
	notifyCaptainsNewParcel,
	notifyCaptainsNewTransport,
	notifyCaptainsNewPackers,
	findAndAssignNearbyCaptains,
	handleCaptainAcceptance,
	getNearbyCaptainCount,
	getNotifiedCaptainCount
};
