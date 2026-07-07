const mongoose = require('mongoose');
const { Schema } = mongoose;

const captainSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    default: null,
    sparse: true, // Allow null values but ensure uniqueness when present
  },
  licenseNumber: {
    type: String,
    default: null,
    sparse: true, // Allow null values but ensure uniqueness when present
  },
  vehicleNumber: {
    type: String,
    default: null,
    sparse: true, // Allow null values but ensure uniqueness when present
  },
  phone: {
    type: String,
    unique: true,
    required: true,
    validate: {
      validator: function (v) {
        return /^\d{10}$/.test(v);
      },
      message: 'Phone must be exactly 10 digits',
    },
  },
  city: {
    type: String,
    trim: true,
    default: null,
  },
  passwordHash: {
    type: String,
  },
  password: {
    type: String,
    select: false,
  },
  vehicleType: {
    type: String,
    enum: ['bike', 'truck', 'cab'],
    required: true,
  },
  vehicleSubType: {
    type: String,
    enum: [
      'Bike Standard',
      // Cab types matching ServiceFlowDrawer
      'Mini Cab',
      'Sedan',
      'SUV',
      'Premium',
      // Truck types matching ServiceFlowDrawer
      'E Loader',
      'Tempo Loader',
      'Tata Ace',
      'Bolero Pickup'
    ],
    trim: true,
  },
  servicesOffered: [{
    type: String,
    enum: [
      'Local Parcel',
      'Truck Booking', 
      'All India Parcel',
      'Cab Booking',
      'Bike Ride',
      'Packers Movers'
    ],
  }],
  isActive: {
    type: Boolean,
    default: false,
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: [0, 0],
    },
  },
  socketId: {
    type: String,
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  totalTrips: {
    type: Number,
    default: 0,
  },
  // Deprecated: Use dashboard controller's computed values instead
  todayEarnings: {
    type: Number,
    default: 0,
  },
  // Deprecated: Use dashboard controller's computed values instead
  todayTrips: {
    type: Number,
    default: 0,
  },
  activeTrips: {
    type: Number,
    default: 0,
  },
  isApproved: {
    type: Boolean,
    default: false,
  },
  // Document URLs
  drivingLicenseUrl: { type: String, default: null },
  aadharCardUrl: { type: String, default: null },
  vehicleRegistrationUrl: { type: String, default: null },
  insuranceUrl: { type: String, default: null },
  driverVehiclePhotoUrl: { type: String, default: null },
  expoPushToken: {
    type: String,
    default: null,
  },
  otpHash: { type: String, default: null },
  otpExpiry: { type: Date, default: null },
}, {
  timestamps: true,
});

// Create 2dsphere index for geospatial queries
captainSchema.index({ location: '2dsphere' });

const Captain = mongoose.model('Captain', captainSchema, 'agents');

module.exports = { Captain };

