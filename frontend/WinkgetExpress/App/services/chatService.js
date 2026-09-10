import { fetchWithTimeout } from "./fetchWithTimeout";
import { getToken } from "../utils/secureStore";

const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE || "https://winkgetexpress-lk56.onrender.com";

async function request(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = await getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetchWithTimeout(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

export const getChatHistory = (rideId) => request(`/api/chat/${rideId}`);

export const sendChatMessage = (rideId, text) =>
  request(`/api/chat/${rideId}`, { method: "POST", body: { text } });
