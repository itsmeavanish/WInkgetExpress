import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Chip } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const AnalyticsSection = ({ 
  analytics = {
    thisWeek: {
      sales: 45000,
      orders: 23,
      growth: 15,
    },
    thisMonth: {
      sales: 180000,
      orders: 89,
      growth: 23,
    },
    allTime: {
      sales: 1250000,
      orders: 567,
      growth: 45,
    }
  }
}) => {
  const [selectedPeriod, setSelectedPeriod] = useState('thisWeek');

  const periods = [
    { key: 'thisWeek', label: 'This Week' },
    { key: 'thisMonth', label: 'This Month' },
    { key: 'allTime', label: 'All Time' },
  ];

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const currentData = analytics[selectedPeriod];

  // Mock chart data for visualization
  const chartData = {
    thisWeek: [
      { day: 'Mon', sales: 8000, orders: 4 },
      { day: 'Tue', sales: 12000, orders: 6 },
      { day: 'Wed', sales: 15000, orders: 8 },
      { day: 'Thu', sales: 10000, orders: 5 },
      { day: 'Fri', sales: 18000, orders: 9 },
      { day: 'Sat', sales: 22000, orders: 11 },
      { day: 'Sun', sales: 16000, orders: 8 },
    ],
    thisMonth: [
      { week: 'Week 1', sales: 45000, orders: 23 },
      { week: 'Week 2', sales: 52000, orders: 26 },
      { week: 'Week 3', sales: 48000, orders: 24 },
      { week: 'Week 4', sales: 35000, orders: 18 },
    ],
    allTime: [
      { month: 'Jan', sales: 120000, orders: 60 },
      { month: 'Feb', sales: 135000, orders: 68 },
      { month: 'Mar', sales: 150000, orders: 75 },
      { month: 'Apr', sales: 165000, orders: 82 },
    ],
  };

  const renderMiniChart = () => {
    const data = chartData[selectedPeriod];
    const maxValue = Math.max(...data.map(d => d.sales));
    
    return (
      <View style={styles.chartContainer}>
        <View style={styles.chart}>
          {data.map((item, index) => {
            const height = (item.sales / maxValue) * 60;
            return (
              <View key={index} style={styles.chartBarContainer}>
                <View
                  style={[
                    styles.chartBar,
                    { height: Math.max(height, 4) }
                  ]}
                />
                <Text style={styles.chartLabel}>
                  {selectedPeriod === 'thisWeek' ? item.day : 
                   selectedPeriod === 'thisMonth' ? item.week : item.month}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderKeyMetrics = () => (
    <View style={styles.metricsContainer}>
      <View style={styles.metricCard}>
        <View style={styles.metricIcon}>
          <Ionicons name="trending-up" size={20} color="#10B981" />
        </View>
        <View style={styles.metricContent}>
          <Text style={styles.metricValue}>{formatCurrency(currentData.sales)}</Text>
          <Text style={styles.metricLabel}>Total Sales</Text>
        </View>
      </View>

      <View style={styles.metricCard}>
        <View style={styles.metricIcon}>
          <Ionicons name="receipt" size={20} color="#007BFF" />
        </View>
        <View style={styles.metricContent}>
          <Text style={styles.metricValue}>{currentData.orders}</Text>
          <Text style={styles.metricLabel}>Total Orders</Text>
        </View>
      </View>

      <View style={styles.metricCard}>
        <View style={styles.metricIcon}>
          <Ionicons name="analytics" size={20} color="#8B5CF6" />
        </View>
        <View style={styles.metricContent}>
          <Text style={styles.metricValue}>+{currentData.growth}%</Text>
          <Text style={styles.metricLabel}>Growth</Text>
        </View>
      </View>
    </View>
  );

  const renderInsights = () => (
    <View style={styles.insightsContainer}>
      <Text style={styles.insightsTitle}>Key Insights</Text>
      
      <View style={styles.insightItem}>
        <View style={styles.insightIcon}>
          <Ionicons name="trending-up" size={16} color="#10B981" />
        </View>
        <View style={styles.insightContent}>
          <Text style={styles.insightText}>
            Sales increased by {currentData.growth}% compared to last period
          </Text>
        </View>
      </View>

      <View style={styles.insightItem}>
        <View style={styles.insightIcon}>
          <Ionicons name="star" size={16} color="#F59E0B" />
        </View>
        <View style={styles.insightContent}>
          <Text style={styles.insightText}>
            Average order value: {formatCurrency(currentData.sales / currentData.orders)}
          </Text>
        </View>
      </View>

      <View style={styles.insightItem}>
        <View style={styles.insightIcon}>
          <Ionicons name="time" size={16} color="#007BFF" />
        </View>
        <View style={styles.insightContent}>
          <Text style={styles.insightText}>
            Peak sales time: Weekend afternoons
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Analytics Dashboard</Text>
        <TouchableOpacity style={styles.viewDetailsButton}>
          <Text style={styles.viewDetailsText}>View Details</Text>
          <Ionicons name="chevron-forward" size={16} color="#007BFF" />
        </TouchableOpacity>
      </View>

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {periods.map((period) => (
          <TouchableOpacity
            key={period.key}
            style={[
              styles.periodButton,
              selectedPeriod === period.key && styles.activePeriodButton
            ]}
            onPress={() => setSelectedPeriod(period.key)}
          >
            <Text style={[
              styles.periodButtonText,
              selectedPeriod === period.key && styles.activePeriodButtonText
            ]}>
              {period.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Mini Chart */}
      <Card style={styles.chartCard} elevation={2}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>Sales Trend</Text>
          <Chip
            mode="outlined"
            style={styles.growthChip}
            textStyle={styles.growthChipText}
          >
            +{currentData.growth}%
          </Chip>
        </View>
        {renderMiniChart()}
      </Card>

      {/* Key Metrics */}
      {renderKeyMetrics()}

      {/* Insights */}
      {renderInsights()}

      {/* Quick Actions */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity style={styles.quickActionButton}>
          <LinearGradient
            colors={['#007BFF', '#0056CC']}
            style={styles.quickActionGradient}
          >
            <Ionicons name="analytics" size={20} color="#FFFFFF" />
            <Text style={styles.quickActionText}>Full Analytics</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickActionButton}>
          <View style={styles.quickActionSecondary}>
            <Ionicons name="download" size={20} color="#007BFF" />
            <Text style={styles.quickActionSecondaryText}>Export Report</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewDetailsText: {
    fontSize: 14,
    color: '#007BFF',
    fontWeight: '600',
    marginRight: 4,
  },
  periodSelector: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  periodButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  activePeriodButton: {
    backgroundColor: '#007BFF',
  },
  periodButtonText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  activePeriodButtonText: {
    color: '#FFFFFF',
  },
  chartCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 16,
    padding: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  growthChip: {
    backgroundColor: '#D1FAE5',
  },
  growthChipText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
  },
  chartContainer: {
    height: 80,
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 60,
  },
  chartBarContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 2,
  },
  chartBar: {
    width: 8,
    backgroundColor: '#007BFF',
    borderRadius: 4,
    marginBottom: 4,
  },
  chartLabel: {
    fontSize: 10,
    color: '#6B7280',
    textAlign: 'center',
  },
  metricsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  metricCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EAF3FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  metricContent: {
    flex: 1,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  metricLabel: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  insightsContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  insightsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  insightIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  insightContent: {
    flex: 1,
  },
  insightText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  quickActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  quickActionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  quickActionSecondaryText: {
    color: '#007BFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default AnalyticsSection;
