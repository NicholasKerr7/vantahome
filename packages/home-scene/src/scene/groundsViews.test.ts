import { DoubleSide, Mesh, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DEVICES, ROOMS } from '../data';
import { viewsForRoom, showsSuiteMarker } from './suiteViews';
import { loadLandscape } from './testing/loadLandscape';
import { prepareLowerLevel } from './lowerLevel';
import { projectHotspotAnchors } from './arrangeHotspots';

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

  it.each([
    { width: 414, height: 698, fov: 79 },
    { width: 349, height: 407, fov: 72 },
    { width: 722, height: 650, fov: 72 },
  ])('frames the glazing and retains the reverse controls at $width × $height', ({ width, height, fov }) => {
    const lenses = viewsForRoom('lower-lounge');
    expect(new Set(lenses.map(lens => lens.id)).size).toBe(lenses.length);
    const camera = new PerspectiveCamera(fov, width / height, 0.1, 500);
    // Test in floor-local space. The house rotation affects both ends of the sightline equally.
    const targets = {
      'lower-lounge': ['lower-lounge-door', 'lower-lounge-light'],
      'lower-kitchen': ['lower-kitchen-window', 'lower-kitchen-door', 'lower-kitchen-stove'],
      'lower-bedroom': ['lower-bedroom-curtains'],
      'lounge-seating': ['lower-lounge-ac'],
      'kitchen-appliances': ['lower-kitchen-fridge', 'lower-kitchen-smoke'],
    };
    for (const [id, expected] of Object.entries(targets)) {
      const lens = lenses.find(item => item.id === id)!;
      const portrait = width < height * 0.88;
      camera.position.fromArray(portrait && lens.portraitEye ? lens.portraitEye : lens.eye);
      camera.lookAt(...(portrait && lens.portraitAim ? lens.portraitAim : lens.aim));
      camera.updateMatrixWorld();
      const anchors = DEVICES.filter(device => device.roomId === lens.room && showsSuiteMarker(lens, device.id))
        .map(device => ({ id: device.id, world: new Vector3(...device.hotspot) }));
      const visible = projectHotspotAnchors(anchors, camera, { width, height }).map(marker => marker.id);
      expect(visible, id).toEqual(expect.arrayContaining(expected));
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
