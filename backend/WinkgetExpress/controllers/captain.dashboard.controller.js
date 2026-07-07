const Parcel = require('../models/Parcel');
const Transport = require('../models/Transport');
const PackersMove = require('../models/PackersMove');
const { getStatsCache, setStatsCache, getWalletCache, setWalletCache } = require('../utils/redis');

const COMPLETED_STATUSES = ['completed', 'delivered'];

/**
 * Fetch all completed trips for a captain using .find() (auto-casts ObjectId).
 * Optionally filter by date. Returns { earnings, tripsCompleted }.
 */
async function computeEarnings(captainId, fromDate) {
  const query = {
    captainRef: captainId,
    status: { $in: COMPLETED_STATUSES },
  };

  // Only add date filter if it's a real date (not epoch 0 / all-time)
  if (fromDate && fromDate.getTime() > 0) {
    query.$or = [
      { createdAt: { $gte: fromDate } },
      { updatedAt: { $gte: fromDate } },
    ];
  }

  const [parcels, transports, packers] = await Promise.all([
    Parcel.find(query).select('fareEstimate createdAt').lean(),
    Transport.find(query).select('fareEstimate createdAt').lean(),
    PackersMove.find(query).select('fareEstimate createdAt').lean(),
  ]);

  const all = [...parcels, ...transports, ...packers];
  let totalFare = 0;
  for (const doc of all) {
    totalFare += Number(doc.fareEstimate) || 0;
  }

  return {
    earnings: Number((totalFare * 0.7).toFixed(2)),
    tripsCompleted: all.length,
  };
}

exports.getStats = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ success: false, message: 'Captain ID is required' });
    }

    const captainIdStr = String(captainId);

    // Check cache but don't rely on it if todayEarnings is 0 (might be legitimately 0 trips today)
    const cached = await getStatsCache(captainIdStr);
    if (cached) {
      // Return cached data regardless of value (0 is valid)
      return res.status(200).json({ success: true, data: cached });
    }

    // Use UTC for consistent date calculations across servers
    const now = new Date();
    const startOfToday = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0, 0, 0, 0
    ));

    const todayData = await computeEarnings(captainId, startOfToday);

    const rating = req?.captain?.rating || 0;
    const activeTrips = req?.captain?.activeTrips || 0;

    const statsData = {
      todayEarnings: todayData.earnings,
      todayTrips: todayData.tripsCompleted,
      rating,
      activeTrips,
    };

    await setStatsCache(captainIdStr, statsData);

    res.status(200).json({ success: true, data: statsData });
  } catch (error) {
    console.error('getStats error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      // Don't include data field on errors — frontend should check success flag
    });
  }
};

exports.getEarnings = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const now = new Date();

    // Use UTC for consistent date calculations
    const startOfToday = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0, 0, 0, 0
    ));

    const startOfWeek = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0, 0, 0, 0
    ));
    const day = startOfWeek.getUTCDay();
    startOfWeek.setUTCDate(startOfWeek.getUTCDate() - day + (day === 0 ? -6 : 1));

    const startOfMonth = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      1,
      0, 0, 0, 0
    ));

    const [today, week, month, allTime] = await Promise.all([
      computeEarnings(captainId, startOfToday),
      computeEarnings(captainId, startOfWeek),
      computeEarnings(captainId, startOfMonth),
      computeEarnings(captainId, null),
    ]);

    res.status(200).json({
      success: true,
      data: {
        today: today.earnings,
        week: week.earnings,
        month: month.earnings,
        total: allTime.earnings,
        tripsToday: today.tripsCompleted,
        tripsWeek: week.tripsCompleted,
        tripsMonth: month.tripsCompleted,
        tripsTotal: allTime.tripsCompleted,
      },
    });
  } catch (e) {
    console.error('getEarnings error:', e.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      // Don't include data field on errors — frontend should check success flag
    });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const matchFilter = {
      captainRef: captainId,
      status: { $in: COMPLETED_STATUSES },
    };

    const [parcels, transports, packers] = await Promise.all([
      Parcel.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt status').lean(),
      Transport.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt status').lean(),
      PackersMove.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt status').lean(),
    ]);

    const all = [...parcels, ...transports, ...packers]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);

    const txns = all.map((t) => ({
      tripId: String(t._id).slice(-6),
      amount: Math.round((t.fareEstimate || 0) * 0.7),
      date: t.createdAt,
    }));

    res.status(200).json({ success: true, data: txns });
  } catch (e) {
    console.error('getTransactions error:', e.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      // Don't include data field on errors — frontend should check success flag
    });
  }
};

exports.getWalletBalance = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const captainIdStr = String(captainId);

    const cached = await getWalletCache(captainIdStr);
    if (cached !== null && cached !== undefined) {
      return res.status(200).json({ success: true, data: cached });
    }

    // Reuse computeEarnings with no date filter (all time)
    const allTime = await computeEarnings(captainId, null);
    const walletData = {
      balance: allTime.earnings, // TODO: Subtract withdrawals when ledger is implemented
      totalEarnings: allTime.earnings,
      pendingWithdrawals: 0,
      transfersLeft: 3, // TODO: Make dynamic based on actual transfer history
      lastUpdated: new Date().toISOString()
    };

    await setWalletCache(captainIdStr, walletData);

    res.status(200).json({ success: true, data: walletData });
  } catch (e) {
    console.error('getWalletBalance error:', e.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      // Don't include data field on errors — frontend should check success flag
    });
  }
};
