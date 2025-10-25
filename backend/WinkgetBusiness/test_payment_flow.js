const mongoose = require('mongoose');
const Order = require('./models/Order');
const Product = require('./models/Product');
const User = require('../WinkgetExpress/models/User');

// Test the new payment flow
async function testPaymentFlow() {
  try {
    // Connect to MongoDB
    await mongoose.connect('mongodb://localhost:27017/winkget', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    // Test data
    const testData = {
      userId: '507f1f77bcf86cd799439011', // Replace with actual user ID
      products: [{
        productId: '507f1f77bcf86cd799439012', // Replace with actual product ID
        quantity: 2
      }],
      customerInfo: {
        fullName: 'John Doe',
        email: 'john@example.com',
        mobileNumber: '9876543210'
      },
      shippingAddress: {
        addressLine1: '123 Main Street',
        addressLine2: 'Apt 4B',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
        country: 'India'
      },
      deliveryType: 'standard',
      paymentMethod: 'upi',
      paymentDetails: {
        upiId: 'john@paytm'
      },
      pricing: {
        discount: 0,
        savings: 0
      }
    };

    console.log('🧪 Testing UPI Payment Flow...');
    
    // Import the controller function
    const { processPaymentAndCreateOrder } = require('./controllers/orderController');
    
    // Create a mock request object
    const mockReq = {
      body: testData
    };
    
    // Create a mock response object
    const mockRes = {
      status: (code) => ({
        json: (data) => {
          console.log(`📊 Response Status: ${code}`);
          console.log('📋 Response Data:', JSON.stringify(data, null, 2));
          return mockRes;
        }
      }),
      json: (data) => {
        console.log('📋 Response Data:', JSON.stringify(data, null, 2));
        return mockRes;
      }
    };

    // Test the payment processing
    await processPaymentAndCreateOrder(mockReq, mockRes);
    
    console.log('✅ Payment flow test completed');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    // Close the connection
    await mongoose.connection.close();
    console.log('🔌 MongoDB connection closed');
  }
}

// Run the test
testPaymentFlow();
