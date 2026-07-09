import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, StatusBar, TextInput, TouchableOpacity, ScrollView, RefreshControl, ImageBackground, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Radius } from '../../constants/colors';
import LoadingOverlay from '../../components/LoadingOverlay';
import ServiceFlowDrawer from '../../components/ServiceFlowDrawer';
import { Alert } from '../../utils/alert';
import { Ionicons } from '@expo/vector-icons';

export default function ExploreScreen() {
    const router = useRouter();

    const mapRef = useRef(null);
    const drawerRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [pickup, setPickup] = useState(null);
    const [delivery, setDelivery] = useState(null);
    const [pickupSearch, setPickupSearch] = useState('');
    const [deliverySearch, setDeliverySearch] = useState('');
    const [searchResults, setSearchResults] = useState({ pickup: [], delivery: [] });
    const [showResults, setShowResults] = useState({ pickup: false, delivery: false });
    const [refreshing, setRefreshing] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const searchTimeoutRef = useRef(null);

    const region = useMemo(() => ({ latitude: 28.6139, longitude: 77.2090, latitudeDelta: 0.08, longitudeDelta: 0.08 }), []);
    const mapTilerKey = process.env.EXPO_PUBLIC_MAPTILER_KEY;
    const tileUrl = mapTilerKey
        ? `https://api.maptiler.com/maps/streets/512/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const getCurrentLocation = async () => {
        try {
            if (!Location.requestForegroundPermissionsAsync) return;
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') return;
            const loc = await Location.getCurrentPositionAsync({});
            const { latitude, longitude } = loc.coords;
            const addr = await getAddressFromCoords(latitude, longitude);
            const point = { lat: latitude, lng: longitude, address: addr };
            setPickup(point);
            setPickupSearch(addr);
            setTimeout(() => mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 600), 300);
        } catch { }
    };

    useEffect(() => {
        getCurrentLocation();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await getCurrentLocation();
            // Clear delivery if it exists to allow fresh selection
            if (delivery) {
                setDelivery(null);
                setDeliverySearch('');
            }
        } finally {
            setRefreshing(false);
        }
    };

    const debounced = (fn, ref, delay = 500) => (arg1, arg2) => {
        if (ref.current) clearTimeout(ref.current);
        ref.current = setTimeout(() => fn(arg1, arg2), delay);
    };

    const runSearch = async (query, type) => {
        if (!query || query.length < 3) {
            setSearchResults((prev) => ({ ...prev, [type]: [] }));
            setShowResults((prev) => ({ ...prev, [type]: false }));
            return;
        }
        try {
            const results = await searchPlaces(query);
            setSearchResults((prev) => ({ ...prev, [type]: results }));
            setShowResults((prev) => ({ ...prev, [type]: results.length > 0 }));
        } catch {
            setSearchResults((prev) => ({ ...prev, [type]: [] }));
            setShowResults((prev) => ({ ...prev, [type]: false }));
        }
    };

    const handleSearchChange = (({ setPickupSearch, setDeliverySearch, searchTimeoutRef }) => {
        const debouncedRun = debounced((q, type) => runSearch(q, type), searchTimeoutRef, 500);
        return (text, type) => {
            if (type === 'pickup') setPickupSearch(text); else setDeliverySearch(text);
            debouncedRun(text, type);
        };
    })({ setPickupSearch, setDeliverySearch, searchTimeoutRef });

    const handleAddressSelect = ({ lat, lng, address }, type) => {
        const point = { lat, lng, address };
        if (type === 'pickup') {
            setPickup(point);
            setPickupSearch(address);
            setShowResults((s) => ({ ...s, pickup: false }));
        } else {
            setDelivery(point);
            setDeliverySearch(address);
            setShowResults((s) => ({ ...s, delivery: false }));
        }
        setTimeout(() => mapRef.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 600), 100);
    };

    const handleAddressSubmit = async (text, type) => {
        if (!text || text.length < 3) return;
        const results = await searchPlaces(text);
        if (!results.length) return;
        const top = results[0];
        handleAddressSelect(top, type);
    };

    const onMapPress = async (e) => {
        const { latitude, longitude } = e.nativeEvent.coordinate;
        const address = await getAddressFromCoords(latitude, longitude);
        const point = { lat: latitude, lng: longitude, address };
        if (!pickup) { setPickup(point); setPickupSearch(address); }
        else { setDelivery(point); setDeliverySearch(address); }
    };

    const openDrawerIfReady = () => {
        if (!pickup || !delivery) {
            Alert.alert('Select addresses', 'Please set both pickup and delivery');
            return;
        }
        setDrawerOpen(true);
        drawerRef.current?.open({ pickup, delivery });
    };

    const handleServiceCardClick = (serviceKey) => {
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
                <View style={styles.headerRight}>
                    <Ionicons name="notifications-outline" size={24} color="#1E293B" />
                    <View style={styles.badgeDot} />
                </View>
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.container}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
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
                    {/* <Text style={styles.heading}>Winkget Express</Text> */}
                    {/* <Text style={styles.subHeading}>Your trusted logistics partner</Text> */}

                    {/* <Text style={styles.label}>Where are you going?</Text> */}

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
                                    onFocus={() => setShowResults((s) => ({ ...s, pickup: true }))}
                                    onBlur={() => setTimeout(() => setShowResults((s) => ({ ...s, pickup: false })), 200)}
                                    placeholderTextColor="#16A34A"
                                    selectionColor="#BBF7D0"
                                    cursorColor="#16A34A"
                                    underlineColorAndroid="transparent"
                                />
                                {showResults.pickup && searchResults.pickup?.length > 0 ? (
                                    <View style={styles.suggestionDropdown}>
                                        {searchResults.pickup.map((r, i) => (
                                            <TouchableOpacity key={`p-${i}`} style={styles.searchResultItem} onPress={() => handleAddressSelect(r, 'pickup')}>
                                                <Text style={styles.searchResultText}>{r.address}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                ) : null}
                            </View>
                            <View style={styles.hr} />
                            <View style={{ position: 'relative' }}>
                                <TextInput
                                    style={styles.dropInput}
                                    placeholder="Drop location"
                                    value={deliverySearch}
                                    onChangeText={(t) => handleSearchChange(t, 'delivery')}
                                    onSubmitEditing={(e) => handleAddressSubmit(e.nativeEvent.text, 'delivery')}
                                    onFocus={() => setShowResults((s) => ({ ...s, delivery: true }))}
                                    onBlur={() => setTimeout(() => setShowResults((s) => ({ ...s, delivery: false })), 200)}
                                    placeholderTextColor="#F8713B"
                                    selectionColor="#BBF7D0"
                                    cursorColor="#16A34A"
                                    underlineColorAndroid="transparent"
                                />
                                {showResults.delivery && searchResults.delivery?.length > 0 ? (
                                    <View style={styles.suggestionDropdown}>
                                        {searchResults.delivery.map((r, i) => (
                                            <TouchableOpacity key={`d-${i}`} style={styles.searchResultItem} onPress={() => handleAddressSelect(r, 'delivery')}>
                                                <Text style={styles.searchResultText}>{r.address}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                ) : null}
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
                                style={styles.serviceCard}
                                onPress={() => handleServiceCardClick('local_parcel')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/localParcel.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Local Parcel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.serviceCard}
                                onPress={() => handleServiceCardClick('truck')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/truckBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Truck Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.serviceCard}
                                onPress={() => handleServiceCardClick('bike')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/bikeBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Bike Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.serviceCard}
                                onPress={() => handleServiceCardClick('cab')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/cabBooking.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>Cab Booking</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.serviceCard}
                                onPress={() => handleServiceCardClick('all_india_parcel')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.serviceIcon}>
                                    <Image source={require('../../assets/icons/allIndiaParcel.png')} style={{ width: 32, height: 32, resizeMode: 'contain' }} />
                                </View>
                                <Text style={styles.serviceName}>All India Parcel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.serviceCard}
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
                            <View style={styles.featureItem}>
                                <Ionicons name="shield-checkmark" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Secure & Insured</Text>
                            </View>
                            <View style={styles.featureItem}>
                                <Ionicons name="time" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>24/7 Support</Text>
                            </View>
                            <View style={styles.featureItem}>
                                <Ionicons name="star" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Rated 4.8+ Stars</Text>
                            </View>
                            <View style={styles.featureItem}>
                                <Ionicons name="flash" size={20} color={Colors.primary} />
                                <Text style={styles.featureText}>Fast Delivery</Text>
                            </View>
                        </View>
                    </View>
                </ScrollView>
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
    contentContainer: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xl, paddingTop: 32, paddingBottom: Spacing.xxl },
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
        width: '31%',
        aspectRatio: 1,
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
        width: '48%',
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
    headerWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, paddingTop: 6, paddingBottom: 4, height: 56, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2, marginBottom: 4, zIndex: 200 },
    headerLogo: { width: 34, height: 34, borderRadius: 8, resizeMode: 'cover', backgroundColor: '#fff' },
    headerTitle: { flex: 1, textAlign: 'center', fontWeight: '800', fontSize: 20, color: '#1A2332', fontFamily: 'Poppins' }, // Increased from 19 to 20
    headerRight: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    badgeDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#F8713B', position: 'absolute', top: 5, right: 4, borderColor: '#fff', borderWidth: 1.5 },
});

async function getAddressFromCoords(lat, lng) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'en', 'User-Agent': 'WinkgetExpress/1.0' } });
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            return `Location: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        }
        const data = await res.json();
        if (data.address) {
            const a = data.address; const parts = [];
            if (a.house_number) parts.push(a.house_number);
            if (a.road) parts.push(a.road);
            if (a.suburb) parts.push(a.suburb);
            if (a.city || a.town || a.village) parts.push(a.city || a.town || a.village);
            if (a.state) parts.push(a.state);
            if (a.postcode) parts.push(a.postcode);
            if (parts.length) return parts.join(', ');
        }
        return data.display_name || `Location: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    } catch {
        return `Location: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
}

async function searchPlaces(query) {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=15&addressdetails=1&countrycodes=in`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'en', 'User-Agent': 'WinkgetExpress/1.0' } });
    const contentType = res.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) return [];
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
        let displayAddress = item.display_name;
        if (item.address) {
            const a = item.address; const parts = [];
            if (a.house_number) parts.push(a.house_number);
            if (a.road) parts.push(a.road);
            if (a.suburb) parts.push(a.suburb);
            if (a.city || a.town || a.village) parts.push(a.city || a.town || a.village);
            if (a.state) parts.push(a.state);
            if (a.postcode) parts.push(a.postcode);
            if (parts.length) displayAddress = parts.join(', ');
        }
        return { lat: parseFloat(item.lat), lng: parseFloat(item.lon), address: displayAddress };
    });
}

