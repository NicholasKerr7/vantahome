import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AUTHORED_DEVICES, getRoom, type DeviceDefinition } from '../data';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { createSashParts, sashMatrix } from './bedroomSashGeometry';
import { bedroomWindowScope, disposeBedroomWindows, isBedroomWindow, prepareBedroomWindows, visibleBedroomWindows } from './bedroomWindows';
import { addHouseWindows } from './houseWindows';
import { loadHouse } from './interiorTestHelpers';
import { disposeExteriorOverview, prepareExteriorOverview } from './roomPrivacy';
import { viewsForRoom, showsSuiteMarker } from './suiteViews';
import { UPPER_ELEVATION } from './types';

const windows = AUTHORED_DEVICES.filter(isBedroomWindow);

/** Probe each half away from its centre bar, where the moving pane should clear the opening. */
function glassRay(device: DeviceDefinition, side: number) {
  const [x, sill, z] = device.position;
  const elevation = getRoom(device.roomId).floor === 'upper' ? UPPER_ELEVATION : 0;
  const basis = new Matrix4().makeRotationY(device.rotation[1]);
  const start = new Vector3(side * device.dimensions[0] / 4, 0.27, -0.25).applyMatrix4(basis);
  start.add(new Vector3(x, sill + elevation, z));
  return new Raycaster(start, new Vector3(0, 0, 1).applyMatrix4(basis), 0, 0.6);
}

/** Require a real exported batch in each floor, never a generated substitute. */
function batch(model: Object3D, floor: string) {
  const mesh = model.getObjectByName(floor + '--glass');
  if (!(mesh instanceof Mesh)) throw new Error('Missing glazing for ' + floor);
  return mesh;
}

describe('bedroom awning windows', () => {
  it('frames every sash with the matching curtain track and only the relevant controls', () => {
    for (const pane of windows) {
      const view = viewsForRoom(pane.roomId).find(lens => lens.windowId === pane.id);
      expect(view?.room).toBe(pane.roomId);
      expect(view?.aim[0]).toBe(pane.position[0]);
      expect(view?.aim[2]).toBe(pane.position[2]);
      const markers = AUTHORED_DEVICES.filter(device => showsSuiteMarker(view, device.id)).map(device => device.id);
      const controls = [pane.id, pane.roomId + '-curtains'];
      if (pane.id === 'master-window') controls.push('master-blinds');
      expect(markers.sort()).toEqual(controls.sort());
    }
  });

  it('replaces all original panes and their reflections without touching the cache or fixed mullions', async () => {
    const source = await loadHouse('exterior');
    const model = source.clone(true);
    const original = batch(source, 'ground').geometry;
    const disposeOriginal = vi.spyOn(original, 'dispose');
    prepareBedroomWindows(model, bedroomWindowScope(FULL_SCENE_ACCESS));
    const trim = new Group();
    addHouseWindows(model, trim);
    model.updateMatrixWorld(true);
    source.updateMatrixWorld(true);
    const clone = batch(model, 'ground').geometry;
    const disposeClone = vi.spyOn(clone, 'dispose');
    expect(clone).not.toBe(original);
    expect(windows).toHaveLength(10);
    expect(new Set(windows.map(w => w.roomId)).size).toBe(6);
    for (const device of windows) {
      const floor = getRoom(device.roomId).floor;
      const parts = createSashParts([device], true).filter(part => part.finish === 'pane');
      expect(parts).toHaveLength(2);
      const leaf = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
      leaf.matrixAutoUpdate = false;
      for (const [i, side] of [-1, 1].entries()) {
        const ray = glassRay(device, side);
        expect(ray.intersectObject(batch(source, floor)).length, device.id).toBeGreaterThan(0);
        expect(ray.intersectObjects([batch(model, floor), trim]), device.id).toEqual([]);
        for (const percent of [0, 100, 0]) {
          sashMatrix(parts[i], percent, leaf.matrixWorld);
          expect(ray.intersectObject(leaf).length > 0, device.id).toBe(percent === 0);
        }
      }
      leaf.geometry.dispose();
      leaf.material.dispose();
    }
    disposeBedroomWindows(model);
    expect(disposeClone).toHaveBeenCalledOnce();
    expect(disposeOriginal).not.toHaveBeenCalled();
  });

  it('retains static panes on withheld openings and all opaque overview glass', async () => {
    const source = await loadHouse('exterior');
    const assigned = { ...EMPTY_SCENE_ACCESS, roomIds: ['master'], deviceIds: ['master-window'] };
    const layout = { ...assigned, interiorLayout: true };
    expect(bedroomWindowScope(assigned)).toBe('');
    expect(bedroomWindowScope(layout)).toBe('master-window');
    const model = source.clone(true);
    const overview = prepareExteriorOverview(source);
    prepareBedroomWindows(overview, bedroomWindowScope(FULL_SCENE_ACCESS));
    prepareBedroomWindows(model, bedroomWindowScope(layout));
    expect(batch(overview, 'upper').geometry).toBe(batch(source, 'upper').geometry);
    expect(batch(model, 'ground').geometry).toBe(batch(source, 'ground').geometry);
    const trim = new Group();
    addHouseWindows(model, trim);
    model.updateMatrixWorld(true);
    for (const device of windows.filter(w => w.roomId === 'master')) {
      const ray = glassRay(device, 1);
      const retained = device.id !== 'master-window';
      expect(ray.intersectObject(batch(model, 'upper')).length > 0).toBe(retained);
      expect(ray.intersectObject(trim).length > 0).toBe(retained);
    }
    disposeBedroomWindows(model);
    disposeExteriorOverview(overview);
  });

  it('filters each floor and isolated room, with scaled plan leaves swinging outward from the cut wall', () => {
    for (const device of windows) {
      const { roomId, id } = device;
      const floor = getRoom(roomId).floor;
      const scoped = { ...EMPTY_SCENE_ACCESS, roomIds: [roomId], deviceIds: [id], propertyOverview: true };
      expect(visibleBedroomWindows(scoped, floor, floor, roomId)).toEqual([device]);
      expect(visibleBedroomWindows(scoped, floor, floor, 'living')).toEqual([]);
      expect(visibleBedroomWindows(scoped, 'exterior', floor, roomId)).toEqual([]);
      expect(visibleBedroomWindows(FULL_SCENE_ACCESS, floor, floor, roomId)).toContain(device);
      const normal = new Vector3(0, 0, -1).applyMatrix4(new Matrix4().makeRotationY(device.rotation[1]));
      for (const complete of [false, true]) {
        const panes = createSashParts([device], complete).filter(part => part.finish === 'pane');
        for (const part of panes) {
          const base = new Vector3().applyMatrix4(sashMatrix(part, 0));
          if (!complete) expect(base.y).toBeCloseTo(0.97, 3);
          let previous = 0;
          for (const level of [5, 25, 50, 75, 100]) {
            const offset = new Vector3().applyMatrix4(sashMatrix(part, level)).sub(base).dot(normal);
            expect(offset, id).toBeGreaterThan(previous);
            previous = offset;
          }
        }
      }
    }
  });
});
