import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TouchableOpacity,   View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  TextInput,
  Modal,
  Animated,
  Dimensions,
  Image,
  Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { useRouter, useFocusEffect } from 'expo-router';
import { captainTripApi } from '../../lib/api';
import { Feather } from '@expo/vector-icons';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Colors, Spacing, Radius } from '../../constants/colors';
import { useAppTheme } from '@/context/ThemeContext';
import { useThemeStyles } from '../../hooks/use-theme-styles';
import { useScrollNavbar } from '../../hooks/use-scroll-navbar';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/* -------------------- THEME MAPPINGS -------------------- */
const THEME = {
  primary: Colors.primary,
  accent: Colors.primaryLight,
  textDark: Colors.text,
  text: Colors.text,
  textMuted: Colors.mutedText,
  background: Colors.background,
  border: Colors.border,
  white: Colors.white,
  card: Colors.card,
  danger: Colors.danger,
  blue: Colors.primary,
  purple: '#818CF8',
  orange: Colors.gold,
  success: Colors.success,
};

const faqIconMap: { [key: string]: React.ComponentProps<typeof Feather>['name'] } = {
  'General FAQs': 'help-circle',
  'App Issues': 'smartphone',
  'Earnings & Payments': 'dollar-sign',
  'Trip Management': 'map-pin',
  'Profile & Documents': 'file-text',
  'Contact Support': 'message-square',
};

const faqColorMap: { [key: string]: string } = {
  'General FAQs': THEME.blue,
  'App Issues': THEME.danger,
  'Earnings & Payments': THEME.success,
  'Trip Management': THEME.orange,
  'Profile & Documents': THEME.purple,
  'Contact Support': THEME.primary,
};

export default function HelpScreen() {
  const { captain } = useAuth();
  const { setNavbarVisible } = useNavbar();
  const { theme, isDark } = useAppTheme();
  const styles = useThemeStyles(getStyles);
  const router = useRouter();
  const { handleScroll } = useScrollNavbar();
  const lastScrollY = useRef(0);
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedFaq, setSelectedFaq] = useState<string | null>(null);
  const modalScale = useRef(new Animated.Value(0)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

  // Show navbar when this screen is focused
  useFocusEffect(
    useCallback(() => {
      setNavbarVisible(true);
    }, [setNavbarVisible])
  );

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await captainTripApi.getProfile();
        if (response?.data) {
          setProfileData(response.data);
          if (response.data.driverVehiclePhotoUrl) {
            setDriverVehiclePhoto(response.data.driverVehiclePhotoUrl);
          }
        }
      } catch (error) {
        // console.warn('Failed to fetch profile:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const faqCategories = [
    {
      title: 'General FAQs',
      description: 'Basic information about Winkget Express',
    },
    {
      title: 'App Issues',
      description: 'Troubleshooting app problems',
    },
    {
      title: 'Earnings & Payments',
      description: 'Payment, rates, and incentives',
    },
    {
      title: 'Trip Management',
      description: 'Accepting, completing, and managing trips',
    },
    {
      title: 'Profile & Documents',
      description: 'Profile updates and document verification',
    },
    {
      title: 'Contact Support',
      description: 'Get help from our support team',
    },
  ];

  const faqContent: { [key: string]: { title: string; items: string[] } } = {
    'General FAQs': {
      title: 'General FAQs',
      items: [
        'What is Winkget Express?',
        'Winkget Express is a comprehensive logistics platform that connects captains (drivers) with customers for various services including bike rides, cab bookings, parcel delivery, and packers & movers services.',
        '',
        'How do I get started as a captain?',
        'To get started, complete your profile, upload required documents (driving license, Aadhar card, vehicle registration, insurance, and driver-vehicle photo), and wait for verification. Once verified, you can go online and start accepting trips.',
        '',
        'What services can I offer?',
        'The services you can offer depend on your vehicle type:\n• Bike: Bike Ride, Local Parcel\n• Cab: Cab Booking\n• Truck: Truck Booking, All India Parcel, Packers Movers',
        '',
        'How do I go online?',
        'Simply toggle the "Availability" switch on your home screen to go online. When online, you will receive trip requests based on your enabled services.',
      ],
    },
    'App Issues': {
      title: 'App Issues',
      items: [
        'The app is not showing my location correctly',
        'Ensure location permissions are granted in your device settings. Go to Settings > Apps > Winkget Express > Permissions and enable Location. Then restart the app.',
        '',
        'I am not receiving trip requests',
        'Check the following:\n• Ensure you are online (toggle switch is ON)\n• Verify your services are enabled in Profile > Services Offered\n• Check your internet connection\n• Make sure your location services are enabled',
        '',
        'The app crashes or freezes',
        'Try these steps:\n1. Force close the app and restart it\n2. Clear app cache (Settings > Apps > Winkget Express > Clear Cache)\n3. Update to the latest version\n4. Restart your device\n5. If issues persist, contact support',
        '',
        'I cannot see the map',
        'The map feature may be temporarily disabled. You can still navigate using the "Open in Google Maps" option when you accept a trip.',
      ],
    },
    'Earnings & Payments': {
      title: 'Earnings & Payments',
      items: [
        'How are my earnings calculated?',
        'Earnings are calculated based on:\n• Base fare for the service type\n• Distance traveled\n• Vehicle type\n• Additional charges (if applicable)\n\nFinal fare may vary based on actual distance traveled.',
        '',
        'When do I get paid?',
        'Earnings are credited to your account after each completed trip. You can view your daily earnings on the home screen and detailed earnings in the Earnings section.',
        '',
        'How can I view my earnings history?',
        'Tap the "₹ Earnings" button on your home screen to view detailed earnings, trip history, and payment summaries.',
        '',
        'What if I have payment issues?',
        'If you notice any discrepancies in your earnings or payment issues, contact support immediately with trip details and we will resolve it promptly.',
      ],
    },
    'Trip Management': {
      title: 'Trip Management',
      items: [
        'How do I accept a trip?',
        'When you receive an incoming ride request, review the pickup and drop-off locations, fare, distance, and ETA. Tap "Accept" to accept the trip, or "Cancel" to decline.',
        '',
        'What should I do after accepting a trip?',
        '1. Navigate to the pickup location using Google Maps\n2. Tap "I Have Reached Pickup" when you arrive\n3. Enter the 4-digit OTP provided by the customer\n4. Start the trip after OTP verification\n5. Navigate to the destination\n6. Complete the trip upon arrival',
        '',
        'What if I cannot find the pickup location?',
        'You can call the customer using the contact number provided in the trip details. Use the "Open in Google Maps" option for navigation assistance.',
        '',
        'Can I cancel an accepted trip?',
        'Canceling accepted trips may affect your rating. Only cancel in genuine emergencies. Contact support if you need to cancel due to unavoidable circumstances.',
        '',
        'What if the customer is not available?',
        'Wait at the pickup location for a reasonable time. If the customer does not arrive, contact support for assistance.',
      ],
    },
    'Profile & Documents': {
      title: 'Profile & Documents',
      items: [
        'What documents do I need to upload?',
        'You need to upload:\n• Driving License (valid)\n• Aadhar Card (government ID)\n• Vehicle Registration Certificate (RC)\n• Vehicle Insurance (valid)\n• Driver with Vehicle Photo (clear photo of you with your vehicle)',
        '',
        'How long does verification take?',
        'Document verification typically takes 24-48 hours. You will be notified once your documents are verified. Ensure all documents are clear and valid.',
        '',
        'What if my documents are rejected?',
        'If documents are rejected, you will receive a notification with the reason. Upload corrected documents and resubmit for verification.',
        '',
        'How do I update my profile information?',
        'Go to Profile tab to view and update your personal information. Changes to vehicle type or city may require re-verification.',
        '',
        'How do I enable/disable services?',
        'In Profile > Services Offered, toggle the services you want to offer. Only enabled services will show trip requests. You can change this anytime.',
      ],
    },
    'Contact Support': {
      title: 'Contact Support',
      items: [
        'How can I contact support?',
        'You can reach our support team through:\n• Help & Support section (this page)\n• My Tickets button in the header\n• Email: support@winkgetexpress.com\n• Phone: 1800-XXX-XXXX (24/7 helpline)',
        '',
        'What information should I provide when contacting support?',
        'When contacting support, please provide:\n• Your captain ID/phone number\n• Trip ID (if related to a trip)\n• Detailed description of the issue\n• Screenshots (if applicable)\n• Date and time of the issue',
        '',
        'How quickly will I get a response?',
        'We aim to respond to all queries within 24 hours. For urgent issues, call our 24/7 helpline for immediate assistance.',
        '',
        'Can I track my support tickets?',
        'Yes! Tap "My Tickets" in the Help & Support header to view all your support tickets and their status.',
      ],
    },
  };

  useEffect(() => {
    if (selectedFaq) {
      Animated.parallel([
        Animated.spring(modalScale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }),
        Animated.timing(modalOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(modalScale, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(modalOpacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [selectedFaq]);

  const openFaqModal = (faqTitle: string) => {
    setSelectedFaq(faqTitle);
  };

  const closeFaqModal = () => {
    setSelectedFaq(null);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }

  return (
    <View style={styles.container}>

      <ScrollView
        style={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={['#002D9C', '#0F62FE', '#458FFF']}
          style={styles.heroCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.heroBgCircle} />
          <Text style={styles.headerTitle}>Help Center</Text>
          <Text style={styles.headerSubtitle}>We're here 24/7</Text>
          <Text style={styles.heroGreeting}>Hi Captain 👋</Text>
          <Text style={styles.heroTitle}>How can we help you today?</Text>
          <View style={styles.searchBox}>
            <Feather name="search" size={16} color="#64748B" />
            <TextInput
              placeholder="Search for help"
              placeholderTextColor="#64748B"
              style={styles.searchInput}
            />
          </View>
        </LinearGradient>

        <View style={styles.actionTilesRow}>
          <TouchableOpacity style={styles.actionTile} >
            <View style={[styles.actionIconBox, { backgroundColor: '#DBEAFE' }]}>
              <Feather name="message-circle" size={20} color="#2563EB" />
            </View>
            <Text style={styles.actionTileText}>Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionTile} >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(39, 174, 96, 0.15)' }]}>
              <Feather name="phone" size={20} color="#27AE60" />
            </View>
            <Text style={styles.actionTileText}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionTile} >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
              <Feather name="alert-triangle" size={20} color="#EF4444" />
            </View>
            <Text style={styles.actionTileText}>SOS</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.aiBanner}>
          <LinearGradient colors={['#2563EB', '#38BDF8']} style={styles.aiIconBox} start={{x:0, y:0}} end={{x:1, y:1}}>
            <Feather name="message-square" size={24} color="#FFF" />
          </LinearGradient>
          <View style={styles.aiTextCol}>
            <Text style={styles.aiTitle}>DriveSmart AI Assistant</Text>
            <Text style={styles.aiSub}>Get instant answers, 24/7</Text>
          </View>
          <Feather name="chevron-right" size={16} color="#64748B" />
        </TouchableOpacity>

        <View style={styles.faqsSection}>
          <Text style={styles.sectionTitle}>Quick help</Text>
          <View style={styles.faqsCard}>
            {[
              "How do I withdraw my earnings?",
              "When are weekly payouts processed?",
              "What if a customer cancels mid-trip?",
              "How to update my vehicle documents?",
            ].map((f, i) => (
              <TouchableOpacity key={i} style={[styles.faqRow, i !== 3 && styles.faqBorder]}>
                <Text style={styles.faqText}>{f}</Text>
                <Feather name="chevron-right" size={16} color="#64748B" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.gridSection}>
          <TouchableOpacity style={styles.gridTile}>
            <Feather name="users" size={20} color="#2563EB" />
            <Text style={styles.gridTileTitle}>Captain community</Text>
            <Text style={styles.gridTileSub}>Ask peers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridTile}>
            <Feather name="mic" size={20} color="#2563EB" />
            <Text style={styles.gridTileTitle}>Voice support</Text>
            <Text style={styles.gridTileSub}>Hands-free</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridTile}>
            <Feather name="shield" size={20} color="#2563EB" />
            <Text style={styles.gridTileTitle}>Safety center</Text>
            <Text style={styles.gridTileSub}>Stay protected</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridTile}>
            <Feather name="file-text" size={20} color="#2563EB" />
            <Text style={styles.gridTileTitle}>Report issue</Text>
            <Text style={styles.gridTileSub}>Open a ticket</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.ticketsSection}>
          <View style={styles.ticketsCard}>
            <Text style={styles.ticketsHeader}>Your open tickets</Text>
            <View style={styles.ticketItem}>
              <View>
                <Text style={styles.ticketTitle}>#TK-5821 · Payout delay</Text>
                <Text style={styles.ticketSub}>Updated 2h ago</Text>
              </View>
              <View style={styles.ticketBadge}>
                <Text style={styles.ticketBadgeText}>In review</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";
  const bg = isDark ? "#0B0F19" : Colors.background;
  const cardBg = isDark ? "#131926" : Colors.card;
  const textPrimary = isDark ? "#E2E8F0" : Colors.text;
  const textTitle = isDark ? "#FFFFFF" : Colors.text;
  const textMuted = isDark ? "#94A3B8" : Colors.mutedText;
  const borderColor = isDark ? "#1F2E4D" : Colors.border;
  const innerBorder = isDark ? "#1A2333" : Colors.border;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: bg },
    scrollContainer: { flex: 1, backgroundColor: bg },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: bg },
    headerGradient: { paddingTop: 64, paddingHorizontal: 20, paddingBottom: 24, borderBottomWidth: 1.5, borderColor: borderColor },
    headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backButton: { marginRight: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.08)', justifyContent: 'center', alignItems: 'center', borderWidth: 1.2, borderColor: 'rgba(255, 255, 255, 0.12)' },
    leftHeader: { flex: 1 },
    title: { fontSize: 26, fontWeight: 'bold', color: textTitle },
    subtitle: { fontSize: 14, color: textMuted, marginTop: 4, fontWeight: '500' },
    ticketButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: cardBg, borderWidth: 1.5, borderColor: borderColor, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.md, gap: 8 },
    ticketText: { fontSize: 14, fontWeight: '700', color: textPrimary },
    profileCard: { flexDirection: 'row', backgroundColor: cardBg, marginHorizontal: 16, marginTop: 20, marginBottom: 20, padding: 18, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: borderColor, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: isDark ? 0.2 : 0.15, shadowRadius: 8, elevation: 4, alignItems: 'center' },
    profileAvatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: isDark ? '#1C263F' : '#E0E7FF', borderWidth: 1.5, borderColor: borderColor, justifyContent: 'center', alignItems: 'center', marginRight: 16, overflow: 'hidden' },
    profileAvatarImage: { width: '100%', height: '100%' },
    avatarInner: { width: '100%', height: '100%', backgroundColor: cardBg, justifyContent: 'center', alignItems: 'center' },
    profileContent: { flex: 1 },
    profileName: { fontSize: 18, fontWeight: '800', color: textTitle, marginBottom: 8 },
    profileDetailsRow: { flexDirection: 'column', gap: 6 },
    profileDetailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    profileDetails: { fontSize: 13, color: textMuted, fontWeight: '600' },
    contactNumber: { fontSize: 13, color: textMuted, fontWeight: '600' },
    searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: cardBg, marginHorizontal: 16, paddingHorizontal: 16, borderRadius: Radius.md, marginBottom: 24, borderWidth: 1.5, borderColor: borderColor, gap: 12 },
    searchBarActive: { borderColor: '#2563EB', shadowColor: '#2563EB' },
    searchInput: { flex: 1, paddingVertical: 14, fontSize: 15, color: textPrimary },
    faqsSection: { flex: 1, paddingHorizontal: 16, paddingBottom: 120 },
    faqsTitle: { fontSize: 16, fontWeight: '800', color: textMuted, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
    faqsSubtitle: { fontSize: 14, color: textMuted, marginBottom: 16 },
    faqsList: { gap: 12 },
    faqCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: cardBg, padding: 16, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: borderColor, shadowColor: '#000' },
    faqIconContainer: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    faqContent: { flex: 1 },
    faqCardTitle: { fontSize: 15, fontWeight: '700', color: textTitle, marginBottom: 4 },
    faqDescription: { fontSize: 13, color: textMuted },
    modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(9, 13, 26, 0.85)' },
    modalBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    modalContainer: { width: SCREEN_WIDTH * 0.92, maxWidth: 500, maxHeight: '80%', zIndex: 1000 },
    modalContent: { backgroundColor: cardBg, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: borderColor, shadowColor: '#000' },
    modalHeader: { flexDirection: 'row', alignItems: 'center', padding: 18, borderBottomWidth: 1.5, borderBottomColor: borderColor, backgroundColor: bg },
    modalIconContainer: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    modalTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: textTitle },
    modalCloseButton: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: cardBg, borderWidth: 1.5, borderColor: borderColor },
    modalScrollView: { maxHeight: 380 },
    modalBody: { padding: 18 },
    modalQuestion: { fontSize: 15, fontWeight: '800', color: textTitle, marginBottom: 8, marginTop: 12, lineHeight: 22 },
    modalAnswer: { fontSize: 14, color: textMuted, lineHeight: 20, marginBottom: 16 },
    modalSpacer: { height: 12 },
    modalButton: { paddingVertical: 14, borderRadius: Radius.md, margin: 18, marginTop: 0, alignItems: 'center', justifyContent: 'center', shadowColor: '#2563EB' },
    modalButtonText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    topBarLeft: { flex: 1 },
    topBar: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20, backgroundColor: isDark ? '#080E1B' : '#0F172A' },
    topBarTitle: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
    topBarSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
    scrollContent: { flex: 1, backgroundColor: bg, paddingBottom: 110 },
    heroCard: { paddingTop: Platform.OS === 'ios' ? 64 : 48, paddingBottom: 28, paddingHorizontal: 20, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, position: 'relative', overflow: 'hidden' },
    headerTitle: { fontSize: 28, fontWeight: "800", color: "#FFFFFF" },
    headerSubtitle: { fontSize: 14, color: "rgba(255, 255, 255, 0.8)", marginTop: 4, marginBottom: 20 },
    heroBgCircle: { position: 'absolute', right: -32, top: -32, width: 128, height: 128, borderRadius: 64, backgroundColor: 'rgba(255,255,255,0.1)' },
    heroGreeting: { color: 'rgba(255,255,255,0.9)', fontSize: 12 },
    heroTitle: { color: '#FFF', fontSize: 20, fontWeight: '700', marginTop: 4, lineHeight: 28 },
    searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? '#1C263F' : '#FFF', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginTop: 16, gap: 8 },
    actionTilesRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 12, marginTop: 24 },
    actionTile: { flex: 1, backgroundColor: cardBg, borderRadius: 16, padding: 16, alignItems: 'center', shadowColor: '#0F172A', borderWidth: 1.5, borderColor: borderColor },
    actionIconBox: { width: 44, height: 44, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    actionTileText: { fontSize: 12, fontWeight: '600', color: textPrimary },
    aiBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: cardBg, marginHorizontal: 20, marginTop: 20, padding: 20, borderRadius: 24, shadowColor: '#0F172A', borderWidth: 1.5, borderColor: borderColor },
    aiIconBox: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    aiTextCol: { flex: 1, marginLeft: 12 },
    aiTitle: { fontSize: 15, fontWeight: '700', color: textTitle },
    aiSub: { fontSize: 12, color: textMuted, marginTop: 2 },
    faqRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 20 },
    faqBorder: { borderBottomWidth: 1.5, borderBottomColor: innerBorder },
    faqText: { fontSize: 14, fontWeight: '600', color: textPrimary },
    gridSection: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, gap: 12, marginTop: 24 },
    gridTile: { width: '48%', backgroundColor: cardBg, borderRadius: 20, padding: 16, borderWidth: 1.5, borderColor: borderColor, shadowColor: '#0F172A' },
    gridTileTitle: { fontSize: 14, fontWeight: '600', color: textTitle, marginTop: 12 },
    gridTileSub: { fontSize: 11, color: textMuted, marginTop: 2 },
    ticketsSection: { paddingHorizontal: 20, marginTop: 24, marginBottom: 40 },
    ticketsCard: { backgroundColor: cardBg, borderRadius: 24, padding: 20, shadowColor: '#0F172A', borderWidth: 1.5, borderColor: borderColor },
    ticketsHeader: { fontSize: 12, color: textMuted, marginBottom: 12 },
    ticketItem: { backgroundColor: bg, borderRadius: 16, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1.5, borderColor: borderColor },
    ticketTitle: { fontSize: 14, fontWeight: '600', color: textPrimary },
    ticketSub: { fontSize: 11, color: textMuted, marginTop: 2 },
    ticketBadge: { backgroundColor: 'rgba(217, 119, 6, 0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    ticketBadgeText: { color: '#D97706', fontSize: 10, fontWeight: '600' },
    sectionTitle: { fontSize: 14, fontWeight: '600', color: textTitle, marginBottom: 12 },
    faqsCard: { backgroundColor: cardBg, borderRadius: 24, shadowColor: '#0F172A', borderWidth: 1.5, borderColor: borderColor }
  });
};