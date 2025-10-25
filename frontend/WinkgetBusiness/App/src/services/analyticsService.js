import api from '../config/api';

// Analytics Service
export const analyticsService = {
  // Get store analytics
  getStoreAnalytics: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/store/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching store analytics:', error);
      throw error;
    }
  },

  // Get sales analytics
  getSalesAnalytics: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/sales/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching sales analytics:', error);
      throw error;
    }
  },

  // Get orders analytics
  getOrdersAnalytics: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/orders/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching orders analytics:', error);
      throw error;
    }
  },

  // Get product performance
  getProductPerformance: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/products/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching product performance:', error);
      throw error;
    }
  },

  // Get revenue analytics
  getRevenueAnalytics: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/revenue/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching revenue analytics:', error);
      throw error;
    }
  },

  // Get customer analytics
  getCustomerAnalytics: async (vendorId, period = 'thisMonth') => {
    try {
      const response = await api.get(`/business/analytics/customers/${vendorId}`, {
        params: { period }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching customer analytics:', error);
      throw error;
    }
  }
};
