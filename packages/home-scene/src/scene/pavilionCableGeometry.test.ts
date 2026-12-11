import { describe, expect, it } from 'vitest';
import { Box3, Matrix4, TubeGeometry, Vector3 } from 'three';
import { getDevice } from '../data';
import { PAVILION_EQUIPMENT, presentPavilionDevice } from './pavilionLayout';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, pavilionCircuitPower, pavilionCorePoints, pavilionDevicePosition,
  roundedPavilionCurve, PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, PAVILION_PACKET_COUNT,
  PAVILION_RACEWAY_RADIUS, PAVILION_TRANSFORM,
} from './pavilionCableGeometry';

/** Fixture allocations intentionally include a waiting load and all three exit groups. */
function flow(): PavilionEnergyFlow {
  return {
    sources: [{ id: 'battery', kw: 2, direction: 'from-bus', active: true }, { id: 'grid', kw: 0, direction: 'idle', active: false }],
    rooms: [
      { roomId: 'living', kw: 1, requestedKw: 1, deviceCount: 1, waitingCount: 0 },
      { roomId: 'family', kw: 0.5, requestedKw: 0.5, deviceCount: 1, waitingCount: 0 },
      { roomId: 'utility', kw: 0.25, requestedKw: 2.25, deviceCount: 2, waitingCount: 1 },
      { roomId: 'grounds', kw: 0.125, requestedKw: 0.125, deviceCount: 1, waitingCount: 0 },
    ],
    homeKw: 1.875, requestedKw: 3.875, unservedKw: 2, batteryPercent: 50,
  };
}

describe('pavilion physical cable geometry', () => {
  it('seats source and destination terminals in the distribution enclosure without crossing feeders', () => {
    const routes = createPavilionCableRoutes();
    const bus = new Box3().setFromCenterAndSize(new Vector3(...PAVILION_BUS_POSITION), new Vector3(...PAVILION_BUS_SIZE));
    bus.expandByScalar(0.002);
    for (const route of routes) {
      const source = ['solar', 'battery', 'grid', 'generator'].includes(route.id);
      const curve = roundedPavilionCurve(route.points);
      expect(bus.containsPoint(curve.getPointAt(source ? 1 : 0)), `${route.id} must terminate at the bus`).toBe(true);
      if (source) {
        for (let index = 1; index < route.points.length; index += 1) {
          const changedAxes = route.points[index].filter((value, axis) => Math.abs(value - route.points[index - 1][axis]) > 1e-8);
          expect(changedAxes).toHaveLength(1);
        }
      }
    }
    const sampled = routes.map((route) => roundedPavilionCurve(route.points).getSpacedPoints(140));
    for (let first = 0; first < sampled.length; first += 1) {
      for (let second = first + 1; second < sampled.length; second += 1) {
        let nearest = Infinity;
        for (const point of sampled[first]) {
          for (const other of sampled[second]) nearest = Math.min(nearest, point.distanceTo(other));
        }
        expect(nearest, `${routes[first].id} and ${routes[second].id} raceways must remain separated`).toBeGreaterThan(PAVILION_RACEWAY_RADIUS * 2 + 0.015);
      }
    }
  });

  it('keeps the service riser clear of the inverter and water station and fans out only beyond the sill', () => {
    const inverter = new Box3().setFromCenterAndSize(new Vector3(...PAVILION_EQUIPMENT['utility-energy'].position), new Vector3(0.80, 1.02, 0.32));
    const water = new Box3(new Vector3(-0.11, -0.20, -1.48), new Vector3(0.59, 1.28, -0.82));
    inverter.expandByScalar(PAVILION_RACEWAY_RADIUS);
    water.expandByScalar(PAVILION_RACEWAY_RADIUS);
    for (const route of createPavilionCableRoutes().slice(4)) {
      const startX = route.points[0][0];
      for (const point of roundedPavilionCurve(route.points).getSpacedPoints(180)) {
        expect(inverter.containsPoint(point), `${route.id} must not cut through the inverter`).toBe(false);
        expect(water.containsPoint(point), `${route.id} must not cut through the water station`).toBe(false);
        if (point.z < 1.45) expect(point.x).toBeCloseTo(startX, 6);
      }
    }
  });

  it('keeps controls attached to the revised equipment coordinates and bounds the seven-route presentation budget', () => {
    const transform = new Matrix4().makeRotationY(PAVILION_TRANSFORM.rotation[1]);
    transform.setPosition(...PAVILION_TRANSFORM.position);
    for (const id of ['utility-solar', 'utility-battery', 'utility-generator', 'utility-energy']) {
      const world = new Vector3(...pavilionDevicePosition(id)).applyMatrix4(transform);
      expect(world.distanceTo(new Vector3(...presentPavilionDevice(getDevice(id)!).position))).toBeLessThan(1e-10);
    }
    const routes = createPavilionCableRoutes();
    expect(routes.map(({ id }) => id)).toEqual(['solar', 'battery', 'grid', 'generator', 'ground', 'upper', 'services']);
    expect(routes.length * PAVILION_PACKET_COUNT).toBe(21);
    for (const route of routes) {
      const curve = roundedPavilionCurve(route.points);
      const inset = roundedPavilionCurve(pavilionCorePoints(route.points));
      for (const progress of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
        const point = curve.getPointAt(progress);
        expect(point.toArray().every(Number.isFinite)).toBe(true);
        expect(point.x).toBeGreaterThan(-2.65);
        expect(point.x).toBeLessThan(2.6);
        expect(point.y).toBeGreaterThan(-0.2);
        expect(point.y).toBeLessThan(2.6);
        expect(point.z).toBeGreaterThan(-1.5);
        expect(point.z).toBeLessThan(2.5);
        expect(inset.getTangentAt(progress).length()).toBeCloseTo(1);
      }
      const mesh = new TubeGeometry(inset, 64, 0.016, 6, false);
      expect(mesh.getAttribute('position').count).toBeLessThan(500);
      expect([...mesh.getAttribute('position').array].every(Number.isFinite)).toBe(true);
      mesh.dispose();
    }
  });

  it('rejects damaged and zero-length paths instead of sending invalid transforms to the GPU', () => {
    expect(() => roundedPavilionCurve([[0, 0, 0]])).toThrow();
    expect(() => roundedPavilionCurve([[0, 0, 0], [NaN, 0, 0]])).toThrow();
    expect(() => roundedPavilionCurve([[0, 0, 0], [0, 0, 0]])).toThrow();
  });

  it('keeps curved endpoints attached and prevents rounded corners overshooting short links', () => {
    const points: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 0.01, 0], [2, 0.01, 0]];
    const curve = roundedPavilionCurve(points, 0.2);
    expect(curve.getPointAt(0).toArray()).toEqual(points[0]);
    expect(curve.getPointAt(1).toArray()).toEqual(points.at(-1));
    for (let index = 0; index <= 100; index += 1) {
      const point = curve.getPointAt(index / 100);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(0.01);
    }
  });
});

describe('pavilion visual circuit allocation', () => {
  it('keeps idle paths dark and points storage toward the battery only while charging', () => {
    expect(pavilionCircuitPower(null, 'solar')).toEqual({ kw: 0, direction: 0 });
    expect(pavilionCircuitPower(flow(), 'battery')).toEqual({ kw: 2, direction: -1 });
    expect(pavilionCircuitPower(flow(), 'grid')).toEqual({ kw: 0, direction: 0 });
    const discharge = flow();
    discharge.sources[0].direction = 'to-bus';
    expect(pavilionCircuitPower(discharge, 'battery')).toEqual({ kw: 2, direction: 1 });
  });

  it('routes only supplied room power to floors and services, preserving the model total', () => {
    const state = flow();
    expect(pavilionCircuitPower(state, 'ground')).toEqual({ kw: 1, direction: 1 });
    expect(pavilionCircuitPower(state, 'upper')).toEqual({ kw: 0.5, direction: 1 });
    expect(pavilionCircuitPower(state, 'services')).toEqual({ kw: 0.375, direction: 1 });
    expect(['ground', 'upper', 'services'].reduce((sum, id) => sum + pavilionCircuitPower(state, id as 'ground' | 'upper' | 'services').kw, 0)).toBe(state.homeKw);
  });
});
