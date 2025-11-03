import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Alert,
  Share,
} from 'react-native';
import { Card, Title, Paragraph, Button, Avatar } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Image } from 'react-native';
import LoadingSpinner from '../../components/LoadingSpinner';

const ProfileScreen = () => {
  const { user, logout, refreshProfile } = useAuth();
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [imageCacheKey, setImageCacheKey] = useState(Date.now());
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    if (user) {
      console.log('ProfileScreen: User data available on mount:', {
        hasName: !!user.name,
        hasEmail: !!user.email,
        hasPhone: !!user.phone,
        hasAddress: !!user.address,
        hasProfileImage: !!user.profileImage,
        fullData: user
      });
    }
    
    const timer = setTimeout(() => {
      setLoading(false);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }, 800);

    return () => clearTimeout(timer);
  }, [user]);

  // Watch for user changes and update UI immediately, especially profileImage
  useEffect(() => {
    if (user) {
      // Update cache key when user data changes to force image reload
      setImageCacheKey(Date.now());
      setRefreshTrigger(prev => prev + 1);
    }
  }, [user]);

  // Refresh profile data from database on every screen focus (especially after editing profile)
  // Only depend on refreshProfile, not user, to avoid infinite loops
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const refreshProfileData = async () => {
        try {
          console.log('Profile screen focused - fetching user data from database...');
          setRefreshing(true);
          
          // Always fetch fresh data from backend API
          await refreshProfile();
          
          // Only update state if component is still mounted
          if (isMounted) {
            // Wait a bit to ensure state propagation
            await new Promise(resolve => setTimeout(resolve, 300));
            
            // Force component re-render by updating trigger and cache key
            setRefreshTrigger(prev => prev + 1);
            setImageCacheKey(Date.now());
            
            console.log('Profile data refreshed');
          }
        } catch (err) {
          // refreshProfile now handles errors gracefully, but catch here for safety
          console.error('Failed to refresh profile:', err);
          // Still update cache key even if refresh fails
          if (isMounted) {
            setImageCacheKey(Date.now());
            setRefreshTrigger(prev => prev + 1);
          }
        } finally {
          if (isMounted) {
            setRefreshing(false);
          }
        }
      };
      
      // Refresh whenever screen comes into focus
      // This ensures data is fresh after returning from edit-profile or any other screen
      refreshProfileData();
      
      // Cleanup function to prevent state updates after unmount
      return () => {
        isMounted = false;
      };
    }, [refreshProfile]) // Removed 'user' from dependencies to prevent infinite loop
  );

  const handleLogout = async () => {
    await logout();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
      await new Promise(resolve => setTimeout(resolve, 300));
      setRefreshTrigger(prev => prev + 1);
      setImageCacheKey(Date.now());
    } catch (error) {
      // refreshProfile handles errors gracefully now
      console.error('Error refreshing profile:', error);
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading your profile..." />;
  }

  if (!user) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Card style={{ width: '90%', padding: 20, borderRadius: 12 }}>
          <Card.Content style={{ alignItems: 'center' }}>
            <Title style={{ marginBottom: 8 }}>You're not signed in</Title>
            <Paragraph style={{ textAlign: 'center', marginBottom: 16 }}>
              To view your profile, please sign in to your account.
            </Paragraph>
            <Button mode="contained" onPress={() => navigation.navigate('Login')}>
              Go to Login
            </Button>
          </Card.Content>
        </Card>
      </View>
    );
  }

  // Get user name initials
  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  // Calculate profile progress percentage
  const calculateProgress = () => {
    if (!user) return 0;
    let completed = 0;
    const total = 5; // name, email, phone, profileImage, address

    if (user.name) completed++;
    if (user.email) completed++;
    if (user.phone) completed++;
    if (user.profileImage) completed++;
    // Check address - handle both string and object formats
    if (user.address) {
      if (typeof user.address === 'string' && user.address.trim()) {
        completed++;
      } else if (typeof user.address === 'object' && (user.address.street || user.address.city)) {
        completed++;
      }
    }

    return Math.round((completed / total) * 100);
  };

  // Format address for display
  const formatAddress = () => {
    if (!user?.address) return 'No address provided';
    
    // Handle address as string (from Express User model)
    if (typeof user.address === 'string') {
      return user.address.trim() || 'No address provided';
    }
    
    // Handle address as object (if backend returns object structure)
    if (typeof user.address === 'object') {
      const addr = user.address;
      const parts = [];
      if (addr.street) parts.push(addr.street);
      if (addr.city) parts.push(addr.city);
      if (addr.state) parts.push(addr.state);
      if (addr.zipCode || addr.pincode) parts.push(addr.zipCode || addr.pincode);
      if (addr.country) parts.push(addr.country);
      return parts.length > 0 ? parts.join(', ') : 'No address provided';
    }
    
    return 'No address provided';
  };

  // Calculate member since date
  const getMemberSince = () => {
    if (user?.createdAt) {
      const date = new Date(user.createdAt);
      return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    return 'Recently';
  };

  const handleEdit = () => {
    navigation.navigate('EditProfile');
  };

  const handleShare = async () => {
    try {
      const message = `Check out my profile on Winkget!\nName: ${user?.name || 'User'}\nEmail: ${user?.email || ''}`;
      const result = await Share.share({
        message: message,
        title: 'My Winkget Profile',
      });

      if (result.action === Share.sharedAction) {
        if (result.activityType) {
          // Shared with activity type of result.activityType
        } else {
          // Shared
        }
      } else if (result.action === Share.dismissedAction) {
        // Dismissed
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share profile');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.headerContainer}>
        <View style={styles.header}>
          <Animated.View 
            key={`profile-container-${refreshTrigger}-${user?.id || user?.email || 'default'}`}
            style={[styles.profileContainer, { opacity: fadeAnim }]}
          >
            {user?.profileImage ? (
              <Image 
                key={`profile-img-${user.profileImage}-${refreshTrigger}-${imageCacheKey}`}
                source={{ 
                  uri: (() => {
                    // Add cache bust parameters to ensure fresh image loads
                    const baseUrl = user.profileImage.split('?')[0];
                    const urlHash = user.profileImage.split('/').pop() || '';
                    const finalUrl = `${baseUrl}?v=${imageCacheKey}&refresh=${refreshTrigger}&hash=${urlHash.substring(0, 8)}`;
                    console.log('Profile image URL:', finalUrl);
                    return finalUrl;
                  })()
                }} 
                style={styles.avatar}
                resizeMode="cover"
                onError={(error) => {
                  console.error('Profile image load error:', error);
                  console.error('Failed image URL:', user.profileImage);
                }}
                onLoad={() => {
                  console.log('Profile image loaded successfully:', user.profileImage);
                }}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>{getInitials(user?.name)}</Text>
              </View>
            )}
            <Title style={styles.name}>{user?.name || 'User'}</Title>
          </Animated.View>
        </View>
      </View>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Profile Card */}
        <Card style={styles.profileCard}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.profileHeader}>
              <View style={styles.progressSection}>
                <Text style={styles.progressLabel}>Profile Progress: {calculateProgress()}%</Text>
                <View style={styles.progressBarContainer}>
                  <View style={[styles.progressBar, { width: `${calculateProgress()}%` }]} />
                </View>
              </View>
              <View style={styles.actionButtons}>
                <TouchableOpacity style={styles.actionButton} onPress={handleEdit}>
                  <Ionicons name="create-outline" size={20} color="#667eea" />
                  <Text style={styles.actionButtonText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
                  <Ionicons name="share-outline" size={20} color="#667eea" />
                  <Text style={styles.actionButtonText}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Title style={styles.sectionTitle}>Contact Information</Title>

            {/* Email */}
            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={20} color="#6B7280" style={styles.infoIcon} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email || 'No email provided'}</Text>
              </View>
            </View>

            {/* Phone */}
            <View style={styles.infoRow}>
              <Ionicons name="call-outline" size={20} color="#6B7280" style={styles.infoIcon} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{user?.phone || user?.mobileNumber || 'No phone provided'}</Text>
              </View>
            </View>

            {/* Address */}
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={20} color="#6B7280" style={styles.infoIcon} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Address</Text>
                <Text style={styles.infoValue}>{formatAddress()}</Text>
              </View>
            </View>

            {/* Member Since */}
            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={20} color="#6B7280" style={styles.infoIcon} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Member Since</Text>
                <Text style={styles.infoValue}>{getMemberSince()}</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Quick Actions */}
        <Card style={styles.quickActionsCard}>
          <Card.Content style={styles.cardContent}>
            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => navigation.navigate('MyOrders')}
            >
              <Ionicons name="bag-outline" size={24} color="#667eea" />
              <Text style={styles.quickActionText}>My Orders</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => navigation.navigate('Help')}
            >
              <Ionicons name="help-circle-outline" size={24} color="#667eea" />
              <Text style={styles.quickActionText}>Help</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => navigation.navigate('Safety')}
            >
              <Ionicons name="shield-checkmark-outline" size={24} color="#667eea" />
              <Text style={styles.quickActionText}>Safety</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </Card.Content>
        </Card>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <LinearGradient colors={['#EF4444', '#DC2626']} style={styles.logoutGradient}>
            <Ionicons name="log-out-outline" size={20} color="white" />
            <Text style={styles.logoutText}>Log Out</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingTop: 60,
    paddingBottom: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    paddingHorizontal: 24,
  },
  profileContainer: {
    alignItems: 'center',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#667eea',
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#667eea',
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 8,
  },
  email: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  content: {
    padding: 24,
    paddingBottom: 40,
  },
  cardContent: {
    padding: 20,
  },
  profileCard: {
    marginBottom: 16,
    elevation: 4,
    borderRadius: 12,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  profileHeader: {
    marginBottom: 24,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#667eea',
    borderRadius: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  actionButton: {
    alignItems: 'center',
    flex: 1,
  },
  actionButtonText: {
    fontSize: 12,
    color: '#667eea',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingVertical: 8,
  },
  infoIcon: {
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
  },
  quickActionsCard: {
    marginBottom: 16,
    elevation: 2,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  quickAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  quickActionText: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
    marginLeft: 12,
    fontWeight: '500',
  },
  logoutButton: {
    borderRadius: 12,
    elevation: 4,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  logoutGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    padding: 20,
    maxHeight: 400,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  modalButton: {
    flex: 1,
    marginHorizontal: 8,
  },
  cancelButton: {
    borderColor: '#D1D5DB',
  },
  saveButton: {
    backgroundColor: '#667eea',
  },
  addressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 12,
  },
  addressInputHalf: {
    flex: 1,
  },
});

export default ProfileScreen;
