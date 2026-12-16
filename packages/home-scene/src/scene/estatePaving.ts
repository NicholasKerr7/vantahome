import {
  BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, ShapeUtils,
  Vector2, Vector3, type Group, type Object3D,
} from 'three';
import plan from '../site-layout.json';
import type { HouseTrim } from './houseTrim';

interface PavingBatch {
  positions: number[];
  colors: number[];
  courses: number[];
}

/** Surface codes select continuous strips, soldier courses, apron setts, court flags or path flags. */
type Course = [along: number, across: number, surface: 0 | 1 | 2 | 3 | 4];
const brass = '#bc905e';
const basalt = '#474449';
const pearl = '#c5b8a2';
const field = '#ada18e';

/** Return a counterclockwise XZ contour so every inset runs towards the interior, including the apron. */
function outline(polygon: number[][]): Vector2[] {
  const loop = polygon.map(([x, north]) => new Vector2(x, -north));
  return ShapeUtils.isClockWise(loop) ? loop.reverse() : loop;
}

/** Intersect offset edge lines at each vertex. All bands share the same mitres at the reentrant corners. */
function inset(loop: Vector2[], width: number): Vector2[] {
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
function triangle(batch: PavingBatch, points: Vector2[], y: number, tint: string, courses: Course[]) {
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
function border(batch: PavingBatch, outside: Vector2[], inside: Vector2[], y: number, tint: string, pitch: number) {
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

/** Lay large staggered flags in the court and smaller basalt setts at the road crossing. */
function addCourt(batch: PavingBatch, apron: boolean) {
  const { polygon, elevation } = apron ? plan.apron : plan.driveway;
  const trace = outline(polygon);
  const bands: [number, string, number][] = apron
    ? [[0.077, basalt, 0], [0.109, brass, 0]]
    : [[0.076, '#706960', 0], [0.248, basalt, 0.355], [0.286, brass, 0],
      [0.357, pearl, 0], [0.398, basalt, 0]];
  let edge = trace;
  for (const [width, tint, pitch] of bands) {
    const next = inset(trace, width);
    border(batch, edge, next, elevation, tint, pitch);
    edge = next;
  }
  for (const face of ShapeUtils.triangulateShape(edge, [])) {
    const points = face.map((i) => edge[i]);
    triangle(batch, points, elevation, apron ? '#797269' : field, points.map(({ x, y }) => apron
      ? [(x + 9.79) / 0.365, (y + 23.39) / 0.265, 2]
      : [(x + 2.4) / 1.12, (y + 8.1) / 0.735, 3]));
  }
}

/** Dress only the retained P06 approach tops. The hidden, retired route is excluded by its missing indices. */
function addPavilionWalk(batch: PavingBatch, site: Object3D) {
  const path = site.getObjectByName('landscape-Luxury_device_limestone');
  if (!(path instanceof Mesh) || !path.visible) return;
  path.updateWorldMatrix(true, false);
  const positions = path.geometry.getAttribute('position');
  const index = path.geometry.getIndex();
  const vertices = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
    vertices.forEach((p, j) => p.fromBufferAttribute(positions, index?.getX(i + j) ?? i + j).applyMatrix4(path.matrixWorld));
    const [a, b, c] = vertices;
    if (!vertices.every((p) => p.y > -0.216 && p.y < -0.21 && p.x > 1.49 && p.x < 2.32 && p.z < 5.39)) continue;
    if ((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x) >= 0) continue;
    const points = vertices.map((p) => new Vector2(p.x, p.z));
    triangle(batch, points, a.y, pearl, points.map(({ x, y }) => [x - 1.4, (y + 2.982) / 0.607, 4]));
  }
}

/** A folded bronze V in a circular stone intarsia, viewed from the gate along the arrival axis. */
const cartouche = `
  vec3 courtMotif(vec2 location, vec3 base, float aa) {
    vec2 offset = location - vec2(-2.4, -8.1);
    float radius = length(offset);
    if (radius > 1.32) return base;
    vec2 p = vec2(-0.839 * offset.x + 0.545 * offset.y, 0.545 * offset.x + 0.839 * offset.y);
    vec3 bronze = vec3(0.484, 0.235, 0.085);
    vec3 ink = vec3(0.046, 0.042, 0.035);
    vec3 pale = vec3(0.51, 0.457, 0.372);
    vec3 stone = mix(ink, base, smoothstep(1.18 - aa, 1.18 + aa, radius));
    stone = mix(stone, bronze, 1.0 - smoothstep(1.105 - aa, 1.105 + aa, radius));
    stone = mix(stone, pale, 1.0 - smoothstep(1.054 - aa, 1.054 + aa, radius));
    stone = mix(stone, ink, 1.0 - smoothstep(0.973 - aa, 0.973 + aa, radius));
    stone = mix(stone, vec3(0.413, 0.371, 0.294), 1.0 - smoothstep(0.939 - aa, 0.939 + aa, radius));
    float sweep = p.y - abs(p.x) * 1.43;
    float mark = max(abs(sweep + 0.492) - 0.187, p.y - 0.387);
    stone = mix(stone, ink, 1.0 - smoothstep(-aa, aa, mark));
    float bevel = max(abs(sweep + 0.632) - 0.042, p.y - 0.387);
    stone = mix(stone, bronze, 1.0 - smoothstep(-aa, aa, bevel));
    float jewel = abs(p.x) * 1.36 + abs(p.y - 0.226);
    stone = mix(stone, ink, 1.0 - smoothstep(0.273 - aa, 0.273 + aa, jewel));
    return mix(stone, bronze, 1.0 - smoothstep(0.218 - aa, 0.218 + aa, jewel));
  }
`;

/** Filter the joints over a pixel footprint, so small paving and inlays stay quiet in the overview. */
function pavingMaterial() {
  const material = new MeshStandardMaterial({
    vertexColors: true, roughness: 0.69, metalness: 0.05, envMapIntensity: 0.66,
    polygonOffset: true, polygonOffsetFactor: -0.55, polygonOffsetUnits: -1,
  });
  material.name = 'Estate travertine';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 vCourse; varying vec2 vCourt;\n';
    shader.vertexShader = varying + 'attribute vec3 course;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vCourse = course;
      vCourt = position.xz;
    `);
    shader.fragmentShader = varying + cartouche + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 uv = vCourse.xy;
      vec2 footprint = max(fwidth(uv), vec2(0.0001));
      float aa = clamp(length(fwidth(vCourt)) * 0.44, 0.001, 0.105);
      if (vCourse.z > 0.5) {
        if (vCourse.z > 1.5 && vCourse.z < 3.5) uv.x += mod(floor(uv.y), 2.0) * 0.5;
        vec2 cell = floor(uv);
        vec3 bits = fract(vec3(cell.xyx) * vec3(0.312, 0.725, 0.129));
        bits += dot(bits, bits.yzx + 19.87);
        float cut = fract((bits.x + bits.y) * bits.z) - 0.5;
        vec2 edge = 0.5 - abs(fract(uv) - 0.5);
        float gap = vCourse.z < 2.5 ? 0.024 : 0.012;
        vec2 joints = (1.0 - smoothstep(vec2(0.0), footprint + gap * 0.5, edge))
          * min(vec2(1.0), vec2(gap) / footprint);
        float stone = 1.0 + 0.24 * cut - 0.61 * max(joints.x, joints.y);
        float vein = uv.y + 0.037 * sin(uv.x * 6.0 + cut * 7.0) + cut * 72.0;
        float textureGain = 1.0 - smoothstep(0.014, 0.092, footprint.y);
        stone += 0.026 * sin(vein * 14.0) + textureGain * 0.022 * sin(vein * 84.0);
        diffuseColor.rgb *= stone;
        if (vCourse.z > 2.5 && vCourse.z < 3.5) diffuseColor.rgb = courtMotif(vCourt, diffuseColor.rgb, aa);
        if (vCourse.z > 3.5) {
          float edgeDistance = abs(vCourse.x - 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.091, 0.082, 0.069), smoothstep(0.318-aa, 0.318+aa, edgeDistance));
        }
      }
    `);
  };
  material.customProgramCacheKey = () => 'estate-travertine-v1';
  return material;
}

/** Support the new paving down to grade and connect the inset guide lights to the arrival circuit. */
export function fitEstateApproach(site: Object3D, trim: HouseTrim): void {
  if (!site.getObjectByName('landscape-Site_Paving')) return;
  // The GLB combines the former west porch steps and east kitchen landing in one batch.
  const oldLandings = site.getObjectByName('landscape-Site_Path');
  if (oldLandings) oldLandings.visible = false;
  for (const { polygon, elevation } of plan.paths) {
    const edge = outline(polygon);
    const reveal = 0.07;
    const height = elevation - plan.parcel.lawnElevation;
    for (const [i, start] of edge.entries()) {
      const end = edge[(i + 1) % edge.length];
      const length = start.distanceTo(end);
      const along = end.clone().sub(start).normalize();
      const inward = new Vector2(-along.y, along.x);
      const centre = start.clone().lerp(end, 0.5).addScaledVector(inward, reveal / 2);
      const yaw = -Math.atan2(along.y, along.x);
      trim.block('stone', basalt, [centre.x, elevation - height / 2, centre.y],
        [length - 0.002, height + 0.006, reveal], yaw);
      // Recess a warm sliver on the long runs only. The short ends meet the porch and driveway.
      const lights = Math.floor(length / 3.8);
      for (let k = 0; k < lights; k++) {
        const light = centre.clone().addScaledVector(along, length * ((k + 0.5) / lights - 0.5));
        trim.block('lamp', '#dfbf8d', [light.x, elevation + 0.005, light.y], [0.29, 0.007, 0.022], yaw);
        light.addScaledVector(inward, 0.14);
        trim.gradient('floor', [light.x, elevation + 0.01, light.y], 0.96, 0.78, 'pool', 0.37, false, yaw);
      }
    }
  }
}

/** Share one shadow-receiving surface across the traced court, veranda walk, terrace and pavilion. */
export function addEstatePaving(site: Object3D, detail: Group): void {
  if (!site.getObjectByName('landscape-Site_Paving')) return;
  const batch: PavingBatch = { positions: [], colors: [], courses: [] };
  addCourt(batch, false);
  addCourt(batch, true);
  addPavilionWalk(batch, site);
  for (const { polygon, elevation } of plan.paths) {
    const edge = outline(polygon);
    for (const face of ShapeUtils.triangulateShape(edge, [])) {
      const points = face.map((i) => edge[i]);
      // Centre the joint grid on the entry run so its two long edges have equal reveals.
      triangle(batch, points, elevation, pearl, points.map(({ x, y }) => [(x - 18.238) / 1.16, (y + 19.7) / 0.58, 1]));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(batch.positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(batch.colors, 3));
  geometry.setAttribute('course', new Float32BufferAttribute(batch.courses, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, pavingMaterial());
  mesh.name = 'estate-inlaid-paving';
  mesh.receiveShadow = true;
  detail.add(mesh);
}
