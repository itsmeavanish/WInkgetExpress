require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require('helmet'); // npm install helmet
const rateLimit = require('express-rate-limit'); // npm install express-rate-limit
const { connectDB } = require("./WinkgetExpress/config/db");
const adminAuthRoutes = require("./WinkgetExpress/routes/AdminAuth");

// --- Boot configuration validation -------------------------------------------
// Mandatory config must fail FAST with an actionable message, never as a
// fog of per-request 500s. Optional config degrades to a safe default.

// JWT_SECRET is validated centrally by WinkgetExpress/utils/envGuard.js
// (required by every auth flow; fails fast with an actionable message).

// Serverless hosts (Vercel) cannot host this backend's realtime layer.
if (process.env.VERCEL || process.env.VERCEL_ENV) {
  console.warn(
    "[BOOT] Serverless host detected (Vercel). REST endpoints will work, but " +
    "Socket.IO (chat, live captain tracking, ride events) is NOT supported here. " +
    "Deploy this service to a long-running host (Render/Railway/Fly/VPS) for the full stack."
  );
}

// Rate limiters for auth and OTP routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 attempts per window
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

  return /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+):\d+$/.test(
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

// Boot sequence: connect the database BEFORE accepting traffic. A failed DB
// connection must stop the process with a clear FATAL log (the host marks the
// deploy failed) — never a "running" server where every route 500s.
connectDB()
  .then(() => {
    startServer();
  })
  .catch((err) => {
    console.error(
      `[FATAL] Database boot failed: ${err.message}`,
      "\n  → MONGO_URI must point to a reachable MongoDB deployment.",
      "\n  → Set environment variables in your host dashboard (Render: Dashboard → Environment)."
    );
    process.exit(1);
  });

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
app.use("/api/parcel", require("./WinkgetExpress/routes/parcelRoutes"));
app.use("/api/transport", require("./WinkgetExpress/routes/transportRoutes"));
app.use("/api/packers", require("./WinkgetExpress/routes/packersMoveRoutes"));
app.use("/api/chat", require("./WinkgetExpress/routes/chat.routes"));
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

// --- Socket.IO setup ---
// Issue #7 (revised): socket CORS hardening for BROWSER clients. The mobile
// apps do not send an Origin header, so they are always unaffected. When
// SOCKET_CORS_ORIGIN is unset we disable CORS (origin: false → only
// same-origin browser connections succeed) and warn — an optional hardening
// variable must never take the whole API down (it crashed serverless
// deployments with process.exit on 2026-09-15).
const jwt = require("jsonwebtoken");
const socketCorsRaw = (process.env.SOCKET_CORS_ORIGIN || "").trim();
const socketCorsOrigins = socketCorsRaw
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
if (!socketCorsOrigins.length) {
  console.warn(
    "[BOOT] SOCKET_CORS_ORIGIN not set — socket CORS is disabled " +
    "(same-origin browser clients only; the mobile apps are unaffected). " +
    "Set it as a comma-separated origin list to allow browser websocket clients."
  );
}
const io = new Server(http, {
  cors: {
    origin: socketCorsOrigins.length > 0 ? socketCorsOrigins : false,
    methods: ["GET", "POST"],
    credentials: true,
  },
});
setIO(io);

// Initialize Captain Sockets namespace (has its own JWT auth middleware)
const { initCaptainSockets } = require("./WinkgetExpress/sockets/captain.socket");
initCaptainSockets(io);

// Issue #1: Root namespace authentication middleware.
// Every client on "/" must present a valid user or captain JWT.
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("No token provided"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.data.userId = decoded.id || null;
    socket.data.captainId = decoded.captainId || null;
    socket.data.role = decoded.role || (decoded.captainId ? "captain" : "user");
    next();
  } catch (err) {
    next(new Error("Authentication failed"));
  }
});

// Verify the authenticated socket is allowed into the given ride room:
// must be the ride owner (user) or the assigned captain.
async function verifyRideAccess(socket, rideId) {
  if (!rideId) return false;
  const Transport = require("./WinkgetExpress/models/Transport");
  const Parcel = require("./WinkgetExpress/models/Parcel");
  const PackersMove = require("./WinkgetExpress/models/PackersMove");
  const tripDoc =
    (await Transport.findById(rideId).lean()) ||
    (await Parcel.findById(rideId).lean()) ||
    (await PackersMove.findById(rideId).lean());
  if (!tripDoc) return false;
  const isOwner =
    socket.data.userId &&
    String(tripDoc.userRef) === String(socket.data.userId);
  const isAssignedCaptain =
    socket.data.captainId &&
    tripDoc.captainRef &&
    String(tripDoc.captainRef) === String(socket.data.captainId);
  return isOwner || isAssignedCaptain;
}

io.on("connection", (socket) => {
  // Issue #1: verify ownership before joining the ride room.
  socket.on("user:subscribe-ride", async ({ rideId }) => {
    const hasAccess = await verifyRideAccess(socket, rideId);
    if (!hasAccess) {
      socket.emit("error", { message: "Not authorized for this ride" });
      return;
    }
    socket.join(`ride:${rideId}`);

    // Immediately send nearby captain count so user doesn't miss the initial broadcast
    try {
      const { getNearbyCaptainCount, getNotifiedCaptainCount } = require("./WinkgetExpress/utils/notificationService");
      const Transport = require("./WinkgetExpress/models/Transport");
      const Parcel = require("./WinkgetExpress/models/Parcel");
      const PackersMove = require("./WinkgetExpress/models/PackersMove");

      let tripDoc = await Transport.findById(rideId).lean()
        || await Parcel.findById(rideId).lean()
        || await PackersMove.findById(rideId).lean();

      if (tripDoc && tripDoc.status === 'pending') {
        const pickup = tripDoc.pickup;
        const nearbyCaptains = await getNearbyCaptainCount(pickup, tripDoc.vehicleType, tripDoc.vehicleSubType);
        const totalNotified = await getNotifiedCaptainCount(pickup, tripDoc.vehicleType, tripDoc.vehicleSubType);
        const rejections = tripDoc.rejectedBy ? tripDoc.rejectedBy.length : 0;
        socket.emit('ride:search-update', {
          tripId: rideId,
          nearbyCaptains,
          totalNotified,
          rejections,
        });
      }
    } catch (e) {}
  });

  // Issue #1: all ride-room join aliases must verify ownership too.
  socket.on("join-ride", async ({ rideId }) => {
    const hasAccess = await verifyRideAccess(socket, rideId);
    if (hasAccess) socket.join(`ride:${rideId}`);
  });
  socket.on("subscribe-ride", async ({ rideId }) => {
    const hasAccess = await verifyRideAccess(socket, rideId);
    if (hasAccess) socket.join(`ride:${rideId}`);
  });

  // Issue #5: "captain:join" handler REMOVED.
  // Captains must use the authenticated /captain namespace (initCaptainSockets)
  // which assigns rooms server-side from the verified JWT — never from client input.

  socket.on("disconnect", () => {});
});

// Only invoked after the database is connected (see the connectDB chain above).
function startServer() {
http.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  // Issue #3: Removed the Captain.updateMany({ isApproved: false }, { isApproved: true })
  // migration that ran on every startup and silently reversed every captain ban.

  // On boot, clear stale availability left behind by the previous process:
  // captains whose socket died with the old server kept isActive:true and a
  // dead socketId in Mongo forever, showing up as ghost "available" captains.
  try {
    const Captain = require("./WinkgetExpress/models/Captain.model").Captain;
    Captain.updateMany(
      { isActive: true },
      { $set: { isActive: false, socketId: null } }
    ).then((r) => {
      if (r.modifiedCount > 0) {
        console.log(`[BOOT] Cleared stale availability for ${r.modifiedCount} captain(s)`);
      }
    }).catch(() => {});
  } catch (_) { /* model unavailable — non-fatal */ }
});
}

// --- Global safety nets -----------------------------------------------------
// Unhandled async rejections must not kill the process silently.
process.on("unhandledRejection", (reason) => {
  console.error("[UNHANDLED REJECTION]", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[UNCAUGHT EXCEPTION]", err);
});

// Express error handler (4-arg signature) — returns JSON instead of an HTML
// stack trace for any route that throws outside its own try/catch.
app.use((err, req, res, next) => {
  console.error("[EXPRESS ERROR]", err.message);
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? "Internal server error" : err.message,
  });
});
