import { Box3, FrontSide, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { gardenFinishes } from './gardenFinishes';
import { disposeHouseDetail } from './houseExterior';
import { prepareLowerLevel } from './lowerLevel';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';

/** Inspect one finish on the shipped walkout so a missing or renamed material fails the test. */
function finish(root: Object3D, name: string) {
  const { material } = landscapeMesh(root, name);
  if (!(material instanceof MeshStandardMaterial)) throw new Error('Expected a single standard finish');
  return material;
}

describe('garden glazing', () => {
  let source: Object3D;
  beforeAll(async () => { source = await loadLandscape('lower'); });

  it('uses one clear surface across the facade and leaves the shared model intact', () => {
    const full = prepareLowerLevel(source, false);
    const name = 'lower-lounge--tall-north-glass';
    const glass = finish(full.model, name);
    expect(glass).not.toBe(finish(source, name));
    expect(glass).toMatchObject({ side: FrontSide, transparent: true, depthWrite: false });
    expect(glass.opacity).toBeLessThan(0.2);
    expect(finish(full.model, 'lower-bedroom--tall-glass')).toBe(glass);
    expect(finish(full.model, 'lower-kitchen--tall-awning-glass')).toBe(glass);
    expect(finish(full.model, 'lower-ensuite--tall-pocket').transparent).toBe(false);
    const release = vi.spyOn(glass, 'dispose');
    full.dispose();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('leaves the glass edge above the wall cut without a solid head rail', () => {
    const plan = prepareLowerLevel(source, true);
    const glass = landscapeMesh(plan.model, 'lower-lounge--cut-glass');
    const frame = landscapeMesh(plan.model, 'lower-lounge--cut-trim');
    expect(new Box3().setFromObject(glass).max.y).toBeCloseTo(0.95);
    // At the top of the section only the slim vertical stiles remain.
    const positions = frame.geometry.getAttribute('position');
    const index = frame.geometry.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const points = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (points.every(vertex => positions.getY(vertex) < 0.7)) continue;
      const span = points.map(vertex => positions.getZ(vertex));
      expect(Math.max(...span) - Math.min(...span)).toBeLessThan(0.07);
    }
    plan.dispose();
  });
});

describe('garden lights', () => {
  it('keeps the cutaway free of ceiling geometry', () => {
    const plan = gardenFinishes(true, '');
    expect(plan.illuminate).toBeUndefined();
    expect(plan.group.getObjectByName('garden-cove-lighting')).toBeUndefined();
    // The suite basin rim, 85 mm above its 960 mm vanity, remains the tallest trim.
    expect(new Box3().setFromObject(plan.group).max.y).toBeCloseTo(1.045);
    disposeHouseDetail(plan.group);
  });

  it('follows the assigned light and clears the wash on loss of access or power', () => {
    const lounge = gardenFinishes(false, 'lower-lounge');
    const cove = lounge.group.getObjectByName('garden-cove-lighting');
    if (!(cove instanceof Mesh)) throw new Error('Missing lounge cove');
    const colors = cove.geometry.getAttribute('color');
    const on = { on: true, level: 100 };
    lounge.illuminate!({ 'lower-bedroom-light': on });
    expect(cove.visible).toBe(false);
    lounge.illuminate!({ 'lower-lounge-light': on });
    expect(cove.visible).toBe(true);
    const bright = colors.getX(0);
    expect(bright).toBeGreaterThan(0);
    lounge.illuminate!({ 'lower-lounge-light': { ...on, level: 50 } });
    expect(colors.getX(0)).toBeCloseTo(bright / 2);
    lounge.illuminate!({ 'lower-lounge-light': { ...on, on: false } });
    expect(cove.visible).toBe(false);
    lounge.illuminate!({ 'lower-lounge-light': on });
    lounge.illuminate!({});
    expect(cove.visible).toBe(false);
    expect(colors.getX(0)).toBe(0);
    disposeHouseDetail(lounge.group);
  });
});
