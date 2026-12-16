import { BufferGeometry, Color, Float32BufferAttribute, Mesh, type Object3D } from 'three';
import { clampBlindPosition } from '../blinds';
import { getRoom } from '../data';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceStates } from '../simulationTypes';
import { guestBedrooms, guestFinish, type GuestBedroomId } from './guestFinishes';
import { HOUSE_DETAIL } from './houseExterior';
import { PLAN_TRACK } from './planSection';
import { interiorMaterial } from './interiorMaterials';
import { UPPER_ELEVATION } from './types';

type Bedroom = 'master' | GuestBedroomId;
type Detail = 'plan' | 'interior' | 'distant';
const bedrooms = ['master', ...guestBedrooms] as const;
// Local +Z faces into the room. The last two values are the track height and fabric hem.
type Track = [x: number, z: number, yaw: number, length: number, top: number, bottom: number];
export const curtainTracks: Record<Bedroom, Track[]> = {
  master: [[8.139, -16.457, 0, 1.28, 2.482, 0.04], [11.818, -16.457, 0, 1.28, 2.482, 0.04]],
  'bedroom-1': [[3.1, -16.064, 0, 1.101, 2.525, 0.036], [0.076, -13.748, Math.PI / 2, 2.466, 2.525, 0.036]],
  'bedroom-2': [[10.6, -16.064, 0, 1.856, 2.525, 0.036]],
  'bedroom-3': [[6.883, -0.076, Math.PI, 1.101, 2.525, 0.036], [3.159, -2.2, Math.PI / 2, 1.856, 2.525, 0.036]],
  // The writing ledge and AC constrain both ends of this drop.
  'bedroom-4': [[14.477, -4.723, -Math.PI / 2, 1.856, 2.027, 0.933]],
  'bedroom-5': [[6.835, -0.183, Math.PI, 1.101, 2.45, 0.036], [3.254, -2.315, Math.PI / 2, 1.856, 2.45, 0.036]],
};

interface Fabric {
  closed: number[];
  open: number[];
  colors: number[];
  indices: number[];
}

/** Bake both end poses of a ripple-fold curtain. The leading edge moves, the outer return stays anchored. */
function sewPanel(fabric: Fabric, track: Track, side: number, detail: Detail, cloth: Color, trim: Color) {
  const [x, z, yaw, length, top, bottom] = track;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const start = fabric.closed.length / 3;
  const simplified = detail !== 'interior';
  const head = detail === 'plan' ? PLAN_TRACK : detail === 'distant' ? Math.max(2.14, top) : top - 0.026;
  const height = head - bottom;
  const half = length / 2 - 0.013;
  const stack = Math.min(0.221, length * 0.128);
  const ripples = Math.round(3 + length * 1.65);
  const columns = ripples * (simplified ? 4 : 8);
  const rows = simplified ? [0, 0.5, 1] : [0, 0.026, 0.06, 0.27, 0.52, 0.74, 0.92, 0.963, 0.97, 1];
  for (const [row, v] of rows.entries()) {
    const bow = Math.sin(Math.PI * v);
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const wave = Math.sin(2 * Math.PI * ripples * u + bow * 0.41 * Math.sin(Math.PI * u));
      const y = bottom + height * (1 - v) + 0.008 * wave * v ** 5;
      // The folds deepen when the fabric gathers. Stagger the overlap to prevent a bright centre seam.
      const overlap = side * 0.008 * u ** 12;
      const closed = side * (half - (half + 0.006) * u);
      const gathered = side * (half - stack * (1 + 0.08 * v - 0.15 * bow) * u);
      const back = 0.152 + 0.026 * wave + overlap;
      const front = 0.152 + (0.034 + 0.009 * v) * wave + 0.012 * v ** 4 + overlap;
      fabric.closed.push(x + cos * closed + sin * back, y, z - sin * closed + cos * back);
      fabric.open.push(x + cos * gathered + sin * front, y, z - sin * gathered + cos * front);
      const tint = v === 0.963 || v === 0.97 || col === columns ? trim : cloth;
      const gain = (0.86 + wave * 0.145) * (v === 0 ? 0.61 : v === 1 ? 0.79 : 1);
      fabric.colors.push(tint.r * gain, tint.g * gain, tint.b * gain);
      if (col && row) {
        const i = start + row * (columns + 1) + col;
        const a = i - columns - 1;
        if (side === 1) fabric.indices.push(a - 1, a, i, a - 1, i, i - 1);
        else fabric.indices.push(a - 1, i, a, a - 1, i - 1, i);
      }
    }
  }
}

/** One draw per room, including angled corner tracks. Both poses have their own surface normals. */
function sewCurtains(bedroom: Bedroom, tracks: Track[], detail: Detail) {
  const palette = bedroom === 'master' ? { soft: '#bca68d', bronze: '#cbac77' } : guestFinish[bedroom];
  const fabric: Fabric = { closed: [], open: [], colors: [], indices: [] };
  const cloth = new Color(palette.soft), trim = new Color(palette.bronze);
  for (const track of tracks) {
    for (const side of [-1, 1]) sewPanel(fabric, track, side, detail, cloth, trim);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(fabric.indices);
  geometry.setAttribute('color', new Float32BufferAttribute(fabric.colors, 3));
  const open = new Float32BufferAttribute(fabric.open, 3);
  geometry.setAttribute('position', open);
  geometry.computeVertexNormals();
  geometry.morphAttributes.position = [open];
  geometry.morphAttributes.normal = [geometry.getAttribute('normal')];
  geometry.deleteAttribute('normal');
  geometry.setAttribute('position', new Float32BufferAttribute(fabric.closed, 3));
  geometry.computeVertexNormals();
  const drape = new Mesh(geometry, interiorMaterial('fabric'));
  drape.name = bedroom + '-curtains';
  drape.receiveShadow = true;
  drape.castShadow = detail === 'interior';
  drape.morphTargetInfluences![0] = 1;
  return drape;
}

/** Fit the panels into a single authorized suite or its low-height floor-plan representation. */
export function addBedroomCurtains(room: Object3D, id: string, cutaway: boolean) {
  if (!Object.hasOwn(curtainTracks, id)) return;
  const bedroom = id as Bedroom;
  room.add(sewCurtains(bedroom, curtainTracks[bedroom], cutaway ? 'plan' : 'interior'));
}

/** Back exposed glazing with light fabric geometry, leaving the active interior's full-detail pair alone. */
export function addExteriorCurtains(model: Object3D, sashScope: string) {
  const exterior = model.getObjectByName(HOUSE_DETAIL);
  if (!exterior || !sashScope) return;
  const visible = new Set(sashScope.split('|'));
  for (const room of bedrooms) {
    if (model.getObjectByName(room + '-curtains')) continue;
    const tracks = curtainTracks[room].filter((_, i) => visible.has(room + (i ? '-window-2' : '-window')));
    if (!tracks.length) continue;
    const pair = sewCurtains(room, tracks, 'distant');
    if (getRoom(room).floor === 'upper') pair.position.y = UPPER_ELEVATION;
    exterior.add(pair);
  }
}

interface DrawMotor {
  id: string;
  weights: number[];
  authorized: boolean;
}

/** Cache only the fitted pairs. Unfurnished rooms and exterior-only views have no motors. */
export function bedroomCurtains(model: Object3D) {
  const pairs: DrawMotor[] = [];
  for (const room of bedrooms) {
    const id = room + '-curtains';
    const drape = model.getObjectByName(id);
    if (drape instanceof Mesh && drape.morphTargetInfluences) {
      pairs.push({ id, weights: drape.morphTargetInfluences, authorized: false });
    }
  }
  return pairs;
}

/** Update only the morph weight. First paint, reduced motion and grant changes settle immediately. */
export function moveBedroomCurtains(pairs: DrawMotor[], access: SceneAccess, states: DeviceStates, dt: number, animate: boolean) {
  for (const pair of pairs) {
    const allowed = canViewSceneDevice(access, pair.id);
    const target = allowed ? clampBlindPosition(states[pair.id]?.level ?? 100) / 100 : 1;
    const current = pair.weights[0]!;
    const glide = allowed && pair.authorized && animate && Math.abs(target - current) > 0.001;
    pair.authorized = allowed;
    pair.weights[0] = glide ? current + (target - current) * (1 - Math.exp(-7.5 * dt)) : target;
  }
}
