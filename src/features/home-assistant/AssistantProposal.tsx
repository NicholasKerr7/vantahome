import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ConciergeResponse, ConciergeRoutine } from '../../../shared/home-concierge/contract';
import Pressable from '../../components/Pressable';
import { getRoutineTimeZone } from '../../services/sharedHomeWeatherSettings';
import { selectRoutines } from '../../store/routineModel';
import { useHomeStore } from '../../store/useHomeStore';
import { theme } from '../../theme/theme';
import { routineArtwork, sceneArtwork } from '../cinematic-artwork/artwork';
import CinematicCardArtwork from '../cinematic-artwork/CinematicCardArtwork';
import { useRoutineTimeZone } from '../routines/useRoutineTimeZone';
import type { AssistantDevice } from './assistantContext';
import { nextRoutineDates, sameTimeTarget, scheduleLabel } from './assistantSchedule';
import { assistantStyles as styles } from './assistantStyles';
import AssistantSceneChanges from './AssistantSceneChanges';

type Props = {
  response: ConciergeResponse;
  devices: readonly AssistantDevice[];
  compact: boolean;
  canReview: boolean;
  onReview: () => void;
  onPreview?: () => void;
};

/** A local dry run uses the executor's property zone without registering a trigger or invoking any action. */
function SchedulePreview({ routine }: { routine: ConciergeRoutine }) {
  const zone = useRoutineTimeZone();
  const overlap = useHomeStore(state => sameTimeTarget(routine, selectRoutines(state)));
  const dates = nextRoutineDates(routine, getRoutineTimeZone(), Date.now());
  return <View style={styles.schedule} testID="assistant-schedule">
    <Text style={styles.detail}>{zone}</Text>
    {dates.length > 0 && <Text style={styles.detail}>If enabled · {dates.join('  /  ')}</Text>}
    {overlap && <Text accessibilityRole="alert" style={styles.inlineActionText}>Another active routine targets the same device at this time. Review the schedule before enabling.</Text>}
  </View>;
}

/** Keep the two review paths distinct. Only a scene can preview changes in the renderer. */
export default function AssistantProposal({ response, devices, compact, canReview, onPreview, onReview }: Props) {
  const fahrenheit = useHomeStore(state => state.profile.tempUnit === 'F');
  const use24Hour = useHomeStore(state => state.profile.timeFormat === '24h');
  const { routine, scene } = response;
  const proposal = routine ?? scene;
  if (!proposal) return null;
  const count = proposal.actions.length;
  const firstDevice = devices.find(device => device.id === proposal.actions[0]?.deviceId);
  const artwork = routine ? routineArtwork({ name: routine.name, then: firstDevice?.name, schedule: true }) : sceneArtwork(proposal);
  return <>
    <View style={[styles.draft, compact && styles.draftCompact]}>
      <CinematicCardArtwork artwork={artwork} variant="scene-backdrop" />
      <View style={styles.draftCopy}>
        <Text style={styles.draftLabel}>{routine ? 'ROUTINE DRAFT' : 'SCENE DRAFT'}</Text>
        <Text style={styles.draftTitle}>{proposal.name}</Text>
        {routine && <View style={styles.snapshotHeading}>
          <Ionicons name="repeat-outline" size={17} color={theme.colors.text} />
          <Text style={styles.scheduleTime}>{scheduleLabel(routine, use24Hour)}</Text>
        </View>}
        <Text style={styles.draftSummary}>{count} device {count === 1 ? 'change' : 'changes'} · {routine ? 'Nothing scheduled' : 'Nothing has run'}</Text>
      </View>
    </View>
    {routine && <SchedulePreview routine={routine} />}
    <Text style={styles.detail}>{proposal.explanation}</Text>
    <AssistantSceneChanges scene={proposal} devices={devices} fahrenheit={fahrenheit} routine={Boolean(routine)} />
    {scene && onPreview && <Pressable accessibilityLabel="Preview suggested scene in 3D" disabled={!canReview}
      accessibilityState={{ disabled: !canReview }} onPress={onPreview} style={[styles.previewAction, !canReview && styles.disabled]}>
      <Ionicons name="cube-outline" size={19} color={theme.colors.text} /><Text style={styles.previewText}>Preview in 3D</Text>
    </Pressable>}
    <Pressable accessibilityLabel={routine ? 'Review suggested routine' : 'Review suggested scene'} disabled={!canReview}
      accessibilityState={{ disabled: !canReview }} onPress={onReview} style={[styles.review, !canReview && styles.disabled]}>
      <Text style={styles.reviewText}>{routine ? 'Review routine' : 'Review scene'}</Text>
      <Ionicons name="arrow-forward" size={18} color={theme.colors.bg0} />
    </Pressable>
    <Text style={styles.detail}>{!canReview ? 'The draft needs a fresh check. Start a new question.'
      : routine ? 'Edit and save paused on this device. Enable it separately in Routines. It runs only while VantaHome is open.'
      : 'Adjust and save in the scene editor. Running it is a separate action.'}</Text>
  </>;
}
