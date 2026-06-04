import React, { useState, useEffect, useRef } from 'react';
import { TouchableOpacity, TextInput,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '@/context/AuthContext';
import { useNavbar } from '@/context/NavbarContext';
import { useRouter } from 'expo-router';
import { captainTripApi, captainTripApiUploadDocument, clearCaptainApiToken } from '../../lib/api';
import * as SecureStore from '../../lib/secureStore';
import { Feather } from '@expo/vector-icons';
import LoadingSpinner from '@/components/LoadingSpinner';
import CustomAlert from '@/components/CustomAlert';
import { Colors, Spacing, Radius } from '../../constants/colors';
import { Fonts } from '../../constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { useThemeStyles } from '../../hooks/use-theme-styles';
import { useScrollNavbar } from '../../hooks/use-scroll-navbar';

/* -------------------- THEME MAPPINGS -------------------- */
const THEME = {
  primary: '#1A73E8',         // Premium Blue
  accent: 'rgba(26, 115, 232, 0.08)',  // Light Blue
  textDark: Colors.text,
  text: Colors.text,
  textMuted: Colors.mutedText,
  background: Colors.background,
  border: Colors.border,
  borderActive: '#1A73E8' + '4D',
  white: Colors.white,
  card: Colors.card,
  danger: Colors.danger,
  dangerLight: 'rgba(239, 68, 68, 0.12)',
  warning: Colors.gold,
  warningLight: 'rgba(245, 158, 11, 0.12)',
  success: '#1A73E8',         // Blue theme success
  successLight: 'rgba(26, 115, 232, 0.12)',
  blue: '#1A73E8',
  purple: '#818CF8',
  orange: Colors.gold,
};

const docIconMap: { [key: string]: React.ComponentProps<typeof Feather>['name'] } = {
  driving_license: 'credit-card',
  aadhar_card: 'user',
  vehicle_registration: 'file-text',
  insurance: 'shield',
  driver_vehicle_photo: 'camera',
};

const docColorMap: { [key: string]: string } = {
  driving_license: THEME.primary,
  aadhar_card: THEME.purple,
  vehicle_registration: THEME.orange,
  insurance: THEME.danger,
  driver_vehicle_photo: THEME.success,
};

const getValidServicesForVehicle = (vehicleType: string): string[] => {
  switch (vehicleType?.toLowerCase()) {
    case 'bike':
      return ['Bike Ride', 'Local Parcel'];
    case 'truck':
      return ['Truck Booking', 'All India Parcel', 'Packers Movers'];
    case 'cab':
      return ['Cab Booking'];
    default:
      return [];
  }
};

const serviceDescriptions: { [key: string]: string } = {
  'Bike Ride': 'Accept bike ride bookings',
  'Local Parcel': 'Deliver local parcels',
  'Truck Booking': 'Accept truck booking requests',
  'All India Parcel': 'Deliver parcels across India',
  'Packers Movers': 'Provide packers and movers services',
  'Cab Booking': 'Accept cab ride bookings',
};

export default function ProfileScreen() {
  const { captain, logout } = useAuth();
  const { setNavbarVisible } = useNavbar();
  const { theme, toggleTheme, isDark } = useAppTheme();
  const styles = useThemeStyles(getStyles);
  const { handleScroll } = useScrollNavbar();
  const lastScrollY = useRef(0);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState({
    name: '',
    vehicleType: '',
    city: '',
    phone: '',
    rating: 0
  });
  const [docUrls, setDocUrls] = useState({
    driving_license: '',
    aadhar_card: '',
    vehicle_registration: '',
    insurance: '',
    driver_vehicle_photo: '',
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [alertState, setAlertState] = useState<{
    visible: boolean;
    title: string;
    message?: string;
    type?: 'info' | 'warning' | 'error' | 'success';
    buttons?: { text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }[];
  }>({
    visible: false,
    title: '',
    type: 'info',
  });
  const [servicesOffered, setServicesOffered] = useState<string[]>([]);
  const [updatingServices, setUpdatingServices] = useState(false);
  const [showDocsModal, setShowDocsModal] = useState(false);

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = async (showLoading: boolean = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      const response = await captainTripApi.getProfile();
      const stats = await captainTripApi.getCaptainStats();
      if (response.data) {
        setProfileData({
          name: response.data.name || captain?.name || 'N/A',
          vehicleType: response.data.vehicleType || (captain as any)?.vehicleType || 'N/A',
          city: response.data.city || (captain as any)?.city || 'N/A',
          phone: response.data.phone || (captain as any)?.phone || 'N/A',
          rating: (stats?.data?.rating ?? response.data.rating ?? 0)
        });
        setDocUrls({
          driving_license: response.data.drivingLicenseUrl || '',
          aadhar_card: response.data.aadharCardUrl || '',
          vehicle_registration: response.data.vehicleRegistrationUrl || '',
          insurance: response.data.insuranceUrl || '',
          driver_vehicle_photo: response.data.driverVehiclePhotoUrl || '',
        });
        const backendServices = Array.isArray(response.data.servicesOffered) 
          ? response.data.servicesOffered 
          : [];
        setServicesOffered(backendServices);
        // // console.log('[Profile] Loaded services from backend:', backendServices);
      }
    } catch (error) {
      // console.error('Error fetching profile:', error);
      setProfileData({
        name: captain?.name || 'N/A',
        vehicleType: (captain as any)?.vehicleType || 'N/A',
        city: (captain as any)?.city || 'N/A',
        phone: (captain as any)?.phone || 'N/A',
        rating: 0
      });
      let fallbackServices: string[] = [];
      try {
        const storedProfile = await SecureStore.getItemAsync('captainProfile');
        if (storedProfile) {
          const parsed = JSON.parse(storedProfile);
          if (Array.isArray(parsed.servicesOffered)) {
            fallbackServices = parsed.servicesOffered;
          }
        }
      } catch (e) {
        // console.warn('Could not load services from stored profile:', e);
      }
      setServicesOffered(fallbackServices);
      setTimeout(async () => {
        try {
          const r2 = await captainTripApi.getProfile();
          if (r2?.data) {
            if (r2.data.city) setProfileData(prev => ({ ...prev, city: r2.data.city }));
            if (Array.isArray(r2.data.servicesOffered)) {
              setServicesOffered(r2.data.servicesOffered);
              // // console.log('[Profile] Retry loaded services:', r2.data.servicesOffered);
            }
          }
        } catch { }
      }, 500);
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  const handleServiceToggle = async (service: string, enabled: boolean) => {
    const previousServices = [...servicesOffered];
    const newServices = enabled
      ? [...servicesOffered, service]
      : servicesOffered.filter(s => s !== service);
    
    setServicesOffered(newServices);
    
    try {
      setUpdatingServices(true);
      // // console.log('[Profile] Updating services:', { service, enabled, newServices });

      const response = await captainTripApi.updateProfile({
        servicesOffered: newServices
      });

      if (response.data?.success) {
        const updatedServices = response.data?.data?.servicesOffered || newServices;
        setServicesOffered(updatedServices);
        try {
          const storedProfile = await SecureStore.getItemAsync('captainProfile');
          if (storedProfile) {
            const parsed = JSON.parse(storedProfile);
            parsed.servicesOffered = updatedServices;
            await SecureStore.setItemAsync('captainProfile', JSON.stringify(parsed));
          }
        } catch (e) {
          // console.warn('Could not update stored profile:', e);
        }
        
        // // console.log('[Profile] Services updated successfully:', updatedServices);
        setAlertState({
          visible: true,
          title: enabled ? 'Service Enabled' : 'Service Disabled',
          message: enabled 
            ? `${service} has been enabled. You will now receive ${service.toLowerCase()} trip requests.`
            : `${service} has been disabled. You will no longer receive ${service.toLowerCase()} trip requests.`,
          type: enabled ? 'success' : 'warning',
        });
        
        await fetchProfileData(false);
      } else {
        setServicesOffered(previousServices);
        setAlertState({
          visible: true,
          title: 'Update Failed',
          message: response.data?.message || `Unable to ${enabled ? 'enable' : 'disable'} ${service}. Please try again.`,
          type: 'error',
        });
      }
    } catch (error: any) {
      setServicesOffered(previousServices);
      // console.error('Error updating services:', error);
      const errorMessage = error?.response?.data?.message || error?.message || `Unable to ${enabled ? 'enable' : 'disable'} ${service}. Please check your connection and try again.`;
      setAlertState({
        visible: true,
        title: 'Update Failed',
        message: errorMessage,
        type: 'error',
      });
    } finally {
      setUpdatingServices(false);
    }
  };

  const pickAndUpload = async (type: keyof typeof docUrls) => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permission required', 'Please allow photo access to upload documents');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.base64) return;
      const asset = result.assets[0];
      const dataUri = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;

      const res = await captainTripApiUploadDocument(type, dataUri);
      if (res?.data?.url) {
        setDocUrls(prev => ({ ...prev, [type]: res.data.url }));
        Alert.alert('Success', 'Document uploaded successfully');
      } else {
        Alert.alert('Error', 'Upload failed');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Upload failed');
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await SecureStore.deleteItemAsync('captainToken');
            await SecureStore.deleteItemAsync('captainProfile');
            clearCaptainApiToken();
          } catch (e) {
            // console.warn('Error clearing SecureStore:', e);
          }
          await logout();
          router.replace('/(auth)');
        },
      },
    ]);
  };

  const documents = [
    { key: 'driving_license', name: 'Driving License', desc: 'Valid driving license' },
    { key: 'aadhar_card', name: 'Aadhar Card', desc: 'Government ID' },
    { key: 'vehicle_registration', name: 'Vehicle Registration', desc: 'RC document' },
    { key: 'insurance', name: 'Insurance', desc: 'Valid vehicle insurance' },
    { key: 'driver_vehicle_photo', name: 'Driver with Vehicle', desc: 'Clear photo of you with vehicle' },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        buttons={alertState.buttons}
        onClose={() => setAlertState(prev => ({ ...prev, visible: false }))}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {/* Header */}
        <LinearGradient
          colors={['#0F172A', '#1D4ED8', '#2563EB']}
          style={styles.gradientHeader}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerTopRow}>
            <Text style={styles.headerTitle}>My Profile</Text>
            <TouchableOpacity style={styles.settingsBtn} onPress={toggleTheme} activeOpacity={0.7}>
              <Feather name={isDark ? "sun" : "moon"} size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.profileRow}>
            <View style={styles.avatarContainer}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>AK</Text>
              </View>
              <View style={styles.trophyBadge}>
                <Feather name="award" size={12} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.profileName}>{profileData.name || "Captain"}</Text>
                <Feather name="check-circle" size={16} color="#38BDF8" />
              </View>
              <Text style={styles.profileStatsText}>★ {profileData.rating.toFixed(2)} · 3,284 trips</Text>
              <View style={styles.badgesRow}>
                <View style={styles.badgeGold}>
                  <Text style={styles.badgeGoldText}>GOLD</Text>
                </View>
                <View style={styles.badgeVerified}>
                  <Text style={styles.badgeVerifiedText}>VERIFIED</Text>
                </View>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Profile completion */}
        <View style={styles.completionCard}>
          <View style={styles.completionLeft}>
            <Text style={styles.completionLabel}>Profile completion</Text>
            <Text style={styles.completionVal}>92%</Text>
          </View>
          <View style={styles.completionRight}>
             {/* Simple visual ring for completion */}
             <View style={styles.progressRingBg}>
                <View style={[styles.progressRingFill, { transform: [{ rotate: '45deg' }] }]} />
             </View>
          </View>
          <Text style={styles.completionSub}>Add bank details to reach 100%</Text>
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>96%</Text>
            <Text style={styles.statLabel}>Acceptance</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>3,284</Text>
            <Text style={styles.statLabel}>Trips</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{profileData.rating.toFixed(2)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
        </View>

        {/* Achievements */}
        <View style={styles.achievementsSection}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.achievementsList}>
            {[
              { name: "1000+ trips", icon: "award", color: "#D97706" },
              { name: "5-Star Pro", icon: "star", color: "#2563EB" },
              { name: "Top Earner", icon: "zap", color: "#27AE60" },
              { name: "Loyal Partner", icon: "gift", color: "#38BDF8" },
            ].map(b => (
              <View key={b.name} style={styles.achievementCard}>
                <View style={[styles.achievementIconBox, { backgroundColor: b.color }]}>
                  <Feather name={b.icon as any} size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.achievementName}>{b.name}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Sections */}
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuRow} onPress={() => setShowDocsModal(true)}>
            <View style={styles.menuIconBox}>
              <Feather name="truck" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Vehicle & Documents</Text>
              <Text style={styles.menuSub}>{profileData.vehicleType || "Vehicle Info"}</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="credit-card" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Bank & Payouts</Text>
              <Text style={styles.menuSub}>HDFC •••• 4421</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="star" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Ratings & Rewards</Text>
              <Text style={styles.menuSub}>★ {profileData.rating.toFixed(2)} · Gold tier</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="bar-chart-2" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Analytics</Text>
              <Text style={styles.menuSub}>View performance</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="map-pin" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Preferred zones</Text>
              <Text style={styles.menuSub}>{profileData.city || "Bangalore"}</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="file-text" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Personal details</Text>
              <Text style={styles.menuSub}>{profileData.phone || "Phone Info"}</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow}>
            <View style={styles.menuIconBox}>
              <Feather name="settings" size={20} color="#2563EB" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Settings</Text>
              <Text style={styles.menuSub}>App preferences</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#64748B" />
          </TouchableOpacity>
        </View>

        <View style={styles.logoutSection}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Feather name="log-out" size={16} color="#EF4444" style={{marginRight: 8}} />
            <Text style={styles.logoutBtnText}>Log Out</Text>
          </TouchableOpacity>
          <Text style={styles.versionText}>DriveSmart Captain v1.0.0</Text>
        </View>
      </ScrollView>

      {/* Document Checklist Modal */}
      <Modal
        visible={showDocsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDocsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowDocsModal(false)}>
              <Feather name="x" size={20} color={THEME.text} />
            </TouchableOpacity>

            <Text style={[styles.sectionTitle, { paddingHorizontal: 0, marginTop: 10, marginBottom: 8 }]}>
              Vehicle & Documents
            </Text>

            <View style={styles.verificationHeader}>
              <Text style={styles.verificationLabel}>Registration Status</Text>
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingText}>PENDING</Text>
              </View>
            </View>
            <Text style={styles.verificationMessage}>
              Complete document verification to start accepting trips
            </Text>

            <ScrollView contentContainerStyle={styles.documentList} showsVerticalScrollIndicator={false}>
              {documents.map((doc) => {
                const key = doc.key as keyof typeof docUrls;
                const url = docUrls[key];
                const iconName = docIconMap[key] || 'file';
                const iconColor = docColorMap[key] || THEME.textMuted;
                const isUploaded = !!url;

                return (
                  <View key={key} style={styles.documentItem}>
                    <Feather name={iconName} size={20} color={iconColor} />
                    <View style={[styles.documentInfo, { marginLeft: 12 }]}>
                      <Text style={styles.documentName}>{doc.name}</Text>
                      <Text style={styles.documentDesc}>{doc.desc}</Text>
                      {isUploaded && (
                        <View style={styles.uploadedBadge}>
                          <Feather name="check-circle" size={12} color={Colors.success} />
                          <Text style={styles.uploadedText}>Uploaded</Text>
                        </View>
                      )}
                    </View>
                    {isUploaded ? (
                      <Pressable
                        style={[styles.uploadButton, styles.viewButton]}
                        onPress={() => setPreviewUrl(url)}
                      >
                        <Text style={[styles.uploadText, styles.viewText]}>View</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={styles.uploadButton}
                        onPress={() => pickAndUpload(key)}
                      >
                        <Text style={styles.uploadText}>Upload</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Image Preview Modal */}
      <Modal
        visible={!!previewUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <TouchableOpacity style={styles.modalClose} onPress={() => setPreviewUrl(null)}>
              <Feather name="x" size={20} color={THEME.text} />
            </TouchableOpacity>
            {previewUrl && (
              <Image source={{ uri: previewUrl }} style={styles.previewImage} resizeMode="contain" />
            )}
          </View>
        </View>
      </Modal>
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

  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: bg,
  },
  headerGradient: {
    paddingTop: 64,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomWidth: 0.8,
    borderColor: borderColor,
  },
  eliteBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  verifiedCaptainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 4,
  },
  verifiedCaptainText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Fonts.sans,
    letterSpacing: 0.5,
  },
  goldMemberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 4,
  },
  goldMemberText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Fonts.sans,
    letterSpacing: 0.5,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftHeader: {
    flex: 1,
  },
  rightHeader: {
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
    fontWeight: '500',
  },
  ratingBadge: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    gap: 6,
  },
  ratingValue: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    backgroundColor: bg,
  },
  scrollContent: {
    paddingBottom: 120,
    paddingTop: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: textMuted,
    marginBottom: 12,
    paddingHorizontal: 20,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: cardBg,
    marginHorizontal: 16,
    padding: 18,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: borderColor,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0.2 : 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoRowDivider: {
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: borderColor,
  },
  infoIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: textMuted,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '700',
    color: textPrimary,
  },
  servicesDescription: {
    fontSize: 14,
    color: textMuted,
    marginBottom: 18,
    lineHeight: 20,
  },
  servicesList: {
    gap: 12,
  },
  serviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: bg,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: borderColor,
  },
  serviceInfo: {
    flex: 1,
    marginRight: 12,
  },
  serviceName: {
    fontSize: 15,
    fontWeight: '700',
    color: textPrimary,
    marginBottom: 4,
  },
  serviceDesc: {
    fontSize: 13,
    color: textMuted,
  },
  noServicesText: {
    fontSize: 14,
    color: textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
    paddingVertical: 16,
  },
  verificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  verificationLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: textPrimary,
  },
  pendingBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.gold,
  },
  pendingText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.gold,
  },
  verifiedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.success,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.success,
  },
  verificationMessage: {
    fontSize: 14,
    color: textMuted,
    marginBottom: 20,
    lineHeight: 20,
    paddingBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: borderColor,
  },
  documentList: {
    gap: 12,
  },
  documentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: bg,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: borderColor,
  },
  docIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  documentInfo: {
    flex: 1,
  },
  documentName: {
    fontSize: 15,
    fontWeight: '700',
    color: textPrimary,
    marginBottom: 2,
  },
  documentDesc: {
    fontSize: 12,
    color: textMuted,
  },
  uploadedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  uploadedText: {
    fontSize: 12,
    color: Colors.success,
    fontWeight: '600',
  },
  uploadButton: {
    backgroundColor: '#1A73E8',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    shadowColor: '#1A73E8',
  },
  uploadText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFF',
  },
  viewButton: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: borderColor,
    shadowOpacity: 0,
    elevation: 0,
  },
  viewText: {
    color: textPrimary,
  },
  supportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  supportItemPressed: {
    opacity: 0.7,
  },
  supportIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  supportContent: {
    flex: 1,
  },
  supportName: {
    fontSize: 15,
    fontWeight: '700',
    color: textPrimary,
    marginBottom: 2,
  },
  supportDesc: {
    fontSize: 12,
    color: textMuted,
  },
  logoutButton: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 1.5,
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.danger,
  },
  version: {
    textAlign: 'center',
    color: textMuted,
    fontSize: 12,
    marginVertical: 24,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 13, 26, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: cardBg,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: borderColor,
  },
  modalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
    backgroundColor: bg,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: borderColor,
  },
  previewImage: {
    width: '100%',
    height: 400,
    borderRadius: Radius.md,
    marginTop: 20,
  },
  gradientHeader: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 80,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    gap: 16,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '700',
  },
  trophyBadge: {
    position: 'absolute',
    bottom: -8,
    right: -8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D97706',
    borderWidth: 2,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  profileStatsText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  badgeGold: {
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeGoldText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600',
  },
  badgeVerified: {
    backgroundColor: 'rgba(39, 174, 96, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeVerifiedText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600',
  },
  completionCard: {
    backgroundColor: cardBg,
    marginHorizontal: 20,
    marginTop: -48,
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F172A',
  },
  completionLeft: {
  },
  completionLabel: {
    fontSize: 12,
    color: textMuted,
  },
  completionVal: {
    fontSize: 18,
    fontWeight: '700',
    color: textTitle,
    marginTop: 2,
  },
  completionRight: {
    width: 56,
    height: 56,
  },
  progressRingBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 6,
    borderColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRingFill: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 6,
    borderColor: '#2563EB',
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  completionSub: {
    width: '100%',
    fontSize: 11,
    color: textMuted,
    marginTop: 8,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: 20,
    gap: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: cardBg,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#0F172A',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '700',
    color: textTitle,
  },
  statLabel: {
    fontSize: 10,
    color: textMuted,
    marginTop: 4,
  },
  achievementsSection: {
    marginTop: 20,
    paddingLeft: 20,
  },
  achievementsList: {
    paddingRight: 20,
    gap: 12,
  },
  achievementCard: {
    width: 96,
    backgroundColor: cardBg,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#0F172A',
  },
  achievementIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  achievementName: {
    fontSize: 11,
    fontWeight: '600',
    color: textTitle,
    textAlign: 'center',
  },
  menuSection: {
    paddingHorizontal: 20,
    marginTop: 20,
    gap: 12,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cardBg,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#0F172A',
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuTextCol: {
    flex: 1,
    marginLeft: 12,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: textTitle,
  },
  menuSub: {
    fontSize: 11,
    color: textMuted,
    marginTop: 2,
  },
  logoutSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: cardBg,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 16,
    paddingVertical: 16,
  },
  logoutBtnText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  versionText: {
    textAlign: 'center',
    fontSize: 10,
    color: textMuted,
    marginTop: 12,
  }
});
};