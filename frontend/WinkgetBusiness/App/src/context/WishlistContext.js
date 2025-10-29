import React, { createContext, useContext, useEffect, useReducer } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const WishlistContext = createContext();
const WISHLIST_STORAGE_KEY = '@wishlist_items';

const ACTIONS = {
    LOAD: 'LOAD',
    ADD: 'ADD',
    REMOVE: 'REMOVE',
    CLEAR: 'CLEAR',
};

const initialState = {
    items: [],
    isLoading: false,
};

function reducer(state, action) {
    switch (action.type) {
        case ACTIONS.LOAD:
            return { ...state, items: action.payload || [], isLoading: false };
        case ACTIONS.ADD: {
            // ensure there is a stable wishId to dedupe
            const payload = { ...(action.payload || {}) };
            if (!payload.wishId) {
                payload.wishId = payload._id || payload.id || payload.sku || `${payload.vendorId || ''}::${payload.name || payload.title || payload.image || Date.now()}`;
            }

            const exists = state.items.find(i => (i.wishId && i.wishId === payload.wishId) || i._id === payload._id || i.id === payload.id);
            if (exists) return state;
            const newItems = [...state.items, payload];
            return { ...state, items: newItems };
        }
        case ACTIONS.REMOVE: {
            const key = action.payload;
            const filtered = state.items.filter(i => {
                const iKey = i.wishId || i._id || i.id;
                return iKey !== key;
            });
            return { ...state, items: filtered };
        }
        case ACTIONS.CLEAR:
            return { ...state, items: [] };
        default:
            return state;
    }
}

export const WishlistProvider = ({ children }) => {
    const [state, dispatch] = useReducer(reducer, initialState);

    useEffect(() => {
        (async () => {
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
        })();
    }, []);

    // persist on change
    useEffect(() => {
        (async () => {
            try {
                await AsyncStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(state.items));
            } catch (err) {
                console.error('Failed to save wishlist to storage', err);
            }
        })();
    }, [state.items]);

    const addToWishlist = (product) => dispatch({ type: ACTIONS.ADD, payload: product });
    const removeFromWishlist = (productId) => dispatch({ type: ACTIONS.REMOVE, payload: productId });
    const clearWishlist = () => dispatch({ type: ACTIONS.CLEAR });
    const isInWishlist = (productId) => state.items.some(i => (i._id || i.id) === productId);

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
