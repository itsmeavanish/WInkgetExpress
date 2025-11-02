import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const isTablet = SCREEN_WIDTH > 768;

const BANNER_WIDTH = SCREEN_WIDTH - 43; // Matching PromotionalBanner
const BANNER_HEIGHT = Math.min(160, SCREEN_HEIGHT * 0.22); // Matching PromotionalBanner

const FestivalBanner = ({ onPress }) => {
  return (
    <TouchableOpacity 
      style={styles.container} 
      activeOpacity={0.9}
      onPress={onPress}
    >
      <LinearGradient
        colors={['#4F46E5', '#7C3AED', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        {/* Decorative background elements */}
        <View style={styles.decorativeCircle1} />
        <View style={styles.decorativeCircle2} />
        <View style={styles.decorativeCircle3} />
        
        <View style={styles.content}>
          <View style={styles.textSection}>
            <View style={styles.iconBadge}>
              <Ionicons name="sparkles" size={18} color="#FCD34D" />
            </View>
            
            <Text style={styles.mainTitle}>Make Every Festival</Text>
            <Text style={styles.mainTitleBold}>Grand & Glorious!</Text>
            
            <View style={styles.subtitleContainer}>
              <Text style={styles.subtitle}>Book the Best Mandap Decorators</Text>
              <Text style={styles.subtitle}>near you</Text>
            </View>
            
            <TouchableOpacity 
              style={styles.exploreButton}
              activeOpacity={0.8}
              onPress={onPress}
            >
              <Text style={styles.exploreText}>Explore Now</Text>
              <Ionicons name="arrow-forward" size={16} color="#7C3AED" style={styles.arrowIcon} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.visualSection}>
            <View style={styles.mandapContainer}>
              {/* Enhanced Mandap structure */}
              <View style={styles.mandapFrame}>
                <View style={styles.mandapTop} />
                <View style={styles.mandapLeft} />
                <View style={styles.mandapRight} />
                <View style={styles.mandapBack} />
                <View style={styles.mandapFabric} />
              </View>
              
              {/* Enhanced decorative lanterns */}
              <View style={styles.lantern1}>
                <View style={styles.lanternGlow} />
                <Ionicons name="bulb" size={14} color="#FCD34D" />
              </View>
              <View style={styles.lantern2}>
                <View style={styles.lanternGlow} />
                <Ionicons name="bulb" size={12} color="#FCD34D" />
              </View>
              
              {/* Enhanced flower garlands */}
              <View style={styles.garland1}>
                <View style={styles.flower} />
                <View style={styles.flower} />
                <View style={styles.flower} />
                <View style={styles.flower} />
              </View>
              <View style={styles.garland2}>
                <View style={styles.flower} />
                <View style={styles.flower} />
                <View style={styles.flower} />
                <View style={styles.flower} />
              </View>
              
              {/* Enhanced platform */}
              <View style={styles.platform}>
                <View style={styles.platformPattern} />
              </View>
              
              {/* Sparkle effects */}
              <View style={styles.sparkle1}>
                <Ionicons name="star" size={8} color="#FCD34D" />
              </View>
              <View style={styles.sparkle2}>
                <Ionicons name="star" size={6} color="#FCD34D" />
              </View>
              <View style={styles.sparkle3}>
                <Ionicons name="star" size={7} color="#FCD34D" />
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 5,
    marginVertical: 16,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  gradient: {
    padding: 20,
    height: BANNER_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  decorativeCircle1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    top: -40,
    right: -40,
  },
  decorativeCircle2: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    bottom: -20,
    left: -20,
  },
  decorativeCircle3: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    top: '50%',
    right: 50,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    zIndex: 1,
  },
  textSection: {
    flex: 1,
    paddingRight: isTablet ? 24 : 16,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(252, 211, 77, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.3)',
  },
  mainTitle: {
    fontSize: isTablet ? 24 : 20,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  mainTitleBold: {
    fontSize: isTablet ? 24 : 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 12,
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitleContainer: {
    marginBottom: 16,
  },
  subtitle: {
    fontSize: isTablet ? 14 : 12,
    color: 'rgba(255, 255, 255, 0.92)',
    marginBottom: 2,
    fontWeight: '500',
    lineHeight: 18,
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: isTablet ? 20 : 18,
    paddingVertical: isTablet ? 14 : 12,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  exploreText: {
    color: '#7C3AED',
    fontSize: isTablet ? 15 : 14,
    fontWeight: '700',
    marginRight: 6,
  },
  arrowIcon: {
    marginLeft: 2,
  },
  visualSection: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: isTablet ? 140 : 100,
  },
  mandapContainer: {
    position: 'relative',
    width: isTablet ? 100 : 85,
    height: isTablet ? 100 : 85,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mandapFrame: {
    position: 'absolute',
    width: isTablet ? 70 : 65,
    height: isTablet ? 55 : 50,
  },
  mandapTop: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 5,
    backgroundColor: '#FCD34D',
    borderRadius: 3,
    shadowColor: '#FCD34D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 3,
  },
  mandapLeft: {
    position: 'absolute',
    left: 0,
    top: 5,
    width: 5,
    height: isTablet ? 45 : 40,
    backgroundColor: '#FCD34D',
    borderRadius: 2,
  },
  mandapRight: {
    position: 'absolute',
    right: 0,
    top: 5,
    width: 5,
    height: isTablet ? 45 : 40,
    backgroundColor: '#FCD34D',
    borderRadius: 2,
  },
  mandapBack: {
    position: 'absolute',
    bottom: 0,
    left: 5,
    right: 5,
    height: 5,
    backgroundColor: '#FCD34D',
    borderRadius: 3,
  },
  mandapFabric: {
    position: 'absolute',
    top: 10,
    left: 8,
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(252, 211, 77, 0.2)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.4)',
  },
  lantern1: {
    position: 'absolute',
    top: 10,
    left: 18,
    width: isTablet ? 20 : 18,
    height: isTablet ? 20 : 18,
    backgroundColor: '#F59E0B',
    borderRadius: isTablet ? 10 : 9,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 4,
  },
  lantern2: {
    position: 'absolute',
    top: 14,
    right: 12,
    width: isTablet ? 16 : 14,
    height: isTablet ? 16 : 14,
    backgroundColor: '#F59E0B',
    borderRadius: isTablet ? 8 : 7,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 4,
  },
  lanternGlow: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(252, 211, 77, 0.3)',
  },
  garland1: {
    position: 'absolute',
    top: 24,
    left: 10,
    flexDirection: 'row',
    gap: 3,
  },
  garland2: {
    position: 'absolute',
    top: 28,
    right: 10,
    flexDirection: 'row',
    gap: 3,
  },
  flower: {
    width: isTablet ? 7 : 6,
    height: isTablet ? 7 : 6,
    backgroundColor: '#F59E0B',
    borderRadius: isTablet ? 3.5 : 3,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.5,
    shadowRadius: 2,
  },
  platform: {
    position: 'absolute',
    bottom: 0,
    left: 10,
    right: 10,
    height: isTablet ? 10 : 8,
    backgroundColor: '#F59E0B',
    borderRadius: 4,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  platformPattern: {
    position: 'absolute',
    top: 2,
    left: 4,
    right: 4,
    height: 2,
    backgroundColor: 'rgba(252, 211, 77, 0.6)',
    borderRadius: 1,
  },
  sparkle1: {
    position: 'absolute',
    top: 5,
    right: 20,
  },
  sparkle2: {
    position: 'absolute',
    top: 40,
    left: 5,
  },
  sparkle3: {
    position: 'absolute',
    bottom: 15,
    right: 5,
  },
});

export default FestivalBanner;
