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
 Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { useRouter } from 'expo-router';
import { captainTripApi } from '../../lib/api';
import { Feather } from '@expo/vector-icons';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Colors, Spacing, Radius } from '../../constants/colors';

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
  const router = useRouter();
  const lastScrollY = useRef(0);
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [driverVehiclePhoto, setDriverVehiclePhoto] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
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
      {/* Premium Header Gradient */}
      <LinearGradient
        colors={['#1E1B4B', '#090D1A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerTop}>
          <Pressable 
            style={styles.backButton} 
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="arrow-left" size={20} color={Colors.white} />
          </Pressable>
          <View style={styles.leftHeader}>
            <Text style={styles.title}>Help & Support</Text>
            <Text style={styles.subtitle}>Get 24/7 partner support</Text>
          </View>
          <Pressable 
            style={styles.ticketButton}
            onPress={() => console.log('Navigate to My Tickets')}
          >
            <Feather name="message-square" size={16} color={Colors.white} />
            <Text style={styles.ticketText}>My Tickets</Text>
          </Pressable>
        </View>
      </LinearGradient>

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
        showsVerticalScrollIndicator={false}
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
              <View style={styles.avatarInner}>
                <Feather name="user" size={24} color={Colors.primary} />
              </View>
            )}
          </View>
          <View style={styles.profileContent}>
            <Pressable onPress={() => router.push('/profile')}>
              <Text style={styles.profileName}>{profileData?.name || captain?.name || 'Captain'}</Text>
            </Pressable>
            <View style={styles.profileDetailsRow}>
              <View style={styles.profileDetailItem}>
                <Feather name="truck" size={14} color={Colors.mutedText} />
                <Text style={styles.profileDetails}>
                  {(profileData?.vehicleType || 'UNKNOWN')?.toUpperCase()}
                </Text>
              </View>
              <View style={styles.profileDetailItem}>
                <Feather name="map-pin" size={14} color={Colors.mutedText} />
                <Text style={styles.profileDetails}>
                  {profileData?.city || 'Unknown'}
                </Text>
              </View>
              <View style={styles.profileDetailItem}>
                <Feather name="phone" size={14} color={Colors.mutedText} />
                <Text style={styles.contactNumber}>{profileData?.phone || (captain as any)?.phone || captain?.email || 'N/A'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Search Bar with active focus styling */}
        <View style={[styles.searchBar, searchFocused && styles.searchBarActive]}>
          <Feather name="search" size={20} color={searchFocused ? Colors.primary : Colors.mutedText} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search your queries..."
            placeholderTextColor={Colors.mutedText}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
        </View>

        {/* FAQs Section */}
        <View style={styles.faqsSection}>
          <Text style={styles.faqsTitle}>Frequently Asked Questions</Text>
          <Text style={styles.faqsSubtitle}>Find instant answers to your issues</Text>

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
                const iconColor = faqColorMap[faq.title] || Colors.primary;
                return (
                  <Pressable 
                    key={index} 
                    style={styles.faqCard}
                    onPress={() => openFaqModal(faq.title)}
                  >
                    <View style={[styles.faqIconContainer, { backgroundColor: iconColor + '12' }]}>
                      <Feather name={iconName} size={20} color={iconColor} />
                    </View>
                    <View style={styles.faqContent}>
                      <Text style={styles.faqCardTitle}>{faq.title}</Text>
                      <Text style={styles.faqDescription}>{faq.description}</Text>
                    </View>
                    <Feather name="chevron-right" size={20} color={Colors.mutedText} />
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
                          (faqColorMap[selectedFaq] || Colors.primary) + '12',
                      },
                    ]}
                  >
                    <Feather
                      name={faqIconMap[selectedFaq] || 'help-circle'}
                      size={24}
                      color={faqColorMap[selectedFaq] || Colors.primary}
                    />
                  </View>
                  <Text style={styles.modalTitle}>
                    {faqContent[selectedFaq].title}
                  </Text>
                  <Pressable
                    style={styles.modalCloseButton}
                    onPress={closeFaqModal}
                  >
                    <Feather name="x" size={22} color={Colors.mutedText} />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.modalScrollView}
                  showsVerticalScrollIndicator={true}
                >
                  <View style={styles.modalBody}>
                    {faqContent[selectedFaq].items.map((item, idx) => {
                      const isQuestion =
                        item.trim() !== '' &&
                        (idx === 0 ||
                          faqContent[selectedFaq].items[idx - 1] === '');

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
                        faqColorMap[selectedFaq] || Colors.primary,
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  headerGradient: {
    paddingTop: 64,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomWidth: 1.5,
    borderColor: Colors.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    marginRight: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  leftHeader: {
    flex: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.mutedText,
    marginTop: 4,
    fontWeight: '500',
  },
  ticketButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
    gap: 8,
  },
  ticketText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  profileCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 20,
    padding: 18,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
    alignItems: 'center',
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    overflow: 'hidden',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileContent: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
  },
  profileDetailsRow: {
    flexDirection: 'column',
    gap: 6,
  },
  profileDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileDetails: {
    fontSize: 13,
    color: Colors.mutedText,
    fontWeight: '600',
  },
  contactNumber: {
    fontSize: 13,
    color: Colors.mutedText,
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    marginBottom: 24,
    borderWidth: 1.5,
    borderColor: Colors.border,
    gap: 12,
  },
  searchBarActive: {
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.text,
  },
  faqsSection: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  faqsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.mutedText,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  faqsSubtitle: {
    fontSize: 14,
    color: Colors.mutedText,
    marginBottom: 16,
  },
  faqsList: {
    gap: 12,
  },
  faqCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    padding: 16,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    shadowColor: '#000',
  },
  faqIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  faqContent: {
    flex: 1,
  },
  faqCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  faqDescription: {
    fontSize: 13,
    color: Colors.mutedText,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 26, 0.85)',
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
    maxWidth: 500,
    maxHeight: '80%',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: Colors.border,
    shadowColor: '#000',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  modalIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  modalScrollView: {
    maxHeight: 380,
  },
  modalBody: {
    padding: 18,
  },
  modalQuestion: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
    marginTop: 12,
    lineHeight: 22,
  },
  modalAnswer: {
    fontSize: 14,
    color: Colors.mutedText,
    lineHeight: 20,
    marginBottom: 16,
  },
  modalSpacer: {
    height: 12,
  },
  modalButton: {
    paddingVertical: 14,
    borderRadius: Radius.md,
    margin: 18,
    marginTop: 0,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
  },
  modalButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,

  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#0F172A',
  },
  topBarTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  topBarSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  scrollContent: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingBottom: 40,
  },
  heroCard: {
    margin: 20,
    padding: 20,
    borderRadius: 24,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#0F172A',
  },
  heroBgCircle: {
    position: 'absolute',
    right: -32,
    top: -32,
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  heroGreeting: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
  },
  heroTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 28,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 16,
    gap: 8,
  },
  actionTilesRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  actionTile: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#0F172A',
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionTileText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 20,
    borderRadius: 24,
    shadowColor: '#0F172A',
  },
  aiIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTextCol: {
    flex: 1,
    marginLeft: 16,
  },
  aiTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  aiSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 12,
  },
  faqsCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    shadowColor: '#0F172A',
  },
  faqRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  faqBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  faqText: {
    fontSize: 14,
    color: '#0F172A',
  },
  gridSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    marginTop: 24,
    gap: 12,
  },
  gridTile: {
    width: '48%',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#0F172A',
  },
  gridTileTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 12,
  },
  gridTileSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  ticketsSection: {
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 40,
  },
  ticketsCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F172A',
  },
  ticketsHeader: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  ticketItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  ticketSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  ticketBadge: {
    backgroundColor: 'rgba(217, 119, 6, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ticketBadgeText: {
    color: '#D97706',
    fontSize: 10,
    fontWeight: '600',
  }
});