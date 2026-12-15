import { Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { getDevice } from '../data';
import type { LabLightState } from '../renderer-lab/lightStates';
import { addHouseMasonry } from './houseMasonry';
import { addHousePlanting } from './housePlanting';
import { addRoofDeck } from './houseRoofDeck';
import type { FixturePart } from './deviceGeometry';
import { addHouseRoof } from './houseRoof';
import { BRASS, createHouseTrim, GRAPHITE } from './houseTrim';
import { addEntryVeranda, addGardenVeranda } from './houseVerandas';
import { addHouseWindows } from './houseWindows';

export const HOUSE_DETAIL = 'house-exterior-detail';
const CLOSED_ENTRY = 'house-neutral-entry';
const CLOSED_WINDOW = 'house-neutral-awning';

/** The long pull replaces just the outer lever. Leave the inside latch and all shared assets intact. */
export function keepEntryPart(part: FixturePart): boolean {
  return part.position[2] >= 0 || (part.name !== 'lever handle' && part.name !== 'handle backplate');
}

/** Everything is local to the original hinge. Only noninteractive previews need a backing leaf. */
export function createEntryFinish(closed = false): Group {
  const group = new Group();
  group.name = closed ? CLOSED_ENTRY : 'entry-door-finish';
  const trim = createHouseTrim();
  if (closed) trim.block('wood', '#4a3024', [0.8745, 1, 0], [1.8, 2.05, 0.05]);
  const hues = ['#79452b', '#915430', '#874f2e', '#965a39'];
  for (let i = 0; i < 12; i++) {
    trim.block('wood', hues[i % hues.length], [0.077 + i * 0.145, 0.996, -0.035], [0.138, 1.965, 0.022]);
  }
  for (const x of [0.298, 1.306]) trim.block('metal', BRASS, [x, 0.996, -0.049], [0.014, 1.959, 0.01]);
  trim.block('metal', GRAPHITE, [1.452, 1.032, -0.058], [0.092, 1.42, 0.025]);
  for (const y of [0.495, 1.571]) trim.block('metal', BRASS, [1.452, y, -0.104], [0.032, 0.04, 0.09]);
  trim.block('metal', '#cd9c63', [1.452, 1.032, -0.15], [0.042, 1.301, 0.035]);
  trim.build(group);
  return group;
}

/** Neutral, opaque infills close the two openings when the corresponding fixtures are withheld. */
function addPrivacyPanels(detail: Group) {
  const door = getDevice('entry-door');
  const window = getDevice('kitchen-window');
  if (door) {
    const entry = createEntryFinish(true);
    entry.position.set(...door.position);
    entry.rotation.set(...door.rotation);
    detail.add(entry);
  }
  if (window) {
    const sash = new Group();
    sash.name = CLOSED_WINDOW;
    sash.position.set(...window.position);
    // Cover the entire masonry reveal, including the clearance around the moving sash.
    const thickness = window.dimensions[2];
    const trim = createHouseTrim();
    trim.block('metal', '#43555e', [0, 0.32, 0], [thickness, 0.73, 1.464]);
    trim.build(sash);
    detail.add(sash);
  }
}

/** Finish the complete house clone only. Isolated rooms and floor plans never receive this group. */
export function createHouseExterior(source: Object3D): Group {
  const detail = new Group();
  detail.name = HOUSE_DETAIL;
  if (!source.getObjectByName('roof--clay')) return detail;
  addHouseRoof(source, detail);
  addRoofDeck(source, detail);
  addHouseWindows(source, detail);
  addHousePlanting(detail);
  const trim = createHouseTrim();
  addHouseMasonry(trim);
  addEntryVeranda(trim);
  addGardenVeranda(trim);
  trim.build(detail);
  addPrivacyPanels(detail);
  return detail;
}

interface ExteriorPresentation {
  arrival?: LabLightState;
  showEntryDevice: boolean;
  showWindowDevice: boolean;
}

/** Reuse the existing light circuit and swap neutral panels without rebuilding any geometry. */
export function updateHouseExterior(detail: Object3D, presentation: ExteriorPresentation) {
  const entry = detail.getObjectByName(CLOSED_ENTRY);
  const window = detail.getObjectByName(CLOSED_WINDOW);
  if (entry) entry.visible = !presentation.showEntryDevice;
  if (window) window.visible = !presentation.showWindowDevice;
  const { arrival } = presentation;
  const level = arrival?.on ? arrival.brightness / 100 : 0;
  const tint = arrival?.colorHex ?? '#ffffff';
  const lamps = detail.getObjectByName('house-trim-lamp');
  const wash = detail.getObjectByName('house-arrival-wash');
  if (lamps instanceof Mesh && lamps.material instanceof MeshStandardMaterial) {
    lamps.material.emissive.set(tint);
    lamps.material.emissiveIntensity = level * 4.5;
  }
  if (wash instanceof Mesh && wash.material instanceof MeshBasicMaterial) {
    wash.visible = level > 0;
    wash.material.color.set(tint);
    wash.material.opacity = level;
  }
}

/** Release just the generated batches, including the two roof maps. Never dispose the GLB cache. */
export function disposeHouseDetail(detail: Object3D | undefined) {
  detail?.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    if (node instanceof InstancedMesh) node.dispose();
    node.geometry.dispose();
    if (node.material instanceof MeshStandardMaterial) {
      node.material.map?.dispose();
      node.material.normalMap?.dispose();
    }
    node.material.dispose();
  });
}
