import { Group, Mesh, type Object3D } from 'three';
import { canExploreInteriorLayout, type SceneAccess } from '../sceneAccess';
import { addArrival, addGardenLoggia } from './gardenLoggia';
import { addGrandStair, clearOriginalStair } from './grandStair';
import { addHallGalleries } from './hallGalleries';
import { InteriorBuilder } from './interiorBuilder';
import { fitLandingRails } from './landingRails';
import { PLAN_WALL_HEIGHT } from './planSection';
import { groundFurniture } from './interiorShade';
import { retireParts } from './stairShell';
import { addTerraceLiving } from './terraceLiving';
import { UPPER_ELEVATION, type HouseView } from './types';

export const SHARED_SPACES = 'seaview-shared-spaces';
type Presentation = 'ground' | 'upper' | 'downstairs' | 'upstairs' | 'terraces' | 'distant';

/** Select only spaces visible through the adjoining openings. A room or exterior grant alone never qualifies. */
export function sharedPresentation(view: HouseView, room: string, access: SceneAccess): Presentation | null {
  if (!canExploreInteriorLayout(access)) return null;
  if (view === 'ground' || view === 'upper') return view;
  if (view === 'exterior' || room === 'grounds') return 'distant';
  if (room === 'living' || room === 'kitchen') return 'downstairs';
  if (room === 'family' || room === 'gym') return 'upstairs';
  if (room === 'master' || room === 'bath-5') return 'terraces';
  return null;
}

/** Remove the old benches and terrace sets without dropping any room furniture in the same GLB batch. */
function retireOutdoorFurniture(model: Object3D, lower: boolean, upper: boolean, elevation: number) {
  model.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    if (lower && node.name.startsWith('ground--furniture-')) {
      retireParts(model, node.name, [14.63, 16.52, -0.03, 1.1, -10.43, -7.072]);
      retireParts(model, node.name, [2.67, 4.72, -0.03, 1.1, -11.49, -7.02]);
    }
    if (upper && node.name.startsWith('upper--furniture-')) {
      const min = elevation - 0.03, max = elevation + 1.1;
      retireParts(model, node.name, [12.665, 16.605, min, max, -16.136, -7.137]);
      retireParts(model, node.name, [2.644, 4.807, min, max, -11.565, -7.031]);
    }
  });
}

/** The stair is a single two-storey assembly. The two plan exports each put their own floor at zero. */
export function fitSharedSpaces(model: Object3D, profile: Presentation | null) {
  if (!profile) return;
  const plan = profile === 'ground' || profile === 'upper';
  const distant = profile === 'distant';
  const upper = profile !== 'ground' && profile !== 'downstairs';
  const lower = profile === 'ground' || profile === 'downstairs' || distant;
  const elevation = plan ? 0 : UPPER_ELEVATION;
  const detail = new Group();
  detail.name = SHARED_SPACES;
  retireOutdoorFurniture(model, lower, upper, elevation);
  if (profile !== 'terraces' && !distant) {
    const mode = plan ? profile : 'full';
    clearOriginalStair(model, mode);
    const stair = new InteriorBuilder(plan);
    addGrandStair(stair, mode);
    detail.add(stair.build('grand-stair'));
    // Both landings are visible over the open guard, even from the opposite floor.
    for (const floor of ['ground', 'upper'] as const) {
      if (plan && floor !== profile) continue;
      const b = new InteriorBuilder(plan);
      addHallGalleries(b, floor);
      const hall = b.build(floor + '-hall');
      if (floor === 'upper') hall.position.y = elevation;
      detail.add(hall);
    }
  }
  if (lower) {
    const b = new InteriorBuilder(plan || distant);
    addGardenLoggia(b);
    if (plan) fitLandingRails(model, b.box.bind(b), PLAN_WALL_HEIGHT - 0.01);
    const loggia = b.build('loggia');
    groundFurniture(loggia, 'loggia', [14.63, 16.55, -10.43, -7.072]);
    detail.add(loggia);
    addArrival(b, plan);
    detail.add(b.build('arrival'));
  }
  if (upper) {
    const b = new InteriorBuilder(plan || distant);
    addTerraceLiving(b);
    const deck = b.build('terrace');
    deck.position.y = elevation;
    groundFurniture(deck, 'terrace', [2.644, 16.605, -16.136, -7.031]);
    detail.add(deck);
  }
  model.add(detail);
}
