import React, { createContext, useContext, useReducer, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { API_ENDPOINTS } from '../config/api';

const AuthContext = createContext();

const initialState = {
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'LOGIN_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      };
    case 'UPDATE_USER':
      return {
        ...state,
        user: { ...state.user, ...action.payload },
      };
    default:
      return state;
  }
};

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Check for existing token on app start
  useEffect(() => {
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      console.log('[Auth] Restoring auth state...');
      const token = await AsyncStorage.getItem('authToken');
      const userData = await AsyncStorage.getItem('userData');
      console.log('[Auth] Stored token:', !!token, 'stored userData:', !!userData);

      if (token && userData) {
        try {
          const user = JSON.parse(userData);
          console.log('[Auth] Parsed userData:', user?.email || user?.name || '<no-name>');
          dispatch({
            type: 'LOGIN_SUCCESS',
            payload: { user, token },
          });
        } catch (parseErr) {
          console.warn('[Auth] Failed to parse stored userData, will attempt to fetch profile', parseErr);
          // try to refresh profile from server using the token
          const fetched = await fetchProfileWithToken(token);
          if (fetched) {
            dispatch({ type: 'LOGIN_SUCCESS', payload: { user: fetched, token } });
          } else {
            dispatch({ type: 'SET_LOADING', payload: false });
          }
        }
      } else if (token && !userData) {
        // Token present but no user data — try fetching profile
        console.log('[Auth] Token present but no userData, fetching profile with token');
        const fetched = await fetchProfileWithToken(token);
        if (fetched) {
          dispatch({ type: 'LOGIN_SUCCESS', payload: { user: fetched, token } });
        } else {
          dispatch({ type: 'SET_LOADING', payload: false });
        }
      } else {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    } catch (error) {
      console.error('Error checking auth state:', error);
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  // Helper: fetch profile using a raw token (used during restore)
  const fetchProfileWithToken = async (rawToken) => {
    if (!rawToken) return null;
    try {
      console.log('[Auth] Attempting profile fetch with token');
      // Temporarily set header for this request
      const prev = api.defaults.headers?.Authorization;
      api.defaults.headers = api.defaults.headers || {};
      api.defaults.headers.Authorization = `Bearer ${rawToken}`;
      const res = await api.get(API_ENDPOINTS.VENDORS ? API_ENDPOINTS.AUTH?.PROFILE || '/business/auth/me' : '/business/auth/me');
      // restore previous header
      if (prev) api.defaults.headers.Authorization = prev;
      else delete api.defaults.headers.Authorization;

      if (res && res.data) {
        const fetchedUser = res.data.user || res.data;
        // persist fetched user
        try {
          await AsyncStorage.setItem('userData', JSON.stringify(fetchedUser));
        } catch (e) {
          console.warn('[Auth] Failed to persist fetched userData', e);
        }
        return fetchedUser;
      }
      return null;
    } catch (err) {
      console.warn('[Auth] fetchProfileWithToken failed', err?.message || err);
      try {
        if (api?.defaults?.headers) delete api.defaults.headers.Authorization;
      } catch (e) { }
      return null;
    }
  };

  const login = async (email, password) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });

      const response = await api.post(API_ENDPOINTS.AUTH.LOGIN, {
        email: (email || '').trim().toLowerCase(),
        password,
        role: 'user',
      });

      const { token, user } = response.data;


      // Store token and user data
      try {
        await AsyncStorage.setItem('authToken', token);
        await AsyncStorage.setItem('userData', JSON.stringify(user));
        // verify
        const verifyToken = await AsyncStorage.getItem('authToken');
        const verifyUser = await AsyncStorage.getItem('userData');
        console.log('[Auth] Saved token/user to AsyncStorage:', !!verifyToken, !!verifyUser);
      } catch (storageErr) {
        console.warn('[Auth] Failed to persist auth data to AsyncStorage', storageErr);
      }

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user, token },
      });

      return { success: true };
    } catch (error) {
      dispatch({ type: 'SET_LOADING', payload: false });

      // Enhanced error handling for network issues
      let message = 'Login failed';

      if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error')) {
        message = 'Network Error: Unable to connect to server. Please check your internet connection.';
      } else if (error.code === 'ECONNREFUSED' || error.message?.includes('ECONNREFUSED')) {
        message = 'Connection Error: Server is not running. Please contact support.';
      } else if (error.response?.status === 401) {
        message = 'Invalid email or password. Please try again.';
      } else if (error.response?.status === 500) {
        message = 'Server Error: Please try again later.';
      } else if (error.response?.data?.message) {
        message = error.response.data.message;
      } else if (error.message) {
        message = error.message;
      }

      console.error('Login error details:', {
        code: error.code,
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        url: error.config?.url,
        baseURL: error.config?.baseURL
      });

      return { success: false, error: message };
    }
  };

  const register = async (userData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });

      const payload = {
        role: 'user', // Use 'user' role for regular users
        name: (userData?.name || '').trim(),
        email: (userData?.email || '').trim().toLowerCase(),
        password: userData?.password,
        phone: userData?.phone || undefined,
      };
      const response = await api.post(API_ENDPOINTS.AUTH.REGISTER, payload);

      const { token, user } = response.data;



      // Store token and user data
      try {
        await AsyncStorage.setItem('authToken', token);
        await AsyncStorage.setItem('userData', JSON.stringify(user));
        const verifyToken = await AsyncStorage.getItem('authToken');
        const verifyUser = await AsyncStorage.getItem('userData');
        console.log('[Auth] Saved token/user to AsyncStorage (register):', !!verifyToken, !!verifyUser);
      } catch (storageErr) {
        console.warn('[Auth] Failed to persist auth data to AsyncStorage (register)', storageErr);
      }

      // Dispatch LOGIN_SUCCESS to set isAuthenticated to true
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user, token },
      });

      return { success: true };
    } catch (error) {
      console.error('❌ Registration API call failed:', error);
      console.error('❌ Error details:', {
        message: error?.message,
        status: error?.response?.status,
        statusText: error?.response?.statusText,
        data: error?.response?.data,
        url: error?.config?.url,
        baseURL: error?.config?.baseURL
      });

      dispatch({ type: 'SET_LOADING', payload: false });
      const message = error?.response?.data?.message
        || error?.response?.data?.error
        || error?.message
        || 'Registration failed';
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('authToken');
      await AsyncStorage.removeItem('userData');
      dispatch({ type: 'LOGOUT' });
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const updateProfile = async (profileData) => {
    try {
      const response = await api.put(API_ENDPOINTS.AUTH.UPDATE_PROFILE, profileData);

      const updatedUser = response.data.user;
      await AsyncStorage.setItem('userData', JSON.stringify(updatedUser));

      dispatch({
        type: 'UPDATE_USER',
        payload: updatedUser,
      });

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Profile update failed',
      };
    }
  };

  const value = {
    ...state,
    login,
    register,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
