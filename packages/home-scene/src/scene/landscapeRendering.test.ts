import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { DEVICES, getDevice, installRuntimeDeviceDefinitions } from '../data';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import type { DeviceState, DeviceStates } from '../simulationTypes';
import { glassPassScale, isLandscapeOverview, landscapeCadence, landscapePlacementKey, landscapeShadowBounds, landscapeTargets, SHADOW_FLOOR } from './landscapeRendering';
import { getLandscapeCamera, getLandscapeFramingPoints } from './siteGeometry';

const calm = { windSpeedKmh: 0, windDirectionDeg: 0, weatherCode: 0,
  rainMm: 0, snowfallCm: 0, intervalSeconds: 900, cloudCover: 0 };

describe('Landscape rendering budget', () => {
  it('recognizes phone and tablet overviews even with full resolution glass, and excludes close inspections', () => {
    for (const aspect of [0.47, 0.75, 1.6]) {
      const camera = new PerspectiveCamera(42, aspect, 0.08, 500);
      camera.position.set(...getLandscapeCamera(aspect).position);
      expect(isLandscapeOverview(camera)).toBe(true);
      camera.position.set(...HOUSE_SCENE_BOUNDS.max);
      camera.position.z += 5;
      expect(isLandscapeOverview(camera)).toBe(false);
    }
  });

  it('only lets a covered rotor sleep while visible weather and other devices keep their cadence', () => {
    const fan = { 'living-fan': { on: true, level: 35 } };
    const hidden = new Set(['living-fan']);
    expect(landscapeCadence(fan, calm)).toBe('normal');
    expect(landscapeCadence(fan, calm, hidden)).toBe('still');
    expect(landscapeCadence(fan, { ...calm, windSpeedKmh: 20 }, hidden)).toBe('breeze');
    expect(landscapeCadence({ ...fan, 'grounds-sprinkler': { on: true, level: 60 } }, calm, hidden)).toBe('normal');
  });

  it('discards a hidden placement when a saved fan moves under the same ID', ({ onTestFinished }) => {
    const fan = getDevice('living-fan')!;
    const placed = { ...fan, id: 'added-fan', templateDeviceId: fan.id };
    onTestFinished(() => installRuntimeDeviceDefinitions([]));
    installRuntimeDeviceDefinitions([placed]);
    const key = landscapePlacementKey();
    installRuntimeDeviceDefinitions([{ ...placed, position: [7, 2, -5] }]);
    expect(landscapePlacementKey()).not.toBe(key);
  });

  it('uses a smaller glass buffer for the distant overview and full detail on approach', () => {
    const camera = new PerspectiveCamera(42, 440 / 956, 0.08, 500);
    camera.position.set(...getLandscapeCamera(camera.aspect).position);
    expect(glassPassScale(camera, 1369, 1)).toBe(0.5);
    // The same distance in the transition band retains either previous setting.
    camera.position.set(...HOUSE_SCENE_BOUNDS.max);
    camera.position.z += 65;
    expect(glassPassScale(camera, 1369, 1)).toBe(1);
    expect(glassPassScale(camera, 1369, 0.5)).toBe(0.5);
    expect(glassPassScale(camera, 2000, 0.5)).toBe(1);
    camera.position.z -= 64;
    expect(glassPassScale(camera, 1369, 0.5)).toBe(1);
    expect(glassPassScale(camera, 0, 0.5)).toBe(1);
  });

  it('keeps the full site and projected shadows inside a padded receiver', () => {
    const { position: [cx, height, cz], size: [width, depth] } = landscapeShadowBounds();
    expect(height).toBe(SHADOW_FLOOR);
    // The edited downhill edge reaches −4.72 m. No part may fall through the shadow receiver.
    expect(height).toBeLessThan(-4.72);
    expect(width * depth).toBeLessThan(4000);
    for (const [x, y, z] of getLandscapeFramingPoints()) {
      expect(y).toBeGreaterThan(height);
      const distance = (y - height) / 26;
      expect(Math.abs(x + 12 * distance - cx)).toBeLessThan(width / 2 - 3);
      expect(Math.abs(z - 16 * distance - cz)).toBeLessThan(depth / 2 - 3);
    }
  });

  it('leaves full ambient motion available for precipitation and visible operating effects', () => {
    expect(landscapeCadence({}, null)).toBe('still');
    expect(landscapeCadence({}, { ...calm, windSpeedKmh: 17 })).toBe('breeze');
    expect(landscapeCadence({}, { ...calm, windSpeedKmh: 17, rainMm: 0.1 })).toBe('normal');
    expect(landscapeCadence({}, { ...calm, snowfallCm: 2 })).toBe('normal');
    for (const { id, kind } of DEVICES) {
      if (!['fan', 'vacuum', 'ac', 'sprinkler', 'speaker', 'coffee', 'tv'].includes(kind)) continue;
      const state = { on: true, level: 60, settings: { playbackState: 'playing', volume: 50 } };
      expect(landscapeCadence({ [id]: state }, calm), id).toBe(id.startsWith('lower-') ? 'still' : 'normal');
      expect(landscapeCadence({ [id]: { ...state, on: false } }, calm), id).toBe('still');
      if (kind === 'speaker') {
        const silent: DeviceState['settings'][] = [{ muted: true }, { playbackState: 'paused' }, { volume: 0 }];
        for (const change of silent) {
          const quiet = { ...state, settings: { ...state.settings, ...change } };
          expect(landscapeCadence({ [id]: quiet }, calm), id).toBe('still');
        }
      }
    }
    expect(landscapeCadence({ 'family-tv': { on: true, level: 60, settings: { playbackState: 'paused' } } }, calm)).toBe('still');
  });

  it('sleeps only when airflow and drum animations are absent from Landscape', ({ onTestFinished }) => {
    const dryer = getDevice('laundry-dryer')!;
    const climate = getDevice('master-ac')!;
    installRuntimeDeviceDefinitions([
      { ...dryer, id: 'placed-dryer', templateDeviceId: dryer.id },
      { ...climate, id: 'placed-ac', templateDeviceId: climate.id },
    ]);
    onTestFinished(() => installRuntimeDeviceDefinitions([]));
    const powered = { on: true, level: 50 };
    const still = { ...powered, settings: { acFanSpeed: 0 } };
    const quiet = { 'laundry-dryer': powered, 'master-ac': still, 'placed-ac': still };
    expect(landscapeCadence(quiet, calm)).toBe('still');
    expect(landscapeCadence(quiet, { ...calm, windSpeedKmh: 10 })).toBe('breeze');
    expect(landscapeCadence({ ...quiet, 'placed-dryer': powered }, calm)).toBe('normal');
    expect(landscapeCadence({ ...quiet, 'placed-ac': powered }, calm)).toBe('normal');
    const turbo = { ...powered, settings: { acFanSpeed: 0, acTurboMode: true } };
    expect(landscapeCadence({ ...quiet, 'master-ac': turbo }, calm)).toBe('normal');
  });

  it('wakes each solar pool when an effect alters its brightness at a fixed dimmer level', () => {
    for (const { id } of DEVICES.filter(device => device.model === 'solar-streetlight')) {
      const lamp = { on: true, level: 80 };
      const sunset = { ...lamp, settings: { lightEffect: 'sunset' } };
      const key = landscapeTargets({ [id]: sunset });
      expect(key).not.toBe(landscapeTargets({ [id]: lamp }));
      expect(key).toBe(landscapeTargets({ [id]: { ...lamp, level: 40 } }));
      expect(landscapeTargets({ [id]: { ...lamp, on: false } }))
        .toBe(landscapeTargets({ [id]: { ...sunset, on: false } }));
    }
  });

  it('wakes on actual motor positions and lights, ignoring duplicate snapshots and unrelated metering', () => {
    const states: DeviceStates = { 'entry-gate': { on: true, level: 20 } };
    const key = landscapeTargets(states);
    expect(landscapeTargets(structuredClone(states))).toBe(key);
    expect(landscapeTargets({ ...states, 'utility-energy': { on: true, level: 40 } })).toBe(key);
    expect(landscapeTargets({ 'entry-gate': { on: true, level: 30 } })).not.toBe(key);
    const stops: DeviceState['settings'][] = [{ gateBeamBlocked: true }, { gatePhase: 'paused' }, { gateSensorFault: true }];
    for (const settings of stops) {
      expect(landscapeTargets({ 'entry-gate': { on: true, level: 20, settings } })).not.toBe(key);
    }
    for (const { id, kind } of DEVICES) {
      if (!['light', 'gate', 'door', 'garage', 'tv', 'window', 'blinds'].includes(kind)) continue;
      expect(landscapeTargets({ [id]: { on: true, level: 50 } }), id).not.toBe('');
    }
  });
});
