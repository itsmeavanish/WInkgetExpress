const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/ExpressAdminMiddleware");
const authMiddleware = require("../middleware/authMiddleware");
const {
  getAgentById,
  getAgents,
  approveAgent,
} = require("../controllers/agentController");

// Agent records contain PII (phones, emails) — these reads were previously
// fully public. /:id stays reachable by any authenticated user because the
// rider app resolves the assigned captain's card during a trip; the full
// listing is admin-only.
router.get("/:id", authMiddleware, getAgentById);
router.get("/", authenticate, authorize("superadmin"), getAgents);

// Approve agent (admin-only)
router.patch("/:id/approve", authenticate, authorize("superadmin"), approveAgent);

module.exports = router;
