import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
  StatusBar,
  Alert,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "react-native-paper";
import { useRoute, useNavigation } from "@react-navigation/native";
import { useCart } from "../../context/CartContext";
import api, { findWorkingIP } from "../../config/api";

// Import new modular components
import StoreHeader from "../../components/store/StoreHeader";
import ProductManagement from "../../components/store/ProductManagement";
import FeaturedSection from "../../components/store/FeaturedSection";

const { width, height } = Dimensions.get("window");
// Base endpoint relative to shared Axios instance
const VENDOR_PRODUCTS_ENDPOINT = "/business/products/vendor";
// Default vendor ID (fallback)

// Responsive breakpoints
const isTablet = width >= 768;
const isSmallScreen = width < 375;
const cardWidth = isTablet ? (width - 80) / 3 : (width - 60) / 2;

const MyStoreScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { vendorId, businessName, vendorName } = route.params || {};
  const { addToCart, isInCart } = useCart();

  // Debug: Log the route params
  console.log('🏪 MyStoreScreen route params:', route.params);
  console.log('🏪 Received vendorId:', vendorId);
  console.log('🏪 Received businessName:', businessName);
  console.log('🏪 Received vendorName:', vendorName);

  // Use the vendorId from navigation params, fallback to default
  const currentVendorId = vendorId 
  
  console.log('🏪 Using vendorId:', currentVendorId);
  
  // Show warning if no vendorId was provided
  if (!vendorId) {
    console.warn('⚠️ No vendorId provided in route params');
  }

  // State management
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  
  // Store data
  const [storeData, setStoreData] = useState({
    name: businessName || vendorName || "Loading...",
    category: "Loading...",
    rating: 4.8,
    totalReviews: 156,
    isOnline: true,
  });

  // Products data
  const [products, setProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);

  // Fetch store data with retry mechanism
  const fetchStoreData = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log("Fetching store data from:", `${api.defaults.baseURL}${VENDOR_PRODUCTS_ENDPOINT}/${currentVendorId}`);

      // First, try to get vendor information
      try {
        const vendorResponse = await api.get(`/business/vendors/public/${currentVendorId}`);
        if (vendorResponse.data) {
          const vendorData = vendorResponse.data;
          console.log("🏪 Fetched vendor data:", vendorData);
          console.log("🏪 Vendor shopName:", vendorData.shopName);
          console.log("🏪 Vendor name:", vendorData.name);
          console.log("🏪 Vendor storeName:", vendorData.storeName);
          
          // Update store data with real vendor information
          setStoreData(prev => ({
            ...prev,
            name: vendorData.shopName || vendorData.name || vendorData.storeName || businessName || vendorName || "Unknown Store",
            category: vendorData.businessCategory || vendorData.category || "General",
            rating: vendorData.rating || 4.8,
            totalReviews: vendorData.totalReviews || 156,
            isOnline: vendorData.isOnline !== undefined ? vendorData.isOnline : true,
          }));
          
          console.log("🏪 Updated store data with vendor info");
        }
      } catch (vendorError) {
        console.log("⚠️ Could not fetch vendor info, using route params:", vendorError.message);
        // Fallback to route params
        setStoreData(prev => ({
          ...prev,
          name: businessName || vendorName || "Unknown Store",
        }));
      }

      // Then fetch products
      const response = await api.get(`${VENDOR_PRODUCTS_ENDPOINT}/${currentVendorId}`);

      if (response.data) {
      const data = response.data;
      let productsArray = [];
        
      if (Array.isArray(data)) {
        productsArray = data;
      } else if (Array.isArray(data.products)) {
        productsArray = data.products;
      } else if (Array.isArray(data.result)) {
        productsArray = data.result;
      } else if (data.data && Array.isArray(data.data.products)) {
        productsArray = data.data.products;
      } else {
        productsArray = [data];
      }

      setProducts(productsArray);
        setFeaturedProducts(productsArray.slice(0, 3));
      }
    } catch (err) {
      console.error("Error fetching store data:", err);
      
      // If it's a network error, try to find a working IP
      if (err.code === 'ERR_NETWORK') {
        console.log("🔄 Network error detected, trying to find working IP...");
        try {
          const workingIP = await findWorkingIP();
          if (workingIP) {
            console.log("✅ Found working IP, retrying fetch...");
            // Retry the fetch with the new IP
            setTimeout(() => {
              fetchStoreData();
            }, 1000);
            return;
          }
        } catch (retryError) {
          console.error("❌ Retry failed:", retryError);
        }
      }
      
      setError("Failed to load store data. Please check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handler functions for components
  const handleEditStore = () => {
    Alert.alert('Edit Store', 'Edit store functionality will be implemented here');
  };

  const handleToggleStatus = (isOnline) => {
    setStoreData(prev => ({ ...prev, isOnline }));
  };

  const handleEditProduct = (product) => {
    Alert.alert('Edit Product', `Edit ${product.name} functionality will be implemented here`);
  };

  const handleToggleProduct = (product) => {
    Alert.alert('Toggle Product', `Toggle ${product.name} visibility`);
  };

  const handleViewProduct = (product) => {
    Alert.alert('View Product', `View ${product.name} details`);
  };

  const handlePromoteProduct = () => {
    Alert.alert('Promote Product', 'Promote product functionality will be implemented here');
  };

  const handleViewPromotions = () => {
    Alert.alert('View Promotions', 'View promotions functionality will be implemented here');
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStoreData();
    setRefreshing(false);
  };

  // Update store data immediately when route params change
  useEffect(() => {
    if (businessName || vendorName) {
      setStoreData(prev => ({
        ...prev,
        name: businessName || vendorName || prev.name,
      }));
    }
  }, [businessName, vendorName]);

  useEffect(() => {
    fetchStoreData();
  }, [currentVendorId]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BFF" />
        <Text style={styles.loadingText}>Loading your store...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={48} color="#EF4444" />
        <Text style={styles.errorTitle}>Connection Error</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.debugText}>Vendor ID: {currentVendorId}</Text>
        <Text style={styles.debugText}>Current API: {api.defaults.baseURL}</Text>
        <View style={styles.errorButtons}>
          <TouchableOpacity style={styles.retryButton} onPress={fetchStoreData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.retryButton, styles.findIPButton]} 
            onPress={async () => {
              try {
                const workingIP = await findWorkingIP();
                if (workingIP) {
                  Alert.alert('Success', `Found working IP: ${workingIP}`);
                  fetchStoreData();
                } else {
                  Alert.alert('Error', 'No working IP found. Please check if backend server is running.');
                }
              } catch (err) {
                Alert.alert('Error', 'Failed to find working IP');
              }
            }}
          >
            <Text style={styles.retryButtonText}>Find Working IP</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="white" />
      <FlatList
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        data={[{ id: 'main' }]}
        renderItem={() => (
          <>
            {/* Enhanced Store Header */}
            <View style={styles.enhancedHeader}>
        <LinearGradient
                colors={['#007BFF', '#4FC3F7', '#EAF3FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
                <View style={styles.headerContent}>
                  {/* Store Status & Actions */}
                  <View style={styles.headerTop}>
              <TouchableOpacity
                      style={[
                        styles.statusToggle,
                        storeData.isOnline ? styles.statusOnline : styles.statusOffline
                      ]}
                      onPress={() => handleToggleStatus(!storeData.isOnline)}
                    >
                      <View style={[
                        styles.statusDot,
                        storeData.isOnline ? styles.statusDotOnline : styles.statusDotOffline
                      ]} />
                      <Text style={[
                        styles.statusText,
                        storeData.isOnline ? styles.statusTextOnline : styles.statusTextOffline
                      ]}>
                        {storeData.isOnline ? 'Online' : 'Offline'}
                      </Text>
              </TouchableOpacity>
                    
                    <TouchableOpacity style={styles.editButton} onPress={handleEditStore}>
                      <Ionicons name="create-outline" size={20} color="white" />
                      <Text style={styles.editButtonText}>Edit Store</Text>
              </TouchableOpacity>
            </View>

                  {/* Store Info */}
                  <View style={styles.storeInfo}>
                    <View style={styles.storeDetails}>
                      <Text style={styles.storeName}>{storeData.name}</Text>
                      <View style={styles.categoryContainer}>
                <Chip
                          mode="outlined"
                          style={styles.categoryChip}
                          textStyle={styles.categoryChipText}
                          icon="store"
                        >
                          {storeData.category}
                </Chip>
          </View>
                      
                      {/* Rating and Reviews */}
                        <View style={styles.ratingContainer}>
                        <View style={styles.ratingStars}>
                          {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                              key={star}
                              name={star <= Math.floor(storeData.rating) ? "star" : "star-outline"}
                              size={18}
                              color="#F59E0B"
                            />
                          ))}
                          </View>
                        <Text style={styles.ratingText}>
                          {storeData.rating.toFixed(1)} ({storeData.totalReviews} reviews)
                        </Text>
                      </View>
              </View>
          </View>

                  {/* Quick Stats */}
                  <View style={styles.quickStats}>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>{products.length}</Text>
                      <Text style={styles.statLabel}>Products</Text>
          </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>12</Text>
                      <Text style={styles.statLabel}>Active Orders</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>234</Text>
                      <Text style={styles.statLabel}>Completed</Text>
                </View>
          </View>
        </View>
              </LinearGradient>
          </View>

            {/* Product Management */}
            <ProductManagement
              vendorId={currentVendorId}
              products={products}
              onEditProduct={handleEditProduct}
              onToggleProduct={handleToggleProduct}
              onViewProduct={handleViewProduct}
            />

            {/* Featured & Promotions */}
            <FeaturedSection
              vendorId={currentVendorId}
              featuredProducts={featuredProducts}
              onPromoteProduct={handlePromoteProduct}
              onViewPromotions={handleViewPromotions}
            />
          </>
        )}
        keyExtractor={(item) => item.id}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  scrollContainer: {
    flex: 1,
  },
  // Loading and Error States
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
  },
  errorButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  retryButton: {
    backgroundColor: "#007BFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    flex: 1,
  },
  findIPButton: {
    backgroundColor: "#10B981",
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    textAlign: 'center',
  },
  debugText: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
    fontFamily: "monospace",
  },
  debugHeader: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  debugHeaderText: {
    fontSize: 12,
    color: "#6B7280",
    fontFamily: "monospace",
    marginBottom: 2,
  },
  // Enhanced Header Styles
  enhancedHeader: {
    marginBottom: 20,
  },
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  headerContent: {
    flex: 1,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  statusOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  statusOffline: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusDotOnline: {
    backgroundColor: '#10B981',
  },
  statusDotOffline: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
  },
  statusTextOnline: {
    color: '#10B981',
  },
  statusTextOffline: {
    color: '#EF4444',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
    marginLeft: 6,
  },
  storeInfo: {
    marginBottom: 20,
  },
  storeDetails: {
    alignItems: 'center',
  },
  storeName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
    marginBottom: 12,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  categoryContainer: {
    marginBottom: 12,
  },
  categoryChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  categoryChipText: {
    color: 'white',
    fontWeight: '600',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingStars: {
    flexDirection: 'row',
    marginRight: 8,
  },
  ratingText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  quickStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
});

export default MyStoreScreen;
