// ============================================================================
// ESWA UNDERGROUND MINING & EXPLORATION SUITE — TYPES & SCHEMAS
// Hardrock Stope Mapping, Vein Grade Control & Exploration Core Logging
// ============================================================================

import {
  MiningExcavationType,
  MiningMethodType,
  MineralizedVeinRecord,
  FaceChannelSampleRecord,
  LaubscherMrmrParameters,
  MathewsStabilityParameters,
} from './tunnel';

export type MiningCommodity =
  | 'Gold (Au)'
  | 'Copper (Cu)'
  | 'Silver (Ag)'
  | 'Zinc (Zn)'
  | 'Lead (Pb)'
  | 'Nickel (Ni)'
  | 'Iron Ore (Fe)'
  | 'Platinum Group (PGM)'
  | 'Lithium (Li)'
  | 'Polymetallic Complex';

export interface MiningProjectItem {
  id: string; // e.g. "PRJ-MIN-001"
  projectName: string;
  mineName: string;
  miningCompany: string;
  mineSiteLocation: string;
  primaryCommodity: MiningCommodity;
  secondaryCommodity?: string;
  gradeUnits: 'g/t' | '%' | 'ppm' | 'oz/t';
  mineCoordinateSystem: string;
  mineDatumLevelMrl: number; // e.g. 1000mRL
  responsibleGeologist: string;
  activeMiningMethod: MiningMethodType;
  createdAt: string;
  updatedAt: string;
  isArchived?: boolean;
}

// ----------------------------------------------------------------------------
// UNDERGROUND SURFACES & GEOLOGICAL VECTOR FEATURES
// ----------------------------------------------------------------------------

export type MiningSurfaceType =
  | 'DEVELOPMENT_FACE'
  | 'LEFT_WALL'
  | 'RIGHT_WALL'
  | 'BACKS_CROWN'
  | 'STOPE_SURFACE'
  | 'PLAN_VIEW'
  | 'SECTION_3D';

export type MiningGeologicalFeatureType =
  | 'LITH_CONTACT'
  | 'ORE_BOUNDARY'
  | 'VEIN'
  | 'FAULT'
  | 'JOINT'
  | 'SHEAR'
  | 'FOLIATION'
  | 'ALTERATION_HALO'
  | 'BRECCIA'
  | 'DYKE'
  | 'GOUGE'
  | 'CHANNEL_CUT';

export interface MiningGeologicalPoint {
  x: number; // Local metric coordinates (meters from bottom-left corner of surface)
  y: number;
}

export interface MiningGeologicalFeature {
  id: string;
  surfaceType: MiningSurfaceType;
  featureType: MiningGeologicalFeatureType;
  geometryType: 'POLYLINE' | 'POLYGON' | 'POINT';
  points: MiningGeologicalPoint[];
  name: string;
  colorHex: string;
  strokeWidth?: number;
  fillOpacity?: number;
  dipDeg?: number;
  dipDirectionDeg?: number;
  strikeDeg?: number;
  trueThicknessM?: number;
  apparentThicknessM?: number;
  lithologyCode?: string;
  mineralogyNotes?: string;
  roughness?: string;
  infill?: string;
  waterInflow?: 'DRY' | 'DAMP' | 'DRIPPING' | 'FLOWING';
  visible: boolean;
  isSpline?: boolean;
  drawTool?: 'PENCIL' | 'SPL' | 'POLYLINE';
  author?: string;
  createdAt?: string;
}

export interface MiningPhotoCalibration {
  imageUrl: string;
  scalePixelsPerMeter: number;
  originX: number; // canvas pixel offset
  originY: number;
  opacity: number;
  rotationDeg: number;
  widthM: number;
  heightM: number;
  isCalibrated: boolean;
  calibrationPoints?: { px: number; py: number; mx: number; my: number }[];
}

export interface MiningSurfaceRecord {
  surfaceType: MiningSurfaceType;
  features: MiningGeologicalFeature[];
  photo?: MiningPhotoCalibration;
  mappingNotes?: string;
  mappedBy?: string;
  surveyDate?: string;
}

export type MiningStopeShape =
  | 'd_arch'
  | 'horseshoe'
  | 'rectangular_flat'
  | 'shanty'
  | 'gothic_arch'
  | 'custom_parametric'
  | 'dxf_import';

export interface MiningLocationItem {
  id: string; // e.g. "LOC-HW-DRV-04"
  projectId: string;
  locationName: string; // e.g. "HW-DRV-04"
  mineLevel: string; // e.g. "Level 620 mRL"
  levelElevationMrl: number;
  excavationType: MiningExcavationType;
  miningMethod: MiningMethodType;
  oreBodyName: string;
  targetCutoffGrade: number;
  stopeShape: MiningStopeShape;
  stopeWidthM: number;
  stopeHeightM: number;
  wallHeightM: number;
  crownRadiusM?: number;
  customRoofShape?: MiningStopeShape;
  headingDriveAzimuthDeg: number;
  customProfilePoints?: MiningGeologicalPoint[];
  createdAt: string;
  updatedAt: string;
}

export interface MiningStopeItem {
  id: string; // e.g. "STP-620-HW-04"
  projectId: string;
  locationId?: string;
  stopeOrDriftId: string; // e.g. "HW-DRV-04"
  mineLevel: string; // e.g. "Level 620 mRL"
  levelElevationMrl: number;
  excavationType: MiningExcavationType;
  miningMethod: MiningMethodType;
  oreBodyName: string;
  targetCutoffGrade: number; // e.g. 2.50 g/t
  faceName?: string; // e.g. "Cut #15" or "Face CH 125.4m"
  chainageFromM?: number; // e.g. 122.2m
  chainageToM?: number; // e.g. 125.4m
  currentHeadingRdChainage: string; // e.g. "Cut #14" or "CH 125.4m"
  blastPullMeters: number;
  stopeWidthM: number;
  stopeHeightM: number;
  stopeShape?: MiningStopeShape;
  customRoofShape?: MiningStopeShape;
  wallHeightM?: number;
  crownRadiusM?: number;
  headingDriveAzimuthDeg?: number;
  faceInclinationDeg?: number;
  customProfilePoints?: MiningGeologicalPoint[];
  mappingMode?: 'FIELD_SKETCH' | 'PHOTOGRAMMETRY';
  dxfRawData?: string;
  hangingwallDipDeg: number;
  footwallDipDeg: number;
  oreSpecificGravity: number;
  wasteSpecificGravity: number;
  // Geological and grade control mapping data
  veins: MineralizedVeinRecord[];
  channelSamples: FaceChannelSampleRecord[];
  features?: MiningGeologicalFeature[];
  surfaces?: Partial<Record<MiningSurfaceType, MiningSurfaceRecord>>;
  activeSurfaceType?: MiningSurfaceType;
  mrmr?: LaubscherMrmrParameters;
  mathews?: MathewsStabilityParameters;
  facePhotoUrl?: string;
  muckDestinationVerdict?: 'MILL' | 'LOW_GRADE_STOCKPILE' | 'WASTE_DUMP' | 'AWAITING_INPUT';
  dilutedGradeCalculated?: number;
  dilutionPercentCalculated?: number;
  responsibleGeologist: string;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------------
// EXPLORATION & PRODUCTION CORE LOGGING SCHEMAS
// ----------------------------------------------------------------------------

export interface MiningCoreBoxPhoto {
  id: string;
  boxNumber: number;
  fromDepth: number;
  toDepth: number;
  condition: 'Wet' | 'Dry' | 'Natural';
  imageUrl: string;
  caption?: string;
  dateTaken: string;
}

export interface MiningCoreLogSignOff {
  contractorRepName: string;
  contractorDesignation: string;
  contractorCompany: string;
  contractorDate: string;
  contractorSignatureUrl?: string;
  consultantRepName: string;
  consultantDesignation: string;
  consultantCompany: string;
  consultantDate: string;
  consultantSignatureUrl?: string;
  clientRepName: string;
  clientDesignation: string;
  clientCompany: string;
  clientDate: string;
  clientSignatureUrl?: string;
  remarks?: string;
}

export interface MiningCoreRun {
  id?: string;
  runNumber: number;
  fromDepthM: number;
  toDepthM: number;
  drilledLengthM: number;
  recoveredLengthM: number;
  coreRecoveryPercent: number; // e.g. 96.5% (TCR)
  solidCoreLengthRqdM: number;
  rqdPercent: number; // e.g. 82%
  fracturesPerMeter: number;
  pointLoadIs50Mpa: number; // Point Load Index
  lithology: string; // e.g. "Basalt / Quartz Vein / Sulfides"
  lithologyColor?: string;
  rockStrength?: string; // ISRM R0-R6
  alteration: string; // e.g. "Moderate Silicification + Chlorite"
  alterationIntensity?: number; // 1 to 5
  mineralization: string; // e.g. "Disseminated Pyrite (3-5%) + Galena"
  sulfidePercent?: number;
  oreZoneCategory?: 'WASTE' | 'LOW_GRADE' | 'MEDIUM_GRADE' | 'HIGH_GRADE';
  veinDensityPerM: number;
  structureType: 'BEDDING' | 'JOINT' | 'FAULT' | 'SHEAR' | 'VEIN' | 'FOLIATION';
  structureDipToCoreAxisDeg: number; // Alpha angle (0-90°)
  betaAngleDeg?: number; // Beta angle (0-360° from BOH line)
  jointRoughness?: string;
  jointAlteration?: string;
  infilling?: string;
  waterCondition?: string;
  weatheringGrade: 'FRESH' | 'SLIGHT' | 'MODERATE' | 'HIGH' | 'COMPLETE';
  boxNumber?: number;
  sampleId?: string;
  qaqcType?: 'REGULAR' | 'CRM_STANDARD' | 'COARSE_BLANK' | 'DUPLICATE';
  assayGradeAu?: number;
  assayGradeCu?: number;
  specificGravity?: number;
  coreBoxPhotoUrl?: string;
  geologistNotes?: string;
}

export interface CoreStructureObservation {
  id: string;
  depthM: number;
  structureType: 'BEDDING' | 'FOLIATION' | 'JOINT' | 'SHEAR' | 'FAULT' | 'VEIN' | 'BRECCIA';
  alphaDeg: number; // angle to core axis (0-90°)
  betaDeg: number; // circumference angle from BOH orientation line (0-360°)
  calculatedTrueDipDeg: number;
  calculatedTrueDipDirDeg: number;
  roughness: 'Rough Undulating' | 'Smooth Planar' | 'Slickensided' | 'Stepped';
  infill: string; // e.g. "Quartz / Pyrite", "Clay Gouge", "Calcite"
  apertureMm: number;
  notes?: string;
}

export interface DrillHoleSurveyStation {
  depthM: number;
  dipDeg: number; // e.g. -60° (negative down)
  azimuthDeg: number; // e.g. 090° (True North or Mine Grid)
  calculatedEastingM?: number;
  calculatedNorthingM?: number;
  calculatedElevationMrl?: number;
  surveyMethod?: 'REFLEX_GYRO' | 'CAMTEQ' | 'MAGNETIC_SINGLE_SHOT' | 'COLLAR_DESIGN';
}

export interface RcChipInterval {
  fromDepthM: number;
  toDepthM: number;
  sampleWeightKg: number;
  moistureCondition: 'DRY' | 'MOIST' | 'WET';
  lithologyCode: string;
  primaryRockName: string;
  alterationStyle: string;
  visualSulfidePercent: number;
  sampleQuality: 'HIGH_INTEGRITY' | 'POSSIBLE_CYCLONE_LOSS' | 'WET_CONTAMINATION_RISK';
}

export interface MiningAssayInterval {
  sampleId: string; // e.g. "KD-ASSAY-1042"
  fromDepthM: number;
  toDepthM: number;
  intervalLengthM: number;
  primaryAssayGrade: number; // e.g. 5.84 g/t Au
  primaryGradeUnit: string;
  secondaryAssayGrade?: number; // e.g. 1.25 % Cu
  secondaryGradeUnit?: string;
  specificGravityEstimated: number;
  qaqcCategory: 'NORMAL_SAMPLE' | 'CRM_STANDARD' | 'COARSE_BLANK' | 'PULP_DUPLICATE';
  qaqcPass: boolean;
  assayLaboratory: string;
  certificateNumber?: string;
}

export type ExplorationStructuralSymbol =
  | 'BEDDING'
  | 'CLEAVAGE'
  | 'FOLIATION'
  | 'FAULT_SHEAR'
  | 'BRECCIA'
  | 'BROKEN_CORE'
  | (string & {});

export type ExplorationMinAltSymbol =
  | 'DISSEMINATED'
  | 'MASSIVE'
  | 'PERVASIVE_ALTERATION'
  | 'NARROW_VEIN'
  | 'VISIBLE_GOLD'
  | 'INCREASE_ALTERATION'
  | (string & {});

export type ExplorationLegendGlyph =
  | 'BEDDING'
  | 'CLEAVAGE'
  | 'FOLIATION'
  | 'FAULT_SHEAR'
  | 'BRECCIA'
  | 'BROKEN_CORE'
  | 'DISSEMINATED'
  | 'MASSIVE'
  | 'PERVASIVE_ALTERATION'
  | 'NARROW_VEIN'
  | 'VISIBLE_GOLD'
  | 'INCREASE_ALTERATION'
  | 'STOCKWORK'
  | 'BANDED_LAYER'
  | 'COLOR_SWATCH'
  | 'STAR_MINERAL'
  | 'NODULE_BLEB';

export interface ExplorationLegendItem {
  id: string;
  column: 'LEFT' | 'RIGHT';
  label: string;
  glyph: ExplorationLegendGlyph;
  colorHex?: string;
}

export interface ExplorationAssayColumn {
  key: string;       // e.g. 'Au', 'RptAu', 'As', 'Cu', 'Zn', 'Pb', 'Ag', 'Ni', 'Fe'
  label: string;     // Bottom column header e.g. 'Au', 'Cu', 'Zn'
  subLabel?: string; // Optional top sub-header e.g. 'RPT.' or '%'
  unit?: string;     // 'ppm' | '%' | 'ppb'
}

export type MineralExplorationProfileId =
  | 'GOLD_OROGENIC'
  | 'COPPER_PORPHYRY'
  | 'BASE_METALS_VMS'
  | 'NICKEL_ULTRAMAFIC'
  | 'IRON_BIF'
  | 'LITHIUM_PEGMATITE'
  | 'CUSTOM';

export interface ExplorationMeterSplit {
  id: string;
  fromDepthM: number;
  toDepthM: number;
  coreRecoveryPercent: number | null; // Often grouped or per-run / 1m e.g. 100
  rqdPercent: number | null; // e.g. 58, 38, 44 ...
  sampleNo?: string; // e.g. "51", "52", "53"
  assayAuPpm?: number | null; // legacy Au ppm
  assayRptAuPpm?: number | null; // legacy Rpt. Au ppm
  assayAsPpm?: number | null; // legacy As ppm
  assayValues?: Record<string, number | null>; // dynamic multi-element assay values
  lithStrucSymbols: ExplorationStructuralSymbol[];
  lithDipDeg?: number; // visual dip angle (0-90°) for bedding/foliation/cleavage trace
  faultTag?: string; // e.g. "F"
  minAltText?: string; // e.g. "CHLORITIC", "CHLORITE"
  minAltColorHex?: string; // e.g. "#d9f99d", "#fde047", "#fca5a5"
  minAltSymbols: ExplorationMinAltSymbol[];
  totalSulphidePercent?: number | null; // 0-100% plotted on 0-40+ stepped graphic log
  summaryCode?: string; // e.g. "Gs", "G", "F(Q)", "F"
  isSummaryFaultBand?: boolean; // Renders solid black band in SUMMARY LOG
  recoveryGroupLabel?: string; // Optional explicit recovery span label e.g. "100"
}

export interface ExplorationCoreSketchBlock {
  depthM: number;
  title?: string; // defaults to "SKETCH CORE AT <depthM> M"
  imageDataUrl?: string; // Canvas PNG data URL drawn or uploaded by user
  presetKind?: 'MP_DDH_152_64M'; // Optional sharp SVG vector preset
  captionLabels?: string[];
}

export interface ExplorationGeologyNoteBlock {
  id: string;
  fromDepthM: number;
  toDepthM: number;
  noteText?: string; // Free-form descriptive geology prose
  assemblageFormula?: string; // Boxed yellow label e.g. "Po 80 Py 20 Trace Asp Trace Sl"
  assemblageDepthM?: number; // Optional vertical anchor inside [fromDepthM, toDepthM]
  structuralReading?: string; // Boxed structural attitude e.g. "S0 75° to 185°"
  structuralDepthM?: number; // Optional vertical anchor inside [fromDepthM, toDepthM]
  showTopDivider?: boolean;
  showBottomDivider?: boolean;
  showExtentArrow?: boolean;
  coreSketch?: ExplorationCoreSketchBlock;
}

export interface MiningDrillHoleRecord {
  id: string; // e.g. "DH-KD-042"
  projectId: string;
  holeId: string; // e.g. "DDH-KD-042" or "MP DDH 152"
  holeType: 'DIAMOND_CORE_DDH' | 'REVERSE_CIRCULATION_RC' | 'UNDERGROUND_PROD_HOLE';
  collarEasting: number;
  collarNorthing: number;
  collarElevationMrl: number;
  collarDipDeg: number; // e.g. -60°
  collarAzimuthDeg: number; // e.g. 090°
  totalDrilledDepthM: number; // e.g. 150.0m
  coreDiameter: 'PQ' | 'HQ' | 'HQ3' | 'NQ' | 'NQ2' | 'BQ' | 'RC_CHIPS';
  drillingMethod?: string;
  drillingContractor: string;
  explorationConsultant?: string;
  miningCompany?: string;
  drillingRigModel: string;
  startDate: string;
  completionDate?: string;
  loggedBy: string;
  purpose: 'EXPLORATION' | 'RESOURCE_INFILL' | 'GRADE_CONTROL' | 'GEOTECHNICAL_STABILITY';
  targetOreZone: string;
  cutOffGrade?: number;
  primaryGradeUnit?: string;
  // Exploration 1:100 Sheet Report Header & Strip Metadata
  organizationName?: string; // e.g. "RGC EXPLORATION PTY LTD"
  projectName?: string; // e.g. "MOUNT PORTER"
  prospectName?: string; // e.g. "10400 NORTH"
  sheetLogDate?: string; // e.g. "11th JULY 1992"
  samplePrefix?: string; // e.g. "G802"
  sheetNumberOverride?: number; // Optional sheet # override (e.g. Sheet 4 of 5)
  totalSheetsOverride?: number;
  orientedCoreFromM?: number | null; // e.g. 66
  sheetRemarks?: string;
  geostatNote?: string;
  mineralProfile?: MineralExplorationProfileId;
  assayHeaderUnit?: string; // e.g. "P.P.M." or "% / P.P.M."
  assayColumns?: ExplorationAssayColumn[];
  legendItems?: ExplorationLegendItem[];
  meterSplits?: ExplorationMeterSplit[];
  geologyNoteBlocks?: ExplorationGeologyNoteBlock[];
  runs: MiningCoreRun[];
  assayIntervals: MiningAssayInterval[];
  coreBoxPhotos?: MiningCoreBoxPhoto[];
  signOff?: MiningCoreLogSignOff;
  surveyStations?: DrillHoleSurveyStation[];
  structuralObservations?: CoreStructureObservation[];
  rcChipIntervals?: RcChipInterval[];
  overallRecoveryPercent: number;
  overallRqdPercent: number;
  significantInterceptsSummary: string; // e.g. "12.5m @ 5.4 g/t Au from 48.0m"
  createdAt: string;
  updatedAt: string;
}


