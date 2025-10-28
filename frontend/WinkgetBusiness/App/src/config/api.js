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

  // For Android, we'll try multiple IPs and use the first working one
  if (Platform.OS === "android") {
    console.log("🤖 Android detected - will test multiple IPs");
    return "http://192.168.29.201:5000/api"; // Start with current machine IP
  }

  // iOS simulator / web - use localhost
  console.log("🍎 iOS/Web detected - using localhost");
  return "http://localhost:5000/api";
};

const BASE_URL = getBaseUrl();
console.log("📡 Base API URL:", BASE_URL);
console.log("🌐 Platform:", Platform.OS);
console.log("🔧 Environment URL:", process.env.EXPO_PUBLIC_API_BASE);

// Test connectivity with multiple IPs for Android
const testConnectivity = async () => {
  if (Platform.OS !== "android") {
    // For iOS/Web, just test the current URL
    const baseUrl = BASE_URL.replace("/api", "");
    console.log("🔍 Testing connectivity to:", baseUrl);
    
    try {
      const response = await fetch(`${baseUrl}/health`);
      const data = await response.json();
      console.log("✅ Backend connectivity test:", data);
      console.log("🎯 API Base URL is working correctly:", BASE_URL);
    } catch (error) {
      console.error("❌ Backend connectivity test failed:", error.message);
    }
    return;
  }

  // For Android, test all available IPs
  console.log("🤖 Android detected - testing all available IPs");
  console.log("🔍 Current BASE_URL:", BASE_URL);
  
  const testUrls = [
    "http://192.168.29.201:5000", // Current machine IP (most likely to work)
    "http://10.0.2.2:5000", // Android emulator IP
    "http://10.134.88.162:5000", // Previous machine IP
    "http://localhost:5000", // Localhost fallback
  ];

  for (let i = 0; i < testUrls.length; i++) {
    const testUrl = testUrls[i];
    const apiUrl = `${testUrl}/api`;
    
    console.log(`🔍 Testing IP ${i + 1}/${testUrls.length}: ${testUrl}`);
    
    try {
      const response = await fetch(`${testUrl}/health`, {
        method: 'GET',
        timeout: 5000, // 5 second timeout
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log("✅ Connectivity test successful:", data);
        console.log("🎯 Switching to working URL:", apiUrl);
        updateBaseURL(apiUrl);
        return; // Exit on first successful connection
      } else {
        console.log(`❌ IP ${testUrl} returned status: ${response.status}`);
      }
    } catch (error) {
      console.log(`❌ IP ${testUrl} failed:`, error.message);
      if (i === testUrls.length - 1) {
        console.error("🚨 All IP addresses failed! Check if backend server is running.");
        console.error("🔍 Last error details:", {
          baseURL: apiUrl,
          code: error.code,
          message: error.message,
          response: error.response,
          status: error.status
        });
      }
    }
  }
};

// Run connectivity test
testConnectivity();

// 🚀 Create Axios instance with dynamic base URL
let currentBaseURL = BASE_URL;

const api = axios.create({
  baseURL: currentBaseURL,
  timeout: 15000, // Increased timeout for network issues
  headers: {
    "Content-Type": "application/json",
  },
});

// Function to update base URL dynamically
const updateBaseURL = (newURL) => {
  currentBaseURL = newURL;
  api.defaults.baseURL = newURL;
  console.log("🔄 Updated API base URL to:", newURL);
};

// Function to manually test and switch to working IP
const findWorkingIP = async () => {
  if (Platform.OS !== 'android') {
    console.log("🔍 Non-Android platform, skipping IP testing");
    return currentBaseURL;
  }

  console.log("🔍 Manually testing all IPs to find working connection...");
  
  const testUrls = [
    "http://192.168.29.201:5000",
    "http://10.0.2.2:5000",
    "http://10.134.88.162:5000", 
    "http://localhost:5000",
  ];

  for (const testUrl of testUrls) {
    try {
      console.log(`🔍 Testing: ${testUrl}`);
      const response = await fetch(`${testUrl}/health`, { timeout: 5000 });
      
      if (response.ok) {
        const data = await response.json();
        const apiUrl = `${testUrl}/api`;
        console.log("✅ Found working IP:", apiUrl);
        updateBaseURL(apiUrl);
        return apiUrl;
      }
    } catch (error) {
      console.log(`❌ ${testUrl} failed:`, error.message);
    }
  }
  
  console.error("🚨 No working IP found!");
  return null;
};

// Alternative IP addresses for Android emulator
const ANDROID_IP_ALTERNATIVES = [
  "http://192.168.29.201:5000/api", // Current machine IP (most likely to work)
  "http://10.0.2.2:5000/api", // Android emulator IP
  "http://10.134.88.162:5000/api", // Previous machine IP
  "http://localhost:5000/api", // Localhost fallback
];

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

// ⚠️ Response interceptor to handle errors and retry network failures
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Handle network errors with retry logic for Android
    if (error.code === 'ERR_NETWORK' && Platform.OS === 'android') {
      console.log("🔄 Network error detected, attempting to find working IP...");
      
      // Try to find a working IP and retry the request
      const testUrls = [
        "http://192.168.29.201:5000",
        "http://10.0.2.2:5000",
        "http://10.134.88.162:5000", 
        "http://localhost:5000",
      ];
      
      for (const testUrl of testUrls) {
        try {
          const response = await fetch(`${testUrl}/health`, { timeout: 3000 });
          if (response.ok) {
            const newApiUrl = `${testUrl}/api`;
            console.log("✅ Found working IP, switching to:", newApiUrl);
            updateBaseURL(newApiUrl);
            
            // Retry the original request with new URL
            const originalConfig = error.config;
            originalConfig.baseURL = newApiUrl;
            return api.request(originalConfig);
          }
        } catch (testError) {
          console.log(`❌ IP ${testUrl} not working:`, testError.message);
        }
      }
      
      console.error("🚨 No working IP found after network error");
    }
    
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
    REGISTER: "/business/auth/signup",
    LOGIN: "/business/auth/login",
    PROFILE: "/business/auth/me",
    UPDATE_PROFILE: "/business/auth/me",
  },
  VENDORS: {
    LIST: "/business/vendors/public",
    BY_CATEGORY: "/business/vendors/category",
    DETAILS: "/business/vendors/public",
  },
};

export default api;
export { updateBaseURL, findWorkingIP, ANDROID_IP_ALTERNATIVES };
