import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  TextInput,
  Modal,
  Animated,
  Dimensions,
} from 'react-native';
// Use react-native-safe-area-context for better edge control
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { useRouter } from 'expo-router';
import { captainTripApi } from '../../lib/api';
import { Feather } from '@expo/vector-icons';
import { Image } from 'react-native';
import LoadingSpinner from '@/components/LoadingSpinner';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/* -------------------- THEME -------------------- */
const THEME = {
  primary: '#10B981',
  accent: '#ECFDF5',
  textDark: '#065F46',
  text: '#1F2937',
  textMuted: '#6B7280',
  background: '#F9FAFB',
  border: '#E5E7EB',
  white: '#FFFFFF',
  danger: '#DC2626',
  blue: '#2563EB', // The blue you requested
  purple: '#7C3AED',
  orange: '#F59E0B',
};

// Define icon mapping (no changes)
const faqIconMap: { [key: string]: React.ComponentProps<typeof Feather>['name'] } = {
  'General FAQs': 'help-circle',
  'App Issues': 'smartphone',
  'Earnings & Payments': 'dollar-sign',
  'Trip Management': 'map-pin',
  'Profile & Documents': 'file-text',
  'Contact Support': 'message-square',
};

// Define color mapping (no changes)
const faqColorMap: { [key: string]: string } = {
  'General FAQs': THEME.blue,
  'App Issues': THEME.danger,
  'Earnings & Payments': THEME.primary,
  'Trip Management': THEME.orange,
  'Profile & Documents': THEME.textDark,
  'Contact Support': THEME.purple,
};


export default function HelpScreen() {
  const { captain } = useAuth();
  const { setNavbarVisible } = useNavbar();
  const router = useRouter();
  const lastScrollY = useRef(0);
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  // ✅ POLISH: Add state for the search bar
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFaq, setSelectedFaq] = useState<string | null>(null);
  const modalScale = useRef(new Animated.Value(0)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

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
        console.warn('Failed to fetch profile:', error);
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

  // FAQ content for each category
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

  // Handle modal open/close with animations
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
    // ✅ POLISH: Use SafeAreaView to handle status bar with the new blue header
    // Use edges to only apply top inset padding, background color handles the rest.
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ✅ FIX: Fixed Header (the "Blue Tab") */}
      <View style={styles.header}>
        <Text style={styles.title}>Help & Support</Text>
        <Pressable 
          style={styles.ticketButton}
          // ✅ POLISH: Added placeholder onPress
          onPress={() => console.log('Navigate to My Tickets')}
        >
          <Feather name="message-square" size={16} color={THEME.white} />
          <Text style={styles.ticketText}>My Tickets</Text>
        </Pressable>
      </View>

      {/* ✅ POLISH: Moved ScrollView here to only scroll content, not the header */}
      <ScrollView 
        style={styles.scrollContainer}
        onScroll={(event) => {
          const currentScrollY = event.nativeEvent.contentOffset.y;
          if (currentScrollY < 10) {
            setNavbarVisible(true);
          } else if (currentScrollY > lastScrollY.current) {
            setNavbarVisible(false);
          } else if (currentScrollY < lastScrollY.current) {
            setNavbarVisible(true);
          }
          lastScrollY.current = currentScrollY;
        }}
        scrollEventThrottle={16}
      >
        {/* User Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            {driverVehiclePhoto ? (
              <Image 
                source={{ uri: driverVehiclePhoto }} 
                style={styles.profileAvatarImage}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.profileInitial}>{(profileData?.name || captain?.name || 'C')?.[0] || 'C'}</Text>
            )}
          </View>
          <View style={styles.profileContent}>
            <Pressable onPress={() => router.push('/profile')}>
              <Text style={styles.profileName}>{profileData?.name || captain?.name || 'Captain'}</Text>
            </Pressable>
            <View style={styles.profileDetailsRow}>
              <View style={styles.profileDetailItem}>
                <Feather name="truck" size={14} color={THEME.textMuted} />
                <Text style={styles.profileDetails}>
                  {(profileData?.vehicleType || 'UNKNOWN')?.toUpperCase()}
                </Text>
              </View>
              <View style={styles.profileDetailItem}>
                <Feather name="map-pin" size={14} color={THEME.textMuted} />
                <Text style={styles.profileCity}>
                  {profileData?.city || 'Unknown'}
                </Text>
              </View>
              <View style={styles.profileDetailItem}>
                <Feather name="phone" size={14} color={THEME.textMuted} />
                <Text style={styles.contactNumber}>{profileData?.phone || captain?.phone || 'N/A'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Feather name="search" size={20} color={THEME.textMuted} />
          <TextInput
            // ✅ POLISH: Renamed style to 'searchInput' and applied state
            style={styles.searchInput}
            placeholder="Search your queries"
            placeholderTextColor={THEME.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
        </View>

        {/* FAQs Section */}
        <View style={styles.faqsSection}>
          <Text style={styles.faqsTitle}>FAQs</Text>
          <Text style={styles.faqsSubtitle}>Find answers to common questions</Text>

          <View style={styles.faqsList}>
            {faqCategories
              .filter((faq) => {
                if (!searchQuery.trim()) return true;
                const query = searchQuery.toLowerCase();
                return (
                  faq.title.toLowerCase().includes(query) ||
                  faq.description.toLowerCase().includes(query)
                );
              })
              .map((faq, index) => {
                const iconName = faqIconMap[faq.title] || 'help-circle';
                const iconColor = faqColorMap[faq.title] || THEME.primary;
                return (
                  <Pressable 
                    key={index} 
                    style={styles.faqCard}
                    onPress={() => openFaqModal(faq.title)}
                  >
                    <View style={[styles.faqIconContainer, { backgroundColor: iconColor + '1A' }]}>
                      <Feather name={iconName} size={22} color={iconColor} />
                    </View>
                    <View style={styles.faqContent}>
                      <Text style={styles.faqTitle}>{faq.title}</Text>
                      <Text style={styles.faqDescription}>{faq.description}</Text>
                    </View>
                    <Feather name="chevron-right" size={22} color={THEME.textMuted} />
                  </Pressable>
                )
              })}
          </View>
        </View>
      </ScrollView>

      {/* FAQ Modal */}
      <Modal
        visible={!!selectedFaq}
        transparent
        animationType="none"
        onRequestClose={closeFaqModal}
      >
        <Animated.View
          style={[
            styles.modalOverlay,
            {
              opacity: modalOpacity,
            },
          ]}
        >
          <Pressable style={styles.modalBackdrop} onPress={closeFaqModal} />
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ scale: modalScale }],
              },
            ]}
          >
            {selectedFaq && faqContent[selectedFaq] && (
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <View
                    style={[
                      styles.modalIconContainer,
                      {
                        backgroundColor:
                          (faqColorMap[selectedFaq] || THEME.primary) + '1A',
                      },
                    ]}
                  >
                    <Feather
                      name={faqIconMap[selectedFaq] || 'help-circle'}
                      size={28}
                      color={faqColorMap[selectedFaq] || THEME.primary}
                    />
                  </View>
                  <Text style={styles.modalTitle}>
                    {faqContent[selectedFaq].title}
                  </Text>
                  <Pressable
                    style={styles.modalCloseButton}
                    onPress={closeFaqModal}
                  >
                    <Feather name="x" size={24} color={THEME.textMuted} />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.modalScrollView}
                  showsVerticalScrollIndicator={true}
                >
                  <View style={styles.modalBody}>
                    {faqContent[selectedFaq].items.map((item, idx) => {
                      // Check if it's a question (odd indices after filtering empty strings)
                      const isQuestion =
                        item.trim() !== '' &&
                        (idx === 0 ||
                          faqContent[selectedFaq].items[idx - 1] === '');
                      const isAnswer = !isQuestion && item.trim() !== '';

                      if (item.trim() === '') {
                        return <View key={idx} style={styles.modalSpacer} />;
                      }

                      return (
                        <Text
                          key={idx}
                          style={
                            isQuestion
                              ? styles.modalQuestion
                              : styles.modalAnswer
                          }
                        >
                          {item}
                        </Text>
                      );
                    })}
                  </View>
                </ScrollView>

                <Pressable
                  style={[
                    styles.modalButton,
                    {
                      backgroundColor:
                        faqColorMap[selectedFaq] || THEME.primary,
                    },
                  ]}
                  onPress={closeFaqModal}
                >
                  <Text style={styles.modalButtonText}>Got it</Text>
                </Pressable>
              </View>
            )}
          </Animated.View>
        </Animated.View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // ✅ FIX: Set base background to blue for the header/status bar area
    backgroundColor: THEME.blue,
  },
  // ✅ POLISH: Added a separate scroll container for the content
  scrollContainer: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.background,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 17,
    color: "#007AFF",
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: THEME.blue,
    minHeight: 120,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    // ✅ FIX: Changed text to white to be visible on blue
    color: THEME.white,
  },
  ticketButton: {
    flexDirection: 'row',
    alignItems: 'center',
    // ✅ FIX: Changed to an "outline" style button for better contrast
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: THEME.white,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
  },
  ticketText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.white,
  },
  profileCard: {
    flexDirection: 'row',
    backgroundColor: THEME.white,
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 24,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: THEME.blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    overflow: 'hidden',
  },
  profileAvatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  profileInitial: {
    fontSize: 28,
    fontWeight: '600',
    color: THEME.white,
  },
  profileContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  profileDetailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    alignItems: 'center',
  },
  profileDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 100,
  },
  profileDetails: {
    fontSize: 13,
    color: THEME.textMuted,
    fontWeight: '500',
  },
  profileCity: {
    fontSize: 13,
    color: THEME.textMuted,
    fontWeight: '500',
  },
  contactNumber: {
    fontSize: 13,
    color: THEME.text,
    fontWeight: '500',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.white,
    marginHorizontal: 20,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
    gap: 12,
  },
  // ✅ POLISH: Renamed from 'searchPlaceholder' for clarity
  searchInput: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    // ✅ POLISH: Set text color for what the user types
    color: THEME.text,
  },
  faqsSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  faqsTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 4,
  },
  faqsSubtitle: {
    fontSize: 16,
    color: THEME.textMuted,
    marginBottom: 20,
  },
  faqsList: {
    flex: 1,
  },
  faqCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.white,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  faqIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  faqContent: {
    flex: 1,
  },
  faqTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.text,
    marginBottom: 4,
  },
  faqDescription: {
    fontSize: 14,
    color: THEME.textMuted,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    width: SCREEN_WIDTH * 0.9,
    maxWidth: 500,
    maxHeight: '80%',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: THEME.white,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.background,
  },
  modalIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: THEME.text,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.background,
  },
  modalScrollView: {
    maxHeight: 400,
  },
  modalBody: {
    padding: 20,
  },
  modalQuestion: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 8,
    marginTop: 12,
    lineHeight: 24,
  },
  modalAnswer: {
    fontSize: 15,
    color: THEME.textMuted,
    lineHeight: 22,
    marginBottom: 16,
  },
  modalSpacer: {
    height: 8,
  },
  modalButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    margin: 20,
    marginTop: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.white,
  },
});