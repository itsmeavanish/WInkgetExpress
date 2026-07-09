import { saveToken, getToken, deleteToken } from "../utils/secureStore";
import { Platform } from "react-native";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE || "https://winkgetexpress-lk56.onrender.com";

async function request(path, { method = "GET", body, auth = false } = {}) {
  // // console.log("API_BASE", API_BASE);
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = await getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    
    // // console.log("request to", `${API_BASE}${path}`, { method, headers, body });
    
    let data;
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch (e) {
      // console.error("Failed to parse JSON response:", text);
      data = { message: text || "Invalid response" };
    }
    
    // // console.log("data from auth service", data);
    
    if (!res.ok) {
      // Handle HTML error responses
      if (data.message && data.message.includes('<!DOCTYPE html>')) {
        const statusText = res.status === 404 ? 'Route not found' : `Server error (${res.status})`;
        throw new Error(statusText);
      }
      const errorMessage = data.message || data.error || `Request failed with status ${res.status}`;
      throw new Error(errorMessage);
    }
    
    return data;
  } catch (error) {
    // console.error("Request error:", error);
    if (error.message) {
      throw error;
    }
    throw new Error(error.message || "Network request failed");
  }
}

export async function registerUser(name, email, password) {
  return await request("/api/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
}

export async function loginUser(email, password) {
  const res = await request("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  // // console.log("real res", res);
  if (res?.token) await saveToken(res.token);
  return res.user;
}

export async function getProfile() {
  const res = await request("/api/auth/profile", { method: "GET", auth: true });
  // // console.log("Profile response:", res);
  if (res && res.user) {
    return res.user;
  }
  if (res && res.success && res.user) {
    return res.user;
  }
  // If user data is at root level
  if (res && res.id) {
    return res;
  }
  throw new Error("Invalid profile response");
}

export async function updateProfile(profileData) {
  const res = await request("/api/auth/profile", {
    method: "PUT",
    body: profileData,
    auth: true,
  });
  
  if (res && res.success) {
    return { success: true, user: res.user };
  }
  return { success: false, error: res?.message || 'Profile update failed' };
}

export async function uploadProfileImage(imageDataURI) {
  return await request("/api/auth/profile/image", {
    method: "POST",
    body: { file: imageDataURI },
    auth: true,
  });
}

export async function logoutUser() {
  await deleteToken();
}
