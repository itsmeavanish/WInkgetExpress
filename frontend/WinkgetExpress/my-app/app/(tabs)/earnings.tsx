import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  // Use SafeAreaView for mobile
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// Use lucide-react-native for mobile icons
import { MapPin, Circle, CalendarDays } from 'lucide-react-native';
// Restore original imports
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { captainTripApi } from '../../lib/api';
import AlertBox from '@/components/ui/AlertBox';
import LoadingSpinner from '@/components/LoadingSpinner';

// Define a type for the filter periods
type Period = 'today' | 'week' | 'month' | 'year' | 'total';

// --- New Color Theme ---
const Colors = {
  primary: '#10B981', // green
  accent: '#ECFDF5', // light green
  textDark: '#065F46', // dark green
  text: '#1F2937', // dark text
  mutedText: '#6B7280', // grey text
  background: '#F9FAFB', // light bg
  border: '#E5E7EB', // grey border
  card: '#FFFFFF', // white
  danger: '#DC2626',
  blue: '#2563EB',
  purple: '#7C3AED',
  orange: '#F59E0B',
  shadow: '#000000',
  textOnPrimary: '#FFFFFF', // White text on green bg
};
// --- End New Color Theme ---

// Define a basic interface for a Trip
interface Trip {
  _id: string;
  passengerName?: string; // Or passengerId
  createdAt: string; // ISO date string
  fare: number;
  pickupLocation?: {
    address?: string;
  };
  dropoffLocation?: {
    address?: string;
  };
  status: 'COMPLETED' | 'CANCELLED' | 'delivered' | 'accepted' | string;
}

export default function EarningsScreen() {
  const { captain } = useAuth();
  const { setNavbarVisible } = useNavbar();
  const lastScrollY = useRef(0);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [earnings, setEarnings] = useState({
    today: 0,
    week: 0,
    month: 0,
    year: 0,
    total: 0,
  });
  const [walletBalance, setWalletBalance] = useState(0);
  const [transfersLeft, setTransfersLeft] = useState(3);

  const [trips, setTrips] = useState<Trip[]>([]);

  const [filterPeriod, setFilterPeriod] = useState<Period>('week');
  const [showFilter, setShowFilter] = useState(false);

  // Helper to get start date for filtering
 // --- Accurate Date Range Helper --- //
const getStartDate = (period: Period): Date => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000); // ensure local
  const start = new Date(local);

  switch (period) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;

    case 'week': {
      const day = start.getDay(); // Sunday = 0
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Monday start
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);
      break;
    }

    case 'month':
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      break;

    case 'year':
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      break;

    case 'total':
      return new Date(0);
  }

  return start;
};


  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      let balanceResponse: any = null;
      let tripsResponse: any = null;

      // Fetch wallet balance
      try {
        balanceResponse = await captainTripApi.getWalletBalance();
      } catch (err: any) {
        console.error('[EARNINGS] Error fetching wallet balance:', err?.response?.data || err?.message || err);
        balanceResponse = { data: null };
      }

      // Fetch trips
      try {
        tripsResponse = await captainTripApi.getAllTrips();
        console.log('[EARNINGS] Trips response:', tripsResponse);
      } catch (err: any) {
        console.error('[EARNINGS] Error fetching trips:', err?.response?.data || err?.message || err);
        tripsResponse = { data: null };
      }

      const calculatedEarnings = {
        today: 0,
        week: 0,
        month: 0,
        year: 0,
        total: 0,
      };

      // Parse trips data - handle different response structures
      let tripsData: any[] = [];
      
      if (tripsResponse?.data) {
        // Try different possible response structures
        if (Array.isArray(tripsResponse.data)) {
          tripsData = tripsResponse.data;
        } else if (Array.isArray(tripsResponse.data.data)) {
          tripsData = tripsResponse.data.data;
        } else if (Array.isArray(tripsResponse.data.trips)) {
          tripsData = tripsResponse.data.trips;
          console.log('[EARNINGS] Using tripsResponse.data.trips with length:', tripsData);
        } else if (tripsResponse.data.results && Array.isArray(tripsResponse.data.results)) {
          tripsData = tripsResponse.data.results;
        }
      }


      if (Array.isArray(tripsData) && tripsData.length > 0) {
        // Normalize trip data structure
        const normalizedTrips = tripsData.map((trip: any) => ({
  _id: trip._id || trip.id || '',
  createdAt: trip.createdAt || new Date().toISOString(),
  updatedAt: trip.updatedAt || trip.createdAt || new Date().toISOString(),
  fare: Number(trip.fare || trip.fareEstimate || 0),
  pickupLocation: {
    address: trip.pickup?.address || 'Unknown Pickup',
  },
  dropoffLocation: {
    address: trip.delivery?.address || 'Unknown Dropoff',
  },
  status: trip.status || 'unknown',
}));


        setTrips(normalizedTrips);

        const startOfToday = getStartDate('today');
        const startOfWeek = getStartDate('week');
        const startOfMonth = getStartDate('month');
        const startOfYear = getStartDate('year');

        const completedTrips = normalizedTrips.filter(
          (trip: any) =>
            trip.status === 'delivered' || 
            trip.status === 'COMPLETED' ||
            trip.status === 'completed'
        );


       for (const trip of completedTrips) {
  try {
    const tripDateUTC = new Date(trip.createdAt);
    const localTripDate = new Date(tripDateUTC.getTime() - tripDateUTC.getTimezoneOffset() * 60000);
    const fare = Number(trip.fare) || 0;

    calculatedEarnings.total += fare;

    if (localTripDate >= startOfYear) {
      calculatedEarnings.year += fare;
      if (localTripDate >= startOfMonth) {
        calculatedEarnings.month += fare;
        if (localTripDate >= startOfWeek) {
          calculatedEarnings.week += fare;
          if (localTripDate >= startOfToday) {
            calculatedEarnings.today += fare;
          }
        }
      }
    }
  } catch (e) {
    console.warn('[EARNINGS] Error processing trip:', e, trip);
  }
}

        setEarnings(calculatedEarnings);
      } else {
        console.log('[EARNINGS] No trips found or invalid data structure');
        setEarnings(calculatedEarnings);
        setTrips([]);
      }

      // Parse wallet balance
      if (balanceResponse?.data) {
        const balanceData = balanceResponse.data.data || balanceResponse.data;
        setWalletBalance(Number(balanceData.balance) || 0);
        setTransfersLeft(Number(balanceData.transfersLeft) || 3);
      } else {
        setWalletBalance(0);
        setTransfersLeft(3);
      }
    } catch (error: any) {
      console.error('[EARNINGS] Error fetching dashboard data:', error?.response?.data || error?.message || error);
      setEarnings({ today: 0, week: 0, month: 0, year: 0, total: 0 });
      setWalletBalance(0);
      setTransfersLeft(3);
      setTrips([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchDashboardData();
  };

const filteredTrips = useMemo(() => {
  if (!trips?.length) return [];

  const toLocal = (iso: string) => {
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  };

  const now = new Date();
  const startDate = getStartDate(filterPeriod);
  const completedStatuses = ['delivered', 'completed', 'success', 'done'];

  const filtered = trips.filter((trip) => {
    const status = (trip.status || '').toLowerCase();
    if (!completedStatuses.includes(status)) return false;

    // Use updatedAt for completed trips, fallback to createdAt
    const dateField = trip.updatedAt || trip.createdAt;
    const tripDate = toLocal(dateField);

    if (filterPeriod === 'total') return true;

    return tripDate >= startDate && tripDate <= now;
  });

  // Sort most recent first
  return filtered.sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt).getTime() -
      new Date(a.updatedAt || a.createdAt).getTime()
  );
}, [trips, filterPeriod]);


  // Helper to format labels
  const getPeriodLabel = (period: Period): string => {
    switch (period) {
      case 'today':
        return 'Today';
      case 'week':
        return 'This Week';
      case 'month':
        return 'This Month';
      case 'year':
        return 'This Year';
      case 'total':
        return 'All Time';
    }
  };

  // Helper to format date strings (shortened version for new design)
  const formatTripDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
    } catch (e) {
      return dateString.split('T')[0];
    }
  };

  if (loading && !isRefreshing) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }
console.log('Filtered Trips:', earnings);
  const displayedEarning = (earnings[filterPeriod] || 0);
  const periodLabel = getPeriodLabel(filterPeriod);
  const filterOptions: Period[] = ['today', 'week', 'month', 'year', 'total'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Blue Banner Header */}
      <View style={styles.blueBanner}>
        <Text style={styles.bannerTitle}>Earnings</Text>
        <Text style={styles.bannerSubtitle}>Track your income and trip history</Text>
      </View>

      <ScrollView
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
          />
        }
        onScroll={(event) => {
          const currentScrollY = event.nativeEvent.contentOffset.y;
          if (currentScrollY < 10) {
            setNavbarVisible(true);
          } else if (currentScrollY > lastScrollY.current) {
            setNavbarVisible(false);
          } else if (currentScrollY < lastScrollY.current) {
            setNavbarVisible(true);
          }
          lastScrollY.current = currentScrollY;
        }}
        scrollEventThrottle={16}
      >
        {/* --- Top Stats Grid --- */}
        <View style={styles.topStatsGrid}>
          {/* Removed Wallet Card, this is now the only card */}
          <View style={[styles.statCard, { borderLeftColor: Colors.teal, backgroundColor: '#F0FDFA' }]}>
            <View style={styles.statCardRow}>
              <Text style={styles.statCardEmojiIcon}>📈</Text>
              <View style={styles.statCardContent}>
                <Text style={styles.statCardTitle}>Total All-Time Earnings</Text>
                <Text style={[styles.statCardAmount, { color: Colors.teal }]}>
                  ₹{earnings.total.toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* --- Earnings Summary Card (Filtered) --- */}
        <View
          style={[
            styles.summaryCard,
            { borderLeftColor: Colors.indigo }, // Indigo accent
            showFilter && styles.summaryCardOpen,
          ]}
        >
          <View style={styles.summaryHeader}>
            <Text style={styles.summaryTitle}>{periodLabel} Earnings</Text>
            <View style={styles.filterAnchor}>
              <Pressable
                style={styles.filterButton}
                onPress={() => setShowFilter((v) => !v)}
              >
                <Text style={styles.filterButtonText}>
                  {periodLabel} ▾
                </Text>
              </Pressable>
              {showFilter && (
                <View style={styles.dropdownMenu}>
                  {filterOptions.map((p) => (
                    <Pressable
                      key={p}
                      style={[
                        styles.filterMenuItem,
                        filterPeriod === p && styles.filterMenuItemActive,
                      ]}
                      onPress={() => {
                        setFilterPeriod(p);
                        setShowFilter(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.filterMenuItemText,
                          filterPeriod === p &&
                            styles.filterMenuItemTextActive,
                        ]}
                      >
                        {getPeriodLabel(p)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>
          <View style={styles.summaryContent}>
            <Text style={[styles.summaryAmount, { color: Colors.indigo }]}>
              ₹{displayedEarning}
            </Text>
            <Text style={styles.summarySubtext}>
              {filteredTrips.length} completed trips
            </Text>
          </View>
        </View>

        {/* --- NEW Trip History Section --- */}
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Trip History ({periodLabel})</Text>
          <Text style={styles.historyCount}>{filteredTrips.length} trips</Text>
        </View>

        {filteredTrips.length === 0 ? (
          <View style={styles.emptyState}>
            <AlertBox
              title="No Trips Found"
              message={"You haven't completed any trips in this period. Try changing the filter to a wider range."}
              variant="info"
            />
          </View>
        ) : (
          <View style={styles.tripListContainer}>
            {filteredTrips.map((trip: Trip) => (
              <Pressable key={trip._id} style={styles.tripItem}>
                {/* 1. Header (Fare & Date) */}
                <View style={styles.tripHeader}>
                  <Text style={styles.tripFare}>
                    ₹{(trip.fare || 0).toFixed(2)}
                  </Text>
                  <View style={styles.tripDateContainer}>
                    <CalendarDays size={14} color={Colors.mutedText} />
                    <Text style={styles.tripDate}>
                      {formatTripDate(trip.createdAt)}
                    </Text>
                  </View>
                </View>

                {/* 2. Body (Timeline & Address) */}
                <View style={styles.tripBody}>
                  <View style={styles.tripTimelineGutter}>
                    <Circle
                      size={16}
                      color={Colors.primary}
                      fill={Colors.primary}
                    />
                    <View style={styles.tripTimelineConnector} />
                    <MapPin size={16} color={Colors.mutedText} strokeWidth={2.5} />
                  </View>
                  <View style={styles.tripContent}>
                    <Text style={styles.tripAddress} numberOfLines={1}>
                      {trip.pickupLocation?.address || trip.pickup?.address || 'Unknown Pickup'}
                    </Text>
                    <Text
                      style={[styles.tripAddress, styles.tripAddressDropoff]}
                      numberOfLines={1}
                    >
                      {trip.dropoffLocation?.address || trip.dropoff?.address || trip.delivery?.address || 'Unknown Dropoff'}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Bottom padding for scroll */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// --- React Native StyleSheet ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.blue,
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  blueBanner: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: Colors.indigo,
    minHeight: 120,
  },
  bannerTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
  },

  // --- Top Stats Grid ---
  topStatsGrid: {
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 24, // Increased spacing
  },
  statCard: {
    // This card is now full-width, no flex: 1 needed
    backgroundColor: Colors.card,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 5,
  },
  statCardIcon: {
    marginBottom: 8,
  },
  statCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  statCardEmojiIcon: {
    fontSize: 32, // Emoji icon
  },
  statCardContent: {
    flex: 1,
  },
  statCardTitle: {
    fontSize: 15,
    color: Colors.mutedText,
    fontWeight: '500',
    marginBottom: 4,
  },
  statCardAmount: {
    fontSize: 28,
    fontWeight: 'bold',
  },

  // --- Filterable Summary Card ---
  filterAnchor: {
    position: 'relative',
    zIndex: 101,
  },
  filterButton: {
    backgroundColor: Colors.background,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterButtonText: {
    color: Colors.textDark, // Changed to darker text
    fontWeight: '600',
    fontSize: 15,
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 6,
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    zIndex: 100,
    elevation: 12,
    width: 150,
  },
  filterMenuItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.card,
  },
  filterMenuItemActive: {
    backgroundColor: Colors.accent,
  },
  filterMenuItemText: {
    color: Colors.mutedText,
    fontSize: 15,
    fontWeight: '600',
  },
  filterMenuItemTextActive: {
    color: Colors.primary, // Keep this green
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: Colors.card,
    marginHorizontal: 20,
    marginBottom: 24, // Consistent spacing
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 2,
    minHeight: 90,
    borderLeftWidth: 5,
    // borderLeftColor set dynamically
  },
  summaryCardOpen: {
    paddingBottom: 20,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 20,
    color: Colors.text,
    fontWeight: '700',
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    // color set dynamically (to blue)
  },
  summaryContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingTop: 12,
    paddingBottom: 12,
  },
  summarySubtext: {
    fontSize: 16,
    color: Colors.mutedText,
    marginTop: 4,
    fontWeight: '500',
  },

  // --- NEW Trip History Styles ---
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 16,
  },
  historyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.text,
  },
  historyCount: {
    fontSize: 15,
    color: Colors.mutedText,
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  tripListContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  // --- Improved Trip Item ---
  tripItem: {
    backgroundColor: Colors.card,
    padding: 16, // More padding
    borderRadius: 16, // More rounded
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 }, // Softer shadow
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3, // Softer elevation
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16, // Space between header and body
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: 12,
  },
  tripBody: {
    flexDirection: 'row',
  },
  tripTimelineGutter: {
    alignItems: 'center',
    marginRight: 12, // Use margin for spacing
  },
  tripTimelineConnector: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.border,
    marginVertical: 4,
    minHeight: 20, // Ensure connector has height
  },
  tripContent: {
    flex: 1,
    paddingTop: 0, // Align with top icon
  },
  tripAddress: {
    fontSize: 15, // Slightly smaller for balance
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  tripAddressDropoff: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.mutedText,
    marginTop: 18, // Space for the connector
  },
  tripFare: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.primary,
  },
  tripDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6, // Use gap
  },
  tripDate: {
    fontSize: 14, // Slightly larger date
    color: Colors.mutedText,
    fontWeight: '500',
  },
  // --- End of Improved Trip Item ---

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 17,
    color: "#007AFF",
  },
});