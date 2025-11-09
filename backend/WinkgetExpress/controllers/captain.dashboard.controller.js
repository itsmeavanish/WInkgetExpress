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
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as week start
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
   💰 COMPUTE RANGE HELPER
--------------------------------*/
async function computeRange(captainId, fromDate) {
  const match = {
    captainId,
    createdAt: { $gte: fromDate },
    status: 'completed',
    paymentStatus: 'success',
  };

  const trips = await Trip.find(match).select('fare createdAt');
  console.log(`Found trips:`, trips);
  // 70% share to captain
  const totalEarnings = trips.reduce((sum, t) => sum + (t.fare || 0) * 0.7, 0);

  return { tripsCompleted: trips.length, earnings: totalEarnings };
}

/* ------------------------------
   📊 GET STATS (Dashboard API)
--------------------------------*/
exports.getStats = async (req, res) => {
  try {
    const captainId = req.captain._id;

    // Parallel execution for speed
    const [today, week, month] = await Promise.all([
      computeRange(captainId, startOfToday()),
      computeRange(captainId, startOfWeek()),
      computeRange(captainId, startOfMonth()),
    ]);

    const stats = {
      todayEarnings:
        typeof req.captain.todayEarnings === 'number'
          ? req.captain.todayEarnings
          : today.earnings,
      todayTrips:
        typeof req.captain.todayTrips === 'number'
          ? req.captain.todayTrips
          : today.tripsCompleted,
      weekEarnings: week.earnings,
      monthEarnings: month.earnings,
      rating: req.captain.rating || 0,
      activeTrips: req.captain.activeTrips || 0,
    };

    res.status(200).json({ data: stats });
  } catch (e) {
    console.error('❌ getStats error:', e);
    res
      .status(500)
      .json({ data: { todayEarnings: 0, todayTrips: 0, rating: req.captain?.rating || 0 } });
  }
};

/* ------------------------------
   💵 GET EARNINGS (Detailed View)
--------------------------------*/
exports.getEarnings = async (req, res) => {
  try {
    const captainId = req.captain._id;

    const [today, week, month, totalTrips] = await Promise.all([
      computeRange(captainId, startOfToday()),
      computeRange(captainId, startOfWeek()),
      computeRange(captainId, startOfMonth()),
      Trip.find({ captainId, status: 'completed', paymentStatus: 'success' }).select('fare'),
    ]);

    const total = totalTrips.reduce((s, t) => s + (t.fare || 0) * 0.7, 0);

    res.status(200).json({
      data: {
        today: today.earnings,
        week: week.earnings,
        month: month.earnings,
        total,
      },
    });
  } catch (e) {
    console.error('❌ getEarnings error:', e);
    res.status(500).json({
      data: { today: 0, week: 0, month: 0, total: 0 },
    });
  }
};

/* ------------------------------
   🧾 GET TRANSACTIONS (History)
--------------------------------*/
exports.getTransactions = async (req, res) => {
  try {
    const captainId = req.captain._id;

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

    res.status(200).json({ data: txns });
  } catch (e) {
    console.error('❌ getTransactions error:', e);
    res.status(500).json({ data: [] });
  }
};

/* ------------------------------
   👛 GET WALLET BALANCE
--------------------------------*/
exports.getWalletBalance = async (req, res) => {
  try {
    const captainId = req.captain._id;
    const trips = await Trip.find({
      captainId,
      status: 'completed',
      paymentStatus: 'success',
    }).select('fare');

    const balance = trips.reduce((sum, t) => sum + (t.fare || 0) * 0.7, 0);

    res.status(200).json({
      data: {
        balance,
        transfersLeft: 3,
      },
    });
  } catch (e) {
    console.error('❌ getWalletBalance error:', e);
    res.status(500).json({
      data: { balance: 0, transfersLeft: 3 },
    });
  }
};
