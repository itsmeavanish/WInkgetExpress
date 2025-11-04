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
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.45;
const CARD_HEIGHT = 160;

const HomeServicesSection = ({ onPressService }) => {
  const homeServices = [
    {
      id: 1,
      name: 'AC REPAIR & SERVICE',
      image: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=400',
      gradientColors: ['rgba(37, 99, 235, 0.7)', 'rgba(30, 58, 138, 0.8)'],
    },
    {
      id: 2,
      name: 'PAINTERS',
      image: 'https://res.cloudinary.com/drgaqivxg/image/upload/v1762241721/istockphoto-121041040-612x612_wry7s2.jpg',
      gradientColors: ['rgba(236, 72, 153, 0.7)', 'rgba(219, 39, 119, 0.8)'],
    },
    {
      id: 3,
      name: 'PEST CONTROL',
      image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400',
      gradientColors: ['rgba(251, 191, 36, 0.7)', 'rgba(245, 158, 11, 0.8)'],
    },
    {
      id: 4,
      name: 'PLUMBERS',
      image: 'https://images.unsplash.com/photo-1628177142898-93e36e4e3a50?w=400',
      gradientColors: ['rgba(249, 115, 22, 0.7)', 'rgba(234, 88, 12, 0.8)'],
    },
  ];

  const renderServiceCard = (service) => (
    <TouchableOpacity
      key={service.id}
      style={styles.card}
      onPress={() => onPressService(service)}
      activeOpacity={0.9}
    >
      <Image
        source={{ uri: service.image }}
        style={styles.cardImage}
        resizeMode="cover"
      />
      <LinearGradient
        colors={service.gradientColors}
        style={styles.gradientOverlay}
      />
      <View style={styles.textContainer}>
        <Text style={styles.serviceText}>{service.name}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>HOME SERVICES</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {homeServices.map(renderServiceCard)}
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
    paddingHorizontal: 7,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1F2937',
    letterSpacing: 0.5,
  },
  scrollView: {
    paddingLeft: 6,
  },
  scrollContent: {
    paddingRight: 20,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 16,
    marginRight: 16,
    overflow: 'hidden',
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
    height: '60%',
  },
  textContainer: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
  },
  serviceText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});

export default HomeServicesSection;

