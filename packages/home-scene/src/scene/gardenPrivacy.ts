import { MathUtils, Vector2 } from 'three';
import { getRoom } from '../data';
import { HOUSE_POSE } from '../housePose';
import type { DeviceState, DeviceStates } from '../simulationTypes';
import { LOWER_ELEVATION } from './types';

/** Animate only the finish. The simulation owns the power state and the doors own their travel. */
function frostAmount(current: number, state: DeviceState | undefined, delta: number, snap: boolean) {
  if (!state) return 1;
  const target = state.on === true ? 0 : 1;
  if (snap || current === target) return target;
  const next = MathUtils.damp(current, target, 16, Math.min(delta, 0.07));
  return Math.abs(next - target) < 0.002 ? target : next;
}

/** Keep the two film channels local to one viewer, starting opaque until scoped states arrive. */
export function createGardenFilm() {
  const frost = new Vector2(1, 1);
  let initialized = false;
  /** Restore the exact finish before the first paint, including on a change of viewpoint. */
  function update(states: DeviceStates, delta: number, immediate: boolean) {
    const snap = !initialized || immediate;
    frost.x = frostAmount(frost.x, states['lower-bedroom-glass'], delta, snap);
    frost.y = frostAmount(frost.y, states['lower-lounge-glass'], delta, snap);
    initialized = true;
  }
  return { frost, update };
}

// The site batches all window panes together. Classify their *original* vertices, before
// door travel, so each sliding leaf retains the film and an open gap never gets filled.
const bedroom = getRoom('lower-bedroom').bounds!;
const lounge = getRoom('lower-lounge').bounds!;

/** Resolve the same two banks in both the local model and the half-turned, baked exterior. */
export function filmVertex(estate: boolean) {
  const z = estate ? `${HOUSE_POSE.position[2]} - position.z` : 'position.z';
  const height = estate ? `position.y - (${LOWER_ELEVATION})` : 'position.y';
  return `
    float panelZ = ${z};
    float bedroom = step(${bedroom[2]}, panelZ) * step(panelZ, ${bedroom[3]});
    float lounge = step(${lounge[2]}, panelZ) * step(panelZ, ${lounge[3]});
    gardenPane = vec3(panelZ, ${height}, dot(vec2(bedroom, lounge), gardenFrost));
  `;
}

// Fully frosted PDLC diffuses the room light but transmits no recognizable background.
// Broad satin highlights use the glass itself, with no screen capture or second render.
export const filmFragment = `
  if (gardenPane.z > 0.0) {
    float rise = smoothstep(0.0, 2.65, gardenPane.y);
    float slope = gardenPane.x + 0.56 * gardenPane.y;
    float stripe = abs(fract(slope / 4.3) - 0.5);
    float sheen = 1.0 - smoothstep(0.0, 0.29, stripe);
    vec3 pearl = mix(vec3(0.48, 0.69, 0.77), vec3(0.93, 0.99, 1.0), rise);
    vec3 diffuse = reflectedLight.indirectDiffuse + 0.42 * reflectedLight.directDiffuse;
    vec3 frost = pearl * (0.12 + diffuse * vec3(1.65, 1.31, 1.19)) * (0.89 + 0.23 * sheen);
    outgoingLight = mix(outgoingLight, frost + 0.11 * outgoingLight, gardenPane.z);
    diffuseColor.a = mix(diffuseColor.a, 1.0, gardenPane.z);
  }
`;
