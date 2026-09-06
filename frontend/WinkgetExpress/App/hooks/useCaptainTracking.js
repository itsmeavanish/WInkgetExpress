import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket, getSocketAsync } from '../services/socket';
import { useAnimatedLocation } from './useAnimatedLocation';

/**
 * Subscribe to real-time captain location for an active ride.
 *
 * Listens for `captain:live-location` on the root namespace socket (the same
 * socket the User App already uses for ride events). The backend only emits
 * this event to `ride:${rideId}` when the assigned captain has an active trip,
 * so the user must already be joined to the ride room (via `user:subscribe-ride`).
 *
 * Returns a smoothly-interpolated captain marker position via useAnimatedLocation,
 * preventing raw GPS jitter from being rendered directly.
 *
 * @param {string|null} rideId - The active ride ID to track captain for
 * @param {boolean} enabled - Whether tracking should be active
 * @returns {{ captainLocation: {lat,lng,heading}|null, isTracking: boolean }}
 */
export function useCaptainTracking(rideId, enabled = true) {
  const [rawLocation, setRawLocation] = useState(null);
  const lastTimestampRef = useRef(0);
  const listenerRef = useRef(null);

  useEffect(() => {
    if (!rideId || !enabled) {
      setRawLocation(null);
      lastTimestampRef.current = 0;
      return;
    }

    let cleanup = false;
    let activeSocket = null;
    let handler;
    let reconnectHandler;

    getSocketAsync().then((socket) => {
      if (cleanup || !socket) return;
      activeSocket = socket;

      handler = (data) => {
        const { lat, lng, heading, timestamp } = data;
        if (typeof lat !== 'number' || typeof lng !== 'number') return;
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;

        const ts = typeof timestamp === 'number' ? timestamp : Date.now();
        if (ts < lastTimestampRef.current) return;
        lastTimestampRef.current = ts;

        setRawLocation({ lat, lng, heading: heading ?? null });
      };

      // Re-join ride room on reconnect (server loses room state on disconnect)
      reconnectHandler = () => {
        lastTimestampRef.current = 0; // Reset so post-reconnect updates are not rejected
        socket.emit('user:subscribe-ride', { rideId });
      };

      socket.emit('user:subscribe-ride', { rideId });
      socket.on('captain:live-location', handler);
      socket.on('connect', reconnectHandler);
      socket.on('reconnect', reconnectHandler);
    });

    return () => {
      cleanup = true;
      if (activeSocket) {
        if (handler) activeSocket.off('captain:live-location', handler);
        if (reconnectHandler) {
          activeSocket.off('connect', reconnectHandler);
          activeSocket.off('reconnect', reconnectHandler);
        }
      }
      listenerRef.current = null;
    };
  }, [rideId, enabled]);

  // Smooth interpolation via the Phase 2 animation hook
  const target = rawLocation
    ? { latitude: rawLocation.lat, longitude: rawLocation.lng, heading: rawLocation.heading }
    : null;
  const { coordinate, heading } = useAnimatedLocation(target);

  const captainLocation = coordinate
    ? { lat: coordinate.latitude, lng: coordinate.longitude, heading }
    : null;

  return { captainLocation, isTracking: !!rawLocation };
}
