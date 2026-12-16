import React, { Suspense, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { DeviceControlsPanel, type DeviceControlsProps } from './DeviceControlsPanel';
import { controlStyles as styles } from './deviceControlsStyles';
import { useDeviceRoutinePanel } from '../routines/useDeviceRoutinePanel';
import { isSharedSimulationPaused } from './simulationStatusPresentation';
import RemovePlacedDevice from '../devices/RemovePlacedDevice';
import { useHomeStore } from '../../store/useHomeStore';
import { canEditSimulationDevice } from '../../services/simulationDeviceEditing';
import { canManageSimulationDevices } from '../../services/simulationDeviceRegistration';
import { homeEditorScope } from '../home-shell/homeEditorScope';

const SimulationDeviceEditor = React.lazy(() => import('../devices/SimulationDeviceEditor'));

/** Supply authenticated editing and routine navigation without bundling the placement scene into Lab. */
export function DeviceControlsSheet(props: DeviceControlsProps) {
  const { deviceId, onClose } = props;
  const routinesAllowed = !!deviceId && props.snapshot.ready && !isSharedSimulationPaused(props.snapshot.status)
    && props.snapshot.access?.routineDeviceIds?.includes(deviceId) === true
    && (!props.allowedDeviceIds || props.allowedDeviceIds.includes(deviceId));
  const routines = useDeviceRoutinePanel(routinesAllowed, deviceId);
  const [editing, setEditing] = useState<{ deviceId: string; scope: string } | null>(null);
  const editorScope = useHomeStore(homeEditorScope);
  const editableDevice = useHomeStore((state) => state.devices.find((item) => item.modelDeviceId === deviceId && canEditSimulationDevice(state, item.id)));
  const editAllowed = useHomeStore((state) => Boolean(editing && canManageSimulationDevices(state) && homeEditorScope(state) === editing.scope));
  useEffect(() => { if (editing && !editAllowed) setEditing(null); }, [editing, editAllowed]);
  /** A deferred tap cannot open an old device inside a newly selected account or household. */
  function openEditor(): void {
    const state = useHomeStore.getState();
    if (editableDevice && homeEditorScope(state) === editorScope && canEditSimulationDevice(state, editableDevice.id)) {
      setEditing({ deviceId: editableDevice.id, scope: editorScope });
    }
  }

  // An open editor owns the removal result until dismissed, unless the account or permission changes.
  const editor = editing && editAllowed
    ? <Suspense fallback={<View style={styles.overlay}><Text style={styles.detail}>Preparing device editor…</Text></View>}>
      <SimulationDeviceEditor key={editing.deviceId} deviceId={editing.deviceId} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
    </Suspense>
    : null;
  const removal = deviceId ? <RemovePlacedDevice key={`remove:${deviceId}`} modelDeviceId={deviceId} onRemoved={onClose} /> : null;
  return <DeviceControlsPanel {...props} openDeviceRoutines={routinesAllowed ? routines.open : undefined}
    routinePanel={routines.content} onRoutineBack={routines.back}
    onEdit={editableDevice ? openEditor : undefined} editor={editor} removal={removal} />;
}
