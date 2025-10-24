import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const cardWidth = width * 0.75;

const DealsSection = ({ onPressDeal, onPressViewAll }) => {
  const deals = [
    {
      id: 1,
      title: 'AC Service & Repair',
      discount: '50% OFF',
      originalPrice: '₹1,200',
      offerPrice: '₹599',
      validUntil: 'Valid till 31 Dec',
      image: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=400&h=200&fit=crop',
      businessName: 'Cool Air Solutions',
      rating: 4.7,
      category: 'AC Repair',
    },
    {
      id: 2,
      title: 'Home Deep Cleaning',
      discount: '40% OFF',
      originalPrice: '₹800',
      offerPrice: '₹480',
      validUntil: 'Valid till 25 Dec',
      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=200&fit=crop',
      businessName: 'Clean Home Pro',
      rating: 4.9,
      category: 'Cleaning',
    },
    {
      id: 3,
      title: 'Electrician Services',
      discount: '30% OFF',
      originalPrice: '₹600',
      offerPrice: '₹420',
      validUntil: 'Valid till 20 Dec',
      image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=400&h=200&fit=crop',
      businessName: 'Power Fix Electric',
      rating: 4.6,
      category: 'Electrical',
    },
    {
      id: 4,
      title: 'Plumbing Solutions',
      discount: '35% OFF',
      originalPrice: '₹900',
      offerPrice: '₹585',
      validUntil: 'Valid till 28 Dec',
      image: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=400&h=200&fit=crop',
      businessName: 'Aqua Flow Services',
      rating: 4.8,
      category: 'Plumbing',
    },
  ];

  const renderDealCard = (deal) => (
    <TouchableOpacity
      key={deal.id}
      style={styles.dealCard}
      onPress={() => onPressDeal(deal)}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        <Image source={{ uri: deal.image }} style={styles.dealImage} />
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']}
          style={styles.imageOverlay}
        />
        <View style={styles.discountBadge}>
          <Text style={styles.discountText}>{deal.discount}</Text>
        </View>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{deal.category}</Text>
        </View>
      </View>
      
      <View style={styles.cardContent}>
        <Text style={styles.dealTitle} numberOfLines={2}>
          {deal.title}
        </Text>
        <Text style={styles.businessName}>{deal.businessName}</Text>
        
        <View style={styles.priceContainer}>
          <View style={styles.priceRow}>
            <Text style={styles.offerPrice}>{deal.offerPrice}</Text>
            <Text style={styles.originalPrice}>{deal.originalPrice}</Text>
          </View>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color="#F59E0B" />
            <Text style={styles.ratingText}>{deal.rating}</Text>
          </View>
        </View>
        
        <View style={styles.validityContainer}>
          <Ionicons name="time" size={12} color="#6B7280" />
          <Text style={styles.validityText}>{deal.validUntil}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Ionicons name="gift" size={20} color="#EC4899" />
          <Text style={styles.title}>Best Deals Near You</Text>
        </View>
        <TouchableOpacity onPress={onPressViewAll} style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>View All Deals</Text>
          <Ionicons name="chevron-forward" size={16} color="#007BFF" />
        </TouchableOpacity>
      </View>
      
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {deals.map(renderDealCard)}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 24,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 8,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    color: '#007BFF',
    fontWeight: '600',
    marginRight: 4,
  },
  scrollView: {
    paddingLeft: 20,
  },
  scrollContent: {
    paddingRight: 20,
  },
  dealCard: {
    width: cardWidth,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginRight: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    height: 140,
  },
  dealImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  discountBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  discountText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  categoryBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#1F2937',
  },
  cardContent: {
    padding: 16,
  },
  dealTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  businessName: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 12,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  offerPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
    marginRight: 8,
  },
  originalPrice: {
    fontSize: 14,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 2,
  },
  validityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  validityText: {
    fontSize: 11,
    color: '#6B7280',
    marginLeft: 4,
  },
});

export default DealsSection;
