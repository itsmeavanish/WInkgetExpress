import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Linking,
  RefreshControl,
  TextInput,
} from "react-native";
import {
  Card,
  Title,
  Paragraph,
  Button,
  ActivityIndicator,
} from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import api, { API_ENDPOINTS } from "../../config/api";
import { useCity } from "../../context/CityContext";

const CategoryBusinessListScreen = ({ route, navigation }) => {
  const { category } = route.params;
  const [businesses, setBusinesses] = useState([]);
  const [filteredBusinesses, setFilteredBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { selectedCity } = useCity();

  useEffect(() => {
    loadBusinesses();
  }, [category, selectedCity]);

  useEffect(() => {
    // Filter businesses based on search query and city
    let filtered = businesses;

    // First filter by city if selected (skip if "All" is selected)
    if (selectedCity && selectedCity !== "All") {
      filtered = businesses.filter((business) => {
        const vendorCity = business.businessAddress?.city;
        return (
          vendorCity && vendorCity.toLowerCase() === selectedCity.toLowerCase()
        );
      });
    }

    // Then filter by search query
    if (searchQuery.trim() !== "") {
      filtered = filtered.filter((business) => {
        const businessName = (
          business.shopName ||
          business.storeName ||
          business.name ||
          ""
        ).toLowerCase();
        const ownerName = (business.ownerName || "").toLowerCase();
        const query = searchQuery.toLowerCase();
        return businessName.includes(query) || ownerName.includes(query);
      });
    }

    setFilteredBusinesses(filtered);
  }, [searchQuery, businesses, selectedCity]);

  const loadBusinesses = async () => {
    try {
      setLoading(true);

      // Debug: Log the API endpoint being called
      const endpoint = `${
        API_ENDPOINTS.VENDORS.BY_CATEGORY
      }/${encodeURIComponent(category)}`;
      console.log("🔍 API Endpoint:", endpoint);
      console.log("📡 Base URL:", api.defaults.baseURL);
      console.log("🎯 Full URL:", `${api.defaults.baseURL}${endpoint}`);

      // Send request to backend with category parameter
      const response = await api.get(endpoint);

      console.log("✅ Response received:", response.data);

      // Handle the enhanced backend response
      if (response.data && response.data.success) {
        const { vendors, totalFound, message } = response.data;

        // Display vendor details dynamically
        setBusinesses(vendors || []);
        setFilteredBusinesses(vendors || []);

        // Show success message if no vendors found (empty results)
        if (totalFound === 0) {
          Alert.alert(
            "No Results",
            message || `No businesses found in the ${category} category.`,
            [{ text: "OK" }]
          );
        }
      } else {
        // Handle backend error response
        const errorMessage =
          response.data?.message || "Failed to load businesses";
        setBusinesses([]);
        Alert.alert("Error", errorMessage, [{ text: "OK" }]);
      }
    } catch (error) {
      console.error("❌ Error loading businesses:", error);
      console.error("❌ Error details:", {
        message: error.message,
        code: error.code,
        response: error.response?.data,
        status: error.response?.status,
        config: error.config?.url,
      });

      // Proper error handling for different error types
      let errorMessage = "Failed to load businesses. Please try again.";

      if (error.response) {
        // Server responded with error status
        const { status, data } = error.response;

        if (status === 400) {
          errorMessage = data?.message || "Invalid category parameter";
        } else if (status === 404) {
          errorMessage = `Category "${category}" not found or API endpoint not available`;
        } else if (status === 500) {
          errorMessage = "Server error. Please try again later.";
        } else {
          errorMessage = data?.message || `Server error (${status})`;
        }
      } else if (error.request) {
        // Network error
        errorMessage = `Network error. Please check if the server is running at ${api.defaults.baseURL}`;
      } else {
        // Other error
        errorMessage = error.message || "An unexpected error occurred";
      }

      setBusinesses([]);
      Alert.alert("Error", errorMessage, [{ text: "OK" }]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBusinesses();
    setRefreshing(false);
  };

  const getCategoryIcon = (categoryName) => {
    const iconMap = {
      Electronics: "phone-portrait",
      Fashion: "shirt",
      "Home & Furniture": "home",
      "Beauty & Personal Care": "sparkles",
      "Grocery & Essentials": "basket",
    };
    return iconMap[categoryName] || "business";
  };

  const handleBusinessPress = (business) => {
    // Debug: Log the business data being passed
    console.log("🏪 Navigating to VendorStore with business:", {
      id: business._id,
      name: business.shopName || business.storeName || business.name,
      category: business.businessCategory,
    });

    // Navigate to VendorStoreScreen with business data
    navigation.navigate("VendorStore", {
      vendorId: business._id,
      vendorName:
        business.shopName || business.storeName || business.name || "Business",
      vendor: business,
    });
  };

  const renderBusinessCard = (business, index) => {
    const isTrending = index < 2; // First 2 businesses are trending
    const distance = `${(Math.random() * 3 + 0.5).toFixed(2)} km`; // Random distance for demo
    // Build a single-line address string (handles array, object or string)
    const addressString = (() => {
      const addr = business.businessAddress;
      if (!addr) return "Address not specified";
      if (Array.isArray(addr)) return addr.join(", ");
      if (typeof addr === "object") {
        const parts = [addr.street, addr.city, addr.state, addr.pincode].filter(
          (p) => p && String(p).trim() !== ""
        );
        return parts.join(", ");
      }
      return String(addr);
    })();

    return (
      <TouchableOpacity
        key={business._id}
        style={styles.justdialCard}
        onPress={() => handleBusinessPress(business)}
        activeOpacity={0.7}
      >
        {/* Business Image */}
        <View style={styles.cardImageContainer}>
          {business.businessProfilePic || business.ownerPic ? (
            <Image
              source={{ uri: business.businessProfilePic || business.ownerPic }}
              style={styles.cardImage}
              resizeMode="cover"
            />
          ) : (
            <Image
              source={{
                uri: "https://cdn.jsdelivr.net/gh/prateek2111/business-icons-cdn@main/icons/001-gadgets.png",
              }}
              style={styles.cardImage}
              resizeMode="cover"
            />
          )}
        </View>

        {/* Business Info */}
        <View style={styles.cardInfo}>
          <View style={styles.infoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardBusinessName} numberOfLines={1}>
                {business.shopName ||
                  business.storeName ||
                  business.name ||
                  "Business Name"}
              </Text>

              <View style={styles.metaRow}>
                <Ionicons name="location" size={12} color="#6B7280" />
                <Text
                  style={styles.metaText}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {addressString}
                </Text>
              </View>

              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={styles.ratingText}>
                  {business.averageRating > 0
                    ? business.averageRating.toFixed(1)
                    : "4.5"}
                </Text>
                <Text style={styles.ratingCount}>(75 reviews)</Text>
              </View>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.detailsButton}
              onPress={(e) => {
                e.stopPropagation();
                handleBusinessPress(business);
              }}
            >
              <Text style={styles.detailsButtonText}>More details</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bookButton}
              onPress={(e) => {
                e.stopPropagation();
                // Attempt to call vendor's phone number
                const phone =
                  business.businessContact ||
                  business.contact ||
                  business.phone ||
                  (business.businessContacts && business.businessContacts[0]);

                if (phone) {
                  const tel = `tel:${String(phone).replace(/\s+/g, "")}`;
                  Linking.canOpenURL(tel)
                    .then((supported) => {
                      if (supported) {
                        return Linking.openURL(tel);
                      } else {
                        Alert.alert(
                          "Cannot make call",
                          "This device doesn't support phone calls."
                        );
                      }
                    })
                    .catch((err) => {
                      console.error("Linking error:", err);
                      Alert.alert("Error", "Unable to place call.");
                    });
                } else {
                  Alert.alert(
                    "No Contact",
                    "Contact information not available for this business."
                  );
                }
              }}
            >
              <Text style={styles.bookButtonText}>Call Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading businesses...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Justdial-style Header */}
      <View style={styles.header}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#000" />
          </TouchableOpacity>
          <Text style={styles.justdialLogo}>Winkget Business</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#6B7280" />
          <TextInput
            style={styles.searchInput}
            placeholder={category}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#6B7280"
          />
          <TouchableOpacity style={styles.micButton}>
            <Ionicons name="mic" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Location Bar */}

        {/* Filter Bar */}
        <View style={styles.filterBar}>
          <TouchableOpacity style={styles.filterButton}>
            <Ionicons name="options-outline" size={16} color="#6B7280" />
            <Text style={styles.filterText}>Filter</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Text style={styles.filterText}>Sort by</Text>
            <Ionicons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Ionicons name="star" size={16} color="#6B7280" />
            <Text style={styles.filterText}>Top Rated</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Text style={styles.filterText}>Properties Served</Text>
            <Ionicons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Section Title */}
        <View style={styles.sectionTitleContainer}>
          <Text style={styles.sectionTitle}>Popular {category}</Text>
        </View>
      </View>

      <View style={styles.content}>
        {businesses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="business" size={64} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No Businesses Found</Text>
            <Text style={styles.emptyText}>
              There are no businesses in the {category} category yet.
            </Text>
            <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
              <Text style={styles.refreshButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredBusinesses.map((business, index) =>
            renderBusinessCard(business, index)
          )
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  justdialLogo: {
    fontSize: 22,
    flex: 1,
    fontWeight: "bold",
    color: "#000",
  },
  headerActions: {
    flexDirection: "row",
    gap: 16,
  },
  headerActionButton: {
    padding: 8,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#000",
    marginLeft: 8,
  },
  micButton: {
    padding: 4,
  },
  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  locationText: {
    fontSize: 14,
    color: "#6B7280",
  },
  changeLocationText: {
    fontSize: 14,
    color: "#007BFF",
    fontWeight: "600",
  },
  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 6,
    gap: 4,
  },
  filterText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  sectionTitleContainer: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  justdialCard: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    // Add subtle press effect
    transform: [{ scale: 1 }],
  },
  cardImageContainer: {
    width: 80,
    height: 80,
    marginRight: 12,
  },
  cardImage: {
    width: 80,
    height: 90,
    borderRadius: 6,
  },
  cardPlaceholderImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  cardInfo: {
    flex: 1,
    justifyContent: "space-between",
  },
  trendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  trendingText: {
    fontSize: 10,
    color: "#F59E0B",
    fontWeight: "600",
    marginLeft: 2,
  },
  cardBusinessName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 4,
  },
  cardRatingContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  cardRatingText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#F59E0B",
    marginLeft: 2,
  },
  cardRatingCount: {
    fontSize: 10,
    color: "#6B7280",
    marginLeft: 2,
  },
  cardLocationContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cardLocationText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 4,
    flex: 1,
    lineHeight: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 6,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  ratingText: {
    fontSize: 12,
    color: "#111827",
    fontWeight: "700",
    marginLeft: 6,
  },
  ratingCount: {
    fontSize: 11,
    color: "#6B7280",
    marginLeft: 6,
  },
  openLabelContainer: {
    alignItems: "flex-end",
    justifyContent: "center",
    marginLeft: 8,
  },
  openLabelText: {
    color: "#10B981",
    fontWeight: "700",
    fontSize: 12,
  },
  openHoursText: {
    color: "#6B7280",
    fontSize: 11,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 12,
  },
  detailsButton: {
    flex: 0.55,
    borderWidth: 1,
    borderColor: "#66B2FF",
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  detailsButtonText: {
    color: "#007BFF",
    fontWeight: "700",
    fontSize: 14,
  },
  bookButton: {
    flex: 0.45,
    backgroundColor: "#007BFF",
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: "center",
  },
  bookButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
  callNowButton: {
    backgroundColor: "#007BFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  callNowText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
  },
  refreshButton: {
    backgroundColor: "#007BFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  refreshButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

export default CategoryBusinessListScreen;
