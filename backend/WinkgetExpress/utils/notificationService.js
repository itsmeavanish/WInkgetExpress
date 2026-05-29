const { getIO } = require('./socket');

function notifyCaptainsNewParcel(parcelId, meta) {
	console.log('[notify] New parcel available:', parcelId, meta);
	
	const io = getIO();
	if (io) {
		const tripData = {
			id: parcelId,
			...meta,
			type: 'parcel'
		};

		// Root namespace broadcast (legacy/fallback)
		io.to('available-captains').emit('new-trip', tripData);
		
		// /captain namespace broadcast
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		if (meta.vehicleType) {
			io.of('/captain').to(`vehicle_${meta.vehicleType}`).emit('new-trip', tripData);
		}

		console.log('[socket] Broadcasted new parcel to captains');
	}
}

function notifyCaptainsNewTransport(transportId, meta) {
	console.log('[notify] New transport available:', transportId, meta);
	console.log('[notify] Transport vehicle type:', meta.vehicleType);
	
	const io = getIO();
	if (io) {
		const tripData = {
			id: transportId,
			...meta,
			type: 'transport'
		};
		
		// Root namespace broadcast (legacy/fallback)
		io.to('available-captains').emit('new-trip', tripData);
		if (meta.vehicleType) {
			io.to(`vehicle:${meta.vehicleType}`).emit('new-trip', tripData);
		}

		// /captain namespace broadcast
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		if (meta.vehicleType) {
			io.of('/captain').to(`vehicle_${meta.vehicleType}`).emit('new-trip', tripData);
		}
		
		console.log('[socket] Broadcasted new transport to captains');
	} else {
		console.error('[socket] IO not available for broadcasting');
	}
}

function notifyCaptainsNewPackers(packersId, meta) {
	console.log('[notify] New packers available:', packersId, meta);
	
	const io = getIO();
	if (io) {
		const tripData = {
			id: packersId,
			...meta,
			type: 'packers',
			vehicleType: 'truck' // packers requires a truck
		};

		// Root namespace broadcast (legacy/fallback)
		io.to('available-captains').emit('new-trip', tripData);
		
		// /captain namespace broadcast
		io.of('/captain').to('available_captains').emit('new-trip', tripData);
		io.of('/captain').to('vehicle_truck').emit('new-trip', tripData);

		console.log('[socket] Broadcasted new packers move to captains');
	}
}

module.exports = {
	notifyCaptainsNewParcel,
	notifyCaptainsNewTransport,
	notifyCaptainsNewPackers
};
