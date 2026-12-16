import { describe, expect, it } from 'vitest';
import { getDevice } from './data';
import { lightTemperatureColor, readLightAppearance } from './lightAppearance';

const fixture = getDevice('master-light')!;

describe('shared device light appearance', () => {
  it('keeps independent power and brightness while resolving explicit color and temperature modes', () => {
    const color = readLightAppearance(fixture, { on: false, level: 25, settings: { color: '#0000FF', lightColorMode: 'color', colorTempK: 2000 } });
    expect(color).toEqual({ on: false, brightness: 25, colorTemperature: 2000, colorHex: '#0000FF' });
    const white = readLightAppearance(fixture, { on: true, level: 80, settings: { color: '#0000FF', lightColorMode: 'temperature', colorTempK: 6500 } });
    expect(white).toEqual({ on: true, brightness: 80, colorTemperature: 6500, colorHex: lightTemperatureColor(6500) });
    expect(white.colorHex).not.toBe(color.colorHex);
  });

  it('provides steady effect previews without a clock, animation, or flashing dependency', () => {
    const state = { on: true, level: 50, settings: { lightEffect: 'party' } };
    expect(readLightAppearance(fixture, state)).toEqual(readLightAppearance(fixture, state));
    expect(readLightAppearance(fixture, state)).toMatchObject({ brightness: 40, colorHex: '#B38CFF' });
    expect(readLightAppearance(fixture, { ...state, settings: { lightEffect: 'none' } }).brightness).toBe(50);
  });

  it('bounds restored brightness and temperature inputs', () => {
    expect(readLightAppearance(fixture, { on: true, level: Infinity, settings: { colorTempK: NaN, color: 'invalid' } }))
      .toMatchObject({ brightness: 0, colorTemperature: 3200, colorHex: '#ffe2b8' });
    expect(lightTemperatureColor(-100)).toBe(lightTemperatureColor(2000));
    expect(lightTemperatureColor(Infinity)).toBe(lightTemperatureColor(3200));
    expect(lightTemperatureColor(99999)).toBe(lightTemperatureColor(6500));
  });
});
