const Review = require("../models/Review");
const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const User = require("../../WinkgetExpress/models/User");
const mongoose = require("mongoose");

// Create Review
const createReview = async (req, res) => {
  try {
    const { productId, rating, title, comment, images, orderId } = req.body;
    const userId = req.user?.id || req.user?._id; // Get from authenticated user

    // Validation
    if (!productId || !rating) {
      return res.status(400).json({
        success: false,
        message: "Product ID and rating are required",
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5",
      });
    }

    // Get product to extract vendorId and businessId
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Get vendor to extract businessId
    const vendor = await Vendor.findById(product.vendorRef);
    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor not found",
      });
    }

    // Check if user already reviewed this product
    const existingReview = await Review.findOne({
      userId,
      productId,
      isActive: true,
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this product",
      });
    }

    // Create review
    const reviewData = {
      userId,
      businessId: vendor._id, // Use vendor._id as businessId
      vendorId: vendor._id,
      productId,
      rating,
      title: title || "",
      comment: comment || "",
      images: images || [],
      orderId: orderId || null,
      isVerified: orderId ? true : false, // Mark as verified if orderId is provided
    };

    const review = await Review.create(reviewData);

    // Update product ratings
    await updateProductRatings(productId);

    // Populate review for response
    const populatedReview = await Review.findById(review._id)
      .populate("userId", "name email")
      .populate("productId", "title name")
      .populate("vendorId", "shopName");

    res.status(201).json({
      success: true,
      message: "Review created successfully",
      data: populatedReview,
    });
  } catch (error) {
    console.error("Error creating review:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

// Get Reviews for a Product
const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    const { limit = 50, page = 1, rating, sortBy = "createdAt", sortOrder = "desc" } = req.query;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: "Product ID is required",
      });
    }

    // Build query
    const query = {
      productId,
      isActive: true,
    };

    if (rating) {
      query.rating = parseInt(rating);
    }

    // Calculate skip
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    // Fetch reviews
    const reviews = await Review.find(query)
      .populate("userId", "name email")
      .sort(sortOptions)
      .limit(parseInt(limit))
      .skip(skip);

    // Get total count
    const totalReviews = await Review.countDocuments(query);

    // Calculate average rating
    const ratingStats = await Review.aggregate([
      { $match: { productId: new mongoose.Types.ObjectId(productId), isActive: true } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          totalRatings: { $sum: 1 },
          distribution: {
            $push: "$rating",
          },
        },
      },
    ]);

    let averageRating = 0;
    let totalRatings = 0;
    let distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    if (ratingStats.length > 0) {
      averageRating = ratingStats[0].averageRating || 0;
      totalRatings = ratingStats[0].totalRatings || 0;
      
      // Get distribution properly
      const distributionStats = await Review.aggregate([
        { $match: { productId: new mongoose.Types.ObjectId(productId), isActive: true } },
        {
          $group: {
            _id: "$rating",
            count: { $sum: 1 },
          },
        },
      ]);
      
      distributionStats.forEach((stat) => {
        const rating = Math.round(stat._id);
        if (rating >= 1 && rating <= 5) {
          distribution[rating] = stat.count;
        }
      });
    }

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          total: totalReviews,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(totalReviews / parseInt(limit)),
        },
        stats: {
          averageRating: averageRating.toFixed(1),
          totalRatings,
          distribution,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

// Update Product Ratings (Helper function)
const updateProductRatings = async (productId) => {
  try {
    const ratingStats = await Review.aggregate([
      { $match: { productId: new mongoose.Types.ObjectId(productId), isActive: true } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          totalRatings: { $sum: 1 },
        },
      },
    ]);

    if (ratingStats.length > 0) {
      await Product.findByIdAndUpdate(productId, {
        averageRating: ratingStats[0].averageRating || 0,
        totalRatings: ratingStats[0].totalRatings || 0,
      });
    }
  } catch (error) {
    console.error("Error updating product ratings:", error);
  }
};

// Update Review
const updateReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, title, comment, images } = req.body;
    const userId = req.user?.id || req.user?._id;

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found",
      });
    }

    // Check if user owns this review
    if (review.userId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this review",
      });
    }

    // Update review
    if (rating !== undefined) review.rating = rating;
    if (title !== undefined) review.title = title;
    if (comment !== undefined) review.comment = comment;
    if (images !== undefined) review.images = images;

    await review.save();

    // Update product ratings
    await updateProductRatings(review.productId);

    const populatedReview = await Review.findById(review._id)
      .populate("userId", "name email")
      .populate("productId", "title name");

    res.json({
      success: true,
      message: "Review updated successfully",
      data: populatedReview,
    });
  } catch (error) {
    console.error("Error updating review:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

// Delete Review (Soft delete)
const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user?.id || req.user?._id;

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found",
      });
    }

    // Check if user owns this review or is admin
    if (review.userId.toString() !== userId.toString() && req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this review",
      });
    }

    // Soft delete
    review.isActive = false;
    await review.save();

    // Update product ratings
    await updateProductRatings(review.productId);

    res.json({
      success: true,
      message: "Review deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting review:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

module.exports = {
  createReview,
  getProductReviews,
  updateReview,
  deleteReview,
};

