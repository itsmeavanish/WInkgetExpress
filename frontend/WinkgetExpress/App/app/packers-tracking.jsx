import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, ScrollView, RefreshControl, Animated, Linking, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getAlertRef } from '../context/AlertContext';
import { showToast } from '../utils/notification';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getPackersById, cancelPackers } from '../services/packersService';
import ChatDrawer from '../components/ChatDrawer';
import CancelTripModal from '../components/CancelTripModal';
import { Colors, Spacing, Radius } from '../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { getSocket, getSocketAsync } from '../services/socket';
import RouteMap from '../components/RouteMap';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { useCaptainTracking } from '../hooks/useCaptainTracking';

// Household items mapping for better display
const HOUSEHOLD_ITEMS_MAP = {
  'bed': 'Bed',
  'sofa': 'Sofa',
  'chair': 'Chair',
  'table': 'Table',
  'dining_set': 'Dining Set',
  'wardrobe': 'Wardrobe',
  'fridge': 'Refrigerator',
  'tv': 'TV',
  'washing_machine': 'Washing Machine',
  'ac': 'Air Conditioner',
  'microwave': 'Microwave',
  'cartons': 'Cartons',
  'packets': 'Packets',
  'pouches': 'Pouches',
  'bags': 'Bags',
  'boxes': 'Boxes',
};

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
    description: 'Captain has arrived — share your OTP to start the move'
  },
  in_transit: { 
    label: 'In Transit', 
    color: '#2A5EE4', 
    icon: '🚚',
    bgColor: '#E6F0FF',
    description: 'Your items are on the way'
  },
  reached_destination: {
    label: 'At Destination',
    color: '#8B5CF6',
    icon: '🏁',
    bgColor: '#F3E8FF',
    description: 'Captain arrived at delivery point'
  },
  delivered: {
    label: 'Delivered',
    color: '#34C759',
    icon: '📦',
    bgColor: '#E6F7E6',
    description: 'Successfully delivered'
  },
  cancelled: {
    label: 'Cancelled',
    color: '#FF3B30',
    icon: '❌',
    bgColor: '#FFE6E6',
    description: 'Booking was cancelled'
  }
};

export default function PackersTrackingScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];

  const isActiveRide = booking && ['accepted', 'reached_pickup', 'in_transit', 'reached_destination'].includes(booking.status);
  const { captainLocation } = useCaptainTracking(id, isActiveRide);

  // Marks that at least one fetch completed, so background polls (10s
  // interval) don't unmount the whole screen into the full-screen loader.
  const loadedOnceRef = useRef(false);

  const fetchData = async () => {
    try {
      if (!loadedOnceRef.current) setLoading(true);
      const data = await getPackersById(id);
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
      
      setBooking((prev) => {
        if (prev && prev.status !== normalized.status) {
          let title = 'Booking Status Update';
          let message = `Your packers booking status is: ${normalized.status}.`;
          
          if (normalized.status === 'accepted') {
            title = 'Booking Confirmed';
            message = 'A captain has accepted your booking. Your OTP is ready.';
          } else if (normalized.status === 'reached_pickup') {
            title = 'Captain Arrived';
            message = 'Captain has arrived! Share your OTP to start the move.';
          } else if (normalized.status === 'in_transit') {
            title = 'Trip Started';
            message = 'Your packers move is in transit.';
          } else if (normalized.status === 'completed') {
            title = 'Delivery Completed';
            message = 'Packers & movers order completed successfully.';
          } else if (normalized.status === 'cancelled') {
            title = 'Booking Cancelled';
            message = 'This booking request has been cancelled.';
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
      // console.error('Error fetching booking:', e);
    } finally {
      loadedOnceRef.current = true;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    fetchData();

    // Set up polling fallback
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
            setBooking(prev => ({ ...(prev || {}), ...payload.ride }));
          }
          fetchData();
        }
      };
      updateHandler = (payload) => {
        if (payload?.ride?._id === id) {
          if (payload.ride) {
            setBooking(prev => ({ ...(prev || {}), ...payload.ride }));
          }
          fetchData();
        }
      };
      cancelledHandler = (payload) => {
        if (payload?.rideId === id) {
          setBooking(prev => prev ? { ...prev, status: 'cancelled' } : prev);
          showToast.status('Booking Cancelled', 'This booking has been cancelled.');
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
  }, [id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // Cancel at any active stage — the reason is required and persisted.
  const handleCancelSubmit = async (reason) => {
    try {
      setCancelling(true);
      await cancelPackers(booking._id, reason);
      getAlertRef().hideAlert?.();
      showToast.warning('Cancelled', 'Your booking has been cancelled.');
      router.replace('/');
    } catch (e) {
      showToast.error('Failed', e?.message || 'Could not cancel the booking.');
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

  const getTotalItems = () => {
    return Object.values(booking?.selectedItems || {}).reduce((sum, qty) => sum + Number(qty || 0), 0);
  };

  if (!id) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Missing Booking ID</Text>
          <Text style={styles.errorText}>Unable to load tracking information</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnTxt}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading tracking details...</Text>
        </View>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.errorCard}>
          <Ionicons name="search" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Booking Not Found</Text>
          <Text style={styles.errorText}>The requested booking could not be found</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnTxt}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const statusConfig = getStatusConfig(booking.status);
  const totalItems = getTotalItems();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/') }>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Packers & Movers</Text>
          <Text style={styles.headerSubtitle}>Booking #{booking._id?.slice(-6)}</Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="home" size={24} color={Colors.primary} />
        </View>
      </View>

      <ResponsiveScreen>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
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
              <Text style={styles.statusDate}>Created: {formatDate(booking.createdAt)}</Text>
            </View>
          </View>

          {/* OTP Verification Card - shown to user when booking is accepted/reached_pickup.
              Kept directly under the status card so the code is visible without
              scrolling on phones AND tablets. */}
          {(booking.status === 'accepted' || booking.status === 'reached_pickup') && booking.otp?.code && (
            <View style={styles.otpDisplayCard}>
              <View style={styles.otpDisplayHeader}>
                <View style={styles.otpDisplayIconContainer}>
                  <Ionicons name="shield-checkmark" size={24} color="#fff" />
                </View>
                <View style={styles.otpDisplayHeaderText}>
                  <Text style={styles.otpDisplayTitle}>Pickup Verification Code</Text>
                  <Text style={styles.otpDisplaySubtitle}>
                    {booking.status === 'reached_pickup'
                      ? 'Share this code with your captain to start the move'
                      : 'Share this code when captain arrives for pickup'}
                  </Text>
                </View>
              </View>
              <View style={styles.otpDisplayCodeContainer}>
                {String(booking.otp.code).split('').map((digit, index) => (
                  <View key={index} style={styles.otpDisplayDigitBox}>
                    <Text style={styles.otpDisplayDigit} adjustsFontSizeToFit minimumFontScale={0.6}>{digit}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.otpDisplayFooter}>
                <Ionicons name="information-circle-outline" size={14} color={Colors.mutedText} />
                <Text style={styles.otpDisplayFooterText}>
                  Do not share this code until captain arrives at pickup
                </Text>
              </View>
            </View>
          )}

          {/* Captain Details */}
          {['accepted', 'reached_pickup', 'in_transit', 'reached_destination'].includes(booking.status) && booking.captainRef && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="person-circle" size={20} color={Colors.primary} />
                <Text style={styles.cardTitle}>Captain Details</Text>
              </View>
              <View style={styles.captainContainer}>
                <View style={styles.captainRow}>
                  {booking.captainRef.driverVehiclePhotoUrl ? (
                    <Image 
                      source={{ uri: booking.captainRef.driverVehiclePhotoUrl }} 
                      style={styles.captainAvatarImage}
                    />
                  ) : (
                    <View style={styles.captainAvatar}>
                      <Ionicons name="person" size={22} color="#fff" />
                    </View>
                  )}
                  <View style={styles.captainInfo}>
                    <Text style={styles.captainName}>
                      {booking.captainRef.fullName || booking.captainRef.name || 'Assigned Captain'}
                    </Text>
                    {Boolean(booking.captainRef.vehicleNumber) && (
                      <View style={styles.captainInfoRow}>
                        <Ionicons name="car-outline" size={14} color={Colors.mutedText} />
                        <Text style={styles.captainMeta}>
                          {booking.captainRef.vehicleNumber}
                        </Text>
                      </View>
                    )}
                    {Boolean(booking.captainRef.phone) && (
                      <View style={styles.captainInfoRow}>
                        <Ionicons name="call-outline" size={14} color={Colors.mutedText} />
                        <Text style={styles.captainMeta}>
                          {booking.captainRef.phone}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {booking.status !== 'pending' && (
                      <TouchableOpacity
                        style={[styles.callBtn, { backgroundColor: Colors.primary }]}
                        onPress={() => setIsChatOpen(true)}
                      >
                        <Ionicons name="chatbubble-ellipses" size={18} color="#fff" />
                      </TouchableOpacity>
                    )}
                    {Boolean(booking.captainRef.phone) && (
                      <TouchableOpacity
                        style={styles.callBtn}
                        onPress={() => Linking.openURL(`tel:${booking.captainRef.phone}`)}
                      >
                        <Ionicons name="call" size={18} color="#fff" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <Text style={styles.captainSubtext}>
                  Captain has accepted your booking
                </Text>
              </View>
            </View>
          )}

          {/* Route Map */}
          {['accepted', 'reached_pickup', 'in_transit', 'reached_destination'].includes(booking.status) && booking.pickup && booking.delivery && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="map" size={20} color={Colors.primary} />
                <Text style={styles.cardTitle}>Route Map</Text>
              </View>
              <RouteMap
                pickup={{ lat: booking.pickup.lat, lng: booking.pickup.lng }}
                drop={{ lat: booking.delivery.lat, lng: booking.delivery.lng }}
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
                  <Text style={styles.routeAddress}>{booking.pickup?.address}</Text>
                </View>
              </View>
              <View style={styles.routePoint}>
                <View style={[styles.routeDot, { backgroundColor: '#FF3B30' }]} />
                <View style={styles.routeInfo}>
                  <Text style={styles.routeLabel}>Delivery</Text>
                  <Text style={styles.routeAddress}>{booking.delivery?.address}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Receiver Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="person" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Receiver Information</Text>
            </View>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Name</Text>
                <Text style={styles.infoValue}>{booking.receiverName}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{booking.receiverContact}</Text>
              </View>
              {Boolean(booking.receiverAddress) && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Address</Text>
                  <Text style={styles.infoValue}>{booking.receiverAddress}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Items Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="cube" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Items to Move ({totalItems})</Text>
            </View>
            <View style={styles.itemsContainer}>
              {Object.entries(booking.selectedItems || {}).map(([itemId, qty]) => {
                const itemDisplayName = HOUSEHOLD_ITEMS_MAP[itemId] || itemId.charAt(0).toUpperCase() + itemId.slice(1).replace(/_/g, ' ');
                return (
                  <View key={itemId} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{itemDisplayName}</Text>
                      <Text style={styles.itemQuantity}>×{qty}</Text>
                    </View>
                    <View style={styles.itemBadge}>
                      <Text style={styles.itemBadgeText}>{qty}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            {totalItems === 0 && (
              <Text style={styles.emptyItemsText}>No items selected</Text>
            )}
          </View>

          {/* Fare Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="cash" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Fare Details</Text>
            </View>
            <View style={styles.fareContainer}>
              <View style={styles.fareRow}>
                <Text style={styles.fareLabel}>Total Items</Text>
                <Text style={styles.fareValue}>{totalItems}</Text>
              </View>
              <View style={styles.fareRow}>
                <Text style={styles.fareLabel}>Distance</Text>
                <Text style={styles.fareValue}>{booking.distanceKm?.toFixed(1) || 'N/A'} km</Text>
              </View>
              <View style={styles.fareDivider} />
              <View style={styles.fareRow}>
                <Text style={styles.fareTotalLabel}>Total Fare</Text>
                <Text style={styles.fareTotalValue}>₹{booking.fareEstimate?.toFixed(2) || booking.fareEstimate}</Text>
              </View>
            </View>
          </View>

          {/* Additional Notes */}
          {Boolean(booking.additionalNotes) && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="document-text" size={20} color={Colors.primary} />
                <Text style={styles.cardTitle}>Additional Notes</Text>
              </View>
              <Text style={styles.notesText}>{booking.additionalNotes}</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            {['pending', 'accepted', 'reached_pickup', 'in_transit', 'reached_destination'].includes(booking.status) && (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#FF3B30' }]}
                onPress={() => setCancelOpen(true)}
              >
                <Text style={styles.primaryBtnTxt}>Cancel Booking</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => Linking.openURL('tel:9876543210')}
            >
              <Ionicons name="call" size={16} color="#fff" />
              <Text style={styles.primaryBtnTxt}>Contact Support</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
      </ResponsiveScreen>
      <ChatDrawer
        visible={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        tripId={String(id || booking?._id || '')}
        name={booking.captainRef?.fullName || booking.captainRef?.name || 'Captain'}
        phone={booking.captainRef?.phone}
      />
      <CancelTripModal
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onSubmit={handleCancelSubmit}
        status={booking.status}
        serviceName="booking"
        loading={cancelling}
      />
    </SafeAreaView>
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
  // Items
  itemsContainer: {
    gap: Spacing.sm
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: '#f8f9fa',
    borderRadius: Radius.md
  },
  itemInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center'
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    textTransform: 'capitalize'
  },
  itemQuantity: {
    fontSize: 12,
    color: Colors.mutedText,
    marginLeft: Spacing.sm
  },
  itemBadge: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4
  },
  itemBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700'
  },
  emptyItemsText: {
    fontSize: 14,
    color: Colors.mutedText,
    textAlign: 'center',
    paddingVertical: Spacing.md,
    fontStyle: 'italic'
  },
  // Fare
  fareContainer: {
    gap: Spacing.sm
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm
  },
  fareLabel: {
    fontSize: 14,
    color: Colors.mutedText,
    fontWeight: '600'
  },
  fareValue: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '600'
  },
  fareDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm
  },
  fareTotalLabel: {
    fontSize: 16,
    color: Colors.text,
    fontWeight: '700'
  },
  fareTotalValue: {
    fontSize: 18,
    color: Colors.primary,
    fontWeight: '800'
  },
  // Notes
  notesText: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
    backgroundColor: '#f8f9fa',
    padding: Spacing.md,
    borderRadius: Radius.md
  },
  // Actions
  actionContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg
  },
  primaryBtn: {
    flex: 1,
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


