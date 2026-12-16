import React from "react";
import renderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Alert, FlatList, ScrollView, StyleSheet, Text, View } from "react-native";
import AuthScreen from "../AuthScreen";
import SettingsWorkspace from "../../features/settings/SettingsWorkspace";
import AutomationsScreen from "../AutomationsScreen";
import AutomationBuilderScreen from "../AutomationBuilderScreen";
import ScenesScreen from "../ScenesScreen";
import ManageRoomsScreen from "../ManageRoomsScreen";
import NotificationsScreen from "../NotificationsScreen";
import ProfileScreen from "../ProfileScreen";
import RoomScreen from "../RoomScreen";
import PasswordRecoveryScreen from "../PasswordRecoveryScreen";
import ModalCard from "../../components/ModalCard";
import Pressable from "../../components/Pressable";
import { DeepScreen } from "../../components/deep/DeepScreen";
import DeviceBottomSheet from '../../components/DeviceBottomSheet';
import DeviceCollectionCard from '../../components/DeviceCollectionCard';
import ScrollableCardPages from '../../components/ScrollableCardPages';
import {
  useHomeStore,
  type AutomationFlow,
  type AutomationRule,
  type Device,
  type HouseholdMember,
  type Room,
  type Scene,
} from "../../store/useHomeStore";

const mockLayout = {
  width: 390,
  height: 844,
  isLandscape: false,
  isTablet: false,
  contentWidth: 390,
  gutter: 22,
  topPad: 56,
  blockGap: 14,
  scale: 1,
};
const defaultLayout = { ...mockLayout };

/** Describe only the rendered node fields used by the feature-screen assertions. */
type RenderedScreenNode = {
  props: { children?: React.ReactNode; label?: string; visible?: boolean; accessibilityLabel?: string; onPress: () => void };
  findAllByType: (component: unknown) => RenderedScreenNode[];
};

let mockNavigate: jest.Mock;
let mockGoBack: jest.Mock;
const mockDispatch = jest.fn();
let mockReplace: jest.Mock;
let mockCanGoBack: jest.Mock;

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
  CommonActions: { navigate: (payload: unknown) => ({ type: "NAVIGATE", payload }) },
  useNavigation: () => ({
    navigate: mockNavigate,
    dispatch: mockDispatch,
    goBack: mockGoBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
    getParent: () => ({ navigate: mockNavigate }),
  }),
}));

jest.mock("../../theme/layout", () => ({
  useResponsive: () => mockLayout,
  TABLET_MIN_SIZE: 768,
  DEFAULT_MAX_WIDTH: 860,
}));

jest.mock("@expo/vector-icons/Ionicons", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockIonicons(props: any) {
    return <View {...props} />;
  };
});

jest.mock("@expo/vector-icons/MaterialCommunityIcons", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockMaterialIcons(props: any) {
    return <View {...props} />;
  };
});

jest.mock("@gorhom/bottom-sheet", () => {
  const React = require("react");
  const { View } = require("react-native");
  // Expose the native sheet methods used by the room’s delayed opening and navigation.
  const BottomSheetModal = React.forwardRef(
    ({ children, ...props }: React.PropsWithChildren, ref: React.ForwardedRef<unknown>) => {
      React.useImperativeHandle(ref, () => ({ present: jest.fn(), dismiss: jest.fn() }), []);
      return <View {...props}>{children}</View>;
    },
  );
  return {
    BottomSheetModal,
    BottomSheetBackdrop: View,
    BottomSheetView: View,
    BottomSheetScrollView: View,
  };
});

jest.mock("expo-blur", () => {
  const { View } = require("react-native");
  return { BlurView: View };
});

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-auth-session", () => ({
  makeRedirectUri: jest.fn(() => "mock://redirect"),
}));

jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(() => Promise.resolve({ type: "cancel" })),
}));

jest.mock("../../services/authProviderAvailability", () => ({
  fetchAuthProviderAvailability: jest.fn(() => new Promise(() => {})),
}));

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: "granted" }),
  ),
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true })),
  MediaTypeOptions: { Images: "Images" },
}));

jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock("../../services/deviceClient", () => ({
  deviceClient: {
    subscribeConnection: jest.fn((fn: any) => {
      if (fn) fn({ status: "disconnected", ts: 0 });
      return () => {};
    }),
    subscribeState: jest.fn(() => () => {}),
    subscribeRetry: jest.fn((fn: any) => {
      if (fn) fn({ pending: 0 });
      return () => {};
    }),
    sendCommand: jest.fn(() => Promise.resolve()),
    getConnectionStatus: jest.fn(() => "disconnected"),
    connect: jest.fn(() => () => {}),
    disconnect: jest.fn(),
  },
}));

jest.mock("../../services/cloudRegistry", () => ({
  bootstrapHome: jest.fn(() => Promise.resolve({ home: { id: "h1" } })),
  devicesToStateEvents: jest.fn(() => []),
  pushDeviceStateBatch: jest.fn(() => Promise.resolve({ updated: 0 })),
}));

const seed = useHomeStore.getState();

const cloneRooms = (rooms: Room[]) => rooms.map((r) => ({ ...r }));
const cloneDevices = (devices: Device[]) => devices.map((d) => ({ ...d }));
const cloneRules = (rules: AutomationRule[]) =>
  rules.map((r) => ({
    ...r,
    trigger: { ...r.trigger },
    action: { ...(r.action as any) },
  }));
const cloneFlows = (flows: AutomationFlow[]) =>
  flows.map((f) => ({
    ...f,
    triggers: f.triggers.map((t) => ({ ...t })),
    conditions: f.conditions.map((c) => ({ ...c })),
    actions: f.actions.map((a) => ({ ...a })),
  }));
const cloneScenes = (scenes: Scene[]) =>
  scenes.map((s) => ({
    ...s,
    actions: s.actions.map((a) => {
      if (a.type === "patch") return { ...a, patch: { ...a.patch } };
      return { ...a };
    }),
  }));
const cloneHousehold = (household: HouseholdMember[]) =>
  household.map((member) => ({ ...member }));

const resetStore = () => {
  useHomeStore.setState({
    userName: seed.userName,
    profile: { ...seed.profile },
    outdoor: { ...seed.outdoor },
    indoor: { ...seed.indoor },
    rooms: cloneRooms(seed.rooms),
    devices: cloneDevices(seed.devices),
    rules: cloneRules(seed.rules),
    flows: cloneFlows(seed.flows),
    scenes: cloneScenes(seed.scenes),
    activeSceneId: seed.activeSceneId,
    lastSceneRun: seed.lastSceneRun,
    integrations: { ...seed.integrations },
    preferences: { ...seed.preferences },
    realtime: { ...seed.realtime },
    household: cloneHousehold(seed.household),
  });
};

const renderScreen = (element: React.ReactElement) => {
  let tree: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  expect(tree!.toJSON()).toBeTruthy();
  act(() => {
    tree!.unmount();
  });
};

/** Open an unmodeled device in an authenticated room with fresh administrative access. */
function openRoomSheet() {
  const [room] = seed.rooms;
  const device: Device = { id: "room-light", name: "Room light", kind: "light", roomId: room.id, isOn: false };
  const owner: HouseholdMember = { id: "room-owner", name: "Owner", role: "Owner", status: "home" };
  useHomeStore.setState({
    accountUserId: owner.id, authenticatedUserId: owner.id, activeHomeId: "home", accountHomeId: "home",
    membershipReady: true, authTaskBlockingHome: false, activeMemberId: owner.id, household: [owner],
    roomMembers: [{ memberId: owner.id, roomIds: [room.id] }], memberPermissionOverrides: [], devices: [device],
  });
  const navigation = { navigate: mockNavigate, dispatch: mockDispatch, goBack: mockGoBack } as never;
  const route = { key: "Room", name: "Room", params: { roomId: room.id } } as const;
  let tree!: ReactTestRenderer;
  act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
  act(() => { tree.root.findByType(DeviceCollectionCard).props.onLongPress(); });
  const actions: React.ComponentProps<typeof DeviceBottomSheet> = tree.root.findByType(DeviceBottomSheet).props;
  return { tree, owner, device, actions };
}

describe("App screens smoke coverage", () => {
  beforeEach(() => {
    Object.assign(mockLayout, defaultLayout);
    mockDispatch.mockClear();
    mockNavigate = jest.fn();
    mockGoBack = jest.fn();
    mockReplace = jest.fn();
    mockCanGoBack = jest.fn(() => true);
    resetStore();
  });

  it("renders AuthScreen", () => {
    renderScreen(<AuthScreen />);
  });

  it("renders PasswordRecoveryScreen", () => {
    renderScreen(<PasswordRecoveryScreen onComplete={jest.fn()} />);
  });

  it("renders the settings workspace", () => {
    renderScreen(<SettingsWorkspace />);
  });

  it("renders AutomationsScreen", () => {
    renderScreen(<AutomationsScreen />);
  });

  it("renders AutomationBuilderScreen", () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as any;
    const route = {
      key: "AutomationBuilder",
      name: "AutomationBuilder",
      params: { flowId: undefined },
    } as any;
    renderScreen(
      <AutomationBuilderScreen navigation={navigation} route={route} />,
    );
  });

  it("renders ScenesScreen", () => {
    renderScreen(<ScenesScreen />);
  });

  it.each([
    ["phone", 320, 562, false, false],
    ["tablet portrait", 834, 1194, true, false],
    ["tablet landscape", 1194, 834, true, true],
  ] as const)("fits embedded feature screens inside the %s wrapper without duplicate chrome", (_label, width, height, isTablet, isLandscape) => {
    Object.assign(mockLayout, { width, height, isTablet, isLandscape, contentWidth: Math.min(width, 920) });
    for (const [Component, id, title] of [
      [ScenesScreen, "scenes-screen-content", "Scenes"],
      [AutomationsScreen, "automations-screen-content", "Automations"],
    ] as const) {
      let tree!: ReactTestRenderer;
      act(() => { tree = renderer.create(<Component />); });
      try {
        const content = StyleSheet.flatten(tree.root.findByProps({ testID: id }).props.style);
        expect(content).toMatchObject({ flex: 1, minHeight: 0, paddingTop: 0, paddingBottom: 0 });
        const collection = tree.root.findByProps({ testID: id === "scenes-screen-content" ? "embedded-scenes-collection" : "embedded-automations-collection" });
        expect(collection.findAllByType(ScrollView).every((scroll: { props: { horizontal?: boolean } }) => scroll.props.horizontal)).toBe(true);
        expect(tree.root.findAllByType(Text).some((node: RenderedScreenNode) => node.props.children === title)).toBe(false);
      } finally {
        act(() => { tree.unmount(); });
      }
    }
  });

  it("opens scene creation from the shared Home layout", () => {
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<ScenesScreen />); });
    try {
      const create = tree.root.findAllByType(Pressable).find((node: { props: { accessibilityLabel?: string } }) => node.props.accessibilityLabel === "Create scene")!;
      expect(StyleSheet.flatten(create.props.style).minHeight).toBe(44);
      act(() => { create.props.onPress(); });
      expect(tree.root.findAllByType(ModalCard).some((node: RenderedScreenNode) => node.props.visible)).toBe(true);
      expect(tree.root.findAllByType(Text).some((node: RenderedScreenNode) => node.props.children === "Create scene")).toBe(true);
    } finally {
      act(() => { tree.unmount(); });
    }
  });

  it("uses one routine builder for new routines and device schedules", () => {
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<AutomationsScreen />); });
    try {
      const button = () => tree.root.findAllByType(Pressable).find((node: RenderedScreenNode) => node.props.accessibilityLabel === "New routine")!;
      expect(StyleSheet.flatten(button().props.style).minHeight).toBe(44);
      act(() => { button().props.onPress(); });
      expect(mockNavigate).toHaveBeenCalledWith("AutomationBuilder", {});
      act(() => { tree.update(<AutomationsScreen deviceId="lr-light" />); });
      act(() => { button().props.onPress(); });
      expect(mockNavigate).toHaveBeenCalledWith("AutomationBuilder", { deviceId: "lr-light", preset: "time" });
      const allRoutines = tree.root.findAllByType(Pressable).find((node: RenderedScreenNode) => node.props.accessibilityLabel === "All routines")!;
      act(() => { allRoutines.props.onPress(); });
      expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: expect.objectContaining({ name: "Main", params: { screen: "Automations", params: {}, pop: true } }) }));
    } finally {
      act(() => { tree.unmount(); });
    }
  });

  it("renders ManageRoomsScreen", () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as any;
    const route = { key: "ManageRooms", name: "ManageRooms" } as any;
    renderScreen(<ManageRoomsScreen navigation={navigation} route={route} />);
  });

  it("renders NotificationsScreen", () => {
    renderScreen(<NotificationsScreen />);
  });

  it("renders ProfileScreen", () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as any;
    const route = { key: "Profile", name: "Profile" } as any;
    renderScreen(<ProfileScreen navigation={navigation} route={route} />);
  });

  it("keeps the room collection scoped to its room even with a stale whole-home flag", () => {
    const [room, otherRoom] = seed.rooms;
    useHomeStore.setState({ devices: [
      { ...seed.devices[0], id: "current-room", name: "Current light", roomId: room.id },
      { ...seed.devices[0], id: "other-room", name: "Other light", roomId: otherRoom.id },
    ] });
    const navigation = { goBack: mockGoBack, navigate: mockNavigate } as never;
    const route = { key: "Room", name: "Room", params: { roomId: room.id, showAll: true } } as const;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
    try {
      expect(tree.root.findByType(DeepScreen).props.title).toBe(room.name);
      expect(tree.root.findByType(DeviceCollectionCard).props.name).toBe("Current light");
      act(() => { tree.root.findByType(DeepScreen).props.onBack(); });
      expect(mockGoBack).toHaveBeenCalledTimes(1);
    } finally {
      act(() => { tree.unmount(); });
    }
  });

  it.each([undefined, { roomId: "removed-room" }, { showAll: true }])("rejects a missing or obsolete room route with params %j", (params) => {
    const navigation = { canGoBack: () => false, dispatch: mockDispatch } as never;
    // Restored route data may predate the required roomId parameter.
    const route = { key: "Room", name: "Room", params } as React.ComponentProps<typeof RoomScreen>["route"];
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
    try {
      expect(tree.root.findByType(DeepScreen).props.title).toBe("Room unavailable");
      expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
      expect(tree.root.findAllByType(DeviceCollectionCard)).toHaveLength(0);
      expect(tree.root.findAllByProps({ accessibilityLabel: "Add a device" })).toHaveLength(0);
      act(() => { tree.root.findByType(DeepScreen).props.onBack(); });
      expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
        payload: { name: "Main", params: { screen: "Home", pop: true }, pop: true },
      }));
    } finally {
      act(() => { tree.unmount(); });
    }
  });

  it('exposes Add only to administrators and releases room controls when access changes', () => {
    const initial = useHomeStore.getState();
    useHomeStore.setState({ accountUserId: 'device-owner', authenticatedUserId: 'device-owner', accountHomeId: 'home', activeHomeId: 'home',
      activeMemberId: 'device-owner', membershipReady: true, authTaskBlockingHome: false,
      household: [{ id: 'device-owner', name: 'Owner', role: 'Owner', status: 'home' }],
      realtime: { ...initial.realtime, enabled: false, useMqtt: false },
    });
    const navigation = { goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn() } as never;
    const route = { key: 'Room', name: 'Room', params: { roomId: initial.rooms[0].id } } as const;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
    try {
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Add a device' }).length).toBeGreaterThan(0);
      act(() => { useHomeStore.setState({
        household: [{ id: 'device-owner', name: 'Guest', role: 'Guest', status: 'home' }],
        roomMembers: [{ memberId: 'device-owner', roomIds: [route.params.roomId] }],
      }); });
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Add a device' })).toHaveLength(0);
      expect(tree.root.findByType(DeepScreen).props.title).toBe(initial.rooms[0].name);
      act(() => { useHomeStore.setState({ roomMembers: [] }); });
      expect(tree.root.findByType(DeepScreen).props.title).toBe("Room unavailable");
      expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
    } finally {
      act(() => { tree.unmount(); useHomeStore.setState(initial); });
    }
  });

  it.each(["move", "lost visibility", "model registration", "new session"])(
    "releases the room sheet and rejects old actions after %s", (change) => {
      const initial = useHomeStore.getState();
      const { tree, owner, device, actions } = openRoomSheet();
      const before = useHomeStore.getState();
      try {
        expect(actions.onDelete).toBeDefined();
        act(() => {
          if (change === "move") useHomeStore.setState({ devices: [{ ...device, roomId: seed.rooms[1].id }] });
          if (change === "lost visibility") useHomeStore.setState({
            household: [{ ...owner, role: "Admin" }],
            memberPermissionOverrides: [{ memberId: owner.id, permission: "device.view", allowed: false }],
          });
          if (change === "model registration") useHomeStore.setState({ devices: [{ ...device, simulationOnly: true }] });
          if (change === "new session") useHomeStore.setState({ sessionEpoch: before.sessionEpoch + 1 });
        });
        expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
        act(() => { useHomeStore.setState(before); });
        expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
        act(() => { actions.onDelete?.(); actions.onOpenDetails(); actions.onGoToAutomations(); });
        expect(useHomeStore.getState().devices).toEqual([device]);
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockDispatch).not.toHaveBeenCalled();
      } finally {
        act(() => { tree.unmount(); useHomeStore.setState(initial); });
      }
    },
  );

  it("keeps a visible device usable after a downgrade without retaining administrative actions", () => {
    const initial = useHomeStore.getState();
    const { tree, owner, device, actions } = openRoomSheet();
    try {
      expect(actions.onDelete).toBeDefined();
      act(() => { useHomeStore.setState({ household: [{ ...owner, role: "Guest" }] }); });
      const sheet = tree.root.findByType(DeviceBottomSheet);
      expect(sheet.props.device).toEqual(device);
      expect(sheet.props.onDelete).toBeUndefined();
      expect(sheet.props.canCreateRoutines).toBe(false);
      expect(tree.root.findAllByProps({ children: "Manage device routines" })).toHaveLength(0);
      act(() => { actions.onDelete?.(); actions.onGoToAutomations(); });
      expect(useHomeStore.getState().devices).toEqual([device]);
      expect(mockDispatch).not.toHaveBeenCalled();
      act(() => { actions.onDismiss?.(); });
      expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
    } finally {
      act(() => { tree.unmount(); useHomeStore.setState(initial); });
    }
  });

  it("retains local deletion for an authorized owner and releases the deleted device", () => {
    const initial = useHomeStore.getState();
    const { tree, actions } = openRoomSheet();
    try {
      act(() => { actions.onDelete?.(); });
      expect(useHomeStore.getState().devices).toHaveLength(0);
      expect(tree.root.findAllByType(DeviceBottomSheet)).toHaveLength(0);
    } finally {
      act(() => { tree.unmount(); useHomeStore.setState(initial); });
    }
  });

  it("opens routines filtered to the current room device for a permitted member", () => {
    const initial = useHomeStore.getState();
    const { tree, owner, device } = openRoomSheet();
    try {
      act(() => { useHomeStore.setState({ household: [{ ...owner, role: "Member" }] }); });
      const sheet = tree.root.findByType(DeviceBottomSheet);
      expect(sheet.props.onDelete).toBeUndefined();
      act(() => { sheet.props.onGoToAutomations(); });
      expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
        payload: { name: "Main", params: { screen: "Automations", params: { deviceId: device.id }, pop: true }, pop: true },
      }));
    } finally {
      act(() => { tree.unmount(); useHomeStore.setState(initial); });
    }
  });

  it('keeps room devices reachable when the viewport shrinks and a final page becomes empty', () => {
    const roomId = seed.rooms[0]?.id ?? 'r1';
    const devices: Device[] = Array.from({ length: 7 }, (_, index) => ({
      id: `paged-device-${index}`, name: `Room light ${index + 1}`, kind: 'light', roomId, isOn: false,
    }));
    useHomeStore.setState({ devices, scenes: [] });
    const navigation = { goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn() } as never;
    const route = { key: 'Room', name: 'Room', params: { roomId } } as const;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
    try {
      act(() => { tree.root.findByProps({ testID: 'room-device-viewport' }).props.onLayout({ nativeEvent: { layout: { height: 240, width: 340 } } }); });
      act(() => { tree.root.findAllByType(View).find((node: { props: { testID?: string } }) => node.props.testID === 'room-device-cards')!.props.onLayout({ nativeEvent: { layout: { height: 240, width: 340 } } }); });
      expect(tree.root.findByType(FlatList).props.horizontal).toBe(true);
      expect(tree.root.findByType(FlatList).props.pagingEnabled).toBe(true);
      const pageCount = tree.root.findByType(ScrollableCardPages).props.count;
      expect(pageCount).toBeGreaterThan(1);
      for (let page = 1; page < pageCount; page += 1) {
        act(() => { tree.root.findAllByType(Pressable).find((node: RenderedScreenNode) => node.props.accessibilityLabel === 'Next Devices')!.props.onPress(); });
      }
      expect(tree.root.findByType(ScrollableCardPages).props.page).toBe(pageCount - 1);
      act(() => { useHomeStore.setState({ devices: devices.slice(0, 2) }); });
      const remainingPages = tree.root.findByType(ScrollableCardPages).props.count;
      expect(remainingPages).toBeLessThan(pageCount);
      expect(tree.root.findByType(ScrollableCardPages).props.page).toBe(remainingPages - 1);
      const currentPage = tree.root.findAllByType(View).find((node: { props: { testID?: string } }) => node.props.testID === `room-device-cards-page-${remainingPages - 1}`)!;
      const visibleCards = currentPage.findAllByType(DeviceCollectionCard);
      expect(visibleCards.length).toBeGreaterThan(0);
      const visibleDevice = devices.find((device) => device.name === visibleCards[0].props.name)!;
      act(() => { visibleCards[0].props.onOpen(); });
      expect((navigation as { navigate: jest.Mock }).navigate).toHaveBeenCalledWith('DeviceDetail', { deviceId: visibleDevice.id });
    } finally {
      act(() => { tree.unmount(); });
    }
  });

  it('creates clearly labeled daily routines and rejects stale quick actions after access changes', () => {
    const roomId = seed.rooms[0]?.id ?? 'r1';
    useHomeStore.setState({
      accountUserId: null, authenticatedUserId: null, activeHomeId: null, membershipReady: true,
      household: [{ id: 'routine-owner', name: 'Administrator', role: 'Admin', status: 'home' }],
      activeMemberId: 'routine-owner', memberPermissionOverrides: [],
    });
    const navigation = { goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn() } as never;
    const route = { key: 'Room', name: 'Room', params: { roomId } } as const;
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<RoomScreen navigation={navigation} route={route} />); });
    try {
      act(() => { tree.root.findAllByType(DeviceCollectionCard)[0].props.onLongPress(); });
      const sheet = tree.root.findByType(DeviceBottomSheet);
      expect(sheet.props.canCreateRoutines).toBe(true);
      const quickSchedule = sheet.props.onQuickSchedule;
      act(() => { quickSchedule({ hour: 21, minute: 0 }); });
      expect(alert).toHaveBeenLastCalledWith('Daily routine saved', expect.stringContaining('every day at 21:00'));
      const flows = useHomeStore.getState().flows;
      expect(flows.some((flow) => flow.triggers.some((trigger) => trigger.type === 'time' && trigger.hour === 21 && trigger.minute === 0))).toBe(true);
      act(() => { useHomeStore.setState({ memberPermissionOverrides: [{ memberId: 'routine-owner', permission: 'automation.manage', allowed: false }] }); });
      expect(tree.root.findByType(DeviceBottomSheet).props.canCreateRoutines).toBe(false);
      const shortcut = tree.root.findAllByType(Pressable).find((node: RenderedScreenNode) => node.props.accessibilityLabel === 'Create daily routine at 9:00 PM');
      expect(shortcut?.props.disabled).toBe(true);
      act(() => { quickSchedule({ hour: 7, minute: 0 }); });
      expect(useHomeStore.getState().flows).toBe(flows);
      expect(alert).toHaveBeenLastCalledWith('Routine not saved', expect.stringContaining('home access'));
    } finally {
      act(() => { tree.unmount(); });
      alert.mockRestore();
      useHomeStore.setState({ activeMemberId: seed.activeMemberId, memberPermissionOverrides: seed.memberPermissionOverrides });
    }
  });
});
