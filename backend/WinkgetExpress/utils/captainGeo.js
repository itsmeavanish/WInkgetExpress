const Redis = require('ioredis');
const { Captain } = require('../models/Captain.model');

// --- Redis client (reuse env from redis.js, but separate instance for GEO ops) ---
let redis = null;
let geoAvailable = false;

const GEO_KEY = 'captains:geo:available';
const META_PREFIX = 'captain:geo:meta:';

// Configurable thresholds
const CONFIG = {
  searchRadiusKm: 10,
  locationFreshnessMs: 120000, // 2 minutes — locations older than this are considered stale
  candidateLimit: 20,
};

function initGeoRedis() {
  if (redis) return;
  if (!process.env.REDIS_HOST && !process.env.REDIS_URL) {
    console.warn('[CaptainGeo] REDIS_HOST/REDIS_URL not configured — GEO discovery disabled');
    return;
  }
  try {
    redis = new Redis(process.env.REDIS_URL || {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      maxRetriesPerRequest: 1,
      retryStrategy(times) {
        if (times > 3) {
          console.warn('[CaptainGeo] Max retry attempts reached — GEO disabled');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });

    redis.on('connect', () => {
      geoAvailable = true;
    });
    redis.on('error', (err) => {
      geoAvailable = false;
      if (err.code === 'ECONNREFUSED') {
        console.warn('[CaptainGeo] Connection refused — GEO disabled');
      }
    });
    redis.on('close', () => {
      geoAvailable = false;
    });

    redis.connect().catch(() => {
      geoAvailable = false;
      console.warn('[CaptainGeo] Initial connection failed — GEO disabled');
    });
  } catch (err) {
    console.warn('[CaptainGeo] Failed to init:', err.message);
  }
}

function isGeoAvailable() {
  return geoAvailable && redis !== null;
}

// --- Core GEO operations ---

/**
 * Add or update a captain's position in the GEO set.
 * Only call this when the captain is confirmed available (online + approved + no active ride).
 * Also stores metadata (timestamp, vehicleType, vehicleSubType) for freshness/filtering.
 */
async function addCaptainLocation(captainId, lng, lat, meta = {}) {
  if (!isGeoAvailable()) return;
  try {
    const pipeline = redis.pipeline();
    pipeline.geoadd(GEO_KEY, lng, lat, String(captainId));
    pipeline.set(
      `${META_PREFIX}${captainId}`,
      JSON.stringify({
        ts: Date.now(),
        vehicleType: meta.vehicleType || null,
        vehicleSubType: meta.vehicleSubType || null,
      }),
      'EX',
      Math.ceil(CONFIG.locationFreshnessMs / 1000) * 2 // TTL = 2x freshness threshold
    );
    await pipeline.exec();
  } catch (err) {
    console.error('[CaptainGeo] addCaptainLocation error:', err.message);
  }
}

/**
 * Remove a captain from the GEO set (offline, ride accepted, stale, session expired).
 */
async function removeCaptainLocation(captainId) {
  if (!isGeoAvailable()) return;
  try {
    const pipeline = redis.pipeline();
    pipeline.zrem(GEO_KEY, String(captainId));
    pipeline.del(`${META_PREFIX}${captainId}`);
    await pipeline.exec();
  } catch (err) {
    console.error('[CaptainGeo] removeCaptainLocation error:', err.message);
  }
}

/**
 * Find nearby captains within a radius using Redis GEOSEARCH.
 * Returns raw candidate IDs — DOES NOT guarantee availability.
 * Caller MUST verify authoritative state (online, available, no active ride, fresh location).
 *
 * @param {number} lng - Search center longitude
 * @param {number} lat - Search center latitude
 * @param {object} [opts] - Options
 * @param {number} [opts.radiusKm] - Search radius in km (default: CONFIG.searchRadiusKm)
 * @param {number} [opts.limit] - Max candidates (default: CONFIG.candidateLimit)
 * @param {string} [opts.vehicleType] - Filter by vehicle type
 * @param {string} [opts.vehicleSubType] - Filter by vehicle sub-type
 * @returns {Promise<Array<{captainId: string, distance: number}>>} Candidates sorted by distance
 */
async function findNearbyCaptains(lng, lat, opts = {}) {
  const radiusKm = opts.radiusKm || CONFIG.searchRadiusKm;
  const limit = opts.limit || CONFIG.candidateLimit;
  const now = Date.now();

  // Fallback to MongoDB if Redis GEO unavailable
  if (!isGeoAvailable()) {
    return _mongoFallbackNearby(lng, lat, radiusKm, limit, opts);
  }

  try {
    // GEOSEARCH key FROMLONLAT lng lat BYRADIUS radius km ASC COUNT limit WITHDIST
    const results = await redis.geosearch(
      GEO_KEY,
      'FROMLONLAT', lng, lat,
      'BYRADIUS', radiusKm, 'km',
      'ASC',
      'COUNT', limit * 2, // fetch more than limit to account for filtering
      'WITHDIST'
    );

    if (!results || results.length === 0) {
      return [];
    }

    // GEOSEARCH with WITHDIST returns: [[member, distance], [member, distance], ...]
    // But ioredis may return flat array depending on version — handle both
    const candidates = [];
    if (Array.isArray(results[0])) {
      for (const [member, dist] of results) {
        candidates.push({ captainId: member, distance: parseFloat(dist) });
      }
    } else {
      // Flat: [member1, dist1, member2, dist2, ...]
      for (let i = 0; i < results.length; i += 2) {
        candidates.push({ captainId: results[i], distance: parseFloat(results[i + 1]) });
      }
    }

    // Filter by metadata (freshness + vehicle type)
    const filtered = await _filterByMeta(candidates, now, opts);
    return filtered.slice(0, limit);
  } catch (err) {
    console.error('[CaptainGeo] findNearbyCaptains error:', err.message);
    // Fallback to MongoDB
    return _mongoFallbackNearby(lng, lat, radiusKm, limit, opts);
  }
}

/**
 * Verify candidates against authoritative DB state.
 * This is the MANDATORY second-pass after Redis GEO discovery.
 * Returns only captains that are truly available RIGHT NOW.
 *
 * @param {Array<{captainId: string, distance: number}>} candidates - From findNearbyCaptains
 * @param {object} [opts] - Additional filters
 * @param {string} [opts.vehicleType] - Required vehicle type
 * @param {string} [opts.vehicleSubType] - Required vehicle sub-type
 * @param {string[]} [opts.excludeIds] - Captain IDs to exclude (e.g. already rejected)
 * @returns {Promise<Array<{captain: object, distance: number}>>} Verified available captains
 */
async function verifyCandidates(candidates, opts = {}) {
  if (!candidates || candidates.length === 0) return [];

  const ids = candidates.map(c => c.captainId);
  const distanceMap = new Map(candidates.map(c => [c.captainId, c.distance]));

  // Exclude already-rejected captains
  const excludeSet = new Set((opts.excludeIds || []).map(String));
  const queryIds = ids.filter(id => !excludeSet.has(id));
  if (queryIds.length === 0) return [];

  const query = {
    _id: { $in: queryIds },
    isActive: true,
    isApproved: true,
    activeTrips: 0,
  };

  if (opts.vehicleType) {
    query.vehicleType = opts.vehicleType;
  }
  if (opts.vehicleSubType) {
    query.vehicleSubType = opts.vehicleSubType;
  }

  try {
    const captains = await Captain.find(query)
      .select('_id name fullName phone vehicleType vehicleSubType rating location expoPushToken servicesOffered')
      .lean();

    // Map results back with distance, preserving distance-sorted order
    const captainMap = new Map(captains.map(c => [c._id.toString(), c]));
    const verified = [];
    for (const id of queryIds) {
      const captain = captainMap.get(id);
      if (captain) {
        verified.push({
          captain,
          distance: distanceMap.get(id) || 0,
        });
      }
    }

    // Remove stale captains from GEO set (they passed GEO but failed DB verification)
    const verifiedIds = new Set(verified.map(v => v.captain._id.toString()));
    for (const id of queryIds) {
      if (!verifiedIds.has(id)) {
        removeCaptainLocation(id); // async, fire-and-forget
      }
    }

    return verified;
  } catch (err) {
    console.error('[CaptainGeo] verifyCandidates error:', err.message);
    return [];
  }
}

// --- Internal helpers ---

async function _filterByMeta(candidates, now, opts) {
  if (candidates.length === 0) return [];

  const metaKeys = candidates.map(c => `${META_PREFIX}${c.captainId}`);
  let metaValues;
  try {
    metaValues = await redis.mget(...metaKeys);
  } catch {
    return candidates; // If meta fetch fails, return unfiltered (DB verify will catch)
  }

  const filtered = [];
  for (let i = 0; i < candidates.length; i++) {
    const raw = metaValues[i];
    if (!raw) {
      // No metadata — stale entry, remove from GEO set
      removeCaptainLocation(candidates[i].captainId);
      continue;
    }

    let meta;
    try {
      meta = JSON.parse(raw);
    } catch {
      continue;
    }

    // Freshness check
    if (now - meta.ts > CONFIG.locationFreshnessMs) {
      removeCaptainLocation(candidates[i].captainId);
      continue;
    }

    // Vehicle type filter
    if (opts.vehicleType && meta.vehicleType !== opts.vehicleType) continue;
    if (opts.vehicleSubType && meta.vehicleSubType && meta.vehicleSubType !== opts.vehicleSubType) continue;

    filtered.push(candidates[i]);
  }

  return filtered;
}

async function _mongoFallbackNearby(lng, lat, radiusKm, limit, opts) {
  try {
    const query = {
      isActive: true,
      isApproved: true,
      activeTrips: 0,
      location: {
        $nearSphere: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radiusKm * 1000,
        },
      },
    };
    if (opts.vehicleType) query.vehicleType = opts.vehicleType;
    if (opts.vehicleSubType) query.vehicleSubType = opts.vehicleSubType;

    const captains = await Captain.find(query)
      .select('_id name fullName phone vehicleType vehicleSubType rating location expoPushToken servicesOffered')
      .limit(limit)
      .lean();

    return captains.map((c, i) => ({
      captainId: c._id.toString(),
      distance: null, // Distance not available from this path
    }));
  } catch (err) {
    console.error('[CaptainGeo] MongoDB fallback error:', err.message);
    return [];
  }
}

// --- Exported config for external use ---
function getConfig() {
  return { ...CONFIG };
}

function updateConfig(overrides) {
  if (overrides.searchRadiusKm != null) CONFIG.searchRadiusKm = overrides.searchRadiusKm;
  if (overrides.locationFreshnessMs != null) CONFIG.locationFreshnessMs = overrides.locationFreshnessMs;
  if (overrides.candidateLimit != null) CONFIG.candidateLimit = overrides.candidateLimit;
}

module.exports = {
  initGeoRedis,
  isGeoAvailable,
  addCaptainLocation,
  removeCaptainLocation,
  findNearbyCaptains,
  verifyCandidates,
  getConfig,
  updateConfig,
  GEO_KEY,
  META_PREFIX,
};
