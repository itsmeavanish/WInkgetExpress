const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    // User Reference
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'User', 
      required: true, 
      index: true 
    },
    
    
    // Product Information
    products: [{
      productId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'WB_Product', 
        required: true 
      },
      quantity: { 
        type: Number, 
        required: true, 
        min: 1 
      },
      price: { 
        type: Number, 
        required: true, 
        min: 0 
      },
      title: { 
        type: String, 
        required: true 
      },
      image: { 
        type: String 
      },
      category: { 
        type: String 
      }
    }],
    
    // Customer Information
    customerInfo: {
      fullName: { 
        type: String, 
        required: true, 
        trim: true 
      },
      email: { 
        type: String, 
        required: true, 
        trim: true, 
        lowercase: true 
      },
      mobileNumber: { 
        type: String, 
        required: true, 
        trim: true 
      }
    },
    
    // Shipping Address
    shippingAddress: {
      addressLine1: { 
        type: String, 
        required: true, 
        trim: true 
      },
      addressLine2: { 
        type: String, 
        trim: true 
      },
      city: { 
        type: String, 
        required: true, 
        trim: true 
      },
      state: { 
        type: String, 
        required: true, 
        trim: true 
      },
      pincode: { 
        type: String, 
        required: true, 
        trim: true 
      },
      country: { 
        type: String, 
        default: 'India', 
        trim: true 
      }
    },
    
    // Order Status and Timeline
    orderStatus: { 
      type: String, 
      enum: ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'], 
      default: 'Placed', 
      index: true 
    },
    
    timeline: [{
      status: { 
        type: String, 
        required: true 
      },
      note: { 
        type: String, 
        trim: true 
      },
      timestamp: { 
        type: Date, 
        default: Date.now 
      },
      updatedBy: { 
        type: String, 
        default: 'system' 
      }
    }],
    
    // Payment Information
    paymentInfo: {
      method: { 
        type: String, 
        enum: ['upi', 'card', 'cod'], 
        required: true 
      },
      status: { 
        type: String, 
        enum: ['Pending', 'Completed', 'Failed', 'Refunded'], 
        default: 'Pending', 
        index: true 
      },
      transactionId: { 
        type: String, 
        trim: true 
      },
      paymentGateway: { 
        type: String, 
        trim: true 
      },
      paidAt: { 
        type: Date 
      },
      amount: { 
        type: Number, 
        required: true, 
        min: 0 
      }
    },
    
    // Delivery Information
    deliveryInfo: {
      type: { 
        type: String, 
        enum: ['standard', 'express'], 
        required: true 
      },
      charge: { 
        type: Number, 
        required: true, 
        min: 0 
      },
      estimatedDelivery: { 
        type: Date 
      },
      trackingNumber: { 
        type: String, 
        trim: true 
      },
      courierService: { 
        type: String, 
        trim: true 
      }
    },
    
    // Pricing Breakdown
    pricing: {
      subtotal: { 
        type: Number, 
        required: true, 
        min: 0 
      },
      deliveryCharge: { 
        type: Number, 
        required: true, 
        min: 0 
      },
      discount: { 
        type: Number, 
        default: 0, 
        min: 0 
      },
      total: { 
        type: Number, 
        required: true, 
        min: 0 
      },
      savings: { 
        type: Number, 
        default: 0, 
        min: 0 
      }
    },
    
    // Additional Information
    notes: { 
      type: String, 
      trim: true 
    },
    cancelledBy: { 
      type: String, 
      enum: ['user', 'admin', 'system'] 
    },
    cancellationReason: { 
      type: String, 
      trim: true 
    },
    refundAmount: { 
      type: Number, 
      min: 0 
    },
    refundStatus: { 
      type: String, 
      enum: ['Pending', 'Completed', 'Failed'] 
    }
  },
  { 
    timestamps: true 
  }
);

// Indexes for optimized queries
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ 'paymentInfo.status': 1, createdAt: -1 });
orderSchema.index({ 'customerInfo.email': 1 });
orderSchema.index({ 'shippingAddress.pincode': 1 });
orderSchema.index({ createdAt: -1 });

// Pre-save middleware to initialize timeline
orderSchema.pre('save', function(next) {
  if (this.isNew) {
    // CRITICAL: Remove any legacy fields that might cause conflicts
    // This ensures no orderNumber or orderId fields are ever set
    delete this.orderNumber;
    delete this.orderId;
    
    // Initialize timeline
    this.timeline = [{
      status: 'Placed',
      note: 'Order placed successfully',
      timestamp: new Date(),
      updatedBy: 'system'
    }];
    
    // Calculate estimated delivery based on delivery type
    const deliveryDays = this.deliveryInfo.type === 'express' ? 2 : 5;
    this.deliveryInfo.estimatedDelivery = new Date(Date.now() + deliveryDays * 24 * 60 * 60 * 1000);
  }
  next();
});

// Instance methods
orderSchema.methods.updateStatus = function(newStatus, note, updatedBy = 'system') {
  this.orderStatus = newStatus;
  this.timeline.push({
    status: newStatus,
    note: note || `Order status updated to ${newStatus}`,
    timestamp: new Date(),
    updatedBy: updatedBy
  });
  return this.save();
};

orderSchema.methods.cancelOrder = function(reason, cancelledBy = 'user') {
  this.orderStatus = 'Cancelled';
  this.cancelledBy = cancelledBy;
  this.cancellationReason = reason;
  this.timeline.push({
    status: 'Cancelled',
    note: `Order cancelled: ${reason}`,
    timestamp: new Date(),
    updatedBy: cancelledBy
  });
  return this.save();
};

// Static methods
orderSchema.statics.findByUserId = function(userId, options = {}) {
  const query = { userId };
  
  if (options.status) {
    query.orderStatus = options.status;
  }
  
  if (options.paymentStatus) {
    query['paymentInfo.status'] = options.paymentStatus;
  }
  
  return this.find(query)
    .populate('userId', 'name email')
    .populate('products.productId')
    .sort({ createdAt: -1 })
    .limit(options.limit || 20)
    .skip(options.skip || 0);
};

module.exports = mongoose.model('WB_Order', orderSchema);
