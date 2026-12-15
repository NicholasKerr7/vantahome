import { describe, expect, it, vi } from 'vitest';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { getRoom } from '../data';
import { PAVILION_EQUIPMENT, PAVILION_ORIGIN, PAVILION_ROTATION, PAVILION_SITE, pavilionWorldPoint } from '../scene/pavilionLayout';
import { disposePlacementModel, isPlacementKeepOut, preparePlacementModel } from './placementModels';

describe('outdoor placement context', () => {
  it('includes the house and grounds, hides only the superseded site, and does not mutate cached models', () => {
    const landscape = new Group(); landscape.name = 'landscape';
    const house = new Group(); house.name = 'house';
    const oldSite = new Group(); oldSite.name = 'floor-site';
    const wall = new Mesh(new BoxGeometry(), new MeshStandardMaterial()); wall.name = 'house-wall';
    house.add(oldSite, wall);
    const model = preparePlacementModel([landscape, house], getRoom('grounds'));
    expect(model.getObjectByName('landscape')).toBeDefined();
    expect(model.getObjectByName('house-wall')).toBeDefined();
    expect(model.getObjectByName('floor-site')?.visible).toBe(false);
    expect(oldSite.visible).toBe(true);
    expect(isPlacementKeepOut(model.getObjectByName('house-wall')!)).toBe(true);
    expect(isPlacementKeepOut(model.getObjectByName('landscape')!)).toBe(false);
    expect(isPlacementKeepOut(wall)).toBe(false);
    expect((model.getObjectByName('house-wall') as Mesh).geometry).toBe(wall.geometry);
    disposePlacementModel(model);
    wall.geometry.dispose(); (wall.material as MeshStandardMaterial).dispose();
  });

  it('uses the closed neutral P06 shell for placement and releases only owned render resources', () => {
    const landscape = new Group();
    landscape.position.set(...PAVILION_ORIGIN);
    landscape.rotation.y = PAVILION_ROTATION;
    const material = new MeshStandardMaterial();
    const retired = new Mesh(new BoxGeometry(), material);
    retired.name = 'superseded-roof';
    retired.position.y = 2;
    const mixed = new BufferGeometry();
    mixed.setAttribute('position', new Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 1, 0,
      12, 0, 0, 13, 0, 0, 12, 1, 0,
    ], 3));
    const path = new Mesh(mixed, material);
    path.name = 'batched-site';
    landscape.add(retired, path);
    const preview = preparePlacementModel([landscape, new Group()], getRoom('grounds'));
    preview.updateMatrixWorld(true);
    const oldRoof = preview.getObjectByName(retired.name)!;
    expect(oldRoof.visible).toBe(false);
    expect(oldRoof.layers.mask).toBe(0);
    expect(retired.visible).toBe(true);
    expect(retired.layers.mask).toBe(1);
    const solar = preview.getObjectByName('pavilion-solar') as Mesh<BufferGeometry, MeshStandardMaterial>;
    const shutter = preview.getObjectByName('pavilion-shutter-surface')!;
    const closed = new Vector3(...pavilionWorldPoint(PAVILION_EQUIPMENT['utility-shutter'].position, PAVILION_SITE));
    expect(shutter.getWorldPosition(new Vector3()).distanceTo(closed)).toBeLessThan(1e-8);
    expect(preview.getObjectByName('pavilion-service-doors')?.visible).toBe(true);
    expect(isPlacementKeepOut(shutter)).toBe(true);
    const origin = new Vector3(...pavilionWorldPoint([4.78, 7, -0.07], PAVILION_SITE));
    const hit = new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(preview)[0];
    expect(hit.object).toBe(solar);
    expect(hit.point.y).toBeCloseTo(2.1618, 4);
    expect(isPlacementKeepOut(hit.object)).toBe(true);
    const modified = (preview.getObjectByName(path.name) as Mesh).geometry;
    expect(modified).not.toBe(mixed);
    const owned = [solar.geometry, solar.material, solar.material.map!, modified].map((item) => vi.spyOn(item, 'dispose'));
    const shared = [mixed, material, retired.geometry].map((item) => vi.spyOn(item, 'dispose'));
    disposePlacementModel(preview);
    owned.forEach((dispose) => expect(dispose).toHaveBeenCalledTimes(1));
    shared.forEach((dispose) => expect(dispose).not.toHaveBeenCalled());
    mixed.dispose();
    retired.geometry.dispose();
    material.dispose();
  });
});
