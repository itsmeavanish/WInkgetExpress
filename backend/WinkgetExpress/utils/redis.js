const Redis = require('ioredis');

// --- Redis client with graceful degradation ---
let redis = null;
let redisAvailable = false;

if (process.env.REDIS_HOST || process.env.REDIS_URL) {
  try {
    redis = new Redis(process.env.REDIS_URL || {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      maxRetriesPerRequest: 1,
      retryStrategy(times) {
        if (times > 3) {
          console.warn('[Redis] Max retry attempts reached – running without cache');
          return null; // stop retrying
        }
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });

    redis.on('connect', () => {
      redisAvailable = true;
      // console.log('[Redis] Connected successfully');
    });

    redis.on('error', (err) => {
      redisAvailable = false;
      // Only log once to avoid flooding the console
      if (err.code === 'ECONNREFUSED') {
        console.warn('[Redis] Connection refused – cache disabled, falling back to DB');
      }
    });

    redis.on('close', () => {
      redisAvailable = false;
    });

    // Attempt connection (non-blocking)
    redis.connect().catch(() => {
      redisAvailable = false;
      console.warn('[Redis] Initial connection failed – running without cache');
    });
  } catch (err) {
    console.warn('[Redis] Failed to initialise client:', err.message);
  }
} else {
  // console.log('[Redis] REDIS_HOST or REDIS_URL not configured – cache disabled, falling back to DB');
}

// --- TTL constants (seconds) ---
const TTL_PROFILE = 3600;  // 1 hour
const TTL_STATS   = 1800;  // 30 minutes (increased from 5 to prevent data appearing to vanish)
const TTL_WALLET  = 1800;  // 30 minutes

// --- Key builders ---
const profileKey = (id) => `captain:profile:${id}`;
const statsKey   = (id) => `captain:stats:${id}`;
const walletKey  = (id) => `captain:wallet:${id}`;

// --- Generic helpers ---
async function getCache(key) {
  if (!redisAvailable || !redis) return null;
  try {
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function setCache(key, data, ttl) {
  if (!redisAvailable || !redis) return;
  try {
    await redis.set(key, JSON.stringify(data), 'EX', ttl);
  } catch {
    // silently ignore
  }
}

async function delCache(key) {
  if (!redisAvailable || !redis) return;
  try {
    await redis.del(key);
  } catch {
    // silently ignore
  }
}

// --- Public API ---
const getProfileCache = (captainId) => getCache(profileKey(captainId));
const setProfileCache = (captainId, data) => setCache(profileKey(captainId), data, TTL_PROFILE);

const getStatsCache = (captainId) => getCache(statsKey(captainId));
const setStatsCache = (captainId, data) => setCache(statsKey(captainId), data, TTL_STATS);

const getWalletCache = (captainId) => getCache(walletKey(captainId));
const setWalletCache = (captainId, data) => setCache(walletKey(captainId), data, TTL_WALLET);

/**
 * Clear captain cache.
 * @param {string} captainId
 * @param {'profile'|'stats'|'wallet'|'all'} type
 */
async function clearCaptainCache(captainId, type = 'all') {
  if (!redisAvailable || !redis) return;
  try {
    const keys = [];
    if (type === 'profile' || type === 'all') keys.push(profileKey(captainId));
    if (type === 'stats'   || type === 'all') keys.push(statsKey(captainId));
    if (type === 'wallet'  || type === 'all') keys.push(walletKey(captainId));
    if (keys.length) await redis.del(...keys);
  } catch {
    // silently ignore
  }
}

module.exports = {
  getProfileCache,
  setProfileCache,
  getStatsCache,
  setStatsCache,
  getWalletCache,
  setWalletCache,
  clearCaptainCache,
};
