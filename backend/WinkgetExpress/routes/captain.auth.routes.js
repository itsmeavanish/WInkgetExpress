const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  signupCaptain,
  requestOtp,
  verifyOtpAndLogin,
  loginWithPassword,
  refreshToken
} = require('../controllers/captain.auth.controller');
const { protectCaptain } = require('../middleware/auth.middleware');

// Rate limiter applied ONLY to OTP request (not login/signup/verify)
const otpRequestLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many OTP requests, please try again later' }
});

const router = express.Router();

// POST /api/v1/captain/auth/signup
router.post('/signup', signupCaptain);

// POST /api/v1/captain/auth/login-password
router.post('/login-password', loginWithPassword);

// POST /api/v1/captain/auth/login-otp-request (rate limited)
router.post('/login-otp-request', otpRequestLimiter, requestOtp);

// POST /api/v1/captain/auth/login-otp-verify
router.post('/login-otp-verify', verifyOtpAndLogin);

// POST /api/v1/captain/auth/refresh-token
router.post('/refresh-token', refreshToken);

// Profile endpoint moved to captain.misc.routes.js

module.exports = router;

