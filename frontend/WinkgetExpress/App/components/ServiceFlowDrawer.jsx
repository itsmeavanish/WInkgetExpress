import Constants from "expo-constants";
import React, { forwardRef, useImperativeHandle, useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Easing, ScrollView, TextInput, Dimensions, Image, ActivityIndicator, Platform, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../utils/alert';
import { showToast } from '../utils/notification';

import { Gesture, GestureDetector, Directions } from 'react-native-gesture-handler';
import { Colors, Spacing, Radius } from '../constants/colors';
import LoadingOverlay from './LoadingOverlay';
import { estimateFare as estimateParcelFare, createParcel } from '../services/parcelService';
import { estimatePackers, createPackersBooking } from '../services/packersService';
import { estimateFareKm, haversineKm } from '../utils/fareCalculator';
import { getDistanceLimit, getDistanceLimitMessage } from '../utils/serviceConfig';
import { useRoute } from '../hooks/useRoute';
import RouteMap from './RouteMap';
import PlaceSuggestions from './PlaceSuggestions';
import { usePlacesSearch } from '../hooks/usePlacesSearch';
import { normalizedPlaceToLegacyPoint } from '../utils/location';
import { estimateTransport, createTransport, getTransportById, cancelTransport } from '../services/transportService';
import { requestPackersMovers } from '../services/api';
import { getSocket, getSocketAsync } from '../services/socket';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';

const SERVICES = [
    { key: 'local_parcel', label: 'Local Parcel', icon: 'cube-outline' },
    { key: 'truck', label: 'Truck Booking', icon: 'bus-outline' },
    { key: 'bike', label: 'Bike Ride', icon: 'bicycle-outline' },
    { key: 'cab', label: 'Cab Booking', icon: 'car-outline' },
    { key: 'all_india_parcel', label: 'All India Parcel', icon: 'earth-outline' },
    { key: 'packers', label: 'Packers & Movers', icon: 'home-outline' },
];

// Package size options
const PACKAGE_SIZES = [
    { key: 'S', label: 'S (0-2kg)', description: 'Small (0-2kg)', icon: 'ellipse-outline' },
    { key: 'M', label: 'M (2-20kg)', description: 'Medium (2-20kg)', icon: 'ellipse-outline' },
    { key: 'L', label: 'L (20-50kg)', description: 'Large (20-50kg)', icon: 'ellipse-outline' },
    { key: 'XL', label: 'XL (above 50kg)', description: 'Extra Large (above 50kg)', icon: 'ellipse-outline' },
];

// Package category options
const PACKAGE_CATEGORIES = [
    { key: 'Electronics', label: 'Electronics', icon: 'phone-portrait-outline' },
    { key: 'Clothing', label: 'Clothing', icon: 'shirt-outline' },
    { key: 'Furniture', label: 'Furniture', icon: 'bed-outline' },
    { key: 'Documents', label: 'Documents', icon: 'document-outline' },
    { key: 'Groceries', label: 'Groceries', icon: 'basket-outline' },
    { key: 'Fragile Items', label: 'Fragile Items', icon: 'warning-outline' },
    { key: 'Other', label: 'Other', icon: 'ellipsis-horizontal-outline' },
];

// Package content options
const PACKAGE_CONTENTS = [
    { key: 'Home Items', label: 'Home Items', icon: 'home-outline' },
    { key: 'Office Items', label: 'Office Items', icon: 'business-outline' },
    { key: 'Appliances', label: 'Appliances', icon: 'tv-outline' },
    { key: 'Decor', label: 'Decor', icon: 'flower-outline' },
    { key: 'Books', label: 'Books', icon: 'book-outline' },
    { key: 'Personal Belongings', label: 'Personal Belongings', icon: 'person-outline' },
    { key: 'Other', label: 'Other', icon: 'ellipsis-horizontal-outline' },
];

// Container type options
const CONTAINER_TYPES = [
    { key: 'Pouch', label: 'Pouch', icon: 'bag-outline' },
    { key: 'Box', label: 'Box', icon: 'cube-outline' },
    { key: 'Carton', label: 'Carton', icon: 'archive-outline' },
    { key: 'Wooden Crate', label: 'Wooden Crate', icon: 'construct-outline' },
    { key: 'Bag', label: 'Bag', icon: 'bag-handle-outline' },
    { key: 'Custom', label: 'Custom', icon: 'settings-outline' },
];

const HOUSEHOLD_ITEMS = [
    { id: 'bed', name: 'Bed', icon: 'bed-outline', category: 'furniture' },
    { id: 'sofa', name: 'Sofa', icon: 'couch-outline', category: 'furniture' },
    { id: 'chair', name: 'Chair', icon: 'chair-outline', category: 'furniture' },
    { id: 'table', name: 'Table', icon: 'table-outline', category: 'furniture' },
    { id: 'dining_set', name: 'Dining Set', icon: 'restaurant-outline', category: 'furniture' },
    { id: 'wardrobe', name: 'Wardrobe', icon: 'shirt-outline', category: 'furniture' },
    { id: 'fridge', name: 'Refrigerator', icon: 'snow-outline', category: 'appliances' },
    { id: 'tv', name: 'TV', icon: 'tv-outline', category: 'appliances' },
    { id: 'washing_machine', name: 'Washing Machine', icon: 'water-outline', category: 'appliances' },
    { id: 'ac', name: 'Air Conditioner', icon: 'thermometer-outline', category: 'appliances' },
    { id: 'microwave', name: 'Microwave', icon: 'radio-outline', category: 'appliances' },
    { id: 'cartons', name: 'Cartons', icon: 'cube-outline', category: 'packaging' },
    { id: 'packets', name: 'Packets', icon: 'bag-outline', category: 'packaging' },
    { id: 'pouches', name: 'Pouches', icon: 'wallet-outline', category: 'packaging' },
    { id: 'bags', name: 'Bags', icon: 'bag-handle-outline', category: 'packaging' },
    { id: 'boxes', name: 'Boxes', icon: 'archive-outline', category: 'packaging' },
];

const TRUCK_VEHICLES = [
    {
        id: "e_loader",
        name: "E Loader",
        description: "Eco-friendly choice for ultra-light local moves.",
        capacityPayloadKg: 300,
        vehicleLengthFt: 5,
        vehicleWidthFt: 3,
        baseFare: 100,
        perKmRate: 8,
        iconSource: require('../assets/icons/e_loader.png'),
        examples: ["Euler HiLoad", "Mahindra Treo Zor"],
        useCases: ["Light parcels", "Last-mile delivery"],
        color: "#0D9488",
        gradient: ["#0D9488", "#14B8A6"]
    },
    {
        id: "tempo_loader",
        name: "Tempo Loader",
        description: "Great for compact loads within the city.",
        capacityPayloadKg: 500,
        vehicleLengthFt: 6,
        vehicleWidthFt: 3.5,
        baseFare: 150,
        perKmRate: 10,
        iconSource: require('../assets/icons/tempu.png'),
        examples: ["Piaggio Ape", "Bajaj Maxima"],
        useCases: ["Retail supply", "Local vendors"],
        color: "#1E3A8A",
        gradient: ["#1E3A8A", "#3B82F6"]
    },
    {
        id: "tata_ace",
        name: "Tata Ace",
        description: "Popular mini truck for small shifting and business deliveries.",
        capacityPayloadKg: 700,
        vehicleLengthFt: 8,
        vehicleWidthFt: 4.5,
        baseFare: 250,
        perKmRate: 14,
        iconSource: require('../assets/icons/tataAce.png'),
        examples: ["Tata Ace", "Ashok Leyland Dost"],
        useCases: ["Furniture shifting", "Business deliveries"],
        color: Colors.accent,
        gradient: [Colors.accent, Colors.primary]
    },
    {
        id: "bolero_pickup",
        name: "Bolero Pickup",
        description: "Strong pickup for heavier inter/intra-city goods.",
        capacityPayloadKg: 1500,
        vehicleLengthFt: 10,
        vehicleWidthFt: 5,
        baseFare: 400,
        perKmRate: 18,
        iconSource: require('../assets/icons/boleroPickup.png'),
        examples: ["Mahindra Bolero Pickup"],
        useCases: ["Construction material", "Bulk movement"],
        color: "#7C3AED",
        gradient: ["#7C3AED", "#A855F7"]
    }
];

// Cab options
const CAB_TYPES = [
    {
        id: 'mini_cab',
        name: 'Mini',
        description: 'Affordable rides for up to 3 passengers',
        seats: 4,
        baseFare: 40,
        perKmRate: 10,
        iconSource: require('../assets/icons/miniCar.png'),
    },
    {
        id: 'sedan',
        name: 'Sedan',
        description: 'Comfortable rides with extra legroom',
        seats: 4,
        baseFare: 60,
        perKmRate: 12,
        iconSource: require('../assets/icons/Sedan.png'),
    },
    {
        id: 'suv',
        name: 'SUV',
        description: 'Spacious rides for family and luggage',
        seats: 6,
        baseFare: 90,
        perKmRate: 15,
        iconSource: require('../assets/icons/SuvCar.png'),
    },
    {
        id: 'premium',
        name: 'Premium',
        description: 'Premium comfort and experience',
        seats: 4,
        baseFare: 120,
        perKmRate: 20,
        iconSource: require('../assets/icons/PremiumCar.png'),
    }
];

const ServiceFlowDrawer = forwardRef(({ onClose, onSuccess, pickup, delivery, onAddressEdit }, ref) => {
    const insets = useSafeAreaInsets();
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const submittingRef = useRef(false);
    const translateY = useRef(new Animated.Value(0)).current;
    const contextRef = useRef({ pickup: null, delivery: null });
    const mapRef = useRef(null);
    const scrollViewRef = useRef(null);
    const [editingAddress, setEditingAddress] = useState(null);
    const [editSearch, setEditSearch] = useState('');
    const [addressUpdateTrigger, setAddressUpdateTrigger] = useState(0);
    const routeHook = useRoute();
    const [drawerHeight, setDrawerHeight] = useState(0.6); // 60% of screen height
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [startY, setStartY] = useState(0);
    const [startHeight, setStartHeight] = useState(0);

    // Screen dimensions
    const screenHeight = Dimensions.get('window').height;
    const minHeight = screenHeight * 0.2; // 20% minimum for freestyle
    const maxHeight = screenHeight * 0.9; // 90% maximum for freestyle

    // Map configuration
    // const mapTilerKey = process.env.EXPO_PUBLIC_MAPTILER_KEY;

    const mapTilerKey = Constants.expoConfig.extra.EXPO_PUBLIC_MAPTILER_KEY;

    const tileUrl = mapTilerKey
        ? `https://api.maptiler.com/maps/streets/512/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const region = pickup && delivery ? {
        latitude: (pickup.lat + delivery.lat) / 2,
        longitude: (pickup.lng + delivery.lng) / 2,
        latitudeDelta: Math.abs(pickup.lat - delivery.lat) * 1.5 + 0.01,
        longitudeDelta: Math.abs(pickup.lng - delivery.lng) * 1.5 + 0.01,
    } : { latitude: 28.6139, longitude: 77.2090, latitudeDelta: 0.08, longitudeDelta: 0.08 };

    // Address editing functions
    // Place search for the in-drawer address editor (Google Places via
    // services/places.js, with MapTiler/Nominatim fallback).
    const editSearchApi = usePlacesSearch({
        bias: pickup && pickup.lat != null ? { latitude: pickup.lat, longitude: pickup.lng } : null,
    });

    const handleEditAddress = (type) => {
        setEditingAddress(type);
        setEditSearch(type === 'pickup' ? pickup?.address || '' : delivery?.address || '');
        editSearchApi.clear();
    };

    const handleEditSearch = (text) => {
        setEditSearch(text);
        editSearchApi.search(text);
    };

    const handleSelectEditAddress = async (preview) => {
        const type = editingAddress;
        let np;
        try {
            np = await editSearchApi.selectPlace(preview);
        } catch (_) {
            return;
        }
        if (!np) return; // stale / superseded by a newer selection
        const point = normalizedPlaceToLegacyPoint(np);
        if (onAddressEdit) {
            onAddressEdit(type, point);
        }

        // Update contextRef.current with the new address
        if (contextRef.current) {
            if (type === 'pickup') {
                contextRef.current.pickup = point;
            } else {
                contextRef.current.delivery = point;
            }
        }

        // Trigger re-render to update all components and recalculate fare
        setAddressUpdateTrigger(prev => prev + 1);

        // Reset estimated fare to trigger recalculation
        setEstimatedFare(null);

        setEditingAddress(null);
        setEditSearch('');
        editSearchApi.clear();
    };

    const calculateRoute = async (pickup, delivery) => {
        if (!pickup || !delivery) return;
        routeHook.calculate(pickup, delivery);
    };

    const [step, setStep] = useState(0); // 0: select, 1: details, 2: review
    const [service, setService] = useState(null);
    const [estimatedFare, setEstimatedFare] = useState(null);
    const [fareLoading, setFareLoading] = useState(false);
    const [autoCalculateFare, setAutoCalculateFare] = useState(false);
    // Transport booking waiting state
    const [waitingForCaptain, setWaitingForCaptain] = useState(false);
    const [pendingTransportId, setPendingTransportId] = useState(null);
    const [nearbyCaptains, setNearbyCaptains] = useState(null);
    const [totalNotified, setTotalNotified] = useState(null);
    const [rejections, setRejections] = useState(0);
    const pollingRef = useRef(null);
    const socketListenerRef = useRef(null);
    const searchUpdateRef = useRef(null);
    const cancelledListenerRef = useRef(null);
    const [restrictedVisible, setRestrictedVisible] = useState(false);

    const cleanupSocketListener = (rideId) => {
        const targetId = rideId || pendingTransportId;
        const socket = getSocket();
        if (socket && targetId) {
            if (socketListenerRef.current) {
                socket.off('ride-accepted', socketListenerRef.current);
                socketListenerRef.current = null;
            }
            if (searchUpdateRef.current) {
                socket.off('ride:search-update', searchUpdateRef.current);
                searchUpdateRef.current = null;
            }
            if (cancelledListenerRef.current) {
                socket.off('ride-cancelled', cancelledListenerRef.current);
                cancelledListenerRef.current = null;
            }
        }
    };

    const cancelPendingRide = async () => {
        if (!pendingTransportId) return;
        try {
            setLoading(true);
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
            cleanupSocketListener();
            await cancelTransport(pendingTransportId);
            setWaitingForCaptain(false);
            setPendingTransportId(null);
            showToast.warning('Booking Cancelled', 'Your request has been cancelled.');
            close();
        } catch (e) {
            Alert.alert('Failed', e?.message || 'Could not cancel the ride.');
        } finally {
            setLoading(false);
        }
    };

    // Packers & Movers specific state
    const [packersStep, setPackersStep] = useState(0); // 0: receiver info, 1: item selection
    const [packersPreviousStep, setPackersPreviousStep] = useState(0); // Track previous step when going to review
    const [selectedItems, setSelectedItems] = useState({});
    const [itemSearchQuery, setItemSearchQuery] = useState('');

    const [parcelForm, setParcelForm] = useState({
        name: '',
        size: '',
        weight: '',
        description: '',
        value: '',
        receiverName: '',
        receiverContact: '',
        containerType: '',
        contentTypes: [], // Array to store multiple content selections
    });

    // Drawer states for dropdown selectors
    const [drawerStates, setDrawerStates] = useState({
        categoryOpen: false,
        sizeOpen: false,
        containerOpen: false,
    });

    // Modal states for content selection
    const [contentModalVisible, setContentModalVisible] = useState(false);
    const [currentContentForm, setCurrentContentForm] = useState(null); // 'local' or 'allIndia'

    const [allIndiaForm, setAllIndiaForm] = useState({
        pkgType: 'Documents',
        weight: '',
        weightUnit: 'kg', // 'kg' or 'g'
        dimensions: '',
        length: '',
        width: '',
        height: '',
        senderName: '',
        senderPhone: '',
        receiverName: '',
        receiverPhone: '',
        description: '',
        typeOfDelivery: 'standard',
        contentTypes: [], // Array for multiple content selections
        containerType: '',
        size: '',
    });

    const [transportForm, setTransportForm] = useState({ vehicleSubType: 'mini_truck' });
    const [packersForm, setPackersForm] = useState({
        receiverName: '',
        receiverPhone: '',
        receiverAddress: '',
        additionalNotes: ''
    });
    const [selectedTruckVehicle, setSelectedTruckVehicle] = useState(null);
    const [selectedCabType, setSelectedCabType] = useState(null);
    const [truckForm, setTruckForm] = useState({
        senderName: '',
        senderPhone: '',
        receiverName: '',
        receiverPhone: '',
        pkgType: 'Household',
        weight: '10',
        dimensions: '',
        description: '',
        contentTypes: [], // Array for multiple content selections
        containerType: '',
        size: '',
    });

    // Truck & Cab booking step state
    const [truckStep, setTruckStep] = useState(0); // 0: vehicle selection, 1: receiver details, 2: review
    const [cabStep, setCabStep] = useState(0); // 0: cab selection

    // Drawer states for truck booking
    const [truckDrawerStates, setTruckDrawerStates] = useState({
        categoryOpen: false,
        sizeOpen: false,
        containerOpen: false,
        contentOpen: false,
    });

    // Drawer states for All India Parcel
    const [allIndiaDrawerStates, setAllIndiaDrawerStates] = useState({
        categoryOpen: false,
        sizeOpen: false,
        containerOpen: false,
        contentOpen: false,
    });

    const open = (ctx, preselectedService = null) => {
        const context = ctx || {};

        // Check if both pickup and delivery addresses are filled
        if (!context.pickup || !context.delivery) {
            Alert.alert('Missing Addresses', 'Please select both pickup and delivery addresses before opening the service drawer.');
            return;
        }

        contextRef.current = context;
        setSelectedTruckVehicle(null);
        setTruckStep(0);
        setPackersStep(0);
        setPackersPreviousStep(0);
        setSelectedItems({});
        setItemSearchQuery('');
        setEstimatedFare(null);
        setAutoCalculateFare(true);
        setDrawerHeight(0.6); // Reset to 60% height
        setIsResizing(false); // Reset resizing state
        setIsDragging(false); // Reset dragging state
        setVisible(true);

        // If a service is preselected, set it and skip to appropriate step
        if (preselectedService) {
            setService(preselectedService);
            // For bike and cab, go directly to review (step 2)
            if (preselectedService === 'bike') {
                setStep(2);
            }
            // For truck, go to vehicle selection (step 1, truckStep 0)
            else if (preselectedService === 'truck') {
                setStep(1);
                setTruckStep(0);
            }
            // For cab, go to cab selection
            else if (preselectedService === 'cab') {
                setStep(1);
                setCabStep(0);
            }
            // For other services, go to details form (step 1)
            else {
                setStep(1);
            }
        } else {
            // No preselected service, start at service selection
            setStep(0);
            setService(null);
        }

        // Start with drawer off-screen (below the screen)
        translateY.setValue(400);

        requestAnimationFrame(() => {
            Animated.timing(translateY, { toValue: 0, duration: 300, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
        });

        // Fetch route when drawer opens
        if (context.pickup && context.delivery) {
            calculateRoute(context.pickup, context.delivery);
        }
    };

    // Function to reset all forms and state
    const resetAllForms = () => {
        // Reset Local Parcel form
        setParcelForm({
            name: '',
            size: '',
            weight: '',
            description: '',
            value: '',
            receiverName: '',
            receiverContact: '',
            containerType: '',
            contentTypes: [],
        });

        // Reset All India Parcel form
        setAllIndiaForm({
            pkgType: 'Documents',
            weight: '',
            weightUnit: 'kg',
            dimensions: '',
            length: '',
            width: '',
            height: '',
            senderName: '',
            senderPhone: '',
            receiverName: '',
            receiverPhone: '',
            description: '',
            typeOfDelivery: 'standard',
            contentTypes: [],
            containerType: '',
            size: '',
        });

        // Reset Truck form
        setTruckForm({
            senderName: '',
            senderPhone: '',
            receiverName: '',
            receiverPhone: '',
            pkgType: 'Household',
            weight: '10',
            dimensions: '',
            description: '',
            contentTypes: [],
            containerType: '',
            size: '',
        });
        setSelectedTruckVehicle(null);
        setTruckStep(0);

        // Reset Packers form
        setPackersForm({
            receiverName: '',
            receiverPhone: '',
            receiverAddress: '',
            additionalNotes: ''
        });
        setSelectedItems({});
        setItemSearchQuery('');
        setPackersStep(0);
        setPackersPreviousStep(0);

        // Reset drawer states
        setDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
        });
        setTruckDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
            contentOpen: false,
        });
        setAllIndiaDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
            contentOpen: false,
        });

        // Reset content modal
        setContentModalVisible(false);
        setCurrentContentForm(null);

        // Reset step and service
        setStep(0);
        setService(null);

        // Reset fare estimate
        setEstimatedFare(null);
        setAutoCalculateFare(false);
    };

    const close = () => {
        setIsResizing(false); // Reset resizing state
        setIsDragging(false); // Reset dragging state

        // Clean up socket listeners and polling on close
        if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
        cleanupSocketListener();

        Animated.timing(translateY, { toValue: 400, duration: 250, easing: Easing.in(Easing.ease), useNativeDriver: true }).start(() => {
            setVisible(false);
            // Reset all forms after drawer is closed
            resetAllForms();
            // Refresh destination input field on explore page
            if (onAddressEdit) {
                try {
                    onAddressEdit('delivery', { lat: null, lng: null, address: '' });
                } catch (_) { }
            }
            onClose && onClose();
        });
    };

    // Close immediately without animation (for step 0 back button)
    const closeImmediate = () => {
        setIsResizing(false);
        setIsDragging(false);

        // Clean up socket listeners and polling on close
        if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
        cleanupSocketListener();

        setVisible(false);
        // Reset all forms immediately
        resetAllForms();
        // Refresh destination input field on explore page
        if (onAddressEdit) {
            try {
                onAddressEdit('delivery', { lat: null, lng: null, address: '' });
            } catch (_) { }
        }
        onClose && onClose();
    };

    useImperativeHandle(ref, () => ({ open, close }));

    // Track the starting height when gesture begins
    const startHeightRef = useRef(0);

    // Touch handlers for resizing
    const handleTouchStart = (event) => {
        const touch = event.nativeEvent.touches[0];
        setStartY(touch.pageY);
        setStartHeight(drawerHeight * screenHeight);
        setIsResizing(true);
        setIsDragging(false); // Disable pan gesture when resizing
        // Temporarily disable scrolling during resize
        if (scrollViewRef.current) {
            scrollViewRef.current.setNativeProps({ scrollEnabled: false });
        }
    };

    const handleTouchMove = (event) => {
        if (!isResizing) return;

        const touch = event.nativeEvent.touches[0];
        const deltaY = startY - touch.pageY; // Inverted: drag up = positive delta
        const newHeight = startHeight + deltaY;

        // Apply limits with smooth resistance
        let clampedHeight = Math.max(minHeight, Math.min(maxHeight, newHeight));

        // Add resistance at edges
        if (newHeight < minHeight) {
            const resistance = (minHeight - newHeight) * 0.3;
            clampedHeight = minHeight - resistance;
        } else if (newHeight > maxHeight) {
            const resistance = (newHeight - maxHeight) * 0.3;
            clampedHeight = maxHeight + resistance;
        }

        const newDrawerHeight = clampedHeight / screenHeight;
        setDrawerHeight(newDrawerHeight);
    };

    const handleTouchEnd = () => {
        if (!isResizing) return;

        setIsResizing(false);
        setIsDragging(true); // Re-enable pan gesture

        // Re-enable scrolling after resize
        if (scrollViewRef.current) {
            scrollViewRef.current.setNativeProps({ scrollEnabled: true });
        }

        // Snap back to limits if dragged beyond
        const currentHeight = drawerHeight * screenHeight;
        let finalHeight = currentHeight;

        if (currentHeight < minHeight) {
            finalHeight = minHeight;
        } else if (currentHeight > maxHeight) {
            finalHeight = maxHeight;
        }

        if (finalHeight !== currentHeight) {
            const finalDrawerHeight = finalHeight / screenHeight;
            setDrawerHeight(finalDrawerHeight);
        }
    };

    // Fling gesture handlers for fast swipe up/down to open/close drawer
    const MIN_FLING_VELOCITY = 800; // Minimum velocity for fling to trigger (px/s)

    // Helper function to handle drawer open/close based on fling direction
    const handleFlingDirection = (direction) => {
        if (isResizing) return; // Don't handle flings while resizing

        const currentHeight = drawerHeight * screenHeight;
        let targetHeight;

        if (direction === 'up') {
            // Swipe up - open to max height
            targetHeight = maxHeight;
        } else if (direction === 'down') {
            // Swipe down - close to min height
            targetHeight = minHeight;
        } else {
            return; // Unknown direction
        }

        const targetDrawerHeight = targetHeight / screenHeight;
        setDrawerHeight(targetDrawerHeight);
    };

    // Fling gesture for swipe up (open drawer) and swipe down (close drawer)
    const flingGesture = Gesture.Fling()
        .enabled(!isResizing) // Disable when resizing
        .direction(Directions.UP | Directions.DOWN)
        .onEnd((event) => {
            if (isResizing) return;

            // Check velocity threshold - fling gestures already have velocity built-in
            // but we add an extra check for minimum velocity
            const velocity = event.velocityY || 0;
            if (Math.abs(velocity) < MIN_FLING_VELOCITY) {
                return; // Velocity too low, ignore
            }

            // Determine direction based on velocity
            if (velocity < 0) {
                // Negative velocity = swipe up (opens drawer)
                handleFlingDirection('up');
            } else if (velocity > 0) {
                // Positive velocity = swipe down (closes drawer)
                handleFlingDirection('down');
            }
        });

    // Function to scroll to top when step changes
    const scrollToTop = () => {
        if (scrollViewRef.current) {
            scrollViewRef.current.scrollTo({ y: 0, animated: true });
        }
    };

    const handleInputFocus = (event) => {
        const target = event?.target;
        if (scrollViewRef.current && (target || event?.nativeEvent?.target)) {
            setTimeout(() => {
                target?.measureLayout?.(
                    scrollViewRef.current,
                    (x, y) => {
                        scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 120), animated: true });
                    },
                    () => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                    }
                );
            }, 350);
        }
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
            cleanupSocketListener();
        };
    }, []);

    // Effect to scroll to top whenever step changes
    useEffect(() => {
        // Small delay to ensure the content is rendered
        const timer = setTimeout(() => {
            scrollToTop();
        }, 100);
        return () => clearTimeout(timer);
    }, [step, truckStep, packersStep]);

    // Validation helper functions
    const validatePhone = (phone) => {
        if (!phone) return false;
        const phoneDigits = phone.replace(/\D/g, '');
        return phoneDigits.length === 10;
    };

    const validateName = (name) => {
        return name && name.trim().length >= 2;
    };

    const validateWeight = (weight) => {
        if (!weight) return false;
        const weightNum = Number(weight);
        return !isNaN(weightNum) && weightNum > 0;
    };

    const validateDimension = (dimension) => {
        if (!dimension) return false;
        const dimNum = Number(dimension);
        return !isNaN(dimNum) && dimNum > 0;
    };

    const validateDeclaredValue = (value) => {
        if (!value) return true; // Optional field
        const valueNum = Number(value);
        return !isNaN(valueNum) && valueNum >= 0;
    };

    const formatPhoneInput = (text) => {
        // Remove all non-digit characters
        return text.replace(/\D/g, '');
    };

    const formatNumericInput = (text) => {
        // Allow numbers and one decimal point
        return text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    };

    // Packers & Movers helper functions
    const updateItemQuantity = (itemId, change) => {
        setSelectedItems(prev => {
            const currentQty = prev[itemId] || 0;
            const newQty = Math.max(0, currentQty + change);
            if (newQty === 0) {
                const { [itemId]: removed, ...rest } = prev;
                return rest;
            }
            return { ...prev, [itemId]: newQty };
        });
    };

    const getFilteredItems = () => {
        if (!itemSearchQuery) return HOUSEHOLD_ITEMS;
        return HOUSEHOLD_ITEMS.filter(item =>
            item.name.toLowerCase().includes(itemSearchQuery.toLowerCase())
        );
    };

    const getTotalSelectedItems = () => {
        return Object.values(selectedItems).reduce((sum, qty) => sum + qty, 0);
    };

    // Helper function to handle content type selection
    const toggleContentType = (contentKey) => {
        if (currentContentForm === 'local') {
            setParcelForm((prev) => {
                const currentTypes = prev.contentTypes || [];
                const isSelected = currentTypes.includes(contentKey);

                if (isSelected) {
                    // Remove from selection
                    return {
                        ...prev,
                        contentTypes: currentTypes.filter(type => type !== contentKey)
                    };
                } else {
                    // Add to selection
                    return {
                        ...prev,
                        contentTypes: [...currentTypes, contentKey]
                    };
                }
            });
        } else if (currentContentForm === 'allIndia') {
            setAllIndiaForm((prev) => {
                const currentTypes = prev.contentTypes || [];
                const isSelected = currentTypes.includes(contentKey);

                if (isSelected) {
                    // Remove from selection
                    return {
                        ...prev,
                        contentTypes: currentTypes.filter(type => type !== contentKey)
                    };
                } else {
                    // Add to selection
                    return {
                        ...prev,
                        contentTypes: [...currentTypes, contentKey]
                    };
                }
            });
        }
    };

    // Function to open content selection modal
    const openContentModal = (formType) => {
        setCurrentContentForm(formType);
        setContentModalVisible(true);
    };

    // Function to close content selection modal
    const closeContentModal = () => {
        setContentModalVisible(false);
        setCurrentContentForm(null);
    };

    // Helper functions for drawer management
    const toggleDrawer = (drawerType) => {
        setDrawerStates(prev => ({
            ...prev,
            [drawerType]: !prev[drawerType]
        }));
    };

    const closeAllDrawers = () => {
        setDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
        });
    };

    const selectCategory = (categoryKey) => {
        setParcelForm(prev => ({ ...prev, name: categoryKey }));
        toggleDrawer('categoryOpen');
    };

    const selectSize = (sizeKey) => {
        setParcelForm(prev => ({ ...prev, size: sizeKey }));
        toggleDrawer('sizeOpen');
    };

    const selectContainer = (containerKey) => {
        setParcelForm(prev => ({ ...prev, containerType: containerKey }));
        toggleDrawer('containerOpen');
    };

    // Truck drawer management functions
    const toggleTruckDrawer = (drawerType) => {
        setTruckDrawerStates(prev => ({
            ...prev,
            [drawerType]: !prev[drawerType]
        }));
    };

    const closeAllTruckDrawers = () => {
        setTruckDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
            contentOpen: false,
        });
    };

    const selectTruckCategory = (categoryKey) => {
        setTruckForm(prev => ({ ...prev, pkgType: categoryKey }));
        toggleTruckDrawer('categoryOpen');
    };

    const selectTruckSize = (sizeKey) => {
        setTruckForm(prev => ({ ...prev, size: sizeKey }));
        toggleTruckDrawer('sizeOpen');
    };

    const selectTruckContainer = (containerKey) => {
        setTruckForm(prev => ({ ...prev, containerType: containerKey }));
        toggleTruckDrawer('containerOpen');
    };

    const toggleTruckContentType = (contentKey) => {
        setTruckForm((prev) => {
            const currentTypes = prev.contentTypes || [];
            const isSelected = currentTypes.includes(contentKey);

            if (isSelected) {
                return {
                    ...prev,
                    contentTypes: currentTypes.filter(type => type !== contentKey)
                };
            } else {
                return {
                    ...prev,
                    contentTypes: [...currentTypes, contentKey]
                };
            }
        });
    };

    // All India Parcel drawer management functions
    const toggleAllIndiaDrawer = (drawerType) => {
        setAllIndiaDrawerStates(prev => ({
            ...prev,
            [drawerType]: !prev[drawerType]
        }));
    };

    const closeAllAllIndiaDrawers = () => {
        setAllIndiaDrawerStates({
            categoryOpen: false,
            sizeOpen: false,
            containerOpen: false,
            contentOpen: false,
        });
    };

    const selectAllIndiaCategory = (categoryKey) => {
        setAllIndiaForm(prev => ({ ...prev, pkgType: categoryKey }));
        toggleAllIndiaDrawer('categoryOpen');
    };

    const selectAllIndiaSize = (sizeKey) => {
        setAllIndiaForm(prev => ({ ...prev, size: sizeKey }));
        toggleAllIndiaDrawer('sizeOpen');
    };

    const selectAllIndiaContainer = (containerKey) => {
        setAllIndiaForm(prev => ({ ...prev, containerType: containerKey }));
        toggleAllIndiaDrawer('containerOpen');
    };

    const toggleAllIndiaContentType = (contentKey) => {
        setAllIndiaForm((prev) => {
            const currentTypes = prev.contentTypes || [];
            const isSelected = currentTypes.includes(contentKey);

            if (isSelected) {
                return {
                    ...prev,
                    contentTypes: currentTypes.filter(type => type !== contentKey)
                };
            } else {
                return {
                    ...prev,
                    contentTypes: [...currentTypes, contentKey]
                };
            }
        });
    };

    // Reusable drawer component
    const renderDrawerSelector = (title, isOpen, onToggle, options, selectedValue, onSelect, iconName) => {
        const selectedOption = options.find(opt => opt.key === selectedValue);

        return (
            <View>
                <Text style={styles.fieldLabel}>{title}</Text>
                <TouchableOpacity
                    style={styles.drawerSelector}
                    onPress={onToggle}
                >
                    <View style={styles.drawerSelectorContent}>
                        <View style={styles.drawerSelectorLeft}>
                            <Ionicons
                                name={iconName}
                                size={20}
                                color={selectedValue ? Colors.primary : '#94A3B8'}
                            />
                            <Text style={[
                                styles.drawerSelectorText,
                                selectedValue ? styles.drawerSelectorTextSelected : styles.drawerSelectorTextPlaceholder
                            ]}>
                                {selectedOption ? selectedOption.label : `Select ${title.toLowerCase()}`}
                            </Text>
                        </View>
                        <Ionicons
                            name={isOpen ? "chevron-up" : "chevron-down"}
                            size={20}
                            color="#94A3B8"
                        />
                    </View>
                </TouchableOpacity>

                {isOpen && (
                    <View style={styles.drawerDropdown}>
                        {options.map((option) => (
                            <TouchableOpacity
                                key={option.key}
                                style={[
                                    styles.drawerOption,
                                    selectedValue === option.key ? styles.drawerOptionSelected : null
                                ]}
                                onPress={() => onSelect(option.key)}
                            >
                                <View style={styles.drawerOptionContent}>
                                    <Ionicons
                                        name={option.icon}
                                        size={20}
                                        color={selectedValue === option.key ? '#fff' : Colors.primary}
                                    />
                                    <Text style={[
                                        styles.drawerOptionText,
                                        selectedValue === option.key ? styles.drawerOptionTextSelected : null
                                    ]}>
                                        <Text style={[
                                            styles.drawerOptionSizeSymbol,
                                            selectedValue === option.key ? styles.drawerOptionSizeSymbolSelected : null
                                        ]}>
                                            {option.key}
                                        </Text>
                                        <Text style={[
                                            styles.drawerOptionWeightRange,
                                            selectedValue === option.key ? styles.drawerOptionWeightRangeSelected : null
                                        ]}>
                                            {option.key === 'S' && ' (0-2kg)'}
                                            {option.key === 'M' && ' (2-20kg)'}
                                            {option.key === 'L' && ' (20-50kg)'}
                                            {option.key === 'XL' && ' (above 50kg)'}
                                        </Text>
                                    </Text>
                                </View>
                                {selectedValue === option.key && (
                                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>
        );
    };

    const estimateFare = async () => {
        try {
            const { pickup, delivery } = contextRef.current;
            if (!pickup || !delivery) {
                Alert.alert('Missing Addresses', 'Please select both pickup and delivery addresses first.');
                return;
            }

            setFareLoading(true);
            setEstimatedFare(null);

            let fare = 0;
            let vehicleType = 'bike';

            if (service === 'local_parcel') {
                vehicleType = 'bike';
                // Call existing parcel estimate API
                const res = await estimateParcelFare({ pickup, delivery, vehicleType });
                fare = res.fare;
            } else if (service === 'all_india_parcel') {
                vehicleType = 'truck';
                // Call existing parcel estimate API for truck
                const res = await estimateParcelFare({ pickup, delivery, vehicleType, typeOfDelivery: allIndiaForm.typeOfDelivery });
                fare = res.fare;
            } else if (service === 'truck') {
                vehicleType = 'truck';
                // Calculate fare directly using selected vehicle pricing
                if (selectedTruckVehicle) {
                    const km = haversineKm(pickup, delivery);
                    fare = selectedTruckVehicle.baseFare + (km * selectedTruckVehicle.perKmRate);
                }
            } else if (service === 'bike') {
                vehicleType = 'bike';
                // Call existing transport estimate API
                const res = await estimateTransport({ pickup, destination: delivery, vehicleType });
                fare = res.fare;
            } else if (service === 'cab') {
                vehicleType = 'cab';
                if (selectedCabType) {
                    const km = haversineKm(pickup, delivery);
                    fare = selectedCabType.baseFare + (km * selectedCabType.perKmRate);
                } else {
                    // Fallback to API if no selection yet
                    const res = await estimateTransport({ pickup, destination: delivery, vehicleType });
                    fare = res.fare;
                }
            } else if (service === 'packers') {
                // Use dedicated Packers estimate API
                const res = await estimatePackers({ pickup, delivery, selectedItems });
                fare = res.fare;
            }

            setEstimatedFare({
                amount: fare,
                vehicleType: vehicleType,
                service: service
            });
        } catch (error) {
            Alert.alert('Error', 'Failed to estimate fare. Please try again.');
        } finally {
            setFareLoading(false);
        }
    };

    // Auto calculate fare when form is complete
    const checkAndCalculateFare = async () => {
        if (!autoCalculateFare) return;

        const { pickup, delivery } = contextRef.current;
        if (!pickup || !delivery) return;

        let shouldCalculate = false;

        if (service === 'local_parcel') {
            shouldCalculate = parcelForm.size &&
                validateName(parcelForm.receiverName) && validatePhone(parcelForm.receiverContact) &&
                parcelForm.contentTypes && parcelForm.contentTypes.length > 0;
        } else if (service === 'all_india_parcel') {
            shouldCalculate = validateWeight(allIndiaForm.weight) &&
                validateName(allIndiaForm.senderName) && validatePhone(allIndiaForm.senderPhone) &&
                validateName(allIndiaForm.receiverName) && validatePhone(allIndiaForm.receiverPhone) &&
                allIndiaForm.contentTypes && allIndiaForm.contentTypes.length > 0;
        } else if (service === 'truck') {
            shouldCalculate = selectedTruckVehicle && validateName(truckForm.receiverName) && validatePhone(truckForm.receiverPhone);
        } else if (service === 'packers') {
            shouldCalculate = validateName(packersForm.receiverName) && validatePhone(packersForm.receiverPhone) &&
                getTotalSelectedItems() > 0;
        } else if (service === 'bike' || service === 'cab') {
            // For cab, require a selected cab type
            shouldCalculate = service === 'bike' ? true : !!selectedCabType;
        }

        if (shouldCalculate && !fareLoading) {
            // Always recalculate fare when addresses change or form is complete
            await estimateFare();
        }
    };

    // Effect to auto calculate fare
    React.useEffect(() => {
        checkAndCalculateFare();
    }, [parcelForm, allIndiaForm, truckForm, packersForm, selectedItems, selectedTruckVehicle, service, autoCalculateFare, addressUpdateTrigger]);

    // Effect to fetch route when addresses change
    React.useEffect(() => {
        if (contextRef.current?.pickup && contextRef.current?.delivery) {
            calculateRoute(contextRef.current.pickup, contextRef.current.delivery);
        }
    }, [addressUpdateTrigger]);

    // Effect to auto-fill dimensions field
    React.useEffect(() => {
        const { length, width, height } = allIndiaForm;
        if (length && width && height) {
            const dimensions = `${length}cm × ${width}cm × ${height}cm`;
            setAllIndiaForm(prev => ({ ...prev, dimensions }));
        } else if (length || width || height) {
            // If only some dimensions are filled, show partial info
            const parts = [];
            if (length) parts.push(`${length}cm`);
            if (width) parts.push(`${width}cm`);
            if (height) parts.push(`${height}cm`);
            const dimensions = parts.join(' × ');
            setAllIndiaForm(prev => ({ ...prev, dimensions }));
        } else {
            // Clear dimensions if no individual dimensions are filled
            setAllIndiaForm(prev => ({ ...prev, dimensions: '' }));
        }
    }, [allIndiaForm.length, allIndiaForm.width, allIndiaForm.height]);

    const renderTruckVehicleSelection = () => {
        return (
            <View>
                <View style={styles.compactHeader}>
                    <Text style={styles.compactSubtitle}>
                        {selectedTruckVehicle
                            ? `Currently selected: ${selectedTruckVehicle.name}`
                            : 'Select the perfect vehicle for your cargo needs'
                        }
                    </Text>
                </View>

                <View style={styles.compactVehicleGrid}>
                    {TRUCK_VEHICLES.map((vehicle) => (
                        <TouchableOpacity
                            key={vehicle.id}
                            style={[
                                styles.compactVehicleCard,
                                selectedTruckVehicle?.id === vehicle.id ? styles.compactVehicleCardActive : null
                            ]}
                            onPress={() => {
                                setSelectedTruckVehicle(vehicle);
                                // Move to receiver details step
                                setTruckStep(1);
                            }}
                        >
                            <Image source={vehicle.iconSource} style={styles.compactVehicleIcon} resizeMode="contain" />

                            <View style={styles.compactVehicleContent}>
                                <Text style={[
                                    styles.compactVehicleName,
                                    selectedTruckVehicle?.id === vehicle.id ? styles.compactVehicleNameActive : null
                                ]}>
                                    {vehicle.name}
                                </Text>

                                <View style={styles.compactVehicleSpecs}>
                                    <View style={styles.compactSpecItem}>
                                        <Ionicons name="scale-outline" size={14} color={Colors.mutedText} />
                                        <Text style={styles.compactSpecText}>{vehicle.capacityPayloadKg}kg</Text>
                                    </View>
                                    <View style={styles.compactSpecItem}>
                                        <Ionicons name="resize-outline" size={14} color={Colors.mutedText} />
                                        <Text style={styles.compactSpecText}>{vehicle.vehicleLengthFt}&apos; × {vehicle.vehicleWidthFt}&apos;</Text>
                                    </View>
                                </View>

                                {/* Pricing hidden per requirement */}
                            </View>

                            {selectedTruckVehicle?.id === vehicle.id && (
                                <View style={styles.compactSelectedIndicator}>
                                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                </View>
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    const renderEstimateFare = () => {
        return (
            <View style={styles.estimateFareContainer}>
                <TouchableOpacity
                    style={[styles.estimateFareBtn, fareLoading ? styles.estimateFareBtnDisabled : null]}
                    onPress={estimateFare}
                    disabled={fareLoading}
                >
                    <View style={styles.estimateFareBtnContent}>
                        <Ionicons
                            name={fareLoading ? "hourglass-outline" : "calculator-outline"}
                            size={20}
                            color={fareLoading ? Colors.mutedText : '#fff'}
                        />
                        <Text style={styles.estimateFareBtnText}>
                            {fareLoading ? 'Calculating...' : 'Estimate Fare'}
                        </Text>
                    </View>
                </TouchableOpacity>

                {routeHook.route && (
                    <View style={styles.fareDisplay}>
                        <View style={styles.fareDisplayHeader}>
                            <Ionicons name="navigate-outline" size={20} color={Colors.primary} />
                            <Text style={styles.fareLabel}>Route Info</Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                            <Text style={styles.fareAmount}>{(routeHook.route.distanceMeters / 1000).toFixed(1)} km</Text>
                            <Text style={styles.fareAmount}>{Math.ceil(routeHook.route.durationSeconds / 60)} min</Text>
                        </View>
                    </View>
                )}

                {estimatedFare && (
                    <View style={styles.fareDisplay}>
                        <View style={styles.fareDisplayHeader}>
                            <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                            <Text style={styles.fareLabel}>Estimated Fare</Text>
                        </View>
                        <Text style={styles.fareAmount}>₹{estimatedFare.amount.toFixed(2)}</Text>
                        <Text style={styles.fareNote}>*Final fare may vary based on actual distance</Text>
                    </View>
                )}
            </View>
        );
    };

    const renderCabSelection = () => {
        return (
            <View>
                <View style={styles.compactHeader}>
                    <Text style={styles.compactSubtitle}>
                        {selectedCabType ? `Selected: ${selectedCabType.name}` : 'Choose your cab type'}
                    </Text>
                </View>
                <View style={styles.compactVehicleGrid}>
                    {CAB_TYPES.map((cab) => (
                        <TouchableOpacity
                            key={cab.id}
                            style={[styles.compactVehicleCard, selectedCabType?.id === cab.id ? styles.compactVehicleCardActive : null]}
                            onPress={() => { setSelectedCabType(cab); setStep(2); }}
                        >
                            <Image source={cab.iconSource} style={styles.compactVehicleIcon} resizeMode="contain" />
                            <View style={styles.compactVehicleContent}>
                                <Text style={[styles.compactVehicleName, selectedCabType?.id === cab.id ? styles.compactVehicleNameActive : null]}>
                                    {cab.name}
                                </Text>
                                <View style={styles.compactVehicleSpecs}>
                                    <View style={styles.compactSpecItem}>
                                        <Ionicons name="people-outline" size={14} color={Colors.mutedText} />
                                        <Text style={styles.compactSpecText}>{cab.seats} seats</Text>
                                    </View>
                                    <View style={styles.compactSpecItem}>
                                        <Ionicons name="speedometer-outline" size={14} color={Colors.mutedText} />
                                        <Text style={styles.compactSpecText}>₹{cab.baseFare}+₹{cab.perKmRate}/km</Text>
                                    </View>
                                </View>
                            </View>
                            {selectedCabType?.id === cab.id && (
                                <View style={styles.compactSelectedIndicator}>
                                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                </View>
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    const renderTimeline = () => {
        const steps = ['Select Service', 'Enter Details', 'Review'];
        return (
            <View>
                {/* Bullets row with left/right half connectors to keep bullet centered over label */}
                <View style={styles.timelineRow}>
                    {steps.map((label, idx) => (
                        <View key={`bullet-${label}`} style={styles.timelineStep}>
                            {/* left connector */}
                            {idx > 0 ? (
                                <View style={[styles.connectorHalf, idx - 1 < step ? styles.connectorActive : null]} />
                            ) : <View style={styles.connectorHalfEmpty} />}
                            {/* bullet */}
                            <View style={[styles.bullet, idx <= step ? styles.bulletActive : null]} />
                            {/* right connector */}
                            {idx < steps.length - 1 ? (
                                <View style={[styles.connectorHalf, idx < step ? styles.connectorActive : null]} />
                            ) : <View style={styles.connectorHalfEmpty} />}
                        </View>
                    ))}
                </View>
                {/* Labels row aligned under bullets */}
                <View style={styles.timelineLabels}>
                    {steps.map((label, idx) => (
                        <View key={`label-${label}`} style={styles.labelItem}>
                            <Text style={[styles.bulletLabel, idx === step ? styles.bulletLabelActive : null]}>{label}</Text>
                        </View>
                    ))}
                </View>
            </View>
        );
    };

    const submit = async () => {
        if (submittingRef.current) return;
        submittingRef.current = true;
        try {
            const { pickup, delivery } = contextRef.current;
            if (!pickup || !delivery) { Alert.alert('Missing', 'Select pickup and delivery first'); submittingRef.current = false; return; }

            // Distance limit check
            const maxKm = getDistanceLimit(service);
            if (maxKm) {
                const distKm = haversineKm(pickup, delivery);
                if (distKm > maxKm) {
                    const msg = getDistanceLimitMessage(service);
                    Alert.alert('Distance Exceeded', msg || `This service is limited to ${maxKm}km. Your distance: ${distKm.toFixed(1)}km.`);
                    return;
                }
            }

            setLoading(true);
            if (service === 'local_parcel') {
                if (!parcelForm.size || !parcelForm.receiverName || !parcelForm.receiverContact) {
                    Alert.alert('Missing fields', 'Please fill all required fields'); setLoading(false); return;
                }
                if (!validateName(parcelForm.receiverName)) {
                    Alert.alert('Invalid Name', 'Receiver name must be at least 2 characters'); setLoading(false); return;
                }
                if (!validatePhone(parcelForm.receiverContact)) {
                    Alert.alert('Invalid Phone', 'Phone number must have at least 10 digits'); setLoading(false); return;
                }
                if (!parcelForm.contentTypes || parcelForm.contentTypes.length === 0) {
                    Alert.alert('Missing content', 'Please select at least one content type'); setLoading(false); return;
                }
                let fare = 0;
                try {
                    const res = await estimateParcelFare({ pickup, delivery, vehicleType: 'bike' });
                    fare = res.fare;
                } catch {
                    const km = haversineKm(pickup, delivery);
                    fare = estimateFareKm(km, 'bike');
                }
                const payload = {
                    pickup,
                    delivery,
                    package: {
                        name: 'Local Parcel',
                        size: parcelForm.size,
                        weight: 0, // Default weight since input is removed
                        description: parcelForm.contentTypes?.join(', ') || '', // Convert array to comma-separated string
                        contentTypes: parcelForm.contentTypes || [], // Keep as array for backend
                        value: parseFloat(parcelForm.value || '0'),
                        containerType: parcelForm.containerType,
                    },
                    receiverName: parcelForm.receiverName,
                    receiverContact: parcelForm.receiverContact,
                    vehicleType: 'bike',
                    fareEstimate: fare || 0,
                    serviceName: 'Local Parcel',
                };
                const created = await createParcel(payload);
                onSuccess && onSuccess({ type: 'parcel', id: created?._id });
                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                // keep internal state in sync
                contextRef.current.delivery = null;
                setAddressUpdateTrigger(prev => prev + 1);
                showToast.success('Parcel Booked', 'Your local parcel delivery has been confirmed.');
                close();
            } else if (service === 'all_india_parcel') {
                const weightNum = Number(allIndiaForm.weight) || 0;
                if (!allIndiaForm.weight || !allIndiaForm.senderName || !allIndiaForm.senderPhone || !allIndiaForm.receiverName || !allIndiaForm.receiverPhone) {
                    Alert.alert('Missing fields', 'Fill all required fields'); setLoading(false); return;
                }
                if (!validateName(allIndiaForm.senderName)) {
                    Alert.alert('Invalid Sender Name', 'Sender name must be at least 2 characters'); setLoading(false); return;
                }
                if (!validatePhone(allIndiaForm.senderPhone)) {
                    Alert.alert('Invalid Sender Phone', 'Sender phone number must have at least 10 digits'); setLoading(false); return;
                }
                if (!validateName(allIndiaForm.receiverName)) {
                    Alert.alert('Invalid Receiver Name', 'Receiver name must be at least 2 characters'); setLoading(false); return;
                }
                if (!validatePhone(allIndiaForm.receiverPhone)) {
                    Alert.alert('Invalid Receiver Phone', 'Receiver phone number must have at least 10 digits'); setLoading(false); return;
                }
                if (!validateWeight(allIndiaForm.weight)) {
                    Alert.alert('Invalid weight', 'Weight must be between 0.1 and 50 kg.'); setLoading(false); return;
                }

                if (!allIndiaForm.contentTypes || allIndiaForm.contentTypes.length === 0) {
                    Alert.alert('Missing content', 'Please select at least one content type'); setLoading(false); return;
                }
                const km = haversineKm(pickup, delivery);
                const kmFare = estimateFareKm(km, 'truck', allIndiaForm.typeOfDelivery);
                const payload = {
                    pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address },
                    delivery: { lat: delivery.lat, lng: delivery.lng, address: delivery.address },
                    package: {
                        name: 'All India Parcel',
                        size: allIndiaForm.dimensions || 'standard',
                        // Save weight as a string like "12kg" or "450g"
                        weight: `${allIndiaForm.weight}${allIndiaForm.weightUnit || 'kg'}`,
                        description: allIndiaForm.contentTypes?.join(', ') || '',
                        contentTypes: allIndiaForm.contentTypes || [],
                        containerType: allIndiaForm.containerType || '',
                        length: parseFloat(allIndiaForm.length || '0'),
                        width: parseFloat(allIndiaForm.width || '0'),
                        height: parseFloat(allIndiaForm.height || '0')
                    },
                    senderName: allIndiaForm.senderName,
                    senderContact: allIndiaForm.senderPhone,
                    receiverName: allIndiaForm.receiverName,
                    receiverContact: allIndiaForm.receiverPhone,
                    vehicleType: 'admin',
                    typeOfDelivery: allIndiaForm.typeOfDelivery,
                    fareEstimate: kmFare || 0,
                    serviceName: 'All India Parcel',
                };
                const created = await createParcel(payload);
                onSuccess && onSuccess({ type: 'parcel', id: created?._id });
                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                contextRef.current.delivery = null;
                setAddressUpdateTrigger(prev => prev + 1);
                showToast.success('Parcel Booked', 'Your All India Parcel delivery has been confirmed.');
                close();
            } else if (service === 'bike' || service === 'cab') {
                const vehicleType = service;
                let fare = 0, distanceKm = 0;
                try {
                    const res = await estimateTransport({ pickup, destination: delivery, vehicleType });
                    fare = res.fare; distanceKm = res.distanceKm;
                } catch {
                    const km = haversineKm(pickup, delivery);
                    distanceKm = km;
                    if (service === 'cab' && selectedCabType) {
                        fare = selectedCabType.baseFare + (km * selectedCabType.perKmRate);
                    } else {
                        fare = estimateFareKm(km, vehicleType);
                    }
                }
                const serviceNameMap = {
                    'bike': 'Bike Ride',
                    'cab': selectedCabType?.name || 'Cab Booking'
                };
                const created = await createTransport({
                    pickup,
                    destination: delivery,
                    vehicleType,
                    vehicleSubType: selectedCabType?.name,
                    fareEstimate: fare || 0,
                    distanceKm: distanceKm || 0,
                    serviceName: serviceNameMap[vehicleType] || vehicleType,
                });
                // Start waiting screen instead of navigating immediately
                if (created?._id) {
                    setPendingTransportId(created._id);
                    setWaitingForCaptain(true);

                    // Reset search stats
                    setNearbyCaptains(null);
                    setTotalNotified(null);
                    setRejections(0);

                    // Set up real-time WebSocket listener
                    getSocketAsync().then((socket) => {
                        if (!socket) return;
                        socket.emit('user:subscribe-ride', { rideId: created._id });

                        // Listen for nearby captain / rejection updates
                        const handleSearchUpdate = (payload) => {
                            if (payload?.tripId === created._id) {
                                if (payload.nearbyCaptains != null) setNearbyCaptains(payload.nearbyCaptains);
                                if (payload.totalNotified != null) setTotalNotified(payload.totalNotified);
                                if (payload.rejections != null) setRejections(payload.rejections);
                            }
                        };
                        searchUpdateRef.current = handleSearchUpdate;
                        socket.on('ride:search-update', handleSearchUpdate);

                        const handleAcceptedRealTime = (payload) => {
                            if (payload?.ride?._id === created._id) {
                                cleanupSocketListener(created._id);
                                if (pollingRef.current) {
                                    clearInterval(pollingRef.current);
                                    pollingRef.current = null;
                                }
                                setWaitingForCaptain(false);
                                showToast.success('Ride Confirmed', 'A captain has accepted your request. Your ride is confirmed!');
                                onSuccess && onSuccess({ type: 'transport', id: created._id });
                                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                                contextRef.current.delivery = null;
                                setAddressUpdateTrigger(prev => prev + 1);
                                close();
                            }
                        };

                        socketListenerRef.current = handleAcceptedRealTime;
                        socket.on('ride-accepted', handleAcceptedRealTime);

                        // Listen for ride cancellation (e.g. admin/system cancel)
                        const handleCancelledRealTime = (payload) => {
                            if (payload?.rideId === created._id) {
                                cleanupSocketListener(created._id);
                                if (pollingRef.current) {
                                    clearInterval(pollingRef.current);
                                    pollingRef.current = null;
                                }
                                setWaitingForCaptain(false);
                                setPendingTransportId(null);
                                showToast.warning('Ride Cancelled', 'Your ride request has been cancelled.');
                                close();
                            }
                        };
                        cancelledListenerRef.current = handleCancelledRealTime;
                        socket.on('ride-cancelled', handleCancelledRealTime);
                    });

                    // begin polling for acceptance as fallback
                    if (pollingRef.current) clearInterval(pollingRef.current);
                    pollingRef.current = setInterval(async () => {
                        try {
                            const ride = await getTransportById(created._id);
                            const status = ride?.status || ride?.data?.status;
                            if (status && (status === 'accepted' || status === 'assigned' || status === 'ongoing' || status === 'started')) {
                                cleanupSocketListener(created._id);
                                clearInterval(pollingRef.current);
                                pollingRef.current = null;
                                setWaitingForCaptain(false);
                                showToast.success('Ride Confirmed', 'A captain has accepted your request. Your ride is confirmed!');
                                onSuccess && onSuccess({ type: 'transport', id: created._id });
                                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                                contextRef.current.delivery = null;
                                setAddressUpdateTrigger(prev => prev + 1);
                                close();
                            }
                        } catch (e) {
                            // keep waiting; network hiccups are ignored
                        }
                    }, 3000);
                } else {
                    showToast.success('Ride Booked', 'Your request has been placed.');
                }
            } else if (service === 'truck') {
                if (!selectedTruckVehicle) {
                    Alert.alert('Missing Vehicle', 'Please select a truck vehicle'); setLoading(false); return;
                }
                const { receiverName, receiverPhone } = truckForm;
                if (!receiverName || !receiverPhone) {
                    Alert.alert('Missing fields', 'Please enter receiver details'); setLoading(false); return;
                }
                if (!validateName(receiverName)) {
                    Alert.alert('Invalid Name', 'Receiver name must be at least 2 characters'); setLoading(false); return;
                }
                if (!validatePhone(receiverPhone)) {
                    Alert.alert('Invalid Phone', 'Phone number must have at least 10 digits'); setLoading(false); return;
                }

                const km = haversineKm(pickup, delivery);
                const fare = selectedTruckVehicle.baseFare + (km * selectedTruckVehicle.perKmRate);
                const payload = {
                    pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address },
                    delivery: { lat: delivery.lat, lng: delivery.lng, address: delivery.address },
                    package: {
                        name: 'Truck Booking',
                        size: 'standard',
                        weight: 0,
                        description: 'Truck booking service',
                        contentTypes: [],
                        containerType: '',
                        vehicleType: selectedTruckVehicle.id,
                        vehicleName: selectedTruckVehicle.name,
                        vehicleCapacity: selectedTruckVehicle.capacityPayloadKg
                    },
                    receiverName,
                    receiverContact: receiverPhone,
                    vehicleType: 'truck',
                    vehicleSubType: selectedTruckVehicle.name,
                    fareEstimate: fare,
                    serviceName: 'Truck Booking',
                };
                const created = await createParcel(payload);
                onSuccess && onSuccess({ type: 'parcel', id: created?._id });
                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                contextRef.current.delivery = null;
                setAddressUpdateTrigger(prev => prev + 1);
                showToast.success('Ride Booked', `Your ${selectedTruckVehicle.name} delivery has been confirmed.`);
                close();
            } else if (service === 'packers') {
                const { receiverName, receiverPhone, receiverAddress, additionalNotes } = packersForm;
                if (!receiverName || !receiverPhone) {
                    Alert.alert('Missing fields', 'Please enter receiver name and phone number');
                    setLoading(false);
                    return;
                }
                if (!validateName(receiverName)) {
                    Alert.alert('Invalid Name', 'Receiver name must be at least 2 characters'); setLoading(false); return;
                }
                if (!validatePhone(receiverPhone)) {
                    Alert.alert('Invalid Phone', 'Phone number must have at least 10 digits'); setLoading(false); return;
                }

                const totalItems = getTotalSelectedItems();
                if (totalItems === 0) {
                    Alert.alert('No items selected', 'Please select at least one item to move');
                    setLoading(false);
                    return;
                }

                // Get server-side estimate to keep parity with backend
                let fare = 0;
                try {
                    const res = await estimatePackers({ pickup, delivery, selectedItems });
                    fare = res.fare;
                } catch (e) {
                    const km = haversineKm(pickup, delivery);
                    const baseFare = 2000;
                    const itemFare = totalItems * 150;
                    const distanceFare = km * 25;
                    fare = baseFare + itemFare + distanceFare;
                }

                // Create items description
                const itemsDescription = Object.entries(selectedItems)
                    .map(([itemId, qty]) => {
                        const item = HOUSEHOLD_ITEMS.find(i => i.id === itemId);
                        return `${qty} ${item?.name}`;
                    })
                    .join(', ');

                const payload = {
                    pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address },
                    delivery: { lat: delivery.lat, lng: delivery.lng, address: delivery.address },
                    receiverName,
                    receiverContact: receiverPhone,
                    receiverAddress: receiverAddress || delivery.address,
                    additionalNotes,
                    selectedItems,
                    fareEstimate: fare,
                    serviceName: 'Packers & Movers',
                };

                const created = await createPackersBooking(payload);
                onSuccess && onSuccess({ type: 'packers', id: created?._id });
                if (onAddressEdit) { try { onAddressEdit('delivery', { lat: null, lng: null, address: '' }); } catch (_) { } }
                contextRef.current.delivery = null;
                setAddressUpdateTrigger(prev => prev + 1);
                showToast.success('Service Request Submitted', 'Your Packers & Movers delivery has been confirmed.');
                try {
                    const { router } = require('expo-router');
                    // navigate to packers tracking
                    router.push({ pathname: '/packers-tracking', params: { id: created?._id } });
                } catch (e) {
                    // fallback to closing drawer if router not available
                    close();
                }
            }
        } catch (e) {
            Alert.alert('Failed', e.message || 'Please try again');
        } finally {
            setLoading(false);
            submittingRef.current = false;
        }
    };

    const renderDetails = () => {
        if (service === 'local_parcel') {
            return (
                <TouchableOpacity
                    style={styles.formContainer}
                    activeOpacity={1}
                    onPress={closeAllDrawers}
                >
                    <View>
                        {/* Container Type Drawer Selector - Moved to top */}
                        {renderDrawerSelector(
                            'Container Type',
                            drawerStates.containerOpen,
                            () => toggleDrawer('containerOpen'),
                            CONTAINER_TYPES,
                            parcelForm.containerType,
                            selectContainer,
                            'archive-outline'
                        )}
                        {parcelForm.containerType === 'Custom' && (
                            <TextInput
                                style={styles.input}
                                placeholder="Specify container details"
                                placeholderTextColor="#C0C0C0"
                                value={parcelForm.customContainer || ''}
                                onChangeText={(t) => setParcelForm((s) => ({ ...s, customContainer: t }))}
                                onFocus={handleInputFocus}
                            />
                        )}

                        {/* Package Category Drawer Selector */}
                        {/* Package Category removed per requirement */}

                        {/* Package Content Selection Button */}
                        <Text style={styles.fieldLabel}>Package Content</Text>
                        <TouchableOpacity
                            style={styles.contentSelectionButton}
                            onPress={() => openContentModal('local')}
                        >
                            <View style={styles.contentSelectionButtonContent}>
                                <Ionicons
                                    name="cube-outline"
                                    size={20}
                                    color={(parcelForm.contentTypes && parcelForm.contentTypes.length > 0) ? Colors.primary : '#94A3B8'}
                                />
                                <Text style={[
                                    styles.contentSelectionButtonText,
                                    (!parcelForm.contentTypes || parcelForm.contentTypes.length === 0) && styles.contentSelectionButtonTextPlaceholder
                                ]}>
                                    {parcelForm.contentTypes && parcelForm.contentTypes.length > 0
                                        ? `${parcelForm.contentTypes.length} content type${parcelForm.contentTypes.length > 1 ? 's' : ''} selected`
                                        : 'Select package content'
                                    }
                                </Text>
                                <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                            </View>
                        </TouchableOpacity>

                        {/* Selected Content Summary */}
                        {parcelForm.contentTypes && parcelForm.contentTypes.length > 0 && (
                            <View style={styles.selectedContentSummary}>
                                <Text style={styles.selectedContentTitle}>
                                    Selected: {parcelForm.contentTypes.length} content type{parcelForm.contentTypes.length > 1 ? 's' : ''}
                                </Text>
                                <View style={styles.selectedContentTags}>
                                    {parcelForm.contentTypes.map((contentKey) => {
                                        const content = PACKAGE_CONTENTS.find(c => c.key === contentKey);
                                        return (
                                            <View key={contentKey} style={styles.selectedContentTag}>
                                                <Ionicons name={content?.icon} size={14} color={Colors.primary} />
                                                <Text style={styles.selectedContentTagText}>{content?.label}</Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            </View>
                        )}
                        {parcelForm.contentTypes?.includes('Other') && (
                            <TextInput
                                style={styles.input}
                                placeholder="Describe other content"
                                placeholderTextColor="#C0C0C0"
                                value={parcelForm.otherContentText || ''}
                                onChangeText={(t) => setParcelForm((s) => ({ ...s, otherContentText: t }))}
                                onFocus={handleInputFocus}
                            />
                        )}

                        {/* Package Size Drawer Selector */}
                        {renderDrawerSelector(
                            'Package Size',
                            drawerStates.sizeOpen,
                            () => toggleDrawer('sizeOpen'),
                            PACKAGE_SIZES,
                            parcelForm.size,
                            selectSize,
                            'resize-outline'
                        )}

                        {/* Declared Value */}
                        <Text style={styles.fieldLabel}>Declared Value (₹)</Text>
                        <TextInput
                            style={[
                                styles.input,
                                parcelForm.value && !validateDeclaredValue(parcelForm.value) ? styles.inputError : null
                            ]}
                            placeholder="Declared Value (₹)"
                            placeholderTextColor="#C0C0C0"
                            keyboardType="numeric"
                            value={parcelForm.value}
                            onChangeText={(t) => {
                                const formatted = formatNumericInput(t);
                                setParcelForm((s) => ({ ...s, value: formatted }));
                            }}
                            onFocus={handleInputFocus}
                            maxLength={10}
                        />
                        {parcelForm.value && !validateDeclaredValue(parcelForm.value) && (
                            <Text style={styles.errorText}>Please enter a valid amount</Text>
                        )}

                        {/* Receiver Details */}
                        <Text style={styles.sectionTitle}>Receiver Details</Text>
                        <Text style={styles.fieldLabel}>Receiver Name</Text>
                        <TextInput
                            style={[
                                styles.input,
                                parcelForm.receiverName && !validateName(parcelForm.receiverName) ? styles.inputError : null
                            ]}
                            placeholder="Receiver Name"
                            placeholderTextColor="#C0C0C0"
                            value={parcelForm.receiverName}
                            onChangeText={(t) => setParcelForm((s) => ({ ...s, receiverName: t }))}
                            onFocus={handleInputFocus}
                            maxLength={50}
                        />
                        {parcelForm.receiverName && !validateName(parcelForm.receiverName) && (
                            <Text style={styles.errorText}>Name must be at least 2 characters</Text>
                        )}

                        <Text style={styles.fieldLabel}>Receiver Contact</Text>
                        <View style={styles.phoneInputContainer}>
                            <Text style={styles.phonePrefix}>+91</Text>
                            <TextInput
                                style={[
                                    styles.phoneInput,
                                    parcelForm.receiverContact && !validatePhone(parcelForm.receiverContact) ? styles.inputError : null
                                ]}
                                placeholder="10-digit number"
                                placeholderTextColor="#C0C0C0"
                                keyboardType="phone-pad"
                                value={parcelForm.receiverContact}
                                onChangeText={(t) => {
                                    const formatted = formatPhoneInput(t);
                                    setParcelForm((s) => ({ ...s, receiverContact: formatted }));
                                }}
                                onFocus={handleInputFocus}
                                maxLength={10}
                            />
                        </View>
                        {parcelForm.receiverContact && !validatePhone(parcelForm.receiverContact) && (
                            <Text style={styles.errorText}>Phone number must have at least 10 digits</Text>
                        )}
                    </View>
                </TouchableOpacity>
            );
        }
        if (service === 'all_india_parcel') {
            return (
                <TouchableOpacity
                    style={styles.formContainer}
                    activeOpacity={1}
                    onPress={closeAllAllIndiaDrawers}
                >
                    <View>
                        {/* Enhanced Package Details */}
                        <View style={styles.enhancedSection}>
                            <Text style={styles.enhancedSectionTitle}>Package Details</Text>

                            {/* Container Type - Moved to top */}
                            {renderDrawerSelector(
                                'Container Type',
                                allIndiaDrawerStates.containerOpen,
                                () => toggleAllIndiaDrawer('containerOpen'),
                                CONTAINER_TYPES,
                                allIndiaForm.containerType,
                                selectAllIndiaContainer,
                                'archive-outline'
                            )}
                            {allIndiaForm.containerType === 'Custom' && (
                                <TextInput
                                    style={styles.input}
                                    placeholder="Specify container details"
                                    placeholderTextColor="#C0C0C0"
                                    value={allIndiaForm.customContainer || ''}
                                    onChangeText={(t) => setAllIndiaForm((s) => ({ ...s, customContainer: t }))}
                                />
                            )}

                            {/* Package Category removed per requirement */}

                            {/* Weight Input */}
                            <Text style={styles.fieldLabel}>Weight</Text>
                            <View style={styles.weightInputContainer}>
                                <TextInput
                                    style={[
                                        styles.weightInput,
                                        allIndiaForm.weight && !validateWeight(allIndiaForm.weight) ? styles.inputError : null
                                    ]}
                                    value={allIndiaForm.weight}
                                    onChangeText={(text) => {
                                        const formatted = formatNumericInput(text);
                                        setAllIndiaForm((s) => ({ ...s, weight: formatted }));
                                    }}
                                    placeholder="Enter weight"
                                    placeholderTextColor="#C0C0C0"
                                    keyboardType="numeric"
                                    maxLength={10}
                                />
                                <View style={styles.weightUnitSelector}>
                                    <TouchableOpacity
                                        style={[
                                            styles.weightUnitButton,
                                            allIndiaForm.weightUnit === 'kg' ? styles.weightUnitButtonActive : null
                                        ]}
                                        onPress={() => setAllIndiaForm((s) => ({ ...s, weightUnit: 'kg' }))}
                                    >
                                        <Text style={[
                                            styles.weightUnitText,
                                            allIndiaForm.weightUnit === 'kg' ? styles.weightUnitTextActive : null
                                        ]}>kg</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[
                                            styles.weightUnitButton,
                                            allIndiaForm.weightUnit === 'g' ? styles.weightUnitButtonActive : null
                                        ]}
                                        onPress={() => setAllIndiaForm((s) => ({ ...s, weightUnit: 'g' }))}
                                    >
                                        <Text style={[
                                            styles.weightUnitText,
                                            allIndiaForm.weightUnit === 'g' ? styles.weightUnitTextActive : null
                                        ]}>g</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                            {allIndiaForm.weight && !validateWeight(allIndiaForm.weight) && (
                                <Text style={styles.errorText}>Weight must be greater than 0</Text>
                            )}

                            {/* Content Types Selection Button */}
                            <Text style={styles.fieldLabel}>Content Types</Text>
                            <TouchableOpacity
                                style={styles.contentSelectionButton}
                                onPress={() => openContentModal('allIndia')}
                            >
                                <View style={styles.contentSelectionButtonContent}>
                                    <Ionicons
                                        name="cube-outline"
                                        size={20}
                                        color={(allIndiaForm.contentTypes && allIndiaForm.contentTypes.length > 0) ? Colors.primary : '#94A3B8'}
                                    />
                                    <Text style={[
                                        styles.contentSelectionButtonText,
                                        (!allIndiaForm.contentTypes || allIndiaForm.contentTypes.length === 0) && styles.contentSelectionButtonTextPlaceholder
                                    ]}>
                                        {allIndiaForm.contentTypes && allIndiaForm.contentTypes.length > 0
                                            ? `${allIndiaForm.contentTypes.length} content type${allIndiaForm.contentTypes.length > 1 ? 's' : ''} selected`
                                            : 'Select content types'
                                        }
                                    </Text>
                                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                                </View>
                            </TouchableOpacity>

                            {/* Selected Content Summary */}
                            {allIndiaForm.contentTypes && allIndiaForm.contentTypes.length > 0 && (
                                <View style={styles.selectedContentSummary}>
                                    <Text style={styles.selectedContentTitle}>
                                        Selected: {allIndiaForm.contentTypes.length} content type{allIndiaForm.contentTypes.length > 1 ? 's' : ''}
                                    </Text>
                                    <View style={styles.selectedContentTags}>
                                        {allIndiaForm.contentTypes.map((contentKey) => {
                                            const content = PACKAGE_CONTENTS.find(c => c.key === contentKey);
                                            return (
                                                <View key={contentKey} style={styles.selectedContentTag}>
                                                    <Ionicons name={content?.icon} size={14} color={Colors.primary} />
                                                    <Text style={styles.selectedContentTagText}>{content?.label}</Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            )}
                            {allIndiaForm.contentTypes?.includes('Other') && (
                                <TextInput
                                    style={styles.input}
                                    placeholder="Describe other content"
                                    placeholderTextColor="#C0C0C0"
                                    value={allIndiaForm.otherContentText || ''}
                                    onChangeText={(t) => setAllIndiaForm((s) => ({ ...s, otherContentText: t }))}
                                />
                            )}

                            {/* Package Size removed per requirement */}

                            {/* Dimensions - Badge Display */}
                            <Text style={styles.fieldLabel}>Dimensions</Text>
                            <View style={styles.dimensionsBadgeContainer}>
                                <View style={styles.dimensionsBadge}>
                                    <Ionicons name="resize-outline" size={16} color={Colors.primary} />
                                    <Text style={styles.dimensionsBadgeText}>
                                        {allIndiaForm.dimensions || 'Fill dimensions below'}
                                    </Text>
                                </View>
                            </View>

                            {/* Individual Dimensions */}
                            <View style={styles.dimensionsRow}>
                                <View style={styles.dimensionInput}>
                                    <Text style={styles.fieldLabel}>Length (cm)</Text>
                                    <TextInput
                                        style={[
                                            styles.input,
                                            allIndiaForm.length && !validateDimension(allIndiaForm.length) ? styles.inputError : null
                                        ]}
                                        placeholder="Length"
                                        placeholderTextColor="#C0C0C0"
                                        keyboardType="numeric"
                                        value={allIndiaForm.length}
                                        onChangeText={(t) => {
                                            const formatted = formatNumericInput(t);
                                            setAllIndiaForm((s) => ({ ...s, length: formatted }));
                                        }}
                                        maxLength={6}
                                    />
                                    {allIndiaForm.length && !validateDimension(allIndiaForm.length) && (
                                        <Text style={[styles.errorText, styles.errorTextSmall]}>Invalid</Text>
                                    )}
                                </View>
                                <View style={styles.dimensionInput}>
                                    <Text style={styles.fieldLabel}>Width (cm)</Text>
                                    <TextInput
                                        style={[
                                            styles.input,
                                            allIndiaForm.width && !validateDimension(allIndiaForm.width) ? styles.inputError : null
                                        ]}
                                        placeholder="Width"
                                        placeholderTextColor="#C0C0C0"
                                        keyboardType="numeric"
                                        value={allIndiaForm.width}
                                        onChangeText={(t) => {
                                            const formatted = formatNumericInput(t);
                                            setAllIndiaForm((s) => ({ ...s, width: formatted }));
                                        }}
                                        maxLength={6}
                                    />
                                    {allIndiaForm.width && !validateDimension(allIndiaForm.width) && (
                                        <Text style={[styles.errorText, styles.errorTextSmall]}>Invalid</Text>
                                    )}
                                </View>
                                <View style={styles.dimensionInput}>
                                    <Text style={styles.fieldLabel}>Height (cm)</Text>
                                    <TextInput
                                        style={[
                                            styles.input,
                                            allIndiaForm.height && !validateDimension(allIndiaForm.height) ? styles.inputError : null
                                        ]}
                                        placeholder="Height"
                                        placeholderTextColor="#C0C0C0"
                                        keyboardType="numeric"
                                        value={allIndiaForm.height}
                                        onChangeText={(t) => {
                                            const formatted = formatNumericInput(t);
                                            setAllIndiaForm((s) => ({ ...s, height: formatted }));
                                        }}
                                        maxLength={6}
                                    />
                                    {allIndiaForm.height && !validateDimension(allIndiaForm.height) && (
                                        <Text style={[styles.errorText, styles.errorTextSmall]}>Invalid</Text>
                                    )}
                                </View>
                            </View>
                        </View>

                        {/* Enhanced Sender Details */}
                        <View style={styles.enhancedSection}>
                            <Text style={styles.enhancedSectionTitle}>Sender Details</Text>

                            <Text style={styles.fieldLabel}>Sender Name</Text>
                            <TextInput
                                style={[
                                    styles.input,
                                    allIndiaForm.senderName && !validateName(allIndiaForm.senderName) ? styles.inputError : null
                                ]}
                                placeholder="Sender Name"
                                placeholderTextColor="#C0C0C0"
                                value={allIndiaForm.senderName}
                                onChangeText={(t) => setAllIndiaForm((s) => ({ ...s, senderName: t }))}
                                maxLength={50}
                            />
                            {allIndiaForm.senderName && !validateName(allIndiaForm.senderName) && (
                                <Text style={styles.errorText}>Name must be at least 2 characters</Text>
                            )}

                            <Text style={styles.fieldLabel}>Sender Phone</Text>
                            <View style={styles.phoneInputContainer}>
                                <Text style={styles.phonePrefix}>+91</Text>
                                <TextInput
                                    style={[
                                        styles.phoneInput,
                                        allIndiaForm.senderPhone && !validatePhone(allIndiaForm.senderPhone) ? styles.inputError : null
                                    ]}
                                    placeholder="10-digit number"
                                    placeholderTextColor="#C0C0C0"
                                    keyboardType="phone-pad"
                                    value={allIndiaForm.senderPhone}
                                    onChangeText={(t) => {
                                        const formatted = formatPhoneInput(t);
                                        setAllIndiaForm((s) => ({ ...s, senderPhone: formatted }));
                                    }}
                                    maxLength={10}
                                />
                            </View>
                            {allIndiaForm.senderPhone && !validatePhone(allIndiaForm.senderPhone) && (
                                <Text style={styles.errorText}>Phone number must have at least 10 digits</Text>
                            )}
                        </View>

                        {/* Enhanced Receiver Details */}
                        <View style={styles.enhancedSection}>
                            <Text style={styles.enhancedSectionTitle}>Receiver Details</Text>

                            <Text style={styles.fieldLabel}>Receiver Name</Text>
                            <TextInput
                                style={[
                                    styles.input,
                                    allIndiaForm.receiverName && !validateName(allIndiaForm.receiverName) ? styles.inputError : null
                                ]}
                                placeholder="Receiver Name"
                                placeholderTextColor="#C0C0C0"
                                value={allIndiaForm.receiverName}
                                onChangeText={(t) => setAllIndiaForm((s) => ({ ...s, receiverName: t }))}
                                maxLength={50}
                            />
                            {allIndiaForm.receiverName && !validateName(allIndiaForm.receiverName) && (
                                <Text style={styles.errorText}>Name must be at least 2 characters</Text>
                            )}

                            <Text style={styles.fieldLabel}>Receiver Phone</Text>
                            <View style={styles.phoneInputContainer}>
                                <Text style={styles.phonePrefix}>+91</Text>
                                <TextInput
                                    style={[
                                        styles.phoneInput,
                                        allIndiaForm.receiverPhone && !validatePhone(allIndiaForm.receiverPhone) ? styles.inputError : null
                                    ]}
                                    placeholder="10-digit number"
                                    placeholderTextColor="#C0C0C0"
                                    keyboardType="phone-pad"
                                    value={allIndiaForm.receiverPhone}
                                    onChangeText={(t) => {
                                        const formatted = formatPhoneInput(t);
                                        setAllIndiaForm((s) => ({ ...s, receiverPhone: formatted }));
                                    }}
                                    maxLength={10}
                                />
                            </View>
                            {allIndiaForm.receiverPhone && !validatePhone(allIndiaForm.receiverPhone) && (
                                <Text style={styles.errorText}>Phone number must have at least 10 digits</Text>
                            )}
                        </View>

                        {/* Enhanced Delivery Type Selection */}
                        <View style={styles.enhancedSection}>
                            <Text style={styles.enhancedSectionTitle}>Delivery Options</Text>
                            <View style={styles.enhancedDeliveryTypeContainer}>
                                {[
                                    {
                                        key: 'standard',
                                        label: 'Standard Delivery',
                                        description: '3-5 days',
                                        icon: 'time-outline',
                                        color: '#10B981'
                                    },
                                    {
                                        key: 'express',
                                        label: 'Express Delivery',
                                        description: '1-2 days (+50%)',
                                        icon: 'flash-outline',
                                        color: Colors.primary
                                    }
                                ].map((option) => (
                                    <TouchableOpacity
                                        key={option.key}
                                        style={[
                                            styles.enhancedDeliveryTypeCard,
                                            allIndiaForm.typeOfDelivery === option.key ? styles.enhancedDeliveryTypeCardActive : null
                                        ]}
                                        onPress={() => setAllIndiaForm((s) => ({ ...s, typeOfDelivery: option.key }))}
                                    >
                                        <View style={[
                                            styles.enhancedDeliveryTypeIconContainer,
                                            { backgroundColor: allIndiaForm.typeOfDelivery === option.key ? option.color : '#F3F4F6' }
                                        ]}>
                                            <Ionicons
                                                name={option.icon}
                                                size={24}
                                                color={allIndiaForm.typeOfDelivery === option.key ? '#fff' : option.color}
                                            />
                                        </View>
                                        <View style={styles.enhancedDeliveryTypeContent}>
                                            <Text style={[
                                                styles.enhancedDeliveryTypeLabel,
                                                allIndiaForm.typeOfDelivery === option.key ? styles.enhancedDeliveryTypeLabelActive : null
                                            ]}>
                                                {option.label}
                                            </Text>
                                            <Text style={styles.enhancedDeliveryTypeDescription}>{option.description}</Text>
                                        </View>
                                        {allIndiaForm.typeOfDelivery === option.key && (
                                            <Ionicons name="checkmark-circle" size={24} color={option.color} />
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>
                </TouchableOpacity>
            );
        }
        if (service === 'truck') {
            if (truckStep === 0) {
                // Show vehicle selection
                return renderTruckVehicleSelection();
            } else if (truckStep === 1) {
                // Show receiver details form
                return (
                    <View>
                        <Text style={styles.fieldLabel}>Receiver Name *</Text>
                        <TextInput
                            style={[
                                styles.input,
                                truckForm.receiverName && !validateName(truckForm.receiverName) ? styles.inputError : null
                            ]}
                            placeholder="Enter receiver name"
                            placeholderTextColor="#C0C0C0"
                            value={truckForm.receiverName}
                            onChangeText={(t) => setTruckForm((s) => ({ ...s, receiverName: t }))}
                            maxLength={50}
                        />
                        {truckForm.receiverName && !validateName(truckForm.receiverName) && (
                            <Text style={styles.errorText}>Name must be at least 2 characters</Text>
                        )}

                        <Text style={styles.fieldLabel}>Receiver Phone *</Text>
                        <View style={styles.phoneInputContainer}>
                            <Text style={styles.phonePrefix}>+91</Text>
                            <TextInput
                                style={[
                                    styles.phoneInput,
                                    truckForm.receiverPhone && !validatePhone(truckForm.receiverPhone) ? styles.inputError : null
                                ]}
                                placeholder="10-digit number"
                                placeholderTextColor="#C0C0C0"
                                keyboardType="phone-pad"
                                value={truckForm.receiverPhone}
                                onChangeText={(t) => {
                                    const formatted = formatPhoneInput(t);
                                    setTruckForm((s) => ({ ...s, receiverPhone: formatted }));
                                }}
                                maxLength={10}
                            />
                        </View>
                        {truckForm.receiverPhone && !validatePhone(truckForm.receiverPhone) && (
                            <Text style={styles.errorText}>Phone number must have at least 10 digits</Text>
                        )}
                    </View>
                );
            }
        }
        if (service === 'bike') {
            // For bike, go directly to review
            return null;
        }
        if (service === 'cab') {
            // Show cab selection
            return renderCabSelection();
        }
        if (service === 'packers') {
            if (packersStep === 0) {
                return (
                    <View>
                        <Text style={styles.fieldLabel}>Receiver Name *</Text>
                        <TextInput
                            style={[
                                styles.input,
                                packersForm.receiverName && !validateName(packersForm.receiverName) ? styles.inputError : null
                            ]}
                            placeholder="Enter receiver name"
                            placeholderTextColor="#C0C0C0"
                            value={packersForm.receiverName}
                            onChangeText={(t) => setPackersForm((s) => ({ ...s, receiverName: t }))}
                            maxLength={50}
                        />
                        {packersForm.receiverName && !validateName(packersForm.receiverName) && (
                            <Text style={styles.errorText}>Name must be at least 2 characters</Text>
                        )}

                        <Text style={styles.fieldLabel}>Receiver Phone *</Text>
                        <View style={styles.phoneInputContainer}>
                            <Text style={styles.phonePrefix}>+91</Text>
                            <TextInput
                                style={[
                                    styles.phoneInput,
                                    packersForm.receiverPhone && !validatePhone(packersForm.receiverPhone) ? styles.inputError : null
                                ]}
                                placeholder="10-digit number"
                                placeholderTextColor="#C0C0C0"
                                keyboardType="phone-pad"
                                value={packersForm.receiverPhone}
                                onChangeText={(t) => {
                                    const formatted = formatPhoneInput(t);
                                    setPackersForm((s) => ({ ...s, receiverPhone: formatted }));
                                }}
                                maxLength={10}
                            />
                        </View>
                        {packersForm.receiverPhone && !validatePhone(packersForm.receiverPhone) && (
                            <Text style={styles.errorText}>Phone number must have at least 10 digits</Text>
                        )}

                        <Text style={styles.fieldLabel}>Receiver Address</Text>
                        <TextInput
                            style={[styles.input, styles.multiline]}
                            placeholder="Enter receiver address (optional)"
                            placeholderTextColor="#C0C0C0"
                            multiline
                            value={packersForm.receiverAddress}
                            onChangeText={(t) => setPackersForm((s) => ({ ...s, receiverAddress: t }))}
                        />

                        <Text style={styles.fieldLabel}>Additional Notes</Text>
                        <TextInput
                            style={[styles.input, styles.multiline]}
                            placeholder="Any special instructions (optional)"
                            placeholderTextColor="#C0C0C0"
                            multiline
                            value={packersForm.additionalNotes}
                            onChangeText={(t) => setPackersForm((s) => ({ ...s, additionalNotes: t }))}
                        />


                    </View>
                );
            } else if (packersStep === 1) {
                return (
                    <View>
                        {/* Search Bar */}
                        <View style={styles.searchContainer}>
                            <Ionicons name="search-outline" size={20} color={Colors.mutedText} style={styles.searchIcon} />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search items..."
                                placeholderTextColor="#C0C0C0"
                                value={itemSearchQuery}
                                onChangeText={setItemSearchQuery}
                            />
                        </View>

                        {/* Items Grid */}
                        <View style={styles.itemsGrid}>
                            {getFilteredItems().map((item) => (
                                <View key={item.id} style={styles.itemCard}>
                                    <View style={styles.itemCardContent}>
                                        <View style={styles.itemIconContainer}>
                                            <Ionicons name={item.icon} size={24} color={Colors.primary} />
                                        </View>
                                        <Text style={styles.itemName}>{item.name}</Text>
                                        <Text style={styles.itemCategory}>{item.category}</Text>
                                    </View>

                                    <View style={styles.quantitySelector}>
                                        <TouchableOpacity
                                            style={styles.quantityBtn}
                                            onPress={() => updateItemQuantity(item.id, -1)}
                                            disabled={!selectedItems[item.id]}
                                        >
                                            <Ionicons name="remove" size={16} color={selectedItems[item.id] ? Colors.primary : Colors.mutedText} />
                                        </TouchableOpacity>

                                        <Text style={styles.quantityText}>
                                            {selectedItems[item.id] || 0}
                                        </Text>

                                        <TouchableOpacity
                                            style={styles.quantityBtn}
                                            onPress={() => updateItemQuantity(item.id, 1)}
                                        >
                                            <Ionicons name="add" size={16} color={Colors.primary} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                        </View>

                        {/* Selected Items Summary */}
                        {getTotalSelectedItems() > 0 && (
                            <View style={styles.selectedItemsSummary}>
                                <Text style={styles.summaryTitle}>Selected Items: {getTotalSelectedItems()}</Text>
                            </View>
                        )}
                    </View>
                );
            }
        }
        return null;
    };

    const renderReview = () => {
        const { pickup, delivery } = contextRef.current || {};
        const getSizeWithWeight = (sizeKey) => {
            if (!sizeKey) return '';
            const opt = PACKAGE_SIZES.find(o => o.key === sizeKey);
            if (!opt) return sizeKey;
            return opt.key === 'S' ? 'S (0-2kg)'
                : opt.key === 'M' ? 'M (2-20kg)'
                    : opt.key === 'L' ? 'L (20-50kg)'
                        : opt.key === 'XL' ? 'XL (above 50kg)'
                            : opt.label || sizeKey;
        };
        const renderRow = (label, value) => (
            <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{label}</Text>
                <Text style={styles.reviewValue}>{value || '-'}</Text>
            </View>
        );

        return (
            <View>
                {/* Locations */}
                <View style={styles.reviewBox}>
                    <Text style={styles.sectionTitle}>Locations</Text>
                    <View style={styles.reviewLocationContainer}>
                        <View style={styles.reviewLocationIndicators}>
                            <View style={styles.reviewCirclePick} />
                            <View style={styles.reviewVertDash} />
                            <View style={styles.reviewCircleDrop} />
                        </View>
                        <View style={styles.reviewLocationContent}>
                            <View style={styles.reviewLocationRow}>
                                <Text style={styles.reviewLocationLabel}>Pickup</Text>
                                <Text style={styles.reviewLocationValue}>{pickup?.address || '-'}</Text>
                            </View>
                            <View style={styles.reviewLocationSeparator} />
                            <View style={styles.reviewLocationRow}>
                                <Text style={styles.reviewLocationLabel}>Delivery</Text>
                                <Text style={styles.reviewLocationValue}>{delivery?.address || '-'}</Text>
                            </View>
                        </View>
                    </View>
                </View>

                {service === 'local_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Package Details</Text>
                        {renderRow('Size', getSizeWithWeight(parcelForm.size) || '-')}
                        <View style={styles.divider} />
                        {renderRow('Container Type', parcelForm.containerType || '-')}
                        <View style={styles.divider} />
                        {renderRow('Content Types', parcelForm.contentTypes?.length > 0 ? parcelForm.contentTypes.join(', ') : 'None selected')}
                        <View style={styles.divider} />
                        {renderRow('Declared Value (₹)', parcelForm.value || '0')}
                        <View style={styles.divider} />
                        {renderRow('Vehicle Type', 'Bike')}
                    </View>
                )}

                {service === 'local_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Receiver Details</Text>
                        {renderRow('Name', parcelForm.receiverName)}
                        <View style={styles.divider} />
                        {renderRow('Contact', parcelForm.receiverContact)}
                    </View>
                )}

                {service === 'all_india_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Package Details</Text>
                        {renderRow('Size', getSizeWithWeight(allIndiaForm.size) || '-')}
                        <View style={styles.divider} />
                        {renderRow('Weight', allIndiaForm.weight ? `${allIndiaForm.weight}${allIndiaForm.weightUnit || 'kg'}` : '0')}
                        <View style={styles.divider} />
                        {renderRow('Container Type', allIndiaForm.containerType || '-')}
                        <View style={styles.divider} />
                        {renderRow('Content Types', allIndiaForm.contentTypes?.length > 0 ? allIndiaForm.contentTypes.join(', ') : 'None selected')}
                        <View style={styles.divider} />
                        {renderRow('Dimensions', allIndiaForm.dimensions || (allIndiaForm.length && allIndiaForm.width && allIndiaForm.height ? `${allIndiaForm.length}cm × ${allIndiaForm.width}cm × ${allIndiaForm.height}cm` : '-'))}
                        {Boolean(allIndiaForm.length) && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Length (cm)', allIndiaForm.length)}
                            </>
                        )}
                        {Boolean(allIndiaForm.width) && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Width (cm)', allIndiaForm.width)}
                            </>
                        )}
                        {Boolean(allIndiaForm.height) && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Height (cm)', allIndiaForm.height)}
                            </>
                        )}
                    </View>
                )}

                {service === 'all_india_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Sender Details</Text>
                        {renderRow('Name', allIndiaForm.senderName)}
                        <View style={styles.divider} />
                        {renderRow('Phone', allIndiaForm.senderPhone)}
                    </View>
                )}

                {service === 'all_india_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Receiver Details</Text>
                        {renderRow('Name', allIndiaForm.receiverName)}
                        <View style={styles.divider} />
                        {renderRow('Phone', allIndiaForm.receiverPhone)}
                    </View>
                )}

                {service === 'all_india_parcel' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Delivery Details</Text>
                        {renderRow('Delivery Type', allIndiaForm.typeOfDelivery === 'standard' ? 'Standard Delivery' : 'Express Delivery')}
                        <View style={styles.divider} />
                        {renderRow('Estimated Time', allIndiaForm.typeOfDelivery === 'standard' ? '3-5 days' : '1-2 days')}
                    </View>
                )}

                {(service === 'bike' || service === 'cab') && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Ride Details</Text>
                        {renderRow('Vehicle Type', service === 'bike' ? 'Bike Ride' : (selectedCabType?.name || 'Cab Booking'))}
                        {pickup && delivery && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Distance', `${haversineKm(pickup, delivery).toFixed(2)} km`)}
                            </>
                        )}
                    </View>
                )}

                {/* Selected Cab Summary (similar to selected truck) */}
                {service === 'cab' && selectedCabType && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Selected Cab</Text>
                        <View style={styles.selectedVehicleReview}>
                            <Image source={selectedCabType.iconSource} style={styles.selectedVehicleIconLarge} resizeMode="contain" />
                            <View style={styles.selectedVehicleDetails}>
                                <Text style={styles.selectedVehicleNameLarge}>{selectedCabType.name}</Text>
                                <Text style={styles.selectedVehicleCapacityLarge}>
                                    Seats: {selectedCabType.seats} | Base: ₹{selectedCabType.baseFare} + ₹{selectedCabType.perKmRate}/km
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={styles.changeVehicleBtn}
                                onPress={() => { setStep(1); }}
                            >
                                <Text style={styles.changeVehicleBtnText}>Change</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {service === 'truck' && selectedTruckVehicle && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Selected Vehicle</Text>
                        <View style={styles.selectedVehicleReview}>
                            <Image source={selectedTruckVehicle.iconSource} style={styles.selectedVehicleIconLarge} resizeMode="contain" />
                            <View style={styles.selectedVehicleDetails}>
                                <Text style={styles.selectedVehicleNameLarge}>{selectedTruckVehicle.name}</Text>
                                <Text style={styles.selectedVehicleCapacityLarge}>
                                    Capacity: {selectedTruckVehicle.capacityPayloadKg}kg | Size: {selectedTruckVehicle.vehicleLengthFt}&apos; × {selectedTruckVehicle.vehicleWidthFt}&apos;
                                </Text>
                                {/* Pricing hidden per requirement */}
                                {pickup && delivery && (
                                    <Text style={styles.selectedVehicleFareLarge}>
                                        Distance: {haversineKm(pickup, delivery).toFixed(2)} km
                                    </Text>
                                )}
                            </View>
                        </View>
                    </View>
                )}

                {service === 'truck' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Receiver Details</Text>
                        {renderRow('Name', truckForm.receiverName)}
                        <View style={styles.divider} />
                        {renderRow('Phone', truckForm.receiverPhone)}
                    </View>
                )}

                {service === 'packers' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Receiver Information</Text>
                        {renderRow('Name', packersForm.receiverName)}
                        <View style={styles.divider} />
                        {renderRow('Phone', packersForm.receiverPhone)}
                        {Boolean(packersForm.receiverAddress) && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Address', packersForm.receiverAddress)}
                            </>
                        )}
                        {Boolean(packersForm.additionalNotes) && (
                            <>
                                <View style={styles.divider} />
                                {renderRow('Notes', packersForm.additionalNotes)}
                            </>
                        )}
                    </View>
                )}

                {service === 'packers' && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Items to Move</Text>
                        {Object.entries(selectedItems).map(([itemId, qty]) => {
                            const item = HOUSEHOLD_ITEMS.find(i => i.id === itemId);
                            return (
                                <View key={itemId}>
                                    {renderRow(item?.name || itemId, `x${qty}`)}
                                    {Object.keys(selectedItems).indexOf(itemId) < Object.keys(selectedItems).length - 1 && (
                                        <View style={styles.divider} />
                                    )}
                                </View>
                            );
                        })}
                        <View style={styles.divider} />
                        {renderRow('Total Items', getTotalSelectedItems().toString())}
                    </View>
                )}

                {routeHook.route && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Route</Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
                            <View style={{ alignItems: 'center' }}>
                                <Ionicons name="speedometer-outline" size={20} color={Colors.primary} />
                                <Text style={styles.fareReviewAmount}>{(routeHook.route.distanceMeters / 1000).toFixed(1)} km</Text>
                                <Text style={styles.fareReviewService}>Road Distance</Text>
                            </View>
                            <View style={{ alignItems: 'center' }}>
                                <Ionicons name="time-outline" size={20} color={Colors.primary} />
                                <Text style={styles.fareReviewAmount}>{Math.ceil(routeHook.route.durationSeconds / 60)} min</Text>
                                <Text style={styles.fareReviewService}>ETA</Text>
                            </View>
                        </View>
                    </View>
                )}

                {estimatedFare && (
                    <View style={styles.reviewBox}>
                        <Text style={styles.sectionTitle}>Fare Estimate</Text>
                        <View style={styles.fareReviewDisplay}>
                            <View style={styles.fareReviewHeader}>
                                <Ionicons name="cash-outline" size={24} color={Colors.primary} />
                                <Text style={styles.fareReviewLabel}>Estimated Fare</Text>
                            </View>
                            <Text style={styles.fareReviewAmount}>₹{estimatedFare.amount.toFixed(2)}</Text>
                            <Text style={styles.fareReviewService}>
                                Service: {service === 'local_parcel' ? 'Local Parcel' :
                                    service === 'all_india_parcel' ? 'All India Parcel' :
                                        service === 'bike' ? 'Bike Ride' :
                                            service === 'cab' ? 'Cab Booking' :
                                                service === 'truck' ? 'Truck Booking' :
                                                    service === 'packers' ? 'Packers & Movers' : service}
                            </Text>
                        </View>
                    </View>
                )}

                {/* Restricted items banner */}
                <View style={styles.restrictedBanner}>
                    <View style={styles.restrictedBannerLeft}>
                        <Ionicons name="ban-outline" size={18} color="#DC2626" />
                        <Text style={styles.restrictedBannerText}>Do not send restricted items</Text>
                    </View>
                    <TouchableOpacity onPress={() => setRestrictedVisible(true)}>
                        <Text style={styles.restrictedBannerAction}>View List</Text>
                    </TouchableOpacity>
                </View>

                {/* Read before Booking */}
                <View style={styles.reviewBox}>
                    <Text style={styles.sectionTitle}>Read before Booking</Text>
                    <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>Fare doesn&apos;t include labour charges for loading & unloading</Text></View>

                    {/* Show time badge only for truck booking */}
                    {service === 'truck' && (
                        <View style={styles.timeBadgeContainer}>
                            <View style={styles.timeBadge}>
                                <View style={styles.timeBadgeHeader}>
                                    <Ionicons name="time-outline" size={18} color={Colors.primary} />
                                    <Text style={styles.timeBadgeTitle}>Fare includes :</Text>
                                </View>
                                <View style={styles.timeBadgeDetails}>
                                    <View style={styles.timeBadgeItem}>
                                        <Text style={styles.timeBadgeLabel}>Loading & Unloading</Text>
                                        <Text style={styles.timeBadgeValue}>30 min</Text>
                                    </View>
                                    <View style={styles.timeBadgeDivider} />
                                    <View style={styles.timeBadgeItem}>
                                        <Text style={styles.timeBadgeLabel}>Waiting Time</Text>
                                        <Text style={styles.timeBadgeValue}>20 min</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    )}

                    {service === 'truck' && (
                        <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>₹ 3.5/min for additional loading/unloading time.</Text></View>
                    )}
                    <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>Fare may change if route or location changes.</Text></View>
                    <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>Parking charges to be paid by customer.</Text></View>
                    <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>Fare includes toll and permit charges, if any.</Text></View>
                    <View style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>We don&apos;t allow overloading.</Text></View>
                </View>
            </View>
        );
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
            >
                <LoadingOverlay visible={loading} />

                {/* Map Background */}
                <View style={styles.mapBackground}>
                    {contextRef.current?.pickup && contextRef.current?.delivery ? (
                        <RouteMap
                            pickup={contextRef.current.pickup}
                            drop={contextRef.current.delivery}
                            routeCoordinates={routeHook.geometry}
                            style={styles.map}
                        />
                    ) : (
                        <Image
                            source={require('../assets/images/mapdummy.jpg')}
                            style={styles.map}
                            resizeMode="cover"
                        />
                    )}
                </View>


                {/* Address Labels Overlay */}
                {contextRef.current?.pickup && contextRef.current?.delivery && (
                    <View style={styles.addressOverlay}>
                        <View style={styles.addressCard}>
                            <View style={styles.addressIndicators}>
                                <View style={styles.circlePick} />
                                <View style={styles.vertDash} />
                                <View style={styles.circleDrop} />
                            </View>
                            <View style={styles.addressContent}>
                                <TouchableOpacity
                                    style={styles.addressRow}
                                    onPress={() => handleEditAddress('pickup')}
                                    activeOpacity={0.7}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }} pointerEvents="none">
                                        <Text style={[styles.pickupAddressText, { flex: 1 }]} numberOfLines={2}>
                                            {contextRef.current.pickup.address}
                                        </Text>
                                        <Ionicons name="create-outline" size={16} color={Colors.primary} />
                                    </View>
                                </TouchableOpacity>
                                <View style={styles.addressSeparator} />
                                <TouchableOpacity
                                    style={styles.addressRow}
                                    onPress={() => handleEditAddress('delivery')}
                                    activeOpacity={0.7}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }} pointerEvents="none">
                                        <Text style={[styles.deliveryAddressText, { flex: 1 }]} numberOfLines={2}>
                                            {contextRef.current.delivery.address}
                                        </Text>
                                        <Ionicons name="create-outline" size={16} color={Colors.primary} />
                                    </View>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                )}

                {/* Address Editing Modal */}
                {editingAddress && (
                    <View style={styles.editModal}>
                        <View style={styles.editModalContent}>
                            <Text style={styles.editModalTitle}>
                                Edit {editingAddress === 'pickup' ? 'Pickup' : 'Destination'} Address
                            </Text>
                            <TextInput
                                style={styles.editInput}
                                placeholder="Search address"
                                placeholderTextColor="#C0C0C0"
                                value={editSearch}
                                onChangeText={handleEditSearch}
                            />
                            <PlaceSuggestions
                                results={editSearchApi.results}
                                status={editSearchApi.status}
                                error={editSearchApi.error}
                                onSelect={(np) => handleSelectEditAddress(np)}
                                onRetry={() => editSearchApi.searchImmediate(editSearch)}
                                containerStyle={styles.editResults}
                                scrollable
                            />
                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={() => setEditingAddress(null)}
                            >
                                <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Content Selection Modal */}
                {contentModalVisible && (
                    <View style={styles.contentModal}>
                        <View style={styles.contentModalContent}>
                            <View style={styles.contentModalHeader}>
                                <Text style={styles.contentModalTitle}>Select Package Content</Text>
                                <TouchableOpacity
                                    style={styles.closeModalButton}
                                    onPress={closeContentModal}
                                >
                                    <Ionicons name="close" size={24} color={Colors.mutedText} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={styles.contentModalList}>
                                {PACKAGE_CONTENTS.map((content) => {
                                    const currentContentTypes = currentContentForm === 'local'
                                        ? parcelForm.contentTypes
                                        : allIndiaForm.contentTypes;
                                    const isSelected = currentContentTypes?.includes(content.key) || false;

                                    return (
                                        <TouchableOpacity
                                            key={content.key}
                                            style={styles.contentModalItem}
                                            onPress={() => toggleContentType(content.key)}
                                        >
                                            <View style={styles.contentModalItemContent}>
                                                <View style={[
                                                    styles.contentModalCheckbox,
                                                    isSelected ? styles.contentModalCheckboxActive : null
                                                ]}>
                                                    {isSelected && (
                                                        <Ionicons name="checkmark" size={16} color="#fff" />
                                                    )}
                                                </View>
                                                <Ionicons
                                                    name={content.icon}
                                                    size={24}
                                                    color={Colors.primary}
                                                />
                                                <Text style={styles.contentModalItemText}>
                                                    {content.label}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            <TouchableOpacity
                                style={styles.doneButton}
                                onPress={closeContentModal}
                            >
                                <Text style={styles.doneButtonText}>Done</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Restricted Items Modal */}
                {restrictedVisible && (
                    <View style={styles.contentModal}>
                        <View style={styles.contentModalContent}>
                            <View style={styles.contentModalHeader}>
                                <Text style={styles.contentModalTitle}>Restricted Items</Text>
                                <TouchableOpacity
                                    style={styles.closeModalButton}
                                    onPress={() => setRestrictedVisible(false)}
                                >
                                    <Ionicons name="close" size={24} color={Colors.mutedText} />
                                </TouchableOpacity>
                            </View>
                            <View style={{ paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md }}>
                                <View style={styles.restrictedHeader}>
                                    <Ionicons name="alert-circle-outline" size={18} color={Colors.primary} />
                                    <Text style={styles.restrictedHeaderText}>Your order should not contain any of these restricted items</Text>
                                </View>
                                <View style={styles.restrictedListCols}>
                                    <View style={styles.restrictedCol}>
                                        {['Pornographic Materials', 'Human Body Parts', 'Fire Arms', 'Livestock', 'Dangerous Goods', 'Illegal Goods', 'Precious Jewelleries', 'Stones and Gems', 'Lottery Tickets', 'Cigarettes & Alcohols'].map((t) => (
                                            <Text key={t} style={styles.restrictedItem}>• {t}</Text>
                                        ))}
                                    </View>
                                    <View style={styles.restrictedCol}>
                                        {['Dry Ice', 'Explosives', 'Flammables', 'Pets & Animals', 'Hazardous Goods', 'Radioactive Materials', 'Currencies & Coins', 'Gambling Devices', 'Fire Extinguishers', 'Narcotics and Illegal Drugs'].map((t) => (
                                            <Text key={t} style={styles.restrictedItem}>• {t}</Text>
                                        ))}
                                    </View>
                                </View>
                            </View>
                            <TouchableOpacity style={styles.doneButton} onPress={() => setRestrictedVisible(false)}>
                                <Text style={styles.doneButtonText}>Okay, Understood</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                <Animated.View style={[styles.sheet, {
                    height: drawerHeight * screenHeight,
                    transform: [{ translateY }],
                    paddingBottom: Math.max(insets.bottom, Spacing.lg) // Add safe area bottom padding
                }]}

                >
                    <GestureDetector gesture={flingGesture}>
                        <View style={styles.handleContainer}
                            onTouchStart={handleTouchStart}
                            onTouchMove={handleTouchMove}
                            onTouchEnd={handleTouchEnd}
                        >
                            <View
                                style={[styles.handle, isResizing && styles.handleResizing]}
                            // onTouchStart={handleTouchStart}
                            // onTouchMove={handleTouchMove}
                            // onTouchEnd={handleTouchEnd}
                            />
                            {/* Resize indicator */}
                            {/* {isResizing && (
                            <Animated.View style={styles.resizeIndicator}>
                                <Text style={styles.resizeText}>
                                    {Math.round(drawerHeight * 100)}% of screen
                                </Text>
                            </Animated.View>
                        )} */}
                        </View>
                    </GestureDetector>

                    {/* Back Button - Now inside drawer */}
                    <TouchableOpacity style={styles.backButtonRelative} onPress={() => {
                        if (step === 0) {
                            // Close immediately without animation when at step 0
                            closeImmediate();
                        } else if (step === 1) {
                            if (service === 'truck') {
                                if (truckStep === 0) {
                                    setStep(0); // Go back to service selection
                                } else if (truckStep === 1) {
                                    setTruckStep(0); // Go back to vehicle selection
                                }
                            } else if (service === 'packers') {
                                if (packersStep === 1) {
                                    // From select items → go back to enter details
                                    setPackersStep(0);
                                } else {
                                    setStep(0);
                                }
                            } else {
                                setStep(0);
                            }
                        } else if (step === 2) {
                            if (service === 'packers') {
                                if (packersPreviousStep === 1) {
                                    // Go back to select items step (step 1, packersStep 1)
                                    setStep(1);
                                    setPackersStep(1);
                                    setPackersPreviousStep(0); // Reset
                                } else {
                                    // Go back to enter details step (step 1, packersStep 0)
                                    setStep(1);
                                    setPackersStep(0);
                                }
                            } else if (service === 'cab') {
                                // Go back to cab type selection step
                                setStep(1);
                            } else if (service === 'bike') {
                                // Bike goes directly to service selection (no intermediate step)
                                setStep(0);
                            } else if (service === 'truck') {
                                setStep(1); // Go back to receiver details step
                                setTruckStep(1);
                            } else {
                                setStep(1);
                            }
                        }
                    }}>
                        <Ionicons name="arrow-back" size={22} color="#fff" />
                    </TouchableOpacity>

                    <ScrollView
                        ref={scrollViewRef}
                        contentContainerStyle={[styles.content, { flexGrow: 1 }]}
                        showsVerticalScrollIndicator={false}
                        scrollEnabled={true}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    >
                        {renderTimeline()}
                        {step === 0 ? (
                            <View>
                                <Text style={styles.title}>Select a Service</Text>
                                <View style={styles.serviceGridCompact}>
                                    {SERVICES.map((s) => (
                                        <TouchableOpacity
                                            key={s.key}
                                            style={[
                                                styles.serviceCardCompact,
                                                service === s.key ? styles.serviceCardCompactActive : null
                                            ]}
                                            onPress={() => {
                                                setService(s.key);
                                                setAutoCalculateFare(true);
                                                if (s.key === 'bike') {
                                                    // For bike, go directly to review
                                                    setStep(2);
                                                } else if (s.key === 'cab') {
                                                    // For cab, go to cab type selection first
                                                    setStep(1);
                                                    setCabStep(0);
                                                } else if (s.key === 'truck') {
                                                    // For truck, go to vehicle selection
                                                    setStep(1);
                                                } else {
                                                    // For other services, go to details form
                                                    setStep(1);
                                                }
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <View style={[
                                                styles.serviceIconCompact,
                                                service === s.key ? styles.serviceIconCompactActive : null
                                            ]}>
                                                <Image source={
                                                    s.key === 'local_parcel' ? require('../assets/icons/localParcel.png') :
                                                        s.key === 'truck' ? require('../assets/icons/truckBooking.png') :
                                                            s.key === 'bike' ? require('../assets/icons/bikeBooking.png') :
                                                                s.key === 'cab' ? require('../assets/icons/cabBooking.png') :
                                                                    s.key === 'all_india_parcel' ? require('../assets/icons/allIndiaParcel.png') :
                                                                        s.key === 'packers' ? require('../assets/icons/packersAndMovers.png') :
                                                                            null
                                                } style={{ width: 32, height: 32, resizeMode: 'contain', opacity: service === s.key ? 1 : 0.67 }} />
                                            </View>
                                            <Text style={[
                                                styles.serviceNameCompact,
                                                service === s.key ? styles.serviceNameCompactActive : null
                                            ]}>
                                                {s.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        ) : step === 1 ? (
                            <View>
                                {service === 'local_parcel' && <Text style={styles.title}>Local Parcel</Text>}
                                {service === 'all_india_parcel' && <Text style={styles.title}>All India Parcel</Text>}
                                {service === 'truck' && truckStep === 0 && <Text style={styles.title}>Choose Your Truck</Text>}
                                {service === 'truck' && truckStep === 1 && <Text style={styles.title}>Receiver Details</Text>}
                                {service === 'cab' && <Text style={styles.title}>Choose Your Cab</Text>}
                                {service === 'packers' && packersStep === 0 && <Text style={styles.title}>Receiver Details</Text>}
                                {service === 'packers' && packersStep === 1 && <Text style={styles.title}>Select Items</Text>}
                                {renderDetails()}
                                {service !== 'truck' && (
                                    <View style={styles.rowBetween}>
                                        {service === 'packers' ? (
                                            <TouchableOpacity
                                                style={[
                                                    styles.primaryBtn,
                                                    packersStep === 0 && (!packersForm.receiverName || !packersForm.receiverPhone || !validateName(packersForm.receiverName) || !validatePhone(packersForm.receiverPhone)) ? styles.primaryBtnDisabled : null,
                                                    packersStep === 1 && getTotalSelectedItems() === 0 ? styles.primaryBtnDisabled : null
                                                ]}
                                                disabled={
                                                    (packersStep === 0 && (!packersForm.receiverName || !packersForm.receiverPhone || !validateName(packersForm.receiverName) || !validatePhone(packersForm.receiverPhone))) ||
                                                    (packersStep === 1 && getTotalSelectedItems() === 0)
                                                }
                                                onPress={() => {
                                                    if (packersStep === 0) {
                                                        setPackersStep(1);
                                                    } else if (packersStep === 1) {
                                                        setPackersPreviousStep(1); // Track that we came from select items
                                                        setStep(2);
                                                    }
                                                }}
                                            >
                                                <Text style={styles.primaryBtnTxt}>
                                                    {packersStep === 0 ? 'Select Items' : 'Review'}
                                                </Text>
                                            </TouchableOpacity>

                                        ) : service === 'local_parcel' ? (
                                            <TouchableOpacity
                                                style={[
                                                    styles.primaryBtn,
                                                    (!parcelForm.size || !parcelForm.receiverName || !parcelForm.receiverContact || !parcelForm.contentTypes || parcelForm.contentTypes.length === 0 || !validateName(parcelForm.receiverName) || !validatePhone(parcelForm.receiverContact)) ? styles.primaryBtnDisabled : null
                                                ]}
                                                disabled={!parcelForm.size || !parcelForm.receiverName || !parcelForm.receiverContact || !parcelForm.contentTypes || parcelForm.contentTypes.length === 0 || !validateName(parcelForm.receiverName) || !validatePhone(parcelForm.receiverContact)}
                                                onPress={() => setStep(2)}
                                            >
                                                <Text style={styles.primaryBtnTxt}>Review</Text>
                                            </TouchableOpacity>
                                        ) : service === 'all_india_parcel' ? (
                                            <TouchableOpacity
                                                style={[
                                                    styles.primaryBtn,
                                                    (!allIndiaForm.weight || !allIndiaForm.senderName || !allIndiaForm.senderPhone || !allIndiaForm.receiverName || !allIndiaForm.receiverPhone || !allIndiaForm.contentTypes || allIndiaForm.contentTypes.length === 0 || !validateName(allIndiaForm.senderName) || !validatePhone(allIndiaForm.senderPhone) || !validateName(allIndiaForm.receiverName) || !validatePhone(allIndiaForm.receiverPhone) || !validateWeight(allIndiaForm.weight)) ? styles.primaryBtnDisabled : null
                                                ]}
                                                disabled={!allIndiaForm.weight || !allIndiaForm.senderName || !allIndiaForm.senderPhone || !allIndiaForm.receiverName || !allIndiaForm.receiverPhone || !allIndiaForm.contentTypes || allIndiaForm.contentTypes.length === 0 || !validateName(allIndiaForm.senderName) || !validatePhone(allIndiaForm.senderPhone) || !validateName(allIndiaForm.receiverName) || !validatePhone(allIndiaForm.receiverPhone) || !validateWeight(allIndiaForm.weight)}
                                                onPress={() => setStep(2)}
                                            >
                                                <Text style={styles.primaryBtnTxt}>Review</Text>
                                            </TouchableOpacity>
                                        ) : (
                                            <TouchableOpacity
                                                style={styles.primaryBtn}
                                                onPress={() => setStep(2)}
                                            >
                                                <Text style={styles.primaryBtnTxt}>Review</Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                )}

                                {service === 'truck' && (
                                    <View style={styles.rowBetween}>
                                        <TouchableOpacity
                                            style={[
                                                styles.primaryBtn,
                                                truckStep === 1 && (!truckForm.receiverName || !truckForm.receiverPhone || !validateName(truckForm.receiverName) || !validatePhone(truckForm.receiverPhone)) ? styles.primaryBtnDisabled : null
                                            ]}
                                            disabled={truckStep === 1 && (!truckForm.receiverName || !truckForm.receiverPhone || !validateName(truckForm.receiverName) || !validatePhone(truckForm.receiverPhone))}
                                            onPress={() => {
                                                if (truckStep === 0) {
                                                    // This shouldn't happen as vehicle selection auto-advances
                                                    setTruckStep(1);
                                                } else if (truckStep === 1) {
                                                    setStep(2);
                                                }
                                            }}
                                        >
                                            <Text style={styles.primaryBtnTxt}>
                                                {truckStep === 0 ? 'Continue' : 'Review'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        ) : (
                            <View>
                                <View style={styles.reviewHeader}>
                                    <Text style={styles.title}>Review</Text>
                                    <TouchableOpacity
                                        style={styles.editButton}
                                        onPress={() => {
                                            if (service === 'packers') {
                                                if (packersStep === 1) {
                                                    setPackersStep(0);
                                                } else {
                                                    setStep(1);
                                                }
                                            } else if (service === 'truck') {
                                                setStep(1);
                                                setTruckStep(1);
                                            } else {
                                                setStep(1);
                                            }
                                        }}
                                    >
                                        <Ionicons name="create-outline" size={18} color={Colors.primary} />
                                        <Text style={styles.editButtonText}>Edit</Text>
                                    </TouchableOpacity>
                                </View>
                                {renderReview()}
                                <View style={styles.rowBetween}>
                                    <TouchableOpacity style={styles.fullWidthBtn} onPress={submit}>
                                        <Text style={styles.fullWidthBtnTxt}>Book Now</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </ScrollView>
                    {waitingForCaptain && (
                        <View style={styles.waitingOverlay}>
                            <View style={styles.waitingCard}>
                                <ActivityIndicator size="large" color={Colors.primary} />
                                <Text style={styles.waitingTitle}>Finding your captain…</Text>
                                <Text style={styles.waitingSubtitle}>Hang tight! We're connecting you with the best match.</Text>

                                <View style={styles.captainTrackerInline}>
                                    <View style={styles.trackerHeaderInline}>
                                        <Ionicons name="radio-outline" size={14} color={Colors.primary} />
                                        <Text style={styles.trackerTitleInline}>Captain Search Status</Text>
                                    </View>

                                    {totalNotified == null ? (
                                        <View style={styles.trackerLoadingRow}>
                                            <ActivityIndicator size="small" color={Colors.primary} />
                                            <Text style={styles.trackerLoadingText}>Looking for captains near you…</Text>
                                        </View>
                                    ) : (
                                        <>
                                            <View style={styles.trackerStatsInline}>
                                                <View style={styles.trackerStatItemInline}>
                                                    <View style={[styles.trackerDotInline, { backgroundColor: Colors.primary }]} />
                                                    <Text style={styles.trackerStatValueInline}>{totalNotified}</Text>
                                                    <Text style={styles.trackerStatLabelInline}>Notified</Text>
                                                </View>
                                                <View style={styles.trackerStatItemInline}>
                                                    <View style={[styles.trackerDotInline, { backgroundColor: '#F59E0B' }]} />
                                                    <Text style={styles.trackerStatValueInline}>{Math.max(0, totalNotified - rejections)}</Text>
                                                    <Text style={styles.trackerStatLabelInline}>Reviewing</Text>
                                                </View>
                                                <View style={styles.trackerStatItemInline}>
                                                    <View style={[styles.trackerDotInline, { backgroundColor: '#EF4444' }]} />
                                                    <Text style={styles.trackerStatValueInline}>{rejections}</Text>
                                                    <Text style={styles.trackerStatLabelInline}>Declined</Text>
                                                </View>
                                            </View>

                                            {totalNotified > 0 && (
                                                <View style={styles.progressBarInline}>
                                                    {rejections > 0 && (
                                                        <View style={[styles.progressFillDeclinedInline, { flex: rejections }]} />
                                                    )}
                                                    {(totalNotified - rejections) > 0 && (
                                                        <View style={[styles.progressFillPendingInline, { flex: Math.max(0, totalNotified - rejections) }]} />
                                                    )}
                                                </View>
                                            )}

                                            {totalNotified === 0 && (
                                                <Text style={styles.noCaptainsText}>No captains available in your area right now. We'll keep trying.</Text>
                                            )}
                                        </>
                                    )}
                                </View>

                                <View style={styles.nearbyBadgeInline}>
                                    <Ionicons name="location-outline" size={14} color={Colors.primary} />
                                    <Text style={styles.nearbyTextInline}>
                                        {nearbyCaptains != null ? `${nearbyCaptains} captain${nearbyCaptains !== 1 ? 's' : ''} available nearby` : 'Checking availability…'}
                                    </Text>
                                </View>

                                <TouchableOpacity style={styles.cancelRideBtn} onPress={cancelPendingRide}>
                                    <Text style={styles.cancelRideBtnText}>Cancel Ride</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
});

const styles = StyleSheet.create({
    // Map background styles
    mapBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1
    },
    map: {
        flex: 1
    },
    // Back button styles - Fixed position (old)
    backButton: {
        position: 'absolute',
        bottom: '45%',
        left: 20,
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 20,
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 5,
        marginBottom: 10,
    },
    // Back button styles - Relative to drawer
    backButtonRelative: {
        position: 'absolute',
        top: 5,
        left: 10,
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: Colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 20,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
        borderWidth: 2,
        borderColor: '#fff',
    },
    // Address overlay styles
    addressOverlay: {
        position: 'absolute',
        top: 25, // Increased from 20 to 60 to avoid notch
        left: Spacing.lg,
        right: Spacing.lg,
        zIndex: 12
    },
    addressCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: Spacing.md,
        alignItems: 'flex-start',
        borderColor: '#E0E7EF',
        borderWidth: 1,
        shadowColor: '#111',
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
        minHeight: 80
    },
    addressIndicators: {
        alignItems: 'center',
        marginRight: Spacing.md,
        paddingTop: 2
    },
    circlePick: {
        width: 11,
        height: 11,
        borderRadius: 5.5,
        backgroundColor: '#16A34A',
        borderWidth: 1.5,
        borderColor: '#fff',
        marginBottom: 2
    },
    circleDrop: {
        width: 11,
        height: 11,
        borderRadius: 5.5,
        backgroundColor: '#F8713B',
        borderWidth: 1.5,
        borderColor: '#fff',
        marginTop: 2
    },
    vertDash: {
        width: 1,
        flex: 1,
        borderRightWidth: 1,
        borderRightColor: '#CBD5E1',
        borderStyle: 'dashed',
        marginVertical: 2,
        minHeight: 20,
        alignSelf: 'center'
    },
    addressContent: {
        flex: 1
    },
    addressRow: {
        paddingVertical: 4
    },
    pickupAddressText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748B',
        lineHeight: 18
    },
    deliveryAddressText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#222B3A',
        lineHeight: 18
    },
    addressSeparator: {
        height: 1,
        backgroundColor: '#E5EAF0',
        marginVertical: 4,
        width: '100%'
    },
    // Address editing modal styles
    editModal: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        zIndex: 20,
        justifyContent: 'center',
        alignItems: 'center'
    },
    editModalContent: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.xl,
        width: '90%',
        maxHeight: '70%'
    },
    editModalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: Spacing.lg,
        textAlign: 'center'
    },
    editInput: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: Radius.sm,
        padding: Spacing.md,
        fontSize: 16,
        marginBottom: Spacing.sm,
        fontFamily: 'Poppins'
    },
    editResults: {
        maxHeight: 200,
        marginBottom: Spacing.lg
    },
    editResultItem: {
        padding: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    editResultText: {
        fontSize: 14,
        color: Colors.text
    },
    cancelButton: {
        backgroundColor: Colors.border,
        padding: Spacing.md,
        borderRadius: Radius.md,
        alignItems: 'center'
    },
    cancelButtonText: {
        color: Colors.text,
        fontWeight: '600'
    },
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'transparent', zIndex: 5 },
    sheet: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(255,255,255,0.98)',
        borderTopLeftRadius: Radius.xl,
        borderTopRightRadius: Radius.xl,
        paddingTop: Spacing.lg,
        paddingBottom: Spacing.lg,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: -12 },
        shadowOpacity: 0.2,
        shadowRadius: 24,
        zIndex: 15
    },
    handleContainer: {
        alignItems: 'center',
        // paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.md,
        backgroundColor: 'transparent',
        // Make the entire handle area touchable for resizing
        minHeight: 40,
        justifyContent: "flex-start"
    },
    handle: {
        width: 50,
        height: 3,
        borderRadius: 3,
        backgroundColor: Colors.border,
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
        elevation: 2,
        // Make it more touchable
        // minHeight: 20,
        // paddingVertical: 8
    },
    handleResizing: {
        backgroundColor: Colors.primary,
        width: 50,
        height: 6,
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
        shadowColor: Colors.primary
    },
    // Waiting overlay for transport booking
    waitingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.35)',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50
    },
    waitingCard: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        marginHorizontal: Spacing.lg,
        alignItems: 'center',
        gap: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.border
    },
    waitingTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center'
    },
    waitingSubtitle: {
        fontSize: 12,
        color: Colors.mutedText,
        textAlign: 'center'
    },
    cancelRideBtn: {
        backgroundColor: '#EF4444',
        borderRadius: Radius.md,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.lg
    },
    cancelRideBtnText: {
        color: '#fff',
        fontWeight: '700'
    },
    waitingStats: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: Spacing.md,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: '#F8FAFC',
        borderRadius: Radius.sm,
    },
    waitingStatItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    waitingStatText: {
        fontSize: 13,
        fontWeight: '600',
        color: Colors.text,
    },
    captainTrackerInline: {
        width: '100%',
        marginBottom: Spacing.sm,
        backgroundColor: '#F8FAFC',
        borderRadius: Radius.md,
        padding: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    trackerHeaderInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginBottom: 10,
    },
    trackerTitleInline: {
        fontSize: 12,
        fontWeight: '700',
        color: Colors.text,
    },
    trackerStatsInline: {
        flexDirection: 'row',
        justifyContent: 'space-around',
    },
    trackerStatItemInline: {
        alignItems: 'center',
        gap: 2,
    },
    trackerDotInline: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    trackerStatValueInline: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.text,
    },
    trackerStatLabelInline: {
        fontSize: 10,
        color: Colors.mutedText,
        fontWeight: '500',
    },
    progressBarInline: {
        flexDirection: 'row',
        height: 4,
        borderRadius: 2,
        backgroundColor: '#E2E8F0',
        overflow: 'hidden',
        marginTop: 10,
    },
    progressFillDeclinedInline: {
        backgroundColor: '#EF4444',
        borderRadius: 2,
    },
    progressFillPendingInline: {
        backgroundColor: '#F59E0B',
        borderRadius: 2,
    },
    nearbyBadgeInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginBottom: Spacing.sm,
        paddingVertical: 5,
        paddingHorizontal: 10,
        backgroundColor: '#EFF6FF',
        borderRadius: Radius.sm,
    },
    nearbyTextInline: {
        fontSize: 12,
        color: Colors.primary,
        fontWeight: '600',
    },
    trackerLoadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 8,
    },
    trackerLoadingText: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '500',
    },
    noCaptainsText: {
        fontSize: 11,
        color: '#F59E0B',
        fontWeight: '500',
        textAlign: 'center',
        marginTop: 8,
    },
    // Resize indicator styles
    resizeIndicator: {
        position: 'absolute',
        top: -30,
        left: '50%',
        transform: [{ translateX: -50 }],
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        zIndex: 20
    },
    resizeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center'
    },
    content: {
        padding: Spacing.lg,
        paddingTop: Spacing.md,
        paddingBottom: Spacing.xl * 2,
        gap: Spacing.md
    },
    title: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: Spacing.sm }, // Increased from 16 to 18
    sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: 6 }, // Increased from 14 to 16
    fieldLabel: { fontSize: 14, fontWeight: '600', color: Colors.mutedText, marginBottom: 4, marginLeft: 2 }, // Clean semi-bold label
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    serviceBtn: {
        paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 8,
        shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8
    },
    serviceBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    serviceTxt: { color: Colors.text },
    serviceIconWrap: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(74,222,128,0.08)' },
    serviceTxtActive: { color: '#fff', fontWeight: '700' },
    primaryBtn: {
        backgroundColor: Colors.primary,
        paddingVertical: 18,
        paddingHorizontal: 28,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: Spacing.md,
        width: '100%',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 6
    },
    primaryBtnDisabled: {
        opacity: 0.85,
        backgroundColor: '#4ADE80'
    },
    primaryBtnTxt: {
        color: '#fff',
        fontWeight: '800',
        fontSize: 18
    },
    secondaryBtn: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, paddingVertical: 12, paddingHorizontal: 18, borderRadius: Radius.lg },
    secondaryBtnTxt: { color: Colors.text, fontWeight: '700' },
    input: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: Radius.sm,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        marginBottom: Spacing.sm,
        fontSize: 17,
        color: Colors.text,
        minHeight: 48,
        shadowColor: 'transparent',
        fontFamily: 'Poppins',
    },
    inputError: {
        borderWidth: 1,
        borderColor: '#EF4444',
        backgroundColor: '#FEF2F2',
    },
    errorText: {
        fontSize: 13, // Increased from 12 to 13
        color: '#EF4444',
        marginLeft: 4,
        marginBottom: Spacing.sm,
        marginTop: -Spacing.xs,
    },
    errorTextSmall: {
        fontSize: 11, // Increased from 10 to 11
    },
    multiline: { height: 80, textAlignVertical: 'top' },
    meta: { color: Colors.mutedText },
    segmentRow: { flexDirection: 'row', gap: 8 },
    tag: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, marginRight: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
    tagActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    tagTxt: { color: Colors.text },
    tagTxtActive: { color: '#fff' },
    rowBetween: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: Spacing.sm },
    timeline: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.lg },
    timelineRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4, paddingHorizontal: Spacing.sm },
    timelineStep: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flex: 1 },
    timelineLabels: { flexDirection: 'row', alignItems: 'center' },
    labelItem: { flex: 1, alignItems: 'center' },
    timelineItem: { flexDirection: 'row', alignItems: 'center' },
    bullet: { width: 16, height: 16, borderRadius: 8, backgroundColor: Colors.border }, // Increased from 12 to 16
    bulletActive: { backgroundColor: Colors.primary },
    connector: { width: 24, height: 2, backgroundColor: Colors.border, marginHorizontal: 8 },
    connectorFlex: { flex: 1, height: 2, backgroundColor: Colors.border, marginHorizontal: 8 },
    connectorHalf: { flex: 1, height: 2, backgroundColor: Colors.border },
    connectorHalfEmpty: { flex: 1, height: 2, backgroundColor: 'transparent' },
    connectorActive: { backgroundColor: Colors.primary },
    bulletLabel: { color: Colors.mutedText, textAlign: 'center', fontSize: 14 }, // Added fontSize 14
    bulletLabelActive: { color: Colors.text, fontWeight: '700', fontSize: 14 }, // Added fontSize 14
    reviewBox: {
        backgroundColor: '#fff', borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md,
        shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6
    },
    reviewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6 },
    reviewLabel: { color: Colors.mutedText, fontSize: 14 }, // Added fontSize 14
    reviewValue: { color: Colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right', fontSize: 15 }, // Added fontSize 15
    divider: { height: 1, backgroundColor: Colors.border, marginVertical: 4 },
    // Review Location Styles (with vertical line and dots)
    reviewLocationContainer: {
        flexDirection: 'row',
        marginTop: Spacing.sm,
        alignItems: 'flex-start'
    },
    reviewLocationIndicators: {
        alignItems: 'center',
        marginRight: Spacing.md,
        paddingTop: 4
    },
    reviewCirclePick: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: '#16A34A',
        borderWidth: 2,
        borderColor: '#fff',
        marginBottom: 4,
        shadowColor: '#16A34A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 3
    },
    reviewCircleDrop: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: '#F8713B',
        borderWidth: 2,
        borderColor: '#fff',
        marginTop: 4,
        shadowColor: '#F8713B',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 3
    },
    reviewVertDash: {
        width: 2,
        flex: 1,
        borderRightWidth: 1.5,
        borderRightColor: '#CBD5E1',
        borderStyle: 'dashed',
        marginVertical: 4,
        minHeight: 30,
        alignSelf: 'center'
    },
    reviewLocationContent: {
        flex: 1
    },
    reviewLocationRow: {
        paddingVertical: 6,
        flexDirection: 'column'
    },
    reviewLocationLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: Colors.mutedText,
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.5
    },
    reviewLocationValue: {
        fontSize: 15,
        fontWeight: '500',
        color: Colors.text,
        lineHeight: 20
    },
    reviewLocationSeparator: {
        height: 1,
        backgroundColor: '#E5EAF0',
        marginVertical: 8,
        width: '100%'
    },
    // Estimate Fare Styles
    estimateFareContainer: { marginTop: Spacing.md, marginBottom: Spacing.sm },
    estimateFareBtn: {
        backgroundColor: Colors.primary,
        borderRadius: Radius.lg,
        paddingVertical: 14,
        paddingHorizontal: 20,
        marginBottom: Spacing.md,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 4
    },
    estimateFareBtnDisabled: {
        backgroundColor: '#9CA3AF', // darker grey for better contrast
        shadowOpacity: 0.05
    },
    estimateFareBtnContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8
    },
    estimateFareBtnText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16
    },
    fareDisplay: {
        backgroundColor: '#F0FDF4',
        borderWidth: 1,
        borderColor: Colors.primary,
        borderRadius: Radius.md,
        padding: Spacing.md,
        marginTop: Spacing.sm
    },
    fareDisplayHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8
    },
    fareLabel: {
        color: Colors.primary,
        fontWeight: '700',
        fontSize: 14
    },
    fareAmount: {
        color: Colors.text,
        fontWeight: '800',
        fontSize: 24,
        marginBottom: 4
    },
    fareNote: {
        color: Colors.mutedText,
        fontSize: 12,
        fontStyle: 'italic'
    },
    // Restricted banner styles
    restrictedBanner: {
        backgroundColor: '#FEF3C7',
        borderColor: '#FDE68A',
        borderWidth: 1,
        borderRadius: Radius.md,
        padding: Spacing.md,
        marginBottom: Spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    restrictedBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    restrictedBannerText: { color: '#92400E', fontWeight: '700' },
    restrictedBannerAction: { color: Colors.primary, fontWeight: '700' },
    // Bullets
    bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 6 },
    bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border, marginTop: 7 },
    bulletText: { flex: 1, color: Colors.text },
    // Restricted modal
    restrictedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', padding: 10, borderRadius: 12, marginBottom: 12 },
    restrictedHeaderText: { color: Colors.text, fontWeight: '600', flex: 1 },
    restrictedListCols: { flexDirection: 'row', gap: 20 },
    restrictedCol: { flex: 1 },
    restrictedItem: { color: Colors.text, marginBottom: 8 },
    // Review Page Fare Styles
    fareReviewDisplay: {
        alignItems: 'center',
        padding: Spacing.md
    },
    fareReviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12
    },
    fareReviewLabel: {
        color: Colors.primary,
        fontWeight: '700',
        fontSize: 16
    },
    fareReviewAmount: {
        color: Colors.text,
        fontWeight: '800',
        fontSize: 32,
        marginBottom: 8
    },
    fareReviewService: {
        color: Colors.mutedText,
        fontSize: 14,
        textAlign: 'center'
    },
    // Truck Vehicle Selection Styles
    subtitle: {
        color: Colors.mutedText,
        fontSize: 14,
        marginBottom: Spacing.lg,
        textAlign: 'center'
    },
    vehicleGrid: {
        gap: Spacing.md,
        marginBottom: Spacing.lg
    },
    vehicleCard: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        borderWidth: 2,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3
    },
    vehicleCardActive: {
        borderColor: Colors.primary,
        backgroundColor: '#f8f9ff',
        shadowOpacity: 0.15,
        elevation: 6
    },
    vehicleCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.sm
    },
    vehicleIcon: {
        fontSize: 32,
        marginRight: Spacing.md
    },
    vehicleInfo: {
        flex: 1
    },
    vehicleName: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text,
        marginBottom: 2
    },
    vehicleNameActive: {
        color: Colors.primary
    },
    vehicleCapacity: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '600'
    },
    vehicleDescription: {
        fontSize: 13,
        color: Colors.text,
        lineHeight: 18,
        marginBottom: Spacing.md
    },
    vehicleSpecs: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.md,
        backgroundColor: '#f8f9fa',
        borderRadius: Radius.md,
        padding: Spacing.sm
    },
    specItem: {
        alignItems: 'center',
        flex: 1
    },
    specLabel: {
        fontSize: 12, // Increased from 11 to 12
        color: Colors.mutedText,
        fontWeight: '600',
        marginBottom: 2
    },
    specValue: {
        fontSize: 12,
        color: Colors.text,
        fontWeight: '700'
    },
    vehicleUseCases: {
        marginTop: Spacing.sm
    },
    useCaseLabel: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '600',
        marginBottom: 6
    },
    useCaseTags: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6
    },
    useCaseTag: {
        backgroundColor: Colors.primary,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12
    },
    useCaseTagText: {
        color: '#fff',
        fontSize: 12, // Increased from 11 to 12
        fontWeight: '600'
    },
    // Selected Vehicle Styles
    selectedVehicleCard: {
        backgroundColor: '#f8f9ff',
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        marginBottom: Spacing.lg,
        borderWidth: 1,
        borderColor: Colors.primary
    },
    selectedVehicleHeader: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    selectedVehicleIcon: {
        fontSize: 24,
        marginRight: Spacing.md
    },
    selectedVehicleInfo: {
        flex: 1
    },
    selectedVehicleName: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.primary,
        marginBottom: 2
    },
    selectedVehicleCapacity: {
        fontSize: 12,
        color: Colors.mutedText
    },
    changeVehicleBtn: {
        backgroundColor: Colors.primary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: Radius.md
    },
    changeVehicleBtnText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600'
    },
    // Review Page Vehicle Styles
    selectedVehicleReview: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md
    },
    selectedVehicleIconLarge: {
        width: 60,
        height: 60,
        marginRight: Spacing.lg
    },
    selectedVehicleDetails: {
        flex: 1
    },
    selectedVehicleNameLarge: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: 4
    },
    selectedVehicleCapacityLarge: {
        fontSize: 13,
        color: Colors.mutedText,
        marginBottom: 2
    },
    selectedVehicleFareLarge: {
        fontSize: 13,
        color: Colors.primary,
        fontWeight: '600'
    },
    // Delivery Type Selection Styles
    deliveryTypeContainer: {
        flexDirection: 'row',
        gap: Spacing.sm,
        marginBottom: Spacing.md
    },
    deliveryTypeCard: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: Radius.md,
        padding: Spacing.sm,
        borderWidth: 2,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 60
    },
    deliveryTypeCardActive: {
        borderColor: Colors.primary,
        backgroundColor: '#f8f9ff',
        shadowOpacity: 0.12,
        elevation: 4
    },
    deliveryTypeHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
        justifyContent: 'center'
    },
    deliveryTypeRadio: {
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: Colors.border,
        marginRight: 6,
        alignItems: 'center',
        justifyContent: 'center'
    },
    deliveryTypeRadioActive: {
        borderColor: Colors.primary
    },
    deliveryTypeRadioInner: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: Colors.primary
    },
    deliveryTypeLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: Colors.text
    },
    deliveryTypeLabelActive: {
        color: Colors.primary,
        fontWeight: '700'
    },
    deliveryTypeDescription: {
        fontSize: 12, // Increased from 11 to 12
        color: Colors.mutedText,
        textAlign: 'center',
        lineHeight: 15 // Increased from 14 to 15
    },
    // Packers & Movers Styles
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        paddingHorizontal: Spacing.md,
        marginBottom: Spacing.sm,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2
    },
    searchIcon: {
        marginRight: Spacing.sm
    },
    searchInput: {
        flex: 1,
        paddingVertical: Spacing.md,
        fontSize: 16,
        color: Colors.text,
        borderRadius: 4 // Changed to square-like appearance
    },
    itemsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.sm,
        marginBottom: Spacing.lg
    },
    itemCard: {
        width: '48%',
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        padding: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        marginBottom: Spacing.sm
    },
    itemCardContent: {
        alignItems: 'center',
        marginBottom: Spacing.sm
    },
    itemIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#f8f9ff',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.sm
    },
    itemName: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
        marginBottom: 2
    },
    itemCategory: {
        fontSize: 12, // Increased from 11 to 12
        color: Colors.mutedText,
        textAlign: 'center',
        textTransform: 'capitalize'
    },
    quantitySelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f8f9fa',
        borderRadius: Radius.md,
        paddingVertical: Spacing.sm
    },
    quantityBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2
    },
    quantityText: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text,
        marginHorizontal: Spacing.md,
        minWidth: 24,
        textAlign: 'center'
    },
    selectedItemsSummary: {
        backgroundColor: '#f8f9ff',
        borderRadius: Radius.md,
        padding: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.primary,
        alignItems: 'center'
    },
    summaryTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.primary
    },
    // New Package UI Styles
    badgeContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.sm,
        marginBottom: Spacing.md
    },
    sizeBadge: {
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: Colors.border,
        borderRadius: Radius.xl,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        minWidth: 50,
        alignItems: 'center'
    },
    sizeBadgeActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
        shadowOpacity: 0.15,
        elevation: 6
    },
    sizeBadgeText: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.text
    },
    sizeBadgeTextActive: {
        color: '#fff'
    },
    containerBadge: {
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: Colors.border,
        borderRadius: Radius.xl,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs
    },
    containerBadgeActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
        shadowOpacity: 0.15,
        elevation: 6
    },
    containerBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        color: Colors.text
    },
    containerBadgeTextActive: {
        color: '#fff'
    },
    sliderContainer: {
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
        elevation: 3
    },
    slider: {
        width: '100%',
        height: 40,
        marginBottom: Spacing.sm
    },
    sliderThumb: {
        backgroundColor: Colors.primary,
        width: 24,
        height: 24,
        borderRadius: 12,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6
    },
    sliderTrack: {
        height: 6,
        borderRadius: 3
    },
    sliderLabels: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    sliderLabel: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '600'
    },
    dropdownContainer: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.primary,
        marginBottom: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        overflow: 'hidden'
    },
    dropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    dropdownItemActive: {
        backgroundColor: Colors.primary
    },
    dropdownItemContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        flex: 1
    },
    dropdownItemText: {
        fontSize: 16,
        fontWeight: '600',
        color: Colors.text
    },
    dropdownItemTextActive: {
        color: '#fff',
        fontWeight: '700'
    },
    // Multi-Selector Styles
    multiSelectContainer: {
        backgroundColor: '#fff',
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.primary,
        marginBottom: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        overflow: 'hidden'
    },
    multiSelectItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    multiSelectItemActive: {
        backgroundColor: Colors.primary
    },
    multiSelectItemContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        flex: 1
    },
    multiSelectCheckbox: {
        width: 20,
        height: 20,
        borderRadius: 4,
        borderWidth: 2,
        borderColor: Colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff'
    },
    multiSelectCheckboxActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary
    },
    multiSelectItemText: {
        fontSize: 16,
        fontWeight: '600',
        color: Colors.text
    },
    multiSelectItemTextActive: {
        color: '#fff',
        fontWeight: '700'
    },
    selectedContentSummary: {
        backgroundColor: '#f8f9ff',
        borderRadius: Radius.md,
        padding: Spacing.md,
        marginBottom: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.primary
    },
    selectedContentTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.primary,
        marginBottom: Spacing.sm
    },
    selectedContentTags: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs
    },
    selectedContentTag: {
        backgroundColor: '#fff',
        borderRadius: Radius.md,
        paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        borderWidth: 1,
        borderColor: Colors.primary
    },
    selectedContentTagText: {
        fontSize: 12,
        fontWeight: '600',
        color: Colors.primary
    },
    // Drawer Selector Styles
    drawerSelector: {
        backgroundColor: '#FFFFFF',
        borderRadius: Radius.sm,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: Spacing.sm,
    },
    drawerSelectorContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg
    },
    drawerSelectorLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        flex: 1
    },
    drawerSelectorText: {
        fontSize: 17,
        fontWeight: '600',
        fontFamily: 'Poppins'
    },
    drawerSelectorTextSelected: {
        color: '#0F172A'
    },
    drawerSelectorTextPlaceholder: {
        color: '#94A3B8' // slate-400 placeholder
    },
    drawerDropdown: {
        backgroundColor: '#fff',
        borderRadius: Radius.sm,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginTop: -4,
        marginBottom: Spacing.md,
        shadowColor: Colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: 6,
        overflow: 'hidden'
    },
    drawerOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    drawerOptionSelected: {
        backgroundColor: Colors.primary
    },
    drawerOptionContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        flex: 1
    },
    drawerOptionText: {
        fontSize: 17, // Increased from 16 to 17
        fontWeight: '600',
        color: Colors.text
    },
    drawerOptionTextSelected: {
        color: '#fff',
        fontWeight: '700'
    },
    drawerOptionSizeSymbol: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text
    },
    drawerOptionSizeSymbolSelected: {
        color: '#fff',
        fontWeight: '800'
    },
    drawerOptionWeightRange: {
        fontSize: 16,
        fontWeight: '400',
        color: Colors.mutedText
    },
    drawerOptionWeightRangeSelected: {
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '500'
    },
    formContainer: {
        flex: 1
    },
    // Enhanced Truck Booking Styles
    enhancedHeader: {
        alignItems: 'center',
        marginBottom: Spacing.xl,
        paddingHorizontal: Spacing.lg
    },
    enhancedTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: Spacing.sm,
        textAlign: 'center'
    },
    enhancedSubtitle: {
        fontSize: 16,
        color: '#6B7280',
        textAlign: 'center',
        lineHeight: 22
    },
    enhancedVehicleGrid: {
        gap: Spacing.lg,
        marginBottom: Spacing.xl
    },
    enhancedVehicleCard: {
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: Spacing.xl,
        borderWidth: 2,
        borderColor: '#E5E7EB',
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 6,
        position: 'relative'
    },
    enhancedVehicleCardActive: {
        borderColor: Colors.primary,
        backgroundColor: '#F0FDF4',
        shadowOpacity: 0.2,
        elevation: 12
    },
    enhancedVehicleIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.lg,
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4
    },
    enhancedVehicleIcon: {
        fontSize: 32
    },
    enhancedVehicleContent: {
        flex: 1
    },
    enhancedVehicleName: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: Spacing.sm
    },
    enhancedVehicleNameActive: {
        color: Colors.primary
    },
    enhancedVehicleDescription: {
        fontSize: 14,
        color: '#6B7280',
        lineHeight: 20,
        marginBottom: Spacing.lg
    },
    enhancedVehicleSpecs: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.lg,
        backgroundColor: '#F9FAFB',
        borderRadius: 12,
        padding: Spacing.md
    },
    enhancedSpecItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs
    },
    enhancedSpecText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#374151'
    },
    enhancedVehiclePricing: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.lg,
        backgroundColor: '#F0F9FF',
        borderRadius: 12,
        padding: Spacing.md
    },
    enhancedPriceItem: {
        alignItems: 'center'
    },
    enhancedPriceLabel: {
        fontSize: 12, // Increased from 11 to 12
        color: '#6B7280',
        fontWeight: '600',
        marginBottom: 2
    },
    enhancedPriceValue: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.primary
    },
    enhancedUseCases: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs
    },
    enhancedUseCaseTag: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: 16,
        marginRight: Spacing.xs
    },
    enhancedUseCaseText: {
        fontSize: 12, // Increased from 11 to 12
        fontWeight: '600'
    },
    enhancedSelectedIndicator: {
        position: 'absolute',
        top: Spacing.lg,
        right: Spacing.lg,
        backgroundColor: '#10B981',
        borderRadius: 12,
        padding: Spacing.xs
    },
    enhancedPrimaryBtn: {
        backgroundColor: Colors.primary,
        borderRadius: 16,
        paddingVertical: Spacing.lg,
        paddingHorizontal: Spacing.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8
    },
    enhancedPrimaryBtnDisabled: {
        backgroundColor: '#9CA3AF',
        shadowOpacity: 0.1
    },
    enhancedPrimaryBtnText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16
    },
    enhancedSelectedVehicleCard: {
        backgroundColor: '#F8FAFC',
        borderRadius: 16,
        padding: Spacing.lg,
        marginBottom: Spacing.lg,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2
    },
    enhancedSelectedVehicleHeader: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    enhancedSelectedVehicleIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.md
    },
    enhancedSelectedVehicleIcon: {
        fontSize: 24
    },
    enhancedSelectedVehicleInfo: {
        flex: 1
    },
    enhancedSelectedVehicleName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 2
    },
    enhancedSelectedVehicleCapacity: {
        fontSize: 12,
        color: '#6B7280'
    },
    enhancedChangeVehicleBtn: {
        backgroundColor: Colors.primary,
        borderRadius: 8,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs
    },
    enhancedChangeVehicleBtnText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600'
    },
    enhancedSection: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: Spacing.lg,
        marginBottom: Spacing.lg,
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2
    },
    enhancedSectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: Spacing.lg
    },
    enhancedSliderContainer: {
        backgroundColor: '#F9FAFB',
        borderRadius: 16,
        padding: Spacing.lg,
        marginBottom: Spacing.md,
        borderWidth: 1,
        borderColor: '#E5E7EB'
    },
    enhancedInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: Radius.sm,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        marginBottom: Spacing.sm,
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },
    enhancedInput: {
        flex: 1,
        fontSize: 16,
        color: '#1F2937',
        marginLeft: Spacing.md
    },
    // All India Parcel specific styles
    dimensionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: Spacing.sm,
        marginBottom: Spacing.md
    },
    dimensionInput: {
        flex: 1
    },
    // Dimensions Badge Styles
    dimensionsBadgeContainer: {
        marginBottom: Spacing.md,
        alignItems: 'flex-start'
    },
    dimensionsBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(74, 222, 128, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(74, 222, 128, 0.3)',
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 6
    },
    dimensionsBadgeText: {
        fontSize: 14,
        fontWeight: '600',
        color: Colors.primary,
        fontFamily: 'Inter-SemiBold'
    },
    enhancedDeliveryTypeContainer: {
        gap: Spacing.md
    },
    enhancedDeliveryTypeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: Spacing.lg,
        borderWidth: 2,
        borderColor: '#E5E7EB',
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3
    },
    enhancedDeliveryTypeCardActive: {
        borderColor: '#10B981',
        backgroundColor: '#F0FDF4',
        shadowOpacity: 0.15,
        elevation: 6
    },
    enhancedDeliveryTypeIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.md
    },
    enhancedDeliveryTypeContent: {
        flex: 1
    },
    enhancedDeliveryTypeLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1F2937',
        marginBottom: 2
    },
    enhancedDeliveryTypeLabelActive: {
        color: '#10B981',
        fontWeight: '700'
    },
    enhancedDeliveryTypeDescription: {
        fontSize: 14,
        color: '#6B7280'
    },
    // Service Grid Styles
    serviceGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: Spacing.xl,
        paddingHorizontal: Spacing.sm
    },
    serviceCard: {
        width: '48%',
        height: 120,
        backgroundColor: '#F5F5F7', // grey instead of green
        borderRadius: 16,
        padding: Spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#E5E7EB', // neutral border
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        marginBottom: Spacing.md
    },
    serviceCardActive: {
        borderColor: Colors.primary,
        backgroundColor: '#F0FDF4',
        shadowOpacity: 0.15,
        elevation: 6
    },
    serviceCardIconContainer: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#DCFCE7',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.md,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2
    },
    serviceCardIconContainerActive: {
        backgroundColor: Colors.primary,
        shadowOpacity: 0.2,
        elevation: 4
    },
    serviceCardText: {
        fontSize: 14,
        fontWeight: '600',
        color: Colors.text,
        textAlign: 'center',
        lineHeight: 18
    },
    serviceCardTextActive: {
        color: Colors.primary,
        fontWeight: '700'
    },
    // Compact Service Grid Styles (matching explore page)
    serviceGridCompact: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: Spacing.lg,
        gap: Spacing.sm
    },
    serviceCardCompact: {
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
    },
    serviceCardCompactActive: {
        borderColor: Colors.primary,
        backgroundColor: '#F0FDF4',
        borderWidth: 2
    },
    serviceIconCompact: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#DCFCE7',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.xs
    },
    serviceIconCompactActive: {
        backgroundColor: Colors.primary
    },
    serviceNameCompact: {
        fontSize: 12, // Increased from 11 to 12
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
        lineHeight: 15 // Increased from 14 to 15
    },
    serviceNameCompactActive: {
        color: Colors.primary
    },
    // Compact Truck Vehicle Styles
    compactHeader: {
        alignItems: 'center',
        marginBottom: Spacing.lg,
        paddingHorizontal: Spacing.lg
    },
    compactTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.primary,
        marginBottom: Spacing.sm,
        textAlign: 'center'
    },
    compactSubtitle: {
        fontSize: 14,
        color: '#6B7280',
        textAlign: 'center',
        lineHeight: 20
    },
    compactVehicleGrid: {
        gap: Spacing.md,
        marginBottom: Spacing.lg
    },
    compactVehicleCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: Spacing.md,
        borderWidth: 2,
        borderColor: '#E5E7EB',
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        position: 'relative',
        flexDirection: 'row',
        alignItems: 'center'
    },
    compactVehicleCardActive: {
        borderColor: Colors.primary,
        backgroundColor: '#F0FDF4',
        shadowOpacity: 0.15,
        elevation: 6
    },
    compactVehicleIcon: {
        width: 48,
        height: 48,
        marginRight: Spacing.md,
    },
    compactVehicleContent: {
        flex: 1
    },
    compactVehicleName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: Spacing.xs
    },
    compactVehicleNameActive: {
        color: Colors.primary
    },
    compactVehicleSpecs: {
        flexDirection: 'row',
        marginBottom: Spacing.xs,
        gap: Spacing.md
    },
    compactSpecItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
    },
    compactSpecText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6B7280'
    },
    compactVehiclePricing: {
        marginTop: Spacing.xs
    },
    compactPriceText: {
        fontSize: 12,
        fontWeight: '600',
        color: Colors.primary
    },
    compactSelectedIndicator: {
        position: 'absolute',
        top: Spacing.sm,
        right: Spacing.sm,
        backgroundColor: '#10B981',
        borderRadius: 10,
        padding: 2
    },
    compactPrimaryBtn: {
        backgroundColor: Colors.primary,
        borderRadius: 12,
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6
    },
    compactPrimaryBtnDisabled: {
        backgroundColor: '#9CA3AF',
        shadowOpacity: 0.1
    },
    compactPrimaryBtnText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16
    },
    // Full Width Button Styles (Book Now button)
    fullWidthBtn: {
        backgroundColor: Colors.primary,
        paddingVertical: 18,
        paddingHorizontal: 28,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: Spacing.md,
        width: '100%',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 6
    },
    fullWidthBtnTxt: {
        color: '#fff',
        fontWeight: '800',
        fontSize: 18
    },
    // Read-only input styles
    readOnlyInput: {
        backgroundColor: '#F9FAFB',
        borderColor: '#E5E7EB'
    },
    readOnlyText: {
        color: '#6B7280',
        fontStyle: 'italic'
    },
    // Content Selection Button Styles
    contentSelectionButton: {
        backgroundColor: '#FFFFFF',
        borderRadius: Radius.sm,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: Spacing.sm,
    },
    contentSelectionButtonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.md
    },
    contentSelectionButtonText: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        color: '#0F172A',
        fontFamily: 'Poppins'
    },
    contentSelectionButtonTextPlaceholder: {
        color: '#94A3B8' // slate-400 placeholder
    },
    // Content Selection Modal Styles
    contentModal: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        zIndex: 25,
        justifyContent: 'center',
        alignItems: 'center'
    },
    contentModalContent: {
        backgroundColor: '#fff',
        borderRadius: Radius.xl,
        width: '90%',
        maxHeight: '80%',
        shadowColor: '#333333',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 10
    },
    contentModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border
    },
    contentModalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: Colors.text
    },
    closeModalButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f8f9fa',
        alignItems: 'center',
        justifyContent: 'center'
    },
    contentModalList: {
        maxHeight: 300,
        paddingHorizontal: Spacing.lg
    },
    contentModalItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        borderRadius: Radius.md,
        marginVertical: 2
    },
    contentModalItemContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        flex: 1
    },
    contentModalCheckbox: {
        width: 20,
        height: 20,
        borderRadius: 4,
        borderWidth: 2,
        borderColor: Colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff'
    },
    contentModalCheckboxActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary
    },
    contentModalItemText: {
        fontSize: 16,
        fontWeight: '600',
        color: Colors.text
    },
    doneButton: {
        backgroundColor: Colors.primary,
        marginHorizontal: Spacing.xl,
        marginVertical: Spacing.lg,
        paddingVertical: Spacing.md,
        borderRadius: Radius.lg,
        alignItems: 'center',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6
    },
    doneButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700'
    },
    // Review Header with Edit Button
    reviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: Spacing.sm
    },
    editButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: Radius.md,
        backgroundColor: '#f8f9ff',
        borderWidth: 1,
        borderColor: Colors.primary
    },
    editButtonText: {
        color: Colors.primary,
        fontSize: 14,
        fontWeight: '600'
    },
    // Weight Input with Unit Selector
    weightInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.xs
    },
    weightInput: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: Radius.sm,
        paddingHorizontal: Spacing.md,
        fontSize: 17,
        color: Colors.text,
        height: 48,
        flex: 1,
        fontFamily: 'Poppins'
    },
    weightUnitSelector: {
        flexDirection: 'row',
        gap: Spacing.xs,
        borderRadius: 12,
        padding: 4,
        backgroundColor: '#E2E8F0',
        alignSelf: 'flex-start'
    },
    weightUnitButton: {
        paddingHorizontal: Spacing.md,
        paddingVertical: 8,
        backgroundColor: 'transparent',
        minHeight: 40,
        minWidth: 64,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 10
    },
    weightUnitButtonActive: {
        backgroundColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
        elevation: 4
    },
    weightUnitText: {
        fontSize: 13,
        fontWeight: '600',
        color: Colors.primary
    },
    weightUnitTextActive: {
        color: '#fff',
        fontWeight: '700'
    },
    // Phone Input with +91 Prefix
    phoneInputContainer: {
        flexDirection: 'row',
        alignItems: 'stretch',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: Radius.sm,
        height: 54,
        marginBottom: Spacing.sm,
        overflow: 'hidden'
    },
    phonePrefix: {
        paddingHorizontal: Spacing.md,
        backgroundColor: '#F8FAFC',
        borderRightWidth: 1.5,
        borderRightColor: '#CBD5E1',
        fontSize: 17,
        fontWeight: '600',
        color: '#0F172A',
        textAlignVertical: 'center',
        includeFontPadding: false,
        lineHeight: 54,
    },
    phoneInput: {
        flex: 1,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: 17,
        color: Colors.text,
        minHeight: 48
    },
    // Time Badge Styles
    timeBadgeContainer: {
        marginVertical: Spacing.sm
    },
    timeBadge: {
        backgroundColor: '#F0FDF4',
        borderWidth: 2,
        borderColor: Colors.primary,
        borderRadius: Radius.md,
        padding: Spacing.md,
        marginBottom: Spacing.xs
    },
    timeBadgeHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.sm
    },
    timeBadgeTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: Colors.primary
    },
    timeBadgeDetails: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingTop: Spacing.sm,
        borderTopWidth: 1,
        borderTopColor: '#D1FAE5'
    },
    timeBadgeItem: {
        alignItems: 'center',
        flex: 1
    },
    timeBadgeLabel: {
        fontSize: 12,
        color: Colors.mutedText,
        fontWeight: '600',
        marginBottom: 4
    },
    timeBadgeValue: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.primary
    },
    timeBadgeDivider: {
        width: 1,
        height: 40,
        backgroundColor: '#D1FAE5',
        marginHorizontal: Spacing.sm
    }
});

ServiceFlowDrawer.displayName = 'ServiceFlowDrawer';

export default ServiceFlowDrawer;



