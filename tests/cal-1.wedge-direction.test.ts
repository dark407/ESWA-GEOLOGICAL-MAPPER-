import { describe, expect, it } from 'vitest';
import {
  evaluateKinematicWedges,
  type StereonetPlaneProjection,
} from '../src/engine/stereonetAndSupportEngine';
import {
  evaluateSurfaceStabilityAndRomanaSmr,
  type SurfaceGeometryParameters,
} from '../src/engine/surfaceMappingEngine';

function makePlane(id: string, dipDeg: number, dipDirectionDeg: number): StereonetPlaneProjection {
  return {
    id,
    label: id,
    color: '#2563eb',
    dipDeg,
    dipDirectionDeg,
    strikeDeg: (dipDirectionDeg + 270) % 360,
    polePoint: { x: 0, y: 0 },
    greatCirclePoints: [],
    perimeterContinuitySummary: 'Test plane',
  };
}

describe('CAL-1: Wedge intersection line trend and plunge orientation', () => {
  it('computes trend 090 +/- 0.1 and plunge 56.3 +/- 0.1 for planes 60/060 and 60/120', () => {
    const wedges = evaluateKinematicWedges(
      [makePlane('J1', 60, 60), makePlane('J2', 60, 120)],
      0,
      32
    );

    expect(wedges).toHaveLength(1);
    expect(Math.abs(wedges[0].trendDeg - 90)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(wedges[0].plungeDeg - 56.3)).toBeLessThanOrEqual(0.1);
  });

  it('computes trend 270 +/- 0.1 and plunge 56.3 +/- 0.1 for symmetric planes 60/240 and 60/300', () => {
    const wedges = evaluateKinematicWedges(
      [makePlane('J1', 60, 240), makePlane('J2', 60, 300)],
      0,
      32
    );

    expect(wedges).toHaveLength(1);
    expect(Math.abs(wedges[0].trendDeg - 270)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(wedges[0].plungeDeg - 56.3)).toBeLessThanOrEqual(0.1);
  });

  it('computes downward-plunging wedge trend 090 (not 270) in surfaceMappingEngine for 60/060 and 60/120', () => {
    const params: SurfaceGeometryParameters = {
      subType: 'SLOPE',
      faceStrikeDeg: 0,
      faceDipDirectionDeg: 90,
      faceDipAngleDeg: 70,
      exposureLengthMeters: 30,
      frictionAngleDeg: 32,
      excavationMethod: 'SMOOTH_BLASTING',
      benchHeightMeters: 10,
      bermWidthMeters: 5,
      crestElevationRl: 120,
      toeElevationRl: 100,
      benchNumberLabel: 'B1',
      trenchDepthMeters: 0,
      trenchWidthMeters: 0,
      overburdenThicknessMeters: 0,
      groundwaterDepthMeters: 20,
      slopeHeightMeters: 20,
      overallSlopeAngleDeg: 70,
      numberOfBenches: 2,
      slopeCondition: 'DRY',
    };

    const result = evaluateSurfaceStabilityAndRomanaSmr(params, 60, [
      { id: 'J1', meanDip: 60, meanDipDirection: 60 },
      { id: 'J2', meanDip: 60, meanDipDirection: 120 },
    ]);

    expect(result.wedgeChecks).toHaveLength(1);
    expect(result.wedgeChecks[0].trendDeg).toBe(90);
    expect(result.wedgeChecks[0].plungeDeg).toBe(56);
    expect(result.wedgeChecks[0].wedgeRisk).toBe('CRITICAL');
  });
});
