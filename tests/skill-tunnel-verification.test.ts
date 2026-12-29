import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  calculateBieniawskiRmr,
  calculateHoekGsi,
  calculateMathewsStability,
  createDefaultRmrParameters,
} from '../src/engine/rockMassClassificationEngine';
import {
  clampBartonSrf,
  validateBieniawskiRmrParameters,
  validateIntactRockProperties,
} from '../src/engine/rockMechanicsValidator';
import {
  buildConformalTunnelMesh,
  evaluateTunnelMeshQuality,
  solveFemPlaneStrain2D,
  type MetricPoint2D,
} from '../src/engine/femDemSolver2D';
import { runCompleteFemDemAnalysis } from '../src/engine/femDemAnalysisEngine';
import type { GsiParameters } from '../src/types/tunnel';

function makeCirclePerimeter(r: number, n = 64): MetricPoint2D[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    return { x: r * Math.cos(t), y: r * Math.sin(t) };
  });
}

function makeHorseshoePerimeter(width: number, height: number, wallH: number): MetricPoint2D[] {
  const halfW = width / 2;
  const pts: MetricPoint2D[] = [];
  // Right wall bottom -> SPL
  for (let i = 0; i <= 8; i++) pts.push({ x: halfW, y: (wallH * i) / 8 });
  // Crown arch right -> left
  const archR = height - wallH;
  for (let i = 1; i < 24; i++) {
    const a = (Math.PI * i) / 24;
    pts.push({ x: halfW * Math.cos(a), y: wallH + archR * Math.sin(a) });
  }
  // Left wall SPL -> bottom
  for (let i = 0; i <= 8; i++) pts.push({ x: -halfW, y: wallH * (1 - i / 8) });
  // Invert left -> right
  for (let i = 1; i < 8; i++) pts.push({ x: -halfW + (width * i) / 8, y: 0 });
  return pts;
}

describe('Added tunnel skills verification', () => {
  it('stores all three attached skills under /skills/<name>/SKILL.md', () => {
    const names = [
      'tunnel-geology-rock-mechanics',
      'tunnel-fem-modeling',
      'tunnel-dem-modeling',
    ];
    for (const name of names) {
      const p = resolve(process.cwd(), 'skills', name, 'SKILL.md');
      expect(existsSync(p)).toBe(true);
      const content = readFileSync(p, 'utf8');
      expect(content).toContain(`name: ${name}`);
    }
  });
});

describe('Skill 1 (tunnel-geology-rock-mechanics): audit checks', () => {
  it('refuses to invent missing detailed RMR89 sub-ratings', () => {
    const rmr = createDefaultRmrParameters();
    rmr.conditionSubRatings = {
      ...rmr.conditionSubRatings,
      useDetailedSubRatings: true,
      roughnessRating: undefined as unknown as number,
    };
    const res = calculateBieniawskiRmr(rmr);
    expect(res.isComplete).toBe(false);
    expect(res.finalRmr).toBeNull();
    expect(res.missingParamLabels.some((l) => l.includes('Condition'))).toBe(true);
  });

  it('supports full Hoek-Brown (2002) disturbance factor D in [0, 1.0]', () => {
    const base: GsiParameters = {
      structureCategory: 'BLOCKY',
      structureRating: 65,
      surfaceConditionCategory: 'GOOD',
      surfaceConditionRating: 65,
      disturbanceFactorD: 0,
      intactUcsMPa: 100,
      miHoekBrownConstant: 20,
      paramStatus: {
        structure: 'USER_CONFIRMED',
        surfaceCondition: 'USER_CONFIRMED',
        intactUcs: 'USER_CONFIRMED',
      },
      userConfirmed: true,
    };
    const r0 = calculateHoekGsi({ ...base, disturbanceFactorD: 0 });
    const r08 = calculateHoekGsi({ ...base, disturbanceFactorD: 0.8 });
    const r10 = calculateHoekGsi({ ...base, disturbanceFactorD: 1.0 });
    expect(r10.mbReducedConstant!).toBeLessThan(r08.mbReducedConstant!);
    expect(r08.mbReducedConstant!).toBeLessThan(r0.mbReducedConstant!);
    expect(r10.sConstant!).toBeLessThan(r08.sConstant!);
    expect(r10.deformationModulusGPa!).toBeLessThan(r08.deformationModulusGPa!);
  });

  it('validates Youngs modulus, individual RMR rating bounds, and SRF up to 400', () => {
    expect(validateIntactRockProperties({ youngsModulusGpa: -5 }).isValid).toBe(false);
    expect(validateIntactRockProperties({ youngsModulusGpa: 45 }).isValid).toBe(true);

    const badRmr = {
      ...createDefaultRmrParameters(),
      intactStrengthRating: 19,
      totalRmr: 70,
    };
    expect(validateBieniawskiRmrParameters(badRmr).isValid).toBe(false);

    expect(clampBartonSrf(350).value).toBe(350);
    expect(clampBartonSrf(350).clamped).toBe(false);
    expect(clampBartonSrf(500).value).toBe(400);
    expect(clampBartonSrf(500).clamped).toBe(true);
  });

  it('supports full Barton NGI Jn/Ja bounds in Mathews/Potvin Q prime', () => {
    const res = calculateMathewsStability({ rqd: 90, jn: 0.5, jr: 3, ja: 0.75 });
    // Q' = (90/0.5)*(3/0.75) = 180 * 4 = 720
    expect(res.modifiedQPrime).toBeCloseTo(720, 1);
  });
});

describe('Skill 2 (tunnel-fem-modeling): mesh quality, K0 anisotropy & support', () => {
  it('satisfies far-field boundary >= 5*D and zero inverted triangles for circular & horseshoe meshes', () => {
    const circMesh = buildConformalTunnelMesh({
      rawPerimeterMeters: makeCirclePerimeter(4),
      spanWidthM: 8,
      totalHeightM: 8,
      splHeightFromInvertM: 4,
      overburdenDepthM: 200,
      isVertShaft: false,
      lithologyAssigner: () => ({
        lithologyName: 'Elastic Rock',
        lithologyColor: '#94a3b8',
        eModulusMpa: 5000,
        poissonRatio: 0.25,
        cohesionMpa: 1e6,
        frictionDeg: 45,
        unitWeightKnM3: 26.5,
        ucsCmMpa: 1e6,
      }),
    });
    const qCirc = evaluateTunnelMeshQuality(circMesh);
    expect(qCirc.invertedCount).toBe(0);
    expect(qCirc.minTriangleAreaM2).toBeGreaterThan(0);
    expect(qCirc.meetsFarFieldCriterion).toBe(true);
    expect(qCirc.farFieldRatioD).toBeGreaterThanOrEqual(5.0);

    const hsMesh = buildConformalTunnelMesh({
      rawPerimeterMeters: makeHorseshoePerimeter(8.4, 7.2, 3.6),
      spanWidthM: 8.4,
      totalHeightM: 7.2,
      splHeightFromInvertM: 3.6,
      overburdenDepthM: 180,
      isVertShaft: false,
      lithologyAssigner: () => ({
        lithologyName: 'Elastic Rock',
        lithologyColor: '#94a3b8',
        eModulusMpa: 4000,
        poissonRatio: 0.25,
        cohesionMpa: 1e6,
        frictionDeg: 40,
        unitWeightKnM3: 26,
        ucsCmMpa: 1e6,
      }),
    });
    const qHs = evaluateTunnelMeshQuality(hsMesh);
    expect(qHs.invertedCount).toBe(0);
    expect(qHs.minTriangleAreaM2).toBeGreaterThan(0);
    expect(qHs.meetsFarFieldCriterion).toBe(true);
  });

  it('produces consistent Cartesian stress invariants and anisotropic K0=2.0 crown concentration', () => {
    const R = 4;
    const mesh = buildConformalTunnelMesh({
      rawPerimeterMeters: makeCirclePerimeter(R),
      spanWidthM: 2 * R,
      totalHeightM: 2 * R,
      splHeightFromInvertM: R,
      overburdenDepthM: 200,
      isVertShaft: false,
      lithologyAssigner: () => ({
        lithologyName: 'Elastic Rock',
        lithologyColor: '#94a3b8',
        eModulusMpa: 5000,
        poissonRatio: 0.25,
        cohesionMpa: 1e6,
        frictionDeg: 45,
        unitWeightKnM3: 26.5,
        ucsCmMpa: 1e6,
      }),
    });
    const sv = (26.5 * 200) / 1000;
    const sh = sv * 2.0; // K0 = 2.0
    const sol = solveFemPlaneStrain2D({
      mesh,
      overburdenDepthM: 200,
      unitWeightKnM3: 26.5,
      k0: 2.0,
      poreWaterKpa: 0,
      sigmaV_Mpa: sv,
      sigmaH_Mpa: sh,
      isVertShaft: false,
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

    // Principal stress invariants match exported sx, sy, txy
    for (let e = 0; e < mesh.elements.length; e += 17) {
      const sx = sol.elemSigmaXMpa[e];
      const sy = sol.elemSigmaYMpa[e];
      const txy = sol.elemTauXYMpa[e];
      const rad = Math.hypot(0.5 * (sx - sy), txy);
      const s1Check = 0.5 * (sx + sy) + rad;
      const s3Check = 0.5 * (sx + sy) - rad;
      expect(Math.abs(s1Check - sol.elemSigma1Mpa[e])).toBeLessThan(0.05);
      expect(Math.abs(s3Check - sol.elemSigma3Mpa[e])).toBeLessThan(0.05);
    }

    // For K0 = 2.0, Kirsch predicts crown hoop stress (3*K0 - 1)*sv = 5*sv >> springline (3 - K0)*sv = 1*sv
    let maxCrownSig = 0;
    let maxSideSig = 0;
    for (let e = 0; e < mesh.elements.length; e++) {
      const el = mesh.elements[e];
      if (el.radiusNorm > 1.2) continue;
      if (Math.abs(el.centroidM.x) < 1.0 && el.centroidM.y > 0) {
        maxCrownSig = Math.max(maxCrownSig, sol.elemSigmaThetaMpa[e]);
      }
      if (Math.abs(el.centroidM.y) < 1.0 && el.centroidM.x > 0) {
        maxSideSig = Math.max(maxSideSig, sol.elemSigmaThetaMpa[e]);
      }
    }
    expect(maxCrownSig).toBeGreaterThan(maxSideSig * 2.5);
  });
});

describe('Skill 3 (tunnel-dem-modeling): anisotropic Cauchy joint stress resolution', () => {
  it('differentiates normal stress on flat vs steep joints when K0 = 2.0', () => {
    const project: any = { id: 'p1', projectName: 'Skill Audit Project' };
    const location: any = {
      id: 'l1',
      name: 'HRT',
      shape: 'horseshoe',
      widthM: 8.4,
      heightM: 7.2,
      wallHeightM: 3.6,
    };
    const round: any = {
      id: 'r1',
      chainageFrom: '100',
      chainageTo: '103',
      pullLengthMeters: 3.0,
      tunnelDriveDirection: 0,
      weatheringIndex: 'WII',
      strengthIndex: 'S2',
      rockType: 'Granite',
      qSystem: { rqd: 70, jn: 6, jr: 2, ja: 1, jw: 1, srf: 1 },
      rmrSystem: { ucsRating: 12, rqdRating: 13, spacingRating: 10, conditionRating: 22, waterRating: 15, orientationAdj: -5 },
      femDemAnalysis: {
        mode: 'combined',
        overburdenDepthM: 200,
        horizontalStressRatioK0: 2.0,
        parameterOverrides: {},
        siteTestParameters: {},
      },
      discontinuitySets: {
        J1: { dipAmountFrom: 5, dipAmountTo: 10, dipDirectionFrom: 85, dipDirectionTo: 95, spacing: '0.6 - 2.0 m' },
        J2: { dipAmountFrom: 80, dipAmountTo: 85, dipDirectionFrom: 85, dipDirectionTo: 95, spacing: '0.6 - 2.0 m' },
      },
      jointTraces: [
        {
          id: 'jt-flat',
          setId: 'J1',
          panel: 'face',
          dipAmount: 5,
          dipDirection: 90,
          orientationMeasured: true,
          points: [{ x: 300, y: 200 }, { x: 420, y: 205 }],
        },
        {
          id: 'jt-steep',
          setId: 'J2',
          panel: 'face',
          dipAmount: 85,
          dipDirection: 90,
          orientationMeasured: true,
          points: [{ x: 300, y: 200 }, { x: 305, y: 310 }],
        },
      ],
      supportSystem: {
        rockBoltsEnabled: true,
        rockBoltLengthM: 4.0,
        rockBoltInPlaneSpacingM: 1.5,
        rockBoltLongitudinalSpacingM: 1.5,
        shotcreteEnabled: true,
        shotcreteCrownThicknessMm: 100,
        shotcreteThicknessMm: 100,
      },
    };

    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');
    expect(res.demJointPlanes.length).toBeGreaterThanOrEqual(2);
    expect(res.demKeyBlocks.length).toBeGreaterThanOrEqual(1);
    const flatJoint = res.demJointPlanes.find((j) => j.id === 'jt-flat')!;
    const steepJoint = res.demJointPlanes.find((j) => j.id === 'jt-steep')!;
    expect(flatJoint).toBeDefined();
    expect(steepJoint).toBeDefined();
    // With K0 = 2.0, vertical stress acts on flat joint and larger horizontal stress acts on steep joint
    expect(steepJoint.normalStressMpa).not.toBeCloseTo(flatJoint.normalStressMpa, 1);
    expect(res.femAfter.maxDisplacementMm).toBeLessThanOrEqual(res.femBefore.maxDisplacementMm);
  });
});
