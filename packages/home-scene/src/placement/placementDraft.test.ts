import { describe, expect, it } from 'vitest';
import { createDefaultDevicePlacement, parseSimulationDevicePlacement, type SimulationDevicePlacement } from '../devicePlacement';
import { PAVILION_EQUIPMENT, pavilionWorldPoint } from '../scene/pavilionLayout';
import { clampPlacementDraft } from './placementDraft';
import { parsePlacementMessage, PLACEMENT_CHANNEL } from './placementProtocol';

const pathLight = createDefaultDevicePlacement('grounds-light', 'grounds')!;
const clear = Math.hypot(0.07, 0.07) + 0.04;

/** Supply a candidate in slab coordinates, then let the editor handle the rotated world pose. */
function at(x: number, z: number, rotationY = 0): SimulationDevicePlacement {
  return { ...pathLight, position: pavilionWorldPoint([x, -0.35, z]), rotationY };
}

describe('pavilion clearance for deliberate grounds edits', () => {
  it.each([
    [-2.9, -1, -2.95 - clear, -1],
    [6.71, 0, 6.75 + clear, 0],
    [4, -1.64, 4, -1.65 - clear],
    [-1, 2.42, -1, 2.45 + clear],
    // At this corner the shortest move would place a light inside the site boundary wall.
    [-2.94, 2.34, -2.94, 2.45 + clear],
  ])('keeps the entire rotating fixture clear of the slab at (%s, %s)', (x, z, expectedX, expectedZ) => {
    const next = clampPlacementDraft(at(x, z, Math.PI / 4))!;
    const expected = at(expectedX, expectedZ);
    expect(next.position[0]).toBeCloseTo(expected.position[0], 8);
    expect(next.position[2]).toBeCloseTo(expected.position[2], 8);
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

  it('keeps valid positions, house snapping and bad-input handling independent of the pavilion', () => {
    const indoor = createDefaultDevicePlacement('master-light', 'living')!;
    for (const placement of [pathLight, indoor, at(5, 2.8)]) expect(clampPlacementDraft(placement)).toEqual(placement);
    const underHouse = clampPlacementDraft({ ...pathLight, position: [8, -0.35, -2] })!;
    expect(underHouse.position[2]).toBeGreaterThan(0.7);
    expect(parseSimulationDevicePlacement(underHouse)).toEqual(underHouse);
    expect(clampPlacementDraft(at(NaN, 0))).toBeNull();
  });
});
