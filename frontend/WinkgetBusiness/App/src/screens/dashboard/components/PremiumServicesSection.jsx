import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
// Calculate card width to show 3 cards on screen (accounting for padding and spacing)
const CARD_WIDTH = (width - 40 - 24) / 3; // 40px padding, 24px spacing between cards
const CARD_HEIGHT = 200;

const PremiumServicesSection = ({ onPressService }) => {
  const premiumServices = [
    {
      id: 1,
      name: 'Premium AC Service',
      description: 'Expert technicians',
      image: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=400',
      icon: 'snow',
      color: '#06B6D4',
      badge: 'Premium',
    },
    {
      id: 2,
      name: 'Luxury Home Cleaning',
      description: 'Deep cleaning service',
      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400',
      icon: 'home',
      color: '#EC4899',
      badge: 'Featured',
    },
    {
      id: 3,
      name: 'Premium Plumbing',
      description: '24/7 available',
      image: 'https://images.unsplash.com/photo-1628177142898-93e36e4e3a50?w=400',
      icon: 'water',
      color: '#3B82F6',
      badge: 'Premium',
    },
    {
      id: 4,
      name: 'Elite Electrical',
      description: 'Certified professionals',
      image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=400',
      icon: 'flash',
      color: '#F59E0B',
      badge: 'Elite',
    },
    {
      id: 5,
      name: 'Premium Painting',
      description: 'Quality finishes',
      image: 'https://res.cloudinary.com/drgaqivxg/image/upload/v1762242242/istockphoto-1015387276-612x612_o5hzh1.jpg',
      icon: 'brush',
      color: '#8B5CF6',
      badge: 'Premium',
    },
    {
      id: 6,
      name: 'Luxury Pest Control',
      description: 'Safe & effective',
      image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400',
      icon: 'bug',
      color: '#EF4444',
      badge: 'Featured',
    },
  ];

  const renderServiceCard = (service) => (
    <TouchableOpacity
      key={service.id}
      style={styles.card}
      onPress={() => onPressService(service)}
      activeOpacity={0.9}
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: service.image }}
          style={styles.cardImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={[`${service.color}CC`, `${service.color}99`]}
          style={styles.gradientOverlay}
        />
        <View style={[styles.badge, { backgroundColor: service.color }]}>
          <Text style={styles.badgeText}>{service.badge}</Text>
        </View>
      </View>
      
      <View style={styles.cardContent}>
        <Text style={styles.serviceName} numberOfLines={2}>
          {service.name}
        </Text>
        <Text style={styles.serviceDescription} numberOfLines={1}>
          {service.description}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Ionicons name="star" size={20} color="#F59E0B" />
          <Text style={styles.title}>Our Premium Services</Text>
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
        snapToInterval={CARD_WIDTH + 12}
        decelerationRate="fast"
        snapToAlignment="start"
      >
        {premiumServices.map(renderServiceCard)}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
    marginBottom: 6,
  },
  header: {
    paddingHorizontal: 1,
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1F2937',
    marginLeft: 5,
    letterSpacing: 0.3,
  },
  scrollView: {
    paddingLeft: 8,
  },
  scrollContent: {
    paddingRight: 20,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#F5F5F5',
    borderRadius: 16,
    marginRight: 12,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    height: 70,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '40%',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cardContent: {
    padding: 8,
  },
  serviceName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
    lineHeight: 16,
  },
  serviceDescription: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '500',
  },
});

export default PremiumServicesSection;

