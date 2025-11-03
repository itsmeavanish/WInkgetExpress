import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  FlatList,
  Alert,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card, Chip, Button, Snackbar } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useCart } from "../../context/CartContext";
import { useWishlist } from '../../context/WishlistContext';
import rawCategories from "../../utils/categories";
import { Modal } from "react-native";

const { width } = Dimensions.get("window");
const cardWidth = (width - 60) / 2; // 2 cards per row with padding

const ProductManagement = ({
  vendorId,
  products = [],
  onEditProduct,
  onToggleProduct,
  onViewProduct,
}) => {
  const navigation = useNavigation();
  const { addToCart, removeFromCart, isInCart, getCartItem } = useCart();
  // Snackbar state for better feedback
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarColor, setSnackbarColor] = useState("#10B981");

  const showSnackbar = (message, color = "#10B981") => {
    setSnackbarMessage(message);
    setSnackbarColor(color);
    setSnackbarVisible(true);
  };
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  // user-facing view: grid only
  const [sortBy, setSortBy] = useState("name"); // 'name', 'price', 'stock', 'rating'
  const [refreshing, setRefreshing] = useState(false);
  const [realProducts, setRealProducts] = useState(products);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSubcategory, setSelectedSubcategory] = useState("All");
  const [selectedSecondary, setSelectedSecondary] = useState("All");

  // Update realProducts when products prop changes
  useEffect(() => {
    setRealProducts(products);
    setFilteredProducts([]);
  }, [products]);

  // Sample products data if none provided
  const sampleProducts = [
    {
      id: "1",
      name: "iPhone 15 Pro",
      price: 99999,
      stock: 15,
      rating: 4.8,
      image:
        "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      category: "Electronics",
      isActive: true,
      sold: 45,
    },
    {
      id: "2",
      name: "Samsung Galaxy S24",
      price: 79999,
      stock: 8,
      rating: 4.6,
      image:
        "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      category: "Electronics",
      isActive: true,
      sold: 32,
    },
    {
      id: "3",
      name: "MacBook Pro M3",
      price: 149999,
      stock: 3,
      rating: 4.9,
      image:
        "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      category: "Electronics",
      isActive: false,
      sold: 12,
    },
    {
      id: "4",
      name: "AirPods Pro",
      price: 24999,
      stock: 25,
      rating: 4.7,
      image:
        "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80",
      category: "Electronics",
      isActive: true,
      sold: 78,
    },
  ];

  const displayProducts =
    filteredProducts.length > 0
      ? filteredProducts
      : realProducts.length > 0
        ? realProducts
        : sampleProducts;

  const formatPrice = (price) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const handleEditProduct = async (product) => {
    // User view: editing products is not available. Navigate to product detail instead.
    if (onViewProduct) onViewProduct(product);
  };

  // Admin actions removed for user-facing view

  const handleViewProduct = (product) => {
    // Navigate to ProductDetailScreen
    navigation.navigate("ProductDetail", { product });
  };

  const handleAddToCart = (product) => {
    addToCart(product, 1);
    showSnackbar(`${product.name || product.title} added to cart`, "#10B981");
  };

  const handleRemoveFromCart = (product) => {
    removeFromCart(product._id || product.id);
    showSnackbar(`${product.name || product.title} removed from cart`, "#EF4444");
  };

  // Inventory and admin functions removed in user view

  const renderProductCard = ({ item: product }) => {
    const isInCartItem = isInCart(product._id || product.id);
    const cartItem = getCartItem(product._id || product.id);
    const productId = product._id || product.id;
    const favorited = isInWishlist(productId);

    // Calculate discount percentage
    const discount = product.maxSellingPrice && product.maxSellingPrice > product.price
      ? Math.round(((product.maxSellingPrice - product.price) / product.maxSellingPrice) * 100)
      : null;

    // Get stock availability
    const stock = product.stock || product.units || 0;
    const sold = product.sold || 0;
    const isLowStock = stock > 0 && stock < 5;
    const isOutOfStock = stock === 0;

    return (
      <Pressable
        style={[styles.productCard, { width: cardWidth }]}
        onPress={() => handleViewProduct(product)}
        android_ripple={{ color: 'rgba(0,0,0,0.05)' }}
      >
        <Card style={styles.card} elevation={0}>
          {/* Enhanced Product Image */}
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: product.image || product.images?.[0] || 'https://via.placeholder.com/200' }}
              style={styles.productImage}
              resizeMode="cover"
            />
            
            {/* Discount Badge */}
            {discount && (
              <View style={styles.discountBadge}>
                <Text style={styles.discountBadgeText}>{discount}% OFF</Text>
              </View>
            )}

            {/* Recommended Badge - positioned below discount if both exist */}
            {product.recommended && (
              <View style={[
                styles.recommendedBadge,
                discount && styles.recommendedBadgeOffset
              ]}>
                <Ionicons name="star" size={10} color="#FFFFFF" />
                <Text style={styles.recommendedBadgeText}>Featured</Text>
              </View>
            )}

            {/* Stock Status Badge */}
            {isOutOfStock && (
              <View style={styles.outOfStockBadge}>
                <Text style={styles.outOfStockText}>Out of Stock</Text>
              </View>
            )}
            {isLowStock && !isOutOfStock && (
              <View style={styles.lowStockBadge}>
                <Text style={styles.lowStockText}>Low Stock</Text>
              </View>
            )}

            {/* Wishlist Heart */}
            <TouchableOpacity
              style={[styles.wishlistButton, favorited ? styles.wishlistButtonActive : null]}
              onPress={(e) => {
                e.stopPropagation();
                if (favorited) {
                  removeFromWishlist(productId);
                } else {
                  addToWishlist(product);
                }
              }}
              activeOpacity={0.9}
            >
              <Ionicons name={favorited ? 'heart' : 'heart-outline'} size={18} color={favorited ? '#EF4444' : '#111827'} />
            </TouchableOpacity>
          </View>

          {/* Enhanced Product Info */}
          <View style={styles.productInfo}>
            {/* Brand */}
            {product.brand && (
              <Text style={styles.brandText} numberOfLines={1}>
                {product.brand}
              </Text>
            )}

            {/* Product Name - force single line to reduce height */}
            <Text style={styles.productName} numberOfLines={1} ellipsizeMode="tail">
              {product.name || product.title}
            </Text>

            {/* Category badge removed to eliminate separator and save space */}

            {/* Price and Rating Container */}
            <View style={styles.priceContainer}>
              <View style={styles.priceWrapper}>
                <Text style={styles.price}>{formatPrice(product.price)}</Text>
                {product.maxSellingPrice && product.maxSellingPrice > product.price && (
                  <Text style={styles.originalPrice}>
                    {formatPrice(product.maxSellingPrice)}
                  </Text>
                )}
              </View>
              <View style={styles.ratingContainer}>
                <Ionicons name="star" size={12} color="#F59E0B" />
                <Text style={styles.rating}>
                  {(product.rating || product.averageRating || 0).toFixed(1)}
                </Text>
                {(product.totalRatings || 0) > 0 && (
                  <Text style={styles.ratingCount}>
                    ({product.totalRatings})
                  </Text>
                )}
              </View>
            </View>

            {/* Stock and Sold Info */}
            <View style={styles.stockInfoContainer}>
              {stock > 0 && (
                <View style={styles.stockInfo}>
                  <Ionicons name="cube-outline" size={12} color="#10B981" />
                  <Text style={styles.stockInfoText}>{stock} in stock</Text>
                </View>
              )}
              {sold > 0 && (
                <View style={styles.soldInfo}>
                  <Ionicons name="checkmark-circle-outline" size={12} color="#6B7280" />
                  <Text style={styles.soldInfoText}>{sold} sold</Text>
                </View>
              )}
            </View>

            {/* Action buttons: Add to Cart */}
            <View style={styles.actionButtonsRow}>
              {isInCartItem ? (
                <TouchableOpacity
                  style={[styles.removeFromCartButton]}
                  onPress={() => handleRemoveFromCart(product)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.removeFromCartButtonText}>Remove from Cart</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.addToCartButton,
                    isOutOfStock && styles.addToCartButtonDisabled
                  ]}
                  onPress={() => !isOutOfStock && handleAddToCart(product)}
                  activeOpacity={0.85}
                  disabled={isOutOfStock}
                >
                  <Ionicons 
                    name={isOutOfStock ? "close-circle" : "cart-outline"} 
                    size={16} 
                    color={isOutOfStock ? "#9CA3AF" : "#0B63D6"} 
                  />
                  <Text style={[
                    styles.addToCartButtonText,
                    isOutOfStock && styles.addToCartButtonTextDisabled
                  ]}>
                    {isOutOfStock ? "Out of Stock" : "Add to Cart"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Card>
      </Pressable>
    );
  };

  // Filter helpers
  const vendorCategoryNames = Array.from(
    new Set((products || []).map((p) => p.category).filter(Boolean))
  );

  const allowedCategories = rawCategories.filter((c) =>
    vendorCategoryNames.includes(c.category)
  );

  const getSubcategoriesForSelected = () => {
    if (selectedCategory === "All") return [];
    const cat = rawCategories.find((c) => c.category === selectedCategory);
    return cat ? cat.subcategories.map((s) => s.name) : [];
  };

  const getSecondaryForSelected = () => {
    if (selectedCategory === "All" || selectedSubcategory === "All") return [];
    const cat = rawCategories.find((c) => c.category === selectedCategory);
    if (!cat) return [];
    const sub = cat.subcategories.find((s) => s.name === selectedSubcategory);
    return sub ? sub.secondarySubcategories : [];
  };

  const applyFilters = () => {
    let filtered = [...realProducts];
    if (selectedCategory && selectedCategory !== "All") {
      filtered = filtered.filter((p) => p.category === selectedCategory);
    }
    if (selectedSubcategory && selectedSubcategory !== "All") {
      filtered = filtered.filter(
        (p) =>
          p.subcategory === selectedSubcategory ||
          p.subCategory === selectedSubcategory
      );
    }
    if (selectedSecondary && selectedSecondary !== "All") {
      filtered = filtered.filter(
        (p) =>
          p.secondarySubcategory === selectedSecondary ||
          p.secondary === selectedSecondary ||
          p.secondarySubCategory === selectedSecondary
      );
    }
    setFilteredProducts(filtered);
    setFilterModalVisible(false);
  };

  const resetFilters = () => {
    setSelectedCategory("All");
    setSelectedSubcategory("All");
    setSelectedSecondary("All");
    setFilteredProducts([]);
    setFilterModalVisible(false);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Store Products</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={() => setFilterModalVisible(true)}
          >
            <LinearGradient
              colors={["#3B82F6", "#0B63D6"]}
              style={styles.filterGradient}
            >
              <Ionicons name="filter" size={18} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Products */}
      <View style={styles.gridContainer}>
        {displayProducts.map((product, index) => (
          <View
            key={`grid-${product.id || product._id || index}`}
            style={styles.gridItem}
          >
            {renderProductCard({ item: product, index })}
          </View>
        ))}
      </View>

      {/* Filter Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Filter Products</Text>
              <View style={styles.modalHeaderActions}>
                <TouchableOpacity
                  style={styles.resetButton}
                  onPress={resetFilters}
                >
                  <Text style={styles.resetButtonText}>Reset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.applyButton}
                  onPress={applyFilters}
                >
                  <Text style={styles.applyButtonText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.chipsRow}>
              <TouchableOpacity
                onPress={() => setSelectedCategory("All")}
                style={[
                  styles.chip,
                  selectedCategory === "All" && styles.chipSelected,
                ]}
              >
                <Text
                  style={
                    selectedCategory === "All"
                      ? styles.chipTextSelected
                      : styles.chipText
                  }
                >
                  All
                </Text>
              </TouchableOpacity>
              {allowedCategories.map((c) => (
                <TouchableOpacity
                  key={c.category}
                  onPress={() => {
                    setSelectedCategory(c.category);
                    setSelectedSubcategory("All");
                    setSelectedSecondary("All");
                  }}
                  style={[
                    styles.chip,
                    selectedCategory === c.category && styles.chipSelected,
                  ]}
                >
                  <Text
                    style={
                      selectedCategory === c.category
                        ? styles.chipTextSelected
                        : styles.chipText
                    }
                  >
                    {c.category}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {selectedCategory !== "All" && (
              <>
                <Text style={styles.modalLabel}>Subcategory</Text>
                <View style={styles.chipsRow}>
                  <TouchableOpacity
                    onPress={() => setSelectedSubcategory("All")}
                    style={[
                      styles.chip,
                      selectedSubcategory === "All" && styles.chipSelected,
                    ]}
                  >
                    <Text
                      style={
                        selectedSubcategory === "All"
                          ? styles.chipTextSelected
                          : styles.chipText
                      }
                    >
                      All
                    </Text>
                  </TouchableOpacity>
                  {getSubcategoriesForSelected().map((s) => (
                    <TouchableOpacity
                      key={s}
                      onPress={() => {
                        setSelectedSubcategory(s);
                        setSelectedSecondary("All");
                      }}
                      style={[
                        styles.chip,
                        selectedSubcategory === s && styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={
                          selectedSubcategory === s
                            ? styles.chipTextSelected
                            : styles.chipText
                        }
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {selectedSubcategory !== "All" && (
              <>
                <Text style={styles.modalLabel}>Secondary</Text>
                <View style={styles.chipsRow}>
                  <TouchableOpacity
                    onPress={() => setSelectedSecondary("All")}
                    style={[
                      styles.chip,
                      selectedSecondary === "All" && styles.chipSelected,
                    ]}
                  >
                    <Text
                      style={
                        selectedSecondary === "All"
                          ? styles.chipTextSelected
                          : styles.chipText
                      }
                    >
                      All
                    </Text>
                  </TouchableOpacity>
                  {getSecondaryForSelected().map((sec) => (
                    <TouchableOpacity
                      key={sec}
                      onPress={() => setSelectedSecondary(sec)}
                      style={[
                        styles.chip,
                        selectedSecondary === sec && styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={
                          selectedSecondary === sec
                            ? styles.chipTextSelected
                            : styles.chipText
                        }
                      >
                        {sec}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* actions moved to header for compactness */}
          </View>
        </View>
      </Modal>

      {/* Snackbar feedback */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={2000}
        style={{ backgroundColor: snackbarColor }}
      >
        {snackbarMessage}
      </Snackbar>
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
  headerActions: {
    flexDirection: "row",
  },
  viewModeButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  activeViewMode: {
    backgroundColor: "#EAF3FF",
  },
  sortContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sortLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginRight: 12,
    fontWeight: "500",
  },
  sortButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
  },
  activeSortButton: {
    backgroundColor: "#007BFF",
  },
  sortButtonText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  activeSortButtonText: {
    color: "#FFFFFF",
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    justifyContent: "space-between",
  },
  gridItem: {
    width: cardWidth,
    marginBottom: 16,
  },
  productCard: {
    marginRight: 12,
    marginBottom: 16,
  },
  card: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#F8F8F3",
  },
  imageContainer: {
    position: "relative",
    height: 140,
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#EF4444',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 2,
  },
  discountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  recommendedBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 3,
    zIndex: 2,
  },
  recommendedBadgeOffset: {
    top: 32, // Position below discount badge
  },
  recommendedBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  outOfStockBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  outOfStockText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  lowStockBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(245, 158, 11, 0.9)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  lowStockText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  inactiveOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  inactiveText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
  },
  wishlistButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    padding: 8,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    elevation: 3,
    zIndex: 2,
  },
  wishlistButtonActive: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(239,68,68,0.12)'
  },
  stockBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  stockText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  productInfo: {
    padding: 12,
  },
  brandText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  productName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
    lineHeight: 16,
  },
  categoryBadgeContainer: {
    display: 'none',
  },
  priceContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  priceWrapper: {
    flex: 1,
  },
  price: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#007BFF",
  },
  originalPrice: {
    fontSize: 12,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
    marginTop: 2,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: 'wrap',
  },
  rating: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 2,
    fontWeight: "600",
  },
  ratingCount: {
    fontSize: 10,
    color: "#9CA3AF",
    marginLeft: 2,
  },
  stockInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  stockInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  stockInfoText: {
    fontSize: 11,
    color: "#10B981",
    fontWeight: "500",
  },
  soldInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  soldInfoText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  soldText: {
    fontSize: 12,
    color: "#6B7280",
  },
  statusChip: {
    height: 24,
  },
  activeChip: {
    backgroundColor: "#D1FAE5",
  },
  inactiveChip: {
    backgroundColor: "#FEE2E2",
  },
  statusChipText: {
    fontSize: 10,
  },
  activeChipText: {
    color: "#065F46",
  },
  inactiveChipText: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  addToCartButton: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    flexDirection: "row",
    gap: 6,
  },
  removeFromCartButton: {
    width: "100%",
    backgroundColor: "#EF4444",
    borderWidth: 1,
    borderColor: "#EF4444",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    flexDirection: "row",
    gap: 6,
  },
  addToCartButtonDisabled: {
    backgroundColor: "#F9FAFB",
    borderColor: "#E5E7EB",
  },
  addToCartButtonText: {
    color: "#0B63D6",
    fontWeight: "700",
    fontSize: 13,
  },
  removeFromCartButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  addToCartButtonTextDisabled: {
    color: "#9CA3AF",
  },
  buyNowButton: {
    width: "100%",
    borderRadius: 10,
    overflow: "hidden",
  },
  buyNowGradient: {
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buyNowText: {
    color: "#fff",
    fontWeight: "700",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  actionButtonText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 4,
    fontWeight: "500",
  },
  // Enhanced styles for cart functionality
  cartBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#10B981",
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 24,
    height: 20,
  },
  cartBadgeText: {
    color: "white",
    fontSize: 10,
    fontWeight: "600",
    marginLeft: 2,
  },
  cartActionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filterButton: {
    marginLeft: 8,
  },
  filterGradient: {
    padding: 8,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
  },
  // List View Styles
  listContainer: {
    paddingHorizontal: 20,
  },
  listItem: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  listImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  listInfo: {
    flex: 1,
    justifyContent: "center",
  },
  listName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  listPrice: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#007BFF",
    marginBottom: 4,
  },
  listStats: {
    flexDirection: "row",
    gap: 12,
  },
  listStock: {
    fontSize: 12,
    color: "#6B7280",
  },
  listSold: {
    fontSize: 12,
    color: "#6B7280",
  },
  listActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  listActionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  fab: {
    position: "absolute",
    bottom: 20,
    right: 20,
    backgroundColor: "#007BFF",
  },
  /* Modal / chips */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: "90%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    marginBottom: 6,
    fontWeight: "600",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
  },
  chipSelected: {
    backgroundColor: "#3B82F6",
  },
  chipText: {
    color: "#374151",
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextSelected: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  resetButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
  },
  resetButtonText: {
    color: "#374151",
    fontWeight: "700",
  },
  applyButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: "#0B63D6",
  },
  applyButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  viewButton: {
    backgroundColor: "#EAF2FF",
  },
});

export default ProductManagement;

