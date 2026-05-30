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
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as SecureStore from "../../lib/secureStore";
import { Feather } from "@expo/vector-icons";
import * as NotificationService from "../../lib/notifications";

import { Colors, Radius, Spacing } from "@/constants/colors";
import { Fonts } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { captainTripApi, setCaptainApiToken } from "../../lib/api";
import { useAuth } from "@/context/AuthContext";
import { useNavbar } from "@/context/NavbarContext";
import {
  connectSocket,
  setupSocketListeners,
  emitLocationUpdate,
  getSocket,
} from "../../lib/socket";
import { playRingtone, stopRingtone } from "../../lib/sound";
import CustomAlert from "@/components/CustomAlert";
import LoadingSpinner from "@/components/LoadingSpinner"; 
import Map from "../../components/Map";

import Svg, { Circle as SvgCircle, Path, Line as SvgLine } from "react-native-svg";

const { width, height } = Dimensions.get("window");

// Coords validation helper
const validateCoordinate = (lat: any, lng: any) => {
  const defaultCoords = { latitude: 19.0760, longitude: 72.8777 }; // Mumbai
  try {
    const latitude = parseFloat(String(lat));
    const longitude = parseFloat(String(lng));
    if (isNaN(latitude) || isNaN(longitude))
      return { isValid: false, ...defaultCoords };
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return { isValid: false, ...defaultCoords };
    }
    if (latitude === 0 && longitude === 0)
      return { isValid: false, ...defaultCoords };
    return { isValid: true, latitude, longitude };
  } catch (error) {
    return { isValid: false, ...defaultCoords };
  }
};

// Distance calculator helper
const calculateDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Start of today helper
const getStartOfToday = (): Date => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  local.setHours(0, 0, 0, 0);
  return local;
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

  // state hooks
  const [isOnline, setIsOnline] = useState(false);
  const [city, setCity] = useState<string | null>(null);
  const [availableTrips, setAvailableTrips] = useState<any[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earnings, setEarnings] = useState<number>(0);
  const [todayTrips, setTodayTrips] = useState<number>(0);
  const [rating, setRating] = useState<number>(5.0);
  const [availableTripsCount, setAvailableTripsCount] = useState<number>(0);
  const [currentTrip, setCurrentTrip] = useState<any | null>(null);
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  const [vehicleType, setVehicleType] = useState<string>("");
  const { setNavbarVisible } = useNavbar();
  
  const [otp, setOtp] = useState<string>("");
  const [countdown, setCountdown] = useState(30);

  // Custom states for trip acceptance and queuing
  const [activeOffer, setActiveOffer] = useState<any | null>(null);
  const mostRecentTrip = activeOffer;
  const [draftTrips, setDraftTrips] = useState<any[]>([]);
  const [showJobBoard, setShowJobBoard] = useState<boolean>(false);
  const activeOfferRef = useRef<any | null>(null);
  const draftTripsRef = useRef<any[]>([]);
  const prevAvailableIdsRef = useRef<Set<string>>(new Set());

  // Hide the navigation tab bar when a trip request or active trip is shown to prevent overlapping
  useEffect(() => {
    if (currentTrip || mostRecentTrip) {
      setNavbarVisible(false);
    } else {
      setNavbarVisible(true);
    }
    return () => {
      setNavbarVisible(true);
    };
  }, [currentTrip, mostRecentTrip, setNavbarVisible]);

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
  const fetchCaptainStats = useCallback(async () => {
    try {
      const response = await captainTripApi.getCaptainStats();
      const stats = response?.data?.data;
      if (!stats) return;

      setEarnings(Number(stats.todayEarnings || 0));
      setTodayTrips(Number(stats.todayTrips || 0));
      setRating(Number(stats.rating || 5.0));
    } catch (error) {
      console.error("[ERROR] fetchCaptainStats:", error);
    }
  }, []);

  const fetchTodaysEarnings = useCallback(async () => {
    try {
      const response = await captainTripApi.getAllTrips();
      const tripsData = response?.data?.trips || response?.data?.data || [];
      if (!Array.isArray(tripsData)) return;

      const todayStart = getStartOfToday();
      const todayTripsList = tripsData.filter((trip: any) => {
        const tripDate = new Date(trip.createdAt);
        return tripDate >= todayStart;
      });

      const totalEarnings = todayTripsList.reduce(
        (sum, trip) => sum + (Number(trip.fare || trip.fareEstimate || 0) * 0.7),
        0
      );
      setEarnings(totalEarnings);
      setTodayTrips(todayTripsList.length);
    } catch (error) {
      console.error("[ERROR] fetchTodaysEarnings:", error);
    }
  }, []);

  // Request location helper
  const requestLocationPermission = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setCurrentLocation({ lat: 19.076, lng: 72.8777 });
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const validation = validateCoordinate(
        location.coords.latitude,
        location.coords.longitude
      );
      setCurrentLocation({ lat: validation.latitude, lng: validation.longitude });
    } catch (error) {
      console.error("[ERROR] Location error:", error);
      setCurrentLocation({ lat: 19.076, lng: 72.8777 });
    }
  }, []);

  // Fetch trips list
  const fetchNearbyTrips = useCallback(async () => {
    if (!currentLocation) return;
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
          const pVal = validateCoordinate(trip.pickup.lat, trip.pickup.lng);
          return pVal.isValid;
        })
        .map((trip: any) => {
          const pickupVal = validateCoordinate(trip.pickup.lat, trip.pickup.lng);
          const deliveryVal = validateCoordinate(trip.delivery?.lat, trip.delivery?.lng);
          return {
            ...trip,
            status: trip.status || "pending",
            pickup: {
              ...trip.pickup,
              lat: pickupVal.latitude,
              lng: pickupVal.longitude,
            },
            delivery: {
              ...trip.delivery,
              lat: deliveryVal.latitude,
              lng: deliveryVal.longitude,
            },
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
      console.error("[ERROR] fetchNearbyTrips:", error);
      setAvailableTrips([]);
      setAvailableTripsCount(0);
    }
  }, [currentLocation, currentTrip]);

  const onRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    try {
      await Promise.allSettled([fetchNearbyTrips(), fetchCaptainStats(), fetchTodaysEarnings()]);
    } catch (error) {
      console.error("[ERROR] onRefresh:", error);
    } finally {
      setRefreshing(false);
      isRefreshingRef.current = false;
    }
  }, [fetchNearbyTrips, fetchCaptainStats, fetchTodaysEarnings]);

  // Decline action
  const handleDeclineTrip = useCallback((tripId: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (hErr) {}
    stopRingtone();
    
    setActiveOffer(null);
    setShowJobBoard(true);
    
    setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
    setAvailableTripsCount((prev) => Math.max(0, prev - 1));
  }, []);

  const openInGoogleMaps = useCallback(
    (trip: any, leg: "pickup" | "destination" = "pickup") => {
      if (!trip || !trip.pickup || !trip.delivery) return;

      const startLat = currentLocation?.lat || trip.pickup.lat;
      const startLng = currentLocation?.lng || trip.pickup.lng;
      const destLat = leg === "pickup" ? trip.pickup.lat : trip.delivery.lat;
      const destLng = leg === "pickup" ? trip.pickup.lng : trip.delivery.lng;
      const destAddress = leg === "pickup" ? trip.pickup.address : trip.delivery.address;

      const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${startLat},${startLng}&destination=${destLat},${destLng}&travelmode=driving`;

      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (hErr) {}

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
                console.error("Error opening maps URL:", err);
              });
            },
          },
        ],
      });
    },
    [currentLocation]
  );

  const handleTripPress = useCallback((trip: any) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (hErr) {}
    setCurrentTrip({ ...trip, status: trip.status || "pending" });
  }, []);

  const handleTripAcceptance = useCallback(
    (trip: any) => {
      openInGoogleMaps(trip, "pickup");
    },
    [openInGoogleMaps]
  );

  // Core workflows
  const handleAcceptTrip = useCallback(
    async (tripId: string, trip?: any) => {
      const targetTrip = trip || currentTrip;
      if (!targetTrip) return;
      stopRingtone();
      try {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) {}
        const tripType = targetTrip.type || "transport";
        await captainTripApi.acceptTrip(tripId, tripType);

        await fetchCaptainStats();
        await fetchTodaysEarnings();

        setCurrentTrip({ ...targetTrip, status: "accepted" });
        
        // Clear activeOffer, drafts, and job board
        setActiveOffer(null);
        setDraftTrips([]);
        setShowJobBoard(false);

        setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
        setAvailableTripsCount((prev) => Math.max(0, prev - 1));

        handleTripAcceptance(targetTrip);
      } catch (error) {
        console.error("[ERROR] handleAcceptTrip:", error);
        setAlertState({
          visible: true,
          title: "Service Offline",
          message: "Could not accept exclusive trip assignment. Please try again.",
          type: 'error',
        });
      }
    },
    [currentTrip, fetchCaptainStats, fetchTodaysEarnings, handleTripAcceptance]
  );

  const handleReachedPickup = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;
      try {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) {}
        const tripType = currentTrip.type || "transport";
        await captainTripApi.reachedPickup(tripId, tripType);
        setCurrentTrip((prev: any) => ({ ...prev, status: "reached_pickup" }));
        setAlertState({
          visible: true,
          title: "Captain Arrived",
          message: "Arrived at pickup. Request verification code to start elite service.",
          type: 'success',
        });
      } catch (error) {
        console.error("[ERROR] handleReachedPickup:", error);
        setAlertState({
          visible: true,
          title: "Status Update Failed",
          message: "Failed to update arrival status.",
          type: 'error',
        });
      }
    },
    [currentTrip]
  );

  const handleStartTrip = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;
      if (!otp || otp.length < 4) {
        setAlertState({
          visible: true,
          title: "Verification Error",
          message: "Please enter a valid 4-digit verification code.",
          type: 'error',
        });
        return;
      }
      try {
        const tripType = currentTrip.type || "transport";
        await captainTripApi.verifyOtp(tripId, tripType, {
          otp: otp,
          phase: "pickup",
        });

        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) {}
        setCurrentTrip((prev: any) => ({ ...prev, status: "in_transit" }));
        setOtp("");
        setAlertState({
          visible: true,
          title: "Service Commenced",
          message: "Verification successful! Commencing premium transit.",
          type: 'success',
        });
      } catch (error: any) {
        console.error("[ERROR] handleStartTrip:", error);
        setAlertState({
          visible: true,
          title: "Verification Failed",
          message: error?.response?.data?.message || "Verification code failed. Please try again.",
          type: 'error',
        });
      }
    },
    [currentTrip, otp]
  );

  const handleCompleteTrip = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;
      try {
        const tripType = currentTrip.type || "transport";
        await captainTripApi.reachedDestination(tripId, tripType);

        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) {}
        setAlertState({
          visible: true,
          title: "Service Delivered",
          message: "Elite service honored successfully! Your performance portfolio has been updated.",
          type: 'success',
        });

        await fetchCaptainStats();
        await fetchTodaysEarnings();
        setCurrentTrip(null);
        setOtp("");
      } catch (error: any) {
        console.error("[ERROR] handleCompleteTrip:", error);
        setAlertState({
          visible: true,
          title: "Status Update Failed",
          message: error?.response?.data?.message || "Failed to complete service.",
          type: 'error',
        });
      }
    },
    [currentTrip, fetchCaptainStats, fetchTodaysEarnings]
  );

  const handleCloseTripModal = useCallback(() => {
    if (currentTrip?.status === "pending" || !currentTrip?.status) {
      setCurrentTrip(null);
    } else {
      // In active states, keep currentTrip but close sheets or minimized state
      setCurrentTrip(null);
    }
    setOtp("");
  }, [currentTrip]);

  const handleOnlineToggle = useCallback(
    async (value: boolean) => {
      setIsOnline(value);
      if (value) {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (hErr) {}
        setAlertState({
          visible: true,
          title: "Honor Status Online",
          message: "You are now online to receive exclusive trip assignments.",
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
        } catch (hErr) {}
        stopRingtone();
        setAvailableTrips([]);
        setAvailableTripsCount(0);
        setActiveOffer(null);
        setDraftTrips([]);
        setShowJobBoard(false);
        prevAvailableIdsRef.current.clear();
        
        setAlertState({
          visible: true,
          title: "Service Terminated",
          message: "Offline mode. Exclusive trip notifications paused.",
          type: 'info',
        });
      }
    },
    [fetchNearbyTrips, currentLocation]
  );

  // Startup hook
  useEffect(() => {
    let mounted = true;
    const initializeCaptain = async () => {
      if (!captain) {
        router.replace("/(auth)");
        return;
      }
      setIsOnline(false);
      setLoading(true);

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

      try {
        const profile = await captainTripApi.getProfile();
        if (profile?.data?.city) setCity(profile.data.city);
        else if ((captain as any)?.city) setCity((captain as any).city);

        if (profile?.data?.driverVehiclePhotoUrl) {
          setDriverVehiclePhoto(profile.data.driverVehiclePhotoUrl);
        }
        if (profile?.data?.vehicleType) {
          setVehicleType(profile.data.vehicleType);
        } else if ((captain as any)?.vehicleType) {
          setVehicleType((captain as any).vehicleType);
        }
      } catch (e) {
        if ((captain as any)?.city) setCity((captain as any).city);
        if ((captain as any)?.vehicleType) setVehicleType((captain as any).vehicleType);
      }

      await requestLocationPermission();
      await fetchCaptainStats();
      await fetchTodaysEarnings();

      if (mounted) setLoading(false);
    };

    initializeCaptain();
    return () => { mounted = false; };
  }, [captain, token, router, requestLocationPermission, fetchCaptainStats, fetchTodaysEarnings]);

  // Refetch when online
  useEffect(() => {
    if (isOnline && currentLocation) {
      fetchNearbyTrips();
    } else if (!isOnline) {
      setAvailableTrips([]);
    }
  }, [isOnline, currentLocation, fetchNearbyTrips]);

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
          socketInstance.off?.("stats:updated");
        } catch (e) {}

        setupSocketListeners(socketInstance, {
          onTripAssigned: (trip: any) => {
            if (currentTrip && currentTrip.id === trip.id) return;
            setAvailableTrips((prev) => {
              const exists = prev.some((t) => t.id === trip.id);
              if (exists) return prev;
              return [{ ...trip, status: "pending" }, ...prev];
            });
            setAvailableTripsCount((prev) => prev + 1);
          },
          onTripCancelled: (data: any) => {
            const tripId = data?.tripId;
            if (!tripId) return;
            stopRingtone();
            if (currentTrip && currentTrip.id === tripId) {
              setAlertState({
                visible: true,
                title: "Trip Cancelled",
                message: "The customer has cancelled this trip.",
                type: 'warning',
              });
              setCurrentTrip(null);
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

        if (currentLocation) {
          emitLocationUpdate(socketInstance, currentLocation);
        }
      } catch (e) {
        console.warn("[WARN] Socket init failed:", e);
      }
    };
    setup();

    return () => {
      mounted = false;
      stopRingtone();
      if (socketInstance) {
        socketInstance.off?.("trip:assigned");
        socketInstance.off?.("new-trip");
        socketInstance.off?.("stats:updated");
      }
    };
  }, [token, currentLocation, fetchCaptainStats, currentTrip]);

  // Polling fallback
  useEffect(() => {
    if (!isOnline) return;
    const id = setInterval(() => {
      fetchNearbyTrips();
    }, 15000);
    return () => clearInterval(id);
  }, [isOnline, fetchNearbyTrips]);

  // Location update emitter
  useEffect(() => {
    const s = getSocket();
    if (s && currentLocation && isOnline) {
      emitLocationUpdate(s, currentLocation);
    }
  }, [currentLocation, isOnline]);

  // AppState focus refetch
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (appState.current.match(/inactive|background/) && nextAppState === "active") {
          if (isOnline) await onRefresh();
        }
        appState.current = nextAppState;
      }
    );
    return () => subscription.remove();
  }, [isOnline, onRefresh]);

  // Push notifications registration
  useEffect(() => {
    async function initNotifications() {
      await NotificationService.registerForPushNotificationsAsync();
    }
    initNotifications();

    notificationListener.current = NotificationService.addNotificationReceivedListener((notification) => {
      console.log("[DEBUG] Push Notification Received:", notification);
    });

    responseListener.current = NotificationService.addNotificationResponseReceivedListener((response) => {
      onRefresh();
    });

    return () => {
      if (notificationListener.current) notificationListener.current.remove();
      if (responseListener.current) responseListener.current.remove();
    };
  }, [onRefresh]);

  useEffect(() => {
    activeOfferRef.current = activeOffer;
  }, [activeOffer]);

  useEffect(() => {
    draftTripsRef.current = draftTrips;
  }, [draftTrips]);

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

    if (availableTrips.length === 0) {
      setActiveOffer(null);
      setDraftTrips([]);
      setShowJobBoard(false);
      stopRingtone();
      prevAvailableIdsRef.current.clear();
      return;
    }

    const availableIds = new Set(availableTrips.map(t => t.id));

    // 1. Reconcile activeOffer: check if it's still available in availableTrips
    let nextActive = activeOfferRef.current;
    if (nextActive && !availableIds.has(nextActive.id)) {
      stopRingtone();
      nextActive = null;
    }

    // 2. Reconcile draftTrips: keep only drafts that are still available
    const filteredDrafts = draftTripsRef.current.filter(t => availableIds.has(t.id));

    // 3. Find new incoming trips
    const newTrips = availableTrips.filter(t => 
      (!nextActive || t.id !== nextActive.id) && 
      !filteredDrafts.some(d => d.id === t.id)
    );

    // Filter to only genuine new arrivals
    const genuineNewTrips = newTrips.filter(t => !prevAvailableIdsRef.current.has(t.id));

    if (genuineNewTrips.length > 0) {
      // Play ringtone/alert sound
      playRingtone();

      // If we have an active offer or are showing the job board, play alert briefly (3 seconds)
      if (nextActive || showJobBoard) {
        setTimeout(() => {
          if (!activeOfferRef.current) {
            stopRingtone();
          }
        }, 3000);
      }

      const updatedDrafts = [...filteredDrafts];
      genuineNewTrips.forEach(trip => {
        if (!nextActive && !showJobBoard) {
          nextActive = trip;
        } else {
          updatedDrafts.push(trip);
        }
      });

      setActiveOffer(nextActive);
      setDraftTrips(updatedDrafts);
    } else {
      // Just update filtered states if items got cancelled/deleted
      if (nextActive !== activeOfferRef.current) {
        setActiveOffer(nextActive);
      }
      if (filteredDrafts.length !== draftTripsRef.current.length) {
        setDraftTrips(filteredDrafts);
      }
    }

    // Update prevAvailableIdsRef
    prevAvailableIdsRef.current = availableIds;

  }, [availableTrips, isOnline, showJobBoard]);

  // Declarative Ringtone loop control specifically for the activeOffer popup
  useEffect(() => {
    if (isOnline && activeOffer && !currentTrip) {
      playRingtone();
    } else {
      if (!activeOffer) {
        stopRingtone();
      }
    }
    return () => {
      stopRingtone();
    };
  }, [activeOffer, currentTrip, isOnline]);

  // Countdown timer for incoming active offer request
  useEffect(() => {
    let timerId: any = null;
    if (activeOffer && !currentTrip) {
      setCountdown(30);
      timerId = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timerId);
            
            // Move activeOffer to drafts and show job board
            const expiredTrip = activeOffer;
            setDraftTrips((prevDrafts) => {
              const exists = prevDrafts.some((t) => t.id === expiredTrip.id);
              if (exists) return prevDrafts;
              return [...prevDrafts, expiredTrip];
            });
            setActiveOffer(null);
            setShowJobBoard(true);
            stopRingtone();
            
            return 30;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setCountdown(30);
    }
    return () => { if (timerId) clearInterval(timerId); };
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
    } catch (hErr) {}
    setActiveOffer(trip);
    setCountdown(30);
    playRingtone();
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
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <LinearGradient
          colors={['#0F172A', '#1D4ED8', '#2563EB']}
          style={styles.gradientHeader}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerTopRow}>
            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => router.push("/profile")}
            >
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>AK</Text>
              </View>
              <View>
                <Text style={styles.greetingText}>Good Morning 👋</Text>
                <Text style={styles.captainNameText}>{captain?.name || "Captain"}</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.headerActions}>
              <View style={[styles.statusBadgeSmall, isOnline ? styles.statusOnline : styles.statusOffline]}>
                <View style={[styles.statusDotSmall, isOnline ? styles.statusDotOnline : styles.statusDotOffline]} />
                <Text style={[styles.statusTextSmall, isOnline ? styles.statusTextOnline : styles.statusTextOffline]}>
                  {isOnline ? "Online" : "Offline"}
                </Text>
              </View>
              <TouchableOpacity style={styles.notificationBtn} onPress={() => router.push("/notifications")}>
                <Feather name="bell" size={20} color="#FFFFFF" />
                <View style={styles.notificationDot} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Wallet card */}
          <TouchableOpacity
            style={styles.walletCard}
            onPress={() => router.push("/wallet")}
          >
            <View style={styles.walletLeft}>
              <View style={styles.walletIconBox}>
                <Feather name="briefcase" size={20} color="#38BDF8" />
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.walletLabel}>Wallet balance</Text>
                <Text style={styles.walletBalance}>₹{earnings.toLocaleString("en-IN")}</Text>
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
              <Text style={styles.heroEarningsLabel}>Today's earnings</Text>
              <Text style={styles.heroEarningsVal}>₹{earnings.toLocaleString("en-IN")}</Text>
            </View>
            <TouchableOpacity style={styles.detailsBtn} onPress={() => router.push("/earnings")}>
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
              <Text style={styles.statVal}>6.4h</Text>
              <Text style={styles.statLabel}>Online</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>₹{(2500 - earnings).toLocaleString("en-IN")}</Text>
              <Text style={styles.statLabel}>To target</Text>
            </View>
          </View>
          <View style={styles.targetProgressContainer}>
            <View style={styles.targetProgressLabels}>
              <Text style={styles.targetLabel}>Daily target progress</Text>
              <Text style={styles.targetPct}>72%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <LinearGradient colors={['#2563EB', '#1D4ED8']} style={[styles.progressBarFill, { width: '72%' }]} />
            </View>
          </View>
        </View>

        {/* GO ONLINE CTA */}
        <View style={styles.ctaContainer}>
          {!isOnline ? (
            <TouchableOpacity style={styles.goOnlineBtn} onPress={() => handleOnlineToggle(true)}>
              <LinearGradient colors={['#2563EB', '#1D4ED8']} style={styles.goOnlineGradient}>
                <Text style={styles.goOnlineText}>GO ONLINE</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={styles.onlineMapCard}>
              <View style={styles.onlineMapArea}>
                <Map
                  pickup={currentTrip?.pickup?.coords || activeOffer?.pickup?.coords || currentLocation || { lat: 19.0760, lng: 72.8777 }}
                  drop={currentTrip?.delivery?.coords || activeOffer?.delivery?.coords || currentLocation || { lat: 19.0760, lng: 72.8777 }}
                  currentLocation={currentLocation}
                  style={StyleSheet.absoluteFillObject}
                />
                {/* Simplified Radar Overlay */}
                <View style={styles.radarOverlay}>
                  <View style={styles.radarCenterCircle}>
                    <Feather name="navigation" size={24} color="#FFF" style={{transform: [{rotate: '45deg'}]}}/>
                  </View>
                </View>
              </View>
              <View style={styles.onlineMapFooter}>
                <View>
                  <Text style={styles.onlineMapFooterTitle}>Finding trips nearby…</Text>
                  <Text style={styles.onlineMapFooterSub}>3 captains online in your area</Text>
                </View>
                <View style={styles.onlineActionsRow}>
                  <TouchableOpacity style={styles.simulateBtn} onPress={() => {
                      if (draftTrips.length > 0) {
                        setActiveOffer(draftTrips[0]);
                        setCountdown(30);
                      }
                  }}>
                    <Text style={styles.simulateBtnText}>Simulate</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.goOfflineBtn} onPress={() => handleOnlineToggle(false)}>
                    <Text style={styles.goOfflineBtnText}>Go Offline</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Center Modal Card: "New Local Parcel Request" - when Online and has available trip */}
        {isOnline && mostRecentTrip && !currentTrip && (
          <View style={styles.requestModalOverlay}>
            <View style={styles.requestModalCard}>
              <View style={styles.requestModalHeader}>
                <View style={styles.surgeBadge}>
                  <Text style={styles.surgeBadgeText}>🔥 Surge 1.4x</Text>
                </View>
                <TouchableOpacity style={styles.closeBtn} onPress={() => handleDeclineTrip(mostRecentTrip.id)}>
                  <Feather name="x" size={16} color="#121212" />
                </TouchableOpacity>
              </View>
              
              <View style={styles.requestModalUserRow}>
                <View style={styles.requestModalUserLeft}>
                  <View style={styles.userAvatarCircle}>
                    <Text style={styles.userAvatarText}>AR</Text>
                  </View>
                  <View>
                    <Text style={styles.userNameText}>Ananya R.</Text>
                    <Text style={styles.userRatingText}>★ 4.8 · UPI</Text>
                  </View>
                </View>
                <View style={styles.requestModalFare}>
                  <Text style={styles.fareLabel}>Fare</Text>
                  <Text style={styles.fareAmount}>₹{mostRecentTrip.fareEstimate || mostRecentTrip.fare || 142}</Text>
                </View>
              </View>

              <View style={styles.requestModalLocations}>
                <View style={styles.locationTimeline}>
                  <View style={styles.locationDotPickup} />
                  <View style={styles.locationLine} />
                  <View style={styles.locationDotDrop} />
                </View>
                <View style={styles.locationTexts}>
                  <View style={styles.locationItem}>
                    <Text style={styles.locationLabel}>Pickup</Text>
                    <Text style={styles.locationValue} numberOfLines={1}>{mostRecentTrip.pickup?.address || "Pickup Location"}</Text>
                  </View>
                  <View style={styles.locationItem}>
                    <Text style={styles.locationLabel}>Drop</Text>
                    <Text style={styles.locationValue} numberOfLines={1}>{mostRecentTrip.delivery?.address || "Drop Location"}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.requestModalStats}>
                <View style={styles.requestModalStatBox}>
                  <Text style={styles.requestModalStatVal}>
                    {(() => {
                      if (currentLocation && mostRecentTrip?.pickup?.lat && mostRecentTrip?.pickup?.lng) {
                        return calculateDistanceKm(currentLocation.lat, currentLocation.lng, mostRecentTrip.pickup.lat, mostRecentTrip.pickup.lng).toFixed(1) + " km";
                      }
                      return "4.6 km";
                    })()}
                  </Text>
                  <Text style={styles.requestModalStatLabel}>Distance</Text>
                </View>
                <View style={styles.requestModalStatBox}>
                  <Text style={styles.requestModalStatVal}>14 min</Text>
                  <Text style={styles.requestModalStatLabel}>ETA</Text>
                </View>
                <View style={styles.requestModalStatBox}>
                  <Text style={styles.requestModalStatVal}>{mostRecentTrip.type || "Bike"}</Text>
                  <Text style={styles.requestModalStatLabel}>Type</Text>
                </View>
              </View>

              <View style={styles.requestModalActions}>
                <TouchableOpacity style={styles.requestModalDeclineBtn} onPress={() => handleDeclineTrip(mostRecentTrip.id)}>
                  <Text style={styles.requestModalDeclineText}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.requestModalAcceptBtn} onPress={() => handleAcceptTrip(mostRecentTrip.id, mostRecentTrip)}>
                  <LinearGradient colors={['#2563EB', '#1D4ED8']} style={styles.requestModalAcceptGradient}>
                    <Text style={styles.requestModalAcceptText}>Accept · ₹{mostRecentTrip.fareEstimate || mostRecentTrip.fare || 142}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Active Trip sheet - when trip is in progress */}
        {currentTrip && currentTrip.status !== "pending" && (
          <View style={styles.activeTripDrawer}>
            <View style={styles.drawerHandle} />

            <View style={styles.activeTripHeader}>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {(() => {
                    switch(currentTrip.status) {
                      case 'accepted': return 'SERVICE COMMITTED';
                      case 'reached_pickup': return 'ARRIVED AT PICKUP';
                      case 'in_transit': return 'SERVICE EN ROUTE';
                      default: return currentTrip.status.toUpperCase().replace('_', ' ');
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

            <View style={styles.drawerDivider} />

            <View style={styles.activeTripMeta}>
              <View>
                <Text style={styles.detailsLabel}>EST. EARNINGS</Text>
                <Text style={styles.activeTripPrice}>₹{currentTrip.fareEstimate || currentTrip.fare || 0}</Text>
              </View>
              <View style={styles.tripTypeBadge}>
                <Text style={styles.tripTypeBadgeText}>
                  {(currentTrip.type || "Delivery").toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.activeTripActions}>
              {(currentTrip.status === "accepted" || currentTrip.status === "in_transit") && (
                <TouchableOpacity
                  style={styles.navigateBtn}
                  onPress={() => {
                    openInGoogleMaps(currentTrip, currentTrip.status === "accepted" ? "pickup" : "destination");
                  }}
                >
                  <Feather name="navigation" size={16} color="#1A73E8" style={{ marginRight: 8 }} />
                  <Text style={styles.navigateBtnText}>Open Navigation</Text>
                </TouchableOpacity>
              )}

              {currentTrip.status === "accepted" && (
                <TouchableOpacity
                  style={styles.actionBtnPrimary}
                  onPress={() => handleReachedPickup(currentTrip.id)}
                >
                  <Text style={styles.actionBtnText}>ARRIVED AT PICKUP</Text>
                </TouchableOpacity>
              )}

              {currentTrip.status === "reached_pickup" && (
                <View style={styles.otpCard}>
                  <Text style={styles.otpHeading}>ENTER 4-DIGIT VERIFICATION CODE</Text>
                  <TextInput
                    style={styles.otpEntry}
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="0000"
                    placeholderTextColor="#EAEAEA"
                  />
                  <TouchableOpacity
                    style={[styles.actionBtnPrimaryWidth, { opacity: otp.length === 4 ? 1 : 0.6 }]}
                    onPress={() => otp.length === 4 && handleStartTrip(currentTrip.id)}
                    disabled={otp.length !== 4}
                  >
                    <Text style={styles.actionBtnText}>START TRIP</Text>
                  </TouchableOpacity>
                </View>
              )}

              {currentTrip.status === "in_transit" && (
                <TouchableOpacity
                  style={styles.actionBtnPrimary}
                  onPress={() => handleCompleteTrip(currentTrip.id)}
                >
                  <Text style={styles.actionBtnText}>COMPLETE TRIP</Text>
                </TouchableOpacity>
              )}

              {currentTrip.status === "reached_destination" && (
                <View style={styles.otpCard}>
                  <Text style={styles.otpHeading}>ENTER 4-DIGIT DELIVERY CODE</Text>
                  <TextInput
                    style={styles.otpEntry}
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="0000"
                    placeholderTextColor="#EAEAEA"
                  />
                  <TouchableOpacity
                    style={[styles.actionBtnPrimaryWidth, { opacity: otp.length === 4 ? 1 : 0.6 }]}
                    onPress={() => otp.length === 4 && handleCompleteTrip(currentTrip.id)}
                    disabled={otp.length !== 4}
                  >
                    <Text style={styles.actionBtnText}>COMPLETE TRIP</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Quick widgets */}
        <View style={styles.widgetsGrid}>
          <View style={styles.widgetCard}>
            <Feather name="droplet" size={16} color="#B8860B" />
            <Text style={styles.widgetLabel}>Petrol</Text>
            <Text style={styles.widgetVal}>₹104.8</Text>
          </View>
          <View style={styles.widgetCard}>
            <Feather name="sun" size={16} color="#38BDF8" />
            <Text style={styles.widgetLabel}>Weather</Text>
            <Text style={styles.widgetVal}>28°C</Text>
          </View>
          <View style={styles.widgetCard}>
            <Feather name="zap" size={16} color="#2563EB" />
            <Text style={styles.widgetLabel}>Peak</Text>
            <Text style={styles.widgetVal}>1.6x</Text>
          </View>
        </View>

        {/* Incentive banner */}
        <View style={styles.incentiveBanner}>
          <LinearGradient colors={['#2563EB', '#38BDF8']} style={styles.incentiveGradient} start={{x:0, y:0}} end={{x:1, y:1}}>
            <Text style={styles.incentiveLabel}>Weekly Incentive</Text>
            <Text style={styles.incentiveTitle}>Earn ₹3,000 bonus</Text>
            <Text style={styles.incentiveSub}>Complete 80 trips this week — 56/80 done</Text>
            <View style={styles.incentiveProgressBg}>
              <View style={[styles.incentiveProgressFill, { width: '70%' }]} />
            </View>
          </LinearGradient>
        </View>

        {/* Hotspots */}
        <View style={styles.hotspotsContainer}>
          <View style={styles.hotspotsHeader}>
            <Text style={styles.hotspotsTitle}>Hotspots nearby</Text>
            <Text style={styles.hotspotsZone}>Koramangala</Text>
          </View>
          
          {[
            { name: "Koramangala", rides: 24, surge: 1.4 },
            { name: "HSR Layout", rides: 18, surge: 1.2 }
          ].map(h => (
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FDFDFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FDFDFB",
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
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    paddingVertical: 4,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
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
    borderColor: '#FFFFFF',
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
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EAEAEA',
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
    color: '#121212',
  },
  dailyEarningsCard: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 125 : 110,
    left: 16,
    right: 16,
    zIndex: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#EAEAEA',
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
    backgroundColor: '#FDF7E7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dailyEarningsLabel: {
    fontSize: 12,
    color: '#8C8C8C',
    fontWeight: '500',
  },
  dailyEarningsVal: {
    fontSize: 26,
    fontWeight: '800',
    color: '#121212',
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
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  requestIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FDF7E7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F9EBCC',
  },
  requestTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#121212',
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
    backgroundColor: '#EAEAEA',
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
    backgroundColor: '#E8F0FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  requestRowIconCircleGold: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FDF7E7',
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
    color: '#8C8C8C',
    fontWeight: '500',
  },
  requestRowVal: {
    fontSize: 20,
    fontWeight: '800',
    color: '#121212',
    marginTop: 1,
  },
  requestRowDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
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
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#8C8C8C',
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
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 110 : 95,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  drawerHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E0E0E0',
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
    backgroundColor: '#EAEAEA',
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
    color: '#8C8C8C',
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
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#F0F0F0',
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
    color: '#121212',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  radarSubtitle: {
    color: '#8C8C8C',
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
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    zIndex: 8,
  },
  driverProfileCard: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 36 : 20,
    left: 16,
    width: 220,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAEAEA',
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
    backgroundColor: '#E0E0E0',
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
    borderColor: '#FFFFFF',
  },
  driverInfoContainer: {
    flex: 1,
  },
  driverName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#121212',
  },
  driverRatingText: {
    fontSize: 11,
    color: '#8C8C8C',
    fontWeight: '500',
  },
  driverPlateText: {
    fontSize: 11,
    color: '#8C8C8C',
    fontWeight: '600',
    marginTop: 2,
  },
  activeTripDrawer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 4,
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
    backgroundColor: '#E8F0FE',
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
    color: '#8C8C8C',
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
    color: '#121212',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
  },
  tripTypeBadge: {
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FDF7E7',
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
    backgroundColor: '#E8F0FE',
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
    borderColor: '#EAEAEA',
  },
  dismissBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C8C8C',
  },
  otpCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    backgroundColor: '#FDFDFB',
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
    borderColor: '#EAEAEA',
    borderRadius: 12,
    color: '#121212',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 4.0,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#EAEAEA',
    marginVertical: 4,
  },
  detailsTimelineContent: {
    flex: 1,
    gap: 14,
  },
  detailsLabel: {
    color: '#8C8C8C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detailsText: {
    color: '#121212',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    width: '100%',
    marginVertical: 14,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FCE8E6',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 0.5,
    borderColor: '#F4C7C3',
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
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 110 : 95,
    maxHeight: height * 0.45,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#F0F0F0',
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
    color: '#121212',
  },
  jobCountBadge: {
    backgroundColor: '#E8F0FE',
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
    backgroundColor: '#FDFDFB',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EAEAEA',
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
    backgroundColor: '#FDF7E7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#F9EBCC',
  },
  jobDistanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1A73E8',
  },
  jobAddressText: {
    fontSize: 12,
    color: '#8C8C8C',
    fontWeight: '500',
    marginTop: 2,
  },
  jobCardRight: {
    alignItems: 'flex-end',
  },
  jobFareText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#121212',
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
    paddingBottom: 100,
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
    backgroundColor: '#FFF',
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
    backgroundColor: '#FFF',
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
    color: '#64748B',
    fontSize: 12,
  },
  heroEarningsVal: {
    fontSize: 30,
    fontWeight: '700',
    color: '#0F172A',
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
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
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
    color: '#64748B',
  },
  targetPct: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0F172A',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#F1F5F9',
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
    backgroundColor: '#FFF',
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  onlineMapArea: {
    height: 240,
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
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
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
    color: '#0F172A',
  },
  onlineMapFooterSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  onlineActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  simulateBtn: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  simulateBtnText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '600',
  },
  goOfflineBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  goOfflineBtnText: {
    color: '#0F172A',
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
    backgroundColor: '#FFF',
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
    color: '#64748B',
    marginTop: 8,
  },
  widgetVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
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
    color: '#0F172A',
  },
  hotspotsZone: {
    fontSize: 12,
    color: '#64748B',
  },
  hotspotCard: {
    backgroundColor: '#FFF',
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
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hotspotName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  hotspotRides: {
    fontSize: 11,
    color: '#64748B',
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
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  requestModalCard: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    padding: 20,
    paddingBottom: 40,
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
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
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
    backgroundColor: '#DBEAFE',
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
    color: '#0F172A',
  },
  userRatingText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  requestModalFare: {
    alignItems: 'flex-end',
  },
  fareLabel: {
    fontSize: 10,
    color: '#64748B',
  },
  fareAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2563EB',
  },
  requestModalLocations: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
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
    width: 1,
    flex: 1,
    backgroundColor: '#CBD5E1',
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
    color: '#64748B',
  },
  locationValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 2,
  },
  requestModalStats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  requestModalStatBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  requestModalStatVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  requestModalStatLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  requestModalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  requestModalDeclineBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  requestModalDeclineText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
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
});