import io from "socket.io-client";
import { getToken } from "../utils/secureStore";

import { API_BASE } from "../config/api";

let socketInstance = null;
// Single in-flight init promise: concurrent callers (tracking screen,
// ServiceFlowDrawer, chat) used to each tear down the previous instance and
// orphan each other's listeners. Now they all share one connection attempt.
let initPromise = null;

/**
 * Issue #1: The root socket namespace now requires JWT authentication.
 * Callers must invoke initSocket() (or getSocketAsync()) after login so the
 * auth token is passed via the `auth` handshake field.
 *
 * Returns the connected socket, or null on Vercel serverless / missing token.
 */
export async function initSocket() {
  if (socketInstance?.connected) return socketInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Disconnect orphaned socket to prevent zombie connections
    if (socketInstance) {
      socketInstance.removeAllListeners();
      socketInstance.disconnect();
      socketInstance = null;
    }

    // Prevent socket connection flooding on Vercel serverless environment
    if (API_BASE.includes("vercel.app")) {
      return null;
    }

    const token = await getToken();
    if (!token) return null;

    try {
      socketInstance = io(API_BASE, {
        auth: { token },
        transports: ["websocket"],
        reconnection: true,
      });
    } catch (e) {
      return null;
    }
    return socketInstance;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

/**
 * Synchronous accessor for the cached socket instance.
 * Returns null if initSocket() has not been called or hasn't completed yet.
 * Callers should always null-check the return value.
 */
export function getSocket() {
  return socketInstance;
}

/**
 * Async accessor — initialises the socket (if needed) then returns it.
 */
export async function getSocketAsync() {
  if (socketInstance?.connected) return socketInstance;
  return initSocket();
}

export function disconnectSocket() {
  initPromise = null;
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
