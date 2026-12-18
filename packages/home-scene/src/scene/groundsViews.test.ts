import { DoubleSide, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { disposeEstateGrounds, fitEstateGrounds } from './estateGrounds';
import { viewsForRoom, showsSuiteMarker } from './suiteViews';
import { loadLandscape } from './testing/loadLandscape';

describe('garden level inspection', () => {
  it('keeps the entrance as the default and separates architectural views from device markers', () => {
    const [entrance, ...walkout] = viewsForRoom('grounds');
    expect(entrance.id).toBe('gate');
    expect(showsSuiteMarker(entrance, 'entry-gate')).toBe(true);
    expect(walkout.map(view => view.id)).toEqual([
      'walkout', 'lower-lounge', 'lower-kitchen', 'lower-bedroom', 'lower-ensuite', 'lower-guest', 'lower-bath',
    ]);
    for (const view of walkout) {
      expect(view.room).toBe('grounds');
      expect(showsSuiteMarker(view, 'entry-gate')).toBe(false);
      expect(showsSuiteMarker(view, 'garden-camera')).toBe(false);
    }
  });

  it('keeps both phone and tablet lenses clear of walls, sliding doors and furniture', async () => {
    const property = await loadLandscape();
    const detail = fitEstateGrounds(property, false, true);
    const solids: Mesh[] = [];
    detail.traverseVisible(node => {
      if (node instanceof Mesh && node.name.startsWith('estate-lower-')) {
        node.material.side = DoubleSide;
        solids.push(node);
      }
    });
    expect(solids.length).toBeGreaterThanOrEqual(6);
    for (const lens of viewsForRoom('grounds').filter(view => view.setting === 'walkout')) {
      for (const portrait of [true, false]) {
        const eye = new Vector3(...(portrait && lens.portraitEye ? lens.portraitEye : lens.eye));
        const aim = new Vector3(...(portrait && lens.portraitAim ? lens.portraitAim : lens.aim));
        const ray = new Raycaster(eye, aim.sub(eye).normalize());
        const hit = ray.intersectObjects(solids)[0];
        expect(hit?.distance, lens.label).toBeGreaterThan(0.8);
        ray.ray.direction.set(0, -1, 0);
        const floor = ray.intersectObjects(solids)[0];
        expect(floor.point.y, lens.label).toBeCloseTo(-3.05, 1);
      }
    }
    disposeEstateGrounds(detail);
  });
});
