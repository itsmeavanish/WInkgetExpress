import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, ScrollView, RefreshControl, Animated, Linking, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from '../utils/alert';
import { getAlertRef } from '../context/AlertContext';
import { showToast } from '../utils/notification';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Radius } from '../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { listTransportByUser, getTransportById, cancelTransport } from '../services/transportService';
import { getCaptainById } from '../services/parcelService';
import { useAuth } from '../context/AuthContext';
import { getSocket, getSocketAsync } from '../services/socket';
import RouteMap from '../components/RouteMap';
import ChatDrawer from '../components/ChatDrawer';
import CancelTripModal from '../components/CancelTripModal';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { useCaptainTracking } from '../hooks/useCaptainTracking';

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    color: '#FFA500',
    icon: '⏳',
    bgColor: '#FFF4E6',
    description: 'Waiting for captain assignment'
  },
  accepted: {
    label: 'Accepted',
    color: '#007AFF',
    icon: '✅',
    bgColor: '#E6F3FF',
    description: 'Captain assigned and ready'
  },
  reached_pickup: {
    label: 'Arrived',
    color: '#6366F1',
    icon: '📍',
    bgColor: '#EEF2FF',
    description: 'Captain has arrived — share your OTP to start the ride'
  },
  in_transit: {
    label: 'In Transit',
    color: '#2A5EE4',
    icon: '🚚',
    bgColor: '#E6F0FF',
    description: 'Your ride is in transit'
  },
  in_progress: {
    label: 'In Progress',
    color: '#2A5EE4',
    icon: '🚗',
    bgColor: '#E6F0FF',
    description: 'Your ride is underway'
  },
  delivered: {
    label: 'Delivered',
    color: '#34C759',
    icon: '📦',
    bgColor: '#E6F7E6',
    description: 'Ride delivered successfully'
  },
  completed: {
    label: 'Completed',
    color: '#34C759',
    icon: '🏁',
    bgColor: '#E6F7E6',
    description: 'Ride completed successfully'
  },
  cancelled: {
    label: 'Cancelled',
    color: '#FF3B30',
    icon: '❌',
    bgColor: '#FFE6E6',
    description: 'Ride was cancelled'
  }
};

export default function TransportTrackingScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth?.() || {};
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [otp, setOtp] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];
  const insets = useSafeAreaInsets();

  const isActiveRide = trip && ['accepted', 'reached_pickup', 'picked_up', 'in_progress', 'in_transit'].includes(trip.status);
  const { captainLocation } = useCaptainTracking(id, isActiveRide);

  const fetchData = async () => {
    try {
      setLoading(true);
      let found = null;
      try {
        found = await getTransportById(id);
      } catch {
        const uid = user?.id || user?._id;
        if (!uid) throw new Error('User not found');
        const data = await listTransportByUser(uid);
        found = (data.transports || []).find(t => t._id === id);
      }
      if (!found) throw new Error('Not found');

      const normalized = { ...found };

      // Preserve exact status from database - only normalize if missing
      // Valid statuses: 'pending', 'accepted', 'in_transit', 'in_progress', 'delivered', 'completed', 'cancelled'
      if (!normalized.status || normalized.status.trim() === '') {
        // Only fallback to boolean field if status is completely missing
        if (normalized.rideAccepted) {
          normalized.status = 'accepted';
        } else {
          normalized.status = 'pending';
        }
      } else {
        // Preserve exact status from database (trim whitespace but keep value)
        normalized.status = normalized.status.trim();
      }

      // Hydrate captain details if only an id is present
      if (normalized.captainRef && typeof normalized.captainRef === "string") {
        try {
          const cap = await getCaptainById(normalized.captainRef);
          normalized.captainRef = cap?.agent || cap?.captain || cap?.data || cap || { _id: normalized.captainRef };
        } catch (e) {
          // ignore hydrate failure, keep id
        }
      }

      setTrip((prev) => {
        if (prev && prev.status !== normalized.status) {
          let title = 'Ride Status Update';
          let message = `Your ride status is: ${normalized.status}.`;

          if (normalized.status === 'accepted') {
            title = 'Driver Assigned';
            message = 'A captain is on the way to pick you up. Your OTP is ready.';
          } else if (normalized.status === 'reached_pickup') {
            title = 'Driver Arrived';
            message = 'Captain has arrived! Share your OTP to start the ride.';
          } else if (normalized.status === 'in_transit' || normalized.status === 'in_progress') {
            title = 'Trip Started';
            message = 'Your ride is underway. Have a safe journey!';
          } else if (normalized.status === 'completed' || normalized.status === 'delivered') {
            title = 'Trip Completed';
            message = 'Your ride has finished successfully.';
          } else if (normalized.status === 'cancelled') {
            title = 'Trip Cancelled';
            message = 'This ride request has been cancelled.';
          }

          showToast.status(title, message);
        }
        return normalized;
      });
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    } catch (e) {
      // console.error('Error fetching transport details:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    fetchData();

    // Set up polling for real-time updates
    const interval = setInterval(() => {
      fetchData();
    }, 10000);

    // Set up socket listeners
    let cleanup = false;
    let activeSocket = null;
    let acceptedHandler;
    let updateHandler;
    let cancelledHandler;
    let reconnectHandler;

    getSocketAsync().then((socket) => {
      if (cleanup || !socket) return;
      activeSocket = socket;

      acceptedHandler = (payload) => {
        if (payload?.ride?._id === id) {
          if (payload.ride) {
            setTrip(prev => ({ ...(prev || {}), ...payload.ride }));
          }
          fetchData();
        }
      };
      updateHandler = (payload) => {
        if (payload?.ride?._id === id) {
          if (payload.ride) {
            setTrip(prev => ({ ...(prev || {}), ...payload.ride }));
          }
          fetchData();
        }
      };
      cancelledHandler = (payload) => {
        if (payload?.rideId === id) {
          setTrip(prev => prev ? { ...prev, status: 'cancelled' } : prev);
          showToast.status('Trip Cancelled', 'This ride has been cancelled.');
        }
      };
      reconnectHandler = () => {
        socket.emit('user:subscribe-ride', { rideId: id });
      };

      socket.emit('user:subscribe-ride', { rideId: id });
      socket.on('ride-accepted', acceptedHandler);
      socket.on('ride-updated', updateHandler);
      socket.on('ride-cancelled', cancelledHandler);
      socket.on('connect', reconnectHandler);
    });

    return () => {
      cleanup = true;
      clearInterval(interval);
      if (activeSocket) {
        if (acceptedHandler) activeSocket.off('ride-accepted', acceptedHandler);
        if (updateHandler) activeSocket.off('ride-updated', updateHandler);
        if (cancelledHandler) activeSocket.off('ride-cancelled', cancelledHandler);
        if (reconnectHandler) activeSocket.off('connect', reconnectHandler);
      }
    };
  }, [id, user?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // Cancel at any active stage — the reason is required and persisted.
  const handleCancelSubmit = async (reason) => {
    try {
      setCancelling(true);
      await cancelTransport(trip._id, reason);
      getAlertRef().hideAlert?.();
      showToast.warning('Cancelled', 'Your ride has been cancelled.');
      router.replace('/');
    } catch (e) {
      showToast.error('Failed', e?.message || 'Could not cancel the ride.');
    } finally {
      setCancelling(false);
      setCancelOpen(false);
    }
  };

  const getStatusConfig = (status) => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!id) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Missing Trip ID</Text>
          <Text style={styles.errorText}>Unable to load tracking information</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnTxt}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading && !trip) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading tracking details...</Text>
        </View>
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.errorCard}>
          <Ionicons name="search" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Trip Not Found</Text>
          <Text style={styles.errorText}>The requested trip could not be found</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnTxt}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const statusConfig = getStatusConfig(trip.status);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
      {/* Header */}
      <View style={[styles.header, { zIndex: 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Transport Ride</Text>
          <Text style={styles.headerSubtitle}>Trip #{trip._id?.slice(-6)}</Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="car" size={24} color={Colors.primary} />
        </View>
      </View>

      <ResponsiveScreen style={{ flex: 1, backgroundColor: '#fff' }}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 20 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          {/* Status Card */}
          <View style={[styles.statusCard, { backgroundColor: statusConfig.bgColor }]}>
            <View style={styles.statusHeader}>
              <View style={styles.statusIconContainer}>
                <Text style={styles.statusEmoji}>{statusConfig.icon}</Text>
              </View>
              <View style={styles.statusInfo}>
                <Text style={[styles.statusLabel, { color: statusConfig.color }]}>
                  {statusConfig.label}
                </Text>
                <Text style={styles.statusDescription}>{statusConfig.description}</Text>
              </View>
            </View>
            <View style={styles.statusFooter}>
              <Text style={styles.statusDate}>Created: {formatDate(trip.createdAt)}</Text>
            </View>
          </View>

          {/* OTP Verification — kept directly under the status card so it is
              visible without scrolling on every screen size (phones AND
              tablets, where the wide layout used to bury it mid-page). */}
          {(trip.status === 'accepted' || trip.status === 'reached_pickup') && trip.otp?.code && (
            <View style={styles.otpDisplayCard}>
              <View style={styles.otpDisplayHeader}>
                <View style={styles.otpDisplayIconContainer}>
                  <Ionicons name="shield-checkmark" size={24} color="#fff" />
                </View>
                <View style={styles.otpDisplayHeaderText}>
                  <Text style={styles.otpDisplayTitle}>Ride Verification Code</Text>
                  <Text style={styles.otpDisplaySubtitle}>
                    {trip.status === 'reached_pickup'
                      ? 'Captain has arrived — share this code to start the ride'
                      : 'Share this code with your captain when they arrive'}
                  </Text>
                </View>
              </View>
              <View style={styles.otpDisplayCodeContainer}>
                {String(trip.otp.code).split('').map((digit, index) => (
                  <View key={index} style={styles.otpDisplayDigitBox}>
                    <Text style={styles.otpDisplayDigit} adjustsFontSizeToFit minimumFontScale={0.6}>{digit}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.otpDisplayFooter}>
                <Ionicons name="information-circle-outline" size={14} color={Colors.mutedText} />
                <Text style={styles.otpDisplayFooterText}>
                  Do not share this code until the captain arrives at pickup
                </Text>
              </View>
            </View>
          )}

          {/* Captain Details (if accepted) - Moved to top */}
          {(trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'in_transit' || trip.status === 'delivered' || trip.status === 'completed') && trip.captainRef && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="person-circle" size={20} color={Colors.primary} />
                <Text style={styles.cardTitle}>Captain Details</Text>
              </View>
              <View style={styles.captainContainer}>
                <View style={styles.captainRow}>
                  {trip.captainRef.driverVehiclePhotoUrl ? (
                    <Image
                      source={{ uri: trip.captainRef.driverVehiclePhotoUrl }}
                      style={styles.captainAvatarImage}
                    />
                  ) : (
                    <View style={styles.captainAvatar}>
                      <Ionicons name="person" size={22} color="#fff" />
                    </View>
                  )}
                  <View style={styles.captainInfo}>
                    <Text style={styles.captainName}>
                      {trip.captainRef.fullName || trip.captainRef.name || 'Assigned Captain'}
                    </Text>
                    {Boolean(trip.captainRef.vehicleNumber) && (
                      <View style={styles.captainInfoRow}>
                        <Ionicons name="car-outline" size={14} color={Colors.mutedText} />
                        <Text style={styles.captainMeta}>
                          {trip.captainRef.vehicleNumber}
                        </Text>
                      </View>
                    )}
                    {Boolean(trip.captainRef.phone) && (
                      <View style={styles.captainInfoRow}>
                        <Ionicons name="call-outline" size={14} color={Colors.mutedText} />
                        <Text style={styles.captainMeta}>
                          {trip.captainRef.phone}
                        </Text>
                      </View>
                    )}
                  </View>
                  {Boolean(trip.captainRef.phone) && (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.callBtn, { backgroundColor: Colors.primary }]}
                        onPress={() => setIsChatOpen(true)}
                      >
                        <Ionicons name="chatbubbles" size={18} color="#fff" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.callBtn}
                        onPress={() => Linking.openURL(`tel:${trip.captainRef.phone}`)}
                      >
                        <Ionicons name="call" size={18} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                <Text style={styles.captainSubtext}>
                  Your captain will contact you soon
                </Text>
              </View>
            </View>
          )}

          {/* Route Map (if accepted) */}
          {(trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'in_transit' || trip.status === 'delivered' || trip.status === 'completed') && trip.pickup && trip.destination && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="map" size={20} color={Colors.primary} />
                <Text style={styles.cardTitle}>Route Map</Text>
              </View>
              <RouteMap
                pickup={{ lat: trip.pickup.lat, lng: trip.pickup.lng }}
                drop={{ lat: trip.destination.lat || trip.destination.coords?.lat, lng: trip.destination.lng || trip.destination.coords?.lng }}
                captainLocation={captainLocation}
                style={styles.mapImage}
              />
            </View>
          )}

          {/* Route Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="location" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Route Details</Text>
            </View>
            <View style={styles.routeContainer}>
              <View style={styles.routePoint}>
                <View style={[styles.routeDot, { backgroundColor: '#34C759' }]} />
                <View style={styles.routeInfo}>
                  <Text style={styles.routeLabel}>Pickup</Text>
                  <Text style={styles.routeAddress}>{trip.pickup?.address}</Text>
                </View>
              </View>
              <View style={styles.routePoint}>
                <View style={[styles.routeDot, { backgroundColor: '#FF3B30' }]} />
                <View style={styles.routeInfo}>
                  <Text style={styles.routeLabel}>Destination</Text>
                  <Text style={styles.routeAddress}>{trip.destination?.address}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Ride Details Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="car" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Ride Details</Text>
            </View>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Vehicle Type</Text>
                <Text style={styles.infoValue}>{trip.vehicleType === 'bike' ? 'Bike' : trip.vehicleType === 'cab' ? 'Cab' : 'Truck'}</Text>
              </View>
              {Boolean(trip.vehicleSubType) && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Vehicle Sub Type</Text>
                  <Text style={styles.infoValue}>{trip.vehicleSubType}</Text>
                </View>
              )}
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Distance</Text>
                <Text style={styles.infoValue}>{trip.distanceKm || 0} km</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Fare</Text>
                <Text style={styles.infoValue}>₹{typeof trip.fareEstimate === 'number' ? trip.fareEstimate.toFixed(2) : trip.fareEstimate}</Text>
              </View>
              {Boolean(trip.paymentStatus) && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Payment Status</Text>
                  <Text style={styles.infoValue}>{trip.paymentStatus}</Text>
                </View>
              )}
            </View>
          </View>


          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            {['pending', 'accepted', 'reached_pickup', 'picked_up', 'in_progress', 'in_transit', 'reached_destination'].includes(trip.status) && (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#FF3B30' }]}
                onPress={() => setCancelOpen(true)}
              >
                <Text style={styles.primaryBtnTxt}>Cancel Ride</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchData()} disabled={refreshing}>
              <Ionicons name="refresh" size={16} color={Colors.text} />
              <Text style={styles.refreshBtnTxt}>{refreshing ? "Refreshing..." : "Refresh"}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
        </ScrollView>
      </ResponsiveScreen>
      <ChatDrawer
        visible={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        tripId={id}
        name={trip.captainRef?.fullName || trip.captainRef?.name || "Captain"}
        phone={trip.captainRef?.phone}
      />
      <CancelTripModal
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onSubmit={handleCancelSubmit}
        status={trip.status}
        serviceName="ride"
        loading={cancelling}
      />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  backButton: {
    padding: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.background
  },
  headerContent: {
    flex: 1,
    alignItems: 'center'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.mutedText,
    marginTop: 2
  },
  headerIcon: {
    padding: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: '#f8f9ff'
  },
  scrollContent: {
    paddingBottom: Spacing.xl
  },
  content: {
    padding: Spacing.lg
  },
  // Status Card
  statusCard: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md
  },
  statusIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  statusEmoji: {
    fontSize: 28
  },
  statusInfo: {
    flex: 1
  },
  statusLabel: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4
  },
  statusDescription: {
    fontSize: 14,
    color: Colors.mutedText,
    lineHeight: 20
  },
  statusFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
    paddingTop: Spacing.md
  },
  statusDate: {
    fontSize: 12,
    color: Colors.mutedText,
    fontWeight: '600'
  },
  // Cards
  card: {
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginLeft: Spacing.sm
  },
  // Route
  routeContainer: {
    paddingLeft: Spacing.md
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md
  },
  routeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
    marginRight: Spacing.md
  },
  routeInfo: {
    flex: 1
  },
  routeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  routeAddress: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '600',
    marginTop: 2,
    lineHeight: 18
  },
  // Info Grid
  infoGrid: {
    gap: Spacing.md
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flex: 1
  },
  infoValue: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '600',
    flex: 2,
    textAlign: 'right',
    lineHeight: 20
  },
  // Captain
  captainContainer: {
    gap: Spacing.sm
  },
  captainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md
  },
  captainAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  captainAvatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  captainInfo: {
    flex: 1
  },
  captainInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4
  },
  captainName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4
  },
  captainMeta: {
    fontSize: 12,
    color: Colors.mutedText
  },
  captainSubtext: {
    fontSize: 12,
    color: Colors.mutedText,
    fontStyle: 'italic',
    marginTop: Spacing.sm
  },
  callBtn: {
    backgroundColor: '#34C759',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2
  },
  // Buttons
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm
  },
  secondaryBtnTxt: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 16
  },
  refreshBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm
  },
  refreshBtnTxt: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 16
  },
  actionContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg
  },
  // Loading & Error States
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background
  },
  loadingCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3
  },
  loadingText: {
    marginTop: Spacing.md,
    color: Colors.mutedText,
    fontSize: 16,
    fontWeight: '600'
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    padding: Spacing.lg
  },
  errorCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm
  },
  errorText: {
    fontSize: 14,
    color: Colors.mutedText,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 20
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  primaryBtnTxt: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16
  },
  // Map Image
  mapImage: {
    width: '100%',
    height: 200,
    borderRadius: Radius.md,
    marginTop: Spacing.sm
  },
  // OTP Display Card
  otpDisplayCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4
  },
  otpDisplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg
  },
  otpDisplayIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md
  },
  otpDisplayHeaderText: {
    flex: 1
  },
  otpDisplayTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 2
  },
  otpDisplaySubtitle: {
    fontSize: 12,
    color: Colors.mutedText,
    lineHeight: 16
  },
  otpDisplayCodeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: Spacing.lg
  },
  otpDisplayDigitBox: {
    width: 56,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: '#F0F7FF',
    borderWidth: 1.5,
    borderColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center'
  },
  otpDisplayDigit: {
    fontSize: 28,
    fontWeight: '900',
    color: '#007AFF',
    letterSpacing: 2
  },
  otpDisplayFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#E8F0FE'
  },
  otpDisplayFooterText: {
    fontSize: 11,
    color: Colors.mutedText,
    flex: 1
  }
});


