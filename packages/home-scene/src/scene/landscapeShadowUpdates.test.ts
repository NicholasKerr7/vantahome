import { describe, expect, it } from 'vitest';
import { BoxGeometry, DirectionalLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene, WebGLRenderTarget } from 'three';
import { createLandscapeShadowUpdates } from './landscapeShadowUpdates';
import { prepareVegetationWind } from './vegetationWind';

/** Use identity texture space for predictable pixel bounds and a distant fixed caster. */
function fixture(subject = new Mesh(new BoxGeometry(0.125, 0.125, 0.125), new MeshBasicMaterial())) {
  const scene = new Scene();
  const light = new DirectionalLight();
  const map = new WebGLRenderTarget(512, 512);
  const other = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshBasicMaterial());
  light.shadow.map = map;
  light.castShadow = subject.castShadow = other.castShadow = true;
  subject.position.set(0.25, 0.5, 0);
  other.position.set(0.9, 0.9, 0);
  scene.add(light, other, subject);
  const updates = createLandscapeShadowUpdates();
  /** Simulate the render loop's matrix update and pre-shadow hook. */
  function prepare(wind = false) {
    scene.updateMatrixWorld();
    updates.prepare(scene, light, wind);
  }
  prepare();
  expect(light.shadow.autoUpdate).toBe(true);
  expect(map.scissorTest).toBe(false);
  updates.finish();
  return { prepare, finish: updates.finish, scene, light, map, subject, other };
}

describe('Landscape directional shadow updates', () => {
  it('sleeps for light-only changes, includes both poses on movement and restores flags', () => {
    const { light, prepare, finish, subject, other, map } = fixture();
    light.intensity = 0.5;
    subject.material.needsUpdate = true;
    prepare();
    expect(light.shadow.autoUpdate).toBe(false);
    finish();
    expect(light.shadow.autoUpdate).toBe(true);
    subject.position.x = 0.5;
    prepare();
    expect(map.scissorTest).toBe(true);
    expect(map.scissor.toArray()).toEqual([94, 222, 196, 68]);
    expect(other.castShadow).toBe(false);
    expect(subject.castShadow).toBe(true);
    finish();
    expect(other.castShadow).toBe(true);
    expect(map.scissorTest).toBe(false);
    expect(map.scissor.toArray()).toEqual([0, 0, 512, 512]);
  });

  it('does a full clear when an untracked caster appears or disappears', () => {
    const { prepare, finish, map, light, scene } = fixture();
    const extra = new DirectionalLight();
    extra.castShadow = true;
    scene.add(extra);
    for (const visible of [true, false]) {
      extra.visible = visible;
      prepare();
      expect(map.scissorTest).toBe(false);
      expect(light.shadow.autoUpdate).toBe(true);
      finish();
    }
    prepare();
    expect(light.shadow.autoUpdate).toBe(false);
    finish();
  });

  it('keeps wind shadows live and repaints once when wind stops', () => {
    const tree = new Mesh(new BoxGeometry(0.125, 0.125, 0.125), new MeshBasicMaterial({ name: 'Site Leaf dark' }));
    const controller = prepareVegetationWind(tree);
    const { prepare, finish, map, light } = fixture(tree);
    for (const wind of [true, true, false]) {
      prepare(wind);
      expect(map.scissorTest).toBe(true);
      expect(map.scissor.z).toBeGreaterThan(215);
      finish();
    }
    prepare();
    expect(light.shadow.autoUpdate).toBe(false);
    finish();
    controller.dispose();
  });

  it('observes batched motion, morph weights and removed casters', () => {
    const batch = new InstancedMesh(new BoxGeometry(0.125, 0.125, 0.125), new MeshBasicMaterial(), 1);
    const { prepare, finish, map, other, light } = fixture(batch);
    batch.setMatrixAt(0, new Matrix4().makeTranslation(0.25, 0, 0));
    batch.instanceMatrix.needsUpdate = true;
    prepare();
    expect(map.scissor.z).toBe(196);
    finish();
    other.morphTargetInfluences = [0];
    prepare();
    finish();
    other.morphTargetInfluences[0] = 1;
    prepare();
    expect(map.scissorTest).toBe(true);
    finish();
    other.visible = false;
    prepare();
    expect(map.scissorTest).toBe(false);
    expect(light.shadow.autoUpdate).toBe(true);
    finish();
  });
});
