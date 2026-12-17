import { useEffect, useRef, useState } from "react";
import {
  assertRoutineWriteAccess,
  selectVisibleDevices,
  selectVisibleRooms,
  useHomeStore,
  type HomeState,
} from "../../store/useHomeStore";
import {
  canManageRoutines,
  type RoutineDraft,
} from "../../store/routines";
import { homeEditorScope } from "../../features/home-shell/homeEditorScope";
import { assertRoutineReferences } from "../../store/routineAccess";
import { selectReviewableRoutines } from "../../features/devices/definitionReviewAccess";
import { getRoutineDependencyHealth } from "../../features/devices/deviceChangeImpact";

const SCOPE_CHANGED =
  "Your home or sign-in changed. Return to Routines to start again.";
const ACCESS_CHANGED =
  "You no longer have permission to manage routines. Return to Routines to continue.";

export type RoutineReviewScope = { scope: string; scopeFor: (state: HomeState) => string };

/** Fence a draft to its original session while allowing normal telemetry and availability updates. */
export function useRoutineEditorGuard(review?: RoutineReviewScope) {
  const scopeFor = review?.scopeFor ?? homeEditorScope;
  const currentScope = useHomeStore(scopeFor);
  const permitted = useHomeStore(canManageRoutines);
  const [initialScope] = useState(review?.scope ?? currentScope);
  const [invalidated, setInvalidated] = useState(false);
  const invalidatedRef = useRef(false);

  useEffect(() => {
    /** Latch the first identity change, including an away-and-back change in a single React batch. */
    const observeScope = (state: HomeState) => {
      if (scopeFor(state) === initialScope) return;
      invalidatedRef.current = true;
      setInvalidated(true);
    };
    observeScope(useHomeStore.getState());
    return useHomeStore.subscribe(observeScope);
  }, [initialScope, scopeFor]);

  const unavailable =
    invalidated || currentScope !== initialScope
      ? SCOPE_CHANGED
      : !permitted
        ? ACCESS_CHANGED
        : null;

  /** Check fresh state at the mutation boundary so previously rendered callbacks cannot cross scopes. */
  function validate(routineId?: string, draft?: RoutineDraft): string | null {
    const state = useHomeStore.getState();
    if (invalidatedRef.current || scopeFor(state) !== initialScope)
      return SCOPE_CHANGED;
    if (!canManageRoutines(state)) return ACCESS_CHANGED;
    if (
      routineId &&
      !selectReviewableRoutines(state).some((routine) => routine.id === routineId)
    )
      return "This routine is no longer available in your household view.";
    if (!draft) return null;
    try {
      // An edited Ask proposal must remain fully simulation-bound, even if every original target changed.
      if (review) return assertRoutineWriteAccess(state, draft) ? null : "Keep a simulated device in this routine to save it.";
      assertRoutineReferences(draft, {
        devices: selectVisibleDevices(state),
        rooms: selectVisibleRooms(state),
        scenes: state.scenes,
        household: state.household,
      });
      if (getRoutineDependencyHealth(draft, state).needsReview)
        return "Review the unavailable devices, people or scenes in When, Only if and Do before saving.";
      return null;
    } catch (cause) {
      return cause instanceof Error
        ? cause.message
        : "Review the routine's devices and scenes before saving.";
    }
  }

  return { unavailable, validate };
}
