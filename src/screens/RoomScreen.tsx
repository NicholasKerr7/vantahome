import { AppFeedback as Alert } from "../services/appFeedback";
import React, { Suspense, useMemo, useRef, useState } from "react";
import { useShallow } from 'zustand/react/shallow';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import Pressable from "../components/Pressable";
import ScrollableCardPages from "../components/ScrollableCardPages";
import { collectionRows } from "./components/collectionPagination";
import { DeepAction, DeepPager, DeepScreen } from "../components/deep/DeepScreen";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import type { RootStackParamList } from "../app/AppNavigator";
import { openHomeFeature } from "../app/homeNavigation";
import RoomScenesRow from "../components/RoomScenesRow";
import DeviceCollectionCard, { DEVICE_COLLECTION_CARD_MIN_HEIGHT } from "../components/DeviceCollectionCard";
import DeviceBottomSheet from "../components/DeviceBottomSheet";
import { theme } from "../theme/theme";
import {
  selectVisibleDevices,
  selectVisibleRooms,
  useHomeStore,
  type Device,
  type HomeState,
  type Room,
} from "../store/useHomeStore";
import { useResponsive } from "../theme/layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { runtimePolicy } from "../config/runtimeMode";
import { captureSceneScope, executeSceneCommands, type SceneScope } from "../services/sceneExecution";
import { canManageRoutines } from "../store/routineAccess";
import { getDevice, ROOMS } from "../../packages/home-scene/src/data";
import { roomDevicePresentation } from "../features/rooms/roomDevicePresentation";
import { runNativeRoomQuickAction } from "../features/rooms/roomDeviceActions";
import { isModelHome } from "../features/three-d-home/modelHomeScope";
import { useSimulationControls } from "../features/three-d-home/useSimulationControls";
import { selectSimulationDeviceBindings } from "../features/three-d-home/simulationDeviceBindings";
import { sceneIsVisible } from "../features/scenes/sceneScope";
import { selectHomeNavigationAccess } from "../features/home-shell/homeNavigationAccess";
import { homeEditorScope } from "../features/home-shell/homeEditorScope";
import { canRegisterSimulationDevice } from "../services/simulationDeviceRegistration";
import { deviceArtwork } from "../features/cinematic-artwork/artwork";

// Load the placement renderer only when an administrator opens device setup.
const SimulationDeviceWizard = React.lazy(() => import("../features/devices/SimulationDeviceWizard"));

type Props = NativeStackScreenProps<RootStackParamList, "Room">;
type SheetSelection = { id: string; scope: string };

/** Model and registered devices must use their own inspector and removal flow. */
function usesModelInspector(device: Device, modelHome: boolean): boolean {
  return Boolean(device.simulationOnly || device.modelPlacement || device.modelDeviceId?.startsWith("placed-")
    || (modelHome && getDevice(device.id)?.kind === device.kind));
}

/** Resolve the room before mounting controls so stale links and revoked access cannot expose devices. */
export default function RoomScreen({ route, navigation }: Props) {
  const visibleRooms = useHomeStore(useShallow(selectVisibleRooms));
  const roomId = route.params?.roomId;
  const room = roomId && visibleRooms.find((candidate) => candidate.id === roomId);
  if (!room) {
    return (
      <DeepScreen title="Room unavailable" eyebrow="YOUR SPACES"
        onBack={() => navigation.canGoBack() ? navigation.goBack() : openHomeFeature(navigation.dispatch, "Home")}>
        <Text style={styles.emptySubtitle}>This room is no longer available with your current home access.</Text>
      </DeepScreen>
    );
  }
  return <RoomContents key={room.id} room={room} visibleRooms={visibleRooms} navigation={navigation} />;
}

/** Keep device selections, setup and undo state scoped to the currently accessible room. */
function RoomContents({ room, visibleRooms, navigation }: {
  room: Room;
  visibleRooms: readonly Room[];
  navigation: Props["navigation"];
}) {
  const roomId = room.id;
  const { width, gutter, isTablet, isLandscape, scale } = useResponsive(1200);
  const insets = useSafeAreaInsets();
  const safeBottom = Math.max(insets.bottom, 12);
  const frameWidth = Math.max(0, width - gutter * 2);
  const listGap = isTablet ? 16 : 12;
  const { fontScale } = useWindowDimensions();
  const columns = fontScale > 1.25 ? (isTablet ? 2 : 1) : isTablet ? (isLandscape ? 4 : 3) : 2;
  const [page, setPage] = useState(0);
  const [gridHeight, setGridHeight] = useState(440);
  const [gridWidth, setGridWidth] = useState(Math.max(0, width - 32));
  // Trade page capacity for readable text while keeping every card inside the available viewport.
  const rows = Math.max(1, Math.floor((gridHeight + listGap) / (DEVICE_COLLECTION_CARD_MIN_HEIGHT * Math.max(1, fontScale) + listGap)));
  const cardFrameStyle = useMemo(() => StyleSheet.create({
    frame: {
      flexGrow: 0,
      flexShrink: 0,
      width: Math.max(0, (gridWidth - (columns - 1) * listGap) / columns),
      height: Math.min(
        260 * Math.max(1, fontScale),
        Math.max(0, (gridHeight - (rows - 1) * listGap) / rows),
      ),
    },
  }).frame, [gridHeight, gridWidth, rows, columns, listGap, fontScale]);
  const pageSize = columns * rows;
  const gridSpacingStyle = isTablet ? styles.tabletGridSpacing : styles.phoneGridSpacing;
  const columnWrapperStyle = [styles.gridRow, gridSpacingStyle];
  const gridContentStyle = [styles.gridContent, gridSpacingStyle];
  const undoHeight = Math.round((isTablet ? 54 : 48) * scale);
  const undoRadius = 16;
  const undoBarStyle = useMemo(() => StyleSheet.create({
    frame: { width: frameWidth, height: undoHeight, borderRadius: undoRadius, bottom: safeBottom },
  }).frame, [frameWidth, undoHeight, undoRadius, safeBottom]);
  const modelHome = useHomeStore(isModelHome);
  const simulationBindings = useHomeStore(useShallow(selectSimulationDeviceBindings));
  const simulation = useSimulationControls(Object.keys(simulationBindings).length > 0);
  const modelRoom = modelHome ? ROOMS.find((candidate) => candidate.id === roomId) : undefined;
  const devicesAll = useHomeStore(useShallow(selectVisibleDevices));
  const scenesAll = useHomeStore((s) => s.scenes);
  const runScene = useHomeStore((s) => s.runScene);

  const commandScope = useHomeStore(useShallow((state) => ({
    userId: state.authenticatedUserId,
    homeId: state.activeHomeId,
    sessionEpoch: state.sessionEpoch,
  })));
  const setDevice = useHomeStore((s) => s.setDevice);
  const quickScheduleDevice = useHomeStore((s) => s.quickScheduleDevice);
  const canCreateRoutines = useHomeStore(canManageRoutines);
  const canAddDevices = useHomeStore(canRegisterSimulationDevice);
  const canDeleteDevice = useHomeStore((state) => selectHomeNavigationAccess(state).admin);

  /** Resolve native access at press time; model mutations retain their existing live scope guard. */
  async function handleDeviceQuickAction(device: Device) {
    try {
      await runNativeRoomQuickAction(device.id, () => {
        sheetRef.current?.dismiss();
        navigation.navigate("DeviceDetail", { deviceId: device.id });
      }, commandScope, simulation.client);
    } catch (error) {
      Alert.alert("Action not completed", error instanceof Error ? error.message : "Check home access and device status before trying again.");
    }
  }

  /** Read virtual devices from the same account-local snapshot as voice and 3D controls. */
  function devicePresentation(device: Device) {
    const modelId = simulationBindings[device.id];
    const modelState = simulation.ready && modelId && simulation.access?.deviceIds.includes(modelId)
      ? simulation.state.deviceStates[modelId] : undefined;
    return roomDevicePresentation(device, modelState, modelId);
  }

  // Derived data for this room.
  const devices = useMemo(() => devicesAll.filter((device) => device.roomId === roomId), [devicesAll, roomId]);
  const scenes = useMemo(() => {
    if (!canCreateRoutines) return [];
    return scenesAll.filter((scene) => scene.roomId === roomId && sceneIsVisible(scene, visibleRooms, devicesAll));
  }, [scenesAll, visibleRooms, devicesAll, roomId, canCreateRoutines]);
  const running = devices.filter((device) => devicePresentation(device).active).length;
  const pageCount = Math.max(1, Math.ceil(devices.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);

  // Keep readings live, but never carry an open sheet across a move or account change.
  const sheetRef = useRef<BottomSheetModal>(null);
  const sheetScope = useHomeStore(homeEditorScope);
  const [selection, setSelection] = useState<SheetSelection | null>(null);
  const activeSheet = useRef<SheetSelection | null>(null);
  const selected = selection?.scope === sheetScope
    ? devices.find((device) => device.id === selection.id && !usesModelInspector(device, modelHome))
    : undefined;
  const selectedId = selected?.id;

  // Present only after the scoped sheet mounts. Cancel queued presentation if it disappears.
  React.useEffect(() => {
    if (!selection) return;
    if (!selectedId) { setSelection(null); return; }
    activeSheet.current = selection;
    const frame = requestAnimationFrame(() => sheetRef.current?.present());
    return () => { cancelAnimationFrame(frame); activeSheet.current = null; };
  }, [selection, selectedId]);

  /** Recheck a retained native action while the sheet is animating out. */
  function isSheetCurrent(state: HomeState): boolean {
    return Boolean(selection && activeSheet.current === selection && homeEditorScope(state) === selection.scope
      && selectVisibleDevices(state).some((device) => device.id === selection.id && device.roomId === roomId
        && !usesModelInspector(device, isModelHome(state))));
  }

  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sceneRequestPending = useRef(false);
  const [undoScene, setUndoScene] = useState<{
    label: string;
    patches: Array<{ id: string; patch: Partial<Device> }>;
    scope: SceneScope;
  } | null>(null);

  const [showAddDevice, setShowAddDevice] = useState(false);
  React.useEffect(() => {
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, []);

  const handleRunScene = async (sceneId: string) => {
    if (sceneRequestPending.current) return;
    const current = useHomeStore.getState();
    const scene = current.scenes.find((s) => s.id === sceneId);
    if (!selectHomeNavigationAccess(current).scenes || !scene
      || !sceneIsVisible(scene, selectVisibleRooms(current), selectVisibleDevices(current))) return;
    const deviceMap = new Map(devicesAll.map((d) => [d.id, d]));
    const patches = scene.actions
      .map((action) => {
        const device = deviceMap.get(action.deviceId);
        if (!device) return null;
        if (action.type === "toggle") {
          return { id: device.id, patch: { isOn: device.isOn } };
        }
        const prev: Partial<Device> = {};
        Object.keys(action.patch).forEach((key) => {
          (prev as any)[key] = (device as any)[key];
        });
        return { id: device.id, patch: prev };
      })
      .filter(Boolean) as Array<{ id: string; patch: Partial<Device> }>;

    const scope = captureSceneScope();
    sceneRequestPending.current = true;
    try {
      await runScene(sceneId);
    } catch {
      if (scope.sessionEpoch === useHomeStore.getState().sessionEpoch) {
        Alert.alert("Scene not completed", "Unable to request every action. Check home access and device status before retrying.");
      }
      return;
    } finally {
      sceneRequestPending.current = false;
    }
    if (scope.sessionEpoch !== useHomeStore.getState().sessionEpoch) return;

    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndoScene({ label: scene.name, patches, scope });
    undoTimer.current = setTimeout(() => setUndoScene(null), 5000);
  };

  /** Keep each card action explicit while the surrounding collection owns horizontal gestures. */
  function renderDeviceCard(item: Device) {
    const definition = getDevice(item.id);
    const modelId = simulationBindings[item.id];
    const presentation = devicePresentation(item);
    return <View key={item.id} style={cardFrameStyle}>
      <DeviceCollectionCard {...presentation}
        artwork={deviceArtwork({ ...item, modelDeviceId: modelId ?? item.modelDeviceId })}
        disabled={Boolean(modelId) ? !simulation.ready || !simulation.access?.controllableDeviceIds.includes(modelId)
          : Boolean(item.simulationOnly || (modelHome && definition?.kind === item.kind))}
        onOpen={() => navigation.navigate("DeviceDetail", { deviceId: item.id })}
        onQuickAction={() => { void handleDeviceQuickAction(item); }}
        onLongPress={() => {
          if (modelId || usesModelInspector(item, modelHome)) {
            navigation.navigate("DeviceDetail", { deviceId: item.id });
            return;
          }
          setSelection({ id: item.id, scope: sheetScope });
        }} />
    </View>;
  }

  return (
    <>
      <DeepScreen
        title={room.name}
        eyebrow={modelRoom ? `${modelRoom.outdoor ? "OUTSIDE" : modelRoom.floor === "upper" ? "UPPER FLOOR" : "GROUND FLOOR"} · ${modelRoom.area}` : "ROOM CONTROLS"}
        subtitle={`${running} active · ${devices.length} devices`}
        onBack={() => navigation.goBack()}
        actions={canAddDevices ? <DeepAction label="Add" accessibilityLabel="Add a device" icon="add" onPress={() => setShowAddDevice(true)} /> : undefined}
      >
        <RoomScenesRow scenes={scenes} onRun={handleRunScene} horizontalInset={0} />
        <View
          testID="room-device-viewport"
          style={styles.gridViewport}
          onLayout={(event) => {
            const { height, width: measuredWidth } = event.nativeEvent.layout;
            setGridHeight(height);
            if (Number.isFinite(measuredWidth)) setGridWidth(measuredWidth);
          }}
        >
          <ScrollableCardPages page={currentPage} count={pageCount} onChange={setPage}
            resetKey={`${roomId}:${pageSize}:${devices.map((device) => device.id).join(',')}`}
            testID="room-device-cards" renderPage={(cardPage) => <View style={gridContentStyle}>
              {devices.length ? collectionRows(devices.slice(cardPage * pageSize, (cardPage + 1) * pageSize), columns).map((row) =>
                <View key={row[0].id} style={columnWrapperStyle}>{row.map(renderDeviceCard)}</View>) : <View style={styles.emptyCollection}>
                  <Ionicons name="cube-outline" size={28} color={theme.colors.accentText} />
                  <Text style={styles.emptyTitle}>No devices yet</Text>
                  <Text style={styles.emptySubtitle}>{canAddDevices ? "Add a device to start shaping this room." : "Devices appear here when added to this room."}</Text>
                </View>}
            </View>} />
        </View>
        <DeepPager page={currentPage} pageCount={pageCount} onChange={setPage} label="Devices" />
      </DeepScreen>

      {undoScene ? (
        <View style={[styles.undoBar, undoBarStyle]}>
          <Text style={styles.undoText}>{undoScene.label} {runtimePolicy.requireRealTransport ? "requested" : "applied"}</Text>
          <Pressable
            onPress={() => {
              const undo = undoScene;
              setUndoScene(null);
              if (!runtimePolicy.requireRealTransport) {
                undo.patches.forEach((p) => setDevice(p.id, p.patch));
                return;
              }
              const actions = undo.patches.flatMap(({ id, patch }) => {
                const known = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
                return Object.keys(known).length ? [{ type: "patch" as const, deviceId: id, patch: known }] : [];
              });
              void executeSceneCommands(actions, undo.scope).catch(() => {
                if (undo.scope.sessionEpoch === useHomeStore.getState().sessionEpoch) {
                  Alert.alert("Undo not completed", "Unable to request every previous setting. Check device status before retrying.");
                }
              });
            }}
          >
            <Text style={styles.undoAction}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {selected && <DeviceBottomSheet
        canCreateRoutines={canCreateRoutines}
        ref={sheetRef}
        device={selected}
        quickActionLabel={devicePresentation(selected).quickActionLabel}
        quickActionActive={devicePresentation(selected).active}
        onClose={() => sheetRef.current?.dismiss()}
        onDismiss={() => setSelection((current) => current === selection ? null : current)}
        onOpenDetails={() => {
          if (!isSheetCurrent(useHomeStore.getState())) return;
          sheetRef.current?.dismiss();
          navigation.navigate("DeviceDetail", { deviceId: selected.id });
        }}
        onGoToAutomations={() => {
          const current = useHomeStore.getState();
          if (!isSheetCurrent(current) || !canManageRoutines(current)) return;
          sheetRef.current?.dismiss();
          openHomeFeature(navigation.dispatch, "Automations", { deviceId: selected.id });
        }}
        onToggle={() => {
          if (isSheetCurrent(useHomeStore.getState())) void handleDeviceQuickAction(selected);
        }}
        onQuickSchedule={(time) => {
          try {
            const current = useHomeStore.getState();
            if (!isSheetCurrent(current) || !canManageRoutines(current)) throw new Error('Device routine unavailable');
            quickScheduleDevice(selected.id, time);
            const clock = `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
            Alert.alert('Daily routine saved', `Runs every day at ${clock} while VantaHome is open. Review or change it in Routines.`);
          } catch {
            Alert.alert('Routine not saved', 'Your home access or this device changed. Reopen the device and try again.');
          }
        }}
        onDelete={canDeleteDevice ? () => {
          const current = useHomeStore.getState();
          if (isSheetCurrent(current) && selectHomeNavigationAccess(current).admin) current.removeDevice(selected.id);
        } : undefined}
      />}

      {showAddDevice && <Suspense fallback={null}><SimulationDeviceWizard initialRoomId={roomId} onClose={() => setShowAddDevice(false)}
        onSaved={(deviceId) => { setShowAddDevice(false); navigation.navigate("DeviceDetail", { deviceId }); }} /></Suspense>}

    </>
  );
}

const styles = StyleSheet.create({
  emptyCollection: { alignItems: "center", padding: 30, gap: 10 },
  emptyTitle: { color: theme.colors.text, fontSize: 20, fontWeight: "500" },
  emptySubtitle: { color: theme.colors.subtext, fontSize: 13, lineHeight: 20, textAlign: "center" },
  phoneGridSpacing: { gap: 12 },
  tabletGridSpacing: { gap: 16 },
  gridViewport: { flex: 1, minHeight: 0, marginTop: 4, overflow: "hidden" },
  gridContent: { flex: 1, minHeight: 0, width: "100%" },
  gridRow: { width: "100%", flexDirection: "row", alignItems: "stretch" },
  undoBar: {
    position: "absolute",
    bottom: 22,
    height: 48,
    borderRadius: 16,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  undoText: { color: theme.colors.subtext, fontWeight: "600" },
  undoAction: { color: theme.colors.accentText, fontWeight: "600" },
});
