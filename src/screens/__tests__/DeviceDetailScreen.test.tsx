import React from "react";
import renderer, { act, type ReactTestRenderer } from "react-test-renderer";
import DeviceDetailScreen from "../DeviceDetailScreen";
import { ScrollView, Text } from "react-native";
import DeviceEditModal from "../device-detail/DeviceEditModal";
import ModalActionRow from "../../components/ModalActionRow";
import Pressable from "../../components/Pressable";
import { deviceClient } from "../../services/deviceClient";
import { useHomeStore } from "../../store/useHomeStore";
import { createDefaultDevicePlacement } from '../../../packages/home-scene/src/devicePlacement';

/** The rendered node fields needed to select a room through its visible label. */
type RenderedDeviceNode = {
  props: { children?: React.ReactNode; onPress: () => void };
  findAllByType: (component: unknown) => RenderedDeviceNode[];
};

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

jest.mock("lottie-react-native", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockLottieView(props: any) {
    return <View {...props} />;
  };
});

jest.mock("../../components/RadialDial", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockRadialDial(props: any) {
    return <View {...props} />;
  };
});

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

jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

describe("DeviceDetailScreen", () => {
  beforeEach(() => {
    act(() => {
      useHomeStore.setState({
        rooms: [{ id: "r1", name: "Kitchen" }],
        devices: [
          {
            id: "d1",
            name: "Coffee",
            kind: "coffee",
            roomId: "r1",
            isOn: false,
          },
        ],
        indoor: { tempC: 22, label: "Indoor" },
      });
    });
  });

  it.each(["Guest", "Tenant", "Member", "new session"] as const)(
    "invalidates an open administrator editor and retained actions on changing to %s",
    (next) => {
      const original = useHomeStore.getState();
      const navigation = { goBack: jest.fn(), navigate: jest.fn() };
      const route = { key: "DeviceDetail", name: "DeviceDetail", params: { deviceId: "d1" } } as never;
      const send = jest.spyOn(deviceClient, "sendCommand");
      useHomeStore.setState({
        accountUserId: "person", authenticatedUserId: "person", accountHomeId: "home", activeHomeId: "home",
        membershipReady: true, activeMemberId: "person",
        household: [{ id: "person", userId: "person", name: "Person", role: "Admin", status: "home" }],
        roomMembers: [{ memberId: "person", roomIds: ["r1"] }], memberPermissionOverrides: [],
      });
      let tree!: ReactTestRenderer;
      act(() => { tree = renderer.create(<DeviceDetailScreen navigation={navigation as never} route={route} />); });
      try {
        act(() => tree.root.findByProps({ testID: "device-options-button" }).props.onPress());
        const { onSave, onDelete, visible } = tree.root.findByType(DeviceEditModal).props;
        expect(visible).toBe(true);
        act(() => {
          if (next === "new session") useHomeStore.setState({ sessionEpoch: original.sessionEpoch + 1 });
          else useHomeStore.setState((state) => ({ household: state.household.map((member) => ({ ...member, role: next })) }));
        });
        expect(tree.root.findByType(DeviceEditModal).props.visible).toBe(false);
        if (next !== "new session") {
          expect(tree.root.findAllByProps({ testID: "device-options-button" })).toHaveLength(0);
          expect(tree.root.findByType(DeviceEditModal).props.canSave).toBe(false);
        }
        act(() => { onSave(); onDelete(); });
        expect(send).not.toHaveBeenCalled();
        expect(navigation.goBack).not.toHaveBeenCalled();
        expect(useHomeStore.getState().devices).toEqual(original.devices);
      } finally {
        act(() => tree.unmount());
        useHomeStore.setState(original);
        send.mockRestore();
      }
    },
  );

  it("opens the edit panel when the options button is pressed", () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as any;
    const route = {
      key: "DeviceDetail",
      name: "DeviceDetail",
      params: { deviceId: "d1" },
    } as any;

    let tree: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <DeviceDetailScreen navigation={navigation} route={route} />,
      );
    });
    const button = tree.root.findByProps({ testID: "device-options-button" });
    act(() => button.props.onPress());

    const editCard = tree.root.findByProps({ testID: "device-edit-card" });
    expect(editCard).toBeTruthy();
    act(() => {
      tree.unmount();
    });
  });

  it("keeps edit actions outside long room fields and saves the selected room", async () => {
    useHomeStore.setState({ rooms: Array.from({ length: 30 }, (_, index) => ({ id: `r${index + 1}`, name: `Room ${index + 1}` })) });
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as never;
    const route = { key: "DeviceDetail", name: "DeviceDetail", params: { deviceId: "d1" } } as never;
    const send = jest.spyOn(deviceClient, "sendCommand");
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<DeviceDetailScreen navigation={navigation} route={route} />); });
    try {
      act(() => tree.root.findByProps({ testID: "device-options-button" }).props.onPress());
      const editor = tree.root.findByType(DeviceEditModal);
      const fields = editor.findByType(ScrollView);
      expect(fields.props.keyboardShouldPersistTaps).toBe("handled");
      expect(fields.findAllByType(ModalActionRow)).toHaveLength(0);
      act(() => fields.findByProps({ accessibilityLabel: "Device name" }).props.onChangeText("Morning coffee"));
      const lastRoom = fields.findAllByType(Pressable).find((node: RenderedDeviceNode) =>
        node.findAllByType(Text).some((text: RenderedDeviceNode) => text.props.children === "Room 30"));
      expect(lastRoom).toBeTruthy();
      act(() => lastRoom!.props.onPress());
      const save = editor.findByType(ModalActionRow).props.actions.find((action: { label: string }) => action.label === "Save");
      await act(async () => { save.onPress(); });
      expect(send).toHaveBeenCalledWith({ op: "set-properties", deviceId: "d1", changes: { name: "Morning coffee", roomId: "r30" } });
      expect(tree.root.findByType(DeviceEditModal).props.visible).toBe(false);
    } finally {
      act(() => tree.unmount());
      send.mockRestore();
    }
  });

  it.each([
    { modelPlacement: createDefaultDevicePlacement('master-bedside-left', 'living') },
    { modelDeviceId: 'placed-12500000-0000-4000-8000-000000000001' },
  ])('hides legacy metadata editing for a persisted placement or its protected identity: %j', (placement) => {
    useHomeStore.setState((state) => ({ devices: state.devices.map((device) => ({ ...device, ...placement, simulationOnly: true })) }));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as never;
    const route = { key: 'DeviceDetail', name: 'DeviceDetail', params: { deviceId: 'd1' } } as never;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<DeviceDetailScreen navigation={navigation} route={route} />); });
    try {
      expect(tree.root.findAllByProps({ testID: 'device-options-button' })).toHaveLength(0);
      expect(tree.root.findByType(DeviceEditModal).props.visible).toBe(false);
      expect(tree.root.findByType(DeviceEditModal).props.canSave).toBe(false);
    } finally { act(() => tree.unmount()); }
  });

  it('rejects stale rename, room move and local deletion callbacks after placement becomes authoritative', () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    const route = { key: 'DeviceDetail', name: 'DeviceDetail', params: { deviceId: 'd1' } } as never;
    const send = jest.spyOn(deviceClient, 'sendCommand');
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<DeviceDetailScreen navigation={navigation as never} route={route} />); });
    try {
      act(() => tree.root.findByProps({ testID: 'device-options-button' }).props.onPress());
      const editor = tree.root.findByType(DeviceEditModal);
      act(() => {
        editor.props.onChangeDraftName('Unsaved rename');
        editor.props.onChangeDraftRoomId('another-room');
      });
      const { onSave, onDelete } = tree.root.findByType(DeviceEditModal).props;
      act(() => {
        useHomeStore.setState((state) => ({ devices: state.devices.map((device) => ({ ...device,
          simulationOnly: true, modelPlacement: createDefaultDevicePlacement('master-bedside-left', 'living') })) }));
      });
      act(() => { onSave(); onDelete(); });
      expect(send).not.toHaveBeenCalled();
      expect(useHomeStore.getState().devices[0]).toEqual(expect.objectContaining({ id: 'd1', name: 'Coffee', roomId: 'r1' }));
      expect(navigation.goBack).not.toHaveBeenCalled();
      expect(tree.root.findByType(DeviceEditModal).props.visible).toBe(false);
    } finally {
      act(() => tree.unmount());
      send.mockRestore();
    }
  });

  it('preserves the existing authored-fixture editor', () => {
    useHomeStore.setState((state) => ({ devices: state.devices.map((device) => ({ ...device,
      modelDeviceId: 'living-light', simulationOnly: true, modelPlacement: null })) }));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as never;
    const route = { key: 'DeviceDetail', name: 'DeviceDetail', params: { deviceId: 'd1' } } as never;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<DeviceDetailScreen navigation={navigation} route={route} />); });
    try {
      act(() => tree.root.findByProps({ testID: 'device-options-button' }).props.onPress());
      expect(tree.root.findByType(DeviceEditModal).props.visible).toBe(true);
    } finally { act(() => tree.unmount()); }
  });

});
