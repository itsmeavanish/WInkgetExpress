import axios from 'axios';
import * as SecureStore from './secureStore';
import { API_CONFIG } from '../config/api';
import { refreshSocketAuth } from './socket';
import { getCached, setCache, invalidateCache, deduplicatedRequest } from './apiCache';

// Re-export cache utilities for use by consumers (e.g., AuthContext on logout)
export { invalidateCache } from './apiCache';

const API_BASE = API_CONFIG.BASE_URL;

// Unauthorized callback for triggering logout from context
let unauthorizedCallback: (() => void) | null = null;
export const setUnauthorizedCallback = (cb: () => void) => { unauthorizedCallback = cb; };

// Create ONE main axios instance for the captain API
// Timeout kept at 15s: the backend runs on Render's free tier and cold-starts
// in ~20-25s after idle. A 30s timeout made every action during a cold start
// look like a dead button (users tapped repeatedly); failing faster + the
// one-shot 25s retry in acceptTrip resolves once the instance has woken.
export const captainApi = axios.create({
  baseURL: `${API_BASE}/api/v1/captain`,
  timeout: 15000,
});

/* * REMOVED captainApi1
 * Using two instances was causing 401 (Unauthorized) errors
 * because setCaptainApiToken only applied to captainApi.
 * All API calls must use the single 'captainApi' instance.
 */

// Function to set auth token (called on login/app load)
export const setCaptainApiToken = (token: string) => {
  captainApi.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

// Function to clear auth token (called on logout)
export const clearCaptainApiToken = () => {
  delete captainApi.defaults.headers.common['Authorization'];
  // Clear all cached data on logout
  invalidateCache();
};

// Helper to get token from SecureStore
const getToken = async (key: string): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
};

// Helper to save token to SecureStore
const saveToken = async (token: string) => {
  await SecureStore.setItemAsync('captainToken', token);
};

// Add request interceptor to include auth token
captainApi.interceptors.request.use(
  async (config) => {
    try {
      // First check if Authorization is already set (by setCaptainApiToken)
      if (config.headers.Authorization) {
        return config;
      }

      // If not, try to get token from SecureStore (as a fallback)
      const token = await SecureStore.getItemAsync('captainToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      // Silently ignore token retrieval errors
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor to handle auth errors with token refresh
// Single-flight: parallel 401s share one refresh call instead of racing.
let refreshInFlight: Promise<string | null> | null = null;

const refreshCaptainToken = async (): Promise<string | null> => {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const currentToken = await getToken('captainToken');
      if (!currentToken) return null;
      const { data } = await axios.post(`${API_BASE}/api/v1/captain/auth/refresh-token`, { token: currentToken });
      if (data?.token) {
        await saveToken(data.token);
        setCaptainApiToken(data.token);
        // Keep the live socket authenticated with the fresh JWT.
        refreshSocketAuth(data.token);
        return data.token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
};

captainApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;

      const freshToken = await refreshCaptainToken();
      if (freshToken) {
        error.config.headers = error.config.headers || {};
        error.config.headers.Authorization = `Bearer ${freshToken}`;
        return captainApi(error.config);
      }

      // Refresh failed — clear storage (defensively: a SecureStore failure
      // must not prevent the logout callback from running) and log out.
      try {
        await SecureStore.deleteItemAsync('captainToken');
        await SecureStore.deleteItemAsync('captainProfile');
      } catch { /* storage failure must not block logout */ }
      clearCaptainApiToken();
      unauthorizedCallback?.();
    }
    return Promise.reject(error);
  }
);

// API methods
export const captainAuthApi = {
  signup: (data: any) => captainApi.post('/auth/signup', data),
  loginPassword: async (data: any) => {
    // Clear stale caches from any previous session
    invalidateCache();
    return captainApi.post('/auth/login-password', data);
  },
  requestOtp: (data: any) => captainApi.post('/auth/login-otp-request', data),
  verifyOtp: async (data: any) => {
    // Clear stale caches from any previous session on successful login
    invalidateCache();
    return captainApi.post('/auth/login-otp-verify', data);
  },
};

// --- Cache TTL constants (milliseconds) ---
const CACHE_TTL = {
  STATS: 30_000,       // 30 seconds
  EARNINGS: 60_000,    // 60 seconds
  PROFILE: 300_000,    // 5 minutes
  ALL_TRIPS: 30_000,   // 30 seconds (per page)
  WALLET: 60_000,      // 60 seconds
} as const;

export const captainTripApi = {
  getNearbyTrips: (params: any) => captainApi.get('/trips/nearby-trips', { params }),

  // Active trip restore (app relaunch persistence)
  getActiveTrip: () => captainApi.get('/trips/active-trip'),

  // Chat (ride-scoped user <-> captain)
  getChatHistory: (tripId: string) => captainApi.get(`/trips/chat/${tripId}`),
  sendChatMessage: (tripId: string, text: string) =>
    captainApi.post(`/trips/chat/${tripId}`, { text }),

  // --- Mutations with cache invalidation ---

  acceptTrip: async (tripId: string, tripType: string = 'transport') => {
    const url = `/trips/${tripType}/${tripId}/accept`;
    try {
      const response = await captainApi.post(url);
      invalidateCache('stats');
      return response;
    } catch (error: any) {
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        const retryResponse = await captainApi.post(url, undefined, { timeout: 45000 });
        invalidateCache('stats');
        return retryResponse;
      }
      throw error;
    }
  },

  reachedPickup: (tripId: string, tripType: string = 'transport') => captainApi.post(`/trips/${tripType}/${tripId}/reached-pickup`),

  verifyOtp: (tripId: string, tripType: string, data: any) => captainApi.post(`/trips/${tripType}/${tripId}/verify-otp`, data),

  reachedDestination: async (tripId: string, tripType: string = 'transport', data?: any) => {
    const response = await captainApi.post(`/trips/${tripType}/${tripId}/reached-destination`, data);
    // Trip complete — invalidate stats, earnings, and wallet caches
    invalidateCache('stats');
    invalidateCache('earnings');
    invalidateCache('wallet');
    return response;
  },

  verifyDropOtp: async (tripId: string, tripType: string, data: any) => {
    const response = await captainApi.post(`/trips/${tripType}/${tripId}/verify-drop-otp`, data);
    invalidateCache('stats');
    invalidateCache('earnings');
    invalidateCache('wallet');
    return response;
  },

  resendOtp: (tripId: string, tripType: string, data: any) => captainApi.post(`/trips/${tripType}/${tripId}/resend-otp`, data),

  // --- Cached & deduplicated GET endpoints ---

  getEarnings: () => deduplicatedRequest('earnings', async () => {
    const cached = getCached<any>('earnings', CACHE_TTL.EARNINGS);
    if (cached) return { data: cached, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    const response = await captainApi.get('/earnings');
    setCache('earnings', response.data);
    return response;
  }),

  getTransactions: () => captainApi.get('/transactions'),

  getProfile: () => deduplicatedRequest('profile', async () => {
    const cached = getCached<any>('profile', CACHE_TTL.PROFILE);
    if (cached) return { data: cached, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    const response = await captainApi.get('/profile');
    setCache('profile', response.data);
    return response;
  }),

  updateProfile: (data: any) => {
    invalidateCache('profile');
    return captainApi.put('/profile', data);
  },

  updatePushToken: (token: string) => captainApi.put('/push-token', { token }),

  getWalletBalance: () => deduplicatedRequest('wallet', async () => {
    const cached = getCached<any>('wallet', CACHE_TTL.WALLET);
    if (cached) return { data: cached, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    const response = await captainApi.get('/trips/wallet/balance');
    setCache('wallet', response.data);
    return response;
  }),

  getWalletTransactions: () => captainApi.get('/wallet/transactions'),

  getCaptainStats: () => deduplicatedRequest('stats', async () => {
    const cached = getCached<any>('stats', CACHE_TTL.STATS);
    if (cached) return { data: cached, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    const response = await captainApi.get('/stats');
    setCache('stats', response.data);
    return response;
  }),

  getTripDetails: (tripId: string) => captainApi.get(`/trips/details/${tripId}`),

  getAllTrips: (page = 1, limit = 50) => deduplicatedRequest(`allTrips_p${page}`, async () => {
    const cacheKey = `allTrips_p${page}_l${limit}`;
    const cached = getCached<any>(cacheKey, CACHE_TTL.ALL_TRIPS);
    if (cached) return { data: cached, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    const response = await captainApi.get(`/trips/all-trips?page=${page}&limit=${limit}`);
    setCache(cacheKey, response.data);
    return response;
  }),
};

// Helper to upload a document
export const captainTripApiUploadDocument = (type: string, fileDataUri: string) =>
  captainApi.post(`/documents/${type}`, { file: fileDataUri });
