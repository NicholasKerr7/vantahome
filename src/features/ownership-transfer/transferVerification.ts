import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { accountAuthVerifier } from '../../services/supabaseClient';
import type { TransferScope } from './ownershipTransferService';

export type VerificationStep = { kind: 'password' }
  | { kind: 'code'; factors: { id: string; label: string }[] }
  | { kind: 'verified' };

const EXPIRED = 'Verification expired. Refresh and review the transfer again.';
const FAILED = 'Could not verify your account. Check your connection and try again.';

/** Distinguish a denied recent-auth check from an ambiguous transfer response. */
export class TransferVerificationRequired extends Error {
  constructor(readonly requiresFactor: boolean) {
    super(requiresFactor
      ? 'Verify your password and second factor to continue.'
      : 'Verify your password within five minutes of the transfer.');
  }
}

/** Only these local, non-sensitive messages may appear on the credential panel. */
class VerificationError extends Error {}

/** Keep password and MFA operations off the app's persistent session and its auth listeners. */
function temporaryAccount(): SupabaseClient {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new VerificationError('Account verification is unavailable.');
  return createClient(url, key, { auth: {
    storageKey: 'ownership-' + randomUUID(), autoRefreshToken: false, persistSession: false, detectSessionInUrl: false,
  } });
}

/** Bind a single temporary login to the original account, role, home, session and transfer decision. */
export class TransferVerification {
  private client?: SupabaseClient;
  private closed = false;
  private pending = false;
  private token?: string;
  private step: VerificationStep = { kind: 'password' };
  readonly deadline = Date.now() + 5 * 60_000;

  constructor(private readonly scope: TransferScope, readonly action: 'offer' | 'accept',
    readonly target: string, private readonly requiresFactor: boolean) {}

  /** Restart the whole review after expiry, identity change or an unsupported factor. */
  get canRetry() {
    return !this.closed && Date.now() < this.deadline;
  }

  /** Dispose only this isolated login. Never sign out the user's active app session. */
  close() {
    this.closed = true;
    this.token = undefined;
    if (this.pending) return; // A late password reply must be revoked after it has created the session.
    const client = this.client;
    this.client = undefined;
    // A network interruption cannot restore the in-memory proof or cause a second submission.
    if (client) void client.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }

  /** Refuse delayed replies and a stale user even if verification succeeded off-screen. */
  private check(current: () => boolean) {
    if (this.closed || Date.now() >= this.deadline || !current()) throw new VerificationError(EXPIRED);
  }

  /** Use the verified address from the original session. No editable email or household metadata is trusted. */
  private async password(original: string, password: string, current: () => boolean): Promise<VerificationStep> {
    if (!password) throw new VerificationError('Enter your account password.');
    if (!accountAuthVerifier) throw new VerificationError('Account verification is unavailable.');
    const account = await accountAuthVerifier.auth.getUser(original);
    this.check(current);
    const user = account.data.user;
    if (account.error || user?.id !== this.scope.user || !user.email || !user.email_confirmed_at) {
      this.close();
      throw new VerificationError('Refresh your account before continuing.');
    }
    const client = this.client ??= temporaryAccount();
    const login = await client.auth.signInWithPassword({ email: user.email, password });
    this.check(current);
    if (login.error) throw new VerificationError('Password could not be verified. Check it and try again.');
    if (login.data.user?.id !== this.scope.user || login.data.session?.user.id !== this.scope.user) {
      this.close();
      throw new VerificationError('Your signed-in account changed. Refresh and review again.');
    }
    const result = await client.auth.mfa.listFactors();
    this.check(current);
    if (result.error) { this.close(); throw new VerificationError(FAILED); }
    const enrolled = result.data.all.filter((factor) => factor.status === 'verified');
    const factors = enrolled.filter((factor) => factor.factor_type === 'totp')
      .map((factor, index) => ({ id: factor.id, label: factor.friendly_name?.trim() || 'Authenticator ' + (index + 1) }));
    if (factors.length) return { kind: 'code', factors };
    if (enrolled.length || this.requiresFactor) {
      this.close();
      throw new VerificationError('This account requires a second factor. Only authenticator apps are supported here.');
    }
    return { kind: 'verified' };
  }

  /** Complete only a verified authenticator belonging to this same newly verified account. */
  private async factor(code: string, id: string | undefined, current: () => boolean): Promise<VerificationStep> {
    if (!this.client || this.step.kind !== 'code' || !id || !this.step.factors.some((item) => item.id === id)
        || !/^\d{6}$/.test(code)) throw new VerificationError('Enter the six digits from your authenticator.');
    const mfa = this.client.auth.mfa;
    const result = await mfa.challengeAndVerify({ factorId: id, code });
    this.check(current);
    if (result.error) throw new VerificationError('Code could not be verified. Try your latest authenticator code.');
    const assurance = await mfa.getAuthenticatorAssuranceLevel();
    this.check(current);
    if (assurance.error || assurance.data.currentLevel !== 'aal2') throw new VerificationError(FAILED);
    return { kind: 'verified' };
  }

  /** Consume an input without retaining it. Keep only a short-lived JWT outside the displayed model. */
  async verify(original: string, input: string, factorId: string | undefined, current: () => boolean): Promise<VerificationStep> {
    if (this.pending || this.step.kind === 'verified') throw new Error(EXPIRED);
    this.pending = true;
    try {
      this.check(current);
      this.step = this.step.kind === 'password'
        ? await this.password(original, input, current)
        : await this.factor(input, factorId, current);
      this.check(current);
      if (this.step.kind === 'verified') {
        const result = await this.client?.auth.getSession();
        this.check(current);
        const session = result?.data.session;
        if (result?.error || session?.user.id !== this.scope.user || !session.access_token) throw new VerificationError(FAILED);
        this.token = session.access_token;
      }
      return this.step;
    } catch (error) {
      if (this.step.kind === 'verified') this.close();
      throw new Error(error instanceof VerificationError ? error.message : FAILED);
    } finally {
      this.pending = false;
      if (this.closed) this.close();
    }
  }

  /** The credential can authorize exactly one matching RPC. The server checks freshness and authority again. */
  consume(scope: TransferScope, action: string, target: string, current: () => boolean): string {
    this.check(current);
    if (!this.token || this.action !== action || this.target !== target || this.scope.user !== scope.user
      || this.scope.epoch !== scope.epoch || this.scope.role !== scope.role || this.scope.home !== scope.home) {
      throw new VerificationError(EXPIRED);
    }
    const token = this.token;
    this.token = undefined;
    return token;
  }
}
