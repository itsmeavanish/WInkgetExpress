const jwt = require('jsonwebtoken');

if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required');
  process.exit(1);
}

function authMiddleware(req, res, next) {
	try {
		const authHeader = req.headers['authorization'] || '';
		console.log(`[AuthMiddleware] Received Authorization header: "${authHeader}"`);
		
		const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
		console.log(`[AuthMiddleware] Parsed token: "${token}"`);
		
		if (!token || token === 'null' || token === 'undefined') {
			console.warn('[AuthMiddleware] Blocked: No token or token is string "null"/"undefined"');
			return res.status(401).json({ message: 'No token provided' });
		}
		
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		console.log('[AuthMiddleware] Token verified successfully for user:', decoded.id);
		req.user = { id: decoded.id, role: decoded.role };
		next();
	} catch (err) {
		console.error('[AuthMiddleware] Verification failed:', err.message);
		return res.status(401).json({ message: 'Invalid or expired token' });
	}
}

module.exports = authMiddleware;


