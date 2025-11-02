const mongoose = require('mongoose');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');

// Get all wishlist items for the authenticated user
const getWishlist = async (req, res) => {
  try {
    const userId = req.user.id; // From JWT token
    
    const wishlistItems = await Wishlist.find({ userId })
      .populate({
        path: 'productId',
        select: 'title name price images category subcategory vendorRef isActive',
        populate: {
          path: 'vendorRef',
          select: 'shopName businessCategory'
        }
      })
      .sort({ createdAt: -1 });

    // Transform the data to include product details
    const formattedWishlist = wishlistItems.map(item => {
      const product = item.productId;
      if (!product) {
        // If product was deleted, use snapshot if available
        return {
          _id: item._id,
          wishId: item._id,
          id: item.productId?._id || item.productId,
          ...item.productSnapshot,
          addedAt: item.createdAt
        };
      }

      return {
        _id: product._id,
        wishId: item._id,
        id: product._id,
        name: product.title || product.name,
        title: product.title || product.name,
        price: product.price,
        image: product.images?.[0] || product.image,
        images: product.images || [product.image],
        category: product.category,
        subcategory: product.subcategory,
        vendorId: product.vendorRef?._id,
        vendorName: product.vendorRef?.shopName,
        isActive: product.isActive,
        addedAt: item.createdAt,
        notes: item.notes
      };
    });

    res.json({
      success: true,
      items: formattedWishlist,
      count: formattedWishlist.length
    });
  } catch (error) {
    console.error('Error fetching wishlist:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch wishlist',
      error: error.message
    });
  }
};

// Add product to wishlist
const addToWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    // Validate MongoDB ObjectId format
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    // Check if product exists and is active
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (!product.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Product is not available'
      });
    }

    // Check if already in wishlist
    const existingItem = await Wishlist.findOne({ userId, productId })
      .populate({
        path: 'productId',
        select: 'title name price images category subcategory vendorRef isActive',
        populate: {
          path: 'vendorRef',
          select: 'shopName businessCategory'
        }
      });
    
    if (existingItem) {
      // Format the existing item the same way as new items
      const formattedItem = existingItem.productId ? {
        _id: existingItem.productId._id,
        wishId: existingItem._id,
        id: existingItem.productId._id,
        name: existingItem.productId.title || existingItem.productId.name,
        title: existingItem.productId.title || existingItem.productId.name,
        price: existingItem.productId.price,
        image: existingItem.productId.images?.[0] || existingItem.productId.image,
        images: existingItem.productId.images || [existingItem.productId.image],
        category: existingItem.productId.category,
        addedAt: existingItem.createdAt
      } : {
        _id: existingItem.productId || existingItem.productSnapshot?.id,
        wishId: existingItem._id,
        id: existingItem.productId || existingItem.productSnapshot?.id,
        ...existingItem.productSnapshot,
        addedAt: existingItem.createdAt
      };
      
      return res.json({
        success: true,
        message: 'Product already in wishlist',
        item: formattedItem
      });
    }

    // Create snapshot of product at time of adding
    const productSnapshot = {
      name: product.title || product.name,
      title: product.title || product.name,
      price: product.price,
      image: product.images?.[0] || product.image,
      images: product.images || [product.image],
      category: product.category,
      vendorId: product.vendorRef,
      vendorName: product.vendorRef?.shopName || ''
    };

    // Add to wishlist
    const wishlistItem = new Wishlist({
      userId,
      productId,
      productSnapshot,
      notes: req.body.notes || ''
    });

    await wishlistItem.save();

    // Populate for response
    await wishlistItem.populate({
      path: 'productId',
      select: 'title name price images category subcategory vendorRef isActive'
    });

    res.status(201).json({
      success: true,
      message: 'Product added to wishlist',
      item: {
        _id: wishlistItem.productId._id,
        wishId: wishlistItem._id,
        id: wishlistItem.productId._id,
        name: wishlistItem.productId.title || wishlistItem.productId.name,
        title: wishlistItem.productId.title || wishlistItem.productId.name,
        price: wishlistItem.productId.price,
        image: wishlistItem.productId.images?.[0] || wishlistItem.productId.image,
        images: wishlistItem.productId.images || [wishlistItem.productId.image],
        category: wishlistItem.productId.category,
        addedAt: wishlistItem.createdAt
      }
    });
  } catch (error) {
    console.error('Error adding to wishlist:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add product to wishlist',
      error: error.message
    });
  }
};

// Remove product from wishlist
const removeFromWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    const deletedItem = await Wishlist.findOneAndDelete({
      userId,
      productId
    });

    if (!deletedItem) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in wishlist'
      });
    }

    res.json({
      success: true,
      message: 'Product removed from wishlist'
    });
  } catch (error) {
    console.error('Error removing from wishlist:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove product from wishlist',
      error: error.message
    });
  }
};

// Remove by wishlist item ID
const removeWishlistItemById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { wishlistId } = req.params;

    const deletedItem = await Wishlist.findOneAndDelete({
      _id: wishlistId,
      userId
    });

    if (!deletedItem) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found'
      });
    }

    res.json({
      success: true,
      message: 'Item removed from wishlist'
    });
  } catch (error) {
    console.error('Error removing wishlist item:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove wishlist item',
      error: error.message
    });
  }
};

// Check if product is in wishlist
const isInWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    const wishlistItem = await Wishlist.findOne({ userId, productId });

    res.json({
      success: true,
      isInWishlist: !!wishlistItem,
      wishlistId: wishlistItem?._id
    });
  } catch (error) {
    console.error('Error checking wishlist:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check wishlist',
      error: error.message
    });
  }
};

// Clear entire wishlist for user
const clearWishlist = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await Wishlist.deleteMany({ userId });

    res.json({
      success: true,
      message: 'Wishlist cleared',
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Error clearing wishlist:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear wishlist',
      error: error.message
    });
  }
};

// Update wishlist item notes
const updateWishlistItem = async (req, res) => {
  try {
    const userId = req.user.id;
    const { wishlistId } = req.params;
    const { notes } = req.body;

    const wishlistItem = await Wishlist.findOneAndUpdate(
      { _id: wishlistId, userId },
      { notes: notes || '' },
      { new: true }
    ).populate({
      path: 'productId',
      select: 'title name price images category'
    });

    if (!wishlistItem) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found'
      });
    }

    res.json({
      success: true,
      message: 'Wishlist item updated',
      item: wishlistItem
    });
  } catch (error) {
    console.error('Error updating wishlist item:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update wishlist item',
      error: error.message
    });
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  removeWishlistItemById,
  isInWishlist,
  clearWishlist,
  updateWishlistItem
};

