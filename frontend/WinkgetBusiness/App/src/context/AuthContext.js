import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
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
      console.log('[Auth] LOGIN_SUCCESS reducer - payload:', JSON.stringify(action.payload, null, 2));
      const loginUser = action.payload.user;
      console.log('[Auth] LOGIN_SUCCESS reducer - user data being set:', {
        id: loginUser?.id,
        name: loginUser?.name,
        email: loginUser?.email,
        phone: loginUser?.phone,
        profileImage: loginUser?.profileImage,
        address: loginUser?.address,
        allFields: Object.keys(loginUser || {}),
      });
      return {
        ...state,
        user: loginUser,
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
      // Replace entire user object with the payload, ensuring all fields are present
      const updatedUser = state.user ? { ...state.user, ...action.payload } : { ...action.payload };
      console.log('[Auth] UPDATE_USER action - previous user:', JSON.stringify(state.user, null, 2));
      console.log('[Auth] UPDATE_USER action - payload:', JSON.stringify(action.payload, null, 2));
      console.log('[Auth] UPDATE_USER action - final merged user:', JSON.stringify(updatedUser, null, 2));
      console.log('[Auth] UPDATE_USER - Merged user fields:', {
        id: updatedUser?.id,
        name: updatedUser?.name,
        email: updatedUser?.email,
        phone: updatedUser?.phone,
        profileImage: updatedUser?.profileImage,
        address: updatedUser?.address,
        hasPhone: !!updatedUser?.phone,
        hasProfileImage: !!updatedUser?.profileImage,
        hasAddress: !!updatedUser?.address,
      });
      return {
        ...state,
        user: updatedUser,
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
          console.log('[Auth] Parsed userData from storage:', JSON.stringify(user, null, 2));
          console.log('[Auth] Stored user fields check:', {
            name: user?.name,
            email: user?.email,
            phone: user?.phone,
            profileImage: user?.profileImage,
            address: user?.address,
            hasPhone: !!user?.phone,
            hasProfileImage: !!user?.profileImage,
            hasAddress: !!user?.address,
          });
          
          // Check if stored user data is incomplete (missing phone, profileImage, or address)
          // Even if one field is missing, we should try to refresh
          const isIncomplete = !user.phone && !user.profileImage && !user.address;
          console.log('[Auth] Checking if stored data is incomplete:', {
            hasPhone: !!user.phone,
            hasProfileImage: !!user.profileImage,
            hasAddress: !!user.address,
            isIncomplete
          });
          
          if (isIncomplete) {
            console.log('[Auth] Stored user data is incomplete, fetching fresh data from server...');
            const fetched = await fetchProfileWithToken(token);
            if (fetched && (fetched.phone || fetched.profileImage || fetched.address)) {
              console.log('[Auth] Successfully fetched fresh user data:', JSON.stringify(fetched, null, 2));
              dispatch({ type: 'LOGIN_SUCCESS', payload: { user: fetched, token } });
            } else {
              console.log('[Auth] Failed to fetch fresh data or data still incomplete, using stored data');
              // Use stored data anyway - at least user can see basic info
              dispatch({
                type: 'LOGIN_SUCCESS',
                payload: { user, token },
              });
            }
          } else {
            console.log('[Auth] Stored user data appears complete, using it');
            dispatch({
              type: 'LOGIN_SUCCESS',
              payload: { user, token },
            });
          }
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
      const res = await api.get(API_ENDPOINTS.AUTH.PROFILE);
      
      console.log('[Auth] fetchProfileWithToken response:', JSON.stringify(res.data, null, 2));
      
      // restore previous header
      if (prev) api.defaults.headers.Authorization = prev;
      else delete api.defaults.headers.Authorization;

      if (res && res.data) {
        const fetchedUser = res.data.user || res.data;
        console.log('[Auth] Fetched user from profile endpoint:', JSON.stringify(fetchedUser, null, 2));
        console.log('[Auth] Fetched user fields:', {
          id: fetchedUser?.id,
          name: fetchedUser?.name,
          email: fetchedUser?.email,
          phone: fetchedUser?.phone,
          profileImage: fetchedUser?.profileImage,
          address: fetchedUser?.address,
          hasPhone: !!fetchedUser?.phone,
          hasProfileImage: !!fetchedUser?.profileImage,
          hasAddress: !!fetchedUser?.address,
        });
        // persist fetched user
        try {
          await AsyncStorage.setItem('userData', JSON.stringify(fetchedUser));
          console.log('[Auth] Stored fetched user data to AsyncStorage');
        } catch (e) {
          console.warn('[Auth] Failed to persist fetched userData', e);
        }
        return fetchedUser;
      }
      return null;
    } catch (err) {
      console.warn('[Auth] fetchProfileWithToken failed', err?.message || err);
      console.warn('[Auth] fetchProfileWithToken error details:', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message
      });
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

      console.log('[Auth] Login response - Full user data received:', JSON.stringify(user, null, 2));
      console.log('[Auth] Login response - User fields:', {
        id: user?.id,
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        profileImage: user?.profileImage,
        address: user?.address,
        hasPhone: !!user?.phone,
        hasProfileImage: !!user?.profileImage,
        hasAddress: !!user?.address,
      });

      // Store token and user data
      try {
        await AsyncStorage.setItem('authToken', token);
        await AsyncStorage.setItem('userData', JSON.stringify(user));
        // verify
        const verifyToken = await AsyncStorage.getItem('authToken');
        const verifyUser = await AsyncStorage.getItem('userData');
        console.log('[Auth] Saved token/user to AsyncStorage:', !!verifyToken, !!verifyUser);
        if (verifyUser) {
          const parsed = JSON.parse(verifyUser);
          console.log('[Auth] Verified stored user data fields:', {
            name: parsed.name,
            phone: parsed.phone,
            profileImage: parsed.profileImage,
            address: parsed.address,
          });
        }
      } catch (storageErr) {
        console.warn('[Auth] Failed to persist auth data to AsyncStorage', storageErr);
      }

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user, token },
      });
      
      console.log('[Auth] LOGIN_SUCCESS dispatched with user:', JSON.stringify(user, null, 2));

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

      console.log('[Auth] Register response - Full user data received:', JSON.stringify(user, null, 2));
      console.log('[Auth] Register response - User fields:', {
        id: user?.id,
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        profileImage: user?.profileImage,
        address: user?.address,
        hasPhone: !!user?.phone,
        hasProfileImage: !!user?.profileImage,
        hasAddress: !!user?.address,
      });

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

  const refreshProfile = useCallback(async () => {
    if (!state.token) {
      console.warn('[Auth] No token available for profile refresh');
      return;
    }
    try {
      const response = await api.get(API_ENDPOINTS.AUTH.PROFILE);
      
      const fetchedUser = response.data?.user || response.data;
      
      if (fetchedUser) {
        // Store in AsyncStorage
        await AsyncStorage.setItem('userData', JSON.stringify(fetchedUser));
        
        // Update context with all user data
        dispatch({
          type: 'UPDATE_USER',
          payload: fetchedUser,
        });
      } else {
        console.warn('[Auth] No user data in profile response. Full response:', JSON.stringify(response.data, null, 2));
      }
    } catch (error) {
      console.error('[Auth] Error refreshing profile:', error.response?.status, error.response?.data?.message || error.message);
      console.error('[Auth] Full error:', error);
      // Don't throw error - allow app to continue with existing user data
      // The error might be temporary (network, server issue) or the user might need to re-login
      if (error.response?.status === 401) {
        // Token is invalid, clear auth state
        await AsyncStorage.removeItem('authToken');
        await AsyncStorage.removeItem('userData');
        dispatch({ type: 'LOGOUT' });
      }
      // Return silently to allow app to continue functioning
      return;
    }
  }, [state.token]); // Only depend on token, not user, to prevent infinite loops

  const value = {
    ...state,
    login,
    register,
    logout,
    updateProfile,
    refreshProfile,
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
