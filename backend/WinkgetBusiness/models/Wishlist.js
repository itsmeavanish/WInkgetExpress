const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema(
  {
    // User Reference
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WB_User',
      required: true,
      index: true
    },
    
    // Product Reference
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WB_Product',
      required: true,
      index: true
    },
    
    // Optional: Store product snapshot at time of adding to wishlist
    // This allows viewing wishlist even if product is later deleted
    productSnapshot: {
      name: String,
      title: String,
      price: Number,
      image: String,
      images: [String],
      category: String,
      vendorId: mongoose.Schema.Types.ObjectId,
      vendorName: String
    },
    
    // Additional metadata
    notes: { type: String, trim: true }, // User notes about this product
  },
  { timestamps: true }
);

// Compound index to ensure one user can only have one entry per product
wishlistSchema.index({ userId: 1, productId: 1 }, { unique: true });

// Index for efficient querying
wishlistSchema.index({ userId: 1, createdAt: -1 });

const Wishlist = mongoose.model('WB_Wishlist', wishlistSchema);

module.exports = Wishlist;

