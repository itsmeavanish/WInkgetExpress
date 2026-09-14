/**
 * envGuard — single source of truth for boot-critical environment variables.
 *
 * Philosophy:
 * - REQUIRED config (JWT_SECRET, MONGO_URI) fails FAST in production with an
 *   actionable message — never a fog of per-request 500s.
 * - In development a missing secret falls back to an insecure dev-only value
 *   so local boots without .env still work (loudly warned).
 */
function ensureJWTSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'FATAL: JWT_SECRET is not set. Generate one ' +
      "(node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\") " +
      "and set it in your host's environment (Render: Dashboard → Environment)."
    );
    process.exit(1);
  }
  console.warn('[BOOT] JWT_SECRET not set — using an insecure DEV-ONLY fallback. Never use this in production.');
  process.env.JWT_SECRET = 'winkget-dev-only-insecure-secret';
  return process.env.JWT_SECRET;
}

module.exports = { ensureJWTSecret };
