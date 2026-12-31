import {
  FieldExcavationRound,
  FieldPoint2D,
  FieldSupportSystemConfig,
  FieldTunnelLocationItem,
  normalizeSupportSystemConfig,
} from './fieldMappingEngine';
import {
  FemBoltBarInput,
  FemLinerInput,
  FemStageSolution,
  MetricPoint2D,
  TunnelMeshDomain,
  pointInPolygon2D,
  segmentsIntersect2D,
  solveFemPlaneStrain2D,
} from './femDemSolver2D';

export interface FemDemInputDerivationStep {
  stepNumber: number;
  title: string;
  loggedBasis: string;
  formula: string;
  substitutedCalc: string;
  outputSummary: string;
}

export interface FemDemNumericalModelStep {
  stageName: string;
  solverMethod: string;
  liveConfiguration: string;
  mathematicalLaw: string;
  computedOutcome: string;
}

export interface FemDemSupportRelationDetail {
  key:
    | 'rock_bolts'
    | 'spot_bolts'
    | 'shotcrete'
    | 'wire_mesh'
    | 'ribs_lattice'
    | 'forepoling_grouting';
  name: string;
  active: boolean;
  specSummary: string;
  pressureLabel: string;
  stiffnessLabel: string;
  demContributionLabel: string;
  calculationFormula: string;
  femMechanism: string;
  demMechanism: string;
}

export interface FemDemVerificationCheck {
  id: string;
  criterion: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  measuredValue: string;
  targetCriterion: string;
  verificationMethod: string;
}

export interface FemDemCriticalityReason {
  code: string;
  title: string;
  severity: 'CRITICAL' | 'MODERATE' | 'INFO';
  calculatedFormula: string;
  explanation: string;
}

export interface FemDemCriticalityDiagnosis {
  needsAction: boolean;
  overallStatus:
    | 'CRITICAL INSTABILITY'
    | 'MARGINAL / YIELDING'
    | 'NO SUPPORT CONFIGURED'
    | 'STABLE';
  targetFos: number;
  currentFemFos: number;
  currentDemFos: number | null;
  invertMinFos: number | null;
  governingMode:
    | 'CONTINUUM_FEM'
    | 'DISCONTINUUM_DEM'
    | 'BOTH_FEM_DEM'
    | 'INVERT_CLOSURE'
    | 'STABLE';
  requiredAdditionalConfinementMpa: number;
  requiredAdditionalDemForceKn: number;
  reasons: FemDemCriticalityReason[];
}

export interface FemDemSupportUpgradeDelta {
  element: string;
  currentSpec: string;
  recommendedSpec: string;
  engineeringReason: string;
}

export interface FemDemRecommendedSupportPlan {
  summaryLabel: string;
  recommendedConfig: FieldSupportSystemConfig;
  changesList: FemDemSupportUpgradeDelta[];
  verifiedFemFos: number;
  verifiedDemFos: number | null;
  verifiedMaxDispMm: number;
  verifiedCrownDispMm: number;
  verifiedPlasticDepthM: number;
  verifiedTotalPressureMpa: number;
  verifiedStiffnessMpaPerM: number;
  achievesTargetFos: boolean;
  targetFos: number;
  verificationNote: string;
}

export interface FemDemDetailedEngineeringReport {
  inputDerivationSteps: FemDemInputDerivationStep[];
  numericalModelingSteps: FemDemNumericalModelStep[];
  supportRelations: FemDemSupportRelationDetail[];
  verificationChecks: FemDemVerificationCheck[];
  criticalityDiagnosis: FemDemCriticalityDiagnosis;
  recommendedSupport: FemDemRecommendedSupportPlan | null;
}

export interface ParsedSupportEngineeringModel {
  sup: FieldSupportSystemConfig;
  activeSystemsSummary: string[];
  isSupportConfirmedInstalled: boolean;
  rockBoltsActive: boolean;
  rockBoltScopeNorm: 'crown_only' | 'crown_wall' | 'full';
  boltLenM: number;
  boltSpInM: number;
  boltSpLongM: number;
  boltDiaMm: number;
  boltAreaM2: number;
  boltFyMpa: number;
  boltTensileCapKn: number;
  rockBoltsPressureMpa: number;
  rockBoltsStiffnessMpaPerM: number;
  spotBoltsCount: number;
  spotBoltsTotalCapKn: number;
  spotBoltsPressureMpa: number;
  shotcreteScopeNorm: 'crown_only' | 'crown_wall' | 'full';
  shotcreteCrownThickMm: number;
  shotcreteWallThickMm: number;
  shotcreteThickMm: number;
  fckShotcreteMpa: number;
  ecShotcreteMpa: number;
  shotcreteShearMpa: number;
  closedRingFactor: number;
  shotcretePressureMpa: number;
  shotcretePressureCrownMpa: number;
  shotcretePressureWallMpa: number;
  shotcreteStiffnessMpaPerM: number;
  wireMeshScopeNorm: 'crown_only' | 'crown_wall' | 'full';
  wireMeshLayers: number;
  wireMeshAreaM2PerM: number;
  wireMeshTensileKnPerM: number;
  wireMeshRetentionKpa: number;
  wireMeshStiffnessMpaPerM: number;
  latticeActive: boolean;
  ismbActive: boolean;
  ribScopeNorm: 'crown_only' | 'crown_wall' | 'full';
  steelSetOrLatticePressureMpa: number;
  steelSetOrLatticeStiffnessMpaPerM: number;
  ribAxialEAMpaM: number;
  ribFlexuralEIMpaM3: number;
  ribShearAreaM2PerM: number;
  ribShearCapKnPerM: number;
  forepolingOrCanopyPressureMpa: number;
  totalMaxSupportPressureMpa: number;
  totalSupportStiffnessMpaPerM: number;
  effectiveSupportPressureMpa: number;
  boltBarInputs: FemBoltBarInput[];
  linerInput: FemLinerInput;
}

export function normSupportScope(sc?: string): 'crown_only' | 'crown_wall' | 'full' {
  if (sc === 'crown_only' || sc === 'crown') return 'crown_only';
  if (sc === 'full') return 'full';
  return 'crown_wall';
}

export function parseAndBuildSupportEngineeringModel(params: {
  supportSystem?: FieldSupportSystemConfig;
  pullLengthMeters?: number;
  equivalentRadiusM: number;
  spanWidthM: number;
  totalHeightM: number;
  effectiveP0Mpa: number;
  isVertShaft: boolean;
  isShaftHalfFace: boolean;
  shaftHalfSide: 'left_half' | 'right_half';
  shaftMedianStatus: 'open' | 'closed';
  meshDomain?: TunnelMeshDomain;
}): ParsedSupportEngineeringModel {
  const {
    supportSystem,
    pullLengthMeters = 3.0,
    equivalentRadiusM,
    spanWidthM,
    totalHeightM,
    effectiveP0Mpa,
    isVertShaft,
    isShaftHalfFace,
    shaftHalfSide,
    shaftMedianStatus,
    meshDomain,
  } = params;

  const sup: FieldSupportSystemConfig = normalizeSupportSystemConfig(supportSystem);
  const activeSystemsSummary: string[] = [];

  const rockBoltsActive = Boolean(
    sup.rockBoltsEnabled || sup.rockBoltEnabled || sup.soilNailsEnabled
  );
  const rockBoltScopeNorm = normSupportScope(sup.rockBoltScope);
  const boltLenM = Math.max(1.5, Number(sup.rockBoltLengthM || sup.soilNailLengthM || 4.0));
  const boltSpInM = Math.max(
    0.5,
    Number(sup.rockBoltInPlaneSpacingM || sup.rockBoltSpacingInPlaneM || sup.soilNailSpacingM || 1.5)
  );
  const boltSpLongM = Math.max(
    0.5,
    Number(sup.rockBoltLongitudinalSpacingM || sup.rockBoltSpacingPullM || sup.soilNailSpacingM || 1.5)
  );
  const boltTypeLower = (sup.rockBoltType || sup.soilNailType || '').toLowerCase();
  const parsedBoltDiaMm = Number(
    sup.rockBoltDiameterMm ||
      (boltTypeLower.match(/(\d{2})\s*mm/)?.[1] ?? 0) ||
      (boltTypeLower.includes('32') ? 32 : boltTypeLower.includes('20') ? 20 : 25)
  );
  const boltDiaMm = Math.max(16, Math.min(45, parsedBoltDiaMm || 25));
  const boltAreaM2 = Math.PI * Math.pow(boltDiaMm / 2000, 2);
  const boltFyMpa =
    boltTypeLower.includes('sda') ||
    boltTypeLower.includes('ibo') ||
    boltTypeLower.includes('swellex')
      ? 550
      : 500;
  const boltTensileCapKn = Math.max(120, Math.round(boltAreaM2 * boltFyMpa * 1000));

  let rockBoltsPressureMpa = 0;
  let rockBoltsStiffnessMpaPerM = 0;
  if (rockBoltsActive) {
    const boltCapacityMn = boltTensileCapKn / 1000;
    rockBoltsPressureMpa = boltCapacityMn / (boltSpInM * boltSpLongM);
    const steelModulusMpa = 200000;
    rockBoltsStiffnessMpaPerM =
      (steelModulusMpa * boltAreaM2) / (boltLenM * boltSpInM * boltSpLongM);
    activeSystemsSummary.push(
      sup.soilNailsEnabled
        ? `Soil Nails ${sup.soilNailType || `Ø${boltDiaMm}mm`} L=${boltLenM}m @ ${boltSpInM}×${boltSpLongM}m`
        : `Systematic Bolts (${sup.rockBoltType || `Ø${boltDiaMm}mm Grouted`}) L=${boltLenM}m @ ${boltSpInM}×${boltSpLongM}m`
    );
  }

  let spotBoltsPressureMpa = 0;
  let spotBoltsTotalCapKn = 0;
  const spotBoltsList = sup.spotBolts || [];
  const spotBoltsCount = sup.spotBoltsEnabled ? spotBoltsList.length : 0;
  if (sup.spotBoltsEnabled && spotBoltsCount > 0) {
    spotBoltsTotalCapKn = spotBoltsList.reduce((acc, sb) => {
      const d = sb.diameterMm || 25;
      const fy = sb.gradeMpa || 500;
      const cap = sb.tensileCapacityKn || (Math.PI * Math.pow(d / 1000, 2) / 4) * (fy * 1000);
      return acc + cap;
    }, 0);
    const tunnelPerimM = isVertShaft
      ? Math.PI * spanWidthM
      : spanWidthM * 2 + totalHeightM;
    const pullLenM = Math.max(1.0, pullLengthMeters || 3.0);
    const addedPressureMpa = spotBoltsTotalCapKn / Math.max(1, tunnelPerimM * pullLenM * 1000);
    spotBoltsPressureMpa = Number(
      Math.min(0.14, Math.max(0.015 * spotBoltsCount, addedPressureMpa)).toFixed(3)
    );
    activeSystemsSummary.push(
      isVertShaft
        ? `${spotBoltsCount} Radial Shaft Spot Bolt(s) (${Math.round(spotBoltsTotalCapKn)} kN cap)`
        : `${spotBoltsCount} Targeted Spot Bolt(s) (${Math.round(spotBoltsTotalCapKn)} kN cap)`
    );
  }

  // Shotcrete (Crown & Wall Thickness + SFRS / PP Fibre / Plain EFNARC properties)
  const shotcreteScopeNorm = normSupportScope(sup.shotcreteScope);
  const rawScCrownMm = Number(sup.shotcreteCrownThicknessMm ?? sup.shotcreteThicknessMm ?? 0);
  const shotcreteCrownThickMm = sup.shotcreteEnabled
    ? Math.max(0, rawScCrownMm > 0 ? rawScCrownMm : Number(sup.shotcreteThicknessMm || 0))
    : 0;
  const rawScWallMm = Number(sup.shotcreteWallThicknessMm ?? 0);
  const shotcreteWallThickMm = sup.shotcreteEnabled
    ? shotcreteScopeNorm === 'crown_only' && !isVertShaft
      ? 0
      : Math.max(0, rawScWallMm > 0 ? rawScWallMm : shotcreteCrownThickMm)
    : 0;
  const shotcreteThickMm = Math.max(shotcreteCrownThickMm, shotcreteWallThickMm);

  const scTypeLower = (sup.shotcreteType || 'SFRS').toLowerCase();
  const isSfrs = scTypeLower.includes('sfrs') || scTypeLower.includes('steel');
  const isPpFibre = scTypeLower.includes('pp') || scTypeLower.includes('poly');
  const fckShotcreteMpa = isSfrs ? 35 : isPpFibre ? 30 : 25;
  const ecShotcreteMpa = isSfrs ? 28000 : isPpFibre ? 26000 : 24000;
  const shotcreteFiberFactor = isSfrs ? 1.35 : isPpFibre ? 1.15 : 1.0;
  // Direct/punching shear strength τ_sc = 0.22 * sqrt(f_ck) * fiberFactor (EFNARC / EN 1992-1-1)
  const shotcreteShearMpa = Number(
    (0.22 * Math.sqrt(fckShotcreteMpa) * shotcreteFiberFactor).toFixed(3)
  );
  const nuC = 0.2;
  const closedRingFactor =
    (isVertShaft && (!isShaftHalfFace || shaftMedianStatus === 'closed')) ||
    shotcreteScopeNorm === 'full'
      ? 1.0
      : 1.0;

  const computeThickCylinderPressure = (tcM: number) => {
    if (tcM <= 0) return 0;
    const innerR = Math.max(0.4, equivalentRadiusM - tcM);
    return (
      0.5 *
      fckShotcreteMpa *
      (1 - (innerR * innerR) / (equivalentRadiusM * equivalentRadiusM))
    );
  };
  const computeThickCylinderStiffness = (tcM: number) => {
    if (tcM <= 0) return 0;
    const innerR = Math.max(0.4, equivalentRadiusM - tcM);
    const r2_tc2 = equivalentRadiusM * equivalentRadiusM - innerR * innerR;
    return (
      (ecShotcreteMpa * r2_tc2) /
      ((1 + nuC) *
        ((1 - 2 * nuC) * equivalentRadiusM * equivalentRadiusM + innerR * innerR) *
        equivalentRadiusM)
    );
  };

  let shotcretePressureMpa = 0;
  let shotcretePressureCrownMpa = 0;
  let shotcretePressureWallMpa = 0;
  let shotcreteStiffnessMpaPerM = 0;
  if (sup.shotcreteEnabled && shotcreteThickMm > 0) {
    const tcCrownM = shotcreteCrownThickMm / 1000;
    const tcWallM = shotcreteWallThickMm / 1000;
    shotcretePressureCrownMpa = computeThickCylinderPressure(tcCrownM);
    shotcretePressureWallMpa = computeThickCylinderPressure(tcWallM);
    shotcretePressureMpa =
      shotcreteScopeNorm === 'crown_only' && !isVertShaft
        ? shotcretePressureCrownMpa
        : Math.max(shotcretePressureCrownMpa, (shotcretePressureCrownMpa + shotcretePressureWallMpa) * 0.5);
    shotcreteStiffnessMpaPerM = computeThickCylinderStiffness(
      shotcreteScopeNorm === 'crown_only' && !isVertShaft ? tcCrownM : (tcCrownM + tcWallM) * 0.5
    );
    activeSystemsSummary.push(
      isVertShaft
        ? `${sup.shotcreteType || 'SFRS'} Circular Shaft Ring ${shotcreteCrownThickMm}mm`
        : shotcreteScopeNorm === 'crown_only'
        ? `${sup.shotcreteType || 'SFRS'} Shotcrete ${shotcreteCrownThickMm}mm (Crown)`
        : shotcreteScopeNorm === 'full'
        ? `${sup.shotcreteType || 'SFRS'} Shotcrete ${shotcreteCrownThickMm}mm C / ${shotcreteWallThickMm}mm W (Full Ring)`
        : `${sup.shotcreteType || 'SFRS'} Shotcrete ${shotcreteCrownThickMm}mm C / ${shotcreteWallThickMm}mm W`
    );
  }

  // Wire Mesh: adds ZERO continuum FEM stiffness (EA=0, EI=0); provides skin tensile retention in DEM only
  const wireMeshScopeNorm = normSupportScope(sup.wireMeshScope);
  let wireMeshRetentionKpa = 0;
  const wireMeshStiffnessMpaPerM = 0;
  let wireMeshAreaM2PerM = 0;
  let wireMeshTensileKnPerM = 0;
  let wireMeshLayers = 1;
  if (sup.wireMeshEnabled) {
    const wmRaw = (sup.wireMeshType || 'Welded Wire Mesh 100×100×4.5mm').toLowerCase();
    wireMeshLayers =
      Number((sup as { wireMeshLayers?: number }).wireMeshLayers) >= 2 ||
      wmRaw.includes('2 layer') ||
      wmRaw.includes('double')
        ? 2
        : 1;
    const gridMatch = wmRaw.match(/(\d{2,3})\s*[x×]\s*(\d{2,3})\s*[x×]\s*(\d+(?:\.\d+)?)/);
    const kgMatch = wmRaw.match(/(\d+(?:\.\d+)?)\s*kg/);
    if (gridMatch) {
      const pitchMm = Math.max(50, Math.min(300, Number(gridMatch[1]) || 100));
      const wireDiaMm = Math.max(3.0, Math.min(12.0, Number(gridMatch[3]) || 4.5));
      const barsPerM = 1000 / pitchMm;
      wireMeshAreaM2PerM = barsPerM * Math.PI * Math.pow(wireDiaMm / 2000, 2) * wireMeshLayers;
    } else if (kgMatch) {
      wireMeshAreaM2PerM = (Number(kgMatch[1]) / 7850) * 0.5 * wireMeshLayers;
    } else {
      wireMeshAreaM2PerM = (1000 / 100) * Math.PI * Math.pow(4.5 / 2000, 2) * wireMeshLayers;
    }
    wireMeshTensileKnPerM = wireMeshAreaM2PerM * 500000;
    wireMeshRetentionKpa = wireMeshTensileKnPerM / Math.max(1.0, equivalentRadiusM);
    activeSystemsSummary.push(
      isVertShaft
        ? `360° Shaft Wall Wire Mesh (${sup.wireMeshType || 'Welded 100×100×4.5mm'})`
        : `Wire Mesh (${sup.wireMeshType || 'Welded 100×100×4.5mm'}${wireMeshLayers > 1 ? ' ×2 Layers' : ''}, ${
            wireMeshScopeNorm === 'crown_only'
              ? 'Crown'
              : wireMeshScopeNorm === 'full'
              ? 'Full Ring'
              : 'Crown+Wall'
          })`
    );
  }

  // Steel Sets: Lattice Girder & ISMB / HEB Steel Ribs (IS 808 / EN 1993-1-1 section EA, EI, shear area A_v)
  const latticeActive = Boolean(sup.latticeGirderEnabled || sup.steelRibType === 'lattice_girder');
  const ismbActive = Boolean(sup.ismbEnabled || sup.steelRibType === 'ismb');
  const ribScopeNorm = isVertShaft
    ? 'full'
    : normSupportScope((sup as { steelRibScope?: string }).steelRibScope || 'crown_wall');
  let steelSetOrLatticePressureMpa = 0;
  let steelSetOrLatticeStiffnessMpaPerM = 0;
  let ribAxialEAMpaM = 0;
  let ribFlexuralEIMpaM3 = 0;
  let ribShearAreaM2PerM = 0;
  let ribShearCapKnPerM = 0;
  let eqSteelThicknessM = 0;

  if (latticeActive) {
    const lgSpec = (sup.latticeGirderSpec || '3-Bar LG').toLowerCase();
    const lgSpM = Math.max(0.4, Number(sup.latticeGirderSpacingM || sup.steelRibSpacingM || 1.2));
    const is4Bar = lgSpec.includes('4-bar') || lgSpec.includes('4 bar');
    const lgAreaM2 = is4Bar ? 0.00184 : 0.00126;
    const lgIM4 = is4Bar ? 1.85e-5 : 1.05e-5;
    // Shear area from twin diagonal truss bars resisting transverse shear (A_v = 4 * A_diag * sin(45 deg))
    const lgAvM2 = is4Bar ? 0.00032 : 0.00022;
    const lgFyMpa = 500;
    const lgP = (lgAreaM2 * lgFyMpa) / (lgSpM * Math.max(1.5, equivalentRadiusM));
    steelSetOrLatticePressureMpa += lgP;
    steelSetOrLatticeStiffnessMpaPerM +=
      (200000 * lgAreaM2) / (lgSpM * Math.pow(Math.max(1.5, equivalentRadiusM), 2));
    ribAxialEAMpaM += (200000 * lgAreaM2) / lgSpM;
    ribFlexuralEIMpaM3 += (200000 * lgIM4) / lgSpM;
    ribShearAreaM2PerM += lgAvM2 / lgSpM;
    // Von Mises pure shear capacity of one cross-section plane per m tunnel advance: (A_v * f_y / sqrt(3)) / S
    ribShearCapKnPerM += (lgAvM2 * ((lgFyMpa * 1000) / Math.sqrt(3))) / lgSpM;
    eqSteelThicknessM += lgAreaM2 / lgSpM;
    activeSystemsSummary.push(
      isVertShaft
        ? `Circular Lattice Girder Ring (${sup.latticeGirderSpec || '3-Bar LG'}) @ ${lgSpM}m c/c`
        : `Lattice Girder (${sup.latticeGirderSpec || '3-Bar LG'}) @ ${lgSpM}m c/c`
    );
  }
  if (ismbActive) {
    const ismbSpec = (sup.ismbSpec || sup.steelRibSpec || 'ISMB 150').toLowerCase();
    const ismbSpM = Math.max(0.4, Number(sup.ismbSpacingM || sup.steelRibSpacingM || 1.0));
    // IS 808 / EN 1993-1-1 rolled section properties: A (m²), I_x (m⁴), and web shear area A_v = h * t_w (m²)
    const ismbProps = ismbSpec.includes('300')
      ? { a: 0.00562, i: 8.6e-5, av: 0.00231 }
      : ismbSpec.includes('250')
      ? { a: 0.00476, i: 5.13e-5, av: 0.001725 }
      : ismbSpec.includes('225')
      ? { a: 0.00397, i: 3.44e-5, av: 0.001463 }
      : ismbSpec.includes('200')
      ? { a: 0.00323, i: 2.23e-5, av: 0.00114 }
      : ismbSpec.includes('175')
      ? { a: 0.00246, i: 1.27e-5, av: 0.000963 }
      : ismbSpec.includes('heb 200')
      ? { a: 0.00781, i: 5.7e-5, av: 0.00248 }
      : ismbSpec.includes('heb 160')
      ? { a: 0.00543, i: 2.49e-5, av: 0.00176 }
      : { a: 0.0019, i: 7.26e-6, av: 0.00072 };
    const ismbFyMpa = 250;
    const ismbP = (ismbProps.a * ismbFyMpa) / (ismbSpM * Math.max(1.5, equivalentRadiusM));
    steelSetOrLatticePressureMpa += ismbP;
    steelSetOrLatticeStiffnessMpaPerM +=
      (200000 * ismbProps.a) / (ismbSpM * Math.pow(Math.max(1.5, equivalentRadiusM), 2));
    ribAxialEAMpaM += (200000 * ismbProps.a) / ismbSpM;
    ribFlexuralEIMpaM3 += (200000 * ismbProps.i) / ismbSpM;
    ribShearAreaM2PerM += ismbProps.av / ismbSpM;
    ribShearCapKnPerM += (ismbProps.av * ((ismbFyMpa * 1000) / Math.sqrt(3))) / ismbSpM;
    eqSteelThicknessM += ismbProps.a / ismbSpM;
    activeSystemsSummary.push(
      isVertShaft
        ? `Circular Steel Curb Ring (${sup.ismbSpec || sup.steelRibSpec || 'ISMB 150'}) @ ${ismbSpM}m c/c`
        : `Steel Rib (${sup.ismbSpec || sup.steelRibSpec || 'ISMB 150'}) @ ${ismbSpM}m c/c${
            ribScopeNorm === 'full' ? ' (Full Ring)' : ''
          }`
    );
  }

  let forepolingOrCanopyPressureMpa = 0;
  if (sup.pipeRoofingEnabled === true) {
    forepolingOrCanopyPressureMpa += 0.18;
    activeSystemsSummary.push(`Pipe Roofing Ø${sup.pipeRoofingDiameterMm || 114}mm Canopy`);
  }
  if (sup.forepolingEnabled === true) {
    forepolingOrCanopyPressureMpa += 0.1;
    activeSystemsSummary.push(`Forepoling Ø${sup.forepolingDiameterMm || 32}mm Spiles`);
  }
  if (sup.groutingEnabled === true) {
    forepolingOrCanopyPressureMpa += 0.08;
    activeSystemsSummary.push(`Consolidation Grouting (${sup.groutingPressureBar || 15} bar)`);
  }

  const totalMaxSupportPressureMpa = Number(
    (
      rockBoltsPressureMpa +
      spotBoltsPressureMpa +
      shotcretePressureMpa +
      steelSetOrLatticePressureMpa +
      forepolingOrCanopyPressureMpa
    ).toFixed(3)
  );

  const totalSupportStiffnessMpaPerM = Number(
    (
      rockBoltsStiffnessMpaPerM +
      shotcreteStiffnessMpaPerM +
      steelSetOrLatticeStiffnessMpaPerM
    ).toFixed(1)
  );

  const isSupportConfirmedInstalled = activeSystemsSummary.length > 0;
  // Replaced empirical 0.58/0.65/0.85 clamp; overwritten by actual solved FEM Stage (c) support pressure
  const effectiveSupportPressureMpa = 0;

  // Build bolt bar vectors on boundary edges if meshDomain is provided
  const boltBarInputs: FemBoltBarInput[] = [];
  if (meshDomain && rockBoltsActive) {
    const edgesSupported = meshDomain.boundaryEdges.filter((ed) => {
      if (isVertShaft && isShaftHalfFace && rockBoltScopeNorm === 'crown_only') {
        if (shaftHalfSide === 'right_half' && ed.midM.x < -0.05) return false;
        if (shaftHalfSide === 'left_half' && ed.midM.x > 0.05) return false;
      }
      if (!isVertShaft) {
        if (rockBoltScopeNorm !== 'full' && ed.isInvert) return false;
        if (rockBoltScopeNorm === 'crown_only' && !ed.isCrown) return false;
      }
      return true;
    });

    let arcAcc = boltSpInM * 0.45;
    for (const ed of edgesSupported) {
      arcAcc += ed.lenM;
      if (arcAcc >= boltSpInM) {
        arcAcc = 0;
        const outX = -ed.nxIntoVoid;
        const outY = -ed.nyIntoVoid;
        boltBarInputs.push({
          x1M: ed.midM.x,
          y1M: ed.midM.y,
          x2M: ed.midM.x + outX * boltLenM,
          y2M: ed.midM.y + outY * boltLenM,
          zone: ed.isCrown ? 'crown' : 'wall',
          steelAreaM2: boltAreaM2,
          steelModulusMpa: 200000,
          spacingLongM: boltSpLongM,
          tensileCapacityKn: boltTensileCapKn,
        });
      }
    }
  }

  if (meshDomain && sup.spotBoltsEnabled && spotBoltsList.length > 0) {
    for (const sb of spotBoltsList) {
      let candEdges = meshDomain.boundaryEdges;
      if (!isVertShaft) {
        if (sb.panel === 'crown') {
          const filtered = meshDomain.boundaryEdges.filter((e) => e.isCrown);
          if (filtered.length > 0) candEdges = filtered;
        } else if (sb.panel === 'left_wall') {
          const filtered = meshDomain.boundaryEdges.filter((e) => e.midM.x < 0 && !e.isInvert);
          if (filtered.length > 0) candEdges = filtered;
        } else if (sb.panel === 'right_wall') {
          const filtered = meshDomain.boundaryEdges.filter((e) => e.midM.x > 0 && !e.isInvert);
          if (filtered.length > 0) candEdges = filtered;
        }
      }

      // Map Support System coordinates into meshDomain centered frame:
      // - Tunnel: xMeters/offsetMeters in [-W/2, +W/2], yMeters/heightAboveInvertM in [0, H] above invert (-totalHeightM/2)
      // - Vertical Shaft: xMeters = R*sin(az) (East +X), yMeters = R*cos(az) (North +Y) centered at (0,0)
      const rawX =
        typeof sb.xMeters === 'number' && Number.isFinite(sb.xMeters)
          ? sb.xMeters
          : typeof sb.offsetMeters === 'number' && Number.isFinite(sb.offsetMeters)
          ? sb.offsetMeters
          : 0;
      const rawY =
        typeof sb.yMeters === 'number' && Number.isFinite(sb.yMeters)
          ? sb.yMeters
          : typeof sb.heightAboveInvertM === 'number' && Number.isFinite(sb.heightAboveInvertM)
          ? sb.heightAboveInvertM
          : isVertShaft
          ? 0
          : totalHeightM * 0.5;
      const targetX = rawX;
      const targetY = isVertShaft ? rawY : -totalHeightM * 0.5 + rawY;

      let targetEdge = candEdges[0] || meshDomain.boundaryEdges[0];
      let bestDistSq = Infinity;
      for (const ed of candEdges) {
        const dx = ed.midM.x - targetX;
        const dy = ed.midM.y - targetY;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          targetEdge = ed;
        }
      }

      if (targetEdge) {
        const d = sb.diameterMm || 25;
        const fy = sb.gradeMpa || 500;
        const capKn = sb.tensileCapacityKn || (Math.PI * Math.pow(d / 1000, 2) / 4) * (fy * 1000);
        const sbL = Math.max(1.5, sb.lengthM || boltLenM);

        // Orient bolt along outward rock normal, tilted by (90° - angleDeg) along upward wall tangent
        const nxOut = -targetEdge.nxIntoVoid;
        const nyOut = -targetEdge.nyIntoVoid;
        let tx = -nyOut;
        let ty = nxOut;
        if (!isVertShaft && ty < 0) {
          tx = -tx;
          ty = -ty;
        }
        const clampedAngleDeg = Math.max(
          15,
          Math.min(90, typeof sb.angleDeg === 'number' && Number.isFinite(sb.angleDeg) ? sb.angleDeg : 90)
        );
        const tiltRad = ((90 - clampedAngleDeg) * Math.PI) / 180;
        let dirX = nxOut * Math.cos(tiltRad) + tx * Math.sin(tiltRad);
        let dirY = nyOut * Math.cos(tiltRad) + ty * Math.sin(tiltRad);
        const dirLen = Math.hypot(dirX, dirY) || 1;
        dirX /= dirLen;
        dirY /= dirLen;
        // Guarantee bolt always penetrates outward into rock mass (never into excavation void)
        if (dirX * nxOut + dirY * nyOut < 0.15) {
          dirX = nxOut;
          dirY = nyOut;
        }

        boltBarInputs.push({
          x1M: targetEdge.midM.x,
          y1M: targetEdge.midM.y,
          x2M: targetEdge.midM.x + dirX * sbL,
          y2M: targetEdge.midM.y + dirY * sbL,
          zone: targetEdge.isCrown ? 'crown' : 'wall',
          steelAreaM2: Math.PI * Math.pow(d / 2000, 2),
          steelModulusMpa: 200000,
          spacingLongM: 1.0,
          tensileCapacityKn: capKn,
          isSpotBolt: true,
          label: sb.label,
        });
      }
    }
  }

  const hasStructuralLiner =
    Boolean(sup.shotcreteEnabled && shotcreteThickMm > 0) ||
    latticeActive ||
    ismbActive;

  const shotcreteCrownM = shotcreteCrownThickMm / 1000;
  const shotcreteWallM = shotcreteWallThickMm / 1000;
  const scAxialCrown = sup.shotcreteEnabled ? ecShotcreteMpa * shotcreteCrownM : 0;
  const scAxialWall = sup.shotcreteEnabled ? ecShotcreteMpa * shotcreteWallM : 0;
  const scFlexCrown = sup.shotcreteEnabled ? (scAxialCrown * shotcreteCrownM * shotcreteCrownM) / 12 : 0;
  const scFlexWall = sup.shotcreteEnabled ? (scAxialWall * shotcreteWallM * shotcreteWallM) / 12 : 0;
  const totalCompositeEA = scAxialCrown + ribAxialEAMpaM;
  const totalThicknessM = Math.max(0, shotcreteCrownM + eqSteelThicknessM);
  const compositeModulusMpa =
    totalThicknessM > 1e-5 ? Math.min(200000, totalCompositeEA / totalThicknessM) : ecShotcreteMpa;

  const linerInput: FemLinerInput = {
    enabled: isSupportConfirmedInstalled && hasStructuralLiner,
    scope: isVertShaft ? 'full' : shotcreteScopeNorm,
    thicknessM: totalThicknessM,
    linerModulusMpa: compositeModulusMpa,
    ribEquivalentPressureMpa: steelSetOrLatticePressureMpa,
    wireMeshRetentionMpa: 0,
    crownThicknessM: shotcreteCrownM,
    wallThicknessM: shotcreteWallM,
    shotcreteEnabled: Boolean(sup.shotcreteEnabled && shotcreteThickMm > 0),
    shotcreteScope: isVertShaft ? 'full' : shotcreteScopeNorm,
    shotcretePressureCrownMpa,
    shotcretePressureWallMpa,
    wireMeshEnabled: Boolean(sup.wireMeshEnabled),
    wireMeshScope: isVertShaft ? 'full' : wireMeshScopeNorm,
    wireMeshStiffnessMpaPerM: 0,
    ribScope: ribScopeNorm,
    ribStiffnessMpaPerM: steelSetOrLatticeStiffnessMpaPerM,
    forepolingPressureCrownMpa: forepolingOrCanopyPressureMpa,
    shotcreteAxialEAMpaM: scAxialCrown,
    shotcreteWallAxialEAMpaM: scAxialWall,
    shotcreteFlexuralEIMpaM3: scFlexCrown,
    shotcreteWallFlexuralEIMpaM3: scFlexWall,
    wireMeshAxialEAMpaM: 0,
    ribAxialEAMpaM,
    ribFlexuralEIMpaM3,
    flexuralEIMpaM3: ribFlexuralEIMpaM3 + scFlexCrown,
  };

  return {
    sup,
    activeSystemsSummary,
    isSupportConfirmedInstalled,
    rockBoltsActive,
    rockBoltScopeNorm,
    boltLenM,
    boltSpInM,
    boltSpLongM,
    boltDiaMm,
    boltAreaM2,
    boltFyMpa,
    boltTensileCapKn,
    rockBoltsPressureMpa,
    rockBoltsStiffnessMpaPerM,
    spotBoltsCount,
    spotBoltsTotalCapKn,
    spotBoltsPressureMpa,
    shotcreteScopeNorm,
    shotcreteCrownThickMm,
    shotcreteWallThickMm,
    shotcreteThickMm,
    fckShotcreteMpa,
    ecShotcreteMpa,
    shotcreteShearMpa,
    closedRingFactor,
    shotcretePressureMpa,
    shotcretePressureCrownMpa,
    shotcretePressureWallMpa,
    shotcreteStiffnessMpaPerM,
    wireMeshScopeNorm,
    wireMeshLayers,
    wireMeshAreaM2PerM,
    wireMeshTensileKnPerM,
    wireMeshRetentionKpa,
    wireMeshStiffnessMpaPerM,
    latticeActive,
    ismbActive,
    ribScopeNorm,
    steelSetOrLatticePressureMpa,
    steelSetOrLatticeStiffnessMpaPerM,
    ribAxialEAMpaM,
    ribFlexuralEIMpaM3,
    ribShearAreaM2PerM,
    ribShearCapKnPerM,
    forepolingOrCanopyPressureMpa,
    totalMaxSupportPressureMpa,
    totalSupportStiffnessMpaPerM,
    effectiveSupportPressureMpa,
    boltBarInputs,
    linerInput,
  };
}

/**
 * Shared physics-based DEM key-block support evaluator used identically by both the
 * main analyzer and the diagnostic recommendation engine:
 * - Bolts: resolve anchored force along sliding direction (-s_hat) AND normal clamping (|b_hat . n_hat| * tan(phi_j))
 *   weighted by bond embedment length outside the wedge polygon (0 if anchor terminates inside wedge).
 * - Shotcrete: direct punching shear across the 2 wedge-exit planes = 2 * t_zone * tau_sc (kN/m).
 * - Steel Ribs / LG: 2 * section shear capacity V_rib = 2 * (A_v * f_y / sqrt(3)) / S (kN/m).
 * - Wire Mesh: membrane sheet tensile shear 2 * T_wm / sqrt(3) (kN/m).
 */
export function evaluateDemWedgeSupportForces(params: {
  supportModel: ParsedSupportEngineeringModel;
  polyM: MetricPoint2D[];
  pMidM: MetricPoint2D;
  perimWidthM: number;
  isCrownZone: boolean;
  isWallZone: boolean;
  isVertShaft: boolean;
  failureMode: string;
  slideDirM: MetricPoint2D;
  jointNormalM: MetricPoint2D;
  jointFrictionDeg: number;
}): {
  boltsIntersectingCount: number;
  boltSupportKn: number;
  shotcreteSupportKn: number;
  wireMeshSupportKn: number;
  ribSupportKn: number;
  forepolingSupportKn: number;
  totalAddedKn: number;
} {
  const {
    supportModel: m,
    polyM,
    perimWidthM,
    isCrownZone,
    isWallZone,
    isVertShaft,
    failureMode,
    slideDirM,
    jointNormalM,
    jointFrictionDeg,
  } = params;

  if (!m.isSupportConfirmedInstalled) {
    return {
      boltsIntersectingCount: 0,
      boltSupportKn: 0,
      shotcreteSupportKn: 0,
      wireMeshSupportKn: 0,
      ribSupportKn: 0,
      forepolingSupportKn: 0,
      totalAddedKn: 0,
    };
  }

  const jointPhiRad = (Math.max(5, Math.min(70, jointFrictionDeg)) * Math.PI) / 180;
  const tanPhi = Math.tan(jointPhiRad);
  const isGravityFall = failureMode === 'Gravity Fall (Crown)';

  let boltsIntersectingCount = 0;
  let boltSupportKn = 0;
  for (const b of m.boltBarInputs) {
    const dxB = b.x2M - b.x1M;
    const dyB = b.y2M - b.y1M;
    const lenB = Math.hypot(dxB, dyB);
    if (lenB < 1e-4) continue;
    const bx = dxB / lenB;
    const by = dyB / lenB;

    // Collect intersections of the bolt segment with the wedge polygon boundary
    let bestExitT = -1;
    let crosses = false;
    for (let ei = 0; ei < polyM.length; ei++) {
      const e0 = polyM[ei];
      const e1 = polyM[(ei + 1) % polyM.length];
      const hitRes = segmentsIntersect2D(b.x1M, b.y1M, b.x2M, b.y2M, e0.x, e0.y, e1.x, e1.y);
      if (hitRes.hit) {
        crosses = true;
        // Parameter t along bolt segment from b.1 to b.2
        const tVal = ((hitRes.x - b.x1M) * dxB + (hitRes.y - b.y1M) * dyB) / (lenB * lenB);
        if (tVal > bestExitT) bestExitT = tVal;
      }
    }
    if (!crosses) continue;

    boltsIntersectingCount++;
    const anchoredBeyond = !pointInPolygon2D(b.x2M, b.y2M, polyM);
    if (!anchoredBeyond || bestExitT < 0) continue;

    const embedmentLengthM = Math.max(0, (1 - Math.min(1, bestExitT)) * lenB);
    const bondEff = Math.min(1.0, embedmentLengthM / 0.85);
    const boltLineForceKnPerM = (b.tensileCapacityKn / Math.max(0.5, b.spacingLongM)) * bondEff;

    // Component pulling against sliding direction (-slideDirM) + normal clamping friction on sliding plane
    const cosSlideOpp = Math.max(0, -(bx * slideDirM.x + by * slideDirM.y));
    const cosNormal = isGravityFall
      ? 0
      : Math.abs(bx * jointNormalM.x + by * jointNormalM.y);
    boltSupportKn += boltLineForceKnPerM * (cosSlideOpp + cosNormal * tanPhi);
  }

  // Shotcrete direct/punching shear across the 2 perimeter release planes per m tunnel
  const scOk =
    m.sup.shotcreteEnabled &&
    (isVertShaft || isCrownZone || m.shotcreteScopeNorm !== 'crown_only');
  const scThickM = scOk
    ? (isCrownZone ? m.shotcreteCrownThickMm : m.shotcreteWallThickMm) / 1000
    : 0;
  const shotcreteSupportKn =
    scThickM > 0 ? 2 * scThickM * (m.shotcreteShearMpa * 1000) : 0;

  // Wire mesh sheet membrane retention across the 2 anchored release planes
  const wmOk =
    m.sup.wireMeshEnabled &&
    (isVertShaft || isCrownZone || m.wireMeshScopeNorm !== 'crown_only');
  const wireMeshSupportKn = wmOk ? 2 * (m.wireMeshTensileKnPerM / Math.sqrt(3)) : 0;

  // Steel ribs / lattice girders: 2 section shear planes (entry & exit)
  const rbOk =
    isVertShaft || isCrownZone || (isWallZone && m.ribScopeNorm !== 'crown_only');
  const ribSupportKn = rbOk ? 2 * m.ribShearCapKnPerM : 0;

  const forepolingSupportKn =
    isCrownZone && m.forepolingOrCanopyPressureMpa > 0
      ? m.forepolingOrCanopyPressureMpa * 1000 * perimWidthM
      : 0;

  const totalAddedKn =
    boltSupportKn +
    shotcreteSupportKn +
    wireMeshSupportKn +
    ribSupportKn +
    forepolingSupportKn;

  return {
    boltsIntersectingCount,
    boltSupportKn,
    shotcreteSupportKn,
    wireMeshSupportKn,
    ribSupportKn,
    forepolingSupportKn,
    totalAddedKn,
  };
}

/**
 * Invert Generalized Hoek-Brown criterion σ1_cap(σ3') = σ3' + σci*(mb*σ3'/σci + s)^a
 * to find exact minimum additional confining pressure Δσ3 required for target FoS.
 */
function computeHoekBrownConfinementDeficitMpa(
  s1Mpa: number,
  currentEffS3Mpa: number,
  mb: number,
  s: number,
  a: number,
  ucsMpa: number,
  targetFos: number
): number {
  const safeUcs = Math.max(1.0, ucsMpa);
  const safeMb = Math.max(0.05, mb);
  const safeS = Math.max(1e-6, s);
  const safeA = Math.max(0.45, Math.min(0.65, a));
  const reqCap = targetFos * Math.max(0.12, s1Mpa);

  const capAt = (sig3: number) =>
    sig3 + safeUcs * Math.pow(Math.max(1e-6, (safeMb * sig3) / safeUcs + safeS), safeA);

  if (capAt(currentEffS3Mpa) >= reqCap) return 0;

  let lo = currentEffS3Mpa;
  let hi = Math.max(currentEffS3Mpa + 0.1, reqCap);
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (lo + hi);
    if (capAt(mid) >= reqCap) hi = mid;
    else lo = mid;
  }
  return Number(Math.max(0, hi - currentEffS3Mpa).toFixed(3));
}

export interface DiagnosticDemBlockSummary {
  id: string;
  label: string;
  locationZone: string;
  apexDepthMeters: number;
  perimeterWidthMeters: number;
  drivingForceKn: number;
  resistingForceBeforeKn: number;
  resistingForceAfterKn: number;
  fosBefore: number;
  fosAfter: number;
  boltSupportKn?: number;
  shotcreteSupportKn?: number;
  wireMeshSupportKn?: number;
  ribSupportKn?: number;
  forepolingSupportKn?: number;
}

export function buildDetailedFemDemEngineeringReport(params: {
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  meshDomain: TunnelMeshDomain;
  supportModel: ParsedSupportEngineeringModel;
  feaBefore: FemStageSolution;
  feaAfter: FemStageSolution;
  effectiveP0Mpa: number;
  pCrMpa: number;
  sigmaV_Mpa: number;
  sigmaH_Mpa: number;
  poreWaterKpa: number;
  unitWeightKnM3: number;
  overburdenDepthM: number;
  k0: number;
  intactUcsMpa: number;
  intactEiGpa: number;
  modulusRatioMr: number;
  mi: number;
  poissonRatio: number;
  blastD: number;
  gsiVal: number;
  rmrVal: number;
  qVal: number;
  ermGpa: number;
  cRmMpa: number;
  phiRmDeg: number;
  scmMpa: number;
  mb: number;
  s: number;
  a: number;
  jrc: number;
  jcsMpa: number;
  phiJDeg: number;
  cJKpa: number;
  knGpaM: number;
  ksGpaM: number;
  avgSpacingM: number;
  avgPersistenceM: number;
  avgApertureMm: number;
  equivalentRadiusM: number;
  spanWidthM: number;
  totalHeightM: number;
  isVertShaft: boolean;
  isShaftHalfFace: boolean;
  shaftHalfSide: 'left_half' | 'right_half';
  shaftMedianStatus: 'open' | 'closed';
  dominantLithology: string;
  lithologyFormulaLabel: string;
  ucsSourceLabel: string;
  classificationSourceLabel: string;
  isBeforeAnalysisReady: boolean;
  demJointPlanesCount: number;
  demKeyBlocks: DiagnosticDemBlockSummary[];
  wedgePolygonsM?: {
    id: string;
    polyM: MetricPoint2D[];
    pMidM: MetricPoint2D;
    perimWidthM: number;
    isCrownZone: boolean;
    isWallZone: boolean;
    failureMode: string;
    slideDirM: MetricPoint2D;
    jointNormalM: MetricPoint2D;
    resistingBeforeKn: number;
    drivingKn: number;
  }[];
  relaxationFactorLambda?: number;
  maxBoltAxialForceKn: number;
  boltAnchorageMarginMeters: number;
  governingDepthAfterM: number;
  combinedStabilityStatusAfter:
    | 'CRITICAL INSTABILITY'
    | 'MARGINAL / YIELDING'
    | 'NO SUPPORT CONFIGURED'
    | 'STABLE';
}): FemDemDetailedEngineeringReport {
  const {
    round,
    meshDomain,
    supportModel,
    feaBefore,
    feaAfter,
    effectiveP0Mpa,
    pCrMpa,
    sigmaV_Mpa,
    sigmaH_Mpa,
    poreWaterKpa,
    unitWeightKnM3,
    overburdenDepthM,
    k0,
    intactUcsMpa,
    intactEiGpa,
    modulusRatioMr,
    mi,
    poissonRatio,
    blastD,
    gsiVal,
    rmrVal,
    qVal,
    ermGpa,
    cRmMpa,
    phiRmDeg,
    scmMpa,
    mb,
    s,
    a,
    jrc,
    jcsMpa,
    phiJDeg,
    cJKpa,
    knGpaM,
    ksGpaM,
    avgSpacingM,
    avgPersistenceM,
    avgApertureMm,
    equivalentRadiusM,
    spanWidthM,
    totalHeightM,
    isVertShaft,
    isShaftHalfFace,
    shaftHalfSide,
    shaftMedianStatus,
    dominantLithology,
    lithologyFormulaLabel,
    ucsSourceLabel,
    classificationSourceLabel,
    isBeforeAnalysisReady,
    demJointPlanesCount,
    demKeyBlocks,
    wedgePolygonsM = [],
    relaxationFactorLambda = 0.4,
    maxBoltAxialForceKn,
    boltAnchorageMarginMeters,
    governingDepthAfterM,
    combinedStabilityStatusAfter,
  } = params;

  const solvedSupportPressureMpa = Number(feaAfter.solvedSupportPressureMpa.toFixed(3));

  // 1. Input Calculation Ledger
  const inputDerivationSteps: FemDemInputDerivationStep[] = [
    {
      stepNumber: 1,
      title: 'Intact Rock Strength & Deformation (σ_ci, E_i, σ_t)',
      loggedBasis: `${lithologyFormulaLabel} | ${ucsSourceLabel}`,
      formula: 'σ_ci = calibrated weighted UCS; E_i = (MR · σ_ci) / 1000; σ_t = σ_ci / m_i',
      substitutedCalc: `σ_ci = ${intactUcsMpa.toFixed(1)} MPa, MR = ${Math.round(modulusRatioMr)}, m_i = ${mi.toFixed(1)}, ν = ${poissonRatio.toFixed(2)}, γ = ${unitWeightKnM3.toFixed(1)} kN/m³`,
      outputSummary: `σ_ci=${intactUcsMpa.toFixed(1)} MPa, E_i=${intactEiGpa.toFixed(1)} GPa, σ_t=${(
        intactUcsMpa / Math.max(5, mi)
      ).toFixed(2)} MPa`,
    },
    {
      stepNumber: 2,
      title: 'Rock Mass Classification & GSI (Hoek–Carter–Diederichs 2013)',
      loggedBasis: classificationSourceLabel,
      formula: "GSI = 1.5·JCond89 + RQD/2  (from RMR)  OR  GSI = 9·ln(Q') + 44  (from Q')",
      substitutedCalc: `Q = ${qVal}, RMR89 = ${rmrVal}, Joint Spacing s = ${avgSpacingM} m, Trace Length L = ${avgPersistenceM} m`,
      outputSummary: `GSI = ${gsiVal} (RMR89=${rmrVal}, Q=${qVal})`,
    },
    {
      stepNumber: 3,
      title: 'Generalized Hoek–Brown Constants (m_b, s, a, D)',
      loggedBasis: `Excavation Mode: ${round.modeOfExcavation || 'Drill & Blast'} (D = ${blastD})`,
      formula: 'm_b = m_i·exp((GSI-100)/(28-14D)), s = exp((GSI-100)/(9-3D)), a = 0.5 + (e^(-GSI/15) - e^(-20/3))/6',
      substitutedCalc: `GSI=${gsiVal}, m_i=${mi.toFixed(1)}, D=${blastD.toFixed(2)}`,
      outputSummary: `m_b=${mb.toFixed(3)}, s=${s.toFixed(5)}, a=${a.toFixed(3)}`,
    },
    {
      stepNumber: 4,
      title: 'Rock Mass Modulus & Equivalent Mohr–Coulomb (E_rm, σ_cm, c_rm, φ_rm)',
      loggedBasis: 'Hoek & Diederichs (2006) & Hoek et al. (2002) Equivalent Fit',
      formula: 'E_rm = E_i·[0.02 + (1 - D/2)/(1 + exp((60 + 15D - GSI)/11))]',
      substitutedCalc: `E_i=${intactEiGpa.toFixed(1)} GPa, GSI=${gsiVal}, D=${blastD.toFixed(2)} → Mohr-Coulomb tangent over tunnel σ_3,max`,
      outputSummary: `E_rm=${ermGpa.toFixed(2)} GPa, σ_cm=${scmMpa.toFixed(2)} MPa, c_rm=${cRmMpa.toFixed(2)} MPa, φ_rm=${phiRmDeg.toFixed(1)}°`,
    },
    {
      stepNumber: 5,
      title: 'Geostatic Stress Field & Pore Water (σ_v, K₀, σ_h, u_w)',
      loggedBasis: `Overburden H=${overburdenDepthM} m, Seepage/Water Marks (${(round.waterMarks || []).length})`,
      formula: 'σ_v = γ·H / 1000;  K₀ = 0.25 + 7·E_rm·(0.001 + 1/H);  σ_h = K₀·σ_v;  p₀_eff = p₀ + u_w',
      substitutedCalc: `σ_v = ${unitWeightKnM3.toFixed(1)}×${overburdenDepthM}/1000 = ${sigmaV_Mpa.toFixed(2)} MPa, K₀ = ${k0.toFixed(2)}, u_w = ${poreWaterKpa.toFixed(0)} kPa`,
      outputSummary: `σ_v=${sigmaV_Mpa.toFixed(2)} MPa, σ_h=${sigmaH_Mpa.toFixed(2)} MPa, p₀_eff=${effectiveP0Mpa.toFixed(2)} MPa`,
    },
    {
      stepNumber: 6,
      title: 'Discontinuity Shear & Stiffness (JRC_n, JCS, φ_r, c_j, k_n, k_s)',
      loggedBasis: `${demJointPlanesCount} mapped plane(s), mean spacing ${avgSpacingM} m, aperture e₀=${avgApertureMm} mm`,
      formula: "JRC_n = JRC_0·(L/0.1)^(-0.02·JRC_0); τ = σ'_n·tan[φ_r + JRC·log10(JCS/σ'_n)] + c_j; k_ni = -7.15 + 1.75·JRC + 0.02·(JCS/e₀)",
      substitutedCalc: `JRC=${jrc}, JCS=${jcsMpa} MPa, φ_r=${phiJDeg}°, c_j=${cJKpa} kPa, L=${avgPersistenceM} m`,
      outputSummary: `k_n=${knGpaM} GPa/m, k_s=${ksGpaM} GPa/m (φ_r=${phiJDeg}°, c_j=${cJKpa} kPa)`,
    },
  ];

  // 2. Numerical Modeling Process
  const numericalModelingSteps: FemDemNumericalModelStep[] = [
    {
      stageName: 'Stage (a)–(c): 2D Staged Convergence–Confinement CST FEM ([K]{u} = {F})',
      solverMethod: 'Conformal Graded CST Mesh + Direct Skyline LDL^T Solver (λ-Staged Support)',
      liveConfiguration: `${meshDomain.nodes.length} nodes • ${meshDomain.elements.length} CST tris • λ=${relaxationFactorLambda.toFixed(
        2
      )} pre-support release • Far-field boundary ≥ 12×R_eq (${equivalentRadiusM.toFixed(2)} m)`,
      mathematicalLaw:
        "Stage (a): release λ·F_exc unsupported → Stage (b): add 6×6 Euler–Bernoulli beams & 1D bolts with zero initial force → Stage (c): release (1−λ)·F_exc so support carries Δu_c only.",
      computedOutcome: `Before: Crown=${feaBefore.crownDispMm.toFixed(
        2
      )}mm, Wall=${feaBefore.wallDispMm.toFixed(2)}mm, Inv=${feaBefore.invertHeaveMm.toFixed(
        2
      )}mm, FoS=${feaBefore.continuumFos.toFixed(2)} → After: Crown=${feaAfter.crownDispMm.toFixed(
        2
      )}mm, Wall=${feaAfter.wallDispMm.toFixed(2)}mm, Inv=${feaAfter.invertHeaveMm.toFixed(
        2
      )}mm, FoS=${feaAfter.continuumFos.toFixed(2)}.`,
    },
    {
      stageName: 'Discontinuum DEM Joint Network & Goodman–Shi Perimeter Wedges',
      solverMethod: 'Cauchy Stress Projection + Barton–Choubey Shear + Vector Limit-Equilibrium',
      liveConfiguration: `${demJointPlanesCount} discontinuity plane(s) • ${demKeyBlocks.length} kinematic key-block wedge(s) seated flush on true ${
        isVertShaft ? 'Circular Shaft' : 'Tunnel'
      } outline`,
      mathematicalLaw:
        "Projects FEM element stresses onto joint dip plane (σ'_n, τ); resolves bolt force along sliding & normal directions and uses section punching/web shear for shotcrete & steel ribs.",
      computedOutcome:
        demKeyBlocks.length > 0
          ? `Before: critical block FoS=${Math.min(...demKeyBlocks.map((b) => b.fosBefore)).toFixed(
              2
            )} → After Support: critical block FoS=${Math.min(...demKeyBlocks.map((b) => b.fosAfter)).toFixed(2)}.`
          : 'No intersecting discontinuity sets or joint traces logged — stability governed by 2D FEM rock-mass continuum.',
    },
    {
      stageName: 'Ground–Support Equilibrium (Euler–Bernoulli Beams + 1D Bolts)',
      solverMethod: 'Solved Stage (c) Beam [EA, EI] + Axial Bolt Reactions → Internal Pressure p_i',
      liveConfiguration: `Critical pressure p_cr = ${pCrMpa.toFixed(
        3
      )} MPa | Solved support pressure p_i = ${solvedSupportPressureMpa.toFixed(
        3
      )} MPa (λ = ${relaxationFactorLambda.toFixed(2)}, k_s = ${
        supportModel.totalSupportStiffnessMpaPerM
      } MPa/m)`,
      mathematicalLaw:
        'Assembles 6×6 Euler–Bernoulli frame beams (EA, EI for shotcrete & ribs; zero FEM stiffness for wire mesh) + 1D bolt bars (EA/L) active only for (1−λ) load.',
      computedOutcome: supportModel.isSupportConfirmedInstalled
        ? `Crown ${feaBefore.crownDispMm.toFixed(2)}→${feaAfter.crownDispMm.toFixed(
            2
          )} mm, Wall ${feaBefore.wallDispMm.toFixed(2)}→${feaAfter.wallDispMm.toFixed(
            2
          )} mm, Invert ${feaBefore.invertHeaveMm.toFixed(2)}→${feaAfter.invertHeaveMm.toFixed(
            2
          )} mm | Solved p_i = ${solvedSupportPressureMpa.toFixed(3)} MPa.`
        : 'After-Support unconfigured — add support in Support System to mobilize Stage (c) support forces.',
    },
  ];

  // 3. Per-Support Relation Breakdown (ALL 6 categories explicitly detailed)
  const sumWedgeForce = (getter: (b: DiagnosticDemBlockSummary) => number) =>
    demKeyBlocks.reduce((acc, b) => acc + getter(b), 0);

  const boltsDemTotal = sumWedgeForce((b) => b.boltSupportKn ?? 0);
  const shotDemTotal = sumWedgeForce((b) => b.shotcreteSupportKn ?? 0);
  const meshDemTotal = sumWedgeForce((b) => b.wireMeshSupportKn ?? 0);
  const ribDemTotal = sumWedgeForce((b) => b.ribSupportKn ?? 0);
  const foreDemTotal = sumWedgeForce((b) => b.forepolingSupportKn ?? 0);

  const supportRelations: FemDemSupportRelationDetail[] = [
    {
      key: 'rock_bolts',
      name: 'Systematic Rock Bolts / Soil Nails',
      active: supportModel.rockBoltsActive,
      specSummary: supportModel.rockBoltsActive
        ? `Ø${supportModel.boltDiaMm}mm (fy=${supportModel.boltFyMpa} MPa, cap=${supportModel.boltTensileCapKn} kN), L=${supportModel.boltLenM}m @ ${supportModel.boltSpInM}×${supportModel.boltSpLongM}m (${supportModel.rockBoltScopeNorm})`
        : 'Not enabled in Support System',
      pressureLabel: `${feaAfter.solvedBoltPressureMpa.toFixed(3)} MPa (solved)`,
      stiffnessLabel: `${supportModel.rockBoltsStiffnessMpaPerM.toFixed(1)} MPa/m`,
      demContributionLabel:
        demKeyBlocks.length > 0 ? `${boltsDemTotal.toFixed(1)} kN/m total` : 'Active on perimeter bars',
      calculationFormula: supportModel.rockBoltsActive
        ? `Solved bolt p_i,b = ${feaAfter.solvedBoltPressureMpa.toFixed(
            3
          )} MPa | k_b = E_s·A_s/(L·s_i·s_l) = ${supportModel.rockBoltsStiffnessMpaPerM.toFixed(
            1
          )} MPa/m | T_dem = T_eff·(max(0, -b·ŝ) + |b·n|·tan φ_j)`
        : 'p_b = 0 MPa (inactive)',
      femMechanism: supportModel.rockBoltsActive
        ? `${supportModel.boltBarInputs.length} discrete 1D axial bar element(s) added at Stage (b) carry Stage (c) Δu_c tension up to depth L=${supportModel.boltLenM}m (max axial force ${maxBoltAxialForceKn.toFixed(1)} kN).`
        : 'No 1D bolt bars assembled in Stage (c) FEM.',
      demMechanism: supportModel.rockBoltsActive
        ? 'Checks bolt intersection & embedment length past wedge exit polygon (zero if terminated inside wedge); resolves force along sliding (-ŝ) and joint normal (|b·n|·tan φ_j).'
        : 'Zero bolt clamping force added to key-block wedges.',
    },
    {
      key: 'spot_bolts',
      name: 'Targeted Spot Bolts',
      active: supportModel.spotBoltsCount > 0,
      specSummary:
        supportModel.spotBoltsCount > 0
          ? `${supportModel.spotBoltsCount} mapped spot bolt(s), combined capacity ${Math.round(
              supportModel.spotBoltsTotalCapKn
            )} kN`
          : 'No spot bolts mapped',
      pressureLabel: 'Included in solved bolt p_i',
      stiffnessLabel: 'Localized axial bar stiffness',
      demContributionLabel: 'Added directly to intersecting panel wedges',
      calculationFormula:
        supportModel.spotBoltsCount > 0
          ? `ΣT_spot = ${Math.round(supportModel.spotBoltsTotalCapKn)} kN / (Perimeter × Pull) → p_spot = ${supportModel.spotBoltsPressureMpa.toFixed(3)} MPa`
          : 'p_spot = 0 MPa (inactive)',
      femMechanism:
        supportModel.spotBoltsCount > 0
          ? 'Mapped as discrete 1D structural bar elements on the target crown/left/right boundary node sector, activated at Stage (b) with zero initial force.'
          : 'No localized spot bars assembled.',
      demMechanism:
        supportModel.spotBoltsCount > 0
          ? 'Resolves intersecting anchored dowel tension along sliding and joint-normal directions for panel wedges.'
          : 'No spot bolt wedge pinning active.',
    },
    {
      key: 'shotcrete',
      name: `Shotcrete Lining (${supportModel.sup.shotcreteType || 'SFRS'})`,
      active: Boolean(supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0),
      specSummary:
        supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0
          ? `${supportModel.sup.shotcreteType || 'SFRS'} • Crown ${supportModel.shotcreteCrownThickMm}mm / Wall ${supportModel.shotcreteWallThickMm}mm (${supportModel.shotcreteScopeNorm}, f_ck=${supportModel.fckShotcreteMpa} MPa, E_c=${supportModel.ecShotcreteMpa} MPa)`
          : 'Not enabled in Support System',
      pressureLabel: `Included in solved liner p_i (${feaAfter.solvedBeamPressureMpa.toFixed(3)} MPa)`,
      stiffnessLabel: `${supportModel.shotcreteStiffnessMpaPerM.toFixed(1)} MPa/m`,
      demContributionLabel:
        demKeyBlocks.length > 0 ? `${shotDemTotal.toFixed(1)} kN/m shear across wedges` : 'Arch beam active',
      calculationFormula:
        supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0
          ? `EA_c = E_c·t_c = ${((supportModel.ecShotcreteMpa * supportModel.shotcreteCrownThickMm) / 1000).toFixed(
              0
            )} MN/m, EI_c = E_c·t_c³/12 | τ_sc = 0.22·√f_ck·f_fib = ${supportModel.shotcreteShearMpa} MPa → V_sc = 2·t·τ_sc`
          : 'p_sc = 0 MPa (inactive)',
      femMechanism:
        supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0
          ? 'Modeled as 6×6 Euler–Bernoulli frame beam elements (real EA & EI) on Ring-0 boundary edges activated at Stage (b) to resist Stage (c) deformation Δu_c.'
          : 'No shotcrete beam stiffness assembled.',
      demMechanism:
        supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0
          ? `Provides direct punching shear across both wedge perimeter cut planes V_sc = 2·t_zone·τ_sc (${shotDemTotal.toFixed(1)} kN/m total).`
          : 'Zero shotcrete punching resistance on key blocks.',
    },
    {
      key: 'wire_mesh',
      name: 'Welded Wire Mesh Fabric',
      active: Boolean(supportModel.sup.wireMeshEnabled),
      specSummary: supportModel.sup.wireMeshEnabled
        ? `${supportModel.sup.wireMeshType || 'Welded 100×100×4.5mm'} ×${supportModel.wireMeshLayers} Layer(s) (${supportModel.wireMeshScopeNorm}, A_wm=${(
            supportModel.wireMeshAreaM2PerM * 1e6
          ).toFixed(0)} mm²/m)`
        : 'Not enabled in Support System',
      pressureLabel: '0.000 MPa (No FEM stiffness)',
      stiffnessLabel: '0.0 MPa/m (DEM skin retention only)',
      demContributionLabel:
        demKeyBlocks.length > 0 ? `${meshDemTotal.toFixed(1)} kN/m membrane retention` : 'Skin retention active',
      calculationFormula: supportModel.sup.wireMeshEnabled
        ? `FEM: EA_wm = 0, EI_wm = 0 | DEM: T_wm = A_wm·500 MPa = ${supportModel.wireMeshTensileKnPerM.toFixed(
            1
          )} kN/m → V_wm = 2·T_wm/√3`
        : 'p_wm = 0 MPa (inactive)',
      femMechanism: supportModel.sup.wireMeshEnabled
        ? 'Wire mesh adds zero continuum FEM stiffness (EA = 0, EI = 0); it acts strictly as discrete skin/wedge tensile retention in DEM.'
        : 'No wire mesh active.',
      demMechanism: supportModel.sup.wireMeshEnabled
        ? `Mobilizes dowel-pinned tensile sheet shear along wedge release boundaries V_wm = 2·T_wm/√3 (${meshDemTotal.toFixed(1)} kN/m total).`
        : 'No mesh sheet retention on perimeter wedges.',
    },
    {
      key: 'ribs_lattice',
      name: 'Steel Ribs / Lattice Girders',
      active: supportModel.latticeActive || supportModel.ismbActive,
      specSummary:
        supportModel.latticeActive || supportModel.ismbActive
          ? [
              supportModel.latticeActive
                ? `${supportModel.sup.latticeGirderSpec || '3-Bar LG'} @ ${
                    supportModel.sup.latticeGirderSpacingM || supportModel.sup.steelRibSpacingM || 1.2
                  }m`
                : null,
              supportModel.ismbActive
                ? `${supportModel.sup.ismbSpec || supportModel.sup.steelRibSpec || 'ISMB 150'} @ ${
                    supportModel.sup.ismbSpacingM || supportModel.sup.steelRibSpacingM || 1.0
                  }m`
                : null,
            ]
              .filter(Boolean)
              .join(' + ') + ` (${supportModel.ribScopeNorm})`
          : 'Not enabled in Support System',
      pressureLabel: `Included in solved liner p_i (${feaAfter.solvedBeamPressureMpa.toFixed(3)} MPa)`,
      stiffnessLabel: `${supportModel.steelSetOrLatticeStiffnessMpaPerM.toFixed(1)} MPa/m`,
      demContributionLabel:
        demKeyBlocks.length > 0 ? `${ribDemTotal.toFixed(1)} kN/m arch shear` : 'Arch beams active',
      calculationFormula:
        supportModel.latticeActive || supportModel.ismbActive
          ? `EA_rib = ${Math.round(
              supportModel.ribAxialEAMpaM
            )} MN/m, EI_rib = ${supportModel.ribFlexuralEIMpaM3.toFixed(
              2
            )} MN·m | V_rib = 2·(A_v·f_y/√3)/S = ${(2 * supportModel.ribShearCapKnPerM).toFixed(1)} kN/m`
          : 'p_rib = 0 MPa (inactive)',
      femMechanism:
        supportModel.latticeActive || supportModel.ismbActive
          ? 'Assembled as 6×6 Euler–Bernoulli frame elements using exact section EA/S and EI/S on covered boundary edges during Stage (c).'
          : 'No steel rib / lattice girder beam stiffness assembled.',
      demMechanism:
        supportModel.latticeActive || supportModel.ismbActive
          ? `Supplies section-derived web/truss shear resistance V_rib = 2·(A_v·f_y/√3)/S across wedge release planes (${ribDemTotal.toFixed(1)} kN/m total).`
          : 'Zero steel set shear capacity on key blocks.',
    },
    {
      key: 'forepoling_grouting',
      name: 'Forepoling / Pipe Roofing / Consolidation Grouting',
      active: supportModel.forepolingOrCanopyPressureMpa > 0,
      specSummary:
        supportModel.forepolingOrCanopyPressureMpa > 0
          ? [
              supportModel.sup.pipeRoofingEnabled
                ? `Pipe Roof Ø${supportModel.sup.pipeRoofingDiameterMm || 114}mm`
                : null,
              supportModel.sup.forepolingEnabled ? `Forepoling Ø${supportModel.sup.forepolingDiameterMm || 32}mm` : null,
              supportModel.sup.groutingEnabled ? `Grouting ${supportModel.sup.groutingPressureBar || 15} bar` : null,
            ]
              .filter(Boolean)
              .join(' + ')
          : 'Not enabled in Support System',
      pressureLabel: `${supportModel.forepolingOrCanopyPressureMpa.toFixed(3)} MPa`,
      stiffnessLabel: 'Crown umbrella pre-confinement',
      demContributionLabel:
        demKeyBlocks.length > 0 ? `${foreDemTotal.toFixed(1)} kN/m on crown wedges` : 'Crown canopy inactive',
      calculationFormula:
        supportModel.forepolingOrCanopyPressureMpa > 0
          ? `p_umbrella = PipeRoof(0.18) + Forepole(0.10) + Grouting(0.08) active sum = ${supportModel.forepolingOrCanopyPressureMpa.toFixed(3)} MPa`
          : 'p_umbrella = 0 MPa (inactive)',
      femMechanism:
        supportModel.forepolingOrCanopyPressureMpa > 0
          ? 'Applies pre-excavation crown arch umbrella traction reduction (0.65·p_fore) and boosts crown-zone rock confinement Δσ_3,sup.'
          : 'No crown umbrella pre-support applied.',
      demMechanism:
        supportModel.forepolingOrCanopyPressureMpa > 0
          ? `Intercepts loose crown key-block apexes above excavation arch with ${foreDemTotal.toFixed(1)} kN/m umbrella support.`
          : 'Zero umbrella support added to crown wedges.',
    },
  ];

  // 4. Verification Matrix
  const targetFos = 1.5;
  const dispReductionPct =
    feaBefore.maxDispMm > 0.05
      ? ((feaBefore.maxDispMm - feaAfter.maxDispMm) / feaBefore.maxDispMm) * 100
      : 0;
  const crownReductionPct =
    feaBefore.crownDispMm > 0.05
      ? ((feaBefore.crownDispMm - feaAfter.crownDispMm) / feaBefore.crownDispMm) * 100
      : 0;
  const wallReductionPct =
    feaBefore.wallDispMm > 0.05
      ? ((feaBefore.wallDispMm - feaAfter.wallDispMm) / feaBefore.wallDispMm) * 100
      : 0;
  const minDemBefore = demKeyBlocks.length > 0 ? Math.min(...demKeyBlocks.map((b) => b.fosBefore)) : null;
  const minDemAfter = demKeyBlocks.length > 0 ? Math.min(...demKeyBlocks.map((b) => b.fosAfter)) : null;
  const maxBoltUtilPct =
    feaAfter.boltUtilizationsPct.length > 0 ? Math.max(...feaAfter.boltUtilizationsPct) : 0;

  const verificationChecks: FemDemVerificationCheck[] = [
    {
      id: 'mesh-pcg',
      criterion: '2D FEM Mesh Quality & Skyline Direct Solver Convergence',
      status: isBeforeAnalysisReady && feaAfter.pcgIterations > 0 ? 'PASS' : 'WARN',
      measuredValue: `${meshDomain.nodes.length} nodes, ${meshDomain.elements.length} tris, ${feaAfter.pcgIterations} stage steps (λ=${relaxationFactorLambda.toFixed(2)})`,
      targetCriterion: 'Conformal 12R domain & exact Skyline LDL^T equilibrium',
      verificationMethod: 'Direct LDL^T skyline factorization across 3-stage convergence-confinement loading',
    },
    {
      id: 'disp-control',
      criterion: 'Crown, Wall & Invert Boundary Deformation (Stage (a) → Stage (c))',
      status: !supportModel.isSupportConfirmedInstalled
        ? 'WARN'
        : feaAfter.crownDispMm <= feaBefore.crownDispMm + 0.01 &&
          feaAfter.wallDispMm <= feaBefore.wallDispMm + 0.01 &&
          (crownReductionPct >= 5 || wallReductionPct >= 5 || feaAfter.crownDispMm < 10)
        ? 'PASS'
        : 'WARN',
      measuredValue: supportModel.isSupportConfirmedInstalled
        ? `Crown ${feaBefore.crownDispMm.toFixed(2)}→${feaAfter.crownDispMm.toFixed(
            2
          )} mm | Wall ${feaBefore.wallDispMm.toFixed(2)}→${feaAfter.wallDispMm.toFixed(
            2
          )} mm | Invert ${feaBefore.invertHeaveMm.toFixed(2)}→${feaAfter.invertHeaveMm.toFixed(2)} mm`
        : `Unsupported Crown=${feaBefore.crownDispMm.toFixed(2)} mm, Wall=${feaBefore.wallDispMm.toFixed(2)} mm`,
      targetCriterion: 'After ≤ Before on crown & wall; wall closure < 1.0% span',
      verificationMethod: 'Stage (c) incremental displacement Δu_c with zero initial support force at u_a(λ)',
    },
    {
      id: 'fem-fos',
      criterion: 'FEM Continuum Rock-Mass Stability (FoS_FEM)',
      status:
        feaAfter.continuumFos >= targetFos && !feaAfter.hasUnlinedInvertWarning
          ? 'PASS'
          : feaAfter.continuumFos >= 1.05 && !feaAfter.hasUnlinedInvertWarning
          ? 'WARN'
          : 'FAIL',
      measuredValue: `FoS_FEM: ${feaBefore.continuumFos.toFixed(2)} → ${feaAfter.continuumFos.toFixed(2)}${
        feaAfter.hasUnlinedInvertWarning && feaAfter.unlinedInvertMinFos !== undefined
          ? ` (Unlined Invert: ${feaAfter.unlinedInvertMinFos.toFixed(2)})`
          : ''
      }`,
      targetCriterion: 'FoS_FEM ≥ 1.50 & no unlined invert < 1.05',
      verificationMethod: "Hoek–Brown σ_cap(σ'_3) / σ_1 over solved Stage (c) stress tensor (r/Req ≤ 1.45)",
    },
    {
      id: 'dem-fos',
      criterion: 'DEM Discrete Key-Block Wedge Stability (FoS_DEM)',
      status:
        demKeyBlocks.length === 0
          ? 'PASS'
          : (minDemAfter ?? 0) >= targetFos
          ? 'PASS'
          : (minDemAfter ?? 0) >= 1.05
          ? 'WARN'
          : 'FAIL',
      measuredValue:
        demKeyBlocks.length > 0
          ? `Min FoS_DEM: ${minDemBefore!.toFixed(2)} → ${minDemAfter!.toFixed(2)} (${demKeyBlocks.length} wedges)`
          : 'N/A — No intersecting joint sets mapped',
      targetCriterion: demKeyBlocks.length > 0 ? 'All key blocks FoS_DEM ≥ 1.50' : 'Continuum governed',
      verificationMethod: 'Goodman & Shi wedge equilibrium + resolved bolt & section-derived liner/rib shear',
    },
    {
      id: 'bolt-anchor',
      criterion: 'Rock Bolt Anchorage Depth Beyond Yield & Wedge Envelope',
      status: !supportModel.isSupportConfirmedInstalled
        ? 'WARN'
        : boltAnchorageMarginMeters >= 0.5
        ? 'PASS'
        : boltAnchorageMarginMeters >= 0
        ? 'WARN'
        : 'FAIL',
      measuredValue: supportModel.isSupportConfirmedInstalled
        ? `L=${supportModel.boltLenM.toFixed(1)} m vs envelope=${governingDepthAfterM.toFixed(2)} m (margin ${
            boltAnchorageMarginMeters >= 0 ? '+' : ''
          }${boltAnchorageMarginMeters.toFixed(2)} m)`
        : 'No bolts configured',
      targetCriterion: 'L_bolt ≥ max(d_p, wedge apex) + 0.50 m',
      verificationMethod: 'Plastic depth + key-block apex geometric anchorage clearance check',
    },
    {
      id: 'support-util',
      criterion: 'Solved Internal Support Pressure (p_i) & Bolt Utilization',
      status: !supportModel.isSupportConfirmedInstalled
        ? 'WARN'
        : maxBoltUtilPct <= 85 &&
          (pCrMpa <= 0.05 || solvedSupportPressureMpa > 0)
        ? 'PASS'
        : maxBoltUtilPct > 95
        ? 'FAIL'
        : 'WARN',
      measuredValue: supportModel.isSupportConfirmedInstalled
        ? `Solved p_i=${solvedSupportPressureMpa.toFixed(3)} MPa (p_cr=${pCrMpa.toFixed(
            3
          )} MPa) | Max bolt util ${maxBoltUtilPct.toFixed(1)}%`
        : 'p_i = 0.000 MPa',
      targetCriterion: 'Bolt utilization ≤ 85% & solved Stage (c) beam/bolt pressure > 0',
      verificationMethod: 'Boundary support nodal reaction Σf_sup · n_in / L_supported',
    },
  ];

  // 5. Criticality Root-Cause Diagnosis (Exact Calculated Reasons)
  // Compute exact Hoek-Brown confinement deficit Δσ_3,req on governing elements
  let worstElemIdx = -1;
  let worstElemFos = Infinity;
  const nearRingIndices: number[] = [];
  let minPerimY = Infinity;
  let maxPerimY = -Infinity;
  for (const pt of meshDomain.perimeterMeters) {
    if (pt.y < minPerimY) minPerimY = pt.y;
    if (pt.y > maxPerimY) maxPerimY = pt.y;
  }
  const tHDiag = Math.max(1.0, maxPerimY - minPerimY);
  const anyInvertSupported =
    isVertShaft ||
    supportModel.shotcreteScopeNorm === 'full' ||
    supportModel.wireMeshScopeNorm === 'full' ||
    supportModel.ribScopeNorm === 'full' ||
    supportModel.rockBoltScopeNorm === 'full';

  for (let e = 0; e < meshDomain.elements.length; e++) {
    const el = meshDomain.elements[e];
    if (el.radiusNorm > 1.45) continue;
    const isElInvert = !isVertShaft && el.centroidM.y < minPerimY + 0.14 * tHDiag;
    if (supportModel.isSupportConfirmedInstalled && !anyInvertSupported && isElInvert) continue;
    nearRingIndices.push(e);
    if (feaAfter.elemFos[e] < worstElemFos) {
      worstElemFos = feaAfter.elemFos[e];
      worstElemIdx = e;
    }
  }
  nearRingIndices.sort((ea, eb) => feaAfter.elemFos[ea] - feaAfter.elemFos[eb]);
  const govIdx =
    nearRingIndices.length > 0
      ? nearRingIndices[
          supportModel.isSupportConfirmedInstalled
            ? Math.min(nearRingIndices.length - 1, Math.floor(nearRingIndices.length * 0.05))
            : 0
        ]
      : worstElemIdx;

  let requiredAdditionalConfinementMpa = 0;
  let govS1Mpa = 0;
  let govEffS3Mpa = 0;
  if (govIdx >= 0 && feaAfter.continuumFos < targetFos) {
    const gEl = meshDomain.elements[govIdx];
    govS1Mpa = feaAfter.elemSigma1Mpa[govIdx];
    const gS3 = Math.max(0, feaAfter.elemSigma3Mpa[govIdx] - (poreWaterKpa / 1000) * 0.45);
    const localCurCap = feaAfter.elemFos[govIdx] * Math.max(0.12, govS1Mpa);
    govEffS3Mpa = gS3;
    const needed = computeHoekBrownConfinementDeficitMpa(
      govS1Mpa,
      govEffS3Mpa,
      gEl.hbMb ?? mb,
      gEl.hbS ?? s,
      gEl.hbA ?? a,
      gEl.intactUcsMpa ?? intactUcsMpa,
      targetFos
    );
    // Also guarantee sensible minimum step if localCurCap < 1.5 * govS1
    requiredAdditionalConfinementMpa =
      localCurCap < targetFos * govS1Mpa ? Math.max(0.15, needed) : needed;
  }

  let requiredAdditionalDemForceKn = 0;
  let worstDemBlock: DiagnosticDemBlockSummary | null = null;
  if (demKeyBlocks.length > 0) {
    worstDemBlock = [...demKeyBlocks].sort((b1, b2) => b1.fosAfter - b2.fosAfter)[0];
    if (worstDemBlock && worstDemBlock.fosAfter < targetFos) {
      requiredAdditionalDemForceKn = Number(
        Math.max(0, targetFos * worstDemBlock.drivingForceKn - worstDemBlock.resistingForceAfterKn).toFixed(1)
      );
    }
  }

  const reasons: FemDemCriticalityReason[] = [];
  const effectiveDiagStatus: FemDemCriticalityDiagnosis['overallStatus'] =
    !supportModel.isSupportConfirmedInstalled
      ? 'NO SUPPORT CONFIGURED'
      : combinedStabilityStatusAfter;
  const needsAction = effectiveDiagStatus !== 'STABLE';

  if (needsAction) {
    if (!supportModel.isSupportConfirmedInstalled) {
      reasons.push({
        code: 'NO_SUPPORT',
        title: 'No Support System Configured (Unreinforced Excavation)',
        severity: feaBefore.continuumFos < 1.05 ? 'CRITICAL' : 'MODERATE',
        calculatedFormula: `p_i = 0.000 MPa (0 active elements) | Unreinforced FoS_FEM = ${feaBefore.continuumFos.toFixed(2)}${
          minDemBefore !== null ? `, FoS_DEM = ${minDemBefore.toFixed(2)}` : ''
        }`,
        explanation:
          'No rock bolts, shotcrete, wire mesh, steel ribs, or pre-support are enabled in Support System. Stage B reflects natural unreinforced rock-mass response only (After = Before).',
      });
    }

    if (feaAfter.continuumFos < targetFos) {
      const squeezingRatio = sigmaV_Mpa / Math.max(0.2, scmMpa);
      const sev = feaAfter.continuumFos < 1.05 ? 'CRITICAL' : 'MODERATE';
      reasons.push({
        code: 'HOEK_BROWN_CONFINEMENT_DEFICIT',
        title:
          squeezingRatio > 0.45
            ? 'Rock-Mass Stress Exceeds Confined Hoek–Brown Strength (Squeezing / Overstress)'
            : 'Insufficient Radial Confinement to Reach Target Continuum FoS ≥ 1.50',
        severity: sev,
        calculatedFormula: `Governing σ_1 = ${govS1Mpa.toFixed(2)} MPa vs required σ_cap = ${(
          targetFos * govS1Mpa
        ).toFixed(2)} MPa | Solved p_i = ${solvedSupportPressureMpa.toFixed(
          3
        )} MPa vs p_cr = ${pCrMpa.toFixed(3)} MPa → Confinement Deficit Δσ_3,req ≈ +${requiredAdditionalConfinementMpa.toFixed(
          2
        )} MPa (σ_v/σ_cm = ${squeezingRatio.toFixed(2)})`,
        explanation: `Under H=${overburdenDepthM} m (σ_v=${sigmaV_Mpa.toFixed(2)} MPa, K₀=${k0.toFixed(
          2
        )}) and GSI=${gsiVal} (σ_cm=${scmMpa.toFixed(
          2
        )} MPa), tangential stress concentration leaves FoS_FEM = ${feaAfter.continuumFos.toFixed(
          2
        )} below 1.50. Adding ≥ +${requiredAdditionalConfinementMpa.toFixed(
          2
        )} MPa radial confining pressure (thicker SFRS closed shotcrete + closer ribs + dense bolting) elevates σ'_3 and shifts the Hoek–Brown strength envelope above 1.50×σ_1.`,
      });
    }

    if (feaAfter.hasUnlinedInvertWarning && feaAfter.unlinedInvertMinFos !== undefined) {
      reasons.push({
        code: 'OPEN_INVERT_HEAVE',
        title: 'Unlined Invert Gap Causes Floor Heave & Invert Corner Yielding',
        severity: feaAfter.unlinedInvertMinFos < 0.85 ? 'CRITICAL' : 'MODERATE',
        calculatedFormula: `Crown Disp = ${feaAfter.crownDispMm.toFixed(
          1
        )} mm, Wall Disp = ${feaAfter.wallDispMm.toFixed(
          1
        )} mm, Invert Heave = ${feaAfter.invertHeaveMm.toFixed(1)} mm (Unlined Invert FoS = ${feaAfter.unlinedInvertMinFos.toFixed(
          2
        )} < 1.05)`,
        explanation:
          'Support is currently restricted to Crown/Walls only, leaving the floor rock unreinforced against uplift. Closing the support ring with Full-Ring shotcrete / invert strut eliminates floor heave and increases arch hoop mobilization.',
      });
    }

    if (worstDemBlock && worstDemBlock.fosAfter < targetFos) {
      reasons.push({
        code: 'DEM_KEYBLOCK_SHORTFALL',
        title: `Discrete Key-Block "${worstDemBlock.label}" Below Target Limit-Equilibrium FoS`,
        severity: worstDemBlock.fosAfter < 1.05 ? 'CRITICAL' : 'MODERATE',
        calculatedFormula: `F_drive = ${worstDemBlock.drivingForceKn.toFixed(
          1
        )} kN/m, R_after = ${worstDemBlock.resistingForceAfterKn.toFixed(
          1
        )} kN/m → FoS_DEM = ${worstDemBlock.fosAfter.toFixed(2)} < 1.50 | Force Shortfall ΔR_req = +${requiredAdditionalDemForceKn.toFixed(
          1
        )} kN/m`,
        explanation: `Wedge apex extends ${worstDemBlock.apexDepthMeters.toFixed(
          2
        )} m across ${worstDemBlock.perimeterWidthMeters.toFixed(
          2
        )} m width. Increase anchored bolt density/diameter, upgrade shotcrete shear thickness, or add ribs/forepoling to supply +${requiredAdditionalDemForceKn.toFixed(
          1
        )} kN/m additional resisting capacity.`,
      });
    }

    if (supportModel.isSupportConfirmedInstalled && boltAnchorageMarginMeters < 0.5) {
      reasons.push({
        code: 'BOLT_ANCHORAGE_SHORT',
        title: 'Rock Bolt Length Short of Elastic Anchorage Beyond Yield / Wedge Envelope',
        severity: boltAnchorageMarginMeters < 0 ? 'CRITICAL' : 'MODERATE',
        calculatedFormula: `L_bolt = ${supportModel.boltLenM.toFixed(
          1
        )} m vs governing yield/wedge depth = ${governingDepthAfterM.toFixed(2)} m (margin ${
          boltAnchorageMarginMeters >= 0 ? '+' : ''
        }${boltAnchorageMarginMeters.toFixed(2)} m < +0.50 m target)`,
        explanation: `Bolts must penetrate at least 0.5–1.0 m into competent unyielded rock past d_p / wedge apex. Increase bolt length to ≥ ${Math.ceil(
          (governingDepthAfterM + 1.0) * 2
        ) / 2} m.`,
      });
    }

    if (poreWaterKpa >= 100 && (!supportModel.sup.groutingEnabled || supportModel.forepolingOrCanopyPressureMpa === 0)) {
      reasons.push({
        code: 'PORE_PRESSURE_REDUCTION',
        title: 'High Hydrostatic Pore Water Pressure Reducing Effective Normal Stress',
        severity: 'MODERATE',
        calculatedFormula: `u_w = ${poreWaterKpa.toFixed(0)} kPa (${(poreWaterKpa / 1000).toFixed(
          3
        )} MPa) reduces effective confinement σ'_3 = σ_3 - 0.45·u_w and lifts joint blocks`,
        explanation:
          'Active seepage/pore pressure softens both continuum confinement and joint friction. Pre-drainage weep holes plus consolidation grouting reduces u_w and recovers effective shear strength.',
      });
    }
  } else {
    reasons.push({
      code: 'STABLE_VERIFIED',
      title: 'After-Support Reinforced Equilibrium Verified Stable (FoS ≥ 1.50)',
      severity: 'INFO',
      calculatedFormula: `FoS_FEM = ${feaAfter.continuumFos.toFixed(2)} ≥ 1.50${
        minDemAfter !== null ? ` & FoS_DEM = ${minDemAfter.toFixed(2)} ≥ 1.50` : ''
      } | p_i = ${solvedSupportPressureMpa.toFixed(3)} MPa | Crown=${feaAfter.crownDispMm.toFixed(
        2
      )}mm, Wall=${feaAfter.wallDispMm.toFixed(2)}mm, Inv=${feaAfter.invertHeaveMm.toFixed(2)}mm`,
      explanation:
        'Installed support mobilization balances rock-mass stresses and discontinuity key blocks with adequate bolt anchorage margin.',
    });
  }

  let governingMode: FemDemCriticalityDiagnosis['governingMode'] = 'STABLE';
  if (needsAction) {
    const femBad = feaAfter.continuumFos < targetFos;
    const demBad = minDemAfter !== null && minDemAfter < targetFos;
    if (feaAfter.hasUnlinedInvertWarning && !femBad && !demBad) {
      governingMode = 'INVERT_CLOSURE';
    } else if (femBad && demBad) {
      governingMode = 'BOTH_FEM_DEM';
    } else if (demBad) {
      governingMode = 'DISCONTINUUM_DEM';
    } else {
      governingMode = 'CONTINUUM_FEM';
    }
  }

  // 6. Engineered & Solver-Verified Recommended Support Plan when Status !== 'STABLE'
  let recommendedSupport: FemDemRecommendedSupportPlan | null = null;
  if (needsAction && isBeforeAnalysisReady) {
    const curSup = supportModel.sup;
    const recBoltLen = Math.min(
      9.0,
      Math.max(
        supportModel.rockBoltsActive ? supportModel.boltLenM : 4.0,
        Math.ceil((Math.max(governingDepthAfterM, feaBefore.maxPlasticDepthM * 0.7) + 1.2) * 2) / 2,
        Math.round(spanWidthM * 0.55 * 2) / 2
      )
    );

    const buildCandidateConfig = (tier: number): FieldSupportSystemConfig => {
      const boltDia = tier >= 2 ? Math.max(supportModel.boltDiaMm, 32) : Math.max(supportModel.boltDiaMm, 25);
      const boltSp = tier >= 3 ? 0.85 : tier === 2 ? 1.0 : Math.min(supportModel.boltSpInM, 1.2);
      const scCrown = tier >= 3 ? 300 : tier === 2 ? 250 : Math.max(supportModel.shotcreteCrownThickMm, 200);
      const scWall = tier >= 3 ? 250 : tier === 2 ? 200 : Math.max(supportModel.shotcreteWallThickMm, 150);
      const closeFullRing =
        !isVertShaft &&
        (tier >= 2 ||
          feaAfter.hasUnlinedInvertWarning ||
          feaAfter.invertHeaveMm > 15 ||
          supportModel.shotcreteScopeNorm === 'full');
      const scopeChoice: 'crown_and_wall' | 'full' = closeFullRing ? 'full' : 'crown_and_wall';

      return {
        ...curSup,
        supportClass: tier >= 3 ? 'Class V — Heavy Yielding NATM Ring' : tier === 2 ? 'Class IV/V — Full NATM Support' : 'Class III/IV — Upgraded NATM Support',
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltType: `Ø${boltDia}mm Grouted SN/IBO`,
        rockBoltDiameterMm: boltDia,
        rockBoltLengthM: recBoltLen,
        rockBoltInPlaneSpacingM: boltSp,
        rockBoltLongitudinalSpacingM: boltSp,
        rockBoltScope: closeFullRing ? 'full' : 'crown_wall',
        shotcreteEnabled: true,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: scCrown,
        shotcreteWallThicknessMm: scWall,
        shotcreteThicknessMm: scCrown,
        shotcreteScope: scopeChoice,
        wireMeshEnabled: true,
        wireMeshType: tier >= 2 ? '100x100x8mm 2 Layer' : '100x100x6mm',
        wireMeshLayers: tier >= 2 ? 2 : 1,
        wireMeshScope: scopeChoice,
        latticeGirderEnabled: tier === 1 && !supportModel.ismbActive,
        latticeGirderSpec: '4-Bar LG 95mm',
        latticeGirderSpacingM: 1.0,
        ismbEnabled: tier >= 2 || supportModel.ismbActive,
        steelRibType: tier >= 2 || supportModel.ismbActive ? 'ismb' : 'lattice_girder',
        ismbSpec: tier >= 3 ? 'HEB 200' : tier === 2 ? 'ISMB 250' : 'ISMB 200',
        steelRibSpec: tier >= 3 ? 'HEB 200' : tier === 2 ? 'ISMB 250' : 'ISMB 200',
        ismbSpacingM: tier >= 3 ? 0.65 : tier === 2 ? 0.75 : 1.0,
        steelRibSpacingM: tier >= 3 ? 0.65 : tier === 2 ? 0.75 : 1.0,
        steelRibScope: scopeChoice,
        protectionSupportEnabled: tier >= 2 || poreWaterKpa >= 80 || Boolean(curSup.protectionSupportEnabled),
        forepolingEnabled: tier >= 2 || Boolean(curSup.forepolingEnabled),
        forepolingDiameterMm: 32,
        pipeRoofingEnabled: tier >= 3 || Boolean(curSup.pipeRoofingEnabled),
        pipeRoofingDiameterMm: 114,
        groutingEnabled: poreWaterKpa >= 100 || tier >= 3 || Boolean(curSup.groutingEnabled),
        groutingPressureBar: curSup.groutingPressureBar || 20,
      };
    };

    // Start at the tier most likely to reach FoS >= 1.50 in 1 solve; escalate once if still short
    const startTier =
      feaAfter.continuumFos < 0.9 || requiredAdditionalConfinementMpa > 0.85
        ? 2
        : 1;

    let chosenTier = startTier;
    let bestCandidateModel = parseAndBuildSupportEngineeringModel({
      supportSystem: buildCandidateConfig(chosenTier),
      pullLengthMeters: round.pullLengthMeters,
      equivalentRadiusM,
      spanWidthM,
      totalHeightM,
      effectiveP0Mpa,
      isVertShaft,
      isShaftHalfFace,
      shaftHalfSide,
      shaftMedianStatus,
      meshDomain,
    });
    let bestSol = solveFemPlaneStrain2D({
      mesh: meshDomain,
      overburdenDepthM,
      unitWeightKnM3,
      k0,
      poreWaterKpa,
      sigmaV_Mpa,
      sigmaH_Mpa,
      isVertShaft,
      isShaftHalfFace,
      shaftHalfSide,
      shaftMedianStatus,
      bolts: bestCandidateModel.boltBarInputs,
      liner: bestCandidateModel.linerInput,
      boltConfiningPressureMpa:
        bestCandidateModel.rockBoltsPressureMpa + bestCandidateModel.spotBoltsPressureMpa,
      boltLengthMeters: bestCandidateModel.boltLenM,
      boltScope: isVertShaft ? 'full' : bestCandidateModel.rockBoltScopeNorm,
      hoekBrownMb: mb,
      hoekBrownS: s,
      hoekBrownA: a,
      intactUcsMpa,
      relaxationFactorLambda,
    });

    const evalDemMin = (m: ParsedSupportEngineeringModel): number | null => {
      if (wedgePolygonsM.length === 0) return null;
      let minFos = Infinity;
      for (const wp of wedgePolygonsM) {
        const resForce = evaluateDemWedgeSupportForces({
          supportModel: m,
          polyM: wp.polyM,
          pMidM: wp.pMidM,
          perimWidthM: wp.perimWidthM,
          isCrownZone: wp.isCrownZone,
          isWallZone: wp.isWallZone,
          isVertShaft,
          failureMode: wp.failureMode,
          slideDirM: wp.slideDirM,
          jointNormalM: wp.jointNormalM,
          jointFrictionDeg: phiJDeg,
        });
        const totalRes = wp.resistingBeforeKn + resForce.totalAddedKn;
        const fos = wp.drivingKn > 0 ? totalRes / wp.drivingKn : 2.0;
        if (fos < minFos) minFos = fos;
      }
      return Number(minFos.toFixed(2));
    };

    let bestDemMin = evalDemMin(bestCandidateModel);
    if (
      (bestSol.continuumFos < targetFos || (bestDemMin !== null && bestDemMin < targetFos)) &&
      chosenTier < 3
    ) {
      chosenTier = 3;
      bestCandidateModel = parseAndBuildSupportEngineeringModel({
        supportSystem: buildCandidateConfig(3),
        pullLengthMeters: round.pullLengthMeters,
        equivalentRadiusM,
        spanWidthM,
        totalHeightM,
        effectiveP0Mpa,
        isVertShaft,
        isShaftHalfFace,
        shaftHalfSide,
        shaftMedianStatus,
        meshDomain,
      });
      bestSol = solveFemPlaneStrain2D({
        mesh: meshDomain,
        overburdenDepthM,
        unitWeightKnM3,
        k0,
        poreWaterKpa,
        sigmaV_Mpa,
        sigmaH_Mpa,
        isVertShaft,
        isShaftHalfFace,
        shaftHalfSide,
        shaftMedianStatus,
        bolts: bestCandidateModel.boltBarInputs,
        liner: bestCandidateModel.linerInput,
        boltConfiningPressureMpa:
          bestCandidateModel.rockBoltsPressureMpa + bestCandidateModel.spotBoltsPressureMpa,
        boltLengthMeters: bestCandidateModel.boltLenM,
        boltScope: isVertShaft ? 'full' : bestCandidateModel.rockBoltScopeNorm,
        hoekBrownMb: mb,
        hoekBrownS: s,
        hoekBrownA: a,
        intactUcsMpa,
        relaxationFactorLambda,
      });
      bestDemMin = evalDemMin(bestCandidateModel);
    }

    const recSup = bestCandidateModel.sup;
    const changesList: FemDemSupportUpgradeDelta[] = [
      {
        element: 'Systematic Rock Bolts',
        currentSpec: supportModel.rockBoltsActive
          ? `Ø${supportModel.boltDiaMm}mm L=${supportModel.boltLenM}m @ ${supportModel.boltSpInM}×${supportModel.boltSpLongM}m (${supportModel.rockBoltScopeNorm})`
          : 'Not Enabled',
        recommendedSpec: `Ø${bestCandidateModel.boltDiaMm}mm L=${bestCandidateModel.boltLenM}m @ ${bestCandidateModel.boltSpInM}×${bestCandidateModel.boltSpLongM}m (${bestCandidateModel.rockBoltScopeNorm})`,
        engineeringReason:
          boltAnchorageMarginMeters < 0.5
            ? `Anchors ≥ 1.0 m beyond governing yield/wedge depth (${governingDepthAfterM.toFixed(2)} m) and adds +${(
                bestCandidateModel.rockBoltsPressureMpa - supportModel.rockBoltsPressureMpa
              ).toFixed(3)} MPa confinement.`
            : 'Increases radial bolt confining pressure and key-block dowel clamping.',
      },
      {
        element: 'Shotcrete Lining',
        currentSpec:
          supportModel.sup.shotcreteEnabled && supportModel.shotcreteThickMm > 0
            ? `${supportModel.sup.shotcreteType || 'SFRS'} ${supportModel.shotcreteCrownThickMm}/${
                supportModel.shotcreteWallThickMm
              }mm (${supportModel.shotcreteScopeNorm})`
            : 'Not Enabled',
        recommendedSpec: `SFRS ${bestCandidateModel.shotcreteCrownThickMm}mm C / ${bestCandidateModel.shotcreteWallThickMm}mm W (${bestCandidateModel.shotcreteScopeNorm})`,
        engineeringReason:
          feaAfter.hasUnlinedInvertWarning || recSup.shotcreteScope === 'full'
            ? 'Closes invert arch (100% hoop ring) & raises SFRS cylinder pressure/punching shear.'
            : 'Increases thick-cylinder arch confinement and wedge perimeter shear capacity.',
      },
      {
        element: 'Welded Wire Mesh',
        currentSpec: supportModel.sup.wireMeshEnabled
          ? `${supportModel.sup.wireMeshType || '100×100×4.5mm'} (${supportModel.wireMeshScopeNorm})`
          : 'Not Enabled',
        recommendedSpec: `${recSup.wireMeshType} (${bestCandidateModel.wireMeshScopeNorm})`,
        engineeringReason:
          'Provides high-tensile double-layer skin retention and composite bond with SFRS.',
      },
      {
        element: 'Steel Ribs / Lattice Girders',
        currentSpec:
          supportModel.latticeActive || supportModel.ismbActive
            ? `${curSup.ismbSpec || curSup.steelRibSpec || curSup.latticeGirderSpec || 'Enabled'} (${supportModel.ribScopeNorm})`
            : 'Not Enabled',
        recommendedSpec: recSup.ismbEnabled
          ? `${recSup.ismbSpec} @ ${recSup.ismbSpacingM}m c/c (${bestCandidateModel.ribScopeNorm})`
          : `${recSup.latticeGirderSpec} @ ${recSup.latticeGirderSpacingM}m c/c`,
        engineeringReason:
          'Supplies immediate passive steel arch pressure, bending stiffness EI, and rib shear capacity.',
      },
      ...(recSup.forepolingEnabled || recSup.pipeRoofingEnabled || recSup.groutingEnabled
        ? [
            {
              element: 'Umbrella / Ground Control',
              currentSpec:
                supportModel.forepolingOrCanopyPressureMpa > 0 ? 'Partial Pre-Support' : 'None',
              recommendedSpec: [
                recSup.pipeRoofingEnabled ? 'Pipe Roofing Ø114mm' : null,
                recSup.forepolingEnabled ? 'Forepoling Ø32mm' : null,
                recSup.groutingEnabled ? 'Consolidation Grouting + Drainage' : null,
              ]
                .filter(Boolean)
                .join(' + '),
              engineeringReason:
                poreWaterKpa >= 100
                  ? 'Controls crown loosening ahead of face and relieves high hydrostatic pore pressure u_w.'
                  : 'Pre-confines unstable crown wedge apex and disturbed blast zone.',
            },
          ]
        : []),
    ];

    const achievesTargetFos =
      bestSol.continuumFos >= targetFos && (bestDemMin === null || bestDemMin >= targetFos);

    recommendedSupport = {
      summaryLabel: bestCandidateModel.activeSystemsSummary.join(' + '),
      recommendedConfig: recSup,
      changesList,
      verifiedFemFos: bestSol.continuumFos,
      verifiedDemFos: bestDemMin,
      verifiedMaxDispMm: bestSol.maxDispMm,
      verifiedCrownDispMm: bestSol.crownDispMm,
      verifiedPlasticDepthM: bestSol.maxPlasticDepthM,
      verifiedTotalPressureMpa: Number(bestSol.solvedSupportPressureMpa.toFixed(3)),
      verifiedStiffnessMpaPerM: bestCandidateModel.totalSupportStiffnessMpaPerM,
      achievesTargetFos,
      targetFos,
      verificationNote: achievesTargetFos
        ? `Verified via 3-Stage 2D CST FEM + DEM Solver (λ=${relaxationFactorLambda.toFixed(
            2
          )}): Recommended upgrade achieves FoS_FEM = ${bestSol.continuumFos.toFixed(2)}${
            bestDemMin !== null ? ` and FoS_DEM = ${bestDemMin.toFixed(2)}` : ''
          } (≥ 1.50), solved p_i = ${bestSol.solvedSupportPressureMpa.toFixed(
            3
          )} MPa, Crown ${feaAfter.crownDispMm.toFixed(2)}→${bestSol.crownDispMm.toFixed(
            2
          )} mm, Wall ${feaAfter.wallDispMm.toFixed(2)}→${bestSol.wallDispMm.toFixed(2)} mm.`
        : `Solved maximum NATM Full-Ring heavy package (HEB 200 + 300mm SFRS + Ø32mm bolts + Pipe Roof/Grouting) reaches FoS_FEM = ${bestSol.continuumFos.toFixed(
            2
          )} (${bestSol.maxDispMm.toFixed(
            2
          )} mm) under extreme overburden/weak rock (σ_v/σ_cm = ${(sigmaV_Mpa / Math.max(0.2, scmMpa)).toFixed(
            2
          )}). Consider top-heading & bench multi-stage excavation with yielding TH sliding ribs, pre-drainage holes, and concrete invert arch.`,
    };
  }

  return {
    inputDerivationSteps,
    numericalModelingSteps,
    supportRelations,
    verificationChecks,
    criticalityDiagnosis: {
      needsAction,
      overallStatus: effectiveDiagStatus,
      targetFos,
      currentFemFos: feaAfter.continuumFos,
      currentDemFos: minDemAfter,
      invertMinFos: feaAfter.unlinedInvertMinFos ?? null,
      governingMode,
      requiredAdditionalConfinementMpa,
      requiredAdditionalDemForceKn,
      reasons,
    },
    recommendedSupport,
  };
}
