import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Alert, Platform, type AlertButton } from 'react-native';
import { EnergySupplyReviewHost } from '../EnergySupplyReviewHost';
import { cancelEnergyReviewPrompt, getEnergyReviewPrompt, requestEnergyReviewPrompt } from '../../../packages/home-scene/src/energyReviewPrompt';

const mockListeners = new Set<() => void>();
jest.mock('../../store/useHomeStore', () => ({ useHomeStore: {
  subscribe: (listener: () => void) => { mockListeners.add(listener); return () => mockListeners.delete(listener); },
} }));
jest.mock('../ModalCard', () => {
  const { View } = require('react-native');
  return function Modal({ children }: { children: React.ReactNode }) { return <View testID="review-modal">{children}</View>; };
});
const originalOS = Platform.OS;
beforeEach(() => { Platform.OS = 'ios'; cancelEnergyReviewPrompt(); });
afterEach(() => { act(cancelEnergyReviewPrompt); Platform.OS = originalOS; jest.restoreAllMocks(); });

/** Publish a bounded review without invoking model clocks or hardware services. */
function request(isCurrent = () => true) {
  const confirm = jest.fn(), cancel = jest.fn();
  act(() => requestEnergyReviewPrompt({ affectedDeviceIds: ['kitchen-fridge'], lostWatts: 180, key: 'review' }, { isCurrent, confirm, cancel }));
  return { confirm, cancel };
}

/** Read one captured platform button rather than mounting a second React Native modal. */
function button(alert: jest.SpyInstance, text: string, call = 0): AlertButton {
  return (alert.mock.calls[call][2] as AlertButton[]).find((item) => item.text === text)!;
}

test.each(['ios', 'android'] as const)('%s presents a platform alert and confirms once without a second modal', (platform) => {
  Platform.OS = platform;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const screen = render(<EnergySupplyReviewHost />);
  const action = request();
  expect(screen.queryByTestId('review-modal')).toBeNull();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][1]).toContain('180 W');
  expect(alert.mock.calls[0][1]).not.toMatch(/kitchen|fridge/i);
  expect(action.confirm).not.toHaveBeenCalled();
  act(() => { button(alert, 'Continue simulation').onPress?.(); button(alert, 'Continue simulation').onPress?.(); });
  expect(action.confirm).toHaveBeenCalledTimes(1);
  expect(getEnergyReviewPrompt()).toBeNull();
});

test('cancel and platform dismissal preserve supply and cannot cancel a replacement review', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  render(<EnergySupplyReviewHost />);
  const first = request();
  act(() => button(alert, 'Keep current supply').onPress?.());
  expect(first.cancel).toHaveBeenCalledTimes(1);
  expect(first.confirm).not.toHaveBeenCalled();
  const second = request();
  const current = getEnergyReviewPrompt();
  act(() => alert.mock.calls[0][3]?.onDismiss?.());
  expect(getEnergyReviewPrompt()).toBe(current);
  expect(second.cancel).not.toHaveBeenCalled();
  act(() => alert.mock.calls[1][3]?.onDismiss?.());
  expect(second.cancel).toHaveBeenCalledTimes(1);
  expect(second.confirm).not.toHaveBeenCalled();
});

test.each(['scope', 'expiry', 'replacement'] as const)('a retained %s-invalidated native confirmation is inert', (reason) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  render(<EnergySupplyReviewHost />);
  let valid = true;
  const action = request(() => valid);
  if (reason === 'scope') act(() => { valid = false; mockListeners.forEach((listener) => listener()); });
  if (reason === 'expiry') jest.spyOn(Date, 'now').mockReturnValue(getEnergyReviewPrompt()!.expiresAt + 1);
  const replacement = reason === 'replacement' ? request() : undefined;
  act(() => button(alert, 'Continue simulation').onPress?.());
  expect(action.confirm).not.toHaveBeenCalled();
  expect(action.cancel).toHaveBeenCalledTimes(1);
  if (replacement) expect(replacement.confirm).not.toHaveBeenCalled();
});

test('web retains the custom review and its explicit confirmation', () => {
  Platform.OS = 'web';
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const screen = render(<EnergySupplyReviewHost />);
  const action = request();
  expect(screen.getByTestId('review-modal')).toBeTruthy();
  expect(alert).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Continue simulated interruption'));
  expect(action.confirm).toHaveBeenCalledTimes(1);
});
