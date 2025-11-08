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
    const captainId = req.captain._id;

    // Import models
    const Parcel = require('../models/Parcel');
    const Transport = require('../models/Transport');
    const PackersMove = require('../models/PackersMove');

    // Fetch all trips related to this captain
    const [parcels, transports, packers] = await Promise.all([
      Parcel.find({ captainRef: captainId }).lean(),
      Transport.find({ captainRef: captainId }).lean(),
      PackersMove.find({ captainRef: captainId }).lean(),
    ]);

    // Combine all trips into one array
    const allTrips = [
      ...parcels.map(t => ({ ...t, type: 'parcel' })),
      ...transports.map(t => ({ ...t, type: 'transport' })),
      ...packers.map(t => ({ ...t, type: 'packers' })),
    ];

    res.json({
      success: true,
      total: allTrips.length,
      trips: allTrips,
    });
  } catch (error) {
    console.error('[ERROR] getAllTrips:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});
router.get('/wallet/balance', async (req, res) => {
  try {
    const captainId = req.captain._id;

    // Example: sum all delivered trips’ earnings (70% of fareEstimate)
    const Parcel = require('../models/Parcel');
    const completedTrips = await Parcel.find({ 
      captainRef: captainId, 
      status: 'delivered' 
    });

    const totalEarnings = completedTrips.reduce(
      (sum, trip) => sum + (Number(trip.fareEstimate) || 0) * 0.7,
      0
    );

    // Temporary data — you can later make a CaptainWallet model
    res.json({
      success: true,
      data: {
        balance: totalEarnings.toFixed(2),
        transfersLeft: 3,
      },
    });
  } catch (err) {
    console.error('[Wallet Balance Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});


module.exports = router;

