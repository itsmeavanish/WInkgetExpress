import api from '../config/api';

// Promotion Service
export const promotionService = {
  // Get vendor promotions
  getVendorPromotions: async (vendorId) => {
    try {
      const response = await api.get(`/business/promotions/vendor/${vendorId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching vendor promotions:', error);
      throw error;
    }
  },

  // Get featured products
  getFeaturedProducts: async (vendorId) => {
    try {
      const response = await api.get(`/business/products/vendor/${vendorId}/featured`);
      return response.data;
    } catch (error) {
      console.error('Error fetching featured products:', error);
      throw error;
    }
  },

  // Create promotion
  createPromotion: async (vendorId, promotionData) => {
    try {
      const response = await api.post(`/business/promotions/vendor/${vendorId}`, promotionData);
      return response.data;
    } catch (error) {
      console.error('Error creating promotion:', error);
      throw error;
    }
  },

  // Update promotion
  updatePromotion: async (promotionId, promotionData) => {
    try {
      const response = await api.put(`/business/promotions/${promotionId}`, promotionData);
      return response.data;
    } catch (error) {
      console.error('Error updating promotion:', error);
      throw error;
    }
  },

  // Delete promotion
  deletePromotion: async (promotionId) => {
    try {
      const response = await api.delete(`/business/promotions/${promotionId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting promotion:', error);
      throw error;
    }
  },

  // Toggle promotion status
  togglePromotionStatus: async (promotionId, isActive) => {
    try {
      const response = await api.patch(`/business/promotions/${promotionId}/status`, {
        isActive
      });
      return response.data;
    } catch (error) {
      console.error('Error toggling promotion status:', error);
      throw error;
    }
  },

  // Set featured product
  setFeaturedProduct: async (vendorId, productId, isFeatured) => {
    try {
      const response = await api.patch(`/business/products/${productId}/featured`, {
        isFeatured
      });
      return response.data;
    } catch (error) {
      console.error('Error setting featured product:', error);
      throw error;
    }
  },

  // Get promotion analytics
  getPromotionAnalytics: async (promotionId) => {
    try {
      const response = await api.get(`/business/promotions/${promotionId}/analytics`);
      return response.data;
    } catch (error) {
      console.error('Error fetching promotion analytics:', error);
      throw error;
    }
  }
};
