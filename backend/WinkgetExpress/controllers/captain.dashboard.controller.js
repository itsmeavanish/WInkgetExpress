const mongoose = require('mongoose');
const Parcel = require('../models/Parcel');
const Transport = require('../models/Transport');
const PackersMove = require('../models/PackersMove');
const { getStatsCache, setStatsCache, getWalletCache, setWalletCache } = require('../utils/redis');

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const startOfWeek = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d;
};

const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const COMPLETED_STATUSES = ['completed', 'delivered'];

async function computeEarnings(captainId, fromDate) {
  // Mongoose aggregate() does NOT auto-cast ObjectIds like find() does.
  // We must explicitly cast to ObjectId for $match to work.
  const objectId = new mongoose.Types.ObjectId(String(captainId));

  const matchFilter = {
    captainRef: objectId,
    status: { $in: COMPLETED_STATUSES },
    createdAt: { $gte: fromDate },
  };

  const pipeline = [
    { $match: matchFilter },
    { $group: { _id: null, totalFare: { $sum: { $ifNull: ['$fareEstimate', 0] } }, count: { $sum: 1 } } },
  ];

  const [parcelResult, transportResult, packersResult] = await Promise.all([
    Parcel.aggregate(pipeline),
    Transport.aggregate(pipeline),
    PackersMove.aggregate(pipeline),
  ]);

  const pRow = parcelResult[0] || { totalFare: 0, count: 0 };
  const tRow = transportResult[0] || { totalFare: 0, count: 0 };
  const mRow = packersResult[0] || { totalFare: 0, count: 0 };

  const totalFare = pRow.totalFare + tRow.totalFare + mRow.totalFare;
  const totalCount = pRow.count + tRow.count + mRow.count;

  return {
    earnings: Number((totalFare * 0.7).toFixed(2)),
    tripsCompleted: totalCount,
  };
}

exports.getStats = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ success: false, message: 'Captain ID is required' });
    }

    const captainIdStr = String(captainId);

    const cached = await getStatsCache(captainIdStr);
    if (cached && cached.todayEarnings > 0) {
      return res.status(200).json({ success: true, data: cached });
    }

    const todayData = await computeEarnings(captainId, startOfToday());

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
      data: { todayEarnings: 0, todayTrips: 0, rating: req?.captain?.rating || 0 },
    });
  }
};

exports.getEarnings = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const [today, week, month, allTime] = await Promise.all([
      computeEarnings(captainId, startOfToday()),
      computeEarnings(captainId, startOfWeek()),
      computeEarnings(captainId, startOfMonth()),
      computeEarnings(captainId, new Date(0)),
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
    console.error('getEarnings error:', e.message);
    res.status(500).json({ success: false, data: { today: 0, week: 0, month: 0, total: 0 } });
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
      Parcel.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt').lean(),
      Transport.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt').lean(),
      PackersMove.find(matchFilter).sort({ createdAt: -1 }).limit(20).select('fareEstimate createdAt').lean(),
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
    res.status(500).json({ success: false, data: [] });
  }
};

exports.getWalletBalance = async (req, res) => {
  try {
    const captainId = req?.captain?._id;
    if (!captainId) {
      return res.status(400).json({ error: 'Captain ID not found in request' });
    }

    const captainIdStr = String(captainId);
    const objectId = new mongoose.Types.ObjectId(captainIdStr);

    const cached = await getWalletCache(captainIdStr);
    if (cached && cached.balance > 0) {
      return res.status(200).json({ success: true, data: cached });
    }

    const matchFilter = {
      captainRef: objectId,
      status: { $in: COMPLETED_STATUSES },
    };

    const pipeline = [
      { $match: matchFilter },
      { $group: { _id: null, totalFare: { $sum: { $ifNull: ['$fareEstimate', 0] } } } },
    ];

    const [parcelResult, transportResult, packersResult] = await Promise.all([
      Parcel.aggregate(pipeline),
      Transport.aggregate(pipeline),
      PackersMove.aggregate(pipeline),
    ]);

    const totalFare = (parcelResult[0]?.totalFare || 0) + (transportResult[0]?.totalFare || 0) + (packersResult[0]?.totalFare || 0);
    const totalBalance = Number((totalFare * 0.7).toFixed(2));

    const walletData = { balance: totalBalance, transfersLeft: 3 };

    await setWalletCache(captainIdStr, walletData);

    res.status(200).json({ success: true, data: walletData });
  } catch (e) {
    console.error('getWalletBalance error:', e.message);
    res.status(500).json({ success: false, data: { balance: 0, transfersLeft: 3 } });
  }
};
