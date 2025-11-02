import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Modal,
  TextInput,
  Alert,
  Share,
} from 'react-native';
import { Card, Title, Paragraph, Button, Avatar } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import LoadingSpinner from '../../components/LoadingSpinner';

const ProfileScreen = () => {
  const { user, logout, updateProfile } = useAuth();
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editProfileImage, setEditProfileImage] = useState('');
  const [editAddress, setEditAddress] = useState({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'India',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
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

  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditProfileImage(user.profileImage || '');
      setEditAddress({
        street: user.address?.street || '',
        city: user.address?.city || '',
        state: user.address?.state || '',
        zipCode: user.address?.zipCode || '',
        country: user.address?.country || 'India',
      });
    }
  }, [user]);

  const handleLogout = async () => {
    await logout();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // The AuthContext should handle refreshing user data automatically
      // Just wait a bit for any updates
      await new Promise(resolve => setTimeout(resolve, 800));
    } catch (error) {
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
    if (user.address && (user.address.street || user.address.city)) completed++;

    return Math.round((completed / total) * 100);
  };

  // Format address for display
  const formatAddress = () => {
    if (!user?.address) return 'No address provided';
    const addr = user.address;
    const parts = [];
    if (addr.street) parts.push(addr.street);
    if (addr.city) parts.push(addr.city);
    if (addr.state) parts.push(addr.state);
    if (addr.zipCode) parts.push(addr.zipCode);
    if (addr.country) parts.push(addr.country);
    return parts.length > 0 ? parts.join(', ') : 'No address provided';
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
    setEditName(user?.name || '');
    setEditProfileImage(user?.profileImage || '');
    setEditAddress({
      street: user?.address?.street || '',
      city: user?.address?.city || '',
      state: user?.address?.state || '',
      zipCode: user?.address?.zipCode || '',
      country: user?.address?.country || 'India',
    });
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Name is required');
      return;
    }

    setSaving(true);
    try {
      const updateData = {
        name: editName.trim(),
        profileImage: editProfileImage.trim() || undefined,
        address: {
          street: editAddress.street.trim() || undefined,
          city: editAddress.city.trim() || undefined,
          state: editAddress.state.trim() || undefined,
          zipCode: editAddress.zipCode.trim() || undefined,
          country: editAddress.country.trim() || 'India',
        },
      };

      const result = await updateProfile(updateData);

      if (result.success) {
        Alert.alert('Success', 'Profile updated successfully');
        setEditModalVisible(false);
      } else {
        Alert.alert('Error', result.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Profile update error:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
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
          <Animated.View style={[styles.profileContainer, { opacity: fadeAnim }]}>
            {user?.profileImage ? (
              <Avatar.Image
                size={100}
                source={{ uri: user.profileImage }}
                style={styles.avatar}
              />
            ) : (
              <Avatar.Text
                size={100}
                label={getInitials(user?.name)}
                style={styles.avatar}
              />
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
            {user?.phone && (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={20} color="#6B7280" style={styles.infoIcon} />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Phone</Text>
                  <Text style={styles.infoValue}>{user.phone}</Text>
                </View>
              </View>
            )}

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

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Title style={styles.modalTitle}>Edit Profile</Title>
              <TouchableOpacity
                onPress={() => setEditModalVisible(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Name *</Text>
                <TextInput
                  style={styles.input}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Enter your name"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Profile Image URL</Text>
                <TextInput
                  style={styles.input}
                  value={editProfileImage}
                  onChangeText={setEditProfileImage}
                  placeholder="Enter image URL"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Address</Text>
                <TextInput
                  style={styles.input}
                  value={editAddress.street}
                  onChangeText={(text) => setEditAddress({ ...editAddress, street: text })}
                  placeholder="Street Address"
                  placeholderTextColor="#9CA3AF"
                />
                <View style={styles.addressRow}>
                  <TextInput
                    style={[styles.input, styles.addressInputHalf]}
                    value={editAddress.city}
                    onChangeText={(text) => setEditAddress({ ...editAddress, city: text })}
                    placeholder="City"
                    placeholderTextColor="#9CA3AF"
                  />
                  <TextInput
                    style={[styles.input, styles.addressInputHalf]}
                    value={editAddress.state}
                    onChangeText={(text) => setEditAddress({ ...editAddress, state: text })}
                    placeholder="State"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                <View style={styles.addressRow}>
                  <TextInput
                    style={[styles.input, styles.addressInputHalf]}
                    value={editAddress.zipCode}
                    onChangeText={(text) => setEditAddress({ ...editAddress, zipCode: text })}
                    placeholder="Zip Code"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={[styles.input, styles.addressInputHalf]}
                    value={editAddress.country}
                    onChangeText={(text) => setEditAddress({ ...editAddress, country: text })}
                    placeholder="Country"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                mode="outlined"
                onPress={() => setEditModalVisible(false)}
                style={[styles.modalButton, styles.cancelButton]}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                mode="contained"
                onPress={handleSaveProfile}
                style={[styles.modalButton, styles.saveButton]}
                loading={saving}
                disabled={saving}
              >
                Save
              </Button>
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: '#667eea',
    marginBottom: 16,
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
