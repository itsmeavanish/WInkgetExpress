import api from '../config/api';

// Product Management Service
export const productService = {
  // Get vendor products (public route)
  getVendorProducts: async (vendorId, params = {}) => {
    try {
      const response = await api.get(`/business/products/vendor/${vendorId}`, {
        params: {
          page: params.page || 1,
          limit: params.limit || 50,
          sortBy: params.sortBy || 'createdAt',
          sortOrder: params.sortOrder || 'desc',
          search: params.search || '',
          category: params.category || '',
          status: params.status || 'all'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching vendor products:', error);
      throw error;
    }
  },

  // Get my products (authenticated vendor)
  getMyProducts: async (params = {}) => {
    try {
      const response = await api.get(`/business/products/vendor/my-products`, {
        params: {
          page: params.page || 1,
          limit: params.limit || 50,
          sortBy: params.sortBy || 'createdAt',
          sortOrder: params.sortOrder || 'desc',
          search: params.search || '',
          category: params.category || '',
          status: params.status || 'all'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching my products:', error);
      throw error;
    }
  },

  // Get single product
  getProduct: async (productId) => {
    try {
      const response = await api.get(`/business/products/${productId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching product:', error);
      throw error;
    }
  },

  // Create new product (authenticated vendor)
  createProduct: async (productData) => {
    try {
      const response = await api.post(`/business/products/`, productData);
      return response.data;
    } catch (error) {
      console.error('Error creating product:', error);
      throw error;
    }
  },

  // Update product (authenticated vendor)
  updateProduct: async (productId, productData) => {
    try {
      const response = await api.put(`/business/products/${productId}`, productData);
      return response.data;
    } catch (error) {
      console.error('Error updating product:', error);
      throw error;
    }
  },

  // Delete product (authenticated vendor)
  deleteProduct: async (productId) => {
    try {
      const response = await api.delete(`/business/products/${productId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting product:', error);
      throw error;
    }
  },

  // Toggle product visibility (using update product)
  toggleProductVisibility: async (productId, isActive) => {
    try {
      const response = await api.put(`/business/products/${productId}`, {
        isActive
      });
      return response.data;
    } catch (error) {
      console.error('Error toggling product visibility:', error);
      throw error;
    }
  },

  // Update product stock
  updateProductStock: async (productId, stock) => {
    try {
      const response = await api.patch(`/business/products/${productId}/stock`, {
        stock
      });
      return response.data;
    } catch (error) {
      console.error('Error updating product stock:', error);
      throw error;
    }
  },

  // Get product analytics
  getProductAnalytics: async (productId) => {
    try {
      const response = await api.get(`/business/products/${productId}/analytics`);
      return response.data;
    } catch (error) {
      console.error('Error fetching product analytics:', error);
      throw error;
    }
  }
};
