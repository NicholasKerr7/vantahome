import { getRoutineDependencyHealth } from "../features/devices/deviceChangeImpact";
import { deviceClient } from "./deviceClient";
import { sendLocalNotification } from "./notifications";
import { useHomeStore, type FlowCondition, type HomeState } from "../store/useHomeStore";
import { runtimePolicy } from "../config/runtimeMode";
import { roleHasPermission } from "../security/permissions";
import { selectVisibleRoutines, type Routine } from "../store/routines";

import { readRoutineClock, type RoutineClock } from './routineClock';
import { RoutineMinuteLedger } from './routineMinuteLedger';
import { getRoutineTimeZone, readSharedHomeWeatherSettings, subscribeSharedHomeWeatherSettings } from './sharedHomeWeatherSettings';
import { subscribeHomeWeatherSettings } from './homeWeather';
import { isLocalWeatherDemo } from './homeWeatherScope';

const scheduledMinutes = new RoutineMinuteLedger();

type FlowRuntimeOptions = {
  flowCooldownMs?: number;
  timeTickMs?: number;
  /** Inject a verified clock in focused tests; production uses shared property settings. */
  getTimeZone?: () => string | null;
};

type RuntimeScope = Pick<HomeState, "authenticatedUserId" | "accountUserId" | "activeHomeId" | "sessionEpoch" | "activeMemberId">;

/** Start the foreground preview executor; a hub remains necessary for always-on operation. */
export function startFlowRuntime(options: FlowRuntimeOptions = {}) {
  const cooldownMs = options.flowCooldownMs ?? 10_000;
  const lastRun = new Map<string, number>();
  const getTimeZone = options.getTimeZone ?? getRoutineTimeZone;
  const running = new Map<string, { controller: AbortController; definition: RoutineDefinition }>();
  const lifetime = new AbortController();
  const initial = useHomeStore.getState();
  const scope: RuntimeScope = {
    authenticatedUserId: initial.authenticatedUserId,
    accountUserId: initial.accountUserId,
    activeHomeId: initial.activeHomeId,
    sessionEpoch: initial.sessionEpoch,
    activeMemberId: initial.activeMemberId,
  };
  let deviceState = new Map(initial.devices.map((device) => [device.id, device.isOn]));
  let presenceState = new Map(initial.household.map((member) => [member.id, member.status]));

  /** All triggers share the same canonical identity, cooldown and action dispatcher. */
  const run = (routine: Routine) => {
    if (!scopeIsCurrent(scope, lifetime.signal) || running.has(routine.id)) return;
    const now = Date.now();
    const previousRun = lastRun.get(routine.id);
    if (previousRun !== undefined && now - previousRun < cooldownMs) return;
    const state = useHomeStore.getState();
    const definition = routineDefinition(state, routine);
    if (!definition || !routine.enabled || getRoutineDependencyHealth(routine, state).needsReview) return;
    if (!conditionsPass(routine.conditions, readRoutineClock(new Date(), getTimeZone()), state)) return;
    const execution = new AbortController();
    const cancel = () => execution.abort();
    lifetime.signal.addEventListener("abort", cancel, { once: true });
    running.set(routine.id, { controller: execution, definition });
    lastRun.set(routine.id, now);
    // A disabled run stays cancelled even if the routine is enabled again quickly.
    const finish = () => {
      lifetime.signal.removeEventListener("abort", cancel);
      if (running.get(routine.id)?.controller === execution) running.delete(routine.id);
    };
    void executeActions(routine, definition, scope, execution.signal).then(finish, finish);
  };

  const stateUnsub = useHomeStore.subscribe((state, previous) => {
    if (!scopeIsCurrent(scope, lifetime.signal)) {
      running.forEach((execution) => execution.controller.abort());
      return;
    }
    const routines = runnableRoutines(state);
    for (const [id, execution] of running) {
      const current = routines.find((routine) => routine.id === id && routine.enabled);
      if (!current || routineDefinition(state, current) !== execution.definition) {
        execution.controller.abort();
        running.delete(id);
      }
    }
    const changedDevices = state.devices === previous.devices ? [] : state.devices.filter((device) =>
      deviceState.has(device.id) && deviceState.get(device.id) !== device.isOn,
    );
    const changedMembers = state.household === previous.household ? [] : state.household.filter((member) =>
      presenceState.has(member.id) && presenceState.get(member.id) !== member.status,
    );
    // Snapshot first: a device command may synchronously cause another store update.
    if (state.devices !== previous.devices) deviceState = new Map(state.devices.map((device) => [device.id, device.isOn]));
    if (state.household !== previous.household) presenceState = new Map(state.household.map((member) => [member.id, member.status]));
    const sceneId = state.lastSceneRun !== previous.lastSceneRun ? state.lastSceneRun?.sceneId : undefined;
    if (!changedDevices.length && !changedMembers.length && !sceneId) return;
    for (const routine of routines) {
      if (!routine.enabled) continue;
      const matches = routine.triggers.some((trigger) => {
        if (trigger.type === "device") return changedDevices.some((device) =>
          device.id === trigger.deviceId && device.isOn === (trigger.state === "on"),
        );
        if (trigger.type === "presence") return changedMembers.some((member) =>
          member.id === trigger.memberId && member.status === trigger.status,
        );
        return trigger.type === "scene" && trigger.sceneId === sceneId;
      });
      if (matches) run(routine);
    }
  });

  /** One minute marker covers all matching triggers, including promoted schedules. */
  const tick = () => {
    if (!scopeIsCurrent(scope, lifetime.signal)) return;
    const now = new Date();
    const clock = readRoutineClock(now, getTimeZone());
    if (!clock) return;
    const state = useHomeStore.getState();
    for (const routine of runnableRoutines(state)) {
      if (!routine.enabled) continue;
      const matches = routine.triggers.some((trigger) => trigger.type === "time" &&
        trigger.hour === clock.hour && trigger.minute === clock.minute,
      );
      if (!matches || !conditionsPass(routine.conditions, clock, state)) continue;
      if (!scheduledMinutes.claim(scope, routine.id, clock.minuteKey, now.getTime())) continue;
      run(routine);
    }
  };
  /** One runtime read serves every routine; scene reads share the same scoped cache. */
  const refreshTimeZone = (fresh = false) => {
    if (options.getTimeZone || isLocalWeatherDemo(useHomeStore.getState()) || !scopeIsCurrent(scope, lifetime.signal)) return;
    void readSharedHomeWeatherSettings(fresh).then(tick, () => {
      // The shared source publishes unavailable; time-based work waits for the next verified read.
    });
  };
  const unsubscribeClock = subscribeSharedHomeWeatherSettings(tick);
  const unsubscribeSettings = subscribeHomeWeatherSettings(refreshTimeZone);
  // Response latency extends cache freshness beyond this interval; periodic reads must bypass it.
  // Verification ticks only the current minute, never catching up missed or already claimed minutes.
  const refreshTimer = setInterval(() => refreshTimeZone(true), 60_000);
  refreshTimeZone();
  const timer = setInterval(tick, options.timeTickMs ?? 15_000);
  tick();
  return () => {
    lifetime.abort();
    clearInterval(timer);
    clearInterval(refreshTimer);
    unsubscribeClock();
    unsubscribeSettings();
    stateUnsub();
  };
}

/** Fence delayed work to the account, home and actor that started this runtime. */
function scopeIsCurrent(scope: RuntimeScope, signal: AbortSignal): boolean {
  const state = useHomeStore.getState();
  if (signal.aborted || scope.authenticatedUserId !== state.authenticatedUserId || scope.accountUserId !== state.accountUserId ||
    scope.activeHomeId !== state.activeHomeId || scope.sessionEpoch !== state.sessionEpoch ||
    scope.activeMemberId !== state.activeMemberId) return false;
  const localDemo = runtimePolicy.allowUnauthenticatedDemo && !state.accountUserId &&
    !state.authenticatedUserId && !state.activeHomeId;
  const verifiedMembership = state.membershipReady && Boolean(state.authenticatedUserId && state.activeHomeId) &&
    (!state.accountUserId || state.accountUserId === state.authenticatedUserId);
  if (!localDemo && !verifiedMembership) return false;
  const member = state.household.find((candidate) => candidate.id === state.activeMemberId);
  if (!member) return false;
  const overrides = state.memberPermissionOverrides.filter((item) => item.memberId === member.id);
  // Execution may serve read-only members, but cannot observe a revoked household view.
  return roleHasPermission(member.role, "device.view", overrides);
}

/** Conditions are ANDed; overnight ranges intentionally wrap across midnight. */
function conditionsPass(conditions: FlowCondition[], clock: RoutineClock | null, state: HomeState): boolean {
  const devices = new Map(state.devices.map((device) => [device.id, device]));
  const minutes = clock ? clock.hour * 60 + clock.minute : null;
  return conditions.every((condition) => {
    switch (condition.type) {
      case "time-range": {
        if (minutes === null) return false;
        const start = condition.startHour * 60 + condition.startMinute;
        const end = condition.endHour * 60 + condition.endMinute;
        return start <= end ? minutes >= start && minutes <= end : minutes >= start || minutes <= end;
      }
      case "device": {
        const device = devices.get(condition.deviceId);
        return Boolean(device && device.isOn === (condition.state === "on"));
      }
      case "day": return clock !== null && condition.days.includes(clock.day);
    }
  });
}

type RoutineDefinition = HomeState['rules'][number] | HomeState['flows'][number];

/** Preserve authorization filtering while excluding stale scene scopes and unavailable references. */
function runnableRoutines(state: HomeState): Routine[] {
  return selectVisibleRoutines(state).filter((routine) => !getRoutineDependencyHealth(routine, state).needsReview);
}

/** A saved source record is the execution revision; replacing it invalidates already queued steps. */
function routineDefinition(state: HomeState, routine: Routine): RoutineDefinition | undefined {
  return routine.source.kind === 'rule'
    ? state.rules.find((rule) => rule.id === routine.source.id)
    : state.flows.find((flow) => flow.id === routine.source.id);
}

/** Sequential actions retain the normal command authorization and scene boundaries. */
async function executeActions(routine: Routine, definition: RoutineDefinition, scope: RuntimeScope, signal: AbortSignal) {
  for (const action of routine.actions) {
    if (!scopeIsCurrent(scope, signal)) return;
    const state = useHomeStore.getState();
    const current = runnableRoutines(state).find((item) => item.id === routine.id);
    if (!current?.enabled || routineDefinition(state, current) !== definition) return;
    switch (action.type) {
      case "delay":
        await sleep((Number.isFinite(action.seconds) ? Math.max(1, action.seconds) : 1) * 1000, signal);
        break;
      case "toggle":
        await deviceClient.sendCommand({ op: "toggle", deviceId: action.deviceId, on: action.on });
        break;
      case "set-ac":
        await deviceClient.sendCommand({ op: "set-temp", deviceId: action.deviceId, value: action.tempC, mode: action.mode });
        break;
      case "set-brightness":
        await deviceClient.sendCommand({ op: "set-brightness", deviceId: action.deviceId, value: action.brightness });
        break;
      case "run-scene":
        await useHomeStore.getState().runScene(action.sceneId, { signal });
        break;
      case "notify":
        await sendLocalNotification("VantaHome routine", action.message, { kind: "automation" }, {
          shouldSend: () => {
            if (!scopeIsCurrent(scope, signal)) return false;
            const latest = useHomeStore.getState();
            const current = runnableRoutines(latest).find((item) => item.id === routine.id);
            return Boolean(current?.enabled && routineDefinition(latest, current) === definition);
          },
        });
        break;
    }
  }
}

/** Abortable delays stop immediately when the foreground session ends. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done();
  });
}
