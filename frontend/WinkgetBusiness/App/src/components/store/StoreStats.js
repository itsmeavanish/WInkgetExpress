import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from 'react-native-paper';
import { storeService } from '../../services/storeService';

const { width } = Dimensions.get('window');
const cardWidth = (width - 60) / 2; // 2 cards per row with padding

const StoreStats = ({ 
  vendorId,
  stats = {
    totalProducts: 45,
    activeOrders: 12,
    completedOrders: 234,
    totalSales: 125000,
    ratingAverage: 4.8,
    totalRevenue: 125000,
    todayOrders: 8,
    pendingOrders: 3
  }
}) => {
  // Use the stats directly from props instead of fetching
  const realStats = stats;
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatNumber = (num) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const statCards = [
    {
      id: 'products',
      title: 'Total Products',
      value: realStats.totalProducts,
      icon: 'cube-outline',
      color: '#007BFF',
      bgColor: '#EAF3FF',
      trend: '+12%',
      trendUp: true,
    },
    {
      id: 'activeOrders',
      title: 'Active Orders',
      value: realStats.activeOrders,
      icon: 'time-outline',
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      trend: '+5%',
      trendUp: true,
    },
    {
      id: 'completedOrders',
      title: 'Completed',
      value: realStats.completedOrders,
      icon: 'checkmark-circle-outline',
      color: '#10B981',
      bgColor: '#D1FAE5',
      trend: '+18%',
      trendUp: true,
    },
    {
      id: 'totalSales',
      title: 'Total Sales',
      value: formatCurrency(realStats.totalSales),
      icon: 'trending-up-outline',
      color: '#8B5CF6',
      bgColor: '#F3E8FF',
      trend: '+23%',
      trendUp: true,
    },
    {
      id: 'rating',
      title: 'Rating',
      value: realStats.ratingAverage.toFixed(1),
      icon: 'star-outline',
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      trend: '+0.2',
      trendUp: true,
    },
    {
      id: 'todayOrders',
      title: 'Today\'s Orders',
      value: realStats.todayOrders,
      icon: 'calendar-outline',
      color: '#EF4444',
      bgColor: '#FEE2E2',
      trend: '+3',
      trendUp: true,
    },
  ];

  const renderStatCard = (card) => (
    <TouchableOpacity
      key={card.id}
      style={[styles.statCard, { width: cardWidth }]}
      activeOpacity={0.8}
    >
      <Card style={[styles.card, { backgroundColor: card.bgColor }]} elevation={2}>
        <View style={styles.cardContent}>
          {/* Icon and Trend */}
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, { backgroundColor: card.color }]}>
              <Ionicons name={card.icon} size={20} color="#FFFFFF" />
            </View>
            <View style={styles.trendContainer}>
              <Ionicons
                name={card.trendUp ? "trending-up" : "trending-down"}
                size={12}
                color={card.trendUp ? "#10B981" : "#EF4444"}
              />
              <Text style={[
                styles.trendText,
                { color: card.trendUp ? "#10B981" : "#EF4444" }
              ]}>
                {card.trend}
              </Text>
            </View>
          </View>

          {/* Value */}
          <Text style={[styles.cardValue, { color: card.color }]}>
            {card.value}
          </Text>

          {/* Title */}
          <Text style={styles.cardTitle}>{card.title}</Text>
        </View>
      </Card>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Store Performance</Text>
        <TouchableOpacity style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>View All</Text>
          <Ionicons name="chevron-forward" size={16} color="#007BFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
        decelerationRate="fast"
        nestedScrollEnabled={true}
      >
        {statCards.map(renderStatCard)}
      </ScrollView>

      {/* Quick Insights */}
      <View style={styles.insightsContainer}>
        <View style={styles.insightItem}>
          <Ionicons name="trending-up" size={16} color="#10B981" />
          <Text style={styles.insightText}>
            Sales up 23% this month
          </Text>
        </View>
        <View style={styles.insightItem}>
          <Ionicons name="star" size={16} color="#F59E0B" />
          <Text style={styles.insightText}>
            Great customer satisfaction
          </Text>
        </View>
        <View style={styles.insightItem}>
          <Ionicons name="time" size={16} color="#007BFF" />
          <Text style={styles.insightText}>
            {stats.pendingOrders} orders pending
          </Text>
        </View>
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
  scrollContainer: {
    paddingHorizontal: 20,
  },
  statCard: {
    marginRight: 12,
  },
  card: {
    borderRadius: 16,
    padding: 0,
    overflow: 'hidden',
  },
  cardContent: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
  cardValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  insightsContainer: {
    paddingHorizontal: 20,
    marginTop: 16,
    gap: 8,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  insightText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
  },
});

export default StoreStats;
