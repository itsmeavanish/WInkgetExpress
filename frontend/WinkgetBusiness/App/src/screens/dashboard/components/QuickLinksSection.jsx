import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const QuickLinksSection = ({ onPressLink }) => {
  const quickLinks = [
    { id: 1, name: 'Plumber', icon: 'water', color: '#3B82F6' },
    { id: 2, name: 'Electrician', icon: 'flash', color: '#F59E0B' },
    { id: 3, name: 'AC Repair', icon: 'snow', color: '#06B6D4' },
    { id: 4, name: 'Carpenter', icon: 'hammer', color: '#8B5CF6' },
    { id: 5, name: 'Painter', icon: 'brush', color: '#EC4899' },
    { id: 6, name: 'Carpet Cleaner', icon: 'home', color: '#10B981' },
    { id: 7, name: 'Pest Control', icon: 'bug', color: '#EF4444' },
    { id: 8, name: 'Gardener', icon: 'leaf', color: '#84CC16' },
    { id: 9, name: 'Mechanic', icon: 'car', color: '#6366F1' },
    { id: 10, name: 'Cook', icon: 'restaurant', color: '#F97316' },
    { id: 11, name: 'Driver', icon: 'car-sport', color: '#6B7280' },
    { id: 12, name: 'Security', icon: 'shield-checkmark', color: '#059669' },
  ];

  const renderQuickLink = (link) => (
    <TouchableOpacity
      key={link.id}
      style={[styles.linkChip, { borderColor: `${link.color}20` }]}
      onPress={() => onPressLink(link)}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, { backgroundColor: `${link.color}15` }]}>
        <Ionicons name={link.icon} size={18} color={link.color} />
      </View>
      <Text style={styles.linkText}>{link.name}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Ionicons name="trending-up" size={20} color="#007BFF" />
          <Text style={styles.title}>Popular Searches</Text>
        </View>
        <Text style={styles.subtitle}>Quick access to top services</Text>
      </View>
      
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {quickLinks.map(renderQuickLink)}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 32,
    marginBottom: 8,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 28,
  },
  scrollView: {
    paddingLeft: 20,
  },
  scrollContent: {
    paddingRight: 20,
  },
  linkChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
  },
});

export default QuickLinksSection;
