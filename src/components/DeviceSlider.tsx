import React from 'react';
import { StyleSheet } from 'react-native';
import Slider from '@react-native-community/slider';
import { theme } from '../theme/theme';
import {
  fromNativeSliderValue,
  nativeSliderStep,
  NATIVE_SLIDER_MAX,
  NATIVE_SLIDER_MIN,
  toNativeSliderValue,
} from './nativeSliderRange';

export type DeviceSliderProps = {
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Describe the logical value aloud. Opening controls default to a percentage. */
  valueText?: string;
  disabled?: boolean;
};

/** Use stable native bounds while exposing the actual device units to screen readers. */
export default function DeviceSlider({
  label, value, onValueChange, min = 0, max = 100, step = 1,
  valueText = `${value} percent open`, disabled = false,
}: DeviceSliderProps) {
  return (
    <Slider
      style={styles.slider}
      minimumValue={NATIVE_SLIDER_MIN}
      maximumValue={NATIVE_SLIDER_MAX}
      step={nativeSliderStep(min, max, step)}
      value={toNativeSliderValue(value, min, max)}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: valueText }}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      minimumTrackTintColor={theme.colors.accent}
      maximumTrackTintColor={theme.colors.stroke}
      thumbTintColor={theme.colors.accent}
      onValueChange={(next) => onValueChange(fromNativeSliderValue(next, min, max, step))}
    />
  );
}

const styles = StyleSheet.create({
  slider: { width: '100%', height: 44 },
});
