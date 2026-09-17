import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../constants/colors';
import { Feather } from '@expo/vector-icons';

interface MapProps {
  pickup?: { lat: number; lng: number } | null;
  drop?: { lat: number; lng: number } | null;
  currentLocation?: { lat: number; lng: number } | null;
  style?: any;
}

export default function Map({ pickup, drop, currentLocation, style }: MapProps) {
  // home renders this mock with null pickup/drop while online with no
  // trip or offer — the raw .toFixed() below crashed the web app there.
  const fmt = (c?: { lat: number; lng: number } | null) =>
    c ? `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}` : '—';

  return (
    <View style={[style, styles.webMapContainer]}>
      <View style={styles.webMapHeader}>
        <Feather name="map" size={24} color={Colors.primary} />
        <Text style={styles.webMapText}>Interactive Map Mockup (Web View)</Text>
      </View>
      <View style={styles.webMapDivider} />

      <View style={styles.routeItem}>
        <View style={[styles.dot, { backgroundColor: '#2C3E50' }]} />
        <Text style={styles.webMapSub}>
          <Text style={styles.boldText}>Pickup Coords: </Text>
          {fmt(pickup)}
        </Text>
      </View>

      <View style={styles.routeItem}>
        <View style={[styles.dot, { backgroundColor: '#B8860B' }]} />
        <Text style={styles.webMapSub}>
          <Text style={styles.boldText}>Dropoff Coords: </Text>
          {fmt(drop)}
        </Text>
      </View>

      {currentLocation && (
        <View style={styles.routeItem}>
          <View style={[styles.dot, { backgroundColor: '#121212' }]} />
          <Text style={styles.webMapSub}>
            <Text style={styles.boldText}>Captain Location: </Text> 
            {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  webMapContainer: {
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  webMapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  webMapText: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  webMapDivider: {
    height: 1.5,
    backgroundColor: Colors.border,
    width: '100%',
    marginBottom: 16,
  },
  routeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    gap: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  webMapSub: {
    color: Colors.mutedText,
    fontSize: 13,
  },
  boldText: {
    color: Colors.text,
    fontWeight: '600',
  },
});
