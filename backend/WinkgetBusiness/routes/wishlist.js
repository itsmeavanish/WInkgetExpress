const express = require('express');
const { verifyToken } = require('../middleware/auth');
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  removeWishlistItemById,
  isInWishlist,
  clearWishlist,
  updateWishlistItem
} = require('../controllers/wishlistController');

const router = express.Router();

// All routes require authentication
router.use(verifyToken);

// Get user's wishlist
router.get('/', getWishlist);

// Check if product is in wishlist
router.get('/check/:productId', isInWishlist);

// Add product to wishlist
router.post('/add', addToWishlist);

// Remove product from wishlist by productId
router.delete('/remove/:productId', removeFromWishlist);

// Remove wishlist item by wishlistId
router.delete('/item/:wishlistId', removeWishlistItemById);

// Update wishlist item (e.g., notes)
router.patch('/item/:wishlistId', updateWishlistItem);

// Clear entire wishlist
router.delete('/clear', clearWishlist);

module.exports = router;

