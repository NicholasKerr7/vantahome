import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useHomeStore } from '../../store/useHomeStore';
import { theme } from '../../theme/theme';
import HomePanelBoundary from '../home-shell/HomePanelBoundary';
import { currentRoutineTarget, useDeviceRoutines, type RoutineTarget } from '../three-d-home/useDeviceRoutines';
import type { DeviceRoutinePreset } from './deviceRoutinePresets';

// Defer the shared editor until a shortcut is used, including in native bundles.
const DeviceRoutineWorkspace = React.lazy(async () =>
  require('./DeviceRoutineWorkspace') as typeof import('./DeviceRoutineWorkspace'));
export type DeviceRoutineEdit = { routineId?: string; preset?: DeviceRoutinePreset };
type Panel = { target: RoutineTarget; edit?: DeviceRoutineEdit; notice?: string };

/** Keep the list and builder on the same modal stack, above the originating device. */
export function useDeviceRoutinePanel(enabled: boolean, selectedModelId?: string | null) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [saving, setSaving] = useState(false);
  const open = useDeviceRoutines(useCallback((target: RoutineTarget) => {
    if (enabled && (selectedModelId === undefined || selectedModelId === target.modelId)) {
      setPanel((current) => current ?? { target });
    }
  }, [enabled, selectedModelId]));
  const target = panel?.target;
  const permitted = useHomeStore((state) => !!target && currentRoutineTarget(state, target));
  const visible = enabled && permitted && (selectedModelId === undefined || selectedModelId === target?.modelId);

  /** Invalidate the draft on a move, revocation or account swap even if access later returns. */
  useEffect(() => {
    if (!target) return;
    if (!visible) { setPanel(null); setSaving(false); return; }
    return useHomeStore.subscribe((state) => {
      if (!currentRoutineTarget(state, target)) { setPanel(null); setSaving(false); }
    });
  }, [target, visible]);

  /** Android Back and the visible Back button return to exactly the same level. */
  function back() {
    if (saving) return;
    setPanel((previous) => previous?.edit ? { target: previous.target } : null);
  }

  const content = visible && panel ? <HomePanelBoundary onClose={() => setPanel(null)}>
    <Suspense fallback={<View style={styles.loading}><ActivityIndicator color={theme.colors.accentText} /></View>}>
      <DeviceRoutineWorkspace target={panel.target} edit={panel.edit} onBack={back} notice={panel.notice}
        onSaving={setSaving} onEdit={(edit) => { if (!saving) setPanel({ target: panel.target, edit }); }}
        onSaved={(notice) => setPanel((current) => current === panel ? { target: panel.target, notice } : current)} />
    </Suspense>
  </HomePanelBoundary> : null;
  return { open, back, content };
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: theme.colors.bg0, alignItems: 'center', justifyContent: 'center' },
});
