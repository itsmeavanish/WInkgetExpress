
import api from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Review Service
export const reviewService = {
  // Create a review
  createReview: async (reviewData) => {
    // Basic validation: productId and rating are required
    try {
      const objectIdPattern = /^[0-9a-fA-F]{24}$/;
      if (!reviewData || !reviewData.productId || !objectIdPattern.test(String(reviewData.productId))) {
        const err = new Error('Invalid productId provided for review');
        err.isClientValidation = true;
        throw err;
      }

      if (!reviewData.rating || reviewData.rating < 1 || reviewData.rating > 5) {
        const err = new Error('Rating must be between 1 and 5');
        err.isClientValidation = true;
        throw err;
      }

      // Log the full endpoint for easier debugging and check auth token
      const base = String(api.defaults.baseURL || "").replace(/\/$/, "");
      const endpoint = '/business/reviews';
      const fullUrl = `${base}${endpoint}`;
      console.log('📡 Submitting review to:', fullUrl, 'productId:', reviewData.productId);

      try {
        const token = await AsyncStorage.getItem('authToken');
        console.log('🔐 Auth token present:', !!token);
        if (!token) {
          const err = new Error('Authentication required. Please sign in to submit a review.');
          err.status = 401;
          err.isAuthError = true;
          throw err;
        }
      } catch (e) {
        if (e.isAuthError) throw e;
        console.warn('Could not read auth token from storage for debug:', e?.message || e);
      }

      const response = await api.post(endpoint, reviewData);
      
      if (response.data && response.data.success) {
        return response.data;
      }
      
      // If response doesn't have expected structure, return as-is
      return { success: true, data: response.data };
    } catch (error) {
      // Handle authentication errors
      if (error.response?.status === 401 || error.isAuthError) {
        const e = new Error('Authentication required. Please sign in to submit a review.');
        e.status = 401;
        e.isAuthError = true;
        throw e;
      }

      // Handle validation errors from backend
      if (error.response?.status === 400) {
        const e = new Error(error.response?.data?.message || 'Invalid review data');
        e.status = 400;
        e.isClientValidation = true;
        throw e;
      }

      // Handle 404 - route not found
      if (error.response?.status === 404) {
        console.error('❌ Review endpoint returned 404:', `${api.defaults.baseURL}/business/reviews`);
        console.error('Response:', error.response?.data);
        const e = new Error('Review service unavailable. The endpoint was not found on the server.');
        e.status = 404;
        throw e;
      }

      // Handle other errors
      console.error('Error creating review:', error);
      const e = new Error(error.response?.data?.message || error.message || 'Failed to submit review. Please try again.');
      e.status = error.response?.status || 500;
      throw e;
    }
  },

  // Get reviews for a product
  getProductReviews: async (productId, params = {}) => {
    // Validate productId before making the HTTP request
    try {
      const objectIdPattern = /^[0-9a-fA-F]{24}$/;
      if (!productId || !objectIdPattern.test(String(productId))) {
        // Return an empty, successful response so callers don't have to handle a thrown error
        return {
          success: true,
          data: {
            reviews: [],
            pagination: { total: 0, page: 1, limit: 0, pages: 0 },
            stats: { averageRating: "0.0", totalRatings: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
          },
        };
      }

      const response = await api.get(`/business/reviews/product/${productId}`, {
        params: {
          page: params.page || 1,
          limit: params.limit || 50,
          rating: params.rating || '',
          sortBy: params.sortBy || 'createdAt',
          sortOrder: params.sortOrder || 'desc',
        },
      });
      return response.data;
    } catch (error) {
      // If the backend returns 404 for reviews (no reviews or missing product), return empty data
      if (error.response && error.response.status === 404) {
        console.warn('Product reviews endpoint returned 404 — returning empty reviews. productId:', productId);
        return {
          success: true,
          data: {
            reviews: [],
            pagination: { total: 0, page: 1, limit: 0, pages: 0 },
            stats: { averageRating: "0.0", totalRatings: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
          },
        };
      }

      console.error('Error fetching product reviews:', error);
      throw error;
    }
  },

  // Update a review
  updateReview: async (reviewId, reviewData) => {
    try {
      const response = await api.put(`/business/reviews/${reviewId}`, reviewData);
      return response.data;
    } catch (error) {
      console.error('Error updating review:', error);
      throw error;
    }
  },

  // Delete a review
  deleteReview: async (reviewId) => {
    try {
      const response = await api.delete(`/business/reviews/${reviewId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting review:', error);
      throw error;
    }
  },
};

