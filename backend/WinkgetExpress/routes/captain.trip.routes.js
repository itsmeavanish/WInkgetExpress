const express = require('express');
const { protectCaptain } = require('../middleware/auth.middleware');
const {
  listNearbyTrips,
  acceptTrip,
  reachedPickup,
  verifyTripOtp,
  reachedDestination,
  verifyDropOtp,
  resendOtp,
  skipTrip
} = require('../controllers/captain.trip.controller');
const { getWalletBalance } = require('../controllers/captain.dashboard.controller');
const chatController = require('../controllers/chat.controller');

const {Trip}=require('../models/Trip.model');
const router = express.Router();

// Apply authentication middleware to all routes
router.use(protectCaptain);

// GET /api/v1/captain/trips/nearby-trips
router.get('/nearby-trips', listNearbyTrips);

// Chat (ride-scoped user <-> captain)
// GET  /api/v1/captain/trips/chat/:id   -> history
// POST /api/v1/captain/trips/chat/:id   -> captain sends
router.get('/chat/:id', chatController.getHistory);
router.post('/chat/:id', chatController.captainSendMessage);

// GET /api/v1/captain/trips/active-trip  (trip persistence on app relaunch)
router.get('/active-trip', async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) return res.status(400).json({ success: false, message: 'Captain ID missing' });

    const Parcel = require('../models/Parcel');
    const Transport = require('../models/Transport');
    const PackersMove = require('../models/PackersMove');

    const activeStatuses = ['accepted', 'reached_pickup', 'in_progress', 'in_transit', 'reached_destination'];

    const [transport, parcel, packers] = await Promise.all([
      Transport.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).populate('userRef', 'name phone').lean(),
      Parcel.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).populate('userRef', 'name phone').lean(),
      PackersMove.findOne({ captainRef: captainId, status: { $in: activeStatuses } }).populate('userRef', 'name phone').lean(),
    ]);

    const candidates = [
      transport && { doc: transport, type: 'transport' },
      parcel && { doc: parcel, type: 'parcel' },
      packers && { doc: packers, type: 'packers' },
    ].filter(Boolean);

    if (candidates.length === 0) {
      return res.json({ success: true, activeTrip: null });
    }

    const { doc, type } = candidates[0];

    const normPoint = (p) => {
      if (!p) return null;
      const lat = p.lat != null ? p.lat : (p.coords ? p.coords.lat : (Array.isArray(p.coordinates) ? p.coordinates[1] : null));
      const lng = p.lng != null ? p.lng : (p.coords ? p.coords.lng : (Array.isArray(p.coordinates) ? p.coordinates[0] : null));
      return { address: p.address || '', lat, lng };
    };

    const normalized = {
      id: String(doc._id),
      _id: String(doc._id),
      type,
      sourceModel: type,
      serviceType: doc.serviceType || doc.type || type,
      status: doc.status,
      fareEstimate: Number(doc.fareEstimate || doc.fare || 0),
      fare: Number(doc.fare || doc.fareEstimate || 0),
      distanceKm: doc.distanceKm || null,
      pickup: normPoint(doc.pickup),
      delivery: normPoint(doc.destination || doc.delivery),
      vehicleType: doc.vehicleType || null,
      userName: doc.userRef?.name || null,
      userPhone: doc.userRef?.phone || null,
      requiresDropOtp: false,
      createdAt: doc.createdAt || null,
    };

    return res.json({ success: true, activeTrip: normalized });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
  }
});

// GET /api/v1/captain/trips/details/:id
router.get('/details/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Import models (lazy require so file can be tested)
    const Parcel = require('../models/Parcel');
    const Transport = require('../models/Transport');
    const PackersMove = require('../models/PackersMove');

    let tripDoc = null;
    let type = '';

    // Check in Parcel (populate userRef for contact info)
    tripDoc = await Parcel.findById(id).populate('userRef', 'name phone').lean();
    if (tripDoc) {
      type = 'parcel';
    } else {
      // Check in Transport
      tripDoc = await Transport.findById(id).populate('userRef', 'name phone').lean();
      if (tripDoc) {
        type = 'transport';
      } else {
        // Check in PackersMove
        tripDoc = await PackersMove.findById(id).populate('userRef', 'name phone').lean();
        if (tripDoc) {
          type = 'packers';
        }
      }
    }

    if (!tripDoc) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    // Normalizer: map each doc to unified trip shape matching frontend expected keys
    const normalized = {
      _id: String(tripDoc._id || tripDoc.id || ''),
      sourceModel: type,
      createdAt: tripDoc.createdAt || null,
      type: tripDoc.type || type,
      serviceType: type === 'parcel' ? (tripDoc.vehicleType === 'truck' ? 'all_india_parcel' : 'local_parcel') :
                   type === 'packers' ? 'packers_movers' :
                   type === 'transport' ? (tripDoc.vehicleType === 'bike' ? 'bike_ride' : tripDoc.vehicleType === 'cab' ? 'cab_booking' : 'intra_truck') : 'unknown',
      status: tripDoc.status || null,
      paymentStatus: tripDoc.paymentStatus || null,
      fare: typeof tripDoc.fare !== 'undefined' ? Number(tripDoc.fare) : (typeof tripDoc.fareEstimate !== 'undefined' ? Number(tripDoc.fareEstimate) : 0),
      fareEstimate: Number(tripDoc.fareEstimate || 0),
      pickup: tripDoc.pickup ? {
        coords: tripDoc.pickup.coords || { lat: tripDoc.pickup.lat, lng: tripDoc.pickup.lng },
        address: tripDoc.pickup.address || ''
      } : null,
      drop: (tripDoc.destination || tripDoc.delivery) ? {
        coords: (tripDoc.destination?.coords || tripDoc.delivery?.coords) || { lat: (tripDoc.destination?.lat || tripDoc.delivery?.lat || 0), lng: (tripDoc.destination?.lng || tripDoc.delivery?.lng || 0) },
        address: tripDoc.destination?.address || tripDoc.delivery?.address || ''
      } : null,
      vehicleType: tripDoc.vehicleType || null,
      receiverName: tripDoc.receiverName || tripDoc.receiver?.name || null,
      receiverContact: tripDoc.receiverContact || tripDoc.receiver?.phone || null,
      userName: tripDoc.userRef?.name || null,
      userPhone: tripDoc.userRef?.phone || null,
      raw: tripDoc
    };

    return res.json({
      success: true,
      trip: normalized
    });
  } catch (error) {
    // console.error('[ERROR] getTripDetails:', error);
    return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
  }
});

// POST /api/v1/captain/trips/:type/:id/accept
router.post('/:type/:id/accept', acceptTrip);

// POST /api/v1/captain/trips/:type/:id/reached-pickup
router.post('/:type/:id/reached-pickup', reachedPickup);

// POST /api/v1/captain/trips/:type/:id/verify-otp
router.post('/:type/:id/verify-otp', verifyTripOtp);

// POST /api/v1/captain/trips/:type/:id/reached-destination
router.post('/:type/:id/reached-destination', reachedDestination);

// POST /api/v1/captain/trips/:type/:id/verify-drop-otp
router.post('/:type/:id/verify-drop-otp', verifyDropOtp);

// POST /api/v1/captain/trips/:type/:id/resend-otp
router.post('/:type/:id/resend-otp', resendOtp);

// POST /api/v1/captain/trips/:type/:id/skip
router.post('/:type/:id/skip', skipTrip);

// 🧩 Get all trips of the logged-in captain

router.get('/all-trips', async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) return res.status(400).json({ success: false, message: 'Captain ID missing' });

    // Query params for pagination & filters
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(1000, parseInt(req.query.limit, 10) || 50); // safe defaults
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

    // Fetch in parallel with database-level sorting, skip, limit, and lean for performance
    const projection = 'createdAt pickup delivery fare fareEstimate status paymentStatus vehicleType receiverName receiverContact';
    const [parcels, transports, packers] = await Promise.all([
      Parcel.find(parcelQuery).select(projection).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Transport.find(transportQuery).select(projection).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      PackersMove.find(packersQuery).select(projection).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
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

    // Sort merged results by createdAt desc (newest first) and take top `limit`
    // DB-level skip/limit already applied per collection for performance
    merged = merged.sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    }).slice(0, limit);

    return res.json({
      success: true,
      total: merged.length,
      page,
      limit,
      trips: merged,
    });
  } catch (error) {
    // console.error('[ERROR] getAllTrips:', error);
    return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
  }
});
router.get('/wallet/balance', getWalletBalance);


module.exports = router;

