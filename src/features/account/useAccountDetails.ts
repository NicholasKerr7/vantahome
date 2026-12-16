import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabaseClient';
import { useHomeStore } from '../../store/useHomeStore';
import { accountHomes, type AccountHome } from './accountHomes';
import { isAccountScopeCurrent, type AccountScope } from './accountIdentity';

type Details = { scopeKey: string; loading: boolean; email: string | null; emailConfirmed: boolean; homes: AccountHome[]; error: string | null };

/** Read the verified email and eligible home names only while the account sheet is open. */
export function useAccountDetails(scope: AccountScope, homeId: string | null) {
  const { authenticatedUserId, accountUserId, activeHomeId, accountHomeId, sessionEpoch, membershipReady } = scope;
  const scopeKey = JSON.stringify([authenticatedUserId, accountUserId, activeHomeId, accountHomeId, sessionEpoch, membershipReady, homeId]);
  const [attempt, setAttempt] = useState(0);
  const [details, setDetails] = useState<Details | null>(null);
  const eligible = Boolean(supabase && authenticatedUserId && accountUserId === authenticatedUserId);
  useEffect(() => {
    if (!eligible || !supabase) return;
    const client = supabase;
    let cancelled = false;
    const requestScope = { authenticatedUserId, accountUserId, activeHomeId, accountHomeId, sessionEpoch, membershipReady };
    /** Check both unmount and account changes before publishing private account data. */
    const current = () => !cancelled && isAccountScopeCurrent(requestScope, useHomeStore.getState());
    setDetails({ scopeKey, loading: true, email: null, emailConfirmed: false, homes: [], error: null });
    /** Resolve identity first; an unexpected user must never trigger a household read. */
    async function load() {
      try {
        const { data, error } = await client.auth.getUser();
        if (!current()) return;
        if (error || !authenticatedUserId || data.user?.id !== authenticatedUserId) throw new Error('Account verification failed');
        const email = typeof data.user.email === 'string' ? data.user.email : null;
        const emailConfirmed = Boolean(data.user.email_confirmed_at);
        setDetails({ scopeKey, loading: Boolean(homeId), email, emailConfirmed, homes: [], error: null });
        if (!homeId) return;
        // Keep the sheet at one household read, scoped to the verified user even for owners.
        const result = await client.from('home_members')
          .select('user_id, home_id, role, access_expires_at, homes(id, name)')
          .eq('user_id', authenticatedUserId);
        if (!current()) return;
        const homes = result.error ? [] : accountHomes(result.data, authenticatedUserId);
        const verified = homes.some((home) => home.id === homeId);
        setDetails({ scopeKey, loading: false, email, emailConfirmed, homes: verified ? homes : [],
          error: verified ? null : 'The home name could not be refreshed.' });
      } catch {
        if (current()) setDetails({ scopeKey, loading: false, email: null, emailConfirmed: false, homes: [],
          error: 'Account details could not be verified. Check your connection and try again.' });
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [eligible, authenticatedUserId, accountUserId, activeHomeId, accountHomeId, sessionEpoch, membershipReady, homeId, scopeKey, attempt]);
  const visible = details?.scopeKey === scopeKey ? details : null;
  return {
    loading: eligible && (visible?.loading ?? true), email: visible?.email ?? null,
    emailConfirmed: visible?.emailConfirmed ?? false, homeName: visible?.homes.find((home) => home.id === homeId)?.name ?? null,
    homes: visible?.homes ?? [],
    error: visible?.error ?? null,
    retry: () => setAttempt((value) => value + 1),
  };
}
