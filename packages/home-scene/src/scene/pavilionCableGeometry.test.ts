import { describe, expect, it } from 'vitest';
import { Matrix4, TubeGeometry, Vector3 } from 'three';
import { getDevice } from '../data';
import { presentPavilionDevice } from './pavilionLayout';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, pavilionCircuitPower, pavilionCorePoints, pavilionDevicePosition,
  roundedPavilionCurve, PAVILION_PACKET_COUNT, PAVILION_TRANSFORM,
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
