import axios from "axios";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
// netstat -ano | findstr :5000
// 🌐 Get Base API URL from env (single source of truth)
const getBaseUrl = () => {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE;
  if (envUrl) {
    return envUrl.endsWith("/api")
      ? envUrl
      : `${envUrl.replace(/\/$/, "")}/api`;
  }
  // Fallback only if env is not set
  return "http://172.20.33.200:5000/api";
};

// Use a single, immutable base URL across the app
const BASE_URL = getBaseUrl();
console.log("📡 Base API URL:", BASE_URL);

// 🚀 Create Axios instance with a fixed base URL
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// 🔐 Request interceptor to attach auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem("authToken");
      if (token) {
        if (!config.headers) config.headers = {};
        config.headers["Authorization"] = `Bearer ${token}`;
      }
    } catch (error) {
      console.error("Error getting auth token:", error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ⚠️ Response interceptor to handle auth errors (no dynamic URL switching)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem("authToken");
      await AsyncStorage.removeItem("userData");
      console.warn("⚠️ Auth token invalid — user logged out.");
    }
    return Promise.reject(error);
  }
);

// 📁 API Endpoints
export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: "/auth/signup",
    LOGIN: "/auth/login",
    PROFILE: "/business/auth/me",
    UPDATE_PROFILE: "/business/auth/me",
  },
  VENDORS: {
    LIST: "/business/vendors/public",
    BY_CATEGORY: "/business/vendors/category",
    DETAILS: "/business/vendors/public",
    POSTS: {
      CREATE: "/business/vendors/posts",
      UPDATE: "/business/vendors/posts",
      DELETE: "/business/vendors/posts",
    },
  },
  CATEGORIES: {
    PUBLIC: "/business/categories/public",
    LIST: "/business/categories",
  },
};

export default api;
