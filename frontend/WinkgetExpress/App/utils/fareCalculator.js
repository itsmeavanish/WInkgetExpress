export function haversineKm(a, b) {
	const toRad = (d) => (d * Math.PI) / 180;
	const R = 6371;
	const dLat = toRad(b.lat - a.lat);
	const dLon = toRad(b.lng - a.lng);
	const lat1 = toRad(a.lat);
	const lat2 = toRad(b.lat);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
	const straightLine = 2 * R * Math.asin(Math.sqrt(h));
	return straightLine * 1.4; // 1.4 multiplier for approximate road distance (Rapido-like)
}

export function estimateFareKm(distanceKm, vehicleType = 'bike', typeOfDelivery = 'standard') {
	const base = vehicleType === 'truck' ? 50 : vehicleType === 'cab' ? 30 : 20;
	const perKm = vehicleType === 'truck' ? 20 : vehicleType === 'cab' ? 12 : 8;
	
	let fare = base + distanceKm * perKm;
	
	// Add express delivery surcharge (50% extra for express delivery)
	if (typeOfDelivery === 'express') {
		fare = fare * 1.5;
	}
	
	return Math.round(fare * 100) / 100;
}


