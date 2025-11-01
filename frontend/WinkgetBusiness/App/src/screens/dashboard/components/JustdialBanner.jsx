import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isTablet = SCREEN_WIDTH > 768;

const JustdialBanner = ({ onPress }) => {
  return (
    <TouchableOpacity 
      style={styles.container} 
      activeOpacity={0.9}
      onPress={onPress}
    >
      <LinearGradient
        colors={['#E0F2FE', '#F0F9FF', '#E0F2FE']}
        style={styles.gradient}
      >
        <View style={styles.content}>
          <View style={styles.textSection}>
            <Text style={styles.connectText}>Connect with</Text>
            <View style={styles.mainTextContainer}>
              <Text style={styles.mainNumber}>19.1 Crore+</Text>
              <Text style={styles.mainText}>Customers</Text>
            </View>
            <Text style={styles.platformText}>on Justdial</Text>
            
            <TouchableOpacity 
              style={styles.ctaButton}
              activeOpacity={0.8}
              onPress={onPress}
            >
              <Text style={styles.ctaText}>List your business for </Text>
              <View style={styles.freeBadge}>
                <Text style={styles.freeText}>FREE</Text>
              </View>
            </TouchableOpacity>
          </View>
          
          <View style={styles.visualSection}>
            <View style={styles.businessmanContainer}>
              {/* Background glow effect */}
              <View style={styles.glowEffect} />
              
              {/* Businessman illustration - Enhanced */}
              <View style={styles.businessman}>
                {/* Head with glasses */}
                <View style={styles.head}>
                  <View style={styles.faceCircle}>
                    <Ionicons name="person" size={isTablet ? 28 : 24} color="#1E40AF" />
                  </View>
                  {/* Glasses effect */}
                  <View style={styles.glasses}>
                    <View style={styles.glassLeft} />
                    <View style={styles.glassBridge} />
                    <View style={styles.glassRight} />
                  </View>
                </View>
                
                {/* Body with shirt details */}
                <View style={styles.body}>
                  <View style={styles.shirtCollar} />
                  <View style={styles.shirtButton1} />
                  <View style={styles.shirtButton2} />
                </View>
                
                {/* Arms with better positioning */}
                <View style={styles.arms}>
                  <View style={styles.armLeft}>
                    <View style={styles.handLeft} />
                  </View>
                  <View style={styles.armRight}>
                    <View style={styles.handRight} />
                  </View>
                </View>
              </View>
              
              {/* Enhanced Floating chart elements - Bar Chart with % */}
              <View style={[styles.chartElement, styles.barChart]}>
                <View style={styles.chartShadow} />
                <View style={styles.barContainer}>
                  <View style={[styles.bar1, { backgroundColor: '#EF4444' }]}>
                    <View style={styles.barGradient1} />
                  </View>
                  <View style={[styles.bar2, { backgroundColor: '#F59E0B' }]}>
                    <View style={styles.barGradient2} />
                  </View>
                  <View style={[styles.bar3, { backgroundColor: '#10B981' }]}>
                    <View style={styles.barGradient3} />
                  </View>
                </View>
                <View style={styles.barChartBadge}>
                  <View style={styles.barChartBadgeInner}>
                    <Text style={styles.barChartPercent}>+25%</Text>
                    <Ionicons name="trending-up" size={8} color="white" />
                  </View>
                </View>
              </View>
              
              {/* Enhanced Pie Chart */}
              <View style={[styles.chartElement, styles.pieChart]}>
                <View style={styles.chartShadow} />
                <View style={styles.pieInner}>
                  <View style={styles.pieSlice1}>
                    <View style={styles.pieHighlight1} />
                  </View>
                  <View style={styles.pieSlice2}>
                    <View style={styles.pieHighlight2} />
                  </View>
                  <View style={styles.pieSlice3}>
                    <View style={styles.pieHighlight3} />
                  </View>
                  <View style={styles.pieCenter} />
                </View>
              </View>
              
              {/* Enhanced Line Chart with arrow */}
              <View style={[styles.chartElement, styles.lineChart]}>
                <View style={styles.chartShadow} />
                <View style={styles.lineContainer}>
                  <View style={styles.lineBg} />
                  <View style={styles.lineBarContainer}>
                    <View style={[styles.lineBar, { backgroundColor: '#EF4444', height: 6 }]} />
                    <View style={[styles.lineBar, { backgroundColor: '#F97316', height: 8 }]} />
                    <View style={[styles.lineBar, { backgroundColor: '#F59E0B', height: 10 }]} />
                    <View style={[styles.lineBar, { backgroundColor: '#60A5FA', height: 12 }]} />
                    <View style={[styles.lineBar, { backgroundColor: '#3B82F6', height: 14 }]} />
                  </View>
                  <View style={styles.arrowUp}>
                    <Ionicons name="arrow-up" size={12} color="white" />
                  </View>
                </View>
                <View style={styles.lineChartBadge}>
                  <Text style={styles.lineChartText}>↑</Text>
                </View>
              </View>
              
              {/* Success indicators */}
              <View style={styles.successIndicator1}>
                <Ionicons name="checkmark-circle" size={12} color="#10B981" />
              </View>
              <View style={styles.successIndicator2}>
                <Ionicons name="star" size={10} color="#FCD34D" />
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
    marginHorizontal: isTablet ? 40 : 20,
    marginVertical: 16,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  gradient: {
    padding: isTablet ? 32 : 20,
    minHeight: isTablet ? 180 : 140,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  textSection: {
    flex: 1,
    paddingRight: isTablet ? 24 : 16,
    minWidth: isTablet ? 400 : 200,
  },
  connectText: {
    fontSize: isTablet ? 16 : 14,
    color: '#6B7280',
    marginBottom: 6,
    fontWeight: '500',
  },
  mainTextContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  mainNumber: {
    fontSize: isTablet ? 36 : 28,
    fontWeight: 'bold',
    color: '#1E40AF',
    marginRight: 8,
  },
  mainText: {
    fontSize: isTablet ? 36 : 28,
    fontWeight: 'bold',
    color: '#1E40AF',
  },
  platformText: {
    fontSize: isTablet ? 16 : 14,
    color: '#6B7280',
    marginBottom: isTablet ? 20 : 16,
    fontWeight: '500',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E40AF',
    paddingHorizontal: isTablet ? 20 : 16,
    paddingVertical: isTablet ? 14 : 12,
    borderRadius: 8,
    alignSelf: 'flex-start',
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  ctaText: {
    color: 'white',
    fontSize: isTablet ? 15 : 14,
    fontWeight: '600',
  },
  freeBadge: {
    backgroundColor: '#EC4899',
    paddingHorizontal: isTablet ? 10 : 8,
    paddingVertical: isTablet ? 4 : 2,
    borderRadius: 4,
    marginLeft: 6,
    shadowColor: '#EC4899',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  freeText: {
    color: 'white',
    fontSize: isTablet ? 13 : 12,
    fontWeight: 'bold',
  },
  visualSection: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minWidth: isTablet ? 220 : 160,
    position: 'relative',
    paddingRight: isTablet ? 20 : 10,
  },
  businessmanContainer: {
    position: 'relative',
    alignItems: 'flex-start',
    justifyContent: 'center',
    width: isTablet ? 160 : 120,
    height: isTablet ? 160 : 120,
    marginLeft: isTablet ? 10 : 5,
  },
  glowEffect: {
    position: 'absolute',
    left: isTablet ? 5 : 3,
    width: isTablet ? 110 : 85,
    height: isTablet ? 110 : 85,
    borderRadius: isTablet ? 55 : 42,
    backgroundColor: 'rgba(30, 64, 175, 0.12)',
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 25,
    elevation: 10,
  },
  businessman: {
    position: 'relative',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    width: isTablet ? 75 : 65,
    height: isTablet ? 90 : 80,
    zIndex: 2,
    marginLeft: isTablet ? 5 : 3,
  },
  head: {
    width: isTablet ? 44 : 36,
    height: isTablet ? 44 : 36,
    borderRadius: isTablet ? 22 : 18,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#1E40AF',
    marginBottom: 6,
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    position: 'relative',
  },
  faceCircle: {
    width: '100%',
    height: '100%',
    borderRadius: isTablet ? 22 : 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  glasses: {
    position: 'absolute',
    top: isTablet ? 12 : 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  glassLeft: {
    width: isTablet ? 8 : 6,
    height: isTablet ? 6 : 5,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#1E40AF',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  glassBridge: {
    width: 2,
    height: 1,
    backgroundColor: '#1E40AF',
  },
  glassRight: {
    width: isTablet ? 8 : 6,
    height: isTablet ? 6 : 5,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#1E40AF',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  body: {
    width: isTablet ? 50 : 42,
    height: isTablet ? 40 : 35,
    backgroundColor: '#1E40AF',
    borderRadius: isTablet ? 10 : 8,
    marginBottom: 2,
    position: 'relative',
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  shirtCollar: {
    position: 'absolute',
    top: -2,
    left: isTablet ? 18 : 15,
    width: isTablet ? 14 : 12,
    height: 4,
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  shirtButton1: {
    position: 'absolute',
    top: isTablet ? 12 : 10,
    left: isTablet ? 23 : 19,
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#DBEAFE',
  },
  shirtButton2: {
    position: 'absolute',
    top: isTablet ? 20 : 17,
    left: isTablet ? 23 : 19,
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#DBEAFE',
  },
  arms: {
    position: 'absolute',
    top: isTablet ? 42 : 36,
    flexDirection: 'row',
    width: isTablet ? 55 : 48,
    justifyContent: 'space-between',
  },
  armLeft: {
    width: isTablet ? 14 : 12,
    height: isTablet ? 28 : 24,
    backgroundColor: '#1E40AF',
    borderRadius: isTablet ? 7 : 6,
    transform: [{ rotate: '-25deg' }],
    shadowColor: '#1E40AF',
    shadowOffset: { width: -2, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  armRight: {
    width: isTablet ? 14 : 12,
    height: isTablet ? 28 : 24,
    backgroundColor: '#1E40AF',
    borderRadius: isTablet ? 7 : 6,
    transform: [{ rotate: '25deg' }],
    shadowColor: '#1E40AF',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  handLeft: {
    position: 'absolute',
    bottom: -2,
    left: isTablet ? 2 : 1,
    width: isTablet ? 8 : 6,
    height: isTablet ? 8 : 6,
    borderRadius: isTablet ? 4 : 3,
    backgroundColor: '#3B82F6',
  },
  handRight: {
    position: 'absolute',
    bottom: -2,
    right: isTablet ? 2 : 1,
    width: isTablet ? 8 : 6,
    height: isTablet ? 8 : 6,
    borderRadius: isTablet ? 4 : 3,
    backgroundColor: '#3B82F6',
  },
  chartElement: {
    position: 'absolute',
    backgroundColor: 'white',
    borderRadius: 8,
    padding: isTablet ? 6 : 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  chartShadow: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    top: 2,
    left: 2,
    zIndex: -1,
  },
  barChart: {
    top: isTablet ? -10 : -8,
    right: isTablet ? -25 : -18,
    width: isTablet ? 42 : 36,
    height: isTablet ? 42 : 36,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    padding: isTablet ? 6 : 5,
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 18,
    gap: 3,
    marginBottom: 2,
  },
  bar1: {
    width: isTablet ? 5 : 4,
    height: 10,
    backgroundColor: '#EF4444',
    borderRadius: 2,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  barGradient1: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  bar2: {
    width: isTablet ? 5 : 4,
    height: 14,
    backgroundColor: '#F59E0B',
    borderRadius: 2,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  barGradient2: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: '40%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  bar3: {
    width: isTablet ? 5 : 4,
    height: 16,
    backgroundColor: '#10B981',
    borderRadius: 2,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  barGradient3: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: '35%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  chartText: {
    fontSize: isTablet ? 9 : 7,
    color: 'white',
    fontWeight: 'bold',
    marginTop: 1,
    letterSpacing: 0.5,
  },
  barChartBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#10B981',
    borderRadius: isTablet ? 8 : 6,
    paddingHorizontal: isTablet ? 6 : 4,
    paddingVertical: isTablet ? 3 : 2,
    borderWidth: 2,
    borderColor: 'white',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  barChartBadgeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  barChartPercent: {
    color: 'white',
    fontSize: isTablet ? 9 : 7,
    fontWeight: 'bold',
  },
  pieChart: {
    top: isTablet ? -5 : -4,
    left: isTablet ? -32 : -24,
    width: isTablet ? 30 : 26,
    height: isTablet ? 30 : 26,
    borderRadius: isTablet ? 15 : 13,
    overflow: 'visible',
    zIndex: 4,
  },
  pieInner: {
    width: '100%',
    height: '100%',
    borderRadius: isTablet ? 14 : 12,
    overflow: 'hidden',
    position: 'relative',
  },
  pieSlice1: {
    position: 'absolute',
    width: isTablet ? 28 : 24,
    height: isTablet ? 28 : 24,
    borderRadius: isTablet ? 14 : 12,
    backgroundColor: '#EF4444',
    left: 0,
    top: 0,
  },
  pieHighlight1: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: isTablet ? 8 : 6,
    height: isTablet ? 8 : 6,
    borderRadius: isTablet ? 4 : 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  pieSlice2: {
    position: 'absolute',
    width: isTablet ? 14 : 12,
    height: isTablet ? 28 : 24,
    backgroundColor: '#F59E0B',
    right: 0,
    top: 0,
  },
  pieHighlight2: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: isTablet ? 4 : 3,
    height: isTablet ? 6 : 5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  pieSlice3: {
    position: 'absolute',
    width: isTablet ? 14 : 12,
    height: isTablet ? 14 : 12,
    backgroundColor: '#10B981',
    bottom: 0,
    right: 0,
  },
  pieHighlight3: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: isTablet ? 4 : 3,
    height: isTablet ? 4 : 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  pieCenter: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: isTablet ? 8 : 6,
    height: isTablet ? 8 : 6,
    borderRadius: isTablet ? 4 : 3,
    backgroundColor: 'white',
    transform: [{ translateX: isTablet ? -4 : -3 }, { translateY: isTablet ? -4 : -3 }],
  },
  lineChart: {
    bottom: isTablet ? 15 : 12,
    right: isTablet ? -20 : -15,
    width: isTablet ? 40 : 34,
    height: isTablet ? 26 : 22,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  lineContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: '100%',
    height: '100%',
    position: 'relative',
    paddingBottom: isTablet ? 4 : 3,
  },
  lineBg: {
    position: 'absolute',
    width: isTablet ? 32 : 28,
    height: isTablet ? 18 : 16,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: isTablet ? 6 : 5,
    bottom: 2,
    left: '50%',
    transform: [{ translateX: isTablet ? -16 : -14 }],
  },
  lineBarContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    width: '100%',
    height: isTablet ? 18 : 16,
    marginBottom: 2,
  },
  lineBar: {
    width: isTablet ? 4 : 3,
    borderRadius: 1.5,
    backgroundColor: '#3B82F6',
  },
  arrowUp: {
    width: isTablet ? 14 : 12,
    height: isTablet ? 14 : 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: isTablet ? 7 : 6,
  },
  lineChartBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: isTablet ? 18 : 16,
    height: isTablet ? 18 : 16,
    borderRadius: isTablet ? 9 : 8,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  lineChartText: {
    color: 'white',
    fontSize: isTablet ? 10 : 8,
    fontWeight: 'bold',
  },
  successIndicator1: {
    position: 'absolute',
    top: isTablet ? 15 : 12,
    left: isTablet ? -20 : -15,
    width: isTablet ? 22 : 18,
    height: isTablet ? 22 : 18,
    borderRadius: isTablet ? 11 : 9,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#10B981',
    zIndex: 3,
  },
  successIndicator2: {
    position: 'absolute',
    bottom: isTablet ? 35 : 28,
    right: isTablet ? -15 : -12,
    width: isTablet ? 20 : 16,
    height: isTablet ? 20 : 16,
    borderRadius: isTablet ? 10 : 8,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FCD34D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#FCD34D',
    zIndex: 3,
  },
});

export default JustdialBanner;

