import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  Group, LatheGeometry, Matrix3, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addArt, addPlant } from './interiorDecor';
import { interiorMaterial } from './interiorMaterials';

export type Point = [number, number, number];
export type Finish = 'wood' | 'stone' | 'fabric' | 'metal' | 'matte' | 'rug' | 'glass' | 'leaf' | 'lamp' | 'floor' | 'parquet' | 'pane' | 'voile' | 'mirror' | 'water';
type Rotation = number | Point;
interface Batch { positions: number[]; normals: number[]; colors: number[]; indices: number[] }

// Shared CPU templates never enter the render tree. Only the compact, room-owned batches reach the GPU.
const unitBox = new BoxGeometry();
const unitOrb = new SphereGeometry(0.5, 16, 10);
const up = new Vector3(0, 1, 0);

/** Assemble metre-scale objects into one indexed surface per finish, with no per-frame work. */
export class InteriorBuilder {
  readonly cutaway: boolean;
  private readonly batches = new Map<Finish, Batch>();
  private readonly matrix = new Matrix4();
  private frame?: Matrix4;
  private readonly normal = new Matrix3();
  private readonly point = new Vector3();
  private readonly color = new Color();

  /** Floor plans omit overhead joinery so seating, doors and appliances remain visible. */
  constructor(cutaway: boolean) {
    this.cutaway = cutaway;
  }

  /** Work in wall-local metres while baking straight into the room's existing material batches. */
  local(x: number, z: number, yaw: number, draw: () => void) {
    const parent = this.frame;
    this.frame = new Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    if (parent) this.frame.premultiply(parent);
    try {
      draw();
    } finally {
      this.frame = parent;
    }
  }

  /** Transform local furniture axes around a vertical heading before applying pitch and roll. */
  private pose(center: Point, scale: Point, rotation: Rotation) {
    const [x, y, z] = typeof rotation === 'number' ? [0, rotation, 0] : rotation;
    return this.matrix.makeRotationFromEuler(new Euler(x, y, z, 'YXZ'))
      .scale(this.point.set(...scale)).setPosition(...center);
  }

  /** Reuse indexed vertices and tint downward-facing fabric folds and undersides for ambient occlusion. */
  private append(finish: Finish, tint: string, geometry: BufferGeometry, transform: Matrix4) {
    const batch: Batch = this.batches.get(finish) ?? { positions: [], normals: [], colors: [], indices: [] };
    this.batches.set(finish, batch);
    const start = batch.positions.length / 3;
    const positions = geometry.getAttribute('position');
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    const normals = geometry.getAttribute('normal');
    const { point, normal, color } = this;
    if (this.frame) transform.premultiply(this.frame);
    normal.getNormalMatrix(transform);
    color.set(tint);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(transform);
      batch.positions.push(point.x, point.y, point.z);
      point.fromBufferAttribute(normals, i).applyNormalMatrix(normal);
      batch.normals.push(point.x, point.y, point.z);
      const gain = finish === 'lamp' ? 1 : 1 + 0.24 * Math.min(0, point.y);
      batch.colors.push(color.r * gain, color.g * gain, color.b * gain);
    }
    const index = geometry.getIndex();
    for (let i = 0; i < (index?.count ?? positions.count); i++) batch.indices.push(start + (index ? index.getX(i) : i));
    if (geometry !== unitBox && geometry !== unitOrb) geometry.dispose();
  }

  /** Accept a purpose-built mesh in world space and take ownership of its geometry. */
  mesh(finish: Finish, tint: string, geometry: BufferGeometry) {
    this.append(finish, tint, geometry, this.matrix.identity());
  }

  /** Round full-size corners in metres, keeping seams and small trim on the simple box path. */
  box(finish: Finish, tint: string, center: Point, size: Point, radius = 0, rotation: Rotation = 0) {
    if (radius <= 0) return this.append(finish, tint, unitBox, this.pose(center, size, rotation));
    const shape = new RoundedBoxGeometry(...size, radius >= 0.065 ? 2 : 1, radius);
    this.append(finish, tint, shape, this.pose(center, [1, 1, 1], rotation));
  }

  /** Scale the shared ellipsoid to the requested full dimensions. */
  oval(finish: Finish, tint: string, center: Point, size: Point, rotation: Rotation = 0) {
    this.append(finish, tint, unitOrb, this.pose(center, size, rotation));
  }

  /** Revolve a tapered solid whose base diameters are the X and Z dimensions. */
  drum(finish: Finish, tint: string, center: Point, size: Point, topScale = 1, rotation: Rotation = 0, segments = 24) {
    const shape = new CylinderGeometry(topScale / 2, 0.5, 1, segments);
    this.append(finish, tint, shape, this.pose(center, size, rotation));
  }

  /** Fit a rail, stem or leg between two exact attachment points. */
  rod(finish: Finish, tint: string, start: Point, end: Point, radius: number, segments = 8) {
    const direction = new Vector3(...end).sub(this.point.set(...start));
    const length = direction.length();
    if (length < 0.00001) return;
    const center = this.point.addScaledVector(direction, 0.5);
    const turn = new Quaternion().setFromUnitVectors(up, direction.normalize());
    this.matrix.makeRotationFromQuaternion(turn).setPosition(center);
    this.append(finish, tint, new CylinderGeometry(radius, radius, length, segments), this.matrix);
  }

  /** Turn a ceramic or timber profile around its local vertical axis. */
  lathe(finish: Finish, tint: string, base: Point, profile: [number, number][], segments = 20,
    scale: Point = [1, 1, 1], rotation: Rotation = 0) {
    const shape = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);
    this.append(finish, tint, shape, this.pose(base, scale, rotation));
  }

  /** Sweep curved timber, piping and spouts through their control points. */
  tube(finish: Finish, tint: string, points: Point[], radius: number, closed = false) {
    const spine = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed);
    this.mesh(finish, tint, new TubeGeometry(spine, Math.max(8, points.length * 3), radius, 6, closed));
  }

  /** Place a framed relief on the given wall plane. */
  art(center: Point, width: number, height: number, yaw: number, variant = 0) {
    addArt(this, center, width, height, yaw, variant);
  }

  /** Grow a small botanical arrangement from the top of an existing vessel. */
  plant(base: Point, height: number, width: number) {
    addPlant(this, base, height, width);
  }

  /** Bake and relinquish the working arrays. Lamps follow only the assigned room circuit. */
  build(name: string): Group {
    const group = new Group();
    group.name = name;
    for (const [finish, batch] of this.batches) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(batch.positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(batch.normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(batch.colors, 3));
      geometry.setIndex(batch.indices);
      const mesh = new Mesh(geometry, interiorMaterial(finish));
      mesh.name = name + '-' + finish;
      mesh.castShadow = !['lamp', 'glass', 'mirror', 'pane', 'voile', 'water', 'rug', 'floor', 'parquet'].includes(finish);
      mesh.receiveShadow = finish !== 'lamp';
      group.add(mesh);
    }
    this.batches.clear();
    return group;
  }
}
