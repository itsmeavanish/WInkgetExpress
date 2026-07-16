/**
 * NavigationOverlay — displays real-time turn-by-turn navigation information
 * overlaid on the trip map during active navigation.
 *
 * Shows:
 * - Current maneuver instruction
 * - Distance to next maneuver
 * - Remaining distance to destination
 * - Remaining ETA
 * - Off-route indicator
 *
 * Only renders when navigation is actively providing progress data.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { RouteProgress } from '../lib/navigation';

interface NavigationOverlayProps {
  progress: RouteProgress | null;
  isOffRoute: boolean;
  navigationState: string;
  theme?: 'light' | 'dark';
}

function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMin = minutes % 60;
  return `${hours}h ${remainingMin}m`;
}

export default function NavigationOverlay({
  progress,
  isOffRoute,
  navigationState,
  theme = 'light',
}: NavigationOverlayProps) {
  if (navigationState !== 'navigating' || !progress) return null;

  const isDark = theme === 'dark';
  const styles = getStyles(isDark);

  return (
    <View style={styles.container}>
      {isOffRoute && (
        <View style={styles.offRouteBar}>
          <Text style={styles.offRouteText}>Rerouting...</Text>
        </View>
      )}

      {progress.currentStepInstruction ? (
        <View style={styles.instructionCard}>
          <Text style={styles.maneuverDistance}>
            {formatDistance(progress.distanceToNextManeuver)}
          </Text>
          <Text style={styles.instructionText} numberOfLines={2}>
            {progress.currentStepInstruction}
          </Text>
        </View>
      ) : null}

      <View style={styles.etaBar}>
        <View style={styles.etaItem}>
          <Text style={styles.etaValue}>
            {formatDistance(progress.distanceRemaining)}
          </Text>
          <Text style={styles.etaLabel}>remaining</Text>
        </View>
        <View style={styles.etaDivider} />
        <View style={styles.etaItem}>
          <Text style={styles.etaValue}>
            {formatDuration(progress.durationRemaining)}
          </Text>
          <Text style={styles.etaLabel}>ETA</Text>
        </View>
      </View>
    </View>
  );
}

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 100,
    },
    offRouteBar: {
      backgroundColor: '#DC2626',
      paddingVertical: 6,
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    offRouteText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '600',
    },
    instructionCard: {
      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
      margin: 12,
      marginRight: 64,
      padding: 16,
      borderRadius: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 6,
      elevation: 4,
    },
    maneuverDistance: {
      fontSize: 28,
      fontWeight: '700',
      color: '#2563EB',
      marginBottom: 4,
    },
    instructionText: {
      fontSize: 16,
      fontWeight: '500',
      color: isDark ? '#E2E8F0' : '#1E293B',
    },
    etaBar: {
      flexDirection: 'row',
      backgroundColor: isDark ? '#1E293BDD' : '#FFFFFFDD',
      marginHorizontal: 12,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    etaItem: {
      alignItems: 'center',
      flex: 1,
    },
    etaValue: {
      fontSize: 16,
      fontWeight: '700',
      color: isDark ? '#F1F5F9' : '#0F172A',
    },
    etaLabel: {
      fontSize: 12,
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: 2,
    },
    etaDivider: {
      width: 1,
      height: 30,
      backgroundColor: isDark ? '#334155' : '#E2E8F0',
      marginHorizontal: 12,
    },
  });
