import React from "react";
import { Alert, Text, TextInput } from "react-native";
import renderer, { act, type ReactTestRenderer } from "react-test-renderer";
import ProfileScreen from "../ProfileScreen";
import Pressable from "../../components/Pressable";
import MemberPermissionEditor from "../../components/MemberPermissionEditor";
import ThemedSwitch from "../../components/ThemedSwitch";
import { ProfileAvailabilityRow, ProfileToggle } from "../../features/household/ProfileControls";
import { useHomeStore, type HouseholdMember } from "../../store/useHomeStore";

const mockInvite = jest.fn();
const mockListInvites = jest.fn();
const mockConfirm = jest.fn();
const mockSetPermission = jest.fn();
const mockGetSession = jest.fn();
const mockDeleteResult = jest.fn();
const mockEq = jest.fn();
const mockFrom = jest.fn();
const mockRpc = jest.fn();
const mockRespondInvite = jest.fn();
const mockSyncMembership = jest.fn();
const mockApplyMembership = jest.fn();
const mockSetRooms = jest.fn();
const mockSaveMemberLayout = jest.fn();

jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock("../../services/supabaseClient", () => ({
  supabase: {
    auth: { getSession: (...args: unknown[]) => mockGetSession(...args) },
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));
jest.mock("../../services/cloudRegistry", () => ({
  inviteHomeMember: (...args: unknown[]) => mockInvite(...args),
  listPendingInvites: (...args: unknown[]) => mockListInvites(...args),
  respondHomeInvite: (...args: unknown[]) => mockRespondInvite(...args),
}));
jest.mock("../../services/membership", () => ({
  applyMembershipSnapshot: (...args: unknown[]) => mockApplyMembership(...args),
  syncMembershipFromSupabase: (...args: unknown[]) => mockSyncMembership(...args),
}));
jest.mock("../../services/roomMembers", () => ({ setRoomMembershipRemote: (...args: unknown[]) => mockSetRooms(...args) }));
jest.mock("../../services/memberLayout", () => ({
  ...jest.requireActual("../../services/memberLayout"),
  saveMemberInteriorLayout: (...args: unknown[]) => mockSaveMemberLayout(...args),
}));
jest.mock("../../services/memberPermissions", () => ({
  setMemberPermissionOverrideRemote: (...args: unknown[]) => mockSetPermission(...args),
}));
jest.mock("../../security/biometricConfirmation", () => ({
  confirmProtectedAccess: (...args: unknown[]) => mockConfirm(...args),
}));
jest.mock("../../config/runtimeMode", () => ({
  runtimePolicy: { allowUnauthenticatedDemo: false },
}));
jest.mock("../../theme/layout", () => ({
  useResponsive: () => ({ width: 390, height: 844, isLandscape: false, isTablet: false, gutter: 22, topPad: 56, scale: 1 }),
}));
jest.mock("@expo/vector-icons/Ionicons", () => require("react-native").View);
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  MediaTypeOptions: { Images: "Images" },
}));

const owner: HouseholdMember = {
  id: "10000000-0000-4000-8000-000000000001", userId: "10000000-0000-4000-8000-000000000001", name: "Owner", role: "Owner", status: "home",
};
const administrator: HouseholdMember = {
  id: "10000000-0000-4000-8000-000000000002", userId: "10000000-0000-4000-8000-000000000002", name: "Administrator", role: "Admin", status: "home",
};
const peer: HouseholdMember = {
  id: "10000000-0000-4000-8000-000000000003", userId: "10000000-0000-4000-8000-000000000003", name: "Peer administrator", role: "Admin", status: "away",
};
const member: HouseholdMember = {
  id: "10000000-0000-4000-8000-000000000004", userId: "10000000-0000-4000-8000-000000000004", name: "Ordinary member", role: "Member", status: "home",
};
const homeId = "20000000-0000-4000-8000-000000000001";
const seed = useHomeStore.getState();
type TestNode = {
  props: {
    accessibilityLabel?: string;
    accessibilityRole?: string;
    children?: unknown;
    disabled?: boolean;
    onPress: () => unknown;
    onChangeText: (value: string) => void;
  };
  findAllByType: (component: unknown) => TestNode[];
};
type DeleteQuery = {
  delete: () => DeleteQuery;
  eq: jest.Mock;
  select: () => DeleteQuery;
  maybeSingle: (...args: unknown[]) => unknown;
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}

describe("Profile household authorization and account isolation", () => {
  let tree: ReactTestRenderer | undefined;
  let alert: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockInvite.mockReset().mockResolvedValue({ status: "pending" });
    mockListInvites.mockReset().mockResolvedValue([]);
    mockRespondInvite.mockReset().mockImplementation(async (inviteId: string) => ({ status: "accepted", inviteId }));
    mockSyncMembership.mockReset().mockResolvedValue({ homeId: "invited-home" });
    mockApplyMembership.mockReset().mockReturnValue(true);
    mockConfirm.mockReset().mockResolvedValue(undefined);
    mockSetRooms.mockReset().mockResolvedValue(undefined);
    mockSaveMemberLayout.mockReset().mockImplementation(async (memberId: string, shared: boolean) => {
      useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === memberId ? { ...item, shareInteriorLayout: shared } : item) }));
    });
    mockSetPermission.mockReset().mockResolvedValue(undefined);
    mockGetSession.mockReset().mockResolvedValue({ data: { session: { access_token: "fixture-session" } } });
    mockDeleteResult.mockReset().mockResolvedValue({ data: member.userId, error: null });
    mockRpc.mockImplementation((...args: unknown[]) => mockDeleteResult(...args));
    const query: DeleteQuery = {
      delete: jest.fn(() => query),
      eq: mockEq.mockImplementation(() => query),
      select: jest.fn(() => query),
      maybeSingle: (...args: unknown[]) => mockDeleteResult(...args),
    };
    mockFrom.mockImplementation(() => query);
    alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    useHomeStore.setState({
      ...seed,
      authenticatedUserId: owner.userId,
      accountUserId: owner.userId,
      accountHomeId: homeId,
      activeHomeId: homeId,
      activeMemberId: owner.id,
      membershipReady: true,
      household: [owner, administrator, peer, member].map((item) => ({ ...item })),
      rooms: [{ id: "30000000-0000-4000-8000-000000000001", name: "Living room" }],
      devices: [], roomMembers: [], memberPermissionOverrides: [],
    });
  });
  afterEach(() => {
    if (tree) act(() => tree?.unmount());
    tree = undefined;
    alert.mockRestore();
  });

  /** Mount an authenticated profile and optionally use the menu's direct section target. */
  async function mount(actor = owner, section?: "household" | "preferences", navigate = jest.fn()) {
    useHomeStore.setState((state) => ({ authenticatedUserId: actor.userId, accountUserId: actor.userId, activeMemberId: actor.id, profile: { ...state.profile, name: actor.name } }));
    await act(async () => {
      tree = renderer.create(<ProfileScreen navigation={{ navigate, goBack: jest.fn() } as never} route={{ key: "Profile", name: "Profile", params: section ? { section } : undefined }} />);
    });
    if (!section) await press(button("People"));
    return screenRoot();
  }
  function screenRoot(): TestNode { return tree!.root; }
  function button(label: string, root: TestNode = screenRoot()) {
    return root.findAllByType(Pressable).find((node) => node.props.accessibilityLabel === label)!;
  }
  function roleButtons(label: string) {
    return screenRoot().findAllByType(Pressable).filter((node) =>
      node.findAllByType(Text).some((text) => text.props.children === label));
  }
  async function press(node: TestNode) {
    await act(async () => { node.props.onPress(); });
  }
  /** Follow the member pager rather than assuming every permission form is mounted. */
  async function selectMember(target: HouseholdMember) {
    if (screenRoot().findAllByType(MemberPermissionEditor).length) await press(button("Done"));
    await press(button("Members"));
    while (!button("Previous household member").props.disabled) await press(button("Previous household member"));
    const index = useHomeStore.getState().household.findIndex((item) => item.id === target.id);
    for (let page = 0; page < index; page += 1) await press(button("Next household member"));
  }
  /** Open one member's focused permission sheet through the public interface. */
  async function openPermissions(target: HouseholdMember) {
    await selectMember(target);
    await press(button(`Permissions for ${target.name}`));
    return screenRoot().findAllByType(MemberPermissionEditor)[0];
  }
  /** Seed a restricted member without changing their independent room or action grants. */
  function setRestrictedMember(role: "Guest" | "Tenant" = "Guest", shared = false) {
    useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === member.id ? { ...item, role, shareInteriorLayout: shared } : item) }));
  }
  /** Reach visual sharing through the same bounded member sheet as room access. */
  async function openInteriorLayout() {
    await selectMember(member);
    await press(button(`Room access for ${member.name}`));
    await press(button("Interior layout"));
  }
  /** Read the accessible native switch rather than relying on its decorative styling. */
  function interiorLayoutSwitch() {
    return tree!.root.findAllByType(ThemedSwitch).find((node: { props: React.ComponentProps<typeof ThemedSwitch> }) => node.props.accessibilityLabel === `Share interior layout with ${member.name}`)!;
  }
  /** Locate a permission on its bounded page, preserving disabled-control assertions. */
  async function permissionButton(label: string, editor: TestNode) {
    while (!button("Previous permissions", editor).props.disabled) await press(button("Previous permissions", editor));
    for (let page = 0; page < 4; page += 1) {
      const found = button(label, editor);
      if (found) return found;
      if (!button("Next permissions", editor).props.disabled) await press(button("Next permissions", editor));
    }
    throw new Error(`Permission control missing: ${label}`);
  }
  async function fillInvitation() {
    await press(button("Invite"));
    await act(async () => {
      const inputs = screenRoot().findAllByType(TextInput);
      inputs.find((node) => node.props.accessibilityLabel === "New member name")!.props.onChangeText("Invited person");
      inputs.find((node) => node.props.accessibilityLabel === "New member email")!.props.onChangeText("invitee@example.test");
    });
  }
  /** Existing invite scenarios deliberately choose the test room before submitting. */
  async function reviewInvitation() {
    if (button("Review invitation access")) await press(button("Review invitation access"));
    const roomChoice = button("Invite access to Living room");
    if (roomChoice) await press(roomChoice);
    if (button("Review invitation")) await press(button("Review invitation"));
  }
  function switchHousehold() {
    const nextOwner = { ...owner, id: "10000000-0000-4000-8000-000000000005", userId: "10000000-0000-4000-8000-000000000005" };
    const nextMembers = [nextOwner, { ...member, name: "Different home member" }];
    useHomeStore.setState({
      authenticatedUserId: nextOwner.userId, activeMemberId: nextOwner.id,
      accountUserId: nextOwner.userId, accountHomeId: "20000000-0000-4000-8000-000000000002",
      activeHomeId: "20000000-0000-4000-8000-000000000002", membershipReady: true,
      household: nextMembers, memberPermissionOverrides: [],
    });
    return nextMembers;
  }

  it.each([owner, member])("keeps local sign-out under Security without a duplicate Access tab for $role", async (actor) => {
    await mount(actor, "household");
    expect(button("Access")).toBeUndefined();
    await press(button("Security"));
    expect(button("Sessions")).toBeDefined();
    expect(button("Password recovery")).toBeDefined();
    await press(button("Sign out"));
    expect(button("Confirm sign out on this device")).toBeDefined();
    await press(button("Cancel"));
    expect(button("Sign out")).toBeDefined();
    expect(useHomeStore.getState().authenticatedUserId).toBe(actor.userId);
  });

  it("falls back to Identity for a restored link to the retired Access tab", async () => {
    await mount(owner, "household");
    await act(async () => {
      tree!.update(<ProfileScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() } as never}
        route={{ key: "Profile", name: "Profile", params: { section: "access" } as never }} />);
    });
    expect(button("Save profile")).toBeDefined();
    expect(button("Access")).toBeUndefined();
  });

  it("opens the Household shortcut on People and honors a changed section target", async () => {
    await mount(owner, "household");
    expect(button("Members")).toBeDefined();
    expect(button("Save profile")).toBeUndefined();
    await act(async () => {
      tree!.update(<ProfileScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() } as never} route={{ key: "Profile", name: "Profile", params: { section: "preferences" } }} />);
    });
    expect(button("Comfort")).toBeDefined();
    expect(tree!.root.findAllByType(ProfileToggle)).toHaveLength(2);
  });

  it.each([owner, administrator, member])('opens Home ownership for a verified $role, independent of the selected member card', async (actor) => {
    const navigate = jest.fn();
    await mount(actor, 'household', navigate);
    await press(button('Next household member'));
    await press(button('Home ownership'));
    expect(navigate).toHaveBeenCalledWith('OwnershipTransfer');
  });

  it('removes the ownership shortcut and rejects a retained press when membership becomes restricted', async () => {
    const navigate = jest.fn();
    await mount(member, 'household', navigate);
    const oldPress = button('Home ownership').props.onPress;
    await act(async () => {
      useHomeStore.setState((state) => ({ household: state.household.map((person) =>
        person.id === member.id ? { ...person, role: 'Guest' } : person) }));
      oldPress();
    });
    expect(button('Home ownership')).toBeUndefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows unsupported privacy and report features as read-only explanations without save or switches", async () => {
    await mount(owner, "preferences");
    const before = useHomeStore.getState();
    await press(button("Privacy"));
    expect(tree!.root.findAllByType(ProfileToggle)).toHaveLength(0);
    expect(tree!.root.findAllByType(ProfileAvailabilityRow)).toHaveLength(3);
    expect(button("Save profile")).toBeUndefined();
    expect(screenRoot().findAllByType(Text).some((node) => String(node.props.children).includes("Sensitive actions use separate confirmation"))).toBe(true);
    await press(button("Reports"));
    expect(tree!.root.findAllByType(ProfileToggle)).toHaveLength(0);
    expect(tree!.root.findAllByType(ProfileAvailabilityRow)).toHaveLength(2);
    expect(button("Save profile")).toBeUndefined();
    expect(useHomeStore.getState()).toBe(before);
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it("keeps account email read-only and explains the local scope of personal details", async () => {
    await mount(owner);
    await press(button("Identity"));
    const inputs = tree!.root.findAllByType(TextInput);
    const accountEmail = inputs.find((node: { props: React.ComponentProps<typeof TextInput> }) => node.props.accessibilityLabel === "Account email");
    expect(accountEmail).toBeDefined();
    expect(accountEmail!.props.editable).toBe(false);
    expect(inputs.some((node: { props: React.ComponentProps<typeof TextInput> }) => node.props.accessibilityLabel === "Home name")).toBe(false);
    const copy = screenRoot().findAllByType(Text).map((node) => String(node.props.children)).join(" ");
    expect(copy).toContain("Saving this profile does not change your login");
    expect(copy).toContain("not shared with other household members or devices");
    await press(button("Feel"));
    expect(tree!.root.findAllByType(TextInput).some((node: { props: React.ComponentProps<typeof TextInput> }) => node.props.accessibilityLabel === "Timezone")).toBe(false);
    expect(screenRoot().findAllByType(Text).map((node) => String(node.props.children)).join(" ")).toContain("weather location and time zone");
  });

  it("does not offer a photo upload that cloud invitations cannot save", async () => {
    await mount(owner, "household");
    await press(button("Invite"));
    expect(button("Add photo")).toBeUndefined();
    expect(button("Review invitation access")).toBeDefined();
  });

  it("retains real saved haptics and notification controls in Comfort", async () => {
    await mount(owner, "preferences");
    const before = useHomeStore.getState().preferences;
    await act(async () => {
      tree!.root.findAllByType(ProfileToggle).find((node: { props: { label: string } }) => node.props.label === "Haptics")!.props.onChange(!before.haptics);
      tree!.root.findAllByType(ProfileToggle).find((node: { props: { label: string } }) => node.props.label === "Notifications")!.props.onChange(!before.notifications);
    });
    expect(useHomeStore.getState().preferences).toEqual({ ...before, haptics: !before.haptics, notifications: !before.notifications });
    expect(button("Save profile")).toBeDefined();
  });

  it("makes an administrator's own and peer permissions/removal read-only while keeping ordinary members manageable", async () => {
    await mount(administrator);
    for (const target of [administrator, peer]) {
      await selectMember(target);
      const remove = button(`Remove ${target.name}`);
      expect(remove.props.disabled).toBe(true);
      await press(remove); // The handler also rejects stale/programmatic callbacks.
      const editor = await openPermissions(target);
      expect(editor.props.disabled).toBe(true);
      const allow = await permissionButton("Unlock doors: Allow", editor);
      expect(allow.props.disabled).toBe(true);
      await press(allow);
    }
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(mockSetPermission).not.toHaveBeenCalled();
    await selectMember(member);
    expect(button(`Remove ${member.name}`).props.disabled).toBe(false);
    const ordinaryEditor = await openPermissions(member);
    expect(ordinaryEditor.props.disabled).toBe(false);
    await press(await permissionButton("Lights: Allow", ordinaryEditor));
    expect(mockSetPermission).toHaveBeenCalledWith(homeId, member.userId, "light.control", true, administrator.userId);
    await press(button("Done"));
    await press(button("Invite"));
    expect(roleButtons("Admin")).toHaveLength(0);
  });

  it("does not let a restricted administrator delegate the denied permission", async () => {
    useHomeStore.setState({ memberPermissionOverrides: [{ memberId: administrator.id, permission: "lock.unlock", allowed: false }] });
    await mount(administrator);
    const ordinaryEditor = await openPermissions(member);
    const allow = await permissionButton("Unlock doors: Allow", ordinaryEditor);
    expect(allow.props.disabled).toBe(true);
    await press(allow);
    expect(mockSetPermission).not.toHaveBeenCalled();
    expect((await permissionButton("Lights: Allow", ordinaryEditor)).props.disabled).toBe(false);
  });

  it("updates room grants only in the active home and after the server confirms", async () => {
    const pending = deferred<void>();
    mockSetRooms.mockReturnValue(pending.promise);
    useHomeStore.setState({ household: useHomeStore.getState().household.map((item) => item.id === member.id ? { ...item, role: 'Guest' } : item) });
    await mount();
    await selectMember(member);
    await press(button(`Room access for ${member.name}`));
    await press(button('Living room'));
    expect(mockSetRooms).toHaveBeenCalledWith(homeId, member.userId, [useHomeStore.getState().rooms[0].id]);
    expect(useHomeStore.getState().roomMembers).toEqual([]);
    expect(button('Living room').props.disabled).toBe(true);
    await act(async () => { pending.resolve(); });
    expect(useHomeStore.getState().roomMembers).toEqual([{ memberId: member.id, roomIds: [useHomeStore.getState().rooms[0].id] }]);
  });

  it("retains room grants if the server denies the replacement", async () => {
    mockSetRooms.mockRejectedValue(new Error('Household administration required'));
    useHomeStore.setState({ household: useHomeStore.getState().household.map((item) => item.id === member.id ? { ...item, role: 'Guest' } : item) });
    await mount();
    await selectMember(member);
    await press(button(`Room access for ${member.name}`));
    await press(button('Living room'));
    expect(useHomeStore.getState().roomMembers).toEqual([]);
    expect(alert).toHaveBeenCalledWith('Room access update failed', 'Household administration required');
  });

  it.each([false, true])("waits for confirmed interior sharing and suppresses repeated changes (initially %s)", async (initialSharing) => {
    const pending = deferred<void>();
    setRestrictedMember("Tenant", initialSharing);
    mockSaveMemberLayout.mockImplementationOnce((memberId: string, shared: boolean) => pending.promise.then(() => {
      useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === memberId ? { ...item, shareInteriorLayout: shared } : item) }));
    }));
    await mount();
    await openInteriorLayout();
    const before = useHomeStore.getState();
    const control = interiorLayoutSwitch();
    expect(control.props.value).toBe(initialSharing);
    await act(async () => {
      control.props.onValueChange(!initialSharing);
      control.props.onValueChange(!initialSharing);
    });
    expect(mockSaveMemberLayout).toHaveBeenCalledTimes(1);
    expect(mockSaveMemberLayout).toHaveBeenCalledWith(member.id, !initialSharing);
    expect(interiorLayoutSwitch().props.disabled).toBe(true);
    expect(interiorLayoutSwitch().props.value).toBe(initialSharing);
    await act(async () => { pending.resolve(); });
    expect(interiorLayoutSwitch().props.value).toBe(!initialSharing);
    expect(interiorLayoutSwitch().props.disabled).toBe(false);
    expect(useHomeStore.getState().roomMembers).toBe(before.roomMembers);
    expect(useHomeStore.getState().memberPermissionOverrides).toBe(before.memberPermissionOverrides);
  });

  it("keeps interior sharing unchanged on failure and offers the same control for retry", async () => {
    setRestrictedMember();
    mockSaveMemberLayout.mockRejectedValueOnce(new Error("Homeowner confirmation could not be verified."));
    await mount();
    await openInteriorLayout();
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    expect(interiorLayoutSwitch().props.value).toBe(false);
    expect(interiorLayoutSwitch().props.disabled).toBe(false);
    expect(screenRoot().findAllByType(Text).some((node) => node.props.accessibilityRole === "alert" && node.props.children === "Homeowner confirmation could not be verified.")).toBe(true);
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    expect(interiorLayoutSwitch().props.value).toBe(true);
    expect(mockSaveMemberLayout).toHaveBeenCalledTimes(2);
    expect(screenRoot().findAllByType(Text).some((node) => node.props.accessibilityRole === "alert")).toBe(false);
  });

  it("keeps an administrator's interior sharing read-only, including programmatic callbacks", async () => {
    setRestrictedMember();
    await mount(administrator);
    await openInteriorLayout();
    expect(interiorLayoutSwitch().props.disabled).toBe(true);
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    expect(mockSaveMemberLayout).not.toHaveBeenCalled();
    expect(interiorLayoutSwitch().props.value).toBe(false);
    expect(button("Rooms")).toBeDefined();
  });

  it("rechecks the owner's role when a previously enabled layout callback fires", async () => {
    setRestrictedMember();
    await mount();
    await openInteriorLayout();
    const callback = interiorLayoutSwitch().props.onValueChange;
    await act(async () => {
      useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === owner.id ? { ...item, role: "Admin" } : item) }));
      callback(true);
    });
    expect(mockSaveMemberLayout).not.toHaveBeenCalled();
    expect(interiorLayoutSwitch().props.disabled).toBe(true);
  });

  it("requires the verified account home before offering interior sharing", async () => {
    setRestrictedMember();
    useHomeStore.setState({ accountHomeId: "20000000-0000-4000-8000-000000000099" });
    await mount();
    await openInteriorLayout();
    expect(interiorLayoutSwitch().props.disabled).toBe(true);
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    expect(mockSaveMemberLayout).not.toHaveBeenCalled();
  });

  it("does not expose a delayed sharing error after changing accounts", async () => {
    const pending = deferred<void>();
    setRestrictedMember();
    mockSaveMemberLayout.mockReturnValueOnce(pending.promise);
    await mount();
    await openInteriorLayout();
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    await act(async () => { switchHousehold(); });
    await act(async () => { pending.reject(new Error("Previous account sharing failed")); });
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "Previous account sharing failed")).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });

  it("blocks a new interior grant for an expired guest while retaining revocation", async () => {
    setRestrictedMember();
    useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === member.id ? { ...item, accessExpiresAt: "2020-01-01T00:00:00Z" } : item) }));
    await mount();
    await openInteriorLayout();
    expect(interiorLayoutSwitch().props.disabled).toBe(true);
    await act(async () => { interiorLayoutSwitch().props.onValueChange(true); });
    expect(mockSaveMemberLayout).not.toHaveBeenCalled();
    await act(async () => {
      useHomeStore.setState((state) => ({ household: state.household.map((item) => item.id === member.id ? { ...item, shareInteriorLayout: true } : item) }));
    });
    expect(interiorLayoutSwitch().props.disabled).toBe(false);
    await act(async () => { interiorLayoutSwitch().props.onValueChange(false); });
    expect(mockSaveMemberLayout).toHaveBeenCalledWith(member.id, false);
    expect(interiorLayoutSwitch().props.value).toBe(false);
  });

  it("does not apply a completed room grant to another account's household", async () => {
    const pending = deferred<void>();
    mockSetRooms.mockReturnValue(pending.promise);
    useHomeStore.setState({ household: useHomeStore.getState().household.map((item) => item.id === member.id ? { ...item, role: 'Guest' } : item) });
    await mount();
    await selectMember(member);
    await press(button(`Room access for ${member.name}`));
    await press(button('Living room'));
    act(() => { switchHousehold(); });
    await act(async () => { pending.resolve(); });
    expect(useHomeStore.getState().roomMembers).toEqual([]);
  });

  it("allows the owner to send an administrator invitation without creating accepted local membership", async () => {
    await mount();
    const initial = useHomeStore.getState().household;
    await fillInvitation();
    expect(roleButtons("Admin")).toHaveLength(1);
    await press(roleButtons("Admin")[0]);
    await reviewInvitation();
    await press(button("Invite member"));
    expect(mockInvite).toHaveBeenCalledWith(
      expect.objectContaining({ email: "invitee@example.test", role: "admin" }),
      owner.userId,
    );
    expect(useHomeStore.getState().household).toEqual(initial);
    expect(alert).toHaveBeenCalledWith("Invitation ready", expect.stringContaining("sign in and open People"));
  });

  it("requires deliberately selected rooms and sends the reviewed guest deadline", async () => {
    useHomeStore.setState({ rooms: [
      { id: "30000000-0000-4000-8000-000000000001", name: "Living room" },
      { id: "30000000-0000-4000-8000-000000000002", name: "Guest bedroom" },
    ] });
    await mount();
    await fillInvitation();
    await press(button("Review invitation access"));
    expect(button("Review invitation").props.disabled).toBe(true);
    expect(button("Invite member")).toBeUndefined();
    await press(button("Review invitation"));
    expect(mockInvite).not.toHaveBeenCalled();
    await press(button("Invite access to Guest bedroom"));
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "1 room selected")).toBe(true);
    await press(button("Review invitation"));
    expect(button("Invite access to Guest bedroom")).toBeUndefined();
    await press(button("Guest access: 24 hours"));
    expect(button("Invite member").props.disabled).toBe(false);
    const before = Date.now();
    await press(button("Invite member"));
    const payload = mockInvite.mock.calls[0][0];
    expect(payload.roomIds).toEqual(["30000000-0000-4000-8000-000000000002"]);
    expect(Date.parse(payload.accessExpiresAt)).toBeGreaterThanOrEqual(before + 86400000);
    expect(Date.parse(payload.accessExpiresAt)).toBeLessThanOrEqual(Date.now() + 86400000);
  });

  it("rechecks invitation privileges after protected confirmation", async () => {
    const confirmation = deferred<void>();
    mockConfirm.mockReturnValueOnce(confirmation.promise);
    await mount();
    await fillInvitation();
    await reviewInvitation();
    await press(button("Invite member"));
    act(() => { useHomeStore.setState({ household: [{ ...owner, role: "Guest" }] }); });
    await act(async () => { confirmation.resolve(); });
    expect(mockInvite).not.toHaveBeenCalled();
  });

  it("keeps rejected cloud invitations out of local household membership", async () => {
    mockInvite.mockRejectedValueOnce(new Error("Invitation refused"));
    await mount();
    const initial = useHomeStore.getState().household;
    await fillInvitation();
    await reviewInvitation();
    await press(button("Invite member"));
    expect(mockInvite).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState().household).toEqual(initial);
    expect(alert).toHaveBeenCalledWith("Invitation not sent", "Invitation refused");
  });

  it("does not create a local invitation when the cloud session has expired", async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    await mount();
    const initial = useHomeStore.getState().household;
    await fillInvitation();
    await reviewInvitation();
    await press(button("Invite member"));
    expect(mockInvite).not.toHaveBeenCalled();
    expect(useHomeStore.getState().household).toEqual(initial);
    expect(alert).toHaveBeenCalledWith("Sign in required", expect.any(String));
  });

  it("waits for an authoritative deleted row before removing a cloud member", async () => {
    const deletion = deferred<{ data: string | undefined; error: null }>();
    mockDeleteResult.mockReturnValueOnce(deletion.promise);
    await mount(administrator);
    await selectMember(member);
    await press(button(`Remove ${member.name}`));
    expect(mockRpc).toHaveBeenCalledWith("remove_home_member", {
      target_home_id: homeId, target_user_id: member.userId,
    });
    expect(useHomeStore.getState().household).toContainEqual(member);
    await act(async () => { deletion.resolve({ data: member.userId, error: null }); });
    expect(useHomeStore.getState().household.some((item) => item.id === member.id)).toBe(false);
  });

  it.each([
    { data: null, error: null },
    { data: null, error: { message: "denied" } },
  ])("preserves membership when cloud deletion returns no authorized row (%#)", async (result) => {
    mockDeleteResult.mockResolvedValueOnce(result);
    await mount();
    await selectMember(member);
    await press(button(`Remove ${member.name}`));
    expect(useHomeStore.getState().household).toContainEqual(member);
    expect(alert).toHaveBeenCalledWith("Member not removed", expect.any(String));
  });

  it("ignores a completed deletion after changing account and home", async () => {
    const deletion = deferred<{ data: string | undefined; error: null }>();
    mockDeleteResult.mockReturnValueOnce(deletion.promise);
    await mount();
    await selectMember(member);
    await press(button(`Remove ${member.name}`));
    let nextMembers: HouseholdMember[] = [];
    await act(async () => { nextMembers = switchHousehold(); });
    await act(async () => { deletion.resolve({ data: member.userId, error: null }); });
    expect(useHomeStore.getState().household).toEqual(nextMembers);
    expect(alert).not.toHaveBeenCalled();
  });

  it("ignores an invitation response after changing account and home", async () => {
    const invitation = deferred<{ status: string }>();
    mockInvite.mockReturnValueOnce(invitation.promise);
    await mount();
    await fillInvitation();
    await reviewInvitation();
    await press(button("Invite member"));
    expect(mockInvite).toHaveBeenCalledTimes(1);
    let nextMembers: HouseholdMember[] = [];
    await act(async () => { nextMembers = switchHousehold(); });
    await act(async () => { invitation.resolve({ status: "pending" }); });
    expect(useHomeStore.getState().household).toEqual(nextMembers);
    expect(mockListInvites).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("does not render another account's delayed invitation list", async () => {
    const invitations = deferred<Array<{ id: string; role: string; email: string }>>();
    mockListInvites.mockReturnValueOnce(invitations.promise);
    await mount();
    await act(async () => { switchHousehold(); });
    await act(async () => {
      invitations.resolve([{ id: "old-account-invitation", role: "guest", email: "previous-account@example.test" }]);
    });
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "previous-account@example.test")).toBe(false);
  });

  it("submits one invitation response and disables both decisions while it is pending", async () => {
    const response = deferred<{ status: string; inviteId: string }>();
    mockRespondInvite.mockReturnValueOnce(response.promise);
    mockListInvites.mockResolvedValueOnce([{ id: "incoming", home_id: "invited-home", home_name: "Hopewell", role: "guest", email: "owner@example.test" }]);
    await mount();
    await press(button("Inbox"));
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "Hopewell")).toBe(true);
    const accept = button("Accept");
    const decline = button("Decline");
    await act(async () => { accept.props.onPress(); accept.props.onPress(); decline.props.onPress(); });
    expect(mockRespondInvite).toHaveBeenCalledTimes(1);
    expect(button("Accept").props.disabled).toBe(true);
    expect(button("Decline").props.disabled).toBe(true);
    await act(async () => { response.resolve({ status: "accepted", inviteId: "incoming" }); });
    expect(mockSyncMembership).toHaveBeenCalledWith(owner.userId, "invited-home");
    expect(button("Accept")).toBeUndefined();
  });

  it("retries only home synchronization after acceptance succeeds but registry refresh fails", async () => {
    mockListInvites.mockResolvedValueOnce([{ id: "incoming", home_id: "invited-home", home_name: "Hopewell", role: "guest", email: "owner@example.test" }]);
    mockSyncMembership.mockRejectedValueOnce(new Error("Registry offline"));
    await mount();
    await press(button("Inbox"));
    await press(button("Accept"));
    expect(mockRespondInvite).toHaveBeenCalledTimes(1);
    expect(button("Decline").props.disabled).toBe(true);
    expect(button("Retry home access").props.disabled).toBe(false);
    await press(button("Decline"));
    expect(mockRespondInvite).toHaveBeenCalledTimes(1);
    await press(button("Retry home access"));
    expect(mockRespondInvite).toHaveBeenCalledTimes(1);
    expect(mockSyncMembership).toHaveBeenCalledTimes(2);
    expect(button("Retry home access")).toBeUndefined();
  });

  it("does not install membership from an invitation accepted after changing accounts", async () => {
    const response = deferred<{ status: string; inviteId: string }>();
    mockRespondInvite.mockReturnValueOnce(response.promise);
    mockListInvites.mockResolvedValueOnce([{ id: "incoming", home_id: "invited-home", home_name: "Hopewell", role: "guest", email: "owner@example.test" }]);
    await mount();
    await press(button("Inbox"));
    await press(button("Accept"));
    await act(async () => { switchHousehold(); });
    await act(async () => { response.resolve({ status: "accepted", inviteId: "incoming" }); });
    expect(mockSyncMembership).not.toHaveBeenCalled();
    expect(mockApplyMembership).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it("does not install home access when the server responds for a different invitation", async () => {
    mockListInvites.mockResolvedValueOnce([{ id: "incoming", home_id: "invited-home", home_name: "Hopewell", role: "guest", email: "owner@example.test" }]);
    mockRespondInvite.mockResolvedValueOnce({ status: "accepted", inviteId: "different-invitation" });
    await mount();
    await press(button("Inbox"));
    await press(button("Accept"));
    expect(mockSyncMembership).not.toHaveBeenCalled();
    expect(mockApplyMembership).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("Invite response failed", expect.stringContaining("not confirmed"));
    expect(button("Accept").props.disabled).toBe(false);
  });

  it("reports an unavailable invitation inbox and retries without claiming it is empty", async () => {
    mockListInvites.mockRejectedValueOnce(new Error("RPC migration unavailable"));
    await mount();
    await press(button("Inbox"));
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "No pending invites.")).toBe(false);
    expect(button("Retry invitation inbox")).toBeDefined();
    await press(button("Retry invitation inbox"));
    expect(mockListInvites).toHaveBeenCalledTimes(2);
    expect(button("Retry invitation inbox")).toBeUndefined();
    expect(screenRoot().findAllByType(Text).some((node) => node.props.children === "No pending invites.")).toBe(true);
  });

  it("does not roll back another account's permission state after a delayed failure", async () => {
    const permission = deferred<void>();
    mockSetPermission.mockReturnValueOnce(permission.promise);
    await mount();
    const ordinaryEditor = await openPermissions(member);
    await press(await permissionButton("Lights: Allow", ordinaryEditor));
    expect(mockSetPermission).toHaveBeenCalledTimes(1);
    await act(async () => { switchHousehold(); });
    await act(async () => { permission.reject(new Error("Old request failed")); });
    expect(useHomeStore.getState().memberPermissionOverrides).toEqual([]);
    expect(alert).not.toHaveBeenCalled();
  });
});
