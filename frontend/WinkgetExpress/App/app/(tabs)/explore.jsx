import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet, StatusBar, TextInput, TouchableOpacity, ScrollView, RefreshControl, ImageBackground, Image, KeyboardAvoidingView, Platform, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Spacing, Radius } from '../../constants/colors';
import LoadingOverlay from '../../components/LoadingOverlay';
import ServiceFlowDrawer from '../../components/ServiceFlowDrawer';
import PlaceSuggestions from '../../components/PlaceSuggestions';
import { Alert } from '../../utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listTransportByUser } from '../../services/transportService';
import { getParcelHistory } from '../../services/parcelService';
import { getPackersHistory } from '../../services/packersService';
import { usePlacesSearch } from '../../hooks/usePlacesSearch';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useResponsive } from '../../hooks/useResponsive';
import ResponsiveScreen from '../../components/ResponsiveScreen';
import { normalizedPlaceToLegacyPoint } from '../../utils/location';

const ACTIVE_STATUSES = ['pending', 'accepted', 'reached_pickup', 'in_transit', 'in_progress'];

export default function ExploreScreen() {
    const router = useRouter();
    const { user } = useAuth?.() || {};

    const drawerRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [pickup, setPickup] = useState(null);
    const [delivery, setDelivery] = useState(null);
    const [pickupSearch, setPickupSearch] = useState('');
    const [deliverySearch, setDeliverySearch] = useState('');
    const [activeField, setActiveField] = useState(null); // 'pickup' | 'delivery' | null
    const [refreshing, setRefreshing] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [activeTrip, setActiveTrip] = useState(null);
    const activeTripPulse = useRef(new Animated.Value(1)).current;

    // Location + place search (Google Places via services/places.js, with
    // MapTiler/Nominatim fallback). See MAPS_IMPLEMENTATION_STATE.md §Phase 1.
    const currentLocation = useCurrentLocation();
    const currentBias = currentLocation.place
        ? { latitude: currentLocation.place.latitude, longitude: currentLocation.place.longitude }
        : null;
    const pickupSearchApi = usePlacesSearch({ bias: currentBias });
    const dropSearchApi = usePlacesSearch({ bias: currentBias });

    // Responsive sizing — the services/features grids used percentage widths
    // ('31%' / '48%') that ballooned into ~250dp tiles on tablets. Compute the
    // tile sizes from the actual content column so they cap out on wide
    // screens and stay pixel-identical on phones.
    const { windowWidth, contentMaxWidth } = useResponsive();
    const gridColumnWidth = Math.min(
        windowWidth - Spacing.md * 2, // contentContainer horizontal padding
        contentMaxWidth != null ? contentMaxWidth : windowWidth
    );
    const sectionInnerWidth = gridColumnWidth - Spacing.md * 2; // servicesSection padding
    const gridGap = Spacing.sm;
    const serviceCardSize = Math.floor((sectionInnerWidth - gridGap * 2) / 3); // 3 per row
    const featureItemWidth = Math.floor((sectionInnerWidth - gridGap) / 2); // 2 per row

    const checkActiveTrip = useCallback(async () => {
        const userId = user?.id || user?._id;
        if (!userId) return;
        try {
            const results = await Promise.allSettled([
                listTransportByUser(userId),
                getParcelHistory('parcel'),
                getPackersHistory(),
            ]);

            let found = null;

            // Check transports
            if (results[0].status === 'fulfilled') {
                const transports = results[0].value?.transports || [];
                const active = transports.find(t => ACTIVE_STATUSES.includes(t.status));
                if (active) found = { ...active, tripType: 'transport' };
            }

            // Check parcels
            if (!found && results[1].status === 'fulfilled') {
                const parcels = results[1].value?.parcels || [];
                const active = parcels.find(p => ACTIVE_STATUSES.includes(p.status));
                if (active) found = { ...active, tripType: 'parcel' };
            }

            // Check packers
            if (!found && results[2].status === 'fulfilled') {
                const packers = results[2].value?.bookings || results[2].value?.packers || [];
                const active = packers.find(p => ACTIVE_STATUSES.includes(p.status));
                if (active) found = { ...active, tripType: 'packers' };
            }

            setActiveTrip(prev => {
                if (!prev && !found) return prev;
                if (prev && found && (prev._id || prev.id) === (found._id || found.id) && prev.status === found.status) {
                    return prev;
                }
                return found;
            });
        } catch {
            // Silently fail — don't block the home screen
        }
    }, [user]);

    useEffect(() => {
        checkActiveTrip();
    }, [checkActiveTrip]);

    // Pulse animation for active trip card
    useEffect(() => {
        if (!activeTrip) return;
        const pulse = Animated.loop(
            Animated.sequence([
                Animated.timing(activeTripPulse, { toValue: 1.02, duration: 1000, useNativeDriver: true }),
                Animated.timing(activeTripPulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
            ])
        );
        pulse.start();
        return () => pulse.stop();
    }, [activeTrip]);

    const navigateToActiveTrip = () => {
        if (!activeTrip) return;
        const id = activeTrip._id || activeTrip.id;
        if (activeTrip.tripType === 'transport') {
            router.push({ pathname: '/transport-tracking', params: { id } });
        } else if (activeTrip.tripType === 'parcel') {
            router.push({ pathname: '/parcel-tracking', params: { id } });
        } else {
            router.push({ pathname: '/packers-tracking', params: { id } });
        }
    };

    const getCurrentLocation = async () => {
        try {
            const np = await currentLocation.resolve();
            if (!np) return;
            const point = normalizedPlaceToLegacyPoint(np);
            setPickup(point);
            setPickupSearch(point.address);
        } catch { }
    };

    useEffect(() => {
        getCurrentLocation();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await Promise.all([
                getCurrentLocation(),
                checkActiveTrip(),
            ]);
            if (delivery) {
                setDelivery(null);
                setDeliverySearch('');
            }
        } finally {
            setRefreshing(false);
        }
    };

    const handleSearchChange = (text, type) => {
        if (type === 'pickup') {
            setPickupSearch(text);
            pickupSearchApi.search(text);
        } else {
            setDeliverySearch(text);
            dropSearchApi.search(text);
        }
    };

    const handleAddressSelect = async (preview, type) => {
        const api = type === 'pickup' ? pickupSearchApi : dropSearchApi;
        try {
            const np = await api.selectPlace(preview);
            if (!np) return; // stale / superseded by a newer selection
            const point = normalizedPlaceToLegacyPoint(np);
            if (type === 'pickup') {
                setPickup(point);
                setPickupSearch(point.address);
            } else {
                setDelivery(point);
                setDeliverySearch(point.address);
            }
            setActiveField(null);
        } catch {
            // Provider/timeout error: hook already exposes status==='error'.
        }
    };

    const handleAddressSubmit = async (text, type) => {
        if (!text || text.trim().length < 3) return;
        const api = type === 'pickup' ? pickupSearchApi : dropSearchApi;
        const candidates =
            api.results && api.results.length > 0 ? api.results : await api.searchImmediate(text);
        if (candidates && candidates.length > 0) {
            handleAddressSelect(candidates[0], type);
        }
    };

    const handleRetrySearch = (type) => {
        const text = type === 'pickup' ? pickupSearch : deliverySearch;
        (type === 'pickup' ? pickupSearchApi : dropSearchApi).searchImmediate(text);
    };

    const openDrawerIfReady = () => {
        if (activeTrip) {
            Alert.alert('Active Trip', 'You already have an active trip. Please complete or cancel it before booking a new one.');
            return;
        }
        if (!pickup || !delivery) {
            Alert.alert('Select addresses', 'Please set both pickup and delivery');
            return;
        }
        setDrawerOpen(true);
        drawerRef.current?.open({ pickup, delivery });
    };

    const handleServiceCardClick = (serviceKey) => {
        if (activeTrip) {
            Alert.alert('Active Trip', 'You already have an active trip. Please complete or cancel it before booking a new one.');
            return;
        }
        // Check both state and search text to ensure addresses are actually filled
        // This prevents opening drawer with stale data when input fields are cleared
        if (!pickup || !delivery || !pickupSearch?.trim() || !deliverySearch?.trim()) {
            Alert.alert('Select addresses', 'Please set both pickup and delivery addresses first');
            return;
        }
        setDrawerOpen(true);
        drawerRef.current?.open({ pickup, delivery }, serviceKey);
    };

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: '#fff' }]} edges={['top']}>
            <StatusBar barStyle="dark-content" />
            <View style={styles.headerWrap}>
                <Image source={require('../../assets/images/winkget_express_banner.jpg')} style={styles.headerLogo} />
                <Text style={styles.headerTitle}>Winkget express</Text>
                <TouchableOpacity
                    style={styles.headerRight}
                    onPress={() => Alert.alert('Notifications', 'You have no new notifications.')}
                    accessibilityRole="button"
                    accessibilityLabel="Notifications"
                >
                    <Ionicons name="notifications-outline" size={24} color="#1E293B" />
                    <View style={styles.badgeDot} />
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.container}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <ResponsiveScreen style={styles.container}>
                <ScrollView
                    style={styles.container}
                    contentContainerStyle={styles.contentContainer}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            tintColor={Colors.primary}
                            colors={[Colors.primary]}
                        />
                    }
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Active Trip Banner */}
                    {activeTrip && (
                        <Animated.View style={[styles.activeTripBanner, { transform: [{ scale: activeTripPulse }] }]}>
                            <TouchableOpacity style={styles.activeTripContent} onPress={navigateToActiveTrip} activeOpacity={0.85}>
                                <View style={styles.activeTripLeft}>
                                    <View style={styles.activeTripIconBox}>
                                        <Ionicons
                                            name={activeTrip.tripType === 'transport' ? 'car' : activeTrip.tripType === 'parcel' ? 'cube' : 'home'}
                                            size={20}
                                            color="#fff"
                                        />
                                    </View>
                                    <View style={styles.activeTripInfo}>
                                        <Text style={styles.activeTripTitle}>
                                            {activeTrip.status === 'in_progress' || activeTrip.status === 'in_transit'
                                                ? 'Trip in Progress'
                                                : activeTrip.status === 'reached_pickup'
                                                    ? 'Captain has Arrived'
                                                    : activeTrip.status === 'accepted'
                                                        ? 'Captain is on the way'
                                                        : 'Finding Captain...'}
                                        </Text>
                                        <Text style={styles.activeTripSubtitle} numberOfLines={1}>
                                            {activeTrip.destination?.address || activeTrip.delivery?.address || 'Tap to view details'}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.activeTripArrow}>
                                    <Ionicons name="chevron-forward" size={20} color="#fff" />
                                </View>
                            </TouchableOpacity>
                            <View style={styles.activeTripProgressBar}>
                                <View style={[styles.activeTripProgress, {
                                    width: activeTrip.status === 'pending' ? '15%'
                                        : activeTrip.status === 'accepted' ? '35%'
                                        : activeTrip.status === 'reached_pickup' ? '55%'
                                        : '80%'
                                }]} />
                            </View>
                        </Animated.View>
                    )}

                    {/* Address Fields Combined in One Card */}
                    <View style={styles.vertAddressCard}>
                        <View style={{ alignItems: 'center', marginRight: 18 }}>
                            <View style={styles.circlePick} />
                            <View style={styles.vertDash} />
                            <View style={styles.circleDrop} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <View style={{ position: 'relative' }}>
                                <TextInput
                                    style={styles.pickInput}
                                    placeholder="Pickup location"
                                    value={pickupSearch}
                                    onChangeText={(t) => handleSearchChange(t, 'pickup')}
                                    onSubmitEditing={(e) => handleAddressSubmit(e.nativeEvent.text, 'pickup')}
                                    onFocus={() => setActiveField('pickup')}
                                    onBlur={() => setTimeout(() => setActiveField((f) => (f === 'pickup' ? null : f)), 200)}
                                    placeholderTextColor="#16A34A"
                                    selectionColor="#BBF7D0"
                                    cursorColor="#16A34A"
                                    underlineColorAndroid="transparent"
                                />
                                {activeField === 'pickup' && (
                                    <PlaceSuggestions
                                        results={pickupSearchApi.results}
                                        status={pickupSearchApi.status}
                                        error={pickupSearchApi.error}
                                        onSelect={(np) => handleAddressSelect(np, 'pickup')}
                                        onRetry={() => handleRetrySearch('pickup')}
                                        containerStyle={styles.suggestionDropdown}
                                    />
                                )}
                            </View>
                            <View style={styles.hr} />
                            <View style={{ position: 'relative' }}>
                                <TextInput
                                    style={styles.dropInput}
                                    placeholder="Drop location"
                                    value={deliverySearch}
                                    onChangeText={(t) => handleSearchChange(t, 'delivery')}
                                    onSubmitEditing={(e) => handleAddressSubmit(e.nativeEvent.text, 'delivery')}
                                    onFocus={() => setActiveField('delivery')}
                                    onBlur={() => setTimeout(() => setActiveField((f) => (f === 'delivery' ? null : f)), 200)}
                                    placeholderTextColor="#F8713B"
                                    selectionColor="#BBF7D0"
                                    cursorColor="#16A34A"
                                    underlineColorAndroid="transparent"
                                />
                                {activeField === 'delivery' && (
                                    <PlaceSuggestions
                                        results={dropSearchApi.results}
                                        status={dropSearchApi.status}
                                        error={dropSearchApi.error}
                                        onSelect={(np) => handleAddressSelect(np, 'delivery')}
                                        onRetry={() => handleRetrySearch('delivery')}
                                        containerStyle={styles.suggestionDropdown}
                                    />
                                )}
                            </View>
                        </View>
                    </View>

                    {/* winkget_express_banner */}
                    <View style={styles.bannerWrap}>
                        <Image
                            source={require('../../assets/images/winkget_express_banner.jpg')}
                            style={[styles.banner, { height: 170 }]}
                            resizeMode="cover"
                        />
                    </View>


                    {/* Service Offerings Section */}
                    <View style={styles.servicesSection}>
                        <Text style={styles.servicesTitle}>Our Services</Text>
                        <View style={styles.servicesGrid}>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('local_parcel')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/localParcel.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Local Parcel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('truck')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/truckBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Truck Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('bike')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/bikeBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Bike Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('cab')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/cabBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Cab Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('all_india_parcel')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/allIndiaParcel.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>All India Parcel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.serviceCard, { width: serviceCardSize, height: serviceCardSize }]}
                                onPress={() => handleServiceCardClick('packers')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/packersAndMovers.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Packers & Movers</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Features Section */}
                    <View style={styles.featuresSection}>
                        <Text style={styles.featuresTitle}>Why Choose Winkget Express?</Text>
                        <View style={styles.featuresList}>
                            <View style={[styles.featureItem, { width: featureItemWidth }]}>
                                <Ionicons name="shield-checkmark" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Secure & Insured</Text>
                            </View>
                            <View style={[styles.featureItem, { width: featureItemWidth }]}>
                                <Ionicons name="time" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>24/7 Support</Text>
                            </View>
                            <View style={[styles.featureItem, { width: featureItemWidth }]}>
                                <Ionicons name="star" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Rated 4.8+ Stars</Text>
                            </View>
                            <View style={[styles.featureItem, { width: featureItemWidth }]}>
                                <Ionicons name="flash" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Fast Delivery</Text>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </ResponsiveScreen>
            </KeyboardAvoidingView>

            <ServiceFlowDrawer
                ref={drawerRef}
                pickup={pickup}
                delivery={delivery}
                onAddressEdit={(type, newAddress) => {
                    if (type === 'pickup') {
                        setPickup(newAddress);
                        setPickupSearch(newAddress.address);
                    } else {
                        setDelivery(newAddress);
                        setDeliverySearch(newAddress.address);
                    }
                }}
                onSuccess={(res) => {
                    try {
                        setDrawerOpen(false);
                        if (res?.type === 'parcel' && res?.id) router.push({ pathname: '/parcel-tracking', params: { id: res.id } });
                        if (res?.type === 'transport' && res?.id) router.push({ pathname: '/transport-tracking', params: { id: res.id } });
                    } catch { }
                }}
                onClose={() => setDrawerOpen(false)}
            />
            <LoadingOverlay visible={loading} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    // backgroundImage: { flex: 1 },
    safe: { flex: 1, backgroundColor: '#fff' },
    container: { flex: 1 },
    contentContainer: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, paddingTop: 12, paddingBottom: Spacing.xl },
    heading: {
        fontSize: 28,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: 8,
        textAlign: 'center',
        fontFamily: 'Poppins',
    },
    subHeading: {
        color: Colors.mutedText,
        marginBottom: Spacing.md,
        textAlign: 'center',
        fontSize: 16,
        fontFamily: 'Poppins',
    },
    label: {
        fontWeight: '700',
        color: Colors.text,
        marginBottom: 6,
        marginTop: Spacing.md,
        fontFamily: 'Poppins'
    },
    labelTight: {
        marginTop: 4,
        marginBottom: 4
    },
    input: {
        backgroundColor: '#F3F4F6',  // Slightly grey
        borderWidth: 0,              // Remove border
        borderColor: 'transparent',
        borderRadius: 14, // Increased from 12 to 14
        paddingHorizontal: 14,
        paddingVertical: 7, // reduced for slim look
        minHeight: 30, // thinner
        fontSize: 16, // Increased from 15 to 16
        color: Colors.text,
        textAlignVertical: 'center',
        shadowColor: 'transparent', // remove box shadow
        fontFamily: 'Poppins'
    },
    searchContainer: {
        position: 'relative',
        marginBottom: Spacing.sm
    },
    searchContainerTight: {
        marginBottom: 4
    },
    searchResults: {
        position: 'absolute',
        top: 56,
        left: 0,
        right: 0,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        zIndex: 10
    },
    searchResultItem: {
        padding: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    searchResultText: {
        color: Colors.text
    },
    cta: {
        backgroundColor: Colors.primary,
        padding: Spacing.lg,
        borderRadius: Radius.lg,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        marginTop: Spacing.xl,
        marginBottom: Spacing.xl
    },
    ctaTxt: {
        color: '#fff',
        fontWeight: '700',
        fontFamily: 'Poppins'
    },
    // Service Offerings Styles
    servicesSection: {
        marginBottom: Spacing.xl,
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderRadius: Radius.lg,
        padding: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3
    },
    servicesTitle: {
        fontSize: 22, // Increased from 20 to 22
        fontWeight: '800',
        color: Colors.text,
        marginBottom: Spacing.md,
        textAlign: 'center'
    },
    servicesGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: Spacing.sm
    },
    serviceCard: {
        // Width/height are computed from the content column at render time
        // (see serviceCardSize in the component) so tiles cap out on tablets.
        backgroundColor: '#FAFAFA',
        borderRadius: Radius.lg,
        padding: Spacing.sm,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.5,
        borderColor: '#E2E8F0',
        marginBottom: Spacing.sm,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    serviceIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#DCFCE7',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.xs
    },
    serviceName: {
        fontSize: 12, // Increased from 11 to 12
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
        lineHeight: 15 // Increased from 14 to 15
    },
    // Features Section Styles
    featuresSection: {
        marginBottom: Spacing.xl,
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderRadius: Radius.lg,
        padding: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3
    },
    featuresTitle: {
        fontSize: 20, // Increased from 18 to 20
        fontWeight: '800',
        color: Colors.text,
        marginBottom: Spacing.md,
        textAlign: 'center'
    },
    featuresList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: Spacing.sm
    },
    featureItem: {
        // Width is computed from the content column at render time (see
        // featureItemWidth in the component) so items cap out on tablets.
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F5F5F7', // grey for feature cards
        padding: Spacing.sm,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        marginBottom: Spacing.sm
    },
    featureText: {
        fontSize: 13, // Increased from 12 to 13
        fontWeight: '600',
        color: Colors.text,
        marginLeft: Spacing.sm,
        flex: 1
    },
    bannerWrap: {
        width: '100%',
        marginTop: Spacing.sm,
        marginBottom: Spacing.md
    },
    banner: {
        width: '100%',
        height: 110,
        alignSelf: 'stretch',
        borderRadius: Radius.md,
        overflow: 'hidden',
        position: 'relative',
        zIndex: -1
    },
    addressCard: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 15, paddingHorizontal: 16, marginBottom: Spacing.md, shadowColor: '#111', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2, minHeight: 48, borderWidth: 1, borderColor: '#F1F5F9'
    },
    addressIcon: { marginRight: 10 },
    addressInput: { flex: 1, fontSize: 15, color: Colors.text, paddingVertical: 10, backgroundColor: 'transparent', borderWidth: 0, fontFamily: 'Poppins' },
    ctaNew: { backgroundColor: Colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 22, alignSelf: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 2, marginTop: Spacing.md, marginBottom: Spacing.lg },
    vertAddressCard: { flexDirection: 'row', backgroundColor: '#F7F9FB', borderRadius: 10, padding: 6, marginBottom: Spacing.md, alignItems: 'flex-start', borderColor: '#E0E7EF', borderWidth: 1, shadowColor: '#111', shadowOpacity: 0.03, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1, minHeight: 70, marginTop: 2 },
    circlePick: {
        width: 16, height: 16, borderRadius: 8, backgroundColor: '#16A34A', borderWidth: 2, borderColor: '#fff', marginBottom: 1, marginTop: 2
    },
    circleDrop: {
        width: 16, height: 16, borderRadius: 8, backgroundColor: '#F8713B', borderWidth: 2, borderColor: '#fff', marginTop: 1, marginBottom: 2
    },
    vertDash: { width: 1, flex: 1, borderRightWidth: 1, borderRightColor: '#CBD5E1', borderStyle: 'dashed', marginVertical: 1, minHeight: 7, alignSelf: 'center' },
    currAddrLabel: { fontSize: 20, fontWeight: '600', color: '#222B3A', marginBottom: 6, fontFamily: 'Poppins' },
    dropInput: { fontSize: 16, fontWeight: '500', color: '#64748B', marginTop: 5, fontFamily: 'Poppins', backgroundColor: 'transparent', paddingLeft: 0, borderWidth: 0, paddingVertical: 2, marginBottom: 0 }, // Increased from 15 to 16
    hr: { height: 1, backgroundColor: '#E5EAF0', marginVertical: 2, width: '98%' },
    pickInput: { fontSize: 16, fontWeight: '600', color: '#222B3A', fontFamily: 'Poppins', backgroundColor: 'transparent', paddingLeft: 0, borderWidth: 0, paddingVertical: 2, marginBottom: 1 }, // Increased from 15 to 16
    suggestionDropdown: { position: 'absolute', left: 0, right: 0, top: 38, backgroundColor: '#fff', borderRadius: Radius.md, borderColor: Colors.border, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.13, shadowRadius: 16, zIndex: 999, elevation: 32, maxHeight: 140 },
    headerWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, paddingTop: 2, paddingBottom: 2, height: 48, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2, marginBottom: 0, zIndex: 200 },
    headerLogo: { width: 34, height: 34, borderRadius: 8, resizeMode: 'cover', backgroundColor: '#fff' },
    headerTitle: { flex: 1, textAlign: 'center', fontWeight: '800', fontSize: 20, color: '#1A2332', fontFamily: 'Poppins' }, // Increased from 19 to 20
    headerRight: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    badgeDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#F8713B', position: 'absolute', top: 5, right: 4, borderColor: '#fff', borderWidth: 1.5 },
    // Active Trip Banner
    activeTripBanner: {
        marginBottom: Spacing.md,
        borderRadius: 16,
        backgroundColor: '#1A73E8',
        shadowColor: '#1A73E8',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 6,
        overflow: 'hidden',
    },
    activeTripContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    activeTripLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    activeTripIconBox: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    activeTripInfo: {
        flex: 1,
    },
    activeTripTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 2,
    },
    activeTripSubtitle: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.8)',
    },
    activeTripArrow: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    activeTripProgressBar: {
        height: 3,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    activeTripProgress: {
        height: 3,
        backgroundColor: '#4ADE80',
        borderRadius: 2,
    },
});

