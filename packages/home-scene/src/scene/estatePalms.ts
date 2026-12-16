import {
  Box2, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  Vector2, Vector3, type Group, type Object3D,
} from 'three';
import site from '../site-layout.json';

const grade = site.parcel.lawnElevation;
const oldPlanting = new Set(['Site Trunk', 'Site Bark', 'Site Leaf dark', 'Site Leaf middle', 'Site Leaf light', 'Site Soil']);
const goldenAngle = 2.399963;
// The two palms flanking the veranda walk retain their existing roots and crown heights.
const [walk] = site.paths;
const walkReach = new Box2().setFromPoints(walk.polygon.map(([x, north]) => new Vector2(x, -north))).expandByScalar(2);
const palms = site.planting.palms.map(([x, north, height], index) => ({
  x, z: -north, height, index, overWalk: walkReach.containsPoint(new Vector2(x, -north)),
}));
type Palm = typeof palms[number];

/** Read only the triangles still drawn after the pavilion clearance pass, never retired GLB vertices. */
function retainedPalms(siteModel: Object3D): Palm[] {
  const trunk = siteModel.getObjectByName('landscape-Site_Trunk');
  if (!(trunk instanceof Mesh) || !trunk.visible) return [];
  trunk.updateWorldMatrix(true, false);
  const positions = trunk.geometry.getAttribute('position');
  const indices = trunk.geometry.getIndex();
  const point = new Vector3();
  const active = new Set<Palm>();
  for (let i = 0; i < (indices?.count ?? positions.count); i++) {
    point.fromBufferAttribute(positions, indices?.getX(i) ?? i).applyMatrix4(trunk.matrixWorld);
    if (Math.abs(point.y - grade) > 0.02) continue;
    const palm = palms.find(({ x, z }) => (x - point.x) ** 2 + (z - point.z) ** 2 < 0.04);
    if (palm) active.add(palm);
  }
  return [...active];
}

/** Pool world-space vertices so each material is drawn once and the existing wind shader sees real roots. */
class Surface {
  private positions: number[] = [];
  private colors: number[] = [];
  readonly indices: number[] = [];

  /** Append one point with a tint in the renderer's linear working space. */
  vertex(x: number, y: number, z: number, tint: Color, gain = 1): number {
    this.colors.push(tint.r * gain, tint.g * gain, tint.b * gain);
    return this.positions.push(x, y, z) / 3 - 1;
  }

  /** Join this ring to its predecessor, winding outwards on upward sweeps. */
  ring(x: number, y: number, z: number, radius: number, sides: number, tint: string, first = false) {
    const color = new Color(tint);
    const start = this.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const angle = 2 * Math.PI * i / sides;
      const a = this.vertex(x + radius * Math.cos(angle), y, z + radius * Math.sin(angle), color);
      const b = start + (i + 1) % sides;
      if (!first) this.indices.push(a - sides, a, b, a - sides, b, b - sides);
    }
  }

  /** Register the original site material names only for the two moving batches. */
  finish(detail: Group, part: string, name: string) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.76, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.name = 'estate-palm-' + part;
    mesh.material.name = name;
    mesh.castShadow = part !== 'collars';
    mesh.receiveShadow = true;
    detail.add(mesh);
  }
}

/** The natural flare narrows at each growth scar, then blends into a green crownshaft. */
function growTrunk(surface: Surface, palm: Palm) {
  const { x, z, height, index } = palm;
  const azimuth = index * goldenAngle + 0.76;
  const bendX = Math.cos(azimuth) * 0.205;
  const bendZ = Math.sin(azimuth) * 0.205;
  const rise = height * 0.715;
  /** All ring centers follow one curved spine including the slight correction at the crown. */
  function band(t: number, radius: number, color: string) {
    const bend = t * (1.55 - t * 0.55);
    surface.ring(x + bendX * bend, grade + t * rise, z + bendZ * bend, radius, 11, color, t === 0);
  }
  band(0, 0.223, '#413831');
  band(0.095, 0.15, '#796651');
  for (let i = 1; i <= 11; i++) {
    const t = 0.10 + i * 0.071;
    const r = 0.146 - t * 0.05;
    band(t - 0.011, r, i % 3 ? '#a28c72' : '#95836e');
    band(t, r + 0.007, '#65523e');
    band(t + 0.008, r - 0.003, '#c4ab89');
  }
  band(0.916, 0.121, '#5b6132');
  band(0.97, 0.146, '#647733');
  band(1, 0.092, '#789643');
  return new Vector3(x + bendX, grade + rise, z + bendZ);
}

/** A folded, tapered leaf catches a bright edge along its vein and curves down to a fine point. */
function blade(surface: Surface, root: Vector3, dx: number, dy: number, dz: number,
  widthX: number, widthZ: number, arch: number, color: Color) {
  const x = root.x + dx * 0.51, y = root.y + dy * 0.44 + arch, z = root.z + dz * 0.51;
  const a = surface.vertex(root.x, root.y, root.z, color, 0.46);
  surface.vertex(x - widthX, y, z - widthZ, color, 0.86);
  surface.vertex(x, y + 0.019, z, color, 1.18);
  surface.vertex(x + widthX, y, z + widthZ, color, 0.93);
  surface.vertex(root.x + dx, root.y + dy, root.z + dz, color, 1.34);
  surface.indices.push(a, a + 1, a + 2, a, a + 2, a + 3, a + 1, a + 4, a + 2, a + 2, a + 4, a + 3);
}

/** Taper each pinna from a broad attachment along the rachis to a drooping point.
 * The attachment follows the stem's slope so the lower fronds retain an unbroken silhouette.
 */
function pinna(surface: Surface, root: Vector3, axis: Vector3, dx: number, dy: number, dz: number, color: Color) {
  const x = root.x + dx * 0.55, y = root.y + dy * 0.44 + 0.042, z = root.z + dz * 0.55;
  const a = surface.vertex(root.x - axis.x, root.y - axis.y, root.z - axis.z, color, 0.51);
  surface.vertex(root.x + axis.x, root.y + axis.y, root.z + axis.z, color, 0.63);
  surface.vertex(x - axis.x * 0.93, y - axis.y * 0.93, z - axis.z * 0.93, color, 0.87);
  surface.vertex(x, y + 0.017, z, color, 1.12);
  surface.vertex(x + axis.x * 0.93, y + axis.y * 0.93, z + axis.z * 0.93, color, 0.98);
  surface.vertex(root.x + dx, root.y + dy, root.z + dz, color, 1.26);
  surface.indices.push(a, a + 1, a + 3, a, a + 3, a + 2, a + 1, a + 4, a + 3,
    a + 2, a + 3, a + 5, a + 3, a + 4, a + 5);
}

/** The oldest fronds hang low, mature ones arc outwards and new spears rise above the crown. */
function growFrond(surface: Surface, crown: Vector3, palm: Palm, order: number) {
  const angle = order * goldenAngle + palm.index * 0.937;
  const x = Math.cos(angle), z = Math.sin(angle);
  const age = order / 14;
  const scale = palm.height / 3.8;
  const length = (1.51 - 0.86 * age ** 3) * scale;
  // Fan the oldest leaves outward over the walk, leaving headroom even as leaflet tips dip in the wind.
  const lowPitch = palm.overWalk ? walk.elevation + 2.5 - crown.y : -0.8 * scale;
  const pitch = lowPitch * (1 - age) + 1.07 * scale * age;
  const arch = (0.58 - 0.34 * age) * scale;
  const color = new Color('#175443').lerp(new Color('#7b9a3b'), age ** 1.7);
  color.multiplyScalar(0.89 + 0.12 * Math.sin(angle * 4.7));
  const midrib = new Color('#95a055');
  const point = new Vector3(), axis = new Vector3();
  const segments = 16;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const sweep = Math.sin(t * Math.PI) * 0.1 * Math.cos(angle * 3.3);
    point.set(crown.x + length * x * t - sweep * z, crown.y + pitch * t + 4 * arch * t * (1 - t),
      crown.z + length * z * t + sweep * x);
    const w = 0.049 - 0.041 * t;
    const a = surface.vertex(point.x - z * w, point.y, point.z + x * w, midrib, 0.87);
    surface.vertex(point.x + z * w, point.y, point.z - x * w, midrib, 0.68);
    if (!i) continue;
    surface.indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    if (i === segments) break;
    const slope = pitch + 4 * arch * (1 - 2 * t);
    axis.set(length * x, slope, length * z).multiplyScalar(0.54 / segments);
    const spread = (0.108 + 0.324 * Math.sin(t * Math.PI) ** 0.82) * scale * (1 - 0.3 * age);
    for (const side of [-1, 1]) {
      const offset = spread * side * (1 + 0.10 * Math.sin(i * 4.19 + angle + side));
      const forward = spread * (0.37 + t * 0.60);
      const drop = spread * (0.60 - age * 0.54 + 0.11 * Math.sin(angle + i + side));
      pinna(surface, point, axis, forward * x - offset * z, -drop + slope * forward * 0.46 / length,
        forward * z + offset * x, color);
    }
  }
}

/** Recess dark mulch beneath a bronze lip and a neat ring of tropical ground cover. */
function plantCollar(surface: Surface, { x, z, index }: Palm) {
  const profile: [number, number, string][] = [
    [0.638, 0, '#453d37'], [0.638, 0.059, '#5e554d'], [0.637, 0.078, '#b68750'],
    [0.595, 0.078, '#cda275'], [0.595, 0.057, '#382e23'], [0.10, 0.057, '#2d231c'],
  ];
  profile.forEach(([radius, y, color], i) => surface.ring(x, grade + y, z, radius, 24, color, i === 0));
  const root = new Vector3();
  for (let tuft = 0; tuft < 10; tuft++) {
    const angle = index + tuft * Math.PI / 5;
    root.set(x + 0.364 * Math.cos(angle), grade + 0.053, z + 0.364 * Math.sin(angle));
    const color = new Color(tuft % 2 ? '#5e8a40' : '#3d754c');
    for (let leaf = 0; leaf < 8; leaf++) {
      const yaw = angle + leaf * goldenAngle;
      const reach = 0.192 - leaf * 0.013;
      blade(surface, root, Math.cos(yaw) * reach, 0.07 + leaf * 0.033, Math.sin(yaw) * reach,
        -0.036 * Math.sin(yaw), 0.036 * Math.cos(yaw), 0.064, color);
    }
  }
}

/** Replace the clone's old landscape botanicals. The boundary beds are rebuilt separately by the site pass. */
export function addEstatePalms(siteModel: Object3D, detail: Group) {
  const retained = retainedPalms(siteModel);
  if (!retained.length) return;
  siteModel.traverse((node) => {
    if (node instanceof Mesh && node.name.startsWith('landscape-Site_') && oldPlanting.has(node.material.name)) node.visible = false;
  });
  const stems = new Surface(), leaves = new Surface(), collars = new Surface();
  for (const palm of retained) {
    const crown = growTrunk(stems, palm);
    for (let order = 0; order < 15; order++) growFrond(leaves, crown, palm, order);
    plantCollar(collars, palm);
  }
  stems.finish(detail, 'trunks', 'Site Trunk');
  leaves.finish(detail, 'fronds', 'Site Leaf middle');
  collars.finish(detail, 'collars', 'Estate ground cover');
}
