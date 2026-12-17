import React from "react";
import renderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { TextInput } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../app/AppNavigator";
import Pressable from "../../components/Pressable";
import AutomationBuilderScreen from "../AutomationBuilderScreen";
import { RoutineStepEditor } from "./RoutineStepEditor";
import { RoutineSectionCard } from "./RoutineSectionCard";
import { selectRoutines } from "../../store/routines";
import {
  useHomeStore,
  type AutomationFlow,
  type AutomationRule,
  type Device,
} from "../../store/useHomeStore";

jest.mock("@expo/vector-icons/Ionicons", () => require("react-native").View);
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));

const seed = useHomeStore.getState();
const device: Device = {
  id: "test-light",
  kind: "light",
  name: "Pendant",
  roomId: "test-room",
  isOn: false,
};
const rule: AutomationRule = {
  id: "legacy",
  name: "Evening lights",
  enabled: true,
  trigger: { type: "time", hour: 20, minute: 15 },
  action: { type: "toggle", deviceId: device.id, on: true },
};
const flow: AutomationFlow = {
  id: "flow",
  name: "Arrival",
  enabled: false,
  triggers: [{ type: "presence", memberId: "test-owner", status: "home" }],
  conditions: [{ type: "day", days: ["Mon"] }],
  actions: [
    { type: "notify", message: "Welcome" },
    { type: "delay", seconds: 30 },
    { type: "toggle", deviceId: device.id, on: true },
  ],
};
const goBack = jest.fn();
type Props = NativeStackScreenProps<RootStackParamList, "AutomationBuilder">;

/** Supply the existing route contract without mocking the routine store or its legacy adapter. */
function builder(params: RootStackParamList["AutomationBuilder"]) {
  return (
    <AutomationBuilderScreen
      navigation={{ goBack } as unknown as Props["navigation"]}
      route={{ key: "test", name: "AutomationBuilder", params }}
    />
  );
}

/** Invoke the labeled custom control once rather than matching duplicate native hosts. */
function press(tree: ReactTestRenderer, label: string) {
  const control = tree.root.findAllByType(Pressable).find(
    (node: {
      props: {
        accessibilityLabel?: string;
        onPress: () => void;
        value?: string;
      };
    }) => node.props.accessibilityLabel === label,
  );
  expect(control).toBeDefined();
  act(() => {
    control!.props.onPress();
  });
}

describe("unified routine builder", () => {
  let tree: ReactTestRenderer;
  beforeEach(() => {
    goBack.mockClear();
    useHomeStore.setState({
      ...seed,
      accountUserId: null,
      activeMemberId: "test-owner",
      household: [
        { id: "test-owner", name: "Owner", role: "Owner", status: "home" },
      ],
      rooms: [{ id: "test-room", name: "Living" }],
      devices: [device],
      rules: [rule],
      flows: [flow],
      scenes: [],
    });
  });
  afterEach(() => {
    if (tree) act(() => tree.unmount());
    useHomeStore.setState(seed);
  });

  it('searches repeated fixtures by the current bathroom and keeps the saved routine title', async () => {
    const fixtures = [
      { ...device, name: 'Bathroom ceiling light' },
      { ...device, id: 'other-light', roomId: 'other-room', name: 'Bathroom ceiling light' },
    ];
    useHomeStore.setState({ devices: fixtures, rooms: [
      { id: 'test-room', name: 'Southwest bathroom' }, { id: 'other-room', name: 'Northeast bathroom' },
    ] });
    act(() => { tree = renderer.create(builder({ routineId: 'rule:legacy' })); });
    press(tree, 'Do');
    press(tree, 'Edit action 1: Southwest bathroom · Bathroom ceiling light on');
    act(() => tree.root.findByProps({ accessibilityLabel: 'Find device' }).props.onChangeText('northeast'));
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Device: Southwest bathroom · Bathroom ceiling light' })).toHaveLength(0);
    press(tree, 'Device: Northeast bathroom · Bathroom ceiling light');
    press(tree, 'Save routine step');
    await act(async () => { press(tree, 'Save routine'); });
    const saved = selectRoutines(useHomeStore.getState()).find(routine => routine.id === 'rule:legacy');
    expect(saved).toMatchObject({ name: rule.name, actions: [{ deviceId: 'other-light' }] });
    expect(useHomeStore.getState().devices).toEqual(fixtures);
  });

  it("edits a legacy schedule in the common builder and preserves every step", async () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    act(() => {
      tree.root
        .findByProps({ accessibilityLabel: "Routine name" })
        .props.onChangeText("Evening comfort");
    });
    await act(async () => { press(tree, "Save routine"); });
    const saved = selectRoutines(useHomeStore.getState()).find(
      (routine) => routine.id === "rule:legacy",
    )!;
    expect(saved.name).toBe("Evening comfort");
    expect(saved.triggers).toEqual([rule.trigger]);
    expect(saved.actions).toEqual([rule.action]);
    expect(useHomeStore.getState().rules).toEqual([]);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it("adds a condition to a legacy schedule without creating a second runnable record", async () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    press(tree, "Add conditions");
    press(tree, "Add condition");
    act(() => {
      tree.root
        .findByType(RoutineStepEditor)
        .props.onSave({ type: "day", days: ["Sat", "Sun"] });
    });
    await act(async () => { press(tree, "Save routine"); });
    const all = selectRoutines(useHomeStore.getState());
    expect(all).toHaveLength(2);
    expect(
      all.find((routine) => routine.id === "rule:legacy")?.conditions,
    ).toEqual([{ type: "day", days: ["Sat", "Sun"] }]);
  });

  it("retains backward-compatible flow routes and deliberate action ordering", async () => {
    act(() => {
      tree = renderer.create(builder({ flowId: "flow" }));
    });
    press(tree, "Do");
    press(tree, "Move action 3 earlier");
    await act(async () => { press(tree, "Save routine"); });
    expect(
      selectRoutines(useHomeStore.getState()).find(
        (routine) => routine.id === "flow:flow",
      )?.actions,
    ).toEqual([flow.actions[0], flow.actions[2], flow.actions[1]]);
  });

  it("opens a device schedule as a prefilled routine and saves it through the same API", async () => {
    act(() => {
      tree = renderer.create(builder({ deviceId: device.id, preset: "time" }));
    });
    expect(
      tree.root.findAllByType(TextInput).find(
        (node: {
          props: {
            accessibilityLabel?: string;
            onPress: () => void;
            value?: string;
          };
        }) => node.props.accessibilityLabel === "Routine name",
      )?.props.value,
    ).toBe("Pendant schedule");
    await act(async () => { press(tree, "Save routine"); });
    const created = selectRoutines(useHomeStore.getState()).find(
      (routine) => routine.name === "Pendant schedule",
    )!;
    expect(created.triggers).toEqual([{ type: "time", hour: 7, minute: 0 }]);
    expect(created.actions).toEqual([
      { type: "toggle", deviceId: device.id, on: true },
    ]);
  });

  it("requires an explicit second action to delete and leaves records untouched on cancel", async () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    press(tree, "Delete routine");
    expect(selectRoutines(useHomeStore.getState())).toHaveLength(2);
    press(tree, "Keep routine");
    press(tree, "Delete routine");
    await act(async () => { press(tree, "Confirm delete routine"); });
    expect(selectRoutines(useHomeStore.getState())).toHaveLength(1);
  });

  it("does not overwrite unsaved draft values when a device state update arrives", () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    act(() => {
      tree.root
        .findByProps({ accessibilityLabel: "Routine name" })
        .props.onChangeText("My unsaved name");
      useHomeStore.setState({ devices: [{ ...device, isOn: true }] });
    });
    expect(
      tree.root.findByProps({ accessibilityLabel: "Routine name" }).props.value,
    ).toBe("My unsaved name");
  });

  it("preserves the draft while paging through focused routine chapters", async () => {
    act(() => { tree = renderer.create(builder({ routineId: "rule:legacy" })); });
    act(() => tree.root.findByProps({ accessibilityLabel: "Routine name" }).props.onChangeText("Evening retreat"));
    press(tree, "Next routine sections");
    expect(tree.root.findAllByProps({ accessibilityLabel: "Routine name" })).toHaveLength(0);
    expect(tree.root.findByProps({ accessibilityLabel: "Add trigger" })).toBeTruthy();
    press(tree, "Do");
    expect(tree.root.findByProps({ accessibilityLabel: "Add action" })).toBeTruthy();
    press(tree, "Overview");
    expect(tree.root.findByProps({ accessibilityLabel: "Routine name" }).props.value).toBe("Evening retreat");
    await act(async () => { press(tree, "Save routine"); });
    expect(selectRoutines(useHomeStore.getState()).find((routine) => routine.id === "rule:legacy")?.name).toBe("Evening retreat");
  });
  it.each([
    { accountUserId: "other-user" },
    { accountHomeId: "other-home" },
    { authenticatedUserId: "other-auth-user" },
    { activeHomeId: "other-home" },
    { activeMemberId: "other-member" },
    { sessionEpoch: seed.sessionEpoch + 1 },
  ])(
    "rejects a stale new-routine save after identity changes: %j",
    (change) => {
      act(() => {
        tree = renderer.create(
          builder({ deviceId: device.id, preset: "time" }),
        );
      });
      const staleSave = tree.root
        .findAllByType(Pressable)
        .find(
          (node: {
            props: { accessibilityLabel?: string; onPress: () => void };
          }) => node.props.accessibilityLabel === "Save routine",
        )!.props.onPress;
      act(() => {
        useHomeStore.setState(change);
      });
      act(() => {
        staleSave();
      });
      expect(selectRoutines(useHomeStore.getState())).toHaveLength(2);
      expect(goBack).not.toHaveBeenCalled();
      expect(
        tree.root.findByProps({ accessibilityLabel: "Save routine" }).props
          .disabled,
      ).toBe(true);
    },
  );

  it("latches a home change even when IDs return before the next render", () => {
    act(() => {
      tree = renderer.create(builder({ deviceId: device.id, preset: "time" }));
    });
    const staleSave = tree.root.findByProps({
      accessibilityLabel: "Save routine",
    }).props.onPress;
    act(() => {
      useHomeStore.setState({ activeHomeId: "other" });
      useHomeStore.setState({ activeHomeId: seed.activeHomeId });
    });
    act(() => {
      staleSave();
    });
    expect(selectRoutines(useHomeStore.getState())).toHaveLength(2);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("rejects a confirmed deletion after a home change with a colliding routine ID", () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    press(tree, "Delete routine");
    const staleDelete = tree.root.findByProps({
      accessibilityLabel: "Confirm delete routine",
    }).props.onPress;
    act(() => {
      useHomeStore.setState({
        activeHomeId: "another-home",
        rules: [{ ...rule, name: "Other home's evening" }],
      });
    });
    act(() => {
      staleDelete();
    });
    expect(useHomeStore.getState().rules[0].name).toBe("Other home's evening");
    expect(goBack).not.toHaveBeenCalled();
  });

  it("rechecks management permission when a previously allowed save callback runs", () => {
    act(() => {
      tree = renderer.create(builder({ routineId: "rule:legacy" }));
    });
    const staleSave = tree.root.findByProps({
      accessibilityLabel: "Save routine",
    }).props.onPress;
    act(() => {
      useHomeStore.setState({
        household: [
          { id: "test-owner", name: "Guest", role: "Guest", status: "home" },
        ],
        roomMembers: [{ memberId: "test-owner", roomIds: ["test-room"] }],
      });
    });
    act(() => {
      staleSave();
    });
    expect(useHomeStore.getState().rules).toEqual([rule]);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("checks the draft's current device visibility before adding a new routine", () => {
    act(() => {
      tree = renderer.create(builder({ deviceId: device.id, preset: "time" }));
    });
    const staleSave = tree.root.findByProps({
      accessibilityLabel: "Save routine",
    }).props.onPress;
    act(() => {
      useHomeStore.setState({ devices: [] });
    });
    act(() => {
      staleSave();
    });
    expect(selectRoutines(useHomeStore.getState())).toHaveLength(2);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("retains a removed device step for deliberate replacement and saves its repair paused", async () => {
    const replacement: Device = { ...device, id: 'replacement', name: 'New pendant' };
    useHomeStore.setState({ devices: [replacement], flows: [] });
    act(() => { tree = renderer.create(builder({ routineId: 'rule:legacy' })); });
    expect(tree.root.findByProps({ accessibilityLabel: 'Routine name' }).props.value).toBe(rule.name);
    expect(tree.root.findByProps({ accessibilityLabel: 'Save routine' }).props.disabled).toBe(true);
    expect(tree.root.findAllByProps({ testID: 'routine-review-notice' }).length).toBeGreaterThan(0);
    press(tree, 'Do');
    const section = tree.root.findByType(RoutineSectionCard);
    expect(section.props.descriptions).toEqual(['Unavailable device on']);
    expect(useHomeStore.getState().rules[0].action).toEqual(rule.action);
    act(() => { section.props.onEdit(0); });
    act(() => { tree.root.findByType(RoutineStepEditor).props.onSave({ type: 'toggle', deviceId: replacement.id, on: true }); });
    expect(tree.root.findByProps({ accessibilityLabel: 'Save routine' }).props.disabled).toBe(false);
    await act(async () => { press(tree, 'Save routine'); });
    const repaired = selectRoutines(useHomeStore.getState()).find((routine) => routine.id === 'rule:legacy')!;
    expect(repaired.enabled).toBe(false);
    expect(repaired.triggers).toEqual([rule.trigger]);
    expect(repaired.actions).toEqual([{ type: 'toggle', deviceId: replacement.id, on: true }]);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it("retains invalid scene actions until the user repairs or replaces their scene", async () => {
    const movedDevice: Device = { ...device, roomId: 'new-room' };
    const invalidScene = { id: 'room-scene', name: 'Room mood', roomId: 'test-room', actions: [{ type: 'toggle' as const, deviceId: device.id, on: true }] };
    const healthyScene = { ...invalidScene, id: 'whole-home', name: 'Home mood', scope: 'home' as const, roomId: '' };
    useHomeStore.setState({
      devices: [movedDevice], rooms: [...useHomeStore.getState().rooms, { id: 'new-room', name: 'Bedroom' }],
      rules: [], scenes: [invalidScene, healthyScene],
      flows: [{ ...flow, enabled: true, actions: [{ type: 'run-scene', sceneId: invalidScene.id }, { type: 'notify', message: 'Keep this step' }] }],
    });
    act(() => { tree = renderer.create(builder({ routineId: 'flow:flow' })); });
    expect(tree.root.findByProps({ accessibilityLabel: 'Save routine' }).props.disabled).toBe(true);
    press(tree, 'Do');
    const section = tree.root.findByType(RoutineSectionCard);
    expect(section.props.descriptions).toHaveLength(2);
    act(() => { section.props.onEdit(0); });
    act(() => { tree.root.findByType(RoutineStepEditor).props.onSave({ type: 'run-scene', sceneId: healthyScene.id }); });
    await act(async () => { press(tree, 'Save routine'); });
    const repaired = selectRoutines(useHomeStore.getState()).find((routine) => routine.id === 'flow:flow')!;
    expect(repaired.enabled).toBe(false);
    expect(repaired.actions).toEqual([{ type: 'run-scene', sceneId: healthyScene.id }, { type: 'notify', message: 'Keep this step' }]);
    expect(repaired.triggers).toEqual(flow.triggers);
    expect(repaired.conditions).toEqual(flow.conditions);
    expect(useHomeStore.getState().scenes[0]).toEqual(invalidScene);
  });
  it('does not re-enable a routine paused and repaired while its older editor stayed open', () => {
    const currentFlow = { ...flow, enabled: true };
    useHomeStore.setState({ flows: [currentFlow], rules: [] });
    act(() => { tree = renderer.create(builder({ routineId: 'flow:flow' })); });
    act(() => { useHomeStore.setState({ flows: [{ ...currentFlow, enabled: false }], devices: [] }); });
    act(() => { useHomeStore.setState({ devices: [device] }); });
    press(tree, 'Save routine');
    expect(useHomeStore.getState().flows[0].enabled).toBe(false);
    expect(goBack).not.toHaveBeenCalled();
    expect(JSON.stringify(tree.toJSON())).toContain('This routine changed while you were editing');
  });

});
