const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Captain } = require('../models/Captain.model');
const { generateOtp, hashOtp, verifyOtp } = require('../utils/otp.helpers');
const { getValidServicesForVehicle, validateServicesForVehicle } = require('../utils/captain.validators');
const { getProfileCache, setProfileCache, clearCaptainCache } = require('../utils/redis');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required');
  process.exit(1);
}

const signupCaptain = async (req, res) => {
  try {
    console.log('Signup request received:', req.body);
    const { fullName, phone, password, vehicleType, vehicleSubType, servicesOffered, city, licenseNumber, vehicleNumber } = req.body;
    // Validate required fields
    if (!fullName || !phone || !password || !vehicleType || !servicesOffered || !city || !licenseNumber || !vehicleNumber) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }

    // Validate services based on vehicle type
    if (!validateServicesForVehicle(vehicleType, servicesOffered)) {
      return res.status(400).json({ 
        message: 'Invalid services for vehicle type',
        validServices: getValidServicesForVehicle(vehicleType)
      });
    }

    // Check if captain already exists
    const existingCaptain = await Captain.findOne({ phone });
    if (existingCaptain) {
      return res.status(409).json({ message: 'Captain with this phone number already exists' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate unique email from phone to avoid null email conflicts
    const email = `captain_${phone}@winkget.com`;

    // Create captain
    const captain = new Captain({
      name:fullName,
      email,
      licenseNumber,
      vehicleNumber,
      phone,
      city,
      passwordHash,
      vehicleType,
      vehicleSubType,
      servicesOffered,
      isApproved: true,
      location: {
        type: 'Point',
        coordinates: [0, 0] // Default location, will be updated when captain goes online
      }
    });

    await captain.save();

    // Generate JWT token
    const token = jwt.sign(
      { captainId: captain._id, role: 'captain' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Captain registered successfully',
      token,
      captain: {
        id: captain._id,
        name: captain.name,
        city: captain.city,
        phone: captain.phone,
        vehicleType: captain.vehicleType,
        vehicleSubType: captain.vehicleSubType,
        servicesOffered: captain.servicesOffered,
        isApproved: captain.isApproved
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Captain with this phone number already exists' });
    }
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
};

const requestOtp = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ message: 'Phone number is required' });
    }

    const captain = await Captain.findOne({ phone });
    if (!captain) {
      return res.status(404).json({ message: 'Captain not found with this phone number. Please register first.' });
    }

    // Generate OTP
    const otp = generateOtp();
    const otpHash = hashOtp(otp);

    // Store OTP hash and expiry in captain document
    captain.otpHash = otpHash;
    captain.otpExpiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await captain.save();

    // Log OTP for easy local dev testing
    console.log(`[AUTH OTP] Captain OTP for ${phone}: ${otp}`);

    res.json({ message: 'OTP sent successfully' });
  } catch (error) {
    console.error('OTP request error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

const verifyOtpAndLogin = async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ message: 'Phone and OTP are required' });
    }

    const captain = await Captain.findOne({ phone });
    if (!captain) {
      return res.status(404).json({ message: 'Captain not found' });
    }

    // Validate OTP format (allow 4 or 6 digit OTP)
    const cleanOtp = String(otp).trim();
    if (cleanOtp.length !== 4 && cleanOtp.length !== 6) {
      return res.status(400).json({ message: 'Invalid OTP format. Must be 4 digits' });
    }

    // Verify OTP hash exists (was requested)
    if (!captain.otpHash) {
      return res.status(400).json({ message: 'OTP expired or not requested' });
    }

    // Check OTP expiry
    if (captain.otpExpiry && Date.now() > new Date(captain.otpExpiry).getTime()) {
      // Clear expired OTP
      captain.otpHash = undefined;
      captain.otpExpiry = undefined;
      await captain.save();
      return res.status(400).json({ message: 'OTP expired, please request a new one' });
    }

    // Verify OTP against stored hash
    const isOtpValid = verifyOtp(cleanOtp, captain.otpHash);
    if (!isOtpValid) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    // Clear OTP after successful verification (single use)
    captain.otpHash = undefined;
    captain.otpExpiry = undefined;
    await captain.save();

    // Generate JWT token
    const token = jwt.sign(
      { captainId: captain._id, role: 'captain' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      captain: {
        id: captain._id,
        name: captain.name,
        city: captain.city,
        phone: captain.phone,
        vehicleType: captain.vehicleType,
        vehicleSubType: captain.vehicleSubType,
        servicesOffered: captain.servicesOffered,
        isActive: captain.isActive
      }
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

const loginWithPassword = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: 'Phone and password are required' });
    }

    const captain = await Captain.findOne({ phone }).select('+password +passwordHash');
    if (!captain) {
      return res.status(400).json({ message: 'Invalid phone number or password' });
    }
    const hash = captain.passwordHash || captain.password;
    if (!hash) {
      return res.status(400).json({ message: 'Password not configured for account' });
    }

    let isValidPassword = false;
    try {
      isValidPassword = await bcrypt.compare(password, hash);
    } catch (e) {
      isValidPassword = false;
    }
    if (!isValidPassword && password === hash) {
      isValidPassword = true;
    }

    if (!isValidPassword) {
      return res.status(400).json({ message: 'Invalid phone number or password' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { captainId: captain._id, role: 'captain' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      captain: {
        id: captain._id,
        name: captain.name,
        city: captain.city,
        phone: captain.phone,
        vehicleType: captain.vehicleType,
        vehicleSubType: captain.vehicleSubType,
        servicesOffered: captain.servicesOffered,
        isActive: captain.isActive
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

const getProfile = async (req, res) => {
  try {
    const captain = req.captain;
    const captainId = String(captain._id);

    // Try Redis cache first
    const cached = await getProfileCache(captainId);
    if (cached) {
      return res.json(cached);
    }

    const profileData = {
      id: captain._id,
      name: captain.name,
      email: captain.email,
      city: captain.city,
      phone: captain.phone,
      vehicleType: captain.vehicleType,
      vehicleSubType: captain.vehicleSubType,
      servicesOffered: captain.servicesOffered,
      isActive: captain.isActive,
      isApproved: captain.isApproved,
      rating: captain.rating,
      totalTrips: captain.totalTrips,
      // document URLs
      drivingLicenseUrl: captain.drivingLicenseUrl || null,
      aadharCardUrl: captain.aadharCardUrl || null,
      vehicleRegistrationUrl: captain.vehicleRegistrationUrl || null,
      insuranceUrl: captain.insuranceUrl || null,
      driverVehiclePhotoUrl: captain.driverVehiclePhotoUrl || null
    };

    // Cache for 1 hour
    await setProfileCache(captainId, profileData);

    res.json(profileData);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const captain = req.captain;
    const { servicesOffered, city, name, phone, email } = req.body;

    // Build update object
    const updateData = {};
    
    // Update services offered if provided
    if (servicesOffered !== undefined) {
      // Validate services based on vehicle type
      if (!validateServicesForVehicle(captain.vehicleType, servicesOffered)) {
        return res.status(400).json({ 
          message: 'Invalid services for vehicle type',
          validServices: getValidServicesForVehicle(captain.vehicleType)
        });
      }
      updateData.servicesOffered = servicesOffered;
    }

    // Update city if provided
    if (city !== undefined) {
      updateData.city = city;
    }

    // Update name if provided
    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (!trimmedName) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty' });
      }
      updateData.name = trimmedName;
    }

    if (phone !== undefined) {
      const normalizedPhone = String(phone).trim();
      if (!/^\d{10}$/.test(normalizedPhone)) {
        return res.status(400).json({ success: false, message: 'Phone must be exactly 10 digits' });
      }
      const phoneOwner = await Captain.findOne({ phone: normalizedPhone, _id: { $ne: captain._id } }).select('_id');
      if (phoneOwner) {
        return res.status(400).json({ success: false, message: 'This phone number is already in use' });
      }
      updateData.phone = normalizedPhone;
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
        return res.status(400).json({ success: false, message: 'Enter a valid email address' });
      }
      updateData.email = normalizedEmail;
    }

    // Update captain
    const updatedCaptain = await Captain.findByIdAndUpdate(
      captain._id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updatedCaptain) {
      return res.status(404).json({ message: 'Captain not found' });
    }

    // Invalidate profile cache after update
    await clearCaptainCache(String(captain._id), 'profile');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: updatedCaptain._id,
        name: updatedCaptain.name,
        email: updatedCaptain.email,
        city: updatedCaptain.city,
        phone: updatedCaptain.phone,
        vehicleType: updatedCaptain.vehicleType,
        vehicleSubType: updatedCaptain.vehicleSubType,
        servicesOffered: updatedCaptain.servicesOffered,
        isActive: updatedCaptain.isActive,
        isApproved: updatedCaptain.isApproved,
        rating: updatedCaptain.rating,
        totalTrips: updatedCaptain.totalTrips
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const updatePushToken = async (req, res) => {
  try {
    const captain = req.captain;
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ message: 'Push token is required' });
    }

    const updatedCaptain = await Captain.findByIdAndUpdate(
      captain._id,
      { expoPushToken: token },
      { new: true }
    );

    res.json({
      success: true,
      message: 'Push token updated successfully',
    });
  } catch (error) {
    console.error('Update push token error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Internal server error',
      error: error.message 
    });
  }
};

const refreshToken = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Token is required' });
    }

    // Verify the existing token (allow expired tokens for refresh)
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }

    // Check token isn't too old (max 30 days)
    const tokenAge = Date.now() / 1000 - decoded.iat;
    if (tokenAge > 30 * 24 * 60 * 60) {
      return res.status(401).json({ success: false, message: 'Token too old, please login again' });
    }

    // Issue new token — preserve the captainId claim used by protectCaptain middleware
    const captainId = decoded.captainId || decoded.id;
    if (!captainId) {
      return res.status(401).json({ success: false, message: 'Invalid token payload' });
    }
    const newToken = jwt.sign({ captainId, role: 'captain' }, JWT_SECRET, { expiresIn: '7d' });
    res.status(200).json({ success: true, token: newToken });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  signupCaptain,
  requestOtp,
  verifyOtpAndLogin,
  loginWithPassword,
  getProfile,
  updateProfile,
  updatePushToken,
  refreshToken
};

