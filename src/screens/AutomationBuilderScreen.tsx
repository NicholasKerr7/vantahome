import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useShallow } from "zustand/react/shallow";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../app/AppNavigator";
import Pressable from "../components/Pressable";
import ThemedSwitch from '../components/ThemedSwitch';
import { DeepAction, DeepPager, DeepScreen, DeepTabs } from '../components/deep/DeepScreen';
import { theme } from "../theme/theme";
import { deviceRoutinePreset, routineIncludesDevice, type DeviceRoutinePreset } from '../features/routines/deviceRoutinePresets';
import { useRoutineMutation } from '../features/routines/useRoutineMutation';
import { selectRoutineDeviceBindings } from '../features/three-d-home/deviceRoutineBinding';
import type { RoutineTarget } from '../features/three-d-home/useDeviceRoutines';
import CinematicCardArtwork from '../features/cinematic-artwork/CinematicCardArtwork';
import { deviceArtwork, routineArtwork } from '../features/cinematic-artwork/artwork';
import { formatRoutineTime } from '../features/home-assistant/assistantSchedule';
import { useRoutineTimeZone } from '../features/routines/useRoutineTimeZone';
import { ROUTINE_EXECUTION } from "../features/routines/executionAvailability";
import {
  useHomeStore,
  type FlowAction,
  type FlowCondition,
  type FlowTrigger,
} from "../store/useHomeStore";
import type { RoutineDraft } from "../store/routines";
import { selectReviewableRoutines } from "../features/devices/definitionReviewAccess";
import { getRoutineDependencyHealth } from "../features/devices/deviceChangeImpact";
import { useCollectionDirectory, useLabeledDirectory } from "./components/useCollectionDirectory";
import {
  describeAction,
  describeCondition,
  describeTrigger,
  describeFlow,
} from "./components/collectionDescriptions";
import { RoutineSectionCard } from "./routines/RoutineSectionCard";
import { RoutineStepEditor } from "./routines/RoutineStepEditor";
import { useRoutineEditorGuard, type RoutineReviewScope } from "./routines/useRoutineEditorGuard";
import {
  supportsRoutinePower,
  type RoutineSection,
  type RoutineStep,
} from "./routines/routineEditorModel";

type Props = NativeStackScreenProps<RootStackParamList, "AutomationBuilder">;
type Editor = { section: RoutineSection; index?: number };
const SWITCH_COLORS = {
  false: theme.colors.stroke,
  true: theme.colors.accent2,
};
const EDITOR_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: 'sparkles-outline' },
  { id: 'trigger', label: 'When', icon: 'time-outline' },
  { id: 'condition', label: 'Only if', icon: 'options-outline' },
  { id: 'action', label: 'Do', icon: 'flash-outline' },
] as const;
type EditorSection = typeof EDITOR_SECTIONS[number]['id'];

/** One editor serves existing flows, legacy time rules and device schedule shortcuts. */
export default function AutomationBuilderScreen({ navigation, route }: Props) {
  return <RoutineEditor params={route.params ?? {}} onClose={() => navigation.goBack()} />;
}

type EditorProps = {
  params: RootStackParamList["AutomationBuilder"];
  target?: RoutineTarget;
  starter?: DeviceRoutinePreset;
  assistant?: RoutineReviewScope & { draft: RoutineDraft };
  onClose: () => void;
  onSaving?: (pending: boolean) => void;
  onSaved?: (notice: string) => void;
};

/** A device editor can compose steps with other permitted simulated devices, never hardware. */
function useRoutineDirectory(simulationOnly: boolean) {
  const directory = useCollectionDirectory();
  const bindings = useHomeStore(useShallow((state) =>
    simulationOnly && state.accountUserId ? Object.values(selectRoutineDeviceBindings(state)) : null));
  if (!bindings) return directory;
  const available = new Set(bindings);
  return {
    ...directory,
    devices: directory.devices.filter((device) => available.has(device.id)),
    scenes: directory.scenes.filter((scene) => scene.actions.every((step) => available.has(step.deviceId))),
  };
}

/** Keep the same editing, review and confirmation rules when opened inside device controls. */
export function RoutineEditor({ params, target, starter, assistant, onClose, onSaving, onSaved }: EditorProps) {
  const guard = useRoutineEditorGuard(assistant);
  const { pending, error, setError, submit } = useRoutineMutation(target, onSaving);
  const timeZoneLabel = useRoutineTimeZone();
  const notifications = useHomeStore((state) => state.preferences.notifications);
  const routines = useHomeStore(useShallow(selectReviewableRoutines));
  const dependencyDirectory = useHomeStore(useShallow((state) => ({
    devices: state.devices, rooms: state.rooms, scenes: state.scenes, household: state.household,
  })));
  const visible = useRoutineDirectory(Boolean(target || assistant));
  const directory = useLabeledDirectory(visible);
  const { routineId, flowId, deviceId, preset } = params;
  const existing = routines.find((routine) =>
    routineId
      ? routine.id === routineId
      : flowId
        ? routine.source.kind === "flow" && routine.source.id === flowId
        : false,
  );
  const [openingRevision] = useState(() => existing ? JSON.stringify(existing) : null);
  const device = visible.devices.find((entry) => entry.id === deviceId);
  const missing = Boolean((routineId || flowId) && !existing);
  const [initial] = useState(() => assistant?.draft ??
    (target && device && !existing ? deviceRoutinePreset(device, starter) : undefined));
  const [name, setName] = useState(
    existing?.name ?? initial?.name ?? (device ? `${device.name} schedule` : ""),
  );
  const [enabled, setEnabled] = useState(existing?.enabled ?? initial?.enabled ?? true);
  const [triggers, setTriggers] = useState<FlowTrigger[]>(
    existing?.triggers ?? initial?.triggers ??
      (preset === "time" ? [{ type: "time", hour: 7, minute: 0 }] : []),
  );
  const [conditions, setConditions] = useState<FlowCondition[]>(
    existing?.conditions ?? initial?.conditions ?? [],
  );
  const [actions, setActions] = useState<FlowAction[]>(
    existing?.actions ?? initial?.actions ??
      (device && supportsRoutinePower(device)
        ? [{ type: "toggle", deviceId: device.id, on: true }]
        : []),
  );
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedSection, setSelectedSection] = useState<EditorSection>('overview');
  const existingNeedsReview = Boolean(existing && getRoutineDependencyHealth(existing, dependencyDirectory).needsReview);
  const [openedForRepair] = useState(existingNeedsReview);
  const repairing = openedForRepair || existingNeedsReview;
  const savePaused = repairing || Boolean(assistant);
  const draftHealth = getRoutineDependencyHealth({ name, enabled, triggers, conditions, actions }, dependencyDirectory);
  const reviewIssues = [
    draftHealth.missingDeviceIds.length ? `${draftHealth.missingDeviceIds.length} unavailable ${draftHealth.missingDeviceIds.length === 1 ? 'device' : 'devices'}` : null,
    draftHealth.missingSceneIds.length ? `${draftHealth.missingSceneIds.length} unavailable ${draftHealth.missingSceneIds.length === 1 ? 'scene' : 'scenes'}` : null,
    draftHealth.invalidSceneIds.length ? `${draftHealth.invalidSceneIds.length} ${draftHealth.invalidSceneIds.length === 1 ? 'scene needs' : 'scenes need'} repair` : null,
    draftHealth.missingMemberIds.length ? `${draftHealth.missingMemberIds.length} unavailable ${draftHealth.missingMemberIds.length === 1 ? 'person' : 'people'}` : null,
    !draftHealth.hasTriggers ? 'A When step is needed' : null,
    !draftHealth.hasActions ? 'A Do step is needed' : null,
  ].filter(Boolean).join(' · ');
  const preview = describeFlow({ triggers, conditions, actions }, directory);
  const use24Hour = useHomeStore(state => state.profile.timeFormat === '24h');
  const previewTime = assistant && triggers.length === 1 && triggers[0].type === 'time'
    ? `At ${formatRoutineTime(triggers[0].hour, triggers[0].minute, use24Hour)}` : preview.when;
  const detached = target && !routineIncludesDevice({ name, enabled, triggers, conditions, actions }, target.deviceId, directory.scenes);
  const canSave = Boolean(
    !detached &&
    name.trim() &&
      !missing &&
      !draftHealth.needsReview &&
      !guard.unavailable,
  );
  const saveHint = detached
    ? `Keep ${device?.name ?? 'this device'} in When, Only if or Do to save here.`
    : !name.trim() || !draftHealth.hasTriggers || !draftHealth.hasActions
    ? "Add a name, at least one When step and one Do step."
    : "Review the unavailable targets in When, Only if and Do before saving.";

  /** Keep one complete routine chapter visible while preserving the unsaved draft across tabs. */
  function selectSection(section: EditorSection) {
    setSelectedSection(section);
  }

  /** Commit only the edited section; all other steps retain their exact saved values and order. */
  function saveStep(step: RoutineStep) {
    if (!editor) return;
    const { index, section } = editor;
    if (section === "trigger")
      setTriggers((items) =>
        index === undefined
          ? [...items, step as FlowTrigger]
          : items.map((item, position) =>
              position === index ? (step as FlowTrigger) : item,
            ),
      );
    if (section === "condition")
      setConditions((items) =>
        index === undefined
          ? [...items, step as FlowCondition]
          : items.map((item, position) =>
              position === index ? (step as FlowCondition) : item,
            ),
      );
    if (section === "action")
      setActions((items) =>
        index === undefined
          ? [...items, step as FlowAction]
          : items.map((item, position) =>
              position === index ? (step as FlowAction) : item,
            ),
      );
    setEditor(null);
    setError(null);
  }

  /** Never overwrite a pause or another edit with this editor's older enabled state or action list. */
  function revisionChanged(): boolean {
    if (!existing) return false;
    const current = selectReviewableRoutines(useHomeStore.getState()).find((routine) => routine.id === existing.id);
    if (JSON.stringify(current) === openingRevision) return false;
    setError('This routine changed while you were editing. Return to Routines and reopen it to review the latest setup.');
    return true;
  }

  /** Preserve the canonical identity of a legacy schedule when editing it into a richer routine. */
  function saveRoutine() {
    if (revisionChanged()) return;
    if (!canSave) {
      setError(saveHint);
      return;
    }
    const draft: RoutineDraft = {
      name: name.trim(),
      enabled: savePaused ? false : enabled,
      triggers,
      conditions,
      actions,
    };
    const validationError = guard.validate(existing?.id, draft);
    if (validationError) {
      setError(validationError);
      return;
    }
    void submit(existing ? { type: 'update', id: existing.id, draft } : { type: 'create', draft },
      () => onSaved ? onSaved(draft.enabled ? 'Saved on this device · Enabled' : 'Saved on this device · Paused') : onClose());
  }

  /** Require an explicit second action before deleting the complete saved routine. */
  function deleteRoutine() {
    if (!existing || revisionChanged()) return;
    const validationError = guard.validate(existing.id);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    void submit({ type: 'remove', id: existing.id },
      () => onSaved ? onSaved('Routine deleted from this device') : onClose());
  }

  /** Move an action earlier without changing the order of any other execution steps. */
  function moveActionUp(index: number) {
    setActions((previous) => {
      const next = [...previous];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  }

  const editedItem =
    editor?.index === undefined
      ? undefined
      : (editor.section === "trigger"
          ? triggers
          : editor.section === "condition"
            ? conditions
            : actions)[editor.index];
  return (
    <DeepScreen title={assistant ? 'Review' : existing || routineId || flowId ? 'Edit routine' : 'New routine'}
      eyebrow={assistant ? 'ASK · SIMULATION' : target ? 'SIMULATION / ROUTINES' : 'YOUR HOME / ROUTINES'}
      onBack={() => { if (!pending) onClose(); }}
      actions={<DeepAction
        label={pending ? 'Saving…' : savePaused ? "Save paused" : "Save"}
        accessibilityLabel={assistant ? "Save paused routine" : "Save routine"}
        primary disabled={pending || !canSave} onPress={saveRoutine}
      />}>
      <Text style={styles.timeZone} accessibilityLiveRegion="polite">{pending ? 'Saving on this device…' : timeZoneLabel}</Text>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <DeepTabs items={EDITOR_SECTIONS} selectedId={selectedSection} onSelect={selectSection} />
      <ScrollView
        key={selectedSection}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        overScrollMode="never"
      >
        {(missing && !pending) || guard.unavailable ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Routine unavailable</Text>
            <Text style={styles.helper}>
              {guard.unavailable ??
                "It may have been removed, or your household access has changed. Return to Routines to choose another."}
            </Text>
          </View>
        ) : (
          <>
            {(repairing || (existing && draftHealth.needsReview)) && <View style={styles.card} accessibilityLiveRegion="polite" testID="routine-review-notice">
              <Text style={styles.sectionTitle}>{draftHealth.needsReview ? 'Needs review' : 'Ready to save paused'}</Text>
              {reviewIssues ? <Text style={styles.helper}>{reviewIssues}</Text> : null}
              <Text style={styles.helper}>All saved steps are preserved. Replace or remove unavailable targets in When, Only if and Do. Repair referenced scenes first, or choose a different scene.</Text>
              <Text style={styles.helper}>After repair, this routine saves paused. Enable it from Routines when you are ready.</Text>
            </View>}
            {selectedSection === 'overview' && (assistant || (target && device)) && <View style={styles.preview}>
                <CinematicCardArtwork artwork={target && device ? deviceArtwork(device) : routineArtwork({ name, ...preview })} />
                <View style={styles.previewHeader}>
                  <Ionicons name="time-outline" color={theme.colors.accentText} size={20} />
                  <Text style={styles.previewName}>{assistant ? 'Suggested by Vanta' : device?.name}</Text>
                </View>
                <Text style={styles.sectionTitle}>{previewTime}</Text>
                {assistant && !conditions.length && triggers.length === 1 && triggers[0].type === 'time' &&
                  <Text style={styles.helper}>Every day</Text>}
                {preview.condition && <Text style={styles.helper}>
                  {assistant && conditions.length === 1 && conditions[0].type === 'day' ? 'On' : 'Only if'} {preview.condition}
                </Text>}
                {assistant ? actions.map((action, index) =>
                  <Text key={index} style={styles.helper}>{describeAction(action, directory)}</Text>
                ) : <Text style={styles.helper}>{preview.then}</Text>}
                {!notifications && actions.some((action) => action.type === 'notify') &&
                  <Text style={styles.helper}>Notifications are off in your preferences.</Text>}
            </View>}
            {selectedSection === 'overview' && <View style={styles.card}>
              {!target && !assistant && <Text style={styles.eyebrow}>BUILT AROUND YOUR DAY</Text>}
              <Text style={styles.label}>Routine name</Text>
              <TextInput
                accessibilityLabel="Routine name"
                value={name}
                onChangeText={setName}
                placeholder="Evening, effortlessly"
                placeholderTextColor={theme.colors.muted}
                maxLength={100}
                style={styles.input}
              />
              <View style={styles.enabledRow}>
                <View style={styles.flex}>
                  <Text style={styles.sectionTitle}>
                    {savePaused ? "Saves paused" : enabled ? "Enabled" : "Paused"}
                  </Text>
                  {assistant && <Text style={styles.helper}>Enable it separately in Routines when ready.</Text>}
                  <Text style={styles.helper}>{ROUTINE_EXECUTION.summary}</Text>
                  <Text style={styles.helper}>{ROUTINE_EXECUTION.storage}</Text>
                </View>
                {!assistant && <ThemedSwitch
                  accessibilityLabel="Routine enabled"
                  value={repairing ? false : enabled}
                  disabled={repairing || draftHealth.needsReview}
                  onValueChange={setEnabled}
                  trackColor={SWITCH_COLORS}
                  thumbColor={theme.colors.accent}
                />}
              </View>
              <View style={styles.summary}>
                <DeepAction label={`When · ${triggers.length} ${triggers.length === 1 ? 'event' : 'events'}`} icon="time-outline" onPress={() => selectSection('trigger')} />
                <DeepAction label={`Do · ${actions.length} ${actions.length === 1 ? 'action' : 'actions'}`} icon="flash-outline" onPress={() => selectSection('action')} />
              </View>
              <DeepAction label={conditions.length ? `${conditions.length} ${conditions.length === 1 ? 'condition' : 'conditions'}` : 'Add conditions'} accessibilityLabel="Add conditions" icon="options-outline" onPress={() => selectSection('condition')} />
            </View>}
            {selectedSection === 'trigger' && <RoutineSectionCard
              section="trigger"
              title="When"
              hint="Any of these events can start the routine."
              descriptions={triggers.map((item) =>
                describeTrigger(item, directory),
              )}
              onAdd={() => setEditor({ section: "trigger" })}
              onEdit={(index) => setEditor({ section: "trigger", index })}
              onRemove={(index) =>
                setTriggers((items) =>
                  items.filter((_, position) => position !== index),
                )
              }
            />}
            {selectedSection === 'condition' && (
              <RoutineSectionCard
                section="condition"
                title="Only if"
                hint="Every condition must be true. This is optional."
                descriptions={conditions.map((item) =>
                  describeCondition(item, directory),
                )}
                onAdd={() => setEditor({ section: "condition" })}
                onEdit={(index) => setEditor({ section: "condition", index })}
                onRemove={(index) =>
                  setConditions((items) =>
                    items.filter((_, position) => position !== index),
                  )
                }
              />
            )}
            {selectedSection === 'action' && <RoutineSectionCard
              section="action"
              title="Do"
              hint="Actions run in this order. Add a wait from More options."
              descriptions={actions.map((item) =>
                describeAction(item, directory),
              )}
              onAdd={() => setEditor({ section: "action" })}
              onEdit={(index) => setEditor({ section: "action", index })}
              onRemove={(index) =>
                setActions((items) =>
                  items.filter((_, position) => position !== index),
                )
              }
              onMoveUp={moveActionUp}
            />}
            {!pending && !canSave && selectedSection === 'overview' && (
              <Text style={styles.helper}>
                {saveHint}
              </Text>
            )}
            {existing && selectedSection === 'overview' && (
              <View style={styles.deleteArea}>
                {confirmDelete && (
                  <Text style={styles.helper}>
                    This removes the routine and all its steps.
                  </Text>
                )}
                <Pressable
                  accessibilityLabel={
                    confirmDelete ? "Confirm delete routine" : "Delete routine"
                  }
                  onPress={deleteRoutine}
                  style={styles.deleteButton}
                >
                  <Ionicons name="trash-outline" size={18} color="#FFC8BB" />
                  <Text style={styles.deleteText}>
                    {confirmDelete ? "Confirm delete" : "Delete routine"}
                  </Text>
                </Pressable>
                {confirmDelete && (
                  <Pressable
                    accessibilityLabel="Keep routine"
                    onPress={() => setConfirmDelete(false)}
                    style={styles.optionalButton}
                  >
                    <Text style={styles.optionalText}>Keep routine</Text>
                  </Pressable>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <DeepPager page={EDITOR_SECTIONS.findIndex((entry) => entry.id === selectedSection)} pageCount={EDITOR_SECTIONS.length}
        onChange={(page) => selectSection(EDITOR_SECTIONS[page].id)} label="routine sections" />
      {editor && !guard.unavailable && !missing && (
        <RoutineStepEditor
          key={`${editor.section}-${editor.index ?? "new"}`}
          section={editor.section}
          item={editedItem}
          deviceId={deviceId}
          directory={directory}
          onSave={saveStep}
          onClose={() => setEditor(null)}
        />
      )}
    </DeepScreen>
  );
}

const styles = StyleSheet.create({
  timeZone: { color: theme.colors.subtext, fontSize: 11, lineHeight: 16, paddingHorizontal: 18, paddingBottom: 6 },
  scroll: { flex: 1, minHeight: 0 },
  content: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    paddingBottom: 12,
    gap: 14,
  },
  card: {
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  preview: { gap: 6, minHeight: 122, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.stroke,
    overflow: 'hidden', justifyContent: 'center', backgroundColor: theme.colors.bg0 },
  previewHeader: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingBottom: 6 },
  previewName: { flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: '600' },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  eyebrow: {
    color: theme.colors.muted,
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 1.5,
  },
  label: { color: theme.colors.subtext, fontSize: 12 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    backgroundColor: theme.colors.card2,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.colors.text,
    fontSize: 17,
  },
  enabledRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex: { flex: 1 },
  sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: "500" },
  helper: {
    color: theme.colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  optionalButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  optionalText: {
    flexShrink: 1,
    color: theme.colors.accentText,
    fontSize: 12,
    lineHeight: 18,
  },
  error: { color: "#FFC8BB", fontSize: 12, lineHeight: 18 },
  deleteArea: { gap: 6 },
  deleteButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#663C3C",
  },
  deleteText: { color: "#FFC8BB", fontSize: 13, fontWeight: "600" },
});
