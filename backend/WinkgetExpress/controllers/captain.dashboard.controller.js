const { Trip } = require('../models/Trip.model');
const { getStatsCache, setStatsCache, getWalletCache, setWalletCache } = require('../utils/redis');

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
   💰 AGGREGATION HELPER
   Uses MongoDB aggregation pipeline instead of
   pulling all docs into Node memory (fixes OOM).
--------------------------------*/
async function computeRangeAgg(captainId, fromDate) {
  const result = await Trip.aggregate([
    {
      $match: {
        captainId,
        status: { $in: ['completed', 'delivered'] },
        paymentStatus: 'success',
        createdAt: { $gte: fromDate },
      },
    },
    {
      $group: {
        _id: null,
        totalFare: { $sum: { $ifNull: ['$fare', 0] } },
        count: { $sum: 1 },
      },
    },
  ]);

  const row = result[0] || { totalFare: 0, count: 0 };
  return {
    tripsCompleted: row.count,
    earnings: Number((row.totalFare * 0.7).toFixed(2)),
  };
}

/* ------------------------------
   📊 GET STATS (Dashboard API)
   Single aggregation → one DB round-trip
--------------------------------*/
exports.getStats = async (req, res) => {
  try {
    const captainId = req?.captain?._id || req.params.captainId;
    if (!captainId) {
      return res.status(400).json({ success: false, message: 'Captain ID is required' });
    }

    const captainIdStr = String(captainId);

    // Try Redis cache first
    const cached = await getStatsCache(captainIdStr);
    if (cached) {
      return res.status(200).json({ success: true, data: cached });
    }

    const todayStart = startOfToday();

    // One aggregation instead of Trip.find() + JS reduce
    const result = await Trip.aggregate([
      {
        $match: {
          captainId,
          status: { $in: ['completed', 'delivered'] },
          paymentStatus: 'success',
          createdAt: { $gte: todayStart },
        },
      },
      {
        $group: {
          _id: null,
          totalFare: { $sum: { $ifNull: ['$fare', 0] } },
          count: { $sum: 1 },
        },
      },
    ]);

    const row = result[0] || { totalFare: 0, count: 0 };
    const todayEarnings = Number((row.totalFare * 0.7).toFixed(2));
    const todayTrips = row.count;

    const rating = req?.captain?.rating || 0;
    const activeTrips = req?.captain?.activeTrips || 0;

    const statsData = {
      todayEarnings,
      todayTrips,
      rating,
      activeTrips,
    };

    // Cache for 5 minutes
    await setStatsCache(captainIdStr, statsData);

    res.status(200).json({
      success: true,
      data: statsData,
    });
  } catch (error) {
    console.error('❌ getStats error:', error.message);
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
   4 aggregations in parallel
--------------------------------*/
exports.getEarnings = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const [today, week, month, allTime] = await Promise.all([
      computeRangeAgg(captainId, startOfToday()),
      computeRangeAgg(captainId, startOfWeek()),
      computeRangeAgg(captainId, startOfMonth()),
      computeRangeAgg(captainId, new Date(0)), // epoch = all time
    ]);

    res.status(200).json({
      success: true,
      data: {
        today: today.earnings,
        week: week.earnings,
        month: month.earnings,
        total: allTime.earnings,
      },
    });
  } catch (e) {
    console.error('❌ getEarnings error:', e.message);
    res.status(500).json({
      success: false,
      data: { today: 0, week: 0, month: 0, total: 0 },
    });
  }
};

/* ------------------------------
   🧾 GET TRANSACTIONS (History)
   .lean() for faster serialisation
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
      .select('_id fare createdAt')
      .lean();

    const txns = trips.map((t) => ({
      tripId: String(t._id).slice(-6),
      amount: Math.round((t.fare || 0) * 0.7),
      date: t.createdAt,
    }));

    res.status(200).json({ success: true, data: txns });
  } catch (e) {
    console.error('❌ getTransactions error:', e.message);
    res.status(500).json({ success: false, data: [] });
  }
};

/* ------------------------------
   👛 GET WALLET BALANCE
   Aggregation instead of fetching all docs
--------------------------------*/
exports.getWalletBalance = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const captainIdStr = String(captainId);

    // Try Redis cache first
    const cached = await getWalletCache(captainIdStr);
    if (cached) {
      return res.status(200).json({ success: true, data: cached });
    }

    const result = await Trip.aggregate([
      {
        $match: {
          captainId,
          status: { $in: ['completed', 'delivered'] },
          paymentStatus: 'success',
        },
      },
      {
        $group: {
          _id: null,
          totalFare: { $sum: { $ifNull: ['$fare', 0] } },
        },
      },
    ]);

    const totalBalance = Number(((result[0]?.totalFare || 0) * 0.7).toFixed(2));

    const walletData = {
      balance: totalBalance,
      transfersLeft: 3,
    };

    // Cache for 5 minutes
    await setWalletCache(captainIdStr, walletData);

    res.status(200).json({
      success: true,
      data: walletData,
    });
  } catch (e) {
    console.error('❌ getWalletBalance error:', e.message);
    res.status(500).json({
      success: false,
      data: { balance: 0, transfersLeft: 3 },
    });
  }
};
