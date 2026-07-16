/**
 * PlaceSuggestions — presentational dropdown for normalized place search
 * results, shared by explore.jsx and ServiceFlowDrawer.jsx.
 *
 * Renders the four required states from usePlacesSearch:
 *   loading (ActivityIndicator), error (message + optional retry),
 *   empty ("No places found"), success (list of NormalizedPlace previews).
 *
 * Pure/Presentational: no network, no state. All styling is self-contained
 * except the outer positioning, which the parent provides via `containerStyle`.
 */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '../constants/colors';

export default function PlaceSuggestions({
  results = [],
  status = 'idle',
  error = null,
  onSelect,
  onRetry,
  containerStyle,
  scrollable = false,
}) {
  if (status === 'idle' && (!results || results.length === 0)) return null;

  const renderRow = (np, index) => {
    const primary = np.primaryText || np.formattedAddress || 'Unnamed place';
    const secondary = np.secondaryText || (np.formattedAddress && np.formattedAddress !== primary ? np.formattedAddress : '');
    return (
      <TouchableOpacity
        key={(np.placeId || '') + '-' + index}
        style={styles.row}
        onPress={() => onSelect && onSelect(np)}
        activeOpacity={0.7}
      >
        <Ionicons name="location-outline" size={16} color={Colors.mutedText || '#6B7280'} style={styles.rowIcon} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.primary} numberOfLines={1}>
            {primary}
          </Text>
          {!!secondary && (
            <Text style={styles.secondary} numberOfLines={1}>
              {secondary}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  let content;
  if (status === 'loading') {
    content = (
      <View style={[styles.stateRow, styles.row]}>
        <ActivityIndicator size="small" color={Colors.primary || '#16A34A'} />
        <Text style={[styles.stateText, { marginLeft: 8 }]}>Searching…</Text>
      </View>
    );
  } else if (status === 'error') {
    content = (
      <View style={[styles.stateRow, styles.row]}>
        <Ionicons name="cloud-offline-outline" size={16} color={Colors.mutedText || '#6B7280'} />
        <Text style={[styles.stateText, { flex: 1, marginLeft: 8 }]}>
          {error === 'timeout' ? 'Search timed out.' : 'Couldn’t search places.'}
        </Text>
        {onRetry && (
          <TouchableOpacity onPress={onRetry} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.retry}>Retry</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  } else if (status === 'empty') {
    content = (
      <View style={[styles.stateRow, styles.row]}>
        <Ionicons name="search-outline" size={16} color={Colors.mutedText || '#6B7280'} />
        <Text style={[styles.stateText, { marginLeft: 8 }]}>No places found</Text>
      </View>
    );
  } else {
    content = results.map(renderRow);
  }

  const Wrapper = scrollable ? ScrollView : View;
  const wrapperProps = scrollable ? { keyboardShouldPersistTaps: 'handled' } : {};
  return (
    <Wrapper style={[styles.container, containerStyle]} {...wrapperProps}>
      {content}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: Radius?.md || 10,
    borderColor: Colors.border || '#E5E7EB',
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border || '#E5E7EB',
  },
  rowIcon: {
    marginRight: 8,
  },
  rowTextWrap: {
    flex: 1,
  },
  primary: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text || '#1F2937',
  },
  secondary: {
    fontSize: 12,
    color: Colors.mutedText || '#6B7280',
    marginTop: 1,
  },
  stateRow: {
    paddingVertical: 12,
  },
  stateText: {
    fontSize: 13,
    color: Colors.mutedText || '#6B7280',
  },
  retry: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary || '#16A34A',
  },
});
