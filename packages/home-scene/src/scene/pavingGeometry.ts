import { Color, ShapeUtils, Vector2 } from 'three';

export interface PavingBatch {
  positions: number[];
  colors: number[];
  courses: number[];
}

/** Surface codes select continuous strips, soldier courses, apron setts, court, pavilion or arrival flags. */
export type Course = [along: number, across: number, surface: 0 | 1 | 2 | 3 | 4 | 5];
export const brass = '#bc905e';
export const basalt = '#474449';
export const pearl = '#c5b8a2';

/** Return a counterclockwise XZ contour so every inset runs towards the interior, including the apron. */
export function outline(polygon: number[][]): Vector2[] {
  const loop = polygon.map(([x, north]) => new Vector2(x, -north));
  return ShapeUtils.isClockWise(loop) ? loop.reverse() : loop;
}

/** Intersect offset edge lines at each vertex. All bands share the same mitres at the reentrant corners. */
export function inset(loop: Vector2[], width: number): Vector2[] {
  const normal = loop.map((point, i) => {
    const edge = loop[(i + 1) % loop.length].clone().sub(point).normalize();
    return new Vector2(-edge.y, edge.x);
  });
  return loop.map((point, i) => {
    const a = normal[(i + loop.length - 1) % loop.length], b = normal[i];
    return point.clone().addScaledVector(a.clone().add(b), width / (1 + a.dot(b)));
  });
}

/** Emit top-facing triangles regardless of the winding order used by the plan or GLB. */
export function triangle(batch: PavingBatch, points: Vector2[], y: number, tint: string, courses: Course[]) {
  const [a, b, c] = points;
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const color = new Color(tint);
  for (const index of area > 0 ? [0, 2, 1] : [0, 1, 2]) {
    batch.positions.push(points[index].x, y, points[index].y);
    batch.colors.push(color.r, color.g, color.b);
    batch.courses.push(...courses[index]);
  }
}

/** Cut soldier courses parallel to the kerb; a zero pitch denotes a continuous metal or stone strip. */
export function border(batch: PavingBatch, outside: Vector2[], inside: Vector2[], y: number, tint: string, pitch: number) {
  for (let i = 0; i < outside.length; i++) {
    const next = (i + 1) % outside.length;
    const start = outside[i], end = outside[next];
    const axis = end.clone().sub(start).normalize();
    const corners = [start, end, inside[next], inside[i]];
    const tiles = corners.map((p): Course => [
      pitch ? p.clone().sub(start).dot(axis) / pitch : 0.5, 0.5, pitch ? 1 : 0,
    ]);
    for (const indices of [[0, 1, 2], [0, 2, 3]]) {
      triangle(batch, indices.map((j) => corners[j]), y, tint, indices.map((j) => tiles[j]));
    }
  }
}

/** Close the exposed risers at each mitre without box ends poking through the horizontal finish. */
export function sideFaces(batch: PavingBatch, loop: Vector2[], top: number, grade: number) {
  const stone = new Color('#9f907d');
  const shadow = new Color('#50483e');
  for (const [i, start] of loop.entries()) {
    const end = loop[(i + 1) % loop.length];
    for (const [point, y, tint] of [
      [start, top, stone], [end, top, stone], [end, grade, shadow],
      [start, top, stone], [end, grade, shadow], [start, grade, shadow],
    ] as const) {
      batch.positions.push(point.x, y, point.y);
      batch.colors.push(tint.r, tint.g, tint.b);
      batch.courses.push(0.5, 0.5, 0);
    }
  }
}
