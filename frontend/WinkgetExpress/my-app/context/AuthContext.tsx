import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from '../lib/secureStore';
import { setUnauthorizedCallback, clearCaptainApiToken } from '../lib/api';

// Auth context interface
interface AuthContextType {
  isAuthenticated: boolean;
  loading: boolean;
  captain: CaptainData | null;
  token: string | null;
  login: (data: CaptainData) => Promise<void>;
  logout: () => Promise<void>;
}

// Captain user data structure
interface CaptainData {
  id: string;
  name: string;
  email: string;
  token: string;
}

// Create context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [captain, setCaptain] = useState<CaptainData | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Logout
  const logout = useCallback(async () => {
    try {
      setCaptain(null);
      setToken(null);
      clearCaptainApiToken();
      await AsyncStorage.removeItem('captain');
      await SecureStore.deleteItemAsync('captainToken');
    } catch (err) {
      // silently handle
    }
  }, []);

  // Subscribe to 401 unauthorized events from api interceptor
  useEffect(() => {
    setUnauthorizedCallback(logout);
  }, [logout]);

  // Check persisted login state (hydrate captain from AsyncStorage + token from SecureStore)
  useEffect(() => {
    const loadAuthState = async () => {
      try {
        const savedCaptain = await AsyncStorage.getItem('captain');
        const savedToken = await SecureStore.getItemAsync('captainToken');
        if (savedCaptain && savedToken) {
          const captainData = JSON.parse(savedCaptain) as Omit<CaptainData, 'token'>;
          const merged = { ...captainData, token: savedToken } as CaptainData;
          setCaptain(merged);
          setToken(savedToken);
        } else if (savedCaptain) {
          // No token in SecureStore means session is invalid
          await AsyncStorage.removeItem('captain');
        }
      } catch (err) {
        // silently handle
      } finally {
        setLoading(false);
      }
    };

    loadAuthState();
  }, []);

  // Login: save token to SecureStore, save captain (without token) to AsyncStorage
  const login = async (data: CaptainData) => {
    try {
      setCaptain(data);
      setToken(data.token);

      // Save token ONLY in SecureStore
      if (data?.token) {
        await SecureStore.setItemAsync('captainToken', data.token);
      }

      // Save captain WITHOUT token in AsyncStorage
      const { token: _token, ...captainWithoutToken } = data;
      await AsyncStorage.setItem('captain', JSON.stringify(captainWithoutToken));
    } catch (err) {
      // silently handle
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!captain,
        loading,
        captain,
        token,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Hook for easy access
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
