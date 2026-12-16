import { Group, Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { DEVICES } from '../data';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { disposeInteriors, lightInteriors } from './interiorRooms';
import { roomFillLights } from './roomLighting';
import { scopeSceneDeviceStates } from './scenePresentationAccess';
import { fitSharedSpaces, sharedPresentation } from './sharedSpaces';
import { showsSuiteMarker, viewsForRoom } from './suiteViews';

const routes = {
  living: ['arrival', 'ascent', 'sculpture', 'foyer', 'gallery'],
  kitchen: ['loggia'],
  family: ['landing', 'hall', 'balcony', 'terrace'],
  master: ['breakfast'],
  gym: ['sundeck'],
};
const layout = { ...EMPTY_SCENE_ACCESS, interiorLayout: true };
const states = {
  'living-light': { on: true, level: 45 },
  'family-light': { on: true, level: 65 },
  'grounds-light': { on: true, level: 85 },
};

describe('Seaview passages and outdoor rooms', () => {
  it('offers each viewpoint in its adjoining room and filters out unrelated devices', () => {
    for (const [room, ids] of Object.entries(routes)) {
      const views = viewsForRoom(room);
      expect(new Set(views.map(v => v.id)).size).toBe(views.length);
      const passages = views.filter(v => v.setting);
      expect(passages.map(v => v.id)).toEqual(ids);
      for (const lens of passages) {
        expect(lens.room).toBe(room);
        const visible = DEVICES.filter(device => showsSuiteMarker(lens, device.id));
        expect(visible.map(d => d.id)).toEqual(lens.markerId ? [lens.markerId] : []);
        expect(visible.every(d => d.roomId === room)).toBe(true);
      }
    }
  });

  it('keeps both indoor kitchen angles before the outdoor loggia', () => {
    const views = viewsForRoom('kitchen');
    expect(views.map(v => v.id)).toEqual(['kitchen', 'dining', 'loggia']);
    expect(views.filter(v => v.setting === 'outdoor').map(v => v.id)).toEqual(['loggia']);
  });

  it('keeps shared geometry out of room-only and exterior-only grants', () => {
    for (const room of Object.keys(routes)) {
      const assigned = { ...EMPTY_SCENE_ACCESS, roomIds: [room], propertyOverview: true };
      for (const view of ['exterior', 'immersive', 'ground', 'upper'] as const) {
        expect(sharedPresentation(view, room, assigned)).toBeNull();
        expect(sharedPresentation(view, room, layout)).toBe(sharedPresentation(view, room, FULL_SCENE_ACCESS));
        expect(sharedPresentation(view, room, layout)).not.toBeNull();
      }
    }
  });

  it('reuses one of six fills and extinguishes it without access to its own circuit', () => {
    for (const room of Object.keys(routes)) {
      for (const lens of viewsForRoom(room).filter(v => v.setting)) {
        const light = lens.setting === 'outdoor' ? 'grounds-light' : lens.id === 'hall' ? 'family-light' : 'living-light';
        for (const allowed of [true, false]) {
          const deviceIds = Object.keys(states).filter(id => allowed || id !== light);
          const deviceStates = scopeSceneDeviceStates(states, { ...layout, roomIds: FULL_SCENE_ACCESS.roomIds, deviceIds });
          const fills = roomFillLights({ deviceStates, view: 'immersive', floor: 'ground', night: true }, false, lens);
          expect(fills).toHaveLength(6);
          const fill = fills.find(f => f.id === 'passage-accent');
          expect(fill?.intensity).toBeCloseTo(allowed ? 5.5 * states[light].level / 100 : 0);
        }
      }
    }
  });

  it('clears illumination on the same fitted model when a layout loses device grants', () => {
    const model = new Group();
    fitSharedSpaces(model, 'upstairs');
    const lamps = ['grand-stair', 'ground-hall', 'upper-hall', 'terrace'].map(id => {
      const lamp = model.getObjectByName(id + '-lamp');
      if (!(lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial)) throw Error('Missing fixture ' + id);
      return lamp.material;
    });
    lightInteriors(model, FULL_SCENE_ACCESS, states);
    expect(lamps.map(m => m.emissiveIntensity)).toEqual([45, 45, 65, 85].map(value => value * 0.036));
    lightInteriors(model, layout, states);
    expect(lamps.every(m => m.emissiveIntensity === 0)).toBe(true);
    disposeInteriors(model);
  });
});
