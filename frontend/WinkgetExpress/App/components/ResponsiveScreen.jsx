import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';

/**
 * ResponsiveScreen — constrains a screen's content column on wide screens.
 *
 * On phones this renders a plain full-width flexible View (zero visual
 * change). On tablets/desktop the column is capped at the shared content
 * max width and horizontally centered, so cards, lists and forms keep a
 * comfortable reading width instead of stretching 700–800dp edge to edge.
 *
 * Usage — wrap the scrollable region (ScrollView / FlatList) of a screen:
 *   <ResponsiveScreen style={{ backgroundColor: '#fff' }}>
 *     <ScrollView>…</ScrollView>
 *   </ResponsiveScreen>
 *
 * The screen root keeps its own full-bleed background color, so the area
 * beside the centered column is painted, not blank.
 */
export default function ResponsiveScreen({ children, style, ...props }) {
  const { contentMaxWidth } = useResponsive();

  return (
    <View
      style={[
        styles.column,
        contentMaxWidth != null && { maxWidth: contentMaxWidth },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
});
