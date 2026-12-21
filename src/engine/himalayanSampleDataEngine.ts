// ============================================================================
// HIMALAYAN METAMORPHIC BELT — MULTI-STRATA SAMPLE DATA ENGINE (50m – 105m+)
// Clean, geologically authentic, properly calibrated & mathematically aligned
// datasets across NATM Tunnel, Continuous 2D/3D Strip, Vertical Shaft,
// Surface Mapping (Slope/Bench/Trench/Outcrop), Core Logging, TBM & Mining.
// ============================================================================

import {
  buildBartonQSystemSupportConfig,
  buildDipSurfaceOutlineAndCentroid,
  buildRmr89SupportConfig,
  computeFaceTunnelOutlineDetails,
  computePanelCanvasGeometry,
  computePaylinePolygon,
  convertPhysicalMetricPointsToCanvas,
  createDefaultAlterationRecords,
  createDefaultCustomTickBoxGroups,
  createDefaultDiscontinuitySets,
  createDefaultMineralizationRecords,
  createDefaultSupportSystem,
  createDefaultSurveyOverbreak,
  loadFieldMappingStore,
  saveFieldMappingStoreImmediate,
  type FieldChannelSampleInterval,
  type FieldChannelSampleLine,
  type FieldDipPlaneSurface,
  type FieldDiscontinuitySetRecord,
  type FieldExcavationRound,
  type FieldJointSetId,
  type FieldJointTrace,
  type FieldLithologyStroke,
  type FieldMappingStoreState,
  type FieldPanelId,
  type FieldPoint2D,
  type FieldProjectItem,
  type FieldStructuralFeature,
  type FieldSupportSystemConfig,
  type FieldSurveyOverbreakData,
  type FieldTunnelLocationItem,
  type FieldWaterCondition,
  type FieldWaterMark,
} from './fieldMappingEngine';
import {
  buildISystemSupportPrescription,
  calculateISystem,
  type ISystemInput,
  type ISystemStructureType,
} from './iSystemClassificationEngine';
import {
  calculateRunMetrics,
  calculateSptNValue,
  createFieldBorelogReferenceExample,
  type BoreholeRecord,
  type CoreRunRecord,
  type SptSampleRecord,
  type StrataLayerRecord,
} from './coreLoggingEngine';
import {
  TBM_ACTIVE_LOCATION_KEY,
  TBM_ACTIVE_PROJECT_KEY,
  TBM_ACTIVE_RECORD_KEY,
  TBM_STORAGE_INITIALIZED_KEY,
  loadTbmProjects,
  saveTbmExcavationRecords,
  saveTbmForecasts,
  saveTbmInstrumentReadings,
  saveTbmLocations,
  saveTbmProjects,
  setActiveTbmLocationId,
  setActiveTbmProjectId,
  setActiveTbmRecordId,
} from './tbmStorageEngine';
import type {
  TbmExcavationRecord,
  TbmGeologicalForecastRecord,
  TbmGeologicalHazardRecord,
  TbmInstrumentReading,
  TbmLocationItem,
  TbmProjectItem,
} from '../types/tbm';
import {
  MINING_ACTIVE_DRILLHOLE_KEY,
  MINING_ACTIVE_LOCATION_KEY,
  MINING_ACTIVE_PROJECT_KEY,
  MINING_ACTIVE_STOPE_KEY,
  loadMiningDrillHoles,
  loadMiningProjects,
  saveMiningDrillHoles,
  saveMiningLocations,
  saveMiningProjects,
  saveMiningStopes,
  setActiveMiningDrillHoleId,
  setActiveMiningLocationId,
  setActiveMiningProjectId,
  setActiveMiningStopeId,
} from './miningStorageEngine';
import type {
  ExplorationGeologyNoteBlock,
  ExplorationMeterSplit,
  MiningAssayInterval,
  MiningCoreRun,
  MiningDrillHoleRecord,
  MiningGeologicalFeature,
  MiningLocationItem,
  MiningProjectItem,
  MiningStopeItem,
} from '../types/mining';
import type { FaceChannelSampleRecord } from '../types/tunnel';
import {
  DEFAULT_ASSAY_COLUMNS,
  DEFAULT_RGC_LEGEND_ITEMS,
} from './explorationLogReferencePreset';
import {
  calculateRealWorldPerimeter,
  calculateRealWorldPolygonArea,
  saveActiveOutcropDataset,
  type OutcropBoundaryPoint,
  type OutcropGraphMapDataset,
} from './outcropGraphMappingEngine';
import type { ShaftMappingRecord } from '../components/ShaftMappingWorkspaceModal';
import type { IndustryMode } from '../types/tunnel';

export const HIMALAYAN_SEED_FLAG_PREFIX = 'eswa_himalayan_autoseed_v2_';
export const MINING_STORAGE_INITIALIZED_KEY = 'eswa_mining_storage_initialized_v2';
export const SHAFT_MODAL_STORAGE_KEY = 'eswa_natm_shaft_mapping_records';
export const SHAFT_MODAL_LIST_STORAGE_KEY = 'eswa_natm_shaft_mapping_records_v2';

// ============================================================================
// DETERMINISTIC PRNG & GEOMETRIC HELPERS
// ============================================================================

function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v: number): number {
  return Number(v.toFixed(1));
}

function round2(v: number): number {
  return Number(v.toFixed(2));
}

function round3(v: number): number {
  return Number(v.toFixed(3));
}

/**
 * Clips a convex polygon in physical meters [0..w] x [0..h] by half-plane:
 * keepSide === 'gte': nx*x + ny*y >= c
 * keepSide === 'lte': nx*x + ny*y <= c
 */
function clipMetricRectByHalfPlane(
  w: number,
  h: number,
  nx: number,
  ny: number,
  c: number,
  keepSide: 'gte' | 'lte'
): { x: number; y: number }[] {
  const rect: { x: number; y: number }[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const inside = (p: { x: number; y: number }) => {
    const val = nx * p.x + ny * p.y - c;
    return keepSide === 'gte' ? val >= -1e-6 : val <= 1e-6;
  };
  const intersect = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const fa = nx * a.x + ny * a.y - c;
    const fb = nx * b.x + ny * b.y - c;
    const denom = fa - fb;
    const t = Math.abs(denom) < 1e-9 ? 0.5 : clamp(fa / denom, 0, 1);
    return {
      x: round3(a.x + t * (b.x - a.x)),
      y: round3(a.y + t * (b.y - a.y)),
    };
  };

  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < rect.length; i++) {
    const cur = rect[i];
    const prev = rect[(i + rect.length - 1) % rect.length];
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersect(prev, cur));
    }
  }
  return out;
}

/**
 * Finds the two boundary intersection points of line nx*x + ny*y = c inside [0..w] x [0..h].
 */
function intersectLineWithMetricRect(
  w: number,
  h: number,
  nx: number,
  ny: number,
  c: number
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const pushUnique = (p: { x: number; y: number }) => {
    if (p.x < -1e-4 || p.x > w + 1e-4 || p.y < -1e-4 || p.y > h + 1e-4) return;
    const cp = { x: round3(clamp(p.x, 0, w)), y: round3(clamp(p.y, 0, h)) };
    if (!pts.some((q) => Math.hypot(q.x - cp.x, q.y - cp.y) < 1e-2)) {
      pts.push(cp);
    }
  };
  if (Math.abs(ny) > 1e-6) {
    pushUnique({ x: 0, y: c / ny });
    pushUnique({ x: w, y: (c - nx * w) / ny });
  }
  if (Math.abs(nx) > 1e-6) {
    pushUnique({ x: c / nx, y: 0 });
    pushUnique({ x: (c - ny * h) / nx, y: h });
  }
  return pts.slice(0, 2);
}

/**
 * Clips a line segment (p0 -> p1) strictly inside padded bounds [padX..w-padX] x [padY..h-padY]
 * using Liang-Barsky so joint traces stay cleanly inside the tunnel surface with realistic endpoints.
 */
function clipSegmentToMetricBox(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  w: number,
  h: number,
  padX = 0.08,
  padY = 0.08
): [{ x: number; y: number }, { x: number; y: number }] | null {
  const minX = Math.min(padX, w * 0.15);
  const maxX = Math.max(minX + 0.1, w - minX);
  const minY = Math.min(padY, h * 0.15);
  const maxY = Math.max(minY + 0.1, h - minY);

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, p0.x - minX],
    [dx, maxX - p0.x],
    [-dy, p0.y - minY],
    [dy, maxY - p0.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  if (t0 >= t1) return null;
  return [
    { x: round3(p0.x + t0 * dx), y: round3(p0.y + t0 * dy) },
    { x: round3(p0.x + t1 * dx), y: round3(p0.y + t1 * dy) },
  ];
}

function polygonArea2D(pts: { x: number; y: number }[]): number {
  if (pts.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

// ============================================================================
// 5 HIMALAYAN METAMORPHIC BELT FORMATIONS
// ============================================================================

export type HimalayanZoneKey =
  | 'GNEISS'
  | 'PHYLLITE'
  | 'SCHIST_SHEAR'
  | 'DOLOMITIC_LIMESTONE'
  | 'QUARTZITE';

interface HimalayanFormationSpec {
  key: HimalayanZoneKey;
  zoneName: string;
  rockId: string;
  rockName: string;
  rockCode: string;
  color: string;
  bandCatalogId?: 'foliation_s1' | 'bedding_s0' | 'quartz_vein' | 'shale_vein' | 'pegmatite_vein' | 'mafic_dyke_band' | 'shear_zone';
  bandPatternId?: string;
  bandName?: string;
  bandColor?: string;
  weathering: 'WI' | 'WII' | 'WIII' | 'WIV' | 'WV';
  coreWeathering: 'W1' | 'W2' | 'W3' | 'W4' | 'W5';
  strengthIndex: 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
  coreStrength: 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  ucsMpa: number;
  pullLengthM: number;
  excavationMode: string;
  excavationApproach: string;
  waterCondition: FieldWaterCondition;
  inflowLMin: number;
  faceStability: 'Stable' | 'Minor Ravelling' | 'Wedge Fall' | 'Crown Overbreak' | 'Squeezing';
  // Q-System
  rqd: number;
  jn: number;
  jr: number;
  ja: number;
  jw: number;
  srf: number;
  // RMR89
  rmrUcs: number;
  rmrRqd: number;
  rmrSpacing: number;
  rmrCondition: number;
  rmrWater: number;
  rmrOrientation: number;
  // GSI
  gsiValue: number;
  rockMassStructuralType: string;
  surfaceQualityType: string;
  // Discontinuity Sets
  sets: {
    id: FieldJointSetId;
    dipDir: number;
    dip: number;
    spacing: string;
    persistence: string;
    aperture: string;
    roughness: string;
    infilling: string;
    weathering: string;
    groundwater: string;
    remarks: string;
  }[];
  hasShearZone: boolean;
  hasThrustFault: boolean;
  descriptionTemplate: string;
  overbreakPct: number;
  overbreakCause: 'no_overbreak' | 'geological' | 'mechanical' | 'both';
  overbreakReason: string;
  preferredSupportBasis: 'q' | 'rmr' | 'i_system' | 'nmt';
}

const HIMALAYAN_FORMATIONS: Record<HimalayanZoneKey, HimalayanFormationSpec> = {
  GNEISS: {
    key: 'GNEISS',
    zoneName: 'Zone 1 — Massive Granitic Gneiss',
    rockId: 'gneiss',
    rockName: 'Gneiss',
    rockCode: 'GNS',
    color: '#ede9fe',
    bandCatalogId: 'pegmatite_vein',
    bandPatternId: 'band_pegmatite',
    bandName: 'Pegmatite / Aplite Vein Band',
    bandColor: '#ffe4e6',
    weathering: 'WI',
    coreWeathering: 'W2',
    strengthIndex: 'S1',
    coreStrength: 'R5',
    ucsMpa: 135,
    pullLengthM: 4.2,
    excavationMode: 'Drill & Blast',
    excavationApproach: 'Full Face',
    waterCondition: 'Damp',
    inflowLMin: 1.5,
    faceStability: 'Stable',
    // Q = (88/4)*(3.0/1.0)*(1.0/1.0) = 66.0 -> Class I (Very Good, Spot Bolts only, NO pipe roofing)
    rqd: 88,
    jn: 4,
    jr: 3.0,
    ja: 1.0,
    jw: 1.0,
    srf: 1.0,
    // RMR = 12 + 17 + 15 + 25 + 15 - 2 = 82 -> Class I (Very Good Rock)
    rmrUcs: 12,
    rmrRqd: 17,
    rmrSpacing: 15,
    rmrCondition: 25,
    rmrWater: 15,
    rmrOrientation: -2,
    gsiValue: 74,
    rockMassStructuralType: 'INTACT OR MASSIVE',
    surfaceQualityType: 'VERY GOOD',
    sets: [
      {
        id: 'J1',
        dipDir: 58,
        dip: 64,
        spacing: '60 - 200 cm (Moderate)',
        persistence: '3 - 10 m (Medium)',
        aperture: 'Tight (< 0.1 mm)',
        roughness: 'Rough / Undulating',
        infilling: 'None / Tight',
        weathering: 'WI - Fresh',
        groundwater: 'Dry',
        remarks: 'Gneissic foliation S1 tightly healed with feldspar-quartz bands',
      },
      {
        id: 'J2',
        dipDir: 148,
        dip: 72,
        spacing: '> 200 cm (Wide)',
        persistence: '1 - 3 m (Low)',
        aperture: 'Tight (< 0.1 mm)',
        roughness: 'Rough / Stepped',
        infilling: 'Quartz / Calcite',
        weathering: 'WI - Fresh',
        groundwater: 'Damp',
        remarks: 'Steep sub-orthogonal conjugate joint set, tight blocks',
      },
    ],
    hasShearZone: false,
    hasThrustFault: false,
    descriptionTemplate:
      'Fresh to slightly weathered medium-to-coarse grained Himalayan Granitic Gneiss with well-developed quartzofeldspathic banding and minor healed pegmatite stringers. Widely spaced tight joints; clean self-supporting Class I perimeter.',
    overbreakPct: 2.1,
    overbreakCause: 'no_overbreak',
    overbreakReason: 'Controlled smooth perimeter blasting held excavation cleanly inside contractual payline.',
    preferredSupportBasis: 'rmr',
  },
  PHYLLITE: {
    key: 'PHYLLITE',
    zoneName: 'Zone 2 — Quartzitic Phyllite',
    rockId: 'phyllite',
    rockName: 'Phyllite',
    rockCode: 'PHY',
    color: '#dcfce7',
    bandCatalogId: 'foliation_s1',
    bandPatternId: 'band_foliation_s1',
    bandName: 'Foliation / Schistosity Band (S1)',
    bandColor: '#dcfce7',
    weathering: 'WIII',
    coreWeathering: 'W3',
    strengthIndex: 'S3',
    coreStrength: 'R3',
    ucsMpa: 45,
    pullLengthM: 3.5,
    excavationMode: 'Drill & Blast',
    excavationApproach: 'Full Face',
    waterCondition: 'Wet',
    inflowLMin: 12,
    faceStability: 'Wedge Fall',
    // Q = (66/9)*(2.0/1.5)*(0.66/1.0) = 6.45 -> Class III (Fair Rock)
    rqd: 66,
    jn: 9,
    jr: 2.0,
    ja: 1.5,
    jw: 0.66,
    srf: 1.0,
    // RMR = 4 + 13 + 10 + 18 + 10 - 5 = 50 -> Class III (Fair Rock)
    rmrUcs: 4,
    rmrRqd: 13,
    rmrSpacing: 10,
    rmrCondition: 18,
    rmrWater: 10,
    rmrOrientation: -5,
    gsiValue: 50,
    rockMassStructuralType: 'BLOCKY',
    surfaceQualityType: 'GOOD',
    sets: [
      {
        id: 'J-Bedding',
        dipDir: 195,
        dip: 42,
        spacing: '20 - 60 cm (Close)',
        persistence: '10 - 20 m (High)',
        aperture: '0.1 - 1.0 mm',
        roughness: 'Smooth / Undulating',
        infilling: 'Surface Staining Only',
        weathering: 'WIII - Moderately Weathered',
        groundwater: 'Damp',
        remarks: 'Dominant phyllitic cleavage dipping unfavorably into left crown shoulder',
      },
      {
        id: 'J1',
        dipDir: 85,
        dip: 68,
        spacing: '20 - 60 cm (Close)',
        persistence: '3 - 10 m (Medium)',
        aperture: '1.0 - 5.0 mm',
        roughness: 'Rough / Planar',
        infilling: 'Non-softening < 5 mm',
        weathering: 'WII - Slightly Weathered',
        groundwater: 'Wet',
        remarks: 'Cross-cutting quartzitic tension joint with minor sericite coating',
      },
      {
        id: 'J2',
        dipDir: 315,
        dip: 55,
        spacing: '60 - 200 cm (Moderate)',
        persistence: '1 - 3 m (Low)',
        aperture: '0.1 - 1.0 mm',
        roughness: 'Smooth / Planar',
        infilling: 'None / Tight',
        weathering: 'WII - Slightly Weathered',
        groundwater: 'Damp',
        remarks: 'Sub-orthogonal minor joint set forming local crown wedges',
      },
    ],
    hasShearZone: false,
    hasThrustFault: false,
    descriptionTemplate:
      'Grey-green moderately foliated Quartzitic Phyllite with quartzose psammite interbeds and three discontinuity sets. Local crown wedge loosening along glossy sericite S1 cleavage; wet joint seepage.',
    overbreakPct: 6.4,
    overbreakCause: 'geological',
    overbreakReason: 'Crown wedge detachment along intersection of S1 phyllitic cleavage and steep J1 fracture set.',
    preferredSupportBasis: 'q',
  },
  SCHIST_SHEAR: {
    key: 'SCHIST_SHEAR',
    zoneName: 'Zone 3 — Biotite Schist & Tectonic Shear Zone',
    rockId: 'schist',
    rockName: 'Mica Schist',
    rockCode: 'SCH',
    color: '#d1fae5',
    bandCatalogId: 'shear_zone',
    bandPatternId: 'shear_zone',
    bandName: 'Shear / Clay Gouge Band',
    bandColor: '#fecaca',
    weathering: 'WIV',
    coreWeathering: 'W4',
    strengthIndex: 'S4',
    coreStrength: 'R2',
    ucsMpa: 16,
    pullLengthM: 1.8,
    excavationMode: 'Mechanical / Roadheader',
    excavationApproach: 'Top Heading & Bench',
    waterCondition: 'Flowing',
    inflowLMin: 68,
    faceStability: 'Squeezing',
    // Q = (20/15)*(1.0/6.0)*(0.5/2.5) = 0.044 -> Class V / (I)-09 Extremely Poor
    rqd: 20,
    jn: 15,
    jr: 1.0,
    ja: 6.0,
    jw: 0.5,
    srf: 2.5,
    // RMR = 2 + 3 + 5 + 6 + 4 - 5 = 15 -> Class V (Very Poor)
    rmrUcs: 2,
    rmrRqd: 3,
    rmrSpacing: 5,
    rmrCondition: 6,
    rmrWater: 4,
    rmrOrientation: -5,
    gsiValue: 24,
    rockMassStructuralType: 'DISINTEGRATED',
    surfaceQualityType: 'POOR',
    sets: [
      {
        id: 'J-Bedding',
        dipDir: 175,
        dip: 35,
        spacing: '< 6 cm (Extremely Close)',
        persistence: '> 20 m (Very High)',
        aperture: '> 5.0 mm (Open)',
        roughness: 'Slickensided / Planar',
        infilling: 'Soft Clay > 5 mm',
        weathering: 'WIV - Highly Weathered',
        groundwater: 'Flowing',
        remarks: 'Crushed graphitic biotite schist sheared along thrust sole with saturated fault gouge',
      },
      {
        id: 'J1',
        dipDir: 255,
        dip: 58,
        spacing: '6 - 20 cm (Very Close)',
        persistence: '10 - 20 m (High)',
        aperture: '1.0 - 5.0 mm',
        roughness: 'Slickensided / Undulating',
        infilling: 'Swelling Clay / Gouge',
        weathering: 'WIV - Highly Weathered',
        groundwater: 'Dripping',
        remarks: 'Riedel shear fractures feeding crown overbreak and squeezing convergence',
      },
      {
        id: 'J2',
        dipDir: 15,
        dip: 70,
        spacing: '6 - 20 cm (Very Close)',
        persistence: '3 - 10 m (Medium)',
        aperture: '1.0 - 5.0 mm',
        roughness: 'Smooth / Planar',
        infilling: 'Soft Clay < 5 mm',
        weathering: 'WIII - Moderately Weathered',
        groundwater: 'Dripping',
        remarks: 'High-angle cross shear disaggregating schist folia into friable blocks',
      },
    ],
    hasShearZone: true,
    hasThrustFault: true,
    descriptionTemplate:
      'CRITICAL GEOLOGICAL ZONE: Sheared Biotite-Chlorite Schist bisected by a 0.9–1.5m Main Central Thrust clay-gouge splay with slickensided S-C fabrics and 55–78 L/min groundwater inflow. Requires immediate SFRS sealing, steel ribs & pipe-roof umbrella.',
    overbreakPct: 16.5,
    overbreakCause: 'geological',
    overbreakReason: 'Severe crown chimney ravelling and haunch squeezing in thrust-sheared biotite schist gouge.',
    preferredSupportBasis: 'i_system',
  },
  DOLOMITIC_LIMESTONE: {
    key: 'DOLOMITIC_LIMESTONE',
    zoneName: 'Zone 4 — Fractured Dolomitic Limestone',
    rockId: 'dolomite',
    rockName: 'Dolomite',
    rockCode: 'DOL',
    color: '#dbeafe',
    bandCatalogId: 'bedding_s0',
    bandPatternId: 'band_bedding_s0',
    bandName: 'Bedding / Stratification Band (S0)',
    bandColor: '#fef9c3',
    weathering: 'WII',
    coreWeathering: 'W2',
    strengthIndex: 'S2',
    coreStrength: 'R4',
    ucsMpa: 72,
    pullLengthM: 3.9,
    excavationMode: 'Drill & Blast',
    excavationApproach: 'Full Face',
    waterCondition: 'Dripping',
    inflowLMin: 18,
    faceStability: 'Crown Overbreak',
    // Q = (62/9)*(2.0/2.0)*(0.66/1.0) = 4.55 -> Class III (Fair Rock)
    rqd: 62,
    jn: 9,
    jr: 2.0,
    ja: 2.0,
    jw: 0.66,
    srf: 1.0,
    // RMR = 7 + 13 + 10 + 20 + 7 - 2 = 55 -> Class III (Fair Rock)
    rmrUcs: 7,
    rmrRqd: 13,
    rmrSpacing: 10,
    rmrCondition: 20,
    rmrWater: 7,
    rmrOrientation: -2,
    gsiValue: 53,
    rockMassStructuralType: 'BLOCKY',
    surfaceQualityType: 'GOOD',
    sets: [
      {
        id: 'J-Bedding',
        dipDir: 162,
        dip: 38,
        spacing: '20 - 60 cm (Close)',
        persistence: '10 - 20 m (High)',
        aperture: '1.0 - 5.0 mm',
        roughness: 'Rough / Undulating',
        infilling: 'Quartz / Calcite',
        weathering: 'WII - Slightly Weathered',
        groundwater: 'Dripping',
        remarks: 'Well-bedded blue-grey dolomitic limestone with minor karstic solution vugs',
      },
      {
        id: 'J1',
        dipDir: 72,
        dip: 76,
        spacing: '20 - 60 cm (Close)',
        persistence: '3 - 10 m (Medium)',
        aperture: '0.1 - 1.0 mm',
        roughness: 'Rough / Stepped',
        infilling: 'Non-softening < 5 mm',
        weathering: 'WII - Slightly Weathered',
        groundwater: 'Wet',
        remarks: 'Steep cross-bedding joint set draining carbonate fracture network',
      },
      {
        id: 'J2',
        dipDir: 292,
        dip: 64,
        spacing: '60 - 200 cm (Moderate)',
        persistence: '3 - 10 m (Medium)',
        aperture: '0.1 - 1.0 mm',
        roughness: 'Smooth / Undulating',
        infilling: 'Quartz / Calcite',
        weathering: 'WII - Slightly Weathered',
        groundwater: 'Damp',
        remarks: 'Calcite-veined oblique fracture set',
      },
    ],
    hasShearZone: false,
    hasThrustFault: false,
    descriptionTemplate:
      'Thin-to-medium bedded blue-grey Himalayan Dolomitic Limestone with calcite-healed veins and minor solution widening along S0 bedding. Moderate crown dripping; stable under pattern rock bolting and SFRS lining.',
    overbreakPct: 5.2,
    overbreakCause: 'both',
    overbreakReason: 'Blocky carbonate release along intersecting bedding S0 and steep joint J1.',
    preferredSupportBasis: 'rmr',
  },
  QUARTZITE: {
    key: 'QUARTZITE',
    zoneName: 'Zone 5 — Fresh Massive Quartzite',
    rockId: 'quartzite',
    rockName: 'Quartzite',
    rockCode: 'QTZ',
    color: '#fef9c3',
    bandCatalogId: 'quartz_vein',
    bandPatternId: 'quartz_vein',
    bandName: 'Quartz / Calcite Vein Band',
    bandColor: '#ffffff',
    weathering: 'WI',
    coreWeathering: 'W1',
    strengthIndex: 'S1',
    coreStrength: 'R5',
    ucsMpa: 185,
    pullLengthM: 4.5,
    excavationMode: 'Drill & Blast',
    excavationApproach: 'Full Face',
    waterCondition: 'Dry',
    inflowLMin: 0.2,
    faceStability: 'Stable',
    // Q = (94/2)*(3.0/1.0)*(1.0/1.0) = 141.0 -> Class I (Extremely Good)
    rqd: 94,
    jn: 2,
    jr: 3.0,
    ja: 1.0,
    jw: 1.0,
    srf: 1.0,
    // RMR = 15 + 20 + 15 + 25 + 15 - 2 = 88 -> Class I (Very Good Rock)
    rmrUcs: 15,
    rmrRqd: 20,
    rmrSpacing: 15,
    rmrCondition: 25,
    rmrWater: 15,
    rmrOrientation: -2,
    gsiValue: 80,
    rockMassStructuralType: 'INTACT OR MASSIVE',
    surfaceQualityType: 'VERY GOOD',
    sets: [
      {
        id: 'J1',
        dipDir: 112,
        dip: 78,
        spacing: '> 200 cm (Wide)',
        persistence: '1 - 3 m (Low)',
        aperture: 'Tight (< 0.1 mm)',
        roughness: 'Rough / Stepped',
        infilling: 'None / Tight',
        weathering: 'WI - Fresh',
        groundwater: 'Dry',
        remarks: 'Widely spaced silica-welded joints in high-modulus quartzite',
      },
      {
        id: 'J2',
        dipDir: 205,
        dip: 82,
        spacing: '> 200 cm (Wide)',
        persistence: '< 1 m (Very Low)',
        aperture: 'Tight (< 0.1 mm)',
        roughness: 'Rough / Undulating',
        infilling: 'None / Tight',
        weathering: 'WI - Fresh',
        groundwater: 'Dry',
        remarks: 'Dry, tight incipient joints; high quartz abrasivity',
      },
    ],
    hasShearZone: false,
    hasThrustFault: false,
    descriptionTemplate:
      'Fresh, very strong crystalline white-to-buff Himalayan Quartzite (UCS ~185 MPa). Massive self-supporting Class I rock mass with dry clean perimeter and >85% half-cast factor; spot bolts only.',
    overbreakPct: 1.4,
    overbreakCause: 'no_overbreak',
    overbreakReason: 'Exceptionally sound quartzite; minor localized blast roughness strictly within 150mm payline.',
    preferredSupportBasis: 'i_system',
  },
};

// ============================================================================
// I-SYSTEM INPUT BUILDER FOR HIMALAYAN ZONES
// ============================================================================

function buildZoneISystemInput(
  zone: HimalayanZoneKey,
  structureType: ISystemStructureType,
  openingSpanM: number,
  openingHeightM: number
): ISystemInput {
  const openingDimensionDmm = Math.round(openingSpanM * 1000);
  const openingHeightHmm = Math.round(openingHeightM * 1000);
  const bhRatio = openingSpanM / Math.max(1, openingHeightM);
  const sseId: ISystemInput['sseId'] =
    bhRatio >= 1.25 ? 'bh_190_130' : bhRatio >= 0.75 ? 'bh_120_080' : 'bh_070_050';

  if (zone === 'GNEISS') {
    return {
      structureType,
      soilMediumMode: false,
      openingDimensionDmm,
      openingHeightHmm,
      stressRegime: 'SIGMA_V_GE_SIGMA_H',
      specifiedIntactUcsMpa: 135,
      adnId: 'adn_0_9',
      adsId: 'ads_2',
      adiId: 'adi_31_60',
      adaId: 'ada_tight',
      addId: 'add_unweathered',
      adfId: 'adf_high',
      adpId: 'adp_lt_09d',
      cpcId: 'cpc_fractured_slightly',
      cscId: 'csc_continuum_massive',
      hgcId: 'hgc_damp',
      hgsId: 'hgs_ge7',
      pccId: 'pcc_indurated',
      pdcId: 'pdc_never_thumbnail',
      ppsId: 'pps_na_rock',
      ppmId: 'ppm_na_rock',
      pbwId: 'pbw_5000',
      scsId: 'scs_149_100',
      sseId,
      dfiId: 'dfi_l',
      etiId: 'eti_ctld_blast',
      specialBehaviors: { bp: false, td: false, vp: false },
    };
  }

  if (zone === 'PHYLLITE') {
    return {
      structureType,
      soilMediumMode: false,
      openingDimensionDmm,
      openingHeightHmm,
      stressRegime: 'SIGMA_V_GE_SIGMA_H',
      specifiedIntactUcsMpa: 45,
      adnId: 'adn_15_19',
      adsId: 'ads_3',
      adiId: 'adi_31_60',
      adaId: 'ada_semi_tight',
      addId: 'add_semi_integrated',
      adfId: 'adf_moderate',
      adpId: 'adp_ge_09d',
      cpcId: 'cpc_fractured_moderately',
      cscId: 'csc_foliated',
      hgcId: 'hgc_wet',
      hgsId: 'hgs_4',
      pccId: 'pcc_picked_difficult',
      pdcId: 'pdc_hardly_thumbnail',
      ppsId: 'pps_na_rock',
      ppmId: 'ppm_na_rock',
      pbwId: 'pbw_3500',
      scsId: 'scs_49_30',
      sseId,
      dfiId: 'dfi_m',
      etiId: 'eti_ctld_blast',
      specialBehaviors: { bp: false, td: false, vp: false },
    };
  }

  if (zone === 'SCHIST_SHEAR') {
    return {
      structureType,
      soilMediumMode: false,
      openingDimensionDmm,
      openingHeightHmm,
      stressRegime: 'SIGMA_V_GE_SIGMA_H',
      specifiedIntactUcsMpa: 16,
      adnId: 'adn_ge_25',
      adsId: 'ads_ge_4',
      adiId: 'adi_61_90',
      adaId: 'ada_open',
      addId: 'add_weathered',
      adfId: 'adf_low',
      adpId: 'adp_ge_09d',
      cpcId: 'cpc_sheared',
      cscId: 'csc_foliated',
      hgcId: 'hgc_flow',
      hgsId: 'hgs_2',
      pccId: 'pcc_picked_easily',
      pdcId: 'pdc_thumbnail',
      ppsId: 'pps_na_rock',
      ppmId: 'ppm_na_rock',
      pbwId: 'pbw_2500',
      scsId: 'scs_19_10',
      sseId,
      dfiId: 'dfi_h',
      etiId: 'eti_me_nonex',
      specialBehaviors: { bp: false, td: true, vp: false },
    };
  }

  if (zone === 'DOLOMITIC_LIMESTONE') {
    return {
      structureType,
      soilMediumMode: false,
      openingDimensionDmm,
      openingHeightHmm,
      stressRegime: 'SIGMA_V_GE_SIGMA_H',
      specifiedIntactUcsMpa: 72,
      adnId: 'adn_10_14',
      adsId: 'ads_3',
      adiId: 'adi_31_60',
      adaId: 'ada_semi_tight',
      addId: 'add_semi_integrated',
      adfId: 'adf_moderate',
      adpId: 'adp_lt_09d',
      cpcId: 'cpc_fractured_moderately',
      cscId: 'csc_layered_100_10',
      hgcId: 'hgc_drip',
      hgsId: 'hgs_4',
      pccId: 'pcc_large_particles',
      pdcId: 'pdc_never_thumbnail',
      ppsId: 'pps_na_rock',
      ppmId: 'ppm_na_rock',
      pbwId: 'pbw_4000',
      scsId: 'scs_74_50',
      sseId,
      dfiId: 'dfi_m',
      etiId: 'eti_ctld_blast',
      specialBehaviors: { bp: false, td: false, vp: false },
    };
  }

  // QUARTZITE (Class I / (I)-01 / (I)-02)
  return {
    structureType,
    soilMediumMode: false,
    openingDimensionDmm,
    openingHeightHmm,
    stressRegime: 'SIGMA_V_GE_SIGMA_H',
    specifiedIntactUcsMpa: 185,
    adnId: 'adn_0_9',
    adsId: 'ads_1',
    adiId: 'adi_0_10',
    adaId: 'ada_tight',
    addId: 'add_unweathered',
    adfId: 'adf_high',
    adpId: 'adp_lt_09d',
    cpcId: 'cpc_homogeneous',
    cscId: 'csc_continuum_massive',
    hgcId: 'hgc_dry',
    hgsId: 'hgs_ge7',
    pccId: 'pcc_indurated',
    pdcId: 'pdc_never_thumbnail',
    ppsId: 'pps_na_rock',
    ppmId: 'ppm_na_rock',
    pbwId: 'pbw_ge6000',
    scsId: 'scs_199_150',
    sseId,
    dfiId: 'dfi_el',
    etiId: 'eti_ctld_blast',
    specialBehaviors: { bp: false, td: false, vp: false },
  };
}

// ============================================================================
// SUPPORT CONFIG GENERATOR ALIGNED TO ACTIVE CLASSIFICATION
// ============================================================================

function buildAlignedSupportSystem(
  zoneSpec: HimalayanFormationSpec,
  qVal: number,
  rmrVal: number,
  iInput: ISystemInput,
  basis: 'q' | 'rmr' | 'i_system' | 'nmt',
  isVerticalShaft: boolean,
  tunnelSpanM: number
): FieldSupportSystemConfig {
  const base = createDefaultSupportSystem();

  if (basis === 'rmr') {
    const cfg = buildRmr89SupportConfig(base, {
      rmrTotal: rmrVal,
      isVerticalShaft,
      userConfigured: true,
    });
    return {
      ...cfg,
      remarks: `${cfg.supportClass} (RMR=${rmrVal}) auto-prescribed for ${zoneSpec.rockName}.`,
    };
  }

  if (basis === 'q' || basis === 'nmt') {
    const cfg = buildBartonQSystemSupportConfig(base, {
      qValue: qVal,
      spanM: tunnelSpanM,
      esr: 1.0,
      mode: basis,
      isVerticalShaft,
      userConfigured: true,
    });
    return {
      ...cfg,
      remarks: `${cfg.supportClass} (Q=${qVal.toFixed(2)}) auto-prescribed for ${zoneSpec.rockName}.`,
    };
  }

  const iRes = calculateISystem(iInput);
  const rx = buildISystemSupportPrescription(iInput, iRes, { isVerticalShaft });
  if (!rx) {
    return buildRmr89SupportConfig(base, { rmrTotal: rmrVal, isVerticalShaft, userConfigured: true });
  }

  return {
    ...base,
    supportClass: `${rx.iClassId} — ${rx.qualityLabel}`,
    userConfiguredSupport: true,
    supportBasis: 'i_system',
    rockClass: rx.iClassId,
    wireMeshEnabled: rx.wireMeshEnabled,
    wireMeshScope: rx.wireMeshScope,
    wireMeshType: rx.wireMeshType,
    rockBoltsEnabled: rx.rockBoltsEnabled,
    rockBoltEnabled: rx.rockBoltsEnabled,
    rockBoltScope: rx.rockBoltScope,
    rockBoltType: rx.rockBoltType,
    rockBoltDiameterMm: rx.rockBoltDiameterMm,
    rockBoltLengthM: rx.rockBoltLengthM,
    rockBoltInPlaneSpacingM: rx.rockBoltInPlaneSpacingM,
    rockBoltLongitudinalSpacingM: rx.rockBoltLongitudinalSpacingM,
    rockBoltSpacingInPlaneM: rx.rockBoltInPlaneSpacingM,
    rockBoltSpacingPullM: rx.rockBoltLongitudinalSpacingM,
    shotcreteEnabled: rx.shotcreteEnabled,
    shotcreteScope: rx.shotcreteScope,
    shotcreteType: rx.shotcreteType,
    shotcreteCrownThicknessMm: rx.shotcreteCrownThicknessMm,
    shotcreteWallThicknessMm: rx.shotcreteWallThicknessMm,
    shotcreteThicknessMm: rx.shotcreteCrownThicknessMm,
    latticeGirderEnabled: rx.latticeGirderEnabled,
    latticeGirderSpec: rx.latticeGirderSpec,
    latticeGirderSpacingM: rx.latticeGirderSpacingM,
    ismbEnabled: rx.ismbEnabled,
    ismbSpec: rx.ismbSpec,
    ismbSpacingM: rx.ismbSpacingM,
    steelRibType: rx.ismbEnabled ? 'ismb' : rx.latticeGirderEnabled ? 'lattice_girder' : 'none',
    steelRibSpec: rx.ismbEnabled ? rx.ismbSpec : rx.latticeGirderSpec,
    steelRibSpacingM: rx.ismbEnabled ? rx.ismbSpacingM : rx.latticeGirderSpacingM,
    spotBoltsEnabled: rx.spotBoltsEnabled,
    spotBolts: [],
    protectionSupportEnabled: rx.protectionSupportEnabled,
    forepolingEnabled: rx.forepolingEnabled,
    forepolingType: rx.forepolingType,
    forepolingDiameterMm: rx.forepolingDiameterMm,
    forepolingLengthM: rx.forepolingLengthM,
    forepolingSpacingCm: rx.forepolingSpacingCm,
    pipeRoofingEnabled: rx.pipeRoofingEnabled,
    pipeRoofingSpec: rx.pipeRoofingSpec,
    pipeRoofingDiameterMm: rx.pipeRoofingDiameterMm,
    pipeRoofingLengthM: rx.pipeRoofingLengthM,
    pipeRoofingSpacingCm: rx.pipeRoofingSpacingCm,
    groutingEnabled: rx.groutingEnabled,
    groutingType: rx.groutingType,
    groutingHoleLengthM: rx.groutingHoleLengthM,
    groutingSpacingM: rx.groutingSpacingM,
    groutingPressureBar: rx.groutingPressureBar,
    soilNailEnabled: rx.soilNailEnabled,
    soilNailsEnabled: rx.soilNailEnabled,
    soilNailType: rx.soilNailType,
    soilNailLengthM: rx.soilNailLengthM,
    soilNailSpacingM: rx.soilNailSpacingM,
    soilNailAngleDeg: rx.soilNailAngleDeg,
    soilNailGroutPressureBar: rx.soilNailGroutPressureBar,
    spikePlateType: rx.spikePlateType,
    weepHolesEnabled: rx.weepHolesEnabled,
    weepHolesSpacingM: rx.weepHolesSpacingM,
    subHorizontalDrainsEnabled: rx.subHorizontalDrainsEnabled,
    subHorizontalDrainsLengthM: rx.subHorizontalDrainsLengthM,
    crestDrainDitchEnabled: rx.crestDrainDitchEnabled,
    slopeStabilizationSummary: rx.slopeStabilizationSummary,
    remarks: rx.summaryLine,
  };
}

// ============================================================================
// ACCURATE METRIC-BOUNDED PANEL GEOMETRY GENERATOR (ZERO OVERFLOW / CLIPPING)
// ============================================================================

interface PanelMetricDims {
  wM: number;
  hM: number;
}

function getPanelMetricDims(
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): PanelMetricDims {
  const geom = computePanelCanvasGeometry(panel, location, round);
  return {
    wM: Math.max(0.5, geom.panelWidthM),
    hM: Math.max(0.5, geom.panelHeightM),
  };
}

function metricPolyToClosedCanvasStroke(
  id: string,
  panel: FieldPanelId,
  metricPoly: { x: number; y: number }[],
  spec: HimalayanFormationSpec,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  opts?: {
    alternatingRockIds?: string[];
    alternatingRockNames?: string[];
    alternatingSpacingPx?: number;
    alternateAngleDeg?: number;
    patternAngleDeg?: number;
    symbolDensity?: number;
  }
): FieldLithologyStroke {
  const canvasPoly = convertPhysicalMetricPointsToCanvas(metricPoly, panel, location, round);
  const closedRing =
    canvasPoly.length >= 3 ? [...canvasPoly, { ...canvasPoly[0] }] : canvasPoly;
  return {
    id,
    panel,
    rockType: spec.rockId,
    rockName: opts?.alternatingRockNames
      ? opts.alternatingRockNames.join(' / ')
      : spec.rockName,
    rockCode: spec.rockCode,
    color: spec.color,
    fillColor: spec.color,
    patternId: spec.rockId,
    mode: 'region_fill',
    lineMode: 'linear',
    brushRadius: 2, // Sharp polygon boundary edge without fuzzy 96px smear
    isClosed: true,
    symbolDensity: opts?.symbolDensity ?? 85,
    patternAngleDeg: opts?.patternAngleDeg,
    alternatingRockIds: opts?.alternatingRockIds,
    alternateRockTypes: opts?.alternatingRockIds,
    alternatingRockNames: opts?.alternatingRockNames,
    alternatingSpacingPx: opts?.alternatingSpacingPx,
    alternateSpacingPx: opts?.alternatingSpacingPx,
    alternateAngleDeg: opts?.alternateAngleDeg,
    points: closedRing,
    polygon: canvasPoly,
  };
}

interface BuildDomainRoundGeomOptions {
  prefix: string;
  roundIdx: number;
  spec: HimalayanFormationSpec;
  nextZoneSpec?: HimalayanFormationSpec; // Set on stratigraphic transition pulls/lifts!
  contactFrac?: number; // 0..1 contact line shift along panel
  isInterbedded?: boolean;
  interbedAltSpec?: HimalayanFormationSpec;
  overburdenCapM?: number; // Used on Trench / Slope samples
  location: FieldTunnelLocationItem;
  roundShell: FieldExcavationRound;
  panels: FieldPanelId[];
  driveAzimuthDeg: number;
  isVerticalShaft?: boolean;
}

function buildAccuratePanelGeometry(opts: BuildDomainRoundGeomOptions): {
  lithologyStrokes: FieldLithologyStroke[];
  jointTraces: FieldJointTrace[];
  dipPlaneSurfaces: FieldDipPlaneSurface[];
  structuralFeatures: FieldStructuralFeature[];
  waterMarks: FieldWaterMark[];
  discontinuitySets: Record<FieldJointSetId, FieldDiscontinuitySetRecord>;
} {
  const {
    prefix,
    roundIdx,
    spec,
    nextZoneSpec,
    contactFrac = 0.52,
    isInterbedded = false,
    interbedAltSpec,
    overburdenCapM = 0,
    location,
    roundShell,
    panels,
    driveAzimuthDeg,
    isVerticalShaft = false,
  } = opts;

  const lithologyStrokes: FieldLithologyStroke[] = [];
  const jointTraces: FieldJointTrace[] = [];
  const dipPlaneSurfaces: FieldDipPlaneSurface[] = [];
  const structuralFeatures: FieldStructuralFeature[] = [];
  const waterMarks: FieldWaterMark[] = [];

  panels.forEach((panel, pIdx) => {
    const rng = createPrng(roundIdx * 1009 + pIdx * 271 + 4211);
    const { wM, hM } = getPanelMetricDims(panel, location, roundShell);

    // ------------------------------------------------------------------------
    // 1. LITHOLOGY POLYGONS IN EXACT PHYSICAL PANEL METERS (100% COVERAGE)
    // ------------------------------------------------------------------------
    if (overburdenCapM > 0.2 && panel !== 'crown' && overburdenCapM < hM * 0.7) {
      // Surface Trench / Cut-Slope Overburden Colluvium Cap (top overburdenCapM of face/walls)
      const capY = hM - overburdenCapM;
      const capPoly = clipMetricRectByHalfPlane(wM, hM, 0, 1, capY, 'gte');
      const rockPoly = clipMetricRectByHalfPlane(wM, hM, 0, 1, capY, 'lte');
      if (rockPoly.length >= 3) {
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-rock`, panel, rockPoly, spec, location, roundShell)
        );
      }
      if (capPoly.length >= 3) {
        const capSpec: HimalayanFormationSpec = {
          ...spec,
          rockId: 'conglomerate',
          rockName: 'Colluvium / Slope Wash Overburden',
          rockCode: 'COL',
          color: '#fed7aa',
        };
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-ob`, panel, capPoly, capSpec, location, roundShell)
        );
      }
      const contactLine = intersectLineWithMetricRect(wM, hM, 0, 1, capY);
      if (contactLine.length === 2) {
        structuralFeatures.push({
          id: `${prefix}-obcontact-${panel}`,
          panel,
          featureType: 'litho_contact',
          label: `Overburden / Bedrock Contact (${overburdenCapM.toFixed(1)}m)`,
          points: convertPhysicalMetricPointsToCanvas(contactLine, panel, location, roundShell),
          dipDirection: driveAzimuthDeg,
          dipAmount: 6,
          orientationMeasured: true,
          lineMode: 'linear',
          strokeWidthPx: 3,
        });
      }
    } else if (nextZoneSpec) {
      // Real dipping geological contact across Face / Left Wall / Crown / Right Wall!
      // Ensures Left Wall, Crown, Right Wall, and Face all connect smoothly along the tunnel drive.
      let nx = 0.55;
      let ny = 0.83;
      let c = 0;

      if (isVerticalShaft) {
        // Azimuthally dipping contact wraps smoothly around the cylindrical shaft perimeter
        const quadOffset =
          panel === 'left_wall'
            ? -0.22
            : panel === 'crown'
            ? 0.08
            : panel === 'right_wall'
            ? 0.25
            : panel === 'shaft_sn'
            ? -0.05
            : 0;
        nx = panel === 'face' ? 0.5 : 0.35;
        ny = panel === 'face' ? 0.86 : 0.93;
        const frac = clamp(contactFrac + quadOffset, 0.22, 0.78);
        c = nx * (wM * 0.5) + ny * (hM * frac);
      } else if (panel === 'left_wall') {
        nx = 0.78;
        ny = 0.62;
        c = nx * (wM * clamp(contactFrac, 0.25, 0.75)) + ny * (hM * 0.52);
      } else if (panel === 'crown') {
        nx = 0.42;
        ny = 0.91;
        c = nx * (wM * 0.5) + ny * (hM * clamp(contactFrac, 0.25, 0.75));
      } else if (panel === 'right_wall') {
        nx = 0.76;
        ny = 0.65;
        c = nx * (wM * clamp(contactFrac + 0.08, 0.28, 0.78)) + ny * (hM * 0.48);
      } else {
        // Face cross-section: dipping across face width & height
        nx = 0.52;
        ny = 0.85;
        c = nx * (wM * 0.5) + ny * (hM * clamp(contactFrac, 0.3, 0.72));
      }

      const polyHost = clipMetricRectByHalfPlane(wM, hM, nx, ny, c, 'lte');
      const polyIncoming = clipMetricRectByHalfPlane(wM, hM, nx, ny, c, 'gte');
      if (polyHost.length >= 3) {
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-a`, panel, polyHost, spec, location, roundShell)
        );
      }
      if (polyIncoming.length >= 3) {
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-b`, panel, polyIncoming, nextZoneSpec, location, roundShell)
        );
      }

      // Draw crisp Lithological Contact / Thrust Fault line right on the contact seam!
      const seamPts = intersectLineWithMetricRect(wM, hM, nx, ny, c);
      if (seamPts.length === 2) {
        const isFaultContact = spec.hasThrustFault || nextZoneSpec.hasThrustFault;
        structuralFeatures.push({
          id: `${prefix}-contact-${panel}`,
          panel,
          featureType: isFaultContact ? 'thrust_fault' : 'litho_contact',
          label: isFaultContact
            ? `Thrust Contact (${spec.rockCode} / ${nextZoneSpec.rockCode})`
            : `Contact (${spec.rockCode} / ${nextZoneSpec.rockCode})`,
          points: convertPhysicalMetricPointsToCanvas(seamPts, panel, location, roundShell),
          dipDirection: spec.sets[0]?.dipDir ?? 175,
          dipAmount: spec.sets[0]?.dip ?? 40,
          orientationMeasured: true,
          lineMode: 'linear',
          strokeWidthPx: isFaultContact ? 4 : 3,
          faultSubType: isFaultContact ? 'thrust_fault' : undefined,
          showHwFw: isFaultContact,
          showHwFwBadges: isFaultContact,
        });
      }
    } else {
      // Single formation (optionally with alternating metamorphic interbeds on selected pulls)
      const fullPoly: { x: number; y: number }[] = [
        { x: 0, y: 0 },
        { x: wM, y: 0 },
        { x: wM, y: hM },
        { x: 0, y: hM },
      ];
      if (isInterbedded && interbedAltSpec) {
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-alt`, panel, fullPoly, spec, location, roundShell, {
            alternatingRockIds: [spec.rockId, interbedAltSpec.rockId],
            alternatingRockNames: [spec.rockName, interbedAltSpec.rockName],
            alternatingSpacingPx: 22,
            alternateAngleDeg: -26 + ((roundIdx % 3) - 1) * 6,
          })
        );
      } else {
        lithologyStrokes.push(
          metricPolyToClosedCanvasStroke(`${prefix}-lith-${panel}-main`, panel, fullPoly, spec, location, roundShell, {
            patternAngleDeg: spec.key === 'PHYLLITE' ? -15 : spec.key === 'SCHIST_SHEAR' ? -22 : 0,
          })
        );
      }
    }

    // ------------------------------------------------------------------------
    // 2. VEIN / FOLIATION / SHEAR BANDS INSIDE EXACT PANEL BOUNDS
    // ------------------------------------------------------------------------
    if (spec.bandCatalogId && spec.bandPatternId && spec.bandName) {
      const bandBaseAngle =
        panel === 'crown' ? 0.35 : panel === 'left_wall' ? 0.55 : panel === 'right_wall' ? -0.45 : 0.42;
      const offsetY = (0.32 + rng() * 0.36) * hM;
      const dy = Math.tan(bandBaseAngle) * (wM * 0.44);
      const bandStart = { x: round3(wM * 0.08), y: round3(clamp(offsetY - dy, hM * 0.12, hM * 0.88)) };
      const bandEnd = { x: round3(wM * 0.92), y: round3(clamp(offsetY + dy, hM * 0.12, hM * 0.88)) };
      const bandMid = {
        x: round3((bandStart.x + bandEnd.x) / 2),
        y: round3(clamp((bandStart.y + bandEnd.y) / 2 + (rng() - 0.5) * hM * 0.12, hM * 0.12, hM * 0.88)),
      };
      lithologyStrokes.push({
        id: `${prefix}-band-${panel}`,
        panel,
        rockType: spec.bandCatalogId,
        patternId: spec.bandPatternId,
        rockName: spec.bandName,
        color: spec.bandColor || spec.color,
        fillColor: spec.bandColor || spec.color,
        mode: 'vein_band',
        brushRadius: spec.hasShearZone ? 16 : 9,
        bandThicknessPx: spec.hasShearZone ? 32 : spec.key === 'DOLOMITIC_LIMESTONE' ? 20 : 16,
        symbolSize: 100,
        symbolDensity: 90,
        lineMode: 'linear',
        foliationDipDirection: spec.sets[0]?.dipDir ?? 175,
        foliationDipAmount: spec.sets[0]?.dip ?? 42,
        orientationMeasured: true,
        points: convertPhysicalMetricPointsToCanvas([bandStart, bandMid, bandEnd], panel, location, roundShell),
      });
    }

    // ------------------------------------------------------------------------
    // 3. REALISTIC MULTI-TRACE JOINT MAPPING (2–4 TRACES/SET WITH METRICPOINTS)
    // ------------------------------------------------------------------------
    spec.sets.forEach((setSpec, sIdx) => {
      const traceCount =
        spec.key === 'QUARTZITE'
          ? sIdx === 0
            ? 2
            : 1
          : spec.key === 'GNEISS'
          ? 2
          : spec.key === 'SCHIST_SHEAR'
          ? panel === 'face'
            ? 3
            : 2
          : 2;

      for (let t = 0; t < traceCount; t++) {
        // Compute apparent trace slope from dip/dipDir relative to tunnel drive & panel
        const relAzRad = ((setSpec.dipDir - driveAzimuthDeg) * Math.PI) / 180;
        const dipRad = (setSpec.dip * Math.PI) / 180;
        let slopeAngle = 0;
        if (panel === 'face') {
          const apparentTan = Math.tan(dipRad) * Math.sin(relAzRad);
          slopeAngle = Math.atan(apparentTan);
        } else if (panel === 'crown') {
          slopeAngle = Math.atan(Math.cos(relAzRad) * 0.65);
        } else {
          slopeAngle = Math.atan(Math.tan(dipRad) * Math.cos(relAzRad)) * (panel === 'right_wall' ? -1 : 1);
        }
        // Keep trace angle visually readable & non-degenerate
        if (Math.abs(Math.sin(slopeAngle)) < 0.14 && Math.abs(Math.cos(slopeAngle)) < 0.14) {
          slopeAngle = 0.55;
        }
        slopeAngle += (rng() - 0.5) * 0.18;

        const slotFrac = (t + 0.5 + (sIdx * 0.23)) / (traceCount + 0.4);
        const cxM = wM * clamp(0.18 + ((slotFrac + rng() * 0.22) % 0.68), 0.15, 0.85);
        const cyM = hM * clamp(0.18 + (((1 - slotFrac) + sIdx * 0.31 + rng() * 0.24) % 0.68), 0.15, 0.85);
        const halfLenM = Math.min(Math.max(wM, hM) * 0.42, (spec.key === 'QUARTZITE' ? 1.8 : 2.6) + rng() * 1.4);

        const rawP0 = {
          x: cxM - Math.cos(slopeAngle) * halfLenM,
          y: cyM - Math.sin(slopeAngle) * halfLenM,
        };
        const rawP1 = {
          x: cxM + Math.cos(slopeAngle) * halfLenM,
          y: cyM + Math.sin(slopeAngle) * halfLenM,
        };
        const clipped = clipSegmentToMetricBox(rawP0, rawP1, wM, hM, Math.min(0.15, wM * 0.06), Math.min(0.15, hM * 0.06));
        if (!clipped) continue;

        const [m0, m1] = clipped;
        const traceLenM = round2(Math.hypot(m1.x - m0.x, m1.y - m0.y));
        if (traceLenM < 0.45) continue;

        const mMid = {
          x: round3((m0.x + m1.x) / 2 + (rng() - 0.5) * 0.08 * wM),
          y: round3((m0.y + m1.y) / 2 + (rng() - 0.5) * 0.08 * hM),
        };
        const metricPts = [m0, mMid, m1];
        const canvasPts = convertPhysicalMetricPointsToCanvas(metricPts, panel, location, roundShell);
        const dipDir = (setSpec.dipDir + Math.round((rng() - 0.5) * 6) + 360) % 360;
        const dip = clamp(setSpec.dip + Math.round((rng() - 0.5) * 4), 5, 89);

        jointTraces.push({
          id: `${prefix}-jt-${panel}-${setSpec.id}-${t + 1}`,
          label: `${setSpec.id}`,
          panel,
          points: canvasPts,
          metricPoints: metricPts,
          strokeWidthPx: spec.hasShearZone ? 4.0 : 3.4,
          lineMode: 'linear',
          dipDirection: dipDir,
          dipAmount: dip,
          strike: (dipDir + 270) % 360,
          setId: setSpec.id,
          editedByCompass: true,
          orientationMeasured: true,
          traceLengthM: traceLenM,
        });
      }
    });

    // ------------------------------------------------------------------------
    // 4. EXPOSED DIP PLANE SURFACES (WEDGE / FOLIATION FACETS)
    // ------------------------------------------------------------------------
    if (
      (spec.key === 'PHYLLITE' || spec.key === 'SCHIST_SHEAR' || spec.key === 'DOLOMITIC_LIMESTONE') &&
      (panel === 'face' || (panel === 'crown' && roundIdx % 2 === 1))
    ) {
      const primarySet = spec.sets[0];
      if (primarySet) {
        const rx = clamp(0.12 * wM, 0.45, 1.3);
        const ry = clamp(0.11 * hM, 0.35, 1.0);
        const cxM = wM * (panel === 'face' ? 0.28 + rng() * 0.44 : 0.35 + rng() * 0.3);
        const cyM = hM * (panel === 'face' ? 0.48 + rng() * 0.28 : 0.32 + rng() * 0.36);
        const metricFacet = [
          { x: round3(cxM - rx), y: round3(cyM - ry * 0.4) },
          { x: round3(cxM + rx * 0.25), y: round3(cyM - ry) },
          { x: round3(cxM + rx), y: round3(cyM + ry * 0.35) },
          { x: round3(cxM - rx * 0.35), y: round3(cyM + ry * 0.9) },
        ];
        const canvasFacet = convertPhysicalMetricPointsToCanvas(metricFacet, panel, location, roundShell);
        const { outlinePolygon } = buildDipSurfaceOutlineAndCentroid(canvasFacet, 10);
        dipPlaneSurfaces.push({
          id: `${prefix}-dip-${panel}`,
          label: `${primarySet.id} Exposed Plane`,
          panel,
          points: canvasFacet,
          outlinePolygon,
          brushRadius: 10,
          lineMode: 'linear',
          dipDirection: primarySet.dipDir,
          dipAmount: primarySet.dip,
          strike: (primarySet.dipDir + 270) % 360,
          setId: primarySet.id,
          orientationMeasured: true,
        });
      }
    }

    // ------------------------------------------------------------------------
    // 5. STRUCTURAL FEATURES (SHEAR GOUGE ZONE / THRUST FAULT)
    // ------------------------------------------------------------------------
    if (spec.hasShearZone) {
      const shearY0 = hM * (0.28 + rng() * 0.14);
      const shearY1 = hM * (0.58 + rng() * 0.18);
      const shearMetric = [
        { x: round3(wM * 0.05), y: round3(shearY0) },
        { x: round3(wM * 0.5), y: round3((shearY0 + shearY1) / 2) },
        { x: round3(wM * 0.95), y: round3(shearY1) },
      ];
      structuralFeatures.push({
        id: `${prefix}-shear-${panel}`,
        panel,
        featureType: 'shear_zone',
        label: 'Shear Gouge Zone (MCT Splay)',
        points: convertPhysicalMetricPointsToCanvas(shearMetric, panel, location, roundShell),
        dipDirection: 175,
        dipAmount: 35,
        orientationMeasured: true,
        thicknessCm: 95,
        strokeWidthPx: 18,
        lineMode: 'linear',
        faultSubType: 'shear_gouge',
      });
    }
    if (spec.hasThrustFault && (panel === 'face' || panel === 'crown' || panel === 'left_wall')) {
      const faultMetric = [
        { x: round3(wM * 0.08), y: round3(hM * 0.24) },
        { x: round3(wM * 0.92), y: round3(hM * 0.68) },
      ];
      structuralFeatures.push({
        id: `${prefix}-thrust-${panel}`,
        panel,
        featureType: 'thrust_fault',
        label: 'Thrust Fault F-MCT',
        points: convertPhysicalMetricPointsToCanvas(faultMetric, panel, location, roundShell),
        dipDirection: 172,
        dipAmount: 34,
        orientationMeasured: true,
        strokeWidthPx: 4,
        lineMode: 'linear',
        faultSubType: 'thrust_fault',
        showHwFw: true,
        showHwFwBadges: true,
      });
    }

    // ------------------------------------------------------------------------
    // 6. GROUNDWATER MARKS (STRICTLY INSIDE PANEL BOUNDS)
    // ------------------------------------------------------------------------
    if (spec.waterCondition !== 'Dry' && (spec.waterCondition !== 'Damp' || panel === 'face' || pIdx % 2 === 0)) {
      const wx0 = wM * (0.24 + rng() * 0.2);
      const wy0 = hM * (0.45 + rng() * 0.35);
      const wx1 = wM * (0.55 + rng() * 0.24);
      const wy1 = hM * (0.35 + rng() * 0.4);
      const wmPts = convertPhysicalMetricPointsToCanvas(
        [
          { x: round3(wx0), y: round3(wy0) },
          { x: round3((wx0 + wx1) / 2), y: round3((wy0 + wy1) / 2) },
          { x: round3(wx1), y: round3(wy1) },
        ],
        panel,
        location,
        roundShell
      );
      waterMarks.push({
        id: `${prefix}-water-${panel}`,
        panel,
        condition: spec.waterCondition,
        inflowLMin: spec.inflowLMin,
        brushRadius: spec.waterCondition === 'Flowing' ? 30 : 20,
        points: wmPts,
      });
    }
  });

  // 7. Discontinuity Sets Table
  const discontinuitySets = createDefaultDiscontinuitySets();
  spec.sets.forEach((s) => {
    discontinuitySets[s.id] = {
      setId: s.id,
      enabled: true,
      dipDirectionFrom: Math.max(0, s.dipDir - 5),
      dipDirectionTo: Math.min(360, s.dipDir + 5),
      dipAmountFrom: Math.max(0, s.dip - 4),
      dipAmountTo: Math.min(90, s.dip + 4),
      strikeFrom: (s.dipDir + 265) % 360,
      strikeTo: (s.dipDir + 275) % 360,
      manualOrientationOverride: true,
      spacing: s.spacing,
      persistence: s.persistence,
      aperture: s.aperture,
      roughness: s.roughness,
      infilling: s.infilling,
      weathering: s.weathering,
      groundwater: s.groundwater,
      remarks: s.remarks,
    };
  });

  return {
    lithologyStrokes,
    jointTraces,
    dipPlaneSurfaces,
    structuralFeatures,
    waterMarks,
    discontinuitySets,
  };
}

// ============================================================================
// REALISTIC SURVEY OVERBREAK GENERATOR (MATCHES STAGE 8 600x460 SVG COORDS)
// ============================================================================

function buildRealisticSurveyOverbreak(
  location: FieldTunnelLocationItem,
  spec: HimalayanFormationSpec,
  pullM: number,
  seed: number,
  isVerticalShaft: boolean
): FieldSurveyOverbreakData {
  const rng = createPrng(seed);
  const W = Math.max(2, location.widthM || 8);
  const H = isVerticalShaft ? W : Math.max(2, location.heightM || 7);

  const maxBoxW = isVerticalShaft ? 330 : 430;
  const maxBoxH = isVerticalShaft ? 330 : 350;
  const scalePxPerM = Math.min(maxBoxW / W, maxBoxH / H);
  const boxW = Math.round(W * scalePxPerM);
  const boxH = isVerticalShaft ? boxW : Math.round(H * scalePxPerM);
  const boxX = Math.round(300 - boxW / 2);
  const boxY = Math.round(230 - boxH / 2);

  const faceDetails = computeFaceTunnelOutlineDetails(
    isVerticalShaft ? { ...location, shape: 'circular', heightM: W } : location,
    boxX,
    boxY,
    boxW,
    boxH
  );

  const designPolyPts: FieldPoint2D[] = isVerticalShaft
    ? Array.from({ length: 16 }, (_, idx) => {
        const ang = -Math.PI / 2 + (idx / 16) * 2 * Math.PI;
        const cx = boxX + boxW / 2;
        const cy = boxY + boxH / 2;
        const r = boxW / 2;
        return {
          x: round1(cx + r * Math.cos(ang)),
          y: round1(cy + r * Math.sin(ang)),
        };
      })
    : (() => {
        const raw = [
          ...(faceDetails.leftWallPoly || []),
          ...(faceDetails.crownPoly || []),
          ...(faceDetails.rightWallPoly || []).slice().reverse(),
        ];
        if (raw.length < 3) {
          return [
            { x: boxX, y: boxY + boxH },
            { x: boxX, y: boxY + boxH * 0.45 },
            { x: boxX + boxW / 2, y: boxY },
            { x: boxX + boxW, y: boxY + boxH * 0.45 },
            { x: boxX + boxW, y: boxY + boxH },
          ];
        }
        // Sample 15 crisp Total Station perimeter stations from Left Toe -> Crown -> Right Toe
        const targetCount = 15;
        const sampled: FieldPoint2D[] = [];
        for (let k = 0; k < targetCount; k++) {
          const idx = Math.round((k / (targetCount - 1)) * (raw.length - 1));
          sampled.push(raw[idx]);
        }
        return sampled;
      })();

  const centroid = {
    x: boxX + boxW / 2,
    y: isVerticalShaft ? boxY + boxH / 2 : boxY + boxH * 0.55,
  };
  const scaleX = boxW / W;
  const scaleY = boxH / H;

  const toMetersPoly = (pts: FieldPoint2D[]) =>
    pts.map((p) => ({
      x: ((p.x - boxX) / boxW) * W,
      y: ((p.y - boxY) / boxH) * H,
    }));

  const closedDesignM = isVerticalShaft
    ? toMetersPoly(designPolyPts)
    : toMetersPoly([...designPolyPts, { x: boxX + boxW, y: boxY + boxH }, { x: boxX, y: boxY + boxH }]);

  const designAreaM2 = isVerticalShaft
    ? round2((Math.PI * W * W) / 4)
    : round2(polygonArea2D(closedDesignM));

  const paylineOffsetMm = 150;
  const paylinePolyPts = computePaylinePolygon(designPolyPts, paylineOffsetMm / 1000, scaleX, scaleY, centroid);
  const paylineAreaM2 = isVerticalShaft
    ? round2(Math.PI * Math.pow(W / 2 + paylineOffsetMm / 1000, 2))
    : round2(polygonArea2D(toMetersPoly([...paylinePolyPts, { x: boxX + boxW, y: boxY + boxH }, { x: boxX, y: boxY + boxH }])));

  // Compute physically plausible deformed survey perimeter outside design profile
  const targetMeanExtraM =
    spec.key === 'SCHIST_SHEAR'
      ? 0.42
      : spec.key === 'PHYLLITE'
      ? 0.21
      : spec.key === 'DOLOMITIC_LIMESTONE'
      ? 0.17
      : spec.key === 'GNEISS'
      ? 0.08
      : 0.05;

  const wedgeCenterAng = spec.key === 'PHYLLITE' ? -Math.PI * 0.68 : -Math.PI * 0.42;
  const surveyPoints: FieldPoint2D[] = designPolyPts.map((dp, idx) => {
    const vx = dp.x - centroid.x;
    const vy = dp.y - centroid.y;
    const dist = Math.hypot(vx, vy) || 1;
    const ux = vx / dist;
    const uy = vy / dist;
    const theta = Math.atan2(vy, vx);
    // Crown & wedge pockets get stronger geological release; floor stays near design grade
    const crownBias = isVerticalShaft ? 1.0 : vy < 0 ? 1.15 : 0.45;
    const angDiff = Math.atan2(Math.sin(theta - wedgeCenterAng), Math.cos(theta - wedgeCenterAng));
    const wedgeSpike =
      spec.overbreakCause === 'no_overbreak' ? 0 : Math.exp(-((angDiff * angDiff) / 0.35)) * targetMeanExtraM * 0.9;
    const floorLock = !isVerticalShaft && (idx === 0 || idx === designPolyPts.length - 1) ? 0.15 : 1.0;
    const drM = Math.max(0.01, (targetMeanExtraM * crownBias + wedgeSpike + (rng() - 0.35) * 0.04) * floorLock);

    const sx = round1(dp.x + ux * drM * scaleX);
    const sy = round1(dp.y + uy * drM * scaleY);
    const xM = round2(((sx - (boxX + boxW / 2)) / boxW) * W);
    const yM = round2(((boxY + boxH - sy) / boxH) * H);
    return {
      x: sx,
      y: sy,
      xM,
      yM,
      deviationMm: Math.round(drM * 1000),
    };
  });

  const closedSurveyM = isVerticalShaft
    ? toMetersPoly(surveyPoints)
    : toMetersPoly([...surveyPoints, { x: boxX + boxW, y: boxY + boxH }, { x: boxX, y: boxY + boxH }]);
  const excavatedAreaM2 = round2(polygonArea2D(closedSurveyM));
  const obArea = round2(Math.max(0, excavatedAreaM2 - designAreaM2));
  const ubArea = round2(Math.max(0, designAreaM2 - excavatedAreaM2));
  const obPct = round1((obArea / Math.max(1, designAreaM2)) * 100);
  const obVol = round2(obArea * pullM);
  const allowableObArea = Math.max(0, paylineAreaM2 - designAreaM2);
  const permissibleArea = round2(Math.min(obArea, allowableObArea));
  const permissibleVol = round2(permissibleArea * pullM);
  const realObArea = round2(Math.max(0, excavatedAreaM2 - paylineAreaM2));
  const realObPct = round1((realObArea / Math.max(1, designAreaM2)) * 100);
  const realObVol = round2(realObArea * pullM);
  const isRealOb = realObArea > 0.01;

  let maxDepthM = 0;
  for (let i = 0; i < surveyPoints.length; i++) {
    const sp = surveyPoints[i];
    const dp = designPolyPts[i];
    const dM = Math.hypot(((sp.x - dp.x) / boxW) * W, ((sp.y - dp.y) / boxH) * H);
    if (dM > maxDepthM) maxDepthM = dM;
  }

  return {
    status: 'completed',
    surveyPoints,
    designAreaM2,
    excavatedAreaM2,
    overbreakAreaM2: obArea,
    underbreakAreaM2: ubArea,
    overbreakPercent: obPct,
    overbreakVolumeM3: obVol,
    maxOverbreakDepthM: round2(maxDepthM),
    overbreakCause: spec.overbreakCause,
    overbreakReason: spec.overbreakReason,
    paylineEnabled: true,
    paylineOffsetMm,
    paylineAreaM2,
    permissibleOverbreakAreaM2: permissibleArea,
    permissibleOverbreakVolumeM3: permissibleVol,
    realOverbreakAreaM2: realObArea,
    realOverbreakPercent: realObPct,
    realOverbreakVolumeM3: realObVol,
    isRealOverbreak: isRealOb,
    overbreakContractStatus: isRealOb ? 'real_overbreak' : obArea > 0 ? 'within_payline' : 'exact_design',
  };
}

function formatChainageM(m: number): string {
  const km = Math.floor(m / 1000);
  const rem = m - km * 1000;
  return `${km}+${rem.toFixed(2).padStart(6, '0')} m`;
}

// Smart v2 cache-upgrade helper: replaces only old built-in sample entries while preserving any user projects
function shouldUpgradeFieldStore(
  existing: FieldMappingStoreState,
  builtInProjectId: string,
  flagKeyV2: string
): boolean {
  if (localStorage.getItem(flagKeyV2) === 'true') return false;
  if (existing.projects.length === 0) return true;
  // If user only has the built-in sample project (from v1), auto-upgrade it to v2 cleanly
  return existing.projects.every((p) => p.id === builtInProjectId);
}

// ============================================================================
// 1. NATM TUNNEL & CONTINUOUS 3D STRIP LOG SAMPLE (105.0 m, 28 ROUNDS)
// ============================================================================

export function buildHimalayanNatmTunnelStore(): FieldMappingStoreState {
  const projectId = 'PRJ-HIM-HRT-105';
  const locationId = 'LOC-HIM-HRT-ADIT3';
  const nowIso = new Date().toISOString();

  const tunnelWidthM = 9.2;
  const tunnelHeightM = 8.2;

  const locationItem: FieldTunnelLocationItem = {
    id: locationId,
    name: 'HRT Main Heading (Ch. 1+400 to 1+505 m)',
    shape: 'horseshoe',
    widthM: tunnelWidthM,
    heightM: tunnelHeightM,
    wallHeightM: 3.8,
    crownRadiusM: 4.6,
    defaultDriveAzimuth: 42,
    defaultExcavationMode: 'Drill & Blast',
    defaultExcavationApproach: 'Full Face',
    hasLeftWall: true,
    hasCrown: true,
    hasRightWall: true,
    hasInvert: true,
    mappingDomain: 'TUNNEL',
    undergroundSubMode: 'tunnel',
  };

  const project: FieldProjectItem = {
    id: projectId,
    projectName: 'Himalayan Hydroelectric HRT — Adit 3 Sample (105m)',
    clientName: 'Himalayan Hydropower Development Corp.',
    contractorName: 'Alpine Rock Tunnelling Consortium',
    consultantName: 'Eswa Geotech & Tunnel Engineering PMC',
    createdAt: nowIso,
    undergroundSubMode: 'tunnel',
    defaultDisciplineMode: 'tunnel_engineering',
    chainageGroupIntervalM: 25,
    locations: [locationItem],
  };

  // Explicit 28-round pull plan totalling exactly 105.00 m (1+400.00 m -> 1+505.00 m)
  // Uses coherent classification system per geotechnical domain while keeping Q/RMR/I-System/GSI all populated
  const pullPlan: {
    zone: HimalayanZoneKey;
    nextZone?: HimalayanZoneKey;
    interbedAlt?: HimalayanZoneKey;
    pull: number;
    basis: 'q' | 'rmr' | 'i_system' | 'nmt';
  }[] = [
    // Zone 1: Massive Granitic Gneiss (0 - 21.0 m) — Class I (NO Pipe Roofing)
    { zone: 'GNEISS', pull: 4.2, basis: 'rmr' },
    { zone: 'GNEISS', pull: 4.2, basis: 'rmr' },
    { zone: 'GNEISS', pull: 4.2, basis: 'rmr' },
    { zone: 'GNEISS', pull: 4.2, basis: 'rmr' },
    { zone: 'GNEISS', nextZone: 'PHYLLITE', pull: 4.2, basis: 'rmr' }, // Transition Gneiss -> Phyllite
    // Zone 2: Quartzitic Phyllite (21.0 - 42.0 m) — Class III Fair
    { zone: 'PHYLLITE', pull: 3.5, basis: 'q' },
    { zone: 'PHYLLITE', pull: 3.5, basis: 'q' },
    { zone: 'PHYLLITE', interbedAlt: 'QUARTZITE', pull: 3.5, basis: 'q' }, // Interbedded psammite bands
    { zone: 'PHYLLITE', interbedAlt: 'QUARTZITE', pull: 3.5, basis: 'q' },
    { zone: 'PHYLLITE', pull: 3.5, basis: 'q' },
    { zone: 'PHYLLITE', nextZone: 'SCHIST_SHEAR', pull: 3.5, basis: 'q' }, // Thrust contact Phyllite -> Schist Shear
    // Zone 3: Biotite Schist & Tectonic Shear Zone (42.0 - 54.6 m) — Class V / (I)-09
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', nextZone: 'DOLOMITIC_LIMESTONE', pull: 1.8, basis: 'i_system' }, // Transition -> Dolomitic Limestone
    // Zone 4: Fractured Dolomitic Limestone (54.6 - 78.0 m) — Class III Fair
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.9, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.9, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.9, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.9, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.9, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', nextZone: 'QUARTZITE', pull: 3.9, basis: 'rmr' }, // Transition -> Massive Quartzite
    // Zone 5: Fresh Massive Quartzite (78.0 - 105.0 m) — Class I / (I)-02 (NO Pipe Roofing)
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 4.5, basis: 'i_system' },
  ]; // Wait: 5*4.2 + 6*3.5 + 7*1.8 + 6*3.9 + 6*4.5 = 21.0 + 21.0 + 12.6 + 23.4 + 27.0 = 105.00 m exact! (30 pulls)

  let cursorM = 1400.0;
  const baseDateMs = Date.now() - pullPlan.length * 8 * 3600 * 1000;

  const rounds: FieldExcavationRound[] = pullPlan.map((step, idx) => {
    const spec = HIMALAYAN_FORMATIONS[step.zone];
    const nextSpec = step.nextZone ? HIMALAYAN_FORMATIONS[step.nextZone] : undefined;
    const altSpec = step.interbedAlt ? HIMALAYAN_FORMATIONS[step.interbedAlt] : undefined;

    const fromM = Number(cursorM.toFixed(2));
    const toM = Number((cursorM + step.pull).toFixed(2));
    cursorM = toM;

    const delta = ((idx % 3) - 1) * 2;
    const rqd = clamp(spec.rqd + delta, 12, 98);
    const rmrTotal = clamp(
      spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation + Math.round(delta / 2),
      12,
      92
    );
    const qVal = round3((rqd / spec.jn) * (spec.jr / spec.ja) * (spec.jw / spec.srf));
    const gsiVal = clamp(spec.gsiValue + Math.round(delta / 2), 18, 86);

    const iInput = buildZoneISystemInput(step.zone, 'UndS', tunnelWidthM, tunnelHeightM);
    const iRes = calculateISystem(iInput);
    const roundDate = new Date(baseDateMs + idx * 8 * 3600 * 1000);
    const roundId = `RND-HIM-${String(idx + 1).padStart(3, '0')}`;

    const roundShell = {
      id: roundId,
      pullLengthMeters: step.pull,
      tunnelDriveDirection: 42,
      undergroundSubMode: 'tunnel',
      mappingDomain: 'TUNNEL',
    } as FieldExcavationRound;

    const geom = buildAccuratePanelGeometry({
      prefix: `tun-r${idx + 1}`,
      roundIdx: idx,
      spec,
      nextZoneSpec: nextSpec,
      contactFrac: 0.48,
      isInterbedded: Boolean(altSpec),
      interbedAltSpec: altSpec,
      location: locationItem,
      roundShell,
      panels: ['face', 'left_wall', 'crown', 'right_wall'],
      driveAzimuthDeg: 42,
      isVerticalShaft: false,
    });

    const supportCfg = buildAlignedSupportSystem(spec, qVal, rmrTotal, iInput, step.basis, false, tunnelWidthM);
    const surveyOb = buildRealisticSurveyOverbreak(locationItem, spec, step.pull, 4000 + idx * 37, false);

    return {
      id: roundId,
      projectId,
      locationId,
      createdAt: roundDate.toISOString(),
      updatedAt: roundDate.toISOString(),
      roundNumber: idx + 1,
      faceTitle: nextSpec
        ? `Pull #${idx + 1} · Contact ${spec.rockName} → ${nextSpec.rockName}`
        : `Pull #${idx + 1} · ${spec.zoneName}`,
      chainageFrom: formatChainageM(fromM),
      chainageTo: formatChainageM(toM),
      chainageMeters: toM,
      dateAndTimeOfExcavation: `${roundDate.toISOString().slice(0, 10)} ${String(7 + (idx % 3) * 6).padStart(2, '0')}:30`,
      modeOfExcavation: spec.excavationMode,
      tunnelDriveDirection: 42,
      undergroundSubMode: 'tunnel',
      excavationApproach: spec.excavationApproach,
      chainageOfLastSupport: formatChainageM(Math.max(1400, fromM - (spec.hasShearZone ? 0.5 : 1.5))),
      pullLengthMeters: step.pull,
      photoPromptHandled: true,
      collectedPhotos: [],
      lithologyStrokes: geom.lithologyStrokes,
      jointTraces: geom.jointTraces,
      dipPlaneSurfaces: geom.dipPlaneSurfaces,
      structuralFeatures: geom.structuralFeatures,
      waterMarks: geom.waterMarks,
      discontinuitySets: geom.discontinuitySets,
      selectedClassifications: {
        q: true,
        rmr: true,
        gsi: true,
        iSystem: true,
        protectionSupport: Boolean(supportCfg.protectionSupportEnabled),
        primarySystem: step.basis,
      },
      reportColorMode: 'color',
      stripLayoutMode: 'continuous_cad',
      weatheringIndex: spec.weathering,
      strengthIndex: spec.strengthIndex,
      faceStabilityStatus: spec.faceStability,
      qSystem: {
        rqd,
        jn: spec.jn,
        jr: spec.jr,
        ja: spec.ja,
        jw: spec.jw,
        srf: spec.srf,
        nmtModeEnabled: step.basis === 'nmt',
        esrValue: 1.0,
        esrCategoryCode: 'D',
      },
      rmrSystem: {
        ucsRating: spec.rmrUcs,
        rqdRating: spec.rmrRqd,
        spacingRating: spec.rmrSpacing,
        conditionRating: spec.rmrCondition,
        waterRating: spec.rmrWater,
        orientationAdj: spec.rmrOrientation,
      },
      rmrTotal,
      rmrRockClass:
        rmrTotal >= 81
          ? 'Class I'
          : rmrTotal >= 61
          ? 'Class II'
          : rmrTotal >= 41
          ? 'Class III'
          : rmrTotal >= 21
          ? 'Class IV'
          : 'Class V',
      gsiValue: gsiVal,
      rockMassStructuralType: spec.rockMassStructuralType,
      surfaceQualityType: spec.surfaceQualityType,
      iSystem: iInput,
      iSystemValue: iRes.iValue,
      iSystemClass: iRes.iClassId || undefined,
      geologicalDescription: `${spec.zoneName} (${formatChainageM(fromM)} to ${formatChainageM(toM)}): ${spec.descriptionTemplate}${
        nextSpec ? ` Transitional contact encountered advancing into ${nextSpec.rockName}.` : ''
      }`,
      rockSupportRecommendation: supportCfg.remarks || `${supportCfg.supportClass}`,
      overbreakNotes: surveyOb.overbreakReason,
      geologistName: 'Dr. R. Thakur (Senior Tunnel Geologist)',
      clientRepName: 'A. Verma (Client Hydro Geotech)',
      contractorRepName: 'S. Negi (Site Engineering)',
      customTickBoxGroups: createDefaultCustomTickBoxGroups(),
      customTemplateFields: {},
      geologyDisciplineMode: 'tunnel_engineering',
      supportSystem: supportCfg,
      surveyOverbreak: surveyOb,
      savedToProject: true,
      mappingMethod: 'field_mapping',
      mappingDomain: 'TUNNEL',
      completionStatus: 'completed',
      reviewStatus: 'approved',
    };
  });

  return {
    projects: [project],
    rounds,
    activeProjectId: projectId,
    activeLocationId: locationId,
    activeRoundId: rounds[0].id,
    rememberedRocks: [],
  };
}

export function seedHimalayanTunnelFieldSample(force = false): FieldMappingStoreState {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}TUNNEL_tunnel_v3`;
  const existing = loadFieldMappingStore('TUNNEL', 'tunnel');
  if (!force && !shouldUpgradeFieldStore(existing, 'PRJ-HIM-HRT-105', flagKey)) {
    return existing;
  }
  const store = buildHimalayanNatmTunnelStore();
  saveFieldMappingStoreImmediate(store, 'TUNNEL', 'tunnel');
  try {
    localStorage.setItem(flagKey, 'true');
  } catch {}
  return store;
}

// ============================================================================
// 2. VERTICAL SHAFT FIELD MAPPING SAMPLE (64.0 m, 20 LIFTS)
// ============================================================================

export function buildHimalayanVerticalShaftStore(): FieldMappingStoreState {
  const projectId = 'PRJ-HIM-SHAFT-64';
  const locationId = 'LOC-HIM-SURGE-SH01';
  const nowIso = new Date().toISOString();
  const shaftDiaM = 9.0;

  const locationItem: FieldTunnelLocationItem = {
    id: locationId,
    name: 'Surge Shaft SH-01 (Depth 0.0 to 64.0 m)',
    shape: 'circular',
    widthM: shaftDiaM,
    heightM: shaftDiaM,
    wallHeightM: shaftDiaM / 2,
    crownRadiusM: shaftDiaM / 2,
    shaftInclinationDeg: 90,
    defaultDriveAzimuth: 0,
    defaultExcavationMode: 'Drill & Blast',
    defaultExcavationApproach: 'Full Face',
    hasLeftWall: true,
    hasCrown: true,
    hasRightWall: true,
    hasInvert: true,
    mappingDomain: 'TUNNEL',
    undergroundSubMode: 'vertical_shaft',
  };

  const project: FieldProjectItem = {
    id: projectId,
    projectName: 'Himalayan Surge & Vent Shaft — 64m Sinking Sample',
    clientName: 'Himalayan Hydropower Development Corp.',
    contractorName: 'Alpine Shaft Sinking JV',
    consultantName: 'Eswa Geotech & Shaft PMC',
    createdAt: nowIso,
    undergroundSubMode: 'vertical_shaft',
    defaultDisciplineMode: 'tunnel_engineering',
    chainageGroupIntervalM: 15,
    locations: [locationItem],
  };

  // 20 varied sinking lifts totalling 64.0 m (0.0 -> 64.0 m)
  const liftPlan: {
    zone: HimalayanZoneKey;
    nextZone?: HimalayanZoneKey;
    pull: number;
    basis: 'q' | 'rmr' | 'i_system';
  }[] = [
    { zone: 'GNEISS', pull: 3.4, basis: 'rmr' },
    { zone: 'GNEISS', pull: 3.8, basis: 'rmr' },
    { zone: 'GNEISS', pull: 3.6, basis: 'rmr' },
    { zone: 'GNEISS', nextZone: 'PHYLLITE', pull: 3.6, basis: 'rmr' }, // 14.4 m
    { zone: 'PHYLLITE', pull: 3.1, basis: 'q' },
    { zone: 'PHYLLITE', pull: 3.3, basis: 'q' },
    { zone: 'PHYLLITE', pull: 3.2, basis: 'q' },
    { zone: 'PHYLLITE', nextZone: 'SCHIST_SHEAR', pull: 3.2, basis: 'q' }, // 12.8 m
    { zone: 'SCHIST_SHEAR', pull: 1.8, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 2.0, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', pull: 2.2, basis: 'i_system' },
    { zone: 'SCHIST_SHEAR', nextZone: 'DOLOMITIC_LIMESTONE', pull: 2.0, basis: 'i_system' }, // 8.0 m
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.3, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.5, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', pull: 3.4, basis: 'rmr' },
    { zone: 'DOLOMITIC_LIMESTONE', nextZone: 'QUARTZITE', pull: 3.4, basis: 'rmr' }, // 13.6 m
    { zone: 'QUARTZITE', pull: 3.7, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 3.9, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 3.8, basis: 'i_system' },
    { zone: 'QUARTZITE', pull: 3.8, basis: 'i_system' }, // 15.2 m -> Total = 64.0 m exact
  ];

  let depthM = 0;
  const baseDateMs = Date.now() - liftPlan.length * 12 * 3600 * 1000;

  const rounds: FieldExcavationRound[] = liftPlan.map((step, idx) => {
    const spec = HIMALAYAN_FORMATIONS[step.zone];
    const nextSpec = step.nextZone ? HIMALAYAN_FORMATIONS[step.nextZone] : undefined;
    const fromM = Number(depthM.toFixed(2));
    const toM = Number((depthM + step.pull).toFixed(2));
    depthM = toM;

    const delta = ((idx % 3) - 1) * 2;
    const rqd = clamp(spec.rqd + delta, 12, 98);
    const qVal = round3((rqd / spec.jn) * (spec.jr / spec.ja) * (spec.jw / spec.srf));
    const rmrTotal = clamp(
      spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation + Math.round(delta / 2),
      12,
      92
    );
    const iInput = buildZoneISystemInput(step.zone, 'UndS', shaftDiaM, shaftDiaM);
    const iRes = calculateISystem(iInput);
    const dt = new Date(baseDateMs + idx * 12 * 3600 * 1000);
    const roundId = `SHF-HIM-${String(idx + 1).padStart(3, '0')}`;

    const roundShell = {
      id: roundId,
      pullLengthMeters: step.pull,
      tunnelDriveDirection: 0,
      undergroundSubMode: 'vertical_shaft',
      mappingDomain: 'TUNNEL',
      excavationApproach: 'Full Face',
    } as FieldExcavationRound;

    const geom = buildAccuratePanelGeometry({
      prefix: `shf-l${idx + 1}`,
      roundIdx: idx,
      spec,
      nextZoneSpec: nextSpec,
      contactFrac: 0.5,
      location: locationItem,
      roundShell,
      panels: ['face', 'left_wall', 'crown', 'right_wall', 'shaft_sn'],
      driveAzimuthDeg: 0,
      isVerticalShaft: true,
    });

    const supportCfg = buildAlignedSupportSystem(spec, qVal, rmrTotal, iInput, step.basis, true, shaftDiaM);
    const surveyOb = buildRealisticSurveyOverbreak(locationItem, spec, step.pull, 7000 + idx * 41, true);

    return {
      id: roundId,
      projectId,
      locationId,
      createdAt: dt.toISOString(),
      updatedAt: dt.toISOString(),
      roundNumber: idx + 1,
      faceTitle: nextSpec
        ? `Lift #${idx + 1} (${fromM.toFixed(1)}–${toM.toFixed(1)}m) · ${spec.rockName} → ${nextSpec.rockName}`
        : `Lift #${idx + 1} (${fromM.toFixed(1)}–${toM.toFixed(1)}m) · ${spec.rockName}`,
      chainageFrom: `${fromM.toFixed(2)} m`,
      chainageTo: `${toM.toFixed(2)} m`,
      chainageMeters: toM,
      dateAndTimeOfExcavation: `${dt.toISOString().slice(0, 10)} 09:00`,
      modeOfExcavation: spec.excavationMode,
      tunnelDriveDirection: 0,
      shaftInclinationDeg: 90,
      undergroundSubMode: 'vertical_shaft',
      excavationApproach: 'Full Face',
      shaftExcavationMode: 'Full Face Sinking',
      chainageOfLastSupport: `${Math.max(0, fromM - 1.0).toFixed(2)} m`,
      pullLengthMeters: step.pull,
      photoPromptHandled: true,
      collectedPhotos: [],
      lithologyStrokes: geom.lithologyStrokes,
      jointTraces: geom.jointTraces,
      dipPlaneSurfaces: geom.dipPlaneSurfaces,
      structuralFeatures: geom.structuralFeatures,
      waterMarks: geom.waterMarks,
      discontinuitySets: geom.discontinuitySets,
      selectedClassifications: {
        q: true,
        rmr: true,
        gsi: true,
        iSystem: true,
        protectionSupport: Boolean(supportCfg.protectionSupportEnabled),
        primarySystem: step.basis,
      },
      reportColorMode: 'color',
      stripLayoutMode: 'continuous_cad',
      weatheringIndex: spec.weathering,
      strengthIndex: spec.strengthIndex,
      faceStabilityStatus: spec.faceStability,
      qSystem: {
        rqd,
        jn: spec.jn,
        jr: spec.jr,
        ja: spec.ja,
        jw: spec.jw,
        srf: spec.srf,
      },
      rmrSystem: {
        ucsRating: spec.rmrUcs,
        rqdRating: spec.rmrRqd,
        spacingRating: spec.rmrSpacing,
        conditionRating: spec.rmrCondition,
        waterRating: spec.rmrWater,
        orientationAdj: spec.rmrOrientation,
      },
      rmrTotal,
      rmrRockClass:
        rmrTotal >= 81
          ? 'Class I'
          : rmrTotal >= 61
          ? 'Class II'
          : rmrTotal >= 41
          ? 'Class III'
          : rmrTotal >= 21
          ? 'Class IV'
          : 'Class V',
      gsiValue: spec.gsiValue,
      rockMassStructuralType: spec.rockMassStructuralType,
      surfaceQualityType: spec.surfaceQualityType,
      iSystem: iInput,
      iSystemValue: iRes.iValue,
      iSystemClass: iRes.iClassId || undefined,
      geologicalDescription: `Vertical Surge Shaft Lift ${fromM.toFixed(1)}m–${toM.toFixed(1)}m: ${spec.descriptionTemplate}`,
      rockSupportRecommendation: supportCfg.remarks || supportCfg.supportClass,
      overbreakNotes: surveyOb.overbreakReason,
      geologistName: 'Dr. R. Thakur (Shaft Geologist)',
      clientRepName: 'A. Verma (Client Hydro Geotech)',
      contractorRepName: 'S. Negi (Site Engineering)',
      customTickBoxGroups: createDefaultCustomTickBoxGroups(),
      customTemplateFields: {},
      geologyDisciplineMode: 'tunnel_engineering',
      supportSystem: supportCfg,
      surveyOverbreak: surveyOb,
      savedToProject: true,
      mappingMethod: 'field_mapping',
      mappingDomain: 'TUNNEL',
      completionStatus: 'completed',
      reviewStatus: 'approved',
    };
  });

  return {
    projects: [project],
    rounds,
    activeProjectId: projectId,
    activeLocationId: locationId,
    activeRoundId: rounds[0].id,
    rememberedRocks: [],
  };
}

export function seedHimalayanShaftFieldSample(force = false): FieldMappingStoreState {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}TUNNEL_vertical_shaft_v3`;
  const existing = loadFieldMappingStore('TUNNEL', 'vertical_shaft');
  if (!force && !shouldUpgradeFieldStore(existing, 'PRJ-HIM-SHAFT-64', flagKey)) {
    return existing;
  }
  const store = buildHimalayanVerticalShaftStore();
  saveFieldMappingStoreImmediate(store, 'TUNNEL', 'vertical_shaft');
  try {
    localStorage.setItem(flagKey, 'true');
  } catch {}
  return store;
}

// ============================================================================
// 3. SURFACE MAPPING FIELD STORES (SLOPE, BENCH, TRENCH, ROCK_SURFACE: 60-75m)
// ============================================================================

export function buildHimalayanSurfaceFieldStore(
  domain: 'SLOPE' | 'BENCH' | 'TRENCH' | 'ROCK_SURFACE'
): FieldMappingStoreState {
  const nowIso = new Date().toISOString();
  const projectId = `PRJ-HIM-${domain}-70`;
  const locationId = `LOC-HIM-${domain}-01`;

  const domainMeta: Record<
    'SLOPE' | 'BENCH' | 'TRENCH' | 'ROCK_SURFACE',
    {
      projName: string;
      locName: string;
      lenM: number;
      heightM: number;
      widthM: number;
      angleDeg: number;
      azimuth: number;
      stations: { zone: HimalayanZoneKey; nextZone?: HimalayanZoneKey; spanM: number; obCapM: number }[];
    }
  > = {
    SLOPE: {
      projName: 'Himalayan Cut-Slope Highway Corridor (75m)',
      locName: 'NH-07 Cut Slope Portal Section (0–75 m)',
      lenM: 75,
      heightM: 12.0,
      widthM: 15.0,
      angleDeg: 62,
      azimuth: 115,
      stations: [
        { zone: 'GNEISS', spanM: 16, obCapM: 1.8 },
        { zone: 'PHYLLITE', nextZone: 'SCHIST_SHEAR', spanM: 15, obCapM: 2.2 },
        { zone: 'SCHIST_SHEAR', spanM: 12, obCapM: 2.8 },
        { zone: 'DOLOMITIC_LIMESTONE', spanM: 16, obCapM: 1.5 },
        { zone: 'QUARTZITE', spanM: 16, obCapM: 0.9 },
      ],
    },
    BENCH: {
      projName: 'Himalayan Quarry & Dam Abutment Bench (60m)',
      locName: 'Right Abutment Stripping Bench B-04 (0–60 m)',
      lenM: 60,
      heightM: 10.0,
      widthM: 12.0,
      angleDeg: 70,
      azimuth: 132,
      stations: [
        { zone: 'QUARTZITE', spanM: 13, obCapM: 0 },
        { zone: 'GNEISS', nextZone: 'PHYLLITE', spanM: 12, obCapM: 0 },
        { zone: 'PHYLLITE', spanM: 11, obCapM: 0 },
        { zone: 'SCHIST_SHEAR', spanM: 10, obCapM: 0 },
        { zone: 'DOLOMITIC_LIMESTONE', spanM: 14, obCapM: 0 },
      ],
    },
    TRENCH: {
      projName: 'Himalayan Exploratory Foundation Trench (60m)',
      locName: 'Spillway Shear Investigation Trench T-02 (0–60 m)',
      lenM: 60,
      heightM: 4.5,
      widthM: 3.5,
      angleDeg: 85,
      azimuth: 95,
      stations: [
        { zone: 'GNEISS', spanM: 13, obCapM: 1.3 },
        { zone: 'PHYLLITE', spanM: 12, obCapM: 1.5 },
        { zone: 'SCHIST_SHEAR', spanM: 10, obCapM: 1.6 },
        { zone: 'DOLOMITIC_LIMESTONE', nextZone: 'QUARTZITE', spanM: 12, obCapM: 1.2 },
        { zone: 'QUARTZITE', spanM: 13, obCapM: 1.0 },
      ],
    },
    ROCK_SURFACE: {
      projName: 'Himalayan Metamorphic Thrust Outcrop Exposure (70m)',
      locName: 'Adit Portal Roadcut Exposure RS-01 (0–70 m)',
      lenM: 70,
      heightM: 9.0,
      widthM: 14.0,
      angleDeg: 68,
      azimuth: 108,
      stations: [
        { zone: 'GNEISS', spanM: 15, obCapM: 0 },
        { zone: 'PHYLLITE', nextZone: 'SCHIST_SHEAR', spanM: 14, obCapM: 0 },
        { zone: 'SCHIST_SHEAR', nextZone: 'DOLOMITIC_LIMESTONE', spanM: 12, obCapM: 0 },
        { zone: 'DOLOMITIC_LIMESTONE', spanM: 14, obCapM: 0 },
        { zone: 'QUARTZITE', spanM: 15, obCapM: 0 },
      ],
    },
  };

  const meta = domainMeta[domain];

  const locationItem: FieldTunnelLocationItem = {
    id: locationId,
    name: meta.locName,
    shape: 'rectangular',
    widthM: meta.widthM,
    heightM: meta.heightM,
    wallHeightM: meta.heightM,
    crownRadiusM: meta.widthM / 2,
    defaultDriveAzimuth: meta.azimuth,
    defaultExcavationMode: domain === 'SLOPE' ? 'Presplit Excavation' : domain === 'TRENCH' ? 'Hydraulic Trenching' : 'Controlled Ripping / Presplit',
    defaultExcavationApproach: 'Full Face',
    hasLeftWall: true,
    hasCrown: true,
    hasRightWall: true,
    mappingDomain: domain,
    surfaceParams: {
      subType: domain,
      faceStrikeDeg: (meta.azimuth + 270) % 360,
      faceDipDirectionDeg: meta.azimuth,
      faceDipAngleDeg: meta.angleDeg,
      exposureLengthMeters: meta.lenM,
      frictionAngleDeg: 34,
      excavationMethod: domain === 'TRENCH' ? 'MECHANICAL' : 'PRESPLITTING',
      benchHeightMeters: meta.heightM,
      bermWidthMeters: 6.0,
      crestElevationRl: 1245,
      toeElevationRl: 1245 - meta.heightM,
      benchNumberLabel: `${domain}-01`,
      trenchDepthMeters: meta.heightM,
      trenchWidthMeters: meta.widthM,
      overburdenThicknessMeters: domain === 'TRENCH' ? 1.4 : domain === 'SLOPE' ? 1.8 : 0.4,
      groundwaterDepthMeters: 8.5,
      slopeHeightMeters: meta.heightM,
      overallSlopeAngleDeg: meta.angleDeg,
      numberOfBenches: 3,
      slopeCondition: 'DAMP',
      exposureLengthM: meta.lenM,
      exposureHeightM: meta.heightM,
      outcropDipDeg: meta.angleDeg,
      outcropDipDirDeg: meta.azimuth,
      outcropGraphCmScaleMeters: 5,
    },
  };

  const project: FieldProjectItem = {
    id: projectId,
    projectName: meta.projName,
    clientName: 'Himalayan Infrastructure Authority',
    contractorName: 'Mountain Geotech Contractors',
    consultantName: 'Eswa Surface & Slope Engineering',
    createdAt: nowIso,
    chainageGroupIntervalM: 20,
    locations: [locationItem],
  };

  let cursor = 0;
  const rounds: FieldExcavationRound[] = meta.stations.map((stn, idx) => {
    const spec = HIMALAYAN_FORMATIONS[stn.zone];
    const nextSpec = stn.nextZone ? HIMALAYAN_FORMATIONS[stn.nextZone] : undefined;
    const fromM = Number(cursor.toFixed(1));
    const toM = Number((cursor + stn.spanM).toFixed(1));
    cursor = toM;

    const qVal = round3((spec.rqd / spec.jn) * (spec.jr / spec.ja) * (spec.jw / spec.srf));
    const rmrTotal = spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation;
    const iInput = buildZoneISystemInput(stn.zone, 'SurS', 6.0, meta.heightM);
    const iRes = calculateISystem(iInput);
    const roundId = `STN-HIM-${domain}-${String(idx + 1).padStart(2, '0')}`;

    const roundShell = {
      id: roundId,
      pullLengthMeters: stn.spanM,
      tunnelDriveDirection: meta.azimuth,
      mappingDomain: domain,
    } as FieldExcavationRound;

    const geom = buildAccuratePanelGeometry({
      prefix: `surf-${domain}-${idx + 1}`,
      roundIdx: idx + (domain === 'BENCH' ? 10 : domain === 'TRENCH' ? 20 : domain === 'ROCK_SURFACE' ? 30 : 0),
      spec,
      nextZoneSpec: nextSpec,
      contactFrac: 0.5,
      overburdenCapM: stn.obCapM,
      location: locationItem,
      roundShell,
      panels: ['face', 'left_wall', 'crown', 'right_wall'],
      driveAzimuthDeg: meta.azimuth,
      isVerticalShaft: false,
    });

    const supportCfg = buildAlignedSupportSystem(spec, qVal, rmrTotal, iInput, 'i_system', false, meta.widthM);

    return {
      id: roundId,
      projectId,
      locationId,
      createdAt: nowIso,
      updatedAt: nowIso,
      roundNumber: idx + 1,
      faceTitle: nextSpec
        ? `Station ${idx + 1} (${fromM}–${toM} m) · ${spec.rockName} / ${nextSpec.rockName}`
        : `Station ${idx + 1} (${fromM}–${toM} m) · ${spec.rockName}`,
      chainageFrom: `${fromM.toFixed(1)} m`,
      chainageTo: `${toM.toFixed(1)} m`,
      chainageMeters: toM,
      dateAndTimeOfExcavation: `${nowIso.slice(0, 10)} 10:00`,
      modeOfExcavation: `${domain} Geological Mapping`,
      tunnelDriveDirection: meta.azimuth,
      excavationApproach: 'Full Face',
      chainageOfLastSupport: `${fromM.toFixed(1)} m`,
      pullLengthMeters: stn.spanM,
      photoPromptHandled: true,
      collectedPhotos: [],
      lithologyStrokes: geom.lithologyStrokes,
      jointTraces: geom.jointTraces,
      dipPlaneSurfaces: geom.dipPlaneSurfaces,
      structuralFeatures: geom.structuralFeatures,
      waterMarks: geom.waterMarks,
      discontinuitySets: geom.discontinuitySets,
      selectedClassifications: {
        q: true,
        rmr: true,
        gsi: true,
        iSystem: true,
        primarySystem: 'i_system',
      },
      reportColorMode: 'color',
      stripLayoutMode: 'continuous_cad',
      weatheringIndex: spec.weathering,
      strengthIndex: spec.strengthIndex,
      faceStabilityStatus: spec.faceStability,
      qSystem: { rqd: spec.rqd, jn: spec.jn, jr: spec.jr, ja: spec.ja, jw: spec.jw, srf: spec.srf },
      rmrSystem: {
        ucsRating: spec.rmrUcs,
        rqdRating: spec.rmrRqd,
        spacingRating: spec.rmrSpacing,
        conditionRating: spec.rmrCondition,
        waterRating: spec.rmrWater,
        orientationAdj: spec.rmrOrientation,
      },
      rmrTotal,
      rmrRockClass:
        rmrTotal >= 81
          ? 'Class I'
          : rmrTotal >= 61
          ? 'Class II'
          : rmrTotal >= 41
          ? 'Class III'
          : rmrTotal >= 21
          ? 'Class IV'
          : 'Class V',
      gsiValue: spec.gsiValue,
      rockMassStructuralType: spec.rockMassStructuralType,
      surfaceQualityType: spec.surfaceQualityType,
      iSystem: iInput,
      iSystemValue: iRes.iValue,
      iSystemClass: iRes.iClassId || undefined,
      geologicalDescription: `${domain} Station ${fromM}–${toM} m: ${spec.descriptionTemplate}${
        stn.obCapM > 0 ? ` Upper ${stn.obCapM.toFixed(1)}m colluvial overburden mantle over bedrock.` : ''
      }`,
      rockSupportRecommendation: supportCfg.slopeStabilizationSummary || supportCfg.remarks || '',
      overbreakNotes: spec.overbreakReason,
      geologistName: 'Dr. R. Thakur (Engineering Geologist)',
      clientRepName: 'P. Bisht (Client PMC)',
      contractorRepName: 'S. Negi (Site Engineer)',
      customTickBoxGroups: createDefaultCustomTickBoxGroups(),
      customTemplateFields: {},
      supportSystem: supportCfg,
      surveyOverbreak: createDefaultSurveyOverbreak(locationItem),
      savedToProject: true,
      mappingMethod: 'field_mapping',
      mappingDomain: domain,
      completionStatus: 'completed',
      reviewStatus: 'approved',
    };
  });

  return {
    projects: [project],
    rounds,
    activeProjectId: projectId,
    activeLocationId: locationId,
    activeRoundId: rounds[0].id,
    rememberedRocks: [],
  };
}

export function seedHimalayanSurfaceFieldSample(
  domain: 'SLOPE' | 'BENCH' | 'TRENCH' | 'ROCK_SURFACE',
  force = false
): FieldMappingStoreState {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}SURF_${domain}`;
  const existing = loadFieldMappingStore(domain);
  if (!force && !shouldUpgradeFieldStore(existing, `PRJ-HIM-${domain}-70`, flagKey)) {
    return existing;
  }
  const store = buildHimalayanSurfaceFieldStore(domain);
  saveFieldMappingStoreImmediate(store, domain);
  try {
    localStorage.setItem(flagKey, 'true');
  } catch {}
  return store;
}

// ============================================================================
// 4. CORE LOGGING ENGINE — 60m to 80m MULTI-STRATA BOREHOLES (VARIED RUNS)
// ============================================================================

const CORE_RUN_DETAILS: Record<HimalayanZoneKey, string[]> = {
  GNEISS: [
    'Sub-parallel S1 gneissic banding @ α=58°, tight healed quartz-feldspar veins.',
    'Pegmatitic segregation lens (8cm) with fresh coarse biotite books; tight joints.',
    'Slightly stained iron-oxide hairline fracture @ α=66°, rough stepped profile.',
    'Massive leucocratic augen gneiss; clean unweathered core sticks up to 45cm.',
  ],
  PHYLLITE: [
    'Silver-grey sericitic phyllitic cleavage @ α=40°, minor chlorite films on parting.',
    'Thin boudinaged quartz stringers (1-2cm) concordant with S1 foliation.',
    'Moderately fractured zone near cross-joint intersection @ α=65°; Fe-stained.',
    'Interbedded psammitic quartzitic phyllite, moderately rough parting.',
  ],
  SCHIST_SHEAR: [
    'Crushed graphitic biotite schist with 18cm soft plastic clay fault gouge seam.',
    'Slickensided S-C shear fabric @ α=32°; sheared breccia clasts in gouge matrix.',
    'Partial core loss along water-washed shear plane; friable mica schist fragments.',
    'Sheared pyritic quartz veinlet breccia; high fracture intensity (14-18/m).',
  ],
  DOLOMITIC_LIMESTONE: [
    'Blue-grey fine dolomitic limestone; S0 bedding @ α=38° with white calcite spar.',
    'Minor karstic solution vugs (3-6mm) along steep calcite-healed fracture @ α=74°.',
    'Thin dark argillaceous lamina between medium-bedded dolomite beds.',
    'Styolitic bedding seams and tight conjugate calcite vein stockwork.',
  ],
  QUARTZITE: [
    'Fresh massive sugary white crystalline quartzite; rare tight hairline joints.',
    'Mildly disced high-modulus core sticks with silica-welded fracture planes.',
    'Clean glassy quartz veinlet (5mm) @ α=78°; zero alteration or clay infill.',
    'Competent buff-white orthoquartzite; long solid core sticks (>60cm).',
  ],
};

function generateMultiStrataCoreRuns(
  prefix: string,
  totalDepthM: number,
  startDepthM: number,
  isMining: boolean
): CoreRunRecord[] {
  const rng = createPrng(prefix.length * 733 + Math.round(totalDepthM * 19));
  const runs: CoreRunRecord[] = [];
  let depth = startDepthM;
  let runNo = 1;
  let boxNo = 1;
  let boxAccumM = 0;

  while (depth < totalDepthM - 0.01) {
    const frac = depth / totalDepthM;
    const zoneKey: HimalayanZoneKey =
      frac < 0.22
        ? 'GNEISS'
        : frac < 0.42
        ? 'PHYLLITE'
        : frac < 0.62
        ? 'SCHIST_SHEAR'
        : frac < 0.80
        ? 'DOLOMITIC_LIMESTONE'
        : 'QUARTZITE';
    const spec = HIMALAYAN_FORMATIONS[zoneKey];

    // Natural variable run lengths: 1.5m in weak shear zone, 2.0-2.5m in fractured rock, 3.0m in massive rock
    const targetRunLen =
      zoneKey === 'SCHIST_SHEAR'
        ? 1.5
        : zoneKey === 'PHYLLITE'
        ? runNo % 2 === 0
          ? 2.0
          : 2.5
        : 3.0;
    const nextDepth = Math.min(totalDepthM, round2(depth + targetRunLen));
    const runLen = round2(nextDepth - depth);

    const baseRec = zoneKey === 'SCHIST_SHEAR' ? 0.68 : zoneKey === 'PHYLLITE' ? 0.89 : zoneKey === 'DOLOMITIC_LIMESTONE' ? 0.94 : 0.98;
    const recFrac = clamp(baseRec + (rng() - 0.5) * 0.07, 0.58, 1.0);
    const recovered = round2(runLen * recFrac);

    const rqdVar = clamp((spec.rqd + (rng() - 0.5) * 10) / 100, 0.08, 0.98);
    const soundPieces = round2(Math.min(recovered, recovered * rqdVar));
    const metrics = calculateRunMetrics(depth, nextDepth, recovered, soundPieces);

    const isOre = zoneKey === 'SCHIST_SHEAR' || (zoneKey === 'DOLOMITIC_LIMESTONE' && frac < 0.7);
    const auVal =
      zoneKey === 'SCHIST_SHEAR'
        ? round2(3.1 + rng() * 4.8)
        : isOre
        ? round2(0.85 + rng() * 1.15)
        : round2(0.06 + rng() * 0.24);
    const notesPool = CORE_RUN_DETAILS[zoneKey];
    const specificDiscont = notesPool[(runNo - 1) % notesPool.length];
    const fracFreq =
      zoneKey === 'SCHIST_SHEAR'
        ? 12 + Math.floor(rng() * 6)
        : zoneKey === 'PHYLLITE'
        ? 6 + Math.floor(rng() * 4)
        : zoneKey === 'DOLOMITIC_LIMESTONE'
        ? 4 + Math.floor(rng() * 3)
        : 1 + Math.floor(rng() * 2);

    const weathGrade: CoreRunRecord['weathering'] =
      zoneKey === 'SCHIST_SHEAR'
        ? runNo % 3 === 0
          ? 'W4'
          : 'W3'
        : zoneKey === 'PHYLLITE'
        ? depth < totalDepthM * 0.28
          ? 'W3'
          : 'W2'
        : spec.coreWeathering;

    runs.push({
      id: `${prefix}-run-${runNo}`,
      runNumber: runNo,
      depthFrom: depth,
      depthTo: nextDepth,
      runLength: metrics.runLength,
      coreRecovered: metrics.coreRecovered,
      solidCoreRecovered: round2(Math.min(recovered, soundPieces * 1.08)),
      soundPiecesOver10cm: metrics.soundPiecesOver10cm,
      tcrPercent: metrics.tcrPercent,
      scrPercent: round1(clamp(metrics.rqdPercent + 5 + rng() * 4, 0, 100)),
      rqdPercent: metrics.rqdPercent,
      rqdRating: metrics.rqdRating,
      lithology: spec.rockName === 'Gneiss' ? 'Granitic Gneiss' : spec.rockName === 'Phyllite' ? 'Quartzitic Phyllite' : spec.rockName === 'Mica Schist' ? 'Biotite Schist / Shear Gouge' : spec.rockName === 'Dolomite' ? 'Dolomitic Limestone' : 'Massive Quartzite',
      lithologyColor: spec.color,
      weathering: weathGrade,
      strengthGrade: spec.coreStrength,
      fractureFrequency: fracFreq,
      assayGrade: isMining ? `${auVal.toFixed(2)} g/t Au` : undefined,
      oreZone: isMining ? (zoneKey === 'SCHIST_SHEAR' ? 'High Grade' : isOre ? 'Low Grade' : 'Waste') : undefined,
      coreBoxNumber: boxNo,
      discontinuitiesDescription: specificDiscont,
      remarks: `${spec.zoneName} · TCR ${metrics.tcrPercent.toFixed(0)}%, RQD ${metrics.rqdPercent.toFixed(0)}%`,
    });

    boxAccumM += runLen;
    if (boxAccumM >= 4.5) {
      boxNo += 1;
      boxAccumM = 0;
    }
    depth = nextDepth;
    runNo += 1;
  }

  return runs;
}

export function buildHimalayanCoreBoreholes(mode: IndustryMode): BoreholeRecord[] {
  const nowStr = new Date().toISOString().split('T')[0];
  const nowIso = new Date().toISOString();

  if (mode === 'TBM') {
    const runs = generateMultiStrataCoreRuns('prb-him-75', 75.0, 0.0, false);
    const bh: BoreholeRecord = {
      id: 'bh-tbm-him-75',
      boreholeId: 'PROBE-HIM-75',
      projectName: 'Himalayan Double-Shield TBM Drive (75m Probe Core)',
      tunnelName: 'HRT TBM Main Drive — RD 2+100 to 2+175 m',
      chainageLabel: 'RD 2+100.00 m (Horizontal Probe Ahead)',
      collarElevation: 1185.0,
      coordinates: { northing: '3374210 N', easting: '384920 E', elevation: '1185.0 mRL' },
      inclinationDeg: 0,
      azimuthDeg: 45,
      drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
      boreType: 'Horizontal TBM Probe Core',
      coreDiameter: 'HQ3 (61.1 mm)',
      boreDiameterMm: '96 mm',
      drillingContractor: 'Himalayan Probe & Grout Services',
      pmcConsultant: 'Eswa TBM Geotech PMC',
      clientEmployer: 'Himalayan Hydropower Development Corp.',
      loggedBy: 'K. Negi (TBM Probe Geologist)',
      reviewedBy: 'Dr. R. Thakur',
      startDate: nowStr,
      completionDate: nowStr,
      waterTableDepth: 34.0,
      includeSpt: false,
      terminationNote: 'Horizontal Probe Hole PROBE-HIM-75 terminated at 75.00 m ahead of cutterhead.',
      runs,
      photos: [],
      signOff: {
        contractorName: 'B. Singh',
        contractorDate: nowStr,
        contractorDesignation: 'Drilling Supervisor',
        pmcName: 'K. Negi',
        pmcDate: nowStr,
        pmcDesignation: 'TBM Geologist',
        clientName: 'A. Verma',
        clientDate: nowStr,
        clientDesignation: 'Client Representative',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return [bh];
  }

  if (mode === 'MINING') {
    const runs = generateMultiStrataCoreRuns('ddh-him-75', 75.0, 0.0, true);
    const bh: BoreholeRecord = {
      id: 'bh-min-him-75',
      boreholeId: 'DDH-HIM-75',
      projectName: 'Himalayan Skarn & Quartz Lode — Level 620 Exploration',
      tunnelName: 'L620 Ore Drive Drill Bay #2',
      chainageLabel: 'Cut #8 (620 mRL)',
      collarElevation: 620.0,
      coordinates: { northing: '8420.5 N', easting: '4180.2 E', elevation: '620.0 mRL' },
      inclinationDeg: -55,
      azimuthDeg: 135,
      drillingMethod: 'Wireline Diamond Core (Standard HQ)',
      boreType: 'Underground Diamond Core (HQ)',
      coreDiameter: 'HQ (63.5 mm)',
      boreDiameterMm: '96 mm',
      drillingContractor: 'Alpine Diamond Coring Ltd.',
      pmcConsultant: 'Eswa Mining Resource Geology',
      clientEmployer: 'Himalayan Polymetallic Mines Ltd.',
      loggedBy: 'M. Rawat (Mine Exploration Geologist)',
      reviewedBy: 'Chief Resource Geologist',
      startDate: nowStr,
      completionDate: nowStr,
      includeSpt: false,
      terminationNote: 'Exploration hole DDH-HIM-75 completed at 75.00 m in Fresh Massive Quartzite footwall.',
      runs,
      photos: [],
      signOff: {
        contractorName: 'V. Joshi',
        contractorDate: nowStr,
        contractorDesignation: 'Core Rig Captain',
        pmcName: 'M. Rawat',
        pmcDate: nowStr,
        pmcDesignation: 'Project Geologist',
        clientName: 'S. Chauhan',
        clientDate: nowStr,
        clientDesignation: 'Chief Mine Geologist',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return [bh];
  }

  if (mode === 'SURFACE_MAPPING') {
    const strataLayers: StrataLayerRecord[] = [
      { id: 'sl-1', depthFrom: 0, depthTo: 3.5, thickness: 3.5, soilOrRockName: 'Top soil / Colluvium', visualDescription: 'Silty sandy colluvial slope wash with angular gneissic clasts', profileColor: '#78350F', patternType: 'fill' },
      { id: 'sl-2', depthFrom: 3.5, depthTo: 15.0, thickness: 11.5, soilOrRockName: 'Granite / Gneiss', visualDescription: 'Slightly weathered banded granitic gneiss, medium spaced joints', profileColor: '#FB7185', patternType: 'granite' },
      { id: 'sl-3', depthFrom: 15.0, depthTo: 30.0, thickness: 15.0, soilOrRockName: 'Schist / Phyllite', visualDescription: 'Moderately weathered quartzitic phyllite with sericite cleavage', profileColor: '#8B5CF6', patternType: 'schist' },
      { id: 'sl-4', depthFrom: 30.0, depthTo: 42.0, thickness: 12.0, soilOrRockName: 'Completely weathered rock', visualDescription: 'Crushed biotite schist & clay gouge shear zone (MCT splay)', profileColor: '#854D0E', patternType: 'sand' },
      { id: 'sl-5', depthFrom: 42.0, depthTo: 60.0, thickness: 18.0, soilOrRockName: 'Limestone / Dolomite', visualDescription: 'Fresh-to-slightly weathered dolomitic limestone bedrock', profileColor: '#38BDF8', patternType: 'limestone' },
    ];
    const sptTests: SptSampleRecord[] = [
      { id: 'spt-s1', depthM: 1.5, sampleCategory: 'DS', sampleNumber: 'SPT-1', blows0to15: 6, blows15to30: 8, blows30to45: 10, nValue: calculateSptNValue(8, 10, false), remarks: 'Loose colluvium' },
      { id: 'spt-s2', depthM: 3.0, sampleCategory: 'DS', sampleNumber: 'SPT-2', blows0to15: 11, blows15to30: 15, blows30to45: 19, nValue: calculateSptNValue(15, 19, false), remarks: 'Dense slope talus' },
      { id: 'spt-s3', depthM: 33.0, sampleCategory: 'DS', sampleNumber: 'SPT-3', blows0to15: 14, blows15to30: 18, blows30to45: 22, nValue: calculateSptNValue(18, 22, false), remarks: 'Shear zone gouge test' },
    ];
    const runs = generateMultiStrataCoreRuns('bh-surf-60', 60.0, 3.0, false);
    const bh: BoreholeRecord = {
      id: 'bh-surf-him-60',
      boreholeId: 'BH-HIM-SLOPE-60',
      projectName: 'NH-07 Himalayan Cut-Slope Stabilization (60m Vertical BH)',
      tunnelName: 'Slope Portal Crest Borehole BH-01',
      chainageLabel: 'Slope Station 0+035 m',
      collarElevation: 1245.0,
      inclinationDeg: -90,
      azimuthDeg: 0,
      drillingMethod: 'Rotary Wash Boring + Diamond Core',
      boreType: 'Rotary Core + SPT Overburden',
      coreDiameter: 'NQ (47.6 mm)',
      boreDiameterMm: '150 mm',
      drillingContractor: 'Mountain Geotech Contractors',
      pmcConsultant: 'Eswa Surface & Slope Engineering',
      clientEmployer: 'Himalayan Infrastructure Authority',
      loggedBy: 'Dr. R. Thakur',
      reviewedBy: 'P. Bisht',
      startDate: nowStr,
      completionDate: nowStr,
      waterTableDepth: 11.5,
      includeSpt: true,
      strataLayers,
      sptTests,
      terminationNote: 'Borehole BH-HIM-SLOPE-60 terminated at 60.00 m in competent Dolomitic Limestone.',
      runs,
      photos: [],
      signOff: {
        contractorName: 'R. Rana',
        contractorDate: nowStr,
        contractorDesignation: 'Drilling Engineer',
        pmcName: 'Dr. R. Thakur',
        pmcDate: nowStr,
        pmcDesignation: 'Lead Geologist',
        clientName: 'P. Bisht',
        clientDate: nowStr,
        clientDesignation: 'Client Engineer',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return [bh];
  }

  // Default NATM: Two boreholes (80m Deep Rock Core BH-HIM-80 + 65m Overburden+SPT+Core BH-HIM-65-SPT)
  const natmRuns80 = generateMultiStrataCoreRuns('bh-him-80', 80.0, 0.0, false);
  const natmBh80: BoreholeRecord = {
    id: 'bh-natm-him-80',
    boreholeId: 'BH-HIM-80',
    projectName: 'Himalayan Hydroelectric HRT — Adit 3 Exploratory Core (80m)',
    tunnelName: 'HRT Exploratory Vertical Borehole @ Ch. 1+455 m',
    chainageLabel: 'Ch. 1+455.00 m (Over Shear Zone Corridor)',
    collarElevation: 1310.0,
    coordinates: { northing: '3374890 N', easting: '385110 E', elevation: '1310.0 mRL' },
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
    boreType: 'Diamond Core HQ3 (80m)',
    coreDiameter: 'HQ3 (61.1 mm)',
    boreDiameterMm: '96 mm',
    drillingContractor: 'Himalayan Geotech Drilling Pvt. Ltd.',
    pmcConsultant: 'Eswa Geotech & Tunnel Engineering PMC',
    clientEmployer: 'Himalayan Hydropower Development Corp.',
    loggedBy: 'Dr. R. Thakur (Senior Engineering Geologist)',
    reviewedBy: 'A. Verma',
    startDate: nowStr,
    completionDate: nowStr,
    waterTableDepth: 16.5,
    includeSpt: false,
    terminationNote: 'Borehole BH-HIM-80 terminated at 80.00 m inside Fresh Massive Quartzite.',
    runs: natmRuns80,
    photos: [],
    signOff: {
      contractorName: 'H. Negi',
      contractorDate: nowStr,
      contractorDesignation: 'Rig Superintendent',
      pmcName: 'Dr. R. Thakur',
      pmcDate: nowStr,
      pmcDesignation: 'Senior Geologist',
      clientName: 'A. Verma',
      clientDate: nowStr,
      clientDesignation: 'Client Chief Geologist',
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const sptStrata: StrataLayerRecord[] = [
    { id: 'n-sl1', depthFrom: 0, depthTo: 4.5, thickness: 4.5, soilOrRockName: 'Top soil / Alluvium', visualDescription: 'Glacio-fluvial sandy gravel boulder overburden', profileColor: '#78350F', patternType: 'gravel' },
    { id: 'n-sl2', depthFrom: 4.5, depthTo: 8.0, thickness: 3.5, soilOrRockName: 'Completely weathered rock', visualDescription: 'Highly weathered micaceous saprolite transition zone', profileColor: '#854D0E', patternType: 'sand' },
    { id: 'n-sl3', depthFrom: 8.0, depthTo: 24.0, thickness: 16.0, soilOrRockName: 'Granite / Gneiss', visualDescription: 'Slightly weathered banded granitic gneiss', profileColor: '#FB7185', patternType: 'granite' },
    { id: 'n-sl4', depthFrom: 24.0, depthTo: 42.0, thickness: 18.0, soilOrRockName: 'Schist / Phyllite', visualDescription: 'Foliated quartzitic phyllite and sheared biotite schist', profileColor: '#8B5CF6', patternType: 'schist' },
    { id: 'n-sl5', depthFrom: 42.0, depthTo: 65.0, thickness: 23.0, soilOrRockName: 'Quartzite', visualDescription: 'Competent massive crystalline quartzite bedrock', profileColor: '#EAB308', patternType: 'quartzite' },
  ];
  const sptSamples: SptSampleRecord[] = [
    { id: 'n-spt1', depthM: 1.5, sampleCategory: 'DS', sampleNumber: '1', sampleWeightKg: 0.48, blows0to15: 7, blows15to30: 9, blows30to45: 12, nValue: 21, remarks: 'Silty gravel overburden' },
    { id: 'n-spt2', depthM: 3.0, sampleCategory: 'DS', sampleNumber: '2', sampleWeightKg: 0.52, blows0to15: 10, blows15to30: 14, blows30to45: 18, nValue: 32, remarks: 'Dense cobble matrix' },
    { id: 'n-spt3', depthM: 4.5, sampleCategory: 'UDS', sampleNumber: 'UDS-1', sampleWeightKg: 1.45, blows0to15: null, blows15to30: null, blows30to45: null, nValue: null, remarks: 'Shelby tube saprolite sample' },
    { id: 'n-spt4', depthM: 6.0, sampleCategory: 'DS', sampleNumber: '3', sampleWeightKg: 0.61, blows0to15: 16, blows15to30: 24, blows30to45: 29, nValue: 53, isRefusal: false, remarks: 'Saprolite near rockhead' },
    { id: 'n-spt5', depthM: 7.5, sampleCategory: 'CR', sampleNumber: 'CR-1', blows0to15: 25, blows15to30: 50, blows30to45: null, nValue: null, isRefusal: true, refusalNotation: '50/11cm rebound', remarks: 'Bedrock refusal on Granitic Gneiss' },
  ];
  const natmRuns65 = generateMultiStrataCoreRuns('bh-him-65-spt', 65.0, 8.0, false);

  const natmBh65: BoreholeRecord = {
    id: 'bh-natm-him-65-spt',
    boreholeId: 'BH-HIM-65-SPT',
    projectName: 'Himalayan Hydroelectric HRT — Adit Portal Investigation (65m + SPT)',
    tunnelName: 'Adit 3 Portal Slope Collar',
    chainageLabel: 'Adit Portal Ch. 0+045 m',
    collarElevation: 1218.0,
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Rotary Wash Boring + Diamond Core',
    boreType: 'SPT Overburden + NQ Core (65m)',
    coreDiameter: 'NQ (47.6 mm)',
    boreDiameterMm: '150 mm',
    drillingContractor: 'Himalayan Geotech Drilling Pvt. Ltd.',
    pmcConsultant: 'Eswa Geotech & Tunnel Engineering PMC',
    clientEmployer: 'Himalayan Hydropower Development Corp.',
    loggedBy: 'Dr. R. Thakur',
    reviewedBy: 'A. Verma',
    startDate: nowStr,
    completionDate: nowStr,
    waterTableDepth: 6.2,
    includeSpt: true,
    strataLayers: sptStrata,
    sptTests: sptSamples,
    terminationNote: 'Borehole BH-HIM-65-SPT terminated at 65.00 m in Quartzite.',
    runs: natmRuns65,
    photos: [],
    signOff: {
      contractorName: 'H. Negi',
      contractorDate: nowStr,
      contractorDesignation: 'Drilling Supervisor',
      pmcName: 'Dr. R. Thakur',
      pmcDate: nowStr,
      pmcDesignation: 'Lead Geologist',
      clientName: 'A. Verma',
      clientDate: nowStr,
      clientDesignation: 'Client Representative',
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const refPhotoBorehole2 = createFieldBorelogReferenceExample();
  return [refPhotoBorehole2, natmBh65, natmBh80];
}

export function seedHimalayanCoreLogsIfEmpty(mode: IndustryMode, force = false): BoreholeRecord[] {
  const storageKey = `eswa_core_logs_${mode}`;
  const activeKey = `eswa_active_borehole_id_${mode}`;
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}CORE_${mode}`;
  const builtInIds = new Set(['bh-field-borelog-sample-02', 'bh-natm-him-80', 'bh-natm-him-65-spt', 'bh-tbm-him-75', 'bh-min-him-75', 'bh-surf-him-60']);

  if (!force) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const alreadyV2 = localStorage.getItem(flagKey) === 'true';
        const onlyBuiltIn = Array.isArray(parsed) && parsed.length > 0 && parsed.every((b: any) => builtInIds.has(b?.id));
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.runs?.length >= 10 && (alreadyV2 || !onlyBuiltIn)) {
          return parsed;
        }
        if (alreadyV2 && Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
  }

  const holes = buildHimalayanCoreBoreholes(mode);
  try {
    localStorage.setItem(storageKey, JSON.stringify(holes));
    localStorage.setItem(activeKey, holes[0].id);
    localStorage.setItem(flagKey, 'true');
  } catch {}
  return holes;
}

// ============================================================================
// 5. TBM MECHANIZED TUNNELING SAMPLE (75.0 m = 50 RINGS @ 1.5 m)
// ============================================================================

export function seedHimalayanTbmSample(force = false): {
  projects: TbmProjectItem[];
  locations: TbmLocationItem[];
  records: TbmExcavationRecord[];
} {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}TBM`;
  if (!force) {
    const existing = loadTbmProjects();
    const isInit = localStorage.getItem(TBM_STORAGE_INITIALIZED_KEY) === 'true';
    const alreadyV2 = localStorage.getItem(flagKey) === 'true';
    const onlyBuiltIn = existing.length > 0 && existing.every((p) => p.id === 'PRJ-TBM-HIM-75');
    if (alreadyV2 || (existing.length > 0 && !onlyBuiltIn) || (isInit && !onlyBuiltIn)) {
      return { projects: existing, locations: [], records: [] };
    }
  }

  const nowIso = new Date().toISOString();
  const projectId = 'PRJ-TBM-HIM-75';
  const locationId = 'LOC-TBM-HIM-DS01';

  const project: TbmProjectItem = {
    id: projectId,
    projectName: 'Himalayan Express TBM Tunnel — 75m Multi-Geology Sample',
    tunnelName: 'HRT TBM Head Race Drive',
    client: 'Himalayan Hydropower Development Corp.',
    contractor: 'Alpine Shield Tunnelling JV',
    consultant: 'Eswa TBM Engineering PMC',
    projectLocation: 'Garhwal Himalayan Metamorphic Belt',
    tunnelAlignment: 'NE-SW Himalayan Cross-Strike Corridor (Azimuth 045°)',
    startDate: nowIso.slice(0, 10),
    description: '75.0 m (50 rings @ 1.5 m) Double-Shield Hard Rock TBM drive traversing Granitic Gneiss, Quartzitic Phyllite, Thrust Shear Zone, Dolomitic Limestone & Massive Quartzite with mixed-face geological transitions.',
    responsibleGeologist: 'K. Negi (Lead TBM Geologist)',
    coordinateSystem: 'UTM Zone 44N / WGS84',
    units: 'METRIC',
    tunnelDiameterM: 7.8,
    tunnelProfile: 'CIRCULAR',
    designChainageStart: 2100.0,
    designChainageEnd: 2175.0,
    anticipatedFormations: [
      { name: 'Granitic Gneiss', startChainage: 2100, endChainage: 2115, lithology: 'Gneiss', expectedQRange: '25 - 70' },
      { name: 'Quartzitic Phyllite', startChainage: 2115, endChainage: 2130, lithology: 'Phyllite', expectedQRange: '4 - 9' },
      { name: 'MCT Shear Schist Zone', startChainage: 2130, endChainage: 2145, lithology: 'Biotite Schist / Gouge', expectedQRange: '0.03 - 0.3' },
      { name: 'Dolomitic Limestone', startChainage: 2145, endChainage: 2160, lithology: 'Dolomite', expectedQRange: '3.5 - 8' },
      { name: 'Fresh Massive Quartzite', startChainage: 2160, endChainage: 2175, lithology: 'Quartzite', expectedQRange: '40 - 150' },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const location: TbmLocationItem = {
    id: locationId,
    projectId,
    locationName: 'HRT TBM North Drive (RD 2+100 to 2+175 m)',
    tunnelSection: 'Double-Shield Hard Rock Drive',
    excavationDirection: 'INCREASING',
    startChainageRd: 2100.0,
    endChainageRd: 2175.0,
    chainageReference: 'RD (Meters from Intake Portal)',
    chainageUnits: 'm',
    alignmentReference: 'CL-HRT-01 (Az 045°)',
    startDate: nowIso.slice(0, 10),
    description: '7.8m Ø Double-Shield Hard Rock TBM with 48 × 19" disc cutters and universal precast honeycomb segments.',
    responsibleGeologist: 'K. Negi',
    tbmType: 'DOUBLE_SHIELD',
    groundType: 'MIXED_GROUND',
    machineManufacturer: 'Herrenknecht AG',
    machineModel: 'DS-7800 Hard Rock Double Shield',
    machineSerialId: 'HK-DS-780-HIM',
    cutterheadDiameterM: 7.8,
    discCutterCount: 48,
    discCutterDiameterInches: 19,
    nominalOperatingThrustKn: 24500,
    nominalOperatingTorqueKnm: 3850,
    nominalMaxRpm: 6.2,
    dataSource: 'CONNECTED_SYSTEM',
    predictedGeology: [
      { id: 'pg-1', startChainage: 2100, endChainage: 2115, lithology: 'Granitic Gneiss', groundType: 'HARD_ROCK', expectedQValue: 55, expectedRmr: 80, expectedUcsMpa: 135 },
      { id: 'pg-2', startChainage: 2115, endChainage: 2130, lithology: 'Quartzitic Phyllite', groundType: 'MIXED_GROUND', expectedQValue: 6.2, expectedRmr: 52, expectedUcsMpa: 45 },
      { id: 'pg-3', startChainage: 2130, endChainage: 2145, lithology: 'Biotite Schist & Shear Gouge', groundType: 'UNCERTAIN_VARIABLE', expectedQValue: 0.08, expectedRmr: 18, expectedUcsMpa: 16, hazardsPredicted: ['SQUEEZING_GROUND', 'HIGH_PRESSURE_WATER_INRUSH'] },
      { id: 'pg-4', startChainage: 2145, endChainage: 2160, lithology: 'Dolomitic Limestone', groundType: 'MIXED_GROUND', expectedQValue: 4.5, expectedRmr: 55, expectedUcsMpa: 72 },
      { id: 'pg-5', startChainage: 2160, endChainage: 2175, lithology: 'Massive Quartzite', groundType: 'HARD_ROCK', expectedQValue: 95, expectedRmr: 86, expectedUcsMpa: 185 },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const rng = createPrng(9012);
  const records: TbmExcavationRecord[] = [];
  const baseMs = Date.now() - 50 * 4 * 3600 * 1000;
  const totalRings = 50;
  let cumulativeWearMm = 1.2;

  for (let i = 0; i < totalRings; i++) {
    const ringNo = 1001 + i;
    const startRd = round2(2100.0 + i * 1.5);
    const endRd = round2(startRd + 1.5);
    const recTime = new Date(baseMs + i * 4 * 3600 * 1000).toISOString();

    const zoneKey: HimalayanZoneKey =
      i < 10
        ? 'GNEISS'
        : i < 20
        ? 'PHYLLITE'
        : i < 30
        ? 'SCHIST_SHEAR'
        : i < 40
        ? 'DOLOMITIC_LIMESTONE'
        : 'QUARTZITE';
    const nextZoneKey: HimalayanZoneKey | undefined =
      i === 9 ? 'PHYLLITE' : i === 19 ? 'SCHIST_SHEAR' : i === 29 ? 'DOLOMITIC_LIMESTONE' : i === 39 ? 'QUARTZITE' : undefined;
    const spec = HIMALAYAN_FORMATIONS[zoneKey];
    const nextSpec = nextZoneKey ? HIMALAYAN_FORMATIONS[nextZoneKey] : undefined;

    const rqdVar = clamp(spec.rqd + Math.round((rng() - 0.5) * 8), 10, 98);
    const qVal = round2((rqdVar / spec.jn) * (spec.jr / spec.ja) * (spec.jw / spec.srf));
    const rmrVal = clamp(
      spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation + Math.round((rng() - 0.5) * 4),
      10,
      92
    );

    // Smooth transitional thrust/torque/penetration across mixed faces
    const baseThrust =
      zoneKey === 'QUARTZITE' ? 23600 : zoneKey === 'GNEISS' ? 21100 : zoneKey === 'DOLOMITIC_LIMESTONE' ? 16200 : zoneKey === 'PHYLLITE' ? 13400 : 9100;
    const thrustKn = Math.round(baseThrust + (rng() - 0.5) * 950);
    const baseTorque =
      zoneKey === 'SCHIST_SHEAR' ? 3580 : zoneKey === 'PHYLLITE' ? 2520 : zoneKey === 'QUARTZITE' ? 2850 : 2280;
    const torqueKnm = Math.round(baseTorque + (rng() - 0.5) * 260);
    const rpm = round1((zoneKey === 'SCHIST_SHEAR' ? 2.4 : zoneKey === 'QUARTZITE' ? 4.8 : 5.2) + (rng() - 0.5) * 0.3);
    const penMmRev = round1((zoneKey === 'SCHIST_SHEAR' ? 12.2 : zoneKey === 'QUARTZITE' ? 4.1 : 6.9) + (rng() - 0.5) * 0.6);

    cumulativeWearMm = round1(i === 42 ? 1.5 : cumulativeWearMm + (zoneKey === 'QUARTZITE' ? 0.85 : zoneKey === 'GNEISS' ? 0.45 : 0.18));

    const hazards: TbmGeologicalHazardRecord[] =
      zoneKey === 'SCHIST_SHEAR' && (i === 23 || i === 26)
        ? [
            {
              hazardId: `HZ-R${ringNo}`,
              chainageRd: startRd,
              hazardCategory: i === 23 ? 'HIGH_PRESSURE_WATER_INRUSH' : 'SHIELD_JAMMING',
              severity: 'HIGH',
              status: 'MITIGATED',
              impactOnTbm:
                i === 23
                  ? `High-pressure water ingress (${Math.round(58 + rng() * 18)} L/min) from sheared biotite schist thrust splay.`
                  : 'Elevated shield skin friction in squeezing graphitic shear gouge; rapid 2-component annulus grouting initiated.',
              actionTaken: '24m probe drilling & pre-excavation microfine cement + PU grouting',
              responsiblePerson: 'K. Negi',
              dateReported: recTime.slice(0, 10),
              isResolved: true,
              photoUrls: [],
            },
          ]
        : [];

    const id = `REC-RD_${startRd.toFixed(2)}-R${ringNo}`;
    const inflow = round1(Math.max(0.2, spec.inflowLMin * (0.85 + rng() * 0.35)));
    const primaryLithName =
      spec.rockName === 'Gneiss'
        ? 'Granitic Gneiss'
        : spec.rockName === 'Phyllite'
        ? 'Quartzitic Phyllite'
        : spec.rockName === 'Mica Schist'
        ? 'Biotite Schist / Shear Gouge'
        : spec.rockName === 'Dolomite'
        ? 'Dolomitic Limestone'
        : 'Massive Quartzite';

    records.push({
      id,
      projectId,
      locationId,
      chainageRecord: {
        recordId: id,
        locationId,
        projectId,
        timestamp: recTime,
        startChainage: startRd,
        endChainage: endRd,
        advanceLengthMeters: 1.5,
        ringNumber: ringNo,
        shift: i % 2 === 0 ? 'DAY' : 'NIGHT',
        shiftStartTime: i % 2 === 0 ? '07:00' : '19:00',
        shiftEndTime: i % 2 === 0 ? '19:00' : '07:00',
        stoppageDurationMinutes: zoneKey === 'SCHIST_SHEAR' ? 45 : 10,
        stoppageReason: zoneKey === 'SCHIST_SHEAR' ? 'Probe drilling & PU pre-grouting' : 'Normal cutter inspection',
        geologistOrOperator: 'K. Negi',
        generalObservations: nextSpec
          ? `Mixed-face contact transition from ${spec.rockName} into ${nextSpec.rockName} across Ring ${ringNo}.`
          : `${primaryLithName} advancing steadily across ${spec.zoneName}.`,
        plannedAdvanceMeters: 1.5,
        surveyedChainage: endRd,
        operatingMode: zoneKey === 'SCHIST_SHEAR' ? 'SINGLE_SHIELD_GROUTED' : 'DOUBLE_SHIELD_GRIPPER',
        reviewStatus: 'APPROVED',
      },
      geology: {
        mainLithology: primaryLithName,
        secondaryLithology: nextSpec ? nextSpec.rockName : spec.bandName,
        formationName: spec.zoneName,
        geologicalDomain: zoneKey,
        directVsIndirectObservation: 'DIRECT_FACE',
        geologistConfidence: 'HIGH',
        color: zoneKey === 'DOLOMITIC_LIMESTONE' ? 'Blue-Grey' : zoneKey === 'SCHIST_SHEAR' ? 'Dark Graphitic Grey' : 'Light Grey-Buff',
        grainSize: zoneKey === 'GNEISS' ? 'COARSE' : 'MEDIUM',
        textureFabric: zoneKey === 'SCHIST_SHEAR' ? 'Sheared Foliated Gouge' : zoneKey === 'GNEISS' ? 'Gneissic Banding' : 'Crystalline Interlocking',
        weatheringGrade:
          spec.coreWeathering === 'W1'
            ? 'W1_FRESH'
            : spec.coreWeathering === 'W2'
            ? 'W2_SLIGHTLY'
            : spec.coreWeathering === 'W3'
            ? 'W3_MODERATELY'
            : 'W4_HIGHLY',
        intactStrengthEstimatedMpa: Math.round(spec.ucsMpa * (0.94 + rng() * 0.12)),
        geologicalBoundariesDescription: nextSpec
          ? `Mixed-face lithological contact transitioning from ${spec.rockName} to ${nextSpec.rockName}.`
          : spec.descriptionTemplate,
        unitThicknessMeters: 15.0,
        degreeOfFracturing:
          zoneKey === 'SCHIST_SHEAR'
            ? 'CRUSHED'
            : zoneKey === 'PHYLLITE' || zoneKey === 'DOLOMITIC_LIMESTONE'
            ? 'MODERATELY_FRACTURED'
            : 'MASSIVE',
        blockSizeBytes: zoneKey === 'SCHIST_SHEAR' ? 8 : 65,
        rockMassIntegrity: zoneKey === 'SCHIST_SHEAR' ? 'DISINTEGRATED' : 'INTERLOCKED',
        instabilitiesNoted: spec.faceStability,
        isSqueezingLikely: zoneKey === 'SCHIST_SHEAR',
        isSwellingLikely: false,
        discontinuities: spec.sets.map((s, sIdx) => ({
          id: `${id}-d-${sIdx}`,
          setNumber: sIdx + 1,
          type: s.id === 'J-Bedding' ? 'FOLIATION' : 'JOINT',
          strikeDeg: (s.dipDir + 270) % 360,
          dipDeg: s.dip,
          dipDirectionDeg: s.dipDir,
          spacingCm: zoneKey === 'SCHIST_SHEAR' ? 8 : 55,
          apertureMm: zoneKey === 'SCHIST_SHEAR' ? 6.0 : 0.4,
          roughness: zoneKey === 'SCHIST_SHEAR' ? 'SLICKENSIDED' : 'ROUGH',
          infilling: zoneKey === 'SCHIST_SHEAR' ? 'THICK_CLAY_GOUGE' : 'CALCITE_QUARTZ',
          weathering: zoneKey === 'SCHIST_SHEAR' ? 'HIGHLY_WEATHERED' : 'UNWEATHERED',
          waterCondition: zoneKey === 'SCHIST_SHEAR' ? 'FLOWING' : 'DAMP',
          isDirectObservation: false,
          notes: s.remarks,
        })),
      },
      muck: {
        sampleId: `MK-R${ringNo}`,
        sampleChainageRd: startRd,
        timestamp: recTime,
        materialType: zoneKey === 'SCHIST_SHEAR' ? 'MIXED_PASTE' : 'ROCK_CHIPS',
        dominantLithology: spec.rockName,
        muckColor: zoneKey === 'SCHIST_SHEAR' ? 'Dark Grey' : 'Light Grey',
        gradingDescription: zoneKey === 'SCHIST_SHEAR' ? 'CLAYEY_SLURRY' : 'WELL_GRADED_CHIPS',
        finesPercentEstimated: zoneKey === 'SCHIST_SHEAR' ? Math.round(58 + rng() * 10) : Math.round(14 + rng() * 8),
        coarsePercentEstimated: zoneKey === 'SCHIST_SHEAR' ? 38 : 82,
        fragmentShapeAngularity: zoneKey === 'SCHIST_SHEAR' ? 'FLAT_ELONGATED' : 'ANGULAR',
        averageFragmentSizeMm: zoneKey === 'SCHIST_SHEAR' ? 14 : 42,
        maxFragmentSizeMm: zoneKey === 'SCHIST_SHEAR' ? 55 : 110,
        visibleFracturesInChips: zoneKey !== 'QUARTZITE',
        faultGougeObserved: zoneKey === 'SCHIST_SHEAR',
        waterContentVisual: zoneKey === 'SCHIST_SHEAR' ? 'SATURATED_SLURRY' : 'MOIST',
        samplingMethod: 'BELT_CONVEYOR',
        geologistInterpretation: nextSpec
          ? `Mixed chips (${spec.rockName} + ${nextSpec.rockName}) confirming contact crossing.`
          : `${spec.rockName} chips consistent with ${spec.zoneName}.`,
        confidence: 'HIGH',
        photoUrls: [],
      },
      telemetry: {
        timestamp: recTime,
        chainageRd: startRd,
        thrustForceKn: thrustKn,
        cutterheadTorqueKnm: torqueKnm,
        cutterheadRpm: rpm,
        penetrationPerRevMm: penMmRev,
        penetrationRateMmMin: round1(penMmRev * rpm),
        excavationDurationMin: zoneKey === 'SCHIST_SHEAR' ? 52 : 34,
        cutterWearMm: cumulativeWearMm,
        cuttersReplacedCount: i === 42 ? 6 : 0,
        machineDowntimeHours: zoneKey === 'SCHIST_SHEAR' ? 1.1 : 0.2,
        alarmsTriggered: zoneKey === 'SCHIST_SHEAR' ? ['HIGH_TORQUE_WARN', 'GROUNDWATER_INFLOW'] : [],
        gripperPressureBar: zoneKey === 'SCHIST_SHEAR' ? 0 : 195,
        shieldJackPressureBar: zoneKey === 'SCHIST_SHEAR' ? 240 : 110,
      },
      groundwater: {
        inflowRateLitersPerMin: inflow,
        waterPressureBar: zoneKey === 'SCHIST_SHEAR' ? round1(4.2 + rng() * 1.1) : 0.6,
        ingressLocation: 'FACE_CUTTERHEAD',
        turbidity: zoneKey === 'SCHIST_SHEAR' ? 'MUDDY' : 'CLEAR',
        phEstimated: 7.4,
        dewateringPumpsActive: zoneKey === 'SCHIST_SHEAR' ? 3 : 1,
        preGroutingActionTaken: zoneKey === 'SCHIST_SHEAR' ? '2-component PU + Microfine Cement Probe Grouting' : 'None required',
        waterInrushRiskLevel:
          zoneKey === 'SCHIST_SHEAR'
            ? 'HIGH_INRUSH_ALERT'
            : zoneKey === 'DOLOMITIC_LIMESTONE' || zoneKey === 'PHYLLITE'
            ? 'MANAGEABLE_SEEPAGE'
            : 'SAFE_DRY',
      },
      probeDrilling:
        i % 5 === 0
          ? {
              probeHoleId: `PRB-R${ringNo}`,
              drilledLengthMeters: 24.0,
              azimuthDeg: 45,
              inclinationDeg: 6,
              drillingMethod: 'PERCUSSIVE_MWD',
              drillingSpeedMMin: zoneKey === 'SCHIST_SHEAR' ? 1.9 : 0.85,
              drillingFeedPressureBar: 95,
              flushingWaterReturn: zoneKey === 'SCHIST_SHEAR' ? 'PARTIAL_LOSS' : 'FULL_RETURN',
              geologyLoggedAhead: `${spec.rockName} continuing ahead`,
              cavityOrVoidDetected: zoneKey === 'SCHIST_SHEAR',
              waterOrGasEncountered: zoneKey === 'SCHIST_SHEAR',
              waterInflowLMin: inflow,
              advanceRecommendation:
                zoneKey === 'SCHIST_SHEAR' ? 'PRE_EXCAVATION_GROUT_REQUIRED' : 'PROCEED_NORMAL',
            }
          : undefined,
      classification: {
        rqdPercent: rqdVar,
        jn: spec.jn,
        jr: spec.jr,
        ja: spec.ja,
        jw: spec.jw,
        srf: spec.srf,
        calculatedQ: qVal,
        qClassLabel: qVal >= 40 ? 'Class I' : qVal >= 10 ? 'Class II' : qVal >= 4 ? 'Class III' : qVal >= 1 ? 'Class IV' : 'Class V',
        rmrStrengthScore: spec.rmrUcs,
        rmrRqdScore: spec.rmrRqd,
        rmrSpacingScore: spec.rmrSpacing,
        rmrConditionScore: spec.rmrCondition,
        rmrWaterScore: spec.rmrWater,
        rmrOrientationAdjustment: spec.rmrOrientation,
        calculatedRmr: rmrVal,
        rmrClassLabel: rmrVal >= 81 ? 'Class I' : rmrVal >= 61 ? 'Class II' : rmrVal >= 41 ? 'Class III' : rmrVal >= 21 ? 'Class IV' : 'Class V',
        gsiScore: spec.gsiValue,
        qtbmIndex: round2(qVal * 1.15),
        fieldPenetrationIndexKnCutterMm: round1(thrustKn / 48 / Math.max(0.5, penMmRev)),
      },
      supportLining: {
        ringNumber: ringNo,
        liningType: 'PRECAST_SEGMENT',
        ringTypeUniversal: i % 2 === 0 ? 'UNIVERSAL_LEFT' : 'UNIVERSAL_RIGHT',
        keySegmentPositionClock: '12:00',
        annularGroutVolumeActualM3: zoneKey === 'SCHIST_SHEAR' ? 5.6 : 4.2,
        annularGroutVolumeTheoreticalM3: 4.1,
        groutRatioActualVsTheo: zoneKey === 'SCHIST_SHEAR' ? 1.37 : 1.02,
        groutInjectionPressureBar: 3.2,
        tailSealGreaseConsumptionKg: 28,
        ringRollMm: Math.round((rng() - 0.5) * 10),
        ringPitchMm: Math.round((rng() - 0.5) * 6),
        ringLeadMm: Math.round(4 + rng() * 5),
        liningDefectsObserved: 'None — full gasket compression',
      },
      instrumentation: {
        timestamp: recTime,
        chainageRd: startRd,
        surfaceSettlementMonitoringPointId: `MP-${ringNo}`,
        distanceFromTunnelCenterlineM: 0,
        surfaceSettlementMeasuredMm: zoneKey === 'SCHIST_SHEAR' ? round1(10.5 + rng() * 2.2) : round1(1.8 + rng() * 1.2),
        theoreticalPeckSettlementMm: zoneKey === 'SCHIST_SHEAR' ? 12.0 : 2.5,
        tunnelDiameterConvergenceMm: zoneKey === 'SCHIST_SHEAR' ? round1(7.8 + rng() * 1.9) : round1(1.0 + rng() * 0.6),
        settlementThresholdExceeded: false,
      },
      hazards,
      photos: [],
      createdAt: recTime,
      updatedAt: recTime,
    });
  }

  const forecasts: TbmGeologicalForecastRecord[] = [
    {
      id: 'FC-HIM-01',
      projectId,
      locationId,
      revision: 'Rev 02',
      forecastDate: nowIso.slice(0, 10),
      author: 'K. Negi',
      startChainageRd: 2130,
      endChainageRd: 2145,
      predictedLithology: 'Biotite Schist & Thrust Fault Splay',
      predictedFormations: 'Main Central Thrust Footwall Zone',
      expectedQValue: 0.08,
      expectedRmr: 18,
      predictedFaultsAndShears: '1.5m clay-gouge thrust fault @ RD 2+136m',
      predictedWaterInflowRisk: 'HIGH',
      supportingEvidence: 'PROBE-HIM-75 Core + MWD Percussion Rate',
      investigationLimitations: 'High hydrostatic pressure ahead',
      confidence: 'HIGH',
      recommendedActions: 'Switch to Single-Shield mode, drill 24m probe & pre-grout.',
      isEncounteredVerified: true,
      matchStatus: 'CONCORDANT',
    },
  ];

  const instruments: TbmInstrumentReading[] = [
    {
      id: 'INST-HIM-01',
      instrumentId: 'PZ-2136',
      instrumentType: 'PIEZOMETER',
      chainageRd: 2136,
      offsetFromCenterlineM: 0,
      baselineValue: 120,
      currentValue: 480,
      unit: 'kPa',
      alertLevel: 'WARNING',
      timestamp: nowIso,
      notes: 'Pore water spike crossing MCT Schist shear zone',
    },
    {
      id: 'INST-HIM-02',
      instrumentId: 'CONV-2138',
      instrumentType: 'CONVERGENCE_PIN',
      chainageRd: 2138,
      offsetFromCenterlineM: 3.9,
      baselineValue: 0,
      currentValue: 8.5,
      unit: 'mm',
      alertLevel: 'NORMAL',
      timestamp: nowIso,
      notes: 'Precast ring stabilized after two-component grout injection',
    },
  ];

  saveTbmProjects([project]);
  saveTbmLocations([location]);
  saveTbmExcavationRecords(records);
  saveTbmForecasts(forecasts);
  saveTbmInstrumentReadings(instruments);
  setActiveTbmProjectId(projectId);
  setActiveTbmLocationId(locationId);
  setActiveTbmRecordId(records[0].id);

  try {
    localStorage.setItem(TBM_STORAGE_INITIALIZED_KEY, 'true');
    localStorage.setItem(flagKey, 'true');
  } catch {}

  return { projects: [project], locations: [location], records };
}

// ============================================================================
// 6. UNDERGROUND MINING & EXPLORATION SAMPLE (70m ORE DRIVE + 75m DDH)
// ============================================================================

export function buildHimalayanMiningExplorationDdh(projectId: string): MiningDrillHoleRecord {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const meterSplits: ExplorationMeterSplit[] = [];
  const runs: MiningCoreRun[] = [];
  const assayIntervals: MiningAssayInterval[] = [];

  for (let m = 0; m < 75; m++) {
    const zoneKey: HimalayanZoneKey =
      m < 18
        ? 'GNEISS'
        : m < 34
        ? 'PHYLLITE'
        : m < 50
        ? 'SCHIST_SHEAR'
        : m < 62
        ? 'DOLOMITIC_LIMESTONE'
        : 'QUARTZITE';
    const spec = HIMALAYAN_FORMATIONS[zoneKey];
    const inMainOre = m >= 35 && m <= 47;
    const inShearPeak = m >= 39 && m <= 44;

    const au = inShearPeak
      ? round2(5.2 + ((m * 1.37) % 6.8))
      : inMainOre
      ? round2(1.95 + ((m * 0.71) % 2.1))
      : zoneKey === 'DOLOMITIC_LIMESTONE' && m % 3 === 0
      ? 1.15
      : round2(0.08 + ((m * 0.13) % 0.35));
    const rptAu = inShearPeak ? round2(au * 1.03) : null;
    const asPpm = inMainOre ? Math.round(650 + (m % 5) * 420) : Math.round(25 + (m % 4) * 18);

    const sulphidePct = inShearPeak ? 18 : inMainOre ? 8 : zoneKey === 'PHYLLITE' ? 2 : 0.5;
    const codeMap: Record<HimalayanZoneKey, string> = {
      GNEISS: 'Gn',
      PHYLLITE: 'Ph',
      SCHIST_SHEAR: 'Sz(Q)',
      DOLOMITIC_LIMESTONE: 'Dl',
      QUARTZITE: 'Qtz',
    };

    meterSplits.push({
      id: `him-ms-${m + 1}`,
      fromDepthM: m,
      toDepthM: m + 1,
      coreRecoveryPercent: zoneKey === 'SCHIST_SHEAR' ? 88 : 100,
      rqdPercent: spec.rqd + ((m % 3) - 1) * 4,
      sampleNo: `HM-${101 + m}`,
      assayAuPpm: au,
      assayRptAuPpm: rptAu,
      assayAsPpm: asPpm,
      assayValues: { Au: au, RptAu: rptAu, As: asPpm },
      lithStrucSymbols:
        zoneKey === 'SCHIST_SHEAR'
          ? m % 2 === 0
            ? ['FAULT_SHEAR', 'BROKEN_CORE']
            : ['FOLIATION', 'BRECCIA']
          : zoneKey === 'PHYLLITE'
          ? ['FOLIATION', 'CLEAVAGE']
          : ['BEDDING'],
      lithDipDeg: spec.sets[0]?.dip || 55,
      faultTag: m === 41 ? 'F' : '',
      minAltText: inMainOre ? 'SILICA-PYRITE' : zoneKey === 'PHYLLITE' ? 'SERICITE' : 'FRESH',
      minAltColorHex: inShearPeak ? '#fde047' : inMainOre ? '#fef08a' : '#d9f99d',
      minAltSymbols: inShearPeak
        ? ['MASSIVE', 'NARROW_VEIN', 'VISIBLE_GOLD']
        : inMainOre
        ? ['DISSEMINATED', 'PERVASIVE_ALTERATION']
        : [],
      totalSulphidePercent: sulphidePct,
      summaryCode: codeMap[zoneKey],
      isSummaryFaultBand: m === 41 || m === 42,
    });

    if (m % 3 === 0) {
      const toM = Math.min(75, m + 3);
      const len = toM - m;
      const runNo = Math.floor(m / 3) + 1;
      const recLen = round2(len * (zoneKey === 'SCHIST_SHEAR' ? 0.88 : 0.99));
      const rqdLen = round2((recLen * spec.rqd) / 100);
      runs.push({
        id: `HIM-DDH-R${runNo}`,
        runNumber: runNo,
        fromDepthM: m,
        toDepthM: toM,
        drilledLengthM: len,
        recoveredLengthM: recLen,
        coreRecoveryPercent: round1((recLen / len) * 100),
        solidCoreLengthRqdM: rqdLen,
        rqdPercent: spec.rqd,
        fracturesPerMeter: zoneKey === 'SCHIST_SHEAR' ? 12 : 3,
        pointLoadIs50Mpa: round1(spec.ucsMpa / 22),
        lithology: spec.rockName,
        lithologyColor: spec.color,
        rockStrength: `${spec.coreStrength} (${spec.ucsMpa} MPa)`,
        alteration: inMainOre ? 'Strong Silicification + Pyrite-Arsenopyrite' : 'Weak Chlorite',
        alterationIntensity: inMainOre ? 4 : 1,
        mineralization: inMainOre ? 'Quartz-Pyrite-Chalcopyrite Shear Lode (8–18% Sulfides)' : 'Trace Pyrite (<1%)',
        sulfidePercent: sulphidePct,
        oreZoneCategory: inShearPeak ? 'HIGH_GRADE' : inMainOre ? 'MEDIUM_GRADE' : 'WASTE',
        veinDensityPerM: inMainOre ? 6 : 1,
        structureType: zoneKey === 'SCHIST_SHEAR' ? 'SHEAR' : 'FOLIATION',
        structureDipToCoreAxisDeg: 45,
        betaAngleDeg: 140,
        weatheringGrade: zoneKey === 'SCHIST_SHEAR' ? 'HIGH' : 'FRESH',
        boxNumber: Math.ceil(runNo / 2),
        sampleId: `HM-${101 + m}`,
        assayGradeAu: au,
        specificGravity: inMainOre ? 3.15 : 2.74,
        geologistNotes: spec.zoneName,
      });
    }

    if (inMainOre) {
      assayIntervals.push({
        sampleId: `HM-${101 + m}`,
        fromDepthM: m,
        toDepthM: m + 1,
        intervalLengthM: 1.0,
        primaryAssayGrade: au,
        primaryGradeUnit: 'g/t Au',
        secondaryAssayGrade: inShearPeak ? 1.45 : 0.55,
        secondaryGradeUnit: '% Cu',
        specificGravityEstimated: 3.15,
        qaqcCategory: 'NORMAL_SAMPLE',
        qaqcPass: true,
        assayLaboratory: 'Himalayan Assay Services',
      });
    }
  }

  const geologyNoteBlocks: ExplorationGeologyNoteBlock[] = [
    {
      id: 'gn-1',
      fromDepthM: 0,
      toDepthM: 18,
      noteText: 'Coarse banded Granitic Gneiss; trace pyrite on tight healed fractures. Unmineralized hangingwall.',
      structuralReading: 'S1 64° -> 058°',
      structuralDepthM: 9,
      showBottomDivider: true,
    },
    {
      id: 'gn-2',
      fromDepthM: 18,
      toDepthM: 34,
      noteText: 'Foliated Quartzitic Phyllite with increasing sericite-chlorite alteration toward Main Shear Lode.',
      structuralReading: 'S1 42° -> 195°',
      structuralDepthM: 26,
      showBottomDivider: true,
    },
    {
      id: 'gn-3',
      fromDepthM: 34,
      toDepthM: 50,
      noteText: 'MAIN AURIFEROUS SHEAR LODE: Crushed Biotite Schist + smoky brecciated Quartz Veins hosting coarse Pyrite-Pyrrhotite-Arsenopyrite + trace Chalcopyrite & VG specks.',
      assemblageFormula: 'Py 60 Po 25 Asp 10 Cpy 5 Trace VG',
      assemblageDepthM: 42,
      structuralReading: 'Shear S-C 35° -> 175°',
      structuralDepthM: 40,
      showExtentArrow: true,
      showBottomDivider: true,
    },
    {
      id: 'gn-4',
      fromDepthM: 50,
      toDepthM: 62,
      noteText: 'Fractured Dolomitic Limestone with calcite-pyrite skarn stringers near upper contact.',
      showBottomDivider: true,
    },
    {
      id: 'gn-5',
      fromDepthM: 62,
      toDepthM: 75,
      noteText: 'Fresh Massive Quartzite footwall; barren, extremely strong and competent rock mass.',
    },
  ];

  return {
    id: 'DH-HIM-075',
    projectId,
    holeId: 'DDH-HIM-075',
    holeType: 'DIAMOND_CORE_DDH',
    collarEasting: 4185.0,
    collarNorthing: 8425.0,
    collarElevationMrl: 620.0,
    collarDipDeg: -58,
    collarAzimuthDeg: 135,
    totalDrilledDepthM: 75.0,
    coreDiameter: 'HQ3',
    drillingMethod: 'Wireline Triple-Tube Diamond Core (HQ3)',
    drillingContractor: 'Alpine Diamond Coring Ltd.',
    explorationConsultant: 'Eswa Resource Geology',
    miningCompany: 'Himalayan Polymetallic Mines Ltd.',
    drillingRigModel: 'Sandvik DE740 Underground',
    startDate: today,
    completionDate: today,
    loggedBy: 'M. Rawat (Senior Mine Geologist)',
    purpose: 'EXPLORATION',
    targetOreZone: 'Himalayan Main Shear Quartz Lode',
    cutOffGrade: 1.5,
    primaryGradeUnit: 'g/t Au',
    organizationName: 'HIMALAYAN EXPLORATION DIVISION',
    projectName: 'HIMALAYAN GOLD-COPPER BELT',
    prospectName: 'LEVEL 620 SHEAR LODE',
    sheetLogDate: today,
    samplePrefix: 'HM',
    orientedCoreFromM: 12,
    mineralProfile: 'GOLD_OROGENIC',
    assayHeaderUnit: 'P.P.M.',
    assayColumns: DEFAULT_ASSAY_COLUMNS,
    legendItems: DEFAULT_RGC_LEGEND_ITEMS,
    meterSplits,
    geologyNoteBlocks,
    runs,
    assayIntervals,
    coreBoxPhotos: [],
    overallRecoveryPercent: 96.4,
    overallRqdPercent: 64.2,
    significantInterceptsSummary: '13.0m @ 5.45 g/t Au & 1.1% Cu from 35.0m to 48.0m (Shear Lode)',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function seedHimalayanMiningSample(force = false): {
  projects: MiningProjectItem[];
  locations: MiningLocationItem[];
  stopes: MiningStopeItem[];
  drillHoles: MiningDrillHoleRecord[];
} {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}MINING`;
  if (!force) {
    const existing = loadMiningProjects();
    const isInit = localStorage.getItem(MINING_STORAGE_INITIALIZED_KEY) === 'true';
    const alreadyV2 = localStorage.getItem(flagKey) === 'true';
    const onlyBuiltIn = existing.length > 0 && existing.every((p) => p.id === 'PRJ-MIN-HIM-70');
    if (alreadyV2 || (existing.length > 0 && !onlyBuiltIn) || (isInit && !onlyBuiltIn)) {
      return {
        projects: existing,
        locations: [],
        stopes: [],
        drillHoles: loadMiningDrillHoles(),
      };
    }
  }

  const nowIso = new Date().toISOString();
  const projectId = 'PRJ-MIN-HIM-70';
  const locationId = 'LOC-MIN-HIM-L620';

  const project: MiningProjectItem = {
    id: projectId,
    projectName: 'Himalayan L620 Auriferous Ore Drive (70m) & DDH-075',
    mineName: 'Himalayan Gold-Copper Skarn Mine',
    miningCompany: 'Himalayan Polymetallic Mines Ltd.',
    mineSiteLocation: 'Main Central Thrust Metallogenic Zone',
    primaryCommodity: 'Gold (Au)',
    secondaryCommodity: 'Copper (Cu)',
    gradeUnits: 'g/t',
    mineCoordinateSystem: 'Mine Grid Local RL (Datum 1000m)',
    mineDatumLevelMrl: 1000,
    responsibleGeologist: 'M. Rawat (Senior Mine Geologist)',
    activeMiningMethod: 'SUBLEVEL_OPEN_STOPING',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const location: MiningLocationItem = {
    id: locationId,
    projectId,
    locationName: 'HIM-L620-DRV (70.0 m Drive)',
    mineLevel: 'Level 620 mRL',
    levelElevationMrl: 620,
    excavationType: 'ORE_DRIVE',
    miningMethod: 'SUBLEVEL_OPEN_STOPING',
    oreBodyName: 'Himalayan Main Shear Quartz Lode',
    targetCutoffGrade: 2.0,
    stopeShape: 'd_arch',
    stopeWidthM: 5.2,
    stopeHeightM: 4.6,
    wallHeightM: 3.1,
    crownRadiusM: 2.6,
    headingDriveAzimuthDeg: 48,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const rng = createPrng(5150);
  const stopes: MiningStopeItem[] = [];
  for (let c = 0; c < 20; c++) {
    const cutNo = c + 1;
    const chFrom = round1(c * 3.5);
    const chTo = round1((c + 1) * 3.5);
    const zoneKey: HimalayanZoneKey =
      c < 4
        ? 'GNEISS'
        : c < 8
        ? 'PHYLLITE'
        : c < 13
        ? 'SCHIST_SHEAR'
        : c < 17
        ? 'DOLOMITIC_LIMESTONE'
        : 'QUARTZITE';
    const spec = HIMALAYAN_FORMATIONS[zoneKey];
    const inOre = zoneKey === 'SCHIST_SHEAR' || zoneKey === 'DOLOMITIC_LIMESTONE';

    // Lode pinches & swells realistically across cuts 9..17
    const veinThick = zoneKey === 'SCHIST_SHEAR' ? round2(1.25 + (c - 8) * 0.14) : zoneKey === 'DOLOMITIC_LIMESTONE' ? round2(0.95 - (c - 13) * 0.12) : 0.2;
    const hwGrade = zoneKey === 'SCHIST_SHEAR' ? round2(0.85 + rng() * 0.5) : round2(0.18 + rng() * 0.25);
    const lodeGrade = zoneKey === 'SCHIST_SHEAR' ? round2(5.1 + (c % 3) * 1.15 + rng() * 0.6) : zoneKey === 'DOLOMITIC_LIMESTONE' ? round2(2.35 + rng() * 0.55) : round2(0.45 + rng() * 0.25);
    const fwGrade = zoneKey === 'DOLOMITIC_LIMESTONE' ? round2(0.75 + rng() * 0.35) : round2(0.12 + rng() * 0.18);

    // Vein shifts gradually across face from left footwall toward right hangingwall
    const veinShiftX = round2((c / 19) * 1.4 - 0.5);
    const rmr = spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation;
    const mrmrVal = round1(rmr * 0.82);
    const qPrime = round2((spec.rqd / spec.jn) * (spec.jr / spec.ja));
    const nPrime = round2(qPrime * 0.85 * 0.7 * 4.5);

    const faceFeatures: MiningGeologicalFeature[] = [
      {
        id: `mf-contact-${cutNo}`,
        surfaceType: 'DEVELOPMENT_FACE',
        featureType: inOre ? 'VEIN' : 'FOLIATION',
        geometryType: 'POLYLINE',
        points: [
          { x: round2(clamp(0.9 + veinShiftX, 0.3, 4.7)), y: 0.6 },
          { x: round2(clamp(2.4 + veinShiftX, 0.5, 4.8)), y: 2.2 },
          { x: round2(clamp(3.8 + veinShiftX, 0.8, 4.9)), y: 3.9 },
        ],
        name: inOre ? 'Auriferous Quartz-Pyrite Lode' : `${spec.rockName} Foliation S1`,
        colorHex: inOre ? '#eab308' : '#6366f1',
        strokeWidth: inOre ? 6 : 2.5,
        dipDeg: spec.sets[0]?.dip || 55,
        dipDirectionDeg: spec.sets[0]?.dipDir || 145,
        trueThicknessM: veinThick,
        visible: true,
      },
      {
        id: `mf-lw-${cutNo}`,
        surfaceType: 'LEFT_WALL',
        featureType: spec.hasShearZone ? 'SHEAR' : 'JOINT',
        geometryType: 'POLYLINE',
        points: [
          { x: 0.2, y: round2(1.1 + (c % 3) * 0.25) },
          { x: 1.8, y: round2(1.8 + (c % 2) * 0.2) },
          { x: 3.3, y: round2(2.5 + (c % 3) * 0.15) },
        ],
        name: spec.hasShearZone ? 'MCT Shear Plane' : 'Joint Set J1',
        colorHex: spec.hasShearZone ? '#dc2626' : '#2563eb',
        strokeWidth: spec.hasShearZone ? 5 : 2,
        visible: true,
      },
    ];

    // Multi-interval full-face channel sampling: Footwall -> Main Lode -> Hangingwall
    const channelSamples: FaceChannelSampleRecord[] = [
      {
        id: `chs-${cutNo}-fw`,
        sampleNumber: `CS-${cutNo}A (FW)`,
        fromMeter: 0.0,
        toMeter: 1.7,
        sampleLengthMeters: 1.7,
        lithologyOrVein: `${spec.rockName} Footwall`,
        gradeValue: fwGrade.toFixed(2),
        sampledBy: 'M. Rawat',
        date: nowIso.slice(0, 10),
        specificGravity: 2.74,
        zoneCategory: 'WASTE',
        assayGrade: fwGrade,
        metalAccumulation: round2(fwGrade * 1.7),
      },
      {
        id: `chs-${cutNo}-lode`,
        sampleNumber: `CS-${cutNo}B (LODE)`,
        fromMeter: 1.7,
        toMeter: round2(1.7 + Math.max(0.8, veinThick)),
        sampleLengthMeters: round2(Math.max(0.8, veinThick)),
        lithologyOrVein: inOre ? 'Auriferous Quartz-Pyrite Lode' : `${spec.rockName} Foliation Band`,
        gradeValue: lodeGrade.toFixed(2),
        sampledBy: 'M. Rawat',
        date: nowIso.slice(0, 10),
        specificGravity: inOre ? 3.15 : 2.74,
        zoneCategory: zoneKey === 'SCHIST_SHEAR' ? 'ORE' : zoneKey === 'DOLOMITIC_LIMESTONE' ? 'LOW_GRADE' : 'WASTE',
        assayGrade: lodeGrade,
        metalAccumulation: round2(lodeGrade * Math.max(0.8, veinThick)),
      },
      {
        id: `chs-${cutNo}-hw`,
        sampleNumber: `CS-${cutNo}C (HW)`,
        fromMeter: round2(1.7 + Math.max(0.8, veinThick)),
        toMeter: 5.0,
        sampleLengthMeters: round2(5.0 - (1.7 + Math.max(0.8, veinThick))),
        lithologyOrVein: `${spec.rockName} Hangingwall`,
        gradeValue: hwGrade.toFixed(2),
        sampledBy: 'M. Rawat',
        date: nowIso.slice(0, 10),
        specificGravity: 2.76,
        zoneCategory: 'WASTE',
        assayGrade: hwGrade,
        metalAccumulation: round2(hwGrade * (5.0 - (1.7 + Math.max(0.8, veinThick)))),
      },
    ];

    const totalAccum = channelSamples.reduce((s, ch) => s + (ch.metalAccumulation || 0), 0);
    const dilutedGrade = round2(totalAccum / 5.0);

    const stopeId = `STP-HIM-L620-C${String(cutNo).padStart(2, '0')}`;
    stopes.push({
      id: stopeId,
      projectId,
      locationId,
      stopeOrDriftId: 'HIM-L620-DRV',
      mineLevel: 'Level 620 mRL',
      levelElevationMrl: 620,
      excavationType: 'ORE_DRIVE',
      miningMethod: 'SUBLEVEL_OPEN_STOPING',
      oreBodyName: 'Himalayan Main Shear Quartz Lode',
      targetCutoffGrade: 2.0,
      faceName: `Cut #${cutNo} (${chFrom}–${chTo} m) · ${spec.rockName}`,
      chainageFromM: chFrom,
      chainageToM: chTo,
      currentHeadingRdChainage: `CH ${chFrom.toFixed(1)}–${chTo.toFixed(1)} m`,
      blastPullMeters: 3.5,
      stopeWidthM: 5.2,
      stopeHeightM: 4.6,
      stopeShape: 'd_arch',
      wallHeightM: 3.1,
      crownRadiusM: 2.6,
      headingDriveAzimuthDeg: 48,
      hangingwallDipDeg: 68,
      footwallDipDeg: 62,
      oreSpecificGravity: 3.15,
      wasteSpecificGravity: 2.74,
      veins: inOre
        ? [
            {
              id: `vn-${cutNo}`,
              name: zoneKey === 'SCHIST_SHEAR' ? 'Main Shear Quartz-Pyrite Lode' : 'Carbonate Stockwork Veinlet',
              oreZone: zoneKey === 'SCHIST_SHEAR' ? 'HIGH_GRADE_ORE' : 'MEDIUM_GRADE_ORE',
              strikeDeg: 85,
              dipDeg: 68,
              dipDirectionDeg: 175,
              trueThicknessMeters: veinThick,
              apparentThicknessMeters: round2(veinThick * 1.18),
              estimatedGrade: `${lodeGrade} g/t Au`,
              mineralogyNotes: 'Quartz-pyrite-chalcopyrite with arsenopyrite halo',
              veinStyle: 'Sheeted',
              alterationType: 'Silicified',
              alterationIntensity: 4,
              sulfidePercent: zoneKey === 'SCHIST_SHEAR' ? 12 : 4,
              sulfideMinerals: ['Pyrite', 'Chalcopyrite', 'Arsenopyrite'],
            },
          ]
        : [],
      channelSamples,
      features: faceFeatures,
      surfaces: {
        DEVELOPMENT_FACE: { surfaceType: 'DEVELOPMENT_FACE', features: faceFeatures.filter((f) => f.surfaceType === 'DEVELOPMENT_FACE') },
        LEFT_WALL: { surfaceType: 'LEFT_WALL', features: faceFeatures.filter((f) => f.surfaceType === 'LEFT_WALL') },
      },
      mrmr: {
        baseRmr: rmr,
        weatheringFactor: zoneKey === 'SCHIST_SHEAR' ? 0.78 : 0.95,
        jointOrientationFactor: 0.9,
        miningInducedStressFactor: 0.95,
        blastingDamageFactor: 0.94,
        totalMrmr: mrmrVal,
        rockClass:
          mrmrVal >= 80 ? 'CLASS_1' : mrmrVal >= 60 ? 'CLASS_2' : mrmrVal >= 40 ? 'CLASS_3' : mrmrVal >= 20 ? 'CLASS_4' : 'CLASS_5',
        rockClassDescription: spec.zoneName,
      },
      mathews: {
        rqd: spec.rqd,
        jn: spec.jn,
        jr: spec.jr,
        ja: spec.ja,
        modifiedQPrime: qPrime,
        sigmaC_MPa: spec.ucsMpa,
        inducedStress_sigma1_MPa: 18,
        stressFactorA: 0.85,
        jointOrientationAngleThetaDeg: 45,
        jointOrientationFactorB: 0.7,
        stopeDipAngleDeg: 68,
        gravityFactorC: 5.7,
        modifiedStabilityNumberNPrime: nPrime,
        stopeSurfaceAreaSqM: 280,
        stopeSurfacePerimeterMeters: 74,
        hydraulicRadiusMeters: 3.78,
        stabilityZone: zoneKey === 'SCHIST_SHEAR' ? 'CAVED_POTENTIALLY_UNSTABLE' : 'STABLE',
      },
      muckDestinationVerdict:
        zoneKey === 'SCHIST_SHEAR' ? 'MILL' : zoneKey === 'DOLOMITIC_LIMESTONE' ? 'LOW_GRADE_STOCKPILE' : 'WASTE_DUMP',
      dilutedGradeCalculated: dilutedGrade,
      dilutionPercentCalculated: zoneKey === 'SCHIST_SHEAR' ? 14 : 6,
      responsibleGeologist: 'M. Rawat',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const drillHole = buildHimalayanMiningExplorationDdh(projectId);

  saveMiningProjects([project]);
  saveMiningLocations([location]);
  saveMiningStopes(stopes);
  saveMiningDrillHoles([drillHole]);
  setActiveMiningProjectId(projectId);
  setActiveMiningLocationId(locationId);
  setActiveMiningStopeId(stopes[8]?.id || stopes[0].id);
  setActiveMiningDrillHoleId(drillHole.id);

  try {
    localStorage.setItem(MINING_STORAGE_INITIALIZED_KEY, 'true');
    localStorage.setItem(flagKey, 'true');
  } catch {}

  return {
    projects: [project],
    locations: [location],
    stopes,
    drillHoles: [drillHole],
  };
}

// Re-export helpers cleaned for downstream utilities if needed
export {
  createDefaultAlterationRecords,
  createDefaultMineralizationRecords,
};
export type { FieldChannelSampleInterval, FieldChannelSampleLine };

// ============================================================================
// 7. OUTCROP GRAPH MAPPING DATASET (80m x 60m HIMALAYAN THRUST OUTCROP)
// ============================================================================

export function createHimalayanOutcropSampleDataset(): OutcropGraphMapDataset {
  const scaleConfig = {
    metersPerCentimeter: 5,
    gridMajorIntervalCm: 1,
    gridMinorSubdivisions: 5,
    totalGridColumns: 16,
    totalGridRows: 12,
    startCoordX: 10,
    startCoordY: 20,
    coordStep: 1,
  };

  const boundaryPts: OutcropBoundaryPoint[] = [
    { x: 0.8, y: 1.2 },
    { x: 15.2, y: 1.0 },
    { x: 15.4, y: 10.8 },
    { x: 0.9, y: 11.0 },
  ];

  const nowIso = new Date().toISOString();
  return {
    id: 'outcrop-himalayan-80m',
    title: 'Himalayan Metamorphic Thrust Outcrop (80 m × 60 m)',
    scaleConfig,
    boundary: {
      id: 'bnd-him-outcrop-80m',
      points: boundaryPts,
      isClosed: true,
      color: '#1e1b4b',
      strokeWidth: 2.5,
      calculatedAreaM2: calculateRealWorldPolygonArea(boundaryPts, scaleConfig.metersPerCentimeter),
      calculatedPerimeterM: calculateRealWorldPerimeter(boundaryPts, scaleConfig.metersPerCentimeter),
    },
    lithologies: [
      {
        id: 'him-lith-1',
        name: 'Massive Quartzite',
        code: 'QTZ',
        color: '#FEF9C3',
        borderColor: '#CA8A04',
        polygon: [
          { x: 0.8, y: 1.2 },
          { x: 4.2, y: 1.1 },
          { x: 4.5, y: 11.0 },
          { x: 0.9, y: 11.0 },
        ],
        description: 'Upper hangingwall massive white crystalline quartzite (RMR 88)',
      },
      {
        id: 'him-lith-2',
        name: 'Dolomitic Limestone',
        code: 'DOL',
        color: '#DBEAFE',
        borderColor: '#0284C7',
        polygon: [
          { x: 4.2, y: 1.1 },
          { x: 7.4, y: 1.1 },
          { x: 7.2, y: 10.9 },
          { x: 4.5, y: 11.0 },
        ],
        description: 'Fractured bedded blue-grey carbonate with calcite veining',
      },
      {
        id: 'him-lith-3',
        name: 'Biotite Schist Shear Zone',
        code: 'SCH-SZ',
        color: '#FCA5A5',
        borderColor: '#DC2626',
        pattern: 'diagonal_stripes',
        polygon: [
          { x: 7.4, y: 1.1 },
          { x: 9.6, y: 1.1 },
          { x: 9.3, y: 10.9 },
          { x: 7.2, y: 10.9 },
        ],
        description: 'Main Central Thrust splay: sheared biotite schist & clay gouge',
      },
      {
        id: 'him-lith-4',
        name: 'Quartzitic Phyllite',
        code: 'PHY',
        color: '#DCFCE7',
        borderColor: '#15803D',
        polygon: [
          { x: 9.6, y: 1.1 },
          { x: 12.6, y: 1.0 },
          { x: 12.8, y: 10.8 },
          { x: 9.3, y: 10.9 },
        ],
        description: 'Sericite-rich folded phyllite with steep foliation S1',
      },
      {
        id: 'him-lith-5',
        name: 'Granitic Gneiss Basement',
        code: 'GNS',
        color: '#EDE9FE',
        borderColor: '#7C3AED',
        polygon: [
          { x: 12.6, y: 1.0 },
          { x: 15.2, y: 1.0 },
          { x: 15.4, y: 10.8 },
          { x: 12.8, y: 10.8 },
        ],
        description: 'Competent banded granitic augen gneiss (RMR 82, Q=66)',
      },
    ],
    structures: [
      {
        id: 'him-st-1',
        type: 'thrust_fault',
        x: 8.5,
        y: 6.0,
        strikeDeg: 175,
        dipDeg: 35,
        label: 'MCT Thrust Splay 175/35',
        hangingWallSide: 'left',
        linePoints: [
          { x: 7.5, y: 1.1 },
          { x: 7.4, y: 6.0 },
          { x: 7.2, y: 10.9 },
        ],
      },
      {
        id: 'him-st-2',
        type: 'gneissic_banding',
        x: 13.8,
        y: 4.5,
        strikeDeg: 328,
        dipDeg: 64,
        label: '328 / 64',
      },
      {
        id: 'him-st-3',
        type: 'foliation',
        x: 11.1,
        y: 6.8,
        strikeDeg: 105,
        dipDeg: 42,
        label: '105 / 42',
      },
      {
        id: 'him-st-4',
        type: 'bedding',
        x: 5.8,
        y: 5.2,
        strikeDeg: 72,
        dipDeg: 38,
        label: '072 / 38',
      },
      {
        id: 'him-st-5',
        type: 'joint',
        x: 2.5,
        y: 7.4,
        strikeDeg: 22,
        dipDeg: 78,
        label: '022 / 78',
      },
    ],
    titleBlock: {
      projectName: 'Himalayan Hydroelectric HRT — Surface Geological Mapping',
      location: 'Adit 3 Portal Cut & Thrust Outcrop (0–80 m)',
      mappingName: 'Himalayan 80m × 60m Outcrop Map',
      date: nowIso.slice(0, 10),
      scaleText: '1 cm = 5 m (1:500)',
      companyName: 'Himalayan Hydropower Development Corp.',
      geologistName: 'Dr. R. Thakur',
      verifiedBy: 'A. Verma',
      sheetNumber: 'OUTCROP-HIM-01',
      coordinateSystem: 'UTM Zone 44N Local Metric Grid',
      notes: 'Mapped across 5 metamorphic & carbonate belts (Quartzite to Granitic Gneiss).',
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function seedHimalayanOutcropIfEmpty(force = false): void {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}OUTCROP`;
  if (!force) {
    try {
      const existingRaw = localStorage.getItem('eswa_active_outcrop_graph_dataset_v1');
      if (localStorage.getItem(flagKey) === 'true' && existingRaw) return;
      if (existingRaw && !existingRaw.includes('outcrop-himalayan-80m')) return;
    } catch {}
  }
  const dataset = createHimalayanOutcropSampleDataset();
  saveActiveOutcropDataset(dataset);
  try {
    localStorage.setItem(flagKey, 'true');
  } catch {}
}

// ============================================================================
// 8. STANDALONE VERTICAL SHAFT WORKSPACE RECORDS (0.0m – 64.0m SUITE)
// ============================================================================

export function createHimalayanShaftSuiteRecords(): ShaftMappingRecord[] {
  const today = new Date().toISOString().split('T')[0];
  const bands: {
    id: string;
    top: number;
    bot: number;
    zone: HimalayanZoneKey;
    classLabel: ShaftMappingRecord['supportSystem']['supportClass'];
    rib: ShaftMappingRecord['supportSystem']['ringBeamProfile'];
    shotMm: number;
    bolts: number;
    forepole: boolean;
  }[] = [
    { id: 'shf-him-lift-1', top: 0.0, bot: 14.4, zone: 'GNEISS', classLabel: 'Shaft-I (Stable)', rib: 'None', shotMm: 50, bolts: 8, forepole: false },
    { id: 'shf-him-lift-2', top: 14.4, bot: 27.2, zone: 'PHYLLITE', classLabel: 'Shaft-II (Medium)', rib: '3-Bar Lattice Girder', shotMm: 125, bolts: 12, forepole: false },
    { id: 'shf-him-lift-3', top: 27.2, bot: 35.2, zone: 'SCHIST_SHEAR', classLabel: 'Shaft-IV (Severe Shear/Fault)', rib: 'HEB 160 Steel Rib', shotMm: 225, bolts: 20, forepole: true },
    { id: 'shf-him-lift-4', top: 35.2, bot: 48.8, zone: 'DOLOMITIC_LIMESTONE', classLabel: 'Shaft-II (Medium)', rib: '3-Bar Lattice Girder', shotMm: 125, bolts: 12, forepole: false },
    { id: 'shf-him-lift-5', top: 48.8, bot: 64.0, zone: 'QUARTZITE', classLabel: 'Shaft-I (Stable)', rib: 'None', shotMm: 0, bolts: 4, forepole: false },
  ];

  return bands.map((b, idx) => {
    const spec = HIMALAYAN_FORMATIONS[b.zone];
    const qVal = round2((spec.rqd / spec.jn) * (spec.jr / spec.ja) * (spec.jw / spec.srf));
    const rmrVal = spec.rmrUcs + spec.rmrRqd + spec.rmrSpacing + spec.rmrCondition + spec.rmrWater + spec.rmrOrientation;
    return {
      id: b.id,
      shaftId: `SH-HIM-64 (Band ${idx + 1}: ${b.top.toFixed(1)}–${b.bot.toFixed(1)} m)`,
      projectName: 'Himalayan Surge & Vent Shaft — 64m Sinking Suite',
      collarElevation: 1280.0,
      shaftDiameter: 9.0,
      benchTopDepth: b.top,
      benchBottomDepth: b.bot,
      advanceLength: round1(b.bot - b.top),
      excavationDate: today,
      shift: 'Day',
      geologist: 'Dr. R. Thakur',
      tunnelEngineer: 'S. Negi',
      perimeterSectors: [
        {
          sector: 'North-East (0°-90°)',
          azimuthRange: '000° - 090°',
          primaryLithology: spec.rockName,
          weatheringGrade: `${spec.coreWeathering}`,
          jointSpacingCm: spec.hasShearZone ? 8 : 45,
          waterInflowLpm: Math.round(spec.inflowLMin * 0.25),
          overbreakCm: spec.hasShearZone ? 35 : 8,
          shearZones: spec.sets[0]?.remarks || 'Tight crystalline fabric',
        },
        {
          sector: 'East-South (90°-180°)',
          azimuthRange: '090° - 180°',
          primaryLithology: spec.rockName,
          weatheringGrade: `${spec.coreWeathering}`,
          jointSpacingCm: spec.hasShearZone ? 10 : 50,
          waterInflowLpm: Math.round(spec.inflowLMin * 0.35),
          overbreakCm: spec.hasShearZone ? 40 : 6,
          shearZones: spec.sets[1]?.remarks || 'Sub-vertical tight jointing',
        },
        {
          sector: 'South-West (180°-270°)',
          azimuthRange: '180° - 270°',
          primaryLithology: spec.bandName || spec.rockName,
          weatheringGrade: `${spec.coreWeathering}`,
          jointSpacingCm: spec.hasShearZone ? 12 : 40,
          waterInflowLpm: Math.round(spec.inflowLMin * 0.25),
          overbreakCm: spec.hasShearZone ? 28 : 10,
          shearZones: spec.hasShearZone ? 'Biotite schist shear gouge splay' : 'Minor secondary quartz stringers',
        },
        {
          sector: 'West-North (270°-360°)',
          azimuthRange: '270° - 360°',
          primaryLithology: spec.rockName,
          weatheringGrade: `${spec.coreWeathering}`,
          jointSpacingCm: spec.hasShearZone ? 15 : 55,
          waterInflowLpm: Math.round(spec.inflowLMin * 0.15),
          overbreakCm: spec.hasShearZone ? 22 : 5,
          shearZones: 'Clean shaft wall perimeter',
        },
      ],
      floorMapping: {
        rockType: `${spec.zoneName} (${spec.rockName})`,
        rqdPercent: spec.rqd,
        gsiEstimate: spec.gsiValue,
        jointSets: spec.sets.map((s) => ({
          id: s.id,
          dipDirectionDeg: s.dipDir,
          dipDeg: s.dip,
          spacingMeters: spec.hasShearZone ? 0.12 : 0.65,
          roughness: s.roughness,
          apertureMm: spec.hasShearZone ? 6.0 : 0.4,
          infilling: s.infilling,
        })),
        waterPooling: spec.hasShearZone ? 'Heavy Ingress (>50 L/min)' : spec.inflowLMin > 5 ? 'Seeping (<10 L/min)' : 'Damp',
        heaveObserved: spec.hasShearZone,
        floorRemarks: spec.descriptionTemplate,
      },
      supportSystem: {
        supportClass: b.classLabel,
        ringBeamProfile: b.rib,
        ringBeamSpacingMeters: b.forepole ? 0.75 : 1.2,
        shotcreteThicknessMm: b.shotMm,
        shotcreteFiberType: 'Steel Fiber',
        rockboltsPerRing: b.bolts,
        boltLengthMeters: b.forepole ? 5.0 : 3.5,
        boltType: b.forepole ? 'Self-Drilling Hollow Bar (IBO)' : 'Fully Grouted Rebar',
        forepolingSpiles: b.forepole,
        forepolingDetails: b.forepole ? 'Ø32mm SDA umbrella spiling around thrust shear collar' : undefined,
      },
      qSystemRating: qVal,
      rmrRating: rmrVal,
      signOff: {
        notes: `${spec.zoneName} (${b.top.toFixed(1)}–${b.bot.toFixed(1)} m) verified.`,
        approvedDate: today,
      },
    };
  });
}

export function seedHimalayanStandaloneShaftIfEmpty(force = false): ShaftMappingRecord[] {
  const flagKey = `${HIMALAYAN_SEED_FLAG_PREFIX}SHAFT_MODAL`;
  if (!force) {
    try {
      const existingListRaw = localStorage.getItem(SHAFT_MODAL_LIST_STORAGE_KEY);
      const alreadyV2 = localStorage.getItem(flagKey) === 'true';
      if (existingListRaw) {
        const parsed = JSON.parse(existingListRaw);
        const onlyBuiltIn = Array.isArray(parsed) && parsed.length > 0 && parsed.every((r: any) => String(r?.id || '').startsWith('shf-him-lift-'));
        if (Array.isArray(parsed) && parsed.length > 0 && (alreadyV2 || !onlyBuiltIn)) return parsed;
      }
      if (alreadyV2) {
        const single = localStorage.getItem(SHAFT_MODAL_STORAGE_KEY);
        if (single) return [JSON.parse(single)];
      }
    } catch {}
  }

  const suite = createHimalayanShaftSuiteRecords();
  try {
    localStorage.setItem(SHAFT_MODAL_LIST_STORAGE_KEY, JSON.stringify(suite));
    localStorage.setItem(SHAFT_MODAL_STORAGE_KEY, JSON.stringify(suite[0]));
    localStorage.setItem(flagKey, 'true');
  } catch {}
  return suite;
}

// ============================================================================
// 9. UNIFIED FIRST-LAUNCH AUTO-SEED COORDINATOR (NON-DESTRUCTIVE TO USER DATA)
// ============================================================================

export function autoSeedAllModulesIfFirstLaunch(): void {
  try {
    seedHimalayanTunnelFieldSample(false);
    seedHimalayanShaftFieldSample(false);
    seedHimalayanSurfaceFieldSample('SLOPE', false);
    seedHimalayanSurfaceFieldSample('BENCH', false);
    seedHimalayanSurfaceFieldSample('TRENCH', false);
    seedHimalayanSurfaceFieldSample('ROCK_SURFACE', false);
    seedHimalayanCoreLogsIfEmpty('NATM', false);
    seedHimalayanCoreLogsIfEmpty('TBM', false);
    seedHimalayanCoreLogsIfEmpty('MINING', false);
    seedHimalayanCoreLogsIfEmpty('SURFACE_MAPPING', false);
    seedHimalayanTbmSample(false);
    seedHimalayanMiningSample(false);
    seedHimalayanOutcropIfEmpty(false);
    seedHimalayanStandaloneShaftIfEmpty(false);
  } catch (err) {
    console.warn('Auto-seed Himalayan datasets skipped:', err);
  }
}
