/**
 * Geotechnical Core Logging Engine
 * Standardized borehole diamond core run logging, automated TCR/RQD calculation,
 * lithological & weathering profiling, core box photo cataloging, and sign-off verification.
 */

import { triggerSafeBlobDownload } from './safeDownload';

export interface CoreRunRecord {
  id: string;
  runNumber: number;
  depthFrom: number; // in meters
  depthTo: number; // in meters
  runLength: number; // in meters (depthTo - depthFrom)
  coreRecovered: number; // in meters (total length of core recovered)
  solidCoreRecovered?: number; // in meters (length of cylindrical core pieces > full diameter)
  soundPiecesOver10cm: number; // in meters (sum of sound core pieces >= 10cm / 100mm)
  tcrPercent: number; // Total Core Recovery %: (coreRecovered / runLength) * 100
  scrPercent?: number; // Solid Core Recovery %
  rqdPercent: number; // Rock Quality Designation %: (soundPiecesOver10cm / runLength) * 100
  rqdRating: 'Very Poor' | 'Poor' | 'Fair' | 'Good' | 'Excellent';
  lithology: string; // Rock type e.g. Granite, Quartzite, Sandstone, Basalt, Schist
  lithologyColor?: string; // Optional hex display color
  weathering: 'W1' | 'W2' | 'W3' | 'W4' | 'W5' | 'W6';
  strengthGrade: 'R0' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6';
  fractureFrequency?: number; // fractures / meter
  assayGrade?: string; // Mining grade e.g. "3.2 g/t Au" or "1.45% Cu"
  oreZone?: 'High Grade' | 'Medium Grade' | 'Low Grade' | 'Waste' | 'Dilution';
  coreBoxNumber: string | number;
  discontinuitiesDescription?: string;
  remarks?: string;
}

export type StrataProfilePattern =
  | 'fill'
  | 'sand'
  | 'clay'
  | 'silt'
  | 'gravel'
  | 'shale'
  | 'sandstone'
  | 'quartzite'
  | 'granite'
  | 'limestone'
  | 'schist'
  | 'solid';

export interface StrataLayerRecord {
  id: string;
  depthFrom: number; // Depth from Ground Level (m)
  depthTo: number; // Bottom depth from Ground Level (m)
  thickness: number; // Layer thickness (m) = depthTo - depthFrom
  soilOrRockName: string; // e.g. "Filling soil", "River sand", "Stiff clay", "Black shale rock"
  visualDescription: string; // Detailed visual classification for borelog
  profileColor: string; // Hex color for Soil Profile strip column
  patternType: StrataProfilePattern;
}

export interface SptSampleRecord {
  id: string;
  depthM: number; // Sample / SPT test depth from GL (m)
  sampleCategory: 'DS' | 'UDS' | 'CR'; // Disturbed Sample, Undisturbed Sample, Core Run note
  sampleNumber: string; // e.g. "1", "2", ... or "CR" or "UDS-1"
  sampleWeightKg?: number | null; // Weight of sample in Kgm (e.g. 0.556)
  blows0to15?: number | null; // Seating 0-15 cm blow count
  blows15to30?: number | null; // Test 15-30 cm blow count
  blows30to45?: number | null; // Test 30-45 cm blow count
  nValue?: number | null; // Auto-sum of 15-30 cm + 30-45 cm (or null if refusal/no test)
  isRefusal?: boolean; // Whether refusal / rebound occurred
  refusalNotation?: string; // e.g. "55/6.5cm rebound"
  corePiecesNote?: string; // e.g. "(23cm, 7.5cm, 8cm, 6.5cm, 6cm)" for CR rows
  remarks?: string;
}

export interface CoreBoxPhotoRecord {
  id: string;
  boxNumber: string | number;
  depthFrom: number;
  depthTo: number;
  photoUrl: string; // Base64 data URI or image URL
  photoTitle?: string;
  takenAt: string;
  condition: 'Dry' | 'Wet' | 'Natural';
  notes?: string;
}

export interface CoreLogSignOff {
  contractorName: string;
  contractorSignature?: string; // PNG Base64 Data URL
  contractorDate: string;
  contractorDesignation: string;

  pmcName: string;
  pmcSignature?: string;
  pmcDate: string;
  pmcDesignation: string;

  clientName: string;
  clientSignature?: string;
  clientDate: string;
  clientDesignation: string;
}

export interface BoreholeRecord {
  id: string;
  boreholeId: string;
  projectName: string;
  tunnelName?: string;
  chainageLabel?: string;
  collarElevation?: number;
  coordinates?: {
    northing?: string;
    easting?: string;
    elevation?: string;
  };
  inclinationDeg: number; // -90 = Vertical
  azimuthDeg: number; // 0 - 360 (for inclined holes)
  drillingMethod: string;
  boreType?: string; // Field Borelog header: e.g. "Rotary Drilling"
  coreDiameter: string; // e.g. HQ3 (61.1mm), NQ (47.6mm), PQ (85mm)
  boreDiameterMm?: string; // Field Borelog header: e.g. "150 mm"
  drillingContractor: string;
  pmcConsultant: string;
  clientEmployer: string;
  loggedBy: string;
  reviewedBy: string;
  startDate: string;
  completionDate: string;
  waterTableDepth?: number;
  waterTableElevation?: number; // Reduced level of groundwater (e.g. G.L. - Water Table)
  terminationNote?: string; // e.g. "Bore Hole terminated at 40.30m"
  includeSpt?: boolean; // Optional SPT & soil sampling workflow/report toggle
  strataLayers?: StrataLayerRecord[];
  sptTests?: SptSampleRecord[];
  runs: CoreRunRecord[];
  photos: CoreBoxPhotoRecord[];
  signOff: CoreLogSignOff;
  createdAt: string;
  updatedAt: string;
}

export interface BoreholeSummaryMetrics {
  totalDrilledDepth: number;
  totalCoreRecovered: number;
  totalSoundPieces: number;
  averageTcr: number;
  averageRqd: number;
  overallRqdRating: 'Very Poor' | 'Poor' | 'Fair' | 'Good' | 'Excellent';
  dominantLithology: string;
  dominantWeathering: string;
  runCount: number;
  boxCount: number;
  strataCount: number;
  sptCount: number;
  udsCount: number;
  dsCount: number;
  maxNValue: number | null;
  averageNValue: number | null;
}

export function hasSptEnabled(borehole?: BoreholeRecord | null): boolean {
  if (!borehole) return false;
  if (typeof borehole.includeSpt === 'boolean') return borehole.includeSpt;
  return Array.isArray(borehole.sptTests) && borehole.sptTests.length > 0;
}

export const WEATHERING_GRADES: {
  code: 'W1' | 'W2' | 'W3' | 'W4' | 'W5' | 'W6';
  name: string;
  shortDesc: string;
  color: string;
}[] = [
  { code: 'W1', name: 'Fresh (W1)', shortDesc: 'No visible signs of rock material weathering.', color: '#10B981' },
  { code: 'W2', name: 'Slightly Weathered (W2)', shortDesc: 'Discoloration on discontinuity surfaces and rock.', color: '#34D399' },
  { code: 'W3', name: 'Moderately Weathered (W3)', shortDesc: 'Less than half of rock material decomposed / disintegrated.', color: '#FBBF24' },
  { code: 'W4', name: 'Highly Weathered (W4)', shortDesc: 'More than half of rock decomposed to soil/friable rock.', color: '#F97316' },
  { code: 'W5', name: 'Completely Weathered (W5)', shortDesc: 'All rock decomposed to soil; structural fabric preserved.', color: '#EF4444' },
  { code: 'W6', name: 'Residual Soil (W6)', shortDesc: 'All rock transformed to soil; structure completely destroyed.', color: '#991B1B' },
];

export const STRENGTH_GRADES: {
  code: 'R0' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6';
  name: string;
  ucsRange: string;
  fieldIdentification: string;
}[] = [
  { code: 'R0', name: 'Extremely Weak (R0)', ucsRange: '< 1.0 MPa', fieldIdentification: 'Indented by thumbnail' },
  { code: 'R1', name: 'Very Weak (R1)', ucsRange: '1.0 - 5.0 MPa', fieldIdentification: 'Crumbles under firm blows with pick of hammer' },
  { code: 'R2', name: 'Weak (R2)', ucsRange: '5.0 - 25 MPa', fieldIdentification: 'Shallow indentations by firm hammer blow' },
  { code: 'R3', name: 'Medium Strong (R3)', ucsRange: '25 - 50 MPa', fieldIdentification: 'Cannot be scraped with knife; firm blow fractures' },
  { code: 'R4', name: 'Strong (R4)', ucsRange: '50 - 100 MPa', fieldIdentification: 'Requires more than one firm blow to fracture' },
  { code: 'R5', name: 'Very Strong (R5)', ucsRange: '100 - 250 MPa', fieldIdentification: 'Many heavy hammer blows required to chip' },
  { code: 'R6', name: 'Extremely Strong (R6)', ucsRange: '> 250 MPa', fieldIdentification: 'Can only be chipped with hammer' },
];

export const CORE_DIAMETERS = [
  '150 mm (Rotary)',
  'HQ3 (61.1 mm)',
  'HQ (63.5 mm)',
  'NQ (47.6 mm)',
  'NQ3 (45.0 mm)',
  'PQ (85.0 mm)',
  'PQ3 (83.0 mm)',
  'BQ (36.4 mm)',
  '100 mm (Soil/Auger)',
];

export const DRILLING_METHODS = [
  'Rotary Drilling',
  'Rotary Wash Boring + Diamond Core',
  'Wireline Diamond Core (Triple Tube HQ3)',
  'Wireline Diamond Core (Standard HQ)',
  'Wireline Diamond Core (NQ)',
  'Rotary Conventional Core Barrel',
  'Percussive Rotary Coring',
];

export const FIELD_STRATA_PRESETS: {
  name: string;
  color: string;
  pattern: StrataProfilePattern;
  category: 'Overburden / Soil' | 'Weathered / Transition' | 'Bedrock';
}[] = [
  { name: 'Filling soil', color: '#451A03', pattern: 'fill', category: 'Overburden / Soil' },
  { name: 'Top soil / Alluvium', color: '#78350F', pattern: 'fill', category: 'Overburden / Soil' },
  { name: 'River sand', color: '#B45309', pattern: 'sand', category: 'Overburden / Soil' },
  { name: 'Silty sand', color: '#D97706', pattern: 'sand', category: 'Overburden / Soil' },
  { name: 'Sandy gravel / Cobbles', color: '#92400E', pattern: 'gravel', category: 'Overburden / Soil' },
  { name: 'Stiff clay', color: '#1F2937', pattern: 'clay', category: 'Overburden / Soil' },
  { name: 'Silty clay / Silt', color: '#4B5563', pattern: 'silt', category: 'Overburden / Soil' },
  { name: 'Completely weathered rock', color: '#854D0E', pattern: 'sand', category: 'Weathered / Transition' },
  { name: 'Black shale', color: '#6B7280', pattern: 'shale', category: 'Weathered / Transition' },
  { name: 'Black shale rock', color: '#9CA3AF', pattern: 'shale', category: 'Bedrock' },
  { name: 'Sandstone', color: '#F59E0B', pattern: 'sandstone', category: 'Bedrock' },
  { name: 'Quartzite', color: '#EAB308', pattern: 'quartzite', category: 'Bedrock' },
  { name: 'Granite / Gneiss', color: '#FB7185', pattern: 'granite', category: 'Bedrock' },
  { name: 'Limestone / Dolomite', color: '#38BDF8', pattern: 'limestone', category: 'Bedrock' },
  { name: 'Schist / Phyllite', color: '#8B5CF6', pattern: 'schist', category: 'Bedrock' },
];

export const COMMON_LITHOLOGIES: { name: string; color: string; group: 'Igneous' | 'Sedimentary' | 'Metamorphic' }[] = [
  { name: 'Granite', color: '#FB7185', group: 'Igneous' },
  { name: 'Granodiorite', color: '#F43F5E', group: 'Igneous' },
  { name: 'Basalt', color: '#64748B', group: 'Igneous' },
  { name: 'Gabbro', color: '#6366F1', group: 'Igneous' },
  { name: 'Dolerite', color: '#475569', group: 'Igneous' },
  { name: 'Andesite', color: '#78716C', group: 'Igneous' },
  { name: 'Sandstone', color: '#F59E0B', group: 'Sedimentary' },
  { name: 'Quartzite', color: '#EAB308', group: 'Metamorphic' },
  { name: 'Limestone', color: '#38BDF8', group: 'Sedimentary' },
  { name: 'Dolomite', color: '#0EA5E9', group: 'Sedimentary' },
  { name: 'Black shale rock', color: '#6B7280', group: 'Sedimentary' },
  { name: 'Shale', color: '#A8A29E', group: 'Sedimentary' },
  { name: 'Siltstone', color: '#D97706', group: 'Sedimentary' },
  { name: 'Conglomerate', color: '#D946EF', group: 'Sedimentary' },
  { name: 'Gneiss', color: '#8B5CF6', group: 'Metamorphic' },
  { name: 'Schist', color: '#A78BFA', group: 'Metamorphic' },
  { name: 'Phyllite', color: '#14B8A6', group: 'Metamorphic' },
  { name: 'Slate', color: '#6B7280', group: 'Metamorphic' },
  { name: 'Marble', color: '#F1F5F9', group: 'Metamorphic' },
  { name: 'Breccia (Fault / Tectonic)', color: '#DC2626', group: 'Metamorphic' },
];

export function getRqdRating(rqd: number): 'Very Poor' | 'Poor' | 'Fair' | 'Good' | 'Excellent' {
  if (rqd >= 90) return 'Excellent';
  if (rqd >= 75) return 'Good';
  if (rqd >= 50) return 'Fair';
  if (rqd >= 25) return 'Poor';
  return 'Very Poor';
}

export function getRqdBadgeColor(rating: 'Very Poor' | 'Poor' | 'Fair' | 'Good' | 'Excellent'): {
  bg: string;
  text: string;
  border: string;
} {
  switch (rating) {
    case 'Excellent':
      return { bg: 'bg-emerald-100 dark:bg-emerald-950/60', text: 'text-emerald-800 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' };
    case 'Good':
      return { bg: 'bg-teal-100 dark:bg-teal-950/60', text: 'text-teal-800 dark:text-teal-300', border: 'border-teal-300 dark:border-teal-800' };
    case 'Fair':
      return { bg: 'bg-amber-100 dark:bg-amber-950/60', text: 'text-amber-800 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-800' };
    case 'Poor':
      return { bg: 'bg-orange-100 dark:bg-orange-950/60', text: 'text-orange-800 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-800' };
    case 'Very Poor':
      return { bg: 'bg-rose-100 dark:bg-rose-950/60', text: 'text-rose-800 dark:text-rose-300', border: 'border-rose-300 dark:border-rose-800' };
  }
}

export function calculateRunMetrics(depthFrom: number, depthTo: number, coreRecovered: number, soundPiecesOver10cm: number) {
  const runLength = Math.max(0.01, parseFloat((depthTo - depthFrom).toFixed(3)));
  const recoveredClamped = Math.min(runLength * 1.5, Math.max(0, coreRecovered));
  const soundClamped = Math.min(recoveredClamped, Math.max(0, soundPiecesOver10cm));

  const tcrPercent = parseFloat(Math.min(100, Math.max(0, (recoveredClamped / runLength) * 100)).toFixed(1));
  const rqdPercent = parseFloat(Math.min(100, Math.max(0, (soundClamped / runLength) * 100)).toFixed(1));
  const rqdRating = getRqdRating(rqdPercent);

  return {
    runLength,
    coreRecovered: recoveredClamped,
    soundPiecesOver10cm: soundClamped,
    tcrPercent,
    rqdPercent,
    rqdRating,
  };
}

/**
 * Compute SPT N-Value per IS 2131 / ASTM D1586:
 * N = sum of blows for 15-30 cm and 30-45 cm penetration intervals.
 * Returns null if refusal/rebound or either test interval is missing.
 */
export function calculateSptNValue(
  blows15to30?: number | null,
  blows30to45?: number | null,
  isRefusal?: boolean
): number | null {
  if (isRefusal) return null;
  if (
    blows15to30 === null ||
    blows15to30 === undefined ||
    Number.isNaN(blows15to30) ||
    blows30to45 === null ||
    blows30to45 === undefined ||
    Number.isNaN(blows30to45)
  ) {
    return null;
  }
  return Math.max(0, Math.round(blows15to30) + Math.round(blows30to45));
}

export function calculateBoreholeSummary(borehole: BoreholeRecord): BoreholeSummaryMetrics {
  const runs = borehole.runs || [];
  const strata = borehole.strataLayers || [];
  const spts = borehole.sptTests || [];

  let totalDrilledDepth = 0;
  let totalCoreRecovered = 0;
  let totalSoundPieces = 0;
  let totalRunSpan = 0;
  const lithoDist: Record<string, number> = {};
  const weathDist: Record<string, number> = {};

  for (const r of runs) {
    const len = r.runLength > 0 ? r.runLength : Math.max(0.01, r.depthTo - r.depthFrom);
    totalRunSpan += len;
    totalDrilledDepth = Math.max(totalDrilledDepth, r.depthTo || 0);
    totalCoreRecovered += r.coreRecovered || 0;
    totalSoundPieces += r.soundPiecesOver10cm || 0;

    const lit = r.lithology || 'Unknown';
    lithoDist[lit] = (lithoDist[lit] || 0) + len;

    const wth = r.weathering || 'W1';
    weathDist[wth] = (weathDist[wth] || 0) + len;
  }

  for (const st of strata) {
    totalDrilledDepth = Math.max(totalDrilledDepth, st.depthTo || 0);
    if (runs.length === 0) {
      const thk = Math.max(0.01, (st.depthTo || 0) - (st.depthFrom || 0));
      const lit = st.soilOrRockName || 'Strata';
      lithoDist[lit] = (lithoDist[lit] || 0) + thk;
    }
  }
  for (const sp of spts) {
    totalDrilledDepth = Math.max(totalDrilledDepth, sp.depthM || 0);
  }
  if (totalDrilledDepth === 0 && totalRunSpan > 0) {
    totalDrilledDepth = totalRunSpan;
  }

  const averageTcr = totalRunSpan > 0
    ? parseFloat(Math.min(100, (totalCoreRecovered / totalRunSpan) * 100).toFixed(1))
    : 0;

  const averageRqd = totalRunSpan > 0
    ? parseFloat(Math.min(100, (totalSoundPieces / totalRunSpan) * 100).toFixed(1))
    : 0;

  let dominantLithology = strata[0]?.soilOrRockName || 'None';
  let maxLitLen = -1;
  for (const [k, v] of Object.entries(lithoDist)) {
    if (v > maxLitLen) {
      maxLitLen = v;
      dominantLithology = k;
    }
  }

  let dominantWeathering = runs.length > 0 ? 'W1' : 'Soil/Overburden';
  let maxWthLen = -1;
  for (const [k, v] of Object.entries(weathDist)) {
    if (v > maxWthLen) {
      maxWthLen = v;
      dominantWeathering = k;
    }
  }

  const uniqueBoxes = new Set(runs.map((r) => String(r.coreBoxNumber).trim()).filter(Boolean));
  const boxCount = Math.max(uniqueBoxes.size, borehole.photos?.length || 0);

  const numericNs: number[] = [];
  let udsCount = 0;
  let dsCount = 0;
  for (const sp of spts) {
    if (sp.sampleCategory === 'UDS') udsCount++;
    if (sp.sampleCategory === 'DS') dsCount++;
    const resolvedN = sp.nValue ?? calculateSptNValue(sp.blows15to30, sp.blows30to45, sp.isRefusal);
    if (typeof resolvedN === 'number' && Number.isFinite(resolvedN)) {
      numericNs.push(resolvedN);
    }
  }

  const maxNValue = numericNs.length > 0 ? Math.max(...numericNs) : null;
  const averageNValue =
    numericNs.length > 0
      ? parseFloat((numericNs.reduce((a, b) => a + b, 0) / numericNs.length).toFixed(1))
      : null;

  return {
    totalDrilledDepth: parseFloat(totalDrilledDepth.toFixed(2)),
    totalCoreRecovered: parseFloat(totalCoreRecovered.toFixed(2)),
    totalSoundPieces: parseFloat(totalSoundPieces.toFixed(2)),
    averageTcr,
    averageRqd,
    overallRqdRating: getRqdRating(averageRqd),
    dominantLithology,
    dominantWeathering,
    runCount: runs.length,
    boxCount,
    strataCount: strata.length,
    sptCount: spts.filter((s) => s.sampleCategory !== 'CR').length,
    udsCount,
    dsCount,
    maxNValue,
    averageNValue,
  };
}

const STORAGE_KEY = 'eswa_geotechnical_borehole_records_v2_clean';
const ACTIVE_BOREHOLE_KEY = 'eswa_active_borehole_id_v2_clean';

export function createDefaultBorehole(): BoreholeRecord {
  return createEmptyBorehole('BH-01');
}

export function createEmptyBorehole(boreholeId = 'BH-01'): BoreholeRecord {
  const nowStr = new Date().toISOString().split('T')[0];
  return {
    id: `bh-${Date.now()}`,
    boreholeId,
    projectName: '',
    tunnelName: '',
    chainageLabel: '',
    collarElevation: 0,
    coordinates: {
      northing: '',
      easting: '',
      elevation: '',
    },
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Rotary Drilling',
    boreType: 'Rotary Drilling',
    coreDiameter: '150 mm (Rotary)',
    boreDiameterMm: '150 mm',
    drillingContractor: '',
    pmcConsultant: '',
    clientEmployer: '',
    loggedBy: '',
    reviewedBy: '',
    startDate: nowStr,
    completionDate: nowStr,
    waterTableDepth: 0,
    waterTableElevation: 0,
    terminationNote: '',
    includeSpt: false,
    strataLayers: [],
    sptTests: [],
    runs: [],
    photos: [],
    signOff: {
      contractorName: '',
      contractorDate: nowStr,
      contractorDesignation: 'Contractor Geologist',
      pmcName: '',
      pmcDate: nowStr,
      pmcDesignation: 'PMC Geotechnical Engineer',
      clientName: '',
      clientDate: nowStr,
      clientDesignation: 'Client Representative',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Create a complete Field Borelog Reference Borehole matching standard SPT + Overburden + Core Drilling format
 */
export function createFieldBorelogReferenceExample(): BoreholeRecord {
  const strataLayers: StrataLayerRecord[] = [
    {
      id: 'st-ref-1',
      depthFrom: 0.0,
      depthTo: 1.5,
      thickness: 1.5,
      soilOrRockName: 'Filling soil',
      visualDescription: 'Filling soil',
      profileColor: '#451A03',
      patternType: 'fill',
    },
    {
      id: 'st-ref-2',
      depthFrom: 1.5,
      depthTo: 29.5,
      thickness: 28.0,
      soilOrRockName: 'River sand',
      visualDescription: 'River sand',
      profileColor: '#B45309',
      patternType: 'sand',
    },
    {
      id: 'st-ref-3',
      depthFrom: 29.5,
      depthTo: 31.5,
      thickness: 2.0,
      soilOrRockName: 'Stiff clay',
      visualDescription: 'Stiff clay',
      profileColor: '#1F2937',
      patternType: 'clay',
    },
    {
      id: 'st-ref-4',
      depthFrom: 31.5,
      depthTo: 36.0,
      thickness: 4.5,
      soilOrRockName: 'Black shale',
      visualDescription: 'Black shale',
      profileColor: '#6B7280',
      patternType: 'shale',
    },
    {
      id: 'st-ref-5',
      depthFrom: 36.0,
      depthTo: 40.3,
      thickness: 4.3,
      soilOrRockName: 'Black shale rock',
      visualDescription: 'Black shale rock',
      profileColor: '#9CA3AF',
      patternType: 'shale',
    },
  ];

  const sptTests: SptSampleRecord[] = [
    { id: 'spt-1', depthM: 1.5, sampleCategory: 'DS', sampleNumber: '1', sampleWeightKg: null, blows0to15: null, blows15to30: null, blows30to45: null, nValue: null },
    { id: 'spt-2', depthM: 3.0, sampleCategory: 'DS', sampleNumber: '2', sampleWeightKg: 0.556, blows0to15: 9, blows15to30: 9, blows30to45: 10, nValue: 19 },
    { id: 'spt-3', depthM: 4.5, sampleCategory: 'DS', sampleNumber: '3', sampleWeightKg: 0.636, blows0to15: 39, blows15to30: 21, blows30to45: 20, nValue: 41 },
    { id: 'spt-4', depthM: 6.0, sampleCategory: 'DS', sampleNumber: '4', sampleWeightKg: 0.674, blows0to15: 22, blows15to30: 23, blows30to45: 22, nValue: 45 },
    { id: 'spt-5', depthM: 7.5, sampleCategory: 'DS', sampleNumber: '5', sampleWeightKg: 0.663, blows0to15: 12, blows15to30: 15, blows30to45: 17, nValue: 32 },
    { id: 'spt-6', depthM: 9.0, sampleCategory: 'DS', sampleNumber: '6', sampleWeightKg: 0.494, blows0to15: 23, blows15to30: 31, blows30to45: 38, nValue: 69 },
    { id: 'spt-7', depthM: 10.5, sampleCategory: 'DS', sampleNumber: '7', sampleWeightKg: 1.055, blows0to15: 17, blows15to30: 17, blows30to45: 16, nValue: 33 },
    { id: 'spt-8', depthM: 12.0, sampleCategory: 'DS', sampleNumber: '8', sampleWeightKg: 0.648, blows0to15: 17, blows15to30: 19, blows30to45: 23, nValue: 42 },
    { id: 'spt-9', depthM: 13.5, sampleCategory: 'DS', sampleNumber: '9', sampleWeightKg: 0.499, blows0to15: 25, blows15to30: 44, blows30to45: 42, nValue: 86 },
    { id: 'spt-10', depthM: 15.0, sampleCategory: 'DS', sampleNumber: '10', sampleWeightKg: 0.556, blows0to15: 28, blows15to30: 37, blows30to45: 42, nValue: 79 },
    { id: 'spt-11', depthM: 17.5, sampleCategory: 'DS', sampleNumber: '11', sampleWeightKg: 0.497, blows0to15: 31, blows15to30: 25, blows30to45: 23, nValue: 48 },
    { id: 'spt-12', depthM: 19.0, sampleCategory: 'DS', sampleNumber: '12', sampleWeightKg: 0.531, blows0to15: 24, blows15to30: 25, blows30to45: 25, nValue: 50 },
    { id: 'spt-13', depthM: 20.5, sampleCategory: 'DS', sampleNumber: '13', sampleWeightKg: 1.040, blows0to15: 29, blows15to30: 31, blows30to45: 32, nValue: 63 },
    { id: 'spt-14', depthM: 22.0, sampleCategory: 'DS', sampleNumber: '14', sampleWeightKg: 1.000, blows0to15: 33, blows15to30: 38, blows30to45: 40, nValue: 78 },
    { id: 'spt-15', depthM: 23.5, sampleCategory: 'DS', sampleNumber: '15', sampleWeightKg: 1.045, blows0to15: 35, blows15to30: 40, blows30to45: 43, nValue: 83 },
    { id: 'spt-16', depthM: 25.0, sampleCategory: 'DS', sampleNumber: '16', sampleWeightKg: 0.962, blows0to15: 33, blows15to30: 34, blows30to45: 23, nValue: 57 },
    { id: 'spt-17', depthM: 26.5, sampleCategory: 'DS', sampleNumber: '17', sampleWeightKg: 0.812, blows0to15: 79, blows15to30: 27, blows30to45: 33, nValue: 60 },
    { id: 'spt-18', depthM: 28.0, sampleCategory: 'DS', sampleNumber: '18', sampleWeightKg: 0.886, blows0to15: 36, blows15to30: 42, blows30to45: 47, nValue: 89 },
    { id: 'spt-19', depthM: 29.5, sampleCategory: 'DS', sampleNumber: '19', sampleWeightKg: 0.136, blows0to15: null, blows15to30: null, blows30to45: null, nValue: null, isRefusal: true, refusalNotation: '55/6.5cm rebound' },
    { id: 'cr-1', depthM: 31.5, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '(2cm, 3cm, small pieces)' },
    { id: 'cr-2', depthM: 33.0, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '(23cm, 7.5cm, 8cm, 6.5cm, 6cm)' },
    { id: 'cr-3', depthM: 34.5, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '(small pieces)' },
    { id: 'cr-4', depthM: 36.0, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '(16cm, 7cm, 3.5cm)' },
    { id: 'cr-5', depthM: 38.3, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '12cm, small pieces' },
    { id: 'cr-6', depthM: 40.3, sampleCategory: 'CR', sampleNumber: 'CR', sampleWeightKg: null, corePiecesNote: '(19, 16, 17, 6, 8, small pieces)' },
  ];

  const runs: CoreRunRecord[] = [
    {
      id: 'cr-run-1',
      runNumber: 1,
      depthFrom: 29.5,
      depthTo: 31.5,
      runLength: 2.0,
      coreRecovered: 0.1,
      soundPiecesOver10cm: 0.0,
      tcrPercent: 5.0,
      rqdPercent: 0.0,
      rqdRating: 'Very Poor',
      lithology: 'Stiff clay',
      lithologyColor: '#1F2937',
      weathering: 'W5',
      strengthGrade: 'R0',
      coreBoxNumber: 1,
      discontinuitiesDescription: '(2cm, 3cm, small pieces)',
      remarks: 'Wash sample recovery in stiff clay horizon',
    },
    {
      id: 'cr-run-2',
      runNumber: 2,
      depthFrom: 31.5,
      depthTo: 33.0,
      runLength: 1.5,
      coreRecovered: 0.51,
      soundPiecesOver10cm: 0.23,
      tcrPercent: 34.0,
      rqdPercent: 15.33,
      rqdRating: 'Very Poor',
      lithology: 'Black shale',
      lithologyColor: '#6B7280',
      weathering: 'W4',
      strengthGrade: 'R2',
      coreBoxNumber: 1,
      discontinuitiesDescription: '(23cm, 7.5cm, 8cm, 6.5cm, 6cm)',
      remarks: 'Fractured black shale',
    },
    {
      id: 'cr-run-3',
      runNumber: 3,
      depthFrom: 33.0,
      depthTo: 34.5,
      runLength: 1.5,
      coreRecovered: 0.0,
      soundPiecesOver10cm: 0.0,
      tcrPercent: 0.0,
      rqdPercent: 0.0,
      rqdRating: 'Very Poor',
      lithology: 'Black shale',
      lithologyColor: '#6B7280',
      weathering: 'W4',
      strengthGrade: 'R1',
      coreBoxNumber: 1,
      discontinuitiesDescription: '(small pieces)',
      remarks: 'Broken zone',
    },
    {
      id: 'cr-run-4',
      runNumber: 4,
      depthFrom: 34.5,
      depthTo: 36.0,
      runLength: 1.5,
      coreRecovered: 0.265,
      soundPiecesOver10cm: 0.16,
      tcrPercent: 17.66,
      rqdPercent: 10.66,
      rqdRating: 'Very Poor',
      lithology: 'Black shale',
      lithologyColor: '#6B7280',
      weathering: 'W3',
      strengthGrade: 'R2',
      coreBoxNumber: 2,
      discontinuitiesDescription: '(16cm, 7cm, 3.5cm)',
      remarks: 'Shale transition',
    },
    {
      id: 'cr-run-5',
      runNumber: 5,
      depthFrom: 36.0,
      depthTo: 38.3,
      runLength: 2.3,
      coreRecovered: 0.184,
      soundPiecesOver10cm: 0.184,
      tcrPercent: 8.0,
      rqdPercent: 8.0,
      rqdRating: 'Very Poor',
      lithology: 'Black shale rock',
      lithologyColor: '#9CA3AF',
      weathering: 'W3',
      strengthGrade: 'R3',
      coreBoxNumber: 2,
      discontinuitiesDescription: '12cm, small pieces',
      remarks: 'Moderately weathered black shale rock',
    },
    {
      id: 'cr-run-6',
      runNumber: 6,
      depthFrom: 38.3,
      depthTo: 40.3,
      runLength: 2.0,
      coreRecovered: 0.867,
      soundPiecesOver10cm: 0.68,
      tcrPercent: 43.33,
      rqdPercent: 34.0,
      rqdRating: 'Poor',
      lithology: 'Black shale rock',
      lithologyColor: '#9CA3AF',
      weathering: 'W2',
      strengthGrade: 'R3',
      coreBoxNumber: 2,
      discontinuitiesDescription: '(19, 16, 17, 6, 8, small pieces)',
      remarks: 'Bore Hole terminated at 40.30m',
    },
  ];

  return {
    id: 'bh-field-borelog-sample-02',
    boreholeId: '2',
    projectName: 'Tunnel & River Crossing Geotechnical Investigation',
    tunnelName: 'Subsurface Alignment Section',
    chainageLabel: 'CH : 269.7',
    collarElevation: 32.73,
    coordinates: {
      northing: "N 13°9'12.0348''",
      easting: "E 79°50'28.5972''",
      elevation: '32.730',
    },
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Rotary Drilling',
    boreType: 'Rotary Drilling',
    coreDiameter: '150 mm (Rotary)',
    boreDiameterMm: '150 mm',
    drillingContractor: 'Geo-Tech Explorations Ltd.',
    pmcConsultant: 'Tunnel & Infra Engineering Consultants',
    clientEmployer: 'Department of Water & Infrastructure Works',
    loggedBy: 'Field Geotechnical Geologist',
    reviewedBy: 'Senior Geotechnical Engineer',
    startDate: '2018-05-31',
    completionDate: '2018-06-09',
    waterTableDepth: 6.3,
    waterTableElevation: 26.43,
    terminationNote: 'Bore Hole terminated at 40.30m',
    includeSpt: true,
    strataLayers,
    sptTests,
    runs,
    photos: [],
    signOff: {
      contractorName: 'Field Geologist',
      contractorDate: '2018-06-09',
      contractorDesignation: 'Field Geologist',
      pmcName: 'PMC Engineer',
      pmcDate: '2018-06-09',
      pmcDesignation: 'PMC Engineer',
      clientName: 'Client Representative',
      clientDate: '2018-06-09',
      clientDesignation: 'Client Representative',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function loadBoreholeRecordsFromStorage(): BoreholeRecord[] {
  const legacyNames = new Set([
    'Dr. Akash D. (Lead Engineering Geologist)',
    'Chief Geotechnical PMC Engineer',
    'Er. Rajesh Kumar',
    'Dr. Michael Chen',
    'Er. S. Narayanan',
  ]);
  const cleanName = (val?: string) => (val && legacyNames.has(val.trim()) ? '' : val || '');

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed.map((bh: BoreholeRecord) => {
        const nextId =
          bh.boreholeId && bh.boreholeId.includes('ESWA')
            ? bh.boreholeId.replace(/[-_]?ESWA[-_]?/gi, '-').replace(/--+/g, '-').replace(/^-|-$/g, '') || 'BH-01'
            : bh.boreholeId;
        return {
          ...bh,
          boreholeId: nextId,
          loggedBy: cleanName(bh.loggedBy),
          reviewedBy: cleanName(bh.reviewedBy),
          signOff: bh.signOff
            ? {
                ...bh.signOff,
                contractorName: cleanName(bh.signOff.contractorName),
                pmcName: cleanName(bh.signOff.pmcName),
                clientName: cleanName(bh.signOff.clientName),
              }
            : bh.signOff,
        };
      });
      return cleaned;
    }
    return [];
  } catch (e) {
    console.warn('Failed to load borehole records from storage', e);
    return [];
  }
}

export function saveBoreholeRecordsToStorage(records: BoreholeRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save borehole records to storage', e);
  }
}

export function getActiveBoreholeId(): string | null {
  return localStorage.getItem(ACTIVE_BOREHOLE_KEY);
}

export function setActiveBoreholeId(id: string): void {
  localStorage.setItem(ACTIVE_BOREHOLE_KEY, id);
}

/**
 * Split continuous core runs into paginated batches for standard A4 report sheets.
 * Default 7 to 8 runs per sheet ensures full typography, header title block, and footer fit without overflow.
 */
export function chunkRunsForReport(runs: CoreRunRecord[], runsPerPage = 7): CoreRunRecord[][] {
  if (!runs || runs.length === 0) return [[]];
  const pages: CoreRunRecord[][] = [];
  for (let i = 0; i < runs.length; i += runsPerPage) {
    pages.push(runs.slice(i, i + runsPerPage));
  }
  return pages;
}

/**
 * Split core box photographic records into paginated plates for standard A4 appendix sheets.
 * 2 photographic plates per A4 page ensures high image fidelity and legible text.
 */
export function chunkPhotosForReport(photos: CoreBoxPhotoRecord[], photosPerPage = 2): CoreBoxPhotoRecord[][] {
  if (!photos || photos.length === 0) return [];
  const pages: CoreBoxPhotoRecord[][] = [];
  for (let i = 0; i < photos.length; i += photosPerPage) {
    pages.push(photos.slice(i, i + photosPerPage));
  }
  return pages;
}

/**
 * Benchmark Borehole #2: Crown Fault & Shear Zone (Sandstone & Siltstone)
 */
export function createBenchmarkFaultZoneBorehole(): BoreholeRecord {
  const nowStr = new Date().toISOString().split('T')[0];
  return {
    id: 'bh-tunnel-faultzone-02',
    boreholeId: 'BH-02',
    projectName: 'Infrastructure Tunnel Package-02',
    tunnelName: 'Main Drive (Southbound)',
    chainageLabel: 'Ch. 121+120',
    collarElevation: 1395.2,
    coordinates: {
      northing: '2,846,050.15 m N',
      easting: '413,210.80 m E',
      elevation: '1,395.20 m a.s.l.',
    },
    inclinationDeg: -75,
    azimuthDeg: 145,
    drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
    coreDiameter: 'HQ3 (61.1 mm)',
    drillingContractor: 'Alpha Geotechnical Drilling Consortium',
    pmcConsultant: 'Arup & Partners International Geotechnics',
    clientEmployer: 'National Highway & Infrastructure Authority',
    loggedBy: '',
    reviewedBy: '',
    startDate: nowStr,
    completionDate: nowStr,
    waterTableDepth: 4.2,
    runs: [
      {
        id: 'bh2-run-1',
        runNumber: 1,
        depthFrom: 0.0,
        depthTo: 3.0,
        runLength: 3.0,
        coreRecovered: 2.1,
        soundPiecesOver10cm: 0.6,
        tcrPercent: 70.0,
        rqdPercent: 20.0,
        rqdRating: 'Very Poor',
        lithology: 'Sandstone',
        lithologyColor: '#F59E0B',
        weathering: 'W4',
        strengthGrade: 'R2',
        fractureFrequency: 12,
        coreBoxNumber: 1,
        discontinuitiesDescription: 'Highly fractured colluvium & weathered sandstone, clay infill',
        remarks: 'Overburden / bedrock transition zone',
      },
      {
        id: 'bh2-run-2',
        runNumber: 2,
        depthFrom: 3.0,
        depthTo: 6.0,
        runLength: 3.0,
        coreRecovered: 2.45,
        soundPiecesOver10cm: 1.15,
        tcrPercent: 81.7,
        rqdPercent: 38.3,
        rqdRating: 'Poor',
        lithology: 'Sandstone',
        lithologyColor: '#F59E0B',
        weathering: 'W3',
        strengthGrade: 'R3',
        fractureFrequency: 8,
        coreBoxNumber: 1,
        discontinuitiesDescription: 'Bedding planes dipping 35°, iron stained slickensides',
        remarks: 'Moderately weathered sandstone unit',
      },
      {
        id: 'bh2-run-3',
        runNumber: 3,
        depthFrom: 6.0,
        depthTo: 9.0,
        runLength: 3.0,
        coreRecovered: 1.85,
        soundPiecesOver10cm: 0.45,
        tcrPercent: 61.7,
        rqdPercent: 15.0,
        rqdRating: 'Very Poor',
        lithology: 'Siltstone',
        lithologyColor: '#94A3B8',
        weathering: 'W4',
        strengthGrade: 'R1',
        fractureFrequency: 16,
        coreBoxNumber: 2,
        discontinuitiesDescription: 'Major shear zone, fault breccia and clay gouge matrix (150mm thick)',
        remarks: 'Intersected Crown Fault F-2; continuous water ingress recorded (15 L/min)',
      },
      {
        id: 'bh2-run-4',
        runNumber: 4,
        depthFrom: 9.0,
        depthTo: 12.0,
        runLength: 3.0,
        coreRecovered: 2.7,
        soundPiecesOver10cm: 1.6,
        tcrPercent: 90.0,
        rqdPercent: 53.3,
        rqdRating: 'Fair',
        lithology: 'Sandstone',
        lithologyColor: '#F59E0B',
        weathering: 'W2',
        strengthGrade: 'R4',
        fractureFrequency: 5,
        coreBoxNumber: 2,
        discontinuitiesDescription: 'Footwall block, moderately spaced joints dipping 50°',
        remarks: 'Exiting shear zone into sound footwall sandstone',
      },
      {
        id: 'bh2-run-5',
        runNumber: 5,
        depthFrom: 12.0,
        depthTo: 15.0,
        runLength: 3.0,
        coreRecovered: 2.9,
        soundPiecesOver10cm: 2.25,
        tcrPercent: 96.7,
        rqdPercent: 75.0,
        rqdRating: 'Good',
        lithology: 'Sandstone',
        lithologyColor: '#F59E0B',
        weathering: 'W2',
        strengthGrade: 'R4',
        fractureFrequency: 3,
        coreBoxNumber: 3,
        discontinuitiesDescription: 'Tight rough planar joints, calcite healing',
        remarks: 'Competent tunnel crown zone',
      },
      {
        id: 'bh2-run-6',
        runNumber: 6,
        depthFrom: 15.0,
        depthTo: 18.0,
        runLength: 3.0,
        coreRecovered: 3.0,
        soundPiecesOver10cm: 2.75,
        tcrPercent: 100.0,
        rqdPercent: 91.7,
        rqdRating: 'Excellent',
        lithology: 'Quartzite',
        lithologyColor: '#EAB308',
        weathering: 'W1',
        strengthGrade: 'R5',
        fractureFrequency: 1,
        coreBoxNumber: 3,
        discontinuitiesDescription: 'Very hard, fresh quartzite, pristine closed joints',
        remarks: 'Tunnel invert exploration completed',
      },
    ],
    photos: [
      {
        id: 'bh2-photo-1',
        boxNumber: 1,
        depthFrom: 0.0,
        depthTo: 6.0,
        photoUrl: '',
        photoTitle: 'Core Box #01 (0.00m to 6.00m) - Overburden & Bedrock',
        takenAt: nowStr,
        condition: 'Wet',
        notes: 'Upper weathered sandstone showing intense fracturing and iron oxide staining.',
      },
      {
        id: 'bh2-photo-2',
        boxNumber: 2,
        depthFrom: 6.0,
        depthTo: 12.0,
        photoUrl: '',
        photoTitle: 'Core Box #02 (6.00m to 12.00m) - Fault Breccia & Footwall',
        takenAt: nowStr,
        condition: 'Wet',
        notes: 'Crushed siltstone shear zone at 7.2m-8.1m; transition to competent footwall.',
      },
    ],
    signOff: {
      contractorName: '',
      contractorDate: nowStr,
      contractorDesignation: '',
      pmcName: '',
      pmcDate: nowStr,
      pmcDesignation: '',
      clientName: '',
      clientDate: nowStr,
      clientDesignation: '',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Benchmark Borehole #3: Deep Cavern Intake (Basalt & Amphibolite)
 */
export function createBenchmarkCavernBorehole(): BoreholeRecord {
  const nowStr = new Date().toISOString().split('T')[0];
  return {
    id: 'bh-tunnel-cavern-03',
    boreholeId: 'BH-03',
    projectName: 'Underground Powerhouse & Cavern Complex',
    tunnelName: 'Headrace Intake Tunnel #01',
    chainageLabel: 'Ch. 0+450',
    collarElevation: 1610.0,
    coordinates: {
      northing: '2,851,200.40 m N',
      easting: '418,940.60 m E',
      elevation: '1,610.00 m a.s.l.',
    },
    inclinationDeg: -90,
    azimuthDeg: 0,
    drillingMethod: 'Wireline Diamond Core (Triple Tube HQ3)',
    coreDiameter: 'HQ3 (61.1 mm)',
    drillingContractor: 'Alpha Geotechnical Drilling Consortium',
    pmcConsultant: 'Arup & Partners International Geotechnics',
    clientEmployer: 'National Highway & Infrastructure Authority',
    loggedBy: '',
    reviewedBy: '',
    startDate: nowStr,
    completionDate: nowStr,
    waterTableDepth: 8.5,
    runs: [
      {
        id: 'bh3-run-1',
        runNumber: 1,
        depthFrom: 0.0,
        depthTo: 3.0,
        runLength: 3.0,
        coreRecovered: 2.85,
        soundPiecesOver10cm: 2.4,
        tcrPercent: 95.0,
        rqdPercent: 80.0,
        rqdRating: 'Good',
        lithology: 'Basalt',
        lithologyColor: '#64748B',
        weathering: 'W2',
        strengthGrade: 'R5',
        fractureFrequency: 2,
        coreBoxNumber: 1,
        discontinuitiesDescription: 'Columnar cooling joints, tight calcite infill',
        remarks: 'Portal bench excavation level',
      },
      {
        id: 'bh3-run-2',
        runNumber: 2,
        depthFrom: 3.0,
        depthTo: 6.0,
        runLength: 3.0,
        coreRecovered: 3.0,
        soundPiecesOver10cm: 2.9,
        tcrPercent: 100.0,
        rqdPercent: 96.7,
        rqdRating: 'Excellent',
        lithology: 'Basalt',
        lithologyColor: '#64748B',
        weathering: 'W1',
        strengthGrade: 'R5',
        fractureFrequency: 1,
        coreBoxNumber: 1,
        discontinuitiesDescription: 'Massive dense crystalline basalt, closed pristine joints',
        remarks: 'Very high competence rock mass',
      },
      {
        id: 'bh3-run-3',
        runNumber: 3,
        depthFrom: 6.0,
        depthTo: 9.0,
        runLength: 3.0,
        coreRecovered: 3.0,
        soundPiecesOver10cm: 2.85,
        tcrPercent: 100.0,
        rqdPercent: 95.0,
        rqdRating: 'Excellent',
        lithology: 'Amphibolite',
        lithologyColor: '#475569',
        weathering: 'W1',
        strengthGrade: 'R5',
        fractureFrequency: 1,
        coreBoxNumber: 2,
        discontinuitiesDescription: 'Foliated metamorphic contact, healed epidote veins',
        remarks: 'Cavern crown horizon verified',
      },
      {
        id: 'bh3-run-4',
        runNumber: 4,
        depthFrom: 9.0,
        depthTo: 12.0,
        runLength: 3.0,
        coreRecovered: 3.0,
        soundPiecesOver10cm: 2.95,
        tcrPercent: 100.0,
        rqdPercent: 98.3,
        rqdRating: 'Excellent',
        lithology: 'Amphibolite',
        lithologyColor: '#475569',
        weathering: 'W1',
        strengthGrade: 'R6',
        fractureFrequency: 0,
        coreBoxNumber: 2,
        discontinuitiesDescription: 'Completely intact core cylinders > 1.2m continuous',
        remarks: 'Extremely strong rock mass (UCS > 220 MPa)',
      },
    ],
    photos: [
      {
        id: 'bh3-photo-1',
        boxNumber: 1,
        depthFrom: 0.0,
        depthTo: 6.0,
        photoUrl: '',
        photoTitle: 'Core Box #01 (0.00m to 6.00m) - Dense Basalt',
        takenAt: nowStr,
        condition: 'Wet',
        notes: 'Pristine massive basalt cores with excellent recovery and sound cylinders.',
      },
    ],
    signOff: {
      contractorName: '',
      contractorDate: nowStr,
      contractorDesignation: '',
      pmcName: '',
      pmcDate: nowStr,
      pmcDesignation: '',
      clientName: '',
      clientDate: nowStr,
      clientDesignation: '',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns the complete set of 3 standard benchmark geotechnical boreholes
 */
export function getAllBenchmarkBoreholes(): BoreholeRecord[] {
  return [
    createFieldBorelogReferenceExample(),
    createBenchmarkFaultZoneBorehole(),
    createBenchmarkCavernBorehole(),
  ];
}

/**
 * Duplicate an existing borehole record to quickly spin up the next hole
 */
export function duplicateBoreholeRecord(source: BoreholeRecord, nextBoreholeId: string): BoreholeRecord {
  const nowStr = new Date().toISOString().split('T')[0];
  return {
    ...source,
    id: `bh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    boreholeId: nextBoreholeId,
    startDate: nowStr,
    completionDate: nowStr,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    strataLayers: (source.strataLayers || []).map((st, i) => ({
      ...st,
      id: `st-${Date.now()}-${i + 1}`,
    })),
    sptTests: (source.sptTests || []).map((sp, i) => ({
      ...sp,
      id: `spt-${Date.now()}-${i + 1}`,
    })),
    runs: source.runs.map((r, i) => ({
      ...r,
      id: `run-${Date.now()}-${i + 1}`,
    })),
    photos: source.photos.map((p, i) => ({
      ...p,
      id: `photo-${Date.now()}-${i + 1}`,
      takenAt: nowStr,
    })),
  };
}

/**
 * Export borehole records to formatted JSON string
 */
export function exportBoreholesToJSON(records: BoreholeRecord[]): string {
  return JSON.stringify(
    {
      version: '1.0',
      exportType: 'Geotechnical_Borehole_Registry_Archive',
      exportedAt: new Date().toISOString(),
      recordCount: records.length,
      boreholes: records,
    },
    null,
    2
  );
}

/**
 * Trigger client-side JSON download of boreholes
 */
export function downloadBoreholeJSONFile(records: BoreholeRecord[], filename?: string): void {
  const jsonContent = exportBoreholesToJSON(records);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  triggerSafeBlobDownload(
    blob,
    filename || `Geotechnical_Core_Logs_Backup_${new Date().toISOString().split('T')[0]}.json`
  );
}

/**
 * Export all continuous runs from given boreholes into standard CSV format for GIS/CAD/Excel
 */
export function exportRunsToCSV(records: BoreholeRecord[]): string {
  const headers = [
    'Borehole_ID',
    'Project_Name',
    'Tunnel_Name',
    'Chainage',
    'Collar_Elevation_m',
    'Inclination_Deg',
    'Azimuth_Deg',
    'Run_Number',
    'Depth_From_m',
    'Depth_To_m',
    'Run_Length_m',
    'Core_Recovered_m',
    'TCR_Percent',
    'Sound_Pieces_100mm_m',
    'RQD_Percent',
    'RQD_Rating',
    'Lithology',
    'Weathering_Grade',
    'Strength_Grade',
    'Fracture_Frequency_per_m',
    'Core_Box_Number',
    'Discontinuities_Remarks',
  ];

  const rows: string[] = [headers.join(',')];

  records.forEach((bh) => {
    bh.runs.forEach((r) => {
      const cleanRemarks = `"${(r.remarks || r.discontinuitiesDescription || '').replace(/"/g, '""')}"`;
      rows.push(
        [
          `"${bh.boreholeId}"`,
          `"${bh.projectName.replace(/"/g, '""')}"`,
          `"${(bh.tunnelName || '').replace(/"/g, '""')}"`,
          `"${(bh.chainageLabel || '').replace(/"/g, '""')}"`,
          bh.collarElevation || 0,
          bh.inclinationDeg,
          bh.azimuthDeg,
          r.runNumber,
          r.depthFrom.toFixed(2),
          r.depthTo.toFixed(2),
          r.runLength.toFixed(2),
          r.coreRecovered.toFixed(2),
          r.tcrPercent.toFixed(1),
          r.soundPiecesOver10cm.toFixed(2),
          r.rqdPercent.toFixed(1),
          `"${r.rqdRating}"`,
          `"${r.lithology.replace(/"/g, '""')}"`,
          `"${r.weathering}"`,
          `"${r.strengthGrade}"`,
          r.fractureFrequency || 0,
          `"${r.coreBoxNumber}"`,
          cleanRemarks,
        ].join(',')
      );
    });
  });

  return rows.join('\r\n');
}

/**
 * Trigger client-side CSV download
 */
export function downloadRunsCSVFile(records: BoreholeRecord[], filename?: string): void {
  const csvContent = exportRunsToCSV(records);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerSafeBlobDownload(
    blob,
    filename || `Geotechnical_Core_Runs_${new Date().toISOString().split('T')[0]}.csv`
  );
}

/**
 * Validate and import boreholes from JSON string
 */
export function importBoreholesFromJSON(jsonStr: string): { success: boolean; records: BoreholeRecord[]; message: string } {
  try {
    const parsed = JSON.parse(jsonStr);
    let rawList: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && Array.isArray(parsed.boreholes)) {
      rawList = parsed.boreholes;
    } else {
      return { success: false, records: [], message: 'JSON format invalid: expected an array of boreholes or a backup container.' };
    }

    const validated: BoreholeRecord[] = [];
    for (const item of rawList) {
      if (item && typeof item === 'object' && 'boreholeId' in item) {
        const bh = item as BoreholeRecord;
        if (!bh.id) bh.id = `bh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        if (!Array.isArray(bh.runs)) bh.runs = [];
        if (!Array.isArray(bh.strataLayers)) bh.strataLayers = [];
        if (!Array.isArray(bh.sptTests)) bh.sptTests = [];
        if (!Array.isArray(bh.photos)) bh.photos = [];
        if (!bh.signOff) {
          bh.signOff = {
            contractorName: '',
            contractorDate: '',
            contractorDesignation: '',
            pmcName: '',
            pmcDate: '',
            pmcDesignation: '',
            clientName: '',
            clientDate: '',
            clientDesignation: '',
          };
        }
        validated.push(bh);
      }
    }

    if (validated.length === 0) {
      return { success: false, records: [], message: 'No valid geotechnical borehole records found in the uploaded file.' };
    }

    return {
      success: true,
      records: validated,
      message: `Successfully validated and parsed ${validated.length} borehole log(s).`,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { success: false, records: [], message: `Failed to parse JSON file: ${errorMsg}` };
  }
}

/**
 * Storage diagnostics and capacity metrics
 */
export function calculateStorageUsage(): {
  usedBytes: number;
  formattedSize: string;
  percentageOfLimit: number;
  boreholeCount: number;
  runCount: number;
  photoCount: number;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || '[]';
    const usedBytes = new Blob([raw]).size;
    const records: BoreholeRecord[] = JSON.parse(raw);
    const boreholeCount = Array.isArray(records) ? records.length : 0;
    let runCount = 0;
    let photoCount = 0;
    if (Array.isArray(records)) {
      records.forEach((b) => {
        runCount += b.runs?.length || 0;
        photoCount += b.photos?.length || 0;
      });
    }
    const maxLimitBytes = 5 * 1024 * 1024; // Standard 5MB localStorage threshold
    const percentageOfLimit = Math.min(100, Math.round((usedBytes / maxLimitBytes) * 100));

    let formattedSize = `${usedBytes} B`;
    if (usedBytes >= 1024 * 1024) {
      formattedSize = `${(usedBytes / (1024 * 1024)).toFixed(2)} MB`;
    } else if (usedBytes >= 1024) {
      formattedSize = `${(usedBytes / 1024).toFixed(1)} KB`;
    }

    return {
      usedBytes,
      formattedSize,
      percentageOfLimit,
      boreholeCount,
      runCount,
      photoCount,
    };
  } catch {
    return {
      usedBytes: 0,
      formattedSize: '0 KB',
      percentageOfLimit: 0,
      boreholeCount: 0,
      runCount: 0,
      photoCount: 0,
    };
  }
}

