import { DoubleSide, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DEVICES, ROOMS } from '../data';
import { viewsForRoom, showsSuiteMarker } from './suiteViews';
import { loadLandscape } from './testing/loadLandscape';
import { prepareLowerLevel } from './lowerLevel';

describe('garden level inspection', () => {
  it('keeps the terrace on Grounds, with six separate indoor rooms on Lower', () => {
    const [entrance, terrace] = viewsForRoom('grounds');
    expect(entrance.id).toBe('gate');
    expect(showsSuiteMarker(entrance, 'entry-gate')).toBe(true);
    expect(terrace.id).toBe('walkout');
    expect(showsSuiteMarker(terrace, 'garden-camera')).toBe(false);
    const rooms = ROOMS.filter(room => room.floor === 'lower');
    expect(rooms).toHaveLength(6);
    for (const room of rooms) {
      const lenses = viewsForRoom(room.id);
      expect(lenses.filter(lens => lens.id === lens.room).map(lens => lens.room)).toEqual(rooms.map(entry => entry.id));
      expect(DEVICES.some(device => device.roomId === room.id && device.kind === 'light')).toBe(true);
    }
  });

  it('keeps phone and tablet lenses clear of walls, sliding doors and furniture', async () => {
    const floor = prepareLowerLevel(await loadLandscape('lower'), false);
    floor.model.position.y = 0;
    floor.model.updateMatrixWorld(true);
    const solids: Mesh[] = [];
    floor.model.traverseVisible(node => {
      if (node instanceof Mesh) {
        node.material.side = DoubleSide;
        solids.push(node);
      }
    });
    expect(solids.length).toBeGreaterThanOrEqual(6);
    for (const lens of viewsForRoom('lower-lounge')) {
      for (const portrait of [true, false]) {
        const eye = new Vector3(...(portrait && lens.portraitEye ? lens.portraitEye : lens.eye));
        const aim = new Vector3(...(portrait && lens.portraitAim ? lens.portraitAim : lens.aim));
        const ray = new Raycaster(eye, aim.sub(eye).normalize());
        const hit = ray.intersectObjects(solids)[0];
        expect(hit?.distance, lens.label).toBeGreaterThan(0.8);
        ray.ray.direction.set(0, -1, 0);
        expect(ray.intersectObjects(solids)[0].point.y, lens.label).toBeCloseTo(0, 1);
      }
    }
    floor.dispose();
  });
});
