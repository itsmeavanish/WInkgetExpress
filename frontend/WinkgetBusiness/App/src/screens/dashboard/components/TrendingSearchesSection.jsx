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

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.38;
const CARD_HEIGHT = 160;

const TrendingSearchesSection = ({ onPressSearch }) => {
  const trendingSearches = [
    {
      id: 1,
      name: 'Travel Agents',
      image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400',
    },
    {
      id: 2,
      name: 'Jain Temples',
      image: 'https://res.cloudinary.com/drgaqivxg/image/upload/v1762241971/360_F_451476807_hG8jZ5heTYRwoM9f5HTxASwCzOJjBaBE_ua1ogh.jpg',
    },
    {
      id: 3,
      name: 'Advertising Agencies',
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400',
    },
    {
      id: 4,
      name: 'Kaly',
      image: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=400',
    },
  ];

  const renderSearchCard = (search) => (
    <TouchableOpacity
      key={search.id}
      style={styles.card}
      onPress={() => onPressSearch(search)}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: search.image }}
          style={styles.cardImage}
          resizeMode="cover"
        />
      </View>
      <Text style={styles.searchText} numberOfLines={1}>
        {search.name}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Trending Searches Near You</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {trendingSearches.map(renderSearchCard)}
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
    paddingHorizontal: 2,
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1F2937',
  },
  scrollView: {
    paddingLeft: 2,
  },
  scrollContent: {
    paddingRight: 20,
  },
  card: {
    width: CARD_WIDTH,
    marginRight: 16,
    alignItems: 'center',
  },
  imageContainer: {
    width: '100%',
    height: CARD_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,

  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  searchText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});

export default TrendingSearchesSection;

