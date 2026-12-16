import { createClient } from '@supabase/supabase-js';
import { TransferVerification } from '../transferVerification';
import { accountAuthVerifier } from '../../../services/supabaseClient';
import type { TransferScope } from '../ownershipTransferService';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'ephemeral-test-client' }));
jest.mock('../../../services/supabaseClient', () => ({ accountAuthVerifier: { auth: { getUser: jest.fn() } } }));

const scope: TransferScope = { user: 'owner', home: 'home', role: 'Owner', epoch: 7 };
const active = () => true;
const loggedIn = { id: scope.user, email: 'owner@example.invalid', email_confirmed_at: '2026-01-01T00:00:00Z' };
const session = { user: loggedIn, access_token: 'temporary-token' };
const authenticator = { id: 'active', factor_type: 'totp', status: 'verified' };
const login = { data: { user: loggedIn, session }, error: null };
const auth = {
  signInWithPassword: jest.fn(), getSession: jest.fn(), signOut: jest.fn(),
  mfa: { listFactors: jest.fn(), challengeAndVerify: jest.fn(), getAuthenticatorAssuranceLevel: jest.fn() },
};
const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://test.invalid';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-public-key';
  jest.mocked(createClient).mockReturnValue({ auth } as unknown as ReturnType<typeof createClient>);
  (accountAuthVerifier!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: loggedIn }, error: null });
  auth.signInWithPassword.mockResolvedValue(login);
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
  auth.mfa.listFactors.mockResolvedValue({ data: { all: [] }, error: null });
  auth.mfa.challengeAndVerify.mockResolvedValue({ error: null });
  auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
});
afterEach(() => { jest.useRealTimers(); });
afterAll(() => {
  if (originalUrl == null) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  if (originalKey == null) delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  else process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
});

test('a server-confirmed account supplies the only permitted email and leaves the persistent login alone', async () => {
  const proof = new TransferVerification(scope, 'offer', 'selected', false);
  await expect(proof.verify('primary', 'password', undefined, active)).resolves.toEqual({ kind: 'verified' });
  expect(accountAuthVerifier!.auth.getUser).toHaveBeenCalledWith('primary');
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: loggedIn.email, password: 'password' });
  expect(createClient).toHaveBeenCalledWith(expect.any(String), expect.any(String), { auth: expect.objectContaining({
    persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
  }) });
  expect(() => proof.consume({ ...scope, epoch: 8 }, 'offer', 'selected', active)).toThrow();
  expect(() => proof.consume(scope, 'accept', 'selected', active)).toThrow();
  expect(() => proof.consume(scope, 'offer', 'another', active)).toThrow();
  expect(proof.consume(scope, 'offer', 'selected', active)).toBe('temporary-token');
  expect(() => proof.consume(scope, 'offer', 'selected', active)).toThrow();
  proof.close();
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

test('account substitution before or after password submission fails closed', async () => {
  (accountAuthVerifier!.auth.getUser as jest.Mock).mockResolvedValueOnce({ data: { user: { ...loggedIn, id: 'other' } } });
  const proof = new TransferVerification(scope, 'offer', 'selected', false);
  await expect(proof.verify('primary', 'password', undefined, active)).rejects.toThrow('Refresh');
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
  expect(proof.canRetry).toBe(false);
  auth.signInWithPassword.mockResolvedValueOnce({ data: { ...login.data, session: { user: { id: 'other' } } } });
  const another = new TransferVerification(scope, 'offer', 'selected', false);
  await expect(another.verify('primary', 'password', undefined, active)).rejects.toThrow('account changed');
  expect(auth.mfa.listFactors).not.toHaveBeenCalled();
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

test('verified authenticator requires a matching code and AAL2 even if only the password was challenged initially', async () => {
  const proof = new TransferVerification(scope, 'accept', 'pending', false);
  auth.mfa.listFactors.mockResolvedValue({ data: { all: [authenticator, { ...authenticator, id: 'old', status: 'unverified' }] } });
  await expect(proof.verify('primary', 'password', undefined, active)).resolves.toEqual({
    kind: 'code', factors: [{ id: 'active', label: 'Authenticator 1' }],
  });
  await expect(proof.verify('primary', '123456', 'old', active)).rejects.toThrow();
  expect(auth.mfa.challengeAndVerify).not.toHaveBeenCalled();
  auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValueOnce({ data: { currentLevel: 'aal1' } });
  await expect(proof.verify('primary', '123456', 'active', active)).rejects.toThrow();
  expect(() => proof.consume(scope, 'accept', 'pending', active)).toThrow();
  await expect(proof.verify('primary', '123456', 'active', active)).resolves.toEqual({ kind: 'verified' });
  expect(auth.mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'active', code: '123456' });
  expect(proof.consume(scope, 'accept', 'pending', active)).toBe('temporary-token');
  proof.close();
});

test('unsupported or missing factors cannot downgrade an explicit server MFA requirement', async () => {
  for (const all of [[], [{ ...authenticator, factor_type: 'webauthn' }]]) {
    auth.mfa.listFactors.mockResolvedValueOnce({ data: { all } });
    const proof = new TransferVerification(scope, 'offer', 'selected', true);
    await expect(proof.verify('primary', 'password', undefined, active)).rejects.toThrow('second factor');
    expect(() => proof.consume(scope, 'offer', 'selected', active)).toThrow();
  }
  expect(auth.getSession).not.toHaveBeenCalled();
});

test('closing the screen revokes a late successful sign-in without exposing the temporary credential', async () => {
  const proof = new TransferVerification(scope, 'offer', 'selected', false);
  auth.signInWithPassword.mockImplementationOnce(async () => { proof.close(); return login; });
  await expect(proof.verify('primary', 'password', undefined, active)).rejects.toThrow('expired');
  expect(auth.signOut).toHaveBeenCalledTimes(1);
  expect(auth.mfa.listFactors).not.toHaveBeenCalled();
});

test('expired or hidden reviews cannot use the proof and raw auth errors never reach the UI', async () => {
  jest.useFakeTimers();
  const proof = new TransferVerification(scope, 'offer', 'selected', false);
  auth.signInWithPassword.mockRejectedValueOnce(new Error('private provider diagnostics'));
  await expect(proof.verify('primary', 'password', undefined, active)).rejects.toThrow('Could not verify');
  await proof.verify('primary', 'password', undefined, active);
  expect(() => proof.consume(scope, 'offer', 'selected', () => false)).toThrow();
  jest.advanceTimersByTime(300_000);
  expect(() => proof.consume(scope, 'offer', 'selected', active)).toThrow();
  proof.close();
});
