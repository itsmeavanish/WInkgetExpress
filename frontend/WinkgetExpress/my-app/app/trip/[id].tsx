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
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Map from '../../components/Map';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { captainTripApi } from '../../lib/api';
import { emitTripAccepted, emitTripCompleted, getSocket, emitLocationUpdate } from '../../lib/socket';
import OTPInput from '../../components/OTPInput';
import { useAppTheme } from '../../context/ThemeContext';
import { useNavigation } from '../../hooks/useNavigation';
import NavigationOverlay from '../../components/NavigationOverlay';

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

const BACKGROUND_LOCATION_TASK = 'background-location-task';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    // console.error('Background location error:', error);
    return;
  }
  if (data) {
    const { locations } = data as any;
    if (locations && locations.length > 0) {
      const loc = locations[0];
      const socket = getSocket();
      if (socket) {
        emitLocationUpdate(socket, { lat: loc.coords.latitude, lng: loc.coords.longitude, heading: loc.coords.heading });
      }
    }
  }
});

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
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);

  // Phase 7: native turn-by-turn navigation
  const navigation = useNavigation({
    tripStatus: trip?.status ?? null,
    pickup: trip?.pickup?.coords ?? null,
    drop: trip?.drop?.coords ?? null,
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
      Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).then(started => {
        if (started) {
          Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(e => {
            // ignore
          });
        }
      });
    };
  }, [id]);

  useEffect(() => {
    if (currentLocation && trip) {
      checkAutoArrival();
    }
  }, [currentLocation, trip]);

  // Phase 8: Listen for trip:cancelled from captain socket to stop navigation immediately
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;

    const handler = (data: { tripId: string; reason?: string }) => {
      if (data.tripId === id) {
        // Don't revive a completed trip — guard against stale events
        setTrip(prev => {
          if (!prev || ['completed', 'delivered', 'cancelled'].includes(prev.status)) return prev;
          return { ...prev, status: 'cancelled' };
        });
        Alert.alert('Trip Cancelled', 'This trip has been cancelled by the customer.');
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

      const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();

      // Initial position immediately
      const location = await Location.getCurrentPositionAsync({});
      setCurrentLocation({
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      });

      // Background location tracking
      if (bgStatus === 'granted') {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.High,
          timeInterval: 3000,
          distanceInterval: 5,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: "Winkget Captain",
            notificationBody: "Tracking your trip in the background",
            notificationColor: "#FFC107",
          }
        });
      }

      // Continuous tracking for auto-arrival and map updates
      if (locationSubRef.current) {
        locationSubRef.current.remove();
      }
      locationSubRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 5 },
        (loc) => {
          setCurrentLocation({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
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

    const pickupDistance = calculateDistance(
      currentLocation.lat,
      currentLocation.lng,
      trip.pickup.coords.lat,
      trip.pickup.coords.lng
    );

    const dropDistance = calculateDistance(
      currentLocation.lat,
      currentLocation.lng,
      trip.drop.coords.lat,
      trip.drop.coords.lng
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
    if (otp.length !== 6) {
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

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← Back</Text>
          </Pressable>
          <Text style={styles.title}>Trip Details</Text>
          <Text style={styles.statusText}>Status: {trip.status.toUpperCase()}</Text>
        </View>

        <View style={styles.mapContainer}>
          <NavigationOverlay
            progress={navigation.progress}
            isOffRoute={navigation.isOffRoute}
            navigationState={navigation.navigationState}
            theme={isDark ? 'dark' : 'light'}
          />
          <Map
            pickup={trip.pickup.coords}
            drop={trip.drop.coords}
            currentLocation={navigation.matchedLocation
              ? { lat: navigation.matchedLocation.latitude, lng: navigation.matchedLocation.longitude, heading: navigation.matchedLocation.bearing }
              : currentLocation}
            recenterTrigger={recenterTrigger}
            style={styles.map}
          />
          <Pressable
            style={[styles.recenterButton, { backgroundColor: isDark ? '#1F2937' : '#FFFFFF' }]}
            onPress={() => setRecenterTrigger(prev => prev + 1)}
          >
            <Text style={{ fontSize: 20 }}>🎯</Text>
          </Pressable>
        </View>

        <View style={styles.tripInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Service Type:</Text>
            <Text style={styles.infoValue}>{trip.serviceType.replace(/_/g, ' ').toUpperCase()}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Fare:</Text>
            <Text style={styles.infoValue}>₹{trip.fare}</Text>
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
              length={6}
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
    header: {
      padding: 20,
      paddingTop: 60,
      backgroundColor: bg,
      borderBottomWidth: 1,
      borderBottomColor: border,
    },
    backButton: {
      marginBottom: 16,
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
      marginBottom: 8,
    },
    statusText: {
      color: '#2563EB',
      fontSize: 16,
      fontWeight: '600',
    },
    mapContainer: {
      height: 250,
      margin: 20,
      borderRadius: 8,
      overflow: 'hidden',
    },
    map: {
      flex: 1,
    },
    recenterButton: {
      position: 'absolute',
      bottom: 20,
      right: 20,
      width: 48,
      height: 48,
      borderRadius: 24,
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 5,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
      zIndex: 100,
    },
    tripInfo: {
      padding: 20,
      backgroundColor: cardBg,
      margin: 20,
      borderRadius: 8,
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    infoLabel: {
      color: textMuted,
      fontSize: 16,
    },
    infoValue: {
      color: textPrimary,
      fontSize: 16,
      fontWeight: '600',
    },
    actionContainer: {
      padding: 20,
      backgroundColor: bg,
    },
    actionButton: {
      paddingVertical: 16,
      borderRadius: 8,
      alignItems: 'center',
      marginBottom: 12,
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
    },
    modalContent: {
      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
      borderRadius: 16,
      padding: 24,
      width: '90%',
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
      marginTop: 24,
    },
    modalButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 6,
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
