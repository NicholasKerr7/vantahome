import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';
import {
  isComfortKind, MAX_CONCIERGE_CONTEXT_AGE_MS, MAX_CONCIERGE_ROUTINE_ACTIONS,
  parseConciergeResponse, type ConciergeResponse,
} from '../../../shared/home-concierge/contract';
import { canManageRoutines } from '../../store/routineAccess';
import { routineDraft, type RoutineDraft } from '../../store/routineModel';
import { assertRoutineWriteAccess, useHomeStore, type HomeState, type Weekday } from '../../store/useHomeStore';
import type { ControlSnapshot } from '../three-d-home/simulationControlClient';
import { assistantAuthorizationFingerprint, assistantSceneDraft, type AssistantContext } from './assistantContext';

const WEEKDAYS: Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Admit only paused, typed weekly proposals that resolve entirely to controllable, bound simulator fixtures. */
function admitsRoutine(state: HomeState, draft: RoutineDraft): boolean {
  if (!state.accountUserId || !canManageRoutines(state) || draft.enabled !== false
    || draft.triggers.length !== 1 || draft.triggers[0].type !== 'time' || draft.conditions.length > 1
    || draft.actions.length > MAX_CONCIERGE_ROUTINE_ACTIONS) return false;
  const condition = draft.conditions[0];
  if (condition && (condition.type !== 'day' || !condition.days.length
    || new Set(condition.days).size !== condition.days.length)) return false;
  const seen = new Set<string>();
  for (const action of draft.actions) {
    if (action.type !== 'toggle' && action.type !== 'set-brightness') return false;
    const device = state.devices.find(item => item.id === action.deviceId);
    if (!device || !isComfortKind(device.kind) || device.kind === 'blinds' || seen.has(device.id)) return false;
    seen.add(device.id);
  }
  try { return assertRoutineWriteAccess(state, draft); }
  catch { return false; }
}

/** Verify the exact settings against both snapshots. A review never imports a saved scene or schedules a run. */
export function assistantRoutineDraft(response: ConciergeResponse, context: AssistantContext, state: HomeState,
  snapshot: ControlSnapshot, now = Date.now()): RoutineDraft | null {
  const parsed = parseConciergeResponse(response, context.devices, context.canDraft);
  if (!parsed?.routine) return null;
  const { name, explanation, actions, days, hour, minute } = parsed.routine;
  // Apply the scene review's grant, capability, expiry and stale-value checks to the same explicit patches.
  const checked = assistantSceneDraft({
    title: parsed.title, answer: parsed.answer, deviceIds: parsed.deviceIds, scene: { name, explanation, actions },
  }, context, state, snapshot, now);
  if (!checked) return null;
  const draft: RoutineDraft = {
    name, enabled: false,
    triggers: [{ type: 'time', hour, minute }],
    conditions: days.length === 7 ? [] : [{ type: 'day', days: WEEKDAYS.filter((_, day) => days.includes(day)) }],
    actions: actions.map(({ deviceId, values }) => values.brightness !== undefined
      ? { type: 'set-brightness', deviceId, brightness: values.brightness }
      : { type: 'toggle', deviceId, on: values.isOn === true }),
  };
  return admitsRoutine(state, draft) ? draft : null;
}

type PendingReview = {
  token: string;
  fingerprint: string;
  deadline: number;
  draft: RoutineDraft;
  dispose: () => void;
};
let pending: PendingReview | null = null;

/** Erase the pending handoff and release its short-lived listeners. */
export function clearAssistantRoutine(): void {
  pending?.dispose();
  pending = null;
}

/** Carry only a random receipt through navigation, never text, household IDs or scheduling commands. */
export function stageAssistantRoutine(draft: RoutineDraft, deadline: number): string {
  clearAssistantRoutine();
  const state = useHomeStore.getState();
  const now = Date.now();
  if (!Number.isSafeInteger(deadline) || deadline <= now || !admitsRoutine(state, draft)) {
    throw new Error('This routine is unavailable. Ask for a fresh draft.');
  }
  const fingerprint = assistantAuthorizationFingerprint(state);
  const token = Crypto.randomUUID();
  const expires = Math.min(now + MAX_CONCIERGE_CONTEXT_AGE_MS, deadline);
  const timeout = setTimeout(clearAssistantRoutine, expires - now);
  const background = AppState.addEventListener('change', next => { if (next !== 'active') clearAssistantRoutine(); });
  const stop = useHomeStore.subscribe(current => {
    if (!canManageRoutines(current) || assistantAuthorizationFingerprint(current) !== fingerprint) clearAssistantRoutine();
  });
  pending = {
    token, fingerprint, deadline: expires, draft: routineDraft(draft),
    dispose: () => { clearTimeout(timeout); background.remove(); stop(); },
  };
  return token;
}

/** Consume once, and never let a stale navigation event discard a newer proposal. */
export function consumeAssistantRoutine(token: string): RoutineDraft | null {
  const review = pending;
  if (!review || token !== review.token) return null;
  clearAssistantRoutine();
  const state = useHomeStore.getState();
  return review.deadline > Date.now() && review.fingerprint === assistantAuthorizationFingerprint(state)
    && admitsRoutine(state, review.draft) ? review.draft : null;
}
