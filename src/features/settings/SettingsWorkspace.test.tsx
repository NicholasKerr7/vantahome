import React from "react";
import { Alert, ScrollView, Switch, Text, TextInput } from "react-native";
import renderer, { act, type ReactTestRenderer } from "react-test-renderer";
import SettingsWorkspace from "./SettingsWorkspace";
import Pressable from "../../components/Pressable";
import { useHomeStore } from "../../store/useHomeStore";

const mockNavigate = jest.fn();
const mockActivity = jest.fn();
const mockBootstrap = jest.fn(async (_home: string, _expectedUserId?: string): Promise<void> => undefined);
const mockUnsubscribe = jest.fn();
let mockDevelopmentTools = true;

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("@expo/vector-icons/Ionicons", () => require("react-native").View);
jest.mock("../../services/supabaseClient", () => ({ supabase: null }));
jest.mock("../../services/cloudRegistry", () => ({ bootstrapHome: (home: string, expectedUserId?: string) => mockBootstrap(home, expectedUserId) }));
jest.mock("../../services/deviceClient", () => ({ deviceClient: {
  subscribeConnection: () => mockUnsubscribe,
  subscribeRetry: () => mockUnsubscribe,
} }));
jest.mock("../../components/command-feedback/CommandActivityContext", () => ({
  useCommandActivityLauncher: () => ({ count: 4, open: mockActivity }),
}));
jest.mock("../../config/runtimeMode", () => ({ runtimePolicy: {
  mode: "demo", allowUnauthenticatedDemo: true, get allowDirectMqtt() { return mockDevelopmentTools; },
} }));

const seed = useHomeStore.getState();
type TestNode = { props: { accessibilityLabel?: string; children?: unknown; disabled?: boolean; onPress: () => void; onValueChange: (value: boolean) => void; onChangeText: (value: string) => void } };

/** Find the same accessible action exposed to a screen reader. */
function action(tree: ReactTestRenderer, label: string) {
  return tree.root.findAllByType(Pressable).find((node: TestNode) => node.props.accessibilityLabel === label)!;
}

/** Build the settings workspace with isolated local data and no device transport. */
function renderWorkspace(initialCategory?: "development") {
  let tree!: ReactTestRenderer;
  act(() => { tree = renderer.create(<SettingsWorkspace initialCategory={initialCategory} />); });
  return tree;
}

describe("architectural settings workspace", () => {
  let tree: ReactTestRenderer | undefined;
  let alert: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    mockDevelopmentTools = true;
    mockBootstrap.mockResolvedValue(undefined);
    alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    useHomeStore.setState({ ...seed, profile: { ...seed.profile, homeName: "Test home" }, preferences: { haptics: true, notifications: true }, realtime: { ...seed.realtime, enabled: false, useMqtt: false, wsUrl: "" } });
  });
  afterEach(() => {
    if (tree) act(() => { tree?.unmount(); });
    tree = undefined;
    alert.mockRestore();
  });

  it("opens the saved profile preferences directly and keeps the current settings page on return", () => {
    tree = renderWorkspace();
    act(() => { action(tree!, "About settings").props.onPress(); });
    expect(action(tree, "About settings").props["aria-pressed"]).toBe(true);
    expect(action(tree, "Home settings").props["aria-pressed"]).toBe(false);
    expect(action(tree, "Feel settings").props["aria-pressed"]).toBeUndefined();
    act(() => { action(tree!, "Feel settings").props.onPress(); });
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("Profile", { section: "preferences" });
    expect(tree.root.findAllByType(Switch)).toHaveLength(0);
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(0);
    expect(tree.root.findByProps({ accessibilityLabel: "Appearance: Vanta violet" })).toBeTruthy();
  });

  it('rejects retained preference and connection callbacks after the account scope changes', () => {
    tree = renderWorkspace();
    const retainedPreference = action(tree, 'Feel settings').props.onPress;
    act(() => { action(tree!, 'Tools settings').props.onPress(); });
    const retainedConnection = tree.root.findByType(TextInput).props.onChangeText;
    act(() => { useHomeStore.setState({ sessionEpoch: seed.sessionEpoch + 1 }); });
    act(() => { retainedPreference(); retainedConnection('ws://old-session'); });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(useHomeStore.getState().realtime.wsUrl).toBe('');
  });

  it('rejects a retained settings callback after the workspace closes', () => {
    tree = renderWorkspace();
    const retainedPreference = action(tree, 'Feel settings').props.onPress;
    act(() => { tree!.unmount(); });
    tree = undefined;
    act(() => { retainedPreference(); });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("preserves profile, integrations and both activity destinations", () => {
    tree = renderWorkspace();
    act(() => { action(tree!, "Edit profile").props.onPress(); });
    expect(mockNavigate).toHaveBeenLastCalledWith("Profile");
    act(() => { action(tree!, "Voice settings").props.onPress(); });
    expect(action(tree!, "Open voice and integrations")).toBeUndefined();
    expect(mockNavigate).toHaveBeenLastCalledWith("Integrations");
    act(() => { action(tree!, "Activity settings").props.onPress(); });
    act(() => { action(tree!, "Open command activity").props.onPress(); });
    expect(mockActivity).toHaveBeenCalledTimes(1);
    act(() => { action(tree!, "View activity log").props.onPress(); });
    expect(mockNavigate).toHaveBeenLastCalledWith("AuditLog");
  });

  it("keeps personal settings while removing administrator cards for a room assignee", () => {
    useHomeStore.setState({ activeMemberId: 'tenant', household: [{ id: 'tenant', name: 'Tenant', role: 'Tenant', status: 'home' }] });
    tree = renderWorkspace();
    expect(action(tree!, 'Edit profile')).toBeTruthy();
    expect(action(tree!, 'Initialize cloud home')).toBeUndefined();
    expect(action(tree!, 'Voice settings')).toBeUndefined();
    expect(action(tree!, 'Tools settings')).toBeUndefined();
    expect(action(tree!, 'Weather settings')).toBeUndefined();
    act(() => { action(tree!, 'Activity settings').props.onPress(); });
    expect(mockActivity).toHaveBeenCalledTimes(1);
    expect(action(tree!, 'Open command activity')).toBeUndefined();
    expect(action(tree!, 'View activity log')).toBeUndefined();
  });

  it("exposes property weather only to a verified Owner and removes it immediately after revocation", () => {
    useHomeStore.setState({ authenticatedUserId: 'owner', accountUserId: 'owner', activeHomeId: 'home', accountHomeId: 'home', membershipReady: true,
      activeMemberId: 'owner', household: [{ id: 'owner', name: 'Owner', role: 'Owner', status: 'home' }] });
    tree = renderWorkspace();
    expect(action(tree, 'Weather settings')).toBeTruthy();
    act(() => { action(tree!, 'Weather settings').props.onPress(); });
    act(() => { useHomeStore.setState({ household: [{ id: 'owner', name: 'Admin', role: 'Admin', status: 'home' }] }); });
    expect(action(tree!, 'Weather settings')).toBeUndefined();
    expect(action(tree!, 'Edit profile')).toBeTruthy();
  });

  it("replaces an open administrative category and rejects its retained callback after role revocation", () => {
    tree = renderWorkspace();
    const retainedOpen = action(tree!, 'Voice settings').props.onPress;
    act(() => { action(tree!, 'Activity settings').props.onPress(); });
    act(() => { useHomeStore.setState({ activeMemberId: 'tenant', household: [{ id: 'tenant', name: 'Tenant', role: 'Tenant', status: 'home' }] }); });
    expect(action(tree!, 'Voice settings')).toBeUndefined();
    expect(action(tree!, 'Edit profile')).toBeTruthy();
    act(() => { retainedOpen(); });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("starts a Bridge request at Connection and returns from keyboard editing", () => {
    tree = renderWorkspace("development");
    const endpoint = tree.root.findByType(TextInput);
    expect(endpoint.props.accessibilityLabel).toBe("WebSocket endpoint");
    act(() => { endpoint.props.onFocus(); });
    expect(action(tree, "Home settings")).toBeUndefined();
    act(() => { action(tree!, "Done").props.onPress(); });
    expect(action(tree, "Home settings")).toBeTruthy();
    act(() => { action(tree!, "Next connection page").props.onPress(); });
    act(() => { tree!.update(<SettingsWorkspace key="next-bridge" initialCategory="development" />); });
    expect(tree.root.findByType(TextInput).props.accessibilityLabel).toBe("WebSocket endpoint");
  });

  it("keeps personal settings reachable when access is lost during endpoint editing", () => {
    tree = renderWorkspace("development");
    const endpoint = tree.root.findByType(TextInput).props;
    act(() => { endpoint.onFocus(); });
    act(() => { useHomeStore.setState({ activeMemberId: "", household: [] }); });
    expect(action(tree, "Tools settings")).toBeUndefined();
    expect(action(tree, "Home settings")).toBeTruthy();
    expect(action(tree, "Edit profile")).toBeTruthy();
    act(() => { endpoint.onChangeText('ws://revoked'); });
    expect(useHomeStore.getState().realtime.wsUrl).toBe('');
  });

  it("keeps all existing development controls on short connection pages", () => {
    tree = renderWorkspace();
    act(() => { action(tree!, "Tools settings").props.onPress(); });
    const switches = tree.root.findAllByType(Switch);
    act(() => { switches.find((node: TestNode) => node.props.accessibilityLabel === "Enable realtime")!.props.onValueChange(true); });
    act(() => { switches.find((node: TestNode) => node.props.accessibilityLabel === "Use MQTT bridge")!.props.onValueChange(true); });
    act(() => { tree!.root.findByType(TextInput).props.onChangeText("ws://localhost:9000"); });
    expect(useHomeStore.getState().realtime).toMatchObject({ enabled: true, useMqtt: true, wsUrl: "ws://localhost:9000" });
    for (let page = 1; page < 4; page += 1) {
      act(() => { action(tree!, "Next connection page").props.onPress(); });
      expect(tree.root.findAllByType(ScrollView)).toHaveLength(0);
    }
    expect(action(tree, "Next connection page").props.disabled).toBe(true);
    expect(tree.root.findAllByType(Text).some((node: TestNode) => String(node.props.children).includes("Never expose an anonymous MQTT broker"))).toBe(true);
  });

  it("does not expose development controls in restricted runtime modes", () => {
    mockDevelopmentTools = false;
    tree = renderWorkspace("development");
    expect(action(tree, "Edit profile")).toBeTruthy();
    expect(action(tree, "Tools settings")).toBeUndefined();
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it("starts cloud setup once and reports the existing outcome", async () => {
    let finish!: () => void;
    mockBootstrap.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    tree = renderWorkspace();
    const start = action(tree, "Initialize cloud home").props.onPress;
    act(() => { start(); start(); });
    expect(mockBootstrap).toHaveBeenCalledTimes(1);
    expect(mockBootstrap).toHaveBeenCalledWith("Test home", undefined);
    await act(async () => { finish(); });
    expect(alert).toHaveBeenCalledWith("Cloud home ready", expect.any(String));
  });

  it('binds cloud setup to the current authenticated account during token lookup', async () => {
    useHomeStore.setState({ authenticatedUserId: 'owner', accountUserId: 'owner', activeHomeId: 'home', accountHomeId: 'home', membershipReady: true,
      activeMemberId: 'owner', household: [{ id: 'owner', userId: 'owner', name: 'Owner', role: 'Owner', status: 'home' }] });
    tree = renderWorkspace();
    await act(async () => { action(tree!, 'Initialize cloud home').props.onPress(); });
    expect(mockBootstrap).toHaveBeenCalledWith('Test home', 'owner');
  });

  it("ignores cloud feedback after the account session changes", async () => {
    let finish!: () => void;
    mockBootstrap.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    tree = renderWorkspace();
    act(() => { action(tree!, "Initialize cloud home").props.onPress(); });
    act(() => { useHomeStore.setState({ sessionEpoch: seed.sessionEpoch + 1 }); });
    await act(async () => { finish(); });
    expect(alert).not.toHaveBeenCalled();
  });

  it("shows a fixed recoverable cloud error without exposing service details", async () => {
    mockBootstrap.mockRejectedValue(new Error("private provider details"));
    tree = renderWorkspace();
    await act(async () => { action(tree!, "Initialize cloud home").props.onPress(); });
    expect(alert).toHaveBeenCalledWith("Cloud setup unavailable", expect.not.stringContaining("private provider"));
  });
});
