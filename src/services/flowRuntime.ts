import type { SimulationSnapshot } from "../../packages/home-scene/src/simulationBridgeProtocol";
import { runtimePolicy } from "../config/runtimeMode";
import { getRoutineDependencyHealth } from "../features/devices/deviceChangeImpact";
import { homeEditorScope } from "../features/home-shell/homeEditorScope";
import { createRoutineSimulation, routineExecutionKey } from "../features/routines/simulationRoutineRuntime";
import { SimulationSaveError, type SimulationPersistence } from "../features/three-d-home/simulationPersistence";
import { hasCurrentMembershipAccess } from "../security/guestAccess";
import { roleHasPermission } from "../security/permissions";
import { isRoutineSavePending } from "../store/routinePersistence";
import { selectVisibleRoutines, type Routine } from "../store/routines";
import { useHomeStore, type Device, type FlowCondition, type HomeState } from "../store/useHomeStore";
import { AppFeedback } from "./appFeedback";
import { deviceClient } from "./deviceClient";
import { sendLocalNotification } from "./notifications";
import { readRoutineClock, type RoutineClock } from './routineClock';
import { RoutineMinuteLedger } from './routineMinuteLedger';
import { getRoutineTimeZone, readSharedHomeWeatherSettings, subscribeSharedHomeWeatherSettings } from './sharedHomeWeatherSettings';
import { subscribeHomeWeatherSettings } from './homeWeather';
import { isLocalWeatherDemo } from './homeWeatherScope';

const scheduledMinutes = new RoutineMinuteLedger();

type FlowRuntimeOptions = {
  flowCooldownMs?: number;
  timeTickMs?: number;
  /** Allow isolated simulation stores in tests without changing the active household. */
  simulationPersistence?: SimulationPersistence;
  /** Inject a verified clock in focused tests; production uses shared property settings. */
  getTimeZone?: () => string | null;
};

type RuntimeScope = Pick<HomeState, "authenticatedUserId" | "accountUserId" | "accountHomeId" | "activeHomeId" | "sessionEpoch" | "activeMemberId">;

/** Start the foreground preview executor; a hub remains necessary for always-on operation. */
export function startFlowRuntime(options: FlowRuntimeOptions = {}) {
  const cooldownMs = options.flowCooldownMs ?? 10_000;
  const lastRun = new Map<string, number>();
  const getTimeZone = options.getTimeZone ?? getRoutineTimeZone;
  const running = new Map<string, { controller: AbortController; definition: RoutineDefinition; executionKey: string }>();
  const lifetime = new AbortController();
  const initial = useHomeStore.getState();
  const simulation = createRoutineSimulation(initial, options.simulationPersistence);
  const scope: RuntimeScope = {
    authenticatedUserId: initial.authenticatedUserId,
    accountUserId: initial.accountUserId,
    activeHomeId: initial.activeHomeId,
    accountHomeId: initial.accountHomeId,
    sessionEpoch: initial.sessionEpoch,
    activeMemberId: initial.activeMemberId,
  };
  let deviceState = new Map(initial.devices.map((device) => [device.id, device.isOn]));
  let presenceState = new Map(initial.household.map((member) => [member.id, member.status]));

  /** All triggers share the same canonical identity, cooldown and action dispatcher. */
  const run = (routine: Routine, scheduled?: RoutineClock) => {
    if (!scopeIsCurrent(scope, lifetime.signal)) return;
    const now = Date.now();
    const state = useHomeStore.getState();
    const definition = routineDefinition(state, routine);
    if (!definition || !routine.enabled || !runnableRoutines(state).includes(routine)) return;
    const executionKey = routineExecutionKey(state, routine, simulation.snapshot);
    if (!executionKey || !conditionsPass(routine.conditions, scheduled ?? readRoutineClock(new Date(), getTimeZone()), state, simulation.snapshot)) return;
    // A due minute must remain available until the correct household simulation is ready.
    if (scheduled && !scheduledMinutes.claim(scope, routine.id, scheduled.minuteKey, now)) return;
    const previousRun = lastRun.get(routine.id);
    if (running.has(routine.id) || (previousRun !== undefined && now - previousRun < cooldownMs)) return;
    const execution = new AbortController();
    const cancel = () => execution.abort();
    lifetime.signal.addEventListener("abort", cancel, { once: true });
    running.set(routine.id, { controller: execution, definition, executionKey });
    lastRun.set(routine.id, now);
    // A disabled run stays cancelled even if the routine is enabled again quickly.
    const finish = () => {
      lifetime.signal.removeEventListener("abort", cancel);
      if (running.get(routine.id)?.controller === execution) running.delete(routine.id);
    };
    /** Check again after delays and inside the simulation's serialized mutation queue. */
    const readCurrent = (): HomeState | null => {
      if (!scopeIsCurrent(scope, execution.signal)) return null;
      const latest = useHomeStore.getState();
      const current = runnableRoutines(latest).find((item) => item.id === routine.id);
      return current?.enabled && routineDefinition(latest, current) === definition &&
        routineExecutionKey(latest, current, simulation.snapshot) === executionKey ? latest : null;
    };
    const target = executionKey === 'ordinary' ? null : simulation;
    void executeActions(routine, execution.signal, readCurrent, target).then(finish, (error: unknown) => {
      finish();
      // A failed save pauses the simulator and cancels dependent actions before this promise settles.
      if (!target || !scopeIsCurrent(scope, lifetime.signal)) return;
      if (error instanceof SimulationSaveError) {
        AppFeedback.alert("Routine interrupted", "The simulated device changed, but its new settings could not be saved.");
      } else if (!execution.signal.aborted) {
        AppFeedback.alert("Routine interrupted", "Check the simulated device settings. Some steps could not be completed.");
      }
    });
  };

  const stateUnsub = useHomeStore.subscribe((state, previous) => {
    if (!scopeIsCurrent(scope, lifetime.signal)) {
      running.forEach((execution) => execution.controller.abort());
      return;
    }
    const routines = runnableRoutines(state);
    for (const [id, execution] of running) {
      const current = routines.find((routine) => routine.id === id && routine.enabled);
      if (!current || routineDefinition(state, current) !== execution.definition ||
        routineExecutionKey(state, current, simulation.snapshot) !== execution.executionKey) {
        execution.controller.abort();
        running.delete(id);
      }
    }
    const changedDevices = state.devices === previous.devices ? [] : state.devices.filter((device) =>
      !usesScopedSimulation(state, device) && deviceState.has(device.id) && deviceState.get(device.id) !== device.isOn,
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
    for (const routine of selectVisibleRoutines(state)) {
      if (!routine.enabled) continue;
      const matches = routine.triggers.some((trigger) => trigger.type === "time" &&
        trigger.hour === clock.hour && trigger.minute === clock.minute,
      );
      if (matches) run(routine, clock);
    }
  };
  // Signed-in simulation registry fields are placeholders. Observe their canonical 3D state.
  const stopSimulation = simulation.subscribe((before, after) => {
    if (!scopeIsCurrent(scope, lifetime.signal)) return;
    const state = useHomeStore.getState();
    for (const routine of selectVisibleRoutines(state)) {
      if (!routine.enabled) continue;
      const matches = routine.triggers.some((trigger) => {
        if (trigger.type !== "device") return false;
        const device = state.devices.find((item) => item.id === trigger.deviceId);
        const id = device && usesScopedSimulation(state, device) && device.modelDeviceId;
        if (!id) return false;
        const previous = before.deviceStates[id]?.on;
        const value = after.deviceStates[id]?.on;
        return previous !== undefined && previous !== value && value === (trigger.state === "on");
      });
      if (matches) run(routine);
    }
  }, tick, () => {
    for (const execution of running.values()) {
      if (execution.executionKey !== 'ordinary') execution.controller.abort();
    }
  });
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
    stopSimulation();
    unsubscribeClock();
    unsubscribeSettings();
    stateUnsub();
  };
}

/** Fence delayed work to the account, home and actor that started this runtime. */
function scopeIsCurrent(scope: RuntimeScope, signal: AbortSignal): boolean {
  const state = useHomeStore.getState();
  if (signal.aborted || state.authTaskBlockingHome || scope.authenticatedUserId !== state.authenticatedUserId || scope.accountUserId !== state.accountUserId ||
    scope.activeHomeId !== state.activeHomeId || scope.accountHomeId !== state.accountHomeId || scope.sessionEpoch !== state.sessionEpoch ||
    scope.activeMemberId !== state.activeMemberId) return false;
  const localDemo = runtimePolicy.allowUnauthenticatedDemo && !state.accountUserId &&
    !state.authenticatedUserId && !state.activeHomeId;
  const verifiedMembership = state.membershipReady && Boolean(state.authenticatedUserId && state.activeHomeId) &&
    (!state.accountUserId || state.accountUserId === state.authenticatedUserId);
  if (!localDemo && !verifiedMembership) return false;
  const member = state.household.find((candidate) => candidate.id === state.activeMemberId);
  if (!member || !hasCurrentMembershipAccess(member)) return false;
  const overrides = state.memberPermissionOverrides.filter((item) => item.memberId === member.id);
  // Execution may serve read-only members, but cannot observe a revoked household view.
  return roleHasPermission(member.role, "device.view", overrides);
}

/** The offline demo projects even its simulation-only openings into the live device registry. */
function usesScopedSimulation(state: HomeState, device: Device): boolean {
  return Boolean(state.accountUserId && device.simulationOnly);
}

/** Conditions are ANDed; overnight ranges intentionally wrap across midnight. */
function conditionsPass(conditions: FlowCondition[], clock: RoutineClock | null, state: HomeState,
  snapshot: SimulationSnapshot | null): boolean {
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
        if (!device) return false;
        const on = usesScopedSimulation(state, device) ? snapshot?.deviceStates[device.modelDeviceId ?? '']?.on : device.isOn;
        return on === (condition.state === "on");
      }
      case "day": return clock !== null && condition.days.includes(clock.day);
    }
  });
}

type RoutineDefinition = HomeState['rules'][number] | HomeState['flows'][number];

/** Preserve authorization filtering while excluding stale scene scopes and unavailable references. */
function runnableRoutines(state: HomeState): Routine[] {
  const scope = homeEditorScope(state);
  return selectVisibleRoutines(state).filter((routine) => !isRoutineSavePending(scope, routine.id)
    && !getRoutineDependencyHealth(routine, state).needsReview);
}

/** A saved source record is the execution revision; replacing it invalidates already queued steps. */
function routineDefinition(state: HomeState, routine: Routine): RoutineDefinition | undefined {
  return routine.source.kind === 'rule'
    ? state.rules.find((rule) => rule.id === routine.source.id)
    : state.flows.find((flow) => flow.id === routine.source.id);
}

/** Sequential actions retain the normal command authorization and scene boundaries. */
async function executeActions(routine: Routine, signal: AbortSignal, readCurrent: () => HomeState | null,
  simulation: ReturnType<typeof createRoutineSimulation> | null) {
  for (const action of routine.actions) {
    if (!readCurrent()) return;
    switch (action.type) {
      case "delay":
        await sleep((Number.isFinite(action.seconds) ? Math.max(1, action.seconds) : 1) * 1000, signal);
        break;
      case "toggle":
      case "set-ac":
      case "set-brightness":
        if (simulation) {
          await simulation.apply(action, readCurrent);
        } else if (action.type === "toggle") {
          await deviceClient.sendCommand({ op: "toggle", deviceId: action.deviceId, on: action.on });
        } else if (action.type === "set-ac") {
          await deviceClient.sendCommand({ op: "set-temp", deviceId: action.deviceId, value: action.tempC, mode: action.mode });
        } else {
          await deviceClient.sendCommand({ op: "set-brightness", deviceId: action.deviceId, value: action.brightness });
        }
        break;
      case "run-scene":
        await useHomeStore.getState().runScene(action.sceneId, { signal });
        break;
      case "notify":
        await sendLocalNotification("VantaHome routine", action.message, { kind: "automation" }, {
          shouldSend: () => Boolean(readCurrent()),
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
