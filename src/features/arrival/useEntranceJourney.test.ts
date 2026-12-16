import { renderHook } from '@testing-library/react-native';
import { useEntranceJourney } from './useEntranceJourney';

type Step = Parameters<typeof useEntranceJourney>[0];
const login: Step = { entryVisible: true, userId: null, scope: 'signed-out', verifiedHome: false, status: 'inactive' };
const checking: Step = { entryVisible: false, userId: 'a', scope: 'a:1:unverified', verifiedHome: false, status: 'checking' };
const admitted: Step = { entryVisible: false, userId: 'a', scope: 'a:1:home', verifiedHome: true, status: 'rendering' };

/** Drive the presentation with committed navigation snapshots, without a server or credentials. */
function journey(initialProps: Step) {
  const { result, rerender } = renderHook(useEntranceJourney, { initialProps });
  return (step: Step) => {
    rerender(step);
    return result.current;
  };
}

test('cold launch, demo, returning sessions and tab changes keep the existing renderer experience', () => {
  const step = journey({ ...login, entryVisible: false, status: 'preparing' });
  expect(step(checking)).toBeUndefined();
  expect(step(admitted)).toBeUndefined();
  expect(step({ ...admitted, status: 'ready' })).toBeUndefined();
  expect(step({ ...admitted, status: 'inactive' })).toBeUndefined();
  expect(step(checking)).toBeUndefined();
  expect(step({ ...login, entryVisible: false, status: 'rendering' })).toBeUndefined();
});

test('sign-in, credential setup and invitation review cannot themselves trigger admission', () => {
  const step = journey(login);
  expect(step({ ...checking, status: 'preparing' })).toBe('checking');
  expect(step({ ...checking, entryVisible: true, status: 'inactive' })).toBeUndefined();
  expect(step(checking)).toBe('checking');
  expect(step({ ...checking, entryVisible: true, status: 'inactive' })).toBeUndefined();
  expect(step({ ...admitted, scope: 'a:2:accepted' })).toBe('admitted');
  expect(step({ ...admitted, scope: 'a:2:accepted', status: 'ready' })).toBe('admitted');
  expect(step({ ...admitted, scope: 'a:2:accepted', status: 'inactive' })).toBeUndefined();
  expect(step({ ...admitted, scope: 'a:2:accepted', status: 'ready' })).toBeUndefined();
});

test('a real session and authenticated home are required even on an immediate renderer completion', () => {
  expect(journey(login)({ ...admitted, userId: null })).toBeUndefined();
  expect(journey(login)({ ...admitted, verifiedHome: false })).toBeUndefined();
  expect(journey(login)({ ...admitted, status: 'ready' })).toBe('admitted');
});

test('offline retry retains a pending entry, while a returning account only gets a still', () => {
  const step = journey(login);
  expect(step({ ...checking, status: 'unavailable' })).toBe('unavailable');
  expect(step(checking)).toBe('checking');
  expect(step(admitted)).toBe('admitted');
  expect(step({ ...checking, status: 'unavailable' })).toBe('unavailable');
  expect(step(checking)).toBe('checking');
  expect(step(admitted)).toBe('still');
});

test('account changes cancel an unfinished sign-in before a different identity can inherit it', () => {
  const step = journey(login);
  expect(step(checking)).toBe('checking');
  expect(step({ ...checking, userId: 'b', scope: 'b:2:unverified' })).toBeUndefined();
  expect(step({ ...admitted, userId: 'b', scope: 'b:2:home' })).toBeUndefined();
  expect(step(admitted)).toBeUndefined();
});

test('changing scope or losing access interrupts an admission and consumes the opening', () => {
  const step = journey(login);
  expect(step(admitted)).toBe('admitted');
  expect(step({ ...admitted, scope: 'a:2:other' })).toBeUndefined();
  expect(step(admitted)).toBeUndefined();
  expect(step(login)).toBeUndefined();
  expect(step(admitted)).toBe('admitted');
  expect(step(checking)).not.toBe('admitted');
  expect(step(admitted)).not.toBe('admitted');
});
