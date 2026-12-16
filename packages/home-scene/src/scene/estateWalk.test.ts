import { Group, InstancedMesh, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { addEstateWalk } from './estateWalk';
import { disposeHouseDetail } from './houseExterior';
import { createHouseTrim, illuminateTrim } from './houseTrim';

/** Use submitted surfaces rather than the curve definition to check the actual rendered walk. */
function entrance() {
  const detail = new Group();
  const trim = createHouseTrim();
  addEstateWalk(trim, detail);
  trim.build(detail);
  detail.updateMatrixWorld(true);
  const walk = detail.getObjectByName('estate-pedestrian-walk');
  if (!(walk instanceof Mesh)) throw new Error('Missing pedestrian walk');
  return { detail, walk };
}

/** A gap or inverted top face gives no hit from above. */
function surface(walk: Mesh, x: number, z: number) {
  return new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(walk)[0]?.point.y;
}

describe('Seaview pedestrian arrival', () => {
  it('bridges the apron and kerb through the full gate width and ends at the floating step', () => {
    const { walk, detail } = entrance();
    const gate = site.runtime.pedestrianGate;
    for (const x of [gate.centerX - 0.61, gate.centerX, gate.centerX + 0.61]) {
      expect(surface(walk, x, -23.49)).toBeGreaterThan(site.apron.elevation);
      for (const z of [-22.745, -22.37, -21.8, -21.48]) {
        expect(surface(walk, x, z)).toBeCloseTo(gate.thresholdY, 4);
      }
    }
    expect(gate.thresholdY).toBeGreaterThan(-0.23); // Measured top of the baked kerb.
    expect(gate.thresholdY).toBeLessThan(gate.pivot[1]);
    for (const z of [-9.83, -9.23, -8.63]) {
      expect(surface(walk, 1.837, z)).toBeGreaterThan(site.driveway.elevation);
      expect(surface(walk, 1.85, z)).toBeUndefined();
    }
    disposeHouseDetail(detail);
  });

  it('keeps the boundary, lamp pedestal and full inlaid V clear in one bounded paving batch', () => {
    const { walk, detail } = entrance();
    const positions = walk.geometry.getAttribute('position');
    const [[x0, north0], , , [x1, north1]] = site.parcel.vertices;
    let wall = Infinity, pole = Infinity, motif = Infinity;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i);
      if (z >= -north0) {
        const line = x0 + (z + north0) * (x1 - x0) / (north0 - north1);
        wall = Math.min(wall, x - line);
      }
      pole = Math.min(pole, Math.hypot(x + 12.96, z + 21.8));
      motif = Math.min(motif, Math.hypot(x + 2.4, z + 8.1));
    }
    expect(wall).toBeGreaterThan(0.36);
    expect(pole).toBeGreaterThan(0.30);
    expect(motif).toBeGreaterThan(1.32);
    expect(walk.geometry.index.count / 3).toBeLessThan(2600);
    expect(detail.children.filter(child => child.name === walk.name)).toHaveLength(1);
    disposeHouseDetail(detail);
  });

  it('uses the arrival light state for its guides and stops glowing when access is removed', () => {
    const { detail } = entrance();
    const lamps = detail.getObjectByName('house-trim-lamp');
    const wash = detail.getObjectByName('house-arrival-wash')!;
    if (!(lamps instanceof InstancedMesh && lamps.material instanceof MeshStandardMaterial)) throw new Error('No guide lights');
    expect(lamps.count).toBeGreaterThan(3);
    expect(lamps.count).toBeLessThan(12);
    illuminateTrim(detail, { on: true, brightness: 40, colorTemperature: 3100, colorHex: '#eacc89' });
    expect(lamps.material.emissiveIntensity).toBeCloseTo(1.8);
    expect(wash.visible).toBe(true);
    illuminateTrim(detail);
    expect(lamps.material.emissiveIntensity).toBe(0);
    expect(wash.visible).toBe(false);
    disposeHouseDetail(detail);
  });
});
