import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  TextInput,
} from 'react-native';
import { Card, Title, Paragraph, Button, ActivityIndicator } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import api, { API_ENDPOINTS } from '../../config/api';

const CategoryBusinessListScreen = ({ route, navigation }) => {
  const { category } = route.params;
  const [businesses, setBusinesses] = useState([]);
  const [filteredBusinesses, setFilteredBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadBusinesses();
  }, [category]);

  useEffect(() => {
    // Filter businesses based on search query
    if (searchQuery.trim() === '') {
      setFilteredBusinesses(businesses);
    } else {
      const filtered = businesses.filter(business => {
        const businessName = (business.shopName || business.storeName || business.name || '').toLowerCase();
        const ownerName = (business.ownerName || '').toLowerCase();
        const query = searchQuery.toLowerCase();
        return businessName.includes(query) || ownerName.includes(query);
      });
      setFilteredBusinesses(filtered);
    }
  }, [searchQuery, businesses]);

  const loadBusinesses = async () => {
    try {
      setLoading(true);
      
      // Debug: Log the API endpoint being called
      const endpoint = `${API_ENDPOINTS.VENDORS.BY_CATEGORY}/${encodeURIComponent(category)}`;
      console.log('🔍 API Endpoint:', endpoint);
      console.log('📡 Base URL:', api.defaults.baseURL);
      console.log('🎯 Full URL:', `${api.defaults.baseURL}${endpoint}`);
      
      // Send request to backend with category parameter
      const response = await api.get(endpoint);
      
      console.log('✅ Response received:', response.data);
      
      // Handle the enhanced backend response
      if (response.data && response.data.success) {
        const { vendors, totalFound, message } = response.data;
        
        // Display vendor details dynamically
        setBusinesses(vendors || []);
        setFilteredBusinesses(vendors || []);
        
        // Show success message if no vendors found (empty results)
        if (totalFound === 0) {
          Alert.alert(
            'No Results',
            message || `No businesses found in the ${category} category.`,
            [{ text: 'OK' }]
          );
        }
      } else {
        // Handle backend error response
        const errorMessage = response.data?.message || 'Failed to load businesses';
        setBusinesses([]);
        Alert.alert('Error', errorMessage, [{ text: 'OK' }]);
      }
    } catch (error) {
      console.error('❌ Error loading businesses:', error);
      console.error('❌ Error details:', {
        message: error.message,
        code: error.code,
        response: error.response?.data,
        status: error.response?.status,
        config: error.config?.url
      });
      
      // Proper error handling for different error types
      let errorMessage = 'Failed to load businesses. Please try again.';
      
      if (error.response) {
        // Server responded with error status
        const { status, data } = error.response;
        
        if (status === 400) {
          errorMessage = data?.message || 'Invalid category parameter';
        } else if (status === 404) {
          errorMessage = `Category "${category}" not found or API endpoint not available`;
        } else if (status === 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = data?.message || `Server error (${status})`;
        }
      } else if (error.request) {
        // Network error
        errorMessage = `Network error. Please check if the server is running at ${api.defaults.baseURL}`;
      } else {
        // Other error
        errorMessage = error.message || 'An unexpected error occurred';
      }
      
      setBusinesses([]);
      Alert.alert('Error', errorMessage, [{ text: 'OK' }]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBusinesses();
    setRefreshing(false);
  };

  const getCategoryIcon = (categoryName) => {
    const iconMap = {
      'Electronics': 'phone-portrait',
      'Fashion': 'shirt',
      'Home & Furniture': 'home',
      'Beauty & Personal Care': 'sparkles',
      'Grocery & Essentials': 'basket',
    };
    return iconMap[categoryName] || 'business';
  };

  const handleBusinessPress = (business) => {
    // Debug: Log the business data being passed
    console.log('🏪 Navigating to VendorStore with business:', {
      id: business._id,
      name: business.shopName || business.storeName || business.name,
      category: business.businessCategory
    });
    
    // Navigate to VendorStoreScreen with business data
    navigation.navigate('VendorStore', {
      vendorId: business._id,
      vendorName: business.shopName || business.storeName || business.name || 'Business',
      vendor: business
    });
  };

  const renderBusinessCard = (business, index) => {
    const isTrending = index < 2; // First 2 businesses are trending
    const distance = `${(Math.random() * 3 + 0.5).toFixed(2)} km`; // Random distance for demo
    
    return (
      <TouchableOpacity 
        key={business._id} 
        style={styles.justdialCard}
        onPress={() => handleBusinessPress(business)}
        activeOpacity={0.7}
      >
        {/* Business Image */}
        <View style={styles.cardImageContainer}>
          {business.businessProfilePic ? (
            <Image 
              source={{ uri: business.businessProfilePic }} 
              style={styles.cardImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.cardPlaceholderImage}>
              <Ionicons name="business" size={32} color="#9CA3AF" />
            </View>
          )}
        </View>

        {/* Business Info */}
        <View style={styles.cardInfo}>
          {/* Trending Badge */}
          {isTrending && (
            <View style={styles.trendingBadge}>
              <Ionicons name="flame" size={12} color="#F59E0B" />
              <Text style={styles.trendingText}>Trending</Text>
            </View>
          )}

          {/* Business Name */}
          <Text style={styles.cardBusinessName}>
            {business.shopName || business.storeName || business.name || 'Business Name'}
          </Text>

          {/* Rating */}
          {business.averageRating > 0 && (
            <View style={styles.cardRatingContainer}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.cardRatingText}>{business.averageRating.toFixed(1)}</Text>
              <Text style={styles.cardRatingCount}>({Math.floor(Math.random() * 50 + 10)} Ratings)</Text>
            </View>
          )}

          {/* Location/Distance */}
          <View style={styles.cardLocationContainer}>
            <Ionicons name="location" size={12} color="#6B7280" />
            <Text style={styles.cardLocationText}>
              {business.businessAddress?.street && `${business.businessAddress.street}, `}
              {business.businessAddress?.city || 'City not specified'}
              {business.businessAddress?.state && `, ${business.businessAddress.state}`}
              {business.businessAddress?.pincode && ` - ${business.businessAddress.pincode}`}
              {` - ${distance}`}
            </Text>
          </View>
        </View>

        {/* Call Now Button */}
        <TouchableOpacity 
          style={styles.callNowButton}
          onPress={(e) => {
            e.stopPropagation(); // Prevent card press event
            if (business.businessContact) {
              Alert.alert(
                'Call Business',
                `Call ${business.shopName || business.storeName || business.name} at ${business.businessContact}?`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Call', onPress: () => {
                    Alert.alert('Call', `Would call ${business.businessContact}`);
                  }}
                ]
              );
            } else {
              Alert.alert('No Contact', 'Contact information not available for this business.');
            }
          }}
        >
          <Ionicons name="call" size={16} color="white" />
          <Text style={styles.callNowText}>Call Now</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading businesses...</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Justdial-style Header */}
      <View style={styles.header}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#000" />
          </TouchableOpacity>
          <Text style={styles.justdialLogo}>Winkget Business</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerActionButton}>
              <Ionicons name="notifications-outline" size={20} color="#000" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerActionButton}>
              <Ionicons name="share-outline" size={20} color="#000" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#6B7280" />
          <TextInput
            style={styles.searchInput}
            placeholder={category}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#6B7280"
          />
          <TouchableOpacity style={styles.micButton}>
            <Ionicons name="mic" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Location Bar */}
       

        {/* Filter Bar */}
        <View style={styles.filterBar}>
          <TouchableOpacity style={styles.filterButton}>
            <Ionicons name="options-outline" size={16} color="#6B7280" />
            <Text style={styles.filterText}>Filter</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Text style={styles.filterText}>Sort by</Text>
            <Ionicons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Ionicons name="star" size={16} color="#6B7280" />
            <Text style={styles.filterText}>Top Rated</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterButton}>
            <Text style={styles.filterText}>Properties Served</Text>
            <Ionicons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Section Title */}
        <View style={styles.sectionTitleContainer}>
          <Text style={styles.sectionTitle}>
            Popular {category}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        {businesses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="business" size={64} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No Businesses Found</Text>
            <Text style={styles.emptyText}>
              There are no businesses in the {category} category yet.
            </Text>
            <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
              <Text style={styles.refreshButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredBusinesses.map((business, index) => renderBusinessCard(business, index))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  justdialLogo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 16,
  },
  headerActionButton: {
    padding: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    marginLeft: 8,
  },
  micButton: {
    padding: 4,
  },
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  locationText: {
    fontSize: 14,
    color: '#6B7280',
  },
  changeLocationText: {
    fontSize: 14,
    color: '#007BFF',
    fontWeight: '600',
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
    gap: 4,
  },
  filterText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  sectionTitleContainer: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  justdialCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    // Add subtle press effect
    transform: [{ scale: 1 }],
  },
  cardImageContainer: {
    width: 80,
    height: 80,
    marginRight: 12,
  },
  cardImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
  },
  cardPlaceholderImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  trendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  trendingText: {
    fontSize: 10,
    color: '#F59E0B',
    fontWeight: '600',
    marginLeft: 2,
  },
  cardBusinessName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  cardRatingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardRatingText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#F59E0B',
    marginLeft: 2,
  },
  cardRatingCount: {
    fontSize: 10,
    color: '#6B7280',
    marginLeft: 2,
  },
  cardLocationContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardLocationText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
    flex: 1,
    lineHeight: 16,
  },
  callNowButton: {
    backgroundColor: '#007BFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  callNowText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  refreshButton: {
    backgroundColor: '#007BFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  refreshButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default CategoryBusinessListScreen;
