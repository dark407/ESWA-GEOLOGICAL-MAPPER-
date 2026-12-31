import { describe, expect, it } from 'vitest';
import {
  buildConformalTunnelMesh,
  solveFemPlaneStrain2D,
  type MetricPoint2D,
} from '../src/engine/femDemSolver2D';
import {
  evaluateDemWedgeSupportForces,
  parseAndBuildSupportEngineeringModel,
} from '../src/engine/femDemReportDiagnosticsEngine';
import { runCompleteFemDemAnalysis } from '../src/engine/femDemAnalysisEngine';
import {
  isWallIncludedSupportScope,
  normalizeSupportSystemConfig,
} from '../src/engine/fieldMappingEngine';

function makeCirclePerimeter(r: number, n = 64): MetricPoint2D[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    return { x: r * Math.cos(t), y: r * Math.sin(t) };
  });
}

function makeHorseshoePerimeter(width: number, height: number, wallH: number): MetricPoint2D[] {
  const halfW = width / 2;
  const pts: MetricPoint2D[] = [];
  for (let i = 0; i <= 8; i++) pts.push({ x: halfW, y: (wallH * i) / 8 });
  const archR = height - wallH;
  for (let i = 1; i < 24; i++) {
    const a = (Math.PI * i) / 24;
    pts.push({ x: halfW * Math.cos(a), y: wallH + archR * Math.sin(a) });
  }
  for (let i = 0; i <= 8; i++) pts.push({ x: -halfW, y: wallH * (1 - i / 8) });
  for (let i = 1; i < 8; i++) pts.push({ x: -halfW + (width * i) / 8, y: 0 });
  return pts;
}

function makeTestProjectAndRound(overrides: {
  shape?: 'circular' | 'horseshoe' | 'd_shape';
  k0?: number;
  lambda?: number;
  supportSystem?: Record<string, unknown>;
  jointTraces?: unknown[];
}) {
  const project: any = { id: 'p-stage', projectName: 'Staged FEM/DEM Verification' };
  const location: any = {
    id: 'l-stage',
    name: 'Head Race Tunnel',
    shape: overrides.shape || 'horseshoe',
    widthM: 8.0,
    heightM: overrides.shape === 'circular' ? 8.0 : 7.2,
    wallHeightM: overrides.shape === 'circular' ? 4.0 : 3.6,
  };
  const round: any = {
    id: 'r-stage',
    chainageFrom: '200',
    chainageTo: '203',
    pullLengthMeters: 3.0,
    tunnelDriveDirection: 0,
    weatheringIndex: 'WIII',
    strengthIndex: 'S2',
    rockType: 'Quartzite',
    qSystem: { rqd: 60, jn: 6, jr: 2, ja: 2, jw: 1, srf: 1 },
    rmrSystem: {
      ucsRating: 12,
      rqdRating: 13,
      spacingRating: 10,
      conditionRating: 20,
      waterRating: 15,
      orientationAdj: -5,
    },
    femDemAnalysis: {
      mode: 'combined',
      overburdenDepthM: 220,
      horizontalStressRatioK0: overrides.k0 ?? 1.2,
      stressReleaseLambda: overrides.lambda ?? 0.4,
      parameterOverrides: {},
      siteTestParameters: {},
    },
    discontinuitySets: {
      J1: {
        dipAmountFrom: 58,
        dipAmountTo: 65,
        dipDirectionFrom: 85,
        dipDirectionTo: 95,
        spacing: '0.6 - 2.0 m',
      },
      J2: {
        dipAmountFrom: 42,
        dipAmountTo: 48,
        dipDirectionFrom: 265,
        dipDirectionTo: 275,
        spacing: '0.6 - 2.0 m',
      },
    },
    jointTraces: overrides.jointTraces ?? [
      {
        id: 'jt-crown-l',
        setId: 'J1',
        panel: 'face',
        dipAmount: 62,
        dipDirection: 90,
        orientationMeasured: true,
        points: [
          { x: 240, y: 120 },
          { x: 320, y: 215 },
        ],
      },
      {
        id: 'jt-crown-r',
        setId: 'J2',
        panel: 'face',
        dipAmount: 45,
        dipDirection: 270,
        orientationMeasured: true,
        points: [
          { x: 380, y: 125 },
          { x: 295, y: 220 },
        ],
      },
    ],
    supportSystem: overrides.supportSystem ?? {
      rockBoltEnabled: false,
      shotcreteEnabled: false,
      wireMeshEnabled: false,
      steelRibType: 'none',
    },
  };
  return { project, location, round };
}

describe('Cal-5: 3-stage convergence-confinement, Euler-Bernoulli beams, single p_i, and DEM wedge mechanics', () => {
  it('1. No support installed gives after === before and p_i = 0', () => {
    const { project, location, round } = makeTestProjectAndRound({
      supportSystem: {
        rockBoltEnabled: false,
        shotcreteEnabled: false,
        wireMeshEnabled: false,
        steelRibType: 'none',
      },
    });
    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');

    expect(res.supportBreakdown.isSupportConfirmedInstalled).toBe(false);
    expect(res.femAfter.internalSupportPressureMpa).toBe(0);
    expect(res.femAfter.crownDisplacementMm).toBe(res.femBefore.crownDisplacementMm);
    expect(res.femAfter.sidewallDisplacementMm).toBe(res.femBefore.sidewallDisplacementMm);
    expect(res.femAfter.invertHeaveMm).toBe(res.femBefore.invertHeaveMm);
    expect(res.femAfter.tunnelConvergencePct).toBe(res.femBefore.tunnelConvergencePct);
    expect(res.femAfter.plasticZoneDepthMeters).toBe(res.femBefore.plasticZoneDepthMeters);
    expect(res.femAfter.continuumFactorOfSafety).toBe(res.femBefore.continuumFactorOfSafety);

    for (const blk of res.demKeyBlocks) {
      expect(blk.fosAfter).toBe(blk.fosBefore);
      expect(blk.dispAfterMm).toBe(blk.dispBeforeMm);
    }
  });

  it('2. lambda = 1.0 (full relaxation prior to support) gives after === before and zero support force even with heavy support', () => {
    const { project, location, round } = makeTestProjectAndRound({
      lambda: 1.0,
      supportSystem: {
        rockBoltEnabled: true,
        rockBoltType: 'SN Grouted Rock Bolt',
        rockBoltScope: 'crown_wall',
        rockBoltLengthM: 4.5,
        rockBoltDiameterMm: 25,
        rockBoltSpacingInPlaneM: 1.2,
        rockBoltSpacingPullM: 1.2,
        shotcreteEnabled: true,
        shotcreteType: 'SFRS (Steel Fiber)',
        shotcreteScope: 'full',
        shotcreteThicknessMm: 200,
        shotcreteGrade: 'M35',
        wireMeshEnabled: true,
        wireMeshType: 'Welded Wire Mesh (200x200x6mm)',
        wireMeshScope: 'full',
        steelRibType: 'ismb',
        steelRibSpec: 'ISMB 200',
        steelRibScope: 'crown_wall',
        steelRibSpacingM: 1.0,
      },
    });
    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');

    expect(res.relaxationFactorLambda).toBe(1.0);
    expect(res.femAfter.internalSupportPressureMpa).toBe(0);
    expect(res.femAfter.crownDisplacementMm).toBe(res.femBefore.crownDisplacementMm);
    expect(res.femAfter.sidewallDisplacementMm).toBe(res.femBefore.sidewallDisplacementMm);
    expect(res.femAfter.invertHeaveMm).toBe(res.femBefore.invertHeaveMm);
    expect(res.femAfter.plasticZoneDepthMeters).toBe(res.femBefore.plasticZoneDepthMeters);
    expect(res.femAfter.continuumFactorOfSafety).toBe(res.femBefore.continuumFactorOfSafety);
    expect(res.supportBoltVectorsSvg.every((b) => b.axialForceKn === 0)).toBe(true);

    for (const blk of res.demKeyBlocks) {
      expect(blk.dispAfterMm).toBe(blk.dispBeforeMm);
    }
  });

  it('3. Wire mesh alone adds zero FEM stiffness (after === before, p_i = 0) while providing DEM retention 2*T_wm/sqrt(3)', () => {
    const { project, location, round } = makeTestProjectAndRound({
      lambda: 0.4,
      supportSystem: {
        rockBoltEnabled: false,
        shotcreteEnabled: false,
        wireMeshEnabled: true,
        wireMeshType: 'Welded Wire Mesh (150x150x8mm)',
        wireMeshScope: 'full',
        steelRibType: 'none',
      },
    });
    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');

    expect(res.supportBreakdown.wireMeshStiffnessMpaPerM).toBe(0);
    expect(res.femAfter.internalSupportPressureMpa).toBe(0);
    expect(res.femAfter.crownDisplacementMm).toBe(res.femBefore.crownDisplacementMm);
    expect(res.femAfter.sidewallDisplacementMm).toBe(res.femBefore.sidewallDisplacementMm);
    expect(res.femAfter.invertHeaveMm).toBe(res.femBefore.invertHeaveMm);

    // Wire mesh retention acts locally in DEM key-block surface stabilization
    if (res.demKeyBlocks.length > 0) {
      const anyMeshHelp = res.demKeyBlocks.some((b) => b.wireMeshSupportKn > 0);
      expect(anyMeshHelp).toBe(true);
    }
  });

  it('4. Stiffer or earlier support never increases crown or wall displacement', { timeout: 30000 }, () => {
    // 4a. Earlier support (smaller lambda): lambda 0.8 -> 0.4 -> 0.1
    const lambdas = [0.8, 0.4, 0.1];
    const crownByLambda: number[] = [];
    const wallByLambda: number[] = [];
    const piByLambda: number[] = [];
    for (const lam of lambdas) {
      const { project, location, round } = makeTestProjectAndRound({
        lambda: lam,
        supportSystem: {
          rockBoltEnabled: true,
          rockBoltScope: 'crown_wall',
          rockBoltLengthM: 4.0,
          rockBoltDiameterMm: 25,
          rockBoltSpacingInPlaneM: 1.5,
          rockBoltSpacingPullM: 1.5,
          shotcreteEnabled: true,
          shotcreteType: 'Plain Shotcrete',
          shotcreteScope: 'full',
          shotcreteThicknessMm: 150,
          shotcreteGrade: 'M30',
          steelRibType: 'none',
        },
      });
      const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');
      crownByLambda.push(res.femAfter.crownDisplacementMm);
      wallByLambda.push(res.femAfter.sidewallDisplacementMm);
      piByLambda.push(res.femAfter.internalSupportPressureMpa);
    }
    expect(crownByLambda[1]).toBeLessThanOrEqual(crownByLambda[0]);
    expect(crownByLambda[2]).toBeLessThanOrEqual(crownByLambda[1]);
    expect(wallByLambda[1]).toBeLessThanOrEqual(wallByLambda[0]);
    expect(wallByLambda[2]).toBeLessThanOrEqual(wallByLambda[1]);
    expect(piByLambda[2]).toBeGreaterThan(piByLambda[1]);
    expect(piByLambda[1]).toBeGreaterThan(piByLambda[0]);

    // 4b. Thicker/stiffer shotcrete: 100mm -> 200mm -> 300mm -> +HEB 200 ribs
    const configs = [
      { shotcreteThicknessMm: 100, steelRibType: 'none', steelRibSpec: '' },
      { shotcreteThicknessMm: 200, steelRibType: 'none', steelRibSpec: '' },
      { shotcreteThicknessMm: 300, steelRibType: 'none', steelRibSpec: '' },
      {
        shotcreteThicknessMm: 300,
        steelRibType: 'ismb',
        steelRibSpec: 'HEB 200',
        steelRibScope: 'full',
        steelRibSpacingM: 1.0,
      },
    ];
    const crownByStiff: number[] = [];
    const wallByStiff: number[] = [];
    for (const supExtra of configs) {
      const { project, location, round } = makeTestProjectAndRound({
        lambda: 0.4,
        shape: 'horseshoe',
        supportSystem: {
          rockBoltEnabled: false,
          shotcreteEnabled: true,
          shotcreteType: 'Plain Shotcrete',
          shotcreteScope: 'full',
          shotcreteGrade: 'M30',
          ...supExtra,
        },
      });
      const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');
      crownByStiff.push(res.femAfter.crownDisplacementMm);
      wallByStiff.push(res.femAfter.sidewallDisplacementMm);
    }
    for (let i = 1; i < crownByStiff.length; i++) {
      expect(crownByStiff[i]).toBeLessThanOrEqual(crownByStiff[i - 1]);
      expect(wallByStiff[i]).toBeLessThanOrEqual(wallByStiff[i - 1]);
    }
  });

  it('5. Elastic circular tunnel matches theoretical convergence-confinement solution within 10%', () => {
    const R = 4.0;
    const E = 4000; // MPa
    const nu = 0.25;
    const p0 = 5.0; // MPa hydrostatic (K0 = 1.0)
    const lambda = 0.4;
    const tLiner = 0.25; // 250 mm closed shotcrete ring
    const Ec = 25000; // MPa
    const nuC = 0.2;

    const mesh = buildConformalTunnelMesh({
      rawPerimeterMeters: makeCirclePerimeter(R, 64),
      spanWidthM: 2 * R,
      totalHeightM: 2 * R,
      splHeightFromInvertM: R,
      overburdenDepthM: 200,
      isVertShaft: false,
      lithologyAssigner: () => ({
        lithologyName: 'Elastic Rock',
        lithologyColor: '#94a3b8',
        eModulusMpa: E,
        poissonRatio: nu,
        cohesionMpa: 1e6,
        frictionDeg: 45,
        unitWeightKnM3: 25.0,
        ucsCmMpa: 1e6,
      }),
    });

    const sol = solveFemPlaneStrain2D({
      mesh,
      overburdenDepthM: 200,
      unitWeightKnM3: 25.0,
      k0: 1.0,
      poreWaterKpa: 0,
      sigmaV_Mpa: p0,
      sigmaH_Mpa: p0,
      isVertShaft: false,
      isShaftHalfFace: false,
      shaftHalfSide: 'left_half',
      shaftMedianStatus: 'open',
      bolts: [],
      liner: {
        enabled: true,
        scope: 'full',
        thicknessM: tLiner,
        linerModulusMpa: Ec,
        ribEquivalentPressureMpa: 0,
        wireMeshRetentionMpa: 0,
        shotcreteEnabled: true,
        shotcreteScope: 'full',
        crownThicknessM: tLiner,
        wallThicknessM: tLiner,
      },
      relaxationFactorLambda: lambda,
      hoekBrownMb: 100,
      hoekBrownS: 1,
      hoekBrownA: 0.5,
      intactUcsMpa: 1e6,
    });

    // Plane-strain ground stiffness k_g = E / ((1 + nu) * R) [MPa/m]
    // Plane-strain closed circular ring membrane stiffness k_s = Ec * t / ((1 - nu_c^2) * R^2) [MPa/m]
    const kGround = E / ((1 + nu) * R);
    const kSupport = (Ec * tLiner) / ((1 - nuC * nuC) * R * R);
    const uUnsupportedMm = ((p0 * (1 + nu) * R) / E) * 1000;
    const uExpectedMm =
      lambda * uUnsupportedMm +
      ((1 - lambda) * uUnsupportedMm) / (1 + kSupport / kGround);
    const pExpectedMpa = ((1 - lambda) * p0) / (1 + kGround / kSupport);

    const crownErr = Math.abs(sol.crownDispMm - uExpectedMm) / uExpectedMm;
    const wallErr = Math.abs(sol.wallDispMm - uExpectedMm) / uExpectedMm;
    const pressErr = Math.abs(sol.solvedSupportPressureMpa - pExpectedMpa) / pExpectedMpa;

    expect(crownErr).toBeLessThanOrEqual(0.1);
    expect(wallErr).toBeLessThanOrEqual(0.1);
    expect(pressErr).toBeLessThanOrEqual(0.1);
  });

  it('6. Reports separate Crown/Wall/Invert metrics, wall convergence %, local DEM wedge disp, and vector bolt resolution', () => {
    // Verify K0 = 2.0 produces distinct crown vs wall displacements and wall-based convergence %
    const { project, location, round } = makeTestProjectAndRound({
      shape: 'horseshoe',
      k0: 2.0,
      lambda: 0.4,
      supportSystem: {
        rockBoltEnabled: true,
        rockBoltScope: 'crown_wall',
        rockBoltLengthM: 4.5,
        rockBoltDiameterMm: 25,
        rockBoltSpacingInPlaneM: 1.5,
        rockBoltSpacingPullM: 1.5,
        shotcreteEnabled: true,
        shotcreteType: 'SFRS (Steel Fiber)',
        shotcreteScope: 'crown_wall',
        shotcreteThicknessMm: 150,
        shotcreteGrade: 'M30',
        steelRibType: 'ismb',
        steelRibSpec: 'ISMB 150',
        steelRibScope: 'crown_wall',
        steelRibSpacingM: 1.2,
      },
    });
    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');

    expect(res.femBefore.crownDisplacementMm).not.toBeCloseTo(
      res.femBefore.sidewallDisplacementMm,
      1
    );
    const expectedConvPct = Number(
      (((res.femBefore.sidewallDisplacementMm * 2) / (res.spanWidthM * 1000)) * 100).toFixed(3)
    );
    expect(res.femBefore.tunnelConvergencePct).toBeCloseTo(expectedConvPct, 3);

    // DEM unit test: bolt force resolved along sliding direction + normal clamping, zero when ending inside wedge
    const polyM: MetricPoint2D[] = [
      { x: 4.0, y: 1.0 },
      { x: 4.0, y: 3.0 },
      { x: 5.5, y: 2.0 },
    ];
    const commonGeom = {
      polyM,
      pMidM: { x: 4.0, y: 2.0 },
      perimWidthM: 2.0,
      isCrownZone: false,
      isWallZone: true,
      isVertShaft: false,
      jointNormalM: { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
      slideDirM: { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
      jointFrictionDeg: 35,
    };

    const anchoredModel = parseAndBuildSupportEngineeringModel({
      supportSystem: {
        rockBoltEnabled: true,
        rockBoltScope: 'crown_wall',
        rockBoltLengthM: 4.0,
        rockBoltDiameterMm: 25,
        rockBoltSpacingInPlaneM: 1.5,
        rockBoltSpacingPullM: 1.5,
        shotcreteEnabled: false,
        wireMeshEnabled: false,
        steelRibType: 'none',
      } as any,
      equivalentRadiusM: 4.0,
      spanWidthM: 8.0,
      totalHeightM: 7.2,
      effectiveP0Mpa: 5.0,
      isVertShaft: false,
      isShaftHalfFace: false,
      shaftHalfSide: 'left_half',
      shaftMedianStatus: 'open',
    });
    anchoredModel.boltBarInputs = [
      {
        x1M: 4.0,
        y1M: 2.0,
        x2M: 8.0,
        y2M: 2.0,
        zone: 'wall',
        steelAreaM2: Math.PI * 0.0125 * 0.0125,
        steelModulusMpa: 200000,
        spacingLongM: 1.5,
        tensileCapacityKn: 250,
      },
    ];

    const fSlide = evaluateDemWedgeSupportForces({
      ...commonGeom,
      supportModel: anchoredModel,
      failureMode: 'Plane Sliding (Right Wall)',
    });
    const fGravity = evaluateDemWedgeSupportForces({
      ...commonGeom,
      supportModel: anchoredModel,
      failureMode: 'Gravity Fall (Crown)',
    });
    // Sliding includes |b.n|*tan(phi) normal clamping term, so it exceeds gravity fall for equal component projection
    expect(fSlide.boltsIntersectingCount).toBe(1);
    expect(fSlide.boltSupportKn).toBeGreaterThan(fGravity.boltSupportKn);

    // Bolt ending completely inside the wedge (x2M = 4.9 < exit at 5.5) gives ZERO anchorage resistance
    const unanchoredModel = {
      ...anchoredModel,
      boltBarInputs: [
        {
          x1M: 4.0,
          y1M: 2.0,
          x2M: 4.9,
          y2M: 2.0,
          zone: 'wall' as const,
          steelAreaM2: Math.PI * 0.0125 * 0.0125,
          steelModulusMpa: 200000,
          spacingLongM: 1.5,
          tensileCapacityKn: 250,
        },
      ],
    };
    const fShort = evaluateDemWedgeSupportForces({
      ...commonGeom,
      supportModel: unanchoredModel,
      failureMode: 'Plane Sliding (Right Wall)',
    });
    expect(fShort.boltsIntersectingCount).toBe(1);
    expect(fShort.boltSupportKn).toBe(0);
  });

  it('7. Spot bolts map to exact nearest boundary coordinates and angleDeg orientation (not panel midpoint)', () => {
    const perim = makeHorseshoePerimeter(8.0, 7.2, 3.6);
    const mesh = buildConformalTunnelMesh({
      rawPerimeterMeters: perim,
      spanWidthM: 8.0,
      totalHeightM: 7.2,
      splHeightFromInvertM: 3.6,
      overburdenDepthM: 100,
      isVertShaft: false,
      lithologyAssigner: () => ({
        lithologyName: 'Quartzite',
        lithologyColor: '#94a3b8',
        eModulusMpa: 5000,
        poissonRatio: 0.25,
        cohesionMpa: 1.5,
        frictionDeg: 35,
        unitWeightKnM3: 26,
        ucsCmMpa: 15,
      }),
    });

    // Two spot bolts placed on left_wall at distinctly different heights above invert (1.0m vs 3.4m)
    const model = parseAndBuildSupportEngineeringModel({
      supportSystem: {
        ...normalizeSupportSystemConfig(null),
        spotBoltsEnabled: true,
        spotBolts: [
          {
            id: 'sb-low',
            label: 'SB-LOW',
            panel: 'left_wall',
            u: 0.5,
            v: 0.85,
            pullMeter: 1.5,
            xMeters: -4.0,
            yMeters: 1.0,
            lengthM: 4.0,
            angleDeg: 90,
          },
          {
            id: 'sb-high',
            label: 'SB-HIGH',
            panel: 'left_wall',
            u: 0.5,
            v: 0.15,
            pullMeter: 1.5,
            xMeters: -4.0,
            yMeters: 3.4,
            lengthM: 4.0,
            angleDeg: 45,
          },
        ],
      },
      equivalentRadiusM: 4.0,
      spanWidthM: 8.0,
      totalHeightM: 7.2,
      effectiveP0Mpa: 4.0,
      isVertShaft: false,
      isShaftHalfFace: false,
      shaftHalfSide: 'right_half',
      shaftMedianStatus: 'closed',
      meshDomain: mesh,
    });

    expect(model.boltBarInputs).toHaveLength(2);
    const low = model.boltBarInputs.find((b) => b.label === 'SB-LOW')!;
    const high = model.boltBarInputs.find((b) => b.label === 'SB-HIGH')!;
    expect(low.isSpotBolt).toBe(true);
    expect(high.isSpotBolt).toBe(true);
    // Low bolt collar sits ~2.4 m below high bolt collar (matching yMeters 1.0 vs 3.4)
    expect(high.y1M - low.y1M).toBeGreaterThan(1.5);
    // Low bolt at 90° is essentially horizontal outward; high bolt at 45° tilts noticeably upward
    expect(Math.abs(low.y2M - low.y1M)).toBeLessThan(0.5);
    expect(high.y2M - high.y1M).toBeGreaterThan(1.5);
  });

  it('8. Stale protectionSupportEnabled=true with sub-toggles false emits zero phantom support and NO SUPPORT CONFIGURED', () => {
    const { project, location, round } = makeTestProjectAndRound({
      supportSystem: {
        rockBoltEnabled: false,
        rockBoltsEnabled: false,
        shotcreteEnabled: false,
        wireMeshEnabled: false,
        latticeGirderEnabled: false,
        ismbEnabled: false,
        steelRibType: 'none',
        spotBoltsEnabled: false,
        protectionSupportEnabled: true,
        forepolingEnabled: false,
        pipeRoofingEnabled: false,
        groutingEnabled: false,
      },
    });
    const res = runCompleteFemDemAnalysis(project, location, round, 'TUNNEL');

    expect(res.supportBreakdown.isSupportConfirmedInstalled).toBe(false);
    expect(res.supportBreakdown.activeSystemsSummary).toHaveLength(0);
    expect(res.combinedInteraction.combinedStabilityStatusAfter).toBe('NO SUPPORT CONFIGURED');
    expect(res.detailedEngineeringReport.criticalityDiagnosis.overallStatus).toBe(
      'NO SUPPORT CONFIGURED'
    );
    expect(res.detailedEngineeringReport.criticalityDiagnosis.needsAction).toBe(true);
    expect(res.femAfter.internalSupportPressureMpa).toBe(0);
    expect(res.femAfter.crownDisplacementMm).toBe(res.femBefore.crownDisplacementMm);
  });

  it('9. normalizeSupportSystemConfig keeps 2D/3D/FEM alias fields and scopes synchronized', () => {
    const norm = normalizeSupportSystemConfig({
      rockBoltEnabled: true,
      rockBoltScope: 'crown',
      rockBoltSpacingInPlaneM: 1.2,
      rockBoltSpacingPullM: 1.4,
      shotcreteEnabled: true,
      shotcreteScope: 'crown_wall',
      shotcreteThicknessMm: 150,
      wireMeshEnabled: true,
      wireMeshScope: 'full',
      steelRibType: 'ismb',
      steelRibSpec: 'ISMB 200',
      steelRibSpacingM: 0.8,
      protectionSupportEnabled: true,
      forepolingEnabled: false,
      pipeRoofingEnabled: false,
      groutingEnabled: false,
    });

    expect(norm.rockBoltsEnabled).toBe(true);
    expect(norm.rockBoltEnabled).toBe(true);
    expect(norm.rockBoltScope).toBe('crown_only');
    expect(norm.rockBoltInPlaneSpacingM).toBe(1.2);
    expect(norm.rockBoltLongitudinalSpacingM).toBe(1.4);
    expect(norm.shotcreteCrownThicknessMm).toBe(150);
    expect(norm.shotcreteThicknessMm).toBe(150);
    expect(norm.shotcreteScope).toBe('crown_and_wall');
    expect(isWallIncludedSupportScope(norm.shotcreteScope)).toBe(true);
    expect(norm.wireMeshScope).toBe('full');
    expect(isWallIncludedSupportScope(norm.wireMeshScope)).toBe(true);
    expect(norm.ismbEnabled).toBe(true);
    expect(norm.latticeGirderEnabled).toBe(false);
    expect(norm.ismbSpec).toBe('ISMB 200');
    expect(norm.ismbSpacingM).toBe(0.8);
    expect(norm.protectionSupportEnabled).toBe(false);
  });
});
