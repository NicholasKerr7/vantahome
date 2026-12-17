import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useShallow } from "zustand/react/shallow";
import type { RootStackParamList } from "../app/AppNavigator";
import { openHomeFeature } from "../app/homeNavigation";
import { useHomeStore } from "../store/useHomeStore";
import { canManageRoutines } from "../store/routines";
import { routineIncludesDevice } from "../features/routines/deviceRoutinePresets";
import { useRoutineMutation } from "../features/routines/useRoutineMutation";
import type { RoutineTarget } from "../features/three-d-home/useDeviceRoutines";
import { selectReviewableRoutines } from "../features/devices/definitionReviewAccess";
import { getRoutineDependencyHealth } from "../features/devices/deviceChangeImpact";
import { EmbeddedAutomations } from "./components/EmbeddedCollections";
import { useCollectionDirectory } from "./components/useCollectionDirectory";

type AutomationsScreenProps = {
  /** Device controls can open this same collection filtered to their relevant routines. */
  deviceId?: string;
  notice?: string;
};

/** Present schedules and advanced sequences as one bounded Routines collection and one creation path. */
export default function AutomationsScreen({ deviceId, notice }: AutomationsScreenProps = {}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return <RoutineCollection
    deviceId={deviceId}
    notice={notice}
    onClearFilter={deviceId ? () => openHomeFeature(navigation.dispatch, "Automations", {}) : undefined}
    onCreate={() => navigation.navigate("AutomationBuilder", deviceId ? { deviceId, preset: "time" } : {})}
    onOpen={(routineId) => navigation.navigate("AutomationBuilder", { routineId })}
  />;
}

type CollectionProps = AutomationsScreenProps & {
  target?: RoutineTarget;
  onClearFilter?: () => void;
  onCreate: () => void;
  onOpen: (routineId: string) => void;
  onSaving?: (pending: boolean) => void;
  renderSuggestions?: (compact: boolean) => React.ReactNode;
};

/** Share one permission-aware list between the main tab and the full-controls panel. */
export function RoutineCollection({ deviceId, target, onClearFilter, onCreate, onOpen, onSaving, renderSuggestions, notice }: CollectionProps) {
  const routines = useHomeStore(useShallow(selectReviewableRoutines));
  const reviewRoutineIds = useHomeStore(useShallow((state) =>
    selectReviewableRoutines(state).filter((routine) => getRoutineDependencyHealth(routine, state).needsReview)
      .map((routine) => routine.id),
  ));
  const canManage = useHomeStore(canManageRoutines);
  const { submit, pending, error } = useRoutineMutation(target, onSaving);
  const [status, setStatus] = useState(notice);
  const directory = useCollectionDirectory();
  const device = directory.devices.find((entry) => entry.id === deviceId);
  const filtered = deviceId
    ? routines.filter((routine) => routineIncludesDevice(routine, deviceId, directory.scenes))
    : routines;

  /** Only report a successful pause or resume when local storage acknowledges it. */
  function handleToggle(id: string) {
    const wasEnabled = filtered.find((item) => item.id === id)?.enabled;
    void submit({ type: 'toggle', id }, () =>
      setStatus(wasEnabled ? 'Paused · Saved on this device' : 'Enabled · Saved on this device'));
  }

  return (
    <View style={styles.content} testID="automations-screen-content">
      <EmbeddedAutomations
        routines={target ? [...filtered].reverse() : filtered}
        reviewRoutineIds={reviewRoutineIds}
        canManage={canManage && !pending}
        renderSuggestions={renderSuggestions}
        status={pending ? 'Saving…' : canManage ? status : undefined}
        error={error}
        deviceName={deviceId ? (device?.name ?? "This device") : undefined}
        onClearFilter={onClearFilter}
        onCreate={onCreate}
        onOpen={onOpen}
        onToggle={handleToggle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    minHeight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    paddingHorizontal: 16,
  },
});
