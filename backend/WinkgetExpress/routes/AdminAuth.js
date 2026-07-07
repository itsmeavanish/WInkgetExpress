// Admin Auth Routes
// superadmin routes

const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/ExpressAdminMiddleware");
const {
  createSuperadmin,
  createAdmin,
  listAdmins,
  loginSuperAdmin,
} = require("../controllers/authController");
const { loginAdmin } = require("../controllers/authController");

// Bootstrap auth middleware - requires BOOTSTRAP_SECRET header for initial setup
const bootstrapAuth = (req, res, next) => {
  const secret = req.headers['x-bootstrap-secret'];
  if (secret !== process.env.BOOTSTRAP_SECRET) {
    return res.status(403).json({ success: false, message: 'Unauthorized' });
  }
  next();
};

// Create superadmin (protected by bootstrap secret)
router.post("/superadmin", bootstrapAuth, createSuperadmin);

// Login shared by superadmin and admin
router.post("/login", loginAdmin);
router.post("/login/superadmin", loginSuperAdmin);

// Superadmin protected routes
router.post("/admins", authenticate, authorize("superadmin"), createAdmin);
router.get("/admins", authenticate, authorize("superadmin"), listAdmins);

module.exports = router;

