import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DeepScreen } from '../../components/deep/DeepScreen';
import Pressable from '../../components/Pressable';
import { RoutineEditor } from '../../screens/AutomationBuilderScreen';
import { RoutineCollection } from '../../screens/AutomationsScreen';
import { describeFlow } from '../../screens/components/collectionDescriptions';
import { useHomeStore, type Device } from '../../store/useHomeStore';
import { theme } from '../../theme/theme';
import { deviceArtwork, routineArtwork } from '../cinematic-artwork/artwork';
import CinematicCardArtwork from '../cinematic-artwork/CinematicCardArtwork';
import type { RoutineTarget } from '../three-d-home/useDeviceRoutines';
import { deviceRoutineOptions, deviceRoutinePreset } from './deviceRoutinePresets';
import type { DeviceRoutineEdit } from './useDeviceRoutinePanel';

type Props = {
  target: RoutineTarget;
  edit?: DeviceRoutineEdit;
  notice?: string;
  onBack: () => void;
  onSaving: (pending: boolean) => void;
  onEdit: (edit: DeviceRoutineEdit) => void;
  onSaved: (notice: string) => void;
};

/** Keep all entry points on the same list and editor, without navigating away from the device. */
export default function DeviceRoutineWorkspace({ target, edit, notice, onBack, onSaving, onEdit, onSaved }: Props) {
  const device = useHomeStore((state) => state.devices.find((entry) => entry.id === target.deviceId));
  const room = useHomeStore((state) => state.rooms.find((entry) => entry.id === target.roomId)?.name);
  if (!device) return null;
  if (edit) return <RoutineEditor
    params={{ deviceId: target.deviceId, routineId: edit.routineId }}
    target={target} starter={edit.preset} onClose={onBack} onSaving={onSaving} onSaved={onSaved}
  />;

  return <DeepScreen title="Device routines" eyebrow={`SIMULATION · ${room ?? 'This room'}`} onBack={onBack}>
    <RoutineCollection
      deviceId={target.deviceId} target={target} onSaving={onSaving} notice={notice}
      onOpen={(routineId) => onEdit({ routineId })} onCreate={() => onEdit({})}
      renderSuggestions={(compact) => <DeviceRoutineStarters device={device} compact={compact} onEdit={onEdit} />}
    />
  </DeepScreen>;
}

/** Derive the preview from the actual steps so a suggestion never promises different behavior. */
function DeviceRoutineStarters({ device, onEdit, compact }: { device: Device; compact: boolean; onEdit: Props['onEdit'] }) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 740 && fontScale <= 1.3;
  const directory = { devices: [device], household: [], scenes: [] };
  return <ScrollView contentContainerStyle={styles.starters} bounces={false} overScrollMode="never">
    <Text style={styles.label}>SUGGESTED FOR THIS DEVICE</Text>
    {!compact && <Text style={styles.hint}>Choose a starting point. Review and edit before saving.</Text>}
    <View style={[styles.cards, wide && styles.wide]}>
      {deviceRoutineOptions(device).map((preset) => {
        const draft = deviceRoutinePreset(device, preset);
        const { when, condition, then } = describeFlow(draft, directory);
        const artwork = preset === 'daily' || preset === 'evening' ? 'mood-night'
          : preset === 'morning' ? 'mood-morning'
          : preset === 'active' ? routineArtwork({ name: draft.name, when, then }) : deviceArtwork(device);
        return <Pressable key={preset} accessibilityLabel={`Review ${draft.name}`}
          accessibilityHint={[when, condition, then].filter(Boolean).join('. ')}
          style={[styles.suggestion, wide && styles.equal, compact && !wide && styles.slim]} onPress={() => onEdit({ preset })}>
          <CinematicCardArtwork artwork={artwork} />
          {(!compact || wide) && <View style={styles.header}>
            <View style={styles.badge}><Ionicons name={draft.triggers[0].type === 'time' ? 'time-outline' : 'notifications-outline'} size={21} color={theme.colors.accentText} /></View>
            <Ionicons name="arrow-forward" size={20} color={theme.colors.text} />
          </View>}
          <View style={styles.titleRow}>
            <Text style={[styles.when, compact && styles.shortWhen]}>{when}</Text>
            {compact && !wide && <Ionicons name="chevron-forward" color={theme.colors.accentText} size={18} />}
          </View>
          {condition && <Text style={styles.detail}>Only if {condition}</Text>}
          <Text style={styles.detail}>{then}</Text>
        </Pressable>;
      })}
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  starters: { flexGrow: 1, paddingVertical: 12, gap: 8 },
  label: { color: theme.colors.accentText, fontSize: 10, letterSpacing: 1.4, fontWeight: '600' },
  hint: { color: theme.colors.subtext, fontSize: 13, lineHeight: 18 },
  cards: { flexGrow: 1, maxHeight: 452, gap: 12, paddingTop: 6 },
  wide: { flexDirection: 'row', maxHeight: 288 },
  suggestion: { flexGrow: 1, flexBasis: 'auto', minHeight: 134, borderRadius: 24, overflow: 'hidden', borderWidth: 1,
    borderColor: theme.colors.stroke, padding: 16, gap: 6, backgroundColor: theme.colors.card },
  slim: { minHeight: 92, maxHeight: 124, justifyContent: 'center' },
  shortWhen: { fontSize: 17 },
  equal: { flexBasis: 0, minWidth: 0 },
  header: { flexGrow: 1, flexDirection: 'row', justifyContent: 'space-between' },
  badge: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.colors.bg0, justifyContent: 'center', alignItems: 'center' },
  titleRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  when: { flex: 1, color: theme.colors.text, fontSize: 21, fontWeight: '600', letterSpacing: -0.45 },
  detail: { color: theme.colors.text, fontSize: 14, lineHeight: 19 },
});
