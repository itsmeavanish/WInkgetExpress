import api from '../config/api';

// Store Management Service
export const storeService = {
  // Get store information (public vendor profile)
  getStoreInfo: async (vendorId) => {
    try {
      const response = await api.get(`/business/vendors/public/${vendorId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching store info:', error);
      throw error;
    }
  },

  // Get current vendor profile (authenticated)
  getCurrentVendor: async () => {
    try {
      const response = await api.get(`/business/vendors/profile`);
      return response.data;
    } catch (error) {
      console.error('Error fetching current vendor:', error);
      throw error;
    }
  },

  // Update store information (authenticated)
  updateStoreInfo: async (storeData) => {
    try {
      const response = await api.put(`/business/vendors/profile`, storeData);
      return response.data;
    } catch (error) {
      console.error('Error updating store info:', error);
      throw error;
    }
  },

  // Toggle store status (online/offline) - using profile update
  toggleStoreStatus: async (isOnline) => {
    try {
      const response = await api.put(`/business/vendors/profile`, {
        isOnline
      });
      return response.data;
    } catch (error) {
      console.error('Error toggling store status:', error);
      throw error;
    }
  },

  // Get store statistics (authenticated)
  getStoreStats: async () => {
    try {
      const response = await api.get(`/business/vendors/stats`);
      return response.data;
    } catch (error) {
      console.error('Error fetching store stats:', error);
      throw error;
    }
  },

  // Get store analytics (placeholder - not implemented in backend yet)
  getStoreAnalytics: async (period = 'thisMonth') => {
    try {
      // This endpoint doesn't exist yet, return mock data
      return {
        thisWeek: { sales: 45000, orders: 23, growth: 15 },
        thisMonth: { sales: 180000, orders: 89, growth: 23 },
        allTime: { sales: 1250000, orders: 567, growth: 45 }
      };
    } catch (error) {
      console.error('Error fetching store analytics:', error);
      throw error;
    }
  }
};
