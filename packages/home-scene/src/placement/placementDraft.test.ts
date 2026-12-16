import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getRoom } from '../data';
import { buildRuntimeDeviceDefinitions, clearsCurrentHouse, createDefaultDevicePlacement, parseSimulationDevicePlacement, type SimulationDevicePlacement } from '../devicePlacement';
import { houseWorldPoint } from '../housePose';
import { PAVILION_EQUIPMENT, PAVILION_SITE, pavilionWorldPoint } from '../scene/pavilionLayout';
import { clampPlacementDraft, nudgePlacement, pickPlacement } from './placementDraft';
import { parsePlacementMessage, PLACEMENT_CHANNEL } from './placementProtocol';

const pathLight = createDefaultDevicePlacement('grounds-light', 'grounds')!;
const clear = (Math.hypot(0.07, 0.07) + 0.04) / PAVILION_SITE.scale;

describe('placement on the revised site', () => {
  it.each(['living', 'family'])('converts a %s surface hit into the original local coordinates and nudges along site axes', (room) => {
    const draft = createDefaultDevicePlacement('master-bedside-left', room)!;
    const [x, , z] = draft.position;
    const point = new Vector3(...houseWorldPoint([x + 0.18, 0.8, z - 0.25]));
    const picked = pickPlacement(draft, point)!;
    expect(picked.position[0]).toBeCloseTo(x + 0.18);
    expect(picked.position[1]).toBeCloseTo(0.815);
    expect(picked.position[2]).toBeCloseTo(z - 0.25);
    const next = nudgePlacement(picked, 0.15, -0.15, 0.05, Math.PI / 12)!;
    const placed = houseWorldPoint(next.position);
    expect(placed[0]).toBeCloseTo(point.x + 0.15);
    expect(placed[1]).toBeCloseTo(0.865);
    expect(placed[2]).toBeCloseTo(point.z - 0.15);
    expect(next.rotationY).toBeCloseTo(Math.PI / 12);
    expect(parseSimulationDevicePlacement(next)).toEqual(next);
  });

  it('snaps to the touched wall and faces the room after the half turn', () => {
    const room = getRoom('living');
    const draft = createDefaultDevicePlacement('master-ac', room.id)!;
    const point = new Vector3(...houseWorldPoint([room.bounds![0], 2, room.center[1]]));
    const picked = pickPlacement(draft, point)!;
    expect(picked.rotationY).toBeCloseTo(Math.PI / 2);
    expect(houseWorldPoint(picked.position)[0]).toBeLessThan(point.x);
    expect(parseSimulationDevicePlacement(picked)).toEqual(picked);
  });

  it('restores a v1 wall fixture on the corrected Bedroom 2 partition and keeps new taps compatible', () => {
    const room = getRoom('bedroom-2');
    const draft = createDefaultDevicePlacement('living-air', room.id)!;
    const old = { ...draft, position: [9.64, 1.5, -12.921] as [number, number, number], rotationY: -Math.PI };
    const restored = parseSimulationDevicePlacement(old)!;
    const picked = pickPlacement(draft, new Vector3(...houseWorldPoint([9.64, 1.5, room.bounds![3]])))!;
    expect(picked.position[0]).toBeCloseTo(restored.position[0]);
    expect(picked.position[2]).toBeCloseTo(restored.position[2]);
    for (const placement of [restored, picked]) {
      const [fixture] = buildRuntimeDeviceDefinitions([{ id: 'saved', name: 'Sensor', placement }]);
      expect(fixture.position[2]).toBeCloseTo(-11.709);
      expect(fixture.hotspot[2]).toEqual(fixture.position[2]);
      expect(placement.position[2]).toBeCloseTo(-12.921);
    }
    const [besideDoor] = buildRuntimeDeviceDefinitions([{ id: 'saved', name: 'Sensor',
      placement: { ...old, position: [11.46, 1.5, -12.921] } }]);
    expect(besideDoor.position[0] + besideDoor.dimensions[0] / 2).toBeLessThan(10.496);
  });

  it('keeps the grounds in world coordinates for both taps and buttons', () => {
    const picked = pickPlacement(pathLight, new Vector3(-6, 0, -10))!;
    expect(picked.position).toEqual([-6, -0.35, -10]);
    expect(nudgePlacement(picked, 0.15, 0.15, 0, 0)?.position).toEqual([-5.85, -0.35, -9.85]);
  });

  it('reads an earlier light inside the new envelope but refuses to submit it as a new position', () => {
    const placement = { ...pathLight, position: [19, -0.35, -8] as [number, number, number] };
    const message = {
      channel: PLACEMENT_CHANNEL, version: 1, type: 'configure', disabled: false, placement,
      devices: [{ id: 'placed-00000000-0000-4000-8000-000000000001', name: 'Saved path light', placement }],
    };
    expect(parsePlacementMessage(message)).toEqual(message);
    expect(clearsCurrentHouse(placement)).toBe(false);
    const change = { channel: PLACEMENT_CHANNEL, version: 1, type: 'change', placement };
    expect(parsePlacementMessage(change)).toBeNull();
    const next = nudgePlacement(placement, 0.15, 0, 0, 0)!;
    expect(next.position[0]).toBeCloseTo(21.19);
    expect(parsePlacementMessage({ ...change, placement: next })?.type).toBe('change');
    expect(message.placement.position).toEqual([19, -0.35, -8]);
  });

  it.each([
    [19, -8, 21.19, -8], [9, -17, 9, -18.63], [18, -1, 18, -0.21], [2.8, -17.4, 2.67, -17.4],
    [17.35, -0.6, 17.41, -0.21], [2.8, -16.9, 2.67, -17.01],
  ])('finds the closest valid edge or corner at %s, %s for both site versions', (x, z, expectedX, expectedZ) => {
    const next = clampPlacementDraft({ ...pathLight, position: [x, -0.35, z] })!;
    expect(next.position[0]).toBeCloseTo(expectedX);
    expect(next.position[2]).toBeCloseTo(expectedZ);
    expect(clearsCurrentHouse(next)).toBe(true);
    expect(parseSimulationDevicePlacement(next)).toEqual(next);
  });
});

/** Supply a candidate in slab coordinates, then let the editor handle the rotated world pose. */
function at(x: number, z: number, rotationY = 0): SimulationDevicePlacement {
  const [worldX, , worldZ] = pavilionWorldPoint([x, 0, z], PAVILION_SITE);
  return { ...pathLight, position: [worldX, -0.35, worldZ], rotationY };
}

describe('pavilion clearance for deliberate grounds edits', () => {
  it.each([
    [-2.9, -1, -2.95 - clear, -1],
    [6.71, 0, 6.75 + clear, 0],
    [4, -1.64, 4, -1.65 - clear],
    [-1, 2.42, -1, 2.45 + clear],
    [-2.94, 2.34, -2.95 - clear, 2.34],
  ])('keeps the entire rotating fixture clear of the slab at (%s, %s)', (x, z, expectedX, expectedZ) => {
    const next = clampPlacementDraft(at(x, z, Math.PI / 4))!;
    const expected = at(expectedX, expectedZ);
    expect(next.position[0]).toBeCloseTo(expected.position[0], 8);
    expect(next.position[2]).toBeCloseTo(expected.position[2], 8);
    expect(next.position[1]).toBeCloseTo(-0.35, 8);
    expect(next.rotationY).toBeCloseTo(Math.PI / 4, 8);
    expect(parseSimulationDevicePlacement(next)).toEqual(next);
  });

  it('leaves a saved fixture at the new generator location intact until explicitly repositioned', () => {
    const [x, , z] = PAVILION_EQUIPMENT['utility-generator'].position;
    const placement = at(x, z);
    const message = {
      channel: PLACEMENT_CHANNEL, version: 1, type: 'configure', disabled: false, placement,
      devices: [{ id: 'placed-00000000-0000-4000-8000-000000000001', name: 'Existing path light', placement }],
    };
    const saved = JSON.stringify(message);
    expect(parsePlacementMessage(saved)).toEqual(message);
    const adjusted = clampPlacementDraft(at(x + 0.15, z))!;
    expect(adjusted.position).not.toEqual(placement.position);
    expect(parseSimulationDevicePlacement(adjusted)).toEqual(adjusted);
    expect(JSON.stringify(message)).toBe(saved);
  });

  it('leaves the newly exposed lawn beside the standby bay available for fixtures', () => {
    const placement = { ...pathLight, position: pavilionWorldPoint([5, -0.35, 0]) };
    expect(clampPlacementDraft(placement)).toEqual(placement);
  });

  it('keeps valid positions, house snapping and bad-input handling independent of the pavilion', () => {
    const indoor = createDefaultDevicePlacement('master-light', 'living')!;
    for (const placement of [pathLight, indoor, at(5, 2.8)]) expect(clampPlacementDraft(placement)).toEqual(placement);
    const underHouse = clampPlacementDraft({ ...pathLight, position: [8, -0.35, -2] })!;
    expect(underHouse.position[2]).toBeGreaterThan(0.7);
    expect(parseSimulationDevicePlacement(underHouse)).toEqual(underHouse);
    expect(clampPlacementDraft(at(NaN, 0))).toBeNull();
  });
});
