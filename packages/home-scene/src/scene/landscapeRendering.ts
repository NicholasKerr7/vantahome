import { Box3, Vector3, type PerspectiveCamera } from 'three';
import { DEVICES } from '../data';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import type { DeviceStates } from '../simulationTypes';
import { speakerPlaybackVisible } from './deviceEffectState';
import { gateTravel } from './gateMotion';
import { getLandscapeFramingPoints } from './siteGeometry';
import { weatherPrecipitation, type SceneWeather } from './weatherGeometry';

const house = new Box3(new Vector3(...HOUSE_SCENE_BOUNDS.min), new Vector3(...HOUSE_SCENE_BOUNDS.max));

/**
 * Glass on the distant house samples a blurred background. Scale only that
 * offscreen texture, never the final canvas, silhouettes, materials or shadows.
 * The gap between thresholds prevents reallocations around a zoom boundary.
 */
export function glassPassScale(camera: PerspectiveCamera, bufferHeight: number, previous: number): number {
  const distance = house.distanceToPoint(camera.position);
  if (distance < 1 || bufferHeight <= 0) return 1;
  const pixelsPerMetre = bufferHeight * camera.projectionMatrix.elements[5]! / (2 * distance);
  return pixelsPerMetre < (previous === 0.5 ? 32 : 24) ? 0.5 : 1;
}

export const SHADOW_FLOOR = -1.02;

/** Bound the transparent shadow receiver to the projected site plus a soft edge and moving foliage. */
export function landscapeShadowBounds() {
  const extent = new Box3();
  for (const [x, y, z] of getLandscapeFramingPoints()) {
    // Direction from the studio key light to its target in SceneLighting.
    const drop = Math.max(0, y - SHADOW_FLOOR) / 26;
    extent.expandByPoint(new Vector3(x, SHADOW_FLOOR, z));
    extent.expandByPoint(new Vector3(x + 12 * drop, SHADOW_FLOOR, z - 16 * drop));
  }
  const { x, z } = extent.getSize(new Vector3());
  return {
    position: extent.getCenter(new Vector3()).toArray(),
    size: [x + 8, z + 8] as [number, number],
  };
}

export type AmbientCadence = 'normal' | 'breeze' | 'still';

const settlingEffects = new Set(['light', 'door', 'window', 'gate', 'garage', 'blinds', 'tv']);
const operatingEffects = new Set(['fan', 'vacuum', 'sprinkler', 'coffee', 'ac', 'dryer']);

/** Keep every moving effect live, including added fixtures and activity seen through windows. */
export function landscapeCadence(states: DeviceStates, weather: SceneWeather | null): AmbientCadence {
  if (weather && weatherPrecipitation(weather).ratePerHour > 0) return 'normal';
  const running = DEVICES.some((device) => {
    const { id, kind } = device;
    const state = states[id];
    if (!state?.on) return false;
    if (kind === 'speaker') return speakerPlaybackVisible(device, state);
    return operatingEffects.has(kind) || (kind === 'tv' && state.settings?.playbackState === 'playing');
  });
  if (running) return 'normal';
  return weather && weather.windSpeedKmh > 0 ? 'breeze' : 'still';
}

/** Only changes that drive a gradual pose or light fade need a new settling interval. */
export function landscapeTargets(states: DeviceStates): string {
  const targets: string[] = [];
  for (const { id, kind } of DEVICES) {
    if (!settlingEffects.has(kind)) continue;
    const state = states[id];
    if (!state) continue;
    targets.push(`${id}:${Number(state.on)}:${state.level}`);
    if (kind === 'gate') {
      const { canOpen, canClose } = gateTravel(state);
      targets.push(`${Number(canOpen)}${Number(canClose)}`);
    }
  }
  return targets.join('|');
}
