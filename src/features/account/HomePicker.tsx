import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Pressable from '../../components/Pressable';
import { theme } from '../../theme/theme';
import type { AccountHome } from './accountHomes';

type HomePickerProps = {
  homes: readonly AccountHome[];
  currentHomeId: string;
  pendingHomeId: string | null;
  error: string | null;
  onSelect: (homeId: string) => void;
  onBack: () => void;
  onRefresh: () => void;
};

/** Keep the current home visible until the account has verified the next one. */
export default function HomePicker({ homes, currentHomeId, pendingHomeId, error, onSelect, onBack, onRefresh }: HomePickerProps) {
  const current = homes.find((home) => home.id === currentHomeId);
  const options = homes.filter((home) => home.id !== currentHomeId);
  const busy = pendingHomeId !== null;
  const empty = !current || !options.length;

  return (
    <ScrollView bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
      {current && (
        <View accessible accessibilityLabel={`Current home, ${current.name}, ${current.role}`} style={[styles.row, styles.current]}>
          <View style={[styles.icon, styles.currentIcon]}>
            <Ionicons name="home" size={20} color={theme.colors.bg0} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.label}>CURRENT HOME</Text>
            <Text style={styles.name}>{current.name}</Text>
            <Text style={styles.detail}>{current.role}</Text>
          </View>
          <Ionicons name="checkmark-circle" size={21} color={theme.colors.accentText} />
        </View>
      )}
      {current && options.length > 0 && (
        <View style={styles.options}>
          <Text accessibilityRole="header" style={styles.label}>OTHER HOMES</Text>
          {options.map((home) => {
            const pending = home.id === pendingHomeId;
            return (
              <Pressable key={home.id} style={[styles.row, pending && styles.pending]} disabled={busy}
                accessibilityLabel={`Switch to ${home.name}`} accessibilityHint={`Verify access as ${home.role}`}
                accessibilityState={{ disabled: busy, busy: pending }} onPress={() => onSelect(home.id)}>
                <View style={styles.icon}>
                  <Ionicons name="home-outline" size={19} color={theme.colors.accentText} />
                </View>
                <View style={styles.copy}>
                  <Text style={styles.name}>{home.name}</Text>
                  <Text style={styles.detail} accessibilityLiveRegion="polite">{pending ? 'Verifying access…' : home.role}</Text>
                </View>
                <Ionicons name={pending ? 'lock-closed-outline' : 'arrow-forward'} size={18} color={theme.colors.accentText} />
              </Pressable>
            );
          })}
          <Text style={styles.detail}>Only the selected home’s routines can run while VantaHome is open.</Text>
        </View>
      )}
      {!busy && (error || empty) && (
        <View style={styles.options}>
          <Text accessibilityRole={error ? 'alert' : 'text'} style={styles.detail}>
            {error ?? (current ? 'No other homes are available.' : 'Your current home could not be verified.')}
          </Text>
          <Pressable style={styles.action} onPress={onRefresh} accessibilityLabel="Refresh homes">
            <Ionicons name="refresh-outline" size={17} color={theme.colors.accentText} />
            <Text style={styles.actionText}>Refresh homes</Text>
          </Pressable>
        </View>
      )}
      <Pressable style={styles.action} disabled={busy} accessibilityLabel="Back to account"
        accessibilityState={{ disabled: busy }} onPress={onBack}>
        <Ionicons name="arrow-back" size={17} color={theme.colors.accentText} />
        <Text style={styles.actionText}>Back to account</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: theme.spacing(2) },
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 66, padding: 12, gap: 12,
    borderWidth: 1, borderRadius: theme.radius.md, borderColor: theme.colors.stroke, backgroundColor: theme.colors.card2,
  },
  current: { paddingVertical: 16, backgroundColor: theme.colors.card, borderColor: theme.colors.glow },
  pending: { borderColor: theme.colors.accentText },
  icon: {
    width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.card,
  },
  currentIcon: { backgroundColor: theme.colors.accentText },
  options: { gap: 10 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  label: { fontSize: 10, fontWeight: '600', letterSpacing: 1, color: theme.colors.accentText },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: theme.colors.text },
  detail: { fontSize: 12, lineHeight: 18, color: theme.colors.subtext },
  action: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: 10,
    gap: 8, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surfaceRaised,
  },
  actionText: { flexShrink: 1, fontSize: 14, fontWeight: '500', color: theme.colors.accentText },
});
