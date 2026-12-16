import { Matrix4, Vector3 } from 'three';
import { AUTHORED_DEVICES } from '../data';
import { houseWorldPoint } from '../housePose';
import { presentedPosition } from './placementBounds';
import { clampDevicePlacement, getSimulationDeviceTemplate, type SimulationDevicePlacement } from '../devicePlacement';
import { PAVILION_SITE, PAVILION_ROTATION, pavilionPlanPoint, pavilionWorldPoint, type PavilionPoint } from '../scene/pavilionLayout';
import site from '../site-layout.json';

const toLocal = new Matrix4().makeRotationY(PAVILION_ROTATION).setPosition(...PAVILION_SITE.position)
  .scale(new Vector3().setScalar(PAVILION_SITE.scale)).invert();
const [left, , front] = pavilionPlanPoint(0, 0, 0);
const [right, , back] = pavilionPlanPoint(9700, 4100, 0);

/** Indoor taps are in site space. Undo the house's half turn before snapping to local walls. */
export function pickPlacement(draft: SimulationDevicePlacement, hit: Vector3): SimulationDevicePlacement | null {
  const point = hit.toArray();
  const [x, y, z] = draft.modelRoomId === 'grounds' ? point : houseWorldPoint(point);
  return clampPlacementDraft({ ...draft, position: [x, draft.mount === 'surface' ? y + 0.015 : draft.position[1], z] });
}

/** Arrows follow the fixed lot axes. The indoor model reverses X and Z but preserves height and handedness. */
export function nudgePlacement(
  draft: SimulationDevicePlacement, dx: number, dz: number, dy: number, angle: number,
): SimulationDevicePlacement | null {
  const direction = draft.modelRoomId === 'grounds' ? 1 : -1;
  const [x, y, z] = presentedPosition(draft);
  return clampPlacementDraft({
    ...draft, position: [x + dx * direction, y + dy, z + dz * direction], rotationY: draft.rotationY + angle,
  });
}

/** The narrow side of the pavilion abuts the boundary. Never resolve an overlap into the wall.
 * Parcel Y runs opposite to world Z, and the four parcel vertices are clockwise in plan.
 */
function clearsWall([x, , z]: PavilionPoint, radius: number): boolean {
  return site.parcel.vertices.every(([ax, ay], index, vertices) => {
    const [bx, by] = vertices[(index + 1) % vertices.length];
    const distance = ((bx - ax) * (z + ay) + (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
    return distance >= radius + site.boundary.wallThickness / 2;
  });
}

/** Snap only a deliberate edit. An older saved fixture may occupy the new bay, so the placement
 * parser and initial editor configuration must keep accepting its original coordinates.
 */
export function clampPlacementDraft(input: SimulationDevicePlacement): SimulationDevicePlacement | null {
  const draft = clampDevicePlacement(input);
  if (draft?.modelRoomId !== 'grounds') return draft;
  const template = getSimulationDeviceTemplate(draft.templateId);
  const fixture = AUTHORED_DEVICES.find((device) => device.id === template?.sourceDeviceId);
  if (!fixture) return null;
  // A circular envelope also clears the slab after any 15° adjustment without nudging the centre.
  const radius = Math.hypot(fixture.dimensions[0], fixture.dimensions[2]) / 2;
  // The fixture stays in real site metres when the preview building is scaled.
  const margin = (radius + 0.04) / PAVILION_SITE.scale;
  const point = new Vector3(...draft.position).applyMatrix4(toLocal);
  const { x, y, z } = point;
  if (x <= left - margin || x >= right + margin || z <= back - margin || z >= front + margin) return draft;
  const edges = [
    new Vector3(left - margin, y, z), new Vector3(right + margin, y, z),
    new Vector3(x, y, back - margin), new Vector3(x, y, front + margin),
  ];
  edges.sort((a, b) => point.distanceToSquared(a) - point.distanceToSquared(b));
  for (const edge of edges) {
    const position = pavilionWorldPoint(edge.toArray(), PAVILION_SITE);
    if (clearsWall(position, radius)) return clampDevicePlacement({ ...draft, position });
  }
  return null;
}
