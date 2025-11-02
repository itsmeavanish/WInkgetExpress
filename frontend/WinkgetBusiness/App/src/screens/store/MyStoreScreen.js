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
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "react-native-paper";
import { useRoute, useNavigation } from "@react-navigation/native";
import { useCart } from "../../context/CartContext";
import api from "../../config/api";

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
  const { vendorId, businessName, vendorName, vendor } = route.params || {};
  const { addToCart, isInCart } = useCart();

  // Debug: Log the route params
  console.log("🏪 MyStoreScreen route params:", route.params);
  console.log("🏪 Received vendorId:", vendorId);
  console.log("🏪 Received businessName:", businessName);
  console.log("🏪 Received vendorName:", vendorName);

  // Use the vendorId from navigation params, fallback to default
  const currentVendorId = vendorId;

  console.log("🏪 Using vendorId:", currentVendorId);

  // Show warning if no vendorId was provided
  if (!vendorId) {
    console.warn("⚠️ No vendorId provided in route params");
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
    profileImage: null,
  });

  // Products data
  const [products, setProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);

  // Fetch store data with retry mechanism
  const fetchStoreData = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log(
        "Fetching store data from:",
        `${api.defaults.baseURL}${VENDOR_PRODUCTS_ENDPOINT}/${currentVendorId}`
      );

      // First, try to get vendor information
      try {
        const vendorResponse = await api.get(
          `/business/vendors/public/${currentVendorId}`
        );
        if (vendorResponse.data) {
          const vendorData = vendorResponse.data;
          console.log("🏪 Fetched vendor data:", vendorData);
          console.log("🏪 Vendor shopName:", vendorData.shopName);
          console.log("🏪 Vendor name:", vendorData.name);
          console.log("🏪 Vendor storeName:", vendorData.storeName);

          // Update store data with real vendor information
          setStoreData((prev) => ({
            ...prev,
            name:
              vendorData.shopName ||
              vendorData.name ||
              vendorData.storeName ||
              businessName ||
              vendorName ||
              "Unknown Store",
            category:
              vendorData.businessCategory || vendorData.category || "General",
            rating: vendorData.rating || vendorData.averageRating || 4.8,
            totalReviews: vendorData.totalReviews || 156,
            isOnline:
              vendorData.isOnline !== undefined ? vendorData.isOnline : true,
            profileImage:
              vendorData.businessProfilePic ||
              vendorData.profileImage ||
              null,
          }));

          console.log("🏪 Updated store data with vendor info");
        }
      } catch (vendorError) {
        console.log(
          "⚠️ Could not fetch vendor info, using route params:",
          vendorError.message
        );
        // Fallback to route params
        setStoreData((prev) => ({
          ...prev,
          name: businessName || vendorName || "Unknown Store",
        }));
      }

      // Then fetch products
      const response = await api.get(
        `${VENDOR_PRODUCTS_ENDPOINT}/${currentVendorId}`
      );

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
      
      // If it's a network error, provide helpful message
      if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
        console.log("🔄 Network error detected. Please check:");
        console.log("1. Backend server is running on port 5000");
        console.log("2. API URL is correct in environment variables");
        console.log("3. Device/emulator can reach the backend server");
        setError(`Network error: Cannot connect to backend server.\n\nPlease ensure:\n- Backend is running on port 5000\n- API URL is configured correctly\n- You're using the correct IP address (not localhost) for React Native`);
      } else {
        setError("Failed to load store data. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handler functions for components
  const handleEditStore = () => {
    Alert.alert(
      "Edit Store",
      "Edit store functionality will be implemented here"
    );
  };

  const handleToggleStatus = (isOnline) => {
    setStoreData((prev) => ({ ...prev, isOnline }));
  };

  const handleEditProduct = (product) => {
    Alert.alert(
      "Edit Product",
      `Edit ${product.name} functionality will be implemented here`
    );
  };

  const handleToggleProduct = (product) => {
    Alert.alert("Toggle Product", `Toggle ${product.name} visibility`);
  };

  const handleViewProduct = (product) => {
    Alert.alert("View Product", `View ${product.name} details`);
  };

  const handlePromoteProduct = () => {
    Alert.alert(
      "Promote Product",
      "Promote product functionality will be implemented here"
    );
  };

  const handleViewPromotions = () => {
    Alert.alert(
      "View Promotions",
      "View promotions functionality will be implemented here"
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStoreData();
    setRefreshing(false);
  };

  // Get banner image based on category
  const getBannerImage = () => {
    const category = storeData.category || "General";
    const bannerImages = {
      Electronics:
        "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      Fashion:
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      Restaurants:
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      "Beauty & Personal Care":
        "https://images.unsplash.com/photo-1560066984-138dadb4c035?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      "Home & Furniture":
        "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      "Grocery & Essentials":
        "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
    };
    return (
      bannerImages[category] ||
      "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80"
    );
  };

  // Get profile image or default placeholder
  const getProfileImage = () => {
    if (storeData.profileImage) {
      return { uri: storeData.profileImage };
    }
    // Default placeholder based on category
    const category = storeData.category || "General";
    const defaultImages = {
      Electronics:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      Fashion:
        "https://images.unsplash.com/photo-1494790108755-2616b612b786?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      Restaurants:
        "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Beauty & Personal Care":
        "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Home & Furniture":
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
      "Grocery & Essentials":
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
    };
    return {
      uri:
        defaultImages[category] ||
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80",
    };
  };

  // Update store data immediately when route params change
  useEffect(() => {
    if (vendor) {
      // If vendor object is passed, use its data
      setStoreData((prev) => ({
        ...prev,
        name:
          vendor.shopName ||
          vendor.name ||
          vendor.storeName ||
          businessName ||
          vendorName ||
          prev.name,
        category: vendor.businessCategory || vendor.category || prev.category,
        rating: vendor.rating || vendor.averageRating || prev.rating,
        totalReviews: vendor.totalReviews || prev.totalReviews,
        profileImage:
          vendor.businessProfilePic || vendor.profileImage || prev.profileImage,
      }));
    } else if (businessName || vendorName) {
      setStoreData((prev) => ({
        ...prev,
        name: businessName || vendorName || prev.name,
      }));
    }
  }, [businessName, vendorName, vendor]);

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
            onPress={() => {
              Alert.alert(
                'API Configuration',
                `Current API URL: ${api.defaults.baseURL}\n\nMake sure:\n- Backend is running on port 5000\n- API URL uses your machine's IP (not localhost)\n- Set EXPO_PUBLIC_API_BASE_URL in .env file`
              );
            }}
          >
            <Text style={styles.retryButtonText}>Check Config</Text>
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
        data={[{ id: "main" }]}
        renderItem={() => (
          <>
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
            {/* Store Banner Image */}
            <View style={[styles.bannerContainer, { height: isTablet ? 220 : 180 }]}>
              <Image
                source={{ uri: getBannerImage() }}
                style={styles.bannerImage}
                resizeMode="cover"
              />
              <View style={styles.bannerOverlay} />
            </View>

            {/* Store Info Container */}
            <View style={styles.storeInfoContainer}>
              {/* Profile Image */}
              <View style={styles.profileImageContainer}>
                <Image
                  source={getProfileImage()}
                  style={styles.profileImage}
                  resizeMode="cover"
                />
              </View>

              {/* Store Name and Rating Badge */}
              <View style={styles.storeNameContainer}>
                <View style={styles.storeNameRow}>
                  <Text style={styles.storeName} numberOfLines={2}>
                    {storeData.name}
                  </Text>
                  <View style={styles.ratingBadge}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.ratingBadgeText}>
                      {storeData.rating.toFixed(1)}
                    </Text>
                  </View>
                </View>
              </View>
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
  // Banner Styles
  bannerContainer: {
    width: "100%",
    position: "relative",
    overflow: "hidden",
    borderRadius: 10,
    marginTop: -10,
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
  },
  // Store Info Container Styles
  storeInfoContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    alignItems: "center",
  },
  // Profile Image Styles
  profileImageContainer: {
    marginRight: 16,
  },
  profileImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  // Store Name Container Styles
  storeNameContainer: {
    flex: 1,
    justifyContent: "center",
  },
  storeNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  storeName: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1F2937",
    flex: 1,
    flexShrink: 1,
  },
  // Rating Badge Styles
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  ratingBadgeText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
  },
  categoryContainer: {
    marginTop: 10,
    marginLeft: 120,
    marginBottom: 12,
  },
  categoryChip: {
    borderWidth: 0,
    borderColor: "white",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  categoryChipText: {
    fontSize: 20,
    fontWeight: "800",
  },
  quickStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  statItem: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "white",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "500",
  },
});

export default MyStoreScreen;
