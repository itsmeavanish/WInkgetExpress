const express = require('express');
const {
  signupCaptain,
  requestOtp,
  verifyOtpAndLogin,
  loginWithPassword,
  refreshToken
} = require('../controllers/captain.auth.controller');
const { protectCaptain } = require('../middleware/auth.middleware');

const router = express.Router();

// POST /api/v1/captain/auth/signup
router.post('/signup', signupCaptain);

// POST /api/v1/captain/auth/login-password
router.post('/login-password', loginWithPassword);

// POST /api/v1/captain/auth/login-otp-request
router.post('/login-otp-request', requestOtp);

// POST /api/v1/captain/auth/login-otp-verify
router.post('/login-otp-verify', verifyOtpAndLogin);

// POST /api/v1/captain/auth/refresh-token
router.post('/refresh-token', refreshToken);

// Profile endpoint moved to captain.misc.routes.js

module.exports = router;

