import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { FadeInUpView } from "./animations";
import api, { API_ENDPOINTS } from "../../../config/api";

const FeaturedBusinesses = ({ onPressItem, onPressViewAll }) => {
  const [featuredVendors, setFeaturedVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    loadFeaturedVendors();
  }, []);

  const loadFeaturedVendors = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      console.log("🌟 Loading featured vendors...");

      // Get vendors from different categories
      const categories = [
        "Electronics",
        "Fashion",
        "Home & Furniture",
        "Beauty & Personal Care",
        "Grocery & Essentials",
      ];
      const allVendors = [];

      for (const category of categories) {
        try {
          const response = await api.get(
            `${API_ENDPOINTS.VENDORS.BY_CATEGORY}/${encodeURIComponent(
              category
            )}`
          );
          if (response.data.success && response.data.vendors) {
            const categoryVendors = response.data.vendors
              .slice(0, 3)
              .map((vendor) => ({
                ...vendor,
                category: category,
                id: vendor._id,
              }));
            allVendors.push(...categoryVendors);
          }
        } catch (error) {
          console.log(
            `⚠️ Could not load vendors for ${category}:`,
            error.message
          );
        }
      }

      // If no vendors from API, use sample data
      if (allVendors.length === 0) {
        setFeaturedVendors(getSampleVendors());
      } else {
        // Shuffle and take top 12 vendors
        const shuffled = allVendors.sort(() => 0.5 - Math.random());
        setFeaturedVendors(shuffled.slice(0, 12));
      }
    } catch (error) {
      console.error("❌ Error loading featured vendors:", error);
      // Fallback to sample data
      setFeaturedVendors(getSampleVendors());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filterVendorsByCategory = (vendors, category) => {
    if (category === "All") return vendors;
    return vendors.filter((vendor) => vendor.category === category);
  };

  const handleRefresh = () => {
    loadFeaturedVendors(true);
  };

  const handleCategoryFilter = (category) => {
    setSelectedCategory(category);
  };

  const getSampleVendors = () => [
    {
      id: "1",
      shopName: "TechHub Electronics",
      category: "Electronics",
      businessProfilePic: null,
      averageRating: 4.8,
      totalReviews: 156,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
    {
      id: "2",
      shopName: "Fashion Forward",
      category: "Fashion",
      businessProfilePic: null,
      averageRating: 4.6,
      totalReviews: 89,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
    {
      id: "3",
      shopName: "Home Decor Plus",
      category: "Home & Furniture",
      businessProfilePic: null,
      averageRating: 4.9,
      totalReviews: 203,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
    {
      id: "4",
      shopName: "Beauty Bliss",
      category: "Beauty & Personal Care",
      businessProfilePic: null,
      averageRating: 4.7,
      totalReviews: 124,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
    {
      id: "5",
      shopName: "FreshMart Grocery",
      category: "Grocery & Essentials",
      businessProfilePic: null,
      averageRating: 4.5,
      totalReviews: 78,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
    {
      id: "6",
      shopName: "Gadget World",
      category: "Electronics",
      businessProfilePic: null,
      averageRating: 4.4,
      totalReviews: 92,
      businessAddress: { city: "Gorakhpur", state: "UP" },
    },
  ];

  const getCategoryIcon = (category) => {
    const iconMap = {
      Electronics: "phone-portrait",
      Fashion: "shirt",
      "Home & Furniture": "home",
      "Beauty & Personal Care": "sparkles",
      "Grocery & Essentials": "basket",
    };
    return iconMap[category] || "business";
  };

  const getCategoryColor = (category) => {
    const colorMap = {
      Electronics: "#007BFF",
      Fashion: "#E91E63",
      "Home & Furniture": "#4CAF50",
      "Beauty & Personal Care": "#FF9800",
      "Grocery & Essentials": "#9C27B0",
    };
    return colorMap[category] || "#007BFF";
  };

  const navigation = useNavigation();

  const renderVendorCard = (vendor, index) => (
    <FadeInUpView delay={index * 100} key={vendor.id}>
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => {
          // Navigate directly to vendor profile
          if (onPressItem) {
            onPressItem(vendor);
          }
        }}
      >
        <LinearGradient
          colors={["#FFFFFF", "#F8FAFF"]}
          style={styles.cardGradient}
        >
          {/* Collage header */}
          <View style={styles.collageContainer}>
            <View style={styles.collageLargeFull}>
              {/* Full-width featured banner for the vendor */}
              <Image
                source={{
                  uri: "https://res.cloudinary.com/dlgpdww4x/image/upload/v1761755123/flat-lay-office-desk-with-phone-mock-up_ql4chq.jpg",
                }}
                style={styles.collageImage}
              />
            </View>

            {/* circular avatar overlapping */}
            <View style={styles.avatarWrapper}>
              {vendor.businessProfilePic ? (
                <Image
                  source={{ uri: vendor.businessProfilePic }}
                  style={styles.avatar}
                />
              ) : (
                <View
                  style={[
                    styles.avatarPlaceholder,
                    {
                      backgroundColor: `${getCategoryColor(vendor.category)}20`,
                    },
                  ]}
                >
                  <Ionicons
                    name={getCategoryIcon(vendor.category)}
                    size={28}
                    color={getCategoryColor(vendor.category)}
                  />
                </View>
              )}
            </View>
          </View>

          {/* content */}
          <View style={styles.cardContentNew}>
            <View style={styles.headerRowNew}>
              <View style={{ flex: 1 }}>
                <Text style={styles.vendorNameNew} numberOfLines={2}>
                  {vendor.shopName ||
                    vendor.storeName ||
                    vendor.name ||
                    "Business Name"}
                </Text>
                <View style={styles.tagRow}>
                  <View style={[styles.tag, { backgroundColor: "#E6F5FF" }]}>
                    <Text style={styles.tagText}>{vendor.category}</Text>
                  </View>
                </View>
              </View>
            </View>

            <Text style={styles.shortDesc} numberOfLines={2}>
              Our approach is simple, train hard, respect your colleagues and
              gain confidence together.
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.ratingGroup}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={styles.ratingText}>
                  {vendor.averageRating
                    ? vendor.averageRating.toFixed(2)
                    : "4.91"}
                </Text>
                <Text style={styles.reviewCount}>
                  ({vendor.totalReviews || 0})
                </Text>
              </View>
              <View style={styles.locationGroup}>
                <Ionicons name="location" size={12} color="#6B7280" />
                <Text style={styles.locationTextNew} numberOfLines={1}>
                  {vendor.businessAddress?.city || "Norwalk"},{" "}
                  {vendor.businessAddress?.state || "Connecticut"}
                </Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  // Redirect to VendorStore and open Marketplace tab
                  // Open the ecommerce/marketplace-style MyStore screen for this vendor
                  navigation.navigate("MyStore", {
                    vendorId: vendor.id,
                    vendorName:
                      vendor.shopName || vendor.storeName || vendor.name,
                    businessName:
                      vendor.shopName || vendor.storeName || vendor.name,
                    vendor,
                  });
                }}
              >
                <Ionicons name="storefront" size={16} color="#0B5FFF" />
                <Text style={styles.actionText}>My Store</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.actionOutline]}
                onPress={() => {
                  /* visit */
                }}
              >
                <Ionicons name="globe" size={16} color="#0B5FFF" />
                <Text style={[styles.actionText, { color: "#0B5FFF" }]}>
                  Visit Site
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </FadeInUpView>
  );

  const filteredVendors = filterVendorsByCategory(
    featuredVendors,
    selectedCategory
  );
  const categories = [
    "All",
    "Electronics",
    "Fashion",
    "Home & Furniture",
    "Beauty & Personal Care",
    "Grocery & Essentials",
  ];

  if (loading) {
    return (
      <View style={styles.wrapper}>
        <View style={styles.headerContainer}>
          <View style={styles.titleSection}>
            <Text style={styles.title}>Featured Vendors</Text>
            <Text style={styles.subtitle}>Loading businesses...</Text>
          </View>
          <TouchableOpacity
            style={styles.viewAllButton}
            onPress={() => onPressViewAll?.()}
          >
            <Text style={styles.viewAllText}>View All</Text>
            <Ionicons name="chevron-forward" size={16} color="#007BFF" />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#007BFF" />
        </View>
      </View>
    );
  }

  if (!featuredVendors || featuredVendors.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      {/* Simplified Header */}
      <View style={styles.headerContainer}>
        <View style={styles.titleSection}>
          <Text style={styles.title}>Featured Vendors</Text>
        </View>
        <TouchableOpacity
          style={styles.viewAllButton}
          onPress={() => onPressViewAll?.()}
        >
          <Text style={styles.viewAllText}>View All</Text>
          <Ionicons name="chevron-forward" size={16} color="#007BFF" />
        </TouchableOpacity>
      </View>

      {/* Category Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilterContainer}
        style={styles.categoryFilterScroll}
      >
        {categories.map((category) => (
          <TouchableOpacity
            key={category}
            style={[
              styles.categoryPill,
              selectedCategory === category && styles.categoryPillActive,
            ]}
            onPress={() => handleCategoryFilter(category)}
          >
            <Text
              style={[
                styles.categoryPillText,
                selectedCategory === category && styles.categoryPillTextActive,
              ]}
            >
              {category}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Vendors ScrollView */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroller}
        decelerationRate="fast"
        snapToInterval={300}
        snapToAlignment="start"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {filteredVendors.map((vendor, index) =>
          renderVendorCard(vendor, index)
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 20,
  },
  headerContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  titleSection: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    fontFamily: "Inter",
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: "#6B7280",
    fontFamily: "Inter",
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#EAF3FF",
    borderRadius: 20,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#007BFF",
    marginRight: 4,
  },
  categoryFilterScroll: {
    marginBottom: 16,
  },
  categoryFilterContainer: {
    paddingHorizontal: 4,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  categoryPillActive: {
    backgroundColor: "#007BFF",
    borderColor: "#007BFF",
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoryPillTextActive: {
    color: "#FFFFFF",
  },
  scroller: {
    paddingRight: 20,
  },
  card: {
    width: 280,
    borderRadius: 20,
    marginRight: 20,
    overflow: "hidden",
    // shadowColor: "#000",
    // shadowOffset: { width: 0, height: 8 },
    // shadowOpacity: 0.12,
    // shadowRadius: 16,
    // elevation: 8,
  },
  cardGradient: {
    flex: 1,
  },
  collageContainer: {
    height: 140,
    flexDirection: "row",
    padding: 12,
    alignItems: "center",
  },
  collageLarge: {
    flex: 1,
    height: "100%",
    borderRadius: 12,
    overflow: "hidden",
    marginRight: 0,
  },
  collageLargeFull: {
    flex: 1,
    width: "100%",
    height: "100%",
    borderRadius: 12,
    overflow: "hidden",
  },
  collageRight: {
    flex: 1,
    height: "100%",
    justifyContent: "space-between",
  },
  collageSmallTop: {
    flex: 1,
    borderRadius: 8,
    overflow: "hidden",
    marginBottom: 6,
  },
  collageSmallBottom: {
    flex: 1,
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 6,
  },
  collageImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  collageSmallImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  collagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarWrapper: {
    position: "absolute",
    left: 18,
    bottom: -28,
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "#FFFFFF",
  },
  avatar: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  avatarPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cardContentNew: {
    paddingHorizontal: 16,
    paddingTop: 36,
    paddingBottom: 16,
  },
  headerRowNew: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  vendorNameNew: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  tagRow: {
    flexDirection: "row",
    marginTop: 6,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  tagText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#0B5FFF",
  },
  socialsRow: {
    marginLeft: 8,
    alignItems: "flex-end",
  },
  shortDesc: {
    fontSize: 13,
    color: "#374151",
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  ratingGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratingText: {
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 6,
    color: "#111827",
  },
  reviewCount: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 6,
  },
  locationGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  locationTextNew: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 6,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#EAF3FF",
    borderRadius: 12,
    flex: 0.48,
    justifyContent: "center",
  },
  actionOutline: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6F0FF",
  },
  actionText: {
    color: "#0B5FFF",
    fontWeight: "700",
    marginLeft: 8,
  },
  imageContainer: {
    height: 140,
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  vendorImage: {
    width: "100%",
    height: "100%",
    borderRadius: 0,
  },
  imagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  categoryBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  cardContent: {
    padding: 16,
    flex: 1,
  },
  vendorName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 8,
    lineHeight: 20,
    fontFamily: "Inter",
  },
  ratingContainer: {
    marginBottom: 8,
  },
  starsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratingText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#F59E0B",
    marginLeft: 4,
  },
  reviewCount: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 4,
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  locationText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 4,
    flex: 1,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#10B981",
    marginLeft: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
  },
});

export default FeaturedBusinesses;
