import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const PromotionalBanner = ({ onBannerPress }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollViewRef = useRef(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const CARD_WIDTH = SCREEN_WIDTH - 43; // 20px margin on each side
  const CARD_HEIGHT = Math.min(160, SCREEN_HEIGHT * 0.22); // Responsive height
  const GAP = 13;

  const banners = [
    {
      id: 1,
      title: "Thinking to",
      subtitle: "Buying a House",
      description: "We help you find your dream house",
      buttonText: "Luxury property",
      gradient: ["#667eea", "#764ba2"],
      icon: "home",
      image:
        "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=400&h=200&fit=crop",
    },
    {
      id: 2,
      title: "The AFFORDABLE",
      subtitle: "LUXURY HOTEL",
      description: "Book your stay now",
      buttonText: "BOOK NOW",
      gradient: ["#f093fb", "#f5576c"],
      icon: "bed",
      image:
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=200&fit=crop",
    },
    {
      id: 3,
      title: "PACKERS & MOVERS",
      subtitle: "Reliable Service",
      description: "Move with confidence",
      buttonText: "GET BEST DEAL",
      gradient: ["#4facfe", "#00f2fe"],
      icon: "car",
      image:
        "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=200&fit=crop",
    },
  ];

  const handleScroll = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / (CARD_WIDTH + GAP));
    setCurrentIndex(index);
  };

  const handleBannerPress = (banner) => {
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 0.7,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onBannerPress?.(banner);
  };

  const renderBanner = (banner, index) => (
    <Animated.View
      key={banner.id}
      style={[
        styles.bannerContainer,
        {
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          opacity: fadeAnim,
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.bannerCard, { height: CARD_HEIGHT }]}
        onPress={() => handleBannerPress(banner)}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={banner.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          <View style={styles.bannerContent}>
            {/* Left side - Text content */}
            <View style={styles.textContainer}>
              <Text style={styles.bannerTitle}>{banner.title}</Text>
              <Text style={styles.bannerSubtitle}>{banner.subtitle}</Text>
              <Text style={styles.bannerDescription} numberOfLines={2}>
                {banner.description}
              </Text>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleBannerPress(banner)}
              >
                <Text style={styles.actionButtonText}>{banner.buttonText}</Text>
                <Ionicons name="arrow-forward" size={14} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Right side - Image/Icon */}
            <View style={styles.imageContainer}>
              {banner.image ? (
                <Image
                  source={{ uri: banner.image }}
                  style={styles.bannerImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.iconContainer}>
                  <Ionicons
                    name={banner.icon}
                    size={32}
                    color="rgba(255,255,255,0.9)"
                  />
                </View>
              )}
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );

  const renderDots = () => (
    <View style={styles.dotsContainer}>
      {banners.map((_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            {
              backgroundColor:
                index === currentIndex ? "#667eea" : "rgba(102, 126, 234, 0.3)",
              width: index === currentIndex ? 20 : 8,
            },
          ]}
        />
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        pagingEnabled
        snapToInterval={CARD_WIDTH + GAP}
        decelerationRate="fast"
        snapToAlignment="start"
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {banners.map((banner, index) => (
          <View
            key={banner.id}
            style={{ marginRight: index < banners.length - 1 ? GAP : 0 }}
          >
            {renderBanner(banner, index)}
          </View>
        ))}
      </ScrollView>

      {/* Pagination dots */}
      {renderDots()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
    paddingHorizontal: 5,
  },
  scrollContent: {
    paddingRight: 5,
  },
  bannerContainer: {
    borderRadius: 20,
  },
  bannerCard: {
    borderRadius: 20,
    overflow: "hidden",
  },
  gradient: {
    flex: 1,
    padding: 20,
  },
  bannerContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  textContainer: {
    flex: 1,
    paddingRight: 16,
  },
  bannerTitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "500",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  bannerSubtitle: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "700",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  bannerDescription: {
    fontSize: 11,
    color: "rgba(255,255,255,0.85)",
    marginBottom: 12,
    lineHeight: 15,
    fontWeight: "400",
  },
  actionButton: {
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
    marginRight: 6,
    letterSpacing: 0.3,
  },
  imageContainer: {
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
  },
  bannerImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});

export default PromotionalBanner;
