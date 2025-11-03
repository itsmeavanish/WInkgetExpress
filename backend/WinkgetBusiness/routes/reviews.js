const express = require("express");
const { verifyToken } = require("../middleware/auth");
const {
  createReview,
  getProductReviews,
  updateReview,
  deleteReview,
} = require("../controllers/reviewController");

const router = express.Router();

// Public routes
router.get("/product/:productId", getProductReviews);

// Authenticated routes
router.use(verifyToken);

router.post("/", createReview);
router.put("/:reviewId", updateReview);
router.delete("/:reviewId", deleteReview);

module.exports = router;

