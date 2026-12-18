import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { DEVICES } from '../data';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import type { DeviceState, DeviceStates } from '../simulationTypes';
import { glassPassScale, landscapeCadence, landscapeShadowBounds, landscapeTargets, SHADOW_FLOOR } from './landscapeRendering';
import { getLandscapeCamera, getLandscapeFramingPoints } from './siteGeometry';

const calm = { windSpeedKmh: 0, windDirectionDeg: 0, weatherCode: 0,
  rainMm: 0, snowfallCm: 0, intervalSeconds: 900, cloudCover: 0 };

describe('Landscape rendering budget', () => {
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
    expect(width * depth).toBeLessThan(4000);
    for (const [x, y, z] of getLandscapeFramingPoints()) {
      const distance = (y - height) / 26;
      expect(Math.abs(x + 12 * distance - cx)).toBeLessThan(width / 2 - 3);
      expect(Math.abs(z - 16 * distance - cz)).toBeLessThan(depth / 2 - 3);
    }
  });

  it('leaves full ambient motion available for precipitation and all operating effects', () => {
    expect(landscapeCadence({}, null)).toBe('still');
    expect(landscapeCadence({}, { ...calm, windSpeedKmh: 17 })).toBe('breeze');
    expect(landscapeCadence({}, { ...calm, windSpeedKmh: 17, rainMm: 0.1 })).toBe('normal');
    expect(landscapeCadence({}, { ...calm, snowfallCm: 2 })).toBe('normal');
    for (const { id, kind } of DEVICES) {
      if (!['fan', 'vacuum', 'ac', 'sprinkler', 'speaker', 'coffee', 'dryer', 'tv'].includes(kind)) continue;
      const state = { on: true, level: 60, settings: { playbackState: 'playing', volume: 50 } };
      expect(landscapeCadence({ [id]: state }, calm), id).toBe('normal');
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
