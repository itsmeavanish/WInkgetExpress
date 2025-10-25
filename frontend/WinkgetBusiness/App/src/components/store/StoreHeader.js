import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Card, Chip, Button } from 'react-native-paper';
import { storeService } from '../../services/storeService';

const { width } = Dimensions.get('window');

const StoreHeader = ({ 
  vendorId,
  storeName = "TechHub Electronics",
  category = "Electronics",
  rating = 4.8,
  totalReviews = 156,
  isOnline = true,
  onEditStore,
  onToggleStatus 
}) => {
  const [isStoreOnline, setIsStoreOnline] = useState(isOnline);
  const [updating, setUpdating] = useState(false);

  // Use the props directly instead of fetching data
  const storeData = {
    name: storeName,
    category,
    rating,
    totalReviews,
    isOnline
  };

  const handleToggleStatus = async () => {
    try {
      setUpdating(true);
      const newStatus = !isStoreOnline;
      
      await storeService.toggleStoreStatus(newStatus);
      
      setIsStoreOnline(newStatus);
      setStoreData(prev => ({ ...prev, isOnline: newStatus }));
      
      if (onToggleStatus) {
        onToggleStatus(newStatus);
      }
    } catch (error) {
      console.error('Error toggling store status:', error);
      Alert.alert('Error', 'Failed to update store status. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const handleEditStore = () => {
    if (onEditStore) {
      onEditStore(storeData);
    } else {
      Alert.alert('Edit Store', 'Edit store functionality will be implemented here');
    }
  };

  return (
    <View style={styles.container}>
      {/* Store Banner with Gradient */}
      <LinearGradient
        colors={['#007BFF', '#0056CC']}
        style={styles.bannerContainer}
      >
        <View style={styles.bannerContent}>
          {/* Store Status Toggle */}
          <View style={styles.statusContainer}>
            <TouchableOpacity
              style={[
                styles.statusToggle,
                isStoreOnline ? styles.statusOnline : styles.statusOffline
              ]}
              onPress={handleToggleStatus}
              disabled={updating}
            >
              {updating ? (
                <ActivityIndicator size="small" color={isStoreOnline ? "#10B981" : "#EF4444"} />
              ) : (
                <>
                  <View style={[
                    styles.statusDot,
                    isStoreOnline ? styles.statusDotOnline : styles.statusDotOffline
                  ]} />
                  <Text style={[
                    styles.statusText,
                    isStoreOnline ? styles.statusTextOnline : styles.statusTextOffline
                  ]}>
                    {isStoreOnline ? 'Online' : 'Offline'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Store Info */}
          <View style={styles.storeInfoContainer}>
            <View style={styles.storeDetails}>
              <Text style={styles.storeName}>{storeData.name}</Text>
              <View style={styles.categoryContainer}>
                <Chip
                  mode="outlined"
                  style={styles.categoryChip}
                  textStyle={styles.categoryChipText}
                  icon="store"
                >
                  {storeData.category}
                </Chip>
              </View>
              
              {/* Rating and Reviews */}
              <View style={styles.ratingContainer}>
                <View style={styles.ratingStars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= Math.floor(storeData.rating) ? "star" : "star-outline"}
                      size={16}
                      color="#F59E0B"
                    />
                  ))}
                </View>
                <Text style={styles.ratingText}>
                  {storeData.rating.toFixed(1)} ({storeData.totalReviews} reviews)
                </Text>
              </View>
            </View>

            {/* Edit Store Button */}
            <TouchableOpacity
              style={styles.editButton}
              onPress={handleEditStore}
            >
              <Ionicons name="create-outline" size={20} color="#007BFF" />
              <Text style={styles.editButtonText}>Edit Store</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* Quick Actions Bar */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity style={styles.quickActionButton}>
          <Ionicons name="analytics-outline" size={20} color="#007BFF" />
          <Text style={styles.quickActionText}>Analytics</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickActionButton}>
          <Ionicons name="notifications-outline" size={20} color="#007BFF" />
          <Text style={styles.quickActionText}>Orders</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickActionButton}>
          <Ionicons name="settings-outline" size={20} color="#007BFF" />
          <Text style={styles.quickActionText}>Settings</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.quickActionButton}>
          <Ionicons name="help-circle-outline" size={20} color="#007BFF" />
          <Text style={styles.quickActionText}>Help</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  bannerContainer: {
    paddingTop: 50,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  bannerContent: {
    flex: 1,
  },
  statusContainer: {
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: '#10B981',
  },
  statusOffline: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: '#EF4444',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusDotOnline: {
    backgroundColor: '#10B981',
  },
  statusDotOffline: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusTextOnline: {
    color: '#10B981',
  },
  statusTextOffline: {
    color: '#EF4444',
  },
  storeInfoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  categoryContainer: {
    marginBottom: 12,
  },
  categoryChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  categoryChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingStars: {
    flexDirection: 'row',
    marginRight: 8,
  },
  ratingText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  editButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  quickActionButton: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontWeight: '500',
  },
});

export default StoreHeader;
