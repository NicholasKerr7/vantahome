import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, type Group,
} from 'three';
import site from '../site-layout.json';

type Point = [number, number];
interface Ribbon { start: Point; end: Point; width: number }
interface Batch { points: number[]; colors: number[]; indices: number[] }

const grade = site.parcel.lawnElevation;
const soil = grade + 0.068;

// Clockwise in world X/Z, so a positive offset always faces the lawn. The first four
// runs follow the original hedge lines. Two shorter drifts frame the open eastern lawn.
const ribbons: Ribbon[] = [
  { start: [0.98, -21.81], end: [7.21, -21.81], width: 0.78 },
  { start: [13.15, -21.82], end: [21.38, -21.82], width: 0.78 },
  { start: [33.03, -15.82], end: [33.25, -8.06], width: 1.04 },
  { start: [20.96, -0.04], end: [14.66, 3.26], width: 1.18 },
  { start: [26.64, -21.84], end: [31.58, -21.84], width: 0.74 },
  { start: [30.96, -5.18], end: [26.71, -2.95], width: 1.05 },
];

/** Add a colored point in world space. Wind and its matching depth passes use these same coordinates. */
function vertex(batch: Batch, x: number, y: number, z: number, color: Color, alpha?: number): number {
  batch.points.push(x, y, z);
  batch.colors.push(color.r, color.g, color.b);
  if (alpha !== undefined) batch.colors.push(alpha);
  return batch.points.length / 3 - 1;
}

/** Connect matching rows of a contoured strip or the central fold of a leaf. */
function join(batch: Batch, current: number, width: number) {
  for (let i = current; i < current + width - 1; i++) {
    batch.indices.push(i - width, i, i + 1, i - width, i + 1, i - width + 1);
  }
}

/** Sweep each border with a narrow bronze bevel over graphite edging and a soft ground contact. */
function edging(base: Batch, shadow: Batch, point: (s: number, offset: number) => Point, length: number) {
  const section = [
    [-1, 0, '#26212a'], [-1, 0.085, '#474448'], [-0.94, 0.093, '#b88d61'], [-0.88, 0.068, '#28201c'],
    [0.88, 0.068, '#28201c'], [0.94, 0.093, '#b88d61'], [1, 0.085, '#474448'], [1, 0, '#26212a'],
  ] as const;
  const tones = section.map(([, , hex]) => new Color(hex));
  const shade = new Color('#161820');
  const segments = Math.ceil(length / 0.31);
  for (let i = 0; i <= segments; i++) {
    const s = i / segments;
    const start = base.points.length / 3;
    section.forEach(([offset, y], j) => {
      const [x, z] = point(s, offset);
      vertex(base, x, grade + y, z, tones[j]);
    });
    const foot = shadow.points.length / 3;
    for (const offset of [-1.25, -1, 1, 1.25]) {
      const [x, z] = point(s, offset);
      vertex(shadow, x, grade + 0.008, z, shade, Math.abs(offset) > 1 ? 0 : 0.44);
    }
    if (i) {
      join(base, start, section.length);
      join(shadow, foot, 4);
    }
  }
}

/** Two arched cross sections give each bird-of-paradise leaf a fluted midrib and rolled tip. */
function blade(batch: Batch, origin: Point, angle: number, reach: number, height: number, width: number, tint: Color) {
  const [x, z] = origin;
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const foot = vertex(batch, x, soil - 0.011, z, tint.clone().multiplyScalar(0.13));
  for (const along of [0.41, 0.78]) {
    const radius = reach * along;
    const rise = height * along + Math.sin(along * Math.PI) * reach * 0.55;
    for (const side of [-1, 0, 1]) {
      const span = side * width * (along < 0.5 ? 1 : 0.72);
      const edge = side === 0 ? 0 : width * 0.42;
      const tone = tint.clone().multiplyScalar((side === 0 ? 1.46 : 0.8) * (0.27 + along));
      vertex(batch, x + dx * radius - dz * span, soil + rise - edge, z + dz * radius + dx * span, tone);
    }
  }
  const tip = vertex(batch, x + dx * reach, soil + height, z + dz * reach, tint);
  batch.indices.push(foot, foot + 1, foot + 2, foot, foot + 2, foot + 3);
  join(batch, foot + 4, 3);
  batch.indices.push(tip - 3, tip, tip - 2, tip - 2, tip, tip - 1);
}

/** Alternate scarlet and saffron bracts on sparse upright stalks, in the same plant batch. */
function heliconia(batch: Batch, [x, z]: Point, angle: number, height: number) {
  const green = new Color('#4d6735');
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const start = batch.points.length / 3;
  for (const y of [soil, soil + height]) {
    for (const side of [-1, 1]) vertex(batch, x + 0.012 * dx * side, y, z + 0.012 * dz * side, green);
  }
  join(batch, start + 2, 2);
  for (let i = 0; i < 3; i++) {
    const size = 1 - i * 0.18;
    const sign = i % 2 === 0 ? 1 : -1;
    const y = soil + height - 0.205 + 0.073 * i;
    const base = vertex(batch, x, y, z, new Color('#af3116'));
    for (const side of [-1, 1]) {
      vertex(batch, x + sign * dx * 0.074 * size - dz * side * 0.045, y + 0.06,
        z + sign * dz * 0.074 * size + dx * side * 0.045, new Color('#f36a24'));
    }
    vertex(batch, x + dx * sign * 0.172 * size, y + 0.162, z + dz * sign * 0.172 * size, new Color('#ffcd48'));
    vertex(batch, x + dx * sign * 0.057 * size, y + 0.102, z + dz * sign * 0.057 * size, new Color('#ff8c2a'));
    batch.indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2,
      base + 1, base + 4, base + 3, base + 2, base + 3, base + 4);
  }
}

/** Sweep a softly tapered bed and mass broad, taller leaves behind a lower blue-green fringe. */
function plantRibbon(ribbon: Ribbon, seed: number, base: Batch, shadow: Batch, leaves: Batch) {
  const [x, z] = ribbon.start;
  const dx = ribbon.end[0] - x, dz = ribbon.end[1] - z;
  const length = Math.hypot(dx, dz);
  const yaw = Math.atan2(dz, dx);
  /** Round the ends and vary the curve without shifting the survey line toward the wall. */
  function point(s: number, offset: number): Point {
    const end = Math.max(0, 1 - Math.min(s, 1 - s) * length / 0.69);
    const swell = Math.sin(s * Math.PI * 3 + seed) * 0.5 + 0.5;
    const span = ribbon.width * Math.sqrt(1 - end * end) * (0.42 + swell * 0.08);
    const shift = offset * span + 0.092 * swell;
    return [x + dx * s - dz / length * shift, z + dz * s + dx / length * shift];
  }
  edging(base, shadow, point, length);
  const count = Math.floor(length / 0.425);
  for (let n = 0; n < count; n++) {
    const s = (n + 0.5) / count;
    const phase = n * 2.39996 + seed;
    const stature = (0.72 + 0.17 * Math.sin(phase) + 0.1 * Math.cos(s * 9)) * (0.64 + Math.sin(s * Math.PI) * 0.36);
    const core = point(s, -0.21 + 0.083 * Math.sin(phase));
    const fringe = point(s + 0.126 / length, 0.5 + 0.1 * Math.cos(phase));
    for (let i = 0; i < 9; i++) {
      const inner = i / 8;
      const tint = new Color(i % 3 === 0 ? '#478152' : '#266444').lerp(new Color('#94b043'), 0.55 * inner);
      blade(leaves, core, phase + i * 2.39996, (0.364 - 0.26 * inner) * (0.96 + 0.1 * Math.cos(n + i)),
        stature * (0.28 + inner * 0.72), 0.111 - 0.032 * inner, tint);
    }
    for (let i = 0; i < 7; i++) {
      const tint = new Color(i % 2 ? '#519878' : '#76a75f');
      blade(leaves, fringe, phase * 2 + i * 2.39996, 0.252 - i * 0.021,
        (0.13 + i * 0.036) * (1 + Math.sin(phase) * 0.16), 0.059, tint);
    }
    if ((n + seed) % 5 === 2) {
      heliconia(leaves, core, yaw - 0.25, stature + 0.14);
      heliconia(leaves, point(s + 0.069 / length, 0.11), yaw + 0.6, stature + 0.036);
    }
  }
}

/** Keep the two narrow beds low, leaving breaks for the guide lights and access. */
function plantDriveEdge(base: Batch, shadow: Batch, leaves: Batch) {
  const [[x0, north0], , , [x1, north1]] = site.parcel.vertices;
  const slope = (x1 - x0) / (north0 - north1);
  for (const [start, end] of [[-14.3, -10.8], [-8.75, -5.05]]) {
    const length = (end - start) * Math.hypot(1, slope);
    /** Follow the angled wall with a slender elliptical bed. */
    function point(s: number, offset: number): Point {
      const z = start + s * (end - start);
      const width = 0.223 * Math.sqrt(Math.max(0, 4 * s * (1 - s)));
      return [x0 + (z + north0) * slope + 0.737 + offset * width, z];
    }
    edging(base, shadow, point, length);
    const count = Math.floor(length / 0.385);
    for (let i = 0; i < count; i++) {
      const centre = point((i + 0.5) / count, 0);
      for (let j = 0; j < 6; j++) {
        const tint = new Color(j % 2 ? '#569274' : '#85ab53');
        blade(leaves, centre, i + j * 2.4, 0.217 - 0.023 * j, 0.14 + j * 0.041, 0.056, tint);
      }
    }
  }
}

/** Share indexed surfaces with vertex tints across the whole parcel, including both shadow passes. */
function geometry(batch: Batch, channels: 3 | 4) {
  const result = new BufferGeometry();
  result.setAttribute('position', new Float32BufferAttribute(batch.points, 3));
  result.setAttribute('color', new Float32BufferAttribute(batch.colors, channels));
  result.setIndex(batch.indices);
  result.computeVertexNormals();
  return result;
}

/** Three draws, no textures. The existing wind controller recognizes only the living foliage. */
export function addEstateBorders(detail: Group): void {
  const base: Batch = { points: [], colors: [], indices: [] };
  const leaves: Batch = { points: [], colors: [], indices: [] };
  const shadow: Batch = { points: [], colors: [], indices: [] };
  ribbons.forEach((ribbon, i) => plantRibbon(ribbon, i, base, shadow, leaves));
  plantDriveEdge(base, shadow, leaves);
  const soilBed = new Mesh(geometry(base, 3), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.78 }));
  const planting = new Mesh(geometry(leaves, 3), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.72 }));
  const shade = new Mesh(geometry(shadow, 4), new MeshBasicMaterial({
    vertexColors: true, transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false,
  }));
  shade.material.forceSinglePass = true;
  soilBed.name = 'estate-border-edging';
  planting.name = 'estate-border-leaves';
  shade.name = 'estate-border-shadow';
  planting.material.name = 'Site Leaf middle';
  soilBed.receiveShadow = planting.castShadow = planting.receiveShadow = true;
  detail.add(soilBed, planting, shade);
}
