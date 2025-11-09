const { Trip } = require('../models/Trip.model');

/* ------------------------------
   🕒 DATE HELPERS (Local-Aware)
--------------------------------*/
const getLocalStart = (fn) => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return fn(local);
};

const startOfToday = () =>
  getLocalStart((d) => {
    d.setHours(0, 0, 0, 0);
    return d;
  });

const startOfWeek = () =>
  getLocalStart((d) => {
    const day = d.getDay(); // Sunday = 0
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
  });

const startOfMonth = () =>
  getLocalStart((d) => {
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });

/* ------------------------------
   💰 RANGE COMPUTATION HELPER
--------------------------------*/
async function computeRange(captainId, fromDate) {
  const match = {
    captainId,
    status: 'completed',
    paymentStatus: 'success',
    createdAt: { $gte: fromDate },
  };

  const trips = await Trip.find(match).select('fare createdAt');
  const totalEarnings = trips.reduce((sum, t) => sum + (t.fare || 0), 0); // 100% base

  // If captain gets 70%
  const netEarnings = totalEarnings * 0.7;

  return {
    tripsCompleted: trips.length,
    earnings: netEarnings,
  };
}

/* ------------------------------
   📊 GET STATS (Dashboard API)
--------------------------------*/

exports.getStats = async (req, res) => {
  try {
    const captainId = req?.captain?._id || req.params.captainId;
    if (!captainId) {
      return res.status(400).json({ success: false, message: 'Captain ID is required' });
    }

    // --- Set local start of today ---
    const now = new Date();
    const startOfToday = new Date(now.setHours(0, 0, 0, 0));

    // --- Fetch only today’s completed + paid trips ---
    const trips = await Trip.find({
      captainId,
      status: 'completed',
      paymentStatus: 'success',
      createdAt: { $gte: startOfToday },
    }).select('fare createdAt');

    // --- Calculate today’s earnings ---
    const todayEarnings = trips.reduce((sum, trip) => sum + (trip.fare || 0) * 0.7, 0);
    const todayTrips = trips.length;

    // --- Optional: rating & activeTrips (dummy / fetched elsewhere) ---
    const rating = req?.captain?.rating || 0;
    const activeTrips = req?.captain?.activeTrips || 0;

    res.status(200).json({
      success: true,
      data: {
        todayEarnings: Number(todayEarnings.toFixed(2)),
        todayTrips,
        rating,
        activeTrips,
      },
    });
  } catch (error) {
    console.error('❌ getStats (today earnings) error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      data: {
        todayEarnings: 0,
        todayTrips: 0,
        rating: req?.captain?.rating || 0,
      },
    });
  }
};
/* ------------------------------
   💵 GET EARNINGS (Detailed View)
--------------------------------*/
exports.getEarnings = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const [today, week, month, allTrips] = await Promise.all([
      computeRange(captainId, startOfToday()),
      computeRange(captainId, startOfWeek()),
      computeRange(captainId, startOfMonth()),
      Trip.find({ captainId, status: 'completed', paymentStatus: 'success' }).select('fare'),
    ]);

    const totalEarnings = allTrips.reduce((sum, t) => sum + (t.fare || 0), 0) * 0.7;

    res.status(200).json({
      success: true,
      data: {
        today: today.earnings,
        week: week.earnings,
        month: month.earnings,
        total: totalEarnings,
      },
    });
  } catch (e) {
    console.error('❌ getEarnings error:', e);
    res.status(500).json({
      success: false,
      data: { today: 0, week: 0, month: 0, total: 0 },
    });
  }
};

/* ------------------------------
   🧾 GET TRANSACTIONS (History)
--------------------------------*/
exports.getTransactions = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const trips = await Trip.find({
      captainId,
      status: { $in: ['completed', 'delivered'] },
      paymentStatus: 'success',
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('_id fare createdAt');

    const txns = trips.map((t) => ({
      tripId: String(t._id).slice(-6),
      amount: Math.round((t.fare || 0) * 0.7),
      date: t.createdAt,
    }));

    res.status(200).json({ success: true, data: txns });
  } catch (e) {
    console.error('❌ getTransactions error:', e);
    res.status(500).json({ success: false, data: [] });
  }
};

/* ------------------------------
   👛 GET WALLET BALANCE
--------------------------------*/
exports.getWalletBalance = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const trips = await Trip.find({
      captainId,
      status: 'completed',
      paymentStatus: 'success',
    }).select('fare');

    const totalBalance = trips.reduce((sum, t) => sum + (t.fare || 0), 0) * 0.7;

    res.status(200).json({
      success: true,
      data: {
        balance: totalBalance,
        transfersLeft: 3,
      },
    });
  } catch (e) {
    console.error('❌ getWalletBalance error:', e);
    res.status(500).json({
      success: false,
      data: { balance: 0, transfersLeft: 3 },
    });
  }
};
