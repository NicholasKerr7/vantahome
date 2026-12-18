import { DirectionalLight, Matrix4, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { coveredFixtures } from './landscapeFixtures';
import { createLandscapeShadowUpdates } from './landscapeShadowUpdates';
import { isLandscapeOverview } from './landscapeRendering';
import { LandscapeProjection, staticHouseMeshes, visibleGeometry } from './landscapeGeometry';

type ReportHidden = (ids?: ReadonlySet<string>) => void;

/** Bake a pair of visibility layers incrementally. Motion and lighting never get baked into the model. */
function prepareLayers(house: Object3D, view: Matrix4, sun: Matrix4, report: ReportHidden) {
  const draws: ReturnType<typeof visibleGeometry>[] = [];
  const shadows = createLandscapeShadowUpdates();
  let fixtures: ReturnType<typeof coveredFixtures> | undefined;
  let work: Generator<void> | undefined;

  /** Release both depth grids when the final batch completes. Keep only the smaller index ranges. */
  function* build(scene: Scene) {
    const camera = new LandscapeProjection(view);
    const light = new LandscapeProjection(sun);
    const meshes = staticHouseMeshes(house);
    for (const mesh of meshes) {
      if (!/--(?:chalk|ivory|tile|bronze)$/.test(mesh.name)) continue;
      yield* camera.process(mesh);
      yield* light.process(mesh);
    }
    fixtures = coveredFixtures(scene, camera, light);
    if (fixtures.ids.size) report(fixtures.ids);
    yield;
    for (const mesh of meshes) {
      const count = mesh.geometry.index!.count;
      const scratch = new Uint32Array(count * 2);
      const split = yield* camera.process(mesh, scratch);
      const end = yield* light.process(mesh, scratch, split);
      // Avoid a new buffer for trivial savings. Leave source geometry in place until fully prepared.
      if (end < count * 2 * 0.95) draws.push(visibleGeometry(mesh, scratch.slice(0, end), split));
      yield;
    }
  }

  /** Reuse the visible geometry. Live objects stay on their ordinary render paths. */
  function render(renderer: WebGLRenderer, scene: Scene, camera: Camera, key: DirectionalLight, wind: boolean) {
    scene.updateMatrixWorld();
    if (!work && !fixtures) work = build(scene);
    if (work) {
      const deadline = performance.now() + 1.5;
      do {
        if (work.next().done) { work = undefined; break; }
      } while (performance.now() < deadline);
    }
    const auto = scene.matrixWorldAutoUpdate;
    try {
      // The shadow check and the draw consume the exact same post-animation transforms.
      scene.matrixWorldAutoUpdate = false;
      fixtures?.hide();
      shadows.prepare(scene, key, wind);
      for (const draw of draws) draw.attach();
      renderer.render(scene, camera);
    } finally {
      for (const draw of draws) draw.detach();
      shadows.finish();
      fixtures?.restore();
      scene.matrixWorldAutoUpdate = auto;
    }
  }
  /** Remounting or leaving the fixed overview drops all computed ranges. */
  function dispose() {
    for (const draw of draws) draw.dispose();
    if (fixtures?.ids.size) report();
  }
  return { render, dispose };
}

/** Keep one settled pose per mounted Landscape. Never share a result across grants or load boundaries. */
export function createLandscapeLayers(report: ReportHidden) {
  const view = new Matrix4();
  const sun = new Matrix4();
  const projection = new Matrix4();
  let layers: ReturnType<typeof prepareLayers> | null = null;
  let model: Object3D | undefined;
  let stable = 0;
  /** A drag, navigation or replacing the building must fall back before the next frame. */
  function reset() {
    layers?.dispose();
    layers = null;
    stable = 0;
  }
  /** Check both projections after camera controls and animation callbacks. */
  function render(renderer: WebGLRenderer, scene: Scene, camera: Camera, eligible: boolean, wind: boolean) {
    if ((!eligible && !layers) || !isLandscapeOverview(camera) || renderer.capabilities.reversedDepthBuffer
      || renderer.capabilities.logarithmicDepthBuffer) {
      reset();
      renderer.render(scene, camera);
      return;
    }
    const key = scene.children.find(object => object instanceof DirectionalLight && object.castShadow);
    const house = scene.children.find(object => object.name === 'house');
    const roof = house?.getObjectByName('floor-roof');
    if (!house || !roof || !(key instanceof DirectionalLight)) {
      reset();
      renderer.render(scene, camera);
      return;
    }
    camera.updateMatrixWorld();
    key.updateWorldMatrix(true, false);
    key.shadow.updateMatrices(key);
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!projection.equals(view) || !sun.equals(key.shadow.matrix) || model !== roof) {
      reset();
      view.copy(projection);
      sun.copy(key.shadow.matrix);
      model = roof;
    }
    if (!layers && (!eligible || ++stable < 4)) {
      renderer.render(scene, camera);
      return;
    }
    if (!layers) {
      const shadow = key.shadow.camera;
      layers = prepareLayers(house, view, new Matrix4().multiplyMatrices(shadow.projectionMatrix, shadow.matrixWorldInverse), report);
    }
    layers.render(renderer, scene, camera, key, wind);
  }
  return { render, reset };
}
