import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, ShapeUtils,
  Vector2, Vector3, type Group, type Object3D,
} from 'three';
import plan from '../site-layout.json';
import type { HouseTrim } from './houseTrim';
import { addWalkSurfaces, fitWalkLights } from './arrivalWalk';
import { basalt, border, brass, inset, outline, pearl, sideFaces, triangle, type PavingBatch } from './pavingGeometry';

const field = '#ada18e';

/** Lay large staggered flags in the court and smaller basalt setts at the road crossing. */
function addCourt(batch: PavingBatch, apron: boolean) {
  const { polygon, elevation } = apron ? plan.apron : plan.driveway;
  const trace = outline(polygon);
  sideFaces(batch, trace, elevation, plan.parcel.lawnElevation);
  const bands: [number, string, number][] = apron
    ? [[0.077, basalt, 0], [0.109, brass, 0]]
    : [[0.076, '#af9f88', 0], [0.248, basalt, 0.355], [0.286, brass, 0],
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
        if (vCourse.z > 3.5 && vCourse.z < 4.5) {
          float edgeDistance = abs(vCourse.x - 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.091, 0.082, 0.069), smoothstep(0.318-aa, 0.318+aa, edgeDistance));
        }
      }
    `);
  };
  material.customProgramCacheKey = () => 'estate-travertine-v2';
  return material;
}

/** The old driveway kerb is batched with the two roadside kerbs and the gate motor plinth. */
function retainStreetCurb(site: Object3D, detail: Group) {
  const curb = site.getObjectByName('landscape-Site_Curb');
  if (!(curb instanceof Mesh)) return;
  const geometry = curb.geometry.clone();
  const vertices = geometry.getAttribute('position');
  const indices = geometry.getIndex();
  const retained: number[] = [];
  // These three disconnected pieces lie wholly inside the street strip or the motor footprint.
  function atEntrance(index: number) {
    const x = vertices.getX(index), z = vertices.getZ(index);
    return z < -23.4 || (z < -21.8 && x > -6.34 && x < -5.86);
  }
  for (let i = 0; i < (indices?.count ?? vertices.count); i += 3) {
    const face = [i, i + 1, i + 2].map(j => indices?.getX(j) ?? j);
    if (face.every(atEntrance)) retained.push(...face);
  }
  geometry.setIndex(retained);
  curb.geometry = geometry;
  curb.material = curb.material.clone();
  detail.add(curb);
}

/** Keep the gate footing while retiring the coplanar drive top and the two pre-rotation steps. */
export function fitEstateApproach(site: Object3D, trim: HouseTrim, detail: Group): void {
  if (!site.getObjectByName('landscape-Site_Paving')) return;
  for (const name of ['landscape-Site_Paving', 'landscape-Site_Path']) {
    const slab = site.getObjectByName(name);
    if (!slab) continue;
    slab.visible = false;
    slab.layers.disableAll();
  }
  // The original rail foundation shares the drive mesh. Preserve its extent and level under both gates.
  trim.block('stone', '#83776a', [-6.31, -0.329, -22.57], [13.62, 0.1, 0.5]);
  retainStreetCurb(site, detail);
  fitWalkLights(trim);
}

/** Share one shadow-receiving surface across the traced court, veranda walk, terrace and pavilion. */
export function addEstatePaving(site: Object3D, detail: Group): void {
  if (!site.getObjectByName('landscape-Site_Paving')) return;
  const batch: PavingBatch = { positions: [], colors: [], courses: [] };
  addCourt(batch, false);
  addCourt(batch, true);
  addPavilionWalk(batch, site);
  addWalkSurfaces(batch);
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
