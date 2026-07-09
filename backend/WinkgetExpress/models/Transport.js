const mongoose = require('mongoose');

const pointSchema = new mongoose.Schema(
	{
		// TODO: Convert to GeoJSON { type: 'Point', coordinates: [lng, lat] } for $nearSphere queries
		lat: { type: Number, required: true },
		lng: { type: Number, required: true },
		address: { type: String, required: true, trim: true },
	},
	{ _id: false }
);

const otpSchema = new mongoose.Schema(
	{
		code: { type: String },
		expiresAt: { type: Date },
		verified: { type: Boolean, default: false },
		attempts: { type: Number, default: 0 },
	},
	{ _id: false }
);

const transportSchema = new mongoose.Schema(
	{
		userRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		pickup: { type: pointSchema, required: true },
		destination: { type: pointSchema, required: true },
		vehicleType: { type: String, enum: ['cab', 'bike', 'truck'], required: true },
		vehicleSubType: { type: String, trim: true },
		fareEstimate: { type: Number, required: true },
		distanceKm: { type: Number, default: 0 },
		serviceName: { type: String, trim: true },
		captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain', default: null },
		rideAccepted: { type: Boolean, default: false },
		status: { type: String, enum: ['pending', 'accepted', 'reached_pickup', 'in_progress', 'completed', 'cancelled'], default: 'pending' },
		paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
		otp: { type: otpSchema, default: () => ({}) },
		completionOtp: { type: String },
		rejectedBy: [{ captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain' }, reason: String, at: { type: Date, default: Date.now } }],
		rejectionReason: { type: String },
		cancellationReason: { type: String },
		startedAt: { type: Date },
		completedAt: { type: Date },
		cancelledAt: { type: Date },
	},
	{ timestamps: { createdAt: true, updatedAt: true } }
);

transportSchema.index({ status: 1, captainRef: 1, createdAt: -1 });
transportSchema.index({ captainRef: 1, status: 1, createdAt: -1 });
transportSchema.index({ userRef: 1, createdAt: -1 });

module.exports = mongoose.model('Transport', transportSchema);

