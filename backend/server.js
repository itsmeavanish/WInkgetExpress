require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require('helmet'); // npm install helmet
const rateLimit = require('express-rate-limit'); // npm install express-rate-limit
const { connectDB } = require("./WinkgetExpress/config/db");
const adminAuthRoutes = require("./WinkgetExpress/routes/AdminAuth");

// Rate limiters for auth and OTP routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 attempts per window
  message: { success: false, message: 'Too many attempts, please try again later' }
});
const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 5, // 5 OTP requests per 5 minutes
  message: { success: false, message: 'Too many OTP requests, please try again later' }
});

const app = express();
const http = require("http").createServer(app);
const { Server } = require("socket.io");
const { setIO } = require("./WinkgetExpress/utils/socket");
const PORT = process.env.PORT || 5000;
const SERVER_IP = process.env.SERVER_IP || "localhost"; // Bind to all interfaces for emulator access

// Configure CORS to allow credentials
const corsOrigins = (process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
  : [
      "http://localhost:8081",
      "http://localhost:3000",
      "http://localhost:3001",
      "https://winkget-express-interns-work-56nb.vercel.app",
      "https://winkget-express-interns-work.vercel.app",
      "http://172.20.33.200:5000",
      "http://10.0.2.2:3000",
    ])
  .map((origin) => origin.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;

  if (corsOrigins.includes(origin)) {
    return true;
  }

  return /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+):\d+$/.test(
    origin
  );
};

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  exposedHeaders: ["Set-Cookie"],
};

app.use(helmet());
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
// Global body size limit (1MB default for most routes)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
// Higher limit middleware for upload routes (base64 images)
const uploadBodyParser = express.json({ limit: '10mb' });
app.use('/public', express.static(path.join(__dirname, 'public')));

connectDB();

const agentRoutes = require("./WinkgetExpress/routes/agent");

app.get("/health", (req, res) => res.json({ status: "ok" }));

// Health endpoint under /api to match frontend baseURL that appends /api
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// Test endpoint to create a transport request (disabled in production)
if (process.env.NODE_ENV !== 'production') {
  app.post("/test/transport", (req, res) => {
    const {
      notifyCaptainsNewTransport,
    } = require("./WinkgetExpress/utils/notificationService");

    const testTrip = {
      id: "test_" + Date.now(),
      vehicleType: req.body.vehicleType || "truck",
      vehicleSubType: req.body.vehicleSubType || "truck_mini_van",
      fareEstimate: 150,
      pickup: { lat: 12.9716, lng: 77.5946, address: "Test Pickup Location" },
      destination: { lat: 12.9352, lng: 77.6245, address: "Test Destination" },
      distanceKm: 5.2,
      status: "pending",
      type: "transport",
    };

    notifyCaptainsNewTransport(testTrip.id, testTrip);

    res.json({
      message: "Test transport request created",
      trip: testTrip,
    });
  });
}

// Load auth routes with rate limiting (includes profile image upload - higher limit)
const authRoutes = require("./WinkgetExpress/routes/auth");
app.use("/api/auth", authLimiter, uploadBodyParser, authRoutes);

// Auth routes registered

app.use("/api/parcels", require("./WinkgetExpress/routes/parcelRoutes"));
app.use("/api/transport", require("./WinkgetExpress/routes/transportRoutes"));
app.use("/api/packers", require("./WinkgetExpress/routes/packersMoveRoutes"));
app.use(
  "/api/captain-matching",
  require("./WinkgetExpress/routes/captainMatching")
);
// Winkget Business APIs
app.use("/api/business/auth", require("./WinkgetBusiness/routes/auth"));
app.use("/api/business/vendors", require("./WinkgetBusiness/routes/vendors"));
app.use("/api/business/products", require("./WinkgetBusiness/routes/products"));
app.use("/api/business/contact", require("./WinkgetBusiness/routes/contact"));
app.use("/api/business/bills", require("./WinkgetBusiness/routes/bills"));
app.use("/api/business/orders", require("./WinkgetBusiness/routes/orders"));
app.use("/api/business/wishlist", require("./WinkgetBusiness/routes/wishlist"));
app.use("/api/business/reviews", require("./WinkgetBusiness/routes/reviews"));
app.use(
  "/api/business/categories",
  require("./WinkgetBusiness/routes/categories")
);

// Duplicate removed - auth routes already registered above

//captain routing

app.use(
  "/api/v1/captain/auth",
  require("./WinkgetExpress/routes/captain.auth.routes")
);
app.use(
  "/api/v1/captain/trips",
  require("./WinkgetExpress/routes/captain.trip.routes")
);
// Captain misc routes include document uploads (base64) - use higher limit
app.use(
  "/api/v1/captain",
  uploadBodyParser,
  require("./WinkgetExpress/routes/captain.misc.routes")
);

app.use("/api/auth/agent", agentRoutes);
app.use("/api/agents", require("./WinkgetExpress/routes/agents"));
app.use("/api/agent", require("./WinkgetExpress/routes/agent"));
app.use("/api/auth/admin", authLimiter, adminAuthRoutes);

// express admin routing

// SOCKET_CORS_ORIGIN should be set in production to the actual client origin
const io = new Server(http, {
  cors: { origin: process.env.SOCKET_CORS_ORIGIN || "http://localhost:3000" },
});
setIO(io);

// Initialize Captain Sockets namespace
const { initCaptainSockets } = require("./WinkgetExpress/sockets/captain.socket");
initCaptainSockets(io);

io.on("connection", (socket) => {

  socket.on("user:subscribe-ride", ({ rideId }) => {
    socket.join(`ride:${rideId}`);
  });
  socket.on("join-ride", ({ rideId }) => socket.join(`ride:${rideId}`));
  socket.on("subscribe-ride", ({ rideId }) => socket.join(`ride:${rideId}`));

  // Handle captain joining
  socket.on("captain:join", ({ captainId, vehicleType, isAvailable }) => {
    socket.join(`captain:${captainId}`);
    socket.join(`vehicle:${vehicleType}`);
    if (isAvailable) {
      socket.join("available-captains");
    }
  });

  socket.on("test", (data) => {
    console.log("Test message received from captain:", data);
    socket.emit("test-response", {
      message: "Hello from server!",
      timestamp: new Date(),
    });
  });

  socket.on("disconnect", () => {});
});

http.listen(PORT, '0.0.0.0', async () => {
  console.log(`Server running on port ${PORT}`);
  // One-time migration: approve all existing captains that were created before auto-approval
  try {
    const { Captain } = require('./WinkgetExpress/models/Captain.model');
    const result = await Captain.updateMany({ isApproved: false }, { isApproved: true });
    if (result.modifiedCount > 0) {
      console.log(`[Migration] Approved ${result.modifiedCount} captain(s)`);
    }
  } catch (e) {}
});
