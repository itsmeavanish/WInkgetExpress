const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const {
  authenticate,
  authorize,
} = require("../middleware/ExpressAdminMiddleware");
const {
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
} = require("../controllers/parcelController");

router.post("/estimate", auth, estimate);
router.post("/", auth, createParcel);
router.post(
  "/parceladmin",
  authenticate,
  authorize("admin"),
  adminCreateParcel
);
router.get("/", auth, getAllIndiaParcel);
router.get("/pending-truck", auth, getPendingParcelsForTruck);
router.get("/history", auth, getParcelHistory);
router.get("/:id", auth, getParcel);
router.get("/:id/tracking", auth, getParcelTracking);
router.post("/:id/verify-otp", auth, verifyOtp);
router.post("/:id/confirm-payment", auth, confirmPayment);
router.put("/:id/status", auth, updateParcelStatus);
router.delete("/:id", auth, cancelParcel);

module.exports = router;
