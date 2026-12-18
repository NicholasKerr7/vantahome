import { describe, expect, it } from 'vitest';
import { Box3, Matrix4, Vector3 } from 'three';
import { getDevice } from '../data';
import { PAVILION_EQUIPMENT, PAVILION_SW1, presentPavilionDevice } from './pavilionLayout';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';
import {
  createPavilionCableRoutes, PavilionCableSweep, pavilionCircuitPower, pavilionCorePoints, pavilionPacketCount,
  roundedPavilionCurve, PAVILION_FLOOR_Y, PAVILION_OUTPUT_CHANNELS, PAVILION_PACKET_COUNT,
  PAVILION_RACEWAY_RADIUS, PAVILION_TRANSFORM,
} from './pavilionCableGeometry';

/** Fixture allocations intentionally include a waiting load and all four exit groups. */
function flow(): PavilionEnergyFlow {
  return {
    sources: [{ id: 'battery', kw: 2, direction: 'from-bus', active: true }, { id: 'grid', kw: 0, direction: 'idle', active: false }],
    rooms: [
      { roomId: 'lower-kitchen', kw: 0.125, requestedKw: 0.125, deviceCount: 1, waitingCount: 0 },
      { roomId: 'living', kw: 1, requestedKw: 1, deviceCount: 1, waitingCount: 0 },
      { roomId: 'family', kw: 0.5, requestedKw: 0.5, deviceCount: 1, waitingCount: 0 },
      { roomId: 'utility', kw: 0.25, requestedKw: 2.25, deviceCount: 2, waitingCount: 1 },
      { roomId: 'grounds', kw: 0.125, requestedKw: 0.125, deviceCount: 1, waitingCount: 0 },
    ],
    homeKw: 2, requestedKw: 4, unservedKw: 2, batteryPercent: 50,
  };
}

describe('pavilion physical cable geometry', () => {
  it('seats solar and storage at the inverter and both firm inputs at the AC board', () => {
    const inverter = new Box3().setFromCenterAndSize(new Vector3(...PAVILION_EQUIPMENT['utility-energy'].position), new Vector3(0.80, 1.02, 0.32));
    const board = new Box3().setFromCenterAndSize(new Vector3(...PAVILION_SW1), new Vector3(0.72, 1.36, 0.32));
    const bank = new Box3().setFromCenterAndSize(new Vector3(...PAVILION_EQUIPMENT['utility-battery'].position), new Vector3(0.86, 2, 0.29));
    for (const route of createPavilionCableRoutes()) {
      const curve = roundedPavilionCurve(route.points);
      const first = curve.getPointAt(0);
      const last = curve.getPointAt(1);
      if (route.id === 'battery') expect(bank.distanceToPoint(first)).toBeCloseTo(0);
      if (route.id === 'solar' || route.id === 'grid') expect(first.y).toBeCloseTo(2.34);
      if (route.id === 'inverter') expect(inverter.distanceToPoint(first)).toBeCloseTo(0);
      if (route.id === 'solar' || route.id === 'battery') {
        expect(inverter.distanceToPoint(last)).toBeCloseTo(0);
      } else if (['generator', 'grid', 'inverter'].includes(route.id)) {
        expect(board.distanceToPoint(last)).toBeCloseTo(0);
      } else {
        expect(board.distanceToPoint(first)).toBeCloseTo(0);
        expect(last.y).toBe(PAVILION_FLOOR_Y);
        expect(last.z).toBeCloseTo(2.36);
      }
    }
  });

  it('keeps bends and channels separated across all sources, loads and the AC link', () => {
    const routes = createPavilionCableRoutes();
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

  it('takes the standby connection around the wet bay and fans out the outputs only beyond the sill', () => {
    const routes = createPavilionCableRoutes();
    const generator = routes.find(({ id }) => id === 'generator')!;
    const [x, , z] = PAVILION_EQUIPMENT['utility-generator'].position;
    expect(generator.points[0][0]).toBeCloseTo(x);
    expect(generator.points[0][2]).toBeCloseTo(z + 0.64);
    expect(generator.points[0][1]).toBeCloseTo(-0.155);
    const wetBay = new Box3(new Vector3(0.79, -0.21, -1.65), new Vector3(2.95, 2.34, 1.57));
    wetBay.expandByScalar(PAVILION_RACEWAY_RADIUS);
    for (const route of routes) {
      for (const point of roundedPavilionCurve(route.points).getSpacedPoints(180)) {
        expect(wetBay.containsPoint(point), route.id).toBe(false);
        if (route.id === 'generator' && point.x > 0.75 && point.x < 3.15) {
          expect(point.y).toBeCloseTo(PAVILION_FLOOR_Y);
          expect(point.z).toBeGreaterThan(1.72);
        }
        if (PAVILION_OUTPUT_CHANNELS.some(({ id }) => id === route.id) && point.z < 1.45) {
          expect(point.x).toBeCloseTo(route.points[0][0], 6);
        }
      }
    }
  });

  it('keeps the nine mapped routes inside the new footprint with fewer than 21 visible markers', () => {
    const transform = new Matrix4().makeRotationY(PAVILION_TRANSFORM.rotation[1]);
    transform.setPosition(...PAVILION_TRANSFORM.position);
    for (const id of ['utility-solar', 'utility-battery', 'utility-generator', 'utility-energy'] as const) {
      const world = new Vector3(...PAVILION_EQUIPMENT[id].position).applyMatrix4(transform);
      expect(world.distanceTo(new Vector3(...presentPavilionDevice(getDevice(id)!).position))).toBeLessThan(1e-10);
    }
    const routes = createPavilionCableRoutes();
    expect(routes.map(({ id }) => id)).toEqual(['solar', 'battery', 'grid', 'generator', 'inverter', 'lower', 'ground', 'upper', 'services']);
    let markerCount = 0;
    for (const route of routes) {
      const curve = roundedPavilionCurve(route.points);
      const inset = roundedPavilionCurve(pavilionCorePoints(route.points));
      const markers = pavilionPacketCount(inset.getLength());
      expect(markers).toBeGreaterThanOrEqual(1);
      expect(markers).toBeLessThanOrEqual(PAVILION_PACKET_COUNT);
      markerCount += markers;
      for (const progress of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
        const point = curve.getPointAt(progress);
        expect(point.toArray().every(Number.isFinite)).toBe(true);
        expect(point.x).toBeGreaterThan(-2.65);
        expect(point.x).toBeLessThan(6.75);
        expect(point.y).toBeGreaterThanOrEqual(PAVILION_FLOOR_Y - 1e-8);
        expect(point.y).toBeLessThan(2.6);
        expect(point.z).toBeGreaterThan(-1.5);
        expect(point.z).toBeLessThan(2.45);
        expect(inset.getTangentAt(progress).length()).toBeCloseTo(1);
      }
      const sweep = new PavilionCableSweep(inset);
      const mesh = sweep.tube(0.021, 8);
      expect(mesh.getAttribute('position').count).toBeLessThan(550);
      const uv = mesh.getAttribute('uv');
      expect(sweep.distances[0]).toBe(0);
      expect(sweep.distances.at(-1)).toBeCloseTo(1);
      for (const [index, distance] of sweep.distances.entries()) {
        expect(uv.getX(index * 9)).toBeCloseTo(distance);
        expect(sweep.getPointAt(index / (sweep.distances.length - 1)).distanceTo(inset.getPoint(distance))).toBeLessThan(1e-6);
        if (index > 0) expect(distance).toBeGreaterThan(sweep.distances[index - 1]);
      }
      expect([...mesh.getAttribute('position').array].every(Number.isFinite)).toBe(true);
      mesh.dispose();
    }
    expect(markerCount).toBeLessThan(21);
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

  it('shows only net DC to AC transfer and reverses the link for firm-source charging', () => {
    const state = flow();
    state.sources.push({ id: 'solar', kw: 2, direction: 'to-bus', active: true });
    expect(pavilionCircuitPower(state, 'inverter')).toEqual({ kw: 0, direction: 0 });
    state.sources[2].kw = 3.5;
    expect(pavilionCircuitPower(state, 'inverter')).toEqual({ kw: 1.5, direction: 1 });
    state.sources[2].kw = 0.5;
    state.sources.push({ id: 'generator', kw: 1.5, direction: 'to-bus', active: true });
    expect(pavilionCircuitPower(state, 'inverter')).toEqual({ kw: 1.5, direction: -1 });
    state.sources[0].direction = 'to-bus';
    expect(pavilionCircuitPower(state, 'inverter')).toEqual({ kw: 2.5, direction: 1 });
  });

  it('keeps paused, invalid, inactive and zero-output sources dark', () => {
    for (const route of createPavilionCableRoutes()) {
      expect(pavilionCircuitPower(null, route.id)).toEqual({ kw: 0, direction: 0 });
    }
    const state = flow();
    for (const override of [{ active: false }, { kw: 0 }, { kw: NaN }, { direction: 'idle' as const }]) {
      state.sources[0] = { ...flow().sources[0], ...override };
      expect(pavilionCircuitPower(state, 'battery')).toEqual({ kw: 0, direction: 0 });
      expect(pavilionCircuitPower(state, 'inverter')).toEqual({ kw: 0, direction: 0 });
    }
  });

  it('routes only supplied room power to floors and services, preserving the model total', () => {
    const state = flow();
    expect(pavilionCircuitPower(state, 'lower')).toEqual({ kw: 0.125, direction: 1 });
    expect(pavilionCircuitPower(state, 'ground')).toEqual({ kw: 1, direction: 1 });
    expect(pavilionCircuitPower(state, 'upper')).toEqual({ kw: 0.5, direction: 1 });
    expect(pavilionCircuitPower(state, 'services')).toEqual({ kw: 0.375, direction: 1 });
    expect(PAVILION_OUTPUT_CHANNELS.reduce((sum, { id }) => sum + pavilionCircuitPower(state, id).kw, 0)).toBe(state.homeKw);
  });
});
