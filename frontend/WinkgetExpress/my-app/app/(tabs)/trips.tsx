import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captainTripApi } from "../../lib/api";
import { getSocket } from "../../lib/socket";
import { useScrollNavbar } from "../../hooks/use-scroll-navbar";
import { useAppTheme } from "@/context/ThemeContext";
import { useThemeStyles } from "@/hooks/use-theme-styles";
import { useNavbar } from "@/context/NavbarContext";

interface Trip {
  _id: string;
  sourceModel: string;
  createdAt: string;
  type: string;
  status: string;
  fare: number;
  fareEstimate: number;
  pickup: { address: string; lat: number; lng: number } | null;
  delivery: { address: string; lat: number; lng: number } | null;
  vehicleType: string | null;
}

export default function TripsScreen() {
  const router = useRouter();
  const { isDark } = useAppTheme();
  const styles = useThemeStyles(getStyles);
  const { handleScroll } = useScrollNavbar();
  const { setNavbarVisible } = useNavbar();
  const insets = useSafeAreaInsets();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalCount: 0,
    completedCount: 0,
    totalEarnings: 0,
  });

  const fetchTrips = useCallback(async () => {
    try {
      const response = await captainTripApi.getAllTrips();

      // Handle multiple API response formats (same as earnings screen)
      let rawTrips: any[] = [];
      if (response?.data) {
        if (Array.isArray(response.data)) {
          rawTrips = response.data;
        } else if (Array.isArray(response.data.trips)) {
          rawTrips = response.data.trips;
        } else if (Array.isArray(response.data.data)) {
          rawTrips = response.data.data;
        } else if (Array.isArray(response.data.results)) {
          rawTrips = response.data.results;
        }
      }

      // Normalize trip data to ensure consistent field names
      const tripsList: Trip[] = rawTrips.map((t: any) => ({
        _id: t._id || t.id || "",
        sourceModel: t.sourceModel || t.type || "",
        createdAt: t.createdAt || new Date().toISOString(),
        type: t.type || t.sourceModel || "",
        status: t.status || "unknown",
        fare: Number(t.fare || 0),
        fareEstimate: Number(t.fareEstimate || 0),
        pickup: t.pickup ? { address: t.pickup.address || "Pickup location", lat: t.pickup.lat || 0, lng: t.pickup.lng || 0 } : null,
        delivery: t.delivery ? { address: t.delivery.address || "Drop-off location", lat: t.delivery.lat || 0, lng: t.delivery.lng || 0 } : null,
        vehicleType: t.vehicleType || null,
      }));

      setTrips(tripsList);

      // Compute statistics based on retrieved trips
      const completed = tripsList.filter(
        (t: Trip) => t.status === "completed" || t.status === "delivered"
      );
      const totalEarnings = completed.reduce(
        (sum: number, t: Trip) => sum + (t.fare || t.fareEstimate || 0) * 0.7,
        0
      );

      setStats({
        totalCount: tripsList.length,
        completedCount: completed.length,
        totalEarnings,
      });
    } catch (error) {
      // console.error("[ERROR] fetchTrips failed:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Listen for real-time stats updates to refresh trip list instantly after completion
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatsUpdate = () => {
      fetchTrips();
    };
    socket.on('stats:updated', handleStatsUpdate);
    return () => {
      socket.off('stats:updated', handleStatsUpdate);
    };
  }, [fetchTrips]);

  // Refresh data and show navbar when this screen is focused
  useFocusEffect(
    useCallback(() => {
      setNavbarVisible(true);
      // Refresh trips data when screen gains focus
      fetchTrips();
      return () => {
        setNavbarVisible(true);
      };
    }, [setNavbarVisible, fetchTrips])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTrips();
  }, [fetchTrips]);

  const getStatusConfig = (status: string) => {
    const s = status ? status.toLowerCase() : "";
    if (s === "completed" || s === "delivered") {
      return {
        label: "Completed",
        color: "#16A34A",
        bg: "rgba(22, 163, 74, 0.1)",
      };
    }
    if (s === "cancelled" || s === "rejected") {
      return {
        label: "Cancelled",
        color: "#EF4444",
        bg: "rgba(239, 68, 68, 0.1)",
      };
    }
    return {
      label: status ? status.toUpperCase().replace(/_/g, " ") : "PENDING",
      color: "#0F62FE",
      bg: "rgba(15, 98, 254, 0.1)",
    };
  };

  const renderTripCard = ({ item }: { item: Trip }) => {
    const statusConfig = getStatusConfig(item.status);
    const dateVal = item.createdAt ? new Date(item.createdAt) : null;
    const dateStr = dateVal
      ? dateVal.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "Unknown Date";

    const bookingTimeStr = dateVal
      ? dateVal.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      : "";

    const tripTypeLabel = (() => {
      const type = item.sourceModel || item.type || "";
      if (type.includes("parcel")) return "Parcel Delivery";
      if (type.includes("packers")) return "Packers & Movers";
      return "Transport Ride";
    })();

    return (
      <TouchableOpacity
        style={styles.tripCard}
        onPress={() => router.push(`/trip/${item._id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTypeRow}>
            <View style={styles.iconWrapper}>
              <Feather
                name={item.sourceModel === "parcel" ? "package" : "navigation"}
                size={18}
                color="#0F62FE"
              />
            </View>
            <View>
              <Text style={styles.tripTypeLabel}>{tripTypeLabel}</Text>
              <Text style={styles.dateText}>{dateStr}</Text>
              {bookingTimeStr ? (
                <Text style={styles.bookingTimeText}>Booking Time: {bookingTimeStr}</Text>
              ) : null}
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
            <Text style={[styles.statusBadgeText, { color: statusConfig.color }]}>
              {statusConfig.label}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.timelineContainer}>
            <View style={styles.timelineDotPickup} />
            <View style={styles.timelineLine} />
            <View style={styles.timelineDotDrop} />
          </View>
          <View style={styles.addressContainer}>
            <View style={styles.addressItem}>
              <Text style={styles.addressLabel}>PICKUP</Text>
              <Text style={styles.addressValue} numberOfLines={1}>
                {item.pickup?.address || "Pickup location"}
              </Text>
            </View>
            <View style={styles.addressItem}>
              <Text style={styles.addressLabel}>DROP</Text>
              <Text style={styles.addressValue} numberOfLines={1}>
                {item.delivery?.address || "Drop-off location"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardFooter}>
          <Text style={styles.tripIdText}>ID: {(item._id || "").slice(-8).toUpperCase() || "N/A"}</Text>
          <View style={styles.fareContainer}>
            <Text style={styles.fareLabel}>Earnings (70%):</Text>
            <Text style={styles.fareAmount}>
              ₹{((item.fare || item.fareEstimate || 0) * 0.7).toFixed(2)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View>
      {/* Header Banner */}
      <LinearGradient
        colors={["#002D9C", "#0F62FE", "#458FFF"]}
        style={styles.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={styles.headerTitle}>My Trips</Text>
        <Text style={styles.headerSubtitle}>Manage and review your transit portfolio</Text>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stats.totalCount}</Text>
            <Text style={styles.statLabel}>Total Rides</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stats.completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>₹{stats.totalEarnings.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.statLabel}>Total Share</Text>
          </View>
        </View>
      </LinearGradient>
      
      <Text style={styles.sectionTitle}>Trip History</Text>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Feather name="calendar" size={48} color={isDark ? "#334155" : "#CBD5E1"} />
      <Text style={styles.emptyTitle}>No Trips Found</Text>
      <Text style={styles.emptySubtitle}>Go online to start receiving premium bookings!</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0F62FE" />
        </View>
      ) : (
        <FlatList
          data={trips}
          renderItem={renderTripCard}
          keyExtractor={(item, index) => item._id || `trip-${index}`}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={trips.length === 0 ? styles.listContentEmpty : styles.listContent}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          bounces={true}
          alwaysBounceVertical={true}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#0F62FE"
              colors={["#0F62FE"]}
            />
          }
        />
      )}
    </View>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";
  const bg = isDark ? "#0B0F19" : "#F8FAFC";
  const cardBg = isDark ? "#131926" : "#FFFFFF";
  const textPrimary = isDark ? "#E2E8F0" : "#1E293B";
  const textTitle = isDark ? "#FFFFFF" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#64748B";
  const borderColor = isDark ? "#1F2E4D" : "#E2E8F0";

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: bg,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: bg,
    },
    listContent: {
      paddingBottom: 120,
    },
    listContentEmpty: {
      paddingBottom: 120,
      flexGrow: 1,
    },
    headerGradient: {
      paddingTop: Platform.OS === "ios" ? 64 : 48,
      paddingBottom: 28,
      paddingHorizontal: 20,
      borderBottomLeftRadius: 32,
      borderBottomRightRadius: 32,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: "800",
      color: "#FFFFFF",
    },
    headerSubtitle: {
      fontSize: 14,
      color: "rgba(255, 255, 255, 0.8)",
      marginTop: 4,
      marginBottom: 20,
    },
    statsGrid: {
      flexDirection: "row",
      backgroundColor: "rgba(255, 255, 255, 0.1)",
      borderRadius: 20,
      padding: 16,
      gap: 12,
    },
    statBox: {
      flex: 1,
      alignItems: "center",
    },
    statVal: {
      fontSize: 20,
      fontWeight: "800",
      color: "#FFFFFF",
    },
    statLabel: {
      fontSize: 11,
      color: "rgba(255, 255, 255, 0.8)",
      marginTop: 4,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: textTitle,
      marginHorizontal: 20,
      marginTop: 24,
      marginBottom: 12,
    },
    tripCard: {
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 16,
      marginHorizontal: 20,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: "#0F172A",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 3,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    cardTypeRow: {
      flexDirection: "row",
      gap: 12,
      alignItems: "center",
    },
    iconWrapper: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: isDark ? "#1E293B" : "#EFF6FF",
      justifyContent: "center",
      alignItems: "center",
    },
    tripTypeLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: textTitle,
    },
    dateText: {
      fontSize: 11,
      color: textMuted,
      marginTop: 2,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: "700",
    },
    cardBody: {
      flexDirection: "row",
      marginVertical: 14,
      gap: 12,
    },
    timelineContainer: {
      alignItems: "center",
      paddingTop: 6,
    },
    timelineDotPickup: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#0F62FE",
    },
    timelineLine: {
      width: 1,
      flex: 1,
      backgroundColor: isDark ? "#334155" : "#E2E8F0",
      marginVertical: 4,
    },
    timelineDotDrop: {
      width: 8,
      height: 8,
      borderRadius: 2,
      backgroundColor: "#38BDF8",
    },
    addressContainer: {
      flex: 1,
      gap: 12,
    },
    addressItem: {},
    addressLabel: {
      fontSize: 9,
      fontWeight: "600",
      color: textMuted,
    },
    addressValue: {
      fontSize: 13,
      color: textPrimary,
      marginTop: 2,
    },
    cardDivider: {
      height: 1,
      backgroundColor: borderColor,
      marginVertical: 12,
    },
    cardFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    tripIdText: {
      fontSize: 12,
      fontWeight: "600",
      color: textMuted,
    },
    fareContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    fareLabel: {
      fontSize: 11,
      color: textMuted,
    },
    fareAmount: {
      fontSize: 15,
      fontWeight: "700",
      color: "#0F62FE",
    },
    emptyContainer: {
      alignItems: "center",
      paddingVertical: 60,
      gap: 12,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: textTitle,
    },
    emptySubtitle: {
      fontSize: 13,
      color: textMuted,
      textAlign: "center",
      paddingHorizontal: 40,
    },
    bookingTimeText: {
      fontSize: 11,
      color: "#0F62FE",
      fontWeight: "600",
      marginTop: 2,
    },
  });
};
