const express = require('express');
const router = express.Router();
const {
  createOrder,
  processPaymentAndCreateOrder,
  processPayment,
  getOrderById,
  getUserOrders,
  updateOrderStatus,
  getAllOrders,
  cancelOrder,
  getOrderStatistics
} = require('../controllers/orderController');

// Middleware for authentication (you can implement this based on your auth system)
const authenticateUser = (req, res, next) => {
  // This is a placeholder - implement your authentication logic here
  // For now, we'll assume the user ID is passed in the request body or headers
  next();
};

const authenticateAdmin = (req, res, next) => {
  // This is a placeholder - implement your admin authentication logic here
  // For now, we'll assume admin authentication is handled elsewhere
  next();
};

// Public Routes (for frontend integration)

// Create Order (Buy Now flow) - Legacy
router.post('/create', authenticateUser, createOrder);

// Process Payment and Create Order (New flow)
router.post('/process-payment', authenticateUser, processPaymentAndCreateOrder);

// Process Payment (Legacy - for updating existing orders)
router.post('/payment', authenticateUser, processPayment);

// Get Order by ID (for order summary)
router.get('/:id', getOrderById);

// User Routes

// Get User's Orders
router.get('/user/:userId', authenticateUser, getUserOrders);

// Cancel Order
router.put('/:id/cancel', authenticateUser, cancelOrder);

// Admin Routes

// Get All Orders (with filters and pagination)
router.get('/', authenticateAdmin, getAllOrders);

// Update Order Status
router.put('/:id/status', authenticateAdmin, updateOrderStatus);

// Get Order Statistics
router.get('/admin/statistics', authenticateAdmin, getOrderStatistics);

// Additional utility routes

// Get Order Timeline
router.get('/:id/timeline', async (req, res) => {
  try {
    const Order = require('../models/Order');
    const order = await Order.findOne({ orderId: req.params.id });
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: {
        orderId: order.orderId,
        orderStatus: order.orderStatus,
        timeline: order.timeline
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching order timeline',
      error: error.message
    });
  }
});

// Search Orders
router.get('/search/orders', authenticateAdmin, async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    const Order = require('../models/Order');
    
    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const query = {
      $or: [
        { orderId: { $regex: q, $options: 'i' } },
        { 'customerInfo.fullName': { $regex: q, $options: 'i' } },
        { 'customerInfo.email': { $regex: q, $options: 'i' } },
        { 'customerInfo.mobileNumber': { $regex: q, $options: 'i' } }
      ]
    };

    const orders = await Order.find(query)
      .populate('userId', 'name email')
      .populate('products.productId')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const totalOrders = await Order.countDocuments(query);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalOrders / parseInt(limit)),
          totalOrders,
          hasNext: parseInt(page) * parseInt(limit) < totalOrders,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching orders',
      error: error.message
    });
  }
});

// Bulk Update Order Status (Admin)
router.put('/bulk/status', authenticateAdmin, async (req, res) => {
  try {
    const { orderIds, status, note } = req.body;
    
    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order IDs array is required'
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }

    const Order = require('../models/Order');
    const validStatuses = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
      });
    }

    const results = [];
    
    for (const orderId of orderIds) {
      const order = await Order.findOne({ orderId });
      if (order) {
        await order.updateStatus(status, note, req.user?.name || 'admin');
        await order.save();
        results.push({ orderId, success: true });
      } else {
        results.push({ orderId, success: false, error: 'Order not found' });
      }
    }

    res.json({
      success: true,
      message: 'Bulk status update completed',
      data: results
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error in bulk status update',
      error: error.message
    });
  }
});

// Export Orders (Admin)
router.get('/export/orders', authenticateAdmin, async (req, res) => {
  try {
    const { startDate, endDate, format = 'json' } = req.query;
    const Order = require('../models/Order');
    
    const query = {};
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const orders = await Order.find(query)
      .populate('userId', 'name email')
      .populate('products.productId')
      .sort({ createdAt: -1 });

    if (format === 'csv') {
      // Convert to CSV format
      const csvHeaders = [
        'Order ID',
        'Customer Name',
        'Customer Email',
        'Customer Phone',
        'Order Status',
        'Payment Status',
        'Total Amount',
        'Created At'
      ];

      const csvRows = orders.map(order => [
        order.orderId,
        order.customerInfo.fullName,
        order.customerInfo.email,
        order.customerInfo.mobileNumber,
        order.orderStatus,
        order.paymentInfo.status,
        order.pricing.total,
        order.createdAt.toISOString()
      ]);

      const csvContent = [csvHeaders, ...csvRows]
        .map(row => row.map(field => `"${field}"`).join(','))
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=orders.csv');
      res.send(csvContent);
    } else {
      res.json({
        success: true,
        data: orders
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error exporting orders',
      error: error.message
    });
  }
});

module.exports = router;
