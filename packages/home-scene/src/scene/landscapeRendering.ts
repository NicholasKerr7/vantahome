import { Box3, Vector3, type Camera, type PerspectiveCamera } from 'three';
import { DEVICES, getRoom } from '../data';
import { readAcAirflowPreview } from '../devicePreviewBehavior';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import site from '../site-layout.json';
import { parcelGrade } from './parcelGrade';
import { readLightAppearance } from '../lightAppearance';
import type { DeviceStates } from '../simulationTypes';
import { speakerPlaybackVisible } from './deviceEffectState';
import { gateTravel } from './gateMotion';
import { getLandscapeFramingPoints } from './siteGeometry';
import { weatherPrecipitation, type SceneWeather } from './weatherGeometry';

const house = new Box3(new Vector3(...HOUSE_SCENE_BOUNDS.min), new Vector3(...HOUSE_SCENE_BOUNDS.max));

/** A tablet overview can use full-resolution glass. Decide visibility from the pose, independent of DPR. */
export function isLandscapeOverview(camera: Camera) {
  return house.distanceToPoint(camera.position) >= 24;
}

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

// Keep the cutaway studio fixed while the full site sits above its lowest downhill edge.
export const STUDIO_SHADOW_FLOOR = -1.02;
const lowestGrade = Math.min(...site.parcel.vertices.map(([x]) => parcelGrade(x)));
export const SHADOW_FLOOR = lowestGrade - site.parcel.slabThickness - 0.24;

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

/** A saved fan can keep its ID while moving from under the roof into the open. */
export function landscapePlacementKey() {
  return DEVICES.filter(device => device.templateDeviceId)
    .map(({ id, roomId, templateDeviceId, position, rotation }) =>
      [id, roomId, templateDeviceId, ...position, ...rotation].join(':')).join('|');
}

const settlingEffects = new Set(['light', 'door', 'window', 'gate', 'garage', 'blinds', 'privacy-glass', 'tv']);
const operatingEffects = new Set(['fan', 'vacuum', 'sprinkler', 'coffee']);

/** Keep every moving effect live, including added fixtures and activity seen through windows. */
export function landscapeCadence(states: DeviceStates, weather: SceneWeather | null, hiddenFans?: ReadonlySet<string>): AmbientCadence {
  if (weather && weatherPrecipitation(weather).ratePerHour > 0) return 'normal';
  const running = DEVICES.some((device) => {
    const { id, kind } = device;
    const state = states[id];
    // The garden electronics only animate inside the lower floor and at the walkout lens.
    if (!state?.on || getRoom(device.roomId).floor === 'lower') return false;
    if (kind === 'fan' && hiddenFans?.has(id)) return false;
    if (kind === 'speaker') return speakerPlaybackVisible(device, state);
    if (kind === 'ac') return readAcAirflowPreview(device, state).strength > 0;
    // The fitted drum only mounts in furnished interiors. Added dryers use their own operating effect.
    if (kind === 'dryer') return id !== 'laundry-dryer';
    return operatingEffects.has(kind) || (kind === 'tv' && state.settings?.playbackState === 'playing');
  });
  if (running) return 'normal';
  return weather && weather.windSpeedKmh > 0 ? 'breeze' : 'still';
}

/** Only changes that drive a gradual pose or light fade need a new settling interval. */
export function landscapeTargets(states: DeviceStates): string {
  const targets: string[] = [];
  for (const device of DEVICES) {
    const { id, kind } = device;
    if (!settlingEffects.has(kind)) continue;
    const state = states[id];
    if (!state) continue;
    // SolarLightPools eases effective brightness, which a light effect can change without moving the dimmer.
    const target = device.model === 'solar-streetlight'
      ? (state.on ? readLightAppearance(device, state).brightness : 0) : state.level;
    targets.push(`${id}:${Number(state.on)}:${target}`);
    if (kind === 'gate') {
      const { canOpen, canClose } = gateTravel(state);
      targets.push(`${Number(canOpen)}${Number(canClose)}`);
    }
  }
  return targets.join('|');
}
