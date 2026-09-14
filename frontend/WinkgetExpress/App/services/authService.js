import { saveToken, getToken, deleteToken } from "../utils/secureStore";
import { Platform } from "react-native";
import { API_BASE, getApiBase } from "../config/api";

async function request(path, { method = "GET", body, auth = false, timeoutMs = 12000 } = {}) {
  const baseUrl = getApiBase ? getApiBase() : API_BASE;
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = await getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
    
    let data;
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = { message: text || "Invalid response from server" };
    }
    
    if (!res.ok) {
      if (data.message && data.message.includes('<!DOCTYPE html>')) {
        const statusText = res.status === 404 ? 'Route not found' : `Server error (${res.status})`;
        throw new Error(statusText);
      }
      const errorMessage = data.message || data.error || `Request failed with status ${res.status}`;
      throw new Error(errorMessage);
    }
    
    return data;
  } catch (error) {
    clearTimeout(timer);
    if (error.name === 'AbortError') {
      throw new Error("Connection timed out. Please check if backend is running at " + baseUrl);
    }
    if (error.message) {
      throw error;
    }
    throw new Error("Network request failed. Please check your connection.");
  }
}

// Render free tier can take 30-60s to wake a sleeping instance; auth calls
// must wait through the cold start instead of aborting at the 12s default.
const AUTH_TIMEOUT_MS = 60000;

export async function registerUser(name, email, password, phone) {
  const res = await request("/api/auth/register", {
    method: "POST",
    body: { name, email, password, phone },
    timeoutMs: AUTH_TIMEOUT_MS,
  });
  if (res?.token) await saveToken(res.token);
  return res;
}

export async function loginUser(email, password) {
  const res = await request("/api/auth/login", {
    method: "POST",
    body: { email, password },
    timeoutMs: AUTH_TIMEOUT_MS,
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
