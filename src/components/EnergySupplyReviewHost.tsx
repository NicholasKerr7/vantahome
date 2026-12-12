import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { Alert, AppState, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cancelEnergyReviewPrompt, confirmEnergyReviewPrompt, getEnergyReviewPrompt, subscribeEnergyReviewPrompt } from '../../packages/home-scene/src/energyReviewPrompt';
import { energySupplyImpactMessage } from '../../packages/home-scene/src/energySupplyReview';
import { useHomeStore } from '../store/useHomeStore';
import { theme } from '../theme/theme';
import ModalCard from './ModalCard';
import Pressable from './Pressable';

/** One focused, motion-free review above controllers and scenes; never owns an energy clock. */
export function EnergySupplyReviewHost() {
  const prompt = useSyncExternalStore(subscribeEnergyReviewPrompt, getEnergyReviewPrompt, getEnergyReviewPrompt);
  const presented = useRef<typeof prompt>(null);
  useEffect(() => {
    const unsubscribe = useHomeStore.subscribe(() => {
      const pending = getEnergyReviewPrompt();
      if (pending && !pending.isCurrent()) cancelEnergyReviewPrompt();
    });
    const appState = AppState.addEventListener('change', (state) => { if (state === 'background') cancelEnergyReviewPrompt(); });
    return () => { unsubscribe(); appState.remove(); cancelEnergyReviewPrompt(); };
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web' || !prompt || !prompt.isCurrent() || presented.current === prompt) return;
    presented.current = prompt;
    // A platform alert presents above an existing device/Ask modal. Its retained
    // callbacks remain inert after expiry, replacement or lost account authority.
    const cancelCurrent = () => { if (getEnergyReviewPrompt() === prompt) cancelEnergyReviewPrompt(); };
    const count = prompt.impact.affectedDeviceIds.length;
    // Native alerts cannot be dismissed on scope change; omit private room/device names.
    const message = `This change would interrupt or delay simulated power to ${count} ${count === 1 ? 'device' : 'devices'}. Up to ${prompt.impact.lostWatts.toLocaleString()} W of requested power would be unavailable.\n\nKeep the current supply, or continue with this simulation change. No real equipment is connected.`;
    Alert.alert('Keep your home powered', message, [
      { text: 'Keep current supply', style: 'cancel', onPress: cancelCurrent },
      { text: 'Continue simulation', style: 'destructive', onPress: () => confirmEnergyReviewPrompt(prompt) },
    ], { cancelable: true, onDismiss: cancelCurrent });
  }, [prompt]);
  if (Platform.OS !== 'web' || !prompt || !prompt.isCurrent()) return null;
  return <ModalCard visible onRequestClose={cancelEnergyReviewPrompt} animationType="none"
    backdropAccessibilityLabel="Keep current power supply" colors={[theme.colors.surface, theme.colors.surface]} cardStyle={styles.card}>
    <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={styles.content}>
      <View style={styles.badge}><Ionicons name="shield-checkmark-outline" size={26} color={theme.colors.accentText} />
        <Text style={styles.eyebrow}>POWER CONTINUITY · SIMULATION</Text></View>
      <Text accessibilityRole="header" style={styles.title}>Keep your home powered</Text>
      <Text style={styles.message}>{energySupplyImpactMessage(prompt.impact)}</Text>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Keep current supply" style={styles.keep} onPress={cancelEnergyReviewPrompt}>
          <Text style={styles.keepText}>Keep current supply</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Continue simulated interruption" style={styles.continue} onPress={() => confirmEnergyReviewPrompt(prompt)}>
          <Text style={styles.continueText}>Continue simulation</Text>
        </Pressable>
      </View>
    </ScrollView>
  </ModalCard>;
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 480, alignSelf: 'center', borderWidth: 1, borderColor: theme.colors.stroke },
  content: { padding: 24, gap: 18 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyebrow: { flex: 1, color: theme.colors.accentText, fontSize: 11, fontWeight: '600', letterSpacing: 1.5 },
  title: { color: theme.colors.text, fontSize: 25, lineHeight: 31, fontWeight: '600' },
  message: { color: theme.colors.subtext, fontSize: 15, lineHeight: 23 },
  actions: { gap: 10 },
  keep: { minHeight: 48, borderRadius: 16, padding: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.card },
  keepText: { color: theme.colors.accentText, fontSize: 16, fontWeight: '600' },
  continue: { minHeight: 48, borderRadius: 16, padding: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.stroke },
  continueText: { color: theme.colors.subtext, fontSize: 14 },
});
