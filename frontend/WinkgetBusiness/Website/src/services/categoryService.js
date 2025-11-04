import { API_BASE_URL, endpoints } from "../apiConfig";

function authHeaders() {
  const token = localStorage.getItem("wb_token");
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

const base = `${API_BASE_URL}${
  endpoints.business.categories || "/api/business/categories"
}`;

export async function listCategories() {
  const res = await fetch(base, { headers: authHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch");
  return data.categories || [];
}

// Get business categories (type: "business")
export async function getBusinessCategories() {
  const res = await fetch(`${base}/public?type=business`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch business categories");
  return data.categories || [];
}

// Get ecommerce categories (type: "ecommerce")
export async function getEcommerceCategories() {
  const res = await fetch(`${base}/public?type=ecommerce`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch ecommerce categories");
  return data.categories || [];
}

// Get B2B categories (type: "b2b")
export async function getB2BCategories() {
  const res = await fetch(`${base}/public?type=b2b`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || "Failed to fetch B2B categories");
  return data.categories || [];
}

// Get product categories by type (ecommerce, b2b, etc.)
export async function getProductCategoriesByType(type) {
  const res = await fetch(`${base}/public?type=${type}`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || `Failed to fetch ${type} categories`);
  return data.categories || [];
}

export async function createCategory(payload, iconFile = null) {
  const token = localStorage.getItem("wb_token");
  const formData = new FormData();

  // Add all payload fields to FormData
  Object.keys(payload).forEach((key) => {
    if (payload[key] !== null && payload[key] !== undefined) {
      formData.append(key, payload[key]);
    }
  });

  // Add icon file if provided
  if (iconFile) {
    formData.append("icon", iconFile);
  }

  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(base, {
    method: "POST",
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create");
  return data;
}

export async function updateCategory(id, payload, iconFile = null) {
  const token = localStorage.getItem("wb_token");
  const formData = new FormData();

  // Add all payload fields to FormData
  Object.keys(payload).forEach((key) => {
    if (payload[key] !== null && payload[key] !== undefined) {
      formData.append(key, payload[key]);
    }
  });

  // Add icon file if provided
  if (iconFile) {
    formData.append("icon", iconFile);
  }

  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${base}/${id}`, {
    method: "PUT",
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update");
  return data;
}

export async function deleteCategory(id) {
  const res = await fetch(`${base}/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete");
  return data;
}

export async function addSubcategory(categoryId, payload) {
  const res = await fetch(`${base}/${categoryId}/subcategories`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add subcategory");
  return data;
}

export async function updateSubcategory(categoryId, subId, payload) {
  const res = await fetch(`${base}/${categoryId}/subcategories/${subId}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update subcategory");
  return data;
}

export async function deleteSubcategory(categoryId, subId) {
  const res = await fetch(`${base}/${categoryId}/subcategories/${subId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete subcategory");
  return data;
}

export async function addSecondary(categoryId, subId, payload) {
  const res = await fetch(
    `${base}/${categoryId}/subcategories/${subId}/secondary`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add secondary");
  return data;
}

export async function updateSecondary(categoryId, subId, secId, payload) {
  const res = await fetch(
    `${base}/${categoryId}/subcategories/${subId}/secondary/${secId}`,
    {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update secondary");
  return data;
}

export async function deleteSecondary(categoryId, subId, secId) {
  const res = await fetch(
    `${base}/${categoryId}/subcategories/${subId}/secondary/${secId}`,
    {
      method: "DELETE",
      headers: authHeaders(),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete secondary");
  return data;
}

// Recursive node endpoints (supports up to 5 levels)
export async function addNode(categoryId, parentPath, name, legacyRef) {
  const res = await fetch(`${base}/${categoryId}/nodes/add`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ parentPath, name, legacyRef }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add node");
  return data;
}

export async function updateNode(categoryId, path, name) {
  const res = await fetch(`${base}/${categoryId}/nodes/update`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ path, name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update node");
  return data;
}

export async function deleteNode(categoryId, path) {
  const res = await fetch(`${base}/${categoryId}/nodes/delete`, {
    method: "DELETE",
    headers: authHeaders(),
    body: JSON.stringify({ path }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete node");
  return data;
}
