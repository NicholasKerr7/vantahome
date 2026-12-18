import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { getRoom } from '../data';
import { HOUSE_POSE } from '../housePose';
import { EMPTY_SCENE_ACCESS } from '../sceneAccess';
import { createGardenFilm } from './gardenPrivacy';
import { hasGardenFacadeChanges } from './lowerLevel';
import { scopeSceneDeviceStates } from './scenePresentationAccess';
import { landscapeTargets } from './landscapeRendering';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';

const clear = { on: true, level: 100 };
const frosted = { on: false, level: 100 };
const lounge = 'lower-lounge-glass';
const bedroom = 'lower-bedroom-glass';

describe('Garden PDLC film', () => {
  it('restores each bank before painting, damps reversals and snaps in reduced motion', () => {
    const film = createGardenFilm();
    expect(film.frost.toArray()).toEqual([1, 1]);
    film.update({ [lounge]: clear, [bedroom]: frosted }, 0, false);
    expect(film.frost.toArray()).toEqual([1, 0]);
    film.update({ [lounge]: frosted, [bedroom]: frosted }, 0.02, false);
    const partial = film.frost.y;
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(1);
    film.update({ [lounge]: clear, [bedroom]: frosted }, 0.02, false);
    expect(film.frost.y).toBeLessThan(partial);
    expect(film.frost.x).toBe(1);
    film.update({ [lounge]: frosted, [bedroom]: clear }, 0, true);
    expect(film.frost.toArray()).toEqual([0, 1]);
    for (let frame = 0; frame < 30; frame++) film.update({ [lounge]: frosted, [bedroom]: frosted }, 1 / 60, false);
    expect(film.frost.toArray()).toEqual([1, 1]);
  });

  it('keeps permissions local to each viewer and frosts missing or hidden readings', () => {
    const owner = createGardenFilm();
    const guest = createGardenFilm();
    const states = { [lounge]: clear, [bedroom]: clear };
    owner.update(states, 0, false);
    guest.update(scopeSceneDeviceStates(states, { ...EMPTY_SCENE_ACCESS, roomIds: ['lower-lounge'], deviceIds: [lounge] }), 0, false);
    expect(guest.frost.toArray()).toEqual([1, 0]);
    guest.update({}, 0, false);
    expect(guest.frost.toArray()).toEqual([1, 1]);
    expect(owner.frost.toArray()).toEqual([0, 0]);
    expect(hasGardenFacadeChanges(states)).toBe(false);
    expect(landscapeTargets(states)).not.toBe(landscapeTargets({ ...states, [bedroom]: frosted }));
  });

  it('maps all four lounge panes and one picture window to the same room bands in each Blender export', async () => {
    const floor = await loadLandscape('lower');
    const site = await loadLandscape();
    const baked = landscapeMesh(site, 'estate-lower-glass').geometry.getAttribute('position');
    for (const [room, panels] of [['lower-bedroom', 1], ['lower-lounge', 4]] as const) {
      const [, , start, end] = getRoom(room).bounds!;
      // Compare unique depth coordinates so an export with welded vertices still works.
      const estate = new Set<number>();
      for (let i = 0; i < baked.count; i++) {
        const z = HOUSE_POSE.position[2] - baked.getZ(i);
        if (start <= z && z <= end) estate.add(Math.round(z * 1000));
      }
      expect(estate.size).toBe(panels * 2);
      for (const cut of ['tall', 'cut']) {
        const local = new Set<number>();
        for (const mesh of floor.children) {
          if (!(mesh instanceof Mesh) || !mesh.name.includes('--' + cut + '-') || !mesh.name.endsWith('glass')) continue;
          const point = mesh.geometry.getAttribute('position');
          for (let i = 0; i < point.count; i++) {
            const z = point.getZ(i);
            expect(start <= z && z <= end, mesh.name).toBe(mesh.name.startsWith(room + '--'));
            if (start <= z && z <= end) local.add(Math.round(z * 1000));
          }
        }
        expect(local).toEqual(estate);
      }
    }
  });
});
