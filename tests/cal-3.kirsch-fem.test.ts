import { describe, expect, it } from 'vitest';
import {
  buildConformalTunnelMesh,
  solveFemPlaneStrain2D,
  type MetricPoint2D,
} from '../src/engine/femDemSolver2D';

function runKirschCase(isVertShaft: boolean) {
  const R = 4.0;
  const depthM = 200;
  const unitWeightKnM3 = 26.5;
  const sigma0Mpa = (unitWeightKnM3 * depthM) / 1000; // 5.30 MPa
  const E = 5000; // MPa
  const nu = 0.25;

  const nPts = 64;
  const perimeter: MetricPoint2D[] = Array.from({ length: nPts }, (_, i) => {
    const theta = (2 * Math.PI * i) / nPts;
    return { x: R * Math.cos(theta), y: R * Math.sin(theta) };
  });

  const mesh = buildConformalTunnelMesh({
    rawPerimeterMeters: perimeter,
    spanWidthM: 2 * R,
    totalHeightM: 2 * R,
    splHeightFromInvertM: R,
    overburdenDepthM: depthM,
    isVertShaft,
    lithologyAssigner: () => ({
      lithologyName: 'Elastic Continuum',
      lithologyColor: '#94a3b8',
      eModulusMpa: E,
      poissonRatio: nu,
      cohesionMpa: 1e6,
      frictionDeg: 45,
      unitWeightKnM3,
      ucsCmMpa: 1e6,
    }),
  });

  return solveFemPlaneStrain2D({
    mesh,
    overburdenDepthM: depthM,
    unitWeightKnM3,
    k0: 1.0,
    poreWaterKpa: 0,
    sigmaV_Mpa: sigma0Mpa,
    sigmaH_Mpa: sigma0Mpa,
    isVertShaft,
    isShaftHalfFace: false,
    shaftHalfSide: 'left_half',
    shaftMedianStatus: 'open',
    bolts: [],
    liner: {
      enabled: false,
      scope: 'full',
      thicknessM: 0,
      linerModulusMpa: 0,
      ribEquivalentPressureMpa: 0,
      wireMeshRetentionMpa: 0,
    },
    hoekBrownMb: 100,
    hoekBrownS: 1,
    hoekBrownA: 0.5,
    intactUcsMpa: 1e6,
  });
}

describe('CAL-3: 2D FEM plane-strain Kirsch circular tunnel benchmark', () => {
  const expectedDispMm = 5.3;
  const expectedHoopMpa = 10.6;
  const tol = 0.05;

  it('matches Kirsch solution within 5% for circular shaft (isVertShaft = true)', () => {
    const sol = runKirschCase(true);

    expect(Math.abs(sol.crownDispMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.wallDispMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.invertHeaveMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.maxSigmaThetaMpa - expectedHoopMpa) / expectedHoopMpa).toBeLessThanOrEqual(tol);
  });

  it('matches Kirsch solution within 5% for deep circular horizontal tunnel (isVertShaft = false)', () => {
    const sol = runKirschCase(false);

    expect(Math.abs(sol.crownDispMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.wallDispMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.invertHeaveMm - expectedDispMm) / expectedDispMm).toBeLessThanOrEqual(tol);
    expect(Math.abs(sol.maxSigmaThetaMpa - expectedHoopMpa) / expectedHoopMpa).toBeLessThanOrEqual(tol);
  });
});
