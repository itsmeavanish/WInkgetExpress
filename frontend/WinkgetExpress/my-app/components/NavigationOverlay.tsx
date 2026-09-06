/**
 * NavigationOverlay — Production-grade Google Maps-style navigation HUD.
 *
 * Features (matching Google Maps parity):
 *   G1  — Maneuver vector icons (turn-left, turn-right, fork, u-turn, etc.)
 *   G3  — Next-next instruction preview (shown when next turn < 300m away)
 *   G4  — Smooth slide animation when instruction changes
 *   G7  — Arrival time (clock) display ("Arrive 6:45 PM")
 *   G17 — Duration remaining ("12 min")
 *   G11 — Off-route rerouting bar
 *
 * Data contract:
 *   The component reads `currentManeuverType` and `nextStepInstruction` /
 *   `nextStepDistanceMeters` / `nextStepManeuverType` from the extended
 *   RouteProgress interface.
 */
import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RouteProgress } from '../lib/navigation';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ─── Extended Progress interface ────────────────────────────────────────────

interface ExtendedProgress extends RouteProgress {
  currentManeuverType?: string;
  nextStepInstruction?: string;
  nextStepDistanceMeters?: number;
  nextStepManeuverType?: string;
}

interface NavigationOverlayProps {
  progress: ExtendedProgress | null;
  isOffRoute: boolean;
  navigationState: string;
  theme?: 'light' | 'dark';
  onToggleOverview?: () => void;
  isOverviewMode?: boolean;
}

// ─── Maneuver Icon Mapping ──────────────────────────────────────────────────

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface ManeuverIconConfig {
  icon: IoniconsName;
  color: string;
  rotation?: number; // degrees
}

const MANEUVER_ICONS: Record<string, ManeuverIconConfig> = {
  // Straight / depart / arrive
  'depart':              { icon: 'navigate',       color: '#FFFFFF' },
  'arrive':              { icon: 'flag',            color: '#FFFFFF' },
  'straight':            { icon: 'arrow-up',        color: '#FFFFFF' },
  'continue':            { icon: 'arrow-up',        color: '#FFFFFF' },
  'new name':            { icon: 'arrow-up',        color: '#FFFFFF' },

  // Left turns
  'turn-left':           { icon: 'arrow-back',      color: '#FFFFFF', rotation: -45 },
  'turn-slight-left':    { icon: 'arrow-up',        color: '#FFFFFF', rotation: -30 },
  'turn-sharp-left':     { icon: 'arrow-back',      color: '#FFFFFF', rotation: -90 },

  // Right turns
  'turn-right':          { icon: 'arrow-forward',   color: '#FFFFFF', rotation: 45 },
  'turn-slight-right':   { icon: 'arrow-up',        color: '#FFFFFF', rotation: 30 },
  'turn-sharp-right':    { icon: 'arrow-forward',   color: '#FFFFFF', rotation: 90 },

  // Merge / Fork
  'merge':               { icon: 'git-merge',       color: '#FFFFFF' },
  'fork':                { icon: 'git-branch',      color: '#FFFFFF' },
  'fork-left':           { icon: 'git-branch',      color: '#FFFFFF', rotation: -15 },
  'fork-right':          { icon: 'git-branch',      color: '#FFFFFF', rotation: 15 },
  'on ramp':             { icon: 'arrow-up',        color: '#FFFFFF', rotation: 30 },
  'off ramp':            { icon: 'arrow-down',      color: '#FFFFFF', rotation: 30 },

  // Roundabout
  'roundabout':          { icon: 'sync',            color: '#FFFFFF' },
  'rotary':              { icon: 'sync',            color: '#FFFFFF' },
  'roundabout turn':     { icon: 'sync',            color: '#FFFFFF' },

  // U-turn
  'uturn':               { icon: 'return-down-back', color: '#FFFFFF' },
  'turn-uturn':          { icon: 'return-down-back', color: '#FFFFFF' },

  // End of road
  'end of road':         { icon: 'stop-circle',     color: '#FFFFFF' },

  // Default
  'default':             { icon: 'navigate',        color: '#FFFFFF' },
};

function getManeuverIcon(maneuverType?: string): ManeuverIconConfig {
  if (!maneuverType) return MANEUVER_ICONS['default'];

  // Direct match
  const normalized = maneuverType.toLowerCase().replace(/_/g, '-');
  if (MANEUVER_ICONS[normalized]) return MANEUVER_ICONS[normalized];

  // Partial match
  for (const key of Object.keys(MANEUVER_ICONS)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return MANEUVER_ICONS[key];
    }
  }

  // Keyword fallback
  if (normalized.includes('left'))   return MANEUVER_ICONS['turn-left'];
  if (normalized.includes('right'))  return MANEUVER_ICONS['turn-right'];
  if (normalized.includes('round'))  return MANEUVER_ICONS['roundabout'];
  if (normalized.includes('uturn'))  return MANEUVER_ICONS['uturn'];
  if (normalized.includes('merge'))  return MANEUVER_ICONS['merge'];
  if (normalized.includes('fork'))   return MANEUVER_ICONS['fork'];
  if (normalized.includes('ramp'))   return MANEUVER_ICONS['on ramp'];

  return MANEUVER_ICONS['default'];
}

// ─── Formatters ─────────────────────────────────────────────────────────────

function formatDistance(meters: number): string {
  if (meters < 50)   return `${Math.round(meters / 5) * 5} m`;
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  if (meters < 10000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters / 1000)} km`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return '< 1 min';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMin = minutes % 60;
  if (remainingMin === 0) return `${hours} hr`;
  return `${hours} hr ${remainingMin} min`;
}

function formatArrivalTime(durationRemaining: number): string {
  const arrival = new Date(Date.now() + durationRemaining * 1000);
  const hours = arrival.getHours();
  const minutes = arrival.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h = hours % 12 || 12;
  const m = minutes.toString().padStart(2, '0');
  return `${h}:${m} ${ampm}`;
}

// ─── Maneuver Icon Component ────────────────────────────────────────────────

function ManeuverIcon({ maneuverType, size = 32, color }: {
  maneuverType?: string;
  size?: number;
  color?: string;
}) {
  const config = getManeuverIcon(maneuverType);
  return (
    <View style={[maneuverStyles.container, { width: size + 16, height: size + 16 }]}>
      <Ionicons
        name={config.icon}
        size={size}
        color={color || config.color}
        style={config.rotation ? { transform: [{ rotate: `${config.rotation}deg` }] } : undefined}
      />
    </View>
  );
}

const maneuverStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// ─── Main Component ─────────────────────────────────────────────────────────

export default function NavigationOverlay({
  progress,
  isOffRoute,
  navigationState,
  theme = 'light',
  onToggleOverview,
  isOverviewMode = false,
}: NavigationOverlayProps) {
  const slideAnim = useRef(new Animated.Value(0)).current;
  const lastStepIdxRef = useRef(-1);

  // Animate instruction card when step changes
  useEffect(() => {
    if (!progress) return;
    if (progress.currentStepIndex !== lastStepIdxRef.current) {
      lastStepIdxRef.current = progress.currentStepIndex;

      // Trigger layout animation for the card content
      LayoutAnimation.configureNext(
        LayoutAnimation.create(
          300,
          LayoutAnimation.Types.easeInEaseOut,
          LayoutAnimation.Properties.opacity
        )
      );

      // Slide animation: slide down then back up
      slideAnim.setValue(-20);
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 120,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [progress?.currentStepIndex, slideAnim]);

  if (navigationState !== 'navigating' || !progress) return null;

  const isDark = theme === 'dark';
  const styles = getStyles(isDark);

  const isApproachingTurn = progress.distanceToNextManeuver < 200;
  const showNextNext =
    progress.nextStepInstruction &&
    progress.nextStepDistanceMeters != null &&
    progress.nextStepDistanceMeters < 300;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Off-route banner */}
      {isOffRoute && (
        <View style={styles.offRouteBar}>
          <Ionicons name="refresh" size={16} color="#FFF" style={{ marginRight: 6 }} />
          <Text style={styles.offRouteText}>Rerouting...</Text>
        </View>
      )}

      {/* Primary instruction card */}
      {progress.currentStepInstruction ? (
        <Animated.View
          style={[
            styles.instructionCard,
            isApproachingTurn && styles.instructionCardUrgent,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.instructionRow}>
            <ManeuverIcon
              maneuverType={progress.currentManeuverType}
              size={isApproachingTurn ? 36 : 30}
            />
            <View style={styles.instructionContent}>
              <Text style={[styles.maneuverDistance, isApproachingTurn && styles.maneuverDistanceUrgent]}>
                {isApproachingTurn && progress.distanceToNextManeuver < 50
                  ? 'Now'
                  : formatDistance(progress.distanceToNextManeuver)}
              </Text>
              <Text style={styles.instructionText} numberOfLines={2}>
                {progress.currentStepInstruction}
              </Text>
            </View>
          </View>

          {/* Next-next instruction (G3) */}
          {showNextNext && (
            <View style={styles.nextInstructionRow}>
              <View style={styles.nextInstructionDivider} />
              <View style={styles.nextInstructionContent}>
                <ManeuverIcon
                  maneuverType={progress.nextStepManeuverType}
                  size={18}
                  color="rgba(255,255,255,0.7)"
                />
                <Text style={styles.nextInstructionText} numberOfLines={1}>
                  Then {progress.nextStepInstruction}
                </Text>
                <Text style={styles.nextInstructionDist}>
                  {formatDistance(progress.nextStepDistanceMeters!)}
                </Text>
              </View>
            </View>
          )}
        </Animated.View>
      ) : null}

      {/* ETA bar */}
      <TouchableOpacity
        style={styles.etaBar}
        onPress={onToggleOverview}
        activeOpacity={0.85}
      >
        {/* Arrival time */}
        <View style={styles.etaItem}>
          <Text style={[styles.etaValue, styles.etaArrival]}>
            {formatArrivalTime(progress.durationRemaining)}
          </Text>
          <Text style={styles.etaLabel}>arrival</Text>
        </View>

        <View style={styles.etaDivider} />

        {/* Duration remaining */}
        <View style={styles.etaItem}>
          <Text style={styles.etaValue}>
            {formatDuration(progress.durationRemaining)}
          </Text>
          <Text style={styles.etaLabel}>remaining</Text>
        </View>

        <View style={styles.etaDivider} />

        {/* Distance remaining */}
        <View style={styles.etaItem}>
          <Text style={styles.etaValue}>
            {formatDistance(progress.distanceRemaining)}
          </Text>
          <Text style={styles.etaLabel}>distance</Text>
        </View>

        {/* Overview toggle icon */}
        {onToggleOverview && (
          <Ionicons
            name={isOverviewMode ? 'navigate' : 'map-outline'}
            size={20}
            color={isDark ? '#94A3B8' : '#64748B'}
            style={{ marginLeft: 8 }}
          />
        )}
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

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
      paddingVertical: 8,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    offRouteText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    instructionCard: {
      backgroundColor: '#0F9D58', // Google Maps green
      margin: 12,
      padding: 16,
      borderRadius: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 10,
      elevation: 10,
    },
    instructionCardUrgent: {
      backgroundColor: '#D93025', // Red for imminent turns
    },
    instructionRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    instructionContent: {
      flex: 1,
      marginLeft: 12,
    },
    maneuverDistance: {
      fontSize: 34,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: -0.5,
    },
    maneuverDistanceUrgent: {
      fontSize: 40,
    },
    instructionText: {
      fontSize: 18,
      fontWeight: '600',
      color: 'rgba(255,255,255,0.92)',
      lineHeight: 24,
      marginTop: 2,
    },
    // Next-next instruction (G3)
    nextInstructionRow: {
      marginTop: 12,
    },
    nextInstructionDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.2)',
      marginBottom: 10,
    },
    nextInstructionContent: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    nextInstructionText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '500',
      color: 'rgba(255,255,255,0.75)',
      marginLeft: 8,
    },
    nextInstructionDist: {
      fontSize: 14,
      fontWeight: '600',
      color: 'rgba(255,255,255,0.75)',
      marginLeft: 8,
    },
    // ETA bar
    etaBar: {
      flexDirection: 'row',
      backgroundColor: isDark ? '#1E293BEE' : '#FFFFFFEE',
      marginHorizontal: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 6,
      elevation: 4,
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
    etaArrival: {
      color: '#0F9D58',
      fontSize: 17,
      fontWeight: '800',
    },
    etaLabel: {
      fontSize: 11,
      fontWeight: '500',
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    etaDivider: {
      width: 1,
      height: 28,
      backgroundColor: isDark ? '#334155' : '#E2E8F0',
      marginHorizontal: 8,
    },
  });
