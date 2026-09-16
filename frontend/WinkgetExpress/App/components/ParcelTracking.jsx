import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  TextInput,
  Linking,
  Image,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Spacing, Radius } from "../constants/colors";
import LoadingOverlay from "./LoadingOverlay";
import ResponsiveScreen from "./ResponsiveScreen";
import RouteMap from "./RouteMap";
import {
  getParcel,
  verifyOtp,
  confirmPayment,
  getParcelTracking,
  getCaptainById,
} from "../services/parcelService";

const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    description: "Waiting for captain to accept",
    color: Colors.warning || "#FFA500",
    icon: "⏳",
  },
  accepted: {
    label: "Accepted",
    description: "Captain has accepted your order",
    color: Colors.info || "#007AFF",
    icon: "✅",
  },
  in_transit: {
    label: "In Transit",
    description: "Your parcel is on the way",
    color: Colors.primary,
    icon: "🚚",
  },
  delivered: {
    label: "Delivered",
    description: "Parcel delivered successfully",
    color: Colors.success || "#34C759",
    icon: "📦",
  },
  cancelled: {
    label: "Cancelled",
    description: "Order was cancelled",
    color: Colors.error || "#FF3B30",
    icon: "❌",
  },
};

export default function ParcelTracking({ parcelId, onStatusUpdate }) {
  const [parcel, setParcel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [otp, setOtp] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadParcel = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const data = await getParcelTracking(parcelId);
      const normalized = { ...data };

      // Preserve exact status from database - only normalize if missing
      // Valid statuses: 'pending', 'accepted', 'in_transit', 'delivered', 'cancelled'
      if (!normalized.status || normalized.status.trim() === '') {
        // Only fallback to boolean field if status is completely missing
        if (normalized.accepted) {
          normalized.status = "accepted";
        } else {
          normalized.status = "pending";
        }
      } else {
        // Preserve exact status from database (trim whitespace but keep value)
        normalized.status = normalized.status.trim();
      }
      // Hydrate captain/agent details if only an id is present
      if (normalized.captainRef && typeof normalized.captainRef === "string") {
        try {
          const cap = await getCaptainById(normalized.captainRef);
          const hydrated = cap?.captain || cap?.agent || cap?.data || cap;
          normalized.captainRef = hydrated || { _id: normalized.captainRef };
        } catch (e) {
          // ignore hydrate failure, keep id
        }
      }
      setParcel(normalized);
      if (onStatusUpdate) onStatusUpdate(normalized);
    } catch (e) {
      // console.error("Error loading parcel details:", e);
      Alert.alert("Error", e.message || "Failed to load parcel details");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!parcelId) {
      // console.error("No parcel ID provided");
      setLoading(false);
      return;
    }

    loadParcel();

    // Set up polling for real-time updates
    const interval = setInterval(() => {
      loadParcel(true);
    }, 10000); // Poll every 10 seconds instead of 5

    return () => clearInterval(interval);
  }, [parcelId]);

  const onVerifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      Alert.alert("Invalid OTP", "Please enter a 6-digit OTP");
      return;
    }

    try {
      setLoading(true);
      await verifyOtp(parcelId, otp);
      Alert.alert("Verified", "OTP verified successfully!");
      await loadParcel();
    } catch (e) {
      Alert.alert("Failed", e.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const onConfirmDelivery = async () => {
    try {
      setLoading(true);
      await confirmPayment(parcelId);
      Alert.alert(
        "Delivered",
        "Payment confirmed. Parcel delivered successfully!"
      );
      await loadParcel();
    } catch (e) {
      Alert.alert("Failed", e.message || "Could not confirm delivery");
    } finally {
      setLoading(false);
    }
  };

  const getStatusConfig = (status) => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  };

  const getSizeWithWeight = (sizeKey) => {
    if (!sizeKey) return '';
    const map = { S: 'S (0-2kg)', M: 'M (2-20kg)', L: 'L (20-50kg)', XL: 'XL (above 50kg)' };
    return map[sizeKey] || sizeKey;
  };

  if (!parcelId) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No parcel ID provided</Text>
      </View>
    );
  }

  if (loading && !parcel) {
    return <LoadingOverlay visible={true} />;
  }

  if (!parcel) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Parcel not found</Text>
      </View>
    );
  }

  const statusConfig = getStatusConfig(parcel.status);

  return (
    <View style={styles.container}>
      <LoadingOverlay visible={loading && !refreshing} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ResponsiveScreen style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          style={{ paddingTop: 60 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Parcel #{parcel._id?.slice(-6)}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusConfig.color },
              ]}
            >
              <Text style={styles.statusIcon}>{statusConfig.icon}</Text>
              <Text style={styles.statusText}>{statusConfig.label}</Text>
            </View>
          </View>

          <Text style={styles.description}>{statusConfig.description}</Text>

          {/* Share OTP (pickup phase) — kept right under the status block so
              the code is visible without scrolling on phones AND tablets. */}
          {(parcel.status === "accepted" || parcel.status === "reached_pickup") && parcel.otp?.code && (
            <View style={styles.shareOtpCard}>
              <Text style={styles.shareOtpTitle}>Pickup Verification Code</Text>
              <Text style={styles.shareOtpSubtitle}>
                Share this code with your captain when they arrive
              </Text>
              <View style={styles.shareOtpRow}>
                {String(parcel.otp.code).split("").map((digit, index) => (
                  <View key={index} style={styles.shareOtpDigitBox}>
                    <Text style={styles.shareOtpDigit} adjustsFontSizeToFit minimumFontScale={0.6}>
                      {digit}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Captain Details (if accepted) - Show immediately after status */}
          {parcel.status === "accepted" && parcel.captainRef && (
            <View style={styles.detailsCard}>
              <Text style={styles.cardTitle}>Captain Details</Text>
              <View style={styles.captainRow}>
                {parcel.captainRef.driverVehiclePhotoUrl ? (
                  <Image
                    source={{ uri: parcel.captainRef.driverVehiclePhotoUrl }}
                    style={styles.captainAvatarImage}
                  />
                ) : (
                  <View style={styles.captainAvatar}>
                    <Ionicons name="person" size={22} color="#fff" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.captainName}>
                    {parcel.captainRef.fullName ||
                      parcel.captainRef.name ||
                      parcel.captainRef.username ||
                      "Assigned Captain"}
                  </Text>
                  {Boolean(parcel.captainRef.vehicleNumber) && (
                    <View style={styles.captainInfoRow}>
                      <Ionicons name="car-outline" size={14} color={Colors.mutedText} />
                      <Text style={styles.captainMeta}>
                        {parcel.captainRef.vehicleNumber}
                      </Text>
                    </View>
                  )}
                  {(parcel.captainRef.phone || parcel.captainRef.mobile || parcel.captainRef.contact) && (
                    <View style={styles.captainInfoRow}>
                      <Ionicons name="call-outline" size={14} color={Colors.mutedText} />
                      <Text style={styles.captainMeta}>
                        {parcel.captainRef.phone || parcel.captainRef.mobile || parcel.captainRef.contact}
                      </Text>
                    </View>
                  )}
                </View>
                {(parcel.captainRef.phone || parcel.captainRef.mobile) && (
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() =>
                      Linking.openURL(
                        `tel:${parcel.captainRef.phone || parcel.captainRef.mobile
                        }`
                      )
                    }
                  >
                    <Ionicons name="call" size={18} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.captainSubtext}>
                Captain has accepted your order
              </Text>
            </View>
          )}

          {/* Route Map (if accepted) */}
          {parcel.status === "accepted" && parcel.pickup && parcel.delivery && (
            <View style={styles.detailsCard}>
              <Text style={styles.cardTitle}>Route Map</Text>
              <RouteMap
                pickup={{ lat: parcel.pickup.lat, lng: parcel.pickup.lng }}
                drop={{ lat: parcel.delivery.lat, lng: parcel.delivery.lng }}
                style={styles.mapImage}
              />
            </View>
          )}

          {/* Parcel Details */}
          <View style={styles.detailsCard}>
            <Text style={styles.cardTitle}>Parcel Details</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Fare:</Text>
              <Text style={styles.detailValue}>₹{typeof parcel.fareEstimate === 'number' ? parcel.fareEstimate.toFixed(2) : parcel.fareEstimate}</Text>
            </View>
            {parcel.serviceName !== 'All India Parcel' && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Vehicle:</Text>
                <Text style={styles.detailValue}>
                  {parcel.vehicleType === 'truck' && parcel.vehicleSubType
                    ? parcel.vehicleSubType
                    : parcel.vehicleType}
                </Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Package:</Text>
              <Text style={styles.detailValue}>
                {parcel.package?.name} ({getSizeWithWeight(parcel.package?.size)})
              </Text>
            </View>
          </View>

          {/* Location Details */}
          <View style={styles.detailsCard}>
            <Text style={styles.cardTitle}>Location Details</Text>
            <View style={styles.locationRow}>
              <Text style={styles.locationLabel}>From:</Text>
              <Text style={styles.locationValue}>{parcel.pickup?.address}</Text>
            </View>
            <View style={styles.locationRow}>
              <Text style={styles.locationLabel}>To:</Text>
              <Text style={styles.locationValue}>{parcel.delivery?.address}</Text>
            </View>
            <View style={styles.locationRow}>
              <Text style={styles.locationLabel}>Receiver:</Text>
              <Text style={styles.locationValue}>
                {parcel.receiverName} • {parcel.receiverContact}
              </Text>
            </View>
          </View>

          {/* OTP Verification (only when delivered) */}
          {parcel.status === "delivered" && !parcel.otp?.verified && (
            <View style={styles.otpCard}>
              <Text style={styles.cardTitle}>Verify Delivery</Text>
              <Text style={styles.otpDescription}>
                Enter the OTP provided by the captain to confirm delivery
              </Text>
              <TextInput
                style={styles.otpInput}
                placeholder="Enter 6-digit OTP"
                keyboardType="numeric"
                value={otp}
                onChangeText={setOtp}
                maxLength={6}
              />
              <TouchableOpacity style={styles.verifyBtn} onPress={onVerifyOtp}>
                <Text style={styles.verifyBtnText}>Verify OTP</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Payment Confirmation (only when OTP verified) */}
          {parcel.status === "delivered" && parcel.otp?.verified && (
            <View style={styles.paymentCard}>
              <Text style={styles.cardTitle}>Confirm Payment</Text>
              <Text style={styles.paymentDescription}>
                Confirm payment to complete the delivery
              </Text>
              <TouchableOpacity
                style={styles.paymentBtn}
                onPress={onConfirmDelivery}
              >
                <Text style={styles.paymentBtnText}>
                  Confirm Payment & Complete
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Refresh Button */}
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => loadParcel(true)}
            disabled={refreshing}
          >
            <Text style={styles.refreshBtnText}>
              {refreshing ? "Refreshing..." : "Refresh Status"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
        </ResponsiveScreen>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.xl },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  title: { fontSize: 22, fontWeight: "800", color: Colors.text },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
  },
  statusIcon: { fontSize: 16, marginRight: Spacing.xs },
  statusText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  description: { color: Colors.mutedText, marginBottom: Spacing.lg },
  detailsCard: {
    backgroundColor: "#fff",
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  detailLabel: { color: Colors.mutedText },
  detailValue: { color: Colors.text, fontWeight: "600" },
  locationRow: { marginBottom: 6 },
  locationLabel: { color: Colors.mutedText, fontSize: 12, marginBottom: 2 },
  locationValue: { color: Colors.text, fontWeight: "500" },
  captainText: {
    color: Colors.text,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  captainSubtext: { color: Colors.mutedText, fontSize: 12 },
  captainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  captainAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  captainAvatarImage: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.border,
  },
  captainInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4
  },
  captainName: { color: Colors.text, fontWeight: "700", marginBottom: 4 },
  captainMeta: { color: Colors.mutedText, fontSize: 12 },
  callBtn: {
    backgroundColor: Colors.success || "#34C759",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  otpCard: {
    backgroundColor: "#fff",
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  // Share-OTP (pickup phase) display card
  shareOtpCard: {
    backgroundColor: "#fff",
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: "#007AFF",
  },
  shareOtpTitle: { fontSize: 16, fontWeight: "800", color: Colors.text, textAlign: "center" },
  shareOtpSubtitle: { fontSize: 12, color: Colors.mutedText, textAlign: "center", marginTop: 2, marginBottom: Spacing.md },
  shareOtpRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  shareOtpDigitBox: {
    width: 56,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: "#F0F7FF",
    borderWidth: 1.5,
    borderColor: "#007AFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shareOtpDigit: { fontSize: 28, fontWeight: "900", color: "#007AFF", letterSpacing: 2 },
  otpDescription: { color: Colors.mutedText, marginBottom: Spacing.md },
  otpInput: {
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "600",
  },
  verifyBtn: {
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    alignItems: "center",
  },
  verifyBtnText: { color: "#fff", fontWeight: "700" },
  paymentCard: {
    backgroundColor: "#fff",
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  paymentDescription: { color: Colors.mutedText, marginBottom: Spacing.md },
  paymentBtn: {
    backgroundColor: Colors.success || "#34C759",
    padding: Spacing.md,
    borderRadius: Radius.lg,
    alignItems: "center",
  },
  paymentBtnText: { color: "#fff", fontWeight: "700" },
  refreshBtn: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    alignItems: "center",
    marginTop: Spacing.sm,
  },
  refreshBtnText: { color: Colors.text, fontWeight: "600" },
  errorText: {
    textAlign: "center",
    color: Colors.error || "#FF3B30",
    fontSize: 16,
    marginTop: Spacing.xl,
  },
  // Map Image
  mapImage: {
    width: '100%',
    height: 200,
    borderRadius: Radius.md,
    marginTop: Spacing.sm
  }
});
