const express = require('express');
const { protectCaptain } = require('../middleware/auth.middleware');
const {
  listNearbyTrips,
  acceptTrip,
  reachedPickup,
  verifyTripOtp,
  reachedDestination,
  resendOtp
} = require('../controllers/captain.trip.controller');

const {Trip}=require('../models/Trip.model');
const router = express.Router();

// Apply authentication middleware to all routes
router.use(protectCaptain);

// GET /api/v1/captain/trips/nearby-trips
router.get('/nearby-trips', listNearbyTrips);

// POST /api/v1/captain/trips/:type/:id/accept
router.post('/:type/:id/accept', acceptTrip);

// POST /api/v1/captain/trips/:type/:id/reached-pickup
router.post('/:type/:id/reached-pickup', reachedPickup);

// POST /api/v1/captain/trips/:type/:id/verify-otp
router.post('/:type/:id/verify-otp', verifyTripOtp);

// POST /api/v1/captain/trips/:type/:id/reached-destination
router.post('/:type/:id/reached-destination', reachedDestination);

// POST /api/v1/captain/trips/:type/:id/resend-otp
router.post('/:type/:id/resend-otp', resendOtp);

// 🧩 Get all trips of the logged-in captain

router.get('/all-trips', async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) return res.status(400).json({ success: false, message: 'Captain ID missing' });

    // Query params for pagination & filters
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50); // safe defaults
    const skip = (page - 1) * limit;

    const statusFilter = req.query.status ? { status: req.query.status } : {};
    const typeFilter = req.query.type ? { type: req.query.type } : {};
    const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
    const endDate = req.query.endDate ? new Date(req.query.endDate) : null;

    // Build date filter
    const dateFilter = {};
    if (startDate) dateFilter.$gte = startDate;
    if (endDate) {
      // include end of day
      endDate.setHours(23, 59, 59, 999);
      dateFilter.$lte = endDate;
    }

    // Dynamic filters to apply to each model query (only fields that exist)
    const parcelQuery = {
      captainRef: captainId,
      ...(statusFilter.status ? { status: statusFilter.status } : {}),
      ...(typeFilter.type ? { type: typeFilter.type } : {}),
      ...(startDate || endDate ? { createdAt: dateFilter } : {}),
    };

    const transportQuery = {
      captainRef: captainId,
      ...(statusFilter.status ? { status: statusFilter.status } : {}),
      ...(typeFilter.type ? { type: typeFilter.type } : {}),
      ...(startDate || endDate ? { createdAt: dateFilter } : {}),
    };

    const packersQuery = {
      captainRef: captainId,
      ...(statusFilter.status ? { status: statusFilter.status } : {}),
      ...(typeFilter.type ? { type: typeFilter.type } : {}),
      ...(startDate || endDate ? { createdAt: dateFilter } : {}),
    };

    // Import models (lazy require so file can be tested)
    const Parcel = require('../models/Parcel');
    const Transport = require('../models/Transport');
    const PackersMove = require('../models/PackersMove');

    // Fetch in parallel (only common projection to reduce payload)
    const [parcels, transports, packers] = await Promise.all([
      Parcel.find(parcelQuery).select('createdAt pickup delivery fare fareEstimate status paymentStatus vehicleType receiverName receiverContact').lean(),
      Transport.find(transportQuery).select('createdAt pickup delivery fare fareEstimate status paymentStatus vehicleType receiverName receiverContact').lean(),
      PackersMove.find(packersQuery).select('createdAt pickup delivery fare fareEstimate status paymentStatus vehicleType receiverName receiverContact').lean(),
    ]);

    // Normalizer: map each doc to unified trip shape
    const normalize = (doc, source) => {
      return {
        _id: String(doc._id || doc.id || ''),
        sourceModel: source, // parcel | transport | packers
        createdAt: doc.createdAt || null,
        type: doc.type || source || 'unknown',
        status: doc.status || null,
        paymentStatus: doc.paymentStatus || null,
        fare: typeof doc.fare !== 'undefined' ? Number(doc.fare) : (typeof doc.fareEstimate !== 'undefined' ? Number(doc.fareEstimate) : 0),
        fareEstimate: Number(doc.fareEstimate || 0),
        pickup: doc.pickup || null,
        delivery: doc.delivery || null,
        vehicleType: doc.vehicleType || null,
        receiverName: doc.receiverName || doc.receiver?.name || null,
        receiverContact: doc.receiverContact || doc.receiver?.phone || null,
        raw: doc, // include raw doc if you want to inspect original fields (optional)
      };
    };

    let merged = [
      ...parcels.map((p) => normalize(p, 'parcel')),
      ...transports.map((t) => normalize(t, 'transport')),
      ...packers.map((p) => normalize(p, 'packers')),
    ];

    // Sort by createdAt desc (newest first) — fallback to _id if createdAt missing
    merged = merged.sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });

    // Total count before pagination
    const total = merged.length;

    // Apply pagination in-memory (since we pulled all; if you expect huge results, do DB-level pagination per model instead)
    const paginated = merged.slice(skip, skip + limit);

    return res.json({
      success: true,
      total,
      page,
      limit,
      trips: paginated,
    });
  } catch (error) {
    console.error('[ERROR] getAllTrips:', error);
    return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
  }
});
router.get('/wallet/balance', async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ success: false, message: 'Captain ID missing' });
    }

    // ✅ Fetch all successfully paid completed/delivered trips for this captain
    const completedTrips = await Trip.find({
      captainId,
      status: { $in: ['completed', 'delivered'] },
      paymentStatus: 'success',
    }).select('fare');

    // ✅ Calculate captain’s earnings (70% share)
    const totalEarnings = completedTrips.reduce(
      (sum, trip) => sum + (Number(trip.fare) || 0) * 0.7,
      0
    );

    res.json({
      success: true,
      data: {
        balance: Number(totalEarnings.toFixed(2)),
        transfersLeft: 3, // Temporary static field
      },
    });
  } catch (err) {
    console.error('[Wallet Balance Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});


module.exports = router;

