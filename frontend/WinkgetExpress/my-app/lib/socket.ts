import { io, Socket } from 'socket.io-client';
import * as SecureStore from './secureStore';
import { API_CONFIG } from '../config/api';

const API_BASE = API_CONFIG.BASE_URL;

// Get socket URL - preserve user's protocol choice
const getSocketUrl = () => {
  if (API_BASE.startsWith('http://') || API_BASE.startsWith('https://')) {
    return API_BASE;
  }
  // Only add protocol if missing (shouldn't happen if env var is set correctly)
  // console.warn('⚠️ API_BASE missing protocol, defaulting to https://');
  return `https://${API_BASE}`;
};

let socket: Socket | null = null;

export const connectSocket = async (token?: string): Promise<Socket | null> => {
  if (socket?.connected) {
    return socket;
  }

  // A socket that is still connecting (or auto-reconnecting) must NOT be
  // destroyed here: the removeAllListeners() below would silently kill every
  // handler the home screen registered (trip offers / cancels / stats die
  // with it, and later re-registrations only happen on home re-mount).
  if ((socket as any)?.active) {
    return socket;
  }

  // Disconnect orphaned socket to prevent zombie connections
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  try {
    const socketUrl = `${getSocketUrl()}/captain`;

    // Prevent Socket.IO connections on Vercel/serverless environments to avoid 400 bad requests
    if (socketUrl.includes('vercel.app')) {
      // console.warn('ℹ️ Vercel deployment detected. Socket.IO is disabled in serverless to prevent client connection flooding. Falling back to HTTP polling.');
      return null;
    }

    // Get token from parameter or SecureStore
    const authToken = token || await SecureStore.getItemAsync('captainToken');
    if (!authToken) {
      throw new Error('No captain token found');
    }

    // // console.log('🔌 Connecting to socket URL:', socketUrl);
    
    socket = io(socketUrl, {
      auth: { token: authToken },
      transports: ['websocket'], // WebSocket only - no polling to avoid JWT exposure in HTTP headers
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      reconnectionAttempts: 50,
      autoConnect: true,
    });
    startReconnectWatchdog();

    socket.on('connect', () => {
      // // console.log('✅ Captain socket connected:', socket?.id, 'Transport:', socket?.io?.engine?.transport?.name);
    });

    socket.on('disconnect', (reason) => {
      // // console.log('⚠️ Captain socket disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      // console.warn('⚠️ Captain socket connection error:', error.message);
      // Don't throw - let Socket.IO handle reconnection
    });

    socket.on('reconnect_attempt', () => {
      // // console.log('🔄 Attempting to reconnect socket...');
    });

    socket.on('reconnect', (attemptNumber) => {
      // // console.log('✅ Socket reconnected after', attemptNumber, 'attempts');
    });

    socket.on('reconnect_failed', () => {
      // console.error('❌ Socket reconnection failed after all attempts');
    });

    return socket;
  } catch (error) {
    // console.error('Error connecting captain socket:', error);
    throw error;
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

/**
 * After a silent JWT refresh the live socket still carries the old token.
 * Update its auth payload and force a reconnect — listeners registered on
 * the instance survive, so screens keep working without re-subscribing.
 */
export const refreshSocketAuth = (token: string) => {
  if (!socket) return;
  try {
    socket.auth = { ...(socket.auth as object), token };
    socket.disconnect().connect();
  } catch {
    // ignore — socket.io will keep retrying on its own
  }
};

export const getSocket = (): Socket | null => {
  return socket;
};

// Socket event handlers
export const setupSocketListeners = (socket: Socket, handlers: {
  onTripAssigned?: (trip: any) => void;
  onTripCancelled?: (data: any) => void;
  onLocationUpdated?: (data: any) => void;
}) => {
  socket.on('trip:assigned', (trip) => {
    // // console.log('Trip assigned:', trip);
    handlers.onTripAssigned?.(trip);
  });

  socket.on('new-trip', (trip) => {
    // // console.log('New trip (broadcast):', trip);
    handlers.onTripAssigned?.(trip);
  });

  socket.on('trip:cancelled', (data) => {
    // // console.log('Trip cancelled:', data);
    handlers.onTripCancelled?.(data);
  });
};

// Socket event emitters
/**
 * Real-time telemetry emit. A location fix is only useful LIVE: emitting into
 * a disconnected socket.io client queues the packet in its UNBOUNDED
 * sendBuffer, and on reconnect the whole queue flushes as a burst (flooding
 * the backend and echoing an ack storm back across the RN bridge — the
 * active-trip freeze/crash). Drop the fix instead; the next fix after
 * reconnect carries the position, and home re-emits the latest location on
 * 'connect'.
 */
export const emitLocationUpdate = (socket: Socket, coords: { lat: number; lng: number; heading?: number | null; speed?: number | null; timestamp?: number }) => {
  if (!socket.connected) return false;
  socket.emit('updateLocation', coords);
  return true;
};

// ── Reconnect watchdog ────────────────────────────────────────────────────────
// socket.io gives up permanently once `reconnectionAttempts` (50) is
// exhausted — e.g. while the (Render free-tier) backend sleeps or the phone
// is in a dead zone. Nothing in the app ever revived it, so telemetry died
// silently for the rest of the session. This watchdog periodically revives
// fully-given-up sockets; connect() on an already-connecting socket is a
// harmless no-op.
const RECONNECT_WATCHDOG_MS = 30000;
let watchdogTimer: ReturnType<typeof setInterval> | null = null;

function startReconnectWatchdog(): void {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    try {
      if (socket && !socket.connected && (socket as any).active === false) {
        socket.connect();
      }
    } catch {
      // never let the watchdog itself throw
    }
  }, RECONNECT_WATCHDOG_MS);
}

export const emitTripAccepted = (socket: Socket, tripId: string) => {
  socket.emit('tripAccepted', tripId);
};

export const emitTripCompleted = (socket: Socket, tripId: string) => {
  socket.emit('tripCompleted', tripId);
};

