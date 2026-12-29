import { describe, expect, it } from 'vitest';
import {
  calculateBartonQ,
  calculatePeckSettlement,
  calculateQToRmrCorrelations,
} from '../src/engine/tbmCalculationsEngine';
import { calculateHoekGsi } from '../src/engine/rockMassClassificationEngine';
import { trendPlungeToSchmidtXY } from '../src/engine/stereonetAndSupportEngine';
import { solve3DGeologicalPlaneFromPoints } from '../src/engine/orientationEngine';
import {
  calculateISystem,
  createAppendix7UsbT05Preset,
} from '../src/engine/iSystemClassificationEngine';
import {
  calculateLugeonStepValue,
  diagnoseLugeonFlowRegime,
  type LugeonPressureStep,
} from '../src/engine/probeHoleAndGroutingEngine';
import type { GsiParameters } from '../src/types/tunnel';

describe('QA-1: Geotechnical reference cases regression suite', () => {
  it('computes Barton Q value and rock mass class accurately', () => {
    // Q = (90 / 9) * (3 / 1) * (1 / 1) = 30 -> Class Good (10 <= Q < 40)
    const good = calculateBartonQ({ rqd: 90, jn: 9, jr: 3, ja: 1, jw: 1, srf: 1 });
    expect(good.qValue).toBeCloseTo(30, 3);
    expect(good.qClass).toBe('Class Good');

    // Q = (30 / 15) * (1 / 4) * (0.66 / 2.5) = 0.132 -> Class Very Poor (0.1 <= Q < 1.0)
    const veryPoor = calculateBartonQ({ rqd: 30, jn: 15, jr: 1, ja: 4, jw: 0.66, srf: 2.5 });
    expect(veryPoor.qValue).toBeCloseTo(0.132, 3);
    expect(veryPoor.qClass).toBe('Class Very Poor');
  });

  it('computes RMR from Q using empirical correlations', () => {
    // At Q = 1.0: ln(1) = 0, log10(1) = 0
    const corr = calculateQToRmrCorrelations(1.0);
    expect(corr.bieniawski1976).toBe(44);
    expect(corr.rutledgePreston1978).toBe(43);
    expect(corr.barton1995).toBe(50);
    expect(corr.abad1983).toBe(42);
    expect(corr.cameronClarke1981).toBe(61);

    // At Q = 10.0: 9*ln(10)+44 = 64.72 -> 65; 15*1+50 = 65
    const corr10 = calculateQToRmrCorrelations(10.0);
    expect(corr10.bieniawski1976).toBe(65);
    expect(corr10.barton1995).toBe(65);
  });

  it('computes Hoek-Brown mb, s, a constants for GSI=50, mi=15, D=0', () => {
    const params: GsiParameters = {
      structureCategory: 'VERY_BLOCKY',
      structureRating: 50,
      surfaceConditionCategory: 'FAIR',
      surfaceConditionRating: 50,
      disturbanceFactorD: 0,
      intactUcsMPa: 75,
      miHoekBrownConstant: 15,
      paramStatus: {
        structure: 'USER_CONFIRMED',
        surfaceCondition: 'USER_CONFIRMED',
        intactUcs: 'USER_CONFIRMED',
      },
      userConfirmed: true,
    };

    const res = calculateHoekGsi(params);
    expect(res.gsiValue).toBe(50);
    // mb = 15 * exp((50-100)/28) = 2.515
    expect(res.mbReducedConstant).toBeCloseTo(2.515, 2);
    // s = exp((50-100)/9) = 0.00387
    expect(res.sConstant).toBeCloseTo(0.00387, 4);
    // a = 0.5 + (1/6)*(exp(-50/15) - exp(-20/3)) = 0.506
    expect(res.aConstant).toBeCloseTo(0.506, 3);
  });

  it('projects lower-hemisphere lines onto unit equal-area Schmidt net', () => {
    const center = trendPlungeToSchmidtXY(0, 90);
    expect(center.x).toBeCloseTo(0, 4);
    expect(center.y).toBeCloseTo(0, 4);

    const north = trendPlungeToSchmidtXY(0, 0);
    expect(north.x).toBeCloseTo(0, 4);
    expect(north.y).toBeCloseTo(1, 4);

    const east = trendPlungeToSchmidtXY(90, 0);
    expect(east.x).toBeCloseTo(1, 4);
    expect(east.y).toBeCloseTo(0, 4);

    // Trend 090, plunge 45: r = sqrt(2) * sin(22.5°) = 0.5412
    const p45 = trendPlungeToSchmidtXY(90, 45);
    expect(p45.x).toBeCloseTo(Math.SQRT2 * Math.sin((22.5 * Math.PI) / 180), 3);
    expect(p45.y).toBeCloseTo(0, 4);
  });

  it('fits a 3D geological plane accurately from non-collinear points', () => {
    // True plane: dip = 60 deg, dipDirection = 120 deg -> upward unit normal n = (sin60*sin120, sin60*cos120, cos60)
    const dipRad = (60 * Math.PI) / 180;
    const ddRad = (120 * Math.PI) / 180;
    const nE = Math.sin(dipRad) * Math.sin(ddRad);
    const nN = Math.sin(dipRad) * Math.cos(ddRad);
    const nU = Math.cos(dipRad);

    // Generate points on nE*e + nN*n + nU*u = 0
    const pts = [
      { east: 0, north: 0 },
      { east: 2, north: 0 },
      { east: 0, north: 2 },
      { east: 2, north: 1.5 },
      { east: -1.5, north: 1 },
    ].map(({ east, north }) => ({
      east,
      north,
      up: -(nE * east + nN * north) / nU,
    }));

    const fit = solve3DGeologicalPlaneFromPoints(pts);
    expect(fit).not.toBeNull();
    expect(fit!.dip).toBeCloseTo(60, 1);
    expect(fit!.dipDirection).toBeCloseTo(120, 1);
  });

  it('matches Bineshian I-System Appendix 7 reference case (25, (I)-08)', () => {
    const input = createAppendix7UsbT05Preset();
    const res = calculateISystem(input);

    expect(res.isComplete).toBe(true);
    expect(res.iValue).toBe(25);
    expect(res.iClassId).toBe('(I)-08');
    expect(res.ai).toBeCloseTo(2.77, 1);
    expect(res.ci).toBeCloseTo(5.25, 1);
    expect(res.hi).toBeCloseTo(6.5, 1);
    expect(res.pi).toBeCloseTo(6.6, 1);
    expect(res.si).toBeCloseTo(8.1, 1);
    expect(res.dfi).toBeCloseTo(0.85, 2);
    expect(res.eti).toBeCloseTo(0.99, 2);
  });

  it('computes Lugeon values and diagnoses laminar flow regime', () => {
    const steps: LugeonPressureStep[] = [
      { stepNumber: 1, stepLabel: 'Low (P1)', effectivePressureBar: 2, waterTakeLitersPerMin: 5, testSectionLengthMeters: 5 },
      { stepNumber: 2, stepLabel: 'Medium (P2)', effectivePressureBar: 5, waterTakeLitersPerMin: 12.5, testSectionLengthMeters: 5 },
      { stepNumber: 3, stepLabel: 'Peak (P3)', effectivePressureBar: 10, waterTakeLitersPerMin: 25, testSectionLengthMeters: 5 },
      { stepNumber: 4, stepLabel: 'Medium Return (P4)', effectivePressureBar: 5, waterTakeLitersPerMin: 12.5, testSectionLengthMeters: 5 },
      { stepNumber: 5, stepLabel: 'Low Return (P5)', effectivePressureBar: 2, waterTakeLitersPerMin: 5, testSectionLengthMeters: 5 },
    ];

    // Lu = (10 * 25) / (10 * 5) = 5.0 Lu across all steps
    expect(calculateLugeonStepValue(steps[2])).toBeCloseTo(5.0, 2);
    const diag = diagnoseLugeonFlowRegime(steps);
    expect(diag.representativeLugeon).toBeCloseTo(5.0, 2);
    expect(diag.flowRegime).toBe('Laminar Flow');
  });

  it('computes Peck (1969) Gaussian surface settlement trough accurately', () => {
    // z0 = 20 m, K = 0.5 -> i = 10 m
    // D = 6 m -> Area = 9*pi m^2; Vs = 1% -> 0.09*pi = 0.28274 m^3/m
    // S_max = 0.28274 / (sqrt(2*pi) * 10) * 1000 = 11.28 mm
    // At x = i = 10 m: S(i) = S_max * exp(-0.5) = 6.84 mm
    const res = calculatePeckSettlement({
      depthToAxisM: 20,
      troughWidthFactorK: 0.5,
      groundLossRatioVsPercent: 1.0,
      tunnelDiameterM: 6.0,
      distanceFromCenterlineM: 10,
    });

    expect(res.troughWidthIM).toBeCloseTo(10.0, 2);
    expect(res.sMaxMm).toBeCloseTo(11.28, 1);
    expect(res.settlementAtXMm).toBeCloseTo(6.84, 1);
  });
});
