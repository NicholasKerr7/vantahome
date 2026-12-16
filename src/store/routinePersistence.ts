import { homeEditorScope } from '../features/home-shell/homeEditorScope';
import { canManageRoutines } from './routineAccess';
import { selectRoutines, type RoutineChange, type RoutineCollections } from './routineModel';
import { assertRoutineWriteAccess, canWriteHomeCache, prepareRoutineChange, useHomeStore, type HomeState } from './useHomeStore';

export type { RoutineChange };

const pending = new Map<string, { id: string; before: HomeState }>();

/** A switch can race an optimistic edit. Archive only what was saved before that edit. */
export function confirmedRoutinesForSwitch(state: HomeState): RoutineCollections {
  for (const { before } of pending.values()) {
    if (before.accountUserId === state.accountUserId && before.sessionEpoch === state.sessionEpoch &&
        before.authTaskVersion === state.authTaskVersion && before.accountHomeId === state.accountHomeId) {
      return { rules: before.rules, flows: before.flows };
    }
  }
  return { rules: state.rules, flows: state.flows };
}

/** The runtime must not activate a draft before its local write has succeeded. */
export function isRoutineSavePending(scope: string, id: string): boolean {
  return pending.get(scope)?.id === id;
}

/** Undo only this optimistic write, never a different account, household or newer edit. */
async function rollbackRoutineChange(before: HomeState, patch: Partial<RoutineCollections>): Promise<void> {
  const current = useHomeStore.getState();
  if (current.sessionEpoch !== before.sessionEpoch || current.accountUserId !== before.accountUserId ||
      current.accountHomeId !== before.accountHomeId || current.rules !== (patch.rules ?? before.rules) ||
      current.flows !== (patch.flows ?? before.flows)) return;
  try {
    await useHomeStore.setState({ rules: before.rules, flows: before.flows });
  } catch {
    // Zustand has restored memory synchronously, but storage could still contain the attempted write.
    throw new Error('Routine storage is unavailable. Reopen your routines to check the saved version.');
  }
}

/** Commit to the current account's storage and return the stable, public routine ID. */
export async function persistRoutineChange(change: RoutineChange, scope: string): Promise<string> {
  const before = useHomeStore.getState();
  if (homeEditorScope(before) !== scope || !canWriteHomeCache()) {
    throw new Error('Home access changed. Reopen the routine and try again.');
  }
  if (pending.has(scope)) throw new Error('Please wait for the previous routine to finish saving.');
  const plan = prepareRoutineChange(before, change);
  if (!plan) throw new Error('This routine is no longer available.');
  pending.set(scope, { id: plan.id, before });
  let written = false;
  try {
    // Zustand updates subscribers immediately but returns the scoped storage write.
    await useHomeStore.setState(plan.patch);
    written = true;
    const current = useHomeStore.getState();
    if (homeEditorScope(current) !== scope || !canManageRoutines(current)) {
      throw new Error('Home access changed. Check your routines after reconnecting.');
    }
    if (change.type !== 'remove') {
      // Room assignments and command grants can change independently of the session.
      const saved = selectRoutines(current).find((candidate) => candidate.id === plan.id);
      if (!saved) throw new Error('This routine is no longer available.');
      assertRoutineWriteAccess(current, saved);
    }
    return plan.id;
  } catch (error) {
    await rollbackRoutineChange(before, plan.patch);
    if (written) throw error;
    throw new Error('Unable to save the routine on this device. Please try again.');
  } finally {
    pending.delete(scope);
  }
}
