import { act, renderHook, cleanup } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useHomeStore } from '../../../store/useHomeStore';
import { useOwnershipTransfer } from '../useOwnershipTransfer';
import { TransferVerification, TransferVerificationRequired } from '../transferVerification';
import { readTransfer, changeTransfer, refreshTransferMembership, type TransferSnapshot } from '../ownershipTransferService';

jest.mock('../../../services/supabaseClient', () => ({ supabase: {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000030' }));
jest.mock('../ownershipTransferService', () => ({
  ...jest.requireActual('../ownershipTransferService'),
  readTransfer: jest.fn(), changeTransfer: jest.fn(), refreshTransferMembership: jest.fn(),
  sessionToken: jest.fn().mockResolvedValue("original"),
}));

const initial = useHomeStore.getState();
const originalAppState = AppState.currentState;
const owner = '00000000-0000-4000-8000-000000000001';
const recipient = '00000000-0000-4000-8000-000000000002';
const home = '00000000-0000-4000-8000-000000000010';
const offerId = '00000000-0000-4000-8000-000000000020';
const directory: TransferSnapshot = { offer: null, candidates: [{ id: recipient, name: 'person@example.invalid', homeName: 'Test home', role: 'Member' }] };
const listeners = new Set<() => void>();

/** Resolve asynchronous reads without leaving a pending test act scope. */
async function settle() { await act(async () => { await Promise.resolve(); }); }

/** Publish the same lifecycle event the native subscription receives. */
function visibility(state: AppStateStatus) {
  AppState.currentState = state;
  listeners.forEach((listener) => listener());
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_name, callback) => {
    const update = () => callback(AppState.currentState);
    listeners.add(update);
    return { remove: () => { listeners.delete(update); } };
  });
  useHomeStore.setState({ authenticatedUserId: owner, accountUserId: owner, activeMemberId: owner,
    accountHomeId: home, activeHomeId: home, sessionEpoch: 99, membershipReady: true, authTaskBlockingHome: false,
    household: [{ id: owner, userId: owner, name: 'Owner', role: 'Owner', status: 'home' },
      { id: recipient, userId: recipient, name: 'Member', role: 'Member', status: 'away' }] });
  jest.mocked(readTransfer).mockResolvedValue(directory);
  jest.mocked(changeTransfer).mockResolvedValue();
});
afterEach(() => {
  cleanup(); useHomeStore.setState(initial, true); AppState.currentState = originalAppState;
  jest.restoreAllMocks(); jest.clearAllTimers(); jest.useRealTimers(); listeners.clear();
});

test('double tapping sends one reviewed offer and leaves membership role untouched', async () => {
  let finish!: () => void;
  jest.mocked(changeTransfer).mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  const result = renderHook(() => useOwnershipTransfer(true)); await settle();
  let first!: Promise<void>;
  act(() => { first = result.result.current.send(recipient); void result.result.current.send(recipient); });
  expect(changeTransfer).toHaveBeenCalledTimes(1);
  expect(result.result.current.busy).toBe(true);
  expect(useHomeStore.getState().household[0].role).toBe('Owner');
  await act(async () => { finish(); await first; });
  expect(result.result.current.notice).toContain('Offer sent');
});

test('a held selection cannot send after membership role changes or navigation blur', async () => {
  const screen = renderHook<ReturnType<typeof useOwnershipTransfer>, { focused: boolean }>(({ focused }) => useOwnershipTransfer(focused), { initialProps: { focused: true } }); await settle();
  const held = screen.result.current.send;
  act(() => { useHomeStore.setState({ household: [useHomeStore.getState().household[0]] }); });
  await act(async () => { await held(recipient); });
  expect(changeTransfer).not.toHaveBeenCalled();
  await settle();
  const next = screen.result.current.send;
  screen.rerender({ focused: false });
  await act(async () => { await next(recipient); });
  expect(changeTransfer).not.toHaveBeenCalled();
  expect(screen.result.current.candidates).toEqual([]);
});

test('background clears a review and discards an in-flight private directory', async () => {
  let finish!: (data: TransferSnapshot) => void;
  jest.mocked(readTransfer).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  act(() => visibility('background'));
  await act(async () => { finish(directory); });
  expect(screen.result.current.candidates).toEqual([]);
  expect(screen.result.current.scopeKey).toBeNull();
  act(() => visibility('active')); await settle();
  expect(readTransfer).toHaveBeenCalledTimes(2);
});

test('an ambiguous write clears actions until a new server read is explicitly requested', async () => {
  jest.mocked(changeTransfer).mockRejectedValueOnce(new Error('Unconfirmed delivery'));
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  await act(async () => { await screen.result.current.send(recipient); });
  expect(screen.result.current.error).toBe('Unconfirmed delivery');
  expect(screen.result.current.candidates).toEqual([]);
  await act(async () => { await screen.result.current.send(recipient); });
  expect(changeTransfer).toHaveBeenCalledTimes(1);
  await act(async () => { await screen.result.current.refresh(); });
  expect(screen.result.current.candidates).toEqual(directory.candidates);
});

test('expiry refreshes the offer without a store event and blocks its old acceptance callback', async () => {
  useHomeStore.setState({ authenticatedUserId: recipient, accountUserId: recipient, activeMemberId: recipient });
  jest.mocked(readTransfer).mockResolvedValueOnce({ candidates: [], offer: { id: offerId, homeName: 'Test home',
    fromName: 'The current Owner', toName: 'person@example.invalid', expiresAt: new Date(Date.now() + 500).toISOString(), direction: 'incoming' } })
    .mockResolvedValue({ candidates: [], offer: null });
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  const held = screen.result.current.respond;
  await act(async () => { jest.advanceTimersByTime(501); });
  await act(async () => { await held(offerId, 'accept'); });
  expect(changeTransfer).not.toHaveBeenCalled();
  expect(screen.result.current.offer).toBeNull();
});

test('recent-password denial hides private choices, then reloads details without automatically sending', async () => {
  const verify = jest.spyOn(TransferVerification.prototype, 'verify').mockResolvedValue({ kind: 'verified' });
  const close = jest.spyOn(TransferVerification.prototype, 'close');
  jest.mocked(changeTransfer).mockRejectedValueOnce(new TransferVerificationRequired(false));
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  const held = screen.result.current.send;
  await act(async () => { await held(recipient); });
  expect(screen.result.current.challenge).toEqual({ kind: 'password' });
  expect(screen.result.current.candidates).toEqual([]);
  await act(async () => { await screen.result.current.verify('password'); });
  expect(verify).toHaveBeenCalledWith('original', 'password', undefined, expect.any(Function));
  expect(refreshTransferMembership).toHaveBeenCalledTimes(1);
  expect(readTransfer).toHaveBeenCalledTimes(2);
  expect(screen.result.current.verified).toEqual({ action: 'offer', target: recipient });
  await act(async () => { await held(recipient); });
  expect(changeTransfer).toHaveBeenCalledTimes(1);
  await act(async () => { await screen.result.current.send(recipient); });
  expect(changeTransfer).toHaveBeenCalledTimes(2);
  expect(jest.mocked(changeTransfer).mock.calls[1][3]).toBeInstanceOf(TransferVerification);
  expect(close).toHaveBeenCalled();
});

test('an incoming offer remains unaccepted during password and MFA checks, including when the offer changes', async () => {
  useHomeStore.setState({ authenticatedUserId: recipient, accountUserId: recipient, activeMemberId: recipient });
  const offer = { id: offerId, homeName: 'Home', fromName: 'The current Owner', toName: 'member@example.invalid',
    expiresAt: new Date(Date.now() + 60_000).toISOString(), direction: 'incoming' as const };
  jest.mocked(readTransfer).mockResolvedValueOnce({ offer, candidates: [] })
    .mockResolvedValue({ offer: { ...offer, homeName: 'Renamed home' }, candidates: [] });
  jest.mocked(changeTransfer).mockRejectedValueOnce(new TransferVerificationRequired(true));
  jest.spyOn(TransferVerification.prototype, 'verify')
    .mockResolvedValueOnce({ kind: 'code', factors: [{ id: 'factor', label: 'Authenticator' }] })
    .mockResolvedValue({ kind: 'verified' });
  const close = jest.spyOn(TransferVerification.prototype, 'close');
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  await act(async () => { await screen.result.current.respond(offerId, 'accept'); });
  await act(async () => { await screen.result.current.verify('password'); });
  expect(screen.result.current.challenge?.kind).toBe('code');
  expect(screen.result.current.offer).toBeNull();
  await act(async () => { await screen.result.current.verify('123456', 'factor'); });
  expect(screen.result.current.verified).toBeUndefined();
  expect(screen.result.current.offer?.homeName).toBe('Renamed home');
  expect(close).toHaveBeenCalled();
  expect(changeTransfer).toHaveBeenCalledTimes(1);
});

test('a verification discarded while a reply is in flight cannot revive the old review', async () => {
  let finish!: () => void;
  jest.spyOn(TransferVerification.prototype, 'verify').mockImplementationOnce(() =>
    new Promise((resolve) => { finish = () => resolve({ kind: 'verified' }); }));
  const close = jest.spyOn(TransferVerification.prototype, 'close');
  jest.mocked(changeTransfer).mockRejectedValueOnce(new TransferVerificationRequired(false));
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  await act(async () => { await screen.result.current.send(recipient); });
  await act(async () => { void screen.result.current.verify('password'); });
  act(() => visibility('background'));
  expect(close).toHaveBeenCalled();
  expect(screen.result.current.challenge).toBeUndefined();
  await act(async () => { finish(); });
  act(() => visibility('active')); await settle();
  expect(screen.result.current.verified).toBeUndefined();
  expect(changeTransfer).toHaveBeenCalledTimes(1);
});

test('a dormant verification expires and clears the protected review automatically', async () => {
  const close = jest.spyOn(TransferVerification.prototype, 'close');
  jest.mocked(changeTransfer).mockRejectedValueOnce(new TransferVerificationRequired(false));
  const screen = renderHook(() => useOwnershipTransfer(true)); await settle();
  await act(async () => { await screen.result.current.send(recipient); });
  await act(async () => { jest.advanceTimersByTime(300_000); });
  expect(close).toHaveBeenCalledTimes(1);
  expect(screen.result.current.challenge).toBeUndefined();
  expect(changeTransfer).toHaveBeenCalledTimes(1);
});
