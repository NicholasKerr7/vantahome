import { useLayoutEffect, useRef, useState } from 'react';
import { applyMembershipSnapshot, syncMembershipFromSupabase } from '../../services/membership';
import { isAccountScopeCurrent, type AccountScope } from './accountIdentity';
import { useHomeStore } from '../../store/useHomeStore';
import type { AccountHome } from './accountHomes';

/** Reverify the selected home while the original account sheet is still open. */
export function useHomeSwitch(scope: AccountScope, homes: readonly AccountHome[], onClose: () => void) {
  const [open, setOpen] = useState(false);
  const [pendingHomeId, setPendingHomeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<symbol | null>(null);
  const { authenticatedUserId, activeHomeId, sessionEpoch } = scope;
  const available = Boolean(scope.membershipReady && authenticatedUserId && activeHomeId &&
    scope.accountUserId === authenticatedUserId && scope.accountHomeId === activeHomeId &&
    homes.length > 1 && homes.some((home) => home.id === activeHomeId));

  // Discard late verification if the account closes, signs out or changes home.
  useLayoutEffect(() => () => { request.current = null; }, [authenticatedUserId, activeHomeId, sessionEpoch, scope.membershipReady]);

  /** Cancel immediately, including a sheet dismissed while the network is still busy. */
  function dismiss() {
    request.current = null;
    setOpen(false);
    setError(null);
    setPendingHomeId(null);
  }

  /** The list is a navigation hint. Only fresh registry and policy data can grant entry. */
  async function select(homeId: string) {
    const selected = homes.find((home) => home.id === homeId);
    if (!open || !available || !selected || !authenticatedUserId || homeId === activeHomeId || request.current ||
        !isAccountScopeCurrent(scope, useHomeStore.getState())) return;
    const token = Symbol();
    request.current = token;
    setPendingHomeId(homeId);
    setError(null);
    try {
      const snapshot = await syncMembershipFromSupabase(authenticatedUserId, homeId);
      if (request.current !== token || !isAccountScopeCurrent(scope, useHomeStore.getState())) return;
      const actor = snapshot?.household.find((member) => member.id === authenticatedUserId);
      if (!snapshot || snapshot.homeId !== homeId || actor?.role !== selected.role ||
          !applyMembershipSnapshot(snapshot, sessionEpoch)) {
        setError('Access may have changed. Refresh your homes and try again.');
        return;
      }
      onClose();
    } catch {
      if (request.current === token) setError('Couldn’t verify this home. Check your connection and try again.');
    } finally {
      if (request.current === token) {
        request.current = null;
        setPendingHomeId(null);
      }
    }
  }

  return { available, open: open && available, pendingHomeId, error, select, show: () => setOpen(true), dismiss };
}
