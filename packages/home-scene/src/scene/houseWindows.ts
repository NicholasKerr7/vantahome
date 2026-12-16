import {
  Box3, BoxGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3,
  type BufferGeometry, type Group, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

interface Opening {
  centre: Vector3;
  yaw: number;
  width: number;
  height: number;
  operable?: boolean;
}

/** The GLB keeps one contiguous, equal-sized vertex range per pane on each floor. */
export function glazingRanges(glass: Mesh) {
  const panes: (Opening & { start: number; end: number })[] = [];
  const count = glass.userData.sourceObjectCount;
  const positions = glass.geometry.getAttribute('position');
  if (!positions || !Number.isInteger(count) || count <= 0 || positions.count % count !== 0) return panes;
  const point = new Vector3();
  const stride = positions.count / count;
  glass.updateWorldMatrix(true, false);
  for (let start = 0; start < positions.count; start += stride) {
    const box = new Box3();
    for (let i = start; i < start + stride; i++) {
      box.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(glass.matrixWorld));
    }
    const size = box.getSize(new Vector3());
    const width = Math.max(size.x, size.z);
    // Reject unrelated geometry if a later export repacks the source objects.
    if (Math.min(size.x, size.z) > 0.04 || width < 0.4 || width > 2.5 || size.y < 0.4 || size.y > 2.3) continue;
    const centre = box.getCenter(new Vector3());
    const yaw = size.x > size.z ? (centre.z < -8 ? Math.PI : 0) : (centre.x < 8 ? -Math.PI / 2 : Math.PI / 2);
    const operable = glass.userData.movingPaneStarts?.includes(start) === true;
    panes.push({ centre, yaw, width, height: size.y, start, end: start + stride, operable });
  }
  return panes;
}

/** Keep the fixed surround on every opening, including the ones with moving glass. */
function exteriorOpenings(source: Object3D): Opening[] {
  const openings: Opening[] = [];
  for (const floor of ['ground', 'upper']) {
    const glass = source.getObjectByName(`${floor}--glass`);
    if (!(glass instanceof Mesh) || !glass.visible) continue;
    openings.push(...glazingRanges(glass));
    // The kitchen sash is a separate moving device. Only dress the fixed masonry opening.
    if (floor === 'ground') openings.push({
      centre: new Vector3(16.606, 1.595, -11.71), yaw: Math.PI / 2, width: 1.464, height: 0.73, operable: true,
    });
  }
  return openings;
}

/** Project a distant, hazy skyline from the reflected view ray. The tint follows camera
 * motion and the scene's real lighting without capturing or exposing any interior pixels.
 */
function addSkyReflection(material: MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 reflectedSky = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float azimuth = dot(reflectedSky.xz, vec2(0.79, 0.61));
      float ridge = 0.035 * sin(azimuth * 11.0) + 0.012 * sin(azimuth * 38.0);
      float altitude = reflectedSky.y - ridge + 0.095;
      float haze = 1.0 - smoothstep(0.0, 0.34, abs(altitude));
      vec3 skyline = mix(vec3(0.021, 0.037, 0.043), vec3(0.064, 0.13, 0.19), smoothstep(-0.03, 0.03, altitude));
      float sheen = 1.0 - smoothstep(0.0, 0.17, abs(azimuth + reflectedSky.y * 0.28 - 0.22));
      diffuseColor.rgb = skyline + haze * vec3(0.18, 0.21, 0.22) + sheen * vec3(0.080, 0.092, 0.097);
    `);
  };
  material.customProgramCacheKey = () => 'house-window-sky-v1';
}

type WindowFinish = 'graphite' | 'bronze' | 'stone' | 'reflection';
type Batches = Record<WindowFinish, BufferGeometry[]>;

/** Local +Z faces outside. Run the cut-metal returns over the existing 197 mm deep frames
 * and stop the stone stool before the balcony door thresholds.
 */
function dressOpening({ centre, yaw, width, height, operable }: Opening, batches: Batches): void {
  const half = height / 2;
  const balcony = height > 1.8;

  /** All pieces are transformed once, then merged by finish across both floors. */
  function place(finish: WindowFinish, piece: BufferGeometry, x: number, y: number, z: number): void {
    piece.translate(x, y, z).rotateY(yaw).translate(centre.x, centre.y, centre.z);
    batches[finish].push(piece);
  }

  for (const side of [-1, 1]) {
    place('graphite', new BoxGeometry(0.064, height + 0.06, 0.116), side * (width / 2 + 0.046), 0, 0.123);
    place('bronze', new BoxGeometry(0.012, height + 0.06, 0.012), side * (width / 2 + 0.049), 0, 0.183);
  }
  place('graphite', new BoxGeometry(width + 0.25, 0.052, 0.225), 0, half + 0.056, 0.174);
  place('bronze', new BoxGeometry(width + 0.262, 0.024, 0.234), 0, half + 0.094, 0.178);
  if (!balcony) {
    place('stone', new BoxGeometry(width + 0.212, 0.074, 0.19), 0, -half - 0.067, 0.156);
    place('graphite', new BoxGeometry(width + 0.152, 0.023, 0.134), 0, -half - 0.115, 0.136);
  }
  if (!operable) place('reflection', new PlaneGeometry(width, height), 0, 0, 0.035);
}

/** Add four owned draw calls without replacing any shared glass, animated sash or blind. */
export function addHouseWindows(source: Object3D, detail: Group): void {
  const openings = exteriorOpenings(source);
  if (!openings.length) return;
  const batches: Batches = { graphite: [], bronze: [], stone: [], reflection: [] };
  for (const opening of openings) dressOpening(opening, batches);
  const finishes = {
    graphite: { color: '#30343b', roughness: 0.34, metalness: 0.52 },
    bronze: { color: '#b18458', roughness: 0.29, metalness: 0.65 },
    stone: { color: '#b9ac99', roughness: 0.73, metalness: 0.03 },
    reflection: { transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.18, metalness: 0.34 },
  };
  for (const finish of Object.keys(batches) as WindowFinish[]) {
    const parts = batches[finish];
    if (!parts.length) continue;
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    const mesh = new Mesh(geometry, new MeshStandardMaterial(finishes[finish]));
    if (finish === 'reflection') addSkyReflection(mesh.material);
    mesh.name = `house-window-${finish}`;
    mesh.material.name = `House window ${finish}`;
    mesh.castShadow = mesh.receiveShadow = finish !== 'reflection';
    detail.add(mesh);
  }
}
