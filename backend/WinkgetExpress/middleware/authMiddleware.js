const jwt = require('jsonwebtoken');

if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required');
  process.exit(1);
}

function authMiddleware(req, res, next) {
	try {
		const authHeader = req.headers['authorization'] || '';

		const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

		// Issue #9: Removed console.log of the raw Authorization header and parsed
		// JWT token — logging bearer tokens allows full account takeover from logs.

		if (!token || token === 'null' || token === 'undefined') {
			return res.status(401).json({ message: 'No token provided' });
		}

		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		req.user = { id: decoded.id, role: decoded.role };
		next();
	} catch (err) {
		return res.status(401).json({ message: 'Invalid or expired token' });
	}
}

module.exports = authMiddleware;


