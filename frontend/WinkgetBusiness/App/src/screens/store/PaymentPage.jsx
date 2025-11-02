import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Alert,
  Dimensions,
  Image,
  TextInput,
  Animated,
} from 'react-native';
import {
  Card,
  RadioButton,
  Surface,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import OrderService from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';

const { width } = Dimensions.get('window');

const PaymentPage = ({ route, navigation }) => {
  const {
    product,
    quantity,
    customerInfo,
    shippingAddress,
    deliveryType,
    pricing,
    subtotal,
    deliveryCharge,
    total,
    savings,
  } = route.params;

  const { user, isAuthenticated } = useAuth();

  // Safety check for required data
  if (!product || !customerInfo || !shippingAddress) {
    Alert.alert('Error', 'Required information is missing. Please try again.', [
      { text: 'OK', onPress: () => navigation.goBack() }
    ]);
    return null;
  }

  // Check if user is authenticated
  if (!isAuthenticated || !user) {
    Alert.alert('Authentication Required', 'Please log in to process payment.', [
      { text: 'OK', onPress: () => navigation.navigate('Login') }
    ]);
    return null;
  }

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('upi');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingCountdown, setProcessingCountdown] = useState(3);
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: '',
  });
  const [upiId, setUpiId] = useState('');
  const [errors, setErrors] = useState({});
  const [isDemoMode, setIsDemoMode] = useState(true); // Demo mode flag
  const [apiError, setApiError] = useState(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);


  const formatPrice = (price) => {
    return `₹${price?.toLocaleString() || "0"}`;
  };

  const formatCardNumber = (text) => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, '');
    // Add spaces every 4 digits
    const formatted = cleaned.replace(/(\d{4})(?=\d)/g, '$1 ');
    return formatted;
  };

  const formatExpiryDate = (text) => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, '');
    // Add slash after 2 digits
    if (cleaned.length >= 2) {
      return cleaned.substring(0, 2) + '/' + cleaned.substring(2, 4);
    }
    return cleaned;
  };

  const validatePayment = () => {
    console.log('🔍 Validating payment...');
    console.log('🎮 Demo mode:', isDemoMode);
    console.log('💳 Payment method:', selectedPaymentMethod);
    
    // In demo mode, always pass validation
    if (isDemoMode) {
      console.log('✅ Demo mode: Validation passed');
      setErrors({});
      return true;
    }

    // Real validation for production mode
    const newErrors = {};
    if (selectedPaymentMethod === 'card') {
      if (!cardDetails.cardNumber || cardDetails.cardNumber.replace(/\s/g, '').length !== 16) {
        newErrors.cardNumber = 'Please enter a valid 16-digit card number';
      }
      if (!cardDetails.expiryDate || cardDetails.expiryDate.length !== 5) {
        newErrors.expiryDate = 'Please enter a valid expiry date (MM/YY)';
      }
      if (!cardDetails.cvv || cardDetails.cvv.length !== 3) {
        newErrors.cvv = 'Please enter a valid 3-digit CVV';
      }
      if (!cardDetails.cardholderName.trim()) {
        newErrors.cardholderName = 'Cardholder name is required';
      }
    } else if (selectedPaymentMethod === 'upi') {
      if (!upiId.trim()) {
        newErrors.upiId = 'UPI ID is required';
      } else if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(upiId)) {
        newErrors.upiId = 'Please enter a valid UPI ID';
      }
    }

    setErrors(newErrors);
    const isValid = Object.keys(newErrors).length === 0;
    console.log('🔍 Validation result:', isValid ? 'PASSED' : 'FAILED');
    return isValid;
  };

  const handlePayment = () => {
    console.log('🚀 Starting payment process...');
    console.log('💳 Selected payment method:', selectedPaymentMethod);
    console.log('📝 UPI ID:', upiId);
    console.log('💳 Card details:', cardDetails);
    
    // Prevent multiple simultaneous payments
    if (isProcessing) {
      console.log('⚠️ Payment already in progress');
      return;
    }
    
    // In demo mode, skip validation and proceed directly
    if (isDemoMode) {
      console.log('🎮 Demo mode: Skipping validation, proceeding with payment');
    } else {
      if (!validatePayment()) {
        console.log('❌ Payment validation failed');
        return;
      }
      console.log('✅ Payment validation passed');
    }

    console.log('✅ Starting payment processing...');
    setIsProcessing(true);
    setApiError(null);
    setProcessingCountdown(3);
    
    // Start pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Start countdown timer
    const countdownInterval = setInterval(() => {
      setProcessingCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          console.log('🔄 3-second delay completed, now processing payment and creating order...');
          processPayment();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const processPayment = async () => {
    console.log('🚀 processPayment function called!');
    try {
      // REAL API CALL: Create order in database after 3-second delay
      console.log('💳 Processing payment and creating order...');
      console.log('🎯 Payment method:', selectedPaymentMethod);
      
      // Get user ID with proper fallback
      const userId = customerInfo?.userId || user?._id || user?.id;
      
      // Validate user ID exists
      if (!userId) {
        console.error('❌ User ID is missing!', { customerInfo, user });
        Alert.alert(
          'Authentication Error',
          'User information is missing. Please log in again.',
          [{ text: 'OK', onPress: () => navigation.navigate('Login') }]
        );
        setIsProcessing(false);
        return;
      }
      
      console.log('👤 User ID being used:', userId);
      
      // Prepare payment details based on selected method
      let paymentDetails = {};
      
      if (selectedPaymentMethod === 'card') {
        paymentDetails = {
          cardNumber: cardDetails.cardNumber || '1234 5678 9012 3456',
          expiryDate: cardDetails.expiryDate || '12/25',
          cvv: cardDetails.cvv || '123',
          cardholderName: cardDetails.cardholderName || customerInfo.fullName || 'Demo User'
        };
      } else if (selectedPaymentMethod === 'upi') {
        paymentDetails = {
          upiId: upiId || 'demo@paytm'
        };
      }
      
      // Prepare order data for API (matching backend expectations)
      const orderData = {
        userId: userId,
        products: [{
          productId: product._id || 'unknown',
          title: product.title || product.name || 'Unknown Product',
          name: product.name || product.title || 'Unknown Product',
          price: product.price || 0,
          images: product.images || [product.image].filter(Boolean),
          image: product.image || '',
          category: product.category || 'General',
          maxSellingPrice: product.maxSellingPrice || null,
          quantity: quantity
        }],
        customerInfo: {
          fullName: customerInfo.fullName,
          email: customerInfo.email,
          mobileNumber: customerInfo.mobileNumber
        },
        shippingAddress: {
          addressLine1: shippingAddress.addressLine1,
          addressLine2: shippingAddress.addressLine2,
          city: shippingAddress.city,
          state: shippingAddress.state,
          pincode: shippingAddress.pincode,
          country: shippingAddress.country,
        },
        deliveryType: deliveryType,
        paymentMethod: selectedPaymentMethod,
        paymentDetails: paymentDetails,
        pricing: {
          discount: savings || 0,
          savings: savings || 0
        },
        subtotal: subtotal,
        deliveryCharge: deliveryCharge,
        total: total
      };
      
      console.log('📤 Sending order data to backend:', orderData);
      
      // Call backend API to process payment and create order
      const paymentResponse = await OrderService.processPaymentAndCreateOrder(orderData);
      
      console.log('✅ Payment processed and order created:', paymentResponse);
      console.log('📋 Order ID from response:', paymentResponse.data?.orderId);
      console.log('📋 Full response data:', paymentResponse.data);
      
      // Stop processing animation
      setIsProcessing(false);
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      
      // Navigate directly to order summary with fallback values
      const orderSummaryData = {
        orderId: paymentResponse.data?.orderId || `ORDER_${Date.now()}`,
        product: product || {},
        quantity: quantity || 1,
        customerInfo: customerInfo || {},
        shippingAddress: shippingAddress || {},
        deliveryType: deliveryType || 'standard',
        paymentMethod: selectedPaymentMethod || 'upi',
        subtotal: subtotal || 0,
        deliveryCharge: deliveryCharge || 0,
        total: total || 0,
        savings: savings || 0,
        paymentStatus: paymentResponse.data?.paymentStatus || 'Completed',
        transactionId: paymentResponse.data?.transactionId || `TXN_${Date.now()}`,
        fromPayment: true, // Coming from Payment page
      };
      
      console.log('📤 Navigating to OrderSummary with data:', orderSummaryData);
      console.log('📤 Order ID being passed:', orderSummaryData.orderId);
      navigation.navigate('OrderSummary', orderSummaryData);
      
    } catch (error) {
      console.error('❌ Error processing payment:', error);
      
      setIsProcessing(false);
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      
      setApiError(error.message || 'Payment processing failed. Please try again.');
      Alert.alert(
        'Payment Failed',
        error.message || 'Payment processing failed. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const renderOrderSummary = () => (
    <Animated.View
      style={[
        styles.section,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Card style={styles.summaryCard}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <Ionicons name="receipt-outline" size={24} color="#007BFF" />
            <Text style={styles.sectionTitle}>Order Summary</Text>
          </View>

          <View style={styles.productSummary}>
            <Image
              source={{ uri: product?.images?.[0] || product?.image || 'https://via.placeholder.com/60x60' }}
              style={styles.productImage}
              resizeMode="cover"
            />
            <View style={styles.productDetails}>
              <Text style={styles.productTitle} numberOfLines={2}>
                {product?.title || product?.name || 'Unknown Product'}
              </Text>
              <Text style={styles.productCategory}>{product?.category || 'General'}</Text>
              <Text style={styles.productQuantity}>Qty: {quantity}</Text>
            </View>
            <Text style={styles.productPrice}>{formatPrice((product?.price || 0) * quantity)}</Text>
          </View>

          <View style={styles.summaryTotals}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{formatPrice(subtotal)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Delivery Charge</Text>
              <Text style={styles.totalValue}>{formatPrice(deliveryCharge)}</Text>
            </View>
            {savings > 0 && (
              <View style={styles.totalRow}>
                <Text style={styles.savingsLabel}>You Save</Text>
                <Text style={styles.savingsValue}>-{formatPrice(savings)}</Text>
              </View>
            )}
            <View style={[styles.totalRow, styles.finalTotalRow]}>
              <Text style={styles.finalTotalLabel}>Total Amount</Text>
              <Text style={styles.finalTotalValue}>{formatPrice(total)}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="pencil-outline" size={16} color="#007BFF" />
            <Text style={styles.editButtonText}>Back to Edit</Text>
          </TouchableOpacity>
        </Card.Content>
      </Card>
    </Animated.View>
  );

  const renderPaymentMethods = () => (
    <Animated.View
      style={[
        styles.section,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Card style={styles.paymentCard}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <Ionicons name="card-outline" size={24} color="#007BFF" />
            <Text style={styles.sectionTitle}>Payment Method</Text>
          </View>

          <View style={styles.paymentMethods}>
            {/* UPI Payment */}
            <TouchableOpacity
              style={[
                styles.paymentMethod,
                selectedPaymentMethod === 'upi' && styles.paymentMethodSelected,
              ]}
              onPress={() => setSelectedPaymentMethod('upi')}
            >
              <View style={styles.paymentMethodHeader}>
                <RadioButton
                  value="upi"
                  status={selectedPaymentMethod === 'upi' ? 'checked' : 'unchecked'}
                  onPress={() => setSelectedPaymentMethod('upi')}
                  color="#007BFF"
                />
                <View style={styles.paymentMethodIcon}>
                  <Ionicons name="phone-portrait-outline" size={24} color="#007BFF" />
                </View>
                <View style={styles.paymentMethodContent}>
                  <Text style={styles.paymentMethodTitle}>UPI</Text>
                  <Text style={styles.paymentMethodSubtitle}>Pay using UPI ID</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Card Payment */}
            <TouchableOpacity
              style={[
                styles.paymentMethod,
                selectedPaymentMethod === 'card' && styles.paymentMethodSelected,
              ]}
              onPress={() => setSelectedPaymentMethod('card')}
            >
              <View style={styles.paymentMethodHeader}>
                <RadioButton
                  value="card"
                  status={selectedPaymentMethod === 'card' ? 'checked' : 'unchecked'}
                  onPress={() => setSelectedPaymentMethod('card')}
                  color="#007BFF"
                />
                <View style={styles.paymentMethodIcon}>
                  <Ionicons name="card-outline" size={24} color="#007BFF" />
                </View>
                <View style={styles.paymentMethodContent}>
                  <Text style={styles.paymentMethodTitle}>Credit/Debit Card</Text>
                  <Text style={styles.paymentMethodSubtitle}>Visa, Mastercard, RuPay</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Cash on Delivery */}
            <TouchableOpacity
              style={[
                styles.paymentMethod,
                selectedPaymentMethod === 'cod' && styles.paymentMethodSelected,
              ]}
              onPress={() => setSelectedPaymentMethod('cod')}
            >
              <View style={styles.paymentMethodHeader}>
                <RadioButton
                  value="cod"
                  status={selectedPaymentMethod === 'cod' ? 'checked' : 'unchecked'}
                  onPress={() => setSelectedPaymentMethod('cod')}
                  color="#007BFF"
                />
                <View style={styles.paymentMethodIcon}>
                  <Ionicons name="cash-outline" size={24} color="#007BFF" />
                </View>
                <View style={styles.paymentMethodContent}>
                  <Text style={styles.paymentMethodTitle}>Cash on Delivery</Text>
                  <Text style={styles.paymentMethodSubtitle}>Pay when delivered</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
        </Card.Content>
      </Card>
    </Animated.View>
  );

  const renderPaymentForm = () => {
    if (selectedPaymentMethod === 'card') {
      return (
        <Animated.View
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Card style={styles.formCard}>
            <Card.Content>
              <Text style={styles.formTitle}>Card Details</Text>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Card Number *</Text>
                <TextInput
                  style={[styles.input, errors.cardNumber && styles.inputError]}
                  value={cardDetails.cardNumber}
                  onChangeText={(text) => setCardDetails({...cardDetails, cardNumber: formatCardNumber(text)})}
                  placeholder="1234 5678 9012 3456"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={19}
                />
                {errors.cardNumber && <Text style={styles.errorText}>{errors.cardNumber}</Text>}
              </View>

              <View style={styles.row}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>Expiry Date *</Text>
                  <TextInput
                    style={[styles.input, errors.expiryDate && styles.inputError]}
                    value={cardDetails.expiryDate}
                    onChangeText={(text) => setCardDetails({...cardDetails, expiryDate: formatExpiryDate(text)})}
                    placeholder="MM/YY"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    maxLength={5}
                  />
                  {errors.expiryDate && <Text style={styles.errorText}>{errors.expiryDate}</Text>}
                </View>

                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.label}>CVV *</Text>
                  <TextInput
                    style={[styles.input, errors.cvv && styles.inputError]}
                    value={cardDetails.cvv}
                    onChangeText={(text) => setCardDetails({...cardDetails, cvv: text})}
                    placeholder="123"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    maxLength={3}
                    secureTextEntry
                  />
                  {errors.cvv && <Text style={styles.errorText}>{errors.cvv}</Text>}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Cardholder Name *</Text>
                <TextInput
                  style={[styles.input, errors.cardholderName && styles.inputError]}
                  value={cardDetails.cardholderName}
                  onChangeText={(text) => setCardDetails({...cardDetails, cardholderName: text})}
                  placeholder="Name on card"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="words"
                />
                {errors.cardholderName && <Text style={styles.errorText}>{errors.cardholderName}</Text>}
              </View>
            </Card.Content>
          </Card>
        </Animated.View>
      );
    } else if (selectedPaymentMethod === 'upi') {
      return (
        <Animated.View
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Card style={styles.formCard}>
            <Card.Content>
              <Text style={styles.formTitle}>UPI Details</Text>

              <View style={styles.formGroup}>
                <Text style={styles.label}>UPI ID *</Text>
                <TextInput
                  style={[styles.input, errors.upiId && styles.inputError]}
                  value={upiId}
                  onChangeText={setUpiId}
                  placeholder="yourname@paytm"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {errors.upiId && <Text style={styles.errorText}>{errors.upiId}</Text>}
              </View>

              <TouchableOpacity style={styles.verifyButton}>
                <Ionicons name="checkmark-circle-outline" size={20} color="#10B981" />
                <Text style={styles.verifyButtonText}>Verify UPI ID</Text>
              </TouchableOpacity>
            </Card.Content>
          </Card>
        </Animated.View>
      );
    }
    return null;
  };

  const renderProcessingOverlay = () => {
    if (!isProcessing) return null;

    return (
      <View style={styles.processingOverlay}>
        <Animated.View
          style={[
            styles.processingContainer,
            {
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={styles.processingIcon}>
            <Ionicons 
              name="card" 
              size={40} 
              color="#007BFF" 
            />
          </View>
          <Text style={styles.processingTitle}>
            Processing Payment
          </Text>
          <Text style={styles.processingSubtitle}>
            Please wait while we process your payment...
          </Text>
          <View style={styles.countdownContainer}>
            <Text style={styles.countdownText}>
              Creating order in {processingCountdown} seconds...
            </Text>
          </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#007BFF" />

      {/* Header */}
      <View style={styles.header}>
        <LinearGradient
          colors={['#007BFF', '#4FC3F7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>Payment</Text>
              <Text style={styles.headerSubtitle}>Complete your purchase</Text>
            </View>
            <View style={styles.placeholder} />
          </View>
        </LinearGradient>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {renderOrderSummary()}
        {renderPaymentMethods()}
        {renderPaymentForm()}
      </ScrollView>

      {/* Payment Button */}
      <View style={styles.footer}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 1)']}
          style={styles.footerGradient}
        >
          
          <TouchableOpacity
            style={[styles.payButton, isProcessing && styles.payButtonProcessing]}
            onPress={handlePayment}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={isProcessing ? ['#9CA3AF', '#6B7280'] : ['#007BFF', '#0056B3']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.payButtonGradient}
            >
              {isProcessing ? (
                <View style={styles.processingButtonContent}>
                  <Animated.View
                    style={[
                      styles.processingSpinner,
                      { transform: [{ rotate: pulseAnim.interpolate({
                        inputRange: [1, 1.1],
                        outputRange: ['0deg', '360deg']
                      }) }] }
                    ]}
                  >
                    <Ionicons name="refresh" size={20} color="white" />
                  </Animated.View>
                  <Text style={styles.payButtonText}>Processing...</Text>
                </View>
              ) : (
                <View style={styles.payButtonContent}>
                  <Text style={styles.payButtonText}>
                    Pay {formatPrice(total)}
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color="white" />
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>

      {renderProcessingOverlay()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    position: 'relative',
  },
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontFamily: 'Inter',
  },
  placeholder: {
    width: 44,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  summaryCard: {
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginLeft: 12,
    fontFamily: 'Inter',
  },
  productSummary: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  productImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  productDetails: {
    flex: 1,
  },
  productTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  productCategory: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  productQuantity: {
    fontSize: 12,
    color: '#9CA3AF',
    fontFamily: 'Inter',
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007BFF',
    fontFamily: 'Inter',
  },
  summaryTotals: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  totalLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter',
  },
  totalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    fontFamily: 'Inter',
  },
  savingsLabel: {
    fontSize: 14,
    color: '#10B981',
    fontFamily: 'Inter',
  },
  savingsValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
    fontFamily: 'Inter',
  },
  finalTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 12,
    marginTop: 8,
    marginBottom: 0,
  },
  finalTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    fontFamily: 'Inter',
  },
  finalTotalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007BFF',
    fontFamily: 'Inter',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#007BFF',
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 16,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007BFF',
    marginLeft: 8,
    fontFamily: 'Inter',
  },
  paymentCard: {
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  paymentMethods: {
    gap: 12,
  },
  paymentMethod: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    backgroundColor: 'white',
  },
  paymentMethodSelected: {
    borderColor: '#007BFF',
    backgroundColor: '#F0F9FF',
  },
  paymentMethodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentMethodIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF3FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    marginRight: 12,
  },
  paymentMethodContent: {
    flex: 1,
  },
  paymentMethodTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  paymentMethodSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter',
  },
  formCard: {
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 20,
    fontFamily: 'Inter',
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    fontFamily: 'Inter',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: 'white',
    fontFamily: 'Inter',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
    fontFamily: 'Inter',
  },
  row: {
    flexDirection: 'row',
  },
  verifyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 8,
  },
  verifyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 8,
    fontFamily: 'Inter',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  footerGradient: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  payButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#007BFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  payButtonProcessing: {
    shadowColor: '#9CA3AF',
  },
  payButtonGradient: {
    paddingVertical: 18,
    paddingHorizontal: 24,
  },
  payButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    fontFamily: 'Inter',
  },
  processingSpinner: {
    marginRight: 12,
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  processingContainer: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    marginHorizontal: 40,
  },
  processingIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EAF3FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  processingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    fontFamily: 'Inter',
  },
  processingSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    fontFamily: 'Inter',
  },
  countdownContainer: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007BFF',
  },
  countdownText: {
    fontSize: 12,
    color: '#007BFF',
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: 'Inter',
  },
});

export default PaymentPage;
