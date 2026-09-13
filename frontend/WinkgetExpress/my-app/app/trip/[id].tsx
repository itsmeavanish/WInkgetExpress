import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Map from '../../components/Map';
import * as Location from 'expo-location';
import { captainTripApi } from '../../lib/api';
import { emitTripAccepted, emitTripCompleted, getSocket, emitLocationUpdate } from '../../lib/socket';
import OTPInput from '../../components/OTPInput';
import { useAppTheme } from '../../context/ThemeContext';
import { useNavigation } from '../../hooks/useNavigation';
import { useRoute } from '../../hooks/useRoute';
import NavigationOverlay from '../../components/NavigationOverlay';
import { normalizeCoordinates } from '../../lib/coordinates';

interface Trip {
  _id: string;
  serviceType: string;
  pickup: {
    coords: { lat: number; lng: number };
    address: string;
  };
  drop: {
    coords: { lat: number; lng: number };
    address: string;
  };
  fare: number;
  status: string;
  otpPickupHash?: string;
  otpDropHash?: string;
}


const formatCurrency = (value: number | string | null | undefined) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const shortTripId = (value: string | undefined) =>
  value && value.length > 10 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value || '—';

export default function TripDetailScreen() {
  const { theme, isDark } = useAppTheme();
  const styles = getStyles(theme);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpPhase, setOtpPhase] = useState<'pickup' | 'drop'>('pickup');
  const [otp, setOtp] = useState('');
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number; heading?: number | null } | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const routeHook = useRoute();
  const routeRequestKeyRef = React.useRef<string | null>(null);

  const pickupCoordinates = React.useMemo(() => normalizeCoordinates(trip?.pickup), [trip?.pickup]);
  const dropCoordinates = React.useMemo(() => normalizeCoordinates(trip?.drop), [trip?.drop]);

  // Phase 7: native turn-by-turn navigation
  const navigation = useNavigation({
    tripStatus: trip?.status ?? null,
    pickup: pickupCoordinates,
    drop: dropCoordinates,
    currentLocation,
    enabled: true,
  });

  const getTripTypeFromService = (serviceType?: string): 'transport' | 'parcel' | 'packers' => {
    if (!serviceType) return 'transport';
    if (serviceType.includes('parcel')) return 'parcel';
    if (serviceType.includes('packers')) return 'packers';
    return 'transport';
  };

  useEffect(() => {
    if (id) {
      fetchTripDetails();
      requestLocationPermission();
    }
    return () => {
      if (locationSubRef.current) {
        locationSubRef.current.remove();
        locationSubRef.current = null;
      }
    };
  }, [id]);

  useEffect(() => {
    if (currentLocation && trip) {
      checkAutoArrival();
    }
  }, [currentLocation, trip]);

  // The native session provides turn-by-turn progress when linked. Keep the
  // visible polyline in the same trip phase regardless of native availability.
  // Google-Maps behavior: re-anchor the route to the live position once the
  // captain drifts >250m from the origin it was last calculated from.
  const lastRouteOriginRef = React.useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (!currentLocation || !trip) return;
    const status = String(trip.status || '').toLowerCase();
    const destination = status === 'accepted' ? pickupCoordinates :
      (status === 'in_progress' || status === 'in_transit' ? dropCoordinates : null);
    if (!destination) {
      if (status === 'reached_pickup' || status === 'reached_destination') {
        routeRequestKeyRef.current = null;
        lastRouteOriginRef.current = null;
        routeHook.clear();
      }
      return;
    }
    const key = `${status}:${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;
    const origin = lastRouteOriginRef.current;
    const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
      const R = 6371;
      const dLat = (b.lat - a.lat) * Math.PI / 180;
      const dLng = (b.lng - a.lng) * Math.PI / 180;
      const s =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    };
    const drifted = !origin || haversineKm(origin, currentLocation) > 0.25;
    if (routeRequestKeyRef.current !== key || drifted) {
      routeRequestKeyRef.current = key;
      lastRouteOriginRef.current = { lat: currentLocation.lat, lng: currentLocation.lng };
      routeHook.calculate(currentLocation, destination);
    }
  }, [trip?.status, !!currentLocation, currentLocation?.lat, currentLocation?.lng, pickupCoordinates?.lat, pickupCoordinates?.lng, dropCoordinates?.lat, dropCoordinates?.lng]);

  // Phase 8: Listen for trip:cancelled from captain socket to stop navigation immediately
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;

    const handler = (data: { tripId: string; reason?: string }) => {
      if (data.tripId === id) {
        if (data.reason === 'accepted_by_other') return;
        // Don't revive a completed trip — guard against stale events
        setTrip(prev => {
          if (!prev || ['completed', 'delivered', 'cancelled'].includes(prev.status)) return prev;
          return { ...prev, status: 'cancelled' };
        });
        Alert.alert('Trip Cancelled', data.reason === 'timeout' ? 'This trip timed out.' : 'This trip has been cancelled by the customer.');
      }
    };

    socket.on('trip:cancelled', handler);
    return () => { socket.off('trip:cancelled', handler); };
  }, [id]);

  const fetchTripDetails = async () => {
    try {
      setLoading(true);
      const response = await captainTripApi.getTripDetails(id!);
      if (response.data.success && response.data.trip) {
        setTrip(response.data.trip);
      } else {
        Alert.alert('Error', 'Failed to load trip details');
      }
    } catch (error) {
      // console.error('Error fetching trip details:', error);
      Alert.alert('Error', 'Failed to load trip details');
    } finally {
      setLoading(false);
    }
  };

  const locationSubRef = React.useRef<Location.LocationSubscription | null>(null);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      // Initial position immediately
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCurrentLocation({
        lat: location.coords.latitude,
        lng: location.coords.longitude,
        heading: location.coords.heading,
      });

      const s = getSocket();
      if (s) {
        emitLocationUpdate(s, {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
          heading: location.coords.heading,
          speed: location.coords.speed,
          timestamp: location.timestamp,
        });
      }

      // Continuous tracking for auto-arrival and map updates.
      // NOTE: no background task here — the home screen's captainTracker
      // already owns background location during active rides; a second
      // background pipeline caused duplicate foreground-service
      // notifications and double GPS consumers.
      if (locationSubRef.current) {
        locationSubRef.current.remove();
      }
      locationSubRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 5 },
        (loc) => {
          setCurrentLocation({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            heading: loc.coords.heading,
          });

          const liveSocket = getSocket();
          if (liveSocket) {
            emitLocationUpdate(liveSocket, {
              lat: loc.coords.latitude,
              lng: loc.coords.longitude,
              heading: loc.coords.heading,
              speed: loc.coords.speed,
              timestamp: loc.timestamp,
            });
          }
        }
      );
    } catch (error) {
      // console.error('Error getting location:', error);
    }
  };

  const checkAutoArrival = () => {
    if (!currentLocation || !trip) return;

    const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371; // Earth's radius in km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c * 1000; // Distance in meters
    };

    // Coordinates arrive in two shapes ({lat,lng} and {coords:{lat,lng}});
    // the memos above normalize both — raw `.coords.lat` access crashed on
    // flat-shape payloads.
    const pickup = pickupCoordinates;
    const drop = dropCoordinates;
    if (!pickup || !drop) return;

    const pickupDistance = calculateDistance(
      currentLocation.lat,
      currentLocation.lng,
      pickup.lat,
      pickup.lng
    );

    const dropDistance = calculateDistance(
      currentLocation.lat,
      currentLocation.lng,
      drop.lat,
      drop.lng
    );

    // Auto-trigger arrival if within 100 meters.
    // Statuses follow the authoritative backend state machine:
    // accepted (en route to pickup) → reached_pickup → in_progress/in_transit (en route to drop)
    if (trip.status === 'accepted' && pickupDistance < 100) {
      handleReachedPickup();
    } else if ((trip.status === 'in_progress' || trip.status === 'in_transit') && dropDistance < 100) {
      handleReachedDestination();
    }
  };

  const handleAcceptTrip = async () => {
    setActionLoading(true);
    try {
      const response = await captainTripApi.acceptTrip(id!, getTripTypeFromService(trip?.serviceType));
      setTrip(response.data.trip);
      
      const socket = getSocket();
      if (socket) {
        emitTripAccepted(socket, id!);
      }
      
      Alert.alert('Success', 'Trip accepted successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to accept trip');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReachedPickup = async () => {
    setActionLoading(true);
    try {
      await captainTripApi.reachedPickup(id!, getTripTypeFromService(trip?.serviceType));
      setTrip(prev => prev ? { ...prev, status: 'reached_pickup' } : null);
      Alert.alert('Success', 'Marked as reached pickup location');
    } catch (error: any) {
      Alert.alert('Error', 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReachedDestination = async () => {
    setActionLoading(true);
    try {
      await captainTripApi.reachedDestination(id!, getTripTypeFromService(trip?.serviceType));
      setTrip(prev => prev ? { ...prev, status: 'reached_destination' } : null);
      Alert.alert('Success', 'Marked as reached destination');
    } catch (error: any) {
      Alert.alert('Error', 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 4) {
      Alert.alert('Error', 'Please enter complete OTP');
      return;
    }

    setActionLoading(true);
    try {
      await captainTripApi.verifyOtp(id!, getTripTypeFromService(trip?.serviceType), { otp, phase: otpPhase });
      
      if (otpPhase === 'pickup') {
        setTrip(prev => prev ? { ...prev, status: 'in_progress' } : null);
      } else {
        setTrip(prev => prev ? { ...prev, status: 'completed' } : null);
        
        const socket = getSocket();
        if (socket) {
          emitTripCompleted(socket, id!);
        }
        
        Alert.alert('Success', 'Trip completed!', [
          { text: 'OK', onPress: () => router.back() }
        ]);
      }
      
      setShowOtpModal(false);
      setOtp('');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'OTP verification failed');
    } finally {
      setActionLoading(false);
    }
  };

  const openOtpModal = (phase: 'pickup' | 'drop') => {
    setOtpPhase(phase);
    setShowOtpModal(true);
  };

  const renderActionButtons = () => {
    if (!trip) return null;

    const status = trip.status ? trip.status.toLowerCase() : '';

    switch (status) {
      case 'pending':
        return (
          <View style={styles.actionContainer}>
            <Pressable
              style={[styles.actionButton, styles.acceptButton]}
              onPress={handleAcceptTrip}
              disabled={actionLoading}
            >
              <Text style={styles.actionButtonText}>
                {actionLoading ? 'Accepting...' : 'Accept Trip'}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.rejectButton]}
              onPress={() => router.back()}
            >
              <Text style={styles.rejectButtonText}>Reject</Text>
            </Pressable>
          </View>
        );

      case 'accepted':
        return (
          <View style={styles.actionContainer}>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={handleReachedPickup}
              disabled={actionLoading}
            >
              <Text style={styles.actionButtonText}>
                {actionLoading ? 'Updating...' : "I've Reached Pickup"}
              </Text>
            </Pressable>
          </View>
        );

      case 'reached_pickup':
        return (
          <View style={styles.actionContainer}>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => openOtpModal('pickup')}
            >
              <Text style={styles.actionButtonText}>Verify Pickup OTP</Text>
            </Pressable>
          </View>
        );

      case 'in_progress':
      case 'in_transit':
        return (
          <View style={styles.actionContainer}>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={handleReachedDestination}
              disabled={actionLoading}
            >
              <Text style={styles.actionButtonText}>
                {actionLoading ? 'Updating...' : "I've Reached Destination"}
              </Text>
            </Pressable>
          </View>
        );

      case 'reached_destination':
        return (
          <View style={styles.actionContainer}>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => openOtpModal('drop')}
            >
              <Text style={styles.actionButtonText}>Verify Drop-off OTP</Text>
            </Pressable>
          </View>
        );

      case 'completed':
      case 'delivered':
        return (
          <View style={styles.actionContainer}>
            <Text style={styles.completedText}>Trip Completed Successfully!</Text>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => router.back()}
            >
              <Text style={styles.actionButtonText}>Back to Dashboard</Text>
            </Pressable>
          </View>
        );

      case 'cancelled':
      case 'rejected':
        return (
          <View style={styles.actionContainer}>
            <Text style={[styles.completedText, { color: '#F44336' }]}>Trip Cancelled</Text>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => router.back()}
            >
              <Text style={styles.actionButtonText}>Back to Dashboard</Text>
            </Pressable>
          </View>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading trip details...</Text>
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Trip not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const openExternalMaps = () => {
    const status = String(trip?.status || '').toLowerCase();
    const destination = (status === 'accepted') ? pickupCoordinates : dropCoordinates;
    if (!destination) {
      Alert.alert('Notice', 'Destination coordinates not available.');
      return;
    }
    const startLat = currentLocation?.lat || pickupCoordinates?.lat;
    const startLng = currentLocation?.lng || pickupCoordinates?.lng;
    const googleMapsUrl = (startLat && startLng)
      ? `https://www.google.com/maps/dir/?api=1&origin=${startLat},${startLng}&destination=${destination.lat},${destination.lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving`;

    Linking.canOpenURL(googleMapsUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(googleMapsUrl);
        } else {
          Linking.openURL(`https://maps.google.com/?q=${destination.lat},${destination.lng}`);
        }
      })
      .catch(() => {
        Linking.openURL(`https://maps.google.com/?q=${destination.lat},${destination.lng}`);
      });
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← Back</Text>
          </Pressable>
          <View style={styles.headerTitleRow}>
            <View style={styles.headerTitleContent}>
              <Text style={styles.title}>Trip Details</Text>
              <Text style={styles.tripIdText}>Trip #{shortTripId(trip._id || id)}</Text>
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{trip.status.replace(/_/g, ' ').toUpperCase()}</Text>
            </View>
          </View>
        </View>

        <View style={styles.mapContainer}>
          <NavigationOverlay
            progress={navigation.progress}
            isOffRoute={navigation.isOffRoute}
            navigationState={navigation.navigationState}
            theme={isDark ? 'dark' : 'light'}
          />
          <Map
            pickup={pickupCoordinates}
            drop={dropCoordinates}
            currentLocation={navigation.matchedLocation
              ? { lat: navigation.matchedLocation.latitude, lng: navigation.matchedLocation.longitude, heading: navigation.matchedLocation.bearing }
              : currentLocation}
            recenterTrigger={recenterTrigger}
            style={styles.map}
            routeCoordinates={routeHook.geometry}
            navigationMode={navigation.navigationState === 'navigating'}
            isApproachingTurn={navigation.isApproachingTurn}
            congestionSegments={(routeHook.route as any)?.congestion ?? null}
            routeDistanceMeters={routeHook.distanceMeters}
            routeDurationSeconds={routeHook.durationSeconds}
            pickupLabel={trip.pickup?.address}
            dropLabel={trip.drop?.address}
          />
          <View style={styles.mapControls}>
            <Pressable
              style={[styles.mapControlButton, { backgroundColor: isDark ? '#1F2937' : '#FFFFFF' }]}
              onPress={openExternalMaps}
            >
              <Text style={{ fontSize: 18 }}>🗺️</Text>
            </Pressable>
            <Pressable
              style={[styles.mapControlButton, { backgroundColor: isDark ? '#1F2937' : '#FFFFFF' }]}
              onPress={() => setRecenterTrigger(prev => prev + 1)}
            >
              <Text style={{ fontSize: 18 }}>🎯</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.tripInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Service Type:</Text>
            <Text style={styles.infoValue}>{trip.serviceType.replace(/_/g, ' ').toUpperCase()}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Fare:</Text>
            <Text style={[styles.infoValue, styles.fareValue]}>{formatCurrency(trip.fare)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Pickup:</Text>
            <Text style={styles.infoValue}>{trip.pickup.address}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Drop:</Text>
            <Text style={styles.infoValue}>{trip.drop.address}</Text>
          </View>
        </View>
      </ScrollView>

      {renderActionButtons()}

      <Modal
        visible={showOtpModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowOtpModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Verify {otpPhase === 'pickup' ? 'Pickup' : 'Drop-off'} OTP
            </Text>
            <Text style={styles.modalSubtitle}>
              Enter the 6-digit OTP provided by the customer
            </Text>
            
            <OTPInput
              value={otp}
              onChangeText={setOtp}
              length={4}
            />

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowOtpModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.verifyButton]}
                onPress={handleVerifyOtp}
                disabled={actionLoading}
              >
                <Text style={styles.verifyButtonText}>
                  {actionLoading ? 'Verifying...' : 'Verify'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getStyles = (theme: 'light' | 'dark') => {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0F172A' : '#FFFFFF';
  const cardBg = isDark ? '#1E293B' : '#F5F5F5';
  const textPrimary = isDark ? '#F1F5F9' : '#000000';
  const textMuted = isDark ? '#94A3B8' : '#666666';
  const border = isDark ? '#334155' : '#E2E8F0';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: bg,
    },
    loadingContainer: {
      flex: 1,
      backgroundColor: bg,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      color: textPrimary,
      fontSize: 16,
    },
    errorContainer: {
      flex: 1,
      backgroundColor: bg,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    errorText: {
      color: textPrimary,
      fontSize: 18,
      marginBottom: 20,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingBottom: 16,
    },
    header: {
      paddingHorizontal: 20,
      paddingTop: 56,
      paddingBottom: 18,
      backgroundColor: bg,
      borderBottomWidth: 1,
      borderBottomColor: border,
    },
    backButton: {
      alignSelf: 'flex-start',
      marginBottom: 12,
    },
    backButtonText: {
      color: '#2563EB',
      fontSize: 16,
      fontWeight: '600',
    },
    title: {
      color: textPrimary,
      fontSize: 24,
      fontWeight: 'bold',
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerTitleContent: {
      flex: 1,
    },
    tripIdText: {
      color: textMuted,
      fontSize: 12,
      marginTop: 4,
    },
    statusBadge: {
      backgroundColor: isDark ? '#1E3A5F' : '#DBEAFE',
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
      maxWidth: '48%',
    },
    statusText: {
      color: '#2563EB',
      fontSize: 11,
      fontWeight: '700',
      textAlign: 'center',
    },
    mapContainer: {
      height: 230,
      marginHorizontal: 20,
      marginTop: 16,
      marginBottom: 4,
      borderRadius: 12,
      overflow: 'hidden',
    },
    map: {
      ...StyleSheet.absoluteFillObject,
    },
    mapControls: {
      position: 'absolute',
      bottom: 14,
      right: 14,
      flexDirection: 'column',
      gap: 8,
      zIndex: 100,
    },
    mapControlButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 5,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
    },
    tripInfo: {
      padding: 18,
      backgroundColor: cardBg,
      marginHorizontal: 20,
      marginTop: 16,
      borderRadius: 12,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 14,
    },
    infoLabel: {
      color: textMuted,
      fontSize: 14,
      width: 74,
      flexShrink: 0,
    },
    infoValue: {
      color: textPrimary,
      fontSize: 15,
      fontWeight: '600',
      flex: 1,
      flexShrink: 1,
      textAlign: 'right',
      lineHeight: 21,
    },
    fareValue: {
      color: '#2563EB',
      fontSize: 18,
    },
    actionContainer: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 24,
      backgroundColor: bg,
      borderTopWidth: 1,
      borderTopColor: border,
    },
    actionButton: {
      paddingVertical: 16,
      borderRadius: 8,
      alignItems: 'center',
      marginBottom: 0,
    },
    acceptButton: {
      backgroundColor: '#2563EB',
    },
    rejectButton: {
      backgroundColor: '#F44336',
    },
    primaryButton: {
      backgroundColor: '#2563EB',
    },
    actionButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: 'bold',
    },
    rejectButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: 'bold',
    },
    completedText: {
      color: '#2563EB',
      fontSize: 18,
      fontWeight: 'bold',
      textAlign: 'center',
      marginBottom: 16,
    },
    modalContainer: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 32,
    },
    modalContent: {
      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
      borderRadius: 16,
      padding: 22,
      width: '100%',
      maxWidth: 400,
      borderWidth: isDark ? 1 : 0,
      borderColor: border,
    },
    modalTitle: {
      color: textPrimary,
      fontSize: 20,
      fontWeight: 'bold',
      textAlign: 'center',
      marginBottom: 8,
    },
    modalSubtitle: {
      color: textMuted,
      fontSize: 14,
      textAlign: 'center',
      marginBottom: 24,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 20,
    },
    modalButton: {
      flex: 1,
      minHeight: 48,
      justifyContent: 'center',
      borderRadius: 10,
      alignItems: 'center',
    },
    cancelButton: {
      backgroundColor: isDark ? '#334155' : '#E2E8F0',
    },
    verifyButton: {
      backgroundColor: '#2563EB',
    },
    cancelButtonText: {
      color: textPrimary,
      fontSize: 16,
      fontWeight: '600',
    },
    verifyButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: 'bold',
    },
  });
};
