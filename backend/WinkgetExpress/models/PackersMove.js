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

const itemsSchema = new mongoose.Schema(
  {
    // key: itemId, value: quantity
  },
  { _id: false, strict: false }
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

const packersMoveSchema = new mongoose.Schema(
  {
    userRef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pickup: { type: pointSchema, required: true },
    delivery: { type: pointSchema, required: true },
    receiverName: { type: String, required: true, trim: true },
    receiverContact: { type: String, required: true, trim: true },
    receiverAddress: { type: String, trim: true },
    additionalNotes: { type: String, trim: true },
    selectedItems: { type: itemsSchema, default: () => ({}) },
    fareEstimate: { type: Number, required: true },
    distanceKm: { type: Number, default: 0 },
    serviceType: { type: String, default: 'Packers & Movers' },
    serviceName: { type: String, trim: true },
    status: { type: String, enum: ['pending', 'accepted', 'reached_pickup', 'in_transit', 'reached_destination', 'delivered', 'cancelled'], default: 'pending' },
    cancellationReason: { type: String, trim: true },
    cancelledAt: { type: Date },
    accepted: { type: Boolean, default: false },
    captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain', default: null },
    rejectedBy: [{ captainRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Captain' }, reason: String, at: { type: Date, default: Date.now } }],
    otp: { type: otpSchema, default: () => ({}) },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

packersMoveSchema.index({ status: 1, captainRef: 1, createdAt: -1 });
packersMoveSchema.index({ captainRef: 1, status: 1, createdAt: -1 });
packersMoveSchema.index({ userRef: 1, createdAt: -1 });

module.exports = mongoose.model('PackersMove', packersMoveSchema);


