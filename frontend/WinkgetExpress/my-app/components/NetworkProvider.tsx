import React, { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';

import { API_CONFIG } from '../config/api';

interface NetworkContextValue {
  isConnected: boolean;
}

const NetworkContext = createContext<NetworkContextValue>({ isConnected: true });

export function useNetwork(): NetworkContextValue {
  return useContext(NetworkContext);
}

interface NetworkProviderProps {
  children: ReactNode;
}

export function NetworkProvider({ children }: NetworkProviderProps) {
  const [isConnected, setIsConnected] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Use navigator.onLine for web platform, and a periodic check for native
    if (Platform.OS === 'web') {
      // Initial check
      setIsConnected(typeof navigator !== 'undefined' ? navigator.onLine : true);

      const handleOnline = () => setIsConnected(true);
      const handleOffline = () => setIsConnected(false);

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    } else {
      // For native platforms, assume connected by default
      let consecutiveFailures = 0;
      const MAX_FAILURES = 3;

      const checkConnectivity = async () => {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);
          const apiBase = API_CONFIG.BASE_URL || process.env.EXPO_PUBLIC_API_BASE || '';
          const res = await fetch(`${apiBase}/health`, {
            method: 'GET',
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          if (res.ok || res.status < 500) {
            consecutiveFailures = 0;
            setIsConnected(true);
            return;
          }
        } catch {
          // Backend ping failed, test public internet reachability before declaring offline
          try {
            const pubController = new AbortController();
            const pubTimeout = setTimeout(() => pubController.abort(), 4000);
            await fetch('https://clients3.google.com/generate_204', {
              method: 'HEAD',
              signal: pubController.signal,
            });
            clearTimeout(pubTimeout);
            // Device has internet, even if backend is temporarily unreachable
            consecutiveFailures = 0;
            setIsConnected(true);
            return;
          } catch {
            consecutiveFailures++;
            if (consecutiveFailures >= MAX_FAILURES) {
              setIsConnected(false);
            }
          }
        }
      };

      intervalRef.current = setInterval(checkConnectivity, 20000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      };
    }
  }, []);

  return (
    <NetworkContext.Provider value={{ isConnected }}>
      {!isConnected && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>No Internet Connection</Text>
        </View>
      )}
      {children}
    </NetworkContext.Provider>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#DC2626',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
