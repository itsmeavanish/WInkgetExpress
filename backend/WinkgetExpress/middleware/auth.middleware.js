const jwt = require('jsonwebtoken');
const { Captain } = require('../models/Captain.model');

if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required');
  process.exit(1);
}

const protectCaptain = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Support both new tokens (captainId + role) and legacy tokens (id)
    const captainId = decoded.captainId || decoded.id;

    if (!captainId) {
      return res.status(401).json({ message: 'Invalid token payload' });
    }

    const captain = await Captain.findById(captainId);

    if (!captain) {
      return res.status(401).json({ message: 'Captain not found' });
    }

    req.captain = captain;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

module.exports = { protectCaptain };

