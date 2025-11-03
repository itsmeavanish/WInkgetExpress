const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { register, login, profile, updateProfile, uploadProfileImage, getBusinessAccess } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/signup', register); // Alias for register endpoint
router.post('/login', login);
// More specific routes first
router.post('/profile/image', authMiddleware, uploadProfileImage);
router.get('/profile', authMiddleware, profile);
router.put('/profile', authMiddleware, updateProfile);

module.exports = router;
