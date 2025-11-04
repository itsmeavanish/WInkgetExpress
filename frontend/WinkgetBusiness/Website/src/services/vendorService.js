import { API_BASE_URL, endpoints } from "../apiConfig.js";
import { uploadImageToCloudinary } from "../utils/cloudinary.js";

function authHeaders() {
  const token = localStorage.getItem("wb_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const headers = { ...authHeaders(), ...(options.headers || {}) };
  // If sending a JSON body and Content-Type isn't set, default to application/json
  try {
    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    if (
      options.body &&
      !isFormData &&
      !Object.keys(headers).some((h) => h.toLowerCase() === "content-type")
    ) {
      headers["Content-Type"] = "application/json";
    }
  } catch (e) {
    // ignore environment differences
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include", // Include cookies for authentication
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    // attach any validation errors or full response for UI debugging
    try {
      err.details = data.errors || data;
    } catch (e) {
      err.details = data;
    }
    throw err;
  }
  return data;
}

// Vendor Authentication Services
export async function vendorSignup(vendorData, isForm = false) {
  const data = await request(`${endpoints.business.auth.signup}/vendor`, {
    method: "POST",
    body: isForm ? vendorData : JSON.stringify(vendorData),
    headers: isForm ? {} : { "Content-Type": "application/json" },
  });
  // Cookie is set by backend; persist only non-sensitive user info locally
  localStorage.setItem("wb_user", JSON.stringify(data.user));
  return data.user;
}

export async function vendorLogin({ email, password }) {
  const data = await request(endpoints.business.auth.login, {
    method: "POST",
    body: JSON.stringify({ email, password, role: "vendor" }),
  });
  // Cookie is set by backend; persist only non-sensitive user info locally
  localStorage.setItem("wb_user", JSON.stringify(data.user));
  return data.user;
}

// Vendor Profile Services
export async function getVendorProfile() {
  return request(`${endpoints.business.vendors}/profile`);
}

export async function updateVendorProfile(profileData) {
  return request(`${endpoints.business.vendors}/profile`, {
    method: "PUT",
    body: JSON.stringify(profileData),
  });
}

// Persist updated vendor to localStorage helper (used by UI after update)
export function persistVendorLocally(vendor) {
  try {
    if (vendor) localStorage.setItem("wb_user", JSON.stringify(vendor));
  } catch (e) {
    console.warn("Failed to persist vendor locally", e);
  }
}

export async function getVendorStats() {
  return request(`${endpoints.business.vendors}/stats`);
}

// Document Management
export async function uploadVendorDocument(documentData) {
  return request(`${endpoints.business.vendors}/documents`, {
    method: "POST",
    body: JSON.stringify(documentData),
  });
}

// Image Management
export async function uploadVendorImage(file, imageType) {
  // Upload to Cloudinary using frontend utility
  const result = await uploadImageToCloudinary(file);
  return {
    url: result.url || result, // Handle both object and string returns
    public_id: result.public_id,
  };
}

export async function updateVendorImages(imageData) {
  return request(`${endpoints.business.vendors}/images`, {
    method: "PUT",
    body: JSON.stringify(imageData),
  });
}

// Public Vendor Services (no authentication required)
export async function getPublicVendors(filters = {}) {
  const url = new URL(`${API_BASE_URL}${endpoints.business.vendors}/public`);
  Object.entries(filters).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  const res = await fetch(url, { credentials: "include" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Failed to fetch vendors");
  return data;
}

// Logout and clear local session artifacts
export async function vendorLogout() {
  try {
    await request(endpoints.business.auth.logout, { method: "POST" });
  } finally {
    // Clear any local remnants regardless of server result
    try {
      localStorage.removeItem("wb_token");
    } catch {}
    try {
      localStorage.removeItem("wb_user");
    } catch {}
  }
}

export async function getPublicVendorProfile(
  vendorId,
  includeProducts = false
) {
  const url = new URL(
    `${API_BASE_URL}${endpoints.business.vendors}/public/${vendorId}`
  );
  if (includeProducts) url.searchParams.set("includeProducts", "true");

  const res = await fetch(url, { credentials: "include" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch vendor profile");
  return data;
}

export async function getVendorsByCategory(category, filters = {}) {
  const url = new URL(
    `${API_BASE_URL}${endpoints.business.vendors}/public/category/${category}`
  );
  Object.entries(filters).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  const res = await fetch(url, { credentials: "include" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch vendors by category");
  return data;
}

// Business Posts Management
export async function addBusinessPost(postData, imageFile) {
  const formData = new FormData();
  formData.append("title", postData.title);
  if (postData.description) formData.append("description", postData.description);
  if (imageFile) {
    formData.append("image", imageFile);
  } else if (postData.image) {
    formData.append("image", postData.image);
  }

  const token = localStorage.getItem("wb_token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  // Don't set Content-Type - let browser set it with boundary for FormData

  const res = await fetch(`${API_BASE_URL}${endpoints.business.vendors}/posts`, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.details = data.errors || data;
    throw err;
  }
  return data;
}

export async function updateBusinessPost(postId, postData, imageFile) {
  const formData = new FormData();
  if (postData.title) formData.append("title", postData.title);
  if (postData.description !== undefined) formData.append("description", postData.description);
  if (imageFile) {
    formData.append("image", imageFile);
  } else if (postData.image) {
    formData.append("image", postData.image);
  }

  const token = localStorage.getItem("wb_token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  // Don't set Content-Type - let browser set it with boundary for FormData

  const res = await fetch(`${API_BASE_URL}${endpoints.business.vendors}/posts/${postId}`, {
    method: "PUT",
    headers,
    body: formData,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.details = data.errors || data;
    throw err;
  }
  return data;
}

export async function deleteBusinessPost(postId) {
  return request(`${endpoints.business.vendors}/posts/${postId}`, {
    method: "DELETE",
  });
}