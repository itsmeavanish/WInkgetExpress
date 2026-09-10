import io from "socket.io-client";
import { getToken } from "../utils/secureStore";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE || "https://winkgetexpress-lk56.onrender.com";

let socketInstance = null;
// Memoize the in-flight connection so concurrent callers cannot disconnect
// each other's connecting socket (the old `socketInstance?.connected` check
// raced: caller #2 tore down caller #1's still-connecting socket and both
// ended up listening on a dead instance).
let connectingPromise = null;

function createSocket(token) {
  return io(API_BASE, {
    auth: { token },
    transports: ["websocket"],
    reconnection: true,
  });
}

/**
 * The root socket namespace requires JWT authentication.
 * Callers must invoke initSocket() (or getSocketAsync()) after login so the
 * auth token is passed via the `auth` handshake field.
 *
 * Returns the connected socket, or null on Vercel serverless / missing token.
 */
export async function initSocket() {
  if (socketInstance?.connected) return socketInstance;

  // Reuse an in-flight connection attempt instead of racing it.
  if (connectingPromise) return connectingPromise;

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

  connectingPromise = new Promise((resolve) => {
    try {
      const s = createSocket(token);
      // Resolve on first lifecycle event so parallel callers never wait
      // forever on a refused connection; the socket keeps reconnecting on
      // its own afterwards.
      const settle = () => {
        connectingPromise = null;
        resolve(s);
      };
      s.once("connect", () => {
        connectingPromise = null;
        s.off("connect_error", onConnectError);
        resolve(s);
      });
      const onConnectError = () => {
        s.off("connect", settle);
        connectingPromise = null;
        resolve(s);
      };
      s.once("connect_error", onConnectError);
      socketInstance = s;
    } catch (e) {
      connectingPromise = null;
      resolve(null);
    }
  });
  return connectingPromise;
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
  if (connectingPromise) {
    connectingPromise = null;
  }
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
}
