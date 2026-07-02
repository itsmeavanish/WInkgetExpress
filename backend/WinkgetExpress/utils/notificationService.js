const { getIO } = require('./socket');
const { Captain } = require('../models/Captain.model');
const axios = require('axios');

async function sendPushToCaptains(tripData) {
	try {
		const filter = { expoPushToken: { $ne: null } };
		if (tripData.vehicleSubType) {
			filter.vehicleSubType = tripData.vehicleSubType;
		} else if (tripData.vehicleType) {
			filter.vehicleType = tripData.vehicleType;
		}
		
		const captains = await Captain.find(filter);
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

function notifyCaptainsNewParcel(parcelId, meta) {
	console.log('[notify] New parcel available:', parcelId, meta);
	
	const tripData = {
		id: parcelId,
		...meta,
		type: 'parcel'
	};

	const io = getIO();
	if (io) {
		io.to('available-captains').emit('new-trip', tripData);
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		if (meta.vehicleType) {
			io.of('/captain').to(`vehicle_${meta.vehicleType}`).emit('new-trip', tripData);
		}
		console.log('[socket] Broadcasted new parcel to captains');
	}
	
	// Send push notifications
	sendPushToCaptains(tripData);
}

function notifyCaptainsNewTransport(transportId, meta) {
	console.log('[notify] New transport available:', transportId, meta);
	console.log('[notify] Transport vehicle type:', meta.vehicleType);
	
	const tripData = {
		id: transportId,
		...meta,
		type: 'transport'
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
	} else {
		console.error('[socket] IO not available for broadcasting');
	}

	// Send push notifications
	sendPushToCaptains(tripData);
}

function notifyCaptainsNewPackers(packersId, meta) {
	console.log('[notify] New packers available:', packersId, meta);
	
	const tripData = {
		id: packersId,
		...meta,
		type: 'packers',
		vehicleType: 'truck'
	};

	const io = getIO();
	if (io) {
		io.to('available-captains').emit('new-trip', tripData);
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		io.of('/captain').to('vehicle_truck').emit('new-trip', tripData);
		console.log('[socket] Broadcasted new packers move to captains');
	}

	// Send push notifications
	sendPushToCaptains(tripData);
}

module.exports = {
	notifyCaptainsNewParcel,
	notifyCaptainsNewTransport,
	notifyCaptainsNewPackers
};
