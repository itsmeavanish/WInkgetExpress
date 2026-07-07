const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/ExpressAdminMiddleware");
const {
  getAgentById,
  getAgents,
  approveAgent,
} = require("../controllers/agentController");

// Public read-only endpoint for fetching agent profile by id
router.get("/:id", getAgentById);
router.get("/", getAgents);

// Approve agent (admin-only)
router.patch("/:id/approve", authenticate, authorize("superadmin"), approveAgent);

module.exports = router;
