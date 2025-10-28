import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  RefreshControl,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "react-native-paper";
import OrderService from "../../services/orderService";
import { useAuth } from "../../context/AuthContext";

const MyOrdersScreen = ({ navigation }) => {
  const { user, isAuthenticated } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchOrders();
    }
  }, [isAuthenticated, user]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log("📋 Fetching orders for user:", user?.id);
      const response = await OrderService.getAllOrders(user?.id);

      if (response.success) {
        console.log("✅ Orders fetched successfully:", response.data);
        setOrders(response.data?.orders || []);
      } else {
        throw new Error(response.message || "Failed to fetch orders");
      }
    } catch (error) {
      console.error("❌ Error fetching orders:", error);
      setError(error.message || "Failed to fetch orders");
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  const handleOrderPress = (order) => {
    console.log("📋 Order pressed:", order);
    navigation.navigate("OrderSummary", {
      orderId: order._id,
      product: order.products?.[0] || {},
      quantity: order.products?.[0]?.quantity || 1,
      customerInfo: order.customerInfo || {},
      shippingAddress: order.shippingAddress || {},
      deliveryType: order?.deliveryInfo?.type || "standard",
      paymentMethod: order.paymentInfo.method || "upi",
      subtotal: order.pricing?.subtotal || 0,
      deliveryCharge: order.pricing?.deliveryCharge || 0,
      total: order.pricing?.total || 0,
      savings: order.pricing?.savings || 0,
      paymentStatus: order?.paymentInfo?.status || "Completed",
      transactionId: order.transactionId || "",
      fromPayment: false, // Coming from MyOrders, not Payment
    });
  };

  const formatPrice = (price) => {
    return `₹${price?.toLocaleString() || "0"}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
      case "delivered":
        return "#10B981";
      case "processing":
      case "confirmed":
        return "#F59E0B";
      case "shipped":
        return "#3B82F6";
      case "cancelled":
        return "#EF4444";
      default:
        return "#3B82F6";
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
      case "delivered":
        return "checkmark-circle";
      case "processing":
      case "confirmed":
        return "time";
      case "shipped":
        return "car";
      case "cancelled":
        return "close-circle";
      default:
        return "help-circle";
    }
  };

  const getPaymentMethodIcon = (method) => {
    switch (method) {
      case "upi":
        return "phone-portrait-outline";
      case "card":
        return "card-outline";
      case "cod":
        return "cash-outline";
      default:
        return "card-outline";
    }
  };

  const getPaymentMethodName = (method) => {
    switch (method) {
      case "upi":
        return "UPI Payment";
      case "card":
        return "Credit/Debit Card";
      case "cod":
        return "Cash on Delivery";
      default:
        return "Payment";
    }
  };

  const renderOrderCard = (order) => {
    const orderStatus = order.orderStatus || order.status || "Placed";
    const orderId = order.orderId || order._id;
    const product = order.products?.[0];
    const productTitle =
      product?.title || product?.productId?.title || "Product";
    const productImage =
      product?.image ||
      product?.productId?.images?.[0] ||
      "https://via.placeholder.com/80x80";
    const quantity = product?.quantity || 1;
    const unitPrice = product?.price || product?.productId?.price || 0;
    const totalPrice =
      order.pricing?.total || order.total || unitPrice * quantity;
    const subtotal = order.pricing?.subtotal || unitPrice * quantity;
    const deliveryCharge = order.pricing?.deliveryCharge || 0;
    const savings = order.pricing?.savings || 0;
    const paymentMethod = order.paymentInfo.method || "upi";
    const paymentStatus =
      order.paymentStatus || order.paymentInfo?.status || "Completed";

    return (
      <TouchableOpacity
        key={order._id}
        style={styles.orderCard}
        onPress={() => handleOrderPress(order)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={["#ffffff", "#f8fafc"]}
          style={styles.cardGradient}
        >
          {/* Card Header */}
          <View style={styles.cardHeader}>
            <View style={styles.orderInfo}>
              <View style={styles.orderIdContainer}>
                <Ionicons name="receipt" size={16} color="#0B63D6" />
                <Text style={styles.orderId}>
                  #{orderId?.slice(-8) || "Unknown"}
                </Text>
              </View>
              <Text style={styles.orderDate}>
                {formatDate(order.createdAt)}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(orderStatus) + "15" },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor(orderStatus) },
                ]}
              >
                {orderStatus}
              </Text>
            </View>
          </View>

          {/* Product Section */}
          <View style={styles.productSection}>
            <View style={styles.productImageContainer}>
              <Image
                source={{ uri: productImage }}
                style={styles.productImage}
                resizeMode="cover"
              />
              <View style={styles.quantityBadge}>
                <Text style={styles.quantityText}>{quantity}</Text>
              </View>
            </View>

            <View style={styles.productInfo}>
              <Text style={styles.productTitle} numberOfLines={2}>
                {productTitle}
              </Text>
              <View style={styles.productMeta}>
                <View style={styles.categoryContainer}>
                  <Ionicons name="pricetag" size={12} color="#9CA3AF" />
                  <Text style={styles.productCategory}>
                    {product?.category ||
                      product?.productId?.category ||
                      "General"}
                  </Text>
                </View>
                <Text style={styles.unitPrice}>
                  {formatPrice(unitPrice)} each
                </Text>
              </View>
            </View>
          </View>

          {/* Pricing Breakdown */}
          <View style={styles.pricingSection}>
            <View style={styles.pricingRow}>
              <Text style={styles.pricingLabel}>Subtotal</Text>
              <Text style={styles.pricingValue}>{formatPrice(subtotal)}</Text>
            </View>
            {deliveryCharge > 0 && (
              <View style={styles.pricingRow}>
                <Text style={styles.pricingLabel}>Delivery</Text>
                <Text style={styles.pricingValue}>
                  {formatPrice(deliveryCharge)}
                </Text>
              </View>
            )}
            {savings > 0 && (
              <View style={styles.pricingRow}>
                <View style={styles.savingsContainer}>
                  <Ionicons name="gift" size={12} color="#10B981" />
                  <Text style={styles.savingsLabel}>You Saved</Text>
                </View>
                <Text style={styles.savingsValue}>-{formatPrice(savings)}</Text>
              </View>
            )}
            <View style={[styles.pricingRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total Paid</Text>
              <Text style={styles.totalValue}>{formatPrice(totalPrice)}</Text>
            </View>
          </View>

          {/* Card Footer */}
          <View style={styles.cardFooter}>
            <View style={styles.paymentSection}>
              <View style={styles.paymentInfo}>
                <Ionicons
                  name={getPaymentMethodIcon(paymentMethod)}
                  size={16}
                  color="#0B63D6"
                />
                <Text style={styles.paymentText}>
                  {getPaymentMethodName(paymentMethod)}
                </Text>
              </View>
              <View
                style={[
                  styles.paymentStatusBadge,
                  {
                    backgroundColor:
                      paymentStatus === "Completed"
                        ? "#10B981" + "20"
                        : "#F59E0B" + "20",
                  },
                ]}
              >
                <Ionicons
                  name={
                    paymentStatus === "Completed" ? "checkmark-circle" : "time"
                  }
                  size={12}
                  color={paymentStatus === "Completed" ? "#10B981" : "#F59E0B"}
                />
                <Text
                  style={[
                    styles.paymentStatusText,
                    {
                      color:
                        paymentStatus === "Completed" ? "#10B981" : "#F59E0B",
                    },
                  ]}
                >
                  {paymentStatus}
                </Text>
              </View>
            </View>
            <View style={styles.viewButton}>
              <Ionicons name="chevron-forward" size={18} color="#0B63D6" />
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <LinearGradient
        colors={["#0B63D6", "#3B82F6"]}
        style={styles.emptyGradient}
      >
        <Ionicons name="receipt-outline" size={60} color="white" />
        <Text style={styles.emptyTitle}>No Orders Yet</Text>
        <Text style={styles.emptySubtitle}>
          Your order history will appear here once you make your first purchase.
        </Text>
        <TouchableOpacity
          style={styles.shopButton}
          onPress={() => navigation.navigate("DashboardMain")}
        >
          <LinearGradient
            colors={["#ffffff", "#f8fafc"]}
            style={styles.shopButtonGradient}
          >
            <Ionicons name="storefront" size={20} color="#0B63D6" />
            <Text style={styles.shopButtonText}>Start Shopping</Text>
          </LinearGradient>
        </TouchableOpacity>
      </LinearGradient>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorContainer}>
      <Ionicons name="alert-circle-outline" size={60} color="#EF4444" />
      <Text style={styles.errorTitle}>Unable to Load Orders</Text>
      <Text style={styles.errorSubtitle}>{error}</Text>
      <TouchableOpacity style={styles.retryButton} onPress={fetchOrders}>
        <LinearGradient
          colors={["#0B63D6", "#3B82F6"]}
          style={styles.retryButtonGradient}
        >
          <Ionicons name="refresh" size={20} color="white" />
          <Text style={styles.retryButtonText}>Try Again</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );

  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0B63D6" />
        <View style={styles.authContainer}>
          <Ionicons name="lock-closed" size={60} color="#6B7280" />
          <Text style={styles.authTitle}>Authentication Required</Text>
          <Text style={styles.authSubtitle}>
            Please log in to view your orders
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation.navigate("Login")}
          >
            <LinearGradient
              colors={["#0B63D6", "#3B82F6"]}
              style={styles.loginButtonGradient}
            >
              <Ionicons name="log-in" size={20} color="white" />
              <Text style={styles.loginButtonText}>Go to Login</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B63D6" />

      <LinearGradient
        colors={["#0B63D6", "#3B82F6"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>My Orders</Text>
            <Text style={styles.headerSubtitle}>
              {orders.length} {orders.length === 1 ? "Order" : "Orders"}
            </Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
            <Ionicons name="refresh" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0B63D6" />
          <Text style={styles.loadingText}>Loading your orders...</Text>
        </View>
      ) : error ? (
        renderErrorState()
      ) : orders.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#0B63D6"]}
              tintColor="#0B63D6"
            />
          }
        >
          <View style={styles.ordersContainer}>
            {orders.map(renderOrderCard)}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: StatusBar.currentHeight,
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  // Header Styles
  header: {
    paddingTop: 20,
    paddingBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "white",
    fontFamily: "Inter",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    fontFamily: "Inter",
    fontWeight: "500",
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },

  // Loading Styles
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 16,
    fontFamily: "Inter",
  },

  // Scroll View Styles
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  ordersContainer: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },

  // Order Card Styles
  orderCard: {
    marginBottom: 20,
    borderRadius: 24,
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  cardGradient: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(11, 99, 214, 0.08)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  orderInfo: {
    flex: 1,
  },
  orderIdContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  orderId: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F2937",
    marginLeft: 8,
    fontFamily: "Inter",
  },
  orderDate: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "Inter",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
    fontFamily: "Inter",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  // Product Section Styles
  productSection: {
    flexDirection: "row",
    marginBottom: 20,
  },
  productImageContainer: {
    position: "relative",
    marginRight: 16,
  },
  productImage: {
    width: 80,
    height: 80,
    borderRadius: 16,
  },
  quantityBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "#0B63D6",
    borderRadius: 14,
    minWidth: 28,
    height: 28,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  quantityText: {
    fontSize: 12,
    color: "white",
    fontWeight: "800",
    fontFamily: "Inter",
  },
  productInfo: {
    flex: 1,
    justifyContent: "space-between",
  },
  productTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
    lineHeight: 24,
    fontFamily: "Inter",
  },
  productMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoryContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  productCategory: {
    fontSize: 13,
    color: "#9CA3AF",
    marginLeft: 4,
    fontFamily: "Inter",
  },
  unitPrice: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0B63D6",
    fontFamily: "Inter",
  },

  // Pricing Section Styles
  pricingSection: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  pricingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  pricingLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "Inter",
  },
  pricingValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    fontFamily: "Inter",
  },
  savingsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  savingsLabel: {
    fontSize: 14,
    color: "#10B981",
    marginLeft: 4,
    fontFamily: "Inter",
  },
  savingsValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#10B981",
    fontFamily: "Inter",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 12,
    marginTop: 8,
    marginBottom: 0,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    fontFamily: "Inter",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0B63D6",
    fontFamily: "Inter",
  },

  // Card Footer Styles
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  paymentSection: {
    flex: 1,
  },
  paymentInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  paymentText: {
    fontSize: 15,
    color: "#374151",
    marginLeft: 8,
    fontWeight: "600",
    fontFamily: "Inter",
  },
  paymentStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  paymentStatusText: {
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 4,
    fontFamily: "Inter",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  viewButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(11, 99, 214, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },

  // Empty State Styles
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyGradient: {
    width: "100%",
    borderRadius: 24,
    padding: 40,
    alignItems: "center",
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 12,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "white",
    marginTop: 20,
    marginBottom: 12,
    textAlign: "center",
    fontFamily: "Inter",
  },
  emptySubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
    fontFamily: "Inter",
  },
  shopButton: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  shopButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  shopButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0B63D6",
    marginLeft: 8,
    fontFamily: "Inter",
  },

  // Error State Styles
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 20,
    marginBottom: 12,
    textAlign: "center",
    fontFamily: "Inter",
  },
  errorSubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
    fontFamily: "Inter",
  },
  retryButton: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  retryButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "white",
    marginLeft: 8,
    fontFamily: "Inter",
  },

  // Authentication Styles
  authContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  authTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 20,
    marginBottom: 12,
    textAlign: "center",
    fontFamily: "Inter",
  },
  authSubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
    fontFamily: "Inter",
  },
  loginButton: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  loginButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "white",
    marginLeft: 8,
    fontFamily: "Inter",
  },
});

export default MyOrdersScreen;
