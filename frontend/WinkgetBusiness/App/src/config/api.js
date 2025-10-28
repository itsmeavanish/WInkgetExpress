import axios from "axios";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
// netstat -ano | findstr :5000
// 🌐 Get Base API URL depending on environment and device
const getBaseUrl = () => {
  // Check for environment variable first
  const envUrl = process.env.EXPO_PUBLIC_API_BASE;

  if (envUrl) {
    return envUrl.endsWith("/api")
      ? envUrl
      : `${envUrl.replace(/\/$/, "")}/api`;
  }

  // Android: use 10.0.2.2 for emulator to access host machine
  if (Platform.OS === "android") {
    console.log("🤖 Android detected - using emulator IP");
    return "http://172.20.33.200:5000/api";
    // return "http://10.0.2.2:5000/api";
  }

  // iOS simulator / web - use localhost
  console.log("🍎 iOS/Web detected - using localhost");
  return "http://localhost:5000/api";
};

const BASE_URL = getBaseUrl();
console.log("📡 Base API URL:", BASE_URL);
console.log("🌐 Platform:", Platform.OS);
console.log("🔧 Environment URL:", process.env.EXPO_PUBLIC_API_BASE);

// Test connectivity with fallback
// Alternative IP addresses for Android emulator
const ANDROID_IP_ALTERNATIVES = [
  //"http://10.0.2.2:5000/api", // Android emulator IP
  "http://172.20.33.200:5000/api",
  "http://10.134.88.162:5000/api", // Machine IP fallback
  "http://localhost:5000/api", // Localhost fallback
];

// Function to update base URL dynamically (function declaration so it's hoisted)
function updateBaseURL(newURL) {
  currentBaseURL = newURL;
  // If api exists, update defaults — some module systems may call this file twice, so guard it
  try {
    if (api && api.defaults) api.defaults.baseURL = newURL;
  } catch (e) {
    // ignore if axios instance isn't created yet
  }
  console.log("🔄 Updated API base URL to:", newURL);
}

// Test connectivity with fallback (tries alternatives sequentially)
const testConnectivity = async () => {
  const baseUrl = BASE_URL.replace("/api", "");
  console.log("🔍 Testing connectivity to:", baseUrl);

  // helper to attempt a candidate base (without /api)
  const tryCandidate = async (candidateBase) => {
    // sanitize candidate (trim whitespace, collapse duplicate dots/colons/slashes)
    let sanitized = String(candidateBase).trim();
    // remove accidental double dots like 10.134.88..162
    sanitized = sanitized.replace(/\.+/g, (m) => (m.length > 1 ? "." : "."));
    // remove duplicate colons (but keep the protocol `http://`)
    sanitized = sanitized.replace(/([^:]):{2,}/g, "$1:");
    // collapse multiple slashes after protocol
    sanitized = sanitized.replace(/(^https?:\/\/)(\/+)/i, (m, p1) => p1);

    console.log("🔬 Trying connectivity candidate (sanitized):", sanitized);
    try {
      // Validate URL format
      try {
        /* eslint-disable no-new */
        new URL(sanitized);
      } catch (urlErr) {
        console.warn(
          "⚠️ Skipping invalid candidate URL:",
          sanitized,
          urlErr.message
        );
        return false;
      }

      const res = await fetch(`${sanitized}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      console.log("✅ Connectivity test successful for:", sanitized, data);
      // switch axios base to candidate + /api
      updateBaseURL(`${sanitized.replace(/\/$/, "")}/api`);
      return true;
    } catch (err) {
      console.warn(
        "⚠️ Connectivity test failed for:",
        sanitized,
        err.message || err
      );
      return false;
    }
  };

  // First try the current base
  const ok = await tryCandidate(baseUrl);
  if (ok) return;

  // If on Android, try the list of alternatives
  if (Platform.OS === "android") {
    console.log("🔄 Android detected — trying alternatives...");
    for (const alt of ANDROID_IP_ALTERNATIVES) {
      const candidate = alt.replace(/\/api\/?$/, "");
      const succeeded = await tryCandidate(candidate);
      if (succeeded) return;
    }
    console.error(
      "❌ All connectivity attempts failed for Android alternatives."
    );
  } else {
    console.error(
      "❌ Connectivity failed for current base and platform is not android."
    );
  }
};

// Run connectivity test (fire-and-forget; errors handled inside)
testConnectivity().catch((e) =>
  console.warn("Connectivity test error:", e.message)
);

// 🚀 Create Axios instance with dynamic base URL
let currentBaseURL = BASE_URL;

const api = axios.create({
  baseURL: currentBaseURL,
  timeout: 15000, // Increased timeout for network issues
  headers: {
    "Content-Type": "application/json",
  },
});

// (updateBaseURL and ANDROID_IP_ALTERNATIVES are declared earlier)

// 🔐 Request interceptor to attach auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem("authToken");
      if (token) {
        if (!config.headers) config.headers = {}; // Ensure headers object exists
        config.headers["Authorization"] = `Bearer ${token}`;
      }
    } catch (error) {
      console.error("Error getting auth token:", error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ⚠️ Response interceptor to handle unauthorized errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid — clear stored data
      await AsyncStorage.removeItem("authToken");
      await AsyncStorage.removeItem("userData");
      console.warn("⚠️ Auth token invalid — user logged out.");
      // You can dispatch a logout or navigation action here if needed
    }
    return Promise.reject(error);
  }
);

// 📁 API Endpoints
export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: "/auth/signup",
    LOGIN: "/auth/login",
    PROFILE: "/auth/profile",
    // UPDATE_PROFILE: "/business/auth/me",
  },
  VENDORS: {
    LIST: "/business/vendors/public",
    BY_CATEGORY: "/business/vendors/category",
    DETAILS: "/business/vendors/public",
  },
  ORDERS: {
    CREATE: "/business/orders/create",
    PAYMENT: "/business/orders/payment",
    GET_BY_ID: "/business/orders",
    GET_USER_ORDERS: "/business/orders/user",
    UPDATE_STATUS: "/business/orders",
    CANCEL: "/business/orders",
    TIMELINE: "/business/orders",
    STATISTICS: "/business/orders/admin/statistics",
    SEARCH: "/business/orders/search/orders",
    EXPORT: "/business/orders/export/orders",
  },
};

export default api;
export { updateBaseURL, ANDROID_IP_ALTERNATIVES };
