import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ScrollView,
  FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card, Chip, Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";

const { width } = Dimensions.get("window");

const FeaturedSection = ({
  featuredProducts = [],
  promotions = [],
  onPromoteProduct,
  onViewPromotions,
  onProductPress,
  navigation,
}) => {
  const [activeTab, setActiveTab] = useState("featured"); // 'featured' or 'promotions'

  // Sample data if none provided
  const sampleFeaturedProducts = [
    {
      id: "1",
      name: "iPhone 15 Pro",
      price: 99999,
      image:
        "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      rating: 4.8,
      sold: 45,
      isPromoted: true,
    },
    {
      id: "2",
      name: "Samsung Galaxy S24",
      price: 79999,
      image:
        "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      rating: 4.6,
      sold: 32,
      isPromoted: false,
    },
    {
      id: "3",
      name: "MacBook Pro M3",
      price: 149999,
      image:
        "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      rating: 4.9,
      sold: 12,
      isPromoted: true,
    },
  ];

  const samplePromotions = [
    {
      id: "1",
      title: "Weekend Sale",
      description: "Get 20% off on all electronics",
      image:
        "https://images.unsplash.com/photo-1607082349566-187342175e2f?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
      status: "active",
      views: 1250,
      clicks: 89,
    },
    {
      id: "2",
      title: "New Arrivals",
      description: "Latest tech products now available",
      image:
        "https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
      status: "pending",
      views: 0,
      clicks: 0,
    },
  ];

  const displayFeaturedProducts =
    featuredProducts.length > 0 ? featuredProducts : sampleFeaturedProducts;
  const displayPromotions =
    promotions.length > 0 ? promotions : samplePromotions;

  const formatPrice = (price) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const handlePromoteProduct = () => {
    if (onPromoteProduct) {
      onPromoteProduct();
    } else {
      console.log("Promote product functionality");
    }
  };

  const handleViewPromotions = () => {
    if (onViewPromotions) {
      onViewPromotions();
    } else {
      console.log("View promotions functionality");
    }
  };

  const renderFeaturedProduct = ({ item: product }) => (
    <TouchableOpacity 
      style={styles.featuredProductCard}
      onPress={() => {
        if (onProductPress) {
          onProductPress(product);
        } else if (navigation) {
          navigation.navigate("ProductDetail", { product });
        }
      }}
      activeOpacity={0.8}
    >
      <Card style={styles.productCard} elevation={0}>
        <View style={styles.productImageContainer}>
          <Image source={{ uri: product.image }} style={styles.productImage} />
          {product.isPromoted && (
            <View style={styles.promotedBadge}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.promotedText}>Promoted</Text>
            </View>
          )}
        </View>

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={styles.productPrice}>{formatPrice(product.price)}</Text>

          <View style={styles.productStats}>
            <View style={styles.ratingContainer}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.rating}>{product.rating}</Text>
            </View>
            <Text style={styles.soldText}>{product.sold} sold</Text>
          </View>
        </View>
      </Card>
    </TouchableOpacity>
  );

  const renderPromotion = ({ item: promotion }) => (
    <TouchableOpacity style={styles.promotionCard}>
      <Card style={styles.promotionCardContent} elevation={2}>
        <Image
          source={{ uri: promotion.image }}
          style={styles.promotionImage}
        />

        <View style={styles.promotionInfo}>
          <View style={styles.promotionHeader}>
            <Text style={styles.promotionTitle}>{promotion.title}</Text>
            <Chip
              mode="outlined"
              style={[
                styles.statusChip,
                promotion.status === "active"
                  ? styles.activeChip
                  : styles.pendingChip,
              ]}
              textStyle={[
                styles.statusChipText,
                promotion.status === "active"
                  ? styles.activeChipText
                  : styles.pendingChipText,
              ]}
            >
              {promotion.status}
            </Chip>
          </View>

          <Text style={styles.promotionDescription}>
            {promotion.description}
          </Text>

          <View style={styles.promotionStats}>
            <View style={styles.statItem}>
              <Ionicons name="eye" size={14} color="#6B7280" />
              <Text style={styles.statText}>{promotion.views} views</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="hand-left" size={14} color="#6B7280" />
              <Text style={styles.statText}>{promotion.clicks} clicks</Text>
            </View>
          </View>
        </View>
      </Card>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header with Tabs */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Featured & Promotions</Text>
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "featured" && styles.activeTab]}
            onPress={() => setActiveTab("featured")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "featured" && styles.activeTabText,
              ]}
            >
              Featured
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === "promotions" && styles.activeTab]}
            onPress={() => setActiveTab("promotions")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "promotions" && styles.activeTabText,
              ]}
            >
              Promotions
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content based on active tab */}
      {activeTab === "featured" ? (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredList}
            nestedScrollEnabled={true}
          >
            {displayFeaturedProducts.map((product, index) => (
              <View key={`featured-${product.id}-${index}`}>
                {renderFeaturedProduct({ item: product })}
              </View>
            ))}
          </ScrollView>

          <View style={styles.featuredActions}>
            <TouchableOpacity
              style={styles.promoteButton}
              onPress={handlePromoteProduct}
            >
              <LinearGradient
                colors={["#007BFF", "#0056CC"]}
                style={styles.promoteButtonGradient}
              >
                <Ionicons name="star" size={18} color="#FFFFFF" />
                <Text style={styles.promoteButtonText}>Promote a Product</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promotionsList}
            nestedScrollEnabled={true}
          >
            {displayPromotions.map((promotion, index) => (
              <View key={`promotion-${promotion.id}-${index}`}>
                {renderPromotion({ item: promotion })}
              </View>
            ))}
          </ScrollView>

          <View style={styles.promotionsActions}>
            <TouchableOpacity
              style={styles.createPromotionButton}
              onPress={handlePromoteProduct}
            >
              <Ionicons name="add-circle" size={20} color="#007BFF" />
              <Text style={styles.createPromotionText}>Create Promotion</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.viewAllButton}
              onPress={handleViewPromotions}
            >
              <Text style={styles.viewAllText}>View All</Text>
              <Ionicons name="chevron-forward" size={16} color="#007BFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 16,
    marginBottom: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1F2937",
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    padding: 2,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  activeTab: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  activeTabText: {
    color: "#007BFF",
    fontWeight: "600",
  },
  featuredList: {
    paddingHorizontal: 20,
  },
  featuredProductCard: {
    marginRight: 12,
    width: 160,
  },
  productCard: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8F8F3",
  },
  productImageContainer: {
    position: "relative",
    height: 100,
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  promotedBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245, 158, 11, 0.9)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  promotedText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "bold",
    marginLeft: 2,
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#007BFF",
    marginBottom: 8,
  },
  productStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  rating: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 2,
  },
  soldText: {
    fontSize: 12,
    color: "#6B7280",
  },
  featuredActions: {
    paddingHorizontal: 20,
    marginTop: 16,
  },
  promoteButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  promoteButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  promoteButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  promotionsList: {
    paddingHorizontal: 20,
  },
  promotionCard: {
    marginRight: 12,
    width: 200,
  },
  promotionCardContent: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8F8F3",
  },
  promotionImage: {
    width: "100%",
    height: 80,
  },
  promotionInfo: {
    padding: 12,
  },
  promotionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  promotionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
    marginRight: 8,
  },
  statusChip: {
    height: 20,
  },
  activeChip: {
    backgroundColor: "#D1FAE5",
  },
  pendingChip: {
    backgroundColor: "#FEF3C7",
  },
  statusChipText: {
    fontSize: 10,
  },
  activeChipText: {
    color: "#065F46",
  },
  pendingChipText: {
    color: "#92400E",
  },
  promotionDescription: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 8,
  },
  promotionStats: {
    flexDirection: "row",
    gap: 12,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  statText: {
    fontSize: 10,
    color: "#6B7280",
    marginLeft: 4,
  },
  promotionsActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 16,
  },
  createPromotionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
  },
  createPromotionText: {
    fontSize: 14,
    color: "#007BFF",
    fontWeight: "600",
    marginLeft: 6,
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  viewAllText: {
    fontSize: 14,
    color: "#007BFF",
    fontWeight: "600",
    marginRight: 4,
  },
  tipsCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#F8FAFC",
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 8,
  },
  tipsText: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
  },
});

export default FeaturedSection;
