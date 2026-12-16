import { Vector3 } from 'three';
import type { RoomDefinition } from '../data';
import { houseWorldPoint } from '../housePose';
import { fitSiteView, getLandscapeFramingPoints, type SitePoint3 } from '../scene/siteGeometry';

export const PLACEMENT_FOV = 43;
const direction = new Vector3(0.55, 1.05, 0.85).normalize().toArray();

/** Include both the shortened walls and high-mounted drafts in the initial placement view. */
function roomPoints([left, right, back, front]: NonNullable<RoomDefinition['bounds']>): SitePoint3[] {
  const points: SitePoint3[] = [];
  for (const x of [left - 0.16, right + 0.16]) {
    for (const z of [back - 0.16, front + 0.16]) {
      for (const y of [0, 2.8]) points.push(houseWorldPoint([x, y, z]));
    }
  }
  return points;
}

/** Fit the actual canvas after the editor's touch controls have taken their space. */
export function placementCamera(room: RoomDefinition, aspect: number) {
  const [left, right, back, front] = room.bounds!;
  const center: SitePoint3 = [(left + right) / 2, 0.75, (back + front) / 2];
  const origin = room.outdoor ? center : houseWorldPoint(center);
  const points = room.outdoor ? getLandscapeFramingPoints() : roomPoints(room.bounds!);
  const { position, target } = fitSiteView(aspect, PLACEMENT_FOV, origin, direction, points);
  const distance = new Vector3(...position).distanceTo(new Vector3(...target));
  return { position, target, maxDistance: distance * 1.7 };
}
