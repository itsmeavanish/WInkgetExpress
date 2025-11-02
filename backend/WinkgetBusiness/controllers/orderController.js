const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../../WinkgetExpress/models/User');
const mongoose = require('mongoose');

// Helper function to validate ObjectId
const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

// Async error wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Create Order
const createOrder = asyncHandler(async (req, res) => {
  const {
    userId,
    products,
    customerInfo,
    shippingAddress,
    deliveryType,
    paymentMethod,
    pricing
  } = req.body;

  // Validation
  if (!userId || !products || !customerInfo || !shippingAddress || !deliveryType || !paymentMethod) {
    return res.status(400).json({
      success: false,
      message: 'Missing required fields: userId, products, customerInfo, shippingAddress, deliveryType, paymentMethod'
    });
  }

  // Validate ObjectId format
  if (!isValidObjectId(userId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid userId format. Must be a valid MongoDB ObjectId.'
    });
  }

  // Validate products array
  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Products array is required and must not be empty'
    });
  }

  // Validate each product ObjectId
  for (const productItem of products) {
    if (!isValidObjectId(productItem.productId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid productId format: ${productItem.productId}. Must be a valid MongoDB ObjectId.`
      });
    }
  }

  // Check if user exists
  console.log('🔍 [createOrder] Looking for user with ID:', userId, 'Type:', typeof userId);
  let user = await User.findById(userId);
  if (!user) {
    console.error('❌ [createOrder] User not found with ID:', userId);
    // Try to find user by email if userId lookup fails
    if (customerInfo?.email) {
      const userByEmail = await User.findOne({ email: customerInfo.email });
      if (userByEmail) {
        console.log('✅ [createOrder] Found user by email, using ID:', userByEmail._id);
        userId = userByEmail._id.toString();
        user = userByEmail;
      } else {
        return res.status(404).json({
          success: false,
          message: 'User not found. Please ensure you are logged in.',
          receivedUserId: userId
        });
      }
    } else {
      return res.status(404).json({
        success: false,
        message: 'User not found. Please ensure you are logged in.',
        receivedUserId: userId
      });
    }
  } else {
    console.log('✅ [createOrder] User found:', user.email || user.name || 'Unknown');
  }

  // Validate and fetch product details
  const validatedProducts = [];
  let totalSubtotal = 0;

  for (const productItem of products) {
    const product = await Product.findById(productItem.productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${productItem.productId} not found`
      });
    }

    // Check stock availability
    if (product.units < productItem.quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock for product: ${product.title}. Available: ${product.units}, Requested: ${productItem.quantity}`
      });
    }

    const productPrice = product.price || 0;
    const itemTotal = productPrice * productItem.quantity;
    totalSubtotal += itemTotal;

    validatedProducts.push({
      productId: product._id,
      quantity: productItem.quantity,
      price: productPrice,
      title: product.title,
      image: product.images?.[0] || product.image || '',
      category: product.category
    });
  }

  // Calculate delivery charge
  const deliveryCharge = deliveryType === 'express' ? 99 : 49;
  const totalAmount = totalSubtotal + deliveryCharge;

  // Create order
  const orderData = {
    userId,
    products: validatedProducts,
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
    deliveryInfo: {
      type: deliveryType,
      charge: deliveryCharge
    },
    paymentInfo: {
      method: paymentMethod,
      status: 'Pending',
      amount: totalAmount
    },
    pricing: {
      subtotal: totalSubtotal,
      deliveryCharge: deliveryCharge,
      discount: Math.max(0, pricing?.discount || 0),
      total: Math.max(0, totalAmount - (pricing?.discount || 0)),
      savings: Math.max(0, pricing?.savings || 0)
    }
  };

  const order = new Order(orderData);
  
  try {
    await order.save();
  } catch (error) {
    console.error('Order creation error:', error);
    
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: validationErrors
      });
    }
    
    throw error; // Re-throw if it's not a handled error
  }

  // Populate the order for response
  await order.populate('userId', 'name email');
  await order.populate('products.productId');

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    data: {
      orderId: order._id, // Use MongoDB's built-in _id
      order: order
    }
  });
});

// Process Payment and Create Order
const processPaymentAndCreateOrder = asyncHandler(async (req, res) => {
  console.log('🚀 Starting processPaymentAndCreateOrder - Order creation after 3-second frontend delay');
  
  const {
    userId,
    products,
    customerInfo,
    shippingAddress,
    deliveryType,
    paymentMethod,
    pricing,
    paymentDetails
  } = req.body;

  // Validation
  if (!userId || !products || !customerInfo || !shippingAddress || !deliveryType || !paymentMethod) {
    return res.status(400).json({
      success: false,
      message: 'Missing required fields: userId, products, customerInfo, shippingAddress, deliveryType, paymentMethod'
    });
  }

  // Validate ObjectId format
  if (!isValidObjectId(userId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid userId format. Must be a valid MongoDB ObjectId.'
    });
  }

  // Validate products array
  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Products array is required and must not be empty'
    });
  }

  // Validate each product ObjectId
  for (const productItem of products) {
    if (!isValidObjectId(productItem.productId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid productId format: ${productItem.productId}. Must be a valid MongoDB ObjectId.`
      });
    }
  }

  // Check if user exists
  console.log('🔍 [processPaymentAndCreateOrder] Looking for user with ID:', userId, 'Type:', typeof userId);
  let user = await User.findById(userId);
  if (!user) {
    console.error('❌ [processPaymentAndCreateOrder] User not found with ID:', userId);
    // Try to find user by email if userId lookup fails
    if (customerInfo?.email) {
      const userByEmail = await User.findOne({ email: customerInfo.email });
      if (userByEmail) {
        console.log('✅ [processPaymentAndCreateOrder] Found user by email, using ID:', userByEmail._id);
        // Update userId to the correct one
        userId = userByEmail._id.toString();
        user = userByEmail;
      } else {
        return res.status(404).json({
          success: false,
          message: 'User not found. Please ensure you are logged in.',
          receivedUserId: userId
        });
      }
    } else {
      return res.status(404).json({
        success: false,
        message: 'User not found. Please ensure you are logged in.',
        receivedUserId: userId
      });
    }
  } else {
    console.log('✅ [processPaymentAndCreateOrder] User found:', user.email || user.name || 'Unknown');
  }

  // Validate and fetch product details
  const validatedProducts = [];
  let totalSubtotal = 0;

  for (const productItem of products) {
    const product = await Product.findById(productItem.productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${productItem.productId} not found`
      });
    }

    // Check stock availability
    if (product.units < productItem.quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock for product: ${product.title}. Available: ${product.units}, Requested: ${productItem.quantity}`
      });
    }

    const productPrice = product.price || 0;
    const itemTotal = productPrice * productItem.quantity;
    totalSubtotal += itemTotal;

    validatedProducts.push({
      productId: product._id,
      quantity: productItem.quantity,
      price: productPrice,
      title: product.title,
      image: product.images?.[0] || product.image || '',
      category: product.category
    });
  }

  // Calculate delivery charge
  const deliveryCharge = deliveryType === 'express' ? 99 : 49;
  const totalAmount = totalSubtotal + deliveryCharge;

  // Process payment based on method
  const paymentResult = await processDummyPayment(paymentMethod, paymentDetails, totalAmount);
  
  if (!paymentResult.success) {
    return res.status(400).json({
      success: false,
      message: paymentResult.message || 'Payment processing failed'
    });
  }

  // Create order only after successful payment
  const orderData = {
    userId,
    products: validatedProducts,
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
    deliveryInfo: {
      type: deliveryType,
      charge: deliveryCharge
    },
    paymentInfo: {
      method: paymentMethod,
      status: paymentResult.status,
      transactionId: paymentResult.transactionId,
      paymentGateway: paymentResult.paymentGateway,
      paidAt: paymentResult.paidAt,
      amount: totalAmount
    },
    pricing: {
      subtotal: totalSubtotal,
      deliveryCharge: deliveryCharge,
      discount: Math.max(0, pricing?.discount || 0),
      total: Math.max(0, totalAmount - (pricing?.discount || 0)),
      savings: Math.max(0, pricing?.savings || 0)
    }
  };

  const order = new Order(orderData);
  
  try {
    await order.save();
  } catch (error) {
    console.error('Order creation error:', error);
    
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: validationErrors
      });
    }
    
    throw error;
  }

  // Update order status based on payment
  if (paymentResult.status === 'Completed') {
    await order.updateStatus('Confirmed', 'Payment completed successfully', 'system');
  }

  // Populate the order for response
  await order.populate('userId', 'name email');
  await order.populate('products.productId');

  console.log('✅ Order created successfully after payment processing:', {
    orderId: order._id,
    paymentStatus: paymentResult.status,
    transactionId: paymentResult.transactionId
  });

  res.status(201).json({
    success: true,
    message: 'Order created and payment processed successfully',
    data: {
      orderId: order._id,
      order: order,
      paymentStatus: paymentResult.status,
      transactionId: paymentResult.transactionId
    }
  });
});

// Dummy Payment Processing Function
const processDummyPayment = async (paymentMethod, paymentDetails, amount) => {
  // Reduced delay since frontend already shows 3-second processing popup
  await new Promise(resolve => setTimeout(resolve, 500));

  const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  switch (paymentMethod) {
    case 'upi':
      return processUPIPayment(paymentDetails, amount, transactionId);
    case 'card':
      return processCardPayment(paymentDetails, amount, transactionId);
    case 'cod':
      return processCODPayment(amount, transactionId);
    default:
      return {
        success: false,
        message: 'Invalid payment method'
      };
  }
};

// UPI Payment Processing
const processUPIPayment = (paymentDetails, amount, transactionId) => {
  const { upiId } = paymentDetails;
  
  // Validate UPI ID format
  if (!upiId || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(upiId)) {
    return {
      success: false,
      message: 'Invalid UPI ID format'
    };
  }

  // Simulate UPI payment processing
  // In real implementation, this would integrate with UPI payment gateway
  const isSuccess = Math.random() > 0.1; // 90% success rate for demo

  return {
    success: isSuccess,
    status: isSuccess ? 'Completed' : 'Failed',
    transactionId: isSuccess ? transactionId : null,
    paymentGateway: 'UPI_MOCK',
    paidAt: isSuccess ? new Date() : null,
    message: isSuccess ? 'UPI payment processed successfully' : 'UPI payment failed'
  };
};

// Card Payment Processing
const processCardPayment = (paymentDetails, amount, transactionId) => {
  const { cardNumber, expiryDate, cvv, cardholderName } = paymentDetails;
  
  // Validate card details
  if (!cardNumber || !expiryDate || !cvv || !cardholderName) {
    return {
      success: false,
      message: 'All card details are required'
    };
  }

  // Validate card number (basic validation)
  const cleanCardNumber = cardNumber.replace(/\s/g, '');
  if (cleanCardNumber.length !== 16 || !/^\d+$/.test(cleanCardNumber)) {
    return {
      success: false,
      message: 'Invalid card number'
    };
  }

  // Validate expiry date
  if (!/^\d{2}\/\d{2}$/.test(expiryDate)) {
    return {
      success: false,
      message: 'Invalid expiry date format'
    };
  }

  // Validate CVV
  if (!/^\d{3}$/.test(cvv)) {
    return {
      success: false,
      message: 'Invalid CVV'
    };
  }

  // Simulate card payment processing
  const isSuccess = Math.random() > 0.15; // 85% success rate for demo

  return {
    success: isSuccess,
    status: isSuccess ? 'Completed' : 'Failed',
    transactionId: isSuccess ? transactionId : null,
    paymentGateway: 'CARD_MOCK',
    paidAt: isSuccess ? new Date() : null,
    message: isSuccess ? 'Card payment processed successfully' : 'Card payment failed'
  };
};

// COD Payment Processing
const processCODPayment = (amount, transactionId) => {
  // COD is always successful as payment is collected on delivery
  return {
    success: true,
    status: 'Pending', // COD is pending until delivery
    transactionId: transactionId,
    paymentGateway: 'COD',
    paidAt: null, // Will be set when payment is collected
    message: 'COD order confirmed. Payment will be collected on delivery.'
  };
};

// Process Payment (Legacy - for updating existing orders)
const processPayment = asyncHandler(async (req, res) => {
  const { orderId, transactionId, paymentGateway = 'mock', paymentStatus } = req.body;

  if (!orderId || !transactionId) {
    return res.status(400).json({
      success: false,
      message: 'Order ID and Transaction ID are required'
    });
  }

  const order = await Order.findById(orderId);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order not found'
    });
  }

  // Update payment information
  order.paymentInfo.transactionId = transactionId;
  order.paymentInfo.paymentGateway = paymentGateway;
  order.paymentInfo.status = paymentStatus || 'Completed';
  order.paymentInfo.paidAt = new Date();

  // Update order status based on payment
  if (paymentStatus === 'Completed') {
    await order.updateStatus('Confirmed', 'Payment completed successfully', 'system');
  } else if (paymentStatus === 'Failed') {
    await order.updateStatus('Placed', 'Payment failed', 'system');
  }

  await order.save();

  res.json({
    success: true,
    message: 'Payment processed successfully',
    data: {
      orderId: order._id, // Use MongoDB's built-in _id
      paymentStatus: order.paymentInfo.status,
      orderStatus: order.orderStatus
    }
  });
});

// Get Order by ID
const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await Order.findById(id)
    .populate('userId', 'name email')
    .populate('products.productId');
    
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order not found'
    });
  }

  res.json({
    success: true,
    data: order
  });
});

// Get User Orders
const getUserOrders = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { 
    status, 
    paymentStatus, 
    page = 1, 
    limit = 10 
  } = req.query;

  const options = {
    status,
    paymentStatus,
    limit: parseInt(limit),
    skip: (parseInt(page) - 1) * parseInt(limit)
  };

  const orders = await Order.findByUserId(userId, options);
  const totalOrders = await Order.countDocuments({ userId });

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
});

// Update Order Status (Admin only)
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, note } = req.body;

  if (!status) {
    return res.status(400).json({
      success: false,
      message: 'Status is required'
    });
  }

  const validStatuses = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
    });
  }

  const order = await Order.findById(id);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order not found'
    });
  }

  await order.updateStatus(status, note, req.user?.name || 'admin');
  await order.save();

  res.json({
    success: true,
    message: 'Order status updated successfully',
    data: {
      orderId: order._id, // Use MongoDB's built-in _id
      orderStatus: order.orderStatus,
      timeline: order.timeline
    }
  });
});

// Get All Orders (Admin)
const getAllOrders = asyncHandler(async (req, res) => {
  const {
    userId,
    orderStatus,
    paymentStatus,
    startDate,
    endDate,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;

  // Build query
  const query = {};
  
  if (userId) query.userId = userId;
  if (orderStatus) query.orderStatus = orderStatus;
  if (paymentStatus) query['paymentInfo.status'] = paymentStatus;
  
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  // Build sort object
  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

  const orders = await Order.find(query)
    .populate('userId', 'name email')
    .populate('products.productId')
    .sort(sort)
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
});

// Cancel Order
const cancelOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason, cancelledBy = 'user' } = req.body;

  const order = await Order.findById(id);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order not found'
    });
  }

  // Check if order can be cancelled
  const cancellableStatuses = ['Placed', 'Confirmed'];
  if (!cancellableStatuses.includes(order.orderStatus)) {
    return res.status(400).json({
      success: false,
      message: `Order cannot be cancelled. Current status: ${order.orderStatus}`
    });
  }

  await order.cancelOrder(reason, cancelledBy);
  await order.save();

  res.json({
    success: true,
    message: 'Order cancelled successfully',
    data: {
      orderId: order._id, // Use MongoDB's built-in _id
      orderStatus: order.orderStatus,
      cancellationReason: order.cancellationReason
    }
  });
});

// Get Order Statistics (Admin)
const getOrderStatistics = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  const query = {};
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const [
    totalOrders,
    totalRevenue,
    statusCounts,
    paymentStatusCounts,
    recentOrders
  ] = await Promise.all([
    Order.countDocuments(query),
    Order.aggregate([
      { $match: query },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } }
    ]),
    Order.aggregate([
      { $match: query },
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } }
    ]),
    Order.aggregate([
      { $match: query },
      { $group: { _id: '$paymentInfo.status', count: { $sum: 1 } } }
    ]),
    Order.find(query)
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(5)
  ]);

  res.json({
    success: true,
    data: {
      totalOrders,
      totalRevenue: totalRevenue[0]?.total || 0,
      statusBreakdown: statusCounts,
      paymentStatusBreakdown: paymentStatusCounts,
      recentOrders
    }
  });
});

module.exports = {
  createOrder,
  processPaymentAndCreateOrder,
  processPayment,
  getOrderById,
  getUserOrders,
  updateOrderStatus,
  getAllOrders,
  cancelOrder,
  getOrderStatistics
};
