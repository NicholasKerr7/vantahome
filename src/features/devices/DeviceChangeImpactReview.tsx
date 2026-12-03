import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme/theme';

/** An authorized dependency supplied by the device-change review owner. */
export type DeviceChangeImpactEntry = {
  id: string;
  name: string;
  after: { needsReview: boolean };
};

export type DeviceChangeImpactReviewProps = {
  impact: {
    scenes: readonly DeviceChangeImpactEntry[];
    routines: readonly DeviceChangeImpactEntry[];
  };
  change: 'move' | 'remove';
  compact?: boolean;
};

/** Preview dependency consequences without reading private data or changing saved definitions. */
export default function DeviceChangeImpactReview({ impact, change, compact = false }: DeviceChangeImpactReviewProps) {
  const entries = [
    ...impact.scenes.map((entry) => ({ ...entry, kind: 'Scene' as const })),
    ...impact.routines.map((entry) => ({ ...entry, kind: 'Routine' as const })),
  ];
  if (entries.length === 0) return null;

  const reviewCount = entries.filter((entry) => entry.after.needsReview).length;
  const summary = reviewCount > 0
    ? `${reviewCount} ${reviewCount === 1 ? 'needs' : 'need'} review`
    : `${entries.length} linked`;
  const explanation = reviewCount > 0
    ? 'After saving this change, review marked items before running again. Saved scenes, routines and their settings stay on this device.'
    : change === 'move'
      ? 'Linked scenes and routines on this device follow the move. Their saved settings are unchanged.'
      : 'Saved scenes, routines and their settings on this device are kept.';

  return <View style={styles.container} testID="device-change-impact-review">
    <View style={styles.headingRow}>
      <Text accessibilityRole="header" style={styles.heading}>CONNECTED SCENES & ROUTINES</Text>
      <Text style={[styles.summary, reviewCount > 0 && styles.warning]}>{summary}</Text>
    </View>
    <ScrollView horizontal testID="device-change-impact-cards" style={styles.scroll}
      contentContainerStyle={styles.cards} showsHorizontalScrollIndicator={false}
      bounces={false} alwaysBounceHorizontal={false} overScrollMode="never"
      directionalLockEnabled nestedScrollEnabled decelerationRate="normal"
      keyboardShouldPersistTaps="handled">
      {entries.map((entry) => {
        const status = entry.after.needsReview ? 'Needs review · Will pause' : 'Follows this device';
        return <View key={`${entry.kind}:${entry.id}`} accessible
          accessibilityLabel={`${entry.kind}: ${entry.name}. ${status}.`}
          style={[styles.card, compact && styles.compactCard]}>
          <View style={styles.identity}>
            <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Ionicons name={entry.kind === 'Scene' ? 'sparkles-outline' : 'git-network-outline'}
                size={18} color={theme.colors.accentText} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.kind}>{entry.kind}</Text>
              <Text numberOfLines={compact ? 1 : 2} style={styles.name}>{entry.name}</Text>
            </View>
          </View>
          <Text numberOfLines={2} style={[styles.status, entry.after.needsReview && styles.warning]}>{status}</Text>
        </View>;
      })}
    </ScrollView>
    <Text style={styles.explanation}>{explanation}</Text>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 7, minWidth: 0, flexShrink: 0 },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  heading: { color: theme.colors.accentText, fontSize: 10, lineHeight: 14, fontWeight: '600', letterSpacing: 0.9 },
  summary: { color: theme.colors.subtext, fontSize: 11, lineHeight: 15 },
  scroll: { flexGrow: 0, flexShrink: 0 },
  cards: { gap: 8, alignItems: 'stretch' },
  card: { width: 246, minHeight: 86, gap: 8, padding: 10, borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised, borderWidth: 1, borderColor: theme.colors.stroke },
  compactCard: { width: 228, minHeight: 78, gap: 6, padding: 9 },
  identity: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  icon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.overlay },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  kind: { color: theme.colors.subtext, fontSize: 10, lineHeight: 13 },
  name: { color: theme.colors.text, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  status: { color: theme.colors.accentText, fontSize: 11, lineHeight: 15 },
  warning: { color: theme.colors.warningText },
  explanation: { color: theme.colors.subtext, fontSize: 11, lineHeight: 15 },
});
