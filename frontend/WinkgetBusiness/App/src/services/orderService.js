import api from '../config/api';

// Order API endpoints
const ORDER_ENDPOINTS = {
  CREATE: '/business/orders/create',
  PROCESS_PAYMENT: '/business/orders/process-payment',
  PAYMENT: '/business/orders/payment',
  GET_BY_ID: '/business/orders',
  GET_USER_ORDERS: '/business/orders/user',
  UPDATE_STATUS: '/business/orders',
  CANCEL: '/business/orders',
  TIMELINE: '/business/orders',
  STATISTICS: '/business/orders/admin/statistics',
  SEARCH: '/business/orders/search/orders',
  EXPORT: '/business/orders/export/orders'
};

// Order Service Class
class OrderService {
  
  // Create a new order (Legacy)
  static async createOrder(orderData) {
    try {
      console.log('🛒 Creating order:', orderData);
      const response = await api.post(ORDER_ENDPOINTS.CREATE, orderData);
      console.log('✅ Order created successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error creating order:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Process payment and create order (New flow)
  static async processPaymentAndCreateOrder(orderData) {
    try {
      console.log('💳 Processing payment and creating order:', orderData);
      const response = await api.post(ORDER_ENDPOINTS.PROCESS_PAYMENT, orderData);
      console.log('✅ Payment processed and order created successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error processing payment and creating order:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Process payment for an order
  static async processPayment(paymentData) {
    try {
      console.log('💳 Processing payment:', paymentData);
      const response = await api.post(ORDER_ENDPOINTS.PAYMENT, paymentData);
      console.log('✅ Payment processed successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error processing payment:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Get order by ID
  static async getOrderById(orderId) {
    try {
      console.log('📋 Getting order by ID:', orderId);
      const response = await api.get(`${ORDER_ENDPOINTS.GET_BY_ID}/${orderId}`);
      console.log('✅ Order retrieved successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error getting order:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Get all orders for the current user
  static async getAllOrders(userId, options = {}) {
    try {
      console.log('📋 Getting all orders for current user:', userId, options);
      const params = new URLSearchParams();
      
      if (options.status) params.append('status', options.status);
      if (options.paymentStatus) params.append('paymentStatus', options.paymentStatus);
      if (options.page) params.append('page', options.page);
      if (options.limit) params.append('limit', options.limit);

      const queryString = params.toString();
      const url = `${ORDER_ENDPOINTS.GET_USER_ORDERS}/${userId}${queryString ? `?${queryString}` : ''}`;
      
      const response = await api.get(url);
      console.log('✅ All orders retrieved successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error getting all orders:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Get user's orders
  static async getUserOrders(userId, options = {}) {
    try {
      console.log('👤 Getting user orders:', userId, options);
      const params = new URLSearchParams();
      
      if (options.status) params.append('status', options.status);
      if (options.paymentStatus) params.append('paymentStatus', options.paymentStatus);
      if (options.page) params.append('page', options.page);
      if (options.limit) params.append('limit', options.limit);

      const queryString = params.toString();
      const url = `${ORDER_ENDPOINTS.GET_USER_ORDERS}/${userId}${queryString ? `?${queryString}` : ''}`;
      
      const response = await api.get(url);
      console.log('✅ User orders retrieved successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error getting user orders:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Update order status (Admin)
  static async updateOrderStatus(orderId, statusData) {
    try {
      console.log('🔄 Updating order status:', orderId, statusData);
      const response = await api.put(`${ORDER_ENDPOINTS.UPDATE_STATUS}/${orderId}/status`, statusData);
      console.log('✅ Order status updated successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error updating order status:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Cancel order
  static async cancelOrder(orderId, cancelData) {
    try {
      console.log('❌ Cancelling order:', orderId, cancelData);
      const response = await api.put(`${ORDER_ENDPOINTS.CANCEL}/${orderId}/cancel`, cancelData);
      console.log('✅ Order cancelled successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error cancelling order:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Get order timeline
  static async getOrderTimeline(orderId) {
    try {
      console.log('📅 Getting order timeline:', orderId);
      const response = await api.get(`${ORDER_ENDPOINTS.TIMELINE}/${orderId}/timeline`);
      console.log('✅ Order timeline retrieved successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error getting order timeline:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Get order statistics (Admin)
  static async getOrderStatistics(options = {}) {
    try {
      console.log('📊 Getting order statistics:', options);
      const params = new URLSearchParams();
      
      if (options.startDate) params.append('startDate', options.startDate);
      if (options.endDate) params.append('endDate', options.endDate);

      const queryString = params.toString();
      const url = `${ORDER_ENDPOINTS.STATISTICS}${queryString ? `?${queryString}` : ''}`;
      
      const response = await api.get(url);
      console.log('✅ Order statistics retrieved successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error getting order statistics:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Search orders (Admin)
  static async searchOrders(searchQuery, options = {}) {
    try {
      console.log('🔍 Searching orders:', searchQuery, options);
      const params = new URLSearchParams();
      params.append('q', searchQuery);
      
      if (options.page) params.append('page', options.page);
      if (options.limit) params.append('limit', options.limit);

      const queryString = params.toString();
      const url = `${ORDER_ENDPOINTS.SEARCH}?${queryString}`;
      
      const response = await api.get(url);
      console.log('✅ Orders search completed successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error searching orders:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Export orders (Admin)
  static async exportOrders(options = {}) {
    try {
      console.log('📤 Exporting orders:', options);
      const params = new URLSearchParams();
      
      if (options.startDate) params.append('startDate', options.startDate);
      if (options.endDate) params.append('endDate', options.endDate);
      if (options.format) params.append('format', options.format);

      const queryString = params.toString();
      const url = `${ORDER_ENDPOINTS.EXPORT}/orders${queryString ? `?${queryString}` : ''}`;
      
      const response = await api.get(url);
      console.log('✅ Orders exported successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Error exporting orders:', error.response?.data || error.message);
      throw this.handleError(error);
    }
  }

  // Error handler
  static handleError(error) {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      return {
        message: data?.message || 'An error occurred',
        status,
        data: data,
        isNetworkError: false
      };
    } else if (error.request) {
      // Network error
      return {
        message: 'Network error. Please check your connection.',
        status: 0,
        isNetworkError: true
      };
    } else {
      // Other error
      return {
        message: error.message || 'An unexpected error occurred',
        status: 0,
        isNetworkError: false
      };
    }
  }

  // Helper method to format order data for API
  static formatOrderData(product, quantity, customerInfo, shippingAddress, deliveryType, paymentMethod, pricing = {}) {
    return {
      userId: customerInfo.userId, // Assuming userId is passed in customerInfo
      products: [{
        productId: product._id,
        quantity: quantity
      }],
      customerInfo: {
        fullName: customerInfo.fullName,
        email: customerInfo.email,
        mobileNumber: customerInfo.mobileNumber
      },
      shippingAddress: {
        addressLine1: shippingAddress.addressLine1,
        addressLine2: shippingAddress.addressLine2 || '',
        city: shippingAddress.city,
        state: shippingAddress.state,
        pincode: shippingAddress.pincode,
        country: shippingAddress.country || 'India'
      },
      deliveryType: deliveryType,
      paymentMethod: paymentMethod,
      pricing: {
        discount: Math.max(0, pricing.discount || 0),
        savings: Math.max(0, pricing.savings || 0)
      }
    };
  }

  // Helper method to format payment data for API
  static formatPaymentData(orderId, transactionId, paymentGateway = 'mock', paymentStatus = 'Completed') {
    return {
      orderId: orderId,
      transactionId: transactionId,
      paymentGateway: paymentGateway,
      paymentStatus: paymentStatus
    };
  }

  // Helper method to format payment and order data for new API
  static formatPaymentAndOrderData(product, quantity, customerInfo, shippingAddress, deliveryType, paymentMethod, paymentDetails, pricing = {}) {
    return {
      userId: customerInfo.userId,
      products: [{
        productId: product._id,
        quantity: quantity
      }],
      customerInfo: {
        fullName: customerInfo.fullName,
        email: customerInfo.email,
        mobileNumber: customerInfo.mobileNumber
      },
      shippingAddress: {
        addressLine1: shippingAddress.addressLine1,
        addressLine2: shippingAddress.addressLine2 || '',
        city: shippingAddress.city,
        state: shippingAddress.state,
        pincode: shippingAddress.pincode,
        country: shippingAddress.country || 'India'
      },
      deliveryType: deliveryType,
      paymentMethod: paymentMethod,
      paymentDetails: paymentDetails,
      pricing: {
        discount: Math.max(0, pricing.discount || 0),
        savings: Math.max(0, pricing.savings || 0)
      }
    };
  }
}

export default OrderService;
