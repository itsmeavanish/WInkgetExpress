import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  Linking,
  TouchableOpacity,
  TextInput,
  AppState,
  Platform,
  Image,
  Animated,
  ScrollView,
  RefreshControl,
  Alert,
  Modal,
  PanResponder,
  FlatList,
  KeyboardAvoidingView,
  useWindowDimensions,
  BackHandler,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as SecureStore from "../../lib/secureStore";
import { Feather } from "@expo/vector-icons";
import * as NotificationService from "../../lib/notifications";
import { showRichNotification } from "../../lib/notifications";

import { Colors, Radius, Spacing } from "@/constants/colors";
import { Fonts } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "@/context/ThemeContext";
import { useThemeStyles } from "@/hooks/use-theme-styles";
import { captainTripApi, setCaptainApiToken } from "../../lib/api";
import { useAuth } from "@/context/AuthContext";
import { useNavbar } from "@/context/NavbarContext";
import { useScrollNavbar } from "../../hooks/use-scroll-navbar";
import {
  connectSocket,
  setupSocketListeners,
  emitLocationUpdate,
  emitTripCompleted,
  getSocket,
} from "../../lib/socket";
import { playRingtone, stopRingtone } from "../../lib/sound";
import CustomAlert from "@/components/CustomAlert";
import LoadingSpinner from "@/components/LoadingSpinner";
import Map from "../../components/Map";
import ActiveTripMap from "../../components/ActiveTripMap";
import ActiveTripOtpCard from "../../components/ActiveTripOtpCard";
import { useRoute } from "../../hooks/useRoute";
import { captainTracker, CaptainLocation } from "../../lib/captainLocation";
import { navigationSession } from "../../lib/navigation";
import { emitBridgeLocation } from "../../lib/locationBridge";
import { consumeLastCrash } from "../../lib/crashRecorder";
import ChatDrawer from "../../components/ChatDrawer";
import { normalizeCoordinates } from "../../lib/coordinates";

import Svg, { Circle as SvgCircle, Path, Line as SvgLine } from "react-native-svg";

// Distance calculator helper
const calculateDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

NotificationService.setupNotificationHandler();

const WingsLogo = () => (
  <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 4 }}>
    <Svg width="40" height="24" viewBox="0 0 36 24" fill="none">
      <Path d="M18 20C12 20 6 12 2 12C6 12 12 8 18 8C24 8 30 12 34 12C30 12 24 20 18 20Z" fill="#B8860B" opacity="0.15" />
      <Path d="M18 6C15 6 9 9 2 12C9 15 15 18 18 18C21 18 27 15 34 12C27 9 21 6 18 6Z" stroke="#B8860B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M14 9.5L16.5 14.5L18 11.5L19.5 14.5L22 9.5" stroke="#B8860B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <Text style={{ fontSize: 10, fontWeight: '800', color: '#121212', letterSpacing: 1.2, marginTop: 1 }}>WINKGET</Text>
    <Text style={{ fontSize: 7, fontWeight: '700', color: '#B8860B', letterSpacing: 2, marginTop: -1 }}>EXPRESS</Text>
  </View>
);

const StandardLogo = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 4 }}>
    <Svg width="28" height="24" viewBox="0 0 24 24" fill="none">
      <Path d="M2 5L7 19L12 9L17 19L22 5" stroke="#B8860B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M2 5L7 19L10 13" stroke="#1A73E8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <View style={{ flexDirection: 'column' }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: '#121212', letterSpacing: -0.5, lineHeight: 18 }}>Winkget</Text>
      <Text style={{ fontSize: 10, fontWeight: '700', color: '#B8860B', letterSpacing: 0.5, marginTop: -3, lineHeight: 10 }}>Express</Text>
    </View>
  </View>
);

export default function CaptainHome() {
  const router = useRouter();
  const { captain, token } = useAuth();
  const { theme, isDark } = useAppTheme();
  const styles = useThemeStyles(getStyles);
  const { handleScroll } = useScrollNavbar();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const safeBottom = Math.max(insets.bottom, 16);

  // state hooks
  const [isOnline, setIsOnline] = useState(false);
  const [city, setCity] = useState<string | null>(null);
  const [availableTrips, setAvailableTrips] = useState<any[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number; heading?: number | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earnings, setEarnings] = useState<number>(0);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [todayTrips, setTodayTrips] = useState<number>(0);
  const [rating, setRating] = useState<number>(5.0);
  const [availableTripsCount, setAvailableTripsCount] = useState<number>(0);
  const [currentTrip, setCurrentTrip] = useState<any | null>(null);
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  const [vehicleType, setVehicleType] = useState<string>("");
  const { setNavbarVisible, lockHidden, unlock } = useNavbar();

  const [countdown, setCountdown] = useState(5);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  const [sortByNearest, setSortByNearest] = useState(false);
  const drawerTranslateY = useRef(new Animated.Value(height)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const mostRecentTripRef = useRef<any>(null);

  // Guard against double-tap on accept
  const acceptingRef = useRef(false);

  // Early termination states
  const [showEndRideEarlyModal, setShowEndRideEarlyModal] = useState(false);
  const [endRideReason, setEndRideReason] = useState("");
  const [customEndReason, setCustomEndReason] = useState("");

  // Route (race-safe hook)
  const routeHook = useRoute();
  const routeRequestKeyRef = useRef<string | null>(null);

  // Fresh-value refs for the once-registered tracker callback: latest GPS fix,
  // the active trip, the trip's routed destination and routeHook.calculate.
  // These let the GPS callback act on current data WITHOUT re-registering and
  // WITHOUT any React state churn (the source of the active-trip freeze).
  const currentTripRef = useRef<any>(null);
  const latestLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const tripDestRef = useRef<{ lat: number; lng: number } | null>(null);
  const routeCalculateRef = useRef<((from: any, to: any) => any) | null>(null);

  // Captain map viewport mode: half-screen map + drawer (default) ↔ fullscreen
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  // Trip payloads use both {lat,lng} and {coords:{lat,lng}} across endpoints.
  // Normalize once before map, routing, navigation, and external-map consumers.
  const pickupCoordinates = useMemo(
    () => normalizeCoordinates(currentTrip?.pickup),
    [currentTrip?.pickup]
  );
  const deliveryCoordinates = useMemo(
    () => normalizeCoordinates(currentTrip?.delivery ?? currentTrip?.drop ?? currentTrip?.destination),
    [currentTrip?.delivery, currentTrip?.drop, currentTrip?.destination]
  );

  // NOTE: the turn-by-turn navigation engine, its GPS feed and the nav/voice
  // FABs now live inside <ActiveTripMap> (components/ActiveTripMap.tsx) so
  // their high-frequency state changes re-render only that small component —
  // driving them through this 4,700-line screen is what froze and crashed
  // the app during active trips.

  // ── Chat awareness while the drawer is closed ──────────────────────────────
  // ChatDrawer registers its own socket listener while open; this one keeps an
  // unread badge alive for messages that arrive while it is closed.
  useEffect(() => {
    const tripId = currentTrip?.id;
    if (!tripId || isChatOpen || currentTrip?.status === "pending") return;
    const socket = getSocket();
    if (!socket) return;
    const handler = (msg: any) => {
      if (!msg || String(msg.rideId) !== String(tripId)) return;
      if (msg.senderModel === "Captain") return; // our own echo
      setUnreadChat((c) => Math.min(c + 1, 99));
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
    };
    socket.on("chat:message", handler);
    return () => {
      socket.off("chat:message", handler);
    };
  }, [currentTrip?.id, currentTrip?.status, isChatOpen]);

  // Reset the badge per conversation.
  useEffect(() => {
    setUnreadChat(0);
  }, [currentTrip?.id]);

  const openChat = useCallback(() => {
    setUnreadChat(0);
    setIsChatOpen(true);
  }, []);

  // Stable callbacks so the memoized ChatDrawer never re-renders on GPS fixes.
  const closeChat = useCallback(() => setIsChatOpen(false), []);

  // Custom states for trip acceptance and queuing
  const [activeOffer, setActiveOffer] = useState<any | null>(null);
  const mostRecentTrip = activeOffer;
  const [draftTrips, setDraftTrips] = useState<any[]>([]);
  const [showJobBoard, setShowJobBoard] = useState<boolean>(false);
  const activeOfferRef = useRef<any | null>(null);
  const draftTripsRef = useRef<any[]>([]);
  const prevAvailableIdsRef = useRef<Set<string>>(new Set());

  const sortedTrips = useMemo(() => {
    if (!sortByNearest || !currentLocation) {
      return availableTrips;
    }
    return [...availableTrips].sort((a, b) => {
      const distA = (a.pickup?.lat && a.pickup?.lng)
        ? calculateDistanceKm(currentLocation.lat, currentLocation.lng, a.pickup.lat, a.pickup.lng)
        : Infinity;
      const distB = (b.pickup?.lat && b.pickup?.lng)
        ? calculateDistanceKm(currentLocation.lat, currentLocation.lng, b.pickup.lat, b.pickup.lng)
        : Infinity;
      return distA - distB;
    });
  }, [availableTrips, sortByNearest, currentLocation]);

  // Keep the displayed route synchronized with the authoritative trip phase.
  // When a trip starts (in_transit / in_progress), route between start point (pickup / live location)
  // and final reaching point (delivery).
  //
  // ROOT-CAUSE FIX (route fetch storm): the route key used to embed the LIVE
  // origin at ~1m precision, so it changed on every throttled location state
  // update and a fresh Mapbox Directions request fired every ~100m / 30s
  // during active trips — constant network chatter, full-screen re-renders
  // and full route GeoJSON re-injection into the map WebView until Android
  // killed the app. The key is now DESTINATION-ONLY; live-origin refreshes
  // happen solely via the >250m re-anchor driven from the GPS callback
  // (refs only), and never while turn-by-turn owns the live route.
  const lastRouteOriginRef = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (!currentTrip) return;
    const status = String(currentTrip.status || '').toLowerCase();
    const destination =
      status === 'accepted' || status === 'payment_confirmed' || status === 'enroute_pickup'
        ? pickupCoordinates
        : status === 'in_transit' || status === 'in_progress' || status === 'enroute_drop'
          ? deliveryCoordinates
          : null;

    if (destination) {
      tripDestRef.current = destination;
      const routeKey = `${status}:${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;
      if (routeRequestKeyRef.current !== routeKey && !navigationSession.isActive()) {
        const origin = latestLocRef.current || currentLocation || pickupCoordinates;
        if (origin) {
          routeRequestKeyRef.current = routeKey;
          lastRouteOriginRef.current = { lat: origin.lat, lng: origin.lng };
          routeHook.calculate(origin, destination);
        }
      }
    } else if (status === 'reached_pickup' || status === 'reached_destination') {
      tripDestRef.current = null;
      routeRequestKeyRef.current = null;
      lastRouteOriginRef.current = null;
      routeHook.clear();
    }
  }, [
    currentTrip?.status,
    !!currentLocation,
    pickupCoordinates?.lat,
    pickupCoordinates?.lng,
    deliveryCoordinates?.lat,
    deliveryCoordinates?.lng,
  ]);

  // Keep the tracker callback's route-calculate handle fresh.
  useEffect(() => {
    routeCalculateRef.current = routeHook.calculate;
  });

  // Fetch user info if currentTrip is active but missing userName (e.g. after app reload)
  useEffect(() => {
    if (!currentTrip || !currentTrip.id) return;
    if (currentTrip.status === "pending") return;
    if (currentTrip.userName) return;
    captainTripApi.getTripDetails(currentTrip.id).then((resp: any) => {
      const trip = resp?.data?.trip;
      if (trip?.userName) {
        setCurrentTrip((prev: any) => prev ? { ...prev, userName: trip.userName, userPhone: trip.userPhone } : prev);
      }
    }).catch(() => {});
  }, [currentTrip?.id, currentTrip?.status]);

  // Clear route state when trip is completed/cleared
  useEffect(() => {
    if (!currentTrip) {
      routeHook.clear();
      setIsMapFullscreen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrip]);

  // Hide the navigation tab bar when a trip request or active trip is shown to prevent overlapping
  useEffect(() => {
    if (currentTrip || mostRecentTrip) {
      lockHidden();
    } else {
      unlock();
    }
    return () => {
      unlock();
    };
  }, [currentTrip, mostRecentTrip, lockHidden, unlock]);

  // Prevent back navigation when a trip is active (accepted/in_progress/in_transit/reached_pickup)
  useEffect(() => {
    if (!currentTrip || currentTrip.status === 'pending') return;

    const onBackPress = () => {
      setAlertState({
        visible: true,
        title: "Trip In Progress",
        message: "You cannot leave while a trip is active. Please complete or wait for the trip to finish.",
        type: 'warning',
      });
      return true; // prevents default back behavior
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [currentTrip]);

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    title: string;
    message?: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    buttons?: { text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }[];
  }>({
    visible: false,
    title: '',
    type: 'info',
  });

  const hotspots = useMemo(() => {
    if (availableTrips.length === 0) {
      const cityName = (city || "").toLowerCase();
      if (cityName.includes("mumbai")) {
        return [
          { name: "Bandra West", rides: 6, surge: 1.5 },
          { name: "Andheri East", rides: 4, surge: 1.3 },
          { name: "Colaba Causeway", rides: 2, surge: 1.1 }
        ];
      }
      if (cityName.includes("delhi") || cityName.includes("ncr") || cityName.includes("gurgaon")) {
        return [
          { name: "Connaught Place", rides: 7, surge: 1.6 },
          { name: "Karol Bagh", rides: 5, surge: 1.3 },
          { name: "Sector 29 Gurgaon", rides: 3, surge: 1.2 }
        ];
      }
      if (cityName.includes("kolkata")) {
        return [
          { name: "Park Street", rides: 5, surge: 1.4 },
          { name: "Salt Lake Sector V", rides: 3, surge: 1.2 },
          { name: "Gariahat", rides: 2, surge: 1.1 }
        ];
      }
      if (cityName.includes("chennai")) {
        return [
          { name: "T. Nagar", rides: 6, surge: 1.4 },
          { name: "Adyar", rides: 4, surge: 1.2 },
          { name: "Velachery", rides: 3, surge: 1.1 }
        ];
      }
      return [
        { name: "Koramangala", rides: 5, surge: 1.4 },
        { name: "HSR Layout", rides: 3, surge: 1.2 },
        { name: "Indiranagar", rides: 2, surge: 1.1 }
      ];
    }

    const areas: { [key: string]: { name: string; count: number; maxSurge: number } } = {};
    availableTrips.forEach(trip => {
      let area = "Unknown";
      if (trip.pickup?.address) {
        const parts = trip.pickup.address.split(',');
        area = parts[0].trim();
        if (area.length > 20 && parts.length > 1) {
          area = parts[1].trim();
        }
      }
      if (!areas[area]) {
        areas[area] = { name: area, count: 0, maxSurge: 1.0 };
      }
      areas[area].count += 1;
      areas[area].maxSurge = Math.max(areas[area].maxSurge, trip.surgeMultiplier || 1.2);
    });

    return Object.values(areas)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map(a => ({
        name: a.name,
        rides: a.count,
        surge: Number(a.maxSurge.toFixed(1))
      }));
  }, [availableTrips, city]);

  const handleSimulateTrip = useCallback(() => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) { }

    if (currentTrip || activeOffer) {
      Alert.alert("Simulation", "A trip is already active or being offered.");
      return;
    }

    const baseLat = currentLocation?.lat || 12.9716;
    const baseLng = currentLocation?.lng || 77.5946;

    const sType = vehicleType === 'bike' ? 'bike_ride' : vehicleType === 'cab' ? 'cab_booking' : 'intra_truck';
    const sLabel = vehicleType === 'bike' ? 'Bike Ride' : vehicleType === 'cab' ? 'Cab Booking' : 'Truck Booking';

    const simulated = {
      id: "sim_" + Date.now(),
      type: vehicleType || "transport",
      sourceModel: "transport",
      serviceType: sType,
      pickup: {
        address: "MG Road Metro Station, Bengaluru, Karnataka",
        lat: baseLat,
        lng: baseLng
      },
      delivery: {
        address: "Koramangala 5th Block, Bengaluru, Karnataka",
        lat: baseLat - 0.035,
        lng: baseLng + 0.03
      },
      fareEstimate: 160,
      fare: 160,
      distanceKm: 5.6,
      status: "pending",
      createdAt: new Date().toISOString()
    };

    setAvailableTrips(prev => {
      const exists = prev.some(t => t.id === simulated.id);
      if (exists) return prev;
      return [simulated, ...prev];
    });

    setAvailableTripsCount(prev => prev + 1);
    setActiveOffer(simulated);
    setCountdown(5);

    playRingtone();
    try {
      NotificationService.scheduleLocalNotification(
        "New Simulated Ride Request! 🚗",
        `${sLabel} available nearby. Est. Fare: ₹160`
      );
    } catch (err) {
      // console.warn("Error scheduling simulation notification:", err);
    }
  }, [currentLocation, vehicleType, currentTrip, activeOffer]);

  const isRefreshingRef = useRef(false);
  const appState = useRef(AppState.currentState);
  const notificationListener = useRef<any | null>(null);
  const responseListener = useRef<any | null>(null);

  // Animations refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const radarAnim = useRef(new Animated.Value(0)).current;

  /* -------------------------
     Fetch stats & earnings
     ------------------------ */
  const prevRatingRef = useRef(rating);
  const fetchCaptainStats = useCallback(async () => {
    try {
      const [statsRes, walletRes] = await Promise.allSettled([
        captainTripApi.getCaptainStats(),
        captainTripApi.getWalletBalance(),
      ]);

      if (statsRes.status === 'fulfilled') {
        const stats = statsRes.value?.data?.data;
        if (stats) {
          const newRating = Number(stats.rating || 5.0);
          const oldRating = prevRatingRef.current;

          setEarnings(Number(stats.todayEarnings || 0));
          setTodayTrips(Number(stats.todayTrips || 0));
          setRating(newRating);
          prevRatingRef.current = newRating;

          // Notify if rating improved by 0.1 or more
          if (newRating > oldRating && (newRating - oldRating) >= 0.1) {
            showRichNotification('rating_improved', {
              rating: newRating,
            });
          }
        }
      }

      if (walletRes.status === 'fulfilled') {
        const wallet = walletRes.value?.data?.data;
        if (wallet) {
          setWalletBalance(Number(wallet.balance || 0));
        }
      }
    } catch (error) {
      // console.error("[ERROR] fetchCaptainStats:", error);
    }
  }, []);

  // Request location helper (uses adaptive tracker for permission + one-shot)
  const requestLocationPermission = useCallback(async () => {
    try {
      const granted = await captainTracker.requestForegroundPermission();
      if (!granted) {
        setCurrentLocation(null);
        setAlertState({
          visible: true,
          title: "Location Required",
          message: "Enable precise location to receive trips and calculate navigation routes.",
          type: 'warning',
        });
        return;
      }
      const loc = await captainTracker.getCurrentLocation();
      if (loc) {
        setCurrentLocation({ lat: loc.latitude, lng: loc.longitude, heading: loc.heading });
      } else {
        setCurrentLocation(null);
        setAlertState({
          visible: true,
          title: "Location Unavailable",
          message: "Waiting for a valid GPS position. Navigation will start when one is available.",
          type: 'warning',
        });
      }
    } catch {
      setCurrentLocation(null);
      setAlertState({
        visible: true,
        title: "Location Unavailable",
        message: "Unable to read your GPS position. Check location services and try again.",
        type: 'warning',
      });
    }
  }, []);

  // Ref to throttle reverse geocoding (max once per 60s or 500m movement)
  const lastGeocodedRef = useRef({ time: 0, lat: 0, lng: 0 });

  // Rate-limit React state updates from GPS fixes. The socket fan-out and
  // reverse-geocode below still run at full tracker cadence; only the React
  // tree refresh is throttled (≥10 m moved, or a 15 s heartbeat) so a
  // stationary captain doesn't re-render the whole screen every few seconds
  // (this was freezing the home tab and making chat typing janky).
  const lastStateLocRef = useRef<{ lat: number; lng: number; t: number } | null>(null);

  // Adaptive location tracking via captainTracker (Phase 4)
  useEffect(() => {
    let mounted = true;

    captainTracker.setCallback((loc: CaptainLocation) => {
      if (!mounted) return;
      const now = Date.now();
      const trip = currentTripRef.current;
      const hasActiveTrip = !!(trip && trip.status !== 'pending');

      // Always remember the freshest fix (refs are free — no re-render).
      latestLocRef.current = { lat: loc.latitude, lng: loc.longitude };

      // Full-cadence feed for the isolated map/navigation component — no
      // home-screen re-render involved (this is what keeps active trips from
      // freezing the app).
      emitBridgeLocation({
        lat: loc.latitude,
        lng: loc.longitude,
        heading: loc.heading,
        speed: loc.speed,
        timestamp: loc.timestamp,
      });

      // ROOT-CAUSE FIX (active-trip render storm): while a trip is active,
      // the home screen no longer re-renders on GPS fixes AT ALL — no 30s
      // heartbeat state update, no periodic reverse geocode. Mid-trip the
      // home tree only reacts to trip-status changes; live position is
      // consumed exclusively through the bridge (ActiveTripMap) above. This
      // is what keeps OTP entry and trip buttons responsive on device.
      if (!hasActiveTrip) {
        const lastState = lastStateLocRef.current;
        const movedM = lastState
          ? calculateDistanceKm(lastState.lat, lastState.lng, loc.latitude, loc.longitude) * 1000
          : Infinity;
        if (!lastState || movedM >= 100 || now - lastState.t >= 30000) {
          lastStateLocRef.current = { lat: loc.latitude, lng: loc.longitude, t: now };
          setCurrentLocation({ lat: loc.latitude, lng: loc.longitude, heading: loc.heading });
        }

        // Reverse geocode throttled: >60s OR >500m since last
        const lastGeo = lastGeocodedRef.current;
        const timeSince = now - lastGeo.time;
        const distSince = lastGeo.lat !== 0
          ? calculateDistanceKm(lastGeo.lat, lastGeo.lng, loc.latitude, loc.longitude)
          : Infinity;

        if (timeSince > 60000 || distSince > 0.5) {
          Location.reverseGeocodeAsync({ latitude: loc.latitude, longitude: loc.longitude })
            .then((reverse) => {
              if (reverse && reverse.length > 0 && mounted) {
                const liveCity = reverse[0].city || reverse[0].subregion || reverse[0].district || "Bangalore";
                setCity(liveCity);
              }
              lastGeocodedRef.current = { time: now, lat: loc.latitude, lng: loc.longitude };
            })
            .catch(() => {});
        }
      } else {
        // >250m re-anchor while driving WITHOUT turn-by-turn: runs on refs,
        // so it costs nothing until a genuinely new route arrives. While the
        // navigation engine is active it owns routing (incl. reroutes) and
        // ActiveTripMap draws its geometry — no parent refresh needed.
        const dest = tripDestRef.current;
        const origin = latestLocRef.current;
        if (dest && origin && !navigationSession.isActive()) {
          const lastOrigin = lastRouteOriginRef.current;
          const drifted =
            !lastOrigin ||
            calculateDistanceKm(lastOrigin.lat, lastOrigin.lng, origin.lat, origin.lng) > 0.25;
          if (drifted) {
            lastRouteOriginRef.current = { lat: origin.lat, lng: origin.lng };
            routeCalculateRef.current?.(origin, dest);
          }
        }
      }

      // Emit to socket (include heading/speed/timestamp for ride-scoped fanout)
      const s = getSocket();
      if (s) {
        emitLocationUpdate(s, {
          lat: loc.latitude,
          lng: loc.longitude,
          heading: loc.heading,
          speed: loc.speed,
          timestamp: loc.timestamp,
        });
      }
    });

    return () => {
      mounted = false;
      captainTracker.setCallback(null);
    };
  }, []);

  // Adaptive tracking state transitions based on isOnline + currentTrip + appState
  useEffect(() => {
    const hasActiveTrip = !!(currentTrip && currentTrip.status !== 'pending');
    captainTracker.update({
      isOnline,
      hasActiveTrip,
      isAppActive: AppState.currentState === 'active',
    });
  }, [isOnline, currentTrip]);

  // Fetch trips list
  const fetchNearbyTrips = useCallback(async () => {
    if (!currentLocation) return;
    // A captain with an active trip never searches for new trips. The server
    // will not assign them anything anyway, and the search churn (HTTP +
    // home-tree re-renders every cycle) on top of live GPS + the navigation
    // map is exactly the combination that crashed the app on device
    // ("toggle left ON + active trip"). Every polling/refresh path funnels
    // through here, so this guard kills them all.
    if (currentTrip && currentTrip.status !== "pending") return;
    try {
      const response = await captainTripApi.getNearbyTrips({
        lat: currentLocation.lat,
        lng: currentLocation.lng,
        radius: 15,
      });

      const safeTrips = (response.data?.trips || [])
        .filter((trip: any) => {
          if (!trip || !trip.id || !trip.pickup) return false;
          if (trip.status && trip.status !== "pending" && trip.status !== "pending_assignment")
            return false;
          if (currentTrip && trip.id === currentTrip.id) return false;
          return !!normalizeCoordinates(trip.pickup);
        })
        .map((trip: any) => {
          const pickup = normalizeCoordinates(trip.pickup)!;
          const delivery = normalizeCoordinates(trip.delivery ?? trip.drop ?? trip.destination);
          return {
            ...trip,
            status: trip.status || "pending",
            pickup: {
              ...trip.pickup,
              ...pickup,
            },
            // Preserve a missing destination as missing rather than silently
            // manufacturing a destination in Mumbai.
            delivery: delivery ? { ...(trip.delivery ?? trip.drop ?? trip.destination), ...delivery } : null,
          };
        });

      const sorted = [...safeTrips].sort((a: any, b: any) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });

      setAvailableTrips(sorted);
      setAvailableTripsCount(sorted.length);
    } catch (error) {
      // console.error("[ERROR] fetchNearbyTrips:", error);
      setAvailableTrips([]);
      setAvailableTripsCount(0);
    }
  }, [currentLocation, currentTrip]);

  const onRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    try {
      await Promise.allSettled([fetchNearbyTrips(), fetchCaptainStats()]);
    } catch (error) {
      // console.error("[ERROR] onRefresh:", error);
    } finally {
      setRefreshing(false);
      isRefreshingRef.current = false;
    }
  }, [fetchNearbyTrips, fetchCaptainStats]);

  // Silent variant: refreshes data WITHOUT the pull-to-refresh spinner.
  // Used by app-resume and push-notification taps — showing the spinner
  // there made it look like the page was "refreshing itself" every time a
  // trip arrived (device report). The spinner belongs to the user's finger
  // only.
  const silentRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    try {
      await Promise.allSettled([fetchNearbyTrips(), fetchCaptainStats()]);
    } catch (error) {
    } finally {
      isRefreshingRef.current = false;
    }
  }, [fetchNearbyTrips, fetchCaptainStats]);

  // Decline action
  const handleDeclineTrip = useCallback((tripId: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (hErr) { }
    stopRingtone();

    setDraftTrips(prev => {
      const nextDrafts = [...prev];
      if (nextDrafts.length > 0) {
        const nextActive = nextDrafts.shift();
        setActiveOffer(nextActive);
        setCountdown(5);
        setTimeout(() => playRingtone(), 100);
        setShowJobBoard(false);
        return nextDrafts;
      } else {
        setActiveOffer(null);
        setShowJobBoard(true);
        return nextDrafts;
      }
    });

    setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
    setAvailableTripsCount((prev) => Math.max(0, prev - 1));
  }, []);

  const openInGoogleMaps = useCallback(
    (trip: any, leg: "pickup" | "destination" = "pickup") => {
      const pickup = normalizeCoordinates(trip?.pickup);
      const delivery = normalizeCoordinates(trip?.delivery ?? trip?.drop ?? trip?.destination);
      if (!pickup || !delivery) {
        setAlertState({
          visible: true,
          title: "Navigation Unavailable",
          message: "This trip is missing valid pickup or destination coordinates.",
          type: 'error',
        });
        return;
      }

      // Fresh live position from the tracker ref (currentLocation state is
      // deliberately frozen during active trips).
      const startLat = latestLocRef.current?.lat ?? currentLocation?.lat ?? pickup.lat;
      const startLng = latestLocRef.current?.lng ?? currentLocation?.lng ?? pickup.lng;
      const destination = leg === "pickup" ? pickup : delivery;
      const destAddress = leg === "pickup" ? trip.pickup?.address : (trip.delivery ?? trip.drop ?? trip.destination)?.address;

      const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${startLat},${startLng}&destination=${destination.lat},${destination.lng}&travelmode=driving`;

      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (hErr) { }

      setAlertState({
        visible: true,
        title: `Navigation to ${leg === "pickup" ? "Pickup" : "Destination"}`,
        message: `Open routes to: ${destAddress}`,
        type: 'info',
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Open Maps",
            onPress: () => {
              Linking.openURL(googleMapsUrl).catch((err) => {
                // console.error("Error opening maps URL:", err);
              });
            },
          },
        ],
      });
    },
    [currentLocation]
  );

  // (Turn-by-turn start/stop now lives inside <ActiveTripMap> — see the note
  // near the top of the component.)

  const handleTripPress = useCallback((trip: any) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (hErr) { }
    setCurrentTrip({ ...trip, status: trip.status || "pending" });
  }, []);

  // Core workflows
  const handleAcceptTrip = useCallback(
    async (tripId: string, trip?: any) => {
      const targetTrip = trip || currentTrip;
      if (!targetTrip) return;
      if (acceptingRef.current) return;
      acceptingRef.current = true;
      stopRingtone();
      try {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) { }

        const isSimulated = String(tripId).startsWith("sim_");
        let userData: any = null;
        let svcConfig: any = null;
        if (!isSimulated) {
          const tripType = targetTrip.type || "transport";
          const response = await captainTripApi.acceptTrip(tripId, tripType);
          userData = response?.data?.user || null;
          svcConfig = response?.data?.serviceConfig || null;
          await fetchCaptainStats();
        } else {
          setEarnings(prev => prev + 112);
          setTodayTrips(prev => prev + 1);
        }

        setCurrentTrip({
          ...targetTrip,
          status: "accepted",
          userName: userData?.name || null,
          userPhone: userData?.phone || null,
          requiresDropOtp: svcConfig?.requiresDropOtp ?? (targetTrip.type !== 'transport'),
        });

        // Clear all pending offers — captain is now busy with this trip
        setActiveOffer(null);
        setDraftTrips([]);
        setShowJobBoard(false);

        setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
        setAvailableTripsCount((prev) => Math.max(0, prev - 1));

        // Show beautiful notification for trip acceptance
        showRichNotification('trip_accepted', {
          pickupAddress: targetTrip.pickup?.address,
          fare: targetTrip.fareEstimate || targetTrip.fare,
        });

        // In-app navigation now handles routing (Phase 7 NavigationOverlay +
        // route polyline on the live map). The manual "Open in Google Maps"
        // button remains in the active-trip drawer as a fallback.
      } catch (error: any) {
        const status = error?.response?.status;
        const serverMsg = error?.response?.data?.message;

        let title = "Request Failed";
        let message = "Could not accept this trip. Please try again or check your connection.";

        if (status === 409) {
          title = "Already On A Trip";
          message = serverMsg || "You already have an active trip. Complete it before accepting another.";
        } else if (status === 400) {
          title = "Trip Unavailable";
          message = "This trip has already been taken by another captain.";
          setActiveOffer(null);
          setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
          setAvailableTripsCount((prev) => Math.max(0, prev - 1));
        } else if (status === 403) {
          title = "Cannot Accept";
          message = serverMsg || "Your account may be offline or not approved.";
        } else if (status === 401) {
          title = "Session Expired";
          message = "Please log in again to continue.";
        }

        setAlertState({ visible: true, title, message, type: 'error' });
      } finally {
        acceptingRef.current = false;
      }
    },
    [currentTrip, fetchCaptainStats]
  );

  // Single-tap guarantee for trip actions: during backend cold starts a
  // request can take ~15-25s; without a lock, repeated taps fired duplicate
  // mutations ("buttons work by clicking multiple times").
  const [actionBusy, setActionBusy] = useState(false);
  const actionBusyRef = useRef(false);

  const handleReachedPickup = useCallback(
    async (tripId: string) => {
      if (!currentTrip || actionBusyRef.current) return;
      actionBusyRef.current = true;
      setActionBusy(true);
      try {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) { }

        const isSimulated = String(tripId).startsWith("sim_");
        if (!isSimulated) {
          const tripType = currentTrip.type || "transport";
          await captainTripApi.reachedPickup(tripId, tripType);
        }

        setCurrentTrip((prev: any) => ({ ...prev, status: "reached_pickup" }));

        // Show beautiful notification
        showRichNotification('trip_arrived');

        setAlertState({
          visible: true,
          title: "Arrived at Pickup",
          message: "You've reached the pickup location. Ask the customer for the OTP to start the trip.",
          type: 'success',
        });
      } catch (error) {
        // console.error("[ERROR] handleReachedPickup:", error);
        setAlertState({
          visible: true,
          title: "Status Update Failed",
          message: "Failed to update arrival status.",
          type: 'error',
        });
      } finally {
        actionBusyRef.current = false;
        setActionBusy(false);
      }
    },
    [currentTrip]
  );

  const handleStartTrip = useCallback(
    async (tripId: string, otpValue: string) => {
      if (!currentTrip) return;
      if (!otpValue || otpValue.length < 4) {
        setAlertState({
          visible: true,
          title: "Verification Error",
          message: "Please enter a valid 4-digit verification code.",
          type: 'error',
        });
        return;
      }
      try {
        const isSimulated = String(tripId).startsWith("sim_");
        if (!isSimulated) {
          const tripType = currentTrip.type || "transport";
          await captainTripApi.verifyOtp(tripId, tripType, {
            otp: otpValue,
            phase: "pickup",
          });
        } else {
          // Bypassed for simulated trips. Standard OTP is 1234
          if (otpValue !== "1234") {
            throw { response: { data: { message: "Invalid verification code! Try using 1234 for simulation." } } };
          }
        }

        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) { }
        setCurrentTrip((prev: any) => ({ ...prev, status: "in_transit" }));

        // Automatically start routing between the start point and final
        // reaching point. Key is destination-only (see the route-sync
        // effect) so the status-change effect doesn't fetch again.
        const startPoint = latestLocRef.current || currentLocation || pickupCoordinates;
        if (startPoint && deliveryCoordinates) {
          routeRequestKeyRef.current = `in_transit:${deliveryCoordinates.lat.toFixed(5)},${deliveryCoordinates.lng.toFixed(5)}`;
          lastRouteOriginRef.current = { lat: startPoint.lat, lng: startPoint.lng };
          routeCalculateRef.current?.(startPoint, deliveryCoordinates);
        }

        // Show beautiful notification
        showRichNotification('trip_started', {
          dropAddress: currentTrip.delivery?.address,
        });

        setAlertState({
          visible: true,
          title: "Trip Started",
          message: "OTP verified! You're on your way. Drive safely and follow the route.",
          type: 'success',
        });
      } catch (error: any) {
        // console.error("[ERROR] handleStartTrip:", error);
        setAlertState({
          visible: true,
          title: "Verification Failed",
          message: error?.response?.data?.message || "Verification code failed. Please try again.",
          type: 'error',
        });
      }
    },
    [currentTrip, currentLocation, pickupCoordinates, deliveryCoordinates]
  );

  const handleCompleteTrip = useCallback(
    async (tripId: string, otpValue?: string) => {
      if (!currentTrip || actionBusyRef.current) return;
      actionBusyRef.current = true;
      setActionBusy(true);
      try {
        const isSimulated = String(tripId).startsWith("sim_");
        if (!isSimulated) {
          const tripType = currentTrip.type || "transport";
          if (currentTrip.status === "reached_destination" && otpValue && otpValue.length === 4) {
            await captainTripApi.verifyDropOtp(tripId, tripType, { otp: otpValue });
          } else {
            const resp = await captainTripApi.reachedDestination(tripId, tripType);
            if (resp.data?.requiresDropOtp) {
              setCurrentTrip((prev: any) => prev ? { ...prev, status: "reached_destination" } : prev);
              try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } catch {}
              setAlertState({
                visible: true,
                title: "Arrived at Destination",
                message: "Ask the receiver for the 4-digit delivery code to complete the trip.",
                type: 'info',
              });
              return;
            }
          }
          await fetchCaptainStats();
        }

        // Socket-side completion: the server clears its active-trip cache and
        // rejoins this captain to the available pool, so new offers start
        // flowing over the websocket immediately (no fallback-poll wait).
        const doneSocket = getSocket();
        if (doneSocket && doneSocket.connected) {
          emitTripCompleted(doneSocket, tripId);
        }
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) { }

        const tripType = (currentTrip.serviceType || currentTrip.type || "transport").toLowerCase();
        const srcModel = (currentTrip.sourceModel || "").toLowerCase();
        let completionTitle = "Service Completed";
        let completionMessage = "Your service has been completed successfully. Great job!";

        if (tripType.includes("bike") || tripType.includes("ride")) {
          completionTitle = "Ride Completed!";
          completionMessage = "Passenger dropped off safely. Great ride, Captain!";
        } else if (tripType.includes("cab") || tripType.includes("car")) {
          completionTitle = "Ride Completed!";
          completionMessage = "Passenger reached their destination. Thank you for the smooth ride!";
        } else if (srcModel === "parcel" || tripType.includes("local") || tripType.includes("parcel")) {
          completionTitle = "Parcel Delivered!";
          completionMessage = "Package delivered successfully to the receiver.";
        } else if (tripType.includes("truck") || tripType.includes("intra")) {
          completionTitle = "Shipment Delivered!";
          completionMessage = "Cargo delivered safely. Great handling, Captain!";
        } else if (tripType.includes("packer") || tripType.includes("mover")) {
          completionTitle = "Moving Complete!";
          completionMessage = "All items delivered to the new location. Well done!";
        } else if (tripType.includes("all_india") || tripType.includes("all india")) {
          completionTitle = "Parcel Delivered!";
          completionMessage = "Long-distance shipment completed. Reliable service!";
        }

        // Calculate earnings for this trip
        const tripEarnings = Math.round((currentTrip.fareEstimate || currentTrip.fare || 0) * 0.7);
        const newTripCount = todayTrips + 1;

        // Show beautiful notification for trip completion
        showRichNotification('trip_completed', {
          earnings: tripEarnings,
          tripCount: newTripCount,
        });

        // Check if daily goal achieved (₹2500)
        const DAILY_GOAL = 2500;
        const newEarnings = earnings + tripEarnings;
        if (earnings < DAILY_GOAL && newEarnings >= DAILY_GOAL) {
          // Daily goal just achieved!
          setTimeout(() => {
            showRichNotification('daily_goal_achieved', {
              goalAmount: DAILY_GOAL,
              earnings: newEarnings,
            });
          }, 2000); // Show after 2 seconds
        } else if (newEarnings >= 1000 && newEarnings % 500 < tripEarnings) {
          // Earnings milestone (every ₹500)
          setTimeout(() => {
            showRichNotification('earnings_milestone', {
              earnings: newEarnings,
            });
          }, 2000);
        }

        setAlertState({
          visible: true,
          title: completionTitle,
          message: completionMessage,
          type: 'success',
        });

        setCurrentTrip(null);
      } catch (error: any) {
        // console.error("[ERROR] handleCompleteTrip:", error);
        setAlertState({
          visible: true,
          title: "Status Update Failed",
          message: error?.response?.data?.message || "Failed to complete service.",
          type: 'error',
        });
      } finally {
        actionBusyRef.current = false;
        setActionBusy(false);
      }
    },
    [currentTrip, fetchCaptainStats, todayTrips, earnings]
  );

  const handleCloseTripModal = useCallback(() => {
    if (currentTrip?.status === "pending" || !currentTrip?.status) {
      setCurrentTrip(null);
    }
    // For active trips (accepted/in_transit/reached_pickup), do NOT null out currentTrip
    // — only close the UI overlay without losing trip state
  }, [currentTrip]);

  const handleOnlineToggle = useCallback(
    async (value: boolean) => {
      setIsOnline(value);
      if (value) {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) { }
        setAlertState({
          visible: true,
          title: "You're Online",
          message: "You are now available to receive ride and delivery requests. Stay safe on the road!",
          type: 'success',
        });
        await fetchNearbyTrips();
        const s = getSocket();
        if (s && currentLocation) {
          emitLocationUpdate(s, currentLocation);
        }
      } else {
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch (hErr) { }
        stopRingtone();
        setAvailableTrips([]);
        setAvailableTripsCount(0);
        setActiveOffer(null);
        setDraftTrips([]);
        setShowJobBoard(false);
        prevAvailableIdsRef.current.clear();

        setAlertState({
          visible: true,
          title: "You're Offline",
          message: "You will not receive new requests. Go online whenever you're ready to ride again.",
          type: 'info',
        });
      }
    },
    [fetchNearbyTrips, currentLocation]
  );

  // Startup hook — all independent calls run in parallel for fast load
  useEffect(() => {
    let mounted = true;
    const initializeCaptain = async () => {
      if (!captain) {
        router.replace("/(auth)");
        return;
      }
      setIsOnline(false);
      setLoading(true);

      // Safety net: the home screen must NEVER stay on its loading spinner.
      // (A hung GPS fix after a crash previously blocked the spinner forever.)
      const loadingSafety = setTimeout(() => {
        if (mounted) setLoading(false);
      }, 20000);

      // If the app died from a fatal error last session, surface the
      // captured reason so device reports carry the real stack.
      try {
        const lastCrash = await consumeLastCrash();
        if (lastCrash && mounted) {
          console.warn("[CRASH RECORDER] Previous session fatal:", lastCrash.message);
          Alert.alert(
            "App closed unexpectedly",
            `Last time the app exited with:\n\n${lastCrash.message}\n\n${(lastCrash.stack || '').split("\n").slice(0, 3).join("\n")}`,
            [{ text: "OK" }]
          );
        }
      } catch (e) {}

      try {
        // 1. Set token first (required before any API call)
        try {
          const storedToken = await SecureStore.getItemAsync("captainToken");
          if (storedToken) {
            setCaptainApiToken(storedToken);
          } else if (token) {
            setCaptainApiToken(token);
            await SecureStore.setItemAsync("captainToken", token);
          }
        } catch (e) {
          if (token) setCaptainApiToken(token);
        }

        // 2. Use cached captain data immediately (instant UI)
        if ((captain as any)?.city) setCity((captain as any).city);
        if ((captain as any)?.vehicleType) setVehicleType((captain as any).vehicleType);

        // 3. Fire ALL independent calls in parallel. The one-shot GPS read is
        //    time-boxed — getCurrentPositionAsync can hang indefinitely when
        //    device location services are stuck, and it must not gate the UI
        //    (the adaptive tracker keeps locating in the background).
        const gpsWithTimeout = Promise.race([
          requestLocationPermission(),
          new Promise((resolve) => setTimeout(resolve, 12000)),
        ]);
        const [profileResult] = await Promise.allSettled([
          captainTripApi.getProfile(),
          gpsWithTimeout,
          fetchCaptainStats(),
        ]);

        // 3b. Quit-lock: if the app was killed/quit during an active trip,
        //     the captain MUST land back inside that trip (it only clears via
        //     completion or a user-side cancellation). This restore is the
        //     device-tested gap — the sync handler below only clears trips.
        try {
          const resp = await captainTripApi.getActiveTrip();
          const active = resp?.data?.activeTrip || resp?.data?.trip || null;
          if (
            active &&
            active.id &&
            !['completed', 'delivered', 'cancelled', 'rejected'].includes(String(active.status))
          ) {
            setCurrentTrip(active);
            // Tab-bar hiding is handled by the existing currentTrip effect.
          }
        } catch (e) {
          // No active trip (or endpoint unreachable) — normal idle home.
        }

        // 4. Apply profile data (non-blocking enrichment)
        if (profileResult.status === 'fulfilled') {
          const profile = profileResult.value;
          if (profile?.data?.city) setCity(profile.data.city);
          if (profile?.data?.driverVehiclePhotoUrl) {
            setDriverVehiclePhoto(profile.data.driverVehiclePhotoUrl);
          }
          if (profile?.data?.vehicleType) {
            setVehicleType(profile.data.vehicleType);
          }
        }
      } finally {
        clearTimeout(loadingSafety);
        if (mounted) setLoading(false);
      }
    };

    initializeCaptain();
    return () => { mounted = false; };
  }, [captain, token, router, requestLocationPermission, fetchCaptainStats]);

  // Refetch when online — but NEVER while an active trip is in progress:
  // this used to fire an HTTP request on every location change mid-ride
  // ("continuously loading/fetching" on device) for results the captain
  // cannot use until the trip ends anyway.
  useEffect(() => {
    const hasActiveTrip = !!(currentTrip && currentTrip.status !== "pending");
    if (isOnline && currentLocation && !hasActiveTrip) {
      fetchNearbyTrips();
    } else if (!isOnline) {
      setAvailableTrips([]);
    }
  }, [isOnline, currentLocation, currentTrip, fetchNearbyTrips]);

  // Use ref to track currentTrip inside socket/GPS handlers without re-running effects
  useEffect(() => { currentTripRef.current = currentTrip; }, [currentTrip]);
  // Mirror one-shot location reads (startup) into the fresh-value ref until
  // the tracker's own fixes take over.
  useEffect(() => {
    if (currentLocation && !latestLocRef.current) {
      latestLocRef.current = { lat: currentLocation.lat, lng: currentLocation.lng };
    }
  }, [currentLocation]);
  // Fresh-value refs for the once-registered socket 'connect' handler.
  const isOnlineRef = useRef(false);
  useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);
  const fetchNearbyTripsRef = useRef(fetchNearbyTrips);
  useEffect(() => { fetchNearbyTripsRef.current = fetchNearbyTrips; });

  // Web Socket listeners setup
  useEffect(() => {
    let mounted = true;
    let socketInstance: any = null;

    const setup = async () => {
      try {
        if (!token) return;
        socketInstance = await connectSocket(token);
        if (!mounted || !socketInstance) return;

        try {
          socketInstance.off?.("trip:assigned");
          socketInstance.off?.("new-trip");
          socketInstance.off?.("trip:cancelled");
          socketInstance.off?.("stats:updated");
        } catch (e) { }

        setupSocketListeners(socketInstance, {
          onTripAssigned: (trip: any) => {
            if (currentTripRef.current && currentTripRef.current.id === trip.id) return;
            setAvailableTrips((prev) => {
              const exists = prev.some((t) => t.id === trip.id);
              if (exists) return prev;
              return [{ ...trip, status: "pending", createdAt: new Date().toISOString() }, ...prev];
            });
            setAvailableTripsCount((prev) => prev + 1);
          },
          onTripCancelled: (data: any) => {
            const tripId = data?.tripId;
            if (!tripId) return;
            const reason = data?.reason;

            // If the reason is 'accepted_by_other', it's just dismissing an offer from available trips
            // for other captains. Never cancel the captain's current active trip on this event!
            if (reason === 'accepted_by_other') {
              if (activeOfferRef.current && activeOfferRef.current.id === tripId) {
                stopRingtone();
                setActiveOffer(null);
              }
              setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
              setAvailableTripsCount((prev) => Math.max(0, prev - 1));
              return;
            }

            stopRingtone();
            if (currentTripRef.current && currentTripRef.current.id === tripId) {
              setAlertState({
                visible: true,
                title: "Trip Cancelled",
                message: data?.reason === 'timeout' ? "This trip timed out." : "The customer has cancelled this trip.",
                type: 'warning',
              });
              setCurrentTrip(null);
            }
            if (activeOfferRef.current && activeOfferRef.current.id === tripId) {
              setActiveOffer(null);
            }
            setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
            setAvailableTripsCount((prev) => Math.max(0, prev - 1));
            fetchCaptainStats();
          }
        });

        socketInstance.on?.("stats:updated", (data: any) => {
          if (data.todayTrips !== undefined) setTodayTrips(data.todayTrips);
          if (data.todayEarnings !== undefined) setEarnings(data.todayEarnings);
        });

        // Sync active trip on connect/reconnect to catch missed cancellations
        socketInstance.on?.("captain:sync:response", (data: any) => {
          if (data && data.error) return; // Prevent spurious cancellation on sync error
          if (data && data.activeTrip === null) {
            if (!currentTripRef.current) return;
            setAlertState({
              visible: true,
              title: "Trip Cancelled",
              message: "The customer has cancelled this trip.",
              type: 'warning',
            });
            setCurrentTrip(null);
            stopRingtone();
          } else if (data && data.activeTrip && data.activeTrip.id && !currentTripRef.current) {
            // Quit-lock: the server knows about an active trip this device
            // doesn't (e.g. reconnect after a kill) — return the captain
            // into that trip.
            setCurrentTrip(data.activeTrip);
          }
        });

        // Everything that used to be HTTP polling is reconciled HERE, on
        // every (re)connection — websocket-driven, zero intervals:
        //  - Position recovery: telemetry emits are dropped while
        //    disconnected (see emitLocationUpdate), so push the latest fix
        //    immediately or the backend/user side wait for the next GPS fix.
        //  - Active trip: `captain:sync` asks the server for the
        //    authoritative trip state; the response handler above clears
        //    cancelled trips and restores missing ones (this replaced the
        //    old 15s getTripDetails poll).
        //  - Idle & online: one catch-up fetch for offers created while the
        //    socket was down.
        socketInstance.on?.("connect", () => {
          const latest = latestLocRef.current;
          if (latest) {
            emitLocationUpdate(socketInstance, { lat: latest.lat, lng: latest.lng });
          }
          const trip = currentTripRef.current;
          if (trip && trip.status !== "pending") {
            socketInstance.emit?.("captain:sync");
          } else if (isOnlineRef.current) {
            fetchNearbyTripsRef.current?.();
          }
        });

        // Request sync to check if active trip is still valid
        if (currentTripRef.current && currentTripRef.current.status !== "pending") {
          socketInstance.emit?.("captain:sync");
        }

        const initialLoc = latestLocRef.current || currentLocation;
        if (initialLoc) {
          emitLocationUpdate(socketInstance, initialLoc);
        }
      } catch (e) {
        // console.warn("[WARN] Socket init failed:", e);
      }
    };
    setup();

    return () => {
      mounted = false;
      if (socketInstance) {
        socketInstance.off?.("trip:assigned");
        socketInstance.off?.("new-trip");
        socketInstance.off?.("trip:cancelled");
        socketInstance.off?.("stats:updated");
        socketInstance.off?.("captain:sync:response");
        socketInstance.off?.("connect");
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, fetchCaptainStats]);

  // Trip discovery — WEBSOCKET-FIRST. New offers are pushed by the server
  // ('new-trip' / 'trip:assigned' on the captain socket). The interval below
  // is ONLY a fallback for when the socket is disconnected (dead zone /
  // server restart), and it NEVER runs while a trip is active — searching
  // for trips during an active trip is what clashed with the live-location
  // feed and the navigation map until the app crashed on device.
  useEffect(() => {
    if (!isOnline) return;
    if (currentTrip && currentTrip.status !== "pending") return;
    const id = setInterval(() => {
      const s = getSocket();
      if (s?.connected) return; // websocket healthy — no HTTP polling
      fetchNearbyTrips();
    }, 20000);
    return () => clearInterval(id);
  }, [isOnline, currentTrip, fetchNearbyTrips]);

  // NOTE: there is deliberately NO trip-status polling anymore. Cancellation
  // and status reconciliation are websocket-driven:
  //  - live: the 'trip:cancelled' socket event
  //  - on every (re)connect: the 'connect' handler emits `captain:sync` and
  //    the 'captain:sync:response' handler clears/restores the trip
  //  - on app resume: the AppState handler below syncs (socket first, one
  //    API call only if the socket is down)

  // AppState focus refetch + sync active trip on resume
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (appState.current.match(/inactive|background/) && nextAppState === "active") {
          if (isOnline) await silentRefresh();
          // Check if active trip was cancelled while in background
          if (currentTripRef.current && currentTripRef.current.status !== "pending") {
            const s = getSocket();
            if (s?.connected) {
              s.emit("captain:sync");
            } else {
              // Socket not connected — verify via API
              captainTripApi.getTripDetails(currentTripRef.current.id).then((resp: any) => {
                const trip = resp?.data?.trip;
                if (!trip || trip.status === 'cancelled') {
                  setAlertState({ visible: true, title: "Trip Cancelled", message: "The customer has cancelled this trip.", type: 'warning' });
                  setCurrentTrip(null);
                  stopRingtone();
                }
              }).catch((error: any) => {
                // Only a definitive 404 means the trip is gone. Timeouts and
                // cold-start failures must never cancel a live trip.
                if (error?.response?.status === 404) {
                  setAlertState({ visible: true, title: "Trip Cancelled", message: "The customer has cancelled this trip.", type: 'warning' });
                  setCurrentTrip(null);
                  stopRingtone();
                }
              });
            }
          }
        }
        appState.current = nextAppState;
      }
    );
    return () => subscription.remove();
  }, [isOnline, silentRefresh]);

  // Push notifications registration
  useEffect(() => {
    async function initNotifications() {
      const token = await NotificationService.registerForPushNotificationsAsync();
      if (token) {
        try {
          await captainTripApi.updatePushToken(token);
        } catch (e) {
          console.error('[home] Failed to update push token', e);
        }
      }
    }
    initNotifications();

    notificationListener.current = NotificationService.addNotificationReceivedListener((notification) => {
      // // console.log("[DEBUG] Push Notification Received:", notification);
    });

    responseListener.current = NotificationService.addNotificationResponseReceivedListener((response) => {
      silentRefresh();
    });

    return () => {
      if (notificationListener.current) notificationListener.current.remove();
      if (responseListener.current) responseListener.current.remove();
    };
  }, [silentRefresh]);

  useEffect(() => {
    activeOfferRef.current = activeOffer;
    mostRecentTripRef.current = activeOffer;
  }, [activeOffer]);

  useEffect(() => {
    draftTripsRef.current = draftTrips;
  }, [draftTrips]);

  // Animate drawer up/down and sync with overlay opacity
  useEffect(() => {
    if (isOnline && mostRecentTrip && !currentTrip) {
      Animated.parallel([
        Animated.spring(drawerTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 40,
          friction: 8,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        })
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(drawerTranslateY, {
          toValue: height,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        })
      ]).start();
    }
  }, [mostRecentTrip, currentTrip, isOnline]);

  const minimizeDrawer = useCallback(() => {
    Animated.parallel([
      Animated.timing(drawerTranslateY, {
        toValue: height,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      })
    ]).start(() => {
      const trip = activeOfferRef.current;
      if (trip) {
        setDraftTrips((prevDrafts) => {
          const exists = prevDrafts.some((t) => t.id === trip.id);
          if (exists) return prevDrafts;
          return [...prevDrafts, trip];
        });
        setActiveOffer(null);
        setShowJobBoard(true);
        stopRingtone();
      }
    });
  }, []);

  const declineDrawer = useCallback(() => {
    Animated.parallel([
      Animated.timing(drawerTranslateY, {
        toValue: height,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      })
    ]).start(() => {
      if (activeOfferRef.current) {
        handleDeclineTrip(activeOfferRef.current.id);
      }
    });
  }, [handleDeclineTrip]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 5;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          drawerTranslateY.setValue(gestureState.dy);
          const progress = 1 - (gestureState.dy / 250);
          overlayOpacity.setValue(Math.max(0, Math.min(1, progress)));
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 150 || gestureState.vy > 0.5) {
          Animated.parallel([
            Animated.timing(drawerTranslateY, {
              toValue: height,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.timing(overlayOpacity, {
              toValue: 0,
              duration: 150,
              useNativeDriver: true,
            })
          ]).start(() => {
            const trip = activeOfferRef.current;
            if (trip) {
              setDraftTrips((prevDrafts) => {
                const exists = prevDrafts.some((t) => t.id === trip.id);
                if (exists) return prevDrafts;
                return [...prevDrafts, trip];
              });
              setActiveOffer(null);
              setShowJobBoard(true);
              stopRingtone();
            }
          });
        } else {
          Animated.parallel([
            Animated.spring(drawerTranslateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 50,
              friction: 8,
            }),
            Animated.timing(overlayOpacity, {
              toValue: 1,
              duration: 200,
              useNativeDriver: true,
            })
          ]).start();
        }
      }
    })
  ).current;

  // Central trip synchronization and queuing effect
  useEffect(() => {
    if (!isOnline) {
      setActiveOffer(null);
      setDraftTrips([]);
      setShowJobBoard(false);
      stopRingtone();
      prevAvailableIdsRef.current.clear();
      return;
    }

    // When captain has an active trip (accepted/in_transit/reached_pickup),
    // block ALL new trip offers, alarms, and popups
    if (currentTrip && currentTrip.status !== "pending") {
      stopRingtone();
      setActiveOffer(null);
      setDraftTrips([]);
      setShowJobBoard(false);
      prevAvailableIdsRef.current = new Set(availableTrips.map(t => t.id));
      return;
    }

    const availableIds = new Set(availableTrips.map(t => t.id));

    // 1. Reconcile activeOffer: if it vanished from polled availableTrips (and isn't simulated), clear it!
    let nextActive = activeOfferRef.current;
    if (nextActive && !String(nextActive.id).startsWith("sim_") && !availableIds.has(nextActive.id)) {
      nextActive = null;
      stopRingtone();
    }

    // 2. Reconcile draftTrips: keep only drafts that are still available
    const filteredDrafts = draftTripsRef.current.filter(t => availableIds.has(t.id) || String(t.id).startsWith("sim_"));

    // 3. Find new incoming trips
    const newTrips = availableTrips.filter(t =>
      (!nextActive || t.id !== nextActive.id) &&
      !filteredDrafts.some(d => d.id === t.id)
    );

    // Filter to only genuine new arrivals
    const genuineNewTrips = newTrips.filter(t => !prevAvailableIdsRef.current.has(t.id));

    if (genuineNewTrips.length > 0) {
      const sortedNewTrips = [...genuineNewTrips].sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeA - timeB;
      });

      // Stop any previously requested ringtone before triggering a new one to prevent overlaps
      stopRingtone();
      setTimeout(() => playRingtone(), 50);

      try {
        const trip = sortedNewTrips[0];
        const fare = trip.fareEstimate || trip.fare || 150;
        const serviceType = trip.sourceModel || trip.type || "transport";
        const serviceLabel = String(serviceType).replace(/_/g, " ");

        // Calculate distance to pickup
        let distanceStr = "Nearby";
        if (currentLocation && trip.pickup?.lat && trip.pickup?.lng) {
          const dist = calculateDistanceKm(currentLocation.lat, currentLocation.lng, trip.pickup.lat, trip.pickup.lng);
          distanceStr = `${dist.toFixed(1)} km`;
        }

        // Show beautiful rich notification
        showRichNotification('trip_nearby', {
          fare,
          distance: distanceStr,
          serviceName: serviceLabel,
          pickupAddress: trip.pickup?.address,
        });
      } catch (err) {}

      if (nextActive) {
        const updatedDrafts = [...filteredDrafts];
        sortedNewTrips.forEach(trip => {
          updatedDrafts.push(trip);
        });
        setDraftTrips(updatedDrafts);
      } else {
        const newTrip = sortedNewTrips[0];
        nextActive = newTrip;
        setShowJobBoard(false);

        const updatedDrafts = [...filteredDrafts];
        sortedNewTrips.forEach((trip, idx) => {
          if (idx > 0) {
            updatedDrafts.push(trip);
          }
        });

        setActiveOffer(nextActive);
        setDraftTrips(updatedDrafts);
        setCountdown(5);
      }

    } else {
      if (nextActive !== activeOfferRef.current) {
        setActiveOffer(nextActive);
      }
      if (filteredDrafts.length !== draftTripsRef.current.length) {
        setDraftTrips(filteredDrafts);
      }
    }

    // Update prevAvailableIdsRef
    prevAvailableIdsRef.current = availableIds;

  }, [availableTrips, isOnline, currentTrip]);


  // Countdown timer for incoming active offer request
  useEffect(() => {
    // Timer removed so the trip card does not vanish automatically
  }, [activeOffer, currentTrip]);

  // Pulsing animation trigger for the request card
  useEffect(() => {
    let pulseLoop: any = null;
    if (activeOffer && !currentTrip) {
      pulseAnim.setValue(1);
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();
    } else {
      if (pulseLoop) pulseLoop.stop();
      pulseAnim.setValue(1);
    }
    return () => { if (pulseLoop) pulseLoop.stop(); };
  }, [activeOffer, currentTrip]);

  // Radar search pulse animation trigger
  useEffect(() => {
    let radarLoop: any = null;
    if (isOnline && !activeOffer && !currentTrip && (!showJobBoard || draftTrips.length === 0)) {
      radarAnim.setValue(0);
      radarLoop = Animated.loop(
        Animated.timing(radarAnim, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: true,
        })
      );
      radarLoop.start();
    } else {
      if (radarLoop) radarLoop.stop();
      radarAnim.setValue(0);
    }
    return () => { if (radarLoop) radarLoop.stop(); };
  }, [isOnline, activeOffer, currentTrip, showJobBoard, draftTrips]);

  // Radar interpolation mappings
  const radarScale = radarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 3.2],
  });
  const radarOpacity = radarAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.65, 0.25, 0],
  });

  const handleSelectDraftTrip = useCallback((trip: any) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (hErr) { }
    stopRingtone();
    setActiveOffer(trip);
    setCountdown(5);
    setTimeout(() => playRingtone(), 100);
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        buttons={alertState.buttons}
        onClose={() => setAlertState(prev => ({ ...prev, visible: false }))}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#0F62FE"
            colors={["#0F62FE"]}
          />
        }
      >
        {/* Header */}
        <LinearGradient
          colors={['#002D9C', '#0F62FE', '#458FFF']}
          style={styles.gradientHeader}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerTopRow}>
            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => router.push("/(tabs)/profile")}
            >
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{captain?.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || 'CP'}</Text>
              </View>
              <View>
                <Text style={styles.greetingText}>Good Morning 👋</Text>
                <Text style={styles.captainNameText}>{captain?.name || "Captain"}</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={[styles.onDutyToggle, isOnline ? styles.onDutyOn : styles.onDutyOff]}
                onPress={() => handleOnlineToggle(!isOnline)}
                activeOpacity={0.8}
              >
                <Text style={[styles.onDutyText, isOnline ? styles.onDutyTextOn : styles.onDutyTextOff]}>
                  {isOnline ? "On Duty" : "Off Duty"}
                </Text>
                <View style={[styles.toggleSwitchDot, isOnline ? styles.toggleSwitchDotOn : styles.toggleSwitchDotOff]} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.notificationBtn}
                onPress={() => setAlertState({
                  visible: true,
                  title: "Notifications",
                  message: "You have no new notifications.",
                  type: 'info',
                })}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Feather name="bell" size={20} color="#FFFFFF" />
                <View style={styles.notificationDot} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Wallet card */}
          <TouchableOpacity
            style={styles.walletCard}
            onPress={() => router.push("/(tabs)/earnings")}
          >
            <View style={styles.walletLeft}>
              <View style={styles.walletIconBox}>
                <Feather name="briefcase" size={20} color="#38BDF8" />
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.walletLabel}>Wallet balance</Text>
                <Text style={styles.walletBalance}>₹{walletBalance.toLocaleString("en-IN")}</Text>
              </View>
            </View>
            <View style={styles.cashoutBtn}>
              <Text style={styles.cashoutBtnText}>Cashout</Text>
            </View>
          </TouchableOpacity>
        </LinearGradient>

        {/* Hero earnings card */}
        <View style={styles.heroEarningsCard}>
          <View style={styles.heroEarningsTop}>
            <View>
              <Text style={styles.heroEarningsLabel}>{"Today's earnings"}</Text>
              <Text style={styles.heroEarningsVal}>₹{earnings.toLocaleString("en-IN")}</Text>
            </View>
            <TouchableOpacity style={styles.detailsBtn} onPress={() => router.push("/(tabs)/earnings")}>
              <Text style={styles.detailsBtnText}>Details</Text>
              <Feather name="chevron-right" size={14} color="#2563EB" />
            </TouchableOpacity>
          </View>
          <View style={styles.heroStatsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{todayTrips}</Text>
              <Text style={styles.statLabel}>Rides</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>★ {rating.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>₹{Math.max(0, 2500 - earnings).toLocaleString("en-IN")}</Text>
              <Text style={styles.statLabel}>To target</Text>
            </View>
          </View>
          <View style={styles.targetProgressContainer}>
            <View style={styles.targetProgressLabels}>
              <Text style={styles.targetLabel}>Daily target progress</Text>
              <Text style={styles.targetPct}>{Math.min(100, Math.round((earnings / 2500) * 100))}%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <LinearGradient colors={['#0F62FE', '#002D9C']} style={[styles.progressBarFill, { width: `${Math.min(100, Math.round((earnings / 2500) * 100))}%` }]} />
            </View>
          </View>
        </View>

        {/* Available Trips List (Inline, top of home screen) */}
        {isOnline && !currentTrip && (
          <View style={styles.inlineJobBoard}>
            <View style={styles.inlineJobBoardHeader}>
              <Text style={styles.inlineJobBoardTitle}>Available Trips</Text>
              {availableTrips.length > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.sortToggleButton,
                      sortByNearest ? styles.sortToggleButtonActive : styles.sortToggleButtonInactive
                    ]}
                    onPress={() => {
                      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch (e) { }
                      setSortByNearest(!sortByNearest);
                    }}
                  >
                    <Feather name="map-pin" size={12} color={sortByNearest ? '#FFFFFF' : '#0F62FE'} style={{ marginRight: 4 }} />
                    <Text style={[styles.sortToggleText, sortByNearest ? styles.sortToggleTextActive : styles.sortToggleTextInactive]}>
                      {sortByNearest ? "Nearest" : "Sort: Nearest"}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.inlineJobCountBadge}>
                    <Text style={styles.inlineJobCountText}>{availableTrips.length} jobs</Text>
                  </View>
                </View>
              )}
            </View>
            {availableTrips.length > 0 ? (
              <View style={styles.inlineJobBoardList}>
                {sortedTrips.map((trip) => {
                  if (!trip || !trip.pickup) return null;
                  const distanceToPickup = (currentLocation && trip.pickup?.lat && trip.pickup?.lng)
                    ? calculateDistanceKm(currentLocation.lat, currentLocation.lng, trip.pickup.lat, trip.pickup.lng).toFixed(1)
                    : "4.6";
                  const tripDistance = (trip.pickup?.lat && trip.pickup?.lng && trip.delivery?.lat && trip.delivery?.lng)
                    ? calculateDistanceKm(trip.pickup.lat, trip.pickup.lng, trip.delivery.lat, trip.delivery.lng).toFixed(1)
                    : trip.distanceKm?.toFixed(1) || "N/A";
                  return (
                    <View key={trip.id} style={styles.inlineJobCard}>
                      <View style={styles.jobCardLeft}>
                        <View style={styles.jobIconCircle}>
                          <Feather name={trip.sourceModel === "parcel" ? "package" : "navigation"} size={16} color="#B8860B" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                            <Text style={styles.jobDistanceText}>{distanceToPickup} km away</Text>
                            <Text style={[styles.jobDistanceText, { color: isDark ? '#94A3B8' : '#64748B' }]}>•</Text>
                            <Text style={[styles.jobDistanceText, { color: '#B8860B' }]}>Trip: {tripDistance} km</Text>
                          </View>
                          {trip.createdAt && (
                            <View style={[styles.jobTimeBadge, { marginBottom: 4 }]}>
                              <Feather name="clock" size={10} color={isDark ? '#94A3B8' : '#64748B'} style={{ marginRight: 2 }} />
                              <Text style={styles.jobTimeText}>
                                {new Date(trip.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </Text>
                            </View>
                          )}
                          <Text style={styles.jobAddressText} numberOfLines={1}>
                            From: {trip.pickup?.address || "Pickup Location"}
                          </Text>
                          <Text style={styles.jobAddressText} numberOfLines={1}>
                            To: {trip.delivery?.address || "Drop Location"}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.jobCardRight}>
                        <Text style={styles.jobFareText}>₹{trip.fareEstimate || trip.fare || 150}</Text>
                        <TouchableOpacity style={styles.jobViewBtn} onPress={() => handleSelectDraftTrip(trip)}>
                          <Text style={styles.jobViewBtnText}>View</Text>
                          <Feather name="chevron-right" size={10} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.noTripsCard}>
                <Feather name="info" size={16} color={isDark ? '#94A3B8' : '#64748B'} style={{ marginRight: 8 }} />
                <Text style={styles.noTripsText}>No available trips</Text>
              </View>
            )}
          </View>
        )}

        {/* On Duty Status / Map view */}
        <View style={styles.ctaContainer}>
          {!isOnline ? (
            <View style={styles.offlinePlaceholderCard}>
              <View style={styles.offlineIconBg}>
                <Feather name="slash" size={24} color="#0F62FE" />
              </View>
              <Text style={styles.offlineTitle}>You are Offline</Text>
              <Text style={styles.offlineSub}>{"Toggle \"On Duty\" at the top to start receiving premium ride assignments and view live demand zones."}</Text>
            </View>
          ) : currentTrip && currentTrip.status !== "pending" ? (
            // SINGLE-MAP GUARANTEE: while a trip is active, the fullscreen
            // ActiveTripMap overlay owns the ONLY map WebView. Keeping this
            // idle one mounted too meant TWO WebGL WebViews ran at once —
            // the hidden one kept loading tiles and following location
            // behind the overlay until the device killed the app (the
            // "renders for a while then closes" crash). This section is
            // fully covered by the overlay anyway.
            <View />
          ) : (
            <View >
              <View style={[styles.onlineMapCard, styles.onlineMapArea]}>
                <Map
                  pickup={
                    currentTrip
                      ? pickupCoordinates
                      : activeOffer
                        ? normalizeCoordinates(activeOffer.pickup)
                        : null
                  }
                  drop={
                    currentTrip
                      ? deliveryCoordinates
                      : activeOffer
                        ? normalizeCoordinates(activeOffer.delivery ?? activeOffer.destination)
                        : null
                  }
                  currentLocation={currentLocation}
                  vehicleType={vehicleType}
                  theme={theme}
                  style={StyleSheet.absoluteFillObject}
                />
              </View>
              <View style={styles.onlineMapFooter}>
                <View>
                  <Text style={styles.onlineMapFooterTitle}>Finding trips nearby…</Text>
                  <Text style={styles.onlineMapFooterSub}>3 captains online in your area</Text>
                </View>
                <View style={styles.onlineActionsRow}>
                  <TouchableOpacity style={styles.simulateBtnCenter} onPress={handleSimulateTrip}>
                    <Text style={styles.simulateBtnText}>Simulate Ride Assignment</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Quick widgets */}
        <View style={styles.widgetsGrid}>
          <View style={styles.widgetCard}>
            <Feather name="droplet" size={16} color="#B8860B" />
            <Text style={styles.widgetLabel}>Petrol</Text>
            <Text style={styles.widgetVal}>₹104.8</Text>
            <Text style={{ fontSize: 8, color: '#94A3B8', marginTop: 2 }}>Sample</Text>
          </View>
          <View style={styles.widgetCard}>
            <Feather name="sun" size={16} color="#38BDF8" />
            <Text style={styles.widgetLabel}>Weather</Text>
            <Text style={styles.widgetVal}>28°C</Text>
            <Text style={{ fontSize: 8, color: '#94A3B8', marginTop: 2 }}>Sample</Text>
          </View>
          <View style={styles.widgetCard}>
            <Feather name="zap" size={16} color="#2563EB" />
            <Text style={styles.widgetLabel}>Peak</Text>
            <Text style={styles.widgetVal}>1.6x</Text>
            <Text style={{ fontSize: 8, color: '#94A3B8', marginTop: 2 }}>Sample</Text>
          </View>
        </View>


        {/* Hotspots */}
        <View style={styles.hotspotsContainer}>
          <View style={styles.hotspotsHeader}>
            <Text style={styles.hotspotsTitle}>Hotspots nearby</Text>
            <Text style={styles.hotspotsZone}>{city || "Bangalore"}</Text>
          </View>

          {hotspots.map(h => (
            <View key={h.name} style={styles.hotspotCard}>
              <View style={styles.hotspotLeft}>
                <View style={styles.hotspotIconBox}>
                  <Feather name="map-pin" size={18} color="#2563EB" />
                </View>
                <View>
                  <Text style={styles.hotspotName}>{h.name}</Text>
                  <Text style={styles.hotspotRides}>{h.rides} active requests</Text>
                </View>
              </View>
              <View style={styles.hotspotSurgeBadge}>
                <Text style={styles.hotspotSurgeText}>🔥 {h.surge}x</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Swipeable Bottom Drawer for Incoming Trip Assign Request */}
      {isOnline && mostRecentTrip && !currentTrip && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 1000 }]} pointerEvents="box-none">
          <Animated.View
            style={[
              styles.requestModalOverlay,
              {
                opacity: overlayOpacity
              }
            ]}
          >
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={minimizeDrawer}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.requestModalCardAbsolute,
              {
                transform: [{ translateY: drawerTranslateY }]
              }
            ]}
            {...panResponder.panHandlers}
          >
            <View style={styles.drawerHandle} />
            {(() => {
              const sType = (mostRecentTrip?.serviceType || mostRecentTrip?.type || "").toLowerCase();
              const srcModel = (mostRecentTrip?.sourceModel || "").toLowerCase();
              let serviceIcon = "navigation";
              let serviceLabel = "Ride Request";
              let serviceColor = "#0F62FE";
              let pickupLabel = "Pickup";
              let dropLabel = "Drop-off";

              if (sType.includes("bike") || sType.includes("ride")) {
                serviceIcon = "navigation";
                serviceLabel = "Bike Ride";
                serviceColor = "#27AE60";
                pickupLabel = "Pick up rider";
                dropLabel = "Drop rider";
              } else if (sType.includes("cab") || sType.includes("car")) {
                serviceIcon = "navigation";
                serviceLabel = "Cab Booking";
                serviceColor = "#1A73E8";
                pickupLabel = "Pick up passenger";
                dropLabel = "Drop passenger";
              } else if (srcModel === "parcel" || sType.includes("parcel") || sType.includes("local")) {
                serviceIcon = "package";
                serviceLabel = "Parcel Delivery";
                serviceColor = "#D97706";
                pickupLabel = "Collect parcel";
                dropLabel = "Deliver parcel";
              } else if (sType.includes("truck") || sType.includes("freight") || sType.includes("intra")) {
                serviceIcon = "truck";
                serviceLabel = "Truck Booking";
                serviceColor = "#7C3AED";
                pickupLabel = "Load cargo";
                dropLabel = "Unload cargo";
              } else if (sType.includes("packer") || sType.includes("mover")) {
                serviceIcon = "home";
                serviceLabel = "Packers & Movers";
                serviceColor = "#DC2626";
                pickupLabel = "Pickup items";
                dropLabel = "Deliver items";
              } else if (sType.includes("all india") || sType.includes("all_india")) {
                serviceIcon = "send";
                serviceLabel = "All India Parcel";
                serviceColor = "#0891B2";
                pickupLabel = "Collect shipment";
                dropLabel = "Deliver shipment";
              }

              return (
                <>
                  <View style={styles.requestModalHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={[styles.serviceTypeBadge, { backgroundColor: serviceColor + '18' }]}>
                        <Feather name={serviceIcon as any} size={14} color={serviceColor} />
                        <Text style={[styles.serviceTypeBadgeText, { color: serviceColor }]}>{serviceLabel}</Text>
                      </View>
                    </View>
                    <TouchableOpacity style={styles.closeBtn} onPress={minimizeDrawer}>
                      <Feather name="x" size={16} color={isDark ? "#FFFFFF" : "#121212"} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.requestModalFareRow}>
                    <Text style={styles.fareAmountLarge}>₹{mostRecentTrip?.fareEstimate || mostRecentTrip?.fare || 142}</Text>
                    <Text style={styles.fareEstLabel}>Estimated fare</Text>
                  </View>

                  <View style={styles.requestModalLocations}>
                    <View style={styles.locationTimeline}>
                      <View style={[styles.locationDotPickup, { backgroundColor: serviceColor }]} />
                      <View style={[styles.locationLine, { backgroundColor: serviceColor + '40' }]} />
                      <View style={styles.locationDotDrop} />
                    </View>
                    <View style={styles.locationTexts}>
                      <View style={styles.locationItem}>
                        <Text style={styles.locationLabel}>{pickupLabel}</Text>
                        <Text style={styles.locationValue} numberOfLines={1}>{mostRecentTrip?.pickup?.address || "Pickup Location"}</Text>
                      </View>
                      <View style={styles.locationItem}>
                        <Text style={styles.locationLabel}>{dropLabel}</Text>
                        <Text style={styles.locationValue} numberOfLines={1}>{(mostRecentTrip?.delivery?.address || mostRecentTrip?.destination?.address) || "Drop Location"}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.requestModalStats}>
                    <View style={styles.requestModalStatBox}>
                      <Feather name="map-pin" size={14} color={serviceColor} style={{ marginBottom: 4 }} />
                      <Text style={styles.requestModalStatVal}>
                        {(() => {
                          if (currentLocation && mostRecentTrip?.pickup?.lat && mostRecentTrip?.pickup?.lng) {
                            return calculateDistanceKm(currentLocation.lat, currentLocation.lng, mostRecentTrip.pickup.lat, mostRecentTrip.pickup.lng).toFixed(1) + " km";
                          }
                          return "4.6 km";
                        })()}
                      </Text>
                      <Text style={styles.requestModalStatLabel}>To Pickup</Text>
                    </View>
                    <View style={styles.requestModalStatBox}>
                      <Feather name="navigation" size={14} color="#B8860B" style={{ marginBottom: 4 }} />
                      <Text style={styles.requestModalStatVal}>
                        {(() => {
                          if (mostRecentTrip?.distanceKm) {
                            return mostRecentTrip.distanceKm.toFixed(1) + " km";
                          }
                          if (mostRecentTrip?.pickup?.lat && mostRecentTrip?.pickup?.lng && mostRecentTrip?.delivery?.lat && mostRecentTrip?.delivery?.lng) {
                            return (calculateDistanceKm(mostRecentTrip.pickup.lat, mostRecentTrip.pickup.lng, mostRecentTrip.delivery.lat, mostRecentTrip.delivery.lng) * 1.4).toFixed(1) + " km";
                          }
                          return "N/A";
                        })()}
                      </Text>
                      <Text style={styles.requestModalStatLabel}>Trip Distance</Text>
                    </View>
                    <View style={styles.requestModalStatBox}>
                      <Feather name="clock" size={14} color="#64748B" style={{ marginBottom: 4 }} />
                      <Text style={styles.requestModalStatVal}>
                        {(() => {
                          if (currentLocation && mostRecentTrip?.pickup?.lat && mostRecentTrip?.pickup?.lng) {
                            const dist = calculateDistanceKm(currentLocation.lat, currentLocation.lng, mostRecentTrip.pickup.lat, mostRecentTrip.pickup.lng);
                            return Math.max(2, Math.round(dist * 2)) + " min";
                          }
                          return "N/A";
                        })()}
                      </Text>
                      <Text style={styles.requestModalStatLabel}>ETA</Text>
                    </View>
                  </View>

                  <View style={styles.requestModalActions}>
                    <TouchableOpacity style={styles.requestModalDeclineBtn} onPress={declineDrawer}>
                      <Text style={styles.requestModalDeclineText}>Decline</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.requestModalAcceptBtn} onPress={() => handleAcceptTrip(mostRecentTrip.id, mostRecentTrip)}>
                      <LinearGradient colors={['#2563EB', '#1D4ED8']} style={styles.requestModalAcceptGradient}>
                        <Text style={styles.requestModalAcceptText}>Accept · ₹{mostRecentTrip?.fareEstimate || mostRecentTrip?.fare || 142}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </Animated.View>
        </View>
      )}

      {/* Inline Available Trips list handles displaying available jobs vertically at the top of the screen */}

      {/* Active Trip - Full screen map + bottom sheet.
          The navigation engine + live GPS live inside ActiveTripMap so their
          churn never re-renders this screen. */}
      {currentTrip && currentTrip.status !== "pending" && (
        <View style={isMapFullscreen ? styles.activeTripMapFullscreen : styles.activeTripMapContainer}>
          <ActiveTripMap
            tripStatus={currentTrip.status}
            pickup={pickupCoordinates}
            drop={deliveryCoordinates}
            pickupLabel={currentTrip.pickup?.address}
            dropLabel={currentTrip.delivery?.address || currentTrip.destination?.address}
            vehicleType={vehicleType}
            theme={theme}
            routeGeometry={routeHook.geometry}
            congestionSegments={(routeHook.route as any)?.congestion ?? null}
            routeDistanceMeters={routeHook.distanceMeters}
            routeDurationSeconds={routeHook.durationSeconds}
            coarseLocation={currentLocation}
            isMapFullscreen={isMapFullscreen}
            onToggleFullscreen={() => setIsMapFullscreen((v) => !v)}
            onOpenExternalMaps={(target) => openInGoogleMaps(currentTrip, target)}
          />
        </View>
      )}
      {currentTrip && currentTrip.status !== "pending" && !isMapFullscreen && (
        <KeyboardAvoidingView
          style={styles.activeTripDrawer}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
          <View style={styles.drawerHandle} />
          <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
          <View style={styles.activeTripHeader}>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>
                {(() => {
                  switch (currentTrip.status) {
                    case 'accepted': return 'HEADING TO PICKUP';
                    case 'reached_pickup': return 'AT PICKUP POINT';
                    case 'in_transit':
                    case 'in_progress': return 'TRIP IN PROGRESS';
                    default: return (currentTrip.status || 'ACTIVE').toUpperCase().replace(/_/g, ' ');
                  }
                })()}
              </Text>
            </View>
            <Text style={styles.activeTripId}>ID: {currentTrip.id || "RD-0000"}</Text>
          </View>

          <View style={styles.detailsTimelineRow}>
            <View style={styles.detailsTimelineGutter}>
              <View style={[styles.timelineDot, { backgroundColor: '#1A73E8' }]} />
              <View style={styles.detailsTimelineConnector} />
              <View style={[styles.timelineDot, { backgroundColor: '#B8860B' }]} />
            </View>
            <View style={styles.detailsTimelineContent}>
              <View>
                <Text style={styles.detailsLabel}>PICKUP FROM</Text>
                <Text style={styles.detailsText} numberOfLines={1}>
                  {currentTrip.pickup?.address || "Pickup Location"}
                </Text>
              </View>
              <View style={{ marginTop: 14 }}>
                <Text style={styles.detailsLabel}>DELIVERY TO</Text>
                <Text style={styles.detailsText} numberOfLines={1}>
                  {currentTrip.delivery?.address || "Destination Address"}
                </Text>
              </View>
            </View>
          </View>

          {/* User Contact Strip — chat is always reachable during an active
              trip, even when the user profile fields failed to hydrate. */}
          <View style={styles.userContactStrip}>
            <Feather name="user" size={16} color="#1A73E8" />
            <Text style={styles.userContactName} numberOfLines={1}>
              {currentTrip.userName || "Customer"}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.userCallBtn, { backgroundColor: '#1A73E8' }]}
                onPress={openChat}
              >
                <Feather name="message-square" size={14} color="#fff" />
                {unreadChat > 0 && (
                  <View style={styles.chatBadge}>
                    <Text style={styles.chatBadgeText}>{unreadChat > 9 ? "9+" : unreadChat}</Text>
                  </View>
                )}
              </TouchableOpacity>
              {Boolean(currentTrip.userPhone) && (
                <TouchableOpacity
                  style={styles.userCallBtn}
                  onPress={() => Linking.openURL(`tel:${currentTrip.userPhone}`)}
                >
                  <Feather name="phone" size={14} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.drawerDivider} />

          <View style={styles.activeTripMeta}>
            <View>
              <Text style={styles.detailsLabel}>EST. EARNINGS</Text>
              <Text style={styles.activeTripPrice}>₹{currentTrip.fareEstimate || currentTrip.fare || 0}</Text>
            </View>
            <View>
              <Text style={styles.detailsLabel}>TRIP DISTANCE</Text>
              <Text style={styles.activeTripPrice}>
                {(() => {
                  if (currentTrip?.distanceKm != null && Number.isFinite(Number(currentTrip.distanceKm)) && Number(currentTrip.distanceKm) > 0) {
                    return Number(currentTrip.distanceKm).toFixed(1) + " km";
                  }
                  if (currentTrip?.pickup?.lat && currentTrip?.pickup?.lng && currentTrip?.delivery?.lat && currentTrip?.delivery?.lng) {
                    return (calculateDistanceKm(currentTrip.pickup.lat, currentTrip.pickup.lng, currentTrip.delivery.lat, currentTrip.delivery.lng) * 1.4).toFixed(1) + " km";
                  }
                  return "N/A";
                })()}
              </Text>
            </View>
            <View>
              <Text style={styles.detailsLabel}>ETA</Text>
              <Text style={styles.activeTripPrice}>
                {routeHook.durationSeconds != null ? `${Math.ceil(routeHook.durationSeconds / 60)} min` : (() => {
                  const d = currentTrip?.distanceKm || (currentTrip?.pickup?.lat && currentTrip?.delivery?.lat
                    ? calculateDistanceKm(currentTrip.pickup.lat, currentTrip.pickup.lng, currentTrip.delivery.lat, currentTrip.delivery.lng) * 1.4
                    : 0);
                  return d > 0 ? Math.max(2, Math.round(d * 2)) + " min" : "N/A";
                })()}
              </Text>
            </View>
          </View>

          <View style={styles.activeTripActions}>
            {(currentTrip.status === "accepted" || currentTrip.status === "in_transit" || currentTrip.status === "in_progress") && (
              <TouchableOpacity
                style={styles.navigateBtn}
                onPress={() => {
                  openInGoogleMaps(currentTrip, currentTrip.status === "accepted" ? "pickup" : "destination");
                }}
              >
                <Feather name="navigation" size={16} color="#1A73E8" style={{ marginRight: 8 }} />
                <Text style={styles.navigateBtnText}>Open in Google Maps</Text>
              </TouchableOpacity>
            )}

            {currentTrip.status === "accepted" && (
              <TouchableOpacity
                style={[styles.actionBtnPrimary, actionBusy && { opacity: 0.6 }]}
                onPress={() => handleReachedPickup(currentTrip.id)}
                disabled={actionBusy}
              >
                <Text style={styles.actionBtnText}>{actionBusy ? "UPDATING…" : "ARRIVED AT PICKUP"}</Text>
              </TouchableOpacity>
            )}

            {currentTrip.status === "reached_pickup" && (
              <ActiveTripOtpCard
                heading="ENTER 4-DIGIT VERIFICATION CODE"
                buttonLabel="START TRIP"
                isDark={isDark}
                onSubmit={(code) => handleStartTrip(currentTrip.id, code)}
              />
            )}

            {(currentTrip.status === "in_transit" || currentTrip.status === "in_progress") && (
              <View style={{ gap: 8 }}>
                {/* For bike/cab (no drop OTP): show COMPLETE TRIP directly */}
                {/* For parcel/packers (needs drop OTP): show ARRIVED AT DESTINATION */}
                {!currentTrip.requiresDropOtp ? (
                  <TouchableOpacity
                    style={[styles.actionBtnPrimary, actionBusy && { opacity: 0.6 }]}
                    onPress={() => handleCompleteTrip(currentTrip.id)}
                    disabled={actionBusy}
                  >
                    <Text style={styles.actionBtnText}>{actionBusy ? "COMPLETING…" : "COMPLETE TRIP"}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.actionBtnPrimary, actionBusy && { opacity: 0.6 }]}
                    onPress={() => handleCompleteTrip(currentTrip.id)}
                    disabled={actionBusy}
                  >
                    <Text style={styles.actionBtnText}>{actionBusy ? "UPDATING…" : "ARRIVED AT DESTINATION"}</Text>
                  </TouchableOpacity>
                )}

                {!currentTrip.requiresDropOtp && (
                    <TouchableOpacity
                      style={styles.endRideEarlyBtn}
                      onPress={() => {
                        try {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        } catch (e) { }
                        setShowEndRideEarlyModal(true);
                      }}
                    >
                      <Feather name="alert-triangle" size={16} color="#EF4444" style={{ marginRight: 6 }} />
                      <Text style={styles.endRideEarlyBtnText}>End Ride Early</Text>
                    </TouchableOpacity>
                  )}
              </View>
            )}

            {currentTrip.status === "reached_destination" && (
              <ActiveTripOtpCard
                heading="ENTER 4-DIGIT DELIVERY CODE"
                buttonLabel="COMPLETE TRIP"
                isDark={isDark}
                onSubmit={(code) => handleCompleteTrip(currentTrip.id, code)}
              />
            )}
          </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* End Ride Early Modal — keyboard-aware so the "Other" reason input
          stays visible above the keyboard. */}
      {showEndRideEarlyModal && currentTrip && (
        <KeyboardAvoidingView behavior="padding" style={styles.requestModalOverlay}>
          <View style={[styles.requestModalCard, { maxHeight: '90%' }]}>
            <View style={styles.requestModalHeader}>
              <Text style={[styles.jobBoardTitle, { fontSize: 18, color: '#EF4444' }]}>End Ride Early</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  setShowEndRideEarlyModal(false);
                  setEndRideReason("");
                  setCustomEndReason("");
                }}
              >
                <Feather name="x" size={16} color={isDark ? "#FFFFFF" : "#121212"} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ marginBottom: 16 }}>
              <Text style={[styles.detailsLabel, { marginBottom: 12 }]}>SELECT REASON FOR ENDING EARLY</Text>

              {[
                "Passenger requested early dropoff",
                "Vehicle breakdown / flat tire",
                "Medical or personal emergency",
                "Safety concerns / route blocked",
                "Other"
              ].map((reason) => {
                const isSelected = endRideReason === reason;
                return (
                  <TouchableOpacity
                    key={reason}
                    style={[
                      styles.reasonOptionCard,
                      isSelected && styles.reasonOptionCardSelected
                    ]}
                    onPress={() => {
                      try {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      } catch (e) { }
                      setEndRideReason(reason);
                    }}
                  >
                    <View style={[
                      styles.radioCircle,
                      isSelected && styles.radioCircleActive
                    ]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                    <Text style={[
                      styles.reasonOptionText,
                      isSelected && styles.reasonOptionTextSelected
                    ]}>
                      {reason}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {endRideReason === "Other" && (
                <TextInput
                  style={styles.customReasonInput}
                  placeholder="Please specify the reason..."
                  placeholderTextColor={isDark ? "#64748B" : "#94A3B8"}
                  value={customEndReason}
                  onChangeText={setCustomEndReason}
                  multiline
                  numberOfLines={3}
                />
              )}

              <View style={styles.faqSectionContainer}>
                <Text style={[styles.detailsLabel, { marginTop: 16, marginBottom: 12 }]}>CAPTAIN FAQS & GUIDELINES</Text>

                <View style={styles.faqItem}>
                  <Text style={styles.faqQuestion}>Q: How is the fare calculated for early termination?</Text>
                  <Text style={styles.faqAnswer}>
                    A: Winkget Express calculates a pro-rata fare based on actual GPS distance traveled. The remaining amount is refunded to the passenger.
                  </Text>
                </View>

                <View style={styles.faqItem}>
                  <Text style={styles.faqQuestion}>Q: Will this affect my captain rating or metrics?</Text>
                  <Text style={styles.faqAnswer}>
                    A: No penalty is applied if ending early is passenger-initiated or due to emergency/breakdown, provided you specify the correct reason.
                  </Text>
                </View>

                <View style={styles.faqItem}>
                  <Text style={styles.faqQuestion}>Q: What if the passenger refuses to pay the pro-rata amount?</Text>
                  <Text style={styles.faqAnswer}>
                    A: Please end the ride in the app first. Do not argue with the passenger. Support will review GPS logs and settle any dispute automatically.
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.requestModalActions}>
              <TouchableOpacity
                style={styles.requestModalDeclineBtn}
                onPress={() => {
                  setShowEndRideEarlyModal(false);
                  setEndRideReason("");
                  setCustomEndReason("");
                }}
              >
                <Text style={styles.requestModalDeclineText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.requestModalAcceptBtn,
                  (!endRideReason || (endRideReason === "Other" && !customEndReason.trim())) && { opacity: 0.5 }
                ]}
                disabled={!endRideReason || (endRideReason === "Other" && !customEndReason.trim())}
                onPress={async () => {
                  try {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  } catch (e) { }

                  setShowEndRideEarlyModal(false);

                  // Call complete trip with early termination reason
                  const reason = endRideReason === 'Other' ? customEndReason : endRideReason;
                  try {
                    const isSimulated = String(currentTrip.id).startsWith("sim_");
                    if (!isSimulated) {
                      const tripType = currentTrip.type || "transport";
                      await captainTripApi.reachedDestination(currentTrip.id, tripType, { earlyEndReason: reason });
                      await fetchCaptainStats();
                      const doneSocket = getSocket();
                      if (doneSocket && doneSocket.connected) {
                        emitTripCompleted(doneSocket, currentTrip.id);
                      }
                    }
                    setCurrentTrip(null);
                  } catch (error: any) {
                    // Fallback: try standard completion if the endpoint doesn't support reason param
                    await handleCompleteTrip(currentTrip.id);
                  }

                  // Clean up reasons
                  setEndRideReason("");
                  setCustomEndReason("");
                }}
              >
                <LinearGradient colors={['#EF4444', '#DC2626']} style={styles.requestModalAcceptGradient}>
                  <Text style={styles.requestModalAcceptText}>Confirm End Ride</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
      <ChatDrawer
        visible={isChatOpen}
        onClose={closeChat}
        tripId={currentTrip?.id || ""}
        name={currentTrip?.userName || "Customer"}
        phone={currentTrip?.userPhone}
      />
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
  const highlightBg = isDark ? "#1C263F" : "#DBEAFE";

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
    mapWrapper: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 1,
    },
    headerContainer: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 55 : 40,
      left: 16,
      right: 16,
      zIndex: 10,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: cardBg,
      borderRadius: 30,
      paddingVertical: 4,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 3,
    },
    headerMenuBtn: {
      padding: 8,
    },
    headerRightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    headerIconBtn: {
      padding: 8,
      position: 'relative',
    },
    bellYellowDot: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#FFCC00',
      borderWidth: 1.5,
      borderColor: cardBg,
    },
    onlinePillContainer: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 120 : 105,
      left: 0,
      right: 0,
      zIndex: 9,
      alignItems: 'center',
    },
    onlinePill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: cardBg,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    onlineDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#27AE60',
      marginRight: 6,
    },
    onlineText: {
      fontSize: 14,
      fontWeight: '600',
      color: textPrimary,
    },
    dailyEarningsCard: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 125 : 110,
      left: 16,
      right: 16,
      zIndex: 9,
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 3,
    },
    dailyEarningsLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    walletIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: isDark ? '#2D2005' : '#FDF7E7',
      justifyContent: 'center',
      alignItems: 'center',
    },
    dailyEarningsLabel: {
      fontSize: 12,
      color: textMuted,
      fontWeight: '500',
    },
    dailyEarningsVal: {
      fontSize: 26,
      fontWeight: '800',
      color: textPrimary,
      marginTop: 2,
    },
    requestCardContainer: {
      position: 'absolute',
      top: '25%',
      left: 20,
      right: 20,
      zIndex: 100,
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 20,
      elevation: 8,
    },
    requestCardGradientBorder: {
      padding: 2.5,
      borderRadius: 24,
    },
    requestCardInner: {
      backgroundColor: cardBg,
      borderRadius: 22,
      padding: 24,
      alignItems: 'center',
    },
    requestIconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: isDark ? '#2D2005' : '#FDF7E7',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? '#4A3B12' : '#F9EBCC',
    },
    requestTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: textPrimary,
      textAlign: 'center',
      fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    },
    starSparkContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginVertical: 12,
    },
    sparkLine: {
      width: 60,
      height: 1,
      backgroundColor: borderColor,
    },
    starSpark: {
      fontSize: 16,
      color: '#B8860B',
    },
    requestRow: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      paddingVertical: 10,
      paddingHorizontal: 8,
    },
    requestRowIconCircleBlue: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? '#1E293B' : '#E8F0FE',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
    },
    requestRowIconCircleGold: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? '#2D2005' : '#FDF7E7',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
    },
    rupeeIcon: {
      fontSize: 18,
      fontWeight: '700',
      color: '#B8860B',
    },
    requestRowContent: {
      flex: 1,
    },
    requestRowLabel: {
      fontSize: 11,
      color: textMuted,
      fontWeight: '500',
    },
    requestRowVal: {
      fontSize: 20,
      fontWeight: '800',
      color: textPrimary,
      marginTop: 1,
    },
    requestRowDivider: {
      height: 1,
      backgroundColor: innerBorder,
      width: '100%',
      marginVertical: 4,
    },
    requestButtonsRow: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 20,
      width: '100%',
    },
    declineButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: borderColor,
      backgroundColor: cardBg,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    declineButtonText: {
      fontSize: 15,
      fontWeight: '700',
      color: textMuted,
    },
    acceptButton: {
      flex: 1.2,
      height: 48,
      borderRadius: 12,
      backgroundColor: '#1A73E8',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#1A73E8',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 3,
    },
    acceptButtonText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    bottomDrawerOffline: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      backgroundColor: cardBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 110 : 95,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 12,
      elevation: 5,
      borderWidth: 1,
      borderColor: innerBorder,
    },
    drawerHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: borderColor,
      alignSelf: 'center',
      marginBottom: 20,
    },
    statsRowGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    statBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statDivider: {
      width: 1,
      height: 40,
      backgroundColor: borderColor,
    },
    statValCompleted: {
      fontSize: 16,
      fontWeight: '800',
      color: '#1A73E8',
    },
    statValEarnings: {
      fontSize: 16,
      fontWeight: '800',
      color: '#27AE60',
    },
    statValRating: {
      fontSize: 16,
      fontWeight: '800',
      color: '#B8860B',
    },
    statValTime: {
      fontSize: 16,
      fontWeight: '800',
      color: '#8A2BE2',
    },
    statLbl: {
      fontSize: 10,
      color: textMuted,
      fontWeight: '600',
      marginTop: 4,
    },
    goOnlineBigBtn: {
      height: 52,
      borderRadius: 16,
      backgroundColor: '#1A73E8',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#1A73E8',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 3,
    },
    goOnlineBigBtnText: {
      fontSize: 16,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    bottomDrawerOnline: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      backgroundColor: cardBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 40 : 25,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 12,
      elevation: 5,
      borderWidth: 1,
      borderColor: innerBorder,
    },
    radarContainer: {
      alignSelf: 'center',
      height: 80,
      width: 80,
      justifyContent: 'center',
      alignItems: 'center',
      marginVertical: 10,
    },
    radarRing: {
      position: 'absolute',
      height: 60,
      width: 60,
      borderRadius: 30,
      borderWidth: 1,
    },
    radarCenter: {
      height: 52,
      width: 52,
      borderRadius: 26,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#1A73E8',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 3,
      zIndex: 2,
    },
    radarTitle: {
      color: textPrimary,
      fontSize: 18,
      fontWeight: '800',
      textAlign: 'center',
      marginBottom: 4,
    },
    radarSubtitle: {
      color: textMuted,
      fontSize: 13,
      textAlign: 'center',
      marginBottom: 16,
    },
    compassButton: {
      position: 'absolute',
      right: 16,
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: cardBg,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
      borderWidth: 1,
      borderColor: borderColor,
      zIndex: 8,
    },
    driverProfileCard: {
      position: 'absolute',
      bottom: Platform.OS === 'ios' ? 36 : 20,
      left: 16,
      width: 220,
      backgroundColor: cardBg,
      borderRadius: 16,
      padding: 12,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 9,
    },
    driverAvatarContainer: {
      position: 'relative',
      marginRight: 10,
    },
    driverAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: isDark ? '#1E293B' : '#E0E0E0',
    },
    driverActiveDot: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: '#27AE60',
      borderWidth: 1.5,
      borderColor: cardBg,
    },
    driverInfoContainer: {
      flex: 1,
    },
    driverName: {
      fontSize: 14,
      fontWeight: '700',
      color: textPrimary,
    },
    driverRatingText: {
      fontSize: 11,
      color: textMuted,
      fontWeight: '500',
    },
    driverPlateText: {
      fontSize: 11,
      color: textMuted,
      fontWeight: '600',
      marginTop: 2,
    },
    activeTripMapContainer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '50%',
      zIndex: 9,
    },
    activeTripMapFullscreen: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 50,
    },
    // Top-left twin of mapNavFab (which is anchored right): fullscreen toggle.
    mapFullscreenFab: {
      left: 12,
      right: undefined,
    },
    mapNavFab: {
      position: 'absolute',
      right: 12,
      zIndex: 200,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
      height: 44,
      borderRadius: 22,
      flexDirection: 'row',
      gap: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 4,
    },
    mapNavFabIdle: {
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderColor,
    },
    mapNavFabActive: {
      backgroundColor: '#DC2626',
    },
    mapNavFabLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: '#1A73E8',
    },
    mapNavFabLabelActive: {
      color: '#FFFFFF',
    },
    activeTripDrawer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      backgroundColor: cardBg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderWidth: 1,
      borderColor: innerBorder,
      paddingHorizontal: 24,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 36 : 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -6 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 6,
      maxHeight: '58%',
    },
    activeTripHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    statusBadge: {
      borderRadius: 8,
      paddingVertical: 5,
      paddingHorizontal: 12,
      backgroundColor: isDark ? '#1E293B' : '#E8F0FE',
      borderWidth: 0.5,
      borderColor: '#1A73E8',
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#1A73E8',
      letterSpacing: 0.5,
    },
    activeTripId: {
      color: textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    activeTripMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginVertical: 14,
    },
    activeTripPrice: {
      color: textPrimary,
      fontSize: 28,
      fontWeight: '800',
      marginTop: 2,
    },
    tripTypeBadge: {
      borderRadius: 8,
      paddingVertical: 6,
      paddingHorizontal: 12,
      backgroundColor: isDark ? '#2D2005' : '#FDF7E7',
      borderWidth: 0.8,
      borderColor: '#B8860B',
    },
    tripTypeBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#B8860B',
      letterSpacing: 0.5,
    },
    activeTripActions: {
      width: '100%',
      marginTop: 8,
    },
    navigateBtn: {
      height: 46,
      borderRadius: 12,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
      backgroundColor: isDark ? '#1E293B' : '#E8F0FE',
      borderWidth: 1,
      borderColor: '#1A73E8',
    },
    navigateBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#1A73E8',
    },
    actionBtnPrimary: {
      height: 50,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#1A73E8',
      marginBottom: 12,
      shadowColor: '#1A73E8',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 3,
    },
    actionBtnPrimaryWidth: {
      height: 50,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#1A73E8',
      width: '100%',
      shadowColor: '#1A73E8',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 3,
    },
    actionBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: 0.5,
    },
    dismissBtn: {
      height: 42,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 4,
      borderWidth: 1,
      borderColor: borderColor,
    },
    dismissBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: textMuted,
    },
    otpCard: {
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: borderColor,
      backgroundColor: bg,
      marginBottom: 12,
      alignItems: 'center',
    },
    otpHeading: {
      fontSize: 10,
      fontWeight: '700',
      color: '#B8860B',
      letterSpacing: 1.0,
      marginBottom: 14,
    },
    otpEntry: {
      height: 52,
      width: 140,
      borderWidth: 1,
      borderColor: borderColor,
      borderRadius: 12,
      color: textPrimary,
      fontSize: 22,
      fontWeight: '700',
      textAlign: 'center',
      letterSpacing: 4.0,
      marginBottom: 16,
      backgroundColor: cardBg,
    },
    detailsTimelineRow: {
      flexDirection: 'row',
    },
    detailsTimelineGutter: {
      alignItems: 'center',
      marginRight: 14,
      paddingVertical: 3,
    },
    timelineDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    detailsTimelineConnector: {
      width: 1,
      flex: 1,
      backgroundColor: borderColor,
      marginVertical: 4,
    },
    detailsTimelineContent: {
      flex: 1,
      gap: 14,
    },
    detailsLabel: {
      color: textMuted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    detailsText: {
      color: textPrimary,
      fontSize: 14,
      fontWeight: '600',
      marginTop: 2,
    },
    drawerDivider: {
      height: 1,
      backgroundColor: innerBorder,
      width: '100%',
      marginVertical: 14,
    },
    userContactStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#1E3A5F' : '#EEF4FF',
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginVertical: 8,
      gap: 10,
    },
    userContactName: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: '#1F2937',
    },
    userCallBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#22C55E',
      alignItems: 'center',
      justifyContent: 'center',
    },
    chatBadge: {
      position: 'absolute',
      top: -6,
      right: -6,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#EF4444',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    chatBadgeText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '800',
    },
    timerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#3D1515' : '#FCE8E6',
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderRadius: 12,
      marginTop: 8,
      borderWidth: 0.5,
      borderColor: isDark ? '#7A2222' : '#F4C7C3',
    },
    timerText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#D9381E',
    },
    bottomDrawerJobBoard: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      backgroundColor: cardBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 110 : 95,
      maxHeight: Dimensions.get('window').height * 0.45,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 5,
      borderWidth: 1,
      borderColor: innerBorder,
    },
    jobBoardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    jobBoardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: textPrimary,
    },
    jobCountBadge: {
      backgroundColor: isDark ? '#1E293B' : '#E8F0FE',
      borderRadius: 12,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderWidth: 0.5,
      borderColor: '#1A73E8',
    },
    jobCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#1A73E8',
    },
    jobBoardList: {
      flexGrow: 0,
    },
    jobCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: bg,
      borderRadius: 16,
      padding: 12,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: borderColor,
    },
    jobCardLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: 12,
    },
    jobIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? '#2D2005' : '#FDF7E7',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: isDark ? '#4A3B12' : '#F9EBCC',
    },
    jobDistanceText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#1A73E8',
    },
    jobAddressText: {
      fontSize: 12,
      color: textMuted,
      fontWeight: '500',
      marginTop: 2,
    },
    jobCardRight: {
      alignItems: 'flex-end',
    },
    jobFareText: {
      fontSize: 16,
      fontWeight: '800',
      color: textPrimary,
      marginBottom: 4,
    },
    jobViewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#1A73E8',
      borderRadius: 8,
      paddingVertical: 4,
      paddingHorizontal: 8,
      gap: 2,
    },
    jobViewBtnText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#FFFFFF',
    },

    scrollContent: {
      paddingBottom: 110,
    },
    gradientHeader: {
      paddingTop: 50,
      paddingHorizontal: 20,
      paddingBottom: 80,
      borderBottomLeftRadius: 40,
      borderBottomRightRadius: 40,
      overflow: 'hidden',
    },
    headerTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    profileBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatarCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(255,255,255,0.15)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.3)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '600',
    },
    greetingText: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 11,
      marginBottom: 4,
    },
    captainNameText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '600',
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    statusBadgeSmall: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      gap: 6,
    },
    statusOnline: {
      backgroundColor: 'rgba(39, 174, 96, 0.2)',
    },
    statusOffline: {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    statusDotSmall: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusDotOnline: {
      backgroundColor: '#27AE60',
    },
    statusDotOffline: {
      backgroundColor: 'rgba(255, 255, 255, 0.5)',
    },
    statusTextSmall: {
      fontSize: 11,
      fontWeight: '500',
    },
    statusTextOnline: {
      color: '#FFF',
    },
    statusTextOffline: {
      color: 'rgba(255, 255, 255, 0.8)',
    },
    notificationBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    notificationDot: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#38BDF8',
    },
    walletCard: {
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      borderRadius: 16,
      padding: 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    walletLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    walletIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: 'rgba(56, 189, 248, 0.2)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    walletLabel: {
      color: 'rgba(255, 255, 255, 0.7)',
      fontSize: 11,
      marginBottom: 4,
    },
    walletBalance: {
      color: '#FFF',
      fontSize: 18,
      fontWeight: '700',
    },
    cashoutBtn: {
      backgroundColor: cardBg,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    cashoutBtnText: {
      color: '#2563EB',
      fontSize: 12,
      fontWeight: '600',
    },
    heroEarningsCard: {
      backgroundColor: cardBg,
      borderRadius: 24,
      padding: 20,
      marginHorizontal: 20,
      marginTop: -60,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 8,
    },
    heroEarningsTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    heroEarningsLabel: {
      color: textMuted,
      fontSize: 12,
    },
    heroEarningsVal: {
      fontSize: 30,
      fontWeight: '700',
      color: textTitle,
      marginTop: 4,
    },
    detailsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    detailsBtnText: {
      color: '#2563EB',
      fontSize: 12,
      fontWeight: '600',
    },
    heroStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 16,
      gap: 12,
    },
    statVal: {
      fontSize: 16,
      fontWeight: '700',
      color: textTitle,
    },
    statLabel: {
      fontSize: 10,
      color: textMuted,
      marginTop: 4,
    },
    targetProgressContainer: {
      marginTop: 16,
    },
    targetProgressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    targetLabel: {
      fontSize: 11,
      color: textMuted,
    },
    targetPct: {
      fontSize: 11,
      fontWeight: '600',
      color: textTitle,
    },
    progressBarBg: {
      height: 8,
      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
      borderRadius: 4,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 4,
    },
    ctaContainer: {
      paddingHorizontal: 20,
      marginTop: 20,
    },
    goOnlineBtn: {
      width: '100%',
      shadowColor: '#2563EB',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
      elevation: 8,
    },
    offlinePlaceholderCard: {
      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
      borderRadius: 24,
      padding: 24,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: isDark ? '#334155' : '#E2E8F0',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.3 : 0.1,
      shadowRadius: 12,
      elevation: 5,
    },
    offlineIconBg: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: isDark ? 'rgba(15, 98, 254, 0.2)' : '#EFF6FF',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    offlineTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#1E293B',
      marginBottom: 8,
    },
    offlineSub: {
      fontSize: 13,
      color: isDark ? '#94A3B8' : '#64748B',
      textAlign: 'center',
      lineHeight: 18,
    },
    goOnlineGradient: {
      paddingVertical: 20,
      borderRadius: 16,
      alignItems: 'center',
    },
    goOnlineText: {
      color: '#FFF',
      fontSize: 18,
      fontWeight: '700',
    },
    onlineMapCard: {
      backgroundColor: cardBg,
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 8,
    },
    onlineMapArea: {
      height: 300,
      position: 'relative',
    },
    radarOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(255,255,255,0.1)',
    },
    radarCenterCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: '#0F62FE',
      justifyContent: 'center',
      alignItems: 'center',
    },
    onlineMapFooter: {
      padding: 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    onlineMapFooterTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
    },
    onlineMapFooterSub: {
      fontSize: 12,
      color: textMuted,
      marginTop: 4,
    },
    onlineActionsRow: {
      flexDirection: 'row',
      width: '45%',
    },
    simulateBtn: {
      backgroundColor: '#DBEAFE',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
    },
    simulateBtnCenter: {
      backgroundColor: '#EDF5FF',
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 16,
      width: '100%',
      alignItems: 'center',
    },
    simulateBtnText: {
      color: '#0F62FE',
      fontSize: 11,
      fontWeight: '700',
    },
    goOfflineBtn: {
      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
    },
    goOfflineBtnText: {
      color: textTitle,
      fontSize: 12,
      fontWeight: '600',
    },
    widgetsGrid: {
      flexDirection: 'row',
      paddingHorizontal: 20,
      marginTop: 20,
      gap: 12,
    },
    widgetCard: {
      flex: 1,
      backgroundColor: cardBg,
      borderRadius: 16,
      padding: 12,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    widgetLabel: {
      fontSize: 10,
      color: textMuted,
      marginTop: 8,
    },
    widgetVal: {
      fontSize: 14,
      fontWeight: '700',
      color: textTitle,
      marginTop: 4,
    },
    incentiveBanner: {
      paddingHorizontal: 20,
      marginTop: 20,
    },
    incentiveGradient: {
      padding: 20,
      borderRadius: 24,
      overflow: 'hidden',
    },
    incentiveLabel: {
      color: 'rgba(255,255,255,0.9)',
      fontSize: 12,
      fontWeight: '500',
    },
    incentiveTitle: {
      color: '#FFF',
      fontSize: 20,
      fontWeight: '700',
      marginTop: 4,
    },
    incentiveSub: {
      color: 'rgba(255,255,255,0.9)',
      fontSize: 12,
      marginTop: 4,
    },
    incentiveProgressBg: {
      height: 6,
      backgroundColor: 'rgba(255,255,255,0.25)',
      borderRadius: 3,
      marginTop: 12,
      overflow: 'hidden',
    },
    incentiveProgressFill: {
      height: '100%',
      backgroundColor: '#FFF',
      borderRadius: 3,
    },
    hotspotsContainer: {
      paddingHorizontal: 20,
      marginTop: 24,
    },
    hotspotsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    hotspotsTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
    },
    hotspotsZone: {
      fontSize: 12,
      color: textMuted,
    },
    hotspotCard: {
      backgroundColor: cardBg,
      borderRadius: 16,
      padding: 14,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    hotspotLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    hotspotIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: isDark ? '#1E293B' : '#DBEAFE',
      justifyContent: 'center',
      alignItems: 'center',
    },
    hotspotName: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
    },
    hotspotRides: {
      fontSize: 11,
      color: textMuted,
      marginTop: 2,
    },
    hotspotSurgeBadge: {
      backgroundColor: 'rgba(217, 119, 6, 0.15)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
    },
    hotspotSurgeText: {
      color: '#D97706',
      fontSize: 12,
      fontWeight: '600',
    },
    requestModalOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.4)',
      justifyContent: 'flex-end',
      zIndex: 100,
    },
    requestModalCard: {
      backgroundColor: cardBg,
      borderTopLeftRadius: 40,
      borderTopRightRadius: 40,
      padding: 20,
      paddingBottom: 40,
      borderWidth: 1,
      borderColor: innerBorder,
    },
    requestModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    surgeBadge: {
      backgroundColor: 'rgba(217, 119, 6, 0.15)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 16,
    },
    surgeBadgeText: {
      color: '#D97706',
      fontSize: 12,
      fontWeight: '600',
    },
    serviceTypeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      gap: 6,
    },
    serviceTypeBadgeText: {
      fontSize: 13,
      fontWeight: '700',
    },
    requestModalFareRow: {
      alignItems: 'center',
      marginBottom: 16,
    },
    fareAmountLarge: {
      fontSize: 32,
      fontWeight: '800',
      color: textTitle,
      letterSpacing: -1,
    },
    fareEstLabel: {
      fontSize: 11,
      color: textMuted,
      marginTop: 2,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: isDark ? '#0F172A' : '#F1F5F9',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#334155' : 'transparent',
    },
    requestModalUserRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    requestModalUserLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    userAvatarCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: isDark ? '#1E293B' : '#DBEAFE',
      justifyContent: 'center',
      alignItems: 'center',
    },
    userAvatarText: {
      color: '#2563EB',
      fontWeight: '600',
      fontSize: 16,
    },
    userNameText: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
    },
    userRatingText: {
      fontSize: 11,
      color: textMuted,
      marginTop: 2,
    },
    requestModalFare: {
      alignItems: 'flex-end',
    },
    fareLabel: {
      fontSize: 10,
      color: textMuted,
    },
    fareAmount: {
      fontSize: 24,
      fontWeight: '700',
      color: '#2563EB',
    },
    requestModalLocations: {
      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
      borderRadius: 16,
      padding: 16,
      flexDirection: 'row',
      gap: 12,
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#334155' : 'transparent',
    },
    locationTimeline: {
      alignItems: 'center',
      paddingTop: 6,
    },
    locationDotPickup: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: '#2563EB',
    },
    locationLine: {
      width: 1.5,
      flex: 1,
      backgroundColor: isDark ? '#64748B' : '#CBD5E1',
      marginVertical: 6,
    },
    locationDotDrop: {
      width: 10,
      height: 10,
      backgroundColor: '#38BDF8',
      borderRadius: 2,
    },
    locationTexts: {
      flex: 1,
      gap: 12,
    },
    locationItem: {
    },
    locationLabel: {
      fontSize: 10,
      color: textMuted,
    },
    locationValue: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
      marginTop: 2,
    },
    requestModalStats: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    requestModalStatBox: {
      flex: 1,
      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
      borderRadius: 12,
      paddingVertical: 10,
      alignItems: 'center',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#334155' : 'transparent',
    },
    requestModalStatVal: {
      fontSize: 14,
      fontWeight: '700',
      color: textTitle,
    },
    requestModalStatLabel: {
      fontSize: 10,
      color: textMuted,
      marginTop: 2,
    },
    requestModalActions: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 20,
    },
    requestModalDeclineBtn: {
      flex: 1,
      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
      borderRadius: 16,
      paddingVertical: 16,
      alignItems: 'center',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#334155' : 'transparent',
    },
    requestModalDeclineText: {
      fontSize: 14,
      fontWeight: '600',
      color: textTitle,
    },
    requestModalAcceptBtn: {
      flex: 2,
      shadowColor: '#2563EB',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
      elevation: 6,
    },
    requestModalAcceptGradient: {
      paddingVertical: 16,
      borderRadius: 16,
      alignItems: 'center',
    },
    requestModalAcceptText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '600',
    },
    endRideEarlyBtn: {
      height: 48,
      borderRadius: 12,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: isDark ? "#2A1F1F" : "#FEF2F2",
      borderWidth: 1,
      borderColor: "#EF4444",
      marginTop: 4,
    },
    endRideEarlyBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: "#EF4444",
    },
    reasonOptionCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
      borderRadius: 12,
      padding: 14,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: borderColor,
    },
    reasonOptionCardSelected: {
      borderColor: "#EF4444",
      backgroundColor: isDark ? "#2D1E1E" : "#FEF2F2",
    },
    radioCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: isDark ? "#475569" : "#CBD5E1",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    radioCircleActive: {
      borderColor: "#EF4444",
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: "#EF4444",
    },
    reasonOptionText: {
      fontSize: 14,
      fontWeight: "600",
      color: textPrimary,
    },
    reasonOptionTextSelected: {
      color: isDark ? "#FFAAAA" : "#EF4444",
    },
    customReasonInput: {
      backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
      borderWidth: 1,
      borderColor: borderColor,
      borderRadius: 12,
      padding: 12,
      color: textPrimary,
      fontSize: 14,
      marginTop: 4,
      marginBottom: 12,
      textAlignVertical: "top",
    },
    faqSectionContainer: {
      backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
      borderRadius: 16,
      padding: 16,
      marginTop: 12,
      borderWidth: 1,
      borderColor: borderColor,
    },
    faqItem: {
      marginBottom: 12,
    },
    faqQuestion: {
      fontSize: 12,
      fontWeight: "700",
      color: textPrimary,
      marginBottom: 4,
    },
    faqAnswer: {
      fontSize: 11,
      color: textMuted,
      lineHeight: 16,
    },
    onDutyToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: 'rgba(255, 255, 255, 0.3)',
      gap: 8,
    },
    onDutyOn: {
      backgroundColor: '#27AE60',
      borderColor: '#27AE60',
    },
    onDutyOff: {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    onDutyText: {
      fontSize: 12,
      fontWeight: '700',
    },
    onDutyTextOn: {
      color: '#FFF',
    },
    onDutyTextOff: {
      color: 'rgba(255, 255, 255, 0.7)',
    },
    toggleSwitchDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#FFF',
    },
    toggleSwitchDotOn: {
      backgroundColor: '#FFF',
    },
    toggleSwitchDotOff: {
      backgroundColor: 'rgba(255, 255, 255, 0.5)',
    },
    inlineJobBoard: {
      paddingHorizontal: 20,
      marginTop: 24,
    },
    inlineJobBoardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    inlineJobBoardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: textTitle,
    },
    inlineJobCountBadge: {
      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#E0F2FE',
      borderRadius: 12,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderWidth: 0.5,
      borderColor: '#0F62FE',
    },
    inlineJobCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#0F62FE',
    },
    inlineJobBoardList: {
      flexDirection: 'column',
      gap: 10,
    },
    inlineJobCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.15 : 0.04,
      shadowRadius: 10,
      elevation: 2,
    },
    jobTimeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 8,
    },
    jobTimeText: {
      fontSize: 10,
      fontWeight: '600',
      color: textMuted,
    },
    popupTimerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#3D1515' : '#FCE8E6',
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 0.5,
      borderColor: isDark ? '#7A2222' : '#F4C7C3',
    },
    popupTimerText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#D9381E',
    },
    requestModalCardAbsolute: {
      backgroundColor: cardBg,
      borderRadius: 24,
      padding: 24,
      paddingBottom: Platform.OS === 'ios' ? 28 : 24,
      width: '92%',
      position: 'absolute',
      bottom: Platform.OS === 'ios' ? 34 : 24,
      alignSelf: 'center',
      borderWidth: 1.5,
      borderColor: innerBorder,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -6 },
      shadowOpacity: isDark ? 0.4 : 0.15,
      shadowRadius: 16,
      elevation: 10,
      zIndex: 101,
    },
    sortToggleButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
    },
    sortToggleButtonActive: {
      backgroundColor: '#0F62FE',
      borderColor: '#0F62FE',
    },
    sortToggleButtonInactive: {
      backgroundColor: 'transparent',
      borderColor: isDark ? '#1F2E4D' : '#EAEAEA',
    },
    sortToggleText: {
      fontSize: 10,
      fontWeight: '700',
    },
    sortToggleTextActive: {
      color: '#FFFFFF',
    },
    sortToggleTextInactive: {
      color: '#0F62FE',
    },
    noTripsCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: borderColor,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.15 : 0.04,
      shadowRadius: 10,
      elevation: 2,
      marginTop: 10,
    },
    noTripsText: {
      fontSize: 14,
      fontWeight: '600',
      color: textMuted,
    },
  });
};
