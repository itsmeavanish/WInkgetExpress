export const captain = {
  name: "Avanish Kumar",
  phone: "+91 98765 43210",
  email: "avanish@drivesmart.app",
  rating: 4.92,
  tier: "Gold",
  verified: true,
  city: "Bengaluru",
  zone: "Koramangala · HSR · Indiranagar",
  joined: "Mar 2023",
  completion: 92,
  totalTrips: 3284,
  acceptanceRate: 96,
  cancellationRate: 2,
  vehicle: {
    model: "Honda Activa 6G",
    number: "KA 05 MJ 4421",
    type: "2-Wheeler",
    color: "Pearl White",
  },
};

export const todayStats = {
  earnings: 1840,
  rides: 18,
  hours: 6.4,
  bonusProgress: 72,
  target: 2500,
};

export const wallet = {
  balance: 4280,
  pendingPayout: 1840,
  lastCashout: "Yesterday",
};

export const weeklyEarnings = [
  { day: "Mon", value: 1620 },
  { day: "Tue", value: 1980 },
  { day: "Wed", value: 1450 },
  { day: "Thu", value: 2210 },
  { day: "Fri", value: 2680 },
  { day: "Sat", value: 3120 },
  { day: "Sun", value: 1840 },
];

export const earningsBreakdown = {
  base: 12420,
  bonuses: 1840,
  incentives: 920,
  fuel: -1180,
  net: 14000,
};

export const trips = [
  { id: "T-2841", from: "Koramangala 5th Block", to: "HSR Sector 2", amount: 124, distance: 4.2, duration: 16, time: "10:42 AM", date: "Today", status: "Completed", payment: "UPI" },
  { id: "T-2840", from: "Indiranagar Metro", to: "MG Road", amount: 86, distance: 2.8, duration: 11, time: "09:58 AM", date: "Today", status: "Completed", payment: "Cash" },
  { id: "T-2839", from: "Forum Mall", to: "BTM Layout", amount: 152, distance: 5.6, duration: 22, time: "09:12 AM", date: "Today", status: "Completed", payment: "UPI" },
  { id: "T-2838", from: "Whitefield", to: "Marathahalli", amount: 98, distance: 3.4, duration: 14, time: "08:28 AM", date: "Today", status: "Completed", payment: "Wallet" },
  { id: "T-2837", from: "Jayanagar 4th Block", to: "JP Nagar", amount: 112, distance: 4.0, duration: 18, time: "07:55 PM", date: "Yesterday", status: "Completed", payment: "UPI" },
  { id: "T-2836", from: "Electronic City", to: "Silk Board", amount: 168, distance: 7.2, duration: 28, time: "06:34 PM", date: "Yesterday", status: "Cancelled", payment: "—" },
];

export const notifications = [
  { id: 1, title: "₹250 Bonus Unlocked", body: "Complete 5 more rides to claim your peak hour bonus.", time: "2m ago", category: "bonus", unread: true },
  { id: 2, title: "New Ride Request", body: "Pickup near Koramangala 80ft Road.", time: "12m ago", category: "ride", unread: true },
  { id: 3, title: "Weekly Payout Processed", body: "₹14,200 transferred to HDFC •••• 4421.", time: "3h ago", category: "payment", unread: false },
  { id: 4, title: "Peak Hours Starting", body: "Surge active in HSR and Indiranagar.", time: "Yesterday", category: "peak", unread: false },
  { id: 5, title: "Document Approved", body: "Your insurance has been verified.", time: "2d ago", category: "support", unread: false },
];

export const documents = [
  { name: "Driving License", status: "Approved", expiry: "12 Aug 2031" },
  { name: "Vehicle RC", status: "Approved", expiry: "04 Jan 2030" },
  { name: "Insurance", status: "Approved", expiry: "18 Jun 2026" },
  { name: "Pollution (PUC)", status: "Pending", expiry: "—" },
  { name: "Aadhaar", status: "Approved", expiry: "—" },
  { name: "PAN Card", status: "Approved", expiry: "—" },
];

export const transactions = [
  { id: "TX-9912", title: "Instant Cashout", amount: -2000, time: "Yesterday · 8:42 PM", type: "out" },
  { id: "TX-9911", title: "Weekly Trips Payout", amount: 8420, time: "Mon · 11:00 AM", type: "in" },
  { id: "TX-9910", title: "Referral Bonus", amount: 250, time: "Sun · 6:21 PM", type: "in" },
  { id: "TX-9909", title: "Peak Hour Bonus", amount: 180, time: "Sat · 9:11 PM", type: "in" },
  { id: "TX-9908", title: "Bank Transfer", amount: -5000, time: "Fri · 7:02 PM", type: "out" },
];

export const incomingRide = {
  customer: "Ananya R.",
  rating: 4.8,
  pickup: "Koramangala 80ft Road",
  drop: "Indiranagar 100ft Road",
  distance: 4.6,
  eta: 14,
  fare: 142,
  surge: 1.4,
  payment: "UPI",
  type: "Bike",
};

export const reviews = [
  { name: "Priya S.", stars: 5, text: "Smooth ride and very polite captain. Highly recommend!", time: "2d ago" },
  { name: "Rohit M.", stars: 5, text: "Reached on time, careful driver.", time: "5d ago" },
  { name: "Neha P.", stars: 4, text: "Good experience overall.", time: "1w ago" },
];

export const hotspots = [
  { name: "Koramangala", rides: 24, surge: 1.4 },
  { name: "HSR Layout", rides: 18, surge: 1.2 },
  { name: "Indiranagar", rides: 16, surge: 1.6 },
  { name: "MG Road", rides: 12, surge: 1.1 },
];
