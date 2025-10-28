import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Image,
  Animated,
  Alert,
} from "react-native";
import { Card, Surface } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import OrderService from "../../services/orderService";
import { useAuth } from "../../context/AuthContext";

const { width } = Dimensions.get("window");

const OrderSummary = ({ route, navigation }) => {
  const {
    orderId,
    product,
    quantity,
    customerInfo,
    shippingAddress,
    deliveryType,
    paymentMethod,
    subtotal,
    deliveryCharge,
    total,
    savings,
    paymentStatus,
    transactionId,
    fromPayment = false, // New parameter to distinguish flow
  } = route.params;

  const { user, isAuthenticated } = useAuth();

  // Safety check for required data
  if (!product || !orderId) {
    console.log("❌ Missing required data:", {
      product,
      orderId,
      routeParams: route.params,
    });
    Alert.alert("Error", "Order information is missing. Please try again.", [
      { text: "OK", onPress: () => navigation.navigate("DashboardMain") },
    ]);
    return null;
  }

  // Check if user is authenticated
  if (!isAuthenticated || !user) {
    Alert.alert(
      "Authentication Required",
      "Please log in to view order details.",
      [{ text: "OK", onPress: () => navigation.navigate("Login") }]
    );
    return null;
  }

  const [isLoading, setIsLoading] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    // Fetch order details from backend
    const fetchOrderDetails = async () => {
      if (!orderId) return;

      setIsLoading(true);
      setApiError(null);

      try {
        console.log("📋 Fetching order details for:", orderId);
        const orderResponse = await OrderService.getOrderById(orderId);

        console.log("📋 Raw API response:", orderResponse);

        if (orderResponse.success) {
          console.log(
            "✅ Order details fetched successfully:",
            orderResponse.data
          );
          setOrderDetails(orderResponse.data);
        } else {
          console.log("❌ API returned success: false:", orderResponse.message);
          throw new Error(
            orderResponse.message || "Failed to fetch order details"
          );
        }
      } catch (error) {
        console.error("❌ Error fetching order details:", error);
        console.error("❌ Error details:", {
          message: error.message,
          status: error.status,
          isNetworkError: error.isNetworkError,
        });
        setApiError(error.message || "Failed to fetch order details");
        // Don't show alert here as we have fallback data from route params
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrderDetails();
  }, [orderId]);

  const formatPrice = (price) => {
    return `₹${price?.toLocaleString() || "0"}`;
  };

  const getDeliveryDate = () => {
    const today = new Date();
    const deliveryDays = deliveryType === "express" ? 2 : 5;
    const deliveryDate = new Date(today);
    deliveryDate.setDate(today.getDate() + deliveryDays);

    return deliveryDate.toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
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

  const renderSuccessBanner = () => {
    if (!fromPayment) {
      // Show order info banner when coming from MyOrders
      return (
        <View style={styles.orderInfoBanner}>
          <LinearGradient
            colors={["#0B63D6", "#3B82F6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.bannerGradient}
          >
            <View style={styles.bannerContent}>
              <View style={styles.orderInfoIcon}>
                <Ionicons name="receipt" size={40} color="white" />
              </View>

              <Text style={styles.orderInfoTitle}>Order Details</Text>
              <Text style={styles.orderInfoSubtitle}>
                Complete information about your order
              </Text>

              <View style={styles.orderIdContainer}>
                <View style={styles.orderIdIcon}>
                  <Ionicons
                    name="receipt-outline"
                    size={16}
                    color="rgba(255, 255, 255, 0.8)"
                  />
                </View>
                <Text style={styles.orderIdLabel}>Order ID</Text>
                <Text style={styles.orderIdValue}>{orderId}</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      );
    }

    // Show success banner when coming from Payment
    return (
      <View style={styles.successBanner}>
        <LinearGradient
          colors={["#0B63D6", "#3B82F6", "#93C5FD"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.bannerGradient}
        >
          {/* Background Pattern */}
          <View style={styles.bannerPattern}>
            <View style={styles.patternCircle1} />
            <View style={styles.patternCircle2} />
            <View style={styles.patternCircle3} />
          </View>

          <View style={styles.bannerContent}>
            <View style={styles.successIcon}>
              <LinearGradient
                colors={["#ffffff", "#f8fafc"]}
                style={styles.successIconGradient}
              >
                <Ionicons name="checkmark-circle" size={50} color="#10B981" />
              </LinearGradient>
            </View>

            <Text style={styles.successTitle}>Order Confirmed!</Text>
            <Text style={styles.successSubtitle}>
              Your order has been successfully placed
            </Text>

            <View style={styles.orderIdContainer}>
              <View style={styles.orderIdIcon}>
                <Ionicons
                  name="receipt-outline"
                  size={16}
                  color="rgba(255, 255, 255, 0.8)"
                />
              </View>
              <Text style={styles.orderIdLabel}>Order ID</Text>
              <Text style={styles.orderIdValue}>{orderId}</Text>
            </View>

            <View style={styles.statusBadge}>
              <Ionicons name="time-outline" size={14} color="white" />
              <Text style={styles.statusText}>Processing</Text>
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  };

  const renderOrderDetails = () => {
    // Use fetched order details if available, otherwise fall back to route params
    let displayData;

    if (
      orderDetails &&
      orderDetails.products &&
      orderDetails.products.length > 0
    ) {
      // Use fetched order details from backend - prioritize real data
      console.log("📋 Using real order data from API:", orderDetails);
      displayData = {
        orderId: orderDetails._id || orderId || "Unknown",
        items: orderDetails.products.map((item) => ({
          productId: {
            title: item.productId?.title || item.title || "Unknown Product",
          },
          image: item.productId?.images?.[0] || item.image || "",
          price: item.price || item.productId?.price || 0,
          quantity: item.quantity || 1,
          category: item.productId?.category || item.category || "General",
        })),
        pricing: {
          subtotal: orderDetails.pricing?.subtotal || 0,
          deliveryCharge: orderDetails.pricing?.deliveryCharge || 0,
          totalAmount: orderDetails.pricing?.total || 0,
          savings: orderDetails.pricing?.savings || 0,
        },
        customerInfo: orderDetails.customerInfo || customerInfo || {},
        shippingAddress: orderDetails.shippingAddress || shippingAddress || {},
        deliveryType: orderDetails.deliveryType || deliveryType || "standard",
        paymentMethod: orderDetails.paymentMethod || paymentMethod || "upi",
        paymentStatus:
          orderDetails.paymentStatus || paymentStatus || "Completed",
        transactionId: orderDetails.transactionId || transactionId || "",
      };
    } else {
      // Fall back to route params only if API data is not available
      console.log(
        "📋 Using fallback data from route params - API data not available"
      );
      displayData = {
        orderId: orderId || "Unknown",
        items: [
          {
            productId: {
              title: product?.title || product?.name || "Unknown Product",
            },
            image: product?.images?.[0] || product?.image || "",
            price: product?.price || 0,
            quantity: quantity || 1,
            category: product?.category || "General",
          },
        ],
        pricing: {
          subtotal: subtotal || 0,
          deliveryCharge: deliveryCharge || 0,
          totalAmount: total || 0,
          savings: savings || 0,
        },
        customerInfo: customerInfo || {},
        shippingAddress: shippingAddress || {},
        deliveryType: deliveryType || "standard",
        paymentMethod: paymentMethod || "upi",
        paymentStatus: paymentStatus || "Completed",
        transactionId: transactionId || "",
      };
    }

    // Additional safety checks
    if (
      !displayData.items ||
      !Array.isArray(displayData.items) ||
      displayData.items.length === 0
    ) {
      console.log("❌ Invalid items data:", displayData.items);
      return (
        <View style={styles.section}>
          <Card style={styles.detailsCard}>
            <Card.Content>
              <Text style={styles.errorText}>Unable to load order details</Text>
            </Card.Content>
          </Card>
        </View>
      );
    }

    return (
      <View style={styles.section}>
        <View style={styles.modernCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headerIcon}>
              <Ionicons name="bag-outline" size={20} color="#0B63D6" />
            </View>
            <Text style={styles.cardTitle}>Order Details</Text>
            {!orderDetails && (
              <View style={styles.cachedBadge}>
                <Text style={styles.cachedText}>Cached</Text>
              </View>
            )}
          </View>

          <View style={styles.productSection}>
            <View style={styles.productImageContainer}>
              <Image
                source={{
                  uri:
                    displayData.items[0]?.image ||
                    "https://via.placeholder.com/80x80",
                }}
                style={styles.productImage}
                resizeMode="cover"
              />
              <View style={styles.quantityBadge}>
                <Text style={styles.quantityText}>
                  {displayData.items[0]?.quantity || quantity}
                </Text>
              </View>
            </View>

            <View style={styles.productInfo}>
              <Text style={styles.productTitle} numberOfLines={2}>
                {displayData.items[0]?.productId?.title || "Unknown Product"}
              </Text>
              <View style={styles.categoryContainer}>
                <Ionicons name="pricetag-outline" size={12} color="#9CA3AF" />
                <Text style={styles.productCategory}>
                  {displayData.items[0]?.category || "General"}
                </Text>
              </View>
              <Text style={styles.productPrice}>
                {formatPrice(
                  (displayData.items[0]?.price || product?.price || 0) *
                    (displayData.items[0]?.quantity || quantity)
                )}
              </Text>
            </View>
          </View>

          <View style={styles.pricingSection}>
            <View style={styles.pricingHeader}>
              <Ionicons name="calculator-outline" size={16} color="#6B7280" />
              <Text style={styles.pricingTitle}>Pricing Breakdown</Text>
            </View>

            <View style={styles.pricingRows}>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingLabel}>Subtotal</Text>
                <Text style={styles.pricingValue}>
                  {formatPrice(displayData.pricing?.subtotal || subtotal)}
                </Text>
              </View>
              <View style={styles.pricingRow}>
                <Text style={styles.pricingLabel}>Delivery</Text>
                <Text style={styles.pricingValue}>
                  {formatPrice(
                    displayData.pricing?.deliveryCharge || deliveryCharge
                  )}
                </Text>
              </View>
              {(displayData.pricing?.savings || savings) > 0 && (
                <View style={styles.pricingRow}>
                  <View style={styles.savingsContainer}>
                    <Ionicons name="gift-outline" size={12} color="#10B981" />
                    <Text style={styles.savingsLabel}>You Saved</Text>
                  </View>
                  <Text style={styles.savingsValue}>
                    -{formatPrice(displayData.pricing?.savings || savings)}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.totalSection}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Amount</Text>
                <Text style={styles.totalValue}>
                  {formatPrice(displayData.pricing?.totalAmount || total)}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderPaymentInfo = () => {
    // Get the current display data
    const currentData =
      orderDetails && orderDetails.products && orderDetails.products.length > 0
        ? {
            paymentMethod: orderDetails.paymentMethod || paymentMethod || "upi",
            paymentStatus:
              orderDetails.paymentStatus || paymentStatus || "Completed",
            transactionId: orderDetails.transactionId || transactionId || "",
          }
        : {
            paymentMethod: paymentMethod || "upi",
            paymentStatus: paymentStatus || "Completed",
            transactionId: transactionId || "",
          };

    return (
      <View style={styles.section}>
        <View style={styles.modernCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headerIcon}>
              <Ionicons name="card-outline" size={20} color="#0B63D6" />
            </View>
            <Text style={styles.cardTitle}>Payment Information</Text>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons
                  name={getPaymentMethodIcon(currentData.paymentMethod)}
                  size={18}
                  color="#0B63D6"
                />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Payment Method</Text>
                <Text style={styles.infoValue}>
                  {getPaymentMethodName(currentData.paymentMethod)}
                </Text>
              </View>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Status</Text>
                <View style={styles.statusContainer}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusValue}>
                    {currentData.paymentStatus === "Completed"
                      ? "Paid Successfully"
                      : currentData.paymentStatus}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="time-outline" size={18} color="#F59E0B" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Payment Time</Text>
                <Text style={styles.infoValue}>
                  {new Date().toLocaleString("en-IN")}
                </Text>
              </View>
            </View>

            {currentData.transactionId && (
              <View style={styles.infoItem}>
                <View style={styles.infoIconContainer}>
                  <Ionicons name="receipt-outline" size={18} color="#8B5CF6" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Transaction ID</Text>
                  <Text style={styles.infoValue}>
                    {currentData.transactionId}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderDeliveryInfo = () => {
    // Get the current display data
    const currentData =
      orderDetails && orderDetails.products && orderDetails.products.length > 0
        ? {
            deliveryType:
              orderDetails.deliveryType || deliveryType || "standard",
            shippingAddress:
              orderDetails.shippingAddress || shippingAddress || {},
          }
        : {
            deliveryType: deliveryType || "standard",
            shippingAddress: shippingAddress || {},
          };

    return (
      <View style={styles.section}>
        <View style={styles.modernCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headerIcon}>
              <Ionicons name="car-outline" size={20} color="#0B63D6" />
            </View>
            <Text style={styles.cardTitle}>Delivery Information</Text>
          </View>

          <View style={styles.deliveryContent}>
            <View style={styles.deliveryItem}>
              <View style={styles.deliveryIcon}>
                <Ionicons name="flash" size={16} color="#F59E0B" />
              </View>
              <View style={styles.deliveryInfo}>
                <Text style={styles.deliveryLabel}>Delivery Type</Text>
                <Text style={styles.deliveryValue}>
                  {currentData.deliveryType === "express"
                    ? "Express Delivery"
                    : "Standard Delivery"}
                </Text>
              </View>
            </View>

            <View style={styles.deliveryItem}>
              <View style={styles.deliveryIcon}>
                <Ionicons name="calendar" size={16} color="#10B981" />
              </View>
              <View style={styles.deliveryInfo}>
                <Text style={styles.deliveryLabel}>Expected Delivery</Text>
                <Text style={styles.deliveryValue}>{getDeliveryDate()}</Text>
              </View>
            </View>

            <View style={styles.addressSection}>
              <View style={styles.addressHeader}>
                <Ionicons name="location" size={16} color="#EF4444" />
                <Text style={styles.addressLabel}>Delivery Address</Text>
              </View>
              <View style={styles.addressContainer}>
                <Text style={styles.addressText}>
                  {currentData.shippingAddress?.addressLine1 ||
                    "Address not available"}
                  {currentData.shippingAddress?.addressLine2 &&
                    `, ${currentData.shippingAddress.addressLine2}`}
                  {currentData.shippingAddress?.city &&
                    currentData.shippingAddress?.state &&
                    currentData.shippingAddress?.pincode &&
                    `, ${currentData.shippingAddress.city}, ${currentData.shippingAddress.state} - ${currentData.shippingAddress.pincode}`}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderCustomerInfo = () => {
    // Get the current display data
    const currentData =
      orderDetails && orderDetails.products && orderDetails.products.length > 0
        ? {
            customerInfo: orderDetails.customerInfo || customerInfo || {},
          }
        : {
            customerInfo: customerInfo || {},
          };

    return (
      <View style={styles.section}>
        <View style={styles.modernCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headerIcon}>
              <Ionicons name="person-outline" size={20} color="#0B63D6" />
            </View>
            <Text style={styles.cardTitle}>Customer Information</Text>
          </View>

          <View style={styles.infoContainer}>
            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="person" size={18} color="#0B63D6" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Full Name</Text>
                <Text style={styles.infoValue}>
                  {currentData.customerInfo?.fullName || "Not provided"}
                </Text>
              </View>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="mail" size={18} color="#10B981" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>
                  {currentData.customerInfo?.email || "Not provided"}
                </Text>
              </View>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="call" size={18} color="#F59E0B" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Mobile Number</Text>
                <Text style={styles.infoValue}>
                  {currentData.customerInfo?.mobileNumber || "Not provided"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderActionButtons = () => (
    <View style={styles.actionButtonsContainer}>
      <TouchableOpacity
        style={styles.primaryButton}
        onPress={() => navigation.navigate("MyOrders")}
      >
        <LinearGradient
          colors={["#0B63D6", "#3B82F6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.primaryButtonGradient}
        >
          <Ionicons name="list" size={20} color="white" />
          <Text style={styles.primaryButtonText}>View My Orders</Text>
          <Ionicons name="arrow-forward" size={16} color="white" />
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => navigation.navigate("DashboardMain")}
      >
        <View style={styles.secondaryButtonContent}>
          <Ionicons name="home" size={20} color="#0B63D6" />
          <Text style={styles.secondaryButtonText}>Back to Home</Text>
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B63D6" />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading order details...</Text>
          </View>
        ) : (
          <>
            {renderSuccessBanner()}
            {renderOrderDetails()}
            {renderCustomerInfo()}
            {renderPaymentInfo()}
            {renderDeliveryInfo()}
            {renderActionButtons()}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: StatusBar.currentHeight,
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // Modern Banner Styles
  successBanner: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
  },
  orderInfoBanner: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
  },
  bannerGradient: {
    borderRadius: 24,
    padding: 28,
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 12,
    overflow: "hidden",
  },
  bannerPattern: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.1,
  },
  patternCircle1: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "white",
    top: -30,
    right: -30,
  },
  patternCircle2: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "white",
    bottom: -20,
    left: -20,
  },
  patternCircle3: {
    position: "absolute",
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "white",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -30 }, { translateY: -30 }],
  },
  bannerContent: {
    alignItems: "center",
    zIndex: 1,
  },
  successIcon: {
    marginBottom: 20,
  },
  orderInfoIcon: {
    marginBottom: 16,
  },
  successIconGradient: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "white",
    textAlign: "center",
    marginBottom: 8,
    fontFamily: "Inter",
  },
  successSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 20,
    fontFamily: "Inter",
  },
  orderInfoTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "white",
    textAlign: "center",
    marginBottom: 8,
    fontFamily: "Inter",
  },
  orderInfoSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 20,
    fontFamily: "Inter",
  },
  orderIdContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  orderIdIcon: {
    marginRight: 8,
  },
  orderIdLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    marginRight: 8,
    fontFamily: "Inter",
  },
  orderIdValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "white",
    fontFamily: "Inter",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusText: {
    fontSize: 12,
    color: "white",
    fontWeight: "600",
    marginLeft: 4,
    fontFamily: "Inter",
  },

  // Modern Card Styles
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  modernCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(11, 99, 214, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
    fontFamily: "Inter",
  },
  cachedBadge: {
    backgroundColor: "rgba(11, 99, 214, 0.08)",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cachedText: {
    fontSize: 10,
    color: "#0B63D6",
    fontWeight: "600",
    fontFamily: "Inter",
  },

  // Product Section Styles
  productSection: {
    flexDirection: "row",
    marginBottom: 24,
  },
  productImageContainer: {
    position: "relative",
    marginRight: 16,
  },
  productImage: {
    width: 90,
    height: 90,
    borderRadius: 16,
  },
  quantityBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#0B63D6",
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    fontSize: 12,
    color: "white",
    fontWeight: "700",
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
    fontFamily: "Inter",
  },
  categoryContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  productCategory: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 4,
    fontFamily: "Inter",
  },
  productPrice: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0B63D6",
    fontFamily: "Inter",
  },

  // Pricing Section Styles
  pricingSection: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 20,
  },
  pricingHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  pricingTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginLeft: 8,
    fontFamily: "Inter",
  },
  pricingRows: {
    marginBottom: 16,
  },
  pricingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  pricingLabel: {
    fontSize: 15,
    color: "#6B7280",
    fontFamily: "Inter",
  },
  pricingValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    fontFamily: "Inter",
  },
  savingsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  savingsLabel: {
    fontSize: 15,
    color: "#10B981",
    marginLeft: 4,
    fontFamily: "Inter",
  },
  savingsValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#10B981",
    fontFamily: "Inter",
  },
  totalSection: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 16,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    fontFamily: "Inter",
  },
  totalValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0B63D6",
    fontFamily: "Inter",
  },

  // Info Grid Styles
  infoGrid: {
    gap: 16,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  infoIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(11, 99, 214, 0.06)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
    fontFamily: "Inter",
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    fontFamily: "Inter",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981",
    marginRight: 8,
  },
  statusValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#10B981",
    fontFamily: "Inter",
  },

  // Delivery Styles
  deliveryContent: {
    gap: 20,
  },
  deliveryItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  deliveryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(102, 126, 234, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  deliveryInfo: {
    flex: 1,
  },
  deliveryLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
    fontFamily: "Inter",
  },
  deliveryValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    fontFamily: "Inter",
  },
  addressSection: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
  },
  addressHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginLeft: 8,
    fontFamily: "Inter",
  },
  addressContainer: {
    paddingLeft: 24,
  },
  addressText: {
    fontSize: 15,
    color: "#6B7280",
    lineHeight: 22,
    fontFamily: "Inter",
  },

  // Action Buttons Styles
  actionButtonsContainer: {
    paddingHorizontal: 20,
    gap: 16,
  },
  primaryButton: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#0B63D6",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    paddingHorizontal: 24,
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: "700",
    color: "white",
    fontFamily: "Inter",
  },
  secondaryButton: {
    backgroundColor: "white",
    borderWidth: 2,
    borderColor: "#0B63D6",
    borderRadius: 20,
    paddingVertical: 19,
    paddingHorizontal: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  secondaryButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    fontSize: 17,
    fontWeight: "600",
    color: "#0B63D6",
    marginLeft: 8,
    fontFamily: "Inter",
  },

  // Loading and Error Styles
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    fontFamily: "Inter",
  },
  errorText: {
    fontSize: 16,
    color: "#EF4444",
    textAlign: "center",
    padding: 20,
    fontFamily: "Inter",
  },
});

export default OrderSummary;
