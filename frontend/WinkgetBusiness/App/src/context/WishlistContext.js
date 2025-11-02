import React, { createContext, useContext, useEffect, useReducer } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../config/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();
const WISHLIST_STORAGE_KEY = '@wishlist_items';

const ACTIONS = {
    SET_LOADING: 'SET_LOADING',
    LOAD: 'LOAD',
    ADD: 'ADD',
    REMOVE: 'REMOVE',
    CLEAR: 'CLEAR',
    SET_ERROR: 'SET_ERROR',
};

const initialState = {
    items: [],
    isLoading: false,
    error: null,
};

function reducer(state, action) {
    switch (action.type) {
        case ACTIONS.SET_LOADING:
            return { ...state, isLoading: action.payload };
        case ACTIONS.SET_ERROR:
            return { ...state, error: action.payload, isLoading: false };
        case ACTIONS.LOAD:
            return { ...state, items: action.payload || [], isLoading: false, error: null };
        case ACTIONS.ADD: {
            const payload = { ...(action.payload || {}) };
            const payloadId = String(payload._id || payload.id || '');
            const exists = state.items.find(i => {
                const itemId = String(i._id || i.id || '');
                return itemId === payloadId && payloadId !== '';
            });
            if (exists) return state;
            const newItems = [...state.items, payload];
            return { ...state, items: newItems, error: null };
        }
        case ACTIONS.REMOVE: {
            const key = String(action.payload || '');
            const filtered = state.items.filter(i => {
                const iKey = String(i._id || i.id || i.wishId || '');
                return iKey !== key;
            });
            return { ...state, items: filtered, error: null };
        }
        case ACTIONS.CLEAR:
            return { ...state, items: [], error: null };
        default:
            return state;
    }
}

export const WishlistProvider = ({ children }) => {
    const [state, dispatch] = useReducer(reducer, initialState);
    const { isAuthenticated } = useAuth();

    // Load wishlist from backend when authenticated, otherwise from local storage
    useEffect(() => {
        const loadWishlist = async () => {
            try {
                dispatch({ type: ACTIONS.SET_LOADING, payload: true });

                if (isAuthenticated) {
                    // Load from backend API
                    try {
                        const response = await api.get('/business/wishlist');
                        if (response.data?.success && response.data?.items) {
                            const items = response.data.items;
                            dispatch({ type: ACTIONS.LOAD, payload: items });
                            // Also sync to local storage as backup
                            try {
                                await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
                            } catch (e) {
                                console.warn('Failed to sync wishlist to local storage', e);
                            }
                        } else {
                            dispatch({ type: ACTIONS.LOAD, payload: [] });
                        }
                    } catch (error) {
                        console.warn('Failed to load wishlist from API, trying local storage:', error.message);
                        // Fallback to local storage
                        try {
                            const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                            if (raw) {
                                const parsed = JSON.parse(raw);
                                dispatch({ type: ACTIONS.LOAD, payload: parsed });
                            } else {
                                dispatch({ type: ACTIONS.LOAD, payload: [] });
                            }
                        } catch (storageErr) {
                            console.error('Failed to load wishlist from storage', storageErr);
                            dispatch({ type: ACTIONS.LOAD, payload: [] });
                        }
                    }
                } else {
                    // Not authenticated, load from local storage only
                    try {
                        const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            dispatch({ type: ACTIONS.LOAD, payload: parsed });
                        } else {
                            dispatch({ type: ACTIONS.LOAD, payload: [] });
                        }
                    } catch (err) {
                        console.error('Failed to load wishlist from storage', err);
                        dispatch({ type: ACTIONS.LOAD, payload: [] });
                    }
                }
            } catch (err) {
                console.error('Error loading wishlist:', err);
                dispatch({ type: ACTIONS.SET_ERROR, payload: err.message });
            }
        };

        loadWishlist();
    }, [isAuthenticated]);

    // Add to wishlist - sync with backend if authenticated
    const addToWishlist = async (product) => {
        try {
            const productId = product._id || product.id;
            if (!productId) {
                console.error('Product ID is required to add to wishlist');
                return;
            }

            if (isAuthenticated) {
                try {
                    // Add to backend
                    const response = await api.post('/business/wishlist/add', { productId });
                    if (response.data?.success) {
                        // Handle both new additions and "already in wishlist" cases
                        if (response.data?.item) {
                            // Check if item already exists in state (using string comparison)
                            const itemId = String(response.data.item._id || response.data.item.id || '');
                            const existingItem = state.items.find(i => {
                                const existingId = String(i._id || i.id || '');
                                return existingId === itemId && itemId !== '';
                            });
                            
                            if (!existingItem) {
                                // Add to state if not already present
                                dispatch({ type: ACTIONS.ADD, payload: response.data.item });
                                // Sync to local storage after dispatch
                                setTimeout(async () => {
                                    try {
                                        const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                                        const currentItems = raw ? JSON.parse(raw) : [];
                                        // Avoid duplicates (using string comparison)
                                        const itemId = String(response.data.item._id || response.data.item.id || '');
                                        const exists = currentItems.some(i => {
                                            const existingId = String(i._id || i.id || '');
                                            return existingId === itemId && itemId !== '';
                                        });
                                        if (!exists) {
                                            currentItems.push(response.data.item);
                                            await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(currentItems));
                                        }
                                    } catch (e) {
                                        console.warn('Failed to sync wishlist to local storage', e);
                                    }
                                }, 100);
                            }
                            
                            // If message indicates already in wishlist, reload to ensure sync
                            if (response.data?.message?.includes('already')) {
                                // Reload wishlist to ensure UI is in sync
                                try {
                                    const refreshResponse = await api.get('/business/wishlist');
                                    if (refreshResponse.data?.success && refreshResponse.data?.items) {
                                        dispatch({ type: ACTIONS.LOAD, payload: refreshResponse.data.items });
                                        await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(refreshResponse.data.items));
                                    }
                                } catch (refreshErr) {
                                    console.warn('Failed to refresh wishlist:', refreshErr.message);
                                }
                            }
                        }
                        return;
                    }
                } catch (error) {
                    // Handle API errors
                    if (error.response?.status === 400 || error.response?.data?.message?.includes('already')) {
                        console.log('Product already in wishlist');
                        // Try to reload wishlist to ensure state is correct
                        try {
                            const refreshResponse = await api.get('/business/wishlist');
                            if (refreshResponse.data?.success && refreshResponse.data?.items) {
                                dispatch({ type: ACTIONS.LOAD, payload: refreshResponse.data.items });
                                await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(refreshResponse.data.items));
                            }
                        } catch (refreshErr) {
                            console.warn('Failed to refresh wishlist:', refreshErr.message);
                        }
                        return;
                    }
                    console.warn('Failed to add to wishlist via API, using local only:', error.message);
                }
            }

            // Fallback to local storage
            const payload = { ...product };
            dispatch({ type: ACTIONS.ADD, payload });
            setTimeout(async () => {
                try {
                    const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                    const currentItems = raw ? JSON.parse(raw) : [];
                    currentItems.push(payload);
                    await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(currentItems));
                } catch (e) {
                    console.error('Failed to save wishlist to storage', e);
                }
            }, 100);
        } catch (error) {
            console.error('Error adding to wishlist:', error);
            dispatch({ type: ACTIONS.SET_ERROR, payload: error.message });
        }
    };

    // Remove from wishlist - sync with backend if authenticated
    const removeFromWishlist = async (productId) => {
        try {
            if (isAuthenticated) {
                try {
                    // Remove from backend
                    const response = await api.delete(`/business/wishlist/remove/${productId}`);
                    if (response.data?.success) {
                        dispatch({ type: ACTIONS.REMOVE, payload: productId });
                        // Sync to local storage after dispatch
                        setTimeout(async () => {
                            try {
                                const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                                const currentItems = raw ? JSON.parse(raw) : [];
                                const productIdStr = String(productId || '');
                                const filtered = currentItems.filter(i => {
                                    const itemId = String(i._id || i.id || '');
                                    return itemId !== productIdStr;
                                });
                                await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(filtered));
                            } catch (e) {
                                console.warn('Failed to sync wishlist to local storage', e);
                            }
                        }, 100);
                        return;
                    }
                } catch (error) {
                    // If not found on backend, still remove locally
                    console.warn('Failed to remove from wishlist via API, using local only:', error.message);
                }
            }

            // Fallback to local storage
            dispatch({ type: ACTIONS.REMOVE, payload: productId });
            setTimeout(async () => {
                try {
                    const raw = await AsyncStorage.getItem(WISHLIST_STORAGE_KEY);
                    const currentItems = raw ? JSON.parse(raw) : [];
                    const productIdStr = String(productId || '');
                    const filtered = currentItems.filter(i => {
                        const itemId = String(i._id || i.id || '');
                        return itemId !== productIdStr;
                    });
                    await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(filtered));
                } catch (e) {
                    console.error('Failed to save wishlist to storage', e);
                }
            }, 100);
        } catch (error) {
            console.error('Error removing from wishlist:', error);
            dispatch({ type: ACTIONS.SET_ERROR, payload: error.message });
        }
    };

    // Clear wishlist - sync with backend if authenticated
    const clearWishlist = async () => {
        try {
            if (isAuthenticated) {
                try {
                    await api.delete('/business/wishlist/clear');
                } catch (error) {
                    console.warn('Failed to clear wishlist via API:', error.message);
                }
            }
            dispatch({ type: ACTIONS.CLEAR });
            try {
                await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([]));
            } catch (e) {
                console.error('Failed to clear wishlist from storage', e);
            }
        } catch (error) {
            console.error('Error clearing wishlist:', error);
            dispatch({ type: ACTIONS.SET_ERROR, payload: error.message });
        }
    };

    // Check if product is in wishlist
    const isInWishlist = (productId) => {
        if (!productId) return false;
        // Convert both to strings for reliable comparison (handles ObjectId cases)
        const productIdStr = String(productId);
        return state.items.some(i => {
            const itemId = String(i._id || i.id || '');
            return itemId === productIdStr;
        });
    };

    const value = {
        ...state,
        addToWishlist,
        removeFromWishlist,
        clearWishlist,
        isInWishlist,
    };

    return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => {
    const ctx = useContext(WishlistContext);
    if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
    return ctx;
};

export default WishlistContext;
