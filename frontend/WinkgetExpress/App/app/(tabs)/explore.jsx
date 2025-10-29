import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TextInput, TouchableOpacity, Alert, ScrollView, RefreshControl, ImageBackground, Image } from 'react-native';
import MapView, { Marker, Polyline, UrlTile } from 'react-native-maps';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Radius } from '../../constants/colors';
import LoadingOverlay from '../../components/LoadingOverlay';
import ServiceFlowDrawer from '../../components/ServiceFlowDrawer';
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
        } catch {}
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

	return (
        <ImageBackground 
            source={require('../../assets/images/homebg.png')} 
            style={styles.backgroundImage}
            resizeMode="cover"
        >
            <SafeAreaView style={styles.safe}>
                <StatusBar barStyle="dark-content" />
                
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
                <Text style={styles.heading}>Winkget Express</Text>
                <Text style={styles.subHeading}>Your trusted logistics partner</Text>

                <Text style={styles.label}>Where are you going?</Text>

                <Text style={styles.label}>Pickup</Text>
                <View style={[styles.searchContainer, styles.searchContainerTight]}>
                    <TextInput style={[styles.input, { flex: 1 }]} placeholder="Search pickup address" value={pickupSearch}
                        onChangeText={(t) => handleSearchChange(t, 'pickup')}
                        onSubmitEditing={(e) => handleAddressSubmit(e.nativeEvent.text, 'pickup')}
                        onFocus={() => setShowResults((s) => ({ ...s, pickup: true }))}
                        onBlur={() => setTimeout(() => setShowResults((s) => ({ ...s, pickup: false })), 200)}
                        placeholderTextColor="#94A3B8"
                    />
                    {showResults.pickup && searchResults.pickup?.length > 0 ? (
                        <View style={styles.searchResults}>
                            {searchResults.pickup.map((r, i) => (
                                <TouchableOpacity key={`p-${i}`} style={styles.searchResultItem} onPress={() => handleAddressSelect(r, 'pickup')}>
                                    <Text style={styles.searchResultText}>{r.address}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    ) : null}
                </View>

                <Text style={[styles.label, styles.labelTight]}>Delivery / Destination</Text>
                <View style={styles.searchContainer}>
                    <TextInput style={[styles.input, { flex: 1 }]} placeholder="Search delivery address" value={deliverySearch}
                        onChangeText={(t) => handleSearchChange(t, 'delivery')}
                        onSubmitEditing={(e) => handleAddressSubmit(e.nativeEvent.text, 'delivery')}
                        onFocus={() => setShowResults((s) => ({ ...s, delivery: true }))}
                        onBlur={() => setTimeout(() => setShowResults((s) => ({ ...s, delivery: false })), 200)}
                        placeholderTextColor="#94A3B8"
                    />
                    {showResults.delivery && searchResults.delivery?.length > 0 ? (
                        <View style={styles.searchResults}>
                            {searchResults.delivery.map((r, i) => (
                                <TouchableOpacity key={`d-${i}`} style={styles.searchResultItem} onPress={() => handleAddressSelect(r, 'delivery')}>
                                    <Text style={styles.searchResultText}>{r.address}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    ) : null}
                </View>

                {/* Winkget Express Banner */}
                <View style={styles.bannerWrap}>
                    <Image
                        source={require('../../assets/images/winkget express banner.jpg')}
                        style={styles.banner}
                        resizeMode="cover"
                    />
                </View>

                <TouchableOpacity style={styles.cta} onPress={openDrawerIfReady} activeOpacity={0.9}>
                    <Ionicons name="arrow-forward-circle" size={18} color="#fff" />
                    <Text style={[styles.ctaTxt, { marginLeft: 8 }]}>Continue</Text>
                </TouchableOpacity>
                
                {/* Service Offerings Section */}
                <View style={styles.servicesSection}>
                    <Text style={styles.servicesTitle}>Our Services</Text>
                    <View style={styles.servicesGrid}>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="cube" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>Local Parcel</Text>
                        </View>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="bus-outline" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>Truck Booking</Text>
                        </View>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="bicycle" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>Bike Booking</Text>
                        </View>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="car" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>Cab Booking</Text>
                        </View>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="airplane" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>All India Parcel</Text>
                        </View>
                        <View style={styles.serviceCard}>
                            <View style={styles.serviceIcon}>
                                <Ionicons name="home" size={20} color={Colors.primary} />
                            </View>
                            <Text style={styles.serviceName}>Packers & Movers</Text>
                        </View>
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
                    } catch {}
                }}
                onClose={() => setDrawerOpen(false)}
            />
            <LoadingOverlay visible={loading} />
            </SafeAreaView>
        </ImageBackground>
	);
}

const styles = StyleSheet.create({
    backgroundImage: { flex: 1 },
    safe: { flex: 1, backgroundColor: 'transparent' },
    container: { flex: 1 },
    contentContainer: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xl, paddingTop: 60, paddingBottom: Spacing.xxl },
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
        backgroundColor: '#fff', 
        borderWidth: 1, 
        borderColor: Colors.border, 
        borderRadius: Radius.md, 
        paddingHorizontal: Spacing.md, 
        paddingVertical: Spacing.sm, 
        minHeight: 48, 
        fontSize: 16, 
        color: Colors.text,
        textAlignVertical: 'center',
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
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
        fontSize: 20,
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
        backgroundColor: '#F0FDF4',
        borderRadius: Radius.md,
        padding: Spacing.sm,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#BBF7D0',
        marginBottom: Spacing.sm,
        minHeight: 80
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
        fontSize: 11,
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
        lineHeight: 14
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
        fontSize: 18,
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
        backgroundColor: '#F0FDF4',
        padding: Spacing.sm,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: '#BBF7D0',
        marginBottom: Spacing.sm
    },
    featureText: {
        fontSize: 12,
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
        overflow: 'hidden'
    },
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
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1&countrycodes=in`;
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

