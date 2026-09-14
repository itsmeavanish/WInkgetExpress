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
  Platform,
  KeyboardAvoidingView } from 'react-native';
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
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <ScrollView
        style={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Premium Hero Section */}
        <LinearGradient
          colors={['#002D9C', '#0F62FE', '#458FFF']}
          style={styles.heroCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.heroPattern} />
          <View style={styles.heroContent}>
            <View style={styles.heroHeader}>
              <View>
                <Text style={styles.headerTitle}>Help & Support</Text>
                <Text style={styles.headerSubtitle}>We&apos;re here for you, 24/7</Text>
              </View>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Live</Text>
              </View>
            </View>

            <Text style={styles.heroGreeting}>Hello, Captain! 👋</Text>
            <Text style={styles.heroTitle}>How can we assist you?</Text>

            {/* Premium Search Bar */}
            <View style={styles.searchContainer}>
              <View style={styles.searchBox}>
                <Feather name="search" size={18} color={isDark ? '#94A3B8' : '#64748B'} />
                <TextInput
                  placeholder="Search help articles, FAQs..."
                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Feather name="x" size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Action Cards - Premium Design */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity style={[styles.quickAction, styles.quickActionPrimary]}>
            <LinearGradient
              colors={['rgba(37, 99, 235, 0.1)', 'rgba(59, 130, 246, 0.05)']}
              style={styles.quickActionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: '#2563EB' }]}>
                <Feather name="message-circle" size={22} color="#FFFFFF" />
              </View>
              <View style={styles.quickActionContent}>
                <Text style={styles.quickActionTitle}>Live Chat</Text>
                <Text style={styles.quickActionSubtitle}>Get instant help</Text>
              </View>
              <Feather name="chevron-right" size={20} color="#2563EB" />
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.quickActionsRow}>
            <TouchableOpacity style={[styles.quickAction, styles.quickActionSmall]}>
              <View style={[styles.quickActionIconSmall, { backgroundColor: 'rgba(22, 163, 74, 0.1)' }]}>
                <Feather name="phone" size={20} color="#16A34A" />
              </View>
              <Text style={styles.quickActionTitleSmall}>Call Support</Text>
              <Text style={styles.quickActionSubSmall}>24/7 Available</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.quickAction, styles.quickActionSmall]}>
              <View style={[styles.quickActionIconSmall, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                <Feather name="alert-octagon" size={20} color="#EF4444" />
              </View>
              <Text style={styles.quickActionTitleSmall}>Emergency</Text>
              <Text style={styles.quickActionSubSmall}>SOS Hotline</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* AI Assistant - Premium Card */}
        <TouchableOpacity style={styles.aiAssistantCard}>
          <View style={styles.aiAssistantLeft}>
            <LinearGradient
              colors={['#7C3AED', '#A855F7', '#C084FC']}
              style={styles.aiAssistantIcon}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Feather name="zap" size={24} color="#FFFFFF" />
            </LinearGradient>
            <View style={styles.aiAssistantText}>
              <Text style={styles.aiAssistantTitle}>AI Assistant</Text>
              <Text style={styles.aiAssistantSubtitle}>Powered by DriveSmart AI • Instant answers</Text>
            </View>
          </View>
          <View style={styles.aiAssistantBadge}>
            <Text style={styles.aiAssistantBadgeText}>Try Now</Text>
          </View>
        </TouchableOpacity>

        {/* Popular Topics */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular Topics</Text>
            <TouchableOpacity>
              <Text style={styles.sectionLink}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.topicsGrid}>
            {faqCategories.map((category, index) => {
              const iconName = faqIconMap[category.title] || 'help-circle';
              const iconColor = faqColorMap[category.title] || '#2563EB';

              return (
                <TouchableOpacity
                  key={index}
                  style={styles.topicCard}
                  onPress={() => openFaqModal(category.title)}
                >
                  <View style={[styles.topicIconContainer, { backgroundColor: iconColor + '15' }]}>
                    <Feather name={iconName} size={22} color={iconColor} />
                  </View>
                  <Text style={styles.topicTitle}>{category.title}</Text>
                  <Text style={styles.topicDescription}>{category.description}</Text>
                  <View style={styles.topicArrow}>
                    <Feather name="arrow-right" size={16} color={iconColor} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Recent Support Tickets */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Your Support Tickets</Text>
            <TouchableOpacity>
              <Text style={styles.sectionLink}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.ticketsList}>
            <View style={styles.ticketCard}>
              <View style={styles.ticketHeader}>
                <View style={styles.ticketIdContainer}>
                  <Feather name="hash" size={14} color="#64748B" />
                  <Text style={styles.ticketId}>TK-5821</Text>
                </View>
                <View style={[styles.ticketStatusBadge, { backgroundColor: 'rgba(234, 179, 8, 0.1)' }]}>
                  <View style={[styles.ticketStatusDot, { backgroundColor: '#EAB308' }]} />
                  <Text style={[styles.ticketStatusText, { color: '#EAB308' }]}>In Review</Text>
                </View>
              </View>
              <Text style={styles.ticketTitle}>Payout Delay Issue</Text>
              <Text style={styles.ticketDescription}>Weekly payout not received for last week</Text>
              <View style={styles.ticketFooter}>
                <View style={styles.ticketTime}>
                  <Feather name="clock" size={12} color="#64748B" />
                  <Text style={styles.ticketTimeText}>Updated 2h ago</Text>
                </View>
                <TouchableOpacity style={styles.ticketViewBtn}>
                  <Text style={styles.ticketViewText}>View Details</Text>
                  <Feather name="chevron-right" size={14} color="#2563EB" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Empty State or Create New Ticket */}
            <TouchableOpacity style={styles.createTicketCard}>
              <View style={styles.createTicketIcon}>
                <Feather name="plus-circle" size={20} color="#2563EB" />
              </View>
              <Text style={styles.createTicketText}>Create New Ticket</Text>
              <Text style={styles.createTicketSub}>Report an issue or ask a question</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Contact Support Section */}
        <View style={styles.section}>
          <View style={styles.contactSupportCard}>
            <LinearGradient
              colors={isDark ? ['#1E293B', '#0F172A'] : ['#F8FAFC', '#F1F5F9']}
              style={styles.contactSupportGradient}
            >
              <View style={styles.contactSupportIcon}>
                <Feather name="headphones" size={28} color="#2563EB" />
              </View>
              <Text style={styles.contactSupportTitle}>Still need help?</Text>
              <Text style={styles.contactSupportSubtitle}>Our support team is ready to assist you</Text>
              <View style={styles.contactMethods}>
                <View style={styles.contactMethod}>
                  <Feather name="mail" size={16} color="#64748B" />
                  <Text style={styles.contactMethodText}>support@winkget.com</Text>
                </View>
                <View style={styles.contactMethod}>
                  <Feather name="phone" size={16} color="#64748B" />
                  <Text style={styles.contactMethodText}>1800-123-4567</Text>
                </View>
              </View>
            </LinearGradient>
          </View>
        </View>

        {/* Bottom Spacing */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* FAQ Detail Modal */}
      {selectedFaq && (
        <Modal
          visible={!!selectedFaq}
          transparent
          animationType="none"
          onRequestClose={closeFaqModal}
        >
          <Animated.View style={[styles.modalOverlay, { opacity: modalOpacity }]}>
            <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={closeFaqModal} />
            <Animated.View style={[styles.modalContainer, { transform: [{ scale: modalScale }] }]}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <View style={[styles.modalIconContainer, { backgroundColor: faqColorMap[selectedFaq] + '15' }]}>
                    <Feather name={faqIconMap[selectedFaq] || 'help-circle'} size={24} color={faqColorMap[selectedFaq]} />
                  </View>
                  <Text style={styles.modalTitle}>{selectedFaq}</Text>
                  <TouchableOpacity style={styles.modalCloseButton} onPress={closeFaqModal}>
                    <Feather name="x" size={20} color={isDark ? '#E2E8F0' : '#1E293B'} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalScrollView} showsVerticalScrollIndicator={false}>
                  <View style={styles.modalBody}>
                    {faqContent[selectedFaq]?.items.map((item, index) => {
                      if (item === '') return <View key={index} style={styles.modalSpacer} />;
                      const isQuestion = index % 3 === 0;
                      return (
                        <View key={index}>
                          {isQuestion ? (
                            <Text style={styles.modalQuestion}>{item}</Text>
                          ) : (
                            <Text style={styles.modalAnswer}>{item}</Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                <TouchableOpacity style={styles.modalButton} onPress={closeFaqModal}>
                  <LinearGradient
                    colors={['#2563EB', '#1D4ED8']}
                    style={styles.modalButtonGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <Text style={styles.modalButtonText}>Got it, thanks!</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </Animated.View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const getStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark";
  const bg = isDark ? "#0B0F19" : "#F8FAFC";
  const cardBg = isDark ? "#131926" : "#FFFFFF";
  const textPrimary = isDark ? "#E2E8F0" : "#1E293B";
  const textTitle = isDark ? "#FFFFFF" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#64748B";
  const borderColor = isDark ? "#1E293B" : "#E2E8F0";

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: bg
    },
    scrollContent: {
      flex: 1,
      backgroundColor: bg,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: bg
    },
    // Hero Section - Premium
    heroCard: {
      paddingTop: Platform.OS === 'ios' ? 60 : 48,
      paddingBottom: 32,
      paddingHorizontal: 20,
      position: 'relative',
      overflow: 'hidden',
    },
    heroPattern: {
      position: 'absolute',
      right: -50,
      top: -50,
      width: 200,
      height: 200,
      borderRadius: 100,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
    },
    heroContent: {
      position: 'relative',
      zIndex: 1,
    },
    heroHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 24,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: -0.5,
    },
    headerSubtitle: {
      fontSize: 13,
      color: 'rgba(255, 255, 255, 0.75)',
      marginTop: 4,
      fontWeight: '500',
    },
    liveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(16, 185, 129, 0.2)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
      gap: 6,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#10B981',
    },
    liveText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#10B981',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    heroGreeting: {
      fontSize: 14,
      color: 'rgba(255, 255, 255, 0.85)',
      fontWeight: '500',
      marginBottom: 8,
    },
    heroTitle: {
      fontSize: 24,
      fontWeight: '700',
      color: '#FFFFFF',
      marginBottom: 20,
      lineHeight: 32,
    },
    searchContainer: {
      marginTop: 8,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.15)',
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: '#FFFFFF',
      fontWeight: '500',
    },
    quickActionsContainer: {
      paddingHorizontal: 20,
      marginTop: -20,
      gap: 12,
    },
    quickAction: {
      borderRadius: 20,
      overflow: 'hidden',
      backgroundColor: cardBg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 12,
      elevation: 5,
    },
    quickActionPrimary: {
      marginBottom: 8,
    },
    quickActionGradient: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 20,
      gap: 16,
    },
    quickActionIcon: {
      width: 52,
      height: 52,
      borderRadius: 16,
      justifyContent: 'center',
      alignItems: 'center',
    },
    quickActionContent: {
      flex: 1,
    },
    quickActionTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 4,
    },
    quickActionSubtitle: {
      fontSize: 13,
      color: textMuted,
      fontWeight: '500',
    },
    quickActionsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    quickActionSmall: {
      flex: 1,
      padding: 16,
    },
    quickActionIconSmall: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    quickActionTitleSmall: {
      fontSize: 15,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 4,
    },
    quickActionSubSmall: {
      fontSize: 12,
      color: textMuted,
      fontWeight: '500',
    },
    aiAssistantCard: {
      marginHorizontal: 20,
      marginTop: 20,
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1.5,
      borderColor: borderColor,
      shadowColor: '#7C3AED',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.2 : 0.1,
      shadowRadius: 12,
      elevation: 4,
    },
    aiAssistantLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 14,
    },
    aiAssistantIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    aiAssistantText: {
      flex: 1,
    },
    aiAssistantTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 3,
    },
    aiAssistantSubtitle: {
      fontSize: 12,
      color: textMuted,
      fontWeight: '500',
    },
    aiAssistantBadge: {
      backgroundColor: 'rgba(124, 58, 237, 0.1)',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
    },
    aiAssistantBadgeText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#7C3AED',
    },
    section: {
      marginTop: 32,
      paddingHorizontal: 20,
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: textTitle,
    },
    sectionLink: {
      fontSize: 14,
      fontWeight: '600',
      color: '#2563EB',
    },
    topicsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    topicCard: {
      width: '48%',
      backgroundColor: cardBg,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1.5,
      borderColor: borderColor,
      position: 'relative',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    topicIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    topicTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 6,
      lineHeight: 20,
    },
    topicDescription: {
      fontSize: 12,
      color: textMuted,
      lineHeight: 16,
      marginBottom: 8,
    },
    topicArrow: {
      position: 'absolute',
      bottom: 16,
      right: 16,
    },
    ticketsList: {
      gap: 12,
    },
    ticketCard: {
      backgroundColor: cardBg,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1.5,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    ticketHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    ticketIdContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    ticketId: {
      fontSize: 13,
      fontWeight: '700',
      color: textMuted,
    },
    ticketStatusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      gap: 6,
    },
    ticketStatusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    ticketStatusText: {
      fontSize: 12,
      fontWeight: '700',
    },
    ticketTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 6,
    },
    ticketDescription: {
      fontSize: 14,
      color: textMuted,
      lineHeight: 20,
      marginBottom: 12,
    },
    ticketFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: borderColor,
    },
    ticketTime: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    ticketTimeText: {
      fontSize: 12,
      color: textMuted,
      fontWeight: '500',
    },
    ticketViewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    ticketViewText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#2563EB',
    },
    createTicketCard: {
      backgroundColor: isDark ? 'rgba(37, 99, 235, 0.05)' : 'rgba(37, 99, 235, 0.03)',
      borderRadius: 18,
      padding: 20,
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.15)',
      borderStyle: 'dashed',
    },
    createTicketIcon: {
      marginBottom: 12,
    },
    createTicketText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#2563EB',
      marginBottom: 4,
    },
    createTicketSub: {
      fontSize: 13,
      color: textMuted,
      textAlign: 'center',
    },
    contactSupportCard: {
      marginTop: 20,
      borderRadius: 20,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.2 : 0.06,
      shadowRadius: 12,
      elevation: 4,
    },
    contactSupportGradient: {
      padding: 24,
      alignItems: 'center',
    },
    contactSupportIcon: {
      width: 64,
      height: 64,
      borderRadius: 20,
      backgroundColor: 'rgba(37, 99, 235, 0.1)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
    },
    contactSupportTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: textTitle,
      marginBottom: 8,
    },
    contactSupportSubtitle: {
      fontSize: 14,
      color: textMuted,
      textAlign: 'center',
      marginBottom: 20,
    },
    contactMethods: {
      width: '100%',
      gap: 12,
    },
    contactMethod: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
      padding: 14,
      borderRadius: 12,
    },
    contactMethodText: {
      fontSize: 14,
      fontWeight: '600',
      color: textPrimary,
    },
    modalOverlay: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
    },
    modalBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    modalContainer: {
      width: SCREEN_WIDTH * 0.92,
      maxWidth: 480,
      maxHeight: '85%',
      zIndex: 1000,
    },
    modalContent: {
      backgroundColor: cardBg,
      borderRadius: 24,
      overflow: 'hidden',
      borderWidth: 1.5,
      borderColor: borderColor,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.4 : 0.2,
      shadowRadius: 24,
      elevation: 10,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1.5,
      borderBottomColor: borderColor,
      gap: 14,
    },
    modalIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalTitle: {
      flex: 1,
      fontSize: 18,
      fontWeight: '800',
      color: textTitle,
    },
    modalCloseButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalScrollView: {
      maxHeight: 400,
    },
    modalBody: {
      padding: 20,
    },
    modalQuestion: {
      fontSize: 15,
      fontWeight: '700',
      color: textTitle,
      marginBottom: 8,
      marginTop: 12,
      lineHeight: 22,
    },
    modalAnswer: {
      fontSize: 14,
      color: textMuted,
      lineHeight: 22,
      marginBottom: 16,
    },
    modalSpacer: {
      height: 12,
    },
    modalButton: {
      margin: 20,
      marginTop: 0,
      borderRadius: 14,
      overflow: 'hidden',
      shadowColor: '#2563EB',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
    },
    modalButtonGradient: {
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#FFFFFF',
    },
  });
};