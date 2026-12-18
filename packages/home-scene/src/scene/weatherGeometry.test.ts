import { describe, expect, it } from 'vitest';
import {
  createWeatherAnchors, irrigationJetPoint, irrigationLandingOffset, isInsideWeatherParcel, weatherLandingHeight,
  weatherMagnitude, weatherParticleCount, weatherPrecipitation, windTravelDirection, weatherWindLandingHeight,
  RAIN_CEILING, RAIN_FLOOR, rainWindSlope, type SceneWeather,
} from './weatherGeometry';
import { parcelGrade } from './parcelGrade';
import { geographicBearingDirection } from '../environment/propertyGeography';

const dryWeather: SceneWeather = {
  rainMm: 0, snowfallCm: 0, cloudCover: 0, windSpeedKmh: 0,
  windDirectionDeg: 0, weatherCode: 0, intervalSeconds: 900,
};

describe('weather placement and motion', () => {
  it('keeps every rain anchor inside the irregular property and produces stable samples', () => {
    const anchors = createWeatherAnchors(460);
    expect(anchors).toHaveLength(460);
    expect(anchors.every(([x, z]) => isInsideWeatherParcel(x, z))).toBe(true);
    expect(createWeatherAnchors(460)).toEqual(anchors);
    expect(isInsideWeatherParcel(34, 10)).toBe(false);
    expect(isInsideWeatherParcel(-13, 10)).toBe(false);
  });

  it('stops rain above the house and energy pavilion but lets it reach the open lawn', () => {
    expect(weatherLandingHeight(8, -8)).toBeGreaterThan(7.9);
    expect(weatherLandingHeight(20, -3)).toBeGreaterThan(7.9);
    expect(weatherLandingHeight(0, -12)).toBeCloseTo(-0.325);
    // Compact roof at 2.1618 m plus the same 4 cm rain clearance.
    expect(weatherLandingHeight(1.1, 8.4)).toBeCloseTo(2.2018, 4);
    expect(weatherLandingHeight(-1.7, 4.5)).toBeCloseTo(-0.325);
    expect(weatherLandingHeight(25, -18)).toBeCloseTo(-3.37875);
    expect(weatherLandingHeight(16, -19.6)).toBeCloseTo(-0.198);
    expect(weatherLandingHeight(10.97, -20.72)).toBeCloseTo(-0.6702);
    expect(weatherLandingHeight(34.71, -5.31)).toBeCloseTo(RAIN_FLOOR);
    expect(weatherWindLandingHeight(30, -16, 55, 100)).toBeCloseTo(parcelGrade(30) + 0.025);
  });

  it('moves precipitation away from all four official compass source directions', () => {
    for (const bearing of [0, 90, 180, 270]) {
      const source = geographicBearingDirection(bearing);
      const travel = windTravelDirection(bearing);
      expect(travel[0] * source[0] + travel[1] * source[1]).toBeCloseTo(-1);
    }
    expect(windTravelDirection(Number.NaN)).toEqual(windTravelDirection(0));
  });

  it('keeps complete wind-driven paths above roofs across every bearing and maximum wind', () => {
    const anchors = createWeatherAnchors(460);
    let minimumClearance = Infinity;
    let minimumLanding = Infinity;
    for (const snow of [false, true]) {
      for (let bearing = 0; bearing < 360; bearing += 15) {
        const [dx, dz] = windTravelDirection(bearing);
        for (const [x, z] of anchors) {
          const landing = weatherWindLandingHeight(x, z, 500, bearing, snow);
          minimumLanding = Math.min(minimumLanding, landing);
          for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
            const altitude = (RAIN_CEILING - landing + 0.25) * fraction;
            const px = x - dx * rainWindSlope(500) * altitude;
            const pz = z - dz * rainWindSlope(500) * altitude;
            minimumClearance = Math.min(minimumClearance, landing + altitude - weatherLandingHeight(px, pz));
          }
        }
      }
    }
    expect(minimumClearance).toBeGreaterThanOrEqual(0);
    expect(minimumLanding).toBeGreaterThanOrEqual(RAIN_FLOOR);
    expect(rainWindSlope(Infinity)).toBe(0);
    expect(rainWindSlope(-5)).toBe(0);
    expect(rainWindSlope(500)).toBeCloseTo(55 / 650);
  });

  it('bounds mobile cost and avoids particles for dry or malformed observations', () => {
    expect(weatherParticleCount(0, false)).toBe(0);
    expect(weatherParticleCount(Number.NaN, false)).toBe(0);
    expect(weatherParticleCount(-1, true)).toBe(0);
    expect(weatherParticleCount(40, true)).toBeLessThanOrEqual(260);
    expect(weatherParticleCount(40, false)).toBeLessThanOrEqual(460);
    expect(weatherParticleCount(2, true)).toBeLessThan(weatherParticleCount(2, false));
    expect(weatherMagnitude(Infinity, 30)).toBe(0);
  });

  it('renders equal rainfall rates equally across API accumulation intervals', () => {
    const quarterHour = weatherPrecipitation({ ...dryWeather, rainMm: 0.5 });
    const fullHour = weatherPrecipitation({ ...dryWeather, rainMm: 2, intervalSeconds: 3600 });
    expect(quarterHour).toEqual({ snow: false, ratePerHour: 2 });
    expect(fullHour).toEqual(quarterHour);
    for (const smallViewport of [true, false]) {
      expect(weatherParticleCount(quarterHour.ratePerHour, smallViewport))
        .toBe(weatherParticleCount(fullHour.ratePerHour, smallViewport));
      const drizzle = weatherPrecipitation({ ...dryWeather, rainMm: 0.02 });
      const heavyRain = weatherPrecipitation({ ...dryWeather, rainMm: 3 });
      expect(weatherParticleCount(drizzle.ratePerHour, smallViewport))
        .toBeLessThan(weatherParticleCount(quarterHour.ratePerHour, smallViewport));
      expect(weatherParticleCount(quarterHour.ratePerHour, smallViewport))
        .toBeLessThan(weatherParticleCount(heavyRain.ratePerHour, smallViewport));
    }
  });

  it('keeps snow in centimeters and selects the reported precipitation type without combining units', () => {
    const snow = { ...dryWeather, snowfallCm: 0.3, weatherCode: 73 };
    expect(weatherPrecipitation(snow)).toEqual({ snow: true, ratePerHour: 1.2 });
    expect(weatherPrecipitation({ ...snow, snowfallCm: 1.2, intervalSeconds: 3600 }))
      .toEqual(weatherPrecipitation(snow));
    expect(weatherPrecipitation({ ...snow, rainMm: 2 })).toEqual({ snow: true, ratePerHour: 1.2 });
    expect(weatherPrecipitation({ ...snow, rainMm: 2, weatherCode: 63 }))
      .toEqual({ snow: false, ratePerHour: 8 });
    expect(weatherPrecipitation({ ...dryWeather, rainMm: 0.5, intervalSeconds: 0 }))
      .toEqual({ snow: false, ratePerHour: 0 });
  });

  it('lands the rotating sprinkler on grade in all directions, including across the lower landing', () => {
    const originX = 24;
    const [reach] = irrigationJetPoint(1, 100, 0.1728);
    const launch = parcelGrade(originX);
    expect(launch + irrigationLandingOffset(originX, reach, 0)).toBeCloseTo(-3.548675);
    expect(launch + irrigationLandingOffset(originX, reach, Math.PI)).toBeCloseTo(-3.17);
    expect(irrigationLandingOffset(originX, reach, Math.PI / 2)).toBeCloseTo(0);
  });

  it('launches irrigation at the real nozzle and lands exactly at the local lawn', () => {
    expect(irrigationJetPoint(0, 55, 0.1728)).toEqual([0.055, 0.1728, 0]);
    expect(irrigationJetPoint(1, 55, 0.1728)[1]).toBe(0);
    expect(irrigationJetPoint(0.5, 55, 0.1728)[1]).toBeGreaterThan(0.1728);
    expect(irrigationJetPoint(1, 100, 0.1728)[0]).toBeGreaterThan(irrigationJetPoint(1, 20, 0.1728)[0]);
    expect(irrigationJetPoint(Infinity, 55, 0.1728)).toEqual([0.055, 0.1728, 0]);
  });
});
