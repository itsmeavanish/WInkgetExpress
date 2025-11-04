import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  FlatList,
  Animated,
  Alert,
  Share,
  StatusBar,
  SafeAreaView,
  Modal,
  ActivityIndicator,
  Platform,
} from "react-native";
import {
  Card,
  Chip,
  Surface,
  Button,
  Divider,
  Badge,
  TextInput,
  Snackbar,
} from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import { useAuth } from "../../context/AuthContext";
import { productService } from "../../services/productService";
import { reviewService } from "../../services/reviewService";
import FeaturedSection from "../../components/store/FeaturedSection";

const { width, height } = Dimensions.get("window");

const ProductDetailScreen = ({ route, navigation }) => {
  const { product } = route.params;
  const { addToCart, removeFromCart, isInCart, getCartItem } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { isAuthenticated, user } = useAuth();

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({
    average: 4.5,
    total: 156,
    distribution: {
      5: 89,
      4: 42,
      3: 15,
      2: 6,
      1: 4
    }
  });
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    title: "",
    comment: "",
    images: [],
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Snackbar feedback for cart actions
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarColor, setSnackbarColor] = useState("#10B981");

  const showSnackbar = (message, color = "#10B981") => {
    setSnackbarMessage(message);
    setSnackbarColor(color);
    setSnackbarVisible(true);
  };

  

  const productId = product._id || product.id;
  const isFavorited = isInWishlist(productId);
  // Extract vendorId - handle both object (populated) and string cases
  const vendorId = product.vendorRef
    ? (typeof product.vendorRef === 'object' ? product.vendorRef._id || product.vendorRef.id : product.vendorRef)
    : (product.vendorId || null);

  const scrollX = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  const images = product.images || [product.image].filter(Boolean);
  const isInCartItem = isInCart(product._id);
  const cartItem = getCartItem(product._id);

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const formatPrice = (price) => {
    return `₹${price?.toLocaleString() || "0"}`;
  };

  const handleAddToCart = () => {
    if (isInCartItem) {
      // If already in cart, update quantity
      const currentCartQuantity = cartItem?.quantity || 0;
      const quantityDifference = quantity - currentCartQuantity;

      if (quantityDifference > 0) {
        addToCart(product, quantityDifference);
        showSnackbar(`Added ${quantityDifference} more to cart`, "#10B981");
      } else if (quantityDifference < 0) {
        const removeQuantity = Math.abs(quantityDifference);
        for (let i = 0; i < removeQuantity; i++) {
          removeFromCart(product._id);
        }
        showSnackbar(`Removed ${removeQuantity} from cart`, "#EF4444");
      } else {
        showSnackbar(`Cart quantity already ${quantity}`, "#6B7280");
      }
    } else {
      // Add new item to cart
      addToCart(product, quantity);
      showSnackbar(`${quantity} added to cart`, "#10B981");
    }
  };

  const handleBuyNow = () => {
    // Navigate to the Order screen (OrderPage is registered as "Order" in the stack)
    navigation.navigate("Order", {
      product,
      quantity,
    });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this amazing product: ${product.title || product.name
          } - ${formatPrice(product.price)}`,
        url: product.images?.[0] || product.image,
      });
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  const handleWishlistToggle = async () => {
    try {
      if (isFavorited) {
        await removeFromWishlist(productId);
        Alert.alert("Removed", "Product removed from wishlist");
      } else {
        await addToWishlist(product);
        Alert.alert("Added", "Product added to wishlist");
      }
    } catch (error) {
      console.error("Error toggling wishlist:", error);
    }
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

  const handleSubmitReview = async () => {
    if (!reviewForm.rating || !reviewForm.comment.trim()) {
      Alert.alert("Error", "Please provide a rating and comment");
      return;
    }

    try {
      setSubmittingReview(true);
      // Require authentication to submit reviews
      if (!isAuthenticated) {
        Alert.alert("Sign in required", "Please sign in to submit a review.", [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => navigation.navigate("Login") },
        ]);
        setSubmittingReview(false);
        return;
      }

      // Validate productId before sending
      const objectIdPattern = /^[0-9a-fA-F]{24}$/;
      if (!productId || !objectIdPattern.test(String(productId))) {
        Alert.alert("Error", "Invalid product. Can't submit review for this item.");
        setSubmittingReview(false);
        return;
      }

      const reviewData = {
        productId: productId,
        rating: reviewForm.rating,
        title: reviewForm.title.trim(),
        comment: reviewForm.comment.trim(),
        images: reviewForm.images,
      };

      const response = await reviewService.createReview(reviewData);

      if (response.success) {
        Alert.alert("Success", "Your review has been submitted successfully!");
        setShowReviewModal(false);
        setReviewForm({ rating: 5, title: "", comment: "", images: [] });

        // Refresh reviews
        const reviewsResponse = await reviewService.getProductReviews(productId);
        if (reviewsResponse.success && reviewsResponse.data) {
          const transformedReviews = (reviewsResponse.data.reviews || []).map((review) => ({
            id: review._id || review.id,
            userName: review.userId?.name || "Anonymous User",
            userAvatar: review.userId?.avatar || null,
            rating: review.rating,
            title: review.title || "",
            comment: review.comment || "",
            date: review.createdAt || new Date().toISOString(),
            isVerified: review.isVerified || false,
            helpful: review.helpful || 0,
            images: review.images || [],
          }));

          setReviews(transformedReviews);

          if (reviewsResponse.data.stats) {
            setReviewStats({
              average: parseFloat(reviewsResponse.data.stats.averageRating) || 0,
              total: reviewsResponse.data.stats.totalRatings || 0,
              distribution: reviewsResponse.data.stats.distribution || {
                5: 0, 4: 0, 3: 0, 2: 0, 1: 0,
              },
            });
          }
        }
      }
    } catch (error) {
      console.error("Error submitting review:", error);
      // Friendly messages for known error shapes
      if (error.isAuthError || error.status === 401) {
        Alert.alert("Sign in required", error.message || "Please sign in to submit a review.", [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => navigation.navigate("Login") },
        ]);
      } else if (error.isClientValidation || error.status === 400) {
        Alert.alert("Invalid request", error.message || "Please check your review and try again.");
      } else if (error.status === 404) {
        Alert.alert(
          "Service unavailable", 
          "Review service is currently unavailable. Please try again later or contact support if the problem persists."
        );
      } else {
        const errorMessage = error.message || error.response?.data?.message || "Failed to submit review. Please try again.";
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleQuantityChange = (change) => {
    const newQuantity = Math.max(1, quantity + change);
    const maxStock = product.stock || product.units || 0;

    if (newQuantity <= maxStock) {
      setQuantity(newQuantity);

      // If item is already in cart, update cart quantity
      if (isInCartItem) {
        const currentCartQuantity = cartItem?.quantity || 0;
        const quantityDifference = newQuantity - currentCartQuantity;

        if (quantityDifference > 0) {
          // Add more items to cart
          addToCart(product, quantityDifference);
        } else if (quantityDifference < 0) {
          // Remove items from cart
          const removeQuantity = Math.abs(quantityDifference);
          for (let i = 0; i < removeQuantity; i++) {
            removeFromCart(product._id);
          }
        }
      }
    }
  };

  // Get available colors and sizes from product variants or generate defaults
  const availableColors = product.colors || product.variants?.map(v => v.color).filter(Boolean) || ['Black', 'White', 'Blue', 'Red'];
  const availableSizes = product.sizes || product.variants?.map(v => v.size).filter(Boolean) || ['S', 'M', 'L', 'XL', 'XXL'];

  // Set default selections
  useEffect(() => {
    if (!selectedColor && availableColors.length > 0) {
      setSelectedColor(availableColors[0]);
    }
    if (!selectedSize && availableSizes.length > 0) {
      setSelectedSize(availableSizes[0]);
    }
  }, [availableColors, availableSizes]);

  // Fetch similar and featured products
  useEffect(() => {
    const fetchStoreProducts = async () => {
      // Validate vendorId before making API call
      if (!vendorId || vendorId === 'undefined' || vendorId === 'null') {
        console.log('⚠️ No valid vendorId available, skipping product fetch');
        setSimilarProducts([]);
        setFeaturedProducts([]);
        return;
      }

      // Convert vendorId to string if it's an object
      const vendorIdString = String(vendorId).trim();
      if (!vendorIdString || vendorIdString === 'undefined' || vendorIdString === 'null') {
        console.log('⚠️ Invalid vendorId format, skipping product fetch. vendorId:', vendorId);
        setSimilarProducts([]);
        setFeaturedProducts([]);
        return;
      }

      // Validate ObjectId format (24 hex characters)
      const objectIdPattern = /^[0-9a-fA-F]{24}$/;
      if (!objectIdPattern.test(vendorIdString)) {
        console.log('⚠️ vendorId is not a valid ObjectId format:', vendorIdString);
        setSimilarProducts([]);
        setFeaturedProducts([]);
        return;
      }

      console.log('📦 Fetching products for vendorId:', vendorIdString);
      try {
        setLoadingProducts(true);
        const response = await productService.getVendorProducts(vendorIdString, {
          limit: 20,
          sortBy: 'createdAt',
          sortOrder: 'desc'
          // Note: Backend endpoint filters by isActive=true by default in getProductsByVendorRef
        });

        const allProducts = response.products || response.data?.products || [];
        const currentProductId = String(productId);

        // Filter out current product and get similar products (same category) - limit to 6 for 2x3 grid
        const similar = allProducts
          .filter(p => {
            const pId = String(p._id || p.id);
            return pId !== currentProductId &&
              (p.category === product.category || p.subcategory === product.subcategory);
          })
          .slice(0, 6);

        // Get featured products (isPromoted or isFeatured, or top rated)
        const featured = allProducts
          .filter(p => {
            const pId = String(p._id || p.id);
            return pId !== currentProductId && p.isActive !== false;
          })
          .sort((a, b) => {
            // Sort by isPromoted first, then by rating
            if (a.isPromoted && !b.isPromoted) return -1;
            if (!a.isPromoted && b.isPromoted) return 1;
            return (b.averageRating || 0) - (a.averageRating || 0);
          })
          .slice(0, 10);

        setSimilarProducts(similar);
        setFeaturedProducts(featured);
      } catch (error) {
        console.error('Error fetching store products:', error);
        // Log more details for debugging
        if (error.response) {
          console.error('Response status:', error.response.status);
          console.error('Response data:', error.response.data);
        }
        // Set empty arrays on error to prevent UI crashes
        setSimilarProducts([]);
        setFeaturedProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchStoreProducts();
  }, [vendorId, productId, product.category, product.subcategory]);

  const renderImageGallery = () => {
    if (images.length === 0) {
      return (
        <View style={styles.imageContainer}>
          <View style={styles.noImagePlaceholder}>
            <Ionicons name="image-outline" size={60} color="#9CA3AF" />
            <Text style={styles.noImageText}>No Image Available</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.imageSection}>
        {/* Main Product Image */}
        <View style={styles.mainImageContainer}>
          <Image
            source={{ uri: images[selectedImageIndex] || images[0] }}
            style={styles.mainImage}
            resizeMode="contain"
          />
        </View>

        {/* Image Thumbnails */}
        {images.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.thumbnailsContainer}
            contentContainerStyle={styles.thumbnailsContent}
          >
            {images.map((image, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => setSelectedImageIndex(index)}
                style={[
                  styles.thumbnail,
                  selectedImageIndex === index && styles.thumbnailSelected
                ]}
              >
                <Image
                  source={{ uri: image }}
                  style={styles.thumbnailImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
            {images.length > 4 && (
              <View style={styles.moreImagesIndicator}>
                <Ionicons name="chevron-forward" size={20} color="#6B7280" />
              </View>
            )}
          </ScrollView>
        )}
      </View>
    );
  };

  const renderProductInfo = () => (
    <View style={styles.productInfoSection}>
      {/* Product Title */}
      <Text style={styles.productTitle}>
        {product.title || product.name}
      </Text>

      {/* Brand */}
      {product.brand && (
        <Text style={styles.brandText}>BRAND: {product.brand}</Text>
      )}

      {/* Rating */}
      <TouchableOpacity
        style={styles.ratingSection}
        onPress={() => Alert.alert("Reviews", `${product.totalRatings || 0} reviews`)}
        activeOpacity={0.7}
      >
        <View style={styles.starsContainer}>
          {[...Array(5)].map((_, i) => {
            const rating = product.averageRating || 0;
            const starType = i < Math.floor(rating)
              ? "star"
              : i < rating
                ? "star-half"
                : "star-outline";
            return (
              <Ionicons
                key={i}
                name={starType}
                size={16}
                color={starType === "star-outline" ? "#D1D5DB" : "#F59E0B"}
              />
            );
          })}
        </View>
        <Text style={styles.reviewsLink}>
          {product.totalRatings || 0} Reviews
        </Text>
      </TouchableOpacity>

      {/* Price and Delivery */}
      <View style={styles.priceSection}>
        <Text style={styles.currentPrice}>
          {formatPrice(product.price)}
        </Text>
        {product.maxSellingPrice && product.maxSellingPrice > product.price && (
          <View style={styles.priceRow}>
            <Text style={styles.originalPrice}>
              {formatPrice(product.maxSellingPrice)}
            </Text>
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>
                {Math.round(
                  ((product.maxSellingPrice - product.price) /
                    product.maxSellingPrice) *
                  100
                )}% OFF
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Delivery Info */}
      <View style={styles.deliverySection}>
        <Ionicons name="information-circle-outline" size={14} color="#6B7280" />
        <Text style={styles.deliveryText}>
          Free standard delivery on orders over ₹500
        </Text>
      </View>
    </View>
  );

  const renderColorSelection = () => (
    <View style={styles.optionSection}>
      <View style={styles.optionHeader}>
        <Text style={styles.optionLabel}>COLOUR</Text>
        {selectedColor && (
          <Text style={styles.selectedOptionText}>{selectedColor}</Text>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.colorsContainer}
      >
        {availableColors.map((color, index) => (
          <TouchableOpacity
            key={index}
            onPress={() => setSelectedColor(color)}
            style={[
              styles.colorOption,
              selectedColor === color && styles.colorOptionSelected
            ]}
          >
            <Text style={[
              styles.colorOptionText,
              selectedColor === color && styles.colorOptionTextSelected
            ]}>
              {color}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderSizeSelection = () => (
    <View style={styles.optionSection}>
      <View style={styles.optionHeader}>
        <Text style={styles.optionLabel}>SIZE</Text>
        <TouchableOpacity
          onPress={() => setShowSizeGuideModal(true)}
        >
          <Text style={styles.sizeGuideLink}>Size Guide</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.sizeHint}>
        Customers say: Fits true to size (see reviews)
      </Text>
      <View style={styles.sizesGrid}>
        {availableSizes.map((size, index) => (
          <TouchableOpacity
            key={index}
            onPress={() => setSelectedSize(size)}
            style={[
              styles.sizeButton,
              selectedSize === size && styles.sizeButtonSelected
            ]}
          >
            <Text style={[
              styles.sizeButtonText,
              selectedSize === size && styles.sizeButtonTextSelected
            ]}>
              {size}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderDescription = () => (
    <Card style={styles.descriptionCard}>
      <Card.Content>
        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.descriptionText}>
          {showFullDescription
            ? product.description
            : product.description?.substring(0, 250) + "..."}
        </Text>
        {product.description && product.description.length > 250 && (
          <TouchableOpacity
            onPress={() => setShowFullDescription(!showFullDescription)}
            style={styles.readMoreButton}
          >
            <Text style={styles.readMoreText}>
              {showFullDescription ? "Read Less" : "Read More"}
            </Text>
            <Ionicons
              name={showFullDescription ? "chevron-up" : "chevron-down"}
              size={16}
              color="#2563EB"
            />
          </TouchableOpacity>
        )}
      </Card.Content>
    </Card>
  );

  const renderSpecifications = () => {
    if (!product.specifications) return null;

    const specs =
      typeof product.specifications === "object"
        ? Object.entries(product.specifications)
        : [];

    if (specs.length === 0) return null;

    return (
      <Card style={styles.specificationsCard}>
        <Card.Content>
          <Text style={styles.sectionTitle}>Specifications</Text>
          {specs.map(([key, value], index) => (
            <View key={index} style={styles.specRow}>
              <Text style={styles.specKey}>{key}:</Text>
              <Text style={styles.specValue}>{String(value)}</Text>
            </View>
          ))}
        </Card.Content>
      </Card>
    );
  };

  const renderQuantitySelector = () => (
    <Card style={styles.modernQuantityCard}>
      <Card.Content>
        <View style={styles.quantityHeader}>
          <Text style={styles.modernSectionTitle}>Quantity</Text>
        </View>

        <View style={styles.modernQuantityContainer}>
          <TouchableOpacity
            style={[
              styles.modernQuantityButton,
              quantity <= 1 && styles.disabledButton,
            ]}
            onPress={() => handleQuantityChange(-1)}
            disabled={quantity <= 1}
          >
            <Ionicons
              name="remove"
              size={20}
              color={quantity <= 1 ? "#9CA3AF" : "#2563EB"}
            />
          </TouchableOpacity>

          <View style={styles.quantityDisplay}>
            <Text style={styles.modernQuantityText}>{quantity}</Text>
            {isInCartItem && cartItem && (
              <Text style={styles.cartQuantityText}>
                ({cartItem.quantity} in cart)
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.modernQuantityButton,
              quantity >= (product.stock || product.units || 0) &&
              styles.disabledButton,
            ]}
            onPress={() => handleQuantityChange(1)}
            disabled={quantity >= (product.stock || product.units || 0)}
          >
            <Ionicons
              name="add"
              size={20}
              color={
                quantity >= (product.stock || product.units || 0)
                  ? "#9CA3AF"
                  : "#2563EB"
              }
            />
          </TouchableOpacity>
        </View>

        {quantity > 1 && (
          <View style={styles.totalPriceContainer}>
            <Text style={styles.totalPriceLabel}>Total:</Text>
            <Text style={styles.totalPriceValue}>
              {formatPrice(product.price * quantity)}
            </Text>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  const renderActionButtons = () => (
    <View style={styles.actionButtonsRow}>
      {isInCartItem ? (
        <TouchableOpacity
          onPress={() => removeFromCart(product._id)}
          style={styles.removeFromCartButton}
        >
          <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
          <Text style={styles.removeFromCartButtonText}>Remove from Cart</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={handleAddToCart}
          style={styles.addToCartButton}
        >
          <Ionicons name="cart-outline" size={20} color="#FFFFFF" />
          <Text style={styles.addToCartButtonText}>Add to Cart</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={styles.buyNowButton}
        onPress={handleBuyNow}
      >
        <Text style={styles.buyNowText}>Buy Now</Text>
      </TouchableOpacity>
    </View>
  );

  const handleProductPress = (productItem) => {
    navigation.push("ProductDetail", { product: productItem });
  };

  const renderProductCard = ({ item: productItem }) => {
    const itemProductId = productItem._id || productItem.id;
    const isInWishlistItem = isInWishlist(itemProductId);

    return (
      <TouchableOpacity
        style={styles.productCardContainer}
        onPress={() => handleProductPress(productItem)}
        activeOpacity={0.8}
      >
        <Card style={styles.productCard} elevation={0}>
          <View style={styles.productImageWrapper}>
            <Image
              source={{
                uri: productItem.image || productItem.images?.[0] || 'https://via.placeholder.com/200'
              }}
              style={styles.productCardImage}
              resizeMode="cover"
            />
            {productItem.isPromoted && (
              <View style={styles.promotedBadge}>
                <Ionicons name="star" size={10} color="#FFFFFF" />
                <Text style={styles.promotedBadgeText}>Featured</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.productWishlistButton}
              onPress={(e) => {
                e.stopPropagation();
                if (isInWishlistItem) {
                  removeFromWishlist(itemProductId);
                } else {
                  addToWishlist(productItem);
                }
              }}
            >
              <Ionicons
                name={isInWishlistItem ? "heart" : "heart-outline"}
                size={16}
                color={isInWishlistItem ? "#EF4444" : "#FFFFFF"}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.productCardInfo}>
            <Text style={styles.productCardName} numberOfLines={2}>
              {productItem.title || productItem.name}
            </Text>
            <Text style={styles.productCardPrice}>
              {formatPrice(productItem.price)}
            </Text>
            <View style={styles.productCardRating}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.productCardRatingText}>
                {productItem.averageRating?.toFixed(1) || "0.0"}
              </Text>
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  const renderSimilarProducts = () => {
    if (similarProducts.length === 0 && !loadingProducts) return null;

    return (
      <View style={styles.similarProductsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeaderTitle}>Similar Products</Text>
          <TouchableOpacity
            onPress={() => {
              if (vendorId) {
                navigation.navigate("VendorStore", { vendorId });
              }
            }}
          >
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>
        {loadingProducts ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : (
          <View style={styles.similarProductsGrid}>
            <FlatList
              data={similarProducts}
              numColumns={2}
              scrollEnabled={false}
              keyExtractor={(item, index) => `similar-${item._id || item.id || index}`}
              renderItem={renderProductCard}
              columnWrapperStyle={styles.gridRow}
              contentContainerStyle={styles.gridContent}
            />
          </View>
        )}
      </View>
    );
  };

  // Fetch reviews from API
  useEffect(() => {
    const fetchReviews = async () => {
      try {
        // Validate productId before requesting reviews
        const objectIdPattern = /^[0-9a-fA-F]{24}$/;
        if (!productId || !objectIdPattern.test(String(productId))) {
          console.log('⚠️ Skipping review fetch: invalid or missing productId', productId);
          setReviews([]);
          setReviewStats((prev) => ({ ...prev, total: 0, average: 0 }));
          return;
        }

        const response = await reviewService.getProductReviews(productId);
        if (response && response.success && response.data) {
          // Transform reviews to match the expected format
          const transformedReviews = (response.data.reviews || []).map((review) => ({
            id: review._id || review.id,
            userName: review.userId?.name || "Anonymous User",
            userAvatar: review.userId?.avatar || null,
            rating: review.rating,
            title: review.title || "",
            comment: review.comment || "",
            date: review.createdAt || new Date().toISOString(),
            isVerified: review.isVerified || false,
            helpful: review.helpful || 0,
            images: review.images || [],
          }));

          setReviews(transformedReviews);

          // Update review stats
          if (response.data.stats) {
            setReviewStats({
              average: parseFloat(response.data.stats.averageRating) || 0,
              total: response.data.stats.totalRatings || 0,
              distribution: response.data.stats.distribution || {
                5: 0, 4: 0, 3: 0, 2: 0, 1: 0,
              },
            });
          }
        }
      } catch (error) {
        console.error("Error fetching reviews:", error);
        // Fallback to dummy reviews if API fails
        const dummyReviews = [
          {
            id: '1',
            userName: 'Rajesh Kumar',
            userAvatar: null,
            rating: 5,
            title: 'Excellent Product!',
            comment: 'This product exceeded my expectations. Quality is top-notch and delivery was fast. Highly recommended!',
            date: '2024-01-15',
            isVerified: true,
            helpful: 24,
            images: []
          },
          {
            id: '2',
            userName: 'Priya Sharma',
            userAvatar: null,
            rating: 4,
            title: 'Good value for money',
            comment: 'Good quality product. The only minor issue is the packaging could be better. Overall satisfied with the purchase.',
            date: '2024-01-12',
            isVerified: true,
            helpful: 18,
            images: []
          },
          {
            id: '3',
            userName: 'Amit Patel',
            userAvatar: null,
            rating: 5,
            title: 'Perfect!',
            comment: 'Exactly as described. Fast shipping and great customer service. Will definitely buy again.',
            date: '2024-01-10',
            isVerified: true,
            helpful: 31,
            images: []
          },
          {
            id: '4',
            userName: 'Sneha Reddy',
            userAvatar: null,
            rating: 3,
            title: 'Average quality',
            comment: 'The product is okay but not exceptional. It works but I expected better quality for the price.',
            date: '2024-01-08',
            isVerified: false,
            helpful: 5,
            images: []
          },
          {
            id: '5',
            userName: 'Vikram Singh',
            userAvatar: null,
            rating: 4,
            title: 'Great purchase',
            comment: 'Very happy with the product. Good build quality and looks premium. Delivery was on time.',
            date: '2024-01-05',
            isVerified: true,
            helpful: 12,
            images: []
          },
          {
            id: '6',
            userName: 'Anjali Mehta',
            userAvatar: null,
            rating: 5,
            title: 'Love it!',
            comment: 'Amazing product! I use it every day and it works perfectly. The best purchase I\'ve made this year.',
            date: '2024-01-03',
            isVerified: true,
            helpful: 45,
            images: []
          },
          {
            id: '7',
            userName: 'Rohit Verma',
            userAvatar: null,
            rating: 2,
            title: 'Not satisfied',
            comment: 'Product arrived damaged. Had to return it. Customer service was helpful though.',
            date: '2024-01-01',
            isVerified: true,
            helpful: 3,
            images: []
          },
          {
            id: '8',
            userName: 'Neha Joshi',
            userAvatar: null,
            rating: 4,
            title: 'Good product',
            comment: 'Satisfied with the purchase. Good quality and reasonable price. Would recommend to others.',
            date: '2023-12-28',
            isVerified: true,
            helpful: 9,
            images: []
          }
        ];
        setReviews(dummyReviews);
      }
    };

    fetchReviews();
  }, [productId]);

  const renderReviewsSection = () => {
    const totalReviews = reviewStats.total;
    const averageRating = reviewStats.average;
    const distribution = reviewStats.distribution;

    // Calculate percentages for each star rating
    const getPercentage = (count) => {
      return totalReviews > 0 ? (count / totalReviews) * 100 : 0;
    };

    const formatDate = (dateString) => {
      const date = new Date(dateString);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
    };

    const renderStars = (rating) => {
      return (
        <View style={styles.starsRow}>
          {[...Array(5)].map((_, i) => {
            const starType = i < Math.floor(rating)
              ? "star"
              : i < rating
                ? "star-half"
                : "star-outline";
            return (
              <Ionicons
                key={i}
                name={starType}
                size={14}
                color={starType === "star-outline" ? "#D1D5DB" : "#F59E0B"}
              />
            );
          })}
        </View>
      );
    };

    return (
      <View style={styles.reviewsSection}>
        <Card style={styles.reviewsCard} elevation={0}>
          <Card.Content>
            {/* Reviews Header */}
            <View style={styles.reviewsHeader}>
              <Text style={styles.reviewsSectionTitle}>Customer Reviews</Text>
              <TouchableOpacity
                onPress={() => {
                  if (!isAuthenticated) {
                    Alert.alert(
                      "Login Required",
                      "Please login to write a review",
                      [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Login",
                          onPress: () => navigation.navigate("Login"),
                        },
                      ]
                    );
                  } else {
                    setShowReviewModal(true);
                  }
                }}
              >
                <Text style={styles.writeReviewButton}>Write Review</Text>
              </TouchableOpacity>
            </View>

            {/* Overall Rating Summary */}
            <View style={styles.ratingSummary}>
              <View style={styles.ratingSummaryLeft}>
                <Text style={styles.averageRatingText}>{averageRating.toFixed(1)}</Text>
                {renderStars(averageRating)}
                <Text style={styles.totalReviewsText}>{totalReviews} reviews</Text>
              </View>
              <View style={styles.ratingSummaryRight}>
                <Text style={styles.recommendationText}>85% recommend this product</Text>
              </View>
            </View>

            {/* Star Distribution Graph */}
            <View style={styles.starDistribution}>
              <Text style={styles.distributionTitle}>Rating Breakdown</Text>
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] || 0;
                const percentage = getPercentage(count);
                return (
                  <View key={star} style={styles.starDistributionRow}>
                    <TouchableOpacity style={styles.starLabel}>
                      <Text style={styles.starLabelText}>{star} star</Text>
                      <Ionicons name="star" size={12} color="#F59E0B" />
                    </TouchableOpacity>
                    <View style={styles.progressBarContainer}>
                      <View style={styles.progressBarBackground}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${percentage}%` }
                          ]}
                        />
                      </View>
                    </View>
                    <Text style={styles.starCountText}>{count}</Text>
                  </View>
                );
              })}
            </View>

            {/* Filter and Sort Options */}
            <View style={styles.reviewFilters}>
              <TouchableOpacity
                style={styles.filterButton}
                onPress={() => Alert.alert("Filter", "Filter reviews by rating")}
              >
                <Text style={styles.filterButtonText}>All Stars</Text>
                <Ionicons name="chevron-down" size={16} color="#6B7280" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.filterButton}
                onPress={() => Alert.alert("Sort", "Sort reviews")}
              >
                <Text style={styles.filterButtonText}>Most Recent</Text>
                <Ionicons name="chevron-down" size={16} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </Card.Content>
        </Card>

        {/* Individual Reviews List */}
        <View style={styles.reviewsList}>
          {reviews.map((review) => (
            <Card key={review.id} style={styles.reviewCard} elevation={0}>
              <Card.Content style={styles.reviewCardContent}>
                {/* Review Header */}
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewUserInfo}>
                    <View style={styles.userAvatarContainer}>
                      {review.userAvatar ? (
                        <Image source={{ uri: review.userAvatar }} style={styles.userAvatar} />
                      ) : (
                        <View style={styles.userAvatarPlaceholder}>
                          <Text style={styles.userAvatarText}>
                            {review.userName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.userInfoText}>
                      <View style={styles.userNameRow}>
                        <Text style={styles.reviewUserName}>{review.userName}</Text>
                        {review.isVerified && (
                          <View style={styles.verifiedBadge}>
                            <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                            <Text style={styles.verifiedText}>Verified Purchase</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.reviewDate}>{formatDate(review.date)}</Text>
                    </View>
                  </View>
                  <View style={styles.reviewRatingContainer}>
                    {renderStars(review.rating)}
                  </View>
                </View>

                {/* Review Title */}
                {review.title && (
                  <Text style={styles.reviewTitle}>{review.title}</Text>
                )}

                {/* Review Comment */}
                <Text style={styles.reviewComment}>{review.comment}</Text>

                {/* Review Actions */}
                <View style={styles.reviewActions}>
                  <TouchableOpacity
                    style={styles.helpfulButton}
                    onPress={() => Alert.alert("Helpful", `Marked as helpful (${review.helpful + 1})`)}
                  >
                    <Text style={styles.helpfulText}>
                      Helpful ({review.helpful})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.reportButton}
                    onPress={() => Alert.alert("Report", "Report this review")}
                  >
                    <Text style={styles.reportText}>Report</Text>
                  </TouchableOpacity>
                </View>

                {/* Vendor Response (if exists) */}
                {review.response && (
                  <View style={styles.vendorResponse}>
                    <View style={styles.vendorResponseHeader}>
                      <Ionicons name="storefront" size={16} color="#2563EB" />
                      <Text style={styles.vendorResponseLabel}>Vendor Response</Text>
                    </View>
                    <Text style={styles.vendorResponseText}>{review.response}</Text>
                  </View>
                )}
              </Card.Content>
            </Card>
          ))}
        </View>
      </View>
    );
  };

  const renderSizeGuideModal = () => {
    // Dummy size guide data - can be customized based on product type
    const sizeGuideData = [
      { size: 'XS', chest: '86-90', waist: '70-74', length: '68', shoulders: '42' },
      { size: 'S', chest: '91-95', waist: '75-79', length: '69', shoulders: '44' },
      { size: 'M', chest: '96-100', waist: '80-84', length: '70', shoulders: '46' },
      { size: 'L', chest: '101-105', waist: '85-89', length: '71', shoulders: '48' },
      { size: 'XL', chest: '106-110', waist: '90-94', length: '72', shoulders: '50' },
      { size: 'XXL', chest: '111-115', waist: '95-99', length: '73', shoulders: '52' },
    ];

    return (
      <Modal
        visible={showSizeGuideModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSizeGuideModal(false)}
      >
        <View style={styles.sizeGuideModalOverlay}>
          <SafeAreaView style={styles.sizeGuideModalContent}>
            <View style={styles.sizeGuideModalHeader}>
              <Text style={styles.sizeGuideModalTitle}>Size Guide</Text>
              <TouchableOpacity
                onPress={() => setShowSizeGuideModal(false)}
                style={styles.sizeGuideModalCloseButton}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.sizeGuideModalScroll}
              contentContainerStyle={styles.sizeGuideModalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Instructions */}
              <View style={styles.sizeGuideInstructions}>
                <Text style={styles.sizeGuideInstructionsTitle}>How to Measure</Text>
                <Text style={styles.sizeGuideInstructionsText}>
                  Measure your body with a soft measuring tape. All measurements are in centimeters (cm).
                </Text>
              </View>

              {/* Size Guide Table */}
              <View style={styles.sizeGuideTableContainer}>
                <View style={styles.sizeGuideTableHeader}>
                  <Text style={styles.sizeGuideTableHeaderText}>Size</Text>
                  <Text style={styles.sizeGuideTableHeaderText}>Chest (cm)</Text>
                  <Text style={styles.sizeGuideTableHeaderText}>Waist (cm)</Text>
                  <Text style={styles.sizeGuideTableHeaderText}>Length (cm)</Text>
                  <Text style={styles.sizeGuideTableHeaderText}>Shoulders (cm)</Text>
                </View>
                {sizeGuideData.map((row, index) => (
                  <View
                    key={index}
                    style={[
                      styles.sizeGuideTableRow,
                      index % 2 === 0 && styles.sizeGuideTableRowEven
                    ]}
                  >
                    <Text style={[styles.sizeGuideTableCell, styles.sizeGuideTableCellSize]}>
                      {row.size}
                    </Text>
                    <Text style={styles.sizeGuideTableCell}>{row.chest}</Text>
                    <Text style={styles.sizeGuideTableCell}>{row.waist}</Text>
                    <Text style={styles.sizeGuideTableCell}>{row.length}</Text>
                    <Text style={styles.sizeGuideTableCell}>{row.shoulders}</Text>
                  </View>
                ))}
              </View>

              {/* Additional Tips */}
              <View style={styles.sizeGuideTips}>
                <Text style={styles.sizeGuideTipsTitle}>💡 Tips</Text>
                <Text style={styles.sizeGuideTipsText}>
                  • If you're between sizes, we recommend choosing the larger size
                </Text>
                <Text style={styles.sizeGuideTipsText}>
                  • This size guide is for reference only. Actual fit may vary
                </Text>
                <Text style={styles.sizeGuideTipsText}>
                  • For personalized size recommendations, contact our support team
                </Text>
              </View>

              {/* Close Button */}
              <TouchableOpacity
                style={styles.sizeGuideCloseButton}
                onPress={() => setShowSizeGuideModal(false)}
              >
                <Text style={styles.sizeGuideCloseButtonText}>Got it</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    );
  };

  const renderReviewModal = () => {
    return (
      <Modal
        visible={showReviewModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowReviewModal(false)}
      >
        <View style={styles.reviewModalOverlay}>
          <View style={styles.reviewModalContent}>
            <View style={styles.reviewModalHeader}>
              <Text style={styles.reviewModalTitle}>Write a Review</Text>
              <TouchableOpacity
                onPress={() => setShowReviewModal(false)}
                style={styles.reviewModalCloseButton}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.reviewModalScroll} showsVerticalScrollIndicator={false}>
              {/* Rating Selection */}
              <View style={styles.reviewModalSection}>
                <Text style={styles.reviewModalLabel}>Rating *</Text>
                <View style={styles.starRatingContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setReviewForm({ ...reviewForm, rating: star })}
                      style={styles.starButton}
                    >
                      <Ionicons
                        name={star <= reviewForm.rating ? "star" : "star-outline"}
                        size={36}
                        color={star <= reviewForm.rating ? "#F59E0B" : "#D1D5DB"}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Review Title */}
              <View style={styles.reviewModalSection}>
                <Text style={styles.reviewModalLabel}>Title (Optional)</Text>
                <TextInput
                  mode="outlined"
                  placeholder="Give your review a title"
                  value={reviewForm.title}
                  onChangeText={(text) => setReviewForm({ ...reviewForm, title: text })}
                  style={styles.reviewInput}
                  maxLength={100}
                />
              </View>

              {/* Review Comment */}
              <View style={styles.reviewModalSection}>
                <Text style={styles.reviewModalLabel}>Your Review *</Text>
                <TextInput
                  mode="outlined"
                  placeholder="Share your experience with this product..."
                  value={reviewForm.comment}
                  onChangeText={(text) => setReviewForm({ ...reviewForm, comment: text })}
                  style={styles.reviewTextArea}
                  multiline
                  numberOfLines={6}
                  maxLength={1000}
                />
                <Text style={styles.characterCount}>
                  {reviewForm.comment.length}/1000 characters
                </Text>
              </View>

              {/* Submit Button */}
              <View style={styles.reviewModalActions}>
                <TouchableOpacity
                  style={[styles.cancelReviewButton, submittingReview && styles.disabledButton]}
                  onPress={() => setShowReviewModal(false)}
                  disabled={submittingReview}
                >
                  <Text style={styles.cancelReviewButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.submitReviewButton,
                    submittingReview && styles.disabledButton,
                  ]}
                  onPress={handleSubmitReview}
                  disabled={submittingReview}
                >
                  {submittingReview ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitReviewButtonText}>Submit Review</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  const renderFeaturedProducts = () => {
    // Format featured products to match FeaturedSection component expectations
    const formattedFeaturedProducts = featuredProducts.map((product) => {
      // Preserve original product data
      const originalProduct = { ...product };
      return {
        ...originalProduct,
        // Ensure FeaturedSection component gets the properties it expects
        id: product._id || product.id || originalProduct.id,
        name: product.title || product.name || originalProduct.name,
        price: product.price || originalProduct.price || 0,
        image: product.image || product.images?.[0] || originalProduct.image || 'https://via.placeholder.com/200',
        rating: product.averageRating || product.rating || originalProduct.rating || 0,
        sold: product.sold || product.totalSold || originalProduct.sold || 0,
        isPromoted: product.isPromoted || product.isFeatured || originalProduct.isPromoted || false,
      };
    });

    return (
      <View style={styles.featuredProductsSection}>
        <FeaturedSection
          featuredProducts={formattedFeaturedProducts}
          onPromoteProduct={handlePromoteProduct}
          onViewPromotions={handleViewPromotions}
          onProductPress={(product) => {
            navigation.push("ProductDetail", { product });
          }}
          navigation={navigation}
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header (scrollable) */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Product Details</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={handleWishlistToggle}
            >
              <Ionicons
                name={isFavorited ? "heart" : "heart-outline"}
                size={24}
                color={isFavorited ? "#EF4444" : "#1F2937"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => navigation.navigate("Cart")}
            >
              <View style={styles.cartBadgeContainer}>
                <Ionicons name="bag-outline" size={24} color="#1F2937" />
                {isInCartItem && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{cartItem?.quantity || 0}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Breadcrumbs (scrollable) */}
        <View style={styles.breadcrumbs}>
          <TouchableOpacity onPress={() => navigation.navigate("Home")}>
            <Ionicons name="home-outline" size={14} color="#6B7280" />
          </TouchableOpacity>
          <Text style={styles.breadcrumbSeparator}> › </Text>
          <Text style={styles.breadcrumbText}>{product.category || "Category"}</Text>
          {product.subcategory && (
            <>
              <Text style={styles.breadcrumbSeparator}> › </Text>
              <Text style={styles.breadcrumbText}>{product.subcategory}</Text>
            </>
          )}
        </View>
        {renderImageGallery()}
        {renderProductInfo()}
        {renderColorSelection()}
        {renderSizeSelection()}
        {renderDescription()}
        {renderSpecifications()}
        {renderQuantitySelector()}
        {renderFeaturedProducts()}
        {renderSimilarProducts()}
        {renderReviewsSection()}
      </ScrollView>

      {/* Fixed Action Buttons */}
      <View style={styles.fixedActions}>
        {renderActionButtons()}
      </View>

      {/* Snackbar feedback */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={2000}
        style={{ backgroundColor: snackbarColor }}
      >
        {snackbarMessage}
      </Snackbar>

      {/* Review Modal */}
      {renderReviewModal()}

      {/* Size Guide Modal */}
      {renderSizeGuideModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  // Header
  header: {
    marginTop: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerButton: {
    padding: 8,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cartBadgeContainer: {
    position: "relative",
  },
  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  // Breadcrumbs
  breadcrumbs: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#F9FAFB",
  },
  breadcrumbSeparator: {
    fontSize: 14,
    color: "#6B7280",
    marginHorizontal: 4,
  },
  breadcrumbText: {
    fontSize: 14,
    color: "#6B7280",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 140,
  },
  // Image Section
  imageSection: {
    backgroundColor: "#FFFFFF",
    paddingBottom: 16,
  },
  imageContainer: {
    width: width,
    height: width * 1.2,
    backgroundColor: "#F9FAFB",
    justifyContent: "center",
    alignItems: "center",
  },
  mainImageContainer: {
    width: width,
    height: width * 1.2,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  mainImage: {
    width: width,
    height: width * 1.2,
  },
  noImagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  noImageText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
  },
  thumbnailsContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  thumbnailsContent: {
    flexDirection: "row",
    gap: 8,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "transparent",
    overflow: "hidden",
  },
  thumbnailSelected: {
    borderColor: "#1F2937",
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },
  moreImagesIndicator: {
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
  },
  modernImageCounter: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  modernImageCounterText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  modernImageActions: {
    position: "absolute",
    top: 16,
    right: 16,
    flexDirection: "row",
  },
  modernActionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  // Product Info Section
  productInfoSection: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  productTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
    lineHeight: 32,
  },
  brandText: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 12,
    fontWeight: "500",
  },
  ratingSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  starsContainer: {
    flexDirection: "row",
    marginRight: 8,
  },
  reviewsLink: {
    fontSize: 14,
    color: "#2563EB",
    textDecorationLine: "underline",
  },
  priceSection: {
    marginBottom: 16,
  },
  currentPrice: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  originalPrice: {
    fontSize: 18,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  discountBadge: {
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  discountText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
  },
  deliverySection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  deliveryText: {
    fontSize: 14,
    color: "#6B7280",
  },
  modernStockContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 8,
  },
  modernStockItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  stockIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 6,
  },
  modernStockText: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "500",
  },
  soldIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F0FDF4",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 6,
  },
  modernSoldText: {
    fontSize: 13,
    color: "#059669",
    fontWeight: "500",
  },
  modernCategoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  modernCategoryChip: {
    backgroundColor: "#F1F5F9",
    borderColor: "#E2E8F0",
    borderWidth: 1,
  },
  modernCategoryChipText: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "500",
  },
  modernSubcategoryChip: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
    borderWidth: 1,
  },
  modernSubcategoryChipText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "400",
  },
  modernBrandChip: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
    borderWidth: 1,
  },
  modernBrandChipText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "500",
  },
  imageGalleryContainer: {
    position: "relative",
    height: height * 0.4,
    backgroundColor: "white",
  },
  imageContainer: {
    height: height * 0.4,
    backgroundColor: "#F3F4F6",
  },
  productImage: {
    width: width,
    height: height * 0.4,
  },
  noImagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  noImageText: {
    marginTop: 12,
    fontSize: 16,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  imageIndicators: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  imageCounter: {
    position: "absolute",
    top: 20,
    right: 20,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  imageCounterText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  imageActions: {
    position: "absolute",
    top: 20,
    left: 20,
    flexDirection: "row",
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  productInfo: {
    backgroundColor: "white",
    padding: 20,
    marginBottom: 12,
  },
  productHeader: {
    marginBottom: 16,
  },
  titleContainer: {
    flex: 1,
  },
  productTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1F2937",
    lineHeight: 32,
    marginBottom: 8,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratingText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 4,
  },
  ratingCount: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  currentPrice: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#10B981",
  },
  priceDetails: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 16,
  },
  originalPrice: {
    fontSize: 18,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
    marginRight: 8,
  },
  discountText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#EF4444",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stockContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  stockItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  stockText: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 6,
    fontWeight: "500",
  },
  soldText: {
    fontSize: 14,
    color: "#059669",
    fontWeight: "600",
    marginLeft: 6,
  },
  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    backgroundColor: "#F3F4F6",
    borderColor: "#E5E7EB",
  },
  categoryChipText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  subcategoryChip: {
    backgroundColor: "#E5E7EB",
    borderColor: "#D1D5DB",
  },
  subcategoryChipText: {
    fontSize: 12,
    color: "#374151",
    fontWeight: "500",
  },
  brandChip: {
    backgroundColor: "#ECFDF5",
    borderColor: "#10B981",
  },
  brandChipText: {
    fontSize: 12,
    color: "#10B981",
    fontWeight: "600",
  },
  descriptionCard: {
    marginTop: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    borderRadius: 12,
  },
  specificationsCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    borderRadius: 12,
  },
  quantityCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  readMoreButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  readMoreText: {
    fontSize: 13,
    color: "#2563EB",
    fontWeight: "500",
    marginRight: 4,
  },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  specKey: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "400",
    flex: 1,
  },
  specValue: {
    fontSize: 13,
    color: "#374151",
    fontWeight: "500",
    flex: 1,
    textAlign: "right",
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  quantityText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1F2937",
    marginHorizontal: 20,
    minWidth: 30,
    textAlign: "center",
  },
  // Color and Size Selection
  optionSection: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  optionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    letterSpacing: 0.5,
  },
  selectedOptionText: {
    fontSize: 14,
    color: "#1F2937",
  },
  colorsContainer: {
    marginTop: 8,
  },
  colorOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginRight: 8,
    backgroundColor: "#FFFFFF",
  },
  colorOptionSelected: {
    borderColor: "#1F2937",
    backgroundColor: "#F9FAFB",
  },
  colorOptionText: {
    fontSize: 14,
    color: "#6B7280",
  },
  colorOptionTextSelected: {
    color: "#1F2937",
    fontWeight: "600",
  },
  sizeHint: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 12,
    lineHeight: 18,
  },
  sizeGuideLink: {
    fontSize: 14,
    color: "#2563EB",
    textDecorationLine: "underline",
  },
  sizesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  sizeButton: {
    minWidth: 50,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  sizeButtonSelected: {
    borderColor: "#1F2937",
    backgroundColor: "#F9FAFB",
  },
  sizeButtonText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  sizeButtonTextSelected: {
    fontWeight: "600",
  },
  fixedActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  findInStoreButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  findInStoreText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  wishlistButtonFixed: {
    padding: 8,
  },
  actionContainer: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  actionButtonsRow: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  addToCartButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1F2937",
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  addToCartButtonActive: {
    backgroundColor: "#059669",
  },
  addToCartButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  removeFromCartButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: "#EF4444",
  },
  removeFromCartButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  buyNowButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  buyNowText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  // Similar & Featured Products Sections
  similarProductsSection: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 24,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  featuredProductsSection: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 24,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingBottom: 32,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionHeaderTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
  },
  viewAllText: {
    fontSize: 14,
    color: "#2563EB",
    fontWeight: "500",
  },
  productsScrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  // Grid layout styles for similar products
  similarProductsGrid: {
    paddingHorizontal: 16,
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  gridContent: {
    paddingBottom: 8,
  },
  productCardContainer: {
    width: (width - 48) / 2, // 2 columns: (screen width - 32px padding - 16px gap) / 2
    marginBottom: 0,
  },
  productCard: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8F8F3",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  productImageWrapper: {
    position: "relative",
    height: 140,
    backgroundColor: "#FFFFFF",
  },
  productCardImage: {
    width: "100%",
    height: "100%",
  },
  promotedBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F59E0B",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  promotedBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  productWishlistButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  productCardInfo: {
    padding: 12,
  },
  productCardName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 6,
    minHeight: 36,
  },
  productCardPrice: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 6,
  },
  productCardRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  productCardRatingText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  loadingContainer: {
    padding: 20,
    alignItems: "center",
  },
  loadingText: {
    fontSize: 14,
    color: "#6B7280",
  },
  // Modern Action Buttons
  modernActionButtonsContainer: {
    flexDirection: "row",
    gap: 12,
  },
  modernAddToCartButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  modernAddToCartButtonActive: {
    backgroundColor: "#0F766E",
  },
  modernAddToCartText: {
    fontSize: 14,
    fontWeight: "600",
    color: "white",
    marginLeft: 6,
  },
  modernCartBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#EF4444",
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "white",
  },
  modernCartBadgeText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
  },
  modernBuyNowButton: {
    width: 120,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D9F99D",
    paddingVertical: 14,
    borderRadius: 12,
    marginLeft: 12,
    shadowColor: "#84CC16",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  modernBuyNowText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginLeft: 8,
  },
  buyNowGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 10,
    flex: 1,
  },
  // Enhanced Quantity Selector Styles
  modernQuantityCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    borderRadius: 12,
  },
  quantityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modernSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  stockInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stockInfoText: {
    fontSize: 11,
    color: "#475569",
    fontWeight: "500",
    marginLeft: 3,
  },
  modernQuantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  modernQuantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2563EB",
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  disabledButton: {
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },
  quantityDisplay: {
    alignItems: "center",
    marginHorizontal: 20,
    minWidth: 50,
  },
  modernQuantityText: {
    fontSize: 20,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  cartQuantityText: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "400",
  },
  totalPriceContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  totalPriceLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
  totalPriceValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2563EB",
  },
  // Reviews Section Styles
  reviewsSection: {
    backgroundColor: "#FFFFFF",
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  reviewsCard: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  reviewsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  reviewsSectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
  },
  writeReviewButton: {
    fontSize: 14,
    color: "#2563EB",
    fontWeight: "600",
  },
  ratingSummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 20,
  },
  ratingSummaryLeft: {
    alignItems: "center",
    flex: 1,
  },
  averageRatingText: {
    fontSize: 48,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
  },
  starsRow: {
    flexDirection: "row",
    gap: 2,
    marginBottom: 8,
  },
  totalReviewsText: {
    fontSize: 14,
    color: "#6B7280",
  },
  ratingSummaryRight: {
    flex: 1,
    paddingLeft: 20,
    justifyContent: "center",
  },
  recommendationText: {
    fontSize: 14,
    color: "#059669",
    fontWeight: "500",
  },
  starDistribution: {
    marginBottom: 20,
  },
  distributionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  starDistributionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  starLabel: {
    flexDirection: "row",
    alignItems: "center",
    width: 70,
    gap: 4,
  },
  starLabelText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },
  progressBarContainer: {
    flex: 1,
    height: 8,
    marginHorizontal: 8,
  },
  progressBarBackground: {
    flex: 1,
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#F59E0B",
    borderRadius: 4,
  },
  starCountText: {
    fontSize: 12,
    color: "#6B7280",
    width: 30,
    textAlign: "right",
  },
  reviewFilters: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 6,
  },
  filterButtonText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  reviewsList: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  reviewCard: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  reviewCardContent: {
    padding: 16,
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  reviewUserInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    flex: 1,
  },
  userAvatarContainer: {
    marginRight: 12,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  userAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
  },
  userAvatarText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  userInfoText: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 4,
    gap: 8,
  },
  reviewUserName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  verifiedText: {
    fontSize: 12,
    color: "#10B981",
    fontWeight: "500",
  },
  reviewDate: {
    fontSize: 12,
    color: "#6B7280",
  },
  reviewRatingContainer: {
    marginLeft: 8,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  reviewComment: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
    marginBottom: 12,
  },
  reviewActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  helpfulButton: {
    paddingVertical: 4,
  },
  helpfulText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  reportButton: {
    paddingVertical: 4,
  },
  reportText: {
    fontSize: 13,
    color: "#EF4444",
    fontWeight: "500",
  },
  vendorResponse: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "#F0F9FF",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#2563EB",
  },
  vendorResponseHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 6,
  },
  vendorResponseLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2563EB",
  },
  vendorResponseText: {
    fontSize: 14,
    color: "#1F2937",
    lineHeight: 20,
  },
  // Review Modal Styles
  reviewModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  reviewModalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    paddingBottom: 20,
  },
  reviewModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  reviewModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  reviewModalCloseButton: {
    padding: 4,
  },
  reviewModalScroll: {
    padding: 20,
  },
  reviewModalSection: {
    marginBottom: 24,
  },
  reviewModalLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  starRatingContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  starButton: {
    padding: 4,
  },
  reviewInput: {
    backgroundColor: "#FFFFFF",
  },
  reviewTextArea: {
    backgroundColor: "#FFFFFF",
    minHeight: 120,
  },
  characterCount: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "right",
  },
  reviewModalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  cancelReviewButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelReviewButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  submitReviewButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  submitReviewButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  disabledButton: {
    opacity: 0.6,
  },
  // Size Guide Modal Styles
  sizeGuideModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  sizeGuideModalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    flex: 1,
  },
  sizeGuideModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  sizeGuideModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  sizeGuideModalCloseButton: {
    padding: 4,
  },
  sizeGuideModalScroll: {
    flex: 1,
  },
  sizeGuideModalScrollContent: {
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 60,
  },
  sizeGuideInstructions: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#2563EB",
  },
  sizeGuideInstructionsTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  sizeGuideInstructionsText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  sizeGuideTableContainer: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sizeGuideTableHeader: {
    flexDirection: "row",
    backgroundColor: "#1F2937",
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  sizeGuideTableHeaderText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
  },
  sizeGuideTableRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: "#FFFFFF",
  },
  sizeGuideTableRowEven: {
    backgroundColor: "#F9FAFB",
  },
  sizeGuideTableCell: {
    flex: 1,
    fontSize: 13,
    color: "#374151",
    textAlign: "center",
    fontWeight: "500",
  },
  sizeGuideTableCellSize: {
    fontWeight: "700",
    color: "#1F2937",
  },
  sizeGuideTips: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  sizeGuideTipsTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#92400E",
    marginBottom: 12,
  },
  sizeGuideTipsText: {
    fontSize: 14,
    color: "#78350F",
    lineHeight: 22,
    marginBottom: 8,
  },
  sizeGuideCloseButton: {
    backgroundColor: "#2563EB",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  sizeGuideCloseButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

export default ProductDetailScreen;
