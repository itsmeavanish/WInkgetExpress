const mongoose = require("mongoose");
const Parcel = require("../models/Parcel");
const Transport = require("../models/Transport");
const PackersMove = require("../models/PackersMove");
const Agent = require("../models/Agent");
const { clearCaptainCache } = require('../utils/redis');
const { calculateDistance } = require('../utils/geo');
const { getServiceTypeFromParcel, getConfigForService } = require('../utils/serviceConfig');
const { getIO } = require('../utils/socket');
const { emitTripCancellation, invalidateCaptainTripCache } = require('../sockets/captain.socket');
const { Captain } = require('../models/Captain.model');

// Keep in sync with captain.trip.controller.js (single source of truth is a
// follow-up ticket: extract a shared commissioning module).
const PLATFORM_COMMISSION = 0.3;
const CAPTAIN_SHARE = 1 - PLATFORM_COMMISSION;

const ACTIVE_STATUSES = ['pending', 'accepted', 'reached_pickup', 'in_transit', 'in_progress'];

async function hasActiveTrip(userId) {
  const [transport, parcel, packers] = await Promise.all([
    Transport.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
    Parcel.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
    PackersMove.findOne({ userRef: userId, status: { $in: ACTIVE_STATUSES } }).select('_id').lean(),
  ]);
  return transport || parcel || packers;
}

// Wrapper to match existing call sites: haversineKm({lat, lng}, {lat, lng})
function haversineKm(a, b) {
  return calculateDistance(a.lat, a.lng, b.lat, b.lng, 1.0);
}

function estimateFareKm(distanceKm, vehicleType = "bike", typeOfDelivery = "standard") {
  const base = vehicleType === "truck" ? 50 : vehicleType === "cab" ? 30 : 20;
  const perKm = vehicleType === "truck" ? 20 : vehicleType === "cab" ? 12 : 8;
  
  let fare = base + distanceKm * perKm;
  
  // Add express delivery surcharge (50% extra for express delivery)
  if (typeOfDelivery === "express") {
    fare = fare * 1.5;
  }
  
  return Math.round(fare * 100) / 100;
}

function generateOtp() {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  return { code, expiresAt, verified: false, attempts: 0 };
}

async function estimate(req, res) {
  try {
    const { pickup, delivery, vehicleType = "bike", typeOfDelivery = "standard" } = req.body;
    if (!pickup?.lat || !pickup?.lng || !delivery?.lat || !delivery?.lng)
      return res.status(400).json({ message: "Missing coordinates" });
    const km = haversineKm(pickup, delivery);
    const fare = estimateFareKm(km, vehicleType, typeOfDelivery);
    return res.json({ distanceKm: km, fare });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function createParcel(req, res) {
  try {
    const {
      pickup,
      delivery,
      package: pkg,
      receiverName,
      receiverContact,
      vehicleType = "bike",
      vehicleSubType,
      typeOfDelivery = "standard",
      fareEstimate,
      serviceName,
    } = req.body;
    if (
      !pickup ||
      !delivery ||
      !pkg ||
      !receiverName ||
      !receiverContact ||
      fareEstimate == null
    )
      return res.status(400).json({ message: "Missing fields" });

    const existingTrip = await hasActiveTrip(req.user.id);
    if (existingTrip) {
      return res.status(409).json({
        message: "You already have an active trip. Please complete or cancel it before creating a new one.",
        code: "ACTIVE_TRIP_EXISTS",
        activeTripId: existingTrip._id,
      });
    }

    // Enforce distance limits per service type
    if (pickup.lat && pickup.lng && delivery.lat && delivery.lng) {
      const distanceKm = haversineKm(pickup, delivery);
      const serviceType = getServiceTypeFromParcel(vehicleType);
      const serviceConfig = serviceType ? getConfigForService(serviceType) : null;
      if (serviceConfig && serviceConfig.maxDistanceKm && distanceKm > serviceConfig.maxDistanceKm) {
        return res.status(400).json({
          message: `${serviceConfig.label} is limited to ${serviceConfig.maxDistanceKm}km (intra-city only). Your distance: ${distanceKm.toFixed(1)}km.`,
          code: 'DISTANCE_EXCEEDED',
          maxAllowed: serviceConfig.maxDistanceKm,
          actualDistance: Math.round(distanceKm * 10) / 10,
        });
      }
    }

    const otp = generateOtp();
    const doc = await Parcel.create({
      userRef: req.user.id,
      pickup,
      delivery,
      package: pkg,
      receiverName,
      receiverContact,
      vehicleType,
      vehicleSubType,
      typeOfDelivery,
      fareEstimate,
      serviceName,
      accepted: false,
      status: "pending",
      otp,
    });
    const { notifyCaptainsNewParcel } = require("../utils/notificationService");
    notifyCaptainsNewParcel(doc._id.toString(), {
      vehicleType: doc.vehicleType,
      vehicleSubType: doc.vehicleSubType,
      typeOfDelivery: doc.typeOfDelivery,
      fareEstimate: doc.fareEstimate,
      pickup: doc.pickup,
      delivery: doc.delivery,
      package: doc.package,
      receiverName: doc.receiverName,
      receiverContact: doc.receiverContact,
      status: doc.status,
      userRef: doc.userRef
    });
    return res.status(201).json(doc);
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function adminCreateParcel(req, res) {
  try {
    const {
      pickup,
      pickupHub,
      delivery,
      deliveryAddress,
      package: pkg,
      receiverName,
      receiverContact,
      fareEstimate,
      vehicleType, // added this field since it's used in notifyCaptainsNewParcel
    } = req.body;

    // Default hub location if none provided
    const defaultHub = {
      lat: 28.6139,
      lng: 77.209,
      address: pickupHub || "Admin Hub",
    };

    // Determine pickup location
    const pickupPoint =
      pickup && pickup.lat != null && pickup.lng != null && pickup.address
        ? pickup
        : defaultHub;

    // Determine delivery location
    const deliveryPoint =
      delivery &&
      delivery.lat != null &&
      delivery.lng != null &&
      delivery.address
        ? delivery
        : deliveryAddress
        ? { lat: 0, lng: 0, address: deliveryAddress }
        : null;

    if (!deliveryPoint) {
      return res.status(400).json({ message: "Missing delivery details" });
    }

    // Default package if not provided
    const packagePayload =
      pkg && pkg.name && pkg.size && pkg.weight != null
        ? pkg
        : {
            name: "Admin Parcel",
            size: "medium",
            weight: 1,
            description: "Created by admin",
          };

    if (!receiverName || !receiverContact) {
      return res.status(400).json({ message: "Missing receiver details" });
    }

    // Create parcel document
    const parcelDoc = await Parcel.create({
      userRef: req.user && req.user.id ? req.user.id : req.user?._id,
      pickup: pickupPoint,
      delivery: deliveryPoint,
      package: packagePayload,
      receiverName,
      receiverContact,
      vehicleType: "admin",
      fareEstimate: fareEstimate ?? 0,
      accepted: true,
      status: "in_transit",
    });

    // Notify captains of new parcel
    const { notifyCaptainsNewParcel } = require("../utils/notificationService");
    await notifyCaptainsNewParcel(parcelDoc._id.toString(), {
      vehicleType: "admin",
      fareEstimate: parcelDoc.fareEstimate,
    });

    return res.status(201).json({
      success: true,
      message: "Parcel created successfully",
      parcel: parcelDoc,
    });
  } catch (err) {
    console.error("Error creating parcel:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  }
}

async function getParcel(req, res) {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: "Not found" });
    if (parcel.userRef.toString() !== req.user.id)
      return res.status(403).json({ message: "Forbidden" });
    return res.json(parcel);
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function getAllIndiaParcel(req, res) {
  try {
    const parcels = await Parcel.find({ vehicleType: "admin" });
    if (!parcels || parcels.length === 0) return res.json({ parcels: [] });
    return res.json({ parcels });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function getPendingParcelsForTruck(req, res) {
  try {
    const { lat, lng, radius = 50 } = req.query; // radius in km
    
    if (!lat || !lng) {
      return res.status(400).json({ message: "Location coordinates required" });
    }

    // Find all pending parcels for truck delivery
    const parcels = await Parcel.find({ 
      vehicleType: "truck", 
      status: "pending" 
    }).sort({ createdAt: -1 });

    // Filter by distance if location provided
    const filteredParcels = parcels.filter(parcel => {
      const distance = haversineKm(
        { lat: parseFloat(lat), lng: parseFloat(lng) },
        parcel.pickup
      );
      return distance <= radius;
    });

    return res.json({ 
      parcels: filteredParcels,
      total: filteredParcels.length 
    });
  } catch (err) {
    console.error("Error fetching pending parcels:", err);
    return res.status(500).json({ message: "Server error" });
  }
}


async function verifyOtp(req, res) {
  try {
    const { code } = req.body;
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: "Not found" });
    if (parcel.userRef.toString() !== req.user.id)
      return res.status(403).json({ message: "Forbidden" });
    if (parcel.otp.verified)
      return res.status(400).json({ message: "Already verified" });
    if (
      !parcel.otp.code ||
      !parcel.otp.expiresAt ||
      new Date(parcel.otp.expiresAt) < new Date()
    )
      return res.status(400).json({ message: "OTP expired" });
    if (parcel.otp.attempts >= 5)
      return res.status(429).json({ message: "Too many attempts" });
    parcel.otp.attempts += 1;
    if (code === parcel.otp.code) {
      parcel.otp.verified = true;
      parcel.status = "in_transit";
      await parcel.save();
      return res.json({ success: true, token: "qr_token_placeholder" });
    }
    await parcel.save();
    return res.status(400).json({ message: "Invalid OTP" });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function confirmPayment(req, res) {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: "Not found" });
    if (parcel.userRef.toString() !== req.user.id)
      return res.status(403).json({ message: "Forbidden" });
    if (parcel.status === 'delivered') {
      // Idempotent: the completion bookkeeping below must not run twice.
      return res.json({ success: true });
    }
    parcel.status = "delivered";
    await parcel.save();

    // Complete the captain side of the trip: the old implementation marked
    // the parcel delivered but never decremented the captain's activeTrips
    // counter or credited earnings — the captain got permanently locked out
    // of accepting new trips.
    if (parcel.captainRef) {
      const fare = Number(parcel.fareEstimate || 0);
      const earnings = Math.round(fare * CAPTAIN_SHARE);
      await Captain.findByIdAndUpdate(parcel.captainRef, {
        $inc: { activeTrips: -1, todayTrips: 1, todayEarnings: earnings }
      });
      await Captain.updateOne(
        { _id: parcel.captainRef, activeTrips: { $lt: 0 } },
        { $set: { activeTrips: 0 } }
      );
      await clearCaptainCache(String(parcel.captainRef), 'stats');
      await clearCaptainCache(String(parcel.captainRef), 'wallet');
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function getParcelHistory(req, res) {
  try {
    const { serviceType = "parcel" } = req.query;

    if (process.env.NODE_ENV !== 'production') {
      console.log(
        "Fetching parcel history for user:",
        req.user.id,
        "serviceType:",
        serviceType
      );
    }

    // Build query filter
    let filter = { userRef: req.user.id };

    // Only filter by vehicleType if serviceType is a specific vehicle type
    if (serviceType !== "parcel" && serviceType !== "all") {
      filter.vehicleType = serviceType;
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log("Query filter:", filter);
    }

    const parcels = await Parcel.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .select("-otp.code -otp.expiresAt"); // Exclude sensitive OTP data

    if (process.env.NODE_ENV !== 'production') {
      console.log("Found parcels:", parcels.length);
    }

    return res.json({ parcels });
  } catch (err) {
    console.error("Error fetching parcel history:", err);
    return res.status(500).json({ message: "Server error" });
  }
}

async function updateParcelStatus(req, res) {
  try {
    const { status, driverId } = req.body;
    const allowedStatuses = [
      "pending",
      "accepted",
      "in_transit",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: "Not found" });
    // Allow admins to manage any parcel; users can only manage their own
    const isAdmin = req.user && req.user.role === "admin";
    if (!isAdmin && parcel.userRef.toString() !== req.user.id) {
      return res.status(403).json({ message: "Forbidden" });
    }

    // Non-admin users can only cancel; other transitions are driven by the captain
    if (!isAdmin && status !== "cancelled") {
      return res.status(403).json({ message: "Users can only cancel a parcel. Other status changes must be performed by the captain." });
    }
    if (!isAdmin && ["delivered", "cancelled"].includes(parcel.status)) {
      return res.status(400).json({ message: "Cannot update a completed or already-cancelled parcel" });
    }

    // If assigning a driver, validate agent and approval
    if (driverId) {
      if (!mongoose.Types.ObjectId.isValid(driverId)) {
        return res.status(400).json({ message: "Invalid driver id" });
      }
      const driver = await Agent.findById(driverId).select("_id approved");
      if (!driver) {
        return res.status(404).json({ message: "Driver not found" });
      }
      if (!driver.approved) {
        return res.status(400).json({ message: "Driver not approved" });
      }
      parcel.captainRef = driver._id; // reuse captainRef to store assigned driver
      if (status === "accepted") {
        parcel.accepted = true;
      }
    }

    parcel.status = status;
    if (status === "accepted") parcel.accepted = true;
    await parcel.save();
    // Invalidate captain cache if a captain is assigned
    if (parcel.captainRef) {
      await clearCaptainCache(String(parcel.captainRef), 'stats');
      await clearCaptainCache(String(parcel.captainRef), 'wallet');
    }
    return res.json({ success: true, parcel });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

async function getParcelTracking(req, res) {
  try {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        "Fetching parcel tracking for ID:",
        req.params.id,
        "user:",
        req.user.id
      );
    }

    // Validate ObjectId format
    if (!req.params.id || !mongoose.Types.ObjectId.isValid(req.params.id)) {
      if (process.env.NODE_ENV !== 'production') {
        console.log("Invalid ObjectId format:", req.params.id);
      }
      return res.status(400).json({ message: "Invalid parcel ID format" });
    }

    const parcel = await Parcel.findById(req.params.id).select(
      "-otp.code -otp.expiresAt"
    ); // Exclude sensitive OTP data

    if (!parcel) {
      if (process.env.NODE_ENV !== 'production') {
        console.log("Parcel not found for ID:", req.params.id);
      }
      return res.status(404).json({ message: "Not found" });
    }

    if (parcel.userRef.toString() !== req.user.id) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(
          "Access denied for user:",
          req.user.id,
          "parcel belongs to:",
          parcel.userRef.toString()
        );
      }
      return res.status(403).json({ message: "Forbidden" });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(
        "Successfully found parcel:",
        parcel._id,
        "status:",
        parcel.status
      );
    }
    return res.json(parcel);
  } catch (err) {
    console.error("Error fetching parcel tracking:", err);
    return res.status(500).json({ message: "Server error" });
  }
}


async function cancelParcel(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};
    const doc = await Parcel.findById(id);
    if (!doc) return res.status(404).json({ message: "Not found" });
    if (String(doc.userRef) !== String(req.user.id))
      return res.status(403).json({ message: "Forbidden" });
    if (['delivered', 'cancelled'].includes(doc.status))
      return res.status(400).json({ message: "Cannot cancel a completed order" });

        // Atomic status-guarded cancel: a captain accepting between our read and
    // the write makes this update fail to match, instead of resurrecting a
    // cancelled trip and double-decrementing the captain's activeTrips.
    const updatedDoc = await Parcel.findOneAndUpdate(
        { _id: id, status: { $nin: ['delivered', 'cancelled'] } },
        { $set: {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancellationReason: typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : 'Not specified',
        } },
        { new: true }
    );
    if (!updatedDoc) {
        return res.status(400).json({ message: 'Cannot cancel a ride that is already completed or cancelled.' });
    }

    const captainId = updatedDoc.captainRef ? String(updatedDoc.captainRef) : null;

    if (captainId) {
        await clearCaptainCache(captainId, 'stats');
        await clearCaptainCache(captainId, 'wallet');
        invalidateCaptainTripCache(captainId);
        await Captain.findByIdAndUpdate(captainId, {
            $inc: { activeTrips: -1 }
        });
        await Captain.updateOne(
            { _id: captainId, activeTrips: { $lt: 0 } },
            { $set: { activeTrips: 0 } }
        );
    }

    const io = getIO();
    if (io) {
      io.to(`ride:${id}`).emit('ride-cancelled', { rideId: id, reason: doc.cancellationReason });
      emitTripCancellation(io, id);
      if (captainId) {
        io.of('/captain').to(`captain_${captainId}`).emit('trip:cancelled', {
          tripId: id,
          reason: 'cancelled_by_user',
          reasonText: doc.cancellationReason,
        });
      }
    }

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
}

module.exports = {
  estimate,
  createParcel,
  getParcel,
  verifyOtp,
  confirmPayment,
  getParcelHistory,
  updateParcelStatus,
  getParcelTracking,
  getAllIndiaParcel,
  adminCreateParcel,
  getPendingParcelsForTruck,
  cancelParcel,
};
