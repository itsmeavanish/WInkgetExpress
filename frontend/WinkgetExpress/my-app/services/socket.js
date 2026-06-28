import io from "socket.io-client";

const DEFAULT_BASE = "https://winkgetexpress-lk56.onrender.com";
const API_BASE = process.env.EXPO_PUBLIC_API_BASE || DEFAULT_BASE;

let socketInstance = null;

export function getSocket() {
  // Prevent socket connection flooding on Vercel serverless environment
  if (API_BASE.includes("vercel.app")) {
    // console.warn("ℹ️ Vercel deployment detected. Socket.IO is disabled in serverless to prevent client connection flooding. Falling back to HTTP polling.");
    return null;
  }

  if (!socketInstance) {
    try {
      socketInstance = io(API_BASE, {
        transports: ["websocket"],
        reconnection: true,
      });
    } catch (e) {
      // noop: consumer must handle missing socket
    }
  }
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
