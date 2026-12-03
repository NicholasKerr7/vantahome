import { AppFeedback as Alert } from "../services/appFeedback";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Animated,
} from "react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import Pressable from "../components/Pressable";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import LabSlider from '../features/renderer-lab/LabSlider';
import { impactHaptic } from "../services/haptics";
import { theme } from "../theme/theme";
import BackgroundLines from "../components/BackgroundLines";
import ScreenFrame from "../components/ScreenFrame";
import ScreenSectionLayout from "../components/ScreenSectionLayout";
import SectionHeader from "../components/layout/SectionHeader";
import HeaderPill from "../components/HeaderPill";
import ModalCard from "../components/ModalCard";
import ModalActionRow from "../components/ModalActionRow";
import ModalField from "../components/ModalField";
import DeviceIcon from "../components/DeviceIcon";
import {
  AC_TEMP_MAX_C,
  AC_TEMP_MIN_C,
  selectVisibleDevices,
  selectVisibleRooms,
  useHomeStore,
  type Device,
  type Scene,
  type SceneAction,
} from "../store/useHomeStore";
import { useResponsive } from "../theme/layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmbeddedScenes } from "./components/EmbeddedCollections";
import { SceneScopePicker } from "../features/scenes/SceneScopePicker";
import { sceneChoiceKeyboard } from "../features/scenes/sceneChoiceKeyboard";
import { homeEditorScope } from "../features/home-shell/homeEditorScope";
import { sceneValuesEqual } from "../features/scenes/sceneEdits";
import { isWholeHomeScene, sceneIsVisible, sceneScopeLabel, sceneSelectableDevices, sceneSelectionInScope, type SceneEditorScope } from "../features/scenes/sceneScope";
import CinematicCardArtwork from "../features/cinematic-artwork/CinematicCardArtwork";
import { deviceArtwork } from "../features/cinematic-artwork/artwork";
import { availableStarterScenes, type StarterScene } from '../features/scenes/starterScenes';
import { StarterSceneLibrary } from '../features/scenes/StarterSceneLibrary';
import { SceneDeleteConfirmation } from '../features/scenes/SceneDeleteConfirmation';
import { canManageScenes } from '../features/scenes/sceneManagement';
import { buildVirtualSceneAction, normalizeSceneOverride } from '../features/scenes/virtualSceneAction';
import { isModelHome } from '../features/three-d-home/modelHomeScope';
import { sceneOutcome, sceneSafetyEffects } from '../features/scenes/sceneOutcome';
import { consumeAssistantDraft } from '../features/home-assistant/assistantDraftHandoff';
import { buildAssistantSceneAction } from '../features/home-assistant/assistantSceneAction';
import { SceneEndReview } from '../features/scenes/SceneEndReviewDialog';
import { useSceneEndReview } from '../features/scenes/useSceneEndReview';

import { selectReviewableScenes, canReviewSceneDefinition } from '../features/devices/definitionReviewAccess';
import { getSceneDependencyHealth } from '../features/devices/deviceChangeImpact';

export type ScenesScreenProps = {
  /** The root feature wrapper provides the title, safe areas and back navigation. */
  embedded?: boolean;
  /** Opaque, one-use review token; generated content stays out of navigation history. */
  assistantDraftToken?: string;
  /** Dashboard requests contain only a scene ID; the review revalidates the newest run. */
  sceneEndId?: string;
  onSceneEndHandled?: () => void;
};

type SceneEditorActions = { selectedDeviceIds: string[]; overrides: Record<string, Partial<Device>> };
type SceneEditorSession = { scope: string; invalidated: boolean; actions?: SceneEditorActions; explicitSettings: boolean; source?: Scene; health?: string };

/** Keep scene controls reusable in the original tab or the 3D home's feature wrapper. */
export default function ScenesScreen({ embedded = false, assistantDraftToken, sceneEndId, onSceneEndHandled }: ScenesScreenProps = {}) {
  const { width, height, contentWidth, gutter, topPad, isTablet, isLandscape, scale } =
    useResponsive(920);
  const minSize = Math.min(width, contentWidth);
  const isCompactPhone = !isTablet && minSize < 360;
  const isWide = isTablet && isLandscape;
  const isPortrait = !isLandscape;
  const titleSize = Math.round(
    (isTablet ? 32 : isCompactPhone ? 24 : 26) * scale,
  );
  const subtitleSize = Math.round(
    (isTablet ? 15 : isCompactPhone ? 11 : 12) * scale,
  );
  const pillHeight = Math.round(
    (isTablet ? 36 : isCompactPhone ? 28 : 30) * scale,
  );
  const pillText = Math.round(
    (isTablet ? 13 : isCompactPhone ? 10 : 11) * scale,
  );
  const sectionTitleSize = Math.round(
    (isTablet ? 18 : isCompactPhone ? 14 : 15) * scale,
  );
  const sectionSubSize = Math.round(
    (isTablet ? 13 : isCompactPhone ? 11 : 12) * scale,
  );
  const cardPad = Math.round((isTablet ? 18 : isCompactPhone ? 12 : 14) * scale);
  const cardRadius = Math.round(
    (isTablet ? 24 : isCompactPhone ? 18 : 20) * scale,
  );
  const framePad = Math.round((isTablet ? 14 : isCompactPhone ? 8 : 10) * scale);
  const frameRadius = Math.round(
    (isTablet ? 30 : isCompactPhone ? 22 : 26) * scale,
  );
  const outerGutter = isWide
    ? Math.round(gutter * 0.6)
    : isTablet
      ? gutter
      : gutter;
  const innerGutter = isWide
    ? Math.round(gutter * 0.75)
    : isTablet
      ? gutter
      : Math.round(gutter * 0.6);
  const gridGap = Math.round(
    (isTablet ? 18 : isCompactPhone ? 10 : 12) * scale,
  );
  const dividerPad = Math.round(
    (isTablet ? 16 : isCompactPhone ? 10 : 12) * scale,
  );
  const scrollTopPad = 0;
  const scrollBottomPad = Math.round(gridGap * 1.2);
  const panelPad = Math.round((isTablet ? 18 : isCompactPhone ? 12 : 14) * scale);
  const panelRadius = Math.round(
    (isTablet ? 26 : isCompactPhone ? 18 : 22) * scale,
  );
  const minSectionWidth = Math.round(
    (isTablet ? 320 : isCompactPhone ? 240 : 260) * scale,
  );
  const modalPad = Math.round((isTablet ? 20 : isCompactPhone ? 14 : 16) * scale);
  const modalRadius = Math.round(
    (isTablet ? 26 : isCompactPhone ? 20 : 22) * scale,
  );
  const modalTitleSize = Math.round(
    (isTablet ? 28 : isCompactPhone ? 23 : 26) * scale,
  );
  const modalSubSize = Math.round(
    (isTablet ? 14 : isCompactPhone ? 11 : 12) * scale,
  );
  const modalLabelSize = Math.round(
    (isTablet ? 13 : isCompactPhone ? 11 : 12) * scale,
  );
  const modalInputHeight = Math.round(
    (isTablet ? 52 : 48) * scale,
  );
  const modalBtnHeight = Math.round(
    (isTablet ? 48 : 46) * scale,
  );
  const roomPillHeight = Math.round(
    (isTablet ? 36 : isCompactPhone ? 30 : 32) * scale,
  );
  const deviceChipHeight = Math.round(
    (isTablet ? 52 : 48) * scale,
  );
  const insets = useSafeAreaInsets();
  // Explicit pixel bounds let only editor copy scroll, keeping its actions inside the safe viewport.
  const modalSizing = useMemo(() => StyleSheet.create({ card: { maxHeight: Math.max(180, height - insets.top - insets.bottom - 36) } }), [height, insets.top, insets.bottom]);
  const tabInset = isTablet ? (isLandscape ? 28 : 24) : gutter;
  const tabBarInset = insets.bottom > 0 ? insets.bottom + 8 : tabInset;
  const tabBarHeight = Math.round(
    (isTablet ? (isLandscape ? 74 : 72) : isCompactPhone ? 62 : 66) * scale,
  );
  const tabBarGap = Math.round((isTablet ? 12 : 8) * scale);
  const tabBarPad = tabBarInset + tabBarHeight + tabBarGap;
  const rooms = useHomeStore(useShallow(selectVisibleRooms));
  const scenes = useHomeStore(useShallow(selectReviewableScenes));
  const reviewSceneIds = useHomeStore(useShallow((state) => selectReviewableScenes(state).filter((scene) => getSceneDependencyHealth(scene, state).needsReview).map((scene) => scene.id)));
  const devices = useHomeStore(useShallow(selectVisibleDevices));
  const runScene = useHomeStore((s) => s.runScene);
  const sceneRequestPending = useRef(false);
  const requestScene = async (sceneId: string) => {
    if (sceneRequestPending.current) return;
    sceneRequestPending.current = true;
    const epoch = useHomeStore.getState().sessionEpoch;
    try {
      await runScene(sceneId);
    } catch {
      if (useHomeStore.getState().sessionEpoch === epoch) {
        Alert.alert("Scene not completed", "Unable to request every action. Check home access and device status before retrying.");
      }
    } finally {
      sceneRequestPending.current = false;
    }
  };
  const endReview = useSceneEndReview();
  const handledSceneEnd = useRef<string | null>(null);

  // Consume dashboard navigation once; retaining this screen must not reopen an old review.
  useEffect(() => {
    if (!sceneEndId) { handledSceneEnd.current = null; return; }
    if (handledSceneEnd.current === sceneEndId) return;
    handledSceneEnd.current = sceneEndId;
    endReview.open(sceneEndId);
    onSceneEndHandled?.();
  }, [sceneEndId, onSceneEndHandled, endReview.open]);
  const activeSceneId = useHomeStore((s) => s.activeSceneId);
  const lastUsedScene = scenes.find((scene) => scene.id === activeSceneId);
  const addScene = useHomeStore((s) => s.addScene);
  const updateScene = useHomeStore((s) => s.updateScene);
  const removeScene = useHomeStore((s) => s.removeScene);
  const canManage = useHomeStore(canManageScenes);
  const [showPresets, setShowPresets] = useState(false);
  const [deleteReview, setDeleteReview] = useState<{ scene: Scene; scope: string } | null>(null);
  const activeDeleteReview = useRef<typeof deleteReview>(null);
  const [sceneError, setSceneError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [sceneName, setSceneName] = useState("");
  const [sceneScope, setSceneScope] = useState<SceneEditorScope>('home');
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [selectedDeviceIds, setSelectedDeviceIds] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Partial<Device>>>(
    {},
  );
  const [detailSceneId, setDetailSceneId] = useState<string | null>(null);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editorSession, setEditorSession] = useState<SceneEditorSession | null>(null);
  const activeEditorSession = useRef<SceneEditorSession | null>(null);

  /** Clear draft content and retire its token so a retained Save callback cannot affect a later editor. */
  const closeEditor = useCallback(() => {
    if (activeEditorSession.current) activeEditorSession.current.invalidated = true;
    activeEditorSession.current = null;
    setEditorSession(null);
    setShowCreate(false);
    setEditingSceneId(null);
    setSceneName('');
    setSelectedDeviceIds([]);
    setOverrides({});
  }, []);

  /** Capture each modal opening independently; the surrounding screen can remain mounted across homes. */
  const beginEditor = (actions?: SceneEditorActions, explicitSettings = false, source?: Scene) => {
    const current = useHomeStore.getState();
    const session = { scope: homeEditorScope(current), invalidated: false, actions, explicitSettings, source, health: source ? JSON.stringify(getSceneDependencyHealth(source, current)) : undefined };
    activeEditorSession.current = session;
    setEditorSession(session);
  };

  useEffect(() => useHomeStore.subscribe((state) => {
    const session = activeEditorSession.current;
    if (session && homeEditorScope(state) !== session.scope) closeEditor();
  }), [closeEditor]);

  const deviceMap = useMemo(
    () => new Map(devices.map((d) => [d.id, d])),
    [devices],
  );
  const roomDevices = useMemo(
    () => sceneSelectableDevices(devices, sceneScope, roomId),
    [devices, sceneScope, roomId],
  );
  const detailScene = useMemo(
    () => scenes.find((scene) => scene.id === detailSceneId) ?? null,
    [detailSceneId, scenes],
  );
  const modelHome = useHomeStore(isModelHome);
  const detailNeedsReview = Boolean(detailScene && reviewSceneIds.includes(detailScene.id));
  const editorHealth = editorSession?.source ? getSceneDependencyHealth(editorSession.source, { devices, rooms }) : null;
  const detailOutcome = detailScene ? sceneOutcome(detailScene, devices, modelHome) : null;
  const detailActionLabels = useMemo(() => {
    if (!detailScene) return [];
    return detailScene.actions.map((action) => formatAction(action, deviceMap));
  }, [detailScene, deviceMap]);
  const detailDevices = useMemo(() => {
    if (!detailScene) return [];
    const ids = Array.from(
      new Set(detailScene.actions.map((action) => action.deviceId)),
    );
    return ids.map((id) => deviceMap.get(id)).filter(Boolean) as Device[];
  }, [detailScene, deviceMap]);
  const sections = useMemo(
    () => [
      { room: { id: 'whole-home-scenes', name: 'Whole home' }, scenes: scenes.filter(isWholeHomeScene) },
      { room: { id: 'unavailable-room-scenes', name: 'Needs review' }, scenes: scenes.filter((scene) => !isWholeHomeScene(scene) && !rooms.some((room) => room.id === scene.roomId)) },
      ...rooms.map((room) => ({
        room,
        scenes: scenes.filter((scene) => !isWholeHomeScene(scene) && scene.roomId === room.id),
      })),
    ],
    [rooms, scenes],
  );
  const frameEnabled = !embedded && (isPortrait || isWide);
  const frameWidth = isTablet
    ? undefined
    : Math.max(0, contentWidth - outerGutter * 2);
  const frameInnerWidth = Math.max(
    0,
    (frameWidth ?? contentWidth) - (frameEnabled ? framePad * 2 : 0),
  );
  const columnCount = useMemo(() => {
    if (!isWide) return 1;
    const availableWidth = width - outerGutter * 2 - innerGutter * 2;
    const maxColumns = Math.floor(
      (availableWidth + gridGap) / (minSectionWidth + gridGap),
    );
    return Math.max(1, Math.min(3, maxColumns));
  }, [
    gridGap,
    innerGutter,
    isWide,
    minSectionWidth,
    outerGutter,
    width,
  ]);
  const sceneColumns = useMemo(() => {
    const columns = Array.from(
      { length: columnCount },
      () => [] as typeof sections,
    );
    sections.forEach((section, index) => {
      columns[index % columnCount].push(section);
    });
    return columns;
  }, [columnCount, sections]);

  useEffect(() => {
    if (sceneScope === 'home' && !roomId) return;
    if (!rooms.length) {
      setRoomId("");
      return;
    }
    if (!roomId || !rooms.find((r) => r.id === roomId)) {
      setRoomId(sceneScope === 'home' ? '' : rooms[0].id);
      if (sceneScope === 'room') {
        setSelectedDeviceIds([]);
        setOverrides({});
      }
    }
  }, [rooms, roomId, sceneScope]);

  // Revoke editor access as soon as membership or device visibility changes.
  useEffect(() => {
    if (editingSceneId && !scenes.some((scene) => scene.id === editingSceneId)) {
      closeEditor();
    }
  }, [editingSceneId, scenes, closeEditor]);

  const permittedSelection = sceneSelectionInScope(selectedDeviceIds, devices, sceneScope, roomId);
  const canCreate = Boolean((sceneScope === 'home' || roomId) && permittedSelection.length > 0);
  const contentStyle: StyleProp<ViewStyle> = [
    styles.content,
    {
      paddingHorizontal: outerGutter,
      paddingTop: topPad,
      paddingBottom: tabBarPad,
    },
    embedded && styles.embeddedContent,
  ];
  const headerWrapStyle: StyleProp<ViewStyle> = {
    paddingHorizontal: innerGutter,
  };
  const headerStyle: StyleProp<ViewStyle> = [
    styles.header,
    !isTablet && styles.headerPhone,
    isCompactPhone && styles.headerCompact,
    embedded && styles.embeddedHeader,
  ];
  const headerActionsStyle: StyleProp<ViewStyle> = [
    styles.headerActions,
    !isTablet && styles.headerActionsPhone,
    isCompactPhone && styles.headerActionsCompact,
  ];
  const headerTitleStyle: StyleProp<TextStyle> = [
    styles.h1,
    { fontSize: titleSize },
  ];
  const headerSubtitleStyle: StyleProp<TextStyle> = [
    styles.p,
    { fontSize: subtitleSize },
  ];
  const countPillStyle: StyleProp<ViewStyle> = [
    styles.countPill,
    { height: pillHeight, borderRadius: Math.round(pillHeight / 2) },
    !isTablet && styles.headerActionPillPhone,
    isCompactPhone && { paddingHorizontal: 10 },
  ];
  const countTextStyle: StyleProp<TextStyle> = [
    styles.countText,
    { fontSize: pillText },
  ];
  const clearPillStyle: StyleProp<ViewStyle> = [
    styles.clearPill,
    { height: pillHeight, borderRadius: Math.round(pillHeight / 2) },
    !isTablet && styles.headerActionPillPhoneFull,
    isCompactPhone && { paddingHorizontal: 10 },
    embedded && styles.embeddedAction,
  ];
  const clearTextStyle: StyleProp<TextStyle> = [
    styles.clearText,
    { fontSize: pillText },
  ];
  const addPillStyle: StyleProp<ViewStyle> = [
    styles.addPill,
    { height: pillHeight, borderRadius: Math.round(pillHeight / 2) },
    !isTablet && styles.headerActionPillPhone,
    isCompactPhone && { paddingHorizontal: 10 },
    embedded && styles.embeddedAction,
  ];
  const addTextStyle: StyleProp<TextStyle> = [
    styles.addText,
    { fontSize: pillText },
  ];
  const headerDividerWrapStyle: StyleProp<ViewStyle> = {
    paddingVertical: dividerPad,
  };
  const sectionsScrollContentStyle: StyleProp<ViewStyle> = {
    paddingTop: scrollTopPad,
    paddingBottom: scrollBottomPad,
    paddingHorizontal: innerGutter,
  };
  const sectionsGridLandscapeStyle: StyleProp<ViewStyle> = [
    styles.sectionsGrid,
    styles.sectionsGridLandscape,
    { gap: gridGap },
  ];
  const sectionsColumnStyle: StyleProp<ViewStyle> = [
    styles.sectionsColumn,
    { gap: gridGap },
  ];
  const sectionStyle: StyleProp<ViewStyle> = [
    styles.section,
    { marginTop: isWide ? 0 : gridGap, width: "100%" },
  ];
  const roomPanelStyle: StyleProp<ViewStyle> = [
    styles.roomPanel,
    { padding: panelPad, borderRadius: panelRadius },
  ];
  const sectionTitleStyle: StyleProp<TextStyle> = [
    styles.sectionTitle,
    { fontSize: sectionTitleSize },
  ];
  const sectionSubStyle: StyleProp<TextStyle> = [
    styles.sectionSub,
    { fontSize: sectionSubSize },
  ];
  const emptyCardStyle: StyleProp<ViewStyle> = [
    styles.emptyCard,
    { padding: cardPad, borderRadius: cardRadius },
  ];
  const modalCardStyle: StyleProp<ViewStyle> = [
    styles.modalCard,
    modalSizing.card,
    {
      borderRadius: modalRadius,
      maxWidth: isTablet ? 640 : undefined,
      width: isTablet ? Math.min(contentWidth - gutter * 2, 640) : undefined,
      alignSelf: isTablet ? "center" : "stretch",
    },
  ];
  const modalContentStyle: StyleProp<ViewStyle> = [
    styles.modalContent,
    { padding: modalPad },
  ];
  const modalTitleStyle: StyleProp<TextStyle> = [
    styles.modalTitle,
    { fontSize: modalTitleSize },
  ];
  const modalSubStyle: StyleProp<TextStyle> = [
    styles.modalSub,
    { fontSize: modalSubSize },
  ];
  const modalLabelStyle: StyleProp<TextStyle> = [
    styles.modalLabel,
    { fontSize: modalLabelSize },
  ];
  const modalHintStyle: StyleProp<TextStyle> = [
    styles.modalHint,
    { fontSize: modalSubSize },
  ];
  const modalInputStyle: StyleProp<ViewStyle> = [
    styles.modalInput,
    {
      height: modalInputHeight,
      borderRadius: Math.round(modalInputHeight * 0.28),
    },
  ];
  const modalGhostStyle: StyleProp<ViewStyle> = [
    styles.modalGhost,
    {
      height: modalBtnHeight,
      borderRadius: Math.round(modalBtnHeight * 0.28),
    },
  ];
  const modalGhostTextStyle: StyleProp<TextStyle> = [
    styles.modalGhostText,
    { fontSize: modalLabelSize },
  ];
  const modalPrimaryBaseStyle: StyleProp<ViewStyle> = [
    styles.modalPrimary,
    {
      height: modalBtnHeight,
      borderRadius: Math.round(modalBtnHeight * 0.28),
    },
  ];
  const modalPrimaryStyle: StyleProp<ViewStyle> = [
    modalPrimaryBaseStyle,
    !canCreate && styles.modalPrimaryDisabled,
  ];
  const modalPrimaryTextStyle: StyleProp<TextStyle> = [
    styles.modalPrimaryText,
    { fontSize: modalLabelSize },
  ];
  const deviceChipStyle = (active?: boolean): StyleProp<ViewStyle> => [
    styles.deviceChip,
    {
      height: deviceChipHeight,
      borderRadius: Math.round(deviceChipHeight * 0.4),
    },
    active && styles.deviceChipActive,
  ];
  const deviceIconStyle = (active?: boolean): StyleProp<ViewStyle> => [
    styles.deviceIcon,
    active && styles.deviceIconActive,
  ];
  const deviceTextStyle = (active?: boolean): StyleProp<TextStyle> => [
    styles.deviceText,
    { fontSize: modalLabelSize },
    active && styles.deviceTextActive,
  ];
  const detailStatusPillStyle = (active: boolean): StyleProp<ViewStyle> => [
    styles.detailStatusPill,
    {
      height: roomPillHeight,
      borderRadius: Math.round(roomPillHeight / 2),
    },
    active && styles.detailStatusPillActive,
  ];
  const detailStatusTextStyle: StyleProp<TextStyle> = [
    styles.detailStatusText,
    { fontSize: modalLabelSize },
  ];
  const detailActionTextStyle: StyleProp<TextStyle> = [
    styles.detailActionText,
    { fontSize: modalLabelSize },
  ];

  const openCreate = () => {
    setSceneError(null);
    beginEditor();
    setShowCreate(true);
    setEditingSceneId(null);
    setSceneName("");
    setSceneScope('home');
    setRoomId('');
    setSelectedDeviceIds([]);
    setOverrides({});
  };

  const handleCreate = () => {
    // Validate the captured opening again at the mutation boundary, including away-and-back changes.
    if (!editorSession || editorSession.invalidated || activeEditorSession.current !== editorSession || homeEditorScope(useHomeStore.getState()) !== editorSession.scope) return;
    if (sceneScope === 'room' && !roomId) return;
    const current = useHomeStore.getState();
    if (editorSession.source && (current.scenes.find((scene) => scene.id === editingSceneId) !== editorSession.source
      || JSON.stringify(getSceneDependencyHealth(editorSession.source, current)) !== editorSession.health)) {
      setSceneError('This scene or its devices changed. Close and reopen the editor to review the latest setup.');
      return;
    }
    const room = rooms.find((r) => r.id === roomId);
    const name = sceneName.trim() || `${sceneScope === 'home' ? 'Whole home' : room?.name ?? 'Room'} Scene`;
    try {
      const actions = permittedSelection.flatMap((id) => {
        const device = deviceMap.get(id);
        if (!device) return [];
        const override = overrides[id];
        // Retain every unchanged command exactly, including relative toggles and multiple actions per device.
        const original = editorSession.source?.actions.filter((action) => action.deviceId === id);
        if (original?.length && sceneValuesEqual(editorSession.actions?.overrides[id], override)) return original;
        // Imported suggestions retain only proposed or explicitly edited fields. Newly selected devices use the normal editor.
        return [editorSession.explicitSettings && override && Object.keys(override).length
          ? buildAssistantSceneAction(device, override) : buildSceneAction(device, override)];
      });
      if (!actions.length) return;

      if (editingSceneId) {
        // An unchanged draft retains its saved commands instead of inheriting live device values.
        const actionsChanged = Boolean(editorHealth?.needsReview) || !sceneValuesEqual(editorSession.actions, { selectedDeviceIds: permittedSelection, overrides });
        updateScene(editingSceneId, { roomId: sceneScope === 'home' ? '' : roomId, scope: sceneScope, name, ...(actionsChanged ? { actions } : {}) });
      } else {
        addScene({ roomId: sceneScope === 'home' ? '' : roomId, scope: sceneScope, name, actions });
      }
      closeEditor();
    } catch (error) {
      setSceneError(error instanceof Error ? error.message : 'Unable to save this scene. Please try again.');
    }
  };

  const openEdit = (scene: Scene, explicitSettings = false) => {
    setSceneError(null);
    if (!sceneIsVisible(scene, rooms, devices) && !canReviewSceneDefinition(useHomeStore.getState(), scene)) return;
    setEditingSceneId(scene.id);
    setShowCreate(true);
    setSceneName(scene.name);
    setSceneScope(isWholeHomeScene(scene) ? 'home' : 'room');
    setRoomId(isWholeHomeScene(scene) ? '' : scene.roomId);
    const selectableIds = new Set(sceneSelectableDevices(devices, 'home', '').map((device) => device.id));
    const deviceIds = Array.from(
      new Set(scene.actions.map((action) => action.deviceId)),
    ).filter((id) => selectableIds.has(id));
    setSelectedDeviceIds(deviceIds);
    const nextOverrides: Record<string, Partial<Device>> = {};
    scene.actions.forEach((action) => {
      if (action.type === "toggle") {
        nextOverrides[action.deviceId] = { isOn: action.on ?? true };
        return;
      }
      nextOverrides[action.deviceId] = { ...action.patch };
    });
    setOverrides(nextOverrides);
    beginEditor({ selectedDeviceIds: deviceIds, overrides: nextOverrides }, explicitSettings, useHomeStore.getState().scenes.find((entry) => entry.id === scene.id));
  };

  /** Presets enter the ordinary editor as drafts; choosing one never runs or overwrites a scene. */
  const choosePreset = (preset: StarterScene) => {
    const current = availableStarterScenes(useHomeStore.getState()).find((entry) => entry.id === preset.id);
    if (!current?.available) return;
    setShowPresets(false);
    openEdit({ ...current.draft, id: 'unsaved-preset' });
    setEditingSceneId(null);
  };

  const reviewedAssistantToken = useRef<string | null>(null);
  useEffect(() => {
    if (!assistantDraftToken || reviewedAssistantToken.current === assistantDraftToken) return;
    reviewedAssistantToken.current = assistantDraftToken;
    const draft = consumeAssistantDraft(assistantDraftToken);
    if (!draft) { setSceneError('This suggestion expired or your home access changed. Ask for a fresh scene.'); return; }
    // Enter the established editable review. Nothing is saved or run by accepting the handoff.
    openEdit({ ...draft, id: 'unsaved-assistant-draft' }, true);
    setEditingSceneId(null);
  }, [assistantDraftToken]);

  /** Retire the confirmation token immediately so a retained callback cannot delete after switching homes. */
  const closeDelete = useCallback(() => { activeDeleteReview.current = null; setDeleteReview(null); }, []);

  /** Capture one scene revision and scope before showing the destructive action. */
  const beginDelete = () => {
    if (!detailScene || !canManageScenes(useHomeStore.getState())) return;
    const review = { scene: detailScene, scope: homeEditorScope(useHomeStore.getState()) };
    activeDeleteReview.current = review;
    setSceneError(null);
    setDeleteReview(review);
    setDetailSceneId(null);
  };

  /** A confirmation belongs to one exact scene and household opening, never a later account. */
  const confirmDelete = () => {
    if (!deleteReview || activeDeleteReview.current !== deleteReview) return;
    const current = useHomeStore.getState();
    if (homeEditorScope(current) !== deleteReview.scope || current.scenes.find((scene) => scene.id === deleteReview.scene.id) !== deleteReview.scene) {
      closeDelete();
      return;
    }
    try { removeScene(deleteReview.scene.id); closeDelete(); }
    catch (error) { setSceneError(error instanceof Error ? error.message : 'Unable to delete this scene.'); }
  };

  useEffect(() => useHomeStore.subscribe((state) => {
    if (!canManageScenes(state)) setShowPresets(false);
    if (deleteReview && (homeEditorScope(state) !== deleteReview.scope || !canManageScenes(state))) closeDelete();
  }), [deleteReview, closeDelete]);

  /** Switching scope prunes other rooms only when the user explicitly chooses One room. */
  const changeSceneScope = (scope: SceneEditorScope) => {
    const nextRoomId = scope === 'home' ? '' : roomId || rooms[0]?.id || '';
    setSceneScope(scope);
    setRoomId(nextRoomId);
    setSelectedDeviceIds((ids) => sceneSelectionInScope(ids, devices, scope, nextRoomId));
  };

  /** Whole-home room tabs are filters and never discard selections made elsewhere. */
  const changeSceneRoom = (nextRoomId: string) => {
    setRoomId(nextRoomId);
    if (sceneScope === 'room') {
      setSelectedDeviceIds((ids) => sceneSelectionInScope(ids, devices, sceneScope, nextRoomId));
    }
  };

  const updateOverride = (deviceId: string, patch: Partial<Device>) => {
    const device = deviceMap.get(deviceId);
    if (!device) return;
    setOverrides((prev) => ({
      ...prev,
      [deviceId]: { ...prev[deviceId], ...normalizeSceneOverride(device, patch) },
    }));
  };

  const toggleDeviceSelection = (device: Device) => {
    const isSelected = selectedDeviceIds.includes(device.id);
    setSelectedDeviceIds((previous) => isSelected ? previous.filter((id) => id !== device.id) : [...previous, device.id]);
    setOverrides((current) => {
      const next = { ...current };
      if (isSelected) delete next[device.id];
      else if (!next[device.id]) next[device.id] = {};
      return next;
    });
  };

  const renderSection = ({
    room,
    scenes: roomScenes,
  }: (typeof sections)[number]) => (
    <View key={room.id} style={sectionStyle}>
      <View style={roomPanelStyle}>
        <SectionHeader
          title={room.name}
          subtitle={`${roomScenes.length} presets`}
          style={styles.sectionHeader}
          titleStyle={sectionTitleStyle}
          subtitleStyle={sectionSubStyle}
        />

        {roomScenes.length === 0 ? (
          <View style={emptyCardStyle}>
            <Text style={styles.emptyTitle}>No scenes yet</Text>
            <Text style={styles.emptySub}>
              Create a scene to run multiple actions at once.
            </Text>
          </View>
        ) : (
          roomScenes.map((scene) => {
            const deviceIds = Array.from(
              new Set(scene.actions.map((a) => a.deviceId)),
            );
            const sceneDevices = deviceIds
              .map((id) => deviceMap.get(id))
              .filter(Boolean) as Device[];
            const actionLabels = scene.actions.map((action) =>
              formatAction(action, deviceMap),
            );
            return (
              <SceneCard
                key={scene.id}
                scene={scene}
                devices={sceneDevices}
                actionLabels={actionLabels}
                isActive={scene.id === activeSceneId}
                onRun={() => { void requestScene(scene.id); }}
                onEnd={() => endReview.open(scene.id)}
                onOpen={() => setDetailSceneId(scene.id)}
              />
            );
          })
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, embedded && styles.embeddedRoot]}>
      {!embedded && <LinearGradient colors={[theme.colors.bg1, theme.colors.bg0]} style={StyleSheet.absoluteFill} />}
      {!embedded && <BackgroundLines />}
      <View style={contentStyle} testID="scenes-screen-content">
        {embedded ? <EmbeddedScenes
          scenes={sections.flatMap((section) => section.scenes)}
          reviewSceneIds={reviewSceneIds}
          rooms={rooms}
          activeSceneId={activeSceneId}
          onCreate={openCreate}
          onEnd={endReview.open}
          onOpen={setDetailSceneId}
          onRun={(sceneId) => { void requestScene(sceneId); }}
          onPresets={canManage ? () => setShowPresets(true) : undefined}
        /> : (
        <ScreenFrame
          isPortrait={isPortrait}
          enabled={frameEnabled}
          isWide={isWide}
          pad={framePad}
          radius={frameRadius}
          width={frameWidth}
        >
          <ScreenSectionLayout
            header={
              <View style={headerStyle}>
                {!embedded && <View>
                  <Text style={headerTitleStyle}>Scenes</Text>
                  <Text style={headerSubtitleStyle}>
                    One-tap moods for a room or your whole home.
                  </Text>
                </View>}
                <View style={headerActionsStyle}>
                  <HeaderPill
                    label={`${scenes.length} Scenes`}
                    icon="sparkles"
                    iconSize={Math.round(14 * scale)}
                    style={countPillStyle}
                    textStyle={countTextStyle}
                  />
                  <HeaderPill
                    label="Create"
                    icon="add"
                    iconSize={Math.round(16 * scale)}
                    style={addPillStyle}
                    textStyle={addTextStyle}
                    onPress={openCreate}
                  />
                  {lastUsedScene ? (
                    <HeaderPill
                      label="End scene"
                      icon="return-down-back-outline"
                      iconSize={Math.round(16 * scale)}
                      style={clearPillStyle}
                      textStyle={clearTextStyle}
                      onPress={() => endReview.open(lastUsedScene.id)}
                    />
                  ) : null}
                </View>
              </View>
            }
            headerWrapStyle={headerWrapStyle}
            showDivider={isWide}
            dividerWrapStyle={headerDividerWrapStyle}
            scrollStyle={styles.sectionsScroll}
            contentContainerStyle={sectionsScrollContentStyle}
            showsVerticalScrollIndicator={false}
          >
            {isWide && columnCount > 1 ? (
              <View style={sectionsGridLandscapeStyle}>
                {sceneColumns.map((column, index) => (
                  <View
                    key={`scene-column-${index}`}
                    style={sectionsColumnStyle}
                  >
                    {column.map(renderSection)}
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.sectionsGrid}>
                {sections.map(renderSection)}
              </View>
            )}
          </ScreenSectionLayout>
        </ScreenFrame>
        )}
      </View>

      <ModalCard
        visible={showCreate}
        animationType="none"
        onRequestClose={closeEditor}
        onBackdropPress={closeEditor}
        colors={[theme.colors.bg0, theme.colors.glass]}
        cardStyle={modalCardStyle}
      >
        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={modalContentStyle}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.modalEyebrow}>YOUR HOME / SCENES</Text>
          <Text accessibilityRole="header" style={modalTitleStyle}>
            {editingSceneId ? "Edit scene" : "Create scene"}
          </Text>
          <Text style={modalSubStyle}>
            {editingSceneId
              ? "Update your scene settings."
              : "Bring your home together in one touch."}
          </Text>

          {editorHealth?.needsReview && <Text accessibilityRole="alert" style={styles.repairNotice}>
            Needs review · {editorHealth.missingDeviceIds.length} unavailable, {editorHealth.outsideRoomDeviceIds.length} outside this room.
            {' '}Choose replacements below or save only the selected devices. Choose Whole home to keep moved devices.
            {' '}Saving removes unselected targets; unchanged settings are kept. Nothing runs.
          </Text>}
          <ModalField label="Scene name" labelStyle={modalLabelStyle}>
            {sceneError && <Text accessibilityRole="alert" style={modalHintStyle}>{sceneError}</Text>}
            <TextInput
              accessibilityLabel="Scene name"
              value={sceneName}
              onChangeText={setSceneName}
              placeholder="Movie Night"
              placeholderTextColor={theme.colors.muted}
              style={modalInputStyle}
            />
          </ModalField>

          <SceneScopePicker scope={sceneScope} roomId={roomId} rooms={rooms} selectedCount={permittedSelection.length} onScopeChange={changeSceneScope} onRoomChange={changeSceneRoom} />

          <ModalField label="Devices" labelStyle={modalLabelStyle}>
            {devices.some((device) => device.simulationOnly) && <Text style={modalHintStyle}>Choose controls for this scene. Safety monitors stay available in device status.</Text>}
            {roomDevices.length === 0 ? (
              <Text style={modalHintStyle}>No devices in this room yet.</Text>
            ) : (
              <View style={styles.deviceGrid}>
                {roomDevices.map((device) => {
                  const active = selectedDeviceIds.includes(device.id);
                  return (
                    <Pressable
                      key={device.id}
                      accessibilityRole="checkbox"
                      accessibilityLabel={`Include ${device.name}`}
                      accessibilityState={{ checked: active }}
                      aria-checked={active}
                      {...sceneChoiceKeyboard(() => toggleDeviceSelection(device))}
                      style={deviceChipStyle(active)}
                      onPress={() => toggleDeviceSelection(device)}
                    >
                      <View style={deviceIconStyle(active)}>
                        <DeviceIcon
                          kind={device.kind}
                          size={Math.round(14 * scale)}
                          color={active ? theme.colors.text : theme.colors.accent}
                        />
                      </View>
                      <Text
                        style={deviceTextStyle(active)}
                        numberOfLines={1}
                      >
                        {device.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ModalField>

          <ModalField label="Controls" labelStyle={modalLabelStyle}>
            {permittedSelection.length === 0 ? (
              <Text style={modalHintStyle}>
                Select devices to configure scene controls.
              </Text>
            ) : (
              <View style={styles.controlsStack}>
                {permittedSelection.map((id) => {
                  const device = deviceMap.get(id);
                  if (!device) return null;
                  return (
                    <DeviceControlCard
                      key={id}
                      device={device}
                      override={overrides[id]}
                      onPatch={(patch) => updateOverride(device.id, patch)}
                    />
                  );
                })}
              </View>
            )}
          </ModalField>
                <Text style={modalHintStyle}>
                  {editorSession?.explicitSettings
                    ? 'Suggested devices keep only the proposed settings and your edits. Save the scene here; run it separately when ready.'
                    : 'Scenes capture the current device settings and are saved on this device.'}
                </Text>
        </ScrollView>
        <ModalActionRow
          style={[styles.modalRow, styles.modalFooter]}
          actions={[
            {
              label: "Cancel",
              onPress: closeEditor,
              style: modalGhostStyle,
              textStyle: modalGhostTextStyle,
            },
            {
              label: editingSceneId ? "Save" : "Create",
              onPress: handleCreate,
              style: modalPrimaryStyle,
              textStyle: modalPrimaryTextStyle,
              disabled: !canCreate,
            },
          ]}
        />
      </ModalCard>

      <ModalCard
        visible={Boolean(detailScene)}
        animationType="none"
        onRequestClose={() => setDetailSceneId(null)}
        onBackdropPress={() => setDetailSceneId(null)}
        colors={[theme.colors.bg0, theme.colors.glass]}
        cardStyle={modalCardStyle}
      >
        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={modalContentStyle}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <Text style={styles.modalEyebrow}>YOUR HOME / SCENES</Text>
          <Text accessibilityRole="header" style={modalTitleStyle}>
            {detailScene?.name ?? "Scene details"}
          </Text>
          <Text style={modalSubStyle}>
            {detailScene ? sceneScopeLabel(detailScene, rooms) : 'Scene'} • {detailScene?.actions.length ?? 0}{" "}
            actions • {detailDevices.length} devices
          </Text>

                <View
                  style={detailStatusPillStyle(
                    detailScene?.id === activeSceneId,
                  )}
                >
                  <Ionicons
                    name={
                      detailScene?.id === activeSceneId
                        ? "time-outline"
                        : "moon"
                    }
                    size={Math.round(14 * scale)}
                    color={theme.colors.text}
                  />
                  <Text style={detailStatusTextStyle}>
                    {detailScene?.id === activeSceneId ? "Last used" : "Saved scene"}
                  </Text>
                </View>
          <Text style={modalHintStyle}>{detailOutcome?.simulationOnly ? "Simulation only · No real devices are controlled. " : ""}Saved on this device. These are desired settings, not confirmed device states.</Text>
          {detailOutcome && <ModalField label="What this scene requests" labelStyle={modalLabelStyle}><Text style={modalHintStyle}>{detailOutcome.effects.join(" · ")}</Text></ModalField>}
          {Boolean(detailOutcome?.importantEffects.length) && <ModalField label="Entry, camera & safety settings" labelStyle={modalLabelStyle}><Text style={modalHintStyle}>{detailOutcome?.importantEffects.join("\n")}</Text></ModalField>}
          {detailScene?.id === activeSceneId && <Pressable accessibilityLabel={`End ${detailScene.name}`} onPress={() => {
            setDetailSceneId(null);
            endReview.open(detailScene.id);
          }} style={styles.endSceneButton}><Ionicons name="return-down-back-outline" size={18} color={theme.colors.accentText} /><Text style={styles.endSceneText}>End scene · review previous settings</Text></Pressable>}
          {canManage && <Pressable accessibilityLabel={`Delete ${detailScene?.name ?? 'scene'}`} onPress={beginDelete} style={styles.deleteSceneButton}><Ionicons name="trash-outline" size={17} color={theme.colors.subtext} /><Text style={styles.deleteSceneText}>Delete scene</Text></Pressable>}

          {detailNeedsReview && <Text accessibilityRole="alert" style={styles.repairNotice}>Needs review · A saved device or room changed. Repair the selection before running. Your saved settings are kept.</Text>}
          <ModalField label="Actions" labelStyle={modalLabelStyle}>
            {detailActionLabels.length === 0 ? (
              <Text style={modalHintStyle}>
                No actions saved for this scene.
              </Text>
            ) : (
              <View style={styles.detailActionRow}>
                {detailActionLabels.map((label, index) => (
                  <View
                    key={`${label}-${index}`}
                    style={styles.detailActionChip}
                  >
                    <Text style={detailActionTextStyle}>{label}</Text>
                  </View>
                ))}
              </View>
            )}
          </ModalField>

          <ModalField label="Devices" labelStyle={modalLabelStyle}>
            {detailDevices.length === 0 ? (
              <Text style={modalHintStyle}>No devices linked yet.</Text>
            ) : (
              <View style={styles.deviceGrid}>
                {detailDevices.map((device) => (
                  <View key={device.id} style={deviceChipStyle(false)}>
                    <View style={deviceIconStyle(false)}>
                      <DeviceIcon
                        kind={device.kind}
                        size={Math.round(14 * scale)}
                        color={theme.colors.text}
                      />
                    </View>
                    <Text style={deviceTextStyle(false)} numberOfLines={1}>
                      {device.name}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ModalField>
        </ScrollView>
          <ModalActionRow
            style={[styles.modalRow, styles.modalFooter]}
            actions={[
              {
                label: "Close",
                onPress: () => setDetailSceneId(null),
                style: modalGhostStyle,
                textStyle: modalGhostTextStyle,
              },
              {
                label: detailNeedsReview ? "Repair scene" : "Edit",
                onPress: () => {
                  if (!detailScene) return;
                  setDetailSceneId(null);
                  openEdit(detailScene);
                },
                style: modalGhostStyle,
                textStyle: modalGhostTextStyle,
              },
              {
                label: "Run scene",
                disabled: detailNeedsReview,
                onPress: () => {
                  if (!detailScene) return;
                  void requestScene(detailScene.id);
                },
                style: modalPrimaryBaseStyle,
                textStyle: modalPrimaryTextStyle,
              },
            ]}
          />
      </ModalCard>
      {endReview.shown && <SceneEndReview review={endReview.review} loading={endReview.loading} error={endReview.error} busy={endReview.busy}
        onRetry={endReview.retry} onRestore={endReview.restore} onKeep={endReview.keep} onClose={endReview.close} />}
      {showPresets && <StarterSceneLibrary presets={availableStarterScenes(useHomeStore.getState())} onChoose={choosePreset} onClose={() => setShowPresets(false)} />}
      {deleteReview && <SceneDeleteConfirmation name={deleteReview.scene.name} routineCount={useHomeStore.getState().flows.filter((flow) => flow.triggers.some((trigger) => trigger.type === 'scene' && trigger.sceneId === deleteReview.scene.id) || flow.actions.some((action) => action.type === 'run-scene' && action.sceneId === deleteReview.scene.id)).length} error={sceneError} onCancel={closeDelete} onDelete={confirmDelete} />}
    </View>
  );
}

const styles = StyleSheet.create({
  repairNotice: { color: theme.colors.accentText, backgroundColor: theme.colors.card2, borderRadius: 16, padding: 12, marginVertical: 8, fontSize: 12, lineHeight: 18 },
  endSceneButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, padding: 12, backgroundColor: theme.colors.card2 },
  endSceneText: { flex: 1, color: theme.colors.accentText, fontSize: 12, fontWeight: '600' },
  deleteSceneButton: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, backgroundColor: theme.colors.glass },
  deleteSceneText: { color: theme.colors.subtext, fontSize: 12, fontWeight: '600' },
  root: { flex: 1, minHeight: 0 },
  embeddedRoot: { backgroundColor: "transparent" },
  content: { flex: 1, minHeight: 0, alignItems: "center" },
  embeddedContent: { paddingTop: 0, paddingBottom: 0 },
  embeddedHeader: { marginBottom: 8 },
  embeddedAction: { minHeight: 44 },
  sectionsScroll: { flex: 1, minHeight: 0 },
  sectionsGrid: { gap: 12 },
  sectionsGridLandscape: { flexDirection: "row", alignItems: "flex-start" },
  sectionsColumn: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerPhone: {
    alignItems: "stretch",
    flexDirection: "column",
    gap: 10,
    width: "100%",
  },
  headerCompact: {
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 10,
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerActionsPhone: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    width: "100%",
  },
  headerActionPillPhone: {
    justifyContent: "center",
    width: "48%",
  },
  headerActionPillPhoneFull: {
    justifyContent: "center",
    width: "100%",
  },
  headerActionsCompact: {
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignSelf: "stretch",
  },
  h1: { color: theme.colors.text, fontSize: 28, fontWeight: "600" },
  p: { marginTop: 8, color: theme.colors.subtext, fontWeight: "500" },
  countPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  countText: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },
  addPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: theme.colors.bg1,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  addText: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },
  clearPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  clearText: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },
  section: { marginTop: 18 },
  roomPanel: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { color: theme.colors.text, fontWeight: "600", fontSize: 16 },
  sectionSub: { color: theme.colors.muted, fontWeight: "500", fontSize: 12 },
  emptyCard: {
    marginTop: 10,
    padding: 16,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  emptyTitle: { color: theme.colors.text, fontWeight: "600" },
  emptySub: { marginTop: 6, color: theme.colors.subtext, fontWeight: "500" },
  sceneCard: {
    marginTop: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  sceneCardActive: {
    backgroundColor: theme.colors.bg1,
    borderColor: theme.colors.accent,
    shadowColor: theme.colors.glow,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
  },
  sceneHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  sceneTitle: { color: theme.colors.text, fontWeight: "600" },
  sceneSub: {
    marginTop: 6,
    color: theme.colors.subtext,
    fontWeight: "500",
    fontSize: 12,
  },
  runPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: theme.colors.bg1,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  runPillActive: {
    backgroundColor: theme.colors.bg1,
    borderColor: theme.colors.stroke,
  },
  runText: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },
  runTextActive: { color: theme.colors.text },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  iconChip: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  iconChipOn: {
    backgroundColor: theme.colors.bg1,
    borderColor: theme.colors.accent,
    shadowColor: theme.colors.glow,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  moreChip: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: { color: theme.colors.subtext, fontWeight: "600", fontSize: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  actionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  actionText: { color: theme.colors.subtext, fontWeight: "600", fontSize: 11 },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  modalScroll: { flexShrink: 1, minHeight: 0 },
  modalFooter: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.colors.stroke },
  modalContent: { padding: 18, gap: 8 },
  modalEyebrow: { color: theme.colors.accentText, fontSize: 9, fontWeight: "600", letterSpacing: 1.8 },
  modalTitle: { color: theme.colors.text, fontWeight: "500", fontSize: 26, letterSpacing: -0.7 },
  modalSub: { color: theme.colors.subtext, fontWeight: "400", lineHeight: 19, marginBottom: 8 },
  modalLabel: {
    color: theme.colors.text,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
  },
  modalInput: {
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.bg0,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    paddingHorizontal: 12,
    color: theme.colors.text,
    fontWeight: "500",
  },
  deviceGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  deviceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 14,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    width: "100%",
    minHeight: 48,
  },
  deviceChipActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  deviceIcon: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.bg0,
  },
  deviceIconActive: { backgroundColor: theme.colors.bg1 },
  deviceText: {
    color: theme.colors.text,
    fontWeight: "600",
    fontSize: 12,
    flexShrink: 1,
  },
  deviceTextActive: { color: theme.colors.bg0 },
  modalHint: { marginTop: 8, color: theme.colors.subtext, fontWeight: "500" },
  detailStatusPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    marginTop: 12,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  detailStatusPillActive: {
    backgroundColor: theme.colors.bg1,
    borderColor: theme.colors.accent,
  },
  detailStatusText: { color: theme.colors.text, fontWeight: "600" },
  detailActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  detailActionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  detailActionText: { color: theme.colors.subtext, fontWeight: "600" },
  modalRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  modalGhost: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  modalGhostText: { color: theme.colors.text, fontWeight: "600" },
  modalPrimary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryDisabled: { opacity: 0.6 },
  modalPrimaryText: { color: theme.colors.bg0, fontWeight: "600" },
  controlsStack: { gap: 12, marginTop: 6 },
  deviceControlCard: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: theme.colors.bg0,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  deviceControlHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  deviceControlTitle: { color: theme.colors.text, fontWeight: "500" },
  deviceControlSub: {
    marginTop: 4,
    color: theme.colors.subtext,
    fontWeight: "500",
    fontSize: 12,
  },
  inlineToggleRow: { flexDirection: "row", gap: 6 },
  inlineTogglePill: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    backgroundColor: theme.colors.card2,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineTogglePillActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  inlineToggleText: {
    color: theme.colors.subtext,
    fontWeight: "600",
    fontSize: 12,
  },
  inlineToggleTextActive: { color: theme.colors.bg0 },
  sliderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  sliderLabel: { color: theme.colors.subtext, fontWeight: "600", fontSize: 12 },
  sliderValue: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  choicePill: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  choicePillActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  choiceText: { color: theme.colors.subtext, fontWeight: "600", fontSize: 12 },
  choiceTextActive: { color: theme.colors.bg0 },
  colorRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
  },
  colorDotActive: { borderColor: theme.colors.accent, borderWidth: 2 },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: theme.colors.card2,
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: {
    minWidth: 72,
    textAlign: "center",
    color: theme.colors.text,
    fontWeight: "600",
  },
  controlHint: {
    marginTop: 8,
    color: theme.colors.subtext,
    fontWeight: "500",
    fontSize: 12,
  },
});

const LIGHT_COLORS = [
  "#FFFFFF",
  "#FFD166",
  "#FF6B6B",
  "#B46BFF",
  "#4DD0E1",
  "#7DFFB6",
  "#A0E9FF",
];
const WASH_CYCLES = ["Normal", "Quick", "Delicates", "Eco"];
const VACUUM_STATES = ["docked", "cleaning", "paused"] as const;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function DeviceControlCard({
  device,
  override,
  onPatch,
}: {
  device: Device;
  override?: Partial<Device>;
  onPatch: (patch: Partial<Device>) => void;
}) {
  const { isTablet, scale } = useResponsive();
  const cardPad = Math.round((isTablet ? 16 : 12) * scale);
  const cardRadius = Math.round((isTablet ? 20 : 18) * scale);
  const titleSize = Math.round((isTablet ? 15 : 14) * scale);
  const subSize = Math.round((isTablet ? 12 : 11) * scale);
  const toggleHeight = Math.round((isTablet ? 46 : 44) * scale);
  const toggleRadius = Math.round(toggleHeight / 2);
  const toggleText = Math.round((isTablet ? 12 : 11) * scale);
  const sliderLabelSize = Math.round((isTablet ? 13 : 12) * scale);
  const sliderValueSize = Math.round((isTablet ? 13 : 12) * scale);
  const choiceHeight = Math.round((isTablet ? 46 : 44) * scale);
  const choiceRadius = Math.round(choiceHeight / 2);
  const choiceTextSize = Math.round((isTablet ? 12 : 11) * scale);
  const colorDotSize = Math.round((isTablet ? 20 : 18) * scale);
  const stepBtnSize = Math.round((isTablet ? 46 : 44) * scale);
  const stepBtnRadius = Math.round(stepBtnSize * 0.38);
  const stepIconSize = Math.round((isTablet ? 18 : 16) * scale);
  const hintSize = Math.round((isTablet ? 12 : 11) * scale);
  const isOn = override?.isOn ?? device.isOn ?? true;
  const cardStyle: StyleProp<ViewStyle> = [
    styles.deviceControlCard,
    { padding: cardPad, borderRadius: cardRadius },
  ];
  const headerBodyStyle: ViewStyle = { flex: 1 };
  const titleStyle: StyleProp<TextStyle> = [
    styles.deviceControlTitle,
    { fontSize: titleSize },
  ];
  const subStyle: StyleProp<TextStyle> = [
    styles.deviceControlSub,
    { fontSize: subSize },
  ];
  const inlinePillStyle = (active: boolean): StyleProp<ViewStyle> => [
    styles.inlineTogglePill,
    { height: toggleHeight, borderRadius: toggleRadius },
    active && styles.inlineTogglePillActive,
  ];
  const inlineTextStyle = (active: boolean): StyleProp<TextStyle> => [
    styles.inlineToggleText,
    { fontSize: toggleText },
    active && styles.inlineToggleTextActive,
  ];
  const sliderLabelStyle: StyleProp<TextStyle> = [
    styles.sliderLabel,
    { fontSize: sliderLabelSize },
  ];
  const sliderValueStyle: StyleProp<TextStyle> = [
    styles.sliderValue,
    { fontSize: sliderValueSize },
  ];
  const choicePillStyle = (active: boolean): StyleProp<ViewStyle> => [
    styles.choicePill,
    { height: choiceHeight, borderRadius: choiceRadius },
    active && styles.choicePillActive,
  ];
  const choiceTextStyle = (active: boolean): StyleProp<TextStyle> => [
    styles.choiceText,
    { fontSize: choiceTextSize },
    active && styles.choiceTextActive,
  ];
  const colorDotStyle = (
    color: string,
    active: boolean,
  ): StyleProp<ViewStyle> => [
    styles.colorDot,
    {
      backgroundColor: color,
      width: colorDotSize,
      height: colorDotSize,
      borderRadius: Math.round(colorDotSize / 2),
    },
    active && styles.colorDotActive,
  ];
  const stepBtnStyle: StyleProp<ViewStyle> = [
    styles.stepBtn,
    { width: stepBtnSize, height: stepBtnSize, borderRadius: stepBtnRadius },
  ];
  const stepValueStyle: StyleProp<TextStyle> = [
    styles.stepValue,
    { fontSize: sliderValueSize },
  ];
  const controlHintStyle: StyleProp<TextStyle> = [
    styles.controlHint,
    { fontSize: hintSize },
  ];

  const renderControls = () => {
    switch (device.kind) {
      case "ac": {
        const temp = override?.tempC ?? device.tempC ?? 22;
        const mode = override?.mode ?? device.mode ?? "cold";
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Temperature
              </Text>
              <Text style={sliderValueStyle}>
                {temp}°C
              </Text>
            </View>
            <LabSlider label={`${device.name} temperature`} min={AC_TEMP_MIN_C} max={AC_TEMP_MAX_C}
              value={temp} valueText={`${temp} degrees Celsius`}
              onValueChange={(v) => onPatch({ tempC: Math.round(v) })}
            />
            <View style={styles.choiceRow}>
              {(["cold", "fan", "dry"] as const).map((m) => (
                <Pressable
                  key={m}
                  style={choicePillStyle(mode === m)}
                  onPress={() => onPatch({ mode: m })}
                >
                  <Text style={choiceTextStyle(mode === m)}>
                    {m[0].toUpperCase() + m.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        );
      }
      case "light": {
        const brightness = override?.brightness ?? device.brightness ?? 60;
        const color = override?.color ?? device.color ?? LIGHT_COLORS[0];
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Brightness
              </Text>
              <Text style={sliderValueStyle}>
                {Math.round(brightness)}%
              </Text>
            </View>
            <LabSlider label={`${device.name} brightness`} value={brightness} valueText={`${Math.round(brightness)} percent`}
              onValueChange={(v) => onPatch({ brightness: Math.round(v) })}
            />
            <View style={styles.colorRow}>
              {LIGHT_COLORS.map((c) => (
                <Pressable key={c} onPress={() => onPatch({ color: c })}>
                  <View style={colorDotStyle(c, color === c)} />
                </Pressable>
              ))}
            </View>
          </>
        );
      }
      case "tv": {
        const volume = override?.volume ?? device.volume ?? 20;
        const channel = override?.channel ?? device.channel ?? 1;
        const muted = override?.muted ?? device.muted ?? false;
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Volume
              </Text>
              <Text style={sliderValueStyle}>
                {Math.round(volume)}
              </Text>
            </View>
            <LabSlider label={`${device.name} volume`} value={volume} valueText={`${Math.round(volume)} percent`}
              onValueChange={(v) => onPatch({ volume: Math.round(v) })}
            />
            <View style={styles.stepRow}>
              <Pressable
                accessibilityLabel="Previous channel"
                style={stepBtnStyle}
                onPress={() => onPatch({ channel: clamp(channel - 1, 1, 99) })}
              >
                <Ionicons
                  name="remove"
                  size={stepIconSize}
                  color={theme.colors.text}
                />
              </Pressable>
              <Text style={stepValueStyle}>Ch {channel}</Text>
              <Pressable
                accessibilityLabel="Next channel"
                style={stepBtnStyle}
                onPress={() => onPatch({ channel: clamp(channel + 1, 1, 99) })}
              >
                <Ionicons
                  name="add"
                  size={stepIconSize}
                  color={theme.colors.text}
                />
              </Pressable>
            </View>
            <View style={styles.choiceRow}>
              <Pressable
                style={choicePillStyle(!muted)}
                onPress={() => onPatch({ muted: false })}
              >
                <Text style={choiceTextStyle(!muted)}>
                  Sound
                </Text>
              </Pressable>
              <Pressable
                style={choicePillStyle(muted)}
                onPress={() => onPatch({ muted: true })}
              >
                <Text style={choiceTextStyle(muted)}>
                  Muted
                </Text>
              </Pressable>
            </View>
          </>
        );
      }
      case "fan": {
        const speed = override?.speed ?? device.speed ?? 60;
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Speed
              </Text>
              <Text style={sliderValueStyle}>
                {Math.round(speed)}%
              </Text>
            </View>
            <LabSlider label={`${device.name} speed`} value={speed} valueText={`${Math.round(speed)} percent`}
              onValueChange={(v) => onPatch({ speed: Math.round(v) })}
            />
          </>
        );
      }
      case "blinds":
      case "garage":
      case "door":
      case "gate":
      case "window": {
        const openPercent = override?.openPercent ?? device.openPercent ?? 0;
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Open
              </Text>
              <Text style={sliderValueStyle}>
                {Math.round(openPercent)}%
              </Text>
            </View>
            <LabSlider label={`${device.name} opening`} value={openPercent} valueText={`${Math.round(openPercent)} percent open`}
              onValueChange={(v) => onPatch({ openPercent: Math.round(v) })}
            />
          </>
        );
      }
      case "vacuum": {
        const status = device.simulationOnly ? (isOn ? 'cleaning' : 'docked') : override?.status ?? device.status ?? "docked";
        return (
          <View style={styles.choiceRow}>
            {(device.simulationOnly ? ['cleaning', 'docked'] as const : VACUUM_STATES).map((state) => (
              <Pressable
                key={state}
                style={choicePillStyle(status === state)}
                onPress={() => onPatch({ status: state })}
              >
                <Text style={choiceTextStyle(status === state)}>
                  {state[0].toUpperCase() + state.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        );
      }
      case "camera": {
        const armed = override?.armed ?? device.armed ?? true;
        const recording = override?.recording ?? device.recording ?? false;
        return (
          <>
            <View style={styles.choiceRow}>
              <Pressable
                style={choicePillStyle(armed)}
                onPress={() => onPatch({ armed: true })}
              >
                <Text style={choiceTextStyle(armed)}>
                  Armed
                </Text>
              </Pressable>
              <Pressable
                style={choicePillStyle(!armed)}
                onPress={() => onPatch({ armed: false })}
              >
                <Text style={choiceTextStyle(!armed)}>
                  Disarmed
                </Text>
              </Pressable>
            </View>
            <View style={styles.choiceRow}>
              <Pressable
                style={choicePillStyle(recording)}
                onPress={() => onPatch({ recording: true })}
              >
                <Text style={choiceTextStyle(recording)}>
                  Recording
                </Text>
              </Pressable>
              <Pressable
                style={choicePillStyle(!recording)}
                onPress={() => onPatch({ recording: false })}
              >
                <Text style={choiceTextStyle(!recording)}>
                  Idle
                </Text>
              </Pressable>
            </View>
          </>
        );
      }
      case "stove": {
        const burnerLevel = override?.burnerLevel ?? device.burnerLevel ?? 0;
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Heat
              </Text>
              <Text style={sliderValueStyle}>
                {Math.round(burnerLevel)}
              </Text>
            </View>
            <LabSlider label={`${device.name} heat`} min={0} max={5} value={burnerLevel} valueText={`Level ${Math.round(burnerLevel)}`}
              onValueChange={(v) => onPatch({ burnerLevel: Math.round(v) })}
            />
          </>
        );
      }
      case "washer":
      case "dryer": {
        const cycle = override?.cycle ?? device.cycle ?? "Normal";
        return (
          <View style={styles.choiceRow}>
            {WASH_CYCLES.map((c) => (
              <Pressable
                key={c}
                style={choicePillStyle(cycle === c)}
                onPress={() => onPatch({ cycle: c })}
              >
                <Text style={choiceTextStyle(cycle === c)}>
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
        );
      }
      case "microwave": {
        const timeRemainingSec =
          override?.timeRemainingSec ?? device.timeRemainingSec ?? 120;
        const minutes = Math.max(1, Math.round(timeRemainingSec / 60));
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Timer
              </Text>
              <Text style={sliderValueStyle}>
                {minutes}m
              </Text>
            </View>
            <LabSlider label={`${device.name} timer`} min={60} max={900} step={30}
              value={timeRemainingSec} valueText={`${timeRemainingSec} seconds`}
              onValueChange={(v) =>
                onPatch({ timeRemainingSec: Math.round(v / 30) * 30 })
              }
            />
          </>
        );
      }
      case "fridge": {
        const temp = override?.tempC ?? device.tempC ?? 4;
        return (
          <>
            <View style={styles.sliderRow}>
              <Text style={sliderLabelStyle}>
                Temperature
              </Text>
              <Text style={sliderValueStyle}>
                {temp}°C
              </Text>
            </View>
            <LabSlider label={`${device.name} temperature`} min={1} max={8} value={temp} valueText={`${temp} degrees Celsius`}
              onValueChange={(v) => onPatch({ tempC: Math.round(v) })}
            />
          </>
        );
      }
      case "coffee":
        return (
          <Text style={controlHintStyle}>
            Brew uses the On/Off state.
          </Text>
        );
      default:
        return (
          <Text style={controlHintStyle}>
            No extra controls for this device.
          </Text>
        );
    }
  };

  return (
    <View style={cardStyle}>
      <View style={styles.deviceControlHeader}>
        <CinematicCardArtwork artwork={deviceArtwork(device)} variant="thumbnail" />
        <View style={headerBodyStyle}>
          <Text style={titleStyle}>{device.name}</Text>
          <Text style={subStyle}>{labelForKind(device.kind)}</Text>
        </View>
        <View style={styles.inlineToggleRow}>
          <Pressable
            style={inlinePillStyle(isOn)}
            onPress={() => onPatch({ isOn: true })}
          >
            <Text style={inlineTextStyle(isOn)}>On</Text>
          </Pressable>
          <Pressable
            style={inlinePillStyle(!isOn)}
            onPress={() => onPatch({ isOn: false })}
          >
            <Text style={inlineTextStyle(!isOn)}>Off</Text>
          </Pressable>
        </View>
      </View>
      {renderControls()}
    </View>
  );
}

function SceneCard({
  scene,
  devices,
  actionLabels,
  isActive,
  onRun,
  onOpen,
  onEnd,
}: {
  scene: Scene;
  devices: Device[];
  actionLabels: string[];
  isActive: boolean;
  onRun: () => void;
  onOpen: () => void;
  onEnd: () => void;
}) {
  const { isTablet, scale: scaleFactor } = useResponsive();
  const pressScale = useRef(new Animated.Value(1)).current;
  const cardPad = Math.round((isTablet ? 18 : 16) * scaleFactor);
  const cardRadius = Math.round((isTablet ? 24 : 22) * scaleFactor);
  const titleSize = Math.round((isTablet ? 16 : 14) * scaleFactor);
  const subSize = Math.round((isTablet ? 13 : 12) * scaleFactor);
  const runHeight = Math.max(48, Math.round(48 * scaleFactor));
  const runRadius = Math.round(runHeight / 2);
  const runText = Math.round((isTablet ? 13 : 12) * scaleFactor);
  const iconChipSize = Math.round((isTablet ? 40 : 36) * scaleFactor);
  const iconChipRadius = Math.round(iconChipSize * 0.4);
  const iconSize = Math.round((isTablet ? 18 : 16) * scaleFactor);
  const actionText = Math.round((isTablet ? 12 : 11) * scaleFactor);
  const actionChipPad = Math.round((isTablet ? 10 : 8) * scaleFactor);
  const chips = actionLabels.slice(0, 3);
  const extra = actionLabels.length - chips.length;
  const pressScaleStyle = { transform: [{ scale: pressScale }] };
  const sceneCardStyle: StyleProp<ViewStyle> = [
    styles.sceneCard,
    { padding: cardPad, borderRadius: cardRadius },
    isActive && styles.sceneCardActive,
  ];
  const sceneTitleStyle: StyleProp<TextStyle> = [
    styles.sceneTitle,
    { fontSize: titleSize },
  ];
  const sceneSubStyle: StyleProp<TextStyle> = [
    styles.sceneSub,
    { fontSize: subSize },
  ];
  const runPillStyle: StyleProp<ViewStyle> = [
    styles.runPill,
    { height: runHeight, borderRadius: runRadius },
    isActive && styles.runPillActive,
  ];
  const runTextStyle: StyleProp<TextStyle> = [
    styles.runText,
    { fontSize: runText },
    isActive && styles.runTextActive,
  ];
  const headerBodyStyle: ViewStyle = { flex: 1 };
  const iconChipStyle = (active: boolean): StyleProp<ViewStyle> => [
    styles.iconChip,
    {
      width: iconChipSize,
      height: iconChipSize,
      borderRadius: iconChipRadius,
    },
    active && styles.iconChipOn,
  ];
  const moreChipStyle: StyleProp<ViewStyle> = [
    styles.moreChip,
    {
      height: iconChipSize,
      borderRadius: iconChipRadius,
      paddingHorizontal: Math.round(iconChipSize * 0.3),
    },
  ];
  const moreTextStyle: StyleProp<TextStyle> = [
    styles.moreText,
    { fontSize: actionText },
  ];
  const actionChipStyle: StyleProp<ViewStyle> = [
    styles.actionChip,
    {
      paddingHorizontal: actionChipPad,
      paddingVertical: Math.round(actionChipPad * 0.6),
    },
  ];
  const actionTextStyle: StyleProp<TextStyle> = [
    styles.actionText,
    { fontSize: actionText },
  ];

  const handleOpen = () => {
    void impactHaptic();
    Animated.sequence([
      Animated.timing(pressScale, {
        toValue: 0.97,
        duration: 90,
        useNativeDriver: false,
      }),
      Animated.spring(pressScale, {
        toValue: 1,
        useNativeDriver: false,
        friction: 5,
      }),
    ]).start();
    onOpen();
  };

  const handleRun = (event?: { stopPropagation?: () => void }) => {
    event?.stopPropagation?.();
    void impactHaptic();
    if (isActive) onEnd(); else onRun();
  };

  return (
    <Animated.View style={pressScaleStyle}>
      <Pressable
        style={sceneCardStyle}
        onPress={handleOpen}
      >
        <View style={styles.sceneHeader}>
          <View style={headerBodyStyle}>
            <Text style={sceneTitleStyle}>{scene.name}</Text>
            <Text style={sceneSubStyle}>
              {isActive ? 'Last used • ' : ''}{scene.actions.length} actions • {devices.length} devices
            </Text>
          </View>
          <Pressable
            accessibilityLabel={`${isActive ? 'End' : 'Run'} ${scene.name}`}
            style={runPillStyle}
            onPress={handleRun}
            hitSlop={8}
          >
            <Ionicons
              name={isActive ? "return-down-back-outline" : "play"}
              size={Math.round(14 * scaleFactor)}
              color={theme.colors.text}
            />
            <Text style={runTextStyle}>{isActive ? "End" : "Run"}</Text>
          </Pressable>
        </View>

        <View style={styles.iconRow}>
          {devices.slice(0, 4).map((device) => (
            <View
              key={device.id}
              style={iconChipStyle(Boolean(device.isOn))}
            >
              <DeviceIcon
                kind={device.kind}
                size={iconSize}
                color={theme.colors.text}
              />
            </View>
          ))}
          {devices.length > 4 && (
            <View style={moreChipStyle}>
              <Text style={moreTextStyle}>+{devices.length - 4}</Text>
            </View>
          )}
        </View>

        <View style={styles.chipRow}>
          {chips.map((label) => (
            <View key={label} style={actionChipStyle}>
              <Text style={actionTextStyle}>{label}</Text>
            </View>
          ))}
          {extra > 0 && (
            <View style={actionChipStyle}>
              <Text style={actionTextStyle}>+{extra} more</Text>
            </View>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function labelForKind(kind: Device["kind"]) {
  switch (kind) {
    case "ac":
      return "Air Conditioner";
    case "light":
      return "Lighting";
    case "tv":
      return "Smart TV";
    case "coffee":
      return "Coffee Machine";
    case "fridge":
      return "Refrigerator";
    case "garage":
      return "Garage Door";
    case "gate":
      return "Front Gate";
    case "fan":
      return "Ceiling Fan";
    case "door":
      return "Door";
    case "vacuum":
      return "Vacuum";
    case "camera":
      return "Camera";
    case "window":
      return "Window";
    case "stove":
      return "Stove";
    case "washer":
      return "Washer";
    case "dryer":
      return "Dryer";
    case "microwave":
      return "Microwave";
    case "energy":
      return "Energy Monitor";
    case "water":
      return "Water Meter";
    case "air":
      return "Air Quality";
    case "sprinkler":
      return "Sprinkler";
    case "speaker":
      return "Speaker";
    case "smoke":
      return "Smoke/CO";
    default:
      return "Device";
  }
}

/** Put explicit off commands ahead of stored setpoints and keep relative toggles truthful. */
function formatAction(
  action: SceneAction,
  devices: Map<string, Device>,
): string {
  const device = devices.get(action.deviceId);
  if (!device) return "Device update";

  if (action.type === "toggle") {
    return `${device.name} ${action.on === undefined ? "Toggle power" : action.on ? "ON" : "OFF"}`;
  }

  const patch = action.patch;
  // Protection preferences remain visible even when OFF would otherwise end the label early.
  if (sceneSafetyEffects(device, patch).length) {
    return sceneOutcome({ actions: [action] }, [device]).importantEffects[0] ?? `${device.name} settings`;
  }
  if (patch.isOn === false && !["door", "gate", "garage", "window", "blinds"].includes(device.kind)) return `${device.name} OFF`;
  if (patch.tempC != null) return `${device.name} ${patch.tempC}°C`;
  if (patch.brightness != null) return `${device.name} ${patch.brightness}%`;
  if (patch.color) return `${device.name} Color`;
  if (patch.volume != null) return `${device.name} Vol ${patch.volume}`;
  if (patch.source) return `${device.name} ${patch.source}`;
  if (patch.muted != null)
    return `${device.name} ${patch.muted ? "Muted" : "Sound"}`;
  if (patch.openPercent != null) return `${device.name} ${patch.openPercent}%`;
  if (patch.speed != null) return `${device.name} ${patch.speed}%`;
  if (patch.status) return `${device.name} ${patch.status}`;
  if (patch.armed != null)
    return `${device.name} ${patch.armed ? "Armed" : "Disarmed"}`;
  if (patch.recording != null)
    return `${device.name} ${patch.recording ? "Recording" : "Idle"}`;
  if (patch.burnerLevel != null)
    return `${device.name} Heat ${patch.burnerLevel}`;
  if (patch.stoveMode)
    return `${device.name} ${patch.stoveMode.replace("-", " ")}`;
  if (patch.stoveTimerMin != null)
    return `${device.name} ${patch.stoveTimerMin} min timer`;
  if (patch.stoveLock != null)
    return `${device.name} ${patch.stoveLock ? "Locked" : "Unlocked"}`;
  if (patch.cycle) return `${device.name} ${patch.cycle}`;
  if (patch.washTemp) return `${device.name} ${patch.washTemp}`;
  if (patch.spinSpeedRpm != null)
    return `${device.name} ${patch.spinSpeedRpm} rpm`;
  if (patch.soilLevel) return `${device.name} ${patch.soilLevel} soil`;
  if (patch.heatLevel) return `${device.name} ${patch.heatLevel} heat`;
  if (patch.drynessLevel) return `${device.name} ${patch.drynessLevel}`;
  if (patch.remainingMin != null)
    return `${device.name} ${patch.remainingMin} min left`;
  if (patch.channel != null) return `${device.name} Ch ${patch.channel}`;
  if (patch.timeRemainingSec != null) {
    const minutes = Math.max(1, Math.round(patch.timeRemainingSec / 60));
    return `${device.name} ${minutes}m`;
  }
  if (patch.microwavePower != null)
    return `${device.name} Power ${patch.microwavePower}`;
  if (patch.microwaveMode) return `${device.name} ${patch.microwaveMode}`;
  if (patch.solarW != null) return `${device.name} Solar ${patch.solarW}W`;
  if (patch.solarTodayKwh != null)
    return `${device.name} Solar ${patch.solarTodayKwh} kWh`;
  if (patch.gridTodayKwh != null)
    return `${device.name} Grid ${patch.gridTodayKwh} kWh`;
  if (patch.gridAvailable != null)
    return `${device.name} ${patch.gridAvailable ? "Grid Online" : "Grid Outage"}`;
  if (patch.gridOutageAlerts != null)
    return `${device.name} ${patch.gridOutageAlerts ? "Outage Alerts" : "Alerts Off"}`;
  if (patch.waterPressureLowPsi != null)
    return `${device.name} Alert ${patch.waterPressureLowPsi} psi`;
  if (patch.waterPressureAlerts != null)
    return `${device.name} ${patch.waterPressureAlerts ? "Pressure Alerts" : "Alerts Off"}`;
  if (patch.isOn != null) return `${device.name} ${patch.isOn ? "ON" : "OFF"}`;
  return `${device.name} update`;
}

/** Preserve physical scene authoring while virtual scenes use only supported writable control fields. */
function buildSceneAction(
  device: Device,
  override?: Partial<Device>,
): SceneAction {
  if (device.simulationOnly) return buildVirtualSceneAction(device, override);
  if (isModelHome(useHomeStore.getState())) return buildVirtualSceneAction({ ...device, modelDeviceId: device.id }, override);
  const isOn = override?.isOn ?? device.isOn ?? true;
  const patch: Partial<Device> = { isOn };
  switch (device.kind) {
    case "ac":
      patch.tempC = device.tempC ?? 22;
      patch.mode = device.mode ?? "cold";
      break;
    case "light":
      patch.brightness = device.brightness ?? 60;
      if (device.color) patch.color = device.color;
      break;
    case "tv":
      patch.volume = device.volume ?? 20;
      if (device.channel != null) patch.channel = device.channel;
      if (device.muted != null) patch.muted = device.muted;
      if (device.source) patch.source = device.source;
      break;
    case "fan":
      patch.speed = device.speed ?? 60;
      break;
    case "garage":
    case "blinds":
    case "door":
    case "gate":
    case "window":
      patch.openPercent = device.openPercent ?? 0;
      break;
    case "vacuum":
      patch.status = device.status ?? "cleaning";
      break;
    case "camera":
      patch.armed = device.armed ?? true;
      patch.recording = device.recording ?? false;
      break;
    case "stove":
      patch.burnerLevel = device.burnerLevel ?? 1;
      patch.stoveMode = device.stoveMode ?? "simmer";
      patch.stoveTimerMin = device.stoveTimerMin ?? 0;
      patch.stoveLock = device.stoveLock ?? false;
      break;
    case "washer":
    case "dryer":
      patch.cycle = device.cycle ?? "Normal";
      patch.progress = device.progress ?? 0;
      patch.washTemp = device.washTemp ?? "Warm";
      patch.spinSpeedRpm = device.spinSpeedRpm ?? 1000;
      patch.soilLevel = device.soilLevel ?? "Normal";
      patch.remainingMin = device.remainingMin ?? 0;
      if (device.kind === "dryer") {
        patch.heatLevel = device.heatLevel ?? "Med";
        patch.drynessLevel = device.drynessLevel ?? "Dry";
      }
      break;
    case "microwave":
      patch.timeRemainingSec = device.timeRemainingSec ?? 60;
      patch.microwavePower = device.microwavePower ?? 6;
      patch.microwaveMode = device.microwaveMode ?? "Reheat";
      break;
    case "fridge":
      patch.tempC = device.tempC ?? 4;
      break;
    default:
      break;
  }

  if (override) Object.assign(patch, override);
  return { type: "patch", deviceId: device.id, patch };
}
