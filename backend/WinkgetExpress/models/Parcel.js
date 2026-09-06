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

const packageSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        size: { type: String, required: true, trim: true },
        // Store weight as a human-readable string like "12kg" or "450g"
        weight: { type: String, required: true, trim: true },
        description: { type: String, trim: true },
        value: { type: Number, default: 0 },
        length: { type: Number, default: 0 },
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
    },
    { _id: false }
);

const otpSchema = new mongoose.Schema(
	{
		code: { type: String },
		dropCode: { type: String },
		expiresAt: { type: Date },
		verified: { type: Boolean, default: false },
		attempts: { type: Number, default: 0 },
	},
	{ _id: false }
);

const parcelSchema = new mongoose.Schema(
	{
		userRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		pickup: { type: pointSchema, required: true },
		delivery: { type: pointSchema, required: true },
		package: { type: packageSchema, required: true },
		receiverName: { type: String, required: true, trim: true },
		receiverContact: { type: String, required: true, trim: true },
		vehicleType: { type: String, default: 'bike' },
		vehicleSubType: { type: String, trim: true },
		typeOfDelivery: { type: String, enum: ['standard', 'express'], default: 'standard' },
		fareEstimate: { type: Number, required: true },
		serviceName: { type: String, trim: true },
		accepted: { type: Boolean, default: false },
		captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain', default: null },
		rejectedBy: [{ captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain' }, reason: String, at: { type: Date, default: Date.now } }],
		status: { type: String, enum: ['pending', 'accepted', 'reached_pickup', 'in_transit', 'reached_destination', 'delivered', 'cancelled'], default: 'pending' },
		cancellationReason: { type: String, trim: true },
		cancelledAt: { type: Date },
		otp: { type: otpSchema, default: () => ({}) },
	},
	{ timestamps: { createdAt: true, updatedAt: true } }
);

parcelSchema.index({ status: 1, captainRef: 1, createdAt: -1 });
parcelSchema.index({ captainRef: 1, status: 1, createdAt: -1 });
parcelSchema.index({ userRef: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema);


