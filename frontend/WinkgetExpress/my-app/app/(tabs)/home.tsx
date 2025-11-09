import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
  Linking,
  Modal,
  TouchableOpacity,
  TextInput,
  AppState,
  Platform,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { Feather } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";

// Keep these imports pointing to your existing helpers
import { Colors } from "@/constants/colors";
import { captainTripApi, setCaptainApiToken } from "../../lib/api";
import { useAuth } from "@/context/AuthContext";
import { useNavbar } from "@/context/NavbarContext";
import {
  connectSocket,
  setupSocketListeners,
  emitLocationUpdate,
  getSocket,
} from "../../lib/socket";
import CustomAlert from "@/components/CustomAlert";
import LoadingSpinner from "@/components/LoadingSpinner"; 

 type Period = 'today' | 'week' | 'month' | 'year' | 'total';

const { width, height } = Dimensions.get("window");

// --- THEME ---
const newPrimaryColor = "#007AFF"; // Keep blue for primary actions
const newAccentColor = "#E0F2FE"; // Lighter blue accent
const newGradient = ["#007AFF", "#0051D5"];
const successColor = "#10B981"; // Emerald green
const errorColor = "#EF4444"; // Red
const warningColor = "#F59E0B"; // Amber
const tealColor = "#14B8A6"; // Teal for variety
const purpleColor = "#8B5CF6"; // Purple for variety
const indigoColor = "#6366F1"; // Indigo for variety

/* -------------------------
   Notification Handler
   ------------------------ */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/* -------------------------
   Coordinate Validation
   ------------------------ */
const validateCoordinate = (lat: any, lng: any) => {
  const defaultCoords = { latitude: 19.0760, longitude: 72.8777 }; // Mumbai
  try {
    const latitude = parseFloat(String(lat));
    const longitude = parseFloat(String(lng));
    if (isNaN(latitude) || isNaN(longitude))
      return { isValid: false, ...defaultCoords };
    if (
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return { isValid: false, ...defaultCoords };
    }
    if (latitude === 0 && longitude === 0)
      return { isValid: false, ...defaultCoords };
    return { isValid: true, latitude, longitude };
  } catch (error) {
    return { isValid: false, ...defaultCoords };
  }
};

/* -------------------------
   Calculate Distance (Haversine formula)
   ------------------------ */
const calculateDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};


const getStartOfToday = (): Date => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  local.setHours(0, 0, 0, 0);
  return local;
};

/* -------------------------
   Page Component
   ------------------------ */
export default function CaptainHome() {
  const router = useRouter();
  const { captain, token } = useAuth();

  // states
  const [isOnline, setIsOnline] = useState(false);
  const [city, setCity] = useState<string | null>(null);
  const [availableTrips, setAvailableTrips] = useState<any[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earnings, setEarnings] = useState<number>(0);
const [todayTrips, setTodayTrips] = useState<number>(0);
const [trips, setTrips] = useState<any[]>([]);
  const [rating, setRating] = useState<number>(0);
  const [availableTripsCount, setAvailableTripsCount] = useState<number>(0);
  const [selectedTrip, setSelectedTrip] = useState<any | null>(null);
  const [tripModalVisible, setTripModalVisible] = useState(false);
  const [currentTrip, setCurrentTrip] = useState<any | null>(null); // This is now the "active trip"
  const [newTripToast, setNewTripToast] = useState<any | null>(null);
  const [activeTrips, setActiveTrips] = useState<number>(0);
  const [otp, setOtp] = useState<string>("");
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  const [vehicleType, setVehicleType] = useState<string>("");
  const { setNavbarVisible } = useNavbar();
  const scrollY = useRef(0);
  const lastScrollY = useRef(0);
  const [alertState, setAlertState] = useState<{
    visible: boolean;
    title: string;
    message?: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    buttons?: Array<{ text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }>;
  }>({
    visible: false,
    title: '',
    type: 'info',
  });


  // refs
  const isRefreshingRef = useRef(false);
  const appState = useRef(AppState.currentState);
  const notificationListener = useRef<Notifications.EventSubscription>();
  const responseListener = useRef<Notifications.EventSubscription>();

  /* -------------------------
     Fetch captain stats
     ------------------------ */
const fetchCaptainStats = useCallback(async () => {
  try {
    console.log("[DEBUG] fetchCaptainStats: starting");
    const response = await captainTripApi.getCaptainStats();
    console.log("[DEBUG] fetchCaptainStats: response", response?.data);

    // ✅ Adjust to match backend structure
    const stats = response?.data?.data;
    if (!stats) {
      console.warn("[WARN] No stats data returned from server");
      return;
    }

    const todayEarnings = Number(stats.todayEarnings || 0);
    const tripsToday = Number(stats.todayTrips || 0);
    const driverRating = Number(stats.rating || 0);
    const active = Number(stats.activeTrips || 0);

    // ✅ Set frontend state
    setEarnings(todayEarnings);
    setTodayTrips(tripsToday);
    setRating(driverRating);
    setActiveTrips(active);

    console.log("[INFO] Stats Updated:", {
      todayEarnings,
      tripsToday,
      driverRating,
      active,
    });
  } catch (error) {
    console.error("[ERROR] fetchCaptainStats:", error);
    setEarnings(0);
    setTodayTrips(0);
    setRating(0);
    setActiveTrips(0);
  }
}, []);


const fetchTodaysEarnings = useCallback(async () => {
  try {
    const response = await captainTripApi.getAllTrips();
    const tripsData =
      response?.data?.trips ||
      response?.data?.data ||
      response?.data?.results ||
      [];

    if (!Array.isArray(tripsData)) return;

    const todayStart = getStartOfToday();
    const completedStatuses = ['completed', 'delivered', 'success', 'done'];

    const todayTripsList = tripsData.filter((trip: any) => {
      const status = (trip.status || '').toLowerCase();
      if (!completedStatuses.includes(status)) return false;
      const tripDate = new Date(trip.createdAt);
      return tripDate >= todayStart;
    });

    const totalEarnings = todayTripsList.reduce(
      (sum, trip) => sum + (Number(trip.fare || trip.fareEstimate || 0) * 0.7),
      0
    );

    setTrips(todayTripsList);
    setTodayTrips(todayTripsList.length);
    setEarnings(totalEarnings);
    console.log('[EARNINGS] Today:', totalEarnings, 'Trips:', todayTripsList.length);
  } catch (err) {
    console.error('[EARNINGS] Error fetching today earnings:', err);
    setEarnings(0);
    setTodayTrips(0);
  }
}, []);

  /* -------------------------
     Request location permission & get location
     ------------------------ */
  const requestLocationPermission = useCallback(async () => {
    try {
      console.log("[DEBUG] requestLocationPermission: requesting");
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        console.warn(
          "[WARN] Location permission not granted - falling back to default coords (Mumbai)"
        );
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
      console.log("[DEBUG] requestLocationPermission: got location", validation);
    } catch (error) {
      console.error("[ERROR] Location error:", error);
      setCurrentLocation({ lat: 19.076, lng: 72.8777 });
    }
  }, []);

  /* -------------------------
     Fetch nearby trips
     ------------------------ */
  const fetchNearbyTrips = useCallback(async () => {
    if (!currentLocation) {
      console.log("[DEBUG] fetchNearbyTrips: skipped - no currentLocation yet");
      return;
    }
    try {
      console.log(
        "[DEBUG] fetchNearbyTrips: requesting trips for",
        currentLocation
      );
      const response = await captainTripApi.getNearbyTrips({
        lat: currentLocation.lat,
        lng: currentLocation.lng,
        radius: 10,
      });
      console.log("[DEBUG] fetchNearbyTrips: raw response", response?.data);
      console.log("[DEBUG] fetchNearbyTrips: trips array", response?.data?.trips);
      console.log("[DEBUG] fetchNearbyTrips: trips count", response?.data?.trips?.length);

      const safeTrips = (response.data?.trips || [])
        .filter((trip: any) => {
          if (!trip || !trip.id || !trip.pickup) return false;
          if (
            trip.status &&
            trip.status !== "pending" &&
            trip.status !== "pending_assignment"
          )
            return false;
          if (currentTrip && trip.id === currentTrip.id) return false;
          const pVal = validateCoordinate(trip.pickup.lat, trip.pickup.lng);
          return pVal.isValid;
        })
        .map((trip: any) => {
          const pickupValidation = validateCoordinate(
            trip.pickup.lat,
            trip.pickup.lng
          );
          const deliveryValidation = validateCoordinate(
            trip.delivery?.lat,
            trip.delivery?.lng
          );
          return {
            ...trip,
            status: trip.status || "pending",
            pickup: {
              ...trip.pickup,
              lat: pickupValidation.latitude,
              lng: pickupValidation.longitude,
            },
            delivery: {
              ...trip.delivery,
              lat: deliveryValidation.latitude,
              lng: deliveryValidation.longitude,
            },
          };
        });

      const sorted = [...safeTrips].sort((a: any, b: any) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });

      console.log("[DEBUG] fetchNearbyTrips: after filtering, pendingTrips count", sorted.length);
      console.log("[DEBUG] fetchNearbyTrips: trip types breakdown", {
        transport: sorted.filter((t: any) => t.type === 'transport').length,
        parcel: sorted.filter((t: any) => t.type === 'parcel').length,
        packers: sorted.filter((t: any) => t.type === 'packers').length,
      });
      setAvailableTrips(sorted);
      setAvailableTripsCount(sorted.length);

      if (sorted.length > 0 && !selectedTrip) {
        setSelectedTrip(sorted[0]);
      } else if (sorted.length === 0) {
        setSelectedTrip(null);
      }
    } catch (error: any) {
      console.error("[ERROR] fetchNearbyTrips:", error);
      if (String(error?.message || "").includes("Network Error")) {
        setAlertState({
          visible: true,
          title: "Connection Error",
          message: "Unable to connect to server. Please check your internet connection and try again.",
          type: 'error',
        });
      }
      setAvailableTrips([]);
      setAvailableTripsCount(0);
    }
  }, [currentLocation, selectedTrip, currentTrip]);

  /* -------------------------
     Pull to refresh
     ------------------------ */
  const onRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    console.log("[DEBUG] onRefresh: started");
    try {
      await Promise.allSettled([fetchNearbyTrips(), fetchCaptainStats(), fetchTodaysEarnings()]);

    } catch (error) {
      console.error("[ERROR] onRefresh:", error);
    } finally {
      setRefreshing(false);
      isRefreshingRef.current = false;
      console.log("[DEBUG] onRefresh: finished");
    }
  }, [fetchNearbyTrips, fetchCaptainStats, fetchTodaysEarnings]);

  /* -------------------------
     Open route in Google Maps
     ------------------------ */
  const openInGoogleMaps = useCallback(
    (trip: any, leg: "pickup" | "destination" = "pickup") => {
      if (!trip || !trip.pickup || !trip.delivery) {
        console.warn("[WARN] openInGoogleMaps: invalid trip data", trip);
        return;
      }

      const startLat = currentLocation?.lat || trip.pickup.lat;
      const startLng = currentLocation?.lng || trip.pickup.lng;

      const destLat = leg === "pickup" ? trip.pickup.lat : trip.delivery.lat;
      const destLng = leg === "pickup" ? trip.pickup.lng : trip.delivery.lng;
      const destAddress =
        leg === "pickup" ? trip.pickup.address : trip.delivery.address;

      const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${startLat},${startLng}&destination=${destLat},${destLng}&travelmode=driving`;

      setAlertState({
        visible: true,
        title: `Maps to ${leg === "pickup" ? "Pickup" : "Destination"}`,
        message: `Open navigation to: ${destAddress || leg}`,
        type: 'info',
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Open in Google Maps",
            onPress: () => {
              Linking.openURL(googleMapsUrl).catch((err) => {
                console.error("Error opening Google Maps:", err);
                setAlertState({
                  visible: true,
                  title: "Error",
                  message: "Could not open Google Maps",
                  type: 'error',
                });
              });
            },
          },
        ],
      });
    },
    [currentLocation]
  );

  /* -------------------------
     Trip handlers
     ------------------------ */
  const handleTripPress = useCallback((trip: any) => {
    setCurrentTrip({ ...trip, status: trip.status || "pending" });
    setTripModalVisible(true);
  }, []);

  const handleTripAcceptance = useCallback(
    (trip: any) => {
      openInGoogleMaps(trip, "pickup");
    },
    [openInGoogleMaps]
  );

  const handleAcceptTrip = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;
      try {
        console.log("[DEBUG] handleAcceptTrip:", tripId);
        const tripType = currentTrip.type || "transport";
        await captainTripApi.acceptTrip(tripId, tripType);
        console.log("[DEBUG] handleAcceptTrip: accepted on server", tripId);

        await fetchCaptainStats();
        await fetchTodaysEarnings();


        setCurrentTrip((prev) => ({ ...prev, status: "accepted" }));

        setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
        setAvailableTripsCount((prev) => Math.max(0, prev - 1));

        handleTripAcceptance(currentTrip);
      } catch (error) {
        console.error("[ERROR] handleAcceptTrip:", error);
        setAlertState({
          visible: true,
          title: "Error",
          message: "Could not accept trip. Please try again.",
          type: 'error',
        });
        throw error;
      }
    },
    [currentTrip, fetchCaptainStats, handleTripAcceptance]
  );

  const handleReachedPickup = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;
      try {
        console.log("[DEBUG] handleReachedPickup:", tripId);
        const tripType = currentTrip.type || "transport";
        // This API call (in the new backend) just verifies the trip is valid
        await captainTripApi.reachedPickup(tripId, tripType);
        console.log("[DEBUG] handleReachedPickup: success", tripId);

        // We update the local state to show the OTP input
        setCurrentTrip((prev) => ({ ...prev, status: "reached_pickup" }));
        setAlertState({
          visible: true,
          title: "Success",
          message: "Arrived at pickup. Please collect OTP from customer to start the trip.",
          type: 'success',
        });
      } catch (error) {
        console.error("[ERROR] handleReachedPickup:", error);
        setAlertState({
          visible: true,
          title: "Error",
          message: "Could not update status. Please try again.",
          type: 'error',
        });
        throw error;
      }
    },
    [currentTrip]
  );

  // --- Pickup OTP (Unchanged) ---
  const handleStartTrip = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;

      if (!otp || otp.length < 4) {
        setAlertState({
          visible: true,
          title: "Invalid OTP",
          message: "Please enter a valid 4-digit OTP.",
          type: 'error',
        });
        return;
      }
      console.log(`[DEBUG] Verifying PICKUP OTP: ${otp} for trip ${tripId}`);

      try {
        const tripType = currentTrip.type || "transport";
        // Call the new verifyOtp endpoint for 'pickup'
        await captainTripApi.verifyOtp(tripId, tripType, {
          otp: otp,
          phase: "pickup",
        });

        console.log("[DEBUG] handleStartTrip: PICKUP OTP Verified");

        // On success, update local state
        setCurrentTrip((prev) => ({ ...prev, status: "in_transit" }));
        setOtp(""); // Clear OTP input
        setAlertState({
          visible: true,
          title: "Trip Started",
          message: "You can now navigate to the destination.",
          type: 'success',
        });
      } catch (error: any) {
        console.error("[ERROR] handleStartTrip (Verify Pickup OTP):", error);
        const errorMsg =
          error?.response?.data?.message ||
          "Could not start trip. Please check OTP and try again.";
        setAlertState({
          visible: true,
          title: "Error",
          message: errorMsg,
          type: 'error',
        });
        throw error; // Keep modal open
      }
    },
    [currentTrip, otp]
  );

  const handleNavigateToDestination = useCallback(
    (trip: any) => {
      openInGoogleMaps(trip, "destination");
    },
    [openInGoogleMaps]
  );

  // --- *** MODIFIED: handleCompleteTrip (Replaces handleVerifyDropOtp) *** ---
  // This function now completes the trip WITHOUT an OTP.
  const handleCompleteTrip = useCallback(
    async (tripId: string) => {
      if (!currentTrip) return;

      console.log(`[DEBUG] Completing trip via reachedDestination for ${tripId}`);

      try {
        const tripType = currentTrip.type || "transport";
        await captainTripApi.reachedDestination(tripId, tripType);

        setAlertState({
          visible: true,
          title: "Trip Completed!",
          message: "Great job! Your earnings have been updated.",
          type: 'success',
        });

        await fetchCaptainStats();
        setTripModalVisible(false);
        setCurrentTrip(null);
        setOtp("");
      } catch (error: any) {
        console.error("[ERROR] handleCompleteTrip:", error);
        const errorMsg =
          error?.response?.data?.message ||
          "Could not complete trip. Please try again.";
        setAlertState({
          visible: true,
          title: "Error",
          message: errorMsg,
          type: 'error',
        });
        throw error;
      }
    },
    [currentTrip, fetchCaptainStats]
  );

  const handleCloseTripModal = useCallback(() => {
    setTripModalVisible(false);
    if (currentTrip?.status === "pending" || !currentTrip?.status) {
      setCurrentTrip(null);
    }
    setOtp("");
  }, [currentTrip]);

  /* -------------------------
     Online toggle
     ------------------------ */
  const handleOnlineToggle = useCallback(
    async (value: boolean) => {
      console.log("[DEBUG] handleOnlineToggle:", value);
      setIsOnline(value);
      if (value) {
        setAlertState({
          visible: true,
          title: "You're Online!",
          message: "You can now receive trip requests.",
          type: 'success',
        });
        await fetchNearbyTrips();
        const s = getSocket();
        if (s && currentLocation) {
          console.log("[DEBUG] handleOnlineToggle: emitting location to socket");
          emitLocationUpdate(s, currentLocation);
        }
      } else {
        setAvailableTrips([]);
        setSelectedTrip(null);
        setAlertState({
          visible: true,
          title: "You're Offline",
          message: "You won't receive new trip requests.",
          type: 'info',
        });
      }
    },
    [fetchNearbyTrips, currentLocation]
  );

  /* -------------------------
     Initialization
     ------------------------ */
  useEffect(() => {
    let mounted = true;
    const initializeCaptain = async () => {
      console.log("[DEBUG] initializeCaptain: start");
      if (!captain) {
        console.log("[DEBUG] initializeCaptain: no captain - redirect to auth");
        router.replace("/(auth)");
        return;
      }

      setIsOnline(false);
      setLoading(true);

      try {
        const storedToken = await SecureStore.getItemAsync("captainToken");
        if (storedToken) {
          console.log(
            "[DEBUG] initializeCaptain: setting token from SecureStore"
          );
          setCaptainApiToken(storedToken);
        } else if (token) {
          console.log(
            "[DEBUG] initializeCaptain: saving token to SecureStore"
          );
          setCaptainApiToken(token);
          await SecureStore.setItemAsync("captainToken", token);
        }
      } catch (e) {
        console.warn("[WARN] Failed to load token from SecureStore", e);
        if (token) setCaptainApiToken(token);
      }

      try {
        const profile = await captainTripApi.getProfile();
        console.log("[DEBUG] initializeCaptain: profile", profile?.data);
        if (profile?.data?.city) setCity(profile.data.city);
        else if (captain?.city) setCity(captain.city);
        else {
          setTimeout(async () => {
            try {
              const p2 = await captainTripApi.getProfile();
              if (p2?.data?.city) setCity(p2.data.city);
            } catch (e) {
              console.warn("[WARN] retry profile failed", e);
            }
          }, 500);
        }
        // Fetch driver vehicle photo and vehicle type
        if (profile?.data?.driverVehiclePhotoUrl) {
          setDriverVehiclePhoto(profile.data.driverVehiclePhotoUrl);
        } else {
          // Try to fetch from profile again if not available
          setTimeout(async () => {
            try {
              const p2 = await captainTripApi.getProfile();
              if (p2?.data?.driverVehiclePhotoUrl) {
                setDriverVehiclePhoto(p2.data.driverVehiclePhotoUrl);
              }
            } catch (e) {
              console.warn("[WARN] retry driver photo failed", e);
            }
          }, 500);
        }
        if (profile?.data?.vehicleType) {
          setVehicleType(profile.data.vehicleType);
        } else if (captain?.vehicleType) {
          setVehicleType(captain.vehicleType);
        }
      } catch (e) {
        console.warn("[WARN] getProfile failed:", e);
        if (captain?.city) setCity(captain.city);
        if (captain?.vehicleType) setVehicleType(captain.vehicleType);
      }

      await requestLocationPermission();
      await fetchCaptainStats();

      if (mounted) {
        setLoading(false);
      }
      console.log("[DEBUG] initializeCaptain: done");
    };

    initializeCaptain();

    return () => {
      mounted = false;
    };
  }, [captain, token, router, requestLocationPermission, fetchCaptainStats]);

  /* -------------------------
     Effect: fetch trips when online/location changes
     ------------------------ */
  useEffect(() => {
    if (isOnline && currentLocation) {
      console.log("[DEBUG] online & location present - fetching trips");
      fetchNearbyTrips();
    } else if (!isOnline) {
      setAvailableTrips([]);
      setSelectedTrip(null);
    }
  }, [isOnline, currentLocation, fetchNearbyTrips]);

  /* -------------------------
     Socket setup & listeners
     ------------------------ */
  useEffect(() => {
    let mounted = true;
    let socketInstance: any = null;

    const setup = async () => {
      try {
        if (!token) {
          console.log("[DEBUG] socket setup: no token - skipping");
          return;
        }

        console.log("[DEBUG] socket setup: connecting...");
        socketInstance = await connectSocket(token);
        console.log("[DEBUG] socket setup: connected", !!socketInstance);

        if (!mounted || !socketInstance) return; // Guard against async race condition

        try {
          socketInstance.off?.("trip:assigned");
          socketInstance.off?.("new-trip");
          socketInstance.off?.("stats:updated");
        } catch (e) {}

        setupSocketListeners(socketInstance, {
          onTripAssigned: (trip: any) => {
            console.log("[SOCKET] onTripAssigned:", trip?.id);
            if (currentTrip && currentTrip.id === trip.id) return;

            setAvailableTrips((prev) => {
              const exists = prev.some((t) => t.id === trip.id);
              if (exists) return prev;
              return [{ ...trip, status: "pending" }, ...prev];
            });
            setAvailableTripsCount((prev) => prev + 1);

            setNewTripToast(trip);
            setTimeout(() => setNewTripToast(null), 5000);

            fetchCaptainStats().catch((e) =>
              console.warn(
                "[WARN] fetchCaptainStats after onTripAssigned failed",
                e
              )
            );
          },
          onTripCancelled: (data: any) => {
            console.log("[SOCKET] onTripCancelled:", data);
            const tripId = data?.tripId;
            if (!tripId) return;
            if (currentTrip && currentTrip.id === tripId) {
              setAlertState({
                visible: true,
                title: "Trip Cancelled",
                message: "The user has cancelled this trip.",
                type: 'warning',
              });
              setTripModalVisible(false);
              setCurrentTrip(null);
            }
            setAvailableTrips((prev) => prev.filter((t) => t.id !== tripId));
            setAvailableTripsCount((prev) => Math.max(0, prev - 1));
            fetchCaptainStats().catch((e) =>
              console.warn(
                "[WARN] fetchCaptainStats after onTripCancelled failed",
                e
              )
            );
          },
        });

        socketInstance.on?.("stats:updated", (data: any) => {
          console.log("[SOCKET] stats:updated", data);
          if (data.todayTrips !== undefined) setTodayTrips(data.todayTrips);
          if (data.todayEarnings !== undefined) setEarnings(data.todayEarnings);
          if (data.activeTrips !== undefined) setActiveTrips(data.activeTrips);
        });

        if (currentLocation) {
          console.log("[DEBUG] socket setup: emitting initial location");
          emitLocationUpdate(socketInstance, currentLocation);
        }
      } catch (e) {
        console.warn("[WARN] Socket init failed:", e);

      }
    };
    setup();

    return () => {
      mounted = false;
      try {
        if (socketInstance) {
          console.log("[DEBUG] socket cleanup: removing listeners");
          socketInstance.off?.("trip:assigned");
          socketInstance.off?.("new-trip");
          socketInstance.off?.("stats:updated");
        }
      } catch (e) {
        console.warn("[WARN] cleanup sockets failed", e);
      }
    };
  }, [token, currentLocation, fetchCaptainStats, currentTrip]);

  /* -------------------------
     Polling fallback while online
     ------------------------ */
  useEffect(() => {
    if (!isOnline) return;
    const id = setInterval(() => {
      console.log("[DEBUG] polling: fetchNearbyTrips()");
      fetchNearbyTrips();
    }, 15000);
    return () => clearInterval(id);
  }, [isOnline, fetchNearbyTrips]);

  /* -------------------------
     Emit location when it changes (if socket exists)
     ------------------------ */
  useEffect(() => {
    const s = getSocket();
    if (s && currentLocation && isOnline) {
      console.log("[DEBUG] emitLocationUpdate: emitting new location");
      emitLocationUpdate(s, currentLocation);
    }
  }, [currentLocation, isOnline]);

  /* -------------------------
     AppState listener
     ------------------------ */
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (
          appState.current.match(/inactive|background/) &&
          nextAppState === "active"
        ) {
          console.log("[DEBUG] App has come to the foreground!");
          if (isOnline) {
            await onRefresh();
          }
        }
        appState.current = nextAppState;
      }
    );

    return () => {
      subscription.remove();
    };
  }, [isOnline, onRefresh]);

  /* -------------------------
     Push Notification setup
     ------------------------ */
  useEffect(() => {
    async function registerForPushNotificationsAsync() {
      let token;
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }

      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") {
        console.warn(
          "[WARN] Failed to get push token for push notification!"
        );
        return;
      }

      try {
        token = (await Notifications.getExpoPushTokenAsync()).data;
        console.log("[DEBUG] Expo Push Token:", token);
        // =================================================================
        // !! IMPORTANT !!
        // Send this 'token' to your backend server.
        // Example: await captainTripApi.updatePushToken(token);
        // =================================================================
      } catch (e) {
        console.error("[ERROR] Getting push token failed:", e);
      }
      return token;
    }

    registerForPushNotificationsAsync();

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log("[DEBUG] Notification Received:", notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("[DEBUG] Notification Tapped:", response);
        const tripData = response.notification.request.content.data;
        if (tripData && tripData.id) {
          // handleTripPress(tripData);
        } else {
          onRefresh();
        }
      });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [onRefresh]);

  /* -------------------------
     Map region (bulletproof)
     ------------------------ */
  const mapRegion = useMemo(() => {
    const defaultCoords = { latitude: 19.076, longitude: 72.8777 };
    if (!currentLocation)
      return { ...defaultCoords, latitudeDelta: 0.05, longitudeDelta: 0.05 };
    const validation = validateCoordinate(
      currentLocation.lat,
      currentLocation.lng
    );
    return {
      latitude: validation.latitude,
      longitude: validation.longitude,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
  }, [currentLocation]);

  /* -------------------------
     Marker component (memoized)
     ------------------------ */
  const TripMarker = React.memo(
    ({ trip, onPress }: { trip: any; onPress: () => void }) => {
      const pickupValidation = validateCoordinate(
        trip.pickup.lat,
        trip.pickup.lng
      );
      if (!pickupValidation.isValid) return null;
      return (
        <Marker
          coordinate={{
            latitude: pickupValidation.latitude,
            longitude: pickupValidation.longitude,
          }}
          title={`${(trip.type || "TRIP").toString().toUpperCase()} Trip`}
          description={`₹${trip.fareEstimate || 0} - ${
            trip.vehicleType || "vehicle"
          }`}
          pinColor="#4CAF50"
          onPress={onPress}
        />
      );
    }
  );

  /* -------------------------
     Loading screen
     ------------------------ */
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }

  const mostRecentTrip = availableTrips?.[0] ?? null;

  /* -------------------------
     Render
     ------------------------ */
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={newGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerTop}>
          <View style={styles.leftHeader}>
            <View>
              <TouchableOpacity onPress={() => router.push("/profile")}>
                <Text style={styles.greeting}>Hey {captain?.name || "Captain"} ✨</Text>
              </TouchableOpacity>
              <Text style={styles.greetingSub}>
                {(vehicleType || captain?.vehicleType || "Vehicle").toUpperCase()} •{" "}
                {city || "Fetching Location..."}
              </Text>
            </View>
          </View>
          <View style={styles.rightHeader}>
            {/* Driver with Vehicle Photo */}
            <View style={styles.avatarOuter}>
              {driverVehiclePhoto ? (
                <Image 
                  source={{ uri: driverVehiclePhoto }} 
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.avatarInner}>
                  <Feather name="user" size={20} color={newPrimaryColor} />
                </View>
              )}
            </View>
            {/* Refresh Button */}
            <TouchableOpacity onPress={onRefresh} style={styles.headerRefreshBtn}>
              <Feather name="refresh-cw" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={newPrimaryColor}
          />
        }
        onScroll={(event) => {
          const currentScrollY = event.nativeEvent.contentOffset.y;
          scrollY.current = currentScrollY;
          
          // Show navbar when scrolling up, hide when scrolling down
          if (currentScrollY < 10) {
            // At top, always show
            setNavbarVisible(true);
          } else if (currentScrollY > lastScrollY.current) {
            // Scrolling down
            setNavbarVisible(false);
          } else if (currentScrollY < lastScrollY.current) {
            // Scrolling up
            setNavbarVisible(true);
          }
          
          lastScrollY.current = currentScrollY;
        }}
        scrollEventThrottle={16}
      >
        {/* --- Earnings card --- */}
        <View style={styles.earningsCard}>
          <View style={styles.earningsRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.title}>See Earnings</Text>

            </View>
            <TouchableOpacity
              style={styles.earningsButton}
              onPress={() => router.push("/earnings")}
            >
              <Text style={styles.inrSymbol}>₹</Text>
              <Text style={styles.earningsButtonText}>Earnings</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* --- Availability card --- */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Availability</Text>
              <Text style={styles.muted}>
                Go online and start accepting rides
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => handleOnlineToggle(!isOnline)}
              activeOpacity={0.8}
              style={[
                styles.toggle,
                { backgroundColor: isOnline ? newPrimaryColor : "#D1D5DB" },
              ]}
            >
              <View
                style={[
                  styles.toggleCircle,
                  { transform: [{ translateX: isOnline ? 22 : 2 }] },
                ]}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* --- RIDE REQUEST CARD --- */}
        <View
          style={[
            styles.rideCard,
            {
              backgroundColor: mostRecentTrip
                ? newPrimaryColor
                : currentTrip
                ? successColor
                : "#f3f4f6",
            },
          ]}
        >
          {/* Case 1: Active Trip in Progress */}
          {currentTrip && currentTrip.status !== "pending" ? (
            <>
              <Text style={styles.rideTag}>Active Trip In Progress</Text>
              <Text style={styles.rideTitle} numberOfLines={2}>
                {currentTrip.pickup?.address?.split("•")?.[0] || "Pickup"} →{" "}
                {currentTrip.delivery?.address?.split("•")?.[0] ||
                  "Destination"}
              </Text>
              <View style={styles.priceRow}>
                <View>
                  <Text style={styles.priceText}>
                    ₹{currentTrip.fareEstimate || 0}
                  </Text>
                  <Text style={styles.rideId}>{currentTrip.id || "RD-0000"}</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.actionWhite,
                    { flex: 0, paddingHorizontal: 20 },
                  ]}
                  onPress={() => setTripModalVisible(true)}
                >
                  <Text style={styles.acceptText}>View Status</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : /* Case 2: New Incoming Trip */
          mostRecentTrip ? (
            <>
              <Text style={styles.rideTag}>Incoming Ride Request</Text>
              <Text style={styles.rideTitle} numberOfLines={2}>
                {mostRecentTrip.pickup?.address?.split("•")?.[0] || "Pickup"} →{" "}
                {mostRecentTrip.delivery?.address?.split("•")?.[0] ||
                  "Destination"}
              </Text>

              <View style={styles.priceRow}>
                <View style={styles.priceLeft}>
                  <Text style={styles.priceText}>
                    ₹{mostRecentTrip.fareEstimate || 0}
                  </Text>
                  <Text style={styles.rideId} numberOfLines={1} ellipsizeMode="tail">
                    {mostRecentTrip.id || "RD-0000"}
                  </Text>
                </View>
                <View style={styles.priceRight}>
                  <View style={styles.infoColumn}>
                    <View style={styles.infoInline}>
                      <Feather name="map-pin" size={12} color={newAccentColor} />
                      <Text style={styles.infoTextSmall}>
                        {(() => {
                          if (currentLocation && mostRecentTrip?.pickup?.lat && mostRecentTrip?.pickup?.lng) {
                            const distance = calculateDistanceKm(
                              currentLocation.lat,
                              currentLocation.lng,
                              mostRecentTrip.pickup.lat,
                              mostRecentTrip.pickup.lng
                            );
                            return `${distance.toFixed(1)} km`;
                          }
                          if (mostRecentTrip.distanceKm) {
                            return `${Number(mostRecentTrip.distanceKm).toFixed(1)} km`;
                          }
                          if (mostRecentTrip.estimatedDistance) {
                            return `${Number(mostRecentTrip.estimatedDistance).toFixed(1)} km`;
                          }
                          return "— km";
                        })()}
                      </Text>
                    </View>
                    <View style={styles.infoInline}>
                      <Feather name="clock" size={12} color={newAccentColor} />
                      <Text style={styles.infoTextSmall}>
                        ETA {mostRecentTrip.eta || "6"} min
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity 
                  style={[styles.actionButton, styles.actionCancel]}
                  onPress={() => {
                    setAvailableTrips((prev) => prev.filter((t) => t.id !== mostRecentTrip.id));
                    setAvailableTripsCount((prev) => Math.max(0, prev - 1));
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.actionAccept]}
                  onPress={() => {
                    handleTripPress(mostRecentTrip);
                  }}
                >
                  <Text style={styles.acceptText}>Accept</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            /* Case 3: No active trip AND no new trips */
            <View style={{ paddingVertical: 20 }}>
              <Text style={styles.noTripTitle}>No trip available</Text>

              <Text style={styles.noTripSub}>
                {isOnline ? "Looking for trips..." : "Go online to see trips"}
              </Text>
            </View>
          )}
        </View>

        {/* --- Stats Grid (2 items: Trips & Ratings) --- */}
        <View style={styles.card}>
          <View style={styles.grid}>
            {/* Item 1: Trips */}
            <View style={styles.gridItem}>
              <View style={styles.gridItemInner}>
                <View style={[styles.gridIconContainer, { backgroundColor: '#E0F2FE' }]}>
                  <Feather name="map" size={20} color={newPrimaryColor} />
                </View>
                <Text style={styles.gridValue}>{todayTrips}</Text>
                <Text style={styles.gridLabel}>Trips</Text>
              </View>
            </View>
            {/* Item 2: Rating */}
            <View style={styles.gridItem}>
              <View style={styles.gridItemInner}>
                <View style={[styles.gridIconContainer, { backgroundColor: '#FEF3C7' }]}>
                  <Feather name="star" size={20} color={warningColor} />
                </View>
                <Text style={styles.gridValue}>{rating || 0}</Text>
                <Text style={styles.gridLabel}>Rating</Text>
              </View>
            </View>
          </View>
        </View>

        {/* --- Map --- */}
        <View style={styles.mapContainer}>
          {/* Map disabled per request
          <MapView
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            region={mapRegion}
            showsUserLocation
            showsMyLocationButton={true}
          >
            {currentLocation && (
              <Marker
                coordinate={{
                  latitude: currentLocation.lat,

                  longitude: currentLocation.lng,
                }}
                title="Your Location"
                pinColor={newPrimaryColor}
              />
            )}
            {currentTrip && currentTrip.status !== "pending" && (
              <TripMarker
                key={currentTrip.id}
                trip={currentTrip}
                onPress={() => handleNavigateToDestination(currentTrip)}
              />
            )}
            {availableTrips.map((t) => (
              <TripMarker
                key={t.id}
                trip={t}
                onPress={() => handleTripPress(t)}
              />
            ))}
          </MapView>

          {availableTrips.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tripSelector}
              contentContainerStyle={{ paddingHorizontal: 8 }}
            >
              {availableTrips.map((trip) => (
                <Pressable
                  key={trip.id}
                  style={[
                    styles.tripChip,
                    selectedTrip?.id === trip.id && styles.tripChipActive,
                  ]}
                  onPress={() => setSelectedTrip(trip)}
                >
                  <Text style={styles.tripChipText}>
                    {(trip.type || "TRIP").toUpperCase()}
                  </Text>
                  <Text style={styles.tripChipFare}>
                    ₹{trip.fareEstimate || 0}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          */}
          <Image
            source={{ uri: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTszXBW-awGYRab9sBzw1FnVNIn7TZfAIA55h8S7s9NqDJSSv3UaCS2ggj99-cVIOr56rs&usqp=CAU' }}
            style={styles.map}
            resizeMode="cover"
          />
        </View>

        {/* --- Trips list (REMOVED) --- */}
      </ScrollView>

      {/* --- Trip Modal (STATE MACHINE UPDATED) --- */}
      <Modal visible={tripModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView>
              <Text style={styles.modalTitle}>
                {currentTrip?.status === "pending" || !currentTrip?.status
                  ? "New Trip Request"
                  : "Active Trip"}
              </Text>

              {currentTrip ? (
                <>
                  <Text style={styles.modalLabel}>From</Text>
                  <Text style={styles.modalText}>
                    {currentTrip.pickup?.address || "Pickup address"}
                  </Text>

                  <Text style={styles.modalLabel}>To</Text>
                  <Text style={styles.modalText}>
                    {currentTrip.delivery?.address || "Delivery address"}
                  </Text>

                  <Text style={styles.modalLabel}>Fare</Text>
                  <Text style={styles.modalText}>
                    ₹{currentTrip.fareEstimate || 0}
                  </Text>

                  <View
                    style={{
                      height: 1,
                      backgroundColor: "#E5E7EB",
                      marginVertical: 20,
                    }}
                  />

                  {/* ===== STATE 1: PENDING ===== */}
                  {(currentTrip.status === "pending" ||
                    !currentTrip.status) && (
                    <TouchableOpacity
                      style={styles.modalBtnPrimary}
                      onPress={async () => {
                        try {
                          await handleAcceptTrip(currentTrip.id);
                        } catch (e) {
                          console.log("Accept failed, modal remains open");
                        }
                      }}
                    >
                      <Text style={styles.modalBtnTextPrimary}>
                        Accept Trip
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* ===== STATE 2: ACCEPTED ===== */}
                  {currentTrip.status === "accepted" && (
                    <TouchableOpacity
                      style={styles.modalBtnPrimary}
                      onPress={async () => {
                        try {
                          await handleReachedPickup(currentTrip.id);

                        } catch (e) {
                          console.log("Reached pickup failed");
                        }
                      }}
                    >
                      <Text style={styles.modalBtnTextPrimary}>
                        I Have Reached Pickup
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* ===== STATE 3: REACHED PICKUP (Calls handleStartTrip) ===== */}
                  {currentTrip.status === "reached_pickup" && (
                    <>
                      <Text style={styles.modalLabel}>Enter 4-Digit OTP</Text>
                      <TextInput
                        style={styles.otpInput}
                        value={otp}
                        onChangeText={setOtp}
                        keyboardType="number-pad"
                        maxLength={4}
                        placeholder="1234"
                        placeholderTextColor="#9CA3AF"
                      />
                      <TouchableOpacity
                        style={styles.modalBtnPrimary}
                        onPress={async () => {
                          try {
                            await handleStartTrip(currentTrip.id);
                          } catch (e) {
                            console.log("Start trip failed");

                          }
                        }}
                      >
                        <Text style={styles.modalBtnTextPrimary}>
                          Start Trip
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {/* ===== STATE 4: IN TRANSIT (MODIFIED) ===== */}
                  {currentTrip.status === "in_transit" && (
                    <>
                      <TouchableOpacity
                        style={styles.modalBtnPrimary}
                        onPress={() => {
                          handleNavigateToDestination(currentTrip);
                        }}
                      >
                        <Text style={styles.modalBtnTextPrimary}>
                          Navigate to Destination
                        </Text>
                      </TouchableOpacity>

                      {/* --- MODIFIED: This button now completes the trip directly --- */}
                      <TouchableOpacity
                        style={[
                          styles.modalBtnPrimary,
                          { backgroundColor: successColor, marginTop: 12 },
                        ]}
                        onPress={async () => {
                          try {
                            // FIX: Call handleCompleteTrip directly
                            await handleCompleteTrip(currentTrip.id);
                            // On success, the function will close the modal

                          } catch (e) {
                            console.log(
                              "Complete trip failed, modal remains open"
                            );
                          }
                        }}
                      >
                        <Text style={styles.modalBtnTextPrimary}>
                          Complete Trip (No OTP)
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {/* ===== STATE 5: REACHED DESTINATION (REMOVED) ===== */}
                  {/* This UI state is no longer needed as per the request */}

                  {/* --- Close Button (always shown) --- */}
                  <TouchableOpacity
                    style={styles.modalBtnOutline}
                    onPress={handleCloseTripModal}
                  >
                    <Text style={styles.modalBtnTextOutline}>Close</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.modalText}>No trip selected</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>


      {newTripToast && (
        <Pressable
          style={styles.toast}
          onPress={() => {
            handleTripPress(newTripToast);
            setNewTripToast(null);
          }}
        >
          <Text style={styles.toastText}>
            New Trip • ₹{Math.round(newTripToast.fareEstimate || 0)} • Tap to
            view
          </Text>
        </Pressable>
      )}

      {/* Custom Alert */}
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        buttons={alertState.buttons}
        onClose={() => setAlertState({ ...alertState, visible: false })}
      />
    </View>
  );
}

/* -------------------------
   Styles (FINAL)
   ------------------------ */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  loadingText: {
    marginTop: 10,
    color: newPrimaryColor,
    fontSize: 17,
  },
  headerGradient: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  leftHeader: {
    flex: 1,
    justifyContent: "center",
  },
  avatarOuter: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.3)",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginRight: 12,
  },
  avatarInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  rightHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerRefreshBtn: {
    padding: 8,
  },
  greeting: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#FFFFFF", // Fixed
  },
  greetingSub: {
    fontSize: 15,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.85)", // Fixed
    marginTop: 4,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  earningsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  earningsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  smallMuted: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 2,
  },
  amount: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1F2937",
    marginVertical: 2,
  },
  tinyMuted: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: newAccentColor,
    justifyContent: "center",
    alignItems: "center",
  },
  earningsButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: successColor,
    gap: 4,
  },
  inrSymbol: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  earningsButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1F2937",
  },
  muted: {
    fontSize: 15,
    color: "#6B7280",
    marginTop: 2,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 2,
    justifyContent: "center",
  },
  toggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2,
  },
  rideCard: {
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  rideTag: {
    fontSize: 12,
    fontWeight: "700",
    color: newAccentColor,
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  rideTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    lineHeight: 24,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 20,
    flexWrap: "wrap",
  },
  infoInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoText: {
    fontSize: 15,
    fontWeight: "600", // Increased
    color: "#FFFFFF",
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 16,
    marginBottom: 4,
  },
  priceLeft: {
    flex: 1,
    justifyContent: "flex-start",
    marginRight: 16,
  },
  priceRight: {
    alignItems: "flex-end",
    justifyContent: "flex-start",
    minWidth: 100,
  },
  priceText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#FFFFFF",
    lineHeight: 42,
    marginBottom: 6,
  },
  rideId: {
    fontSize: 11,
    color: newAccentColor,
    opacity: 0.85,
    maxWidth: 200,
  },
  infoColumn: {
    gap: 8,
    alignItems: "flex-end",
  },
  infoTextSmall: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
    opacity: 0.95,
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  actionCancel: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.5)",
  },
  actionAccept: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  acceptText: {
    fontSize: 16,
    fontWeight: "700",
    color: newPrimaryColor,
  },
  noTripTitle: {
    fontSize: 17,
    fontWeight: "700", // Increased
    color: "#4B5563",
    textAlign: "center",
  },
  noTripSub: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
  },

  // --- NEW GRID STYLES (2 items) ---
  grid: {
    flexDirection: "row",
    gap: 10,
  },
  gridItem: {
    flex: 1,
  },
  gridItemInner: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 90,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  gridIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  gridLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    fontWeight: "600",
  },
  gridValue: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1F2937",
    marginTop: 2,
  },
  // --- END NEW GRID STYLES ---

  mapContainer: {
    height: 250,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#E5E7EB",
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  tripSelector: {
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
  },
  tripChip: {
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginHorizontal: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },

    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tripChipActive: {
    backgroundColor: newPrimaryColor,
  },
  tripChipText: {
    fontSize: 13,
    fontWeight: "700", // Increased
    color: "#374151",
  },
  tripChipFare: {
    fontSize: 15,

    fontWeight: "bold",
    color: "#1F2937",
    marginTop: 2,
  },

  // --- STYLES FOR REMOVED LIST (CLEANED UP) ---
  // (No longer needed)

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    paddingBottom: 40,
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 16,

  },
  modalLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 12,
    marginBottom: 4,
  },
  modalText: {
    fontSize: 17,
    color: "#1F2937",
  },
  otpInput: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1F2937",
    borderBottomWidth: 2,
    borderColor: "#D1D5DB",
    paddingVertical: 8,
    textAlign: "center",
    letterSpacing: 8,
    marginBottom: 16,
  },
  modalBtnPrimary: {
    backgroundColor: newPrimaryColor,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,

  },
  modalBtnTextPrimary: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700", // Increased
  },
  modalBtnOutline: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,

    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  modalBtnTextOutline: {
    color: "#374151",
    fontSize: 17,
    fontWeight: "700", // Increased
  },
  toast: {
    position: "absolute",
    top: 60,
    left: 16,
    right: 16,
    backgroundColor: "#1F2937",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    zIndex: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  toastText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700", // Increased
    textAlign: "center",
  },
});