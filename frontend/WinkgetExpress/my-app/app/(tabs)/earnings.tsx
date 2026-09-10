import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  TouchableOpacity,
  RefreshControl,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Circle, CalendarDays, ChevronRight, ChevronDown, Crown } from 'lucide-react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle as SvgCircle, Path, Line as SvgLine } from "react-native-svg";
// Restore original imports
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { captainTripApi } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AlertBox from '@/components/ui/AlertBox';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Radius, Spacing } from '../../constants/colors';
import { Fonts } from '../../constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { useThemeStyles } from '../../hooks/use-theme-styles';
import { useScrollNavbar } from '../../hooks/use-scroll-navbar';
import { useFocusEffect } from 'expo-router';

// Define a type for the filter periods
type Period = 'today' | 'week' | 'month' | 'year' | 'total';

const formatCurrency = (value: number | string | null | undefined) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// --- Quiet Luxury Core Palette ---
const Colors = {
  primary: '#121212',         // Deep Obsidian
  accent: '#2C3E50',          // Slate Navy
  textDark: '#1A1A1A',        // Midnight Gray
  text: '#1A1A1A',            // Midnight Gray body
  mutedText: '#8C8C8C',       // Taupe Gray captions/metadata
  background: '#FDFDFB',      // Ivory Silk canvas
  border: '#E3E1DC',          // Champagne Mist/Taupe subtle lines
  card: '#F7F5F0',            // Champagne Mist surfaces
  danger: '#B03A2E',
  blue: '#2C3E50',            // Slate Navy
  purple: '#B8860B',          // Burnished Gold
  orange: '#B8860B',          // Burnished Gold
  shadow: 'rgba(18, 18, 18, 0.02)',
  textOnPrimary: '#FDFDFB',
  white: '#FFFFFF',
};

// Define a basic interface for a Trip
interface Trip {
  _id: string;
  passengerName?: string;
  createdAt: string;
  updatedAt?: string;
  fare: number;
  pickupLocation?: {
    address?: string;
  };
  dropoffLocation?: {
    address?: string;
  };
  pickup?: {
    address?: string;
  };
  dropoff?: {
    address?: string;
  };
  delivery?: {
    address?: string;
  };
  status: 'COMPLETED' | 'CANCELLED' | 'delivered' | 'accepted' | string;
}

const StandardLogo = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 4 }}>
    <Svg width="28" height="24" viewBox="0 0 24 24" fill="none">
      <Path d="M2 5L7 19L12 9L17 19L22 5" stroke="#B8860B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M2 5L7 19L10 13" stroke="#27AE60" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <View style={{ flexDirection: 'column' }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: '#121212', letterSpacing: -0.5, lineHeight: 18 }}>Winkget</Text>
      <Text style={{ fontSize: 10, fontWeight: '700', color: '#B8860B', letterSpacing: 0.5, marginTop: -3, lineHeight: 10 }}>Express</Text>
    </View>
  </View>
);

export default function EarningsScreen() {
  const { captain } = useAuth();
  const { setNavbarVisible } = useNavbar();
  const { theme, isDark } = useAppTheme();
  const styles = useThemeStyles(getStyles);
  const { handleScroll } = useScrollNavbar();
  const insets = useSafeAreaInsets();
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
  const [tripCounts, setTripCounts] = useState({ today: 0, week: 0, month: 0, year: 0, total: 0 });

  const [trips, setTrips] = useState<Trip[]>([]);
  const [filterPeriod, setFilterPeriod] = useState<Period>('week');

  // --- Accurate Date Range Helper (uses UTC to match backend) --- //
  const getStartDate = (period: Period): Date => {
    const now = new Date();

    switch (period) {
      case 'today':
        return new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          0, 0, 0, 0
        ));
      case 'week': {
        const start = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          0, 0, 0, 0
        ));
        const day = start.getUTCDay();
        start.setUTCDate(start.getUTCDate() - day + (day === 0 ? -6 : 1));
        return start;
      }
      case 'month':
        return new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          1,
          0, 0, 0, 0
        ));
      case 'year':
        return new Date(Date.UTC(
          now.getUTCFullYear(),
          0,
          1,
          0, 0, 0, 0
        ));
      case 'total':
        return new Date(0); // Epoch
    }
  };

  const fetchDashboardData = useCallback(async (showFullLoader = false) => {
    try {
      if (showFullLoader) setLoading(true);

      // Fire all 3 requests in parallel for maximum speed
      const [balanceResult, earningsResult, tripsResult] = await Promise.allSettled([
        captainTripApi.getWalletBalance(),
        captainTripApi.getEarnings(),
        captainTripApi.getAllTrips(),
      ]);

      // 1. Use backend earnings aggregation (fast, indexed) as primary source
      const calculatedEarnings = {
        today: 0,
        week: 0,
        month: 0,
        year: 0,
        total: 0,
      };

      let backendEarningsValid = false;
      if (earningsResult.status === 'fulfilled') {
        const earningsData = earningsResult.value?.data?.data;
        if (earningsData) {
          calculatedEarnings.today = Number(earningsData.today || 0);
          calculatedEarnings.week = Number(earningsData.week || 0);
          calculatedEarnings.month = Number(earningsData.month || 0);
          calculatedEarnings.total = Number(earningsData.total || 0);
          calculatedEarnings.year = calculatedEarnings.total;
          backendEarningsValid = calculatedEarnings.total > 0;
          setTripCounts({
            today: Number(earningsData.tripsToday || 0),
            week: Number(earningsData.tripsWeek || 0),
            month: Number(earningsData.tripsMonth || 0),
            year: Number(earningsData.tripsTotal || 0),
            total: Number(earningsData.tripsTotal || 0),
          });
        }
      }

      // 2. Process trips list for the transaction history
      let tripsData: any[] = [];
      if (tripsResult.status === 'fulfilled') {
        const tripsResponse = tripsResult.value;
        if (tripsResponse?.data) {
          if (Array.isArray(tripsResponse.data)) {
            tripsData = tripsResponse.data;
          } else if (Array.isArray(tripsResponse.data.data)) {
            tripsData = tripsResponse.data.data;
          } else if (Array.isArray(tripsResponse.data.trips)) {
            tripsData = tripsResponse.data.trips;
          } else if (tripsResponse.data.results && Array.isArray(tripsResponse.data.results)) {
            tripsData = tripsResponse.data.results;
          }
        }
      }

      if (Array.isArray(tripsData) && tripsData.length > 0) {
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

        // If backend earnings failed or returned all zeros despite trips existing, fall back to client-side calculation
        if (!backendEarningsValid) {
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

          const counts = { today: 0, week: 0, month: 0, year: 0, total: 0 };
          counts.total = completedTrips.length;

          for (const trip of completedTrips) {
            try {
              // Use UTC date directly to match backend calculations
              const tripDate = new Date(trip.createdAt);
              const fare = (Number(trip.fare) || 0) * 0.7;

              calculatedEarnings.total += fare;

              if (tripDate >= startOfYear) {
                calculatedEarnings.year += fare;
                counts.year++;
                if (tripDate >= startOfMonth) {
                  calculatedEarnings.month += fare;
                  counts.month++;
                  if (tripDate >= startOfWeek) {
                    calculatedEarnings.week += fare;
                    counts.week++;
                    if (tripDate >= startOfToday) {
                      calculatedEarnings.today += fare;
                      counts.today++;
                    }
                  }
                }
              }
            } catch (e) {
              // Skip malformed trips
            }
          }
          setTripCounts(counts);
        }

        setEarnings(calculatedEarnings);
      } else {
        setEarnings(calculatedEarnings);
        setTrips([]);
      }

      // 3. Wallet balance
      // A genuine ₹0 wallet is valid — trust any successful backend
      // response; only fall back to computed earnings when the request
      // itself failed (balanceResult rejected).
      if (balanceResult.status === 'fulfilled') {
        const balanceData = balanceResult.value?.data?.data || balanceResult.value?.data;
        const bal = Number(balanceData?.balance);
        setWalletBalance(Number.isFinite(bal) ? bal : 0);
        setTransfersLeft(Number(balanceData?.transfersLeft) || 3);
      } else {
        // Fallback: compute wallet from total earnings
        setWalletBalance(calculatedEarnings.total);
        setTransfersLeft(3);
      }
    } catch (error: any) {
      // console.error('[EARNINGS] Error fetching data:', error);
      setEarnings({ today: 0, week: 0, month: 0, year: 0, total: 0 });
      setWalletBalance(0);
      setTransfersLeft(3);
      setTrips([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Listen for real-time stats updates from socket to refresh earnings instantly
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatsUpdate = () => {
      fetchDashboardData(false);
    };
    socket.on('stats:updated', handleStatsUpdate);
    return () => {
      socket.off('stats:updated', handleStatsUpdate);
    };
  }, [fetchDashboardData]);

  // Refresh data and show navbar when this screen is focused
  const isFirstLoad = useRef(true);
  useFocusEffect(
    useCallback(() => {
      setNavbarVisible(true);
      // Show full loading spinner only on initial load, not on re-focus
      fetchDashboardData(isFirstLoad.current);
      isFirstLoad.current = false;
      return () => {
        setNavbarVisible(true);
      };
    }, [setNavbarVisible, fetchDashboardData])
  );

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  const filteredTrips = useMemo(() => {
    if (!trips?.length) return [];

    const now = new Date();
    const startDate = getStartDate(filterPeriod);
    const completedStatuses = ['delivered', 'completed', 'success', 'done'];

    const filtered = trips.filter((trip) => {
      const status = (trip.status || '').toLowerCase();
      if (!completedStatuses.includes(status)) return false;

      const dateField = trip.updatedAt || trip.createdAt;
      const tripDate = new Date(dateField); // Use UTC directly

      if (filterPeriod === 'total') return true;

      return tripDate >= startDate && tripDate <= now;
    });

    return filtered.sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
    );
  }, [trips, filterPeriod]);

  const weeklyDailyEarnings = useMemo(() => {
    const daily = [0, 0, 0, 0, 0, 0, 0]; // Mon to Sun
    const startOfWeek = getStartDate('week');
    const completedStatuses = ['delivered', 'completed', 'success', 'done'];

    for (const trip of trips) {
      const status = (trip.status || '').toLowerCase();
      if (!completedStatuses.includes(status)) continue;

      const tripDate = new Date(trip.createdAt); // Use UTC directly

      if (tripDate >= startOfWeek) {
        let dayIndex = tripDate.getUTCDay() - 1; // Use UTC day
        if (dayIndex === -1) dayIndex = 6; // Sunday

        if (dayIndex >= 0 && dayIndex < 7) {
          daily[dayIndex] += Number(trip.fare || 0) * 0.7; // Factor in 70% share
        }
      }
    }
    
    const sum = daily.reduce((a, b) => a + b, 0);
    if (sum === 0) {
      return [0, 0, 0, 0, 0, 0, 0];
    }
    
    return daily;
  }, [trips]);

  const chartData = useMemo(() => {
    const completedStatuses = ['delivered', 'completed', 'success', 'done'];

    const getTripLocalDate = (trip: Trip) => {
      const d = new Date(trip.createdAt);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    };

    if (filterPeriod === 'today') {
      const segments = [0, 0, 0, 0, 0]; // 6AM-10AM, 10AM-2PM, 2PM-6PM, 6PM-10PM, 10PM-6AM
      const startOfToday = getStartDate('today');

      for (const trip of trips) {
        const status = (trip.status || '').toLowerCase();
        if (!completedStatuses.includes(status)) continue;

        const tripDate = getTripLocalDate(trip);
        if (tripDate >= startOfToday) {
          const hour = tripDate.getHours();
          if (hour >= 6 && hour < 10) segments[0] += (trip.fare || 0) * 0.7;
          else if (hour >= 10 && hour < 14) segments[1] += (trip.fare || 0) * 0.7;
          else if (hour >= 14 && hour < 18) segments[2] += (trip.fare || 0) * 0.7;
          else if (hour >= 18 && hour < 22) segments[3] += (trip.fare || 0) * 0.7;
          else segments[4] += (trip.fare || 0) * 0.7;
        }
      }

      const totalToday = segments.reduce((a, b) => a + b, 0);
      const labels = ["6AM-10AM", "10AM-2PM", "2PM-6PM", "6PM-10PM", "10PM-6AM"];
      if (totalToday === 0) {
        return labels.map((label) => ({
          label,
          value: 0,
          percent: 0
        }));
      }

      const maxVal = Math.max(...segments);
      return labels.map((label, idx) => ({
        label,
        value: segments[idx],
        percent: maxVal > 0 ? (segments[idx] / maxVal) * 100 : 0
      }));
    }

    if (filterPeriod === 'week') {
      const daily = [0, 0, 0, 0, 0, 0, 0];
      const startOfWeek = getStartDate('week');

      for (const trip of trips) {
        const status = (trip.status || '').toLowerCase();
        if (!completedStatuses.includes(status)) continue;

        const tripDate = getTripLocalDate(trip);
        if (tripDate >= startOfWeek) {
          let dayIndex = tripDate.getDay() - 1;
          if (dayIndex === -1) dayIndex = 6;
          if (dayIndex >= 0 && dayIndex < 7) {
            daily[dayIndex] += (trip.fare || 0) * 0.7;
          }
        }
      }

      const totalWeek = daily.reduce((a, b) => a + b, 0);
      const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      if (totalWeek === 0) {
        return labels.map((label) => ({
          label,
          value: 0,
          percent: 0
        }));
      }

      const maxVal = Math.max(...daily);
      return labels.map((label, idx) => ({
        label,
        value: daily[idx],
        percent: maxVal > 0 ? (daily[idx] / maxVal) * 100 : 0
      }));
    }

    if (filterPeriod === 'month') {
      const weekly = [0, 0, 0, 0];
      const startOfMonth = getStartDate('month');

      for (const trip of trips) {
        const status = (trip.status || '').toLowerCase();
        if (!completedStatuses.includes(status)) continue;

        const tripDate = getTripLocalDate(trip);
        if (tripDate >= startOfMonth) {
          const date = tripDate.getDate();
          if (date >= 1 && date <= 7) weekly[0] += (trip.fare || 0) * 0.7;
          else if (date >= 8 && date <= 14) weekly[1] += (trip.fare || 0) * 0.7;
          else if (date >= 15 && date <= 21) weekly[2] += (trip.fare || 0) * 0.7;
          else weekly[3] += (trip.fare || 0) * 0.7;
        }
      }

      const totalMonth = weekly.reduce((a, b) => a + b, 0);
      const labels = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];
      if (totalMonth === 0) {
        return labels.map((label) => ({
          label,
          value: 0,
          percent: 0
        }));
      }

      const maxVal = Math.max(...weekly);
      return labels.map((label, idx) => ({
        label,
        value: weekly[idx],
        percent: maxVal > 0 ? (weekly[idx] / maxVal) * 100 : 0
      }));
    }

    if (filterPeriod === 'year' || filterPeriod === 'total') {
      const segments = [0, 0, 0, 0, 0, 0];
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const labels = [];

      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        labels.push(monthNames[d.getMonth()]);
      }

      for (const trip of trips) {
        const status = (trip.status || '').toLowerCase();
        if (!completedStatuses.includes(status)) continue;

        const tripDate = getTripLocalDate(trip);
        const tripMonth = tripDate.getMonth();
        const tripYear = tripDate.getFullYear();

        for (let idx = 0; idx < 6; idx++) {
          const checkDate = new Date();
          checkDate.setMonth(checkDate.getMonth() - (5 - idx));
          if (tripMonth === checkDate.getMonth() && tripYear === checkDate.getFullYear()) {
            segments[idx] += (trip.fare || 0) * 0.7;
            break;
          }
        }
      }

      const totalYear = segments.reduce((a, b) => a + b, 0);
      if (totalYear === 0) {
        return labels.map((label) => ({
          label,
          value: 0,
          percent: 0
        }));
      }

      const maxVal = Math.max(...segments);
      return labels.map((label, idx) => ({
        label,
        value: segments[idx],
        percent: maxVal > 0 ? (segments[idx] / maxVal) * 100 : 0
      }));
    }

    return [];
  }, [trips, filterPeriod]);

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

  const formatTripDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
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

  const displayedEarning = (earnings[filterPeriod] || 0);
  const periodLabel = getPeriodLabel(filterPeriod);
  const filterOptions: Period[] = ['today', 'week', 'month', 'year', 'total'];

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={{ paddingBottom: 110 }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        {/* Total Earnings Card */}
        <LinearGradient
          colors={['#002D9C', '#0F62FE', '#458FFF']}
          style={styles.totalEarningsCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.headerTitle}>Earnings</Text>
          <Text style={styles.headerSubtitle}>Overview for {filterPeriod}</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{formatCurrency(earnings[filterPeriod])}</Text>
              <Text style={styles.statLabel}>Total Payout</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{tripCounts[filterPeriod] || filteredTrips.length || 0}</Text>
              <Text style={styles.statLabel}>Trips</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>
                {formatCurrency((tripCounts[filterPeriod] || filteredTrips.length || 0) > 0
                  ? (earnings[filterPeriod] || 0) / (tripCounts[filterPeriod] || filteredTrips.length)
                  : 0)}
              </Text>
              <Text style={styles.statLabel}>Avg / Trip</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {(['today', 'week', 'month', 'year'] as Period[]).map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => setFilterPeriod(p)}
              style={[styles.tabBtn, filterPeriod === p && styles.tabBtnActive]}
            >
              <Text style={[styles.tabBtnText, filterPeriod === p && styles.tabBtnTextActive]}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Bar Chart Section */}
        <View style={styles.chartSection}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>{periodLabel} Earnings</Text>
            <Text style={styles.chartSubtitle}>
              Avg {formatCurrency(displayedEarning /
                (filterPeriod === 'today' ? 24 :
                 filterPeriod === 'week' ? 7 :
                 filterPeriod === 'month' ? 4 :
                 filterPeriod === 'year' ? 12 : 6))}/
              {filterPeriod === 'today' ? 'hour' : 
               filterPeriod === 'week' ? 'day' : 
               filterPeriod === 'month' ? 'week' : 'month'}
            </Text>
          </View>
          <View style={styles.chartPlaceholder}>
            <View style={styles.barContainer}>
              {chartData.map((data, index) => (
                <View 
                  key={index} 
                  style={[
                    styles.bar, 
                    { 
                      height: `${Math.max(12, data.percent)}%`,
                      width: `${70 / chartData.length}%`,
                      backgroundColor: isDark ? '#60A5FA' : '#0F62FE',
                      borderTopLeftRadius: 6,
                      borderTopRightRadius: 6,
                    }
                  ]}
                >
                  <Text style={styles.barTopValText}>{formatCurrency(data.value)}</Text>
                  <Text style={styles.barLabel}>{data.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Breakdown Section */}
        <View style={styles.breakdownSection}>
          <Text style={styles.breakdownTitle}>Breakdown</Text>
          <View style={styles.breakdownGrid}>
            <View style={styles.breakdownCard}>
              <Feather name="briefcase" size={16} color={isDark ? '#60A5FA' : '#0F62FE'} />
              <Text style={styles.breakdownLabel}>Your earnings (70%)</Text>
              <Text style={styles.breakdownVal}>{formatCurrency(displayedEarning)}</Text>
            </View>
            <View style={styles.breakdownCard}>
              <Feather name="truck" size={16} color="#64748B" />
              <Text style={styles.breakdownLabel}>Trips completed</Text>
              <Text style={styles.breakdownVal}>{tripCounts[filterPeriod] || filteredTrips.length}</Text>
            </View>
          </View>

          <LinearGradient
            colors={isDark ? ['#3B82F6', '#1E3A8A'] : ['#0F62FE', '#002D9C']}
            style={styles.netIncomeCard}
            start={{x:0, y:0}}
            end={{x:1, y:1}}
          >
            <View>
              <Text style={styles.netIncomeLabel}>Wallet balance</Text>
              <Text style={styles.netIncomeVal}>{formatCurrency(walletBalance)}</Text>
            </View>
            <View>
              <Text style={{color: 'rgba(255,255,255,0.7)', fontSize: 11}}>{transfersLeft} transfers left</Text>
            </View>
          </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";
  const bg = isDark ? "#0B0F19" : "#FDFDFB";
  const cardBg = isDark ? "#131926" : "#FFFFFF";
  const textPrimary = isDark ? "#E2E8F0" : "#121212";
  const textTitle = isDark ? "#FFFFFF" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#8C8C8C";
  const borderColor = isDark ? "#1F2E4D" : "#EAEAEA";
  const innerBorder = isDark ? "#1A2333" : "#F0F0F0";
  const highlightBg = isDark ? "#1C263F" : "#F4F8FD";
  const inputBg = isDark ? "#1E293B" : "#F8FAFC";

  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: bg,
  },
  scrollContainer: {
    flex: 1,
  },
  headerGradient: {
    paddingTop: 64,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomWidth: 0.8,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftHeader: {
    flex: 1,
  },
  rightHeader: {
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  eliteBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  verifiedCaptainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 4,
  },
  verifiedCaptainText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Fonts.sans,
    letterSpacing: 0.5,
  },
  goldMemberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 4,
  },
  goldMemberText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Fonts.sans,
    letterSpacing: 0.5,
  },
  profileName: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    fontFamily: Fonts.serif,
  },
  profileSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 4,
    fontFamily: Fonts.sans,
    fontWeight: '500',
  },
  ratingBadge: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    gap: 6,
  },
  ratingValue: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  statGridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 0.8,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  statGridItem: {
    flex: 1,
    alignItems: 'center',
  },
  statGridLabelHeader: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.6)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statGridValHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statGridValBlue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  verticalDividerHeader: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  statGridValGreen: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1A73E8',
  },
  statGridValGold: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B8860B',
  },
  verticalDivider: {
    width: 1,
    height: 32,
    backgroundColor: borderColor,
  },
  weeklyEarningsCard: {
    backgroundColor: cardBg,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: borderColor,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0.2 : 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  weeklyEarningsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  weeklyEarningsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: textPrimary,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: borderColor,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: cardBg,
  },
  dropdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: textPrimary,
  },
  chartContainer: {
    flexDirection: 'row',
    height: 160,
    alignItems: 'stretch',
    marginBottom: 16,
  },
  yAxisContainer: {
    width: 32,
    justifyContent: 'space-between',
    paddingVertical: 14,
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  yAxisLabel: {
    fontSize: 10,
    color: textMuted,
    fontWeight: '600',
  },
  chartArea: {
    flex: 1,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  gridLinesContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingVertical: 20,
    zIndex: 1,
  },
  gridLinesSolid: {
    height: 1,
    backgroundColor: borderColor,
  },
  gridLineDashed: {
    height: 1,
    borderWidth: 0.5,
    borderColor: borderColor,
    borderStyle: 'dashed',
  },
  gridLineSolid: {
    height: 1,
    backgroundColor: borderColor,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: '100%',
    zIndex: 2,
    paddingBottom: 24,
  },
  chartColumn: {
    alignItems: 'center',
    width: '12%',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barTopValText: {
    position: 'absolute',
    top: -16,
    alignSelf: 'center',
    fontSize: 8,
    fontWeight: '700',
    color: isDark ? '#60A5FA' : '#0F62FE',
    textAlign: 'center',
    width: '200%',
  },
  barTrack: {
    flex: 1,
    width: 14,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  barFillBlue: {
    width: '100%',
    backgroundColor: isDark ? '#60A5FA' : '#0F62FE',
    borderRadius: 6,
  },
  xAxisLabel: {
    fontSize: 10,
    color: textMuted,
    fontWeight: '700',
    position: 'absolute',
    bottom: -16,
  },
  earningsSummaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: isDark ? '#1F2E4D' : '#F4F8FD',
    borderWidth: 1,
    borderColor: isDark ? '#2D3F66' : '#E1EBF7',
    borderRadius: 16,
    padding: 12,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blueBarChartIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isDark ? '#2D3F66' : '#E1EBF7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 9,
    color: textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '800',
    color: textPrimary,
    marginTop: 1,
  },
  summaryRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blueCircleArrowBg: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: isDark ? '#60A5FA' : '#0F62FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentTripsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
  },
  recentTripsTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: textPrimary,
  },
  viewAllLink: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#60A5FA' : '#0F62FE',
  },
  tripsListContainer: {
    marginHorizontal: 16,
    gap: 12,
  },
  tripItemCard: {
    backgroundColor: cardBg,
    borderWidth: 1,
    borderColor: borderColor,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  tripTimeline: {
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 12,
    height: '100%',
    paddingVertical: 2,
    marginRight: 10,
  },
  timelineStartDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineDashedLine: {
    width: 1,
    flex: 1,
    marginVertical: 4,
    borderWidth: 0.5,
    borderColor: borderColor,
    borderStyle: 'dashed',
  },
  timelineEndDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tripDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  tripAddressPickup: {
    fontSize: 14,
    fontWeight: '700',
    color: textPrimary,
  },
  tripAddressDropoff: {
    fontSize: 13,
    color: textMuted,
    fontWeight: '500',
    marginTop: 2,
  },
  tripDateTime: {
    fontSize: 11,
    color: textMuted,
    fontWeight: '600',
    marginTop: 6,
  },
  tripPriceContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginRight: 6,
  },
  tripPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: textPrimary,
  },
  tripPayment: {
    fontSize: 11,
    color: textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: bg,
  },

  topBarLeft: { flex: 1 },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 44,
    paddingBottom: 16,
    backgroundColor: isDark ? '#080E1B' : '#002D9C',
  },
  topBarTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  topBarSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  scrollContent: {
    flex: 1,
    backgroundColor: bg,
  },
  totalEarningsCard: {
    paddingTop: Platform.OS === "ios" ? 64 : 48,
    paddingBottom: 28,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    position: 'relative',
    overflow: 'hidden',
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
    textTransform: 'capitalize',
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
  cardBgGraphic: {
    position: 'absolute',
    right: -24,
    top: -8,
    width: 176,
    height: 112,
  },
  totalEarningsLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'capitalize',
  },
  totalEarningsVal: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
    letterSpacing: -1,
  },
  totalEarningsStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 12,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trendText: {
    color: '#27AE60',
    fontSize: 12,
    fontWeight: '600',
  },
  tripsCountText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: isDark ? '#1A243D' : '#E2E8F0',
    borderRadius: 30,
    padding: 4,
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 20,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 26,
  },
  tabBtnActive: {
    backgroundColor: cardBg,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: textMuted,
  },
  tabBtnTextActive: {
    color: textTitle,
  },
  chartSection: {
    backgroundColor: cardBg,
    marginHorizontal: 20,
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 4,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: textTitle,
  },
  chartSubtitle: {
    fontSize: 11,
    color: textMuted,
  },
  chartPlaceholder: {
    height: 140,
    marginTop: 20,
  },
  barContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: '100%',
    paddingBottom: 20,
  },
  bar: {
    width: '10%',
    backgroundColor: isDark ? '#60A5FA' : '#2563EB',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    position: 'relative',
  },
  barLabel: {
    position: 'absolute',
    bottom: -22,
    alignSelf: 'center',
    fontSize: 9,
    fontWeight: '600',
    color: textMuted,
    textAlign: 'center',
    width: '180%',
  },
  breakdownSection: {
    paddingHorizontal: 20,
    marginTop: 24,
    paddingBottom: 40,
  },
  breakdownTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: textTitle,
    marginBottom: 12,
  },
  breakdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  breakdownCard: {
    width: '48%',
    backgroundColor: cardBg,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  breakdownLabel: {
    fontSize: 11,
    color: textMuted,
    marginTop: 8,
  },
  breakdownVal: {
    fontSize: 18,
    fontWeight: '700',
    color: textTitle,
    marginTop: 4,
  },
  netIncomeCard: {
    marginTop: 12,
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netIncomeLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
  },
  netIncomeVal: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
});
};
