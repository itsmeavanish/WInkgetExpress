import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Alert,
  Dimensions,
  Image,
  Animated,
} from 'react-native';
import {
  Card,
  Button,
  Surface,
  RadioButton,
  Chip,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import OrderStepper from '../../components/OrderStepper';
import OrderService from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';

const { width } = Dimensions.get('window');

const OrderPage = ({ route, navigation }) => {
  const { product, quantity: initialQuantity = 1 } = route.params;
  const { user, isAuthenticated } = useAuth();
  
  // Safety check for product data
  if (!product) {
    Alert.alert('Error', 'Product information is missing. Please try again.', [
      { text: 'OK', onPress: () => navigation.goBack() }
    ]);
    return null;
  }

  // Check if user is authenticated
  if (!isAuthenticated || !user) {
    Alert.alert('Authentication Required', 'Please log in to place an order.', [
      { text: 'OK', onPress: () => navigation.navigate('Login') }
    ]);
    return null;
  }
  
  const [currentStep, setCurrentStep] = useState(0);
  const [quantity, setQuantity] = useState(initialQuantity);
  const [formData, setFormData] = useState({
    // Customer Info - Pre-fill with user data
    fullName: user?.name || user?.firstName || '',
    email: user?.email || '',
    mobileNumber: user?.phone || user?.mobileNumber || '',
    
    // Shipping Address
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    
    // Delivery Options
    deliveryType: 'standard',
  });
  
  const [errors, setErrors] = useState({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  // Update form data when user data changes
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        fullName: user?.name || user?.firstName || prev.fullName,
        email: user?.email || prev.email,
        mobileNumber: user?.phone || user?.mobileNumber || prev.mobileNumber,
      }));
    }
  }, [user]);

  const steps = [
    'Customer Info',
    'Shipping Address', 
    'Order Details',
    'Delivery Options'
  ];

  const cities = [
    'Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata',
    'Pune', 'Ahmedabad', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur',
    'Nagpur', 'Indore', 'Thane', 'Bhopal', 'Visakhapatnam', 'Pimpri-Chinchwad',
    'Patna', 'Vadodara', 'Ghaziabad', 'Ludhiana', 'Agra', 'Nashik',
    'Faridabad', 'Meerut', 'Rajkot', 'Kalyan-Dombivali', 'Vasai-Virar', 'Varanasi'
  ];

  const states = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
    'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
    'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
  ];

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
  }, [currentStep]);

  const formatPrice = (price) => {
    return `₹${price?.toLocaleString() || "0"}`;
  };

  const calculateTotals = () => {
    const productPrice = product?.price || 0;
    const subtotal = productPrice * quantity;
    const deliveryCharge = formData.deliveryType === 'express' ? 99 : 49;
    const total = subtotal + deliveryCharge;
    
    // Calculate savings only if maxSellingPrice is greater than current price
    const savings = product?.maxSellingPrice && product.maxSellingPrice > productPrice 
      ? (product.maxSellingPrice - productPrice) * quantity 
      : 0;
    
    return {
      subtotal,
      deliveryCharge,
      total,
      savings: Math.max(0, savings) // Ensure savings is never negative
    };
  };

  const validateStep = (step) => {
    const newErrors = {};
    
    switch (step) {
      case 0: // Customer Info
        if (!formData.fullName.trim()) {
          newErrors.fullName = 'Full name is required';
        }
        if (!formData.email.trim()) {
          newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
          newErrors.email = 'Please enter a valid email';
        }
        if (!formData.mobileNumber.trim()) {
          newErrors.mobileNumber = 'Mobile number is required';
        } else if (!/^[6-9]\d{9}$/.test(formData.mobileNumber)) {
          newErrors.mobileNumber = 'Please enter a valid 10-digit mobile number';
        }
        break;
        
      case 1: // Shipping Address
        if (!formData.addressLine1.trim()) {
          newErrors.addressLine1 = 'Address is required';
        }
        if (!formData.city.trim()) {
          newErrors.city = 'City is required';
        }
        if (!formData.state.trim()) {
          newErrors.state = 'State is required';
        }
        if (!formData.pincode.trim()) {
          newErrors.pincode = 'Pincode is required';
        } else if (!/^\d{6}$/.test(formData.pincode)) {
          newErrors.pincode = 'Please enter a valid 6-digit pincode';
        }
        break;
        
      case 2: // Order Details
        if (quantity < 1) {
          newErrors.quantity = 'Quantity must be at least 1';
        }
        break;
        
      case 3: // Delivery Options
        if (!formData.deliveryType) {
          newErrors.deliveryType = 'Please select a delivery option';
        }
        break;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (validateStep(currentStep)) {
      if (currentStep < steps.length - 1) {
        setIsAnimating(true);
        fadeAnim.setValue(0);
        slideAnim.setValue(50);
        
        setTimeout(() => {
          setCurrentStep(currentStep + 1);
          setIsAnimating(false);
        }, 150);
      } else {
        // Proceed to payment - Navigate directly to payment page
        if (!product) {
          Alert.alert('Error', 'Product information is missing. Please try again.');
          return;
        }
        
        const totals = calculateTotals();
        
        // Navigate to payment page with order data
        navigation.navigate('Payment', {
          product: {
            _id: product._id || 'unknown',
            title: product.title || product.name || 'Unknown Product',
            name: product.name || product.title || 'Unknown Product',
            price: product.price || 0,
            images: product.images || [product.image].filter(Boolean),
            image: product.image || '',
            category: product.category || 'General',
            maxSellingPrice: product.maxSellingPrice || null,
          },
          quantity,
          customerInfo: {
            fullName: formData.fullName,
            email: formData.email,
            mobileNumber: formData.mobileNumber,
            userId: user._id || user.id // Use actual logged-in user ID
          },
          shippingAddress: {
            addressLine1: formData.addressLine1,
            addressLine2: formData.addressLine2,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
            country: formData.country,
          },
          deliveryType: formData.deliveryType,
          pricing: {
            discount: totals.savings,
            savings: totals.savings
          },
          ...totals,
        });
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setIsAnimating(true);
      fadeAnim.setValue(0);
      slideAnim.setValue(50);
      
      setTimeout(() => {
        setCurrentStep(currentStep - 1);
        setIsAnimating(false);
      }, 150);
    } else {
      navigation.goBack();
    }
  };

  const handleQuantityChange = (change) => {
    const newQuantity = Math.max(1, quantity + change);
    setQuantity(newQuantity);
  };

  const renderCustomerInfo = () => (
    <Animated.View
      style={[
        styles.stepContainer,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Card style={styles.stepCard}>
        <Card.Content>
          <View style={styles.stepHeader}>
            <View style={styles.stepIconContainer}>
              <Ionicons name="person" size={24} color="#007BFF" />
            </View>
            <View style={styles.stepTitleContainer}>
              <Text style={styles.stepTitle}>Customer Information</Text>
              <Text style={styles.stepSubtitle}>Tell us about yourself</Text>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={[styles.input, errors.fullName && styles.inputError]}
              value={formData.fullName}
              onChangeText={(text) => setFormData({...formData, fullName: text})}
              placeholder="Enter your full name"
              placeholderTextColor="#9CA3AF"
            />
            {errors.fullName && <Text style={styles.errorText}>{errors.fullName}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Email Address *</Text>
            <TextInput
              style={[styles.input, errors.email && styles.inputError]}
              value={formData.email}
              onChangeText={(text) => setFormData({...formData, email: text})}
              placeholder="Enter your email"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Mobile Number *</Text>
            <TextInput
              style={[styles.input, errors.mobileNumber && styles.inputError]}
              value={formData.mobileNumber}
              onChangeText={(text) => setFormData({...formData, mobileNumber: text})}
              placeholder="Enter your mobile number"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              maxLength={10}
            />
            {errors.mobileNumber && <Text style={styles.errorText}>{errors.mobileNumber}</Text>}
          </View>
        </Card.Content>
      </Card>
    </Animated.View>
  );

  const renderShippingAddress = () => (
    <Animated.View
      style={[
        styles.stepContainer,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Card style={styles.stepCard}>
        <Card.Content>
          <View style={styles.stepHeader}>
            <View style={styles.stepIconContainer}>
              <Ionicons name="location" size={24} color="#007BFF" />
            </View>
            <View style={styles.stepTitleContainer}>
              <Text style={styles.stepTitle}>Shipping Address</Text>
              <Text style={styles.stepSubtitle}>Where should we deliver your order?</Text>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Address Line 1 *</Text>
            <TextInput
              style={[styles.input, errors.addressLine1 && styles.inputError]}
              value={formData.addressLine1}
              onChangeText={(text) => setFormData({...formData, addressLine1: text})}
              placeholder="House/Flat number, Street name"
              placeholderTextColor="#9CA3AF"
            />
            {errors.addressLine1 && <Text style={styles.errorText}>{errors.addressLine1}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Address Line 2</Text>
            <TextInput
              style={styles.input}
              value={formData.addressLine2}
              onChangeText={(text) => setFormData({...formData, addressLine2: text})}
              placeholder="Landmark, Area (optional)"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>City *</Text>
              <View style={styles.dropdownContainer}>
                <TextInput
                  style={[styles.input, errors.city && styles.inputError]}
                  value={formData.city}
                  onChangeText={(text) => setFormData({...formData, city: text})}
                  placeholder="Select city"
                  placeholderTextColor="#9CA3AF"
                />
                <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={styles.dropdownIcon} />
              </View>
              {errors.city && <Text style={styles.errorText}>{errors.city}</Text>}
            </View>

            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>State *</Text>
              <View style={styles.dropdownContainer}>
                <TextInput
                  style={[styles.input, errors.state && styles.inputError]}
                  value={formData.state}
                  onChangeText={(text) => setFormData({...formData, state: text})}
                  placeholder="Select state"
                  placeholderTextColor="#9CA3AF"
                />
                <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={styles.dropdownIcon} />
              </View>
              {errors.state && <Text style={styles.errorText}>{errors.state}</Text>}
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Pincode *</Text>
              <TextInput
                style={[styles.input, errors.pincode && styles.inputError]}
                value={formData.pincode}
                onChangeText={(text) => setFormData({...formData, pincode: text})}
                placeholder="6-digit pincode"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                maxLength={6}
              />
              {errors.pincode && <Text style={styles.errorText}>{errors.pincode}</Text>}
            </View>

            <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Country</Text>
              <TextInput
                style={[styles.input, styles.inputDisabled]}
                value={formData.country}
                editable={false}
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          <TouchableOpacity style={styles.locationButton}>
            <Ionicons name="location-outline" size={20} color="#007BFF" />
            <Text style={styles.locationButtonText}>Use My Current Location</Text>
          </TouchableOpacity>
        </Card.Content>
      </Card>
    </Animated.View>
  );

  const renderOrderDetails = () => {
    const totals = calculateTotals();
    
    return (
      <Animated.View
        style={[
          styles.stepContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <Card style={styles.stepCard}>
          <Card.Content>
            <View style={styles.stepHeader}>
              <View style={styles.stepIconContainer}>
                <Ionicons name="list" size={24} color="#007BFF" />
              </View>
              <View style={styles.stepTitleContainer}>
                <Text style={styles.stepTitle}>Order Details</Text>
                <Text style={styles.stepSubtitle}>Review your order</Text>
              </View>
            </View>

          <View style={styles.productCard}>
            <Image
              source={{ uri: product?.images?.[0] || product?.image || 'https://via.placeholder.com/80x80' }}
              style={styles.productImage}
              resizeMode="cover"
            />
            <View style={styles.productDetails}>
              <Text style={styles.productTitle} numberOfLines={2}>
                {product?.title || product?.name || 'Unknown Product'}
              </Text>
              <Text style={styles.productCategory}>{product?.category || 'General'}</Text>
              <View style={styles.priceContainer}>
                <Text style={styles.currentPrice}>{formatPrice(product?.price || 0)}</Text>
                {product?.maxSellingPrice && product.maxSellingPrice > product.price && (
                  <Text style={styles.originalPrice}>{formatPrice(product.maxSellingPrice)}</Text>
                )}
              </View>
            </View>
          </View>

            <View style={styles.quantitySection}>
              <Text style={styles.quantityLabel}>Quantity</Text>
              <View style={styles.quantityControls}>
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => handleQuantityChange(-1)}
                  disabled={quantity <= 1}
                >
                  <Ionicons
                    name="remove"
                    size={20}
                    color={quantity <= 1 ? "#9CA3AF" : "#007BFF"}
                  />
                </TouchableOpacity>
                <Text style={styles.quantityText}>{quantity}</Text>
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => handleQuantityChange(1)}
                >
                  <Ionicons name="add" size={20} color="#007BFF" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.totalsSection}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalValue}>{formatPrice(totals.subtotal)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Delivery Charge</Text>
                <Text style={styles.totalValue}>{formatPrice(totals.deliveryCharge)}</Text>
              </View>
              {totals.savings > 0 && (
                <View style={styles.totalRow}>
                  <Text style={styles.savingsLabel}>You Save</Text>
                  <Text style={styles.savingsValue}>-{formatPrice(totals.savings)}</Text>
                </View>
              )}
              <View style={[styles.totalRow, styles.finalTotalRow]}>
                <Text style={styles.finalTotalLabel}>Total</Text>
                <Text style={styles.finalTotalValue}>{formatPrice(totals.total)}</Text>
              </View>
            </View>
          </Card.Content>
        </Card>
      </Animated.View>
    );
  };

  const renderDeliveryOptions = () => (
    <Animated.View
      style={[
        styles.stepContainer,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Card style={styles.stepCard}>
        <Card.Content>
          <View style={styles.stepHeader}>
            <View style={styles.stepIconContainer}>
              <Ionicons name="car" size={24} color="#007BFF" />
            </View>
            <View style={styles.stepTitleContainer}>
              <Text style={styles.stepTitle}>Delivery Options</Text>
              <Text style={styles.stepSubtitle}>Choose your preferred delivery speed</Text>
            </View>
          </View>

          <View style={styles.deliveryOptions}>
            <TouchableOpacity
              style={[
                styles.deliveryOption,
                formData.deliveryType === 'standard' && styles.deliveryOptionSelected,
              ]}
              onPress={() => setFormData({...formData, deliveryType: 'standard'})}
            >
              <View style={styles.deliveryOptionHeader}>
                <RadioButton
                  value="standard"
                  status={formData.deliveryType === 'standard' ? 'checked' : 'unchecked'}
                  onPress={() => setFormData({...formData, deliveryType: 'standard'})}
                  color="#007BFF"
                />
                <View style={styles.deliveryOptionContent}>
                  <Text style={styles.deliveryOptionTitle}>Standard Delivery</Text>
                  <Text style={styles.deliveryOptionSubtitle}>3-5 business days</Text>
                </View>
                <Text style={styles.deliveryOptionPrice}>₹49</Text>
              </View>
              <View style={styles.deliveryOptionFeatures}>
                <Chip style={styles.featureChip} textStyle={styles.featureChipText}>
                  Free delivery
                </Chip>
                <Chip style={styles.featureChip} textStyle={styles.featureChipText}>
                  Trackable
                </Chip>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.deliveryOption,
                formData.deliveryType === 'express' && styles.deliveryOptionSelected,
              ]}
              onPress={() => setFormData({...formData, deliveryType: 'express'})}
            >
              <View style={styles.deliveryOptionHeader}>
                <RadioButton
                  value="express"
                  status={formData.deliveryType === 'express' ? 'checked' : 'unchecked'}
                  onPress={() => setFormData({...formData, deliveryType: 'express'})}
                  color="#007BFF"
                />
                <View style={styles.deliveryOptionContent}>
                  <Text style={styles.deliveryOptionTitle}>Express Delivery</Text>
                  <Text style={styles.deliveryOptionSubtitle}>1-2 business days</Text>
                </View>
                <Text style={styles.deliveryOptionPrice}>₹99</Text>
              </View>
              <View style={styles.deliveryOptionFeatures}>
                <Chip style={styles.featureChip} textStyle={styles.featureChipText}>
                  Fast delivery
                </Chip>
                <Chip style={styles.featureChip} textStyle={styles.featureChipText}>
                  Priority handling
                </Chip>
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.deliveryEstimate}>
            <Ionicons name="time-outline" size={20} color="#10B981" />
            <Text style={styles.deliveryEstimateText}>
              Estimated delivery: {formData.deliveryType === 'express' ? '1-2 days' : '3-5 days'}
            </Text>
          </View>
        </Card.Content>
      </Card>
    </Animated.View>
  );

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return renderCustomerInfo();
      case 1:
        return renderShippingAddress();
      case 2:
        return renderOrderDetails();
      case 3:
        return renderDeliveryOptions();
      default:
        return renderCustomerInfo();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#007BFF" />
      
      <OrderStepper currentStep={currentStep} steps={steps} />
      
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {renderStepContent()}
      </ScrollView>

      <View style={styles.footer}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 1)']}
          style={styles.footerGradient}
        >
          <View style={styles.footerButtons}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
            >
              <Ionicons name="arrow-back" size={20} color="#6B7280" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.nextButton, isLoading && styles.nextButtonDisabled]}
              onPress={handleNext}
              disabled={isLoading}
            >
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <Text style={styles.nextButtonText}>Creating Order...</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.nextButtonText}>
                    {currentStep === steps.length - 1 ? 'Proceed to Payment' : 'Next'}
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color="white" />
                </>
              )}
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  stepContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  stepCard: {
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  stepIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EAF3FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  stepTitleContainer: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  stepSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter',
  },
  formGroup: {
    marginBottom: 20,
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
  inputDisabled: {
    backgroundColor: '#F9FAFB',
    color: '#6B7280',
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
  dropdownContainer: {
    position: 'relative',
  },
  dropdownIcon: {
    position: 'absolute',
    right: 16,
    top: 14,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#007BFF',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 8,
  },
  locationButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007BFF',
    marginLeft: 8,
    fontFamily: 'Inter',
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  productImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 16,
  },
  productDetails: {
    flex: 1,
  },
  productTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  productCategory: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
    fontFamily: 'Inter',
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007BFF',
    fontFamily: 'Inter',
  },
  originalPrice: {
    fontSize: 14,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    marginLeft: 8,
    fontFamily: 'Inter',
  },
  quantitySection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  quantityLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    fontFamily: 'Inter',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  quantityText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginHorizontal: 20,
    minWidth: 30,
    textAlign: 'center',
    fontFamily: 'Inter',
  },
  totalsSection: {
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
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    fontFamily: 'Inter',
  },
  finalTotalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007BFF',
    fontFamily: 'Inter',
  },
  deliveryOptions: {
    marginBottom: 20,
  },
  deliveryOption: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    backgroundColor: 'white',
  },
  deliveryOptionSelected: {
    borderColor: '#007BFF',
    backgroundColor: '#F0F9FF',
  },
  deliveryOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  deliveryOptionContent: {
    flex: 1,
    marginLeft: 8,
  },
  deliveryOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'Inter',
  },
  deliveryOptionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter',
  },
  deliveryOptionPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007BFF',
    fontFamily: 'Inter',
  },
  deliveryOptionFeatures: {
    flexDirection: 'row',
    gap: 8,
  },
  featureChip: {
    backgroundColor: '#EAF3FF',
    borderColor: '#007BFF',
    borderWidth: 1,
  },
  featureChipText: {
    fontSize: 12,
    color: '#007BFF',
    fontWeight: '500',
    fontFamily: 'Inter',
  },
  deliveryEstimate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    padding: 12,
  },
  deliveryEstimateText: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '600',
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
  footerButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 8,
    fontFamily: 'Inter',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#007BFF',
    shadowColor: '#007BFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    marginRight: 8,
    fontFamily: 'Inter',
  },
  nextButtonDisabled: {
    backgroundColor: '#9CA3AF',
    opacity: 0.7,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default OrderPage;
