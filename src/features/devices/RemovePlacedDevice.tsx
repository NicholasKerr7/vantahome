import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import ModalCard from '../../components/ModalCard';
import Pressable from '../../components/Pressable';
import { useHomeStore } from '../../store/useHomeStore';
import { canManageSimulationDevices, removeSimulationDevice } from '../../services/simulationDeviceRegistration';
import { theme } from '../../theme/theme';
import { homeEditorScope } from '../home-shell/homeEditorScope';
import DeviceChangeImpactReview from './DeviceChangeImpactReview';
import { selectDeviceChangeImpact } from './definitionReviewAccess';

/** Remove only an administrator's custom simulation record after a deliberate confirmation. */
export default function RemovePlacedDevice({ modelDeviceId, onRemoved }: { modelDeviceId: string; onRemoved: () => void }) {
  const { height } = useWindowDimensions();
  const bounds = useMemo(() => StyleSheet.create({ card: { maxHeight: Math.max(180, height - 96) } }), [height]);
  const device = useHomeStore((state) => state.devices.find((item) => item.modelDeviceId === modelDeviceId && item.simulationOnly && item.modelPlacement));
  const allowed = useHomeStore(canManageSimulationDevices);
  const scope = useHomeStore(homeEditorScope);
  const impact = useHomeStore((state) => device
    ? selectDeviceChangeImpact(state, { deviceId: device.id, nextRoomId: null }) : null);
  const [confirmation, setConfirmation] = useState<{ scope: string; deviceId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const mounted = useRef(true);
  const confirming = confirmation?.scope === scope && confirmation?.deviceId === device?.id;

  // A confirmation belongs to one device and one household session, even if the surface stays mounted.
  useEffect(() => {
    setConfirmation((current) => allowed && current?.scope === scope && current.deviceId === device?.id ? current : null);
    setError(null);
  }, [scope, allowed, device?.id]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  /** Start a review only for the currently authorized saved device. */
  function beginConfirmation(): void {
    const current = useHomeStore.getState();
    if (!device || pending.current || !canManageSimulationDevices(current) || homeEditorScope(current) !== scope) return;
    setError(null);
    setConfirmation({ scope, deviceId: device.id });
  }

  /** Wait for authoritative deletion before dismissing; a failure leaves the saved device intact. */
  async function remove(): Promise<void> {
    const current = useHomeStore.getState();
    const currentDevice = current.devices.find((item) => item.id === confirmation?.deviceId
      && item.modelDeviceId === modelDeviceId && item.simulationOnly && item.modelPlacement);
    if (!device || !confirmation || !currentDevice || pending.current
      || confirmation.scope !== homeEditorScope(current) || !canManageSimulationDevices(current)) return;
    const removalScope = confirmation.scope;
    pending.current = true; setBusy(true); setError(null);
    /** Keep late network results from dismissing or exposing an error in another household session. */
    function isCurrent(): boolean {
      const latest = useHomeStore.getState();
      return mounted.current && removalScope === homeEditorScope(latest) && canManageSimulationDevices(latest);
    }
    try { await removeSimulationDevice(currentDevice.id); if (isCurrent()) onRemoved(); }
    catch (cause) { if (isCurrent()) setError(cause instanceof Error ? cause.message : 'The device could not be removed. Try again.'); }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  }
  if (!allowed || !device) return null;
  /** Cancel only before submission; a committed removal is reconciled through its existing receipt. */
  function cancel(): void { if (!pending.current) { setConfirmation(null); setError(null); } }
  return <View style={styles.container}>
    <Pressable accessibilityRole="button" accessibilityLabel="Remove added device" disabled={busy} onPress={beginConfirmation} style={styles.button}><Text style={styles.remove}>Remove added device</Text></Pressable>
    <ModalCard visible={confirming} animationType="none" colors={[theme.colors.bg0, theme.colors.glass]}
      onRequestClose={cancel} backdropAccessibilityLabel="Keep added device" cardStyle={[styles.reviewCard, bounds.card]}>
      <ScrollView style={styles.reviewBody} contentContainerStyle={styles.reviewCopy} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>REFINE YOUR HOME</Text>
        <Text accessibilityRole="header" style={styles.title}>Remove this device?</Text>
        <Text numberOfLines={2} style={styles.name}>{device.name}</Text>
        <Text style={styles.detail}>This removes its added device and placement. The house furnishing stays unchanged.</Text>
        {impact && <DeviceChangeImpactReview impact={impact} change="remove" compact />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      </ScrollView>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={cancel} style={[styles.button, styles.cancelButton]}><Text style={styles.detail}>Keep device</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Confirm remove added device" disabled={busy} onPress={() => { void remove(); }} style={[styles.button, styles.removeButton]}><Text style={styles.remove}>{busy ? 'Removing…' : 'Remove device'}</Text></Pressable>
      </View>
    </ModalCard>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 5 },
  reviewCard: { width: '100%', maxWidth: 460, alignSelf: 'center', padding: 18, gap: 16, borderWidth: 1, borderColor: theme.colors.stroke },
  reviewBody: { flexShrink: 1 }, reviewCopy: { gap: 12 },
  eyebrow: { color: theme.colors.accentText, fontSize: 9, letterSpacing: 1.7, fontWeight: '600' },
  title: { color: theme.colors.text, fontSize: 23, lineHeight: 28, fontWeight: '600' },
  name: { color: theme.colors.accentText, fontSize: 16, lineHeight: 21 },
  cancelButton: { flex: 1, backgroundColor: theme.colors.surface },
  removeButton: { flex: 1, backgroundColor: theme.colors.surfaceRaised, borderWidth: 1, borderColor: theme.colors.stroke },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  button: { minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  detail: { color: theme.colors.subtext, fontSize: 12, lineHeight: 17 },
  remove: { color: theme.colors.warningText, fontSize: 12, fontWeight: '500' },
  error: { color: theme.colors.warningText, fontSize: 12, lineHeight: 17 },
});
