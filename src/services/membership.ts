import { matchesModelFixture, modelDoorLabel, modelRoomLabel } from './modelPlanLabels';
import { pauseInvalidRoutines } from '../features/devices/deviceChangeImpact';
import { hasCurrentMembershipAccess } from '../security/guestAccess';
import { captureMembershipRead, isMembershipReadCurrent, type MembershipRead } from "./membershipRevision";
import { AppFeedback } from './appFeedback';
import { supabase } from "./supabaseClient";
import type {
  Device,
  Room,
  HouseholdMember,
  MemberPermissionOverride,
  RoomMembership,
} from "../store/useHomeStore";
import { invalidateHomeMembership, resetHomeAccount, useHomeStore } from "../store/useHomeStore";
import { pauseRemovedHomes, switchHomeDefinitions } from '../store/homeDefinitionCache';
import { confirmedRoutinesForSwitch } from '../store/routinePersistence';
import { currentHomeMembership, membershipRole } from './homeMembership';
import { applyDeviceStatePatch } from "../store/deviceState";
import { parseDeviceStatePatch } from "./transportSchemas";
import { getSimulationDeviceTemplate, parseSimulationDevicePlacement } from '../../packages/home-scene/src/devicePlacement';
import {
  ACTION_PERMISSIONS,
  roleHasPermission,
  type ActionPermission,
} from "../security/permissions";

type HomeMemberRow = {
  user_id: string;
  role: string;
  access_expires_at?: string | null;
  share_interior_layout?: boolean;
};

type RoomMemberRow = {
  room_id: string;
  user_id: string;
};

type RoomRow = {
  id: string;
  name: string;
  model_room_id?: string | null;
};

type DeviceRow = {
  id: string;
  name: string;
  kind: Device["kind"];
  room_id: string | null;
  model_device_id?: string | null;
  simulation_only?: boolean;
  model_placement?: unknown;
  model_revision?: unknown;
  device_state:
    | { state: unknown; updated_at: string }
    | Array<{ state: unknown; updated_at: string }>
    | null;
};

type PermissionOverrideRow = {
  user_id: string;
  permission: string;
  allowed: boolean;
};

export type MembershipSyncResult = {
  homeId: string;
  rooms: Room[];
  devices: Device[];
  household: HouseholdMember[];
  roomMembers: RoomMembership[];
  permissionOverrides: MemberPermissionOverride[];
  activeMemberId: string;
};

const snapshotReads = new WeakMap<MembershipSyncResult, { read: MembershipRead; homeIds: Set<string> }>();

/** Only complete household/device visibility can distinguish deleted references from policy filtering. */
function hasCompleteDependencyDirectory(result: MembershipSyncResult): boolean {
  const actor = result.household.find((member) => member.id === result.activeMemberId);
  if (!actor || !hasCurrentMembershipAccess(actor) || !['Owner', 'Admin', 'Member'].includes(actor.role)) return false;
  const overrides = result.permissionOverrides.filter((override) => override.memberId === actor.id);
  return roleHasPermission(actor.role, 'device.view', overrides) && roleHasPermission(actor.role, 'camera.live', overrides);
}

/** A malformed directory cannot safely establish the role of the current member. */
function mapRole(value: unknown): HouseholdMember['role'] {
  const role = membershipRole(value);
  if (!role) throw new Error('Household access could not be verified.');
  return role;
}

/** Reject any failed policy or registry read before an incomplete snapshot can escape. */
async function requireMembershipRead<Result extends { error: unknown }>(
  query: PromiseLike<Result>,
): Promise<Result> {
  const result = await query;
  if (result.error) throw result.error;
  return result;
}

/** Read an authorized home, retaining the active one unless an invitation selects another. */
export async function syncMembershipFromSupabase(
  expectedUserId?: string,
  preferredHomeId?: string,
): Promise<MembershipSyncResult | null> {
  const read = captureMembershipRead();
  const client = supabase;
  if (!client) return null;
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) return null;

  const userId = userData.user.id;
  if (expectedUserId && expectedUserId !== userId) return null;
  const { data: memberships, error: membershipError } = await client
    .from("home_members")
    .select("home_id, role, access_expires_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (membershipError) throw membershipError;
  const rows = (memberships ?? []).map(currentHomeMembership).filter((row) => row !== null);
  const current = useHomeStore.getState();
  const retainedHomeId = current.authenticatedUserId === userId ? current.accountHomeId : null;
  // An explicit invitation must never silently open a different household.
  const membership = preferredHomeId !== undefined
    ? rows.find((row) => row.id === preferredHomeId)
    : rows.find((row) => row.id === retainedHomeId) ?? rows[0];
  if (!membership) return null;

  // These reads share the verified account/home scope, but do not depend on each
  // other. Only room grants wait for room IDs; the result remains one snapshot.
  const roomsRequest = requireMembershipRead(client
    .from("rooms")
    .select("id, name, model_room_id")
    .eq("home_id", membership.id));
  const roomMembersRequest = roomsRequest.then(async ({ data }): Promise<RoomMembership[]> => {
    const roomIds = ((data ?? []) as RoomRow[]).map((room) => room.id);
    if (!roomIds.length) return [];
    const { data: roomMembersData } = await requireMembershipRead(client
      .from("room_members")
      .select("room_id, user_id")
      .in("room_id", roomIds));
    const grouped: Record<string, string[]> = {};
    (roomMembersData as RoomMemberRow[] | null)?.forEach((row) => {
      if (!grouped[row.user_id]) grouped[row.user_id] = [];
      grouped[row.user_id].push(row.room_id);
    });
    return Object.keys(grouped).map((memberId) => ({
      memberId,
      roomIds: grouped[memberId],
    }));
  });
  const [
    { data: membersData },
    { data: roomsData },
    { data: devicesData },
    { data: overrideData },
    roomMembers,
  ] = await Promise.all([
    requireMembershipRead(client
      .from("home_members")
      .select("user_id, role, access_expires_at, share_interior_layout")
      .eq("home_id", membership.id)),
    roomsRequest,
    requireMembershipRead(client
      .from("devices")
      .select("id, name, kind, room_id, model_device_id, simulation_only, model_placement, model_revision, device_state(state, updated_at)")
      .eq("home_id", membership.id)),
    // Failed overrides must never silently become the role's default permissions.
    requireMembershipRead(client
      .from("member_permission_overrides")
      .select("user_id, permission, allowed")
      .eq("home_id", membership.id)),
    roomMembersRequest,
  ]);

  const roomRows = (roomsData ?? []) as RoomRow[];
  const roomsById = new Map(roomRows.map(room => [room.id, room]));
  const simulatedRooms = new Set<string>();
  const devices = ((devicesData ?? []) as unknown as DeviceRow[]).map((row) => {
    const placement = parseSimulationDevicePlacement(row.model_placement);
    const room = row.room_id ? roomsById.get(row.room_id) : undefined;
    // Only an authored fixture can identify an older simulation registry. Physical bindings,
    // placed devices and household nicknames retain their exact labels.
    let name = row.name;
    if (row.simulation_only === true && room?.model_room_id && row.model_device_id
      && matchesModelFixture(room.model_room_id, row.model_device_id, row.kind)) {
      simulatedRooms.add(room.id);
      if (row.kind === 'door') name = modelDoorLabel(room.model_room_id, row.model_device_id, row.name);
    }
    // Placement comes from the registry, never telemetry or a name-based room guess.
    const modelPlacement = row.simulation_only === true && row.model_device_id === `placed-${row.id}`
      && placement && placement.modelRoomId === room?.model_room_id
      && getSimulationDeviceTemplate(placement.templateId)?.kind === row.kind ? placement : null;
    const device: Device = {
      id: row.id,
      name,
      kind: row.kind,
      roomId: row.room_id ?? "",
      modelDeviceId: row.model_device_id,
      simulationOnly: row.simulation_only === true,
      modelPlacement,
      modelRevision: Number.isInteger(row.model_revision) && (row.model_revision as number) >= 0
        ? row.model_revision as number : undefined,
      isOn: false,
    };
    const observation = Array.isArray(row.device_state)
      ? row.device_state[0]
      : row.device_state;
    const patch = parseDeviceStatePatch(observation?.state);
    const timestamp = Date.parse(observation?.updated_at ?? "");
    return {
      ...device,
      ...patch,
      // Transport observations cannot change this authoritative registry boundary.
      simulationOnly: device.simulationOnly,
      modelPlacement: device.modelPlacement,
      modelRevision: device.modelRevision,
      observedAt: Number.isFinite(timestamp) ? timestamp : 0,
    };
  });

  // Account metadata is external input; only a nonempty string can label a member.
  const ownNames: unknown[] = [userData.user.user_metadata?.full_name, userData.user.user_metadata?.name, userData.user.email];
  const ownName = ownNames.find((name): name is string => typeof name === "string" && name.trim().length > 0)?.trim() ?? "You";
  const household: HouseholdMember[] =
    (membersData as HomeMemberRow[] | null)?.map((row) => ({
      id: row.user_id,
      userId: row.user_id,
      name:
        row.user_id === userId
          ? ownName
          : "Member",
      role: mapRole(row.role),
      accessExpiresAt: row.access_expires_at,
      shareInteriorLayout: row.share_interior_layout === true,
      status: "away",
    })) ?? [];

  const validPermissions = new Set<string>(ACTION_PERMISSIONS);
  const permissionOverrides =
    (overrideData as PermissionOverrideRow[] | null)
      ?.filter((row) => validPermissions.has(row.permission))
      .map((row) => ({
        memberId: row.user_id,
        permission: row.permission as ActionPermission,
        allowed: row.allowed,
      })) ?? [];

  const result: MembershipSyncResult = {
    homeId: membership.id,
    rooms: roomRows.map(room => ({
      id: room.id,
      name: room.model_room_id && simulatedRooms.has(room.id) ? modelRoomLabel(room.model_room_id, room.name) : room.name,
      modelRoomId: room.model_room_id,
    })),
    devices,
    household,
    roomMembers,
    permissionOverrides,
    activeMemberId: userId,
  };
  snapshotReads.set(result, { read, homeIds: new Set(rows.map((row) => row.id)) });
  return result;
}

/** Install registry and policy atomically, and reject an old account's late response. */
export function applyMembershipSnapshot(result: MembershipSyncResult, expectedSessionEpoch?: number) {
  const source = snapshotReads.get(result);
  if (source && !isMembershipReadCurrent(source.read)) return false;
  const current = useHomeStore.getState();
  if (current.authTaskBlockingHome) return false;
  if (expectedSessionEpoch !== undefined && current.sessionEpoch !== expectedSessionEpoch) return false;
  if (!result.homeId || result.homeId.trim() !== result.homeId || !result.activeMemberId || current.accountUserId !== result.activeMemberId ||
      current.authenticatedUserId !== result.activeMemberId) return false;
  const actor = result.household.find((member) => member.id === result.activeMemberId);
  if (!actor || (actor.userId ?? actor.id) !== result.activeMemberId || !hasCurrentMembershipAccess(actor)) {
    // A rejected destination must leave the current home alone. An expired current grant must close it.
    if (current.activeHomeId === result.homeId) invalidateHomeMembership('missing');
    return false;
  }
  const previousDevices =
    current.accountHomeId === result.homeId
      ? new Map(current.devices.map((device) => [device.id, device]))
      : new Map<string, Device>();
  const devices = result.devices.map((device) => {
    const previous = previousDevices.get(device.id);
    if (previous && (previous.observedAt ?? 0) >= (device.observedAt ?? 0)) {
      return {
        ...previous,
        id: device.id,
        name: device.name,
        kind: device.kind,
        roomId: device.roomId,
        modelDeviceId: device.modelDeviceId,
        simulationOnly: device.simulationOnly,
        modelPlacement: device.modelPlacement,
        modelRevision: device.modelRevision,
      };
    }
    return applyDeviceStatePatch(
      [previous ?? device],
      device.id,
      device,
      device.observedAt,
    )[0];
  });
  // Never publish a blank account or a new registry paired with the previous home's routines.
  const changingHome = current.accountHomeId !== result.homeId;
  const definitions = changingHome
    ? switchHomeDefinitions(current, result.homeId, confirmedRoutinesForSwitch(current)) : null;
  const pausedRoutines = hasCompleteDependencyDirectory(result)
    ? pauseInvalidRoutines({ ...(definitions ?? current), devices, rooms: result.rooms, household: result.household }) : {};
  const saved = useHomeStore.setState({
    ...(changingHome && current.accountHomeId ? resetHomeAccount(current, result.activeMemberId) : {}),
    ...definitions,
    inactiveHomeDefinitions: pauseRemovedHomes((definitions ?? current).inactiveHomeDefinitions, source?.homeIds),
    ...pausedRoutines,
    // Identity belongs to this verified account even when its household changes.
    profile: current.profile,
    userName: current.userName,
    preferences: current.preferences,
    accountHomeId: result.homeId,
    activeHomeId: result.homeId,
    membershipReady: true,
    membershipVerification: 'idle',
    rooms: result.rooms,
    devices,
    household: result.household,
    roomMembers: result.roomMembers,
    memberPermissionOverrides: result.permissionOverrides,
    activeMemberId: result.activeMemberId,
  });
  // Admission is synchronous. A failed local write must never restore the old household's authority.
  const admitted = useHomeStore.getState();
  void Promise.resolve(saved).catch(() => reportSaveFailure(admitted));
  return true;
}

/** Retry persistence against the latest data only if the original selection is still active. */
function reportSaveFailure(admitted: ReturnType<typeof useHomeStore.getState>) {
  /** The original home can be revisited later in the same login, with a different admission. */
  function stillActive() {
    const state = useHomeStore.getState();
    return state.membershipReady && state.activeHomeId === admitted.activeHomeId &&
      state.accountUserId === admitted.accountUserId && state.sessionEpoch === admitted.sessionEpoch &&
      state.authTaskVersion === admitted.authTaskVersion;
  }
  if (!stillActive()) return;
  AppFeedback.alert('Home changes weren’t saved', 'Your home is open, but reopening the app may restore older settings.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Retry', onPress: () => {
      if (stillActive()) void Promise.resolve(useHomeStore.setState({})).catch(() => reportSaveFailure(admitted));
    } },
  ]);
}
