import { cacheRecord, cacheReference } from './cachedDeviceValidation';
import { validCachedRoutineCollections } from './cachedRoutineValidation';
import type { Device, HomeState, Scene } from './useHomeStore';
import type { RoutineCollections } from './routineModel';

type Definitions = Pick<HomeState, 'scenes' | 'rules' | 'flows'>;

/** An inactive home retains personal definitions only, never a registry, role or runtime state. */
export type SavedHomeDefinitions = Definitions & { homeId: string };

/** Reusable camera locations must not survive in a device or scene patch on disk. */
export function withoutCameraUrls<T extends Partial<Device>>(device: T) {
  const { streamUrl, thumbnailUrl, lastThumbnailUrl, ...safe } = device;
  return safe;
}

/** Keep authored demo presets out of signed-in homes and strip camera credentials in both modes. */
export function scenesForStorage(scenes: Scene[], signedIn: boolean): Scene[] {
  return scenes.map((scene) => ({
    ...scene,
    ...(signedIn ? { modelPreset: undefined } : {}),
    actions: scene.actions.map((action) => action.type === 'patch'
      ? { ...action, patch: withoutCameraUrls(action.patch) } : action),
  }));
}

/** Only a complete, validated definition set may be attached to a second household. */
function validDefinitions(value: unknown): value is SavedHomeDefinitions {
  return cacheRecord(value) && cacheReference(value.homeId) && value.homeId.trim() === value.homeId
    && Array.isArray(value.scenes) && Array.isArray(value.rules) && Array.isArray(value.flows)
    && validCachedRoutineCollections(value);
}

/** Reject ambiguous ownership before hydration. Legacy single-home caches have no archive. */
export function readInactiveDefinitions(state: Record<string, unknown>): SavedHomeDefinitions[] | undefined {
  const saved = state.inactiveHomeDefinitions;
  if (saved === undefined) return undefined;
  if (!Array.isArray(saved) || !cacheReference(state.accountUserId) || !cacheReference(state.accountHomeId)) {
    throw new Error('Invalid home definition cache.');
  }
  const seen = new Set([state.accountHomeId]);
  return saved.map((entry: unknown) => {
    if (!validDefinitions(entry) || seen.has(entry.homeId)) throw new Error('Invalid saved home.');
    seen.add(entry.homeId);
    return { homeId: entry.homeId, scenes: scenesForStorage(entry.scenes, true), rules: entry.rules, flows: entry.flows };
  });
}

/** A confirmed loss of membership requires an explicit resume after rejoining. */
export function pausedSchedules({ rules, flows }: RoutineCollections): RoutineCollections {
  return {
    rules: rules.map((rule) => rule.enabled ? { ...rule, enabled: false } : rule),
    flows: flows.map((flow) => flow.enabled ? { ...flow, enabled: false } : flow),
  };
}

/** Preserve local edits when a home is no longer listed, without silently restoring active schedules. */
export function pauseRemovedHomes(saved: SavedHomeDefinitions[] | undefined, currentIds: ReadonlySet<string> | undefined) {
  if (!saved || !currentIds || saved.every((home) => currentIds.has(home.homeId))) return saved;
  return saved.map((home) => currentIds.has(home.homeId) ? home : { ...home, ...pausedSchedules(home) });
}

/** Swap a verified home in a single account write. Never leave a stale copy of the active home. */
export function switchHomeDefinitions(
  current: HomeState, homeId: string, confirmed: RoutineCollections,
): Definitions & Pick<HomeState, 'inactiveHomeDefinitions'> {
  const saved = current.inactiveHomeDefinitions ?? [];
  const incoming = saved.find((home) => home.homeId === homeId);
  const remaining = saved.filter((home) => home.homeId !== homeId && home.homeId !== current.accountHomeId);
  if (current.accountHomeId && (current.scenes.length || confirmed.rules.length || confirmed.flows.length)) {
    remaining.push({
      homeId: current.accountHomeId, scenes: scenesForStorage(current.scenes, true),
      rules: confirmed.rules, flows: confirmed.flows,
    });
  }
  return {
    scenes: incoming?.scenes ?? [], rules: incoming?.rules ?? [], flows: incoming?.flows ?? [],
    inactiveHomeDefinitions: remaining.length ? remaining : undefined,
  };
}
