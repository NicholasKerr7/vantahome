import { useEffect, useRef, useState } from 'react';
import { persistRoutineChange, type RoutineChange } from '../../store/routinePersistence';
import { useHomeStore } from '../../store/useHomeStore';
import { homeEditorScope } from '../home-shell/homeEditorScope';
import { currentRoutineTarget, type RoutineTarget } from '../three-d-home/useDeviceRoutines';
import { routineIncludesDevice } from './deviceRoutinePresets';
import { selectReviewableRoutines } from '../devices/definitionReviewAccess';

/** Fence callbacks to one mounted editor and wait for its account's write before leaving. */
export function useRoutineMutation(target?: RoutineTarget, onSaving?: (pending: boolean) => void) {
  const scope = useHomeStore(homeEditorScope);
  const mounted = useRef(true);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  /** Validate both the current definition and the proposed replacement at the point of activation. */
  async function submit(change: RoutineChange, onSuccess: () => void) {
    if (busy.current || !mounted.current) return;
    const state = useHomeStore.getState();
    if (target) {
      const original = 'id' in change && selectReviewableRoutines(state).find((item) => item.id === change.id);
      const proposed = change.type === 'create' ? change.draft
        : change.type === 'update' && original ? { ...original, ...change.draft } : undefined;
      if (proposed && !routineIncludesDevice(proposed, target.deviceId, state.scenes)) {
        setError('Keep this device in the routine or return to Routines to change its targets.');
        return;
      }
      if (!currentRoutineTarget(state, target) || ('id' in change &&
        (!original || !routineIncludesDevice(original, target.deviceId, state.scenes)))) {
        setError('This routine is no longer available for this device.');
        return;
      }
    }
    busy.current = true;
    setError(null);
    setPending(true);
    onSaving?.(true);
    try {
      await persistRoutineChange(change, scope);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to save this routine. Try again.');
      return;
    } finally {
      busy.current = false;
      if (mounted.current) {
        setPending(false);
        onSaving?.(false);
      }
    }
    const current = useHomeStore.getState();
    if (mounted.current && homeEditorScope(current) === scope && (!target || currentRoutineTarget(current, target))) {
      onSuccess();
    }
  }

  return { submit, pending, error, setError };
}
