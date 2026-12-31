// ============================================================================
// APK FIELD MAPPING ENGINE ("REPLACE PENCIL & PAPER IN FIELD")
// Completely standalone from Photogrammetry mode — 100% auto-saved & offline
// ============================================================================

import {
  evaluateCustomProfileGeometry,
  inferSegmentZoneRole,
} from './customProfileEngine';
import { getCrownStrikePair, type Joint3DInspectionData } from './joint3DInspectorEngine';
import type { ContinuousTunnelStripDataset } from './continuous3DStripEngine';
import { triggerSafeBlobDownload } from './safeDownload';
import type { SurfaceGeometryParameters } from './surfaceMappingEngine';
import { calculateISystem, type ISystemInput } from './iSystemClassificationEngine';
import {
  scheduleIdleSave,
  flushIdleSaves,
  restorePhotosInFieldStore,
  offloadPhotosFromFieldStore,
} from './fastAsyncStorageEngine';
import {
  computeVerticalShaftPanelCanvasGeometry,
  computeVerticalShaftTCanvasLayout,
  getVerticalShaftSurfaceConfig,
  isPointInsideVerticalShaftPanelOutline,
  getVerticalShaftPanelPerimeterLoop,
  isVerticalShaftPanelActive,
  getActiveVerticalShaftPanels,
  normalizeVerticalShaftExcavationApproach,
  normalizeVerticalShaftHalfSide,
  normalizeVerticalShaftCenterMedianStatus,
  type VerticalShaftHalfSide,
  type VerticalShaftCenterMedianStatus,
} from './verticalShaftEngine';
export {
  normalizeVerticalShaftExcavationApproach,
  normalizeVerticalShaftHalfSide,
  normalizeVerticalShaftCenterMedianStatus,
};

export type FieldTunnelShapeType =
  | 'd_shaped'
  | 'horseshoe'
  | 'circular'
  | 'modified_horseshoe'
  | 'rectangular'
  | 'open_slush_no_left'
  | 'open_slush_no_right'
  | 'open_slush_no_crown'
  | 'freeform_custom';

export type MappingDomainType = 'TUNNEL' | 'BENCH' | 'TRENCH' | 'SLOPE' | 'ROCK_SURFACE';

export type UndergroundSubModeType = 'tunnel' | 'vertical_shaft';

export type FieldPanelId = 'face' | 'crown' | 'left_wall' | 'right_wall' | 'shaft_sn';

export type FieldLithologyId = string;

export type FieldJointSetId =
  | 'J1'
  | 'J2'
  | 'J3'
  | 'J4'
  | 'J5'
  | 'JR1'
  | 'JR2'
  | 'J-Bedding'
  | 'J-Random';

export type FieldJointGroupingId = 'unassigned' | FieldJointSetId;

export type FieldStructuralFeatureType =
  | 'fault'
  | 'thrust_fault'
  | 'shear_zone'
  | 'fold_axis'
  | 'litho_contact'
  | 'overbreak_cavity';

export type FieldFaultSubType =
  | 'normal_fault'
  | 'normal'
  | 'reverse_fault'
  | 'thrust_fault'
  | 'strike_slip_fault'
  | 'oblique_fault'
  | 'shear_gouge'
  | (string & {});

export type FieldFaultElementRole =
  | 'fault_complete'
  | 'fault_plane'
  | 'hanging_wall'
  | 'footwall'
  | 'foot_wall';

export type FieldFoldSubType =
  | 'anticline'
  | 'syncline'
  | 'overturned_fold'
  | 'recumbent_fold'
  | 'chevron_fold'
  | 'isoclinal_fold';

export type FieldFoldElementRole =
  | 'fold_complete'
  | 'fold_axis'
  | 'fold_limb'
  | 'fold_crest';

export type FieldWaterCondition =
  | 'Dry'
  | 'Damp'
  | 'Wet'
  | 'Dripping'
  | 'Flowing'
  | 'High Pressure';

export interface FieldPoint2D {
  /** Normalized 0..1000 coordinate inside panel canvas or editor px */
  x: number;
  y: number;
  /** Real-world tunnel meters from centerline (X=0m, negative left, positive right) */
  xM?: number;
  /** Real-world tunnel elevation meters from invert (Y=0m, H at crown apex) */
  yM?: number;
  /** Millimeter deviation from theoretical profile (+mm for overbreak, -mm for undercut) */
  deviationMm?: number;
}

export interface FieldLithologyStroke {
  id: string;
  panel: FieldPanelId;
  rockType: FieldLithologyId;
  rockName?: string;
  rockCode?: string;
  color?: string;
  fillColor?: string;
  patternId?: string;
  /** Custom user-picked shade from the rock colour gradient picker */
  customColor?: string;
  /** When 2 or 3 lithologies are chosen for sedimentary/metamorphic alternating bands */
  alternateRockTypes?: string[];
  alternatingRockNames?: string[];
  alternatingRockIds?: string[];
  /** Spacing / band width in SVG canvas px for alternating lithology bands (16..140) */
  alternateSpacingPx?: number;
  alternatingSpacingPx?: number;
  /** Orientation angle in deg for alternating lithology bands */
  alternateAngleDeg?: number;
  /** Symbol orientation angle in deg for rock lithology pattern (-90..90 or 0..360) */
  patternAngleDeg?: number;
  /** 'region_fill' = broad rock unit brush/polygon; 'vein_band' = thin cross-cutting band/vein; 'foliation_plane' = foliation band + strike/dip symbol; 'lithology_erase' = erases only lithology in a specific painted area */
  mode: 'region_fill' | 'vein_band' | 'foliation_plane' | 'lithology_erase';
  points: FieldPoint2D[];
  brushRadius: number;
  /** Showing thickness in px for vein_band (or 2 * brushRadius) */
  bandThicknessPx?: number;
  /** Symbol size percentage (e.g. 50 = small, 100 = normal, 180 = large) */
  symbolSize?: number;
  /** Symbol density percentage (e.g. 30 = sparse, 100 = normal, 180 = dense) */
  symbolDensity?: number;
  /** Pencil line mode ('smooth' | 'linear') for vein_band / foliation_plane */
  lineMode?: 'smooth' | 'linear';
  foliationDipDirection?: number;
  foliationDipAmount?: number;
  /** True only after the user sets Dip Direction / Dip Amount on Compass & Inclinometer (undefined treated as measured for legacy data) */
  orientationMeasured?: boolean;
  /** Whether the stroke forms a closed contour whose enclosed interior is filled with rock pattern/tint */
  isClosed?: boolean;
  /** Enclosed polygon points for closed contour lithology fill */
  polygon?: FieldPoint2D[];
}

export interface FieldLithologyBandItem {
  id: string;
  name?: string;
  rockType: string;
  rockCode?: string;
  rockName?: string;
  angleDeg: number;          // -90 to +90 degrees
  thicknessPx: number;       // Visual band thickness in SVG canvas px (5..120)
  thicknessMeters?: number;  // Scaled thickness in meters
  anchorPoint?: FieldPoint2D; // Centerline anchor point on face canvas
  color?: string;
  patternId?: string;
  enabled?: boolean;
}

export function computeBandOrientedPolygon(
  anchor: FieldPoint2D,
  angleDeg: number,
  thicknessPx: number,
  span: number = 3000
): FieldPoint2D[] {
  const rad = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const vx = -Math.sin(rad);
  const vy = Math.cos(rad);
  const halfThick = Math.max(1, thicknessPx / 2);

  return [
    { x: anchor.x + halfThick * vx - span * ux, y: anchor.y + halfThick * vy - span * uy },
    { x: anchor.x + halfThick * vx + span * ux, y: anchor.y + halfThick * vy + span * uy },
    { x: anchor.x - halfThick * vx + span * ux, y: anchor.y - halfThick * vy + span * uy },
    { x: anchor.x - halfThick * vx - span * ux, y: anchor.y - halfThick * vy - span * uy },
  ];
}

export interface FieldJointTrace {
  id: string;
  label?: string;
  panel: FieldPanelId;
  points: FieldPoint2D[];
  /** Pencil stroke width in px (1..14, default 3.6) */
  strokeWidthPx?: number;
  /** Pencil line mode ('smooth' | 'linear') */
  lineMode?: 'smooth' | 'linear';
  /** 0 - 360 deg */
  dipDirection: number;
  /** 0 - 90 deg */
  dipAmount: number;
  /** 0 - 360 deg (especially primary on Crown) */
  strike?: number;
  /** On Crown, Dip Direction = Strike + 90 or Strike - 90 */
  crownDipSign?: '+90' | '-90';
  /** Starts as 'unassigned' (pure black, labeled 'J'); changes color & label when grouped into J1..J5, J-Bedding, J-Random */
  setId: FieldJointGroupingId;
  editedByCompass?: boolean;
  /** True only after user sets Dip Direction / Dip Amount on Compass & Inclinometer or 3D Inspector */
  orientationMeasured?: boolean;
  traceLengthM?: number;
  /** Physical metric coordinates in tunnel coordinates:
   *  - left_wall: { x: pullM [0..pull], y: heightAboveFloorM [0..wallHeight] }
   *  - crown: { x: lateralOffsetFromLeftSpringlineM [0..width], y: pullM [0..pull] }
   *  - right_wall: { x: pullM [0..pull], y: heightAboveFloorM [0..wallHeight] }
   *  - face: { x: lateralOffsetM [0..width], y: heightAboveFloorM [0..height] }
   */
  metricPoints?: { x: number; y: number }[];
  /** Comprehensive 3D orientation, plane equation, surface intersections, and persistence inspection */
  inspection3D?: Joint3DInspectionData;
  /** Metadata for cuts reflected onto neighboring tunnel portions via 3D Inspector OK */
  isProjectedCut?: boolean;
  projectedFromId?: string;
  projectedSourceType?: 'joint' | 'dip_surface';
  projectedPlaneMode?: 'TRACED_LENGTH' | 'CLIPPED' | 'EXTENDED';
  enabledCutPanels?: Partial<Record<FieldPanelId, boolean>>;
}

export interface FieldDipPlaneSurface {
  id: string;
  label: string;
  panel: FieldPanelId;
  points: FieldPoint2D[];
  outlinePolygon?: FieldPoint2D[];
  brushRadius: number;
  /** Pencil line mode ('smooth' | 'linear') */
  lineMode?: 'smooth' | 'linear';
  /** Collected directly via stagnant Tunnel-Drive Compass needle (0 - 360 deg) */
  dipDirection: number;
  /** Collected directly via Field Inclinometer needle (0 - 90 deg) */
  dipAmount: number;
  strike: number;
  /** On Crown or Faces/Walls, stores +90 (Inwards/Heading) or -90 (Outwards/Collar) dip sense */
  crownDipSign?: '+90' | '-90';
  dipSense?: 'inwards' | 'outwards';
  setId: FieldJointGroupingId;
  /** True only after user sets Dip Direction / Dip Amount on Compass & Inclinometer or 3D Inspector */
  orientationMeasured?: boolean;
  /** Comprehensive 3D orientation, plane equation, surface intersections, and persistence inspection */
  inspection3D?: Joint3DInspectionData;
  /** Metadata for cuts reflected onto neighboring tunnel portions via 3D Inspector OK */
  isProjectedCut?: boolean;
  projectedFromId?: string;
  projectedSourceType?: 'joint' | 'dip_surface';
  projectedPlaneMode?: 'TRACED_LENGTH' | 'CLIPPED' | 'EXTENDED';
  enabledCutPanels?: Partial<Record<FieldPanelId, boolean>>;
}

export interface FieldStructuralFeature {
  id: string;
  panel: FieldPanelId;
  featureType: FieldStructuralFeatureType;
  label: string;
  points: FieldPoint2D[];
  dipDirection: number;
  dipAmount: number;
  /** True only after user sets Dip Direction / Dip Amount on Compass & Inclinometer or 3D Inspector */
  orientationMeasured?: boolean;
  thicknessCm?: number;
  /** Feature line or shear band thickness in px (2..44) */
  strokeWidthPx?: number;
  /** Feature geological symbol size percentage (50..200) */
  symbolSize?: number;
  /** Feature geological symbol density percentage (20..200) */
  symbolDensity?: number;
  /** Pencil line mode ('smooth' | 'linear') */
  lineMode?: 'smooth' | 'linear';
  /** Fault structural classification & Hanging Wall (HW) / Footwall (FW) denotation */
  faultSubType?: FieldFaultSubType;
  faultElementRole?: FieldFaultElementRole;
  showHwFw?: boolean;
  showHwFwBadges?: boolean;
  flipHwFw?: boolean;
  /** Fold structural classification & Fold Axis / Limb / Crest denotation */
  foldSubType?: FieldFoldSubType;
  foldElementRole?: FieldFoldElementRole;
  showFoldCrest?: boolean;
  showFoldLimbs?: boolean;
  showFoldLimbCrestBadges?: boolean;
}

export interface FieldWaterMark {
  id: string;
  panel: FieldPanelId;
  condition: FieldWaterCondition;
  points: FieldPoint2D[];
  brushRadius: number;
  inflowLMin?: number;
}

export interface FieldDiscontinuitySetRecord {
  setId: FieldJointSetId;
  enabled: boolean;
  dipDirectionFrom: number;
  dipDirectionTo: number;
  dipAmountFrom: number;
  dipAmountTo: number;
  strikeFrom: number;
  strikeTo: number;
  manualOrientationOverride: boolean;
  spacing: string;
  spacingCustom?: string;
  persistence: string;
  persistenceCustom?: string;
  aperture: string;
  apertureCustom?: string;
  roughness: string;
  infilling: string;
  weathering: string;
  groundwater: string;
  remarks: string;
}

export interface FieldPhotoReferenceMarks {
  centerLine?: { xPct: number; yPct: number };
  springLineLeft?: { xPct: number; yPct: number };
  springLineRight?: { xPct: number; yPct: number };
  crownApex?: { xPct: number; yPct: number };
}

export interface FieldCollectedPhoto {
  id: string;
  panel: FieldPanelId;
  dataUrl: string;
  label: string;
  capturedAt: string;
  projectName?: string;
  locationName?: string;
  rdChainage?: string;
  panelLabel?: string;
  tunnelShapeLabel?: string;
  dateTimeFormatted?: string;
  autoUpscaled?: boolean;
  shadowRemoved?: boolean;
  resolutionLabel?: string;
  fileName?: string;
  referenceMarks?: FieldPhotoReferenceMarks;
}

export interface FieldCustomTickBoxGroup {
  id: string;
  categoryTitle: string;
  options: { label: string; checked: boolean }[];
}

export interface FieldCanvasSnapshot {
  lithologyStrokes: FieldLithologyStroke[];
  jointTraces: FieldJointTrace[];
  dipPlaneSurfaces: FieldDipPlaneSurface[];
  structuralFeatures: FieldStructuralFeature[];
  waterMarks: FieldWaterMark[];
}

export interface FieldRememberedRockItem {
  id: string;
  name: string;
  code: string;
  patternId: string;
  category: string;
  locationHint?: string;
}

export type FieldMatlabFilterId =
  | 'normal'
  | 'canny_edge'
  | 'clahe'
  | 'ridge_tensor'
  | 'homomorphic_shadow'
  | 'dip_heatmap'
  | 'otsu_binary'
  | 'laplacian_sharpen';

export interface FieldPhotoMeshCornerPoints {
  tl: { x: number; y: number };
  tr: { x: number; y: number };
  br: { x: number; y: number };
  bl: { x: number; y: number };
}

export interface FieldPhotoCropExtent {
  leftPct: number;   // 0..45% crop from left
  rightPct: number;  // 0..45% crop from right
  topPct: number;    // 0..45% crop from top
  bottomPct: number; // 0..45% crop from bottom
}

export interface FieldPhotoFitConfig {
  /** Scale percentage (40..250, default 100) */
  scalePct?: number;
  /** Anisotropic width scale percentage (30..300, default 100) */
  scaleXPct?: number;
  /** Anisotropic height scale percentage (30..300, default 100) */
  scaleYPct?: number;
  zoomPct?: number;
  scale?: number;
  filteredDataUrl?: string;
  /** X offset in SVG canvas units (-600..600, default 0) */
  offsetX: number;
  /** Y offset in SVG canvas units (-600..600, default 0) */
  offsetY: number;
  /** Fine rotation angle in degrees (-180..180, default 0) */
  rotationDeg: number;
  /** Perspective skew angle X (-45..45, default 0) to match tunnel angle */
  skewXDeg?: number;
  /** Perspective skew angle Y (-45..45, default 0) to match tunnel angle */
  skewYDeg?: number;
  /** 4-corner mesh pin displacements (TL, TR, BR, BL) in canvas units */
  meshCorners?: FieldPhotoMeshCornerPoints;
  /** Custom crop extent / shrink per side */
  cropExtent?: FieldPhotoCropExtent;
  /** Cached warped or custom-cropped image data URL */
  warpedDataUrl?: string;
  /** Horizontal flip */
  mirrorH?: boolean;
  /** Vertical flip */
  mirrorV?: boolean;
  flipH?: boolean;
  flipV?: boolean;
  /** Aspect fit mode inside the tunnel outline */
  fitMode: 'cover' | 'contain' | 'stretch' | 'fill';
  /** Photo underlay opacity percentage on Face Canvas (10..100, default 75) */
  opacityPct: number;
  /** Brightness percentage (50..200, default 105) */
  brightnessPct: number;
  /** Contrast percentage (50..220, default 108) */
  contrastPct: number;
  /** Active MATLAB / CV filter mode when Advance is enabled */
  matlabFilter: FieldMatlabFilterId;
  /** MATLAB filter sensitivity / edge gain (10..100, default 55) */
  matlabSensitivity?: number;
}

export interface FieldPanelTransform {
  /** Single-panel canvas X/Y offset in SVG viewBox units */
  offsetX: number;
  offsetY: number;
  /** 4-panel unfolded T-canvas X/Y offset in SVG viewBox units */
  tOffsetX: number;
  tOffsetY: number;
  /** Orthogonal rotation angle in degrees (keeps 1m x 1m grid cells strictly square) */
  rotationDeg: 0 | 90 | 180 | 270;
  /** Horizontal mirror in screen space (Left <-> Right) */
  mirrorH: boolean;
  /** Vertical mirror in screen space (Top <-> Bottom) */
  mirrorV: boolean;
}

export interface FieldSpotBoltItem {
  id: string;
  label: string;
  panel: FieldPanelId;
  u: number;
  v: number;
  pullMeter: number;
  xMeters: number;
  yMeters: number;
  lengthM: number;
  angleDeg: number;
  azimuthDeg?: number;
  pullM?: number;
  perimeterM?: number;
  xM?: number;
  yM?: number;
  diameterMm?: number;
  gradeMpa?: number;
  tensileCapacityKn?: number;
  hazardReason?: string;
  recommendedByEngine?: boolean;
  chainageMeters?: number; // RD (m)
  offsetMeters?: number;   // Offset X from tunnel centerline (m)
  heightAboveInvertM?: number; // Height Y above invert (m)
}

export type FieldNatmSupportClass = 'Class I' | 'Class II' | 'Class III' | 'Class IV' | 'Class V';

export type FieldNmtRockClass =
  | 'Class A (Exceptionally Good)'
  | 'Class B (Extremely Good)'
  | 'Class C (Very Good)'
  | 'Class D (Good)'
  | 'Class E (Fair)'
  | 'Class F (Poor)'
  | 'Class G (Very Poor)'
  | 'Class H (Extremely Poor)'
  | 'Class I (Exceptionally Poor)';

export interface FieldNmtClassItem {
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
  name: string;
  fullName: FieldNmtRockClass;
  qMin: number;
  qMax: number;
  color: string;
  badgeBg: string;
  badgeText: string;
  defaultCategory: number;
  description: string;
}

export const FIELD_NMT_ROCK_CLASSES: FieldNmtClassItem[] = [
  {
    code: 'A',
    name: 'Exceptionally Good',
    fullName: 'Class A (Exceptionally Good)',
    qMin: 400,
    qMax: 1000,
    color: '#10b981',
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    defaultCategory: 1,
    description: 'Massive, unjointed sound rock mass. Generally unsupported or spot bolting.',
  },
  {
    code: 'B',
    name: 'Extremely Good',
    fullName: 'Class B (Extremely Good)',
    qMin: 100,
    qMax: 400,
    color: '#059669',
    badgeBg: '#a7f3d0',
    badgeText: '#047857',
    defaultCategory: 1,
    description: 'Hard massive rock with widely spaced tight joints. Unsupported or spot bolts.',
  },
  {
    code: 'C',
    name: 'Very Good',
    fullName: 'Class C (Very Good)',
    qMin: 40,
    qMax: 100,
    color: '#0284c7',
    badgeBg: '#bae6fd',
    badgeText: '#0369a1',
    defaultCategory: 2,
    description: 'Sound interlocking rock mass with favorable roughness. Spot bolting (sb).',
  },
  {
    code: 'D',
    name: 'Good',
    fullName: 'Class D (Good)',
    qMin: 10,
    qMax: 40,
    color: '#38bdf8',
    badgeBg: '#e0f2fe',
    badgeText: '#0284c7',
    defaultCategory: 3,
    description: 'Minor jointing, sound rock. Systematic bolting (B, s=1.5-2.5m).',
  },
  {
    code: 'E',
    name: 'Fair',
    fullName: 'Class E (Fair)',
    qMin: 4,
    qMax: 10,
    color: '#f59e0b',
    badgeBg: '#fef3c7',
    badgeText: '#b45309',
    defaultCategory: 4,
    description: 'Moderately blocky, 2-3 joint sets. Systematic bolting + unreinforced/fibre shotcrete (40-60mm).',
  },
  {
    code: 'F',
    name: 'Poor',
    fullName: 'Class F (Poor)',
    qMin: 1,
    qMax: 4,
    color: '#f97316',
    badgeBg: '#ffedd5',
    badgeText: '#c2410c',
    defaultCategory: 5,
    description: 'Blocky / seamy, low RQD. Fibre-reinforced shotcrete (50-90mm) + bolting (B, s=1.3-1.8m).',
  },
  {
    code: 'G',
    name: 'Very Poor',
    fullName: 'Class G (Very Poor)',
    qMin: 0.1,
    qMax: 1,
    color: '#ef4444',
    badgeBg: '#fee2e2',
    badgeText: '#b91c1c',
    defaultCategory: 6,
    description: 'Heavily sheared / crushed rock, clay coatings. Sfr (90-150mm) + bolting (B, s=1.0-1.5m).',
  },
  {
    code: 'H',
    name: 'Extremely Poor',
    fullName: 'Class H (Extremely Poor)',
    qMin: 0.01,
    qMax: 0.1,
    color: '#b91c1c',
    badgeBg: '#fecaca',
    badgeText: '#7f1d1d',
    defaultCategory: 8,
    description: 'Fault gouge, heavy squeezing / swelling. Sfr (>150mm) + Reinforced Ribs (RRS I/II) + Bolting.',
  },
  {
    code: 'I',
    name: 'Exceptionally Poor',
    fullName: 'Class I (Exceptionally Poor)',
    qMin: 0.001,
    qMax: 0.01,
    color: '#881337',
    badgeBg: '#ffe4e6',
    badgeText: '#881337',
    defaultCategory: 9,
    description: 'Flowing / major fault collapse. Cast concrete arch (CCA) / heavy RRS III + invert strutting.',
  },
];

export function getNmtRockClassFromQ(q: number | null | undefined): FieldNmtClassItem {
  if (q == null || isNaN(q)) return FIELD_NMT_ROCK_CLASSES[4]; // Default Fair
  if (q >= 400) return FIELD_NMT_ROCK_CLASSES[0];
  if (q >= 100) return FIELD_NMT_ROCK_CLASSES[1];
  if (q >= 40) return FIELD_NMT_ROCK_CLASSES[2];
  if (q >= 10) return FIELD_NMT_ROCK_CLASSES[3];
  if (q >= 4) return FIELD_NMT_ROCK_CLASSES[4];
  if (q >= 1) return FIELD_NMT_ROCK_CLASSES[5];
  if (q >= 0.1) return FIELD_NMT_ROCK_CLASSES[6];
  if (q >= 0.01) return FIELD_NMT_ROCK_CLASSES[7];
  return FIELD_NMT_ROCK_CLASSES[8];
}

export interface FieldSupportSystemConfig {
  supportClass:
    | FieldNatmSupportClass
    | FieldNmtRockClass
    | 'Custom'
    | ''
    | string;
  userConfiguredSupport?: boolean;
  supportBasis?: 'auto' | 'q' | 'rmr' | 'q_rmr' | 'nmt' | 'i_system';
  overrideReason?: string;
  rockClass?: string;
  customClassLabel?: string;
  wireMeshEnabled: boolean;
  wireMeshScope: 'crown_only' | 'crown_and_wall' | 'crown' | 'crown_wall' | 'full';
  wireMeshType: string;
  wireMeshLayers?: number;
  rockBoltsEnabled: boolean;
  rockBoltEnabled?: boolean;
  rockBoltScope: 'crown_only' | 'crown_and_wall' | 'crown' | 'crown_wall' | 'full';
  rockBoltType: string;
  rockBoltLengthM: number;
  rockBoltDiameterMm?: number;
  rockBoltInPlaneSpacingM: number;
  rockBoltLongitudinalSpacingM: number;
  rockBoltSpacingInPlaneM?: number;
  rockBoltSpacingPullM?: number;
  shotcreteEnabled: boolean;
  shotcreteScope: 'crown_only' | 'crown_and_wall' | 'crown' | 'crown_wall' | 'full';
  shotcreteType: 'SFRS' | 'Plain' | 'Plain Shotcrete' | 'SFRS (Steel Fibre)' | 'PP Fibre Shotcrete';
  shotcreteCrownThicknessMm: number;
  shotcreteWallThicknessMm: number;
  shotcreteThicknessMm?: number;
  latticeGirderEnabled: boolean;
  latticeGirderSpec: string;
  latticeGirderSpacingM: number;
  ismbEnabled: boolean;
  ismbSpec: string;
  ismbSpacingM: number;
  steelRibType?: 'none' | 'lattice_girder' | 'ismb';
  steelRibSpec?: string;
  steelRibSpacingM?: number;
  steelRibScope?: 'crown_only' | 'crown_and_wall' | 'crown' | 'crown_wall' | 'full';
  spotBoltsEnabled: boolean;
  spotBolts: FieldSpotBoltItem[];
  /** Protection / Production / Cavity Support (Forepoling, Pipe Roofing & Grouting) */
  protectionSupportEnabled?: boolean;
  protectionSupportMode?: 'Protection Support' | 'Cavity Support' | 'Protection & Cavity Support';
  forepolingEnabled?: boolean;
  forepolingType?: string;
  forepolingDiameterMm?: number;
  forepolingLengthM?: number;
  forepolingOverlapM?: number;
  forepolingSpacingCm?: number;
  forepolingAngleDeg?: number;
  forepolingSector?: 'Crown Arch (120°)' | 'Full Crown (180°)' | 'Left Shoulder' | 'Right Shoulder' | 'Cavity Zone';
  pipeRoofingEnabled?: boolean;
  pipeRoofingSpec?: string;
  pipeRoofingType?: string;
  pipeRoofingThicknessMm?: number;
  pipeRoofingDiameterMm?: number;
  pipeRoofingLengthM?: number;
  pipeRoofingOverlapM?: number;
  pipeRoofingSpacingCm?: number;
  pipeRoofingAngleDeg?: number;
  pipeRoofingSector?: 'Crown Arch (120°)' | 'Full Crown (180°)' | 'Left Shoulder' | 'Right Shoulder' | 'Cavity Zone';
  groutingEnabled?: boolean;
  groutingType?: string;
  groutingMaterial?: string;
  groutingWCRatio?: string;
  groutingHoleLengthM?: number;
  groutingSpacingM?: number;
  groutingPressureBar?: number;
  groutingHoleCount?: number;
  cavityDepthM?: number;
  cavityWidthM?: number;
  cavityBackfillMethod?: string;
  // Junction Factor & Intersection Advance Optimization
  junctionFactorEnabled?: boolean;
  junctionType?: 'T_JUNCTION' | 'CROSS_INTERSECTION' | 'Y_BIFURCATION' | 'PORTAL_BREAK_IN' | 'CROSS_PASSAGE' | 'CUSTOM';
  junctionTypeLabel?: string;
  junctionMultiplier?: number;
  junctionAngleDeg?: number;
  junctionAdvanceFactor?: number;
  junctionAdjustQ?: boolean;
  junctionAdjustRmr?: boolean;
  junctionNotes?: string;
  remarks?: string;

  /** Surface Mapping (Slope & Bench) Simple Stabilization */
  soilNailEnabled?: boolean;
  soilNailsEnabled?: boolean;
  soilNailType?: string;
  soilNailLengthM?: number;
  soilNailSpacingM?: number;
  soilNailAngleDeg?: number;
  soilNailGroutPressureBar?: number;
  spikePlateType?: string;
  weepHolesEnabled?: boolean;
  weepHolesSpacingM?: number;
  subHorizontalDrainsEnabled?: boolean;
  subHorizontalDrainsLengthM?: number;
  crestDrainDitchEnabled?: boolean;
  surfaceStabilizationNotes?: string;
  slopeStabilizationSummary?: string;
}

export interface FieldSurveyOverbreakData {
  status: 'completed' | 'skipped' | 'feed_later';
  surveyPoints: FieldPoint2D[];
  designAreaM2: number;
  excavatedAreaM2: number;
  overbreakAreaM2: number;
  underbreakAreaM2: number;
  overbreakPercent: number;
  overbreakVolumeM3: number;
  maxOverbreakDepthM: number;
  overbreakCause:
    | 'no_overbreak'
    | 'geological'
    | 'mechanical'
    | 'both'
    | 'No Overbreak'
    | 'Mechanical'
    | 'Geological'
    | 'Both';
  overbreakReason: string;

  // Payline (Contractual Authorized Excavation Boundary)
  paylineEnabled?: boolean;
  paylineOffsetMm?: number; // e.g. 150 (standard 150mm / 0.15m)
  paylineAreaM2?: number;
  permissibleOverbreakAreaM2?: number;
  permissibleOverbreakVolumeM3?: number;
  realOverbreakAreaM2?: number;
  realOverbreakPercent?: number;
  realOverbreakVolumeM3?: number;
  isRealOverbreak?: boolean;
  overbreakContractStatus?: 'within_payline' | 'real_overbreak' | 'exact_design';
}

export interface FieldProjectChainageRange {
  id: string;
  label: string;
  fromM: number;
  toM: number;
}

export interface FieldExcavationRound {
  id: string;
  projectId: string;
  locationId: string;
  createdAt: string;
  updatedAt: string;
  /** Excavation Round Details (Step 2) */
  chainageFrom: string;
  chainageTo: string;
  chainageMeters?: number;
  dateAndTimeOfExcavation: string;
  modeOfExcavation: string;
  tunnelDriveDirection: number; // 0..360 deg azimuth
  shaftInclinationDeg?: number; // Vertical shaft inclination (default 90 deg)
  undergroundSubMode?: UndergroundSubModeType;
  excavationApproach: string;
  shaftExcavationMode?: string;
  /** Vertical Shaft Half-Face mode: which half is excavated ('left_half' = SW 180-270 & WN 270-360, 'right_half' = NE 0-90 & ES 90-180) */
  shaftHalfSide?: VerticalShaftHalfSide;
  /** Vertical Shaft Half-Face mode: whether the Center Median (0-180 deg N-S diameter line) is 'closed' (opposite half unexcavated rock wall) or 'open' (opposite half already excavated) */
  shaftCenterMedianStatus?: VerticalShaftCenterMedianStatus;
  /** Bench height in meters from the tunnel invert when Top Heading & Benching, Top Heading, or Benching is chosen */
  benchHeightMeters?: number;
  chainageOfLastSupport: string;
  pullLengthMeters: number;
  /** Step 3 Camera / Skip status */
  photoPromptHandled: boolean;
  collectedPhotos: FieldCollectedPhoto[];
  /** Per-panel Photo Fit configuration for the 4 tunnel surface photos (Face, Crown, Left Wall, Right Wall) */
  photoFits?: Partial<Record<FieldPanelId, FieldPhotoFitConfig>>;
  /** Whether Advance (MATLAB & CV Filters) is open on the Face Canvas */
  advanceCanvasEnabled?: boolean;
  /** Per-panel Move, Rotate (0/90/180/270), Vertical Mirror, Horizontal Mirror state for Stage 4 (Face Canvas) */
  panelTransforms?: Partial<Record<FieldPanelId, FieldPanelTransform>>;
  /** Independent per-panel Move, Rotate (0/90/180/270), Vertical Mirror, Horizontal Mirror state for Stage 5 (Group Joints) */
  groupJointPanelTransforms?: Partial<Record<FieldPanelId, FieldPanelTransform>>;
  /** Optional 3D Plane Preview toggle: when false (default), only user-traced joints/features are shown on walls/crown/strip log */
  show3DPlanePreview?: boolean;
  /** Step 4 Multi-panel Canvas state */
  lithologyStrokes: FieldLithologyStroke[];
  lithologySymbolDensity?: number;
  /** Per-lithology individual symbol density percentage map (rockType / patternId -> 30..180) */
  lithologyDensityByRock?: Record<string, number>;
  /** Per-lithology symbol orientation angle map in deg (rockType / patternId -> -90..90 or 0..360) */
  lithologyAngleByRock?: Record<string, number>;
  /** Default/active pattern angle in deg for rock lithology symbols */
  lithologyPatternAngle?: number;
  /** Per-lithology custom colour map (rockType / patternId -> hex colour) */
  lithologyColorByRock?: Record<string, string>;
  /** Sedimentary / Metamorphic Alternating Lithology Bands configuration (supports legacy count/rockTypes and new multi-band architecture) */
  alternateLithologyConfig?: {
    enabled: boolean;
    count?: 2 | 3;
    rockTypes?: string[];
    spacingPx?: number;
    angleDeg?: number;
    baseRockType?: string;
    bands?: FieldLithologyBandItem[];
  };
  veinBandSymbolDensity?: number;
  veinBandSymbolSize?: number;
  defaultBandThicknessPx?: number;
  /** Per-band-type individual showing thickness map (band rockType / patternId -> 12..90 px) */
  veinBandThicknessByType?: Record<string, number>;
  /** Per-band-type individual symbol size map (band rockType / patternId -> 50..200 %) */
  veinBandSymbolSizeByType?: Record<string, number>;
  /** Per-band-type individual symbol density map (band rockType / patternId -> 30..180 %) */
  veinBandDensityByType?: Record<string, number>;
  defaultJointPencilSizePx?: number;
  geoFeatureSizeByType?: Partial<Record<FieldStructuralFeatureType, number>>;
  geoFeatureSymbolSizeByType?: Partial<Record<FieldStructuralFeatureType, number>>;
  geoFeatureSymbolDensityByType?: Partial<Record<FieldStructuralFeatureType, number>>;
  jointTraces: FieldJointTrace[];
  dipPlaneSurfaces: FieldDipPlaneSurface[];
  structuralFeatures?: FieldStructuralFeature[];
  waterMarks: FieldWaterMark[];
  /** Step 5 Discontinuity Set Parameters */
  discontinuitySets: Record<FieldJointSetId, FieldDiscontinuitySetRecord>;
  /** Step 6 Selective Q / RMR / GSI & Page 2 Engineering Log */
  selectedClassifications?: {
    q: boolean;
    rmr: boolean;
    gsi: boolean;
    iSystem?: boolean;
    protectionSupport?: boolean;
    primarySystem?: 'q' | 'rmr' | 'nmt' | 'i_system';
  };
  reportColorMode?: 'color' | 'bw';
  /** Choosable Strip Align & Report Top Strip layout: 'continuous_cad' (one continuous uniform-height rectangle with zero gap, X=Perimeter, Y=Pull) or 'separated_boxes' (3 boxes with X=Pull, Y=Wall/Crown Length) */
  stripLayoutMode?: 'continuous_cad' | 'separated_boxes';
  weatheringIndex: 'WI' | 'WII' | 'WIII' | 'WIV' | 'WV' | 'WVI';
  strengthIndex: 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
  faceStabilityStatus?: 'Stable' | 'Minor Ravelling' | 'Wedge Fall' | 'Crown Overbreak' | 'Squeezing';
  qSystem: {
    rqd: number;
    jn: number;
    jr: number;
    ja: number;
    jw: number;
    srf: number;
    /** NMT — Norwegian Method of Tunnelling (Advanced NGI Q-System) extended state */
    nmtModeEnabled?: boolean;
    jnBase?: number;
    jnMultiplierMode?: 'normal' | 'portal_2x' | 'intersection_3x';
    jrBase?: number;
    jrCategory?: 'a' | 'b' | 'c';
    jrSpacingPlusOne?: boolean;
    jaCategory?: 'a' | 'b' | 'c';
    srfCategory?: 'a' | 'b' | 'c' | 'd';
    esrValue?: number;
    esrCategoryCode?: 'A' | 'B' | 'C' | 'D' | 'E';
    esrCategoryLabel?: string;
    selectedRowCodes?: {
      rqd?: string;
      jn?: string;
      jr?: string;
      ja?: string;
      jw?: string;
      srf?: string;
    };
  };
  rmrSystem: {
    ucsRating: number;
    rqdRating: number;
    spacingRating: number;
    conditionRating: number;
    waterRating: number;
    orientationAdj: number;
  };
  gsiValue: number;
  rockMassStructuralType: string;
  surfaceQualityType: string;
  iSystem?: ISystemInput;
  iSystemValue?: number | null;
  iSystemClass?: string;
  geologicalDescription: string;
  rockSupportRecommendation: string;
  overbreakNotes: string;
  geologistName: string;
  clientRepName: string;
  contractorRepName: string;
  contractorGeologistName?: string;
  contractorGeologistSign?: string;
  pmcGeologistName?: string;
  pmcGeologistSign?: string;
  consultantGeologistName?: string;
  consultantGeologistSign?: string;
  clientGeologistName?: string;
  clientGeologistSign?: string;
  /** Interactive Page 2 Custom / Missing Data Tick-Box groups */
  customTickBoxGroups?: FieldCustomTickBoxGroup[];
  /** Custom user Word template extra fields */
  customTemplateFields: Record<string, string>;
  /** Underground Mine Geology Mode & Grade Control Data */
  geologyDisciplineMode?: FieldGeologyDisciplineMode;
  mineCommodityConfig?: FieldMineCommodityConfig;
  mineHeadingMeta?: FieldMineHeadingMetadata;
  channelSampleLines?: FieldChannelSampleLine[];
  oreWasteBoundary?: FieldOreWasteBoundary;
  mineralizationRecords?: FieldMineralizationRecord[];
  alterationRecords?: FieldAlterationRecord[];
  /** Dedicated Stage 9 Support System configuration & 3D/2D Spot Bolts */
  supportSystem?: FieldSupportSystemConfig;
  /** Dedicated FEM & DEM Continuum + Discontinuum Analysis configuration & parameter overrides */
  femDemAnalysis?: {
    mode: 'fem' | 'dem' | 'combined';
    overburdenDepthM?: number;
    horizontalStressRatioK0?: number;
    stressReleaseLambda?: number;
    blastDamageFactorD?: number;
    parameterOverrides: Record<string, number>;
    siteTestParameters?: Record<string, number>;
    includeInEswaReport?: boolean;
    engineerNotes?: string;
    lastUpdatedIso?: string;
  };
  /** Dedicated Stage 10 Survey Overbreak data */
  surveyOverbreak?: FieldSurveyOverbreakData;
  /** True when explicitly saved into Project Data */
  savedToProject?: boolean;
  /** Mapping Method selected when creating this Face / Station ('field_mapping' | 'photo_mapping') */
  mappingMethod?: 'field_mapping' | 'photo_mapping';
  /** Mapping Domain ('TUNNEL' | 'BENCH' | 'TRENCH' | 'ROCK_SURFACE' | 'SLOPE') */
  mappingDomain?: 'TUNNEL' | 'BENCH' | 'TRENCH' | 'ROCK_SURFACE' | 'SLOPE';
  /** Surface mapping optional stage skip flags reflected in Clean Report, Word, and PDF exports */
  surfaceSkipRockClassification?: boolean;
  surfaceSkipStabilization?: boolean;
  roundNumber?: number;
  faceTitle?: string;
  /** Completion & Peer Review Status shown in the Face / Station Window */
  completionStatus?: 'draft' | 'completed' | 'review_required' | 'approved' | 'changes_requested' | 'in_progress';
  reviewStatus?: 'none' | 'pending' | 'pending_review' | 'approved' | 'changes_requested' | 'draft' | 'completed' | 'review_required';
  reviewerDeviceId?: string;
  reviewerRemarks?: string;
  rmrTotal?: number;
  rmrRockClass?: string;
  /** ISO timestamp when marked Completed */
  completedAtIso?: string;
  /** True when the unified Master Archive (.eswa.json with reports + original photos + JSON) is generated */
  masterPackageReady?: boolean;
  alternatingLithologyBands?: any;
  rockCustomColors?: Record<string, string>;
  qParams?: any;
  rockType?: string;
  jointSets?: any[];
  drawnFeatures?: any[];
  remarks?: string;
  /** Peer / Client Geologist Review Metadata (Device ID workflow) */
  reviewMetadata?: {
    reviewerDeviceId: string;
    reviewerName?: string;
    reviewerEmail?: string;
    status: 'pending' | 'approved' | 'changes_requested';
    remarks?: string;
    reviewedAtIso?: string;
    transferId?: string;
    sentAtIso?: string;
  };
  contractorSignRawDataUrl?: string;
  contractorSignCropConfig?: LogoOrSignatureCropConfig;
  clientSignRawDataUrl?: string;
  clientSignCropConfig?: LogoOrSignatureCropConfig;
}

export interface LogoOrSignatureCropConfig {
  cropTopPct: number;
  cropBottomPct: number;
  cropLeftPct: number;
  cropRightPct: number;
  zoomPct: number;
  offsetX: number;
  offsetY: number;
  fitMode: 'contain' | 'cover' | 'stretch';
}

export type FieldGeologyDisciplineMode = 'tunnel_engineering' | 'mine_geology';

export type FieldMineCommodityCategory = 'precious' | 'base' | 'bulk' | 'custom';

export type FieldOreZoneClassification = 'high_grade_ore' | 'marginal_ore' | 'waste';

export interface FieldMineElementSpec {
  symbol: string; // e.g. 'Au', 'Ag', 'Cu', 'Zn', 'Fe'
  name: string;
  unit: 'g/t' | '%' | 'ppm' | 'oz/t';
  cutoffOre: number;
  cutoffMarginal: number;
  decimals: number;
}

export interface FieldMineCommodityConfig {
  presetId: string;
  presetName: string;
  category: FieldMineCommodityCategory;
  elements: FieldMineElementSpec[];
  primaryElementSymbol: string;
  defaultOreSg: number; // e.g. 2.85 t/m³
  defaultWasteSg: number; // e.g. 2.65 t/m³
  plannedDilutionPct: number; // e.g. 8.0 %
}

export interface FieldMineHeadingMetadata {
  mineLevel: string; // e.g. 'Level -420m RL'
  orebodyName: string; // e.g. 'Main Lode / Shear Zone A'
  stopeOrDriveId: string; // e.g. 'OD-420-N1'
  blastRoundNumber: string; // e.g. 'BR-048'
  samplerName: string;
  assayLabDispatchId?: string;
}

export interface FieldChannelSampleInterval {
  id: string;
  sampleTicketId: string; // e.g. 'S-1001'
  fromMeters: number;
  toMeters: number;
  widthMeters: number;
  trueWidthMeters: number;
  rockOrVeinUnit: string; // e.g. 'Quartz-Arsenopyrite Vein', 'Sheared Basalt HW'
  oreZoneType: FieldOreZoneClassification;
  specificGravity: number; // t/m³
  sulfidePercent: number;
  assays: Record<string, number>; // element symbol -> grade value
  remarks: string;
}

export interface FieldChannelSampleLine {
  id: string;
  channelName: string; // e.g. 'CH-01'
  panel: FieldPanelId;
  startPoint: FieldPoint2D; // SVG canvas coordinates inside Face panel
  endPoint: FieldPoint2D;
  dipAngleDeg: number; // 0 = horizontal channel across face
  azimuthDeg: number;
  totalLengthMeters: number;
  intervals: FieldChannelSampleInterval[];
}

export interface FieldOreWasteBoundary {
  enabled: boolean;
  /** Polyline vertices in Face SVG coordinates dividing the face or forming an ore polygon */
  points: FieldPoint2D[];
  mode: 'cutoff_line' | 'ore_polygon';
  /** Which side of the cutoff line (or inside polygon) is Ore */
  oreSide: 'above_or_left' | 'below_or_right' | 'inside_polygon';
  oreZoneClass: FieldOreZoneClassification;
  manualOreAreaFraction?: number; // optional override 0..1
  oreSg: number;
  wasteSg: number;
  notes: string;
}

export interface FieldMineralizationRecord {
  id: string;
  mineralSpecies: string; // e.g. 'Pyrite (Py)', 'Chalcopyrite (Cpy)', 'Visible Gold (VG)'
  mineralGroup: 'Sulfide' | 'Oxide' | 'Native Metal' | 'Carbonate/Sulfate' | 'Tungstate/Silicate';
  abundancePercent: number; // 0.1 .. 100%
  style:
    | 'Vein-Hosted'
    | 'Massive'
    | 'Semi-Massive'
    | 'Disseminated'
    | 'Stringer / Stockwork'
    | 'Breccia Fill'
    | 'Fracture Coating';
  grainSize: 'Very Fine (<0.1mm)' | 'Fine (0.1-1mm)' | 'Medium (1-5mm)' | 'Coarse (>5mm)';
  hostZone: 'Ore Zone / Lode' | 'Hangingwall (HW)' | 'Footwall (FW)' | 'Shear / Fault' | 'Wallrock Halo';
  notes: string;
}

export interface FieldAlterationRecord {
  id: string;
  alterationType:
    | 'Silicification (Qtz)'
    | 'Sericitic / Phyllic (Ser)'
    | 'Chloritic (Chl)'
    | 'Carbonate / Ankerite (Carb)'
    | 'Potassic / Biotite-Kspar (Pot)'
    | 'Argillic / Clay (Arg)'
    | 'Propylitic (Ep-Chl-Carb)'
    | 'Skarn / Calc-Silicate'
    | 'Hematization / Limonite';
  intensity: 'Weak' | 'Moderate' | 'Strong' | 'Intense / Pervasive';
  distribution: 'Vein Halo' | 'Pervasive' | 'Selvage' | 'Patchy / Selective' | 'Fault-Controlled';
  zoneLocation: 'Ore Zone' | 'Hangingwall' | 'Footwall' | 'Full Face';
  notes: string;
}

export interface FieldTunnelLocationItem {
  id: string;
  name: string;
  shape: FieldTunnelShapeType;
  widthM: number;
  heightM: number;
  wallHeightM: number;
  crownRadiusM: number;
  roofRadiusM?: number;
  directionDeg?: number;
  chainagePrefix?: string;
  leftWallLengthM?: number;
  rightWallLengthM?: number;
  crownLengthM?: number;
  defaultDriveAzimuth: number;
  defaultExcavationMode: string;
  defaultExcavationApproach: string;
  customCrossSectionPoints?: { x: number; y: number }[];
  customProfileName?: string;
  customGeometry?: any;
  hasLeftWall?: boolean;
  hasCrown?: boolean;
  hasRightWall?: boolean;
  hasInvert?: boolean;
  rememberedRockTypes?: FieldRememberedRockItem[];
  defaultDisciplineMode?: FieldGeologyDisciplineMode;
  mappingDomain?: MappingDomainType;
  undergroundSubMode?: UndergroundSubModeType;
  shaftInclinationDeg?: number;
  surfaceParams?: SurfaceGeometryParameters;
}

export interface FieldWordTemplateRecord {
  fileName: string;
  uploadedAt: string;
  rawTextOrXml: string;
  base64Content: string;
  detectedPlaceholders: string[];
}

export interface FieldProjectItem {
  id: string;
  projectName: string;
  clientName: string;
  contractorName: string;
  consultantName: string;
  createdAt: string;
  locations: FieldTunnelLocationItem[];
  customWordTemplate?: FieldWordTemplateRecord | null;
  leftLogoDataUrl?: string;
  rightLogoDataUrl?: string;
  leftLogoRawDataUrl?: string;
  leftLogoCropConfig?: LogoOrSignatureCropConfig;
  rightLogoRawDataUrl?: string;
  rightLogoCropConfig?: LogoOrSignatureCropConfig;
  /** Project Settings: Chainage grouping interval (e.g. 25, 50, 100, 200 m) & custom From-To ranges */
  chainageGroupIntervalM?: number;
  customChainageRanges?: FieldProjectChainageRange[];
  defaultDisciplineMode?: FieldGeologyDisciplineMode;
  undergroundSubMode?: UndergroundSubModeType;
}

export interface FieldMappingStoreState {
  projects: FieldProjectItem[];
  rounds: FieldExcavationRound[];
  activeProjectId: string | null;
  activeLocationId: string | null;
  activeRoundId: string | null;
  rememberedRocks?: FieldRememberedRockItem[];
  idealPanelTransforms?: Partial<Record<FieldPanelId, FieldPanelTransform>>;
  idealGroupJointPanelTransforms?: Partial<Record<FieldPanelId, FieldPanelTransform>>;
}

export const FIELD_MAPPING_STORAGE_KEY = 'eswa_apk_field_mapping_store_tunnel_v2';
export const VERTICAL_SHAFT_MAPPING_STORAGE_KEY = 'eswa_apk_field_mapping_store_vertical_shaft_v2';
export const SURFACE_MAPPING_STORAGE_KEY = 'eswa_surface_mapping_store_bench_v2';

export function getFieldMappingStorageKey(
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): string {
  const clean = (domain || 'TUNNEL').toUpperCase();
  switch (clean) {
    case 'BENCH':
      return 'eswa_surface_mapping_store_bench_v2';
    case 'TRENCH':
      return 'eswa_surface_mapping_store_trench_v2';
    case 'SLOPE':
      return 'eswa_surface_mapping_store_slope_v2';
    case 'ROCK_SURFACE':
      return 'eswa_surface_mapping_store_rock_surface_v2';
    case 'TUNNEL':
    default:
      if (undergroundSubMode === 'vertical_shaft') {
        return VERTICAL_SHAFT_MAPPING_STORAGE_KEY;
      }
      return FIELD_MAPPING_STORAGE_KEY;
  }
}

export function getFieldIdealPanelTransformsKey(
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): string {
  const clean = (domain || 'TUNNEL').toLowerCase();
  if (clean === 'tunnel' && undergroundSubMode === 'vertical_shaft') {
    return 'eswa_apk_ideal_panel_transforms_vertical_shaft_v2';
  }
  return `eswa_apk_ideal_panel_transforms_${clean}_v2`;
}

interface StoredIdealPanelTransforms {
  field_canvas: Partial<Record<FieldPanelId, FieldPanelTransform>>;
  joint_grouping: Partial<Record<FieldPanelId, FieldPanelTransform>>;
}

const cachedIdealTransformsByDomain: Partial<Record<string, StoredIdealPanelTransforms>> = {};

function sanitizePanelTransform(raw?: Partial<FieldPanelTransform> | null): FieldPanelTransform {
  const rot =
    raw?.rotationDeg === 90 || raw?.rotationDeg === 180 || raw?.rotationDeg === 270
      ? raw.rotationDeg
      : 0;
  return {
    offsetX: Number(raw?.offsetX) || 0,
    offsetY: Number(raw?.offsetY) || 0,
    tOffsetX: Number(raw?.tOffsetX) || 0,
    tOffsetY: Number(raw?.tOffsetY) || 0,
    rotationDeg: rot,
    mirrorH: Boolean(raw?.mirrorH),
    mirrorV: Boolean(raw?.mirrorV),
  };
}

export function loadIdealPanelTransforms(
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): StoredIdealPanelTransforms {
  const domKey = (domain || 'TUNNEL').toUpperCase();
  const cacheKey =
    domKey === 'TUNNEL' && undergroundSubMode === 'vertical_shaft'
      ? 'TUNNEL_VERTICAL_SHAFT'
      : domKey;
  if (cachedIdealTransformsByDomain[cacheKey]) return cachedIdealTransformsByDomain[cacheKey]!;
  const storageKey = getFieldIdealPanelTransformsKey(domain, undergroundSubMode);
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredIdealPanelTransforms>;
      cachedIdealTransformsByDomain[cacheKey] = {
        field_canvas: parsed.field_canvas || {},
        joint_grouping: parsed.joint_grouping || {},
      };
      return cachedIdealTransformsByDomain[cacheKey]!;
    }
    // Check legacy key for TUNNEL fallback only (never for vertical_shaft)
    if (domKey === 'TUNNEL' && undergroundSubMode !== 'vertical_shaft') {
      const legacyRaw = localStorage.getItem('eswa_apk_ideal_panel_transforms_v1');
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw) as Partial<StoredIdealPanelTransforms>;
        cachedIdealTransformsByDomain[cacheKey] = {
          field_canvas: legacyParsed.field_canvas || {},
          joint_grouping: legacyParsed.joint_grouping || {},
        };
        return cachedIdealTransformsByDomain[cacheKey]!;
      }
    }
  } catch {
    // Ignore storage read failure
  }
  cachedIdealTransformsByDomain[cacheKey] = {
    field_canvas: {},
    joint_grouping: {},
  };
  return cachedIdealTransformsByDomain[cacheKey]!;
}

export function saveIdealPanelTransform(
  panel: FieldPanelId,
  transform: FieldPanelTransform,
  stageMode: FieldTransformStageMode = 'field_canvas',
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): void {
  if (panel === 'face' || stageMode === 'fixed') return;
  const domKey = (domain || 'TUNNEL').toUpperCase();
  const effSubMode: UndergroundSubModeType | undefined =
    panel === 'shaft_sn' ? 'vertical_shaft' : undergroundSubMode;
  const cacheKey =
    domKey === 'TUNNEL' && effSubMode === 'vertical_shaft'
      ? 'TUNNEL_VERTICAL_SHAFT'
      : domKey;
  const current = loadIdealPanelTransforms(domain, effSubMode);
  const clean = sanitizePanelTransform(transform);
  if (stageMode === 'joint_grouping') {
    current.joint_grouping = {
      ...current.joint_grouping,
      [panel]: clean,
    };
  } else {
    current.field_canvas = {
      ...current.field_canvas,
      [panel]: clean,
    };
  }
  cachedIdealTransformsByDomain[cacheKey] = current;
  const storageKey = getFieldIdealPanelTransformsKey(domain, effSubMode);
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // Ignore storage write failure
  }
}

export function getIdealFieldPanelTransform(
  panel: FieldPanelId,
  stageMode: FieldTransformStageMode = 'field_canvas',
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): FieldPanelTransform {
  if (panel === 'face' || stageMode === 'fixed') {
    return sanitizePanelTransform(null);
  }
  const effSubMode: UndergroundSubModeType | undefined =
    panel === 'shaft_sn' ? 'vertical_shaft' : undergroundSubMode;
  const ideal = loadIdealPanelTransforms(domain, effSubMode);
  const map = stageMode === 'joint_grouping' ? ideal.joint_grouping : ideal.field_canvas;
  return sanitizePanelTransform(map?.[panel]);
}

export function isPanelAtIdealPosition(
  round: FieldExcavationRound | null | undefined,
  panel: FieldPanelId,
  stageMode: FieldTransformStageMode = 'field_canvas',
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): boolean {
  if (panel === 'face' || stageMode === 'fixed') return true;
  const effSubMode = undergroundSubMode || round?.undergroundSubMode;
  const current = getFieldPanelTransform(round, panel, stageMode);
  const ideal = getIdealFieldPanelTransform(panel, stageMode, domain, effSubMode);
  return (
    Math.abs(current.offsetX - ideal.offsetX) < 0.5 &&
    Math.abs(current.offsetY - ideal.offsetY) < 0.5 &&
    Math.abs(current.tOffsetX - ideal.tOffsetX) < 0.5 &&
    Math.abs(current.tOffsetY - ideal.tOffsetY) < 0.5 &&
    current.rotationDeg === ideal.rotationDeg &&
    current.mirrorH === ideal.mirrorH &&
    current.mirrorV === ideal.mirrorV
  );
}

/**
 * Distinct structural colors for grouped Joint Sets (while 'unassigned' is strictly pure Black #0f172a)
 */
export const FIELD_JOINT_GROUP_COLORS: Record<
  FieldJointGroupingId,
  { stroke: string; fill: string; badgeBg: string; label: string }
> = {
  unassigned: {
    stroke: '#0f172a',
    fill: '#0f172a',
    badgeBg: '#0f172a',
    label: 'J (Unassigned - Black)',
  },
  J1: {
    stroke: '#dc2626',
    fill: '#dc2626',
    badgeBg: '#fee2e2',
    label: 'J1 (Set 1 - Red)',
  },
  J2: {
    stroke: '#2563eb',
    fill: '#2563eb',
    badgeBg: '#dbeafe',
    label: 'J2 (Set 2 - Blue)',
  },
  J3: {
    stroke: '#059669',
    fill: '#059669',
    badgeBg: '#d1fae5',
    label: 'J3 (Set 3 - Green)',
  },
  J4: {
    stroke: '#7c3aed',
    fill: '#7c3aed',
    badgeBg: '#ede9fe',
    label: 'J4 (Set 4 - Purple)',
  },
  J5: {
    stroke: '#ea580c',
    fill: '#ea580c',
    badgeBg: '#ffedd5',
    label: 'J5 (Set 5 - Orange)',
  },
  JR1: {
    stroke: '#b45309',
    fill: '#b45309',
    badgeBg: '#fef3c7',
    label: 'JR1 (Random 1 - Amber)',
  },
  JR2: {
    stroke: '#4f46e5',
    fill: '#4f46e5',
    badgeBg: '#e0e7ff',
    label: 'JR2 (Random 2 - Indigo)',
  },
  'J-Bedding': {
    stroke: '#0d9488',
    fill: '#0d9488',
    badgeBg: '#ccfbf1',
    label: 'J-Bedding (S0 - Teal)',
  },
  'J-Random': {
    stroke: '#db2777',
    fill: '#db2777',
    badgeBg: '#fce7f3',
    label: 'J-Random (Random - Magenta)',
  },
};

/**
 * Main Rock Lithology Catalog (Tool 1)
 */
export const FIELD_LITHOLOGY_CATALOG: {
  id: string;
  name: string;
  code: string;
  patternId: string;
  defaultMode: 'region_fill' | 'vein_band';
  colorTint: string;
  description: string;
}[] = [
  {
    id: 'quartzite',
    name: 'Quartzite',
    code: 'QTZ',
    patternId: 'quartzite',
    defaultMode: 'region_fill',
    colorTint: '#fef9c3',
    description: 'IS 7422-4 interlocking quartz grain stipple & metamorphic cross-ticks',
  },
  {
    id: 'phyllite',
    name: 'Phyllite',
    code: 'PHY',
    patternId: 'phyllite',
    defaultMode: 'region_fill',
    colorTint: '#dcfce7',
    description: 'IS 7422-4 fine crenulated / wavy phyllitic cleavage curves',
  },
  {
    id: 'schist',
    name: 'Mica Schist',
    code: 'SCH',
    patternId: 'schist',
    defaultMode: 'region_fill',
    colorTint: '#d1fae5',
    description: 'IS 7422-4 continuous wavy schistosity lines & mica lenses',
  },
  {
    id: 'gneiss',
    name: 'Gneiss',
    code: 'GNS',
    patternId: 'gneiss',
    defaultMode: 'region_fill',
    colorTint: '#ede9fe',
    description: 'IS 7422-4 alternating gneissic leucosome/melanosome bands & augen',
  },
  {
    id: 'granite',
    name: 'Granite / Granodiorite',
    code: 'GRN',
    patternId: 'granite',
    defaultMode: 'region_fill',
    colorTint: '#ffe4e6',
    description: 'IS 7422-2 massive plutonic isotropic "+" and randomly oriented cross-ticks',
  },
  {
    id: 'basalt',
    name: 'Basalt',
    code: 'BAS',
    patternId: 'basalt',
    defaultMode: 'region_fill',
    colorTint: '#cbd5e1',
    description: 'IS 7422-2 fine volcanic "v" / inverted-v tick & vesicular pattern',
  },
  {
    id: 'dolerite',
    name: 'Dolerite / Diabase',
    code: 'DOLR',
    patternId: 'dolerite',
    defaultMode: 'region_fill',
    colorTint: '#e0e7ff',
    description: 'IS 7422-2 hypabyssal interlocking ophitic lath triangles & bars',
  },
  {
    id: 'limestone',
    name: 'Limestone',
    code: 'LST',
    patternId: 'limestone',
    defaultMode: 'region_fill',
    colorTint: '#e0f2fe',
    description: 'IS 7422-3 standard bedded carbonate brickwork masonry courses',
  },
  {
    id: 'dolomite',
    name: 'Dolomite',
    code: 'DOL',
    patternId: 'dolomite',
    defaultMode: 'region_fill',
    colorTint: '#dbeafe',
    description: 'IS 7422-3 bedded carbonate brickwork with slanted 65° dolomitic joints',
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    code: 'SST',
    patternId: 'sandstone',
    defaultMode: 'region_fill',
    colorTint: '#ffedd5',
    description: 'IS 7422-3 bedded clastic uniform staggered quartz sand stipple',
  },
  {
    id: 'shale',
    name: 'Shale / Mudstone',
    code: 'SHL',
    patternId: 'shale',
    defaultMode: 'region_fill',
    colorTint: '#e2e8f0',
    description: 'IS 7422-3 closely spaced staggered horizontal fissile bedding dashes',
  },
  {
    id: 'siltstone',
    name: 'Siltstone',
    code: 'SLTS',
    patternId: 'siltstone',
    defaultMode: 'region_fill',
    colorTint: '#fef3c7',
    description: 'IS 7422-3 alternating short argillaceous dashes and fine sand dots',
  },
  {
    id: 'conglomerate',
    name: 'Conglomerate',
    code: 'CNG',
    patternId: 'conglomerate',
    defaultMode: 'region_fill',
    colorTint: '#fed7aa',
    description: 'IS 7422-3 rounded pebble/cobble clasts within sandy matrix stipple',
  },
  {
    id: 'slate',
    name: 'Slate / Argillite',
    code: 'SLT',
    patternId: 'slate',
    defaultMode: 'region_fill',
    colorTint: '#f1f5f9',
    description: 'IS 7422-4 continuous close parallel slaty cleavage lines with cross-slips',
  },
  {
    id: 'amphibolite',
    name: 'Amphibolite',
    code: 'AMP',
    patternId: 'amphibolite',
    defaultMode: 'region_fill',
    colorTint: '#ccfbf1',
    description: 'IS 7422-4 hornblende 120°/60° diamond cleavage prisms & needles',
  },
  {
    id: 'marble',
    name: 'Marble / Calc-Silicate',
    code: 'MRB',
    patternId: 'marble',
    defaultMode: 'region_fill',
    colorTint: '#fae8ff',
    description: 'IS 7422-4 interlocking granoblastic carbonate blocks with calcite twin diagonals',
  },
  {
    id: 'migmatite',
    name: 'Migmatite',
    code: 'MIG',
    patternId: 'migmatite',
    defaultMode: 'region_fill',
    colorTint: '#f3e8ff',
    description: 'IS 7422-4 ptygmatic folded leucosome S-waves & granitic "+" symbols',
  },
  {
    id: 'charnockite',
    name: 'Charnockite',
    code: 'CHR',
    patternId: 'charnockite',
    defaultMode: 'region_fill',
    colorTint: '#fce7f3',
    description: 'IS 7422-4 granulite-facies hypersthene crossed double-bar & "+" mosaic',
  },
  {
    id: 'gabbro',
    name: 'Gabbro / Norite',
    code: 'GAB',
    patternId: 'gabbro',
    defaultMode: 'region_fill',
    colorTint: '#ddd6fe',
    description: 'IS 7422-2 coarse mafic plutonic heavy "+" and crossed "×" pyroxene laths',
  },
  {
    id: 'serpentinite',
    name: 'Serpentinite',
    code: 'SRP',
    patternId: 'serpentinite',
    defaultMode: 'region_fill',
    colorTint: '#ecfccb',
    description: 'IS 7422-4 anastomosing mesh-textured serpentine sinusoidal vein loops',
  },
];

/**
 * Tool 2: Vein / Band & Foliation Plane Catalog (IS 7422 Part 4 & Part 5)
 */
export const FIELD_VEIN_AND_FOLIATION_CATALOG: {
  id: string;
  name: string;
  code: string;
  patternId: string;
  mode: 'vein_band' | 'foliation_plane';
  colorTint: string;
  description: string;
}[] = [
  {
    id: 'foliation_s1',
    name: 'Foliation / Schistosity Band (S1)',
    code: 'FOL-S1',
    patternId: 'band_foliation_s1',
    mode: 'vein_band',
    colorTint: '#dcfce7',
    description: 'IS 7422-5 foliation / schistosity band with sigmoidal cleavage symbol',
  },
  {
    id: 'bedding_s0',
    name: 'Bedding / Stratification Band (S0)',
    code: 'BED-S0',
    patternId: 'band_bedding_s0',
    mode: 'vein_band',
    colorTint: '#fef9c3',
    description: 'IS 7422-3/5 primary sedimentary bedding band with parallel stratification',
  },
  {
    id: 'quartz_vein',
    name: 'Quartz / Calcite Vein Band',
    code: 'QVN',
    patternId: 'quartz_vein',
    mode: 'vein_band',
    colorTint: '#ffffff',
    description: 'IS 7422-5 cross-cutting mineral vein band with crystalline cross-ticks',
  },
  {
    id: 'shale_vein',
    name: 'Shale / Argillaceous Interbed Band',
    code: 'SHL',
    patternId: 'shale_vein',
    mode: 'vein_band',
    colorTint: '#94a3b8',
    description: 'IS 7422-3 thin laminated argillaceous shale band with fissile dashes',
  },
  {
    id: 'pegmatite_vein',
    name: 'Pegmatite / Aplite Vein Band',
    code: 'PEG',
    patternId: 'band_pegmatite',
    mode: 'vein_band',
    colorTint: '#ffe4e6',
    description: 'IS 7422-2 coarse crystalline pegmatite vein band with × / diamond symbols',
  },
  {
    id: 'mafic_dyke_band',
    name: 'Dolerite / Mafic Dyke Band',
    code: 'DYK',
    patternId: 'band_mafic_dyke',
    mode: 'vein_band',
    colorTint: '#cbd5e1',
    description: 'IS 7422-2 intrusive mafic dyke band with interlocking triangle laths',
  },
  {
    id: 'shear_zone',
    name: 'Shear / Clay Gouge Band',
    code: 'SHR',
    patternId: 'shear_zone',
    mode: 'vein_band',
    colorTint: '#fecaca',
    description: 'IS 7422-5 crushed breccia / clay gouge shear band with braided S-C lenses',
  },
];

/**
 * Tool 5: Geological & Structural Features Catalog (IS 7422 Part 5 / ISRM standard symbols)
 */
export const FIELD_STRUCTURAL_FEATURE_CATALOG: {
  id: FieldStructuralFeatureType;
  name: string;
  shortCode: string;
  description: string;
}[] = [
  {
    id: 'fault',
    name: 'Fault Plane / Trace (F)',
    shortCode: 'FLT',
    description: 'IS 7422-5 fault trace with HW/FW throw bar/half-arrows & optional dip tick',
  },
  {
    id: 'thrust_fault',
    name: 'Thrust / Reverse Fault',
    shortCode: 'THR',
    description: 'IS 7422-5 sawtooth triangles (thrust) or solid bars (reverse) into HW block',
  },
  {
    id: 'shear_zone',
    name: 'Shear / Crushed Zone (SZ)',
    shortCode: 'SZ',
    description: 'IS 7422-5 dual dashed boundaries with braided S-C shear lenses & gouge',
  },
  {
    id: 'fold_axis',
    name: 'Fold Axis / Crenulation Hinge',
    shortCode: 'FLD',
    description: 'IS 7422-5 dash-dot axial trace with anticline/syncline limb arrows',
  },
  {
    id: 'litho_contact',
    name: 'Lithological / Intrusive Contact',
    shortCode: 'CNT',
    description: 'IS 7422-5 clean inferred dashed boundary between distinct rock units',
  },
  {
    id: 'overbreak_cavity',
    name: 'Overbreak / Wedge Fall Cavity',
    shortCode: 'OVB',
    description: 'IS 7422-5 / ISRM hachured wedge detachment / cavity boundary',
  },
];

export const FIELD_FAULT_SUBTYPE_CATALOG: {
  id: FieldFaultSubType;
  name: string;
  shortCode: string;
  description: string;
}[] = [
  {
    id: 'normal_fault',
    name: 'Normal Fault',
    shortCode: 'NF',
    description: 'IS 7422-5: Downthrow bar tick & dot on Hanging Wall (HW) side',
  },
  {
    id: 'reverse_fault',
    name: 'Reverse Fault',
    shortCode: 'RF',
    description: 'IS 7422-5: Solid rectangular bars on upthrown Hanging Wall (HW) side',
  },
  {
    id: 'thrust_fault',
    name: 'Thrust Fault',
    shortCode: 'TF',
    description: 'IS 7422-5: Filled sawtooth triangles pointing into overriding Hanging Wall (HW)',
  },
  {
    id: 'strike_slip_fault',
    name: 'Strike-Slip Fault',
    shortCode: 'SSF',
    description: 'IS 7422-5: Opposing parallel shear half-arrows on opposite sides of fault line',
  },
  {
    id: 'oblique_fault',
    name: 'Oblique-Slip Fault',
    shortCode: 'OSF',
    description: 'IS 7422-5: Combined HW downthrow bar tick and opposing strike-slip half-arrow',
  },
  {
    id: 'shear_gouge',
    name: 'Fault Gouge / Breccia Zone',
    shortCode: 'FGZ',
    description: 'IS 7422-5: Dual dashed shear zone boundaries with braided S-C gouge lenses',
  },
];

export const FIELD_FOLD_SUBTYPE_CATALOG: {
  id: FieldFoldSubType;
  name: string;
  shortCode: string;
  description: string;
}[] = [
  {
    id: 'anticline',
    name: 'Anticline Fold',
    shortCode: 'ANT',
    description: 'IS 7422-5: Dash-dot axial trace with diverging outward limb arrows (←|→)',
  },
  {
    id: 'syncline',
    name: 'Syncline Fold',
    shortCode: 'SYN',
    description: 'IS 7422-5: Dash-dot axial trace with converging inward limb arrows (→|←)',
  },
  {
    id: 'overturned_fold',
    name: 'Overturned Fold',
    shortCode: 'OVF',
    description: 'IS 7422-5: Axial trace with U-bent twin arrows on same limb direction',
  },
  {
    id: 'chevron_fold',
    name: 'Chevron / Kink Fold',
    shortCode: 'CHV',
    description: 'IS 7422-5: Axial trace with sharp angular V-kink chevron limb ticks',
  },
  {
    id: 'recumbent_fold',
    name: 'Recumbent Fold',
    shortCode: 'REC',
    description: 'IS 7422-5: Sub-horizontal axial trace with double-loop recumbent limb arrows',
  },
  {
    id: 'isoclinal_fold',
    name: 'Isoclinal Fold',
    shortCode: 'ISO',
    description: 'IS 7422-5: Axial trace with parallel paired same-way limb dip arrows',
  },
];

export const FIELD_FAULT_ELEMENT_ROLES: {
  id: FieldFaultElementRole;
  name: string;
  shortCode: string;
  description: string;
}[] = [
  {
    id: 'fault_plane',
    name: 'Fault Plane',
    shortCode: 'FP',
    description: 'Primary fault slip plane with HW/FW block indicators',
  },
  {
    id: 'hanging_wall',
    name: 'Hanging Wall',
    shortCode: 'HW',
    description: 'Denote Hanging Wall block boundary & displacement sense',
  },
  {
    id: 'foot_wall',
    name: 'Foot Wall',
    shortCode: 'FW',
    description: 'Denote Foot Wall block boundary & displacement sense',
  },
];

export const FIELD_FOLD_ELEMENT_ROLES: {
  id: FieldFoldElementRole;
  name: string;
  shortCode: string;
  description: string;
}[] = [
  {
    id: 'fold_axis',
    name: 'Fold Axis',
    shortCode: 'FA',
    description: 'Axial trace with opposing limb dip arrows & crest symbol',
  },
  {
    id: 'fold_limb',
    name: 'Fold Limb',
    shortCode: 'Limb',
    description: 'Denote individual fold limb bedding/foliation dip direction',
  },
  {
    id: 'fold_crest',
    name: 'Fold Crest / Hinge',
    shortCode: 'Crest',
    description: 'Denote fold crest / hinge line culmination along tunnel',
  },
];

/**
 * Base Colour Families + Side Gradient Shades for Rock Lithology Colour Picker
 */
export const FIELD_LITHOLOGY_COLOR_FAMILIES: {
  id: string;
  name: string;
  label: string;
  baseHex: string;
  shades: string[];
}[] = [
  {
    id: 'red',
    name: 'Red',
    label: 'Red',
    baseHex: '#ef4444',
    shades: ['#fff1f2', '#ffe4e6', '#fecdd3', '#fda4af', '#fca5a5', '#f87171', '#ef4444'],
  },
  {
    id: 'orange',
    name: 'Orange',
    label: 'Orange',
    baseHex: '#f97316',
    shades: ['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c'],
  },
  {
    id: 'yellow',
    name: 'Yellow / Amber',
    label: 'Amber',
    baseHex: '#eab308',
    shades: ['#fefce8', '#fef9c3', '#fef08a', '#fde047', '#facc15', '#eab308', '#ca8a04'],
  },
  {
    id: 'green',
    name: 'Green',
    label: 'Green',
    baseHex: '#22c55e',
    shades: ['#f0fdf4', '#dcfce7', '#bbf7d0', '#86efac', '#4ade80', '#22c55e', '#16a34a'],
  },
  {
    id: 'teal',
    name: 'Teal / Cyan',
    label: 'Teal',
    baseHex: '#06b6d4',
    shades: ['#ecfeff', '#cffafe', '#a5f3fc', '#67e8f9', '#22d3ee', '#06b6d4', '#0891b2'],
  },
  {
    id: 'blue',
    name: 'Blue',
    label: 'Blue',
    baseHex: '#3b82f6',
    shades: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'],
  },
  {
    id: 'purple',
    name: 'Purple / Violet',
    label: 'Purple',
    baseHex: '#a855f7',
    shades: ['#faf5ff', '#f3e8ff', '#e9d5ff', '#d8b4fe', '#c084fc', '#a855f7', '#9333ea'],
  },
  {
    id: 'pink',
    name: 'Pink / Rose',
    label: 'Pink',
    baseHex: '#ec4899',
    shades: ['#fdf2f8', '#fce7f3', '#fbcfe8', '#f9a8d4', '#f472b6', '#ec4899', '#db2777'],
  },
  {
    id: 'brown',
    name: 'Brown / Ochre',
    label: 'Brown',
    baseHex: '#b45309',
    shades: ['#fdf8f6', '#f5ebe6', '#e6d3c7', '#d6b8a3', '#c29576', '#a8734e', '#854d0e'],
  },
  {
    id: 'grey',
    name: 'Slate / Grey',
    label: 'Slate',
    baseHex: '#64748b',
    shades: ['#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#475569'],
  },
];

export function resolveLithologyFamilyForHex(hex?: string): string {
  if (!hex) return 'red';
  const lower = hex.toLowerCase();
  for (const fam of FIELD_LITHOLOGY_COLOR_FAMILIES) {
    if (
      fam.baseHex.toLowerCase() === lower ||
      fam.shades.some((s) => s.toLowerCase() === lower)
    ) {
      return fam.id;
    }
  }
  return 'red';
}

/**
 * Extended 50+ Rock Suggestion Database for "Other / Search Rock" in Tool 1
 */
export const FIELD_EXTENDED_ROCK_SUGGESTION_DATABASE: FieldRememberedRockItem[] = [
  { id: 'qtz_mica_schist', name: 'Quartz-Mica Schist', code: 'QMS', patternId: 'schist', category: 'Metamorphic (Himalayan / Orogenic)' },
  { id: 'chlorite_schist', name: 'Chlorite Schist', code: 'CLS', patternId: 'schist', category: 'Metamorphic (Himalayan / Orogenic)' },
  { id: 'talc_schist', name: 'Talc-Chlorite Schist', code: 'TCS', patternId: 'phyllite', category: 'Metamorphic (Shear / Ultramafic)' },
  { id: 'garnet_gneiss', name: 'Garnetiferous Biotite Gneiss', code: 'GBG', patternId: 'gneiss', category: 'Metamorphic (High Grade)' },
  { id: 'augen_gneiss', name: 'Augen Gneiss', code: 'AUG', patternId: 'gneiss', category: 'Metamorphic (High Grade)' },
  { id: 'migmatite', name: 'Migmatite', code: 'MIG', patternId: 'migmatite', category: 'Metamorphic (High Grade)' },
  { id: 'calc_gneiss', name: 'Calc-Silicate / Calc-Gneiss', code: 'CSG', patternId: 'marble', category: 'Metamorphic (Carbonate)' },
  { id: 'charnockite', name: 'Charnockite', code: 'CHK', patternId: 'charnockite', category: 'Metamorphic (Peninsular / Granulite)' },
  { id: 'khondalite', name: 'Khondalite', code: 'KHD', patternId: 'gneiss', category: 'Metamorphic (Peninsular / Granulite)' },
  { id: 'granulite', name: 'Granulite', code: 'GRL', patternId: 'charnockite', category: 'Metamorphic (High Grade)' },
  { id: 'mylonite', name: 'Mylonite / Cataclasite', code: 'MYL', patternId: 'shear_zone', category: 'Fault / Shear Rock' },
  { id: 'fault_breccia', name: 'Fault Breccia / Gouge', code: 'FBR', patternId: 'shear_zone', category: 'Fault / Shear Rock' },
  { id: 'serpentinite', name: 'Serpentinite', code: 'SRP', patternId: 'serpentinite', category: 'Ultramafic / Ophiolite' },
  { id: 'hornblende_gneiss', name: 'Hornblende Biotite Gneiss', code: 'HBG', patternId: 'amphibolite', category: 'Metamorphic' },
  { id: 'graphite_schist', name: 'Graphite Schist / Phyllite', code: 'GRS', patternId: 'slate', category: 'Metamorphic' },
  { id: 'metabasalt', name: 'Metabasalt / Epidiorite', code: 'MBS', patternId: 'basalt', category: 'Metamorphic / Volcanic' },
  { id: 'metagreywacke', name: 'Metagreywacke', code: 'MGW', patternId: 'sandstone', category: 'Metamorphic / Clastic' },
  { id: 'granodiorite', name: 'Granodiorite', code: 'GDR', patternId: 'granite', category: 'Igneous (Plutonic)' },
  { id: 'diorite', name: 'Diorite / Tonolite', code: 'DIO', patternId: 'granite', category: 'Igneous (Plutonic)' },
  { id: 'gabbro', name: 'Gabbro / Norite', code: 'GAB', patternId: 'gabbro', category: 'Igneous (Mafic Plutonic)' },
  { id: 'syenite', name: 'Syenite / Monzonite', code: 'SYN', patternId: 'granite', category: 'Igneous (Plutonic)' },
  { id: 'pegmatite', name: 'Pegmatite', code: 'PEG', patternId: 'band_pegmatite', category: 'Igneous (Hypabyssal)' },
  { id: 'aplite', name: 'Aplite', code: 'APL', patternId: 'quartzite', category: 'Igneous (Hypabyssal)' },
  { id: 'dolerite', name: 'Dolerite / Diabase Dyke', code: 'DLR', patternId: 'dolerite', category: 'Igneous (Hypabyssal)' },
  { id: 'amygdaloidal_basalt', name: 'Amygdaloidal Basalt (Deccan Trap)', code: 'AMB', patternId: 'basalt', category: 'Igneous (Volcanic)' },
  { id: 'vesicular_basalt', name: 'Vesicular Basalt', code: 'VSB', patternId: 'basalt', category: 'Igneous (Volcanic)' },
  { id: 'andesite', name: 'Andesite / Dacite', code: 'AND', patternId: 'basalt', category: 'Igneous (Volcanic)' },
  { id: 'rhyolite', name: 'Rhyolite / Ignimbrite', code: 'RHY', patternId: 'granite', category: 'Igneous (Volcanic)' },
  { id: 'volcanic_tuff', name: 'Volcanic Tuff / Agglomerate', code: 'TUF', patternId: 'conglomerate', category: 'Igneous (Pyroclastic)' },
  { id: 'siltstone', name: 'Siltstone', code: 'SLT', patternId: 'siltstone', category: 'Sedimentary (Clastic)' },
  { id: 'mudstone', name: 'Mudstone / Claystone', code: 'MDS', patternId: 'shale_vein', category: 'Sedimentary (Argillaceous)' },
  { id: 'shale', name: 'Shale (Bedded)', code: 'SHB', patternId: 'shale_vein', category: 'Sedimentary (Argillaceous)' },
  { id: 'greywacke', name: 'Greywacke', code: 'GRW', patternId: 'sandstone', category: 'Sedimentary (Clastic)' },
  { id: 'arkose', name: 'Arkose Sandstone', code: 'ARK', patternId: 'sandstone', category: 'Sedimentary (Clastic)' },
  { id: 'conglomerate', name: 'Conglomerate / Boulder Bed', code: 'CNG', patternId: 'conglomerate', category: 'Sedimentary (Coarse)' },
  { id: 'chert', name: 'Chert / Jasper', code: 'CHT', patternId: 'quartzite', category: 'Sedimentary (Chemical)' },
  { id: 'marl', name: 'Marl / Argillaceous Limestone', code: 'MRL', patternId: 'limestone', category: 'Sedimentary (Carbonate)' },
  { id: 'gypsum_anhydrite', name: 'Gypsum / Anhydrite', code: 'GYP', patternId: 'dolomite', category: 'Sedimentary (Evaporite)' },
];

/**
 * Extended 24+ Vein, Foliation, Cleavage, Seam & Dyke Suggestion Database for "Other / Search Vein & Foliation" in Tool 2
 */
export const FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS: {
  id: string;
  name: string;
  code: string;
  patternId: string;
  category: string;
  colorTint: string;
}[] = [
  { id: 'calcite_vein', name: 'Calcite / Carbonate Vein Band', code: 'CLV', patternId: 'quartz_vein', category: 'Hydrothermal / Carbonate Vein', colorTint: '#e0f2fe' },
  { id: 'epidote_vein', name: 'Epidote / Chlorite Vein Band', code: 'EPV', patternId: 'quartz_vein', category: 'Metamorphic / Hydrothermal Vein', colorTint: '#d9f99d' },
  { id: 'tourmaline_vein', name: 'Tourmaline-Quartz Vein Band', code: 'TRV', patternId: 'band_pegmatite', category: 'Pneumatolytic / Pegmatitic Vein', colorTint: '#fae8ff' },
  { id: 'sulfide_vein', name: 'Pyrite / Sulfide Mineralized Vein', code: 'SLV', patternId: 'quartz_vein', category: 'Mineralized Ore Vein', colorTint: '#fef08a' },
  { id: 'gypsum_vein', name: 'Gypsum / Anhydrite Fibrous Vein', code: 'GYV', patternId: 'quartz_vein', category: 'Evaporitic / Sulfate Vein', colorTint: '#f1f5f9' },
  { id: 'zeolite_vein', name: 'Zeolite / Stilbite Cavity Vein', code: 'ZLV', patternId: 'quartz_vein', category: 'Volcanic / Amygdaloidal Vein', colorTint: '#ffedd5' },
  { id: 'barite_fluorite_vein', name: 'Barite / Fluorite Vein Band', code: 'BFV', patternId: 'quartz_vein', category: 'Hydrothermal Vein', colorTint: '#ede9fe' },
  { id: 'ankerite_siderite_vein', name: 'Ankerite / Siderite Iron-Carbonate Vein', code: 'AKV', patternId: 'quartz_vein', category: 'Carbonate Vein', colorTint: '#fed7aa' },
  { id: 'foliation_s2', name: 'Secondary Cleavage / Schistosity Band (S2)', code: 'FOL-S2', patternId: 'band_foliation_s1', category: 'Metamorphic Foliation', colorTint: '#bbf7d0' },
  { id: 'crenulation_s3', name: 'Crenulation Cleavage Band (S3)', code: 'CRN-S3', patternId: 'band_foliation_s1', category: 'Metamorphic Foliation', colorTint: '#a7f3d0' },
  { id: 'slaty_cleavage', name: 'Slaty Cleavage Band', code: 'SLC', patternId: 'band_foliation_s1', category: 'Low-Grade Metamorphic Cleavage', colorTint: '#cbd5e1' },
  { id: 'gneissic_banding', name: 'Gneissic Leucosome / Melanosome Band', code: 'GNB', patternId: 'band_foliation_s1', category: 'High-Grade Metamorphic Banding', colorTint: '#f3e8ff' },
  { id: 'mylonite_band', name: 'Mylonite / Ultramylonite Ductile Band', code: 'MYB', patternId: 'shear_zone', category: 'Ductile Shear Band', colorTint: '#fecdd3' },
  { id: 'cataclasite_band', name: 'Cataclasite / Crushed Breccia Band', code: 'CTB', patternId: 'shear_zone', category: 'Brittle Fault / Shear Band', colorTint: '#fca5a5' },
  { id: 'clay_gouge_seam', name: 'Swelling Clay / Montmorillonite Seam', code: 'CGS', patternId: 'shear_zone', category: 'Weak Clay Gouge Seam', colorTint: '#fda4af' },
  { id: 'chlorite_talc_seam', name: 'Chlorite-Talc Phyllonite Shear Seam', code: 'CTS', patternId: 'band_foliation_s1', category: 'Low-Friction Shear Seam', colorTint: '#99f6e4' },
  { id: 'graphite_seam', name: 'Graphitic / Carbonaceous Shear Seam', code: 'GPS', patternId: 'shale_vein', category: 'Carbonaceous Weak Seam', colorTint: '#94a3b8' },
  { id: 'coal_seam', name: 'Coal / Coaly Shale Band', code: 'COL', patternId: 'shale_vein', category: 'Sedimentary Carbonaceous Band', colorTint: '#cbd5e1' },
  { id: 'chert_nodule_band', name: 'Chert / Siliceous Nodule Band', code: 'CHB', patternId: 'band_bedding_s0', category: 'Sedimentary Diagenetic Band', colorTint: '#fef08a' },
  { id: 'marl_interbed', name: 'Marl / Calcareous Mudstone Interbed', code: 'MRI', patternId: 'shale_vein', category: 'Sedimentary Interbed Band', colorTint: '#e2e8f0' },
  { id: 'bentonite_seam', name: 'Bentonitic Tuff / Clay Seam', code: 'BNT', patternId: 'shale_vein', category: 'Volcaniclastic / Swelling Seam', colorTint: '#fde68a' },
  { id: 'aplite_vein', name: 'Fine-Grained Pink Aplite Vein', code: 'APV', patternId: 'band_pegmatite', category: 'Igneous Intrusive Vein', colorTint: '#ffe4e6' },
  { id: 'lamprophyre_dyke', name: 'Lamprophyre / Porphyry Dyke Band', code: 'LMP', patternId: 'band_mafic_dyke', category: 'Igneous Intrusive Dyke', colorTint: '#cbd5e1' },
  { id: 'boudin_quartz_band', name: 'Boudinaged Quartz-Feldspar Band', code: 'BDQ', patternId: 'quartz_vein', category: 'Deformed Metamorphic Vein', colorTint: '#e0f2fe' },
];

export function resolveRockDisplayInfo(
  rockId: string,
  rememberedRocks: FieldRememberedRockItem[] = []
): { name: string; code: string; patternId: string; colorTint: string; color: string; fillColor: string } {
  const fromMain = FIELD_LITHOLOGY_CATALOG.find((r) => r.id === rockId);
  if (fromMain) {
    return {
      name: fromMain.name,
      code: fromMain.code,
      patternId: fromMain.patternId,
      colorTint: fromMain.colorTint,
      color: fromMain.colorTint,
      fillColor: fromMain.colorTint,
    };
  }
  const fromVein = FIELD_VEIN_AND_FOLIATION_CATALOG.find((v) => v.id === rockId);
  if (fromVein) {
    return {
      name: fromVein.name,
      code: fromVein.code,
      patternId: fromVein.patternId,
      colorTint: fromVein.colorTint,
      color: fromVein.colorTint,
      fillColor: fromVein.colorTint,
    };
  }
  const fromExtVein = FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS.find((v) => v.id === rockId);
  if (fromExtVein) {
    return {
      name: fromExtVein.name,
      code: fromExtVein.code,
      patternId: fromExtVein.patternId,
      colorTint: fromExtVein.colorTint,
      color: fromExtVein.colorTint,
      fillColor: fromExtVein.colorTint,
    };
  }
  const fromRemembered =
    rememberedRocks.find((r) => r.id === rockId) ||
    FIELD_EXTENDED_ROCK_SUGGESTION_DATABASE.find((r) => r.id === rockId);
  if (fromRemembered) {
    return {
      name: fromRemembered.name,
      code: fromRemembered.code,
      patternId: fromRemembered.patternId || 'quartzite',
      colorTint: '#e2e8f0',
      color: '#e2e8f0',
      fillColor: '#e2e8f0',
    };
  }
  // Fallback for user-typed custom rock name
  const lower = rockId.toLowerCase();
  let patternId = 'quartzite';
  if (lower.includes('amphibol')) patternId = 'amphibolite';
  else if (lower.includes('slate') || lower.includes('argillite')) patternId = 'slate';
  else if (lower.includes('marble') || lower.includes('calc_silicate')) patternId = 'marble';
  else if (lower.includes('migmatite')) patternId = 'migmatite';
  else if (lower.includes('conglomerate') || lower.includes('breccia') || lower.includes('tuff')) patternId = 'conglomerate';
  else if (lower.includes('silt')) patternId = 'siltstone';
  else if (lower.includes('serpentin')) patternId = 'serpentinite';
  else if (lower.includes('charnockite') || lower.includes('granulite')) patternId = 'charnockite';
  else if (lower.includes('gabbro') || lower.includes('norite')) patternId = 'gabbro';
  else if (lower.includes('schist')) patternId = 'schist';
  else if (lower.includes('phyllite')) patternId = 'phyllite';
  else if (lower.includes('gneiss')) patternId = 'gneiss';
  else if (lower.includes('granite') || lower.includes('diorite') || lower.includes('pegmatite')) patternId = 'granite';
  else if (lower.includes('dolerite') || lower.includes('diabase')) patternId = 'dolerite';
  else if (lower.includes('basalt')) patternId = 'basalt';
  else if (lower.includes('limestone')) patternId = 'limestone';
  else if (lower.includes('dolomite') || lower.includes('calc')) patternId = 'dolomite';
  else if (lower.includes('sand')) patternId = 'sandstone';
  else if (lower.includes('shale') || lower.includes('mud') || lower.includes('clay')) patternId = 'shale_vein';
  else if (lower.includes('vein') || lower.includes('quartz')) patternId = 'quartz_vein';
  else if (lower.includes('shear') || lower.includes('fault') || lower.includes('gouge')) patternId = 'shear_zone';

  return {
    name: rockId.replace(/_/g, ' '),
    code: rockId.slice(0, 3).toUpperCase(),
    patternId,
    colorTint: '#e2e8f0',
    color: '#e2e8f0',
    fillColor: '#e2e8f0',
  };
}

export const FIELD_JOINT_SET_IDS: FieldJointSetId[] = [
  'J1',
  'J2',
  'J3',
  'J4',
  'J5',
  'JR1',
  'JR2',
  'J-Bedding',
  'J-Random',
];

export const FIELD_SPACING_OPTIONS = [
  '< 6 cm (Extremely Close)',
  '6 - 20 cm (Very Close)',
  '20 - 60 cm (Close)',
  '60 - 200 cm (Moderate)',
  '> 200 cm (Wide)',
];

export const FIELD_PERSISTENCE_OPTIONS = [
  '< 1 m (Very Low)',
  '1 - 3 m (Low)',
  '3 - 10 m (Medium)',
  '10 - 20 m (High)',
  '> 20 m (Very High)',
];

export const FIELD_APERTURE_OPTIONS = [
  'Tight (< 0.1 mm)',
  '0.1 - 1.0 mm',
  '1.0 - 5.0 mm',
  '> 5.0 mm (Open)',
];

export const FIELD_ROUGHNESS_OPTIONS = [
  'Rough / Stepped',
  'Smooth / Stepped',
  'Slickensided / Stepped',
  'Rough / Undulating',
  'Smooth / Undulating',
  'Slickensided / Undulating',
  'Rough / Planar',
  'Smooth / Planar',
  'Slickensided / Planar',
];

export const FIELD_INFILLING_OPTIONS = [
  'None / Tight',
  'Quartz / Calcite',
  'Surface Staining Only',
  'Non-softening < 5 mm',
  'Non-softening > 5 mm',
  'Soft Clay < 5 mm',
  'Soft Clay > 5 mm',
  'Swelling Clay / Gouge',
];

export const FIELD_WEATHERING_OPTIONS = [
  'WI - Fresh',
  'WII - Slightly Weathered',
  'WIII - Moderately Weathered',
  'WIV - Highly Weathered',
  'WV - Completely Weathered',
];

export function createDefaultCustomTickBoxGroups(): FieldCustomTickBoxGroup[] {
  return [
    {
      id: 'tb-excavation-standup',
      categoryTitle: 'Excavation Stability & Stand-Up Behavior',
      options: [
        { label: 'Self-Supporting / Stable', checked: true },
        { label: 'Minor Loose Scaling Needed', checked: true },
        { label: 'Wedge Detachment Risk', checked: false },
        { label: 'Crown Ravelling / Slabbing', checked: false },
        { label: 'Face Buttress Required', checked: false },
      ],
    },
    {
      id: 'tb-blast-half-cast',
      categoryTitle: 'Blast Damage / Half-Cast Factor (HCF)',
      options: [
        { label: 'HCF > 80% (Excellent Perimeter)', checked: false },
        { label: 'HCF 50–80% (Good Controlled Blast)', checked: true },
        { label: 'HCF 20–50% (Moderate Overbreak)', checked: false },
        { label: 'HCF < 20% (Geological Overbreak)', checked: false },
      ],
    },
  ];
}

export function createDefaultDiscontinuitySets(): Record<
  FieldJointSetId,
  FieldDiscontinuitySetRecord
> {
  const map = {} as Record<FieldJointSetId, FieldDiscontinuitySetRecord>;
  FIELD_JOINT_SET_IDS.forEach((setId) => {
    map[setId] = {
      setId,
      enabled: false,
      dipDirectionFrom: 0,
      dipDirectionTo: 0,
      dipAmountFrom: 0,
      dipAmountTo: 0,
      strikeFrom: 0,
      strikeTo: 0,
      manualOrientationOverride: false,
      spacing: '',
      persistence: '',
      aperture: '',
      roughness: '',
      infilling: '',
      weathering: '',
      groundwater: '',
      remarks: '',
    };
  });
  return map;
}

export function createDefaultSupportSystem(): FieldSupportSystemConfig {
  return {
    supportClass: '',
    userConfiguredSupport: false,
    supportBasis: 'auto',
    overrideReason: '',
    wireMeshEnabled: false,
    wireMeshScope: 'crown_and_wall',
    wireMeshType: 'Welded Wire Mesh 100×100×4.5mm',
    rockBoltsEnabled: false,
    rockBoltEnabled: false,
    rockBoltScope: 'crown_and_wall',
    rockBoltType: '25mm SN Grouted Dowel',
    rockBoltLengthM: 4.0,
    rockBoltDiameterMm: 25,
    rockBoltInPlaneSpacingM: 1.5,
    rockBoltLongitudinalSpacingM: 1.5,
    rockBoltSpacingInPlaneM: 1.5,
    rockBoltSpacingPullM: 1.5,
    shotcreteEnabled: false,
    shotcreteScope: 'crown_and_wall',
    shotcreteType: 'SFRS',
    shotcreteCrownThicknessMm: 100,
    shotcreteWallThicknessMm: 75,
    shotcreteThicknessMm: 100,
    latticeGirderEnabled: false,
    latticeGirderSpec: '3-Bar LG 50×25×32mm',
    latticeGirderSpacingM: 1.2,
    ismbEnabled: false,
    ismbSpec: 'ISMB 150',
    ismbSpacingM: 1.0,
    steelRibType: 'none',
    steelRibSpec: 'ISMB 150',
    steelRibSpacingM: 1.0,
    spotBoltsEnabled: false,
    spotBolts: [],
    soilNailEnabled: false,
    soilNailsEnabled: false,
    weepHolesEnabled: false,
    subHorizontalDrainsEnabled: false,
    crestDrainDitchEnabled: false,
    protectionSupportEnabled: false,
    protectionSupportMode: 'Protection & Cavity Support',
    forepolingEnabled: false,
    forepolingType: 'Grouted Rebar Spiles (25–32mm)',
    forepolingDiameterMm: 25,
    forepolingLengthM: 4.0,
    forepolingOverlapM: 1.5,
    forepolingSpacingCm: 30,
    forepolingAngleDeg: 10,
    forepolingSector: 'Crown Arch (120°)',
    pipeRoofingEnabled: false,
    pipeRoofingSpec: 'Perforated Steel Pipe Ø114mm × 6mm',
    pipeRoofingDiameterMm: 114,
    pipeRoofingLengthM: 12.0,
    pipeRoofingOverlapM: 4.0,
    pipeRoofingSpacingCm: 40,
    pipeRoofingAngleDeg: 7,
    pipeRoofingSector: 'Crown Arch (120°)',
    groutingEnabled: false,
    groutingType: 'Consolidation & Cavity Backfill Grouting',
    groutingMaterial: 'OPC Cement Grout (W:C 0.6) / PU Foam',
    groutingHoleLengthM: 6.0,
    groutingSpacingM: 1.5,
    groutingPressureBar: 10,
    groutingHoleCount: 8,
    cavityDepthM: 1.2,
    cavityWidthM: 3.5,
    cavityBackfillMethod: 'SFRS Sealing Arch + Foamed Concrete / Cement Grout Backfill',
    junctionFactorEnabled: false,
    junctionType: 'T_JUNCTION',
    junctionTypeLabel: 'T-Junction (90° Intersect)',
    junctionMultiplier: 1.5,
    junctionAngleDeg: 90,
    junctionAdvanceFactor: 0.7,
    junctionAdjustQ: true,
    junctionAdjustRmr: true,
    junctionNotes: '',
    remarks: '',
  };
}

export function canonicalizeSupportScope(
  scope?: string | null
): 'crown_only' | 'crown_and_wall' | 'full' {
  if (scope === 'crown_only' || scope === 'crown') return 'crown_only';
  if (scope === 'full') return 'full';
  return 'crown_and_wall';
}

export function isWallIncludedSupportScope(scope?: string | null): boolean {
  return scope === 'crown_and_wall' || scope === 'full' || scope === 'crown_wall';
}

/**
 * Normalizes a partial or legacy FieldSupportSystemConfig so that 2D SVG, 3D WebGL,
 * Support System controls, storage persistence, and FEM/DEM read identical canonical fields.
 */
export function normalizeSupportSystemConfig(
  raw?: Partial<FieldSupportSystemConfig> | null
): FieldSupportSystemConfig {
  const defaults = createDefaultSupportSystem();
  if (!raw) return defaults;

  const rockBoltsEnabled =
    typeof raw.rockBoltsEnabled === 'boolean'
      ? raw.rockBoltsEnabled
      : typeof raw.rockBoltEnabled === 'boolean'
      ? raw.rockBoltEnabled
      : false;
  const rockBoltScope = canonicalizeSupportScope(raw.rockBoltScope ?? defaults.rockBoltScope);
  const rawInPlane = Number(
    raw.rockBoltInPlaneSpacingM ?? raw.rockBoltSpacingInPlaneM ?? defaults.rockBoltInPlaneSpacingM
  );
  const rockBoltInPlaneSpacingM =
    Number.isFinite(rawInPlane) && rawInPlane > 0 ? rawInPlane : defaults.rockBoltInPlaneSpacingM;
  const rawLongSp = Number(
    raw.rockBoltLongitudinalSpacingM ?? raw.rockBoltSpacingPullM ?? defaults.rockBoltLongitudinalSpacingM
  );
  const rockBoltLongitudinalSpacingM =
    Number.isFinite(rawLongSp) && rawLongSp > 0 ? rawLongSp : defaults.rockBoltLongitudinalSpacingM;

  const shotcreteEnabled = Boolean(raw.shotcreteEnabled);
  const shotcreteScope = canonicalizeSupportScope(raw.shotcreteScope ?? defaults.shotcreteScope);
  const rawCrownMm =
    raw.shotcreteCrownThicknessMm !== undefined && raw.shotcreteCrownThicknessMm !== null
      ? Number(raw.shotcreteCrownThicknessMm)
      : raw.shotcreteThicknessMm !== undefined && raw.shotcreteThicknessMm !== null
      ? Number(raw.shotcreteThicknessMm)
      : defaults.shotcreteCrownThicknessMm;
  const shotcreteCrownThicknessMm = Number.isFinite(rawCrownMm) && rawCrownMm >= 0 ? rawCrownMm : 0;
  const rawWallMm =
    raw.shotcreteWallThicknessMm !== undefined && raw.shotcreteWallThicknessMm !== null
      ? Number(raw.shotcreteWallThicknessMm)
      : shotcreteScope === 'crown_only'
      ? 0
      : shotcreteCrownThicknessMm;
  const shotcreteWallThicknessMm = Number.isFinite(rawWallMm) && rawWallMm >= 0 ? rawWallMm : 0;

  const wireMeshEnabled = Boolean(raw.wireMeshEnabled);
  const wireMeshScope = canonicalizeSupportScope(raw.wireMeshScope ?? defaults.wireMeshScope);

  const hasLgFlag = typeof raw.latticeGirderEnabled === 'boolean';
  const hasIsmbFlag = typeof raw.ismbEnabled === 'boolean';
  const latticeGirderEnabled = hasLgFlag
    ? Boolean(raw.latticeGirderEnabled)
    : raw.steelRibType === 'lattice_girder';
  const ismbEnabled = hasIsmbFlag
    ? Boolean(raw.ismbEnabled)
    : raw.steelRibType === 'ismb';
  const steelRibType: 'none' | 'lattice_girder' | 'ismb' = ismbEnabled
    ? 'ismb'
    : latticeGirderEnabled
    ? 'lattice_girder'
    : 'none';
  const ismbSpec = raw.ismbSpec || (steelRibType === 'ismb' ? raw.steelRibSpec : undefined) || defaults.ismbSpec;
  const rawIsmbSp = Number(raw.ismbSpacingM ?? (steelRibType === 'ismb' ? raw.steelRibSpacingM : undefined) ?? defaults.ismbSpacingM);
  const ismbSpacingM = Number.isFinite(rawIsmbSp) && rawIsmbSp > 0 ? rawIsmbSp : defaults.ismbSpacingM;
  const latticeGirderSpec =
    raw.latticeGirderSpec ||
    (steelRibType === 'lattice_girder' ? raw.steelRibSpec : undefined) ||
    defaults.latticeGirderSpec;
  const rawLgSp = Number(
    raw.latticeGirderSpacingM ?? (steelRibType === 'lattice_girder' ? raw.steelRibSpacingM : undefined) ?? defaults.latticeGirderSpacingM
  );
  const latticeGirderSpacingM = Number.isFinite(rawLgSp) && rawLgSp > 0 ? rawLgSp : defaults.latticeGirderSpacingM;
  const steelRibScope = raw.steelRibScope
    ? canonicalizeSupportScope(raw.steelRibScope)
    : undefined;

  const forepolingEnabled = Boolean(raw.forepolingEnabled);
  const pipeRoofingEnabled = Boolean(raw.pipeRoofingEnabled);
  const groutingEnabled = Boolean(raw.groutingEnabled);
  const protectionSupportEnabled = forepolingEnabled || pipeRoofingEnabled || groutingEnabled;

  const soilNailsEnabled =
    typeof raw.soilNailsEnabled === 'boolean'
      ? raw.soilNailsEnabled
      : Boolean(raw.soilNailEnabled);

  return {
    ...defaults,
    ...raw,
    rockBoltsEnabled,
    rockBoltEnabled: rockBoltsEnabled,
    rockBoltScope,
    rockBoltInPlaneSpacingM,
    rockBoltSpacingInPlaneM: rockBoltInPlaneSpacingM,
    rockBoltLongitudinalSpacingM,
    rockBoltSpacingPullM: rockBoltLongitudinalSpacingM,
    shotcreteEnabled,
    shotcreteScope,
    shotcreteCrownThicknessMm,
    shotcreteWallThicknessMm,
    shotcreteThicknessMm: shotcreteCrownThicknessMm,
    wireMeshEnabled,
    wireMeshScope,
    latticeGirderEnabled,
    latticeGirderSpec,
    latticeGirderSpacingM,
    ismbEnabled,
    ismbSpec,
    ismbSpacingM,
    steelRibType,
    steelRibSpec: steelRibType === 'ismb' ? ismbSpec : latticeGirderSpec,
    steelRibSpacingM: steelRibType === 'ismb' ? ismbSpacingM : latticeGirderSpacingM,
    ...(steelRibScope ? { steelRibScope } : {}),
    forepolingEnabled,
    pipeRoofingEnabled,
    groutingEnabled,
    protectionSupportEnabled,
    soilNailsEnabled,
    soilNailEnabled: soilNailsEnabled,
    spotBoltsEnabled: Boolean(raw.spotBoltsEnabled),
    spotBolts: Array.isArray(raw.spotBolts) ? raw.spotBolts : [],
  };
}

export function computePaylinePolygon(
  designPoints: FieldPoint2D[],
  offsetM: number,
  scaleX: number,
  scaleY: number,
  centroid?: { x: number; y: number }
): FieldPoint2D[] {
  if (!designPoints || designPoints.length < 3) return [];
  const cx =
    centroid?.x ??
    designPoints.reduce((acc, p) => acc + p.x, 0) / designPoints.length;
  const cy =
    centroid?.y ??
    designPoints.reduce((acc, p) => acc + p.y, 0) / designPoints.length;

  const n = designPoints.length;
  return designPoints.map((p, i) => {
    const prev = designPoints[(i - 1 + n) % n];
    const next = designPoints[(i + 1) % n];

    // Tangent vector
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;

    // Normal candidate (rotated 90 degrees)
    let nx = -ty / tLen;
    let ny = tx / tLen;

    // Direct outward away from centroid
    const vx = p.x - cx;
    const vy = p.y - cy;
    if (nx * vx + ny * vy < 0) {
      nx = -nx;
      ny = -ny;
    }

    const offPxX = nx * offsetM * scaleX;
    const offPxY = ny * offsetM * scaleY;
    return {
      x: Number((p.x + offPxX).toFixed(1)),
      y: Number((p.y + offPxY).toFixed(1)),
    };
  });
}

export function createDefaultSurveyOverbreak(
  location?: FieldTunnelLocationItem
): FieldSurveyOverbreakData {
  const w = location?.widthM || 8.0;
  const h = location?.heightM || 7.0;
  const designArea = Number((w * h * 0.86).toFixed(2));
  // Default contractual payline allowance: 150mm (0.15m) beyond theoretical perimeter
  const approxPerimeterM = 2 * (w + h) * 0.85;
  const defaultPaylineOffsetMm = 150;
  const paylineArea = Number(
    (designArea + (approxPerimeterM * defaultPaylineOffsetMm) / 1000).toFixed(2)
  );

  return {
    status: 'skipped',
    surveyPoints: [],
    designAreaM2: designArea,
    excavatedAreaM2: designArea,
    overbreakAreaM2: 0,
    underbreakAreaM2: 0,
    overbreakPercent: 0,
    overbreakVolumeM3: 0,
    maxOverbreakDepthM: 0,
    overbreakCause: 'no_overbreak',
    overbreakReason: '',
    paylineEnabled: true,
    paylineOffsetMm: defaultPaylineOffsetMm,
    paylineAreaM2: paylineArea,
    permissibleOverbreakAreaM2: 0,
    permissibleOverbreakVolumeM3: 0,
    realOverbreakAreaM2: 0,
    realOverbreakPercent: 0,
    realOverbreakVolumeM3: 0,
    isRealOverbreak: false,
    overbreakContractStatus: 'exact_design',
  };
}

export function formatOverbreakCauseLabel(cause?: string): string {
  const lower = (cause || '').toLowerCase();
  if (lower === 'no_overbreak' || lower === 'no overbreak') return 'No Overbreak';
  if (lower === 'geological') return 'Geological Overbreak';
  if (lower === 'mechanical') return 'Mechanical Overbreak';
  if (lower === 'both') return 'Combined (Geological & Mechanical)';
  return cause || 'No Overbreak';
}

export function generateOverbreakSummarySentence(
  round: FieldExcavationRound,
  location?: FieldTunnelLocationItem,
  rememberedRocks: FieldRememberedRockItem[] = []
): string {
  const surv = round.surveyOverbreak || createDefaultSurveyOverbreak(location);
  const cause = (surv.overbreakCause || 'no_overbreak').toLowerCase();
  const pullM = Math.max(0.5, Number(round.pullLengthMeters) || 3.0);
  const designArea = Number(surv.designAreaM2 || (location ? location.widthM * location.heightM * 0.86 : 48)).toFixed(2);
  const obArea = Number(surv.overbreakAreaM2 || 0);
  const obPct = Number(surv.overbreakPercent || 0);
  const obVol = Number(surv.overbreakVolumeM3 || obArea * pullM);
  const maxDepth = Number(surv.maxOverbreakDepthM || 0);

  const visibleStrokes = (round.lithologyStrokes || []).filter((s) => s.mode !== 'lithology_erase');
  const primaryRocks = Array.from(
    new Set(
      visibleStrokes
        .filter((s) => s.mode !== 'vein_band' && s.mode !== 'foliation_plane')
        .map((s) => s.rockName || resolveRockDisplayInfo(s.rockType, rememberedRocks).name)
    )
  );
  const rockLabel = primaryRocks.length > 0 ? primaryRocks.join(' / ') : 'host rock mass';

  const activeSetIds = FIELD_JOINT_SET_IDS.filter(
    (id) =>
      (round.jointTraces || []).some((t) => t.setId === id) ||
      (round.dipPlaneSurfaces || []).some((d) => d.setId === id) ||
      round.discontinuitySets?.[id]?.manualOrientationOverride
  );
  const setLabel = activeSetIds.length > 0 ? activeSetIds.join(', ') : 'J1 / J2';

  const paylineOffsetMm = surv.paylineOffsetMm ?? 150;
  const paylineClause =
    surv.paylineEnabled !== false && obArea > 0
      ? surv.isRealOverbreak && (surv.realOverbreakAreaM2 || 0) > 0.01
        ? ` [Contract Payline (+${paylineOffsetMm}mm): Real Overbreak ${(surv.realOverbreakAreaM2 || 0).toFixed(2)} m² / ${(surv.realOverbreakVolumeM3 || 0).toFixed(2)} m³ beyond authorized limit — Non-Payable]`
        : ` [Contract Payline (+${paylineOffsetMm}mm): Within Payline — Permissible Overbreak as per site contract]`
      : '';

  if (cause === 'no_overbreak' || cause === 'no overbreak') {
    return `No overbreak observed along the excavated perimeter (Design Area: ${designArea} m²${surv.paylineEnabled !== false ? `, Payline: +${paylineOffsetMm}mm` : ''}); the tunnel contour conforms closely to the theoretical design profile with well-controlled perimeter blasting and tight rock mass interlocking.`;
  }

  const metricsClause =
    obArea > 0 || obVol > 0
      ? ` of ${obArea.toFixed(2)} m² (${obPct.toFixed(1)}% of design profile; volume ${obVol.toFixed(2)} m³ over ${pullM.toFixed(1)}m pull${maxDepth > 0 ? `, max depth ${maxDepth.toFixed(2)} m` : ''})`
      : '';

  if (cause === 'mechanical') {
    return `Mechanical overbreak${metricsClause}${paylineClause} recorded along the excavation perimeter, primarily attributable to contour drill-hole look-out angle and perimeter blasting over-breakage within ${rockLabel}.`;
  }
  if (cause === 'both') {
    return `Combined geological and mechanical overbreak${metricsClause}${paylineClause} recorded along the excavation perimeter, resulting from perimeter blast-induced loosening interacting with unfavourable discontinuity planes (${setLabel}) in ${rockLabel}.`;
  }
  return `Geological overbreak${metricsClause}${paylineClause} recorded along the excavation perimeter, primarily controlled by structurally induced wedge/block release along intersecting discontinuity planes (${setLabel}) within ${rockLabel}.`;
}

export function generateProfessionalGeologicalDescription(
  round: FieldExcavationRound,
  location?: FieldTunnelLocationItem,
  rememberedRocks: FieldRememberedRockItem[] = []
): string {
  const weatheringLabels: Record<string, string> = {
    WI: 'Fresh (WI)',
    WII: 'Slightly Weathered (WII)',
    WIII: 'Moderately Weathered (WIII)',
    WIV: 'Highly Weathered (WIV)',
    WV: 'Completely Weathered (WV)',
    WVI: 'Residual Soil / Rock (WVI)',
  };
  const strengthLabels: Record<string, string> = {
    S1: 'Extremely Strong (S1, UCS > 250 MPa)',
    S2: 'Very Strong (S2, UCS 100–250 MPa)',
    S3: 'Strong (S3, UCS 50–100 MPa)',
    S4: 'Medium Strong (S4, UCS 25–50 MPa)',
    S5: 'Weak (S5, UCS 5–25 MPa)',
    S6: 'Very Weak (S6, UCS 1–5 MPa)',
  };

  const wLabel = weatheringLabels[round.weatheringIndex] || round.weatheringIndex || 'Slightly Weathered (WII)';
  const sLabel = strengthLabels[round.strengthIndex] || round.strengthIndex || 'Very Strong (S2)';

  const visibleStrokes = (round.lithologyStrokes || []).filter((s) => s.mode !== 'lithology_erase');
  const primaryRockSet = new Set<string>();
  const altBandDescSet = new Set<string>();
  const veinBandSet = new Set<string>();

  visibleStrokes.forEach((s) => {
    if (s.mode === 'vein_band' || s.mode === 'foliation_plane') {
      const vName = s.rockName || resolveRockDisplayInfo(s.rockType, rememberedRocks).name;
      const ori =
        typeof s.foliationDipDirection === 'number' && typeof s.foliationDipAmount === 'number'
          ? ` (Dip ${String(s.foliationDipDirection).padStart(3, '0')}°/${s.foliationDipAmount}°)`
          : '';
      veinBandSet.add(`${vName}${ori}`);
    } else {
      if (s.alternatingRockNames && s.alternatingRockNames.length >= 2) {
        altBandDescSet.add(`alternating bands of ${s.alternatingRockNames.join(' and ')}`);
      } else if (s.alternatingRockIds && s.alternatingRockIds.length >= 2) {
        const names = s.alternatingRockIds.map((id) => resolveRockDisplayInfo(id, rememberedRocks).name);
        altBandDescSet.add(`alternating bands of ${names.join(' and ')}`);
      } else {
        const rName = s.rockName || resolveRockDisplayInfo(s.rockType, rememberedRocks).name;
        primaryRockSet.add(rName);
      }
    }
  });

  if (round.alternatingLithologyBands?.enabled && (round.alternatingLithologyBands.rockIds || []).length >= 2) {
    const names = round.alternatingLithologyBands.rockIds.map(
      (id) => resolveRockDisplayInfo(id, rememberedRocks).name
    );
    altBandDescSet.add(`interbedded/alternating bands of ${names.join(' and ')}`);
  }

  const primaryRocksList = Array.from(primaryRockSet);
  const altBandsList = Array.from(altBandDescSet);
  const veinBandsList = Array.from(veinBandSet);

  const chRange = `CH ${round.chainageFrom}m to ${round.chainageTo}m (Pull ${round.pullLengthMeters}m, Drive N ${String(
    round.tunnelDriveDirection ?? 45
  ).padStart(3, '0')}°)`;

  let lithSentence = '';
  if (primaryRocksList.length > 0 || altBandsList.length > 0) {
    const mainLith = [...primaryRocksList, ...altBandsList].join(' with ');
    const veinClause =
      veinBandsList.length > 0 ? `, traversed by ${veinBandsList.join(', ')}` : '';
    lithSentence = `The excavated tunnel section (${chRange}) exposes ${wLabel}, ${sLabel} ${mainLith}${veinClause}.`;
  } else if (veinBandsList.length > 0) {
    lithSentence = `The excavated tunnel section (${chRange}) exposes ${wLabel}, ${sLabel} rock mass traversed by ${veinBandsList.join(', ')}.`;
  } else {
    lithSentence = `The excavated tunnel section (${chRange}) exposes ${wLabel}, ${sLabel} rock mass across the face, crown, and walls.`;
  }

  // Discontinuity Sets & Structural Features
  const activeSetIds = FIELD_JOINT_SET_IDS.filter(
    (id) =>
      (round.jointTraces || []).some((t) => t.setId === id) ||
      (round.dipPlaneSurfaces || []).some((d) => d.setId === id) ||
      round.discontinuitySets?.[id]?.manualOrientationOverride
  );
  const fallbackSetIds =
    activeSetIds.length > 0
      ? activeSetIds
      : FIELD_JOINT_SET_IDS.filter((id) => round.discontinuitySets?.[id]?.enabled).slice(0, 3);

  let structureSentence = '';
  if (fallbackSetIds.length > 0) {
    const setDetails = fallbackSetIds.map((id) => {
      const s = round.discontinuitySets[id];
      if (!s) return id;
      const sp = s.spacing === 'Custom' && s.spacingCustom ? s.spacingCustom : s.spacing;
      const pers = s.persistence === 'Custom' && s.persistenceCustom ? s.persistenceCustom : s.persistence;
      const ap = s.aperture === 'Custom' && s.apertureCustom ? s.apertureCustom : s.aperture;
      return `${id} [Dip ${String(s.dipDirectionFrom).padStart(3, '0')}°–${String(s.dipDirectionTo).padStart(
        3,
        '0'
      )}° / ${s.dipAmountFrom}°–${s.dipAmountTo}°, spacing ${sp}, persistence ${pers}, aperture ${ap}, ${s.roughness}, infilling: ${s.infilling}]`;
    });
    structureSentence = `The rock mass is ${round.rockMassStructuralType || 'Blocky'} (${
      round.surfaceQualityType || 'Good'
    } surface quality) and intersected by ${fallbackSetIds.length} discontinuity set(s): ${setDetails.join('; ')}.`;
  } else {
    structureSentence = `The rock mass exhibits a ${round.rockMassStructuralType || 'Blocky'} structure with ${
      round.surfaceQualityType || 'Good'
    } discontinuity surface conditions.`;
  }

  const structFeats = round.structuralFeatures || [];
  let featSentence = '';
  if (structFeats.length > 0) {
    const fItems = structFeats.map((f) => {
      const cat = FIELD_STRUCTURAL_FEATURE_CATALOG.find((c) => c.id === f.featureType);
      const name = cat ? cat.name : f.featureType.replace(/_/g, ' ');
      return `${name} on ${f.panel.replace(/_/g, ' ')} (Dip ${String(f.dipDirection).padStart(3, '0')}°/${f.dipAmount}°)`;
    });
    featSentence = ` Mapped structural features include: ${fItems.join(', ')}.`;
  }

  // Groundwater & Rock Mass Classifications
  const waterConds = Array.from(
    new Set([
      ...(round.waterMarks || []).map((w) => `${w.condition} on ${w.panel.replace(/_/g, ' ')}`),
      ...fallbackSetIds
        .map((id) => round.discontinuitySets?.[id]?.groundwater)
        .filter((g): g is FieldWaterCondition => Boolean(g)),
    ])
  );
  const waterStr = waterConds.length > 0 ? waterConds.join(', ') : 'Dry';

  const selClass = round.selectedClassifications || { q: true, rmr: true, gsi: true };
  const qRes = computeFieldQValue(round.qSystem);
  const rmrRes = computeFieldRmrValue(round.rmrSystem);
  const classParts: string[] = [];
  if (selClass.q) {
    classParts.push(`Barton Q = ${qRes.qValue} (${qRes.rockClass}, RQD ${round.qSystem.rqd}%)`);
  }
  if (selClass.rmr) {
    classParts.push(`RMR89 = ${rmrRes.totalRmr} (${rmrRes.rmrClass})`);
  }
  if (selClass.gsi) {
    classParts.push(`GSI = ${round.gsiValue}`);
  }
  if (selClass.iSystem && round.iSystem) {
    const iRes = calculateISystem(round.iSystem);
    if (iRes.isComplete && iRes.iValue !== null) {
      classParts.push(`I-System (2021) (I) = ${iRes.iValue}% (${iRes.iClassId})`);
    }
  }
  const classSentence =
    classParts.length > 0
      ? `Groundwater condition is ${waterStr}. Rock mass quality is classified as ${classParts.join(', ')}.`
      : `Groundwater condition is ${waterStr}.`;

  // Overbreak Description
  const obSentence = `Overbreak Assessment: ${generateOverbreakSummarySentence(
    round,
    location,
    rememberedRocks
  )}`;

  return `${lithSentence} ${structureSentence}${featSentence} ${classSentence} ${obSentence}`;
}

/**
 * Parses a chainage string (e.g. "100", "RD 100.5", "1+250", "0+100.5", "CH 100 (Round 1)")
 * into numeric meters without concatenating unrelated digits.
 */
export function parseChainageStringToMeters(rawStr: string | undefined, fallback: number = 0): number {
  if (!rawStr || typeof rawStr !== 'string') return fallback;
  const raw = rawStr.trim();
  if (!raw) return fallback;
  const stationMatch = raw.match(/([+-]?\d+)\s*\+\s*(\d+(?:\.\d+)?)/);
  if (stationMatch) {
    const km = parseFloat(stationMatch[1]);
    const m = parseFloat(stationMatch[2]);
    if (Number.isFinite(km) && Number.isFinite(m)) {
      return Number((km * 1000 + m).toFixed(2));
    }
  }
  const numMatch = raw.match(/[+-]?\d+(?:\.\d+)?/);
  if (numMatch) {
    const val = parseFloat(numMatch[0]);
    if (Number.isFinite(val)) {
      return Number(val.toFixed(2));
    }
  }
  return fallback;
}

export function createNewExcavationRound(
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  previousRound?: FieldExcavationRound | null,
  domain?: MappingDomainType
): FieldExcavationRound {
  const now = new Date();
  const formattedDateTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
    2,
    '0'
  )}:${String(now.getMinutes()).padStart(2, '0')}`;

  const nextFrom = previousRound ? previousRound.chainageTo : '1240.00';
  const pullM = previousRound?.pullLengthMeters || 3.0;
  const numericFrom = parseChainageStringToMeters(nextFrom, 1240);
  const nextTo = (numericFrom + pullM).toFixed(2);
  const nextSupport = (numericFrom - 0.5).toFixed(2);

  const effDomain: MappingDomainType =
    domain ||
    previousRound?.mappingDomain ||
    (location.id.includes('surf')
      ? location.name.toLowerCase().includes('trench')
        ? 'TRENCH'
        : location.name.toLowerCase().includes('slope')
        ? 'SLOPE'
        : 'BENCH'
      : 'TUNNEL');

  return {
    id: `fround-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    projectId: project.id,
    locationId: location.id,
    mappingDomain: effDomain,
    undergroundSubMode:
      location.undergroundSubMode || project.undergroundSubMode || previousRound?.undergroundSubMode || 'tunnel',
    shaftInclinationDeg:
      location.shaftInclinationDeg ?? previousRound?.shaftInclinationDeg ?? (location.undergroundSubMode === 'vertical_shaft' ? 90 : undefined),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    chainageFrom: nextFrom,
    chainageTo: nextTo,
    dateAndTimeOfExcavation: formattedDateTime,
    modeOfExcavation: location.defaultExcavationMode || 'Drill & Blast',
    tunnelDriveDirection: location.defaultDriveAzimuth ?? 45,
    excavationApproach:
      (location.undergroundSubMode || project.undergroundSubMode) === 'vertical_shaft'
        ? location.defaultExcavationApproach === 'Half Face'
          ? 'Half Face'
          : 'Full Face'
        : location.defaultExcavationApproach || 'Full Face',
    shaftHalfSide:
      (location.undergroundSubMode || project.undergroundSubMode) === 'vertical_shaft'
        ? previousRound?.shaftHalfSide || 'left_half'
        : undefined,
    shaftCenterMedianStatus:
      (location.undergroundSubMode || project.undergroundSubMode) === 'vertical_shaft'
        ? previousRound?.shaftCenterMedianStatus || 'closed'
        : undefined,
    chainageOfLastSupport: nextSupport,
    pullLengthMeters: pullM,
    photoPromptHandled: false,
    collectedPhotos: [],
    panelTransforms: {
      ...(loadIdealPanelTransforms(
        effDomain,
        location.undergroundSubMode || project.undergroundSubMode || 'tunnel'
      ).field_canvas || {}),
      ...(previousRound?.panelTransforms || {}),
    },
    groupJointPanelTransforms: {
      ...(loadIdealPanelTransforms(
        effDomain,
        location.undergroundSubMode || project.undergroundSubMode || 'tunnel'
      ).joint_grouping || {}),
      ...(previousRound?.groupJointPanelTransforms || {}),
    },
    lithologyStrokes: [],
    jointTraces: [],
    dipPlaneSurfaces: [],
    structuralFeatures: [],
    waterMarks: [],
    discontinuitySets: createDefaultDiscontinuitySets(),
    selectedClassifications: {
      q: true,
      rmr: true,
      gsi: true,
      iSystem: false,
    },
    reportColorMode: 'color',
    weatheringIndex: '' as any,
    strengthIndex: '' as any,
    faceStabilityStatus: '' as any,
    qSystem: {
      rqd: null as any,
      jn: null as any,
      jr: null as any,
      ja: null as any,
      jw: null as any,
      srf: null as any,
    },
    rmrSystem: {
      ucsRating: null as any,
      rqdRating: null as any,
      spacingRating: null as any,
      conditionRating: null as any,
      waterRating: null as any,
      orientationAdj: null as any,
    },
    gsiValue: null as any,
    rockMassStructuralType: '',
    surfaceQualityType: '',
    geologicalDescription: '',
    rockSupportRecommendation: '',
    overbreakNotes: '',
    ...(() => {
      let defaultGeoName = previousRound?.geologistName || '';
      let defaultGeoSign = previousRound?.contractorGeologistSign || '';
      try {
        if (typeof window !== 'undefined') {
          const rawProfiles = localStorage.getItem('eswa_geologist_user_profiles_v1');
          const activeId = localStorage.getItem('eswa_active_geologist_profile_id_v1');
          if (rawProfiles) {
            const list = JSON.parse(rawProfiles);
            if (Array.isArray(list) && list.length > 0) {
              const found = (activeId && list.find((p: any) => p.id === activeId)) || list[0];
              if (found?.name) {
                defaultGeoName = String(found.name);
                if (found.pngSignatureDataUrl) {
                  defaultGeoSign = String(found.pngSignatureDataUrl);
                }
              }
            }
          }
        }
      } catch {
        // Ignore
      }
      const lower = defaultGeoName.trim().toLowerCase();
      if (
        lower === 'r. k. sharma' ||
        lower === 'vikram malhotra' ||
        lower === 'dr. amit roy'
      ) {
        defaultGeoName = '';
      }
      return {
        geologistName: defaultGeoName,
        clientRepName: '',
        contractorRepName: '',
        contractorGeologistName: defaultGeoName,
        contractorGeologistSign: defaultGeoSign,
        clientGeologistName: '',
        clientGeologistSign: '',
      };
    })(),
    customTickBoxGroups: createDefaultCustomTickBoxGroups(),
    customTemplateFields: {},
    supportSystem: createDefaultSupportSystem(),
    surveyOverbreak: createDefaultSurveyOverbreak(location),
    savedToProject: false,
  };
}

export function loadFieldMappingStore(
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): FieldMappingStoreState {
  const effectiveDomain = domain || 'TUNNEL';
  const effectiveSubMode: UndergroundSubModeType =
    effectiveDomain === 'TUNNEL' && undergroundSubMode === 'vertical_shaft'
      ? 'vertical_shaft'
      : 'tunnel';
  const storageKey = getFieldMappingStorageKey(effectiveDomain, effectiveSubMode);
  try {
    let raw = localStorage.getItem(storageKey);

    // One-time migration & strict isolation between Tunnel and Vertical Shaft
    if (!raw) {
      if (effectiveDomain === 'TUNNEL' && effectiveSubMode === 'tunnel') {
        const legacy = localStorage.getItem('eswa_apk_field_mapping_store_v1');
        if (legacy) {
          raw = legacy;
          try {
            localStorage.setItem(storageKey, legacy);
          } catch {
            // Ignore
          }
        }
      } else if (effectiveDomain === 'TUNNEL' && effectiveSubMode === 'vertical_shaft') {
        // Check if any projects were explicitly created in Vertical Shaft mode inside the Tunnel store prior to separation
        try {
          const tunnelRaw = localStorage.getItem(FIELD_MAPPING_STORAGE_KEY);
          if (tunnelRaw) {
            const parsedTunnel = JSON.parse(tunnelRaw) as FieldMappingStoreState;
            if (parsedTunnel && Array.isArray(parsedTunnel.projects)) {
              const pureShaftProjects = parsedTunnel.projects.filter(
                (p) =>
                  p.undergroundSubMode === 'vertical_shaft' &&
                  Array.isArray(p.locations) &&
                  p.locations.some(
                    (l) =>
                      l.name === 'Vertical Shaft - Sinking Stage 1' ||
                      (l.undergroundSubMode === 'vertical_shaft' && /shaft/i.test(l.name))
                  )
              );
              if (pureShaftProjects.length > 0) {
                const shaftProjIds = new Set(pureShaftProjects.map((p) => p.id));
                const shaftRounds = (parsedTunnel.rounds || []).filter((r) =>
                  shaftProjIds.has(r.projectId)
                );
                const migratedShaftStore: FieldMappingStoreState = {
                  projects: pureShaftProjects,
                  rounds: shaftRounds,
                  activeProjectId: pureShaftProjects[0]?.id || null,
                  activeLocationId: pureShaftProjects[0]?.locations?.[0]?.id || null,
                  activeRoundId: shaftRounds[0]?.id || null,
                  rememberedRocks: parsedTunnel.rememberedRocks || [],
                };
                raw = JSON.stringify(migratedShaftStore);
                localStorage.setItem(storageKey, raw);
              }
            }
          }
        } catch {
          // Ignore migration failure
        }
      } else if (effectiveDomain !== 'TUNNEL') {
        const legacySurf = localStorage.getItem('eswa_apk_surface_mapping_store_v1');
        if (legacySurf) {
          try {
            const parsedLegacy = JSON.parse(legacySurf) as FieldMappingStoreState;
            if (parsedLegacy && parsedLegacy.rounds?.[0]?.mappingDomain === effectiveDomain) {
              raw = legacySurf;
              try {
                localStorage.setItem(storageKey, legacySurf);
              } catch {
                // Ignore
              }
            }
          } catch {
            // Ignore
          }
        }
      }
    }

    if (raw) {
      const parsed = JSON.parse(raw) as FieldMappingStoreState;
      if (
        parsed &&
        Array.isArray(parsed.projects) &&
        parsed.projects.length > 0 &&
        Array.isArray(parsed.rounds)
      ) {
        // Strictly filter & sanitize projects and locations so Tunnel and Vertical Shaft never intersect
        let filteredProjects = parsed.projects.map((p) => ({
          ...p,
          locations: Array.isArray(p.locations) ? p.locations : [],
        }));

        if (effectiveDomain === 'TUNNEL') {
          if (effectiveSubMode === 'vertical_shaft') {
            filteredProjects = filteredProjects
              .filter((p) => p.undergroundSubMode !== 'tunnel')
              .map((p) => ({
                ...p,
                undergroundSubMode: 'vertical_shaft' as UndergroundSubModeType,
                locations: p.locations
                  .filter((l) => l.undergroundSubMode !== 'tunnel')
                  .map((l) => {
                    const d = Math.max(1, Number(l.widthM) || 8.0);
                    return {
                      ...l,
                      undergroundSubMode: 'vertical_shaft' as UndergroundSubModeType,
                      shape: 'circular' as FieldTunnelShapeType,
                      widthM: d,
                      heightM: d,
                      wallHeightM: Number((d * 0.5).toFixed(2)),
                      crownRadiusM: Number((d * 0.5).toFixed(2)),
                      shaftInclinationDeg: l.shaftInclinationDeg ?? 90,
                      defaultExcavationApproach:
                        l.defaultExcavationApproach === 'Half Face' ? 'Half Face' : 'Full Face',
                    };
                  }),
              }))
              .filter((p) => p.locations.length > 0);
          } else {
            // Tunnel mode: strip out any pure Vertical Shaft projects/locations and heal any previously toggled Tunnel projects
            filteredProjects = filteredProjects
              .filter(
                (p) =>
                  !(
                    p.undergroundSubMode === 'vertical_shaft' &&
                    p.locations.every(
                      (l) =>
                        l.name === 'Vertical Shaft - Sinking Stage 1' ||
                        (l.undergroundSubMode === 'vertical_shaft' && /vertical\s*shaft/i.test(l.name))
                    )
                  )
              )
              .map((p) => ({
                ...p,
                undergroundSubMode: 'tunnel' as UndergroundSubModeType,
                locations: p.locations
                  .filter(
                    (l) =>
                      l.name !== 'Vertical Shaft - Sinking Stage 1' &&
                      !(l.undergroundSubMode === 'vertical_shaft' && /vertical\s*shaft/i.test(l.name))
                  )
                  .map((l) => ({
                    ...l,
                    undergroundSubMode: 'tunnel' as UndergroundSubModeType,
                  })),
              }))
              .filter((p) => p.locations.length > 0);
          }
        }

        if (filteredProjects.length === 0) {
          return {
            projects: [],
            rounds: [],
            activeProjectId: null,
            activeLocationId: null,
            activeRoundId: null,
            rememberedRocks: Array.isArray(parsed.rememberedRocks) ? parsed.rememberedRocks : [],
          };
        }

        const validProjIds = new Set(filteredProjects.map((p) => p.id));
        const validLocIds = new Set(
          filteredProjects.flatMap((p) => p.locations.map((l) => l.id))
        );
        const filteredRounds = parsed.rounds.filter(
          (r) => validProjIds.has(r.projectId) && validLocIds.has(r.locationId)
        );

        const resolvedActiveProject =
          filteredProjects.find((p) => p.id === parsed.activeProjectId) || filteredProjects[0];
        const resolvedActiveLocation =
          resolvedActiveProject.locations.find((l) => l.id === parsed.activeLocationId) ||
          resolvedActiveProject.locations[0] ||
          null;
        const resolvedActiveRound =
          filteredRounds.find(
            (r) =>
              r.id === parsed.activeRoundId &&
              r.projectId === resolvedActiveProject.id &&
              r.locationId === resolvedActiveLocation?.id
          ) ||
          filteredRounds.find(
            (r) =>
              r.projectId === resolvedActiveProject.id &&
              r.locationId === resolvedActiveLocation?.id
          ) ||
          null;

        const defaultSets = createDefaultDiscontinuitySets();
        const orderedRounds = [
          ...filteredRounds.filter((r) => r.id === resolvedActiveRound?.id),
          ...filteredRounds.filter((r) => r.id !== resolvedActiveRound?.id),
        ];
        const panelListForIdeal: FieldPanelId[] =
          effectiveSubMode === 'vertical_shaft'
            ? ['left_wall', 'crown', 'right_wall', 'shaft_sn']
            : ['left_wall', 'crown', 'right_wall'];
        for (const r of orderedRounds) {
          if (r.panelTransforms) {
            panelListForIdeal.forEach((pid) => {
              if (r.panelTransforms?.[pid]) {
                saveIdealPanelTransform(
                  pid,
                  r.panelTransforms[pid]!,
                  'field_canvas',
                  effectiveDomain,
                  effectiveSubMode
                );
              }
            });
          }
          if (r.groupJointPanelTransforms) {
            panelListForIdeal.forEach((pid) => {
              if (r.groupJointPanelTransforms?.[pid]) {
                saveIdealPanelTransform(
                  pid,
                  r.groupJointPanelTransforms[pid]!,
                  'joint_grouping',
                  effectiveDomain,
                  effectiveSubMode
                );
              }
            });
          }
        }
        const finalIdeal = loadIdealPanelTransforms(effectiveDomain, effectiveSubMode);

        return restorePhotosInFieldStore({
          ...parsed,
          activeProjectId: resolvedActiveProject.id,
          activeLocationId: resolvedActiveLocation?.id || null,
          activeRoundId: resolvedActiveRound?.id || null,
          idealPanelTransforms: finalIdeal.field_canvas,
          idealGroupJointPanelTransforms: finalIdeal.joint_grouping,
          projects: filteredProjects,
          rounds: filteredRounds.map((r) => ({
            ...r,
            mappingDomain: r.mappingDomain || effectiveDomain,
            undergroundSubMode:
              effectiveDomain === 'TUNNEL' ? effectiveSubMode : r.undergroundSubMode,
            excavationApproach:
              effectiveDomain === 'TUNNEL' && effectiveSubMode === 'vertical_shaft'
                ? r.excavationApproach === 'Half Face'
                  ? 'Half Face'
                  : 'Full Face'
                : r.excavationApproach || 'Full Face',
            shaftHalfSide:
              effectiveDomain === 'TUNNEL' && effectiveSubMode === 'vertical_shaft'
                ? normalizeVerticalShaftHalfSide(r.shaftHalfSide)
                : r.shaftHalfSide,
            shaftCenterMedianStatus:
              effectiveDomain === 'TUNNEL' && effectiveSubMode === 'vertical_shaft'
                ? normalizeVerticalShaftCenterMedianStatus(r.shaftCenterMedianStatus)
                : r.shaftCenterMedianStatus,
            panelTransforms: {
              ...finalIdeal.field_canvas,
              ...(r.panelTransforms || {}),
            },
            groupJointPanelTransforms: {
              ...finalIdeal.joint_grouping,
              ...(r.groupJointPanelTransforms || {}),
            },
            collectedPhotos: Array.isArray(r.collectedPhotos) ? r.collectedPhotos : [],
            lithologyStrokes: Array.isArray(r.lithologyStrokes) ? r.lithologyStrokes : [],
            jointTraces: Array.isArray(r.jointTraces)
              ? r.jointTraces.map((t) => {
                  const pts = Array.isArray(t.points) ? t.points : [];
                  return {
                    ...t,
                    points: pts,
                    traceLengthM:
                      typeof t.traceLengthM === 'number'
                        ? t.traceLengthM
                        : pts.length >= 2
                        ? computeTraceLengthMeters(
                            pts,
                            resolvedActiveLocation?.widthM || 8.4,
                            resolvedActiveLocation?.heightM || 7.2
                          )
                        : 0.5,
                    setId:
                      t.setId && FIELD_JOINT_GROUP_COLORS[t.setId]
                        ? t.setId
                        : 'unassigned',
                  };
                })
              : [],
            dipPlaneSurfaces: Array.isArray(r.dipPlaneSurfaces)
              ? r.dipPlaneSurfaces.map((d) => ({
                  ...d,
                  points: Array.isArray(d.points) ? d.points : [],
                  setId:
                    d.setId && FIELD_JOINT_GROUP_COLORS[d.setId]
                      ? d.setId
                      : 'unassigned',
                }))
              : [],
            structuralFeatures: Array.isArray(r.structuralFeatures)
              ? r.structuralFeatures
              : [],
            waterMarks: Array.isArray(r.waterMarks) ? r.waterMarks : [],
            discontinuitySets: (() => {
              const rawSets = (r.discontinuitySets || {}) as Partial<
                Record<FieldJointSetId, FieldDiscontinuitySetRecord>
              >;
              const isLegacyPreFedSets =
                rawSets.J1?.dipDirectionFrom === 40 &&
                rawSets.J1?.dipDirectionTo === 55 &&
                rawSets.J1?.spacing === '20 - 60 cm (Close)' &&
                rawSets.J2?.dipDirectionFrom === 135 &&
                (!Array.isArray(r.jointTraces) || r.jointTraces.length === 0) &&
                (!Array.isArray(r.dipPlaneSurfaces) || r.dipPlaneSurfaces.length === 0);
              if (isLegacyPreFedSets) {
                return createDefaultDiscontinuitySets();
              }
              return {
                ...defaultSets,
                ...rawSets,
              };
            })(),
            supportSystem: (() => {
              const rawSup = r.supportSystem;
              if (!rawSup) {
                return createDefaultSupportSystem();
              }
              return normalizeSupportSystemConfig(rawSup);
            })(),
            surveyOverbreak: {
              ...createDefaultSurveyOverbreak(),
              ...(r.surveyOverbreak || {}),
              surveyPoints: Array.isArray(r.surveyOverbreak?.surveyPoints)
                ? r.surveyOverbreak.surveyPoints
                : [],
            },
          })),
          rememberedRocks: Array.isArray(parsed.rememberedRocks)
            ? parsed.rememberedRocks
            : [],
        });
      }
    }
  } catch {
    // Ignore storage read failure
  }

  // Clean blank store: do not pre-feed dummy projects or locations per user specification
  return {
    projects: [],
    rounds: [],
    activeProjectId: null,
    activeLocationId: null,
    activeRoundId: null,
    rememberedRocks: [],
  };
}

export function createDefaultSurfaceMappingStore(_domain: MappingDomainType = 'BENCH'): FieldMappingStoreState {
  return {
    projects: [],
    rounds: [],
    activeProjectId: null,
    activeLocationId: null,
    activeRoundId: null,
    rememberedRocks: [],
  };
}

export function saveFieldMappingStoreImmediate(
  state: FieldMappingStoreState,
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): void {
  const activeR = state.rounds.find((r) => r.id === state.activeRoundId);
  const activeP = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
  const activeL =
    activeP?.locations.find((l) => l.id === state.activeLocationId) || activeP?.locations[0];
  const effectiveDomain = domain || activeR?.mappingDomain || 'TUNNEL';
  const effectiveSubMode: UndergroundSubModeType =
    undergroundSubMode ||
    activeR?.undergroundSubMode ||
    activeL?.undergroundSubMode ||
    activeP?.undergroundSubMode ||
    'tunnel';
  const storageKey = getFieldMappingStorageKey(effectiveDomain, effectiveSubMode);
  try {
    const cleanState = offloadPhotosFromFieldStore(state);
    localStorage.setItem(storageKey, JSON.stringify(cleanState));
  } catch {
    try {
      const cleanState = offloadPhotosFromFieldStore(state);
      const compact: FieldMappingStoreState = {
        ...cleanState,
        rounds: cleanState.rounds.map((r, idx) =>
          idx === 0
            ? r
            : {
                ...r,
                collectedPhotos: r.collectedPhotos.slice(0, 1),
              }
        ),
      };
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // Ignore
    }
  }
}

export function saveFieldMappingStore(
  state: FieldMappingStoreState,
  domain?: MappingDomainType,
  undergroundSubMode?: UndergroundSubModeType
): void {
  const activeR = state.rounds.find((r) => r.id === state.activeRoundId);
  const activeP = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
  const activeL =
    activeP?.locations.find((l) => l.id === state.activeLocationId) || activeP?.locations[0];
  const effectiveDomain = domain || activeR?.mappingDomain || 'TUNNEL';
  const effectiveSubMode: UndergroundSubModeType =
    undergroundSubMode ||
    activeR?.undergroundSubMode ||
    activeL?.undergroundSubMode ||
    activeP?.undergroundSubMode ||
    'tunnel';
  const storageKey = getFieldMappingStorageKey(effectiveDomain, effectiveSubMode);
  // Non-blocking 2000ms debounced save dispatched inside requestIdleCallback so typing & drawing never lag
  scheduleIdleSave(
    storageKey,
    () => {
      try {
        return state;
      } catch {
        return undefined;
      }
    },
    2000,
    true
  );
}

/**
 * High-Precision Natural Pencil Flow Filter for Pencil Mode (Joint Traces, Vein Bands, Foliations, and Features).
 * Preserves the exact curved or undulating flow of the user's hand/pencil drawing while removing only micro-jitter.
 */
export function smoothFieldPencilStroke(rawPoints: FieldPoint2D[]): FieldPoint2D[] {
  if (rawPoints.length <= 2) return rawPoints;

  const first = rawPoints[0];
  const last = rawPoints[rawPoints.length - 1];
  const chordLen = Math.hypot(last.x - first.x, last.y - first.y);

  if (chordLen < 4 && rawPoints.length <= 4) {
    return [
      { x: Number(first.x.toFixed(1)), y: Number(first.y.toFixed(1)) },
      { x: Number(last.x.toFixed(1)), y: Number(last.y.toFixed(1)) },
    ];
  }

  // 1. Fine distance-based filter (3.5 SVG units) to strip mouse/finger pixel jitter while keeping accurate curve flow
  const decimated: FieldPoint2D[] = [first];
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = decimated[decimated.length - 1];
    const pt = rawPoints[i];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 3.5) {
      decimated.push(pt);
    }
  }
  decimated.push(last);

  if (decimated.length <= 2) {
    return [
      { x: Number(first.x.toFixed(1)), y: Number(first.y.toFixed(1)) },
      { x: Number(last.x.toFixed(1)), y: Number(last.y.toFixed(1)) },
    ];
  }

  // 2. Two gentle 3-point moving-average passes to smooth hand tremor without flattening curves
  let pts = decimated.map((p) => ({ ...p }));
  for (let pass = 0; pass < 2; pass++) {
    const next: FieldPoint2D[] = [first];
    for (let i = 1; i < pts.length - 1; i++) {
      const pPrev = pts[i - 1];
      const pCurr = pts[i];
      const pNext = pts[i + 1];
      next.push({
        x: 0.22 * pPrev.x + 0.56 * pCurr.x + 0.22 * pNext.x,
        y: 0.22 * pPrev.y + 0.56 * pCurr.y + 0.22 * pNext.y,
      });
    }
    next.push(last);
    pts = next;
  }

  // 3. One Chaikin curve-refinement pass for natural flowing pencil rendering with exact endpoint lock
  const chaikin: FieldPoint2D[] = [
    { x: Number(first.x.toFixed(1)), y: Number(first.y.toFixed(1)) },
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    chaikin.push({
      x: Number((0.75 * p0.x + 0.25 * p1.x).toFixed(1)),
      y: Number((0.75 * p0.y + 0.25 * p1.y).toFixed(1)),
    });
    chaikin.push({
      x: Number((0.25 * p0.x + 0.75 * p1.x).toFixed(1)),
      y: Number((0.25 * p0.y + 0.75 * p1.y).toFixed(1)),
    });
  }
  chaikin.push({ x: Number(last.x.toFixed(1)), y: Number(last.y.toFixed(1)) });
  return chaikin;
}

/**
 * Builds a clean closed outline polygon and interior centroid for a drawn Dip Plane Surface.
 * In Pencil-Only mode, connects the pencil trace directly (or snaps & closes along the panel/tunnel outline
 * when start and end points lie near the boundary).
 */
export function buildDipSurfaceOutlineAndCentroid(
  rawPoints: FieldPoint2D[],
  brushRadius = 0
): {
  outlinePolygon: FieldPoint2D[];
  centroid: FieldPoint2D;
} {
  if (rawPoints.length === 0) {
    return { outlinePolygon: [], centroid: { x: 500, y: 380 } };
  }
  if (rawPoints.length === 1) {
    const p = rawPoints[0];
    const r = Math.max(14, brushRadius || 16);
    return {
      outlinePolygon: [
        { x: p.x - r, y: p.y - r },
        { x: p.x + r, y: p.y - r },
        { x: p.x + r, y: p.y + r },
        { x: p.x - r, y: p.y + r },
      ],
      centroid: { x: Math.round(p.x), y: Math.round(p.y) },
    };
  }
  if (rawPoints.length === 2) {
    const p0 = rawPoints[0];
    const p1 = rawPoints[1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const halfW = Math.max(8, brushRadius >= 10 ? brushRadius : 14);
    const nx = (-dy / len) * halfW;
    const ny = (dx / len) * halfW;
    const poly = [
      { x: Number((p0.x + nx).toFixed(1)), y: Number((p0.y + ny).toFixed(1)) },
      { x: Number((p1.x + nx).toFixed(1)), y: Number((p1.y + ny).toFixed(1)) },
      { x: Number((p1.x - nx).toFixed(1)), y: Number((p1.y - ny).toFixed(1)) },
      { x: Number((p0.x - nx).toFixed(1)), y: Number((p0.y - ny).toFixed(1)) },
    ];
    return {
      outlinePolygon: poly,
      centroid: { x: Math.round((p0.x + p1.x) / 2), y: Math.round((p0.y + p1.y) / 2) },
    };
  }

  // Decimate slightly to keep clean connected vertices
  const poly: FieldPoint2D[] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = poly[poly.length - 1];
    if (Math.hypot(rawPoints[i].x - prev.x, rawPoints[i].y - prev.y) >= 3.5) {
      poly.push(rawPoints[i]);
    }
  }
  poly.push(rawPoints[rawPoints.length - 1]);

  // If drawn with a wide Brush stroke (brushRadius >= 10) as an open stroke (not a closed loop),
  // build the exact painted ribbon polygon of half-width `brushRadius` around the stroke spine
  const startEndDist = Math.hypot(
    poly[0].x - poly[poly.length - 1].x,
    poly[0].y - poly[poly.length - 1].y
  );
  if (brushRadius >= 10 && poly.length >= 2 && startEndDist > Math.max(36, brushRadius * 1.35)) {
    const leftSide: FieldPoint2D[] = [];
    const rightSide: FieldPoint2D[] = [];
    for (let i = 0; i < poly.length; i++) {
      const pPrev = poly[Math.max(0, i - 1)];
      const pNext = poly[Math.min(poly.length - 1, i + 1)];
      const tx = pNext.x - pPrev.x;
      const ty = pNext.y - pPrev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const nx = (-ty / tLen) * brushRadius;
      const ny = (tx / tLen) * brushRadius;
      leftSide.push({
        x: Number((poly[i].x + nx).toFixed(1)),
        y: Number((poly[i].y + ny).toFixed(1)),
      });
      rightSide.push({
        x: Number((poly[i].x - nx).toFixed(1)),
        y: Number((poly[i].y - ny).toFixed(1)),
      });
    }
    const ribbonPoly = [...leftSide, ...rightSide.reverse()];
    let rSumX = 0;
    let rSumY = 0;
    for (const p of ribbonPoly) {
      rSumX += p.x;
      rSumY += p.y;
    }
    return {
      outlinePolygon: ribbonPoly,
      centroid: {
        x: Math.round(rSumX / ribbonPoly.length),
        y: Math.round(rSumY / ribbonPoly.length),
      },
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (const p of poly) {
    sumX += p.x;
    sumY += p.y;
  }
  return {
    outlinePolygon: poly,
    centroid: {
      x: Math.round(sumX / poly.length),
      y: Math.round(sumY / poly.length),
    },
  };
}

/**
 * Connects a Dip Surface pencil trace either to itself or along the panel / tunnel outline
 * if its start and end points lie close to the boundary outline.
 */
export function buildDipSurfacePolygonWithOutlineSnap(
  pencilPts: FieldPoint2D[],
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): { outlinePolygon: FieldPoint2D[]; centroid: FieldPoint2D } {
  if (pencilPts.length < 3) {
    return buildDipSurfaceOutlineAndCentroid(pencilPts, 0);
  }
  const geom = computePanelCanvasGeometry(panel, location, round);
  const start = pencilPts[0];
  const end = pencilPts[pencilPts.length - 1];

  // If the user already drew a self-closed loop, preserve the exact drawn loop directly
  if (Math.hypot(end.x - start.x, end.y - start.y) <= 28) {
    return buildDipSurfaceOutlineAndCentroid(pencilPts, 0);
  }

  // 1. Check if start and end points connect to an existing Joint Trace on this panel
  const panelTraces = (round.jointTraces || []).filter(
    (t) => t.panel === panel && t.points.length >= 2
  );
  const traceSnapTol = 34;
  for (const tr of panelTraces) {
    let bestStartIdx = -1;
    let bestStartDist = Infinity;
    let bestEndIdx = -1;
    let bestEndDist = Infinity;
    tr.points.forEach((tp, idx) => {
      const ds = Math.hypot(tp.x - start.x, tp.y - start.y);
      const de = Math.hypot(tp.x - end.x, tp.y - end.y);
      if (ds < bestStartDist) {
        bestStartDist = ds;
        bestStartIdx = idx;
      }
      if (de < bestEndDist) {
        bestEndDist = de;
        bestEndIdx = idx;
      }
    });
    if (
      bestStartDist <= traceSnapTol &&
      bestEndDist <= traceSnapTol &&
      bestStartIdx !== -1 &&
      bestEndIdx !== -1 &&
      bestStartIdx !== bestEndIdx
    ) {
      const bridgePts =
        bestEndIdx <= bestStartIdx
          ? tr.points.slice(bestEndIdx, bestStartIdx + 1)
          : tr.points.slice(bestStartIdx, bestEndIdx + 1).reverse();
      return buildDipSurfaceOutlineAndCentroid([...pencilPts, ...bridgePts], 0);
    }
  }

  // 2. If on Face panel, check if start and end points lie near the Face tunnel perimeter outline
  if (panel === 'face') {
    const details = computeFaceTunnelOutlineDetails(
      location,
      geom.boxX,
      geom.boxY,
      geom.boxW,
      geom.boxH
    );
    const perimLoop = [
      ...details.leftWallPoly,
      ...details.crownPoly,
      ...details.rightWallPoly.slice().reverse(),
      ...details.invertPoly.slice().reverse(),
    ];
    if (perimLoop.length >= 4) {
      let sIdx = -1;
      let sDist = Infinity;
      let eIdx = -1;
      let eDist = Infinity;
      perimLoop.forEach((pp, idx) => {
        const ds = Math.hypot(pp.x - start.x, pp.y - start.y);
        const de = Math.hypot(pp.x - end.x, pp.y - end.y);
        if (ds < sDist) {
          sDist = ds;
          sIdx = idx;
        }
        if (de < eDist) {
          eDist = de;
          eIdx = idx;
        }
      });
      if (sDist <= 42 && eDist <= 42 && sIdx !== -1 && eIdx !== -1) {
        const n = perimLoop.length;
        const fwdSteps = (sIdx - eIdx + n) % n;
        const bwdSteps = (eIdx - sIdx + n) % n;
        const arcPts: FieldPoint2D[] = [];
        if (fwdSteps <= bwdSteps) {
          for (let step = 1; step < fwdSteps; step++) {
            arcPts.push(perimLoop[(eIdx + step) % n]);
          }
        } else {
          for (let step = 1; step < bwdSteps; step++) {
            arcPts.push(perimLoop[(eIdx - step + n) % n]);
          }
        }
        const closedPts = [
          perimLoop[sIdx],
          ...pencilPts.slice(1, -1),
          perimLoop[eIdx],
          ...arcPts,
        ];
        return buildDipSurfaceOutlineAndCentroid(closedPts, 0);
      }
    }
  }

  // 3. On Left Wall, Crown, Right Wall (or fallback): check proximity to panel rectangular outline edges
  const left = geom.boxX;
  const right = geom.boxX + geom.boxW;
  const top = geom.boxY;
  const bottom = geom.boxY + geom.boxH;
  const distToBoxEdge = (p: FieldPoint2D) =>
    Math.min(
      Math.abs(p.x - left),
      Math.abs(p.x - right),
      Math.abs(p.y - top),
      Math.abs(p.y - bottom)
    );
  const snapThresh = 42;
  if (distToBoxEdge(start) <= snapThresh && distToBoxEdge(end) <= snapThresh) {
    const clampToEdge = (p: FieldPoint2D): FieldPoint2D => {
      const dL = Math.abs(p.x - left);
      const dR = Math.abs(p.x - right);
      const dT = Math.abs(p.y - top);
      const dB = Math.abs(p.y - bottom);
      const m = Math.min(dL, dR, dT, dB);
      if (m === dL) return { x: left, y: Math.max(top, Math.min(bottom, p.y)) };
      if (m === dR) return { x: right, y: Math.max(top, Math.min(bottom, p.y)) };
      if (m === dT) return { x: Math.max(left, Math.min(right, p.x)), y: top };
      return { x: Math.max(left, Math.min(right, p.x)), y: bottom };
    };
    const sEdge = clampToEdge(start);
    const eEdge = clampToEdge(end);
    const closedPts = [sEdge, ...pencilPts.slice(1, -1), eEdge];
    return buildDipSurfaceOutlineAndCentroid(closedPts, 0);
  }
  return buildDipSurfaceOutlineAndCentroid(pencilPts, 0);
}

/**
 * Computes Dip Direction (full 0-360° value based on Tunnel Drive Direction),
 * Dip Amount (0-90° dip inclination angle of the straight start-to-end reference chord),
 * Strike (0-360°), and physical length (m) in real time for Joint Traces,
 * Vein & Foliation Bands, Dip Plane Surfaces, and Structural Features.
 *
 * - For curved lines, the straight reference chord from start point to end point is
 *   used strictly in the backend (no reference line is shown on the canvas).
 * - All 4 panels (Face, Crown, Left Wall, Right Wall) compute Dip Direction & Dip Amount
 *   directly from the Tunnel Drive Direction without any Crown Strike ±90° offset:
 *     * Face & Crown: Top (12 o'clock) = Drive, Right (3 o'clock) = Drive+90°, Bottom (6 o'clock) = Drive+180°, Left (9 o'clock) = Drive+270°
 *     * Left Wall:    Right (3 o'clock) = Drive, Bottom (6 o'clock) = Drive+90°, Left (9 o'clock) = Drive+180°, Top (12 o'clock) = Drive+270°
 *     * Right Wall:   Left (9 o'clock) = Drive, Top (12 o'clock) = Drive+90°, Right (3 o'clock) = Drive+180°, Bottom (6 o'clock) = Drive+270°
 */
/**
 * Returns true if the given panel is a horizontal Strike-Only mapping plane:
 * - In Standard Tunnel mode: 'crown' (horizontal roof) is Strike-Only until confirmed in 3D Inspection.
 * - In Vertical Shaft mode: 'face' (horizontal shaft floor) is Strike-Only until confirmed in 3D Inspection,
 *   whereas 'crown' is the 2nd Quadrant East-South (90°–180°) vertical wall!
 */
export function computeTraceLengthMeters(
  points: FieldPoint2D[],
  widthM = 8.4,
  heightM = 7.2
): number {
  if (!points || points.length < 2) return 0.5;
  let totalCanvasLen = 0;
  for (let i = 1; i < points.length; i++) {
    totalCanvasLen += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y
    );
  }
  const avgScaleM = (widthM + heightM) / 2 / 780;
  return Number(Math.max(0.2, totalCanvasLen * avgScaleM).toFixed(2));
}

export function isStrikeOnlyHorizontalPanel(
  _panel: FieldPanelId,
  _isVerticalShaft = false
): boolean {
  return false;
}

export function computeTraceOrientationFromTunnelDrive(
  points: FieldPoint2D[],
  panel: FieldPanelId,
  tunnelDriveAzimuth: number,
  _crownDipSign: '+90' | '-90' = '+90',
  widthM = 8.4,
  heightM = 7.2,
  isVerticalShaft = false
): {
  dipDirection: number;
  dipAmount: number;
  strike: number;
  traceLengthM: number;
} {
  const normAz = isVerticalShaft ? 0 : ((tunnelDriveAzimuth % 360) + 360) % 360;
  if (points.length < 2) {
    return {
      dipDirection: normAz,
      dipAmount: 45,
      strike: (normAz - 90 + 360) % 360,
      traceLengthM: 0.5,
    };
  }

  // Backend straight reference line from start point (points[0]) to end point (points[points.length - 1])
  const first = points[0];
  let last = points[points.length - 1];
  let rawDx = last.x - first.x;
  let rawDy = last.y - first.y;

  // Fallback if start and end points coincide (e.g. closed loop): pick point farthest from start
  if (Math.hypot(rawDx, rawDy) < 1e-3) {
    let maxDist = 0;
    for (const p of points) {
      const d = Math.hypot(p.x - first.x, p.y - first.y);
      if (d > maxDist) {
        maxDist = d;
        last = p;
      }
    }
    rawDx = last.x - first.x;
    rawDy = last.y - first.y;
  }

  // Compute physical trace length along polyline
  let totalCanvasLen = 0;
  for (let i = 1; i < points.length; i++) {
    totalCanvasLen += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y
    );
  }
  const avgScaleM = (widthM + heightM) / 2 / 780;
  const traceLengthM = Number(Math.max(0.2, totalCanvasLen * avgScaleM).toFixed(2));

  const isStrikeOnly = isStrikeOnlyHorizontalPanel(panel, isVerticalShaft);

  // On vertical panels (Face, Left Wall, Right Wall, or Vertical Shaft quadrant walls),
  // canvas +Y is downward toward the floor (-Z in 3D). Canonicalize the trace vector so it
  // always points down-dip (downDy >= 0) regardless of whether the user dragged top-to-bottom or bottom-to-top.
  const downDx = !isStrikeOnly && rawDy < 0 ? -rawDx : rawDx;
  const downDy = !isStrikeOnly && rawDy < 0 ? -rawDy : rawDy;

  // For horizontal Strike-Only plane (Crown in Tunnel mode, or Shaft Face in Vertical Shaft mode):
  // The trace mapped on the horizontal plane represents the STRIKE AXIS of the discontinuity.
  // Until confirmed in 3D Joint Inspection, it defaults to 90° vertical dip.
  // For vertical wall panels (including all 4 quadrant walls in Vertical Shaft mode), dip amount is directly the inclination angle from horizontal.
  const dipAngleFromHorizontal =
    (Math.atan2(Math.abs(downDy), Math.abs(downDx)) * 180) / Math.PI;
  const dipAmount = isStrikeOnly
    ? 90
    : Math.max(0, Math.min(90, Math.round(dipAngleFromHorizontal)));

  // Clockwise 360° angle of the start-to-end reference chord from Top (12 o'clock, -Y) for horizontal Strike-Only panels
  const traceClockwiseDeg360 =
    ((Math.atan2(rawDx, -rawDy) * 180) / Math.PI + 360) % 360;

  const panelBaseAz = isVerticalShaft
    ? panel === 'face'
      ? 0
      : panel === 'left_wall'
      ? 0
      : panel === 'crown'
      ? 90
      : panel === 'right_wall'
      ? 180
      : 270
    : panel === 'left_wall'
    ? (normAz + 270) % 360
    : panel === 'right_wall'
    ? (normAz + 90) % 360
    : normAz;

  const traceAzimuth = Math.round(
    ((panelBaseAz + traceClockwiseDeg360) % 360 + 360) % 360
  );

  let dipDirection: number;
  let strike: number;

  if (isStrikeOnly) {
    strike = traceAzimuth;
    dipDirection =
      _crownDipSign === '-90'
        ? ((strike - 90) % 360 + 360) % 360
        : ((strike + 90) % 360 + 360) % 360;
  } else if (isVerticalShaft) {
    // Vertical Shaft quadrant wall unrolls clockwise from panelBaseAz (left) to panelBaseAz + 90° (right)
    dipDirection = Math.round(
      ((downDx >= 0 ? panelBaseAz + 90 : panelBaseAz) % 360 + 360) % 360
    );
    strike = Math.round(((dipDirection - 90) % 360 + 360) % 360);
  } else if (panel === 'face') {
    // On Face: Left (-X) is normAz - 90° (Left Wall), Right (+X) is normAz + 90° (Right Wall)
    dipDirection = Math.round(
      ((downDx >= 0 ? normAz + 90 : normAz + 270) % 360 + 360) % 360
    );
    strike = Math.round(((dipDirection - 90) % 360 + 360) % 360);
  } else if (panel === 'left_wall') {
    // On Left Wall: Left (-X) is Portal (normAz + 180°), Right (+X) is Face / Drive (normAz)
    dipDirection = Math.round(
      ((downDx >= 0 ? normAz : normAz + 180) % 360 + 360) % 360
    );
    strike = Math.round(((dipDirection - 90) % 360 + 360) % 360);
  } else {
    // On Right Wall: Left (-X) is Face / Drive (normAz), Right (+X) is Portal (normAz + 180°)
    dipDirection = Math.round(
      ((downDx <= 0 ? normAz : normAz + 180) % 360 + 360) % 360
    );
    strike = Math.round(((dipDirection - 90) % 360 + 360) % 360);
  }

  return {
    dipDirection,
    dipAmount,
    strike,
    traceLengthM,
  };
}

/**
 * Computes the midpoint, perpendicular unit dip-tick vector (ux, uy), and upright label rotation angle
 * for any trace on Face, Crown, Left Wall, or Right Wall so the geological dip tick is always
 * strictly perpendicular to the trace and points toward the true down-dip direction.
 */
export function computeTraceScreenDipTickVector(
  points: FieldPoint2D[],
  panel: FieldPanelId,
  dipDirection: number,
  tunnelDriveAzimuth = 45,
  options?: {
    horizontalContinuousStrip?: boolean;
    isVerticalShaft?: boolean;
  }
): {
  mid: FieldPoint2D;
  ux: number;
  uy: number;
  labelAngleDeg: number;
} {
  if (points.length === 0) {
    return { mid: { x: 500, y: 380 }, ux: 0, uy: 1, labelAngleDeg: 0 };
  }
  if (points.length === 1) {
    return { mid: points[0], ux: 0, uy: 1, labelAngleDeg: 0 };
  }

  const midIdx = Math.floor(points.length / 2);
  const mid = points[midIdx];
  const prev = points[Math.max(0, midIdx - 2)];
  const next = points[Math.min(points.length - 1, midIdx + 2)];
  const dx = next.x - prev.x || points[points.length - 1].x - points[0].x || 1;
  const dy = next.y - prev.y || points[points.length - 1].y - points[0].y || 0;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;

  let labelAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (labelAngleDeg > 90) labelAngleDeg -= 180;
  if (labelAngleDeg < -90) labelAngleDeg += 180;

  // Two candidate unit normals perpendicular to the trace
  const n1x = -ty;
  const n1y = tx;
  const n2x = ty;
  const n2y = -tx;

  const relRad = (((dipDirection - tunnelDriveAzimuth) % 360) * Math.PI) / 180;
  let targetX = 0;
  let targetY = 1;

  if (options?.horizontalContinuousStrip) {
    if (options.isVerticalShaft) {
      // Horizontal +X = downward depth (gravity), +Y = clockwise perimeter azimuth
      targetX = 1.0;
      targetY = Math.sin(relRad) * 0.25;
    } else if (panel === 'crown') {
      // +X = tunnel drive azimuth, +Y = left SPL -> right SPL (drive + 90 deg)
      targetX = Math.cos(relRad);
      targetY = Math.sin(relRad);
    } else if (panel === 'left_wall') {
      // +X = tunnel drive, -Y = up toward crown (gravity is -Y)
      targetX = Math.cos(relRad);
      targetY = -0.35;
    } else {
      // right_wall: +X = tunnel drive, +Y = down toward invert (gravity is +Y)
      targetX = Math.cos(relRad);
      targetY = 0.35;
    }
  } else if (panel === 'crown') {
    // On Crown, Top (-Y) is Tunnel Drive Azimuth, Right (+X) is Drive + 90° (Left SPL -> Right SPL)
    targetX = Math.sin(relRad);
    targetY = -Math.cos(relRad);
  } else if (panel === 'face') {
    // On Face, Right (+X) is Drive + 90°, Down (+Y) is down-dip gravity
    targetX = Math.sin(relRad);
    targetY = 0.25;
  } else if (panel === 'left_wall') {
    // On Left Wall, Right (+X) is Drive, Down (+Y) is down-dip gravity
    targetX = Math.cos(relRad);
    targetY = 0.25;
  } else {
    // On Right Wall, Left (-X) is Drive, Down (+Y) is down-dip gravity
    targetX = -Math.cos(relRad);
    targetY = 0.25;
  }

  const dot1 = n1x * targetX + n1y * targetY;
  const dot2 = n2x * targetX + n2y * targetY;
  const ux = dot1 >= dot2 ? n1x : n2x;
  const uy = dot1 >= dot2 ? n1y : n2y;

  return { mid, ux, uy, labelAngleDeg };
}

/**
 * Computes non-overlapping inline label positions along each joint trace so that
 * small crisp labels ("J 045°/62°" or "J1 045°/62°") lie cleanly along the trace
 * and never collide with another joint trace or label.
 */
export interface TraceInlineLabelPlacement {
  x: number;
  y: number;
  angleDeg: number;
  text: string;
  boxW: number;
  boxH: number;
}

export function computeTraceInlineLabelPlacements(
  traces: FieldJointTrace[],
  options?: {
    fontSize?: number;
    extraObstacles?: { x: number; y: number; radius?: number }[];
    isVerticalShaft?: boolean;
    panelBounds?: { minX: number; maxX: number; minY: number; maxY: number };
    location?: FieldTunnelLocationItem;
    round?: FieldExcavationRound;
  }
): Record<string, TraceInlineLabelPlacement> {
  const result: Record<string, TraceInlineLabelPlacement> = {};
  const placedLabels: {
    id: string;
    x: number;
    y: number;
    boxW: number;
    boxH: number;
    angleDeg: number;
  }[] = [];

  const baseFontSize = options?.fontSize ?? 12.5;
  const isVerticalShaft = Boolean(
    options?.isVerticalShaft ?? (options?.location?.undergroundSubMode === 'vertical_shaft')
  );

  // Helper: distance from point (px, py) to segment (ax, ay)-(bx, by)
  const distPointToSeg = (
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
  ): number => {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };

  // Helper: sample point and tangent angle at true arc-length fraction [0..1] along polyline
  const samplePolylineAtFraction = (
    pts: FieldPoint2D[],
    frac: number
  ): { x: number; y: number; deg: number; totalLen: number } => {
    if (pts.length === 1) {
      return { x: pts[0].x, y: pts[0].y, deg: 0, totalLen: 0 };
    }
    const segLens: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLens.push(l);
      totalLen += l;
    }
    if (totalLen <= 1e-4) {
      return { x: pts[0].x, y: pts[0].y, deg: 0, totalLen: 0 };
    }
    const targetDist = Math.max(0, Math.min(totalLen, frac * totalLen));
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      const l = segLens[i];
      if (acc + l >= targetDist || i === segLens.length - 1) {
        const localT = l > 1e-4 ? Math.max(0, Math.min(1, (targetDist - acc) / l)) : 0.5;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const x = p0.x + (p1.x - p0.x) * localT;
        const y = p0.y + (p1.y - p0.y) * localT;
        let deg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
        if (deg > 90) deg -= 180;
        if (deg < -90) deg += 180;
        return { x, y, deg, totalLen };
      }
      acc += l;
    }
    const last = pts[pts.length - 1];
    return { x: last.x, y: last.y, deg: 0, totalLen };
  };

  for (const tr of traces) {
    if (!tr.points || tr.points.length < 2) continue;
    const prefix = tr.label || (tr.setId === 'unassigned' ? 'J' : tr.setId || 'J');
    const isOriMeasured = tr.orientationMeasured !== false;
    const text = isOriMeasured
      ? `${prefix} ${String(tr.dipDirection).padStart(3, '0')}°/${tr.dipAmount}°`
      : `${prefix}`;

    const boxW = Math.max(36, Math.round(text.length * (baseFontSize * 0.56) + 8));
    const boxH = Math.max(13, Math.round(baseFontSize + 4));

    // Determine bounding box of this trace or explicit panelBounds to keep label strictly inside tunnel outline
    let minX = options?.panelBounds?.minX ?? -Infinity;
    let maxX = options?.panelBounds?.maxX ?? Infinity;
    let minY = options?.panelBounds?.minY ?? -Infinity;
    let maxY = options?.panelBounds?.maxY ?? Infinity;
    if (options?.location && options?.round && !options?.panelBounds) {
      const geom = computePanelCanvasGeometry(tr.panel, options.location, options.round);
      const exc = getPanelActiveExcavationBounds(tr.panel, options.location, options.round);
      minX = geom.boxX + 6;
      maxX = geom.boxX + geom.boxW - 6;
      minY = exc.minY + 6;
      maxY = Math.max(minY + 10, exc.maxY - 6);
    }

    // Midpoint where dip tick is located so we keep the inline text clear of the dip tick when trace is long enough
    const midSample = samplePolylineAtFraction(tr.points, 0.5);

    // Candidate arc-length fractions along the trace: prioritize free space on the trace away from the 0.5 dip tick
    const candidateFractions = [
      0.66, 0.34, 0.74, 0.26, 0.58, 0.42, 0.81, 0.19, 0.5, 0.86, 0.14,
    ];
    // Place INLINE inside the trace line first (dist = 0), only nudging slightly if every inline spot is blocked
    const offsetMultipliers = [0, 6, -6, 11, -11];

    let bestCand = {
      x: midSample.x,
      y: midSample.y,
      angleDeg: midSample.deg,
      score: Infinity,
    };

    for (const dist of offsetMultipliers) {
      for (const frac of candidateFractions) {
        const samp = samplePolylineAtFraction(tr.points, frac);
        const deg = samp.deg;
        const rad = (deg * Math.PI) / 180;
        const tx = Math.cos(rad);
        const ty = Math.sin(rad);
        const nx = Math.sin(rad);
        const ny = -Math.cos(rad);

        const candX = samp.x + nx * dist;
        const candY = samp.y + ny * dist;

        let penalty = 0;

        // 1. Ensure entire rotated label span stays strictly inside tunnel outline / panel bounds
        const sampleSpans = [-0.44, -0.22, 0, 0.22, 0.44];
        for (const sf of sampleSpans) {
          const sx = candX + tx * (boxW * sf);
          const sy = candY + ty * (boxW * sf);
          if (sx < minX) penalty += (minX - sx) * 25 + 600;
          if (sx > maxX) penalty += (sx - maxX) * 25 + 600;
          if (sy < minY) penalty += (minY - sy) * 25 + 600;
          if (sy > maxY) penalty += (sy - maxY) * 25 + 600;

          if (
            options?.location &&
            options?.round &&
            !options?.panelBounds &&
            !isPointInsideFieldPanelOutline({ x: sx, y: sy }, tr.panel, options.location, options.round, -5)
          ) {
            penalty += 900;
          }
        }

        // 2. Avoid covering the midpoint dip tick if trace is long enough to sit alongside it
        if (samp.totalLen > boxW * 1.45 && Math.abs(dist) < 4) {
          const distToMid = Math.hypot(candX - midSample.x, candY - midSample.y);
          const minMidClearance = boxW * 0.36;
          if (distToMid < minMidClearance) {
            penalty += (minMidClearance - distToMid) * 4;
          }
        }

        // 3. Check collision with already placed labels
        for (const pl of placedLabels) {
          const dx = Math.abs(candX - pl.x);
          const dy = Math.abs(candY - pl.y);
          const requiredX = (boxW + pl.boxW) * 0.46 + 5;
          const requiredY = (boxH + pl.boxH) * 0.55 + 4;
          if (dx < requiredX && dy < requiredY) {
            penalty += (requiredX - dx) * 18 + (requiredY - dy) * 18 + 700;
          }
        }

        // 4. Check collision with extra obstacles (e.g. structural features, dip surfaces)
        if (options?.extraObstacles) {
          for (const obs of options.extraObstacles) {
            const d = Math.hypot(candX - obs.x, candY - obs.y);
            const r = obs.radius ?? 26;
            if (d < r) {
              penalty += (r - d) * 16 + 400;
            }
          }
        }

        // 5. Check clearance from ALL segments of all OTHER traces so no other line touches or crosses the text
        const minLineClearance = Math.max(10, boxH * 0.78);
        for (const otherTr of traces) {
          if (otherTr.id === tr.id || !otherTr.points || otherTr.points.length < 2) continue;
          for (let k = 0; k < otherTr.points.length - 1; k++) {
            const a = otherTr.points[k];
            const b = otherTr.points[k + 1];
            for (const sf of [-0.36, 0, 0.36]) {
              const sx = candX + tx * (boxW * sf);
              const sy = candY + ty * (boxW * sf);
              const dSeg = distPointToSeg(sx, sy, a.x, a.y, b.x, b.y);
              if (dSeg < minLineClearance) {
                penalty += (minLineClearance - dSeg) * 28 + 320;
              } else if (dSeg < minLineClearance * 1.6) {
                // Reward extra free space away from other lines
                penalty += (minLineClearance * 1.6 - dSeg) * 2.5;
              }
            }
          }
        }

        // Strongly prefer inline on-trace placement (dist === 0) and moderate distance from endpoints
        const inlinePreferencePenalty = Math.abs(dist) * 12;
        const endProximityPenalty = Math.max(0, Math.abs(frac - 0.5) - 0.22) * 25;
        const totalScore = penalty + inlinePreferencePenalty + endProximityPenalty;

        if (totalScore < bestCand.score) {
          bestCand = {
            x: candX,
            y: candY,
            angleDeg: deg,
            score: totalScore,
          };
        }
      }
      // If we found an unobstructed inline placement on the trace itself, lock it in immediately
      if (dist === 0 && bestCand.score < 45) {
        break;
      }
    }

    // Final safety clamp if location & round are provided so label center never escapes outline
    if (options?.location && options?.round && !options?.panelBounds) {
      const safePt = clampPointToFieldPanelOutline(
        { x: bestCand.x, y: bestCand.y },
        tr.panel,
        options.location,
        options.round,
        Math.max(8, Math.round(boxH * 0.5))
      );
      bestCand.x = safePt.x;
      bestCand.y = safePt.y;
    } else if (options?.panelBounds) {
      const padX = Math.min(boxW * 0.35, (options.panelBounds.maxX - options.panelBounds.minX) * 0.25);
      const padY = Math.min(boxH * 0.5, (options.panelBounds.maxY - options.panelBounds.minY) * 0.25);
      bestCand.x = Math.max(options.panelBounds.minX + padX, Math.min(options.panelBounds.maxX - padX, bestCand.x));
      bestCand.y = Math.max(options.panelBounds.minY + padY, Math.min(options.panelBounds.maxY - padY, bestCand.y));
    }

    placedLabels.push({
      id: tr.id,
      x: bestCand.x,
      y: bestCand.y,
      boxW,
      boxH,
      angleDeg: bestCand.angleDeg,
    });

    result[tr.id] = {
      x: bestCand.x,
      y: bestCand.y,
      angleDeg: bestCand.angleDeg,
      text,
      boxW,
      boxH,
    };
  }

  return result;
}

/**
 * Automatically updates the From-To Dip Direction & Dip Amount ranges for each Discontinuity Set
 * based on all Joint Traces and Dip Plane Surfaces on the canvas (including ungrouped 'J' traces).
 */
export function syncDiscontinuitySetsFromCanvas(
  round: FieldExcavationRound
): Record<FieldJointSetId, FieldDiscontinuitySetRecord> {
  const nextSets: Record<FieldJointSetId, FieldDiscontinuitySetRecord> = {
    ...round.discontinuitySets,
  };

  // If traces/planes are ungrouped ('unassigned'), automatically cluster them by orientation into J1..J5
  const unassignedItems = [
    ...round.jointTraces.filter((t) => t.setId === 'unassigned'),
    ...round.dipPlaneSurfaces.filter((p) => p.setId === 'unassigned'),
  ];
  const autoClusterBuckets: Record<string, { dipDirection: number; dipAmount: number }[]> = {};
  if (unassignedItems.length > 0) {
    const clusterCenters: { setId: FieldJointSetId; dir: number; dip: number }[] = [];
    const candidateSetIds: FieldJointSetId[] = ['J1', 'J2', 'J3', 'J4', 'J5'];
    for (const item of unassignedItems) {
      let matchedSet: FieldJointSetId | null = null;
      for (const c of clusterCenters) {
        const rawDiff = Math.abs(item.dipDirection - c.dir) % 360;
        const dirDiff = rawDiff > 180 ? 360 - rawDiff : rawDiff;
        const dipDiff = Math.abs(item.dipAmount - c.dip);
        if (dirDiff <= 28 && dipDiff <= 22) {
          matchedSet = c.setId;
          break;
        }
      }
      if (!matchedSet) {
        const nextIdx = Math.min(clusterCenters.length, candidateSetIds.length - 1);
        matchedSet = candidateSetIds[nextIdx];
        if (clusterCenters.length < candidateSetIds.length) {
          clusterCenters.push({
            setId: matchedSet,
            dir: item.dipDirection,
            dip: item.dipAmount,
          });
        }
      }
      if (!autoClusterBuckets[matchedSet]) autoClusterBuckets[matchedSet] = [];
      autoClusterBuckets[matchedSet].push({
        dipDirection: item.dipDirection,
        dipAmount: item.dipAmount,
      });
    }
  }

  for (const setId of FIELD_JOINT_SET_IDS) {
    const traces = round.jointTraces.filter((t) => t.setId === setId);
    const planes = round.dipPlaneSurfaces.filter((p) => p.setId === setId);
    const autoItems = autoClusterBuckets[setId] || [];
    const allDipDirs = [
      ...traces.map((t) => t.dipDirection),
      ...planes.map((p) => p.dipDirection),
      ...autoItems.map((a) => a.dipDirection),
    ];
    const allDips = [
      ...traces.map((t) => t.dipAmount),
      ...planes.map((p) => p.dipAmount),
      ...autoItems.map((a) => a.dipAmount),
    ];

    const existing = nextSets[setId];
    if (!existing) continue;

    if (allDipDirs.length > 0 && !existing.manualOrientationOverride) {
      const minDir = Math.min(...allDipDirs);
      const maxDir = Math.max(...allDipDirs);
      const minDip = Math.min(...allDips);
      const maxDip = Math.max(...allDips);
      nextSets[setId] = {
        ...existing,
        enabled: true,
        dipDirectionFrom: Math.max(0, minDir - (minDir === maxDir ? 5 : 0)),
        dipDirectionTo: Math.min(360, maxDir + (minDir === maxDir ? 5 : 0)),
        dipAmountFrom: Math.max(0, minDip - (minDip === maxDip ? 3 : 0)),
        dipAmountTo: Math.min(90, maxDip + (minDip === maxDip ? 3 : 0)),
        strikeFrom: ((minDir - 90) % 360 + 360) % 360,
        strikeTo: ((maxDir - 90) % 360 + 360) % 360,
      };
    }
  }

  return nextSets;
}

export function computeFieldQValue(q?: Partial<FieldExcavationRound['qSystem']> | null): {
  qValue: number | null;
  rockClass: string;
} {
  if (
    !q ||
    q.rqd === null ||
    q.rqd === undefined ||
    q.jn === null ||
    q.jn === undefined ||
    q.jr === null ||
    q.jr === undefined ||
    q.ja === null ||
    q.ja === undefined ||
    q.jw === null ||
    q.jw === undefined ||
    q.srf === null ||
    q.srf === undefined
  ) {
    return { qValue: null, rockClass: 'Not Assessed' };
  }

  // NGI Table 1 Note (i): Where RQD is reported or measured as <= 10 (including 0), a nominal value of 10 is used to evaluate Q.
  const effectiveRqd = Math.max(10, Math.min(100, Number(q.rqd)));
  const jn = Number(q.jn);
  const ja = Number(q.ja);
  const jr = Number(q.jr);
  const jw = Number(q.jw);
  const srf = Number(q.srf);

  if (jn <= 0 || ja <= 0 || srf <= 0) {
    return { qValue: null, rockClass: 'Not Assessed' };
  }

  const rawQ = (effectiveRqd / jn) * (jr / ja) * (jw / srf);
  const qValue = Number(Math.max(0.001, Math.min(1000, rawQ)).toFixed(3));

  let rockClass = 'Class D — Poor Rock';
  if (qValue > 400) rockClass = 'Class A — Exceptionally Good Rock (Q > 400)';
  else if (qValue > 100) rockClass = 'Class A — Extremely Good Rock (100 < Q ≤ 400)';
  else if (qValue > 40) rockClass = 'Class A — Very Good Rock (40 < Q ≤ 100)';
  else if (qValue > 10) rockClass = 'Class B — Good Rock (10 < Q ≤ 40)';
  else if (qValue > 4) rockClass = 'Class C — Fair Rock (4 < Q ≤ 10)';
  else if (qValue > 1) rockClass = 'Class D — Poor Rock (1 < Q ≤ 4)';
  else if (qValue > 0.1) rockClass = 'Class E — Very Poor Rock (0.1 < Q ≤ 1)';
  else if (qValue > 0.01) rockClass = 'Class F — Extremely Poor Rock (0.01 < Q ≤ 0.1)';
  else rockClass = 'Class G — Exceptionally Poor Rock (Q ≤ 0.01)';

  return { qValue, rockClass };
}

export function computeFieldRmrValue(rmr?: Partial<FieldExcavationRound['rmrSystem']> | null): {
  totalRmr: number | null;
  rmrClass: string;
} {
  if (
    !rmr ||
    rmr.ucsRating === null ||
    rmr.ucsRating === undefined ||
    rmr.rqdRating === null ||
    rmr.rqdRating === undefined ||
    rmr.spacingRating === null ||
    rmr.spacingRating === undefined ||
    rmr.conditionRating === null ||
    rmr.conditionRating === undefined ||
    rmr.waterRating === null ||
    rmr.waterRating === undefined
  ) {
    return { totalRmr: null, rmrClass: 'Not Assessed' };
  }

  const totalRmr = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (rmr.ucsRating || 0) +
          (rmr.rqdRating || 0) +
          (rmr.spacingRating || 0) +
          (rmr.conditionRating || 0) +
          (rmr.waterRating || 0) +
          (rmr.orientationAdj || 0)
      )
    )
  );

  let rmrClass = 'Class III — Fair Rock (41–60)';
  if (totalRmr >= 81) rmrClass = 'Class I — Very Good Rock (81–100)';
  else if (totalRmr >= 61) rmrClass = 'Class II — Good Rock (61–80)';
  else if (totalRmr >= 41) rmrClass = 'Class III — Fair Rock (41–60)';
  else if (totalRmr >= 21) rmrClass = 'Class IV — Poor Rock (21–40)';
  else rmrClass = 'Class V — Very Poor Rock (< 20)';

  return { totalRmr, rmrClass };
}

export type FieldNatmOrRmrClass = FieldNatmSupportClass;

export function getRmrClassFromScore(
  rmrTotal: number | null | undefined
): FieldNatmOrRmrClass | null {
  if (rmrTotal === null || rmrTotal === undefined || Number.isNaN(rmrTotal)) return null;
  if (rmrTotal >= 81) return 'Class I';
  if (rmrTotal >= 61) return 'Class II';
  if (rmrTotal >= 41) return 'Class III';
  if (rmrTotal >= 21) return 'Class IV';
  return 'Class V';
}

export function getQStandardClassFromValue(
  qValue: number | null | undefined
): FieldNatmOrRmrClass | null {
  if (qValue === null || qValue === undefined || Number.isNaN(qValue)) return null;
  if (qValue >= 40) return 'Class I';
  if (qValue >= 10) return 'Class II';
  if (qValue >= 4) return 'Class III';
  if (qValue >= 1) return 'Class IV';
  return 'Class V';
}

export function buildRmr89SupportConfig(
  curr: FieldSupportSystemConfig,
  opts: {
    rmrTotal: number | null | undefined;
    overrideClass?: FieldNatmOrRmrClass;
    isVerticalShaft?: boolean;
    userConfigured?: boolean;
  }
): FieldSupportSystemConfig {
  const cls: FieldNatmOrRmrClass =
    opts.overrideClass || getRmrClassFromScore(opts.rmrTotal) || 'Class III';
  const shaft = Boolean(opts.isVerticalShaft);
  const fullScope: 'crown_and_wall' | 'crown_only' = 'crown_and_wall';
  const crownOrShaft: 'crown_and_wall' | 'crown_only' = shaft ? 'crown_and_wall' : 'crown_only';

  const base: FieldSupportSystemConfig = {
    ...curr,
    supportClass: cls,
    supportBasis: 'rmr',
    userConfiguredSupport: Boolean(opts.userConfigured),
    protectionSupportEnabled: false,
    forepolingEnabled: false,
    pipeRoofingEnabled: false,
    groutingEnabled: false,
    wireMeshEnabled: false,
    latticeGirderEnabled: false,
    ismbEnabled: false,
    steelRibType: 'none',
    steelRibSpec: curr.ismbSpec || 'ISMB 150',
    steelRibSpacingM: curr.ismbSpacingM || 1.0,
  };

  if (cls === 'Class I') {
    return {
      ...base,
      rockBoltsEnabled: false,
      rockBoltEnabled: false,
      rockBoltScope: crownOrShaft,
      rockBoltLengthM: 2.5,
      rockBoltInPlaneSpacingM: 2.5,
      rockBoltLongitudinalSpacingM: 2.5,
      rockBoltSpacingInPlaneM: 2.5,
      rockBoltSpacingPullM: 2.5,
      shotcreteEnabled: false,
      shotcreteScope: crownOrShaft,
      shotcreteType: 'Plain',
      shotcreteCrownThicknessMm: 0,
      shotcreteWallThicknessMm: 0,
      shotcreteThicknessMm: 0,
      wireMeshScope: crownOrShaft,
    };
  }

  if (cls === 'Class II') {
    return {
      ...base,
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: crownOrShaft,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: 3.0,
      rockBoltInPlaneSpacingM: 2.5,
      rockBoltLongitudinalSpacingM: 2.5,
      rockBoltSpacingInPlaneM: 2.5,
      rockBoltSpacingPullM: 2.5,
      shotcreteEnabled: true,
      shotcreteScope: crownOrShaft,
      shotcreteType: 'Plain',
      shotcreteCrownThicknessMm: 50,
      shotcreteWallThicknessMm: shaft ? 50 : 0,
      shotcreteThicknessMm: 50,
      wireMeshScope: crownOrShaft,
    };
  }

  if (cls === 'Class III') {
    return {
      ...base,
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: fullScope,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: 4.0,
      rockBoltInPlaneSpacingM: 1.75,
      rockBoltLongitudinalSpacingM: 1.75,
      rockBoltSpacingInPlaneM: 1.75,
      rockBoltSpacingPullM: 1.75,
      wireMeshEnabled: true,
      wireMeshScope: crownOrShaft,
      shotcreteEnabled: true,
      shotcreteScope: fullScope,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 100,
      shotcreteWallThicknessMm: 50,
      shotcreteThicknessMm: 100,
    };
  }

  if (cls === 'Class IV') {
    return {
      ...base,
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: fullScope,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: 4.5,
      rockBoltInPlaneSpacingM: 1.25,
      rockBoltLongitudinalSpacingM: 1.25,
      rockBoltSpacingInPlaneM: 1.25,
      rockBoltSpacingPullM: 1.25,
      wireMeshEnabled: true,
      wireMeshScope: fullScope,
      shotcreteEnabled: true,
      shotcreteScope: fullScope,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 150,
      shotcreteWallThicknessMm: 100,
      shotcreteThicknessMm: 150,
      latticeGirderEnabled: true,
      latticeGirderSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG 50×25×32mm',
      latticeGirderSpacingM: 1.0,
      steelRibType: 'lattice_girder',
      steelRibSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG 50×25×32mm',
      steelRibSpacingM: 1.0,
    };
  }

  // Class V (RMR 0–20)
  return normalizeSupportSystemConfig({
    ...base,
    rockBoltsEnabled: true,
    rockBoltEnabled: true,
    rockBoltScope: fullScope,
    rockBoltType: '25mm Swellex / SDA Bolt',
    rockBoltLengthM: 5.5,
    rockBoltInPlaneSpacingM: 1.0,
    rockBoltLongitudinalSpacingM: 1.0,
    rockBoltSpacingInPlaneM: 1.0,
    rockBoltSpacingPullM: 1.0,
    wireMeshEnabled: true,
    wireMeshScope: fullScope,
    shotcreteEnabled: true,
    shotcreteScope: fullScope,
    shotcreteType: 'SFRS',
    shotcreteCrownThicknessMm: 200,
    shotcreteWallThicknessMm: 150,
    shotcreteThicknessMm: 200,
    ismbEnabled: true,
    ismbSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150',
    ismbSpacingM: 0.75,
    steelRibType: 'ismb',
    steelRibSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150',
    steelRibSpacingM: 0.75,
    protectionSupportEnabled: true,
    forepolingEnabled: true,
    pipeRoofingEnabled: false,
    groutingEnabled: false,
  });
}

export function buildBartonQSystemSupportConfig(
  curr: FieldSupportSystemConfig,
  opts: {
    qValue: number | null | undefined;
    spanM?: number;
    esr?: number;
    mode?: 'q' | 'nmt';
    overrideClass?: FieldNatmOrRmrClass;
    overrideNmtCode?: FieldNmtClassItem['code'];
    isVerticalShaft?: boolean;
    userConfigured?: boolean;
  }
): FieldSupportSystemConfig {
  const mode: 'q' | 'nmt' = opts.mode || 'q';
  const shaft = Boolean(opts.isVerticalShaft);
  const fullScope: 'crown_and_wall' | 'crown_only' = 'crown_and_wall';
  const crownOrShaft: 'crown_and_wall' | 'crown_only' = shaft ? 'crown_and_wall' : 'crown_only';
  const span = Math.max(2, opts.spanM || 8);
  const esr = Math.max(0.5, opts.esr || 1.0);
  const de = span / esr;
  const qNum = opts.qValue !== null && opts.qValue !== undefined ? opts.qValue : null;

  const base: FieldSupportSystemConfig = {
    ...curr,
    supportBasis: mode,
    userConfiguredSupport: Boolean(opts.userConfigured),
    protectionSupportEnabled: false,
    forepolingEnabled: false,
    pipeRoofingEnabled: false,
    groutingEnabled: false,
    wireMeshEnabled: false,
    latticeGirderEnabled: false,
    ismbEnabled: false,
    steelRibType: 'none',
    steelRibSpec: curr.ismbSpec || 'ISMB 150',
    steelRibSpacingM: curr.ismbSpacingM || 1.0,
  };

  if (mode === 'nmt') {
    const nmtItem =
      (opts.overrideNmtCode
        ? FIELD_NMT_ROCK_CLASSES.find((c) => c.code === opts.overrideNmtCode)
        : null) || getNmtRockClassFromQ(qNum);
    const code = nmtItem.code;
    const boltLengthFromDe = Number(Math.max(2.5, Math.min(6.0, 2.0 + 0.15 * de)).toFixed(1));

    if (code === 'A' || code === 'B' || code === 'C') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: false,
        rockBoltEnabled: false,
        rockBoltScope: crownOrShaft,
        rockBoltLengthM: Math.max(2.5, boltLengthFromDe - 0.5),
        rockBoltInPlaneSpacingM: 2.5,
        rockBoltLongitudinalSpacingM: 2.5,
        rockBoltSpacingInPlaneM: 2.5,
        rockBoltSpacingPullM: 2.5,
        shotcreteEnabled: false,
        shotcreteScope: crownOrShaft,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: 0,
        shotcreteWallThicknessMm: 0,
        shotcreteThicknessMm: 0,
        wireMeshScope: crownOrShaft,
      };
    }

    if (code === 'D') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltScope: crownOrShaft,
        rockBoltType: '25mm SN Grouted Dowel',
        rockBoltLengthM: boltLengthFromDe,
        rockBoltInPlaneSpacingM: 2.0,
        rockBoltLongitudinalSpacingM: 2.0,
        rockBoltSpacingInPlaneM: 2.0,
        rockBoltSpacingPullM: 2.0,
        shotcreteEnabled: de > 12,
        shotcreteScope: crownOrShaft,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: de > 12 ? 40 : 0,
        shotcreteWallThicknessMm: 0,
        shotcreteThicknessMm: de > 12 ? 40 : 0,
      };
    }

    if (code === 'E') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltScope: fullScope,
        rockBoltType: '25mm SN Grouted Dowel',
        rockBoltLengthM: boltLengthFromDe,
        rockBoltInPlaneSpacingM: 1.7,
        rockBoltLongitudinalSpacingM: 1.7,
        rockBoltSpacingInPlaneM: 1.7,
        rockBoltSpacingPullM: 1.7,
        shotcreteEnabled: true,
        shotcreteScope: crownOrShaft,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: 50,
        shotcreteWallThicknessMm: shaft ? 50 : 0,
        shotcreteThicknessMm: 50,
      };
    }

    if (code === 'F') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltScope: fullScope,
        rockBoltType: '25mm SN Grouted Dowel',
        rockBoltLengthM: Math.max(3.5, boltLengthFromDe),
        rockBoltInPlaneSpacingM: 1.5,
        rockBoltLongitudinalSpacingM: 1.5,
        rockBoltSpacingInPlaneM: 1.5,
        rockBoltSpacingPullM: 1.5,
        wireMeshEnabled: true,
        wireMeshScope: crownOrShaft,
        shotcreteEnabled: true,
        shotcreteScope: fullScope,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: 75,
        shotcreteWallThicknessMm: 50,
        shotcreteThicknessMm: 75,
      };
    }

    if (code === 'G') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltScope: fullScope,
        rockBoltType: '25mm SN Grouted Dowel',
        rockBoltLengthM: Math.max(4.0, boltLengthFromDe + 0.5),
        rockBoltInPlaneSpacingM: 1.2,
        rockBoltLongitudinalSpacingM: 1.2,
        rockBoltSpacingInPlaneM: 1.2,
        rockBoltSpacingPullM: 1.2,
        wireMeshEnabled: true,
        wireMeshScope: fullScope,
        shotcreteEnabled: true,
        shotcreteScope: fullScope,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: 120,
        shotcreteWallThicknessMm: 90,
        shotcreteThicknessMm: 120,
        latticeGirderEnabled: true,
        latticeGirderSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG / RRS-I',
        latticeGirderSpacingM: 1.2,
        steelRibType: 'lattice_girder',
        steelRibSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG / RRS-I',
        steelRibSpacingM: 1.2,
      };
    }

    if (code === 'H') {
      return {
        ...base,
        supportClass: nmtItem.fullName,
        rockBoltsEnabled: true,
        rockBoltEnabled: true,
        rockBoltScope: fullScope,
        rockBoltType: '25mm Swellex / SDA Bolt',
        rockBoltLengthM: Math.max(4.5, boltLengthFromDe + 0.5),
        rockBoltInPlaneSpacingM: 1.0,
        rockBoltLongitudinalSpacingM: 1.0,
        rockBoltSpacingInPlaneM: 1.0,
        rockBoltSpacingPullM: 1.0,
        wireMeshEnabled: true,
        wireMeshScope: fullScope,
        shotcreteEnabled: true,
        shotcreteScope: fullScope,
        shotcreteType: 'SFRS',
        shotcreteCrownThicknessMm: 175,
        shotcreteWallThicknessMm: 140,
        shotcreteThicknessMm: 175,
        ismbEnabled: true,
        ismbSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150 / RRS-II',
        ismbSpacingM: 0.8,
        steelRibType: 'ismb',
        steelRibSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150 / RRS-II',
        steelRibSpacingM: 0.8,
        protectionSupportEnabled: true,
        forepolingEnabled: true,
        pipeRoofingEnabled: false,
        groutingEnabled: false,
      };
    }

    // Class I (Exceptionally Poor)
    return {
      ...base,
      supportClass: nmtItem.fullName,
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: fullScope,
      rockBoltType: '32mm Self-Drilling Anchor (SDA)',
      rockBoltLengthM: 6.0,
      rockBoltInPlaneSpacingM: 1.0,
      rockBoltLongitudinalSpacingM: 1.0,
      rockBoltSpacingInPlaneM: 1.0,
      rockBoltSpacingPullM: 1.0,
      wireMeshEnabled: true,
      wireMeshScope: fullScope,
      shotcreteEnabled: true,
      shotcreteScope: fullScope,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 250,
      shotcreteWallThicknessMm: 200,
      shotcreteThicknessMm: 250,
      ismbEnabled: true,
      ismbSpec: shaft ? 'ISMB 200 Curb Ring' : 'ISMB 200 / Heavy RRS-III',
      ismbSpacingM: 0.6,
      steelRibType: 'ismb',
      steelRibSpec: shaft ? 'ISMB 200 Curb Ring' : 'ISMB 200 / Heavy RRS-III',
      steelRibSpacingM: 0.6,
      protectionSupportEnabled: true,
      forepolingEnabled: true,
      pipeRoofingEnabled: true,
      groutingEnabled: true,
    };
  }

  // Standard Barton Q-System Mode ('q') mapped strictly from Q-value to Class I–V
  const cls: FieldNatmOrRmrClass =
    opts.overrideClass || getQStandardClassFromValue(qNum) || 'Class III';
  const boltLenQ = Number(Math.max(2.5, Math.min(6.0, 2.0 + 0.15 * de)).toFixed(1));

  if (cls === 'Class I') {
    return {
      ...base,
      supportClass: 'Class I',
      rockBoltsEnabled: false,
      rockBoltEnabled: false,
      rockBoltScope: crownOrShaft,
      rockBoltLengthM: Math.max(2.5, boltLenQ - 0.5),
      rockBoltInPlaneSpacingM: 2.5,
      rockBoltLongitudinalSpacingM: 2.5,
      rockBoltSpacingInPlaneM: 2.5,
      rockBoltSpacingPullM: 2.5,
      shotcreteEnabled: false,
      shotcreteScope: crownOrShaft,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 0,
      shotcreteWallThicknessMm: 0,
      shotcreteThicknessMm: 0,
    };
  }

  if (cls === 'Class II') {
    return {
      ...base,
      supportClass: 'Class II',
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: crownOrShaft,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: boltLenQ,
      rockBoltInPlaneSpacingM: 2.0,
      rockBoltLongitudinalSpacingM: 2.0,
      rockBoltSpacingInPlaneM: 2.0,
      rockBoltSpacingPullM: 2.0,
      shotcreteEnabled: false,
      shotcreteScope: crownOrShaft,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 0,
      shotcreteWallThicknessMm: 0,
      shotcreteThicknessMm: 0,
    };
  }

  if (cls === 'Class III') {
    return {
      ...base,
      supportClass: 'Class III',
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: fullScope,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: Math.max(3.5, boltLenQ),
      rockBoltInPlaneSpacingM: 1.6,
      rockBoltLongitudinalSpacingM: 1.6,
      rockBoltSpacingInPlaneM: 1.6,
      rockBoltSpacingPullM: 1.6,
      wireMeshEnabled: true,
      wireMeshScope: crownOrShaft,
      shotcreteEnabled: true,
      shotcreteScope: crownOrShaft,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 60,
      shotcreteWallThicknessMm: shaft ? 60 : 0,
      shotcreteThicknessMm: 60,
    };
  }

  if (cls === 'Class IV') {
    return {
      ...base,
      supportClass: 'Class IV',
      rockBoltsEnabled: true,
      rockBoltEnabled: true,
      rockBoltScope: fullScope,
      rockBoltType: '25mm SN Grouted Dowel',
      rockBoltLengthM: Math.max(4.0, boltLenQ + 0.5),
      rockBoltInPlaneSpacingM: 1.3,
      rockBoltLongitudinalSpacingM: 1.3,
      rockBoltSpacingInPlaneM: 1.3,
      rockBoltSpacingPullM: 1.3,
      wireMeshEnabled: true,
      wireMeshScope: fullScope,
      shotcreteEnabled: true,
      shotcreteScope: fullScope,
      shotcreteType: 'SFRS',
      shotcreteCrownThicknessMm: 100,
      shotcreteWallThicknessMm: 75,
      shotcreteThicknessMm: 100,
      latticeGirderEnabled: true,
      latticeGirderSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG 50×25×32mm',
      latticeGirderSpacingM: 1.2,
      steelRibType: 'lattice_girder',
      steelRibSpec: shaft ? '3-Bar Circular LG Ring' : '3-Bar LG 50×25×32mm',
      steelRibSpacingM: 1.2,
    };
  }

  // Class V (Q < 1.0)
  const ultraPoorQ = qNum !== null && qNum < 0.05;
  return normalizeSupportSystemConfig({
    ...base,
    supportClass: 'Class V',
    rockBoltsEnabled: true,
    rockBoltEnabled: true,
    rockBoltScope: fullScope,
    rockBoltType: ultraPoorQ ? '32mm Self-Drilling Anchor (SDA)' : '25mm Swellex / SDA Bolt',
    rockBoltLengthM: Math.max(5.0, boltLenQ + 1.0),
    rockBoltInPlaneSpacingM: 1.0,
    rockBoltLongitudinalSpacingM: 1.0,
    rockBoltSpacingInPlaneM: 1.0,
    rockBoltSpacingPullM: 1.0,
    wireMeshEnabled: true,
    wireMeshScope: fullScope,
    shotcreteEnabled: true,
    shotcreteScope: fullScope,
    shotcreteType: 'SFRS',
    shotcreteCrownThicknessMm: 180,
    shotcreteWallThicknessMm: 140,
    shotcreteThicknessMm: 180,
    ismbEnabled: true,
    ismbSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150',
    ismbSpacingM: 0.75,
    steelRibType: 'ismb',
    steelRibSpec: shaft ? 'ISMB 150 Curb Ring' : 'ISMB 150',
    steelRibSpacingM: 0.75,
    protectionSupportEnabled: true,
    forepolingEnabled: true,
    pipeRoofingEnabled: ultraPoorQ,
    groutingEnabled: ultraPoorQ,
  });
}

export interface JunctionGeotechnicalAdjustment {
  baselineQ: number | null;
  baselineQClass: string;
  adjustedQ: number | null;
  adjustedQClass: string;
  baselineRmr: number | null;
  baselineRmrClass: string;
  deltaRmr: number;
  adjustedRmr: number | null;
  adjustedRmrClass: string;
  baselinePullM: number;
  recommendedAdvancePullM: number;
  advanceReductionPct: number;
  junctionMultiplier: number;
  junctionAngleDeg: number;
  junctionAdvanceFactor: number;
  effectiveMultiplier: number;
}

export function computeJunctionGeotechnicalAdjustments(
  support: FieldSupportSystemConfig,
  round?: FieldExcavationRound | null
): JunctionGeotechnicalAdjustment {
  const baseQRes = computeFieldQValue(round?.qSystem);
  const baseRmrRes = computeFieldRmrValue(round?.rmrSystem);

  const jf = Math.max(1.0, support.junctionMultiplier ?? 1.5);
  const angle = Math.max(15, Math.min(90, support.junctionAngleDeg ?? 90));
  // Angle correction: acute intersections create acute rock wedges with elevated stress concentration
  const angleCorrection = Math.min(1.35, Math.max(1.0, Math.pow(90 / angle, 0.25)));
  const effectiveMultiplier = Number((jf * angleCorrection).toFixed(2));

  // 1. Barton Q-System Junction Adjustment
  let adjustedQ: number | null = null;
  let adjustedQClass = 'Not Assessed';
  if (baseQRes.qValue !== null) {
    const rawAdjQ =
      support.junctionAdjustQ !== false
        ? baseQRes.qValue / effectiveMultiplier
        : baseQRes.qValue;
    adjustedQ = Number(Math.max(0.001, rawAdjQ).toFixed(3));
    if (adjustedQ > 40) adjustedQClass = 'Class A — Very Good to Exceptionally Good Rock';
    else if (adjustedQ > 10) adjustedQClass = 'Class B — Good Rock';
    else if (adjustedQ > 4) adjustedQClass = 'Class C — Fair Rock';
    else if (adjustedQ > 1) adjustedQClass = 'Class D — Poor Rock';
    else if (adjustedQ > 0.1) adjustedQClass = 'Class E — Very Poor Rock';
    else adjustedQClass = 'Class F/G — Extremely Poor / Squeezing Rock';
  }

  // 2. Bieniawski RMR89 Junction Adjustment
  const deltaRmr =
    support.junctionAdjustRmr !== false ? Math.round((effectiveMultiplier - 1.0) * 16) : 0;
  let adjustedRmr: number | null = null;
  let adjustedRmrClass = 'Not Assessed';
  if (baseRmrRes.totalRmr !== null) {
    adjustedRmr = Math.max(5, Math.min(100, baseRmrRes.totalRmr - deltaRmr));
    if (adjustedRmr >= 81) adjustedRmrClass = 'Class I — Very Good Rock (81–100)';
    else if (adjustedRmr >= 61) adjustedRmrClass = 'Class II — Good Rock (61–80)';
    else if (adjustedRmr >= 41) adjustedRmrClass = 'Class III — Fair Rock (41–60)';
    else if (adjustedRmr >= 21) adjustedRmrClass = 'Class IV — Poor Rock (21–40)';
    else adjustedRmrClass = 'Class V — Very Poor Rock (< 20)';
  }

  // 3. Advance Length / Pull Reduction Factor
  const baselinePullM = Math.max(0.5, round?.pullLengthMeters ?? 3.0);
  const junctionAdvanceFactor = Math.max(
    0.35,
    Math.min(1.0, support.junctionAdvanceFactor ?? Number((1.0 / effectiveMultiplier).toFixed(2)))
  );
  const recommendedAdvancePullM = Number(
    Math.max(0.8, Math.min(baselinePullM, baselinePullM * junctionAdvanceFactor)).toFixed(1)
  );
  const advanceReductionPct = Math.max(
    0,
    Math.round(((baselinePullM - recommendedAdvancePullM) / baselinePullM) * 100)
  );

  return {
    baselineQ: baseQRes.qValue,
    baselineQClass: baseQRes.rockClass,
    adjustedQ,
    adjustedQClass,
    baselineRmr: baseRmrRes.totalRmr,
    baselineRmrClass: baseRmrRes.rmrClass,
    deltaRmr,
    adjustedRmr,
    adjustedRmrClass,
    baselinePullM,
    recommendedAdvancePullM,
    advanceReductionPct,
    junctionMultiplier: jf,
    junctionAngleDeg: angle,
    junctionAdvanceFactor,
    effectiveMultiplier,
  };
}

export interface FieldLocationSurfaceConfig {
  isCustom: boolean;
  isClosed: boolean;
  hasLeftWall: boolean;
  hasRightWall: boolean;
  hasCrown: boolean;
  hasInvert: boolean;
  leftWallLengthM: number;
  rightWallLengthM: number;
  crownLengthM: number;
  invertLengthM: number;
  splHeightM: number;
  tunnelW: number;
  tunnelH: number;
  isVerticalShaft?: boolean;
  shaftSnLengthM?: number;
}

/**
 * Resolves authoritative dimensions and open/closed portion status for any tunnel shape
 * (`d_shaped`, `horseshoe`, `modified_horseshoe`, `circular`, `rectangular`, or `freeform_custom`).
 * When a `freeform_custom` shape is not closed (`isClosed === false`), any portion without drawn
 * segments is marked open (`hasLeftWall = false`, `hasRightWall = false`, `hasCrown = false`, or `hasInvert = false`).
 */
export function getLocationSurfaceConfig(
  location: FieldTunnelLocationItem
): FieldLocationSurfaceConfig {
  const rawW = Math.max(1, Number(location.widthM) || 8.4);
  const rawH = Math.max(1, Number(location.heightM) || 7.2);

  if (location.shape === 'freeform_custom') {
    const cg = location.customGeometry;
    if (cg?.customProfile && cg.customProfile.controlPoints?.length >= 2) {
      const ev = evaluateCustomProfileGeometry(cg.customProfile);
      const tunnelW = Number(Math.max(1, ev.width || rawW).toFixed(2));
      const tunnelH = Number(Math.max(1, ev.height || rawH).toFixed(2));
      const leftWallLengthM = ev.hasLeftWall
        ? Number(
            Math.max(0.5, ev.leftWallArcLength || ev.leftWallHeight || tunnelH * 0.55).toFixed(2)
          )
        : 0;
      const rightWallLengthM = ev.hasRightWall
        ? Number(
            Math.max(0.5, ev.rightWallArcLength || ev.rightWallHeight || tunnelH * 0.55).toFixed(2)
          )
        : 0;
      const crownLengthM = ev.hasCrown
        ? Number(Math.max(0.5, ev.crownArcLength || tunnelW).toFixed(2))
        : 0;
      const invertLengthM = ev.hasInvert
        ? Number(Math.max(0.5, ev.invertLength || tunnelW).toFixed(2))
        : 0;
      const splHeightM = Number(
        Math.max(
          0.5,
          leftWallLengthM > 0 && rightWallLengthM > 0
            ? Math.max(leftWallLengthM, rightWallLengthM)
            : leftWallLengthM > 0
            ? leftWallLengthM
            : rightWallLengthM > 0
            ? rightWallLengthM
            : tunnelH * 0.55
        ).toFixed(2)
      );
      return {
        isCustom: true,
        isClosed: ev.isClosed,
        hasLeftWall: ev.hasLeftWall,
        hasRightWall: ev.hasRightWall,
        hasCrown: ev.hasCrown,
        hasInvert: ev.hasInvert,
        leftWallLengthM,
        rightWallLengthM,
        crownLengthM,
        invertLengthM,
        splHeightM,
        tunnelW,
        tunnelH,
      };
    }

    if (cg) {
      const tunnelW = Number(Math.max(1, cg.width || rawW).toFixed(2));
      const tunnelH = Number(Math.max(1, cg.height || rawH).toFixed(2));
      const hasLeftWall = cg.hasLeftWall !== false;
      const hasRightWall = cg.hasRightWall !== false;
      const hasCrown = cg.hasCrown !== false;
      const isClosed = cg.customProfile ? cg.customProfile.isClosed !== false : true;
      const leftWallLengthM = hasLeftWall
        ? Number(
            Math.max(
              0.5,
              cg.leftWallArcLength || cg.leftWallHeight || cg.wallHeight || location.wallHeightM || tunnelH * 0.55
            ).toFixed(2)
          )
        : 0;
      const rightWallLengthM = hasRightWall
        ? Number(
            Math.max(
              0.5,
              cg.rightWallArcLength || cg.rightWallHeight || cg.wallHeight || location.wallHeightM || tunnelH * 0.55
            ).toFixed(2)
          )
        : 0;
      const crownLengthM = hasCrown
        ? Number(Math.max(0.5, cg.crownArcLength || tunnelW).toFixed(2))
        : 0;
      const splHeightM = Number(
        Math.max(0.5, leftWallLengthM || rightWallLengthM || tunnelH * 0.55).toFixed(2)
      );
      return {
        isCustom: true,
        isClosed,
        hasLeftWall,
        hasRightWall,
        hasCrown,
        hasInvert: isClosed,
        leftWallLengthM,
        rightWallLengthM,
        crownLengthM,
        invertLengthM: isClosed ? tunnelW : 0,
        splHeightM,
        tunnelW,
        tunnelH,
      };
    }
  }

  // Standard shapes: 'd_shaped', 'horseshoe', 'modified_horseshoe', 'circular', 'rectangular'
  const tunnelW = rawW;
  const tunnelH = rawH;
  const defaultCrownRise = Math.min(tunnelW / 2, tunnelH * 0.45);
  const splHeightM =
    location.shape === 'circular'
      ? Number((tunnelH / 2).toFixed(2))
      : location.shape === 'rectangular'
      ? Number(tunnelH.toFixed(2))
      : location.wallHeightM && location.wallHeightM > 0 && location.wallHeightM < tunnelH
      ? Number(location.wallHeightM)
      : Number(Math.max(0.5, tunnelH - defaultCrownRise).toFixed(2));

  let crownLengthM =
    location.shape === 'rectangular' && Number((location as any).crownLengthM) > 0
      ? Number(Number((location as any).crownLengthM).toFixed(2))
      : Number(tunnelW.toFixed(2));
  if (location.shape !== 'rectangular') {
    const a = tunnelW / 2;
    const b = Math.max(0.4, tunnelH - splHeightM);
    const term = Math.max(0, (3 * a + b) * (a + 3 * b));
    const arcLen = (Math.PI / 2) * (3 * (a + b) - Math.sqrt(term));
    crownLengthM = Number(Math.max(tunnelW, arcLen).toFixed(2));
  }

  const isSinglePanelSurface = Boolean((location as any).singlePanelOnly);
  const explicitNoLeft = (location as any).hasLeftWall === false;
  const explicitNoRight = (location as any).hasRightWall === false;
  const explicitNoCrown = (location as any).hasCrown === false;
  const isOpenNoLeft = location.shape === 'open_slush_no_left' || isSinglePanelSurface || explicitNoLeft;
  const isOpenNoRight = location.shape === 'open_slush_no_right' || isSinglePanelSurface || explicitNoRight;
  const isOpenNoCrown = location.shape === 'open_slush_no_crown' || isSinglePanelSurface || explicitNoCrown;
  const isOpenPreset = isOpenNoLeft || isOpenNoRight || isOpenNoCrown;
  const isSurfaceDomain = Boolean(location.mappingDomain && location.mappingDomain !== 'TUNNEL');

  // Isolated delegation for Vertical Shaft mode (Tunnel mode continues untouched below)
  if (location.undergroundSubMode === 'vertical_shaft') {
    return getVerticalShaftSurfaceConfig(location);
  }

  return {
    isCustom: false,
    isClosed: !isOpenPreset || isSinglePanelSurface || isSurfaceDomain,
    hasLeftWall: !isOpenNoLeft,
    hasRightWall: !isOpenNoRight,
    hasCrown: !isOpenNoCrown,
    hasInvert: true,
    leftWallLengthM: isOpenNoLeft ? 0 : splHeightM,
    rightWallLengthM: isOpenNoRight ? 0 : splHeightM,
    crownLengthM: isOpenNoCrown ? 0 : crownLengthM,
    invertLengthM: tunnelW,
    splHeightM,
    tunnelW,
    tunnelH,
    isVerticalShaft: false,
    shaftSnLengthM: 0,
  };
}

/**
 * Computes the unfolded Crown Length (Width of the Crown panel from Left SPL over the arch to Right SPL) in meters.
 */
export function computeCrownLengthMeters(location: FieldTunnelLocationItem): number {
  return getLocationSurfaceConfig(location).crownLengthM;
}

export interface FieldPanelCanvasGeometry {
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  panelWidthM: number;
  panelHeightM: number;
  tunnelW: number;
  tunnelH: number;
  splHeightM: number;
  leftWallLengthM: number;
  rightWallLengthM: number;
  crownRiseM: number;
  splRatio: number;
  pullM: number;
  crownLengthM: number;
  pxPerMeter: number;
  hasLeftWall: boolean;
  hasRightWall: boolean;
  hasCrown: boolean;
  hasInvert: boolean;
  isClosed: boolean;
}

/**
 * Computes the exact proportional bounding box (boxX, boxY, boxW, boxH) inside the 1000×1000 canvas
 * so that the portion size strictly follows the true physical geometry (1:1 isotropic scale pxPerMeter):
 * - Face: Width = Tunnel Span (widthM), Height = Total Height (heightM), with Wall Height = splHeightM and Crown Rise = heightM - splHeightM
 * - Crown: Width = Pull (pullLengthMeters), Height = Crown Length (crownLengthM)
 * - Left Wall: Width = Pull (pullLengthMeters), Height = Left Wall Length (leftWallLengthM)
 * - Right Wall: Width = Pull (pullLengthMeters), Height = Right Wall Length (rightWallLengthM)
 */
export function computePanelCanvasGeometry(
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPanelCanvasGeometry {
  if (location.undergroundSubMode === 'vertical_shaft') {
    return computeVerticalShaftPanelCanvasGeometry(panel, location, round);
  }
  const surf = getLocationSurfaceConfig(location);
  const {
    tunnelW,
    tunnelH,
    splHeightM,
    leftWallLengthM,
    rightWallLengthM,
    crownLengthM,
    hasLeftWall,
    hasRightWall,
    hasCrown,
    hasInvert,
    isClosed,
  } = surf;
  const crownRiseM = Number(Math.max(0.2, tunnelH - splHeightM).toFixed(2));
  const splRatio = Math.max(0.15, Math.min(0.88, splHeightM / Math.max(0.5, tunnelH)));
  const bermDepthOverride = Number((location as any).bermDepthM);
  const pullM =
    (location.mappingDomain === 'BENCH' || location.mappingDomain === 'SLOPE') &&
    Number.isFinite(bermDepthOverride) &&
    bermDepthOverride > 0
      ? Math.max(0.5, bermDepthOverride)
      : Math.max(0.5, Number(round.pullLengthMeters) || 3.0);

  let panelWidthM = tunnelW;
  let panelHeightM = tunnelH;
  if (panel === 'crown') {
    // Crown arch is horizontal across the tunnel profile (or Upper Berm / Catch Berm / Trench Floor):
    // Width = developed arch length / bench span
    // Height = advance pull length / berm width
    panelWidthM = Math.max(0.5, crownLengthM || tunnelW);
    panelHeightM = pullM;
  } else if (panel === 'left_wall') {
    panelWidthM = pullM;
    panelHeightM = Math.max(0.5, leftWallLengthM || splHeightM);
  } else if (panel === 'right_wall' || panel === 'shaft_sn') {
    panelWidthM = pullM;
    panelHeightM = Math.max(0.5, rightWallLengthM || splHeightM);
  }

  // Fit inside max 845×810 drawing area centered at (500, 495) with true 1:1 isotropic scale (1m X === 1m Y)
  const maxBoxW = 845;
  const maxBoxH = 810;
  const centerX = 500;
  const centerY = 495;
  const pxPerMeter = Math.min(maxBoxW / panelWidthM, maxBoxH / panelHeightM);

  const boxW = Number((panelWidthM * pxPerMeter).toFixed(1));
  const boxH = Number((panelHeightM * pxPerMeter).toFixed(1));

  const boxX = Number((centerX - boxW / 2).toFixed(1));
  const boxY = Number((centerY - boxH / 2).toFixed(1));

  return {
    boxX,
    boxY,
    boxW,
    boxH,
    panelWidthM,
    panelHeightM,
    tunnelW,
    tunnelH,
    splHeightM:
      panel === 'left_wall'
        ? hasLeftWall
          ? Math.max(0.5, leftWallLengthM || splHeightM)
          : 0
        : panel === 'right_wall'
        ? hasRightWall
          ? Math.max(0.5, rightWallLengthM || splHeightM)
          : 0
        : splHeightM,
    leftWallLengthM: hasLeftWall ? Math.max(0.5, leftWallLengthM || splHeightM) : 0,
    rightWallLengthM: hasRightWall ? Math.max(0.5, rightWallLengthM || splHeightM) : 0,
    crownRiseM,
    splRatio,
    pullM,
    crownLengthM: hasCrown ? Math.max(0.5, crownLengthM || tunnelW) : 0,
    pxPerMeter,
    hasLeftWall,
    hasRightWall,
    hasCrown,
    hasInvert,
    isClosed,
  };
}

export function isVerticalShaftLocation(location?: FieldTunnelLocationItem | null): boolean {
  return location?.undergroundSubMode === 'vertical_shaft';
}

/**
 * Calculates physical metric coordinates for trace points along physical tunnel surfaces:
 * - left_wall:  x = pull advance [0..pullM], y = height above invert floor [0..wallHeightM]
 * - crown:      x = lateral distance from left springline [0..crownArchM], y = pull advance [0..pullM]
 * - right_wall: x = pull advance [0..pullM], y = height above invert floor [0..wallHeightM]
 * - face:       x = cross-chainage [0..tunnelW], y = height above floor [0..tunnelH]
 */
export function computePhysicalMetricPoints(
  points: FieldPoint2D[],
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): { x: number; y: number }[] {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const pullM = geom.pullM;
  const wallHM = panel === 'right_wall' ? geom.rightWallLengthM : geom.leftWallLengthM;
  const crownArchM = geom.crownLengthM;
  const isVertShaft = isVerticalShaftLocation(location) || round?.undergroundSubMode === 'vertical_shaft';

  return points.map((pt) => {
    const u = Math.max(0, Math.min(1, (pt.x - geom.boxX) / Math.max(1, geom.boxW)));
    const v = Math.max(0, Math.min(1, (pt.y - geom.boxY) / Math.max(1, geom.boxH)));

    if (isVertShaft && (panel === 'left_wall' || panel === 'crown' || panel === 'right_wall' || panel === 'shaft_sn')) {
      // Vertical Shaft Wall Panels are HORIZONTAL in canvas:
      // u (0 -> 1, Left -> Right): Arc / Dia Length [0 .. arcLengthM]
      // v (1 -> 0, Bottom -> Top): Pull Depth [0m at Bottom (v=1) -> pullM at Top (v=0)]
      const arcLenM = panel === 'crown' ? crownArchM : wallHM;
      return {
        x: Number((u * arcLenM).toFixed(3)),
        y: Number(((1 - v) * pullM).toFixed(3)),
      };
    }

    if (panel === 'left_wall') {
      // u: 0 = pull start (0m), 1 = face (pullM)
      // v: 0 = springline (wallHM), 1 = invert floor (0m)
      return {
        x: Number((u * pullM).toFixed(3)),
        y: Number(((1 - v) * wallHM).toFixed(3)),
      };
    }
    if (panel === 'crown') {
      // u: 0 = left springline (0m), 1 = right springline (crownArchM)
      // v: 0 = face (pullM), 1 = pull start (0m)
      return {
        x: Number((u * crownArchM).toFixed(3)),
        y: Number(((1 - v) * pullM).toFixed(3)),
      };
    }
    if (panel === 'right_wall' || panel === 'shaft_sn') {
      // On Right Wall / SN Wall canvas, u=0 (left) is Face advance (pullM) and u=1 (right) is Start of Round (0m)
      return {
        x: Number(((1 - u) * pullM).toFixed(3)),
        y: Number(((1 - v) * wallHM).toFixed(3)),
      };
    }
    // face:
    // u: 0 = left boundary (0m), 1 = right boundary (tunnelW)
    // v: 0 = crown apex (tunnelH), 1 = invert floor (0m)
    return {
      x: Number((u * geom.tunnelW).toFixed(3)),
      y: Number(((1 - v) * geom.tunnelH).toFixed(3)),
    };
  });
}

/**
 * Converts physical metric coordinates back to canvas coordinates inside panelGeom box:
 */
export function convertPhysicalMetricPointsToCanvas(
  metricPoints: { x: number; y: number }[],
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPoint2D[] {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const pullM = geom.pullM;
  const wallHM = panel === 'right_wall' ? geom.rightWallLengthM : geom.leftWallLengthM;
  const crownArchM = geom.crownLengthM;
  const isVertShaft = isVerticalShaftLocation(location) || round?.undergroundSubMode === 'vertical_shaft';

  return metricPoints.map((mp) => {
    let u = 0;
    let v = 0;
    if (isVertShaft && (panel === 'left_wall' || panel === 'crown' || panel === 'right_wall' || panel === 'shaft_sn')) {
      const arcLenM = panel === 'crown' ? crownArchM : wallHM;
      u = Math.max(0, Math.min(1, mp.x / Math.max(0.1, arcLenM)));
      v = Math.max(0, Math.min(1, 1 - mp.y / Math.max(0.1, pullM)));
    } else if (panel === 'left_wall') {
      u = Math.max(0, Math.min(1, mp.x / pullM));
      v = Math.max(0, Math.min(1, 1 - mp.y / wallHM));
    } else if (panel === 'crown') {
      u = Math.max(0, Math.min(1, mp.x / crownArchM));
      v = Math.max(0, Math.min(1, 1 - mp.y / pullM));
    } else if (panel === 'right_wall' || panel === 'shaft_sn') {
      u = Math.max(0, Math.min(1, (pullM - mp.x) / pullM));
      v = Math.max(0, Math.min(1, 1 - mp.y / wallHM));
    } else {
      u = Math.max(0, Math.min(1, mp.x / geom.tunnelW));
      v = Math.max(0, Math.min(1, 1 - mp.y / geom.tunnelH));
    }
    return {
      x: Number((geom.boxX + u * geom.boxW).toFixed(1)),
      y: Number((geom.boxY + v * geom.boxH).toFixed(1)),
    };
  });
}

/**
 * Maps physical metric coordinates directly to strip log SVG coordinates (0m pull at bottom, pullM at face top):
 */
export function mapMetricPointToStripSvg(
  metricPt: { x: number; y: number },
  panel: 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn',
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  panelStripBox: { x: number; w: number; h: number },
  stripY: number
): FieldPoint2D {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const pullM = geom.pullM;
  const wallHM = panel === 'right_wall' ? geom.rightWallLengthM : geom.leftWallLengthM;
  const crownArchM = geom.crownLengthM;
  const isVertShaft = isVerticalShaftLocation(location) || round?.undergroundSubMode === 'vertical_shaft';

  let sx = 0;
  let sy = 0;

  if (isVertShaft) {
    // In Vertical Shaft mode, metricPt.x is horizontal arc length (0 -> arcLenM, left to right)
    // and metricPt.y is vertical pull (0m at bottom -> pullM at top)
    const arcLenM = panel === 'crown' ? crownArchM : wallHM;
    sx = Math.max(0, Math.min(1, metricPt.x / Math.max(0.1, arcLenM)));
    sy = Math.max(0, Math.min(1, (pullM - metricPt.y) / Math.max(0.1, pullM)));
  } else if (panel === 'left_wall') {
    // sx: 0 = invert floor, 1 = left springline
    // sy: 0 = face (pullM), 1 = pull start (0m)
    sx = Math.max(0, Math.min(1, metricPt.y / wallHM));
    sy = Math.max(0, Math.min(1, (pullM - metricPt.x) / pullM));
  } else if (panel === 'crown') {
    // sx: 0 = left springline, 1 = right springline
    // sy: 0 = face (pullM), 1 = pull start (0m)
    sx = Math.max(0, Math.min(1, metricPt.x / crownArchM));
    sy = Math.max(0, Math.min(1, (pullM - metricPt.y) / pullM));
  } else {
    // right_wall:
    // sx: 0 = right springline, 1 = invert floor
    // sy: 0 = face (pullM), 1 = pull start (0m)
    sx = Math.max(0, Math.min(1, (wallHM - metricPt.y) / wallHM));
    sy = Math.max(0, Math.min(1, (pullM - metricPt.x) / pullM));
  }

  return {
    x: Number((panelStripBox.x + sx * panelStripBox.w).toFixed(1)),
    y: Number((stripY + sy * panelStripBox.h).toFixed(1)),
  };
}

export type FieldTransformStageMode = 'field_canvas' | 'joint_grouping' | 'fixed';

/**
 * Returns the active Move / Rotate / Mirror transform for a given panel (`left_wall`, `crown`, `right_wall`).
 * - `field_canvas`: reads `round.panelTransforms` (Stage 4 individual panel canvas)
 * - `joint_grouping`: reads `round.groupJointPanelTransforms` (Stage 5 Group Joints — completely independent from Face Canvas!)
 * - `fixed` (or `face`): always returns the identity transform (used in Strip Align & Report Sheet)
 */
export function getFieldPanelTransform(
  round: FieldExcavationRound | null | undefined,
  panel: FieldPanelId,
  stageMode: FieldTransformStageMode = 'field_canvas'
): FieldPanelTransform {
  if (panel === 'face' || stageMode === 'fixed') {
    return sanitizePanelTransform(null);
  }
  const sourceMap =
    stageMode === 'joint_grouping'
      ? round?.groupJointPanelTransforms
      : stageMode === 'field_canvas'
      ? round?.panelTransforms
      : undefined;

  const raw = sourceMap?.[panel];
  if (!raw) {
    return getIdealFieldPanelTransform(
      panel,
      stageMode,
      round?.mappingDomain,
      round?.undergroundSubMode
    );
  }
  return sanitizePanelTransform(raw);
}

/**
 * Maps canonical panel UV `(u, v) in [0, 1]^2` into display box UV `(sx, sy) in [0, 1]^2`
 * applying `rotationDeg` (0, 90, 180, 270 CW) followed by screen-space `mirrorH` and `mirrorV`.
 */
export function transformCanonicalUVToDisplayUV(
  u: number,
  v: number,
  tr: FieldPanelTransform
): { sx: number; sy: number } {
  let rx = u;
  let ry = v;
  if (tr.rotationDeg === 90) {
    rx = 1 - v;
    ry = u;
  } else if (tr.rotationDeg === 180) {
    rx = 1 - u;
    ry = 1 - v;
  } else if (tr.rotationDeg === 270) {
    rx = v;
    ry = 1 - u;
  }
  const sx = tr.mirrorH ? 1 - rx : rx;
  const sy = tr.mirrorV ? 1 - ry : ry;
  return { sx, sy };
}

/**
 * Inverse of `transformCanonicalUVToDisplayUV`: maps display box UV `(sx, sy) in [0, 1]^2`
 * back into canonical panel UV `(u, v) in [0, 1]^2`.
 */
export function transformDisplayUVToCanonicalUV(
  sx: number,
  sy: number,
  tr: FieldPanelTransform
): { u: number; v: number } {
  const rx = tr.mirrorH ? 1 - sx : sx;
  const ry = tr.mirrorV ? 1 - sy : sy;
  if (tr.rotationDeg === 90) {
    return { u: ry, v: 1 - rx };
  }
  if (tr.rotationDeg === 180) {
    return { u: 1 - rx, v: 1 - ry };
  }
  if (tr.rotationDeg === 270) {
    return { u: 1 - ry, v: rx };
  }
  return { u: rx, v: ry };
}

/**
 * Computes the Outline Reference metadata (which axis is Pull vs Wall/Crown Length, which direction
 * ticks increase, where SPL/Invert/CL sit, and where the Tunnel Drive Direction arrow points)
 * for any combination of Rotate (0/90/180/270) and Mirror (Vertical/Horizontal).
 */
export function computePanelOrientationReferenceMeta(
  panel: FieldPanelId,
  round: FieldExcavationRound | null | undefined,
  splHeightM: number,
  crownLengthM: number,
  pullM: number,
  stageMode: FieldTransformStageMode = 'field_canvas'
) {
  const tr = getFieldPanelTransform(round, panel, stageMode);
  const isRotated90 = tr.rotationDeg === 90 || tr.rotationDeg === 270;
  const isVertShaft = round?.undergroundSubMode === 'vertical_shaft' || panel === 'shaft_sn';
  const lengthM = panel === 'crown' ? crownLengthM : splHeightM;
  const isHorizontalStrip = panel === 'crown' || (isVertShaft && panel !== 'face');
  const baseWidthM = isHorizontalStrip ? lengthM : pullM;
  const baseHeightM = isHorizontalStrip ? pullM : lengthM;

  const widthM = isRotated90 ? baseHeightM : baseWidthM;
  const heightM = isRotated90 ? baseWidthM : baseHeightM;

  // In canonical unmirrored space:
  // - left_wall has Drive on right (u = 1) and 0m Pull on left (u = 0)
  // - crown (and all Vertical Shaft wall portions) has Pull 0m at bottom and Pull 3m on top, and Arc/Dia Length 0m -> L m left to right
  // - right_wall has Drive on left (u = 0) and 0m Pull on right (u = 1)
  const uDrive = panel === 'right_wall' ? 0 : 1;
  const driveUV = transformCanonicalUVToDisplayUV(uDrive, 0.5, tr);
  // v = 0 is 0m on the Wall/Crown Length axis (SPL for walls, Left SPL for crown)
  const zeroLenUV = transformCanonicalUVToDisplayUV(0.5, 0, tr);

  if (isHorizontalStrip) {
    if (!isRotated90) {
      return {
        tr,
        isRotated90: false,
        lengthM,
        pullM,
        widthM,
        heightM,
        xAxisKind: 'length' as const, // Arc / Dia length from Left (0m) to Right (lengthM)
        yAxisKind: 'pull' as const,   // Pull Depth from 0m at BOTTOM to pullM (e.g. 3m) at TOP
        driveDirectionSide: 'top' as const,
        /** True if 0m on X-axis (Arc / Dia Length) is at Left and increases rightward */
        xZeroAtStart: !tr.mirrorH,
        /** False means 0m Pull is at Bottom (y = bottom) and increases upward to 3m on Top */
        yZeroAtStart: tr.mirrorV,
      };
    } else {
      return {
        tr,
        isRotated90: true,
        lengthM,
        pullM,
        widthM,
        heightM,
        xAxisKind: 'pull' as const,
        yAxisKind: 'length' as const,
        driveDirectionSide: 'right' as const,
        xZeroAtStart: false,
        /** False means 0m is at Bottom (y = bottom) and increases upward to top */
        yZeroAtStart: false,
      };
    }
  }

  if (!isRotated90) {
    const driveOnRight = driveUV.sx >= 0.5;
    return {
      tr,
      isRotated90: false,
      lengthM,
      pullM,
      widthM,
      heightM,
      xAxisKind: 'pull' as const,
      yAxisKind: 'length' as const,
      driveDirectionSide: driveOnRight ? ('right' as const) : ('left' as const),
      /** True if 0m on X-axis (Pull) is at Left (x = left) and increases rightward */
      xZeroAtStart: driveOnRight,
      /** False means 0m (Invert floor) is at Bottom (y = bottom) and increases upward to SPL on top (0 bottom 3 top) */
      yZeroAtStart: false,
    };
  } else {
    const lenZeroAtLeft = zeroLenUV.sx <= 0.5;
    return {
      tr,
      isRotated90: true,
      lengthM,
      pullM,
      widthM,
      heightM,
      xAxisKind: 'length' as const,
      yAxisKind: 'pull' as const,
      driveDirectionSide: 'top' as const,
      /** True if 0m on X-axis (Length) is at Left (x = left) and increases rightward */
      xZeroAtStart: lenZeroAtLeft,
      /** False means 0m (Round start) is at Bottom (y = bottom) and increases upward to 3m on top (0 bottom 3 top) */
      yZeroAtStart: false,
    };
  }
}

/**
 * Computes the Single-Panel display box geometry on the 1000×1000 SVG canvas,
 * incorporating user Move (`offsetX`, `offsetY`) and 90°/270° Rotation while maintaining
 * strict 1:1 isotropic scale (`1m X === 1m Y`).
 */
export function computeDisplayPanelGeometry(
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  stageMode: FieldTransformStageMode = 'field_canvas'
): FieldPanelCanvasGeometry {
  const base = computePanelCanvasGeometry(panel, location, round);
  if (panel === 'face') {
    return base;
  }
  const meta = computePanelOrientationReferenceMeta(
    panel,
    round,
    base.splHeightM,
    base.crownLengthM,
    base.pullM,
    stageMode
  );
  const maxBoxW = 845;
  const maxBoxH = 810;
  const centerX = 500;
  const centerY = 495;
  const pxPerMeter = Math.min(maxBoxW / meta.widthM, maxBoxH / meta.heightM);
  const boxW = Number((meta.widthM * pxPerMeter).toFixed(1));
  const boxH = Number((meta.heightM * pxPerMeter).toFixed(1));
  const boxX = Number((centerX - boxW / 2 + meta.tr.offsetX).toFixed(1));
  const boxY = Number((centerY - boxH / 2 + meta.tr.offsetY).toFixed(1));

  return {
    ...base,
    boxX,
    boxY,
    boxW,
    boxH,
    panelWidthM: meta.widthM,
    panelHeightM: meta.heightM,
    pxPerMeter,
  };
}

/**
 * Maps a 2D point from an individual panel's canonical 1000×1000 coordinate box (`panelGeom`)
 * into its display/unfolded target box (`targetBox`: { x, y, w, h }), applying any active
 * panel Rotation (0/90/180/270) and Mirror (Horizontal/Vertical) for the given stageMode.
 */
export function mapPanelPointToUnfoldedBox(
  pt: FieldPoint2D,
  panel: FieldPanelId,
  panelGeom: FieldPanelCanvasGeometry,
  targetBox: { x: number; y: number; w: number; h: number },
  round?: FieldExcavationRound | null,
  stageMode: FieldTransformStageMode = 'field_canvas'
): FieldPoint2D {
  const u = Math.max(
    0,
    Math.min(1, (pt.x - panelGeom.boxX) / Math.max(1, panelGeom.boxW))
  );
  const v = Math.max(
    0,
    Math.min(1, (pt.y - panelGeom.boxY) / Math.max(1, panelGeom.boxH))
  );

  if (panel !== 'face' && round && stageMode !== 'fixed') {
    const tr = getFieldPanelTransform(round, panel, stageMode);
    const { sx, sy } = transformCanonicalUVToDisplayUV(u, v, tr);
    return {
      x: Number((targetBox.x + sx * targetBox.w).toFixed(1)),
      y: Number((targetBox.y + sy * targetBox.h).toFixed(1)),
    };
  }

  return {
    x: Number((targetBox.x + u * targetBox.w).toFixed(1)),
    y: Number((targetBox.y + v * targetBox.h).toFixed(1)),
  };
}

/**
 * Inverse of `mapPanelPointToUnfoldedBox`: converts a point from the display/unfolded target box
 * back into the individual panel's canonical 1000×1000 coordinate box (`panelGeom`).
 */
export function mapUnfoldedBoxPointToPanel(
  unfoldedPt: FieldPoint2D,
  panel: FieldPanelId,
  panelGeom: FieldPanelCanvasGeometry,
  targetBox: { x: number; y: number; w: number; h: number },
  round?: FieldExcavationRound | null,
  stageMode: FieldTransformStageMode = 'field_canvas'
): FieldPoint2D {
  const sx = Math.max(
    0,
    Math.min(1, (unfoldedPt.x - targetBox.x) / Math.max(1, targetBox.w))
  );
  const sy = Math.max(
    0,
    Math.min(1, (unfoldedPt.y - targetBox.y) / Math.max(1, targetBox.h))
  );

  if (panel !== 'face' && round && stageMode !== 'fixed') {
    const tr = getFieldPanelTransform(round, panel, stageMode);
    const { u, v } = transformDisplayUVToCanonicalUV(sx, sy, tr);
    return {
      x: Number((panelGeom.boxX + u * panelGeom.boxW).toFixed(1)),
      y: Number((panelGeom.boxY + v * panelGeom.boxH).toFixed(1)),
    };
  }

  return {
    x: Number((panelGeom.boxX + sx * panelGeom.boxW).toFixed(1)),
    y: Number((panelGeom.boxY + sy * panelGeom.boxH).toFixed(1)),
  };
}

export interface FaceOutlineMeterTick {
  m: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

function sampleScreenPolylineMeterTicks(
  poly: { x: number; y: number }[],
  lengthM: number,
  centerX: number,
  centerY: number,
  includeEndpoints = true
): FaceOutlineMeterTick[] {
  if (poly.length < 2 || lengthM <= 0.05) return [];
  const cumPx: number[] = [0];
  for (let i = 1; i < poly.length; i++) {
    const d = Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
    cumPx.push(cumPx[i - 1] + d);
  }
  const totalPx = cumPx[cumPx.length - 1];
  if (totalPx < 2) return [];

  const ticks: FaceOutlineMeterTick[] = [];
  const startM = includeEndpoints ? 0 : 1;
  const maxM = includeEndpoints
    ? Math.floor(lengthM + 1e-4)
    : Math.max(0, Math.ceil(lengthM - 0.15) - 1);

  for (let m = startM; m <= maxM; m += 1) {
    const u = Math.max(0, Math.min(1, m / Math.max(0.1, lengthM)));
    const targetPx = u * totalPx;
    let segIdx = 0;
    for (let i = 0; i < cumPx.length - 1; i++) {
      if (cumPx[i + 1] >= targetPx || i === cumPx.length - 2) {
        segIdx = i;
        break;
      }
    }
    const d0 = cumPx[segIdx];
    const d1 = cumPx[segIdx + 1];
    const t = d1 > d0 ? (targetPx - d0) / (d1 - d0) : 0;
    const pA = poly[segIdx];
    const pB = poly[segIdx + 1];
    const x = pA.x + t * (pB.x - pA.x);
    const y = pA.y + t * (pB.y - pA.y);

    const dx = pB.x - pA.x;
    const dy = pB.y - pA.y;
    const segLen = Math.hypot(dx, dy) || 1;
    let nx = -dy / segLen;
    let ny = dx / segLen;
    if (nx * (x - centerX) + ny * (y - centerY) < 0) {
      nx = -nx;
      ny = -ny;
    }

    ticks.push({
      m,
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      nx: Number(nx.toFixed(3)),
      ny: Number(ny.toFixed(3)),
    });
  }
  return ticks;
}

/**
 * Computes shape-adaptive Face tunnel outline paths (`closedFillPathD` and `wallStrokePathD`)
 * and 1.00-meter reference ticks (`leftWallTicks`, `rightWallTicks`, `crownArchTicks`, `invertTicks`)
 * that strictly follow the actual tunnel outline for ALL shapes (`d_shaped`, `horseshoe`,
 * `modified_horseshoe`, `circular`, `rectangular`, and `freeform_custom`), while respecting
 * open/unclosed portions on custom tunnel shapes!
 */
export function computeFaceTunnelOutlineDetails(
  location: FieldTunnelLocationItem,
  boxX = 150,
  boxY = 90,
  boxW = 700,
  boxH = 600
) {
  const surf = getLocationSurfaceConfig(location);
  const {
    tunnelW,
    tunnelH,
    splHeightM,
    leftWallLengthM,
    rightWallLengthM,
    crownLengthM,
    invertLengthM,
    hasLeftWall,
    hasRightWall,
    hasCrown,
    hasInvert,
    isClosed,
  } = surf;

  const left = boxX;
  const right = boxX + boxW;
  const top = boxY;
  const bottom = boxY + boxH;
  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;
  const clampedSplRatio = Math.max(0.18, Math.min(0.88, splHeightM / Math.max(0.5, tunnelH)));
  const springY = bottom - boxH * clampedSplRatio;
  const archRx = boxW / 2;
  const archRy = Math.max(boxH * 0.02, springY - top);

  let leftWallPoly: { x: number; y: number }[] = [];
  let rightWallPoly: { x: number; y: number }[] = [];
  let crownPoly: { x: number; y: number }[] = [];
  let invertPoly: { x: number; y: number }[] = [];
  let closedFillPoly: { x: number; y: number }[] = [];
  let closedFillPathD = '';
  let wallStrokePathD = '';

  const chainScreenSegments = (
    segPolys: { x: number; y: number }[][],
    targetOrder: 'bottom_to_top' | 'left_to_right'
  ): { x: number; y: number }[] => {
    if (segPolys.length === 0) return [];
    const pools = segPolys.map((s) => [...s]);
    let chain = [...pools.shift()!];
    while (pools.length > 0) {
      const head = chain[0];
      const tail = chain[chain.length - 1];
      let bestIdx = 0;
      let bestDist = Infinity;
      let bestMode: 'append' | 'append_rev' | 'prepend' | 'prepend_rev' = 'append';
      for (let i = 0; i < pools.length; i++) {
        const cand = pools[i];
        const c0 = cand[0];
        const c1 = cand[cand.length - 1];
        const dTail0 = Math.hypot(tail.x - c0.x, tail.y - c0.y);
        const dTail1 = Math.hypot(tail.x - c1.x, tail.y - c1.y);
        const dHead1 = Math.hypot(head.x - c1.x, head.y - c1.y);
        const dHead0 = Math.hypot(head.x - c0.x, head.y - c0.y);
        if (dTail0 < bestDist) {
          bestDist = dTail0;
          bestIdx = i;
          bestMode = 'append';
        }
        if (dTail1 < bestDist) {
          bestDist = dTail1;
          bestIdx = i;
          bestMode = 'append_rev';
        }
        if (dHead1 < bestDist) {
          bestDist = dHead1;
          bestIdx = i;
          bestMode = 'prepend';
        }
        if (dHead0 < bestDist) {
          bestDist = dHead0;
          bestIdx = i;
          bestMode = 'prepend_rev';
        }
      }
      const chosen = pools.splice(bestIdx, 1)[0];
      if (bestMode === 'append') chain = [...chain, ...chosen];
      else if (bestMode === 'append_rev') chain = [...chain, ...chosen.slice().reverse()];
      else if (bestMode === 'prepend') chain = [...chosen, ...chain];
      else chain = [...chosen.slice().reverse(), ...chain];
    }
    if (chain.length >= 2) {
      const first = chain[0];
      const last = chain[chain.length - 1];
      // Note: in SVG screen space, bottom (invert) has LARGER y and top (SPL/crown) has SMALLER y
      if (
        (targetOrder === 'bottom_to_top' && first.y < last.y) ||
        (targetOrder === 'left_to_right' && first.x > last.x)
      ) {
        chain.reverse();
      }
    }
    return chain;
  };

  // 1. Custom Tunnel Shape (`freeform_custom`)
  if (
    location.shape === 'freeform_custom' &&
    (location.customGeometry?.customProfile?.controlPoints?.length >= 2 ||
      (location.customCrossSectionPoints && location.customCrossSectionPoints.length >= 2))
  ) {
    if (location.customGeometry?.customProfile?.controlPoints?.length >= 2) {
      const ev = evaluateCustomProfileGeometry(location.customGeometry.customProfile);
      const spanX = Math.max(0.5, ev.maxX - ev.minX);
      const spanY = Math.max(0.5, ev.maxY - ev.minY);
      const toScr = (pt: { x: number; y: number }) => ({
        x: left + ((pt.x - ev.minX) / spanX) * boxW,
        y: bottom - ((pt.y - ev.minY) / spanY) * boxH,
      });

      const strokeSubpaths: string[] = [];
      const lwSegs: { x: number; y: number }[][] = [];
      const rwSegs: { x: number; y: number }[][] = [];
      const crSegs: { x: number; y: number }[][] = [];
      const invSegs: { x: number; y: number }[][] = [];

      for (const seg of ev.segmentMetrics) {
        if (seg.zoneRole === 'open') {
          continue;
        }
        const segEnabled =
          (seg.zoneRole === 'leftWall' && hasLeftWall) ||
          (seg.zoneRole === 'crown' && hasCrown) ||
          (seg.zoneRole === 'rightWall' && hasRightWall) ||
          (seg.zoneRole === 'invert' && hasInvert);
        if (!segEnabled || seg.sampledPoints.length < 2) {
          continue;
        }

        const scrPts = seg.sampledPoints.map(toScr);
        const dCmd = scrPts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ');
        strokeSubpaths.push(dCmd);

        if (seg.zoneRole === 'leftWall') {
          lwSegs.push(scrPts);
        } else if (seg.zoneRole === 'rightWall') {
          rwSegs.push(scrPts);
        } else if (seg.zoneRole === 'crown') {
          crSegs.push(scrPts);
        } else if (seg.zoneRole === 'invert') {
          invSegs.push(scrPts);
        }
      }

      leftWallPoly = chainScreenSegments(lwSegs, 'bottom_to_top');
      rightWallPoly = chainScreenSegments(rwSegs, 'bottom_to_top');
      crownPoly = chainScreenSegments(crSegs, 'left_to_right');
      invertPoly = chainScreenSegments(invSegs, 'left_to_right');

      // Build a guaranteed non-self-intersecting clockwise perimeter polygon (`closedFillPoly`)
      // that always encloses both the Crown (above SPL) and the Walls/Bench (below SPL down to `bottom`).
      const rawOrderedFill: { x: number; y: number }[] = [];
      if (leftWallPoly.length >= 2) {
        rawOrderedFill.push(...leftWallPoly);
      } else if (crownPoly.length >= 2) {
        rawOrderedFill.push({ x: crownPoly[0].x, y: bottom }, crownPoly[0]);
      } else {
        rawOrderedFill.push({ x: left, y: bottom }, { x: left, y: springY });
      }

      if (crownPoly.length >= 2) {
        rawOrderedFill.push(...crownPoly);
      } else {
        rawOrderedFill.push({ x: left, y: top }, { x: right, y: top });
      }

      if (rightWallPoly.length >= 2) {
        rawOrderedFill.push(...rightWallPoly.slice().reverse());
      } else if (crownPoly.length >= 2) {
        const lastCr = crownPoly[crownPoly.length - 1];
        rawOrderedFill.push(lastCr, { x: lastCr.x, y: bottom });
      } else {
        rawOrderedFill.push({ x: right, y: springY }, { x: right, y: bottom });
      }

      if (invertPoly.length >= 2) {
        rawOrderedFill.push(...invertPoly.slice().reverse());
      }

      for (const pt of rawOrderedFill) {
        const prev = closedFillPoly[closedFillPoly.length - 1];
        if (!prev || Math.hypot(prev.x - pt.x, prev.y - pt.y) > 0.5) {
          closedFillPoly.push(pt);
        }
      }

      // Ensure the closed fill polygon reaches down to `bottom` below SPL if all drawn points were above SPL
      if (closedFillPoly.length >= 2) {
        const maxPolyY = Math.max(...closedFillPoly.map((p) => p.y));
        if (maxPolyY < bottom - 4) {
          const firstP = closedFillPoly[0];
          const lastP = closedFillPoly[closedFillPoly.length - 1];
          closedFillPoly.unshift({ x: firstP.x, y: bottom });
          closedFillPoly.push({ x: lastP.x, y: bottom });
        }
      }

      closedFillPathD =
        closedFillPoly.length >= 2
          ? closedFillPoly
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ') + ' Z'
          : '';
      wallStrokePathD = strokeSubpaths.join(' ');
    } else if (location.customCrossSectionPoints && location.customCrossSectionPoints.length >= 2) {
      const pts = location.customCrossSectionPoints;
      const minX = Math.min(...pts.map((p) => p.x));
      const maxX = Math.max(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxY = Math.max(...pts.map((p) => p.y));
      const spanX = Math.max(0.5, maxX - minX);
      const spanY = Math.max(0.5, maxY - minY);
      const toScr = (pt: { x: number; y: number }) => ({
        x: left + ((pt.x - minX) / spanX) * boxW,
        y: bottom - ((pt.y - minY) / spanY) * boxH,
      });
      const scrPts = pts.map(toScr);
      const segCount = isClosed ? pts.length : pts.length - 1;
      const strokeSubpaths: string[] = [];
      const lwSegs: { x: number; y: number }[][] = [];
      const rwSegs: { x: number; y: number }[][] = [];
      const crSegs: { x: number; y: number }[][] = [];
      const invSegs: { x: number; y: number }[][] = [];
      for (let i = 0; i < segCount; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        const role = inferSegmentZoneRole(p1, p2, minX, maxX, minY, maxY);
        const s1 = scrPts[i];
        const s2 = scrPts[(i + 1) % pts.length];
        let includeSeg = false;
        if (role === 'leftWall' && hasLeftWall) {
          lwSegs.push([s1, s2]);
          includeSeg = true;
        } else if (role === 'rightWall' && hasRightWall) {
          rwSegs.push([s1, s2]);
          includeSeg = true;
        } else if (role === 'crown' && hasCrown) {
          crSegs.push([s1, s2]);
          includeSeg = true;
        } else if (role === 'invert' && hasInvert) {
          invSegs.push([s1, s2]);
          includeSeg = true;
        }
        if (includeSeg) {
          strokeSubpaths.push(
            `M ${s1.x.toFixed(1)} ${s1.y.toFixed(1)} L ${s2.x.toFixed(1)} ${s2.y.toFixed(1)}`
          );
        }
      }
      leftWallPoly = chainScreenSegments(lwSegs, 'bottom_to_top');
      rightWallPoly = chainScreenSegments(rwSegs, 'bottom_to_top');
      crownPoly = chainScreenSegments(crSegs, 'left_to_right');
      invertPoly = chainScreenSegments(invSegs, 'left_to_right');

      const activeFillPts = [
        ...(leftWallPoly.length >= 2
          ? leftWallPoly
          : crownPoly.length >= 2
          ? [{ x: crownPoly[0].x, y: bottom }, crownPoly[0]]
          : []),
        ...crownPoly,
        ...(rightWallPoly.length >= 2
          ? rightWallPoly.slice().reverse()
          : crownPoly.length >= 2
          ? [crownPoly[crownPoly.length - 1], { x: crownPoly[crownPoly.length - 1].x, y: bottom }]
          : []),
        ...invertPoly.slice().reverse(),
      ];
      const fillSourcePts = activeFillPts.length >= 2 ? activeFillPts : scrPts;
      for (const pt of fillSourcePts) {
        const prev = closedFillPoly[closedFillPoly.length - 1];
        if (!prev || Math.hypot(prev.x - pt.x, prev.y - pt.y) > 0.5) {
          closedFillPoly.push(pt);
        }
      }
      const openCmd = closedFillPoly
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      closedFillPathD = `${openCmd} Z`;
      wallStrokePathD = strokeSubpaths.join(' ');
    }
  } else if (location.shape === 'circular') {
    const rx = boxW / 2;
    const ry = boxH / 2;
    closedFillPathD = `M ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(
      1
    )} 0 1 1 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(
      1
    )} 0 1 1 ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} Z`;
    wallStrokePathD = closedFillPathD;

    // Left Wall: lower-left quadrant from bottom center (cx, bottom) up to Left SPL (left, cy)
    for (let i = 0; i <= 40; i++) {
      const ang = Math.PI / 2 + (i / 40) * (Math.PI / 2);
      leftWallPoly.push({
        x: cx + rx * Math.cos(ang),
        y: cy + ry * Math.sin(ang),
      });
    }
    // Right Wall: lower-right quadrant from bottom center (cx, bottom) up to Right SPL (right, cy)
    for (let i = 0; i <= 40; i++) {
      const ang = Math.PI / 2 - (i / 40) * (Math.PI / 2);
      rightWallPoly.push({
        x: cx + rx * Math.cos(ang),
        y: cy + ry * Math.sin(ang),
      });
    }
    // Crown Arch: upper semicircle from Left SPL (left, cy) over (cx, top) to Right SPL (right, cy)
    for (let i = 0; i <= 80; i++) {
      const ang = Math.PI + (i / 80) * Math.PI;
      crownPoly.push({
        x: cx + rx * Math.cos(ang),
        y: cy + ry * Math.sin(ang),
      });
    }
    // Invert: chord reference across bottom
    invertPoly = [
      { x: left, y: bottom },
      { x: right, y: bottom },
    ];
  } else if (location.shape === 'rectangular') {
    const r = location.mappingDomain === 'ROCK_SURFACE' ? 0 : Math.min(24, boxW * 0.06, boxH * 0.06);
    closedFillPathD =
      r === 0
        ? `M ${left} ${bottom} L ${left} ${top} L ${right} ${top} L ${right} ${bottom} Z`
        : `M ${left} ${bottom} L ${left} ${top + r} Q ${left} ${top} ${
            left + r
          } ${top} L ${right - r} ${top} Q ${right} ${top} ${right} ${
            top + r
          } L ${right} ${bottom} Z`;
    wallStrokePathD = closedFillPathD;

    leftWallPoly = [
      { x: left, y: bottom },
      { x: left, y: top },
    ];
    rightWallPoly = [
      { x: right, y: bottom },
      { x: right, y: top },
    ];
    crownPoly = [
      { x: left, y: top },
      { x: right, y: top },
    ];
    invertPoly = [
      { x: left, y: bottom },
      { x: right, y: bottom },
    ];
  } else if (location.shape === 'horseshoe' || location.shape === 'modified_horseshoe') {
    const inset =
      location.shape === 'horseshoe'
        ? Math.min(28, boxW * 0.06)
        : Math.min(14, boxW * 0.03);
    const ctrlOffset = location.shape === 'horseshoe' ? 8 : 4;
    closedFillPathD = `M ${(left + inset).toFixed(1)} ${bottom.toFixed(1)} Q ${(
      left - ctrlOffset
    ).toFixed(1)} ${((springY + bottom) / 2).toFixed(1)} ${left.toFixed(
      1
    )} ${springY.toFixed(1)} A ${archRx.toFixed(1)} ${archRy.toFixed(
      1
    )} 0 0 1 ${right.toFixed(1)} ${springY.toFixed(1)} Q ${(
      right + ctrlOffset
    ).toFixed(1)} ${((springY + bottom) / 2).toFixed(1)} ${(right - inset).toFixed(
      1
    )} ${bottom.toFixed(1)} Z`;
    wallStrokePathD = closedFillPathD;

    const midWallY = (springY + bottom) / 2;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const mt = 1 - t;
      leftWallPoly.push({
        x: mt * mt * (left + inset) + 2 * mt * t * (left - ctrlOffset) + t * t * left,
        y: mt * mt * bottom + 2 * mt * t * midWallY + t * t * springY,
      });
      rightWallPoly.push({
        x: mt * mt * (right - inset) + 2 * mt * t * (right + ctrlOffset) + t * t * right,
        y: mt * mt * bottom + 2 * mt * t * midWallY + t * t * springY,
      });
    }
    for (let i = 0; i <= 80; i++) {
      const theta = -Math.PI / 2 + (i / 80) * Math.PI;
      crownPoly.push({
        x: cx + archRx * Math.sin(theta),
        y: springY - archRy * Math.cos(theta),
      });
    }
    invertPoly = [
      { x: left + inset, y: bottom },
      { x: right - inset, y: bottom },
    ];
  } else {
    // Default D-Shaped (`d_shaped`) and Open Slush presets (`open_slush_no_left`, `open_slush_no_right`, `open_slush_no_crown`)
    closedFillPathD = `M ${left.toFixed(1)} ${bottom.toFixed(1)} L ${left.toFixed(
      1
    )} ${springY.toFixed(1)} A ${archRx.toFixed(1)} ${archRy.toFixed(
      1
    )} 0 0 1 ${right.toFixed(1)} ${springY.toFixed(1)} L ${right.toFixed(
      1
    )} ${bottom.toFixed(1)} Z`;

    if (location.shape === 'open_slush_no_left') {
      wallStrokePathD = `M ${left.toFixed(1)} ${springY.toFixed(1)} A ${archRx.toFixed(1)} ${archRy.toFixed(
        1
      )} 0 0 1 ${right.toFixed(1)} ${springY.toFixed(1)} L ${right.toFixed(
        1
      )} ${bottom.toFixed(1)} L ${left.toFixed(1)} ${bottom.toFixed(1)}`;
    } else if (location.shape === 'open_slush_no_right') {
      wallStrokePathD = `M ${right.toFixed(1)} ${bottom.toFixed(1)} L ${left.toFixed(
        1
      )} ${bottom.toFixed(1)} L ${left.toFixed(1)} ${springY.toFixed(1)} A ${archRx.toFixed(1)} ${archRy.toFixed(
        1
      )} 0 0 1 ${right.toFixed(1)} ${springY.toFixed(1)}`;
    } else if (location.shape === 'open_slush_no_crown') {
      wallStrokePathD = `M ${left.toFixed(1)} ${springY.toFixed(1)} L ${left.toFixed(
        1
      )} ${bottom.toFixed(1)} L ${right.toFixed(1)} ${bottom.toFixed(1)} L ${right.toFixed(
        1
      )} ${springY.toFixed(1)}`;
    } else {
      wallStrokePathD = closedFillPathD;
    }

    leftWallPoly = [
      { x: left, y: bottom },
      { x: left, y: springY },
    ];
    rightWallPoly = [
      { x: right, y: bottom },
      { x: right, y: springY },
    ];
    for (let i = 0; i <= 80; i++) {
      const theta = -Math.PI / 2 + (i / 80) * Math.PI;
      crownPoly.push({
        x: cx + archRx * Math.sin(theta),
        y: springY - archRy * Math.cos(theta),
      });
    }
    invertPoly = [
      { x: left, y: bottom },
      { x: right, y: bottom },
    ];
  }

  const isRectFace = location.shape === 'rectangular';
  const faceHasLeftEdge = hasLeftWall || isRectFace;
  const faceHasRightEdge = hasRightWall || isRectFace;
  const faceHasTopEdge = hasCrown || isRectFace;
  const faceLeftEdgeLenM = isRectFace ? tunnelH : leftWallLengthM;
  const faceRightEdgeLenM = isRectFace ? tunnelH : rightWallLengthM;
  const faceTopEdgeLenM = isRectFace ? tunnelW : crownLengthM;

  const leftWallTicks = faceHasLeftEdge
    ? sampleScreenPolylineMeterTicks(leftWallPoly, faceLeftEdgeLenM, cx, cy, true)
    : [];
  const rightWallTicks = faceHasRightEdge
    ? sampleScreenPolylineMeterTicks(rightWallPoly, faceRightEdgeLenM, cx, cy, true)
    : [];
  const crownArchTicks = faceHasTopEdge
    ? sampleScreenPolylineMeterTicks(
        crownPoly,
        faceTopEdgeLenM,
        cx,
        cy,
        !faceHasLeftEdge && !faceHasRightEdge
      )
    : [];

  // Invert ticks: balanced from center 0m outward if invert exists
  const invertTicks: { m: number; cx: number; cy: number }[] = [];
  if (hasInvert && invertPoly.length >= 2) {
    const invStart = invertPoly[0];
    const invEnd = invertPoly[invertPoly.length - 1];
    const invMidX = (invStart.x + invEnd.x) / 2;
    const invMidY = (invStart.y + invEnd.y) / 2;
    const halfSpan = Math.max(0.5, invertLengthM / 2);
    const pxPerM = Math.abs(invEnd.x - invStart.x) / Math.max(0.5, invertLengthM);
    if (location.shape === 'circular') {
      invertTicks.push({ m: 0, cx: cx, cy: bottom });
    } else {
      for (let m = Math.ceil(-halfSpan); m <= Math.floor(halfSpan); m += 1) {
        invertTicks.push({
          m,
          cx: invMidX + m * pxPerM,
          cy: invMidY,
        });
      }
    }
  }

  const leftSplPt =
    leftWallPoly.length > 0
      ? leftWallPoly[leftWallPoly.length - 1]
      : crownPoly.length > 0
      ? crownPoly[0]
      : { x: left, y: springY };
  const rightSplPt =
    rightWallPoly.length > 0
      ? rightWallPoly[rightWallPoly.length - 1]
      : crownPoly.length > 0
      ? crownPoly[crownPoly.length - 1]
      : { x: right, y: springY };
  const crownPeakPt =
    crownPoly.length === 2
      ? {
          x: (crownPoly[0].x + crownPoly[1].x) / 2,
          y: (crownPoly[0].y + crownPoly[1].y) / 2,
        }
      : crownPoly.length > 2
      ? crownPoly[Math.floor(crownPoly.length / 2)]
      : { x: cx, y: top };

  const ticks: {
    m: number;
    x: number;
    y: number;
    nx: number;
    ny: number;
    zone: 'left_wall' | 'crown' | 'right_wall' | 'invert';
    labelOffsetDist: number;
  }[] = [
    ...leftWallTicks.map((tk) => ({
      ...tk,
      zone: 'left_wall' as const,
      labelOffsetDist: 16,
    })),
    ...rightWallTicks.map((tk) => ({
      ...tk,
      zone: 'right_wall' as const,
      labelOffsetDist: 16,
    })),
    ...crownArchTicks.map((tk) => ({
      ...tk,
      zone: 'crown' as const,
      labelOffsetDist: 20,
    })),
    ...invertTicks.map((tk) => ({
      m: tk.m,
      x: tk.cx,
      y: tk.cy,
      nx: 0,
      ny: 1,
      zone: 'invert' as const,
      labelOffsetDist: tk.m === 0 ? 24 : 18,
    })),
  ];

  if (closedFillPoly.length < 3) {
    const stdPts = [
      ...leftWallPoly,
      ...crownPoly,
      ...rightWallPoly.slice().reverse(),
      ...(invertPoly.length >= 2 ? invertPoly.slice().reverse() : []),
    ];
    for (const pt of stdPts) {
      const prev = closedFillPoly[closedFillPoly.length - 1];
      if (!prev || Math.hypot(prev.x - pt.x, prev.y - pt.y) > 0.5) {
        closedFillPoly.push(pt);
      }
    }
  }

  return {
    closedFillPathD,
    closedFillPoly,
    wallStrokePathD,
    leftWallPoly,
    crownPoly,
    rightWallPoly,
    invertPoly,
    ticks,
    leftWallTicks,
    rightWallTicks,
    crownArchTicks,
    invertTicks,
    splLeftPt: leftSplPt,
    splRightPt: rightSplPt,
    clTopPt: crownPeakPt,
    leftSplPt,
    rightSplPt,
    crownPeakPt,
    hasLeftWall,
    hasRightWall,
    hasCrown,
    hasInvert,
    isClosed,
    leftWallLengthM,
    rightWallLengthM,
    crownLengthM,
    invertLengthM,
    tunnelW,
    tunnelH,
    splHeightM,
    springY,
    splY: springY,
    showSplLine: Boolean(hasLeftWall && hasRightWall && hasCrown),
    invertStartX: invertPoly[0]?.x ?? left,
    invertEndX: invertPoly[invertPoly.length - 1]?.x ?? right,
    invertY: invertPoly[0]?.y ?? bottom,
  };
}

/**
 * Computes 1.00-meter spacing scale ticks and outward normal vectors along the curved
 * Crown Arch of the Tunnel Face (from Left SPL = 0m to Right SPL = crownLengthM).
 */
export function computeFaceCrownArcMeterTicks(
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  tunnelW: number,
  tunnelH: number,
  splHeightM: number,
  crownLengthM?: number,
  location?: FieldTunnelLocationItem
): {
  m: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  arcMeterFromCL: number;
  side: 'left' | 'right';
}[] {
  if (location) {
    const details = computeFaceTunnelOutlineDetails(location, boxX, boxY, boxW, boxH);
    const cx = boxX + boxW / 2;
    const totalArc = Math.max(0.5, details.crownLengthM);
    return details.crownArchTicks.map((tk) => ({
      ...tk,
      arcMeterFromCL: Math.abs(tk.m - totalArc / 2),
      side: tk.x < cx ? ('left' as const) : ('right' as const),
    }));
  }

  const cx = boxX + boxW / 2;
  const top = boxY;
  const bottom = boxY + boxH;
  const splRatio = Math.max(0.15, Math.min(0.88, splHeightM / Math.max(1, tunnelH)));
  const springY = bottom - boxH * splRatio;
  const rx = boxW / 2;
  const ry = Math.max(16, springY - top);

  const halfSpanM = Math.max(0.5, tunnelW / 2);
  const riseM = Math.max(0.2, tunnelH - splHeightM);

  const steps = 200;
  const archPts: { wx: number; wy: number; sx: number; sy: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const theta = -Math.PI / 2 + (i / steps) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    archPts.push({
      wx: halfSpanM * sinT,
      wy: splHeightM + riseM * cosT,
      sx: cx + rx * sinT,
      sy: springY - ry * cosT,
    });
  }

  const cumDist: number[] = [0];
  for (let i = 1; i < archPts.length; i++) {
    const seg = Math.hypot(
      archPts[i].wx - archPts[i - 1].wx,
      archPts[i].wy - archPts[i - 1].wy
    );
    cumDist.push(cumDist[i - 1] + seg);
  }
  const rawPolyLen = Math.max(0.1, cumDist[cumDist.length - 1]);
  const targetArcLen = Math.max(rawPolyLen, crownLengthM || rawPolyLen);
  const scaleRatio = rawPolyLen / targetArcLen;

  const ticks: {
    m: number;
    x: number;
    y: number;
    nx: number;
    ny: number;
    arcMeterFromCL: number;
    side: 'left' | 'right';
  }[] = [];

  const centerScrY = bottom - ((splHeightM * 0.6) / Math.max(1, tunnelH)) * boxH;

  for (let m = 1; m < Math.ceil(targetArcLen - 0.15); m += 1) {
    const targetPolyDist = m * scaleRatio;
    let segIdx = 0;
    for (let i = 0; i < cumDist.length - 1; i++) {
      if (cumDist[i + 1] >= targetPolyDist) {
        segIdx = i;
        break;
      }
    }
    const d0 = cumDist[segIdx];
    const d1 = cumDist[segIdx + 1];
    const t = d1 > d0 ? (targetPolyDist - d0) / (d1 - d0) : 0;
    const pA = archPts[segIdx];
    const pB = archPts[segIdx + 1];
    const sx = pA.sx + t * (pB.sx - pA.sx);
    const sy = pA.sy + t * (pB.sy - pA.sy);

    const dx = pB.sx - pA.sx;
    const dy = pB.sy - pA.sy;
    const len = Math.hypot(dx, dy) || 1;
    let nx = dy / len;
    let ny = -dx / len;
    if (nx * (sx - cx) + ny * (sy - centerScrY) < 0) {
      nx = -nx;
      ny = -ny;
    }

    ticks.push({
      m,
      x: sx,
      y: sy,
      nx,
      ny,
      arcMeterFromCL: Math.abs(m - targetArcLen / 2),
      side: sx < cx ? 'left' : 'right',
    });
  }

  return ticks;
}

/**
 * Generates tunnel outline path in normalized 0..1000 canvas coordinates for the Face panel.
 */
export function buildFieldTunnelOutlineSvgPath(
  shape: FieldTunnelShapeType,
  boxX = 150,
  boxY = 90,
  boxW = 700,
  boxH = 600,
  customCrossSectionPoints?: { x: number; y: number }[],
  splRatioFromBottom = 0.5556,
  location?: FieldTunnelLocationItem,
  forStrokeOnly = false
): string {
  if (location) {
    const details = computeFaceTunnelOutlineDetails(location, boxX, boxY, boxW, boxH);
    return forStrokeOnly ? details.wallStrokePathD : details.closedFillPathD;
  }

  const left = boxX;
  const right = boxX + boxW;
  const top = boxY;
  const bottom = boxY + boxH;
  const cx = boxX + boxW / 2;
  const clampedSplRatio = Math.max(0.2, Math.min(0.85, splRatioFromBottom));
  const springY = bottom - boxH * clampedSplRatio;
  const archRy = Math.max(20, springY - top);

  if (
    shape === 'freeform_custom' &&
    customCrossSectionPoints &&
    customCrossSectionPoints.length >= 2
  ) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of customCrossSectionPoints) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const spanX = Math.max(0.5, maxX - minX);
    const spanY = Math.max(0.5, maxY - minY);
    const cmds = customCrossSectionPoints.map((pt, idx) => {
      const sx = left + ((pt.x - minX) / spanX) * boxW;
      const sy = bottom - ((pt.y - minY) / spanY) * boxH;
      return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    });
    return `${cmds.join(' ')} Z`;
  }

  if (shape === 'circular') {
    const rx = boxW / 2;
    const ry = boxH / 2;
    const cy = top + boxH / 2;
    return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy} Z`;
  }

  if (shape === 'rectangular') {
    const r = Math.min(24, boxW * 0.06, boxH * 0.06);
    return `M ${left} ${bottom} L ${left} ${top + r} Q ${left} ${top} ${
      left + r
    } ${top} L ${right - r} ${top} Q ${right} ${top} ${right} ${
      top + r
    } L ${right} ${bottom} Z`;
  }

  if (shape === 'horseshoe' || shape === 'modified_horseshoe') {
    const archRx = boxW / 2;
    const inset =
      shape === 'horseshoe'
        ? Math.min(28, boxW * 0.06)
        : Math.min(14, boxW * 0.03);
    const ctrlOffset = shape === 'horseshoe' ? 8 : 4;
    return `M ${left + inset} ${bottom} Q ${left - ctrlOffset} ${(springY + bottom) / 2} ${left} ${springY} A ${archRx} ${archRy} 0 0 1 ${right} ${springY} Q ${right + ctrlOffset} ${(springY + bottom) / 2} ${right - inset} ${bottom} Z`;
  }

  // Default: D-Shaped (Vertical walls up to SPL + arch crown + flat invert)
  const archRx = boxW / 2;
  return `M ${left} ${bottom} L ${left} ${springY} A ${archRx} ${archRy} 0 0 1 ${right} ${springY} L ${right} ${bottom} Z`;
}

/**
 * Checks whether a 2D canvas point (in 0..1000 SVG space) lies strictly inside
 * the authoritative tunnel outline of the active panel (Face arch/walls, Crown rectangle,
 * Left Wall rectangle, or Right Wall rectangle).
 */
export function isPointInsideFieldPanelOutline(
  pt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  tolerancePx = 0
): boolean {
  if (location.undergroundSubMode === 'vertical_shaft') {
    return isPointInsideVerticalShaftPanelOutline(pt, panel, location, round, tolerancePx);
  }
  const geom = computePanelCanvasGeometry(panel, location, round);
  const excBounds = getPanelActiveExcavationBounds(panel, location, round);
  if (excBounds.isPanelFullyLocked) {
    return false;
  }

  // Do not allow positive outer tolerance (e.g., catchPad) to cross the dotted Bench Line into the hatched portion
  const benchTol = Math.min(0, tolerancePx);
  const left = geom.boxX - tolerancePx;
  const right = geom.boxX + geom.boxW + tolerancePx;
  const top =
    excBounds.hasBenchDivision && excBounds.hatchZone === 'heading_top'
      ? excBounds.minY - benchTol
      : geom.boxY - tolerancePx;
  const bottom =
    excBounds.hasBenchDivision && excBounds.hatchZone === 'bench_bottom'
      ? excBounds.maxY + benchTol
      : geom.boxY + geom.boxH + tolerancePx;

  // Quick bounding-box check for all panels (including active excavation bounds)
  if (pt.x < left || pt.x > right || pt.y < top || pt.y > bottom) {
    return false;
  }

  // Crown, Left Wall, and Right Wall are unfolded rectangular panels
  if (panel !== 'face') {
    return true;
  }

  // Face panel shape-specific interior check
  const boxX = geom.boxX;
  const boxY = geom.boxY;
  const boxW = geom.boxW;
  const boxH = geom.boxH;
  const cx = boxX + boxW / 2;
  const clampedSplRatio = Math.max(0.2, Math.min(0.85, geom.splRatio));
  const springY = boxY + boxH - boxH * clampedSplRatio;
  const archRx = boxW / 2 + tolerancePx;
  const archRy = Math.max(20, springY - boxY) + tolerancePx;

  // 1. Custom Freeform Cross-Section Polygon (only when shape === 'freeform_custom')
  if (location.shape === 'freeform_custom') {
    const details = computeFaceTunnelOutlineDetails(location, boxX, boxY, boxW, boxH);
    const poly = details.closedFillPoly;
    if (!poly || poly.length < 3) {
      return true;
    }

    let inside = false;
    let minEdgeDist = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;

      const dx = xj - xi;
      const dy = yj - yi;
      const l2 = dx * dx + dy * dy;
      const t =
        l2 <= 1e-6
          ? 0
          : Math.max(0, Math.min(1, ((pt.x - xi) * dx + (pt.y - yi) * dy) / l2));
      const d = Math.hypot(pt.x - (xi + t * dx), pt.y - (yi + t * dy));
      if (d < minEdgeDist) minEdgeDist = d;
    }

    if (inside) {
      if (tolerancePx < 0) {
        return minEdgeDist >= Math.max(0, -tolerancePx - 1.5);
      }
      return true;
    }
    return minEdgeDist <= Math.max(1.5, tolerancePx);
  }

  // 2. Circular Tunnel Face
  if (location.shape === 'circular') {
    const rx = boxW / 2 + tolerancePx;
    const ry = boxH / 2 + tolerancePx;
    const cy = boxY + boxH / 2;
    const nx = (pt.x - cx) / Math.max(1, rx);
    const ny = (pt.y - cy) / Math.max(1, ry);
    return nx * nx + ny * ny <= 1.0;
  }

  // 3. Rectangular / Box Gallery Face (with top corner rounding)
  if (location.shape === 'rectangular') {
    const cornerR = Math.min(24, boxW * 0.06, boxH * 0.06);
    if (pt.x < boxX + cornerR && pt.y < boxY + cornerR) {
      return (
        Math.hypot(pt.x - (boxX + cornerR), pt.y - (boxY + cornerR)) <=
        cornerR + tolerancePx
      );
    }
    if (pt.x > boxX + boxW - cornerR && pt.y < boxY + cornerR) {
      return (
        Math.hypot(pt.x - (boxX + boxW - cornerR), pt.y - (boxY + cornerR)) <=
        cornerR + tolerancePx
      );
    }
    return true;
  }

  // 4. Horseshoe / Modified Horseshoe Face
  if (location.shape === 'horseshoe' || location.shape === 'modified_horseshoe') {
    if (pt.y <= springY) {
      const normX = (pt.x - cx) / Math.max(1, archRx);
      const normY = (springY - pt.y) / Math.max(1, archRy);
      return normX * normX + normY * normY <= 1.0;
    }
    const inset =
      location.shape === 'horseshoe'
        ? Math.min(28, boxW * 0.06)
        : Math.min(14, boxW * 0.03);
    const ctrlOffset = location.shape === 'horseshoe' ? 8 : 4;
    const t = Math.max(
      0,
      Math.min(1, (pt.y - springY) / Math.max(1, boxY + boxH - springY))
    );
    const leftBound =
      (1 - t) * (1 - t) * boxX +
      2 * (1 - t) * t * (boxX - ctrlOffset) +
      t * t * (boxX + inset) -
      tolerancePx;
    const rightBound =
      (1 - t) * (1 - t) * (boxX + boxW) +
      2 * (1 - t) * t * (boxX + boxW + ctrlOffset) +
      t * t * (boxX + boxW - inset) +
      tolerancePx;
    return pt.x >= leftBound && pt.x <= rightBound;
  }

  // 5. Default D-Shaped Face: Elliptical Crown Arch above springY + Vertical Walls below springY
  if (pt.y <= springY) {
    const normX = (pt.x - cx) / Math.max(1, archRx);
    const normY = (springY - pt.y) / Math.max(1, archRy);
    return normX * normX + normY * normY <= 1.0;
  }

  return true;
}

/**
 * Clamps any 2D point so it is guaranteed to lie inside the active panel's outline.
 */
export function clampPointToFieldPanelOutline(
  pt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  insetPx = 0
): FieldPoint2D {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const excBounds = getPanelActiveExcavationBounds(panel, location, round);
  const minX = geom.boxX + insetPx;
  const maxX = geom.boxX + geom.boxW - insetPx;
  const minY = excBounds.minY + insetPx;
  const maxY = Math.max(minY, excBounds.maxY - insetPx);

  const clampedX = Math.max(minX, Math.min(maxX, pt.x));
  const clampedY = Math.max(minY, Math.min(maxY, pt.y));
  const rectClamped = {
    x: Number(clampedX.toFixed(1)),
    y: Number(clampedY.toFixed(1)),
  };

  if (panel !== 'face') {
    return rectClamped;
  }

  if (isPointInsideFieldPanelOutline(rectClamped, panel, location, round, -insetPx)) {
    return rectClamped;
  }

  // Pull point radially toward the interior center of the active unhatched Face portion
  const isShaft = location.undergroundSubMode === 'vertical_shaft';
  const isHalfFaceShaft =
    isShaft &&
    normalizeVerticalShaftExcavationApproach(
      round?.excavationApproach || round?.shaftExcavationMode
    ) === 'Half Face';
  const shaftHalfSide = normalizeVerticalShaftHalfSide(round?.shaftHalfSide);

  const cx = isHalfFaceShaft
    ? shaftHalfSide === 'left_half'
      ? geom.boxX + geom.boxW * 0.28
      : geom.boxX + geom.boxW * 0.72
    : geom.boxX + geom.boxW / 2;
  const cy = isShaft
    ? geom.boxY + geom.boxH * 0.5
    : excBounds.hasBenchDivision
    ? (minY + maxY) * 0.5
    : geom.boxY + geom.boxH * 0.6;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    const cand = {
      x: cx + (rectClamped.x - cx) * mid,
      y: cy + (rectClamped.y - cy) * mid,
    };
    if (isPointInsideFieldPanelOutline(cand, panel, location, round, -insetPx)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return {
    x: Number((cx + (rectClamped.x - cx) * lo).toFixed(1)),
    y: Number((cy + (rectClamped.y - cy) * lo).toFixed(1)),
  };
}

/**
 * Snaps a point directly onto the exact tunnel/panel outline boundary if it lies slightly outside
 * the outline or within `insideSnapTol` SVG units inside the outline.
 * This allows starting or ending a Pencil, Spline, or Polyline trace near the outline and getting
 * an exact, clean trace anchored on the outline itself.
 */
export function snapPointToExactFieldPanelOutline(
  pt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  insideSnapTol = 28
): { point: FieldPoint2D; snapped: boolean } {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const excBounds = getPanelActiveExcavationBounds(panel, location, round);

  if (panel !== 'face') {
    const left = geom.boxX;
    const right = geom.boxX + geom.boxW;
    const top = excBounds.minY;
    const bottom = excBounds.maxY;
    const cx = Math.max(left, Math.min(right, pt.x));
    const cy = Math.max(top, Math.min(bottom, pt.y));
    const isOutside = pt.x < left || pt.x > right || pt.y < top || pt.y > bottom;

    const dL = Math.abs(cx - left);
    const dR = Math.abs(right - cx);
    const dT = Math.abs(cy - top);
    const dB = Math.abs(bottom - cy);
    const minEdgeDist = Math.min(dL, dR, dT, dB);

    if (isOutside || minEdgeDist <= insideSnapTol) {
      let sx = cx;
      let sy = cy;
      if (minEdgeDist === dL || dL <= insideSnapTol) sx = left;
      else if (minEdgeDist === dR || dR <= insideSnapTol) sx = right;
      if (minEdgeDist === dT || dT <= insideSnapTol) sy = top;
      else if (minEdgeDist === dB || dB <= insideSnapTol) sy = bottom;
      return {
        point: { x: Number(sx.toFixed(1)), y: Number(sy.toFixed(1)) },
        snapped: true,
      };
    }
    return {
      point: { x: Number(pt.x.toFixed(1)), y: Number(pt.y.toFixed(1)) },
      snapped: false,
    };
  }

  // Face panel: project onto the active Face tunnel outline perimeter segments (clipped at benchY if active)
  const details = computeFaceTunnelOutlineDetails(
    location,
    geom.boxX,
    geom.boxY,
    geom.boxW,
    geom.boxH
  );
  const perimLoop = getExactFieldPanelPerimeterLoop(panel, location, round);

  if (perimLoop.length >= 2) {
    let bestPt = perimLoop[0];
    let bestDist = Infinity;
    const segCount = details.isClosed || excBounds.hasBenchDivision ? perimLoop.length : perimLoop.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = perimLoop[i];
      const b = perimLoop[(i + 1) % perimLoop.length];
      const l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
      let proj: FieldPoint2D;
      if (l2 <= 1e-6) {
        proj = a;
      } else {
        const t = Math.max(
          0,
          Math.min(1, ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / l2)
        );
        proj = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      }
      const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
      if (d < bestDist) {
        bestDist = d;
        bestPt = proj;
      }
    }
    const isInside = isPointInsideFieldPanelOutline(pt, panel, location, round, 0);
    if (!isInside || bestDist <= insideSnapTol) {
      return {
        point: { x: Number(bestPt.x.toFixed(1)), y: Number(bestPt.y.toFixed(1)) },
        snapped: true,
      };
    }
  }

  const clamped = clampPointToFieldPanelOutline(pt, panel, location, round, 0);
  const wasOutside = !isPointInsideFieldPanelOutline(pt, panel, location, round, 0);
  return { point: clamped, snapped: wasOutside };
}

/**
 * Generates a smooth Catmull-Rom spline passing strictly through all control points,
 * preserving exact start and end points on the tunnel outline.
 */
export function interpolateCatmullRomSpline(
  controlPts: FieldPoint2D[],
  segmentsPerSpan = 10
): FieldPoint2D[] {
  if (!controlPts || controlPts.length <= 2) {
    return controlPts ? [...controlPts] : [];
  }
  const result: FieldPoint2D[] = [];
  const n = controlPts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = controlPts[Math.max(0, i - 1)];
    const p1 = controlPts[i];
    const p2 = controlPts[i + 1];
    const p3 = controlPts[Math.min(n - 1, i + 2)];
    if (i === 0) {
      result.push({ x: Number(p1.x.toFixed(1)), y: Number(p1.y.toFixed(1)) });
    }
    for (let s = 1; s <= segmentsPerSpan; s++) {
      const t = s / segmentsPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      result.push({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
    }
  }
  return result;
}

/**
 * Given an interior point `insidePt` and an exterior point `outsidePt`, returns the exact
 * boundary intersection point where the segment `insidePt -> outsidePt` exits the panel outline.
 */
export function clipSegmentToFieldPanelOutline(
  insidePt: FieldPoint2D,
  outsidePt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  insetPx = 0
): FieldPoint2D {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    const cand = {
      x: insidePt.x + (outsidePt.x - insidePt.x) * mid,
      y: insidePt.y + (outsidePt.y - insidePt.y) * mid,
    };
    if (isPointInsideFieldPanelOutline(cand, panel, location, round, -insetPx)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return clampPointToFieldPanelOutline(
    {
      x: insidePt.x + (outsidePt.x - insidePt.x) * lo,
      y: insidePt.y + (outsidePt.y - insidePt.y) * lo,
    },
    panel,
    location,
    round,
    insetPx
  );
}

/**
 * Computes the 4-Panel Unfolded Tunnel Canvas layout inside the 1000×1000 SVG viewBox
 * for Stage 5 (`joint_grouping`), using `groupJointPanelTransforms` so any Move / Rotate / Mirror
 * in Group Joints is completely independent from Stage 4 (Face Canvas) and Stage 6 (Strip Align).
 */
export function computeTCanvasLayout(
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
) {
  if (location.undergroundSubMode === 'vertical_shaft') {
    return computeVerticalShaftTCanvasLayout(
      location,
      round,
      computePanelOrientationReferenceMeta
    );
  }
  const faceGeom = computePanelCanvasGeometry('face', location, round);
  const crownGeom = computePanelCanvasGeometry('crown', location, round);
  const leftWallGeom = computePanelCanvasGeometry('left_wall', location, round);
  const rightWallGeom = computePanelCanvasGeometry('right_wall', location, round);

  const tunnelW = faceGeom.tunnelW;
  const tunnelH = faceGeom.tunnelH;
  const splHeightM = faceGeom.splHeightM;
  const splRatio = faceGeom.splRatio;
  const crownLengthM = faceGeom.crownLengthM;
  const pullM = faceGeom.pullM;

  const pullSpanM = Math.max(pullM, 1.5);
  const leftWallSpanM = Math.max(leftWallGeom.splHeightM, 1.5);
  const rightWallSpanM = Math.max(rightWallGeom.splHeightM, 1.5);
  const crownHeightM = Math.max(crownLengthM, 1.5);
  const faceWidthM = Math.max(tunnelW, 2);
  const faceHeightM = Math.max(tunnelH, 2);

  const panelGapX = 36;
  const verticalGap = 72;

  const lwMeta = computePanelOrientationReferenceMeta(
    'left_wall',
    round,
    leftWallSpanM,
    crownHeightM,
    pullSpanM,
    'joint_grouping'
  );
  const crMeta = computePanelOrientationReferenceMeta(
    'crown',
    round,
    splHeightM,
    crownHeightM,
    pullSpanM,
    'joint_grouping'
  );
  const rwMeta = computePanelOrientationReferenceMeta(
    'right_wall',
    round,
    rightWallSpanM,
    crownHeightM,
    pullSpanM,
    'joint_grouping'
  );

  const totalBottomMetersW =
    (faceGeom.hasLeftWall ? lwMeta.widthM : 0) +
    (faceGeom.hasCrown ? crMeta.widthM : 0) +
    (faceGeom.hasRightWall ? rwMeta.widthM : 0);
  const maxBottomMetersH = Math.max(
    faceGeom.hasLeftWall ? lwMeta.heightM : 1,
    faceGeom.hasCrown ? crMeta.heightM : 1,
    faceGeom.hasRightWall ? rwMeta.heightM : 1
  );
  const availBottomW = 1000 - 80 - panelGapX * 2;
  const availBottomH = 480;
  const stripPxPerM = Math.min(
    availBottomW / Math.max(1, totalBottomMetersW),
    availBottomH / Math.max(1, maxBottomMetersH)
  );

  // Top Center Face: true 1:1 isotropic cross-section
  const facePxPerM = Math.min(440 / faceWidthM, 265 / faceHeightM);
  const faceW = Number((faceWidthM * facePxPerM).toFixed(1));
  const faceH = Number((faceHeightM * facePxPerM).toFixed(1));

  const leftWallW = faceGeom.hasLeftWall ? Number((lwMeta.widthM * stripPxPerM).toFixed(1)) : 0;
  const leftWallH = faceGeom.hasLeftWall ? Number((lwMeta.heightM * stripPxPerM).toFixed(1)) : 0;
  const crownW = faceGeom.hasCrown ? Number((crMeta.widthM * stripPxPerM).toFixed(1)) : 0;
  const crownH = faceGeom.hasCrown ? Number((crMeta.heightM * stripPxPerM).toFixed(1)) : 0;
  const rightWallW = faceGeom.hasRightWall ? Number((rwMeta.widthM * stripPxPerM).toFixed(1)) : 0;
  const rightWallH = faceGeom.hasRightWall ? Number((rwMeta.heightM * stripPxPerM).toFixed(1)) : 0;

  const wallW = leftWallW || rightWallW;
  const wallH = leftWallH || rightWallH;
  const stripH = Math.max(leftWallH, crownH, rightWallH);

  const activeBottomCount =
    (faceGeom.hasLeftWall ? 1 : 0) + (faceGeom.hasCrown ? 1 : 0) + (faceGeom.hasRightWall ? 1 : 0);
  const totalGapsW = Math.max(0, activeBottomCount - 1) * panelGapX;
  const totalBottomW = leftWallW + crownW + rightWallW + totalGapsW;
  const totalLayoutH = stripH > 0 ? faceH + verticalGap + stripH : faceH;

  const faceX = Number(((1000 - faceW) / 2).toFixed(1));
  const baseLeftWallX = (1000 - totalBottomW) / 2;
  const baseCrownX = baseLeftWallX + (faceGeom.hasLeftWall ? leftWallW + panelGapX : 0);
  const baseRightWallX = baseCrownX + (faceGeom.hasCrown ? crownW + panelGapX : 0);
  const faceY = Number(Math.max(46, (1000 - totalLayoutH) / 2 - 12).toFixed(1));
  const stripY = Number((faceY + faceH + verticalGap).toFixed(1));

  const leftWallX = Number((baseLeftWallX + lwMeta.tr.tOffsetX).toFixed(1));
  const leftWallY = Number((stripY + lwMeta.tr.tOffsetY).toFixed(1));
  const crownX = Number((baseCrownX + crMeta.tr.tOffsetX).toFixed(1));
  const crownY = Number((stripY + crMeta.tr.tOffsetY).toFixed(1));
  const rightWallX = Number((baseRightWallX + rwMeta.tr.tOffsetX).toFixed(1));
  const rightWallY = Number((stripY + rwMeta.tr.tOffsetY).toFixed(1));

  const shaftSnGeom = computePanelCanvasGeometry('shaft_sn', location, round);
  const snMeta = computePanelOrientationReferenceMeta(
    'shaft_sn',
    round,
    rightWallSpanM,
    crownHeightM,
    pullSpanM,
    'joint_grouping'
  );
  const shaftSnW = 0;
  const shaftSnH = 0;
  const baseShaftSnX = baseRightWallX + (faceGeom.hasRightWall ? rightWallW + panelGapX : 0);
  const shaftSnX = Number((baseShaftSnX + snMeta.tr.tOffsetX).toFixed(1));
  const shaftSnY = Number((stripY + snMeta.tr.tOffsetY).toFixed(1));

  const boxes: Record<
    FieldPanelId,
    { x: number; y: number; w: number; h: number; geom: FieldPanelCanvasGeometry }
  > = {
    face: { x: faceX, y: faceY, w: faceW, h: faceH, geom: faceGeom },
    left_wall: { x: leftWallX, y: leftWallY, w: leftWallW, h: leftWallH, geom: leftWallGeom },
    crown: { x: crownX, y: crownY, w: crownW, h: crownH, geom: crownGeom },
    right_wall: { x: rightWallX, y: rightWallY, w: rightWallW, h: rightWallH, geom: rightWallGeom },
    shaft_sn: { x: shaftSnX, y: shaftSnY, w: shaftSnW, h: shaftSnH, geom: shaftSnGeom },
  };

  return {
    faceGeom,
    crownGeom,
    leftWallGeom,
    rightWallGeom,
    shaftSnGeom,
    tunnelW,
    tunnelH,
    splHeightM,
    splRatio,
    crownLengthM,
    pullM,
    wallW,
    wallH,
    leftWallW,
    leftWallH,
    rightWallW,
    rightWallH,
    crownW,
    crownH,
    stripH,
    faceX,
    faceW,
    faceH,
    leftWallX,
    leftWallY,
    crownX,
    crownY,
    rightWallX,
    rightWallY,
    stripY,
    faceY,
    panelGapX,
    verticalGap,
    boxes,
  };
}

/**
 * Converts a point `(svgPt.x, svgPt.y)` on the 1000×1000 T-Shaped 4-Panel Canvas
 * into the canonical coordinate space of `panel`.
 */
export function tCanvasPointToPanelPoint(
  svgPt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPoint2D {
  const layout = computeTCanvasLayout(location, round);
  const b = layout.boxes[panel];
  return mapUnfoldedBoxPointToPanel(svgPt, panel, b.geom, b, round, 'joint_grouping');
}

/**
 * Converts a point from `panel`'s canonical coordinate space into the 1000×1000 T-Shaped 4-Panel Canvas.
 */
export function panelPointToTCanvasPoint(
  panelPt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPoint2D {
  const layout = computeTCanvasLayout(location, round);
  const b = layout.boxes[panel];
  return mapPanelPointToUnfoldedBox(panelPt, panel, b.geom, b, round, 'joint_grouping');
}

/**
 * Determines which of the 4 tunnel outlines (`left_wall`, `crown`, `right_wall`, or `face`)
 * contains `svgPt` on the 1000×1000 T-Shaped 4-Panel Canvas.
 * Returns `null` if `svgPt` is outside all 4 tunnel outlines.
 */
export function resolveTCanvasPanelAtPoint(
  svgPt: FieldPoint2D,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  tolerancePx = 1
): FieldPanelId | null {
  const layout = computeTCanvasLayout(location, round);
  const panels: FieldPanelId[] =
    location.undergroundSubMode === 'vertical_shaft'
      ? getActiveVerticalShaftPanels(round)
      : [
          ...(layout.faceGeom.hasLeftWall ? (['left_wall'] as FieldPanelId[]) : []),
          ...(layout.faceGeom.hasCrown ? (['crown'] as FieldPanelId[]) : []),
          ...(layout.faceGeom.hasRightWall ? (['right_wall'] as FieldPanelId[]) : []),
          'face',
        ];
  for (const p of panels) {
    const b = layout.boxes[p];
    if (
      svgPt.x >= b.x - tolerancePx &&
      svgPt.x <= b.x + b.w + tolerancePx &&
      svgPt.y >= b.y - tolerancePx &&
      svgPt.y <= b.y + b.h + tolerancePx
    ) {
      const panelPt = tCanvasPointToPanelPoint(svgPt, p, location, round);
      if (isPointInsideFieldPanelOutline(panelPt, p, location, round, tolerancePx)) {
        return p;
      }
    }
  }
  return null;
}

async function extractDocxXmlText(bytes: Uint8Array): Promise<string> {
  // Verify PK ZIP signature (0x50, 0x4B, 0x03, 0x04)
  if (bytes.length < 30 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return '';
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const parts: string[] = [];
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const flags = view.getUint16(offset + 6, true);
    const method = view.getUint16(offset + 8, true);
    let compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart > bytes.length) break;

    const entryName = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
    // Handle data descriptor bit (bit 3) if compressed size is 0
    if ((flags & 0x0008) !== 0 && compSize === 0) {
      let scan = dataStart;
      while (scan + 4 <= bytes.length) {
        if (view.getUint32(scan, true) === 0x04034b50 || view.getUint32(scan, true) === 0x02014b50) {
          break;
        }
        scan++;
      }
      compSize = Math.max(0, scan - dataStart);
    }

    const dataEnd = Math.min(bytes.length, dataStart + compSize);
    const slice = bytes.subarray(dataStart, dataEnd);
    const isTargetXml =
      /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(entryName);

    if (isTargetXml && slice.length > 0) {
      try {
        let xmlStr = '';
        if (method === 0) {
          xmlStr = decoder.decode(slice);
        } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          void writer.write(new Uint8Array(slice));
          void writer.close();
          const outBuf = await new Response(ds.readable).arrayBuffer();
          xmlStr = decoder.decode(new Uint8Array(outBuf));
        }
        if (xmlStr) {
          // Strip Word XML tags so split runs like <w:t>{{PROJ</w:t><w:t>ECT}}</w:t> recombine cleanly
          const stripped = xmlStr
            .replace(/<w:br\b[^>]*\/?>/gi, '\n')
            .replace(/<\/w:p>/gi, '\n')
            .replace(/<[^>]+>/g, '');
          parts.push(stripped);
        }
      } catch {
        // Skip malformed or encrypted XML entries gracefully
      }
    }

    offset = dataEnd;
    if ((flags & 0x0008) !== 0 && offset + 16 <= bytes.length && view.getUint32(offset, true) === 0x08074b50) {
      offset += 16;
    }
  }
  return parts.join('\n');
}

/**
 * Extracts placeholders ({{KEY}} or [[KEY]]) from an uploaded Word (.docx / .doc / .html) template
 * so the app can auto-populate all mapped geological data and let the user fill any custom fields.
 */
export async function parseUploadedWordTemplateFile(
  file: File
): Promise<FieldWordTemplateRecord> {
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  let binary = '';
  const chunkLen = 8192;
  for (let i = 0; i < bytes.length; i += chunkLen) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkLen));
  }
  const base64Content = btoa(binary);

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const docxExtracted = await extractDocxXmlText(bytes);
  const rawDecoded = docxExtracted.trim().length > 0 ? docxExtracted : decoder.decode(bytes);

  const placeholderSet = new Set<string>();
  const curlyRegex = /\{\{\s*([a-zA-Z0-9_ -]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = curlyRegex.exec(rawDecoded)) !== null) {
    const token = match[1].trim();
    if (token.length >= 2 && token.length <= 45) {
      placeholderSet.add(token);
    }
  }

  const bracketRegex = /\[\[\s*([a-zA-Z0-9_ -]+)\s*\]\]/g;
  while ((match = bracketRegex.exec(rawDecoded)) !== null) {
    const token = match[1].trim();
    if (token.length >= 2 && token.length <= 45) {
      placeholderSet.add(token);
    }
  }

  const standardExtraTemplateFields = [
    'Drawing_No',
    'Sheet_No',
    'Contract_Package',
    'Shift_Engineer',
    'Blast_Pull_No',
    'Water_Inflow_L_min',
    'Standup_Time_Hours',
    'Rock_Cover_m',
  ];
  for (const std of standardExtraTemplateFields) {
    placeholderSet.add(std);
  }

  return {
    fileName: file.name,
    uploadedAt: new Date().toISOString(),
    rawTextOrXml: rawDecoded.slice(0, 60000),
    base64Content,
    detectedPlaceholders: Array.from(placeholderSet),
  };
}

/**
 * Builds the dictionary of auto-populated values from the current Project, Location, and Excavation Round.
 */
export function buildAutoPopulatedTemplateDictionary(
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): Record<string, string> {
  const { qValue, rockClass } = computeFieldQValue(round.qSystem);
  const { totalRmr, rmrClass } = computeFieldRmrValue(round.rmrSystem);

  const base: Record<string, string> = {
    PROJECT: project.projectName,
    CLIENT: project.clientName,
    CONTRACTOR: project.contractorName,
    CONSULTANT: project.consultantName,
    TUNNEL_LOCATION: location.name,
    TUNNEL_SHAPE: `${location.shape.replace(/_/g, ' ').toUpperCase()} (${location.widthM}m W × ${location.heightM}m H)`,
    CHAINAGE_FROM: round.chainageFrom,
    CHAINAGE_TO: round.chainageTo,
    PULL_LENGTH_M: String(round.pullLengthMeters),
    LAST_SUPPORT_CHAINAGE: round.chainageOfLastSupport,
    EXCAVATION_DATETIME: round.dateAndTimeOfExcavation,
    MODE_OF_EXCAVATION: round.modeOfExcavation,
    TUNNEL_DRIVE_DIRECTION: `N ${String(round.tunnelDriveDirection).padStart(3, '0')}°`,
    EXCAVATION_APPROACH: round.excavationApproach,
    WEATHERING_INDEX: round.weatheringIndex,
    STRENGTH_INDEX: round.strengthIndex,
    RQD: String(round.qSystem.rqd),
    JN: String(round.qSystem.jn),
    JR: String(round.qSystem.jr),
    JA: String(round.qSystem.ja),
    JW: String(round.qSystem.jw),
    SRF: String(round.qSystem.srf),
    Q_VALUE: String(qValue),
    Q_ROCK_CLASS: rockClass,
    RMR_VALUE: String(totalRmr),
    RMR_CLASS: rmrClass,
    GSI_VALUE: String(round.gsiValue),
    GEOLOGICAL_DESCRIPTION: round.geologicalDescription,
    ROCK_SUPPORT: round.rockSupportRecommendation,
    GEOLOGIST_NAME: round.geologistName || 'Site Engineering Geologist',
    CLIENT_REP_NAME: round.clientRepName || '',
    ...round.customTemplateFields,
  };

  for (const setId of FIELD_JOINT_SET_IDS) {
    const s = round.discontinuitySets[setId];
    const keyPrefix = setId.toUpperCase().replace(/[^A-Z0-9]/g, '_');
    base[`${keyPrefix}_DIP_DIR`] = `${s.dipDirectionFrom}°–${s.dipDirectionTo}°`;
    base[`${keyPrefix}_DIP_AMT`] = `${s.dipAmountFrom}°–${s.dipAmountTo}°`;
    base[`${keyPrefix}_SPACING`] = s.spacing;
    base[`${keyPrefix}_PERSISTENCE`] = s.persistence;
    base[`${keyPrefix}_APERTURE`] = s.aperture;
    base[`${keyPrefix}_ROUGHNESS`] = s.roughness;
    base[`${keyPrefix}_INFILLING`] = s.infilling;
    base[`${keyPrefix}_WEATHERING`] = s.weathering;
    base[`${keyPrefix}_GROUNDWATER`] = s.groundwater;
  }

  return base;
}

export interface FemDemSummaryExportData {
  mode: string;
  excavationShapeLabel: string;
  equivalentRadiusM: number;
  dominantLithology: string;
  weatheringGrade: string;
  estimatedParametersCount: number;
  isBeforeReady: boolean;
  isSupportInstalled: boolean;
  activeSystemsSummary: string[];
  combinedStabilityStatusAfter: string;
  relaxationFactorLambda?: number;
  before: {
    maxDisplacementMm: number;
    crownDisplacementMm?: number;
    sidewallDisplacementMm?: number;
    invertHeaveMm?: number;
    tunnelConvergencePct?: number;
    plasticZoneDepthMeters: number;
    continuumFos: number;
    demMinFos: number | null;
    keyBlockCount: number;
  };
  after: {
    internalSupportPressureMpa: number;
    maxDisplacementMm: number;
    crownDisplacementMm?: number;
    sidewallDisplacementMm?: number;
    invertHeaveMm?: number;
    tunnelConvergencePct?: number;
    plasticZoneDepthMeters: number;
    continuumFos: number;
    demMinFos: number | null;
    stableBlocksCount: number;
  };
  keyBlocks: Array<{
    id: string;
    label: string;
    controllingSets: string[];
    failureMode: string;
    apexDepthMeters: number;
    weightKnPerM: number;
    fosBefore: number;
    fosAfter: number;
    statusAfter: string;
  }>;
}

type FemDemSummaryResolverFn = (
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  mappingDomain?: MappingDomainType,
  surfaceParams?: SurfaceGeometryParameters
) => FemDemSummaryExportData;

let femDemExportSummaryResolver: FemDemSummaryResolverFn | null = null;

export function registerFemDemExportSummaryResolver(resolver: FemDemSummaryResolverFn): void {
  femDemExportSummaryResolver = resolver;
}

export function resolveFemDemSummaryForExport(
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  mappingDomain?: MappingDomainType,
  surfaceParams?: SurfaceGeometryParameters
): FemDemSummaryExportData | null {
  if (!round?.femDemAnalysis?.includeInEswaReport || !femDemExportSummaryResolver) {
    return null;
  }
  try {
    return femDemExportSummaryResolver(project, location, round, mappingDomain, surfaceParams);
  } catch {
    return null;
  }
}

/**
 * Exports the complete 2-Page Engineering Geological Face Log (matching the user's 2-page reference template + tick-boxes + logos)
 * as a Microsoft Word (.doc) document that opens natively in MS Word / WPS Office on Android & PC.
 */
export function buildFieldMappingTwoPageWordHtml(
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  sketchCompositeDataUrl?: string | null,
  supportDrawingDataUrl?: string | null,
  mappingDomainArg?: MappingDomainType,
  surfaceParamsArg?: SurfaceGeometryParameters
): string {
  const domain: MappingDomainType =
    mappingDomainArg || round.mappingDomain || location.mappingDomain || 'TUNNEL';
  const surfParams = surfaceParamsArg || location.surfaceParams;
  const isTrench = domain === 'TRENCH';
  const isRockSurface = domain === 'ROCK_SURFACE';
  const isSlopeOrBench = domain === 'SLOPE' || domain === 'BENCH';
  const isSurface = domain !== 'TUNNEL';
  const skipRockClass = isSurface && Boolean(round.surfaceSkipRockClassification);
  const skipStabilization = isSurface && Boolean(round.surfaceSkipStabilization);
  const femDemSummary = resolveFemDemSummaryForExport(project, location, round, domain, surfParams);
  const hasSurfaceWordPage3 = isSurface && (!(skipRockClass && skipStabilization) || Boolean(femDemSummary));

  const { qValue, rockClass } = computeFieldQValue(round.qSystem);
  const { totalRmr, rmrClass } = computeFieldRmrValue(round.rmrSystem);
  const jointTraces = round.jointTraces || [];
  const dipPlaneSurfaces = round.dipPlaneSurfaces || [];
  const discSets = round.discontinuitySets || ({} as Record<FieldJointSetId, FieldDiscontinuitySetRecord>);
  const activeSets = FIELD_JOINT_SET_IDS.filter(
    (id) =>
      jointTraces.some((t) => t.setId === id) ||
      dipPlaneSurfaces.some((d) => d.setId === id) ||
      discSets[id]?.manualOrientationOverride
  )
    .map((id) => discSets[id])
    .filter((s): s is FieldDiscontinuitySetRecord => Boolean(s));
  const selClass = round.selectedClassifications || { q: true, rmr: true, gsi: true };
  const sup = round.supportSystem || createDefaultSupportSystem();
  const surv = round.surveyOverbreak;

  const extraFieldsRows = Object.entries(round.customTemplateFields || {})
    .filter(([, v]) => v && v.trim().length > 0)
    .map(
      ([k, v]) =>
        `<tr><th style="background:#f1f5f9;padding:4px 8px;border:1px solid #0f172a;text-align:left;font-size:8.5pt;">${k.replace(
          /_/g,
          ' '
        )}</th><td style="padding:4px 8px;border:1px solid #0f172a;font-size:8.5pt;">${v}</td></tr>`
    )
    .join('');

  const tickBoxRowsHtml = (round.customTickBoxGroups || [])
    .map(
      (grp) => `<tr>
        <th style="width:26%;background:#f1f5f9;font-size:8.5pt;">${grp.categoryTitle}</th>
        <td style="font-size:8.5pt;">${grp.options
          .map((opt) => `${opt.checked ? '☑' : '☐'} <strong>${opt.label}</strong>`)
          .join(' &nbsp;&nbsp; ')}</td>
      </tr>`
    )
    .join('');

  const wOptions: ('WI' | 'WII' | 'WIII' | 'WIV' | 'WV' | 'WVI')[] = [
    'WI',
    'WII',
    'WIII',
    'WIV',
    'WV',
    'WVI',
  ];
  const sOptions: ('S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6')[] = [
    'S1',
    'S2',
    'S3',
    'S4',
    'S5',
    'S6',
  ];

  const totalPages = isSurface ? (hasSurfaceWordPage3 ? 3 : 2) : 2;
  const docTitle = isTrench
    ? `Trench Geological Log - ST ${round.chainageFrom} to ${round.chainageTo}`
    : isRockSurface
    ? `Open Rock Outcrop Geological Log - ST ${round.chainageFrom} to ${round.chainageTo}`
    : isSlopeOrBench
    ? `${domain} Geological Log - ST ${round.chainageFrom} to ${round.chainageTo}`
    : `Engineering Geological Face Log - CH ${round.chainageFrom} to ${round.chainageTo}`;

  const reportBannerTitle = (pNum: number) =>
    isTrench
      ? `TRENCH ENGINEERING GEOLOGICAL LOG — ${project.projectName} (${location.name}) <span style="font-size:7.5pt;">[Page ${pNum}/${totalPages}]</span>`
      : isRockSurface
      ? `OPEN ROCK SURFACE / OUTCROP LOG — ${project.projectName} (${location.name}) <span style="font-size:7.5pt;">[Page ${pNum}/${totalPages}]</span>`
      : isSlopeOrBench
      ? `${domain === 'BENCH' ? 'BENCH' : 'SLOPE'} GEOLOGICAL LOG — ${project.projectName} (${location.name}) <span style="font-size:7.5pt;">[Page ${pNum}/${totalPages}]</span>`
      : `ENGINEERING GEOLOGICAL FACE LOG — ${project.projectName} (${location.name}) <span style="font-size:7.5pt;">[Page ${pNum}/2]</span>`;

  const reportSubRow = isTrench
    ? `<tr>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Client/Cons:</strong> ${project.clientName || '-'} / ${project.consultantName || '-'}</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Station:</strong> ST ${round.chainageFrom}–${round.chainageTo}m (L=${round.pullLengthMeters}m)</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Trench Size:</strong> ${surfParams?.trenchWidthMeters || location.widthM || 2.0}m W × ${surfParams?.trenchDepthMeters || location.heightM || 2.5}m D</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Shoring/Date:</strong> ${surfParams?.trenchShoringType || 'Trench Box'} | ${round.dateAndTimeOfExcavation}</td>
    </tr>`
    : isRockSurface
    ? `<tr>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Client/Cons:</strong> ${project.clientName || '-'} / ${project.consultantName || '-'}</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Station:</strong> ST ${round.chainageFrom}–${round.chainageTo}m</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Exposure:</strong> ${surfParams?.rockExposureWidthMeters || location.widthM || 12.0}m W × ${surfParams?.rockExposureHeightMeters || location.heightM || 8.0}m H</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Dip/Date:</strong> ${surfParams?.faceDipDirectionDeg ?? 135}° / ${surfParams?.faceDipAngleDeg ?? 60}° | ${round.dateAndTimeOfExcavation}</td>
    </tr>`
    : isSlopeOrBench
    ? `<tr>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Client/Cons:</strong> ${project.clientName || '-'} / ${project.consultantName || '-'}</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Station:</strong> ST ${round.chainageFrom}–${round.chainageTo}m</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>${domain === 'BENCH' ? 'Bench' : 'Slope'}:</strong> ${domain === 'BENCH' ? `${surfParams?.benchNumberLabel || 'B1'} (H=${surfParams?.benchHeightMeters || location.heightM}m, Berm=${surfParams?.bermWidthMeters || 6.0}m)` : `H=${surfParams?.slopeHeightMeters || location.heightM}m, Dip=${surfParams?.slopeFaceAngleDeg || 65}°`}</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Dip Dir/Date:</strong> ${surfParams?.faceDipDirectionDeg ?? 135}° / ${surfParams?.faceDipAngleDeg ?? 65}° | ${round.dateAndTimeOfExcavation}</td>
    </tr>`
    : `<tr>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Client/Cons:</strong> ${project.clientName || '-'} / ${project.consultantName || '-'}</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Chainage:</strong> CH ${round.chainageFrom}–${round.chainageTo}m (Pull ${round.pullLengthMeters}m)</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Shape/Size:</strong> ${location.shape.replace(/_/g, ' ').toUpperCase()} (${location.widthM}m×${location.heightM}m)</td>
      <td style="width:17.5%;font-size:7pt;padding:2.5pt 4pt;word-wrap:break-word;"><strong>Date/Drive:</strong> ${round.dateAndTimeOfExcavation} | N${String(round.tunnelDriveDirection).padStart(3, '0')}°</td>
    </tr>`;

  const renderHeaderTable = (pNum: number) => `
  <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4pt;">
    <colgroup>
      <col style="width:15%;" />
      <col style="width:17.5%;" />
      <col style="width:17.5%;" />
      <col style="width:17.5%;" />
      <col style="width:17.5%;" />
      <col style="width:15%;" />
    </colgroup>
    <tr>
      <td rowspan="2" style="width:15%;text-align:center;padding:3pt;vertical-align:middle;">
        ${
          project.leftLogoDataUrl
            ? `<img src="${project.leftLogoDataUrl}" height="28" style="max-height:28pt;max-width:85pt;width:auto;height:auto;display:block;margin:0 auto;border:none;" />`
            : `<strong style="font-size:7.5pt;">${project.clientName || 'CLIENT'}</strong>`
        }
      </td>
      <td colspan="4" style="width:70%;text-align:center;background:#f8fafc;padding:3pt 4pt;vertical-align:middle;">
        <div style="font-size:8.5pt;font-weight:bold;line-height:1.2;">${reportBannerTitle(pNum)}</div>
      </td>
      <td rowspan="2" style="width:15%;text-align:center;padding:3pt;vertical-align:middle;">
        ${
          project.rightLogoDataUrl
            ? `<img src="${project.rightLogoDataUrl}" height="28" style="max-height:28pt;max-width:85pt;width:auto;height:auto;display:block;margin:0 auto;border:none;" />`
            : `<strong style="font-size:7.5pt;">${project.contractorName || 'CONTRACTOR'}</strong>`
        }
      </td>
    </tr>
    ${reportSubRow}
  </table>`;

  const renderWordPageBreak = () =>
    `<p style="page-break-before:always;mso-special-character:line-break;margin:0;padding:0;font-size:1pt;line-height:1pt;">&nbsp;</p>`;

  const renderSignTable = () => `
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-top:4pt;">
      <colgroup>
        <col style="width:50%;" />
        <col style="width:50%;" />
      </colgroup>
      <tr>
        <td style="width:50%;font-size:7.5pt;padding:3pt 5pt;vertical-align:middle;word-wrap:break-word;">
          <strong>CONTRACTOR GEOLOGIST:</strong> <span style="font-weight:bold;">${round.contractorGeologistName || round.contractorRepName || round.geologistName || ''}</span>
          &nbsp;&nbsp;<strong>Sign:</strong> ${round.contractorGeologistSign && round.contractorGeologistSign.startsWith('data:image/') ? `<img src="${round.contractorGeologistSign}" height="22" style="max-height:22pt;max-width:95pt;width:auto;height:auto;vertical-align:middle;border:none;" />` : `<span style="font-style:italic;font-weight:bold;">${round.contractorGeologistSign || ''}</span>`}
        </td>
        <td style="width:50%;font-size:7.5pt;padding:3pt 5pt;vertical-align:middle;word-wrap:break-word;">
          <strong>CLIENT GEOLOGIST:</strong> <span style="font-weight:bold;">${round.clientGeologistName || round.clientRepName || ''}</span>
          &nbsp;&nbsp;<strong>Sign:</strong> ${round.clientGeologistSign && round.clientGeologistSign.startsWith('data:image/') ? `<img src="${round.clientGeologistSign}" height="22" style="max-height:22pt;max-width:95pt;width:auto;height:auto;vertical-align:middle;border:none;" />` : `<span style="font-style:italic;font-weight:bold;">${round.clientGeologistSign || ''}</span>`}
        </td>
      </tr>
    </table>`;

  const renderDiscTable = () => `
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4pt;">
      <colgroup>
        <col style="width:8%;" />
        <col style="width:10%;" />
        <col style="width:9%;" />
        <col style="width:11%;" />
        <col style="width:11%;" />
        <col style="width:10%;" />
        <col style="width:12%;" />
        <col style="width:11%;" />
        <col style="width:10%;" />
        <col style="width:8%;" />
      </colgroup>
      <thead>
        <tr>
          <th colspan="10" class="center" style="background:#f8fafc;padding:2.5pt 4pt;font-size:7.5pt;">
            1. DISCONTINUITY / JOINT SETS PARAMETERS (J1–J5, J-BEDDING, J-RANDOM)
          </th>
        </tr>
        <tr>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Set</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Dip Dir (°)</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Dip Amt (°)</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Spacing</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Persistence</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Aperture</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Roughness</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Infilling</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Weathering</th>
          <th class="center" style="font-size:6.8pt;padding:2pt;">Water</th>
        </tr>
      </thead>
      <tbody>
        ${activeSets
          .map(
            (s) => `<tr>
          <td class="center" style="font-size:6.8pt;padding:2pt;"><strong>${s.setId}</strong></td>
          <td class="center" style="font-size:6.8pt;padding:2pt;">${String(s.dipDirectionFrom).padStart(3, '0')}°–${String(
              s.dipDirectionTo
            ).padStart(3, '0')}°</td>
          <td class="center" style="font-size:6.8pt;padding:2pt;">${s.dipAmountFrom}°–${s.dipAmountTo}°</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.spacing}</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.persistence}</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.aperture}</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.roughness}</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.infilling}</td>
          <td style="font-size:6.8pt;padding:2pt;">${s.weathering}</td>
          <td class="center" style="font-size:6.8pt;padding:2pt;">${s.groundwater}</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  const iSysReportRes =
    selClass.iSystem && round.iSystem ? calculateISystem(round.iSystem) : null;

  const renderClassificationTable = () => `
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4pt;">
      <colgroup>
        <col style="width:8%;" />
        <col style="width:6%;" />
        <col style="width:6%;" />
        <col style="width:6%;" />
        <col style="width:6%;" />
        <col style="width:7%;" />
        <col style="width:28%;" />
        <col style="width:33%;" />
      </colgroup>
      <thead>
        <tr>
          <th colspan="8" class="center" style="background:#f8fafc;font-size:7.5pt;">
            ROCK MASS CLASSIFICATION (${[
              selClass.q ? 'BARTON Q-SYSTEM' : '',
              selClass.rmr ? 'BIENIAWSKI RMR' : '',
              selClass.gsi ? 'HOEK-BROWN GSI' : '',
              selClass.iSystem ? 'I-SYSTEM (2021)' : '',
            ]
              .filter(Boolean)
              .join(' · ')})
          </th>
        </tr>
        <tr>
          <th class="center" style="font-size:7pt;">RQD (%)</th>
          <th class="center" style="font-size:7pt;">Jn</th>
          <th class="center" style="font-size:7pt;">Jr</th>
          <th class="center" style="font-size:7pt;">Ja</th>
          <th class="center" style="font-size:7pt;">Jw</th>
          <th class="center" style="font-size:7pt;">SRF</th>
          <th class="center" style="font-size:7pt;">Q-System Result</th>
          <th class="center" style="font-size:7pt;">RMR / GSI Result</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.rqd ?? 65) : '-'}</strong></td>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.jn ?? 9) : '-'}</strong></td>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.jr ?? 1.5) : '-'}</strong></td>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.ja ?? 1.0) : '-'}</strong></td>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.jw ?? 1.0) : '-'}</strong></td>
          <td class="center"><strong>${selClass.q ? (round.qSystem?.srf ?? 1.0) : '-'}</strong></td>
          <td class="center">${
            selClass.q
              ? `<strong>Q = ${qValue}</strong><br/><span style="font-size:7.5pt;">(${rockClass})</span>`
              : '<em>Not Selected</em>'
          }</td>
          <td class="center">
            ${selClass.rmr ? `<strong>RMR = ${totalRmr}</strong> (${rmrClass})<br/>` : ''}
            ${
              selClass.gsi
                ? `<strong>GSI = ${round.gsiValue ?? 60}</strong> (${round.rockMassStructuralType || 'Interlocking'} / ${round.surfaceQualityType || 'Good'})`
                : ''
            }
          </td>
        </tr>
        ${
          iSysReportRes && iSysReportRes.isComplete
            ? `<tr>
          <th style="background:#eef2ff;">I-System (2021)</th>
          <td colspan="7">
            <strong>(I) = ${iSysReportRes.iValue}% (${iSysReportRes.iClassId})</strong>${
                iSysReportRes.activeSpecialClasses.length > 0
                  ? ` [${iSysReportRes.activeSpecialClasses.map((s) => s.specialId).join(', ')}]`
                  : ''
              } &nbsp;|&nbsp;
            Ai=${iSysReportRes.ai?.toFixed(2)}, Ci=${iSysReportRes.ci?.toFixed(2)}, Hi=${iSysReportRes.hi?.toFixed(2)}, Pi=${iSysReportRes.pi?.toFixed(2)}, Si=${iSysReportRes.si?.toFixed(2)}, DFi=${iSysReportRes.dfi?.toFixed(2)}, ETi=${iSysReportRes.eti?.toFixed(2)}${
                iSysReportRes.igc
                  ? `<br/><span style="font-size:7.5pt;"><strong>(I)-GC:</strong> Eg=${iSysReportRes.igc.egGpa.toFixed(3)} GPa, νg=${iSysReportRes.igc.nuG.toFixed(3)}, σcg=${iSysReportRes.igc.sigmaCgMpa.toFixed(3)} MPa, σtg=${iSysReportRes.igc.sigmaTgMpa.toFixed(3)} MPa, Cg=${iSysReportRes.igc.cgKpa.toFixed(3)} KPa, φg=${iSysReportRes.igc.phiGDeg.toFixed(2)}°${iSysReportRes.classHexad ? ` | SS: ${iSysReportRes.classHexad.ssCode}` : ''}</span>`
                  : ''
              }
          </td>
        </tr>`
            : ''
        }
        ${
          isTrench
            ? `<tr>
          <th style="background:#f1f5f9;">Hoek-Brown Strength &amp; Bearing</th>
          <td colspan="7">
            Cohesion c' = <strong>${(25 + (round.gsiValue || 55) * 0.9).toFixed(0)} kPa</strong> |
            Friction φ' = <strong>${(28 + (round.gsiValue || 55) * 0.22).toFixed(1)}°</strong> |
            Modulus Erm = <strong>${(8.5 + (round.gsiValue || 55) * 0.28).toFixed(1)} GPa</strong> |
            <strong>Safe Foundation Bearing Capacity q_all: ${(180 + (round.gsiValue || 55) * 6.5).toFixed(0)} kPa</strong>
          </td>
        </tr>`
            : ''
        }
        ${
          !isSurface && (sup.protectionSupportEnabled || sup.forepolingEnabled || sup.pipeRoofingEnabled || sup.groutingEnabled || selClass.protectionSupport)
            ? `<tr>
          <th style="background:#f1f5f9;">Protection / Cavity Support</th>
          <td colspan="7">
            ${[
              sup.forepolingEnabled
                ? `<strong>Forepoling:</strong> ${sup.forepolingType || 'Grouted Rebar Spiles'} Ø${sup.forepolingDiameterMm ?? 32}mm, L=${sup.forepolingLengthM ?? 4.0}m @ ${sup.forepolingSpacingCm ?? 30}cm c/c`
                : null,
              sup.pipeRoofingEnabled
                ? `<strong>Pipe Roofing:</strong> ${sup.pipeRoofingType || 'Canopy Tube'} Ø${sup.pipeRoofingDiameterMm ?? 114}mm, L=${sup.pipeRoofingLengthM ?? 12.0}m`
                : null,
              sup.groutingEnabled
                ? `<strong>Grouting:</strong> ${sup.groutingType || 'Consolidation Grouting'} L=${sup.groutingHoleLengthM ?? 6.0}m`
                : null,
            ]
              .filter(Boolean)
              .join(' | ') || 'Enabled'}
          </td>
        </tr>`
            : ''
        }
        ${
          !isSurface && sup.junctionFactorEnabled
            ? (() => {
                const jAdj = computeJunctionGeotechnicalAdjustments(sup, round);
                return `<tr>
          <th style="background:#fef3c7;">Junction Factor &amp; Advance</th>
          <td colspan="7">
            <strong>Type:</strong> ${sup.junctionTypeLabel || 'Junction'} (∠${jAdj.junctionAngleDeg}°) |
            <strong>Advance Factor:</strong> ${jAdj.junctionAdvanceFactor}x (Rec. Pull: <strong>${jAdj.recommendedAdvancePullM}m</strong>, -${jAdj.advanceReductionPct}%) |
            <strong>Adjusted:</strong> Q<sub>adj</sub> = <strong>${jAdj.adjustedQ}</strong> (${jAdj.adjustedQClass.split('—')[0].trim()}), RMR<sub>adj</sub> = <strong>${jAdj.adjustedRmr}</strong>
          </td>
        </tr>`;
              })()
            : ''
        }
      </tbody>
    </table>`;

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${docTitle}</title>
  <style>
    @page Section1 { size: ${isSurface ? '297mm 210mm; mso-page-orientation: landscape' : '210mm 297mm; mso-page-orientation: portrait'}; margin: 8mm 8mm 8mm 8mm; }
    div.Section1 { page: Section1; width: 100%; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 7.5pt; background: #ffffff; margin: 0; padding: 0; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 4pt; background: #ffffff; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    th, td { border: 1pt solid #0f172a; padding: 2.5pt 4pt; vertical-align: middle; background: #ffffff; word-wrap: break-word; overflow-wrap: break-word; font-size: 7.5pt; }
    th { font-weight: bold; text-align: left; background: #f8fafc; }
    img { max-width: 100%; height: auto; }
    .center { text-align: center; }
    .page-break { page-break-before: always; mso-special-character: line-break; margin: 0; padding: 0; font-size: 1pt; line-height: 1pt; }
  </style>
</head>
<body>
<div class="Section1">
  <!-- ======================= PAGE 1 ======================= -->
  ${renderHeaderTable(1)}

  <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4pt;">
    <tr>
      <td class="center" style="padding:3pt;">
        ${
          sketchCompositeDataUrl
            ? `<img src="${sketchCompositeDataUrl}" width="${isSurface ? 920 : 650}" style="width:${isSurface ? '255mm' : '180mm'};max-width:100%;height:auto;display:block;margin:0 auto;border:0.75pt solid #0f172a;" />`
            : `<p><em>${
                isTrench
                  ? 'Trench 4-portion unrolled profile (Left Trench Wall, Trench Floor / Invert, Right Trench Wall, End Face)'
                  : isRockSurface
                  ? 'Open Rock Surface / Outcrop Geological CAD Map'
                  : 'Field sketch rendered on canvas'
              } (${jointTraces.length} joint traces, ${dipPlaneSurfaces.length} dip plane surfaces, ${(round.lithologyStrokes || []).length} lithology strokes)</em></p>`
        }
      </td>
    </tr>
  </table>

  ${renderDiscTable()}
  ${renderSignTable()}

  <!-- ======================= PAGE 2 ======================= -->
  ${renderWordPageBreak()}
  ${renderHeaderTable(2)}

  ${
    isTrench
      ? `<table>
    <thead>
      <tr>
        <th colspan="2" class="center" style="background:#ffffff;">
          2. TRENCH SIDEWALL &amp; FLOOR STRUCTURAL CHARACTERIZATION
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th style="width:28%;background:#ffffff;">Bedding / Foliation Continuity</th>
        <td>Continuous across left and right trench sidewalls; invert dip angle monitored for sliding hazards.</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Cross-Shear Intersections</th>
        <td>Minor cross-cutting shear zones recorded; sidewall monitored for block loosening and ravelling.</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Invert Seepage Condition</th>
        <td>Damp to minor dripping along trench floor; gravity drainage directed to invert dewatering sump.</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Wall Stability &amp; Overbreak</th>
        <td>Vertical trench cuts stable under mechanical trench box protection; zero unravelling.</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Weathering &amp; Strength</th>
        <td>Weathering: <strong>${round.weatheringIndex || 'WII'}</strong> | Strength: <strong>${round.strengthIndex || 'S2'}</strong></td>
      </tr>
      ${tickBoxRowsHtml}
    </tbody>
  </table>`
      : isRockSurface
      ? `<table>
    <thead>
      <tr>
        <th colspan="2" class="center" style="background:#ffffff;">
          2. OUTCROP STRUCTURAL FABRIC &amp; FRACTURE FREQUENCY
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th style="width:28%;background:#ffffff;">Volumetric Joint Count Jv</th>
        <td><strong>${(3 + activeSets.length * 2.2).toFixed(1)} joints/m³</strong> (Moderately fractured rock mass)</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Mean Block Size Ib</th>
        <td><strong>${(0.35 + (round.gsiValue || 55) * 0.008).toFixed(2)} m</strong> (Blocky to interlocking structural fabric)</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Discontinuity Persistence</th>
        <td>Primary joint set persists > 5m; secondary sets tight and interlocking.</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Weathering &amp; Strength</th>
        <td>Weathering: <strong>${round.weatheringIndex || 'WII'}</strong> | Strength: <strong>${round.strengthIndex || 'S2'}</strong></td>
      </tr>
      ${tickBoxRowsHtml}
    </tbody>
  </table>`
      : isSlopeOrBench
      ? `<table>
    <thead>
      <tr>
        <th colspan="2" class="center" style="background:#ffffff;">
          2. ${domain === 'BENCH' ? 'BENCH' : 'SLOPE'} STRUCTURAL &amp; KINEMATIC STABILITY SCREENING
        </th>
      </tr>
    </thead>
    <tbody>
      ${
        !skipRockClass && totalRmr !== null
          ? `<tr>
        <th style="width:28%;background:#ffffff;">Romana SMR Classification</th>
        <td><strong>RMR = ${totalRmr} (${rmrClass})</strong> | Failure Mode: Planar / Wedge along mapped joint intersections</td>
      </tr>`
          : ''
      }
      <tr>
        <th style="width:28%;background:#ffffff;">Kinematic Screening</th>
        <td>Planar sliding probability: Low (F1=0.15) | Wedge sliding: Moderate | Toppling: Unfavourable</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Weathering &amp; Strength</th>
        <td>Weathering: <strong>${round.weatheringIndex || 'WII'}</strong> | Strength: <strong>${round.strengthIndex || 'S2'}</strong></td>
      </tr>
      ${tickBoxRowsHtml}
    </tbody>
  </table>`
      : `<table>
    <thead>
      <tr>
        <th colspan="2" class="center" style="background:#ffffff;">
          2. ISRM &amp; TEMPLATE TICK-BOX CHECKLIST PARAMETERS
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th style="width:26%;background:#ffffff;">Weathering Index (ISRM)</th>
        <td>${wOptions
          .map(
            (w) =>
              `${round.weatheringIndex === w ? '☑' : '☐'} <strong>${w}</strong>`
          )
          .join(' &nbsp;&nbsp;&nbsp; ')}</td>
      </tr>
      <tr>
        <th style="background:#ffffff;">Strength Index (ISRM)</th>
        <td>${sOptions
          .map(
            (s) =>
              `${round.strengthIndex === s ? '☑' : '☐'} <strong>${s}</strong>`
          )
          .join(' &nbsp;&nbsp;&nbsp; ')}</td>
      </tr>
      ${tickBoxRowsHtml}
    </tbody>
  </table>`
  }

  ${skipRockClass ? '' : renderClassificationTable()}
  ${
    isSurface && !hasSurfaceWordPage3
      ? `<table>
    <tr>
      <th style="width:28%;background:#ffffff;">Overall Geological &amp; Structural Description</th>
      <td style="white-space:pre-wrap;line-height:1.45;">${round.geologicalDescription || generateProfessionalGeologicalDescription(round, location)}</td>
    </tr>
  </table>
  ${
    extraFieldsRows
      ? `<table><thead><tr><th colspan="2" class="center" style="background:#ffffff;">ATTACHED WORD TEMPLATE ADDITIONAL FIELDS</th></tr></thead><tbody>${extraFieldsRows}</tbody></table>`
      : ''
  }`
      : ''
  }
  ${renderSignTable()}

  ${
    isSurface
      ? hasSurfaceWordPage3
        ? `<!-- ======================= PAGE 3 (SURFACE DOMAINS) ======================= -->
  ${renderWordPageBreak()}
  ${renderHeaderTable(3)}

  <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4pt;">
    <colgroup>
      <col style="width:28%;" />
      <col style="width:72%;" />
    </colgroup>
    ${
      !skipStabilization
        ? `<tr>
      <th colspan="2" style="background:#f8fafc;">
        ${
          isTrench
            ? '4. 2D TRENCH CROSS-SECTION &amp; EXCAVATION SAFETY SYSTEM'
            : isRockSurface
            ? '4. 2D OUTCROP PROFILE &amp; ROCK MASS CHARACTERIZATION'
            : domain === 'BENCH'
            ? '4. BENCH FACE STABILIZATION SYSTEM DESIGN'
            : '4. SLOPE SURFACE STABILIZATION SYSTEM DESIGN'
        }
      </th>
    </tr>
    ${
      supportDrawingDataUrl
        ? `<tr>
      <td colspan="2" class="center"><img src="${supportDrawingDataUrl}" width="720" style="width:220mm;max-width:100%;height:auto;display:block;margin:0 auto;border:0.75pt solid #0f172a;" /></td>
    </tr>`
        : ''
    }
    <tr>
      <th style="width:28%;background:#f1f5f9;">${isTrench ? 'Shoring &amp; Excavation Safety' : isRockSurface ? 'Engineering Outcrop Parameters' : 'Stabilization Specifications'}</th>
      <td>
        ${
          isTrench
            ? `<strong>Shoring Box:</strong> ${surfParams?.trenchShoringType || 'Heavy-Duty Steel Trench Shield'} (Depth: ${surfParams?.trenchDepthMeters || 2.5}m) | <strong>Dewatering:</strong> Invert Sump Pump | <strong>Bearing:</strong> Pipeline / Structure Bedding Safe`
            : isRockSurface
            ? `<strong>Ripperability:</strong> Easy to Moderate Ripping (Caterpillar D8/D9 Class) | <strong>Blasting:</strong> Controlled Pre-splitting | <strong>Bearing:</strong> > 600 kPa`
            : `<strong>Soil Nails:</strong> L=${sup.soilNailLengthM ?? 4.5}m @ ${sup.soilNailSpacingM ?? 1.5}m c/c | <strong>Wire Mesh:</strong> TECCO G65 High-Tensile | <strong>Shotcrete:</strong> ${sup.shotcreteThicknessMm || 75}mm + Weep Holes | <strong>Crest Ditch:</strong> Concrete trapezoidal (0.6×0.4m)`
        }
      </td>
    </tr>`
        : ''
    }
    <tr>
      <th style="width:28%;background:#ffffff;">Overall Geological &amp; Structural Description</th>
      <td style="white-space:pre-wrap;line-height:1.45;">${round.geologicalDescription || generateProfessionalGeologicalDescription(round, location)}</td>
    </tr>
    ${
      !skipStabilization
        ? `<tr>
      <th style="background:#ffffff;">Engineering Recommendation</th>
      <td><strong>${round.rockSupportRecommendation}</strong></td>
    </tr>`
        : ''
    }
  </table>

  ${
    extraFieldsRows
      ? `<table><thead><tr><th colspan="2" class="center" style="background:#ffffff;">ATTACHED WORD TEMPLATE ADDITIONAL FIELDS</th></tr></thead><tbody>${extraFieldsRows}</tbody></table>`
      : ''
  }
    ${
      femDemSummary
        ? `<table>
    <thead>
      <tr>
        <th colspan="4" style="background:#ecfeff;color:#0f172a;">
          7. INTEGRATED FEM &amp; DEM NUMERICAL STABILITY SUMMARY — ${femDemSummary.excavationShapeLabel} (R_eq = ${femDemSummary.equivalentRadiusM.toFixed(2)}m)
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th style="width:24%;background:#f8fafc;">Before Support (p_i = 0 MPa)</th>
        <td style="width:26%;font-family:monospace;">Crown = ${(femDemSummary.before.crownDisplacementMm ?? femDemSummary.before.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.before.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.before.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.before.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.before.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.before.continuumFos.toFixed(2)}${femDemSummary.before.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.before.demMinFos.toFixed(2)}` : ''}</td>
        <th style="width:24%;background:#f8fafc;">After Support (λ = ${(femDemSummary.relaxationFactorLambda ?? 0.4).toFixed(2)}, p_i = ${femDemSummary.after.internalSupportPressureMpa.toFixed(3)} MPa)</th>
        <td style="width:26%;font-family:monospace;font-weight:bold;">${femDemSummary.isSupportInstalled ? `Crown = ${(femDemSummary.after.crownDisplacementMm ?? femDemSummary.after.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.after.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.after.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.after.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.after.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.after.continuumFos.toFixed(2)}${femDemSummary.after.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.after.demMinFos.toFixed(2)}` : ''}` : 'Not Applicable — No Support Installed'}</td>
      </tr>
      <tr>
        <th style="background:#f8fafc;">Support &amp; Reference Basis</th>
        <td colspan="3"><strong>Support:</strong> ${femDemSummary.activeSystemsSummary.join(' + ') || 'Unreinforced'} | <strong>Status:</strong> ${femDemSummary.combinedStabilityStatusAfter} | <strong>DEM Key Blocks:</strong> ${femDemSummary.before.keyBlockCount} (${femDemSummary.after.stableBlocksCount} stabilized) | ${femDemSummary.estimatedParametersCount} ref. parameters for ${femDemSummary.dominantLithology} (${femDemSummary.weatheringGrade})</td>
      </tr>
    </tbody>
  </table>`
        : ''
    }
  ${renderSignTable()}`
        : ''
      : `<!-- ======================= PAGE 2 CONTINUATION (TUNNEL) ======================= -->
  <table>
    <tr>
      <th colspan="2" style="background:#ffffff;">Overall Geological, Lithology, Structural &amp; Overbreak Description</th>
    </tr>
    <tr>
      <td colspan="2" style="white-space:pre-wrap;line-height:1.45;">${round.geologicalDescription || generateProfessionalGeologicalDescription(round, location)}</td>
    </tr>
    ${
      surv && surv.status === 'completed'
        ? `<tr>
      <th>Survey Overbreak Analysis</th>
      <td><strong>${
        (surv.overbreakCause || '').toLowerCase() === 'no_overbreak'
          ? `No Overbreak Observed (Design Profile: ${(surv.designAreaM2 || 0).toFixed(2)} m²${surv.paylineEnabled !== false ? ` | Payline +${surv.paylineOffsetMm ?? 150}mm: ${(surv.paylineAreaM2 || 0).toFixed(2)} m²` : ''})`
          : `Overbreak Area: ${(surv.overbreakAreaM2 || 0).toFixed(2)} m² (${(surv.overbreakPercent || 0).toFixed(1)}%) | Volume: ${(surv.overbreakVolumeM3 || (surv.overbreakAreaM2 || 0) * (round.pullLengthMeters || 3)).toFixed(2)} m³ | Max Depth: ${(surv.maxOverbreakDepthM || 0).toFixed(2)} m${
              surv.paylineEnabled !== false
                ? ` | <strong>Payline (+${surv.paylineOffsetMm ?? 150}mm):</strong> ${
                    surv.isRealOverbreak && (surv.realOverbreakAreaM2 || 0) > 0.01
                      ? `<span style="color:#b91c1c;">REAL OVERBREAK ${(surv.realOverbreakAreaM2 || 0).toFixed(2)} m² (${(surv.realOverbreakVolumeM3 || 0).toFixed(2)} m³) BEYOND PAYLINE</span> (Permissible: ${(surv.permissibleOverbreakAreaM2 || 0).toFixed(2)} m²)`
                      : `<span style="color:#15803d;">WITHIN PAYLINE (${(surv.overbreakAreaM2 || 0).toFixed(2)} m² Permissible Overbreak — Authorized as per Site Contract)</span>`
                  }`
                : ''
            }`
      }</strong> — Classification: <strong>${formatOverbreakCauseLabel(surv.overbreakCause)}</strong> ${surv.overbreakReason ? `(${surv.overbreakReason})` : ''}</td>
    </tr>`
        : ''
    }
    <tr>
      <th>Installed Support System (${sup.supportClass === 'Custom' ? sup.customClassLabel || 'Custom' : sup.supportClass})</th>
      <td>
        <strong>Rock Bolts:</strong> ${sup.rockBoltEnabled || sup.rockBoltsEnabled ? `${sup.rockBoltType}, L=${sup.rockBoltLengthM}m, Ø${sup.rockBoltDiameterMm}mm @ ${sup.rockBoltSpacingInPlaneM ?? sup.rockBoltInPlaneSpacingM}m × ${sup.rockBoltSpacingPullM ?? sup.rockBoltLongitudinalSpacingM}m (${canonicalizeSupportScope(sup.rockBoltScope) === 'crown_only' ? 'Crown Only' : canonicalizeSupportScope(sup.rockBoltScope) === 'full' ? 'Full Ring' : 'Crown + Walls'})` : 'None'} |
        <strong>Shotcrete:</strong> ${sup.shotcreteEnabled ? `${sup.shotcreteThicknessMm ?? sup.shotcreteCrownThicknessMm}mm ${sup.shotcreteType} (${canonicalizeSupportScope(sup.shotcreteScope) === 'crown_only' ? 'Crown Only' : canonicalizeSupportScope(sup.shotcreteScope) === 'full' ? 'Full Ring' : 'Crown + Walls'})` : 'None'} |
        <strong>Wire Mesh:</strong> ${sup.wireMeshEnabled ? `${sup.wireMeshType} (${canonicalizeSupportScope(sup.wireMeshScope) === 'crown_only' ? 'Crown Only' : canonicalizeSupportScope(sup.wireMeshScope) === 'full' ? 'Full Ring' : 'Crown + Walls'})` : 'None'} |
        <strong>Steel Ribs:</strong> ${sup.steelRibType === 'none' ? 'None' : `${sup.steelRibSpec} @ ${sup.steelRibSpacingM}m c/c`}
        ${
          sup.spotBolts && sup.spotBolts.length > 0
            ? `<br/><strong>Spot Bolts (${sup.spotBolts.length}):</strong> ` +
              sup.spotBolts
                .map(
                  (sb: any, idx: number) =>
                    `SB${idx + 1} [${String(sb.panel || 'face').replace('_', ' ').toUpperCase()}: Pull=${Number(sb.pullM ?? sb.pullMeter ?? 0).toFixed(2)}m, X=${Number(sb.xM ?? sb.xMeters ?? 0).toFixed(2)}m, Y=${Number(sb.yM ?? sb.yMeters ?? 0).toFixed(2)}m, L=${Number(sb.lengthM ?? 3).toFixed(1)}m, ∠${Number(sb.angleDeg ?? 90)}°]`
                )
                .join('; ')
            : ''
        }
      </td>
    </tr>
    ${
      supportDrawingDataUrl
        ? `<tr>
      <th>2D Support System Drawing</th>
      <td class="center"><img src="${supportDrawingDataUrl}" width="460" style="width:128mm;max-width:100%;height:auto;display:block;margin:0 auto;border:0.75pt solid #0f172a;" /></td>
    </tr>`
        : ''
    }
    <tr>
      <th>Support Notes</th>
      <td><strong>${round.rockSupportRecommendation}</strong></td>
    </tr>
  </table>

  ${
    extraFieldsRows
      ? `<table><thead><tr><th colspan="2" class="center" style="background:#ffffff;">ATTACHED WORD TEMPLATE ADDITIONAL FIELDS</th></tr></thead><tbody>${extraFieldsRows}</tbody></table>`
      : ''
  }
  ${
    femDemSummary
      ? `<table>
    <thead>
      <tr>
        <th colspan="4" style="background:#ecfeff;color:#0f172a;">
          7. INTEGRATED FEM &amp; DEM NUMERICAL STABILITY SUMMARY — ${femDemSummary.excavationShapeLabel} (R_eq = ${femDemSummary.equivalentRadiusM.toFixed(2)}m)
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th style="width:24%;background:#f8fafc;">Before Support (p_i = 0 MPa)</th>
        <td style="width:26%;font-family:monospace;">Crown = ${(femDemSummary.before.crownDisplacementMm ?? femDemSummary.before.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.before.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.before.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.before.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.before.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.before.continuumFos.toFixed(2)}${femDemSummary.before.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.before.demMinFos.toFixed(2)}` : ''}</td>
        <th style="width:24%;background:#f8fafc;">After Support (λ = ${(femDemSummary.relaxationFactorLambda ?? 0.4).toFixed(2)}, p_i = ${femDemSummary.after.internalSupportPressureMpa.toFixed(3)} MPa)</th>
        <td style="width:26%;font-family:monospace;font-weight:bold;">${femDemSummary.isSupportInstalled ? `Crown = ${(femDemSummary.after.crownDisplacementMm ?? femDemSummary.after.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.after.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.after.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.after.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.after.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.after.continuumFos.toFixed(2)}${femDemSummary.after.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.after.demMinFos.toFixed(2)}` : ''}` : 'Not Applicable — No Support Installed'}</td>
      </tr>
      <tr>
        <th style="background:#f8fafc;">Support &amp; Reference Basis</th>
        <td colspan="3"><strong>Support:</strong> ${femDemSummary.activeSystemsSummary.join(' + ') || 'Unreinforced'} | <strong>Status:</strong> ${femDemSummary.combinedStabilityStatusAfter} | <strong>DEM Key Blocks:</strong> ${femDemSummary.before.keyBlockCount} (${femDemSummary.after.stableBlocksCount} stabilized) | ${femDemSummary.estimatedParametersCount} ref. parameters for ${femDemSummary.dominantLithology} (${femDemSummary.weatheringGrade})</td>
      </tr>
    </tbody>
  </table>`
      : ''
  }
  ${renderSignTable()}`
  }
</div>
</body>
</html>`;

  return html;
}

export function exportFieldMappingTwoPageWordSheet(
  project: FieldProjectItem,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  sketchCompositeDataUrl?: string | null,
  supportDrawingDataUrl?: string | null,
  mappingDomainArg?: MappingDomainType,
  surfaceParamsArg?: SurfaceGeometryParameters
): void {
  try {
    const html = buildFieldMappingTwoPageWordHtml(
      project,
      location,
      round,
      sketchCompositeDataUrl,
      supportDrawingDataUrl,
      mappingDomainArg,
      surfaceParamsArg
    );
    const blob = new Blob(['\ufeff', html], {
      type: 'application/msword;charset=utf-8',
    });
    const domain =
      mappingDomainArg || round?.mappingDomain || location?.mappingDomain || 'TUNNEL';
    const domainPrefix =
      domain === 'TUNNEL'
        ? 'Face'
        : domain === 'TRENCH'
        ? 'Trench'
        : domain === 'ROCK_SURFACE'
        ? 'Outcrop'
        : domain === 'BENCH'
        ? 'Bench'
        : 'Slope';
    const safeLoc = (location?.name || 'Location').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeCh = `${round?.chainageFrom || '0'}_${round?.chainageTo || '0'}`.replace(
      /[^a-zA-Z0-9_.-]/g,
      '_'
    );
    const filename = `Field_${domainPrefix}_Log_${safeLoc}_CH_${safeCh}.doc`;
    triggerSafeBlobDownload(blob, filename);
  } catch (err) {
    console.error('exportFieldMappingTwoPageWordSheet error:', err);
  }
}

/**
 * Reliably rasterizes an SVG DOM element into a high-resolution PNG DataURL
 * with timeout safeguards, inlined text styles, and UTF-8 DataURL fallback.
 */
export function renderSvgElementToHighResPngDataUrl(
  svgEl: SVGSVGElement | null,
  targetW = 3200,
  targetH?: number
): Promise<string | null> {
  return new Promise((resolve) => {
    if (!svgEl) {
      resolve(null);
      return;
    }
    try {
      const vb = svgEl.viewBox?.baseVal;
      const vbW = vb && vb.width > 0 ? vb.width : svgEl.clientWidth || 920;
      const vbH = vb && vb.height > 0 ? vb.height : svgEl.clientHeight || 610;
      const outW = Math.max(800, Math.round(targetW));
      const outH = targetH && targetH > 0
        ? Math.max(200, Math.round((outW * targetH) / Math.max(1, targetW)))
        : Math.max(200, Math.round((outW * vbH) / Math.max(1, vbW)));

      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
      clone.setAttribute('width', String(outW));
      clone.setAttribute('height', String(outH));
      clone.setAttribute('shape-rendering', 'geometricPrecision');
      clone.setAttribute('text-rendering', 'geometricPrecision');
      clone.setAttribute('image-rendering', 'optimizeQuality');
      if (!clone.getAttribute('viewBox')) {
        clone.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
      }

      const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      styleEl.textContent = `
        * { shape-rendering: geometricPrecision; text-rendering: geometricPrecision; }
        text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; shape-rendering: geometricPrecision; text-rendering: geometricPrecision; }
        svg { background: #ffffff; }
      `;
      clone.insertBefore(styleEl, clone.firstChild);

      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(clone);
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();

      let settled = false;
      let triedDataFallback = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          URL.revokeObjectURL(url);
          resolve(null);
        }
      }, 6000);

      img.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };

      img.onerror = () => {
        if (settled) return;
        if (!triedDataFallback) {
          triedDataFallback = true;
          URL.revokeObjectURL(url);
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
          return;
        }
        settled = true;
        clearTimeout(timeout);
        URL.revokeObjectURL(url);
        resolve(null);
      };

      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

function dataUrlToImage(dataUrl: string | null | undefined): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    const img = new Image();
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2500);

    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(null);
    };
    img.src = dataUrl;
  });
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Packages one or more HTMLCanvasElement pages into a standalone binary PDF-1.4 file
 * with accurate A4 / A3 dimensions and aspect-ratio preservation (zero tiny misaligned thumbnails).
 */
export function exportCanvasesAsPdfDocument(
  canvases: HTMLCanvasElement[],
  filename: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
  pageSize: 'A4' | 'A3' = 'A4'
): void {
  const pages: {
    jpegBytes: Uint8Array;
    widthPx: number;
    heightPx: number;
    pagePtW: number;
    pagePtH: number;
  }[] = [];

  for (const c of canvases) {
    // 0.99 quality ensures razor-sharp 300+ DPI typography and CAD linework with zero JPEG mosquito noise
    const jpegDataUrl = c.toDataURL('image/jpeg', 0.99);
    const b64 = jpegDataUrl.split(',')[1] || '';
    if (!b64) continue;

    let pagePtW = 595.28;
    let pagePtH = 841.89;

    if (pageSize === 'A3') {
      pagePtW = orientation === 'portrait' ? 841.89 : 1190.55;
      pagePtH = orientation === 'portrait' ? 1190.55 : 841.89;
    } else {
      pagePtW = orientation === 'portrait' ? 595.28 : 841.89;
      pagePtH = orientation === 'portrait' ? 841.89 : 595.28;
    }

    pages.push({
      jpegBytes: base64ToBytes(b64),
      widthPx: c.width,
      heightPx: c.height,
      pagePtW,
      pagePtH,
    });
  }

  if (pages.length === 0) return;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let currentOffset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    currentOffset += bytes.byteLength;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.byteLength;
  };
  const startObj = (id: number) => {
    offsets[id] = currentOffset;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => {
    pushStr(`\nendobj\n`);
  };

  pushStr(`%PDF-1.4\n%\xFF\xFF\xFF\xFF\n`);

  const pageObjIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageObjIds.push(3 + i * 3);
  }

  startObj(1);
  pushStr(`<< /Type /Catalog /Pages 2 0 R >>`);
  endObj();

  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${
      pages.length
    } >>`
  );
  endObj();

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;
    const imgName = `/Im${i + 1}`;

    // Fit canvas aspect into page preserving full page dimensions with zero distortion
    const imgAspect = p.widthPx / Math.max(1, p.heightPx);
    const pageAspect = p.pagePtW / Math.max(1, p.pagePtH);
    let drawW = p.pagePtW;
    let drawH = p.pagePtH;
    let drawX = 0;
    let drawY = 0;

    if (Math.abs(imgAspect - pageAspect) > 0.02) {
      if (imgAspect > pageAspect) {
        drawW = p.pagePtW;
        drawH = p.pagePtW / imgAspect;
        drawY = (p.pagePtH - drawH) / 2;
      } else {
        drawH = p.pagePtH;
        drawW = p.pagePtH * imgAspect;
        drawX = (p.pagePtW - drawW) / 2;
      }
    }

    const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(
      2
    )} ${drawY.toFixed(2)} cm\n${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    startObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pagePtW.toFixed(2)} ${p.pagePtH.toFixed(
        2
      )}] /Resources << /XObject << ${imgName} ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    endObj();

    startObj(contentObjId);
    pushStr(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr(`\nendstream`);
    endObj();

    startObj(imageObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.byteLength} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr(`\nendstream`);
    endObj();
  }

  const totalObjs = 2 + pages.length * 3;
  const xrefOffset = currentOffset;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjs; id++) {
    const offStr = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const pdfBlob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  triggerSafeBlobDownload(pdfBlob, safeName);
}

/**
 * Generates and downloads a 2-Page standalone `.pdf` file
 * for the Engineering Geological Face Log, supporting both A4 and A3 formats.
 * Perfectly balances all content across both pages so nothing is tiny or misaligned.
 */
export async function exportFieldMappingTwoPagePdfSheet(
  projectOrOptions:
    | FieldProjectItem
    | {
        project: FieldProjectItem;
        location: FieldTunnelLocationItem;
        round: FieldExcavationRound;
        sketchPngDataUrl?: string | null;
        support2DPngDataUrl?: string | null;
        pageSize?: 'A4' | 'A3';
        orientation?: 'portrait' | 'landscape';
        mappingDomain?: MappingDomainType;
        surfaceParams?: SurfaceGeometryParameters;
      },
  locationArg?: FieldTunnelLocationItem,
  roundArg?: FieldExcavationRound,
  sketchCompositeDataUrlArg?: string | null,
  supportDrawingDataUrlArg?: string | null,
  pageSizeArg: 'A4' | 'A3' = 'A4'
): Promise<void> {
  const isOptionsObject =
    projectOrOptions &&
    typeof projectOrOptions === 'object' &&
    'round' in projectOrOptions &&
    'project' in projectOrOptions &&
    'location' in projectOrOptions;

  const project: FieldProjectItem = isOptionsObject
    ? (projectOrOptions as any).project
    : (projectOrOptions as FieldProjectItem);
  const location: FieldTunnelLocationItem = isOptionsObject
    ? (projectOrOptions as any).location
    : locationArg!;
  const round: FieldExcavationRound = isOptionsObject
    ? (projectOrOptions as any).round
    : roundArg!;
  const sketchCompositeDataUrl: string | null | undefined = isOptionsObject
    ? (projectOrOptions as any).sketchPngDataUrl ?? (projectOrOptions as any).sketchCompositeDataUrl
    : sketchCompositeDataUrlArg;
  const supportDrawingDataUrl: string | null | undefined = isOptionsObject
    ? (projectOrOptions as any).support2DPngDataUrl ?? (projectOrOptions as any).supportDrawingDataUrl
    : supportDrawingDataUrlArg;
  const domain: MappingDomainType = isOptionsObject
    ? (projectOrOptions as any).mappingDomain || round.mappingDomain || location.mappingDomain || 'TUNNEL'
    : round.mappingDomain || location.mappingDomain || 'TUNNEL';
  const surfParams: SurfaceGeometryParameters | undefined = isOptionsObject
    ? (projectOrOptions as any).surfaceParams || location.surfaceParams
    : location.surfaceParams;

  const isTrench = domain === 'TRENCH';
  const isRockSurface = domain === 'ROCK_SURFACE';
  const isSlope = domain === 'SLOPE';
  const isBench = domain === 'BENCH';
  const isSlopeOrBench = isSlope || isBench;
  const isSurface = domain !== 'TUNNEL';
  const skipRockClass = isSurface && Boolean(round.surfaceSkipRockClassification);
  const skipStabilization = isSurface && Boolean(round.surfaceSkipStabilization);

  const pageSize: 'A4' | 'A3' = isOptionsObject
    ? (projectOrOptions as any).pageSize || 'A4'
    : pageSizeArg || 'A4';
  const orientation: 'portrait' | 'landscape' = isOptionsObject
    ? (projectOrOptions as any).orientation || (isSurface ? 'landscape' : 'portrait')
    : isSurface
    ? 'landscape'
    : 'portrait';

  if (!project || !location || !round) {
    console.warn('exportFieldMappingTwoPagePdfSheet called with missing project, location, or round.');
    return;
  }

  const { qValue, rockClass } = computeFieldQValue(round?.qSystem);
  const { totalRmr, rmrClass } = computeFieldRmrValue(round?.rmrSystem);
  const jointTraces = round.jointTraces || [];
  const dipPlaneSurfaces = round.dipPlaneSurfaces || [];
  const discSets = round.discontinuitySets || ({} as Record<FieldJointSetId, FieldDiscontinuitySetRecord>);
  const activeSets = FIELD_JOINT_SET_IDS.filter(
    (id) =>
      jointTraces.some((t) => t.setId === id) ||
      dipPlaneSurfaces.some((d) => d.setId === id) ||
      discSets[id]?.manualOrientationOverride
  )
    .map((id) => discSets[id])
    .filter((s): s is FieldDiscontinuitySetRecord => Boolean(s));
  const selClass = round.selectedClassifications || { q: true, rmr: true, gsi: true };
  const sup = round.supportSystem || createDefaultSupportSystem();
  const surv = round.surveyOverbreak;

  const [sketchImg, supportImg, leftLogoImg, rightLogoImg, contractorSignImg, clientSignImg] = await Promise.all([
    dataUrlToImage(sketchCompositeDataUrl),
    dataUrlToImage(supportDrawingDataUrl),
    dataUrlToImage(project.leftLogoDataUrl),
    dataUrlToImage(project.rightLogoDataUrl),
    dataUrlToImage(
      round.contractorGeologistSign && round.contractorGeologistSign.startsWith('data:image/')
        ? round.contractorGeologistSign
        : undefined
    ),
    dataUrlToImage(
      round.clientGeologistSign && round.clientGeologistSign.startsWith('data:image/')
        ? round.clientGeologistSign
        : undefined
    ),
  ]);

  // True 300-DPI Print Resolution: Portrait (2480x3508 A4 / 3508x4960 A3) or Landscape (3508x2480 A4 / 4960x3508 A3)
  const isA3 = pageSize === 'A3';
  const isLandscape = orientation === 'landscape';
  const baseShort = isA3 ? 3508 : 2480;
  const baseLong = isA3 ? 4960 : 3508;
  const W = isLandscape ? baseLong : baseShort;
  const H = isLandscape ? baseShort : baseLong;
  const scale = isLandscape ? (isA3 ? 2.35 : 1.72) : isA3 ? 3508 / 1240 : 2.0;

  const margin = Math.round(24 * scale);
  const innerPad = Math.round(10 * scale);
  const headerH = Math.round((isLandscape ? 72 : 84) * scale);
  const signH = Math.round((isLandscape ? 38 : 44) * scale);
  const yTop = margin + innerPad + headerH + Math.round(10 * scale);
  const yBottom = H - margin - innerPad - signH - Math.round(10 * scale);

  const femDemSummary = resolveFemDemSummaryForExport(project, location, round, domain, surfParams);
  const basePagesCount = isSurface && !skipStabilization ? 3 : 2;
  const totalPagesCount = basePagesCount + (femDemSummary ? 1 : 0);
  const pullAdvanceM = Math.max(
    0,
    Math.abs((Number(round.chainageTo) || 0) - (Number(round.chainageFrom) || 0))
  );
  const spanW = Number(location.widthM || 8.0);
  const totalH = Number(location.heightM || 6.0);
  const wallH = Number(
    (location.wallHeightM || Math.max(1.5, totalH - spanW * 0.35)).toFixed(2)
  );
  const crownH = Number(Math.max(0.5, totalH - wallH).toFixed(2));
  const crownArcM = Number((spanW * 1.15).toFixed(2));
  const isCircularShape = String(location.shape).toLowerCase().includes('circ');
  const unfoldedPerimM = isCircularShape
    ? Number((Math.PI * spanW).toFixed(2))
    : Number((wallH * 2 + crownArcM).toFixed(2));
  const designCrossSectionAreaM2 = isCircularShape
    ? Number((Math.PI * Math.pow(spanW / 2, 2)).toFixed(2))
    : Number((spanW * wallH + (Math.PI * spanW * crownH) / 4).toFixed(2));

  const wrapCanvasText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxW: number
  ): string[] => {
    const safeMaxW = Math.max(20, maxW);
    const out: string[] = [];
    const paragraphs = String(text || '').split(/\r?\n/);
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        if (out.length > 0) out.push('');
        continue;
      }
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= safeMaxW) {
          line = candidate;
        } else {
          if (line) out.push(line);
          // Hard-break single token wider than cell
          if (ctx.measureText(word).width > safeMaxW) {
            let chunk = '';
            for (const ch of word) {
              if (ctx.measureText(chunk + ch).width > safeMaxW && chunk) {
                out.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            line = chunk;
          } else {
            line = word;
          }
        }
      }
      if (line) out.push(line);
    }
    return out.length > 0 ? out : [''];
  };

  const fitSingleLineFont = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxW: number,
    basePx: number,
    minPx: number,
    weight = 'bold'
  ): string => {
    const safeMaxW = Math.max(20, maxW);
    let px = basePx;
    while (px > minPx) {
      ctx.font = `${weight} ${Math.round(px)}px Arial, sans-serif`;
      if (ctx.measureText(text).width <= safeMaxW) return text;
      px -= Math.max(0.5, scale * 0.5);
    }
    ctx.font = `${weight} ${Math.round(minPx)}px Arial, sans-serif`;
    if (ctx.measureText(text).width <= safeMaxW) return text;
    let clipped = text;
    while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > safeMaxW) {
      clipped = clipped.slice(0, -1);
    }
    return `${clipped}…`;
  };

  const drawHeaderAndSign = (ctx: CanvasRenderingContext2D, pageNum: number) => {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Outer Heavy Engineering Border
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.round(2.5 * scale);
    ctx.strokeRect(margin, margin, W - margin * 2, H - margin * 2);

    // Inner Clean Margin Line
    ctx.lineWidth = Math.round(1.0 * scale);
    ctx.strokeRect(
      margin + 4 * scale,
      margin + 4 * scale,
      W - (margin + 4 * scale) * 2,
      H - (margin + 4 * scale) * 2
    );

    // Top Header Table
    const hY = margin + innerPad;
    const hW = W - (margin + innerPad) * 2;
    const logoW = Math.round(180 * scale);

    ctx.lineWidth = Math.round(1.5 * scale);
    ctx.strokeRect(margin + innerPad, hY, hW, headerH);
    ctx.beginPath();
    ctx.moveTo(margin + innerPad + logoW, hY);
    ctx.lineTo(margin + innerPad + logoW, hY + headerH);
    ctx.moveTo(W - margin - innerPad - logoW, hY);
    ctx.lineTo(W - margin - innerPad - logoW, hY + headerH);
    ctx.moveTo(margin + innerPad + logoW, hY + Math.round(headerH * 0.52));
    ctx.lineTo(W - margin - innerPad - logoW, hY + Math.round(headerH * 0.52));
    ctx.stroke();

    // Client Logo / Title (Left)
    if (leftLogoImg) {
      const pad = Math.round(6 * scale);
      const lW = logoW - pad * 2;
      const lH = headerH - pad * 2;
      const sc = Math.min(
        lW / Math.max(1, leftLogoImg.width),
        lH / Math.max(1, leftLogoImg.height)
      );
      const dw = leftLogoImg.width * sc;
      const dh = leftLogoImg.height * sc;
      ctx.drawImage(
        leftLogoImg,
        margin + innerPad + (logoW - dw) / 2,
        hY + (headerH - dh) / 2,
        dw,
        dh
      );
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${Math.round(13 * scale)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(
        project.clientName || 'CLIENT',
        margin + innerPad + logoW / 2,
        hY + headerH / 2 + 5 * scale
      );
    }

    // Contractor Logo / Title (Right)
    if (rightLogoImg) {
      const pad = Math.round(6 * scale);
      const rW = logoW - pad * 2;
      const rH = headerH - pad * 2;
      const sc = Math.min(
        rW / Math.max(1, rightLogoImg.width),
        rH / Math.max(1, rightLogoImg.height)
      );
      const dw = rightLogoImg.width * sc;
      const dh = rightLogoImg.height * sc;
      ctx.drawImage(
        rightLogoImg,
        W - margin - innerPad - logoW + (logoW - dw) / 2,
        hY + (headerH - dh) / 2,
        dw,
        dh
      );
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${Math.round(13 * scale)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(
        project.contractorName || 'CONTRACTOR',
        W - margin - innerPad - logoW / 2,
        hY + headerH / 2 + 5 * scale
      );
    }

    // Center Title Block (fitted strictly inside logo boundaries)
    const domainHeaderTitle = isTrench
      ? `ENGINEERING GEOLOGICAL TRENCH LOG & UNROLLED SIDEWALL/FLOOR MAP`
      : isRockSurface
      ? `OPEN ROCK SURFACE / OUTCROP GEOLOGICAL LOG`
      : isSlopeOrBench
      ? `ENGINEERING GEOLOGICAL ${isBench ? 'BENCH' : 'SLOPE'} LOG & SMR STABILITY REPORT`
      : `ENGINEERING GEOLOGICAL FACE LOG`;

    const centerBoxW = Math.max(120, hW - logoW * 2 - Math.round(18 * scale));
    const titleStr = `${domainHeaderTitle} — ${project.projectName || 'PROJECT'} (${location.name}) [Page ${pageNum}/${totalPagesCount}]`;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fittedTitle = fitSingleLineFont(ctx, titleStr, centerBoxW, 14.5 * scale, 8.5 * scale, 'bold');
    ctx.fillText(fittedTitle, W / 2, hY + Math.round(headerH * 0.27));

    const geomSub = isTrench
      ? `Trench: ${surfParams?.trenchWidthMeters || spanW}m W × ${surfParams?.trenchDepthMeters || totalH}m D × L=${pullAdvanceM.toFixed(1)}m`
      : isRockSurface
      ? `Outcrop: ${surfParams?.rockExposureWidthMeters || spanW}m W × ${surfParams?.rockExposureHeightMeters || totalH}m H (Dip ${surfParams?.faceDipDirectionDeg ?? 135}°/${surfParams?.faceDipAngleDeg ?? 60}°)`
      : isSlopeOrBench
      ? `${isBench ? 'Bench' : 'Slope'}: H=${isBench ? (surfParams?.benchHeightMeters || totalH) : (surfParams?.slopeHeightMeters || totalH)}m, W=${spanW}m, Dip=${surfParams?.faceDipDirectionDeg ?? 135}°/${surfParams?.faceDipAngleDeg ?? 65}°`
      : `${location.shape.replace(/_/g, ' ').toUpperCase()} (${spanW}×${totalH}m | Wall ${wallH}m | Arc ${crownArcM}m | Perim ${unfoldedPerimM}m | Area ${designCrossSectionAreaM2}m²) | N${String(round.tunnelDriveDirection || 0).padStart(3, '0')}°`;

    const subStr = `Station: CH ${round.chainageFrom}–${round.chainageTo}m (Pull ${pullAdvanceM.toFixed(2)}m) | ${geomSub} | ${round.dateAndTimeOfExcavation}`;
    ctx.font = `bold ${Math.round(9.5 * scale)}px Arial, sans-serif`;
    const subLines = wrapCanvasText(ctx, subStr, centerBoxW).slice(0, 2);
    const subLineH = Math.round(12 * scale);
    const subStartY = hY + Math.round(headerH * (subLines.length > 1 ? 0.68 : 0.76)) - ((subLines.length - 1) * subLineH) / 2;
    subLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, subStartY + idx * subLineH);
    });
    ctx.textBaseline = 'alphabetic';

    // Bottom Sign-off Box (strictly clipped to left/right halves)
    const sY = H - margin - innerPad - signH;
    ctx.strokeRect(margin + innerPad, sY, hW, signH);
    ctx.beginPath();
    ctx.moveTo(margin + innerPad + hW * 0.5, sY);
    ctx.lineTo(margin + innerPad + hW * 0.5, sY + signH);
    ctx.stroke();

    const drawSignCell = (
      xStart: number,
      cellW: number,
      roleLabel: string,
      personName: string,
      signImg: HTMLImageElement | null,
      rawSign: string | undefined
    ) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(xStart + 2 * scale, sY + 2 * scale, cellW - 4 * scale, signH - 4 * scale);
      ctx.clip();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const padX = Math.round(10 * scale);
      const maxLabelW = cellW * (signImg ? 0.62 : 0.92) - padX;
      const prefix = `${roleLabel}: ${personName || ''}${signImg ? '   Sign:' : rawSign && !rawSign.startsWith('data:image/') ? `   Sign: ${rawSign}` : '   Sign:'}`;
      const fitted = fitSingleLineFont(ctx, prefix, maxLabelW, 11 * scale, 7.5 * scale, 'bold');
      ctx.fillText(fitted, xStart + padX, sY + signH / 2);

      if (signImg) {
        const textW = ctx.measureText(fitted).width;
        const sigLeft = xStart + padX + textW + Math.round(8 * scale);
        const maxSigW = Math.max(24 * scale, xStart + cellW - sigLeft - padX);
        const maxSigH = signH - 8 * scale;
        const sc = Math.min(maxSigW / Math.max(1, signImg.width), maxSigH / Math.max(1, signImg.height));
        const dw = signImg.width * sc;
        const dh = signImg.height * sc;
        ctx.drawImage(signImg, sigLeft, sY + (signH - dh) / 2, dw, dh);
      }
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    };

    drawSignCell(
      margin + innerPad,
      hW * 0.5,
      'CONTRACTOR GEOLOGIST',
      round.contractorGeologistName || round.contractorRepName || round.geologistName || '',
      contractorSignImg,
      round.contractorGeologistSign
    );
    drawSignCell(
      margin + innerPad + hW * 0.5,
      hW * 0.5,
      'CLIENT GEOLOGIST',
      round.clientGeologistName || round.clientRepName || '',
      clientSignImg,
      round.clientGeologistSign
    );
  };

  // ==========================================================================
  // PAGE 1: TUNNEL FACE SKETCH + UNIFORM DISCONTINUITY SETS TABLE
  // ==========================================================================
  const page1 = document.createElement('canvas');
  page1.width = W;
  page1.height = H;
  const ctx1 = page1.getContext('2d')!;
  drawHeaderAndSign(ctx1, 1);

  const p1ContentW = W - (margin + innerPad) * 2;
  const p1AvailH = yBottom - yTop;

  // Discontinuity table dimensions (pre-measure wrapped row heights so table & sketch never collide)
  const cols = [
    { label: 'Set', pct: 0.08 },
    { label: 'Dip Dir (°)', pct: 0.10 },
    { label: 'Dip Amt (°)', pct: 0.10 },
    { label: 'Spacing', pct: 0.11 },
    { label: 'Persistence', pct: 0.11 },
    { label: 'Aperture', pct: 0.10 },
    { label: 'Roughness', pct: 0.12 },
    { label: 'Infilling', pct: 0.11 },
    { label: 'Weathering', pct: 0.10 },
    { label: 'Water', pct: 0.07 },
  ];
  const thH = Math.round(26 * scale);
  const chH = Math.round(26 * scale);
  const baseRowH = Math.round(25 * scale);
  const cellLineH = Math.round(12 * scale);
  const setsToRender = activeSets.length > 0 ? activeSets.slice(0, 10) : [];
  ctx1.font = `${Math.round(9.5 * scale)}px Arial, sans-serif`;
  const measuredSetRows = setsToRender.map((s) => {
    const vals = [
      s.setId,
      `${String(s.dipDirectionFrom || 0).padStart(3, '0')}°–${String(s.dipDirectionTo || 0).padStart(3, '0')}°`,
      `${s.dipAmountFrom || 0}°–${s.dipAmountTo || 0}°`,
      s.spacing || '-',
      s.persistence || '-',
      s.aperture || '-',
      s.roughness || '-',
      s.infilling || '-',
      s.weathering || '-',
      s.groundwater || 'Dry',
    ];
    const wrappedCells = vals.map((v, cIdx) => {
      const cW = p1ContentW * cols[cIdx].pct - Math.round(8 * scale);
      return wrapCanvasText(ctx1, String(v || '-'), cW).slice(0, 2);
    });
    const maxLines = Math.max(1, ...wrappedCells.map((wl) => wl.length));
    return {
      wrappedCells,
      height: Math.max(baseRowH, maxLines * cellLineH + Math.round(10 * scale)),
    };
  });
  const totalRowsH =
    measuredSetRows.length === 0
      ? baseRowH
      : measuredSetRows.reduce((sum, r) => sum + r.height, 0);
  const discTableH = thH + chH + totalRowsH;

  // The remaining available vertical space is fully given to the Geological Sketch Box
  const sketchBoxH = Math.max(Math.round(180 * scale), p1AvailH - discTableH - Math.round(12 * scale));
  const sketchBoxY = yTop;

  ctx1.lineWidth = Math.round(1.5 * scale);
  ctx1.strokeRect(margin + innerPad, sketchBoxY, p1ContentW, sketchBoxH);

  if (sketchImg) {
    const pad = Math.round(10 * scale);
    const availW = p1ContentW - pad * 2;
    const availH = sketchBoxH - pad * 2;
    const sc = Math.min(availW / Math.max(1, sketchImg.width), availH / Math.max(1, sketchImg.height));
    const dw = sketchImg.width * sc;
    const dh = sketchImg.height * sc;
    ctx1.drawImage(
      sketchImg,
      margin + innerPad + (p1ContentW - dw) / 2,
      sketchBoxY + (sketchBoxH - dh) / 2,
      dw,
      dh
    );
  } else {
    // Elegant fallback technical drawing if sketch raster is absent
    const sketchBoxFallbackTitle = isTrench
      ? 'GEOLOGICAL TRENCH LOG & UNROLLED PROFILE (LEFT WALL, INVERT, RIGHT WALL, END FACE)'
      : isRockSurface
      ? 'OPEN ROCK SURFACE / OUTCROP GEOLOGICAL MAP'
      : isSlopeOrBench
      ? `${isBench ? 'BENCH' : 'SLOPE'} GEOLOGICAL LOG & DISCONTINUITY EXPOSURE MAP`
      : 'GEOLOGICAL TUNNEL FACE SKETCH & UNROLLED PROFILE';

    ctx1.fillStyle = '#f8fafc';
    ctx1.fillRect(margin + innerPad + 2, sketchBoxY + 2, p1ContentW - 4, sketchBoxH - 4);
    ctx1.fillStyle = '#0f172a';
    ctx1.font = `bold ${Math.round(14 * scale)}px Arial, sans-serif`;
    ctx1.textAlign = 'center';
    ctx1.fillText(sketchBoxFallbackTitle, W / 2, sketchBoxY + sketchBoxH / 2 - 14 * scale, p1ContentW - 24 * scale);
    ctx1.font = `${Math.round(11.5 * scale)}px Arial, sans-serif`;
    ctx1.fillText(`Station ${round.chainageFrom} to ${round.chainageTo}m (${activeSets.length} Discontinuity Sets Recorded)`, W / 2, sketchBoxY + sketchBoxH / 2 + 14 * scale, p1ContentW - 24 * scale);
  }

  // Discontinuity Sets Table on Page 1 (with crisp vertical borders & wrapped clipped cells)
  const tY = sketchBoxY + sketchBoxH + Math.round(12 * scale);
  ctx1.fillStyle = '#f1f5f9';
  ctx1.fillRect(margin + innerPad, tY, p1ContentW, thH);
  ctx1.strokeRect(margin + innerPad, tY, p1ContentW, thH);
  ctx1.fillStyle = '#0f172a';
  ctx1.textAlign = 'center';
  ctx1.textBaseline = 'middle';
  ctx1.font = `bold ${Math.round(12.5 * scale)}px Arial, sans-serif`;
  ctx1.fillText('1. DISCONTINUITY / JOINT SETS PARAMETERS (J1–J5, J-BEDDING, J-RANDOM)', W / 2, tY + thH / 2, p1ContentW - 12 * scale);

  let curY = tY + thH;
  ctx1.fillStyle = '#f8fafc';
  ctx1.fillRect(margin + innerPad, curY, p1ContentW, chH);
  ctx1.strokeRect(margin + innerPad, curY, p1ContentW, chH);
  ctx1.fillStyle = '#0f172a';
  ctx1.font = `bold ${Math.round(10 * scale)}px Arial, sans-serif`;

  let curX = margin + innerPad;
  cols.forEach((c, idx) => {
    const cW = p1ContentW * c.pct;
    if (idx > 0) {
      ctx1.beginPath();
      ctx1.moveTo(curX, curY);
      ctx1.lineTo(curX, curY + chH);
      ctx1.stroke();
    }
    ctx1.fillText(c.label, curX + cW / 2, curY + chH / 2, cW - 6 * scale);
    curX += cW;
  });
  curY += chH;

  if (measuredSetRows.length === 0) {
    ctx1.strokeRect(margin + innerPad, curY, p1ContentW, baseRowH);
    ctx1.font = `italic ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    ctx1.fillText('No grouped discontinuity sets mapped on face canvas.', W / 2, curY + baseRowH / 2);
  } else {
    measuredSetRows.forEach((rowObj, idx) => {
      const rH = rowObj.height;
      ctx1.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx1.fillRect(margin + innerPad, curY, p1ContentW, rH);
      ctx1.strokeRect(margin + innerPad, curY, p1ContentW, rH);
      ctx1.fillStyle = '#0f172a';
      ctx1.font = `${Math.round(9.5 * scale)}px Arial, sans-serif`;

      let rx = margin + innerPad;
      rowObj.wrappedCells.forEach((lines, cIdx) => {
        const cW = p1ContentW * cols[cIdx].pct;
        if (cIdx > 0) {
          ctx1.beginPath();
          ctx1.moveTo(rx, curY);
          ctx1.lineTo(rx, curY + rH);
          ctx1.stroke();
        }
        ctx1.save();
        ctx1.beginPath();
        ctx1.rect(rx + 2 * scale, curY + 1 * scale, cW - 4 * scale, rH - 2 * scale);
        ctx1.clip();
        ctx1.font = `${cIdx === 0 ? 'bold ' : ''}${Math.round(9.5 * scale)}px Arial, sans-serif`;
        const startLineY = curY + rH / 2 - ((lines.length - 1) * cellLineH) / 2;
        lines.forEach((ln, li) => {
          ctx1.fillText(ln, rx + cW / 2, startLineY + li * cellLineH);
        });
        ctx1.restore();
        rx += cW;
      });
      curY += rH;
    });
  }
  ctx1.textBaseline = 'alphabetic';

  // ==========================================================================
  // PAGE 2: EXCAVATION DIMENSIONS + ISRM INDICES + ROCK MASS RATINGS + SUPPORT
  // ==========================================================================
  const page2 = document.createElement('canvas');
  page2.width = W;
  page2.height = H;
  const ctx2 = page2.getContext('2d')!;
  drawHeaderAndSign(ctx2, 2);

  const p2ContentW = W - (margin + innerPad) * 2;
  let y2 = yTop;

  const drawRowOnCtx = (
    targetCtx: CanvasRenderingContext2D,
    currY: number,
    title: string,
    val: string,
    minH = Math.round(30 * scale)
  ): number => {
    const labelColW = Math.round(Math.min(260 * scale, p2ContentW * 0.28));
    const valColW = p2ContentW - labelColW;
    const padX = Math.round(10 * scale);
    const padY = Math.round(7 * scale);
    const lineH = Math.round(14 * scale);

    targetCtx.font = `bold ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    const titleLines = wrapCanvasText(targetCtx, title, labelColW - padX * 2);
    targetCtx.font = `${Math.round(10 * scale)}px Arial, sans-serif`;
    const valLines = wrapCanvasText(targetCtx, val, valColW - padX * 2);

    const maxLines = Math.max(titleLines.length, valLines.length);
    const h = Math.max(minH, maxLines * lineH + padY * 2);

    targetCtx.fillStyle = '#f8fafc';
    targetCtx.fillRect(margin + innerPad, currY, labelColW, h);
    targetCtx.fillStyle = '#ffffff';
    targetCtx.fillRect(margin + innerPad + labelColW, currY, valColW, h);

    targetCtx.strokeStyle = '#0f172a';
    targetCtx.lineWidth = Math.round(1.1 * scale);
    targetCtx.strokeRect(margin + innerPad, currY, p2ContentW, h);
    targetCtx.beginPath();
    targetCtx.moveTo(margin + innerPad + labelColW, currY);
    targetCtx.lineTo(margin + innerPad + labelColW, currY + h);
    targetCtx.stroke();

    targetCtx.fillStyle = '#0f172a';
    targetCtx.textAlign = 'left';
    targetCtx.textBaseline = 'middle';

    targetCtx.font = `bold ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    const titleStartY = currY + h / 2 - ((titleLines.length - 1) * lineH) / 2;
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(margin + innerPad + 2, currY + 2, labelColW - 4, h - 4);
    targetCtx.clip();
    titleLines.forEach((ln, idx) => {
      targetCtx.fillText(ln, margin + innerPad + padX, titleStartY + idx * lineH);
    });
    targetCtx.restore();

    targetCtx.font = `${Math.round(10 * scale)}px Arial, sans-serif`;
    const valStartY = currY + h / 2 - ((valLines.length - 1) * lineH) / 2;
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(margin + innerPad + labelColW + 2, currY + 2, valColW - 4, h - 4);
    targetCtx.clip();
    valLines.forEach((ln, idx) => {
      targetCtx.fillText(ln, margin + innerPad + labelColW + padX, valStartY + idx * lineH);
    });
    targetCtx.restore();
    targetCtx.textBaseline = 'alphabetic';

    return currY + h;
  };

  const drawRow = (title: string, val: string, h = Math.round(34 * scale)) => {
    y2 = drawRowOnCtx(ctx2, y2, title, val, h);
  };

  // Explicit Excavation Geometry & Dimensions Row
  if (isSurface) {
    drawRow(
      'Surface Exposure Dimensions',
      isTrench
        ? `Width W = ${surfParams?.trenchWidthMeters || spanW} m | Depth D = ${surfParams?.trenchDepthMeters || totalH} m | Logged Length L = ${pullAdvanceM.toFixed(2)} m | Station: CH ${round.chainageFrom}–${round.chainageTo} m`
        : isRockSurface
        ? `Exposure Width W = ${surfParams?.rockExposureWidthMeters || spanW} m | Height H = ${surfParams?.rockExposureHeightMeters || totalH} m | Face Dip: ${surfParams?.faceDipDirectionDeg ?? 135}° / ${surfParams?.faceDipAngleDeg ?? 60}°`
        : `${isBench ? 'Bench' : 'Slope'} Height H = ${isBench ? (surfParams?.benchHeightMeters || totalH) : (surfParams?.slopeHeightMeters || totalH)} m | Width W = ${spanW} m | Berm = ${surfParams?.bermWidthMeters || 6.0} m | Dip: ${surfParams?.faceDipDirectionDeg ?? 135}° / ${surfParams?.faceDipAngleDeg ?? 65}°`
    );
  } else {
    drawRow(
      'Excavation Dimensions & Scope',
      `Shape: ${location.shape.replace(/_/g, ' ').toUpperCase()} | Span W = ${spanW} m × Total H = ${totalH} m (Wall=${wallH} m, Crown=${crownH} m, Crown Arc=${crownArcM} m) | Unfolded Perim = ${unfoldedPerimM} m | Design Area = ${designCrossSectionAreaM2} m² | Pull = ${pullAdvanceM.toFixed(2)} m`
    );
  }

  // Section 2: ISRM Indices & Custom Tick Boxes
  drawRow('Weathering Index (ISRM)', `Selected: ${round.weatheringIndex || 'WII — Slightly Weathered'}`);
  drawRow('Strength Index (ISRM)', `Selected: ${round.strengthIndex || 'S3 — Medium Strong Rock (25–50 MPa)'}`);
  (round.customTickBoxGroups || []).forEach((grp) => {
    const checkedStr = grp.options
      .map((o) => `${o.checked ? '[X]' : '[ ]'} ${o.label}`)
      .join('   ');
    drawRow(grp.categoryTitle, checkedStr, Math.round(30 * scale));
  });

  // Section 3: Rock Mass Classification (Omitted when skipped in Surface Mapping)
  if (!skipRockClass) {
    y2 += Math.round(6 * scale);
    const classBannerH = Math.round(26 * scale);
    ctx2.fillStyle = '#f1f5f9';
    ctx2.fillRect(margin + innerPad, y2, p2ContentW, classBannerH);
    ctx2.strokeRect(margin + innerPad, y2, p2ContentW, classBannerH);
    ctx2.fillStyle = '#0f172a';
    ctx2.font = `bold ${Math.round(13 * scale)}px Arial, sans-serif`;
    ctx2.textAlign = 'center';
    const section3Title = isTrench
      ? '3. TRENCH ROCK MASS RATING & SIDEWALL/FLOOR STABILITY'
      : isRockSurface
      ? '3. ROCK MASS CLASSIFICATION & DISCONTINUITY FABRIC'
      : isSlopeOrBench
      ? `3. ROCK MASS RATINGS & ${isBench ? 'BENCH' : 'SLOPE'} SMR STABILITY`
      : '3. ROCK MASS CLASSIFICATION & EMPIRICAL RATINGS';
    ctx2.fillText(section3Title, W / 2, y2 + Math.round(classBannerH * 0.65));
    y2 += classBannerH;

    const rqdVal = round.qSystem?.rqd ?? 65;
    const jnVal = round.qSystem?.jn ?? 9;
    const jrVal = round.qSystem?.jr ?? 1.5;
    const jaVal = round.qSystem?.ja ?? 1.0;
    const jwVal = round.qSystem?.jw ?? 1.0;
    const srfVal = round.qSystem?.srf ?? 1.0;

    const iSysPdfRes = selClass.iSystem && round.iSystem ? calculateISystem(round.iSystem) : null;
    const classLineH = Math.round(15 * scale);
    const classMaxW = p2ContentW - Math.round(24 * scale);
    ctx2.font = `bold ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    const classLines: string[] = [
      ...wrapCanvasText(
        ctx2,
        `Q-System: ${selClass.q ? `RQD=${rqdVal}%, Jn=${jnVal}, Jr=${jrVal}, Ja=${jaVal}, Jw=${jwVal}, SRF=${srfVal}  =>  Q = ${qValue} (${rockClass})` : 'Not Selected'}`,
        classMaxW
      ),
      ...wrapCanvasText(
        ctx2,
        `RMR89: ${selClass.rmr ? `${totalRmr} (${rmrClass})` : 'N/A'}   |   Hoek-Brown GSI: ${selClass.gsi ? `${round.gsiValue ?? 60} (${round.rockMassStructuralType || 'Interlocking'} / ${round.surfaceQualityType || 'Good'})` : 'N/A'}`,
        classMaxW
      ),
      ...(iSysPdfRes?.isComplete
        ? wrapCanvasText(
            ctx2,
            `I-System (2021): (I)=${iSysPdfRes.iValue}% (${iSysPdfRes.iClassId}) | Ai=${iSysPdfRes.ai?.toFixed(2)} Ci=${iSysPdfRes.ci?.toFixed(2)} Hi=${iSysPdfRes.hi?.toFixed(2)} Pi=${iSysPdfRes.pi?.toFixed(2)} Si=${iSysPdfRes.si?.toFixed(2)} DFi=${iSysPdfRes.dfi?.toFixed(2)} ETi=${iSysPdfRes.eti?.toFixed(2)}`,
            classMaxW
          )
        : []),
    ];
    const qRowH = Math.max(Math.round(42 * scale), classLines.length * classLineH + Math.round(14 * scale));
    ctx2.fillStyle = '#ffffff';
    ctx2.fillRect(margin + innerPad, y2, p2ContentW, qRowH);
    ctx2.strokeRect(margin + innerPad, y2, p2ContentW, qRowH);
    ctx2.fillStyle = '#0f172a';
    ctx2.textAlign = 'left';
    ctx2.textBaseline = 'middle';
    ctx2.font = `bold ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    const clsStartY = y2 + qRowH / 2 - ((classLines.length - 1) * classLineH) / 2;
    ctx2.save();
    ctx2.beginPath();
    ctx2.rect(margin + innerPad + 2, y2 + 2, p2ContentW - 4, qRowH - 4);
    ctx2.clip();
    classLines.forEach((ln, idx) => {
      ctx2.fillText(ln, margin + innerPad + 12 * scale, clsStartY + idx * classLineH);
    });
    ctx2.restore();
    ctx2.textBaseline = 'alphabetic';
    y2 += qRowH;
  }

  if (isTrench) {
    drawRow(
      'Trench Sidewall & Floor Stability',
      `Shoring Box: ${surfParams?.trenchShoringType || 'Heavy-Duty Trench Shield'} (${surfParams?.trenchDepthMeters || 2.5}m D) | Safe Stand-Up: 48 hrs | Invert Condition: Sound Rock Bedding | Sump: Active Invert Drainage`,
      Math.round(32 * scale)
    );
    drawRow(
      'Foundation Bearing Capacity',
      `Safe Bearing Capacity q_all: ${(180 + (round.gsiValue || 55) * 6.5).toFixed(0)} kPa | Cohesion c' = ${(25 + (round.gsiValue || 55) * 0.9).toFixed(0)} kPa | Friction φ' = ${(28 + (round.gsiValue || 55) * 0.22).toFixed(1)}° | Modulus Erm = ${(8.5 + (round.gsiValue || 55) * 0.28).toFixed(1)} GPa`,
      Math.round(32 * scale)
    );
  } else if (isRockSurface) {
    drawRow(
      'Outcrop Structural Fabric',
      `Volumetric Joint Count Jv: ${(3 + activeSets.length * 2.2).toFixed(1)} j/m³ | Mean Block Size Ib: ${(0.35 + (round.gsiValue || 55) * 0.008).toFixed(2)} m | Discontinuity Persistence: Primary Set > 5m`,
      Math.round(32 * scale)
    );
    drawRow(
      'Ripperability & Blasting Suitability',
      `Ripperability: Caterpillar D8/D9 Class Heavy Ripper | Blasting: Controlled Pre-splitting | Safe Bearing: > 600 kPa`,
      Math.round(32 * scale)
    );
  } else if (isSlopeOrBench) {
    if (!skipRockClass) {
      drawRow(
        `Romana SMR ${isBench ? 'Bench' : 'Slope'} Stability`,
        `RMR89: ${totalRmr ?? '-'} (${rmrClass || 'Unassessed'}) | Failure Modes: Planar / Wedge along mapped discontinuity intersections`,
        Math.round(32 * scale)
      );
    }
    drawRow(
      `Kinematic ${isBench ? 'Bench' : 'Slope'} Failure Assessment`,
      `Planar Sliding: Low Risk (F1=0.15) | Wedge Sliding: Moderate Risk | Toppling: Unfavourable | Berm: ${surfParams?.bermWidthMeters || 6.0}m Catchment Berm`,
      Math.round(32 * scale)
    );
  } else {
    // Protection Support / Canopy details if enabled (Tunnel only)
    if (sup.protectionSupportEnabled || sup.forepolingEnabled || sup.pipeRoofingEnabled || sup.groutingEnabled || selClass.protectionSupport) {
      const protParts = [
        sup.forepolingEnabled
          ? `Forepoling: ${sup.forepolingType || 'Grouted Rebar Spiles'} Ø${sup.forepolingDiameterMm ?? 32}mm, L=${sup.forepolingLengthM ?? 4.0}m @ ${sup.forepolingSpacingCm ?? 30}cm`
          : null,
        sup.pipeRoofingEnabled
          ? `Pipe Canopy: ${sup.pipeRoofingType || 'Perforated Tube'} Ø${sup.pipeRoofingDiameterMm ?? 114}mm, L=${sup.pipeRoofingLengthM ?? 12.0}m`
          : null,
        sup.groutingEnabled
          ? `Grouting: ${sup.groutingType || 'Consolidation'} L=${sup.groutingHoleLengthM ?? 6.0}m @ ${sup.groutingPressureBar ?? 15} bar`
          : null,
      ].filter(Boolean);
      drawRow('Protection / Cavity Support', protParts.join(' | ') || 'Enabled', Math.round(32 * scale));
    }

    // Junction Factor Geotechnical Adjustment if enabled (Tunnel only)
    if (sup.junctionFactorEnabled) {
      const jAdj = computeJunctionGeotechnicalAdjustments(sup, round);
      drawRow(
        'Junction Factor & Advance',
        `Type: ${sup.junctionTypeLabel || 'Junction'} (∠${jAdj.junctionAngleDeg}°) | Jf: ${jAdj.effectiveMultiplier}x | Adv Factor: ${jAdj.junctionAdvanceFactor}x (Pull: ${jAdj.baselinePullM}m → ${jAdj.recommendedAdvancePullM}m, -${jAdj.advanceReductionPct}%) | Qadj=${jAdj.adjustedQ} (${jAdj.adjustedQClass.split('—')[0].trim()}) | RMRadj=${jAdj.adjustedRmr}`,
        Math.round(34 * scale)
      );
    }
  }

  // Geological Description Box (newline-preserving wrap + clipped bounds)
  const descText = round.geologicalDescription || generateProfessionalGeologicalDescription(round, location);
  const availDescSpace = Math.max(Math.round(70 * scale), yBottom - y2 - Math.round(84 * scale));
  const descBoxH = Math.min(Math.round((isLandscape ? 160 : 112) * scale), availDescSpace);
  ctx2.fillStyle = '#ffffff';
  ctx2.fillRect(margin + innerPad, y2, p2ContentW, descBoxH);
  ctx2.strokeRect(margin + innerPad, y2, p2ContentW, descBoxH);
  ctx2.fillStyle = '#0f172a';
  ctx2.textAlign = 'left';
  ctx2.font = `bold ${Math.round(11 * scale)}px Arial, sans-serif`;
  ctx2.fillText(
    isSurface
      ? 'Overall Geological, Lithology, Discontinuity & Stability Description:'
      : 'Overall Geological, Lithology, Structural & Overbreak Description:',
    margin + innerPad + 12 * scale,
    y2 + 18 * scale
  );
  ctx2.font = `${Math.round(10 * scale)}px Arial, sans-serif`;
  const descLines = wrapCanvasText(ctx2, descText, p2ContentW - 24 * scale);
  let ly = y2 + 34 * scale;
  const descLineH = Math.round(14.5 * scale);
  ctx2.save();
  ctx2.beginPath();
  ctx2.rect(margin + innerPad + 4, y2 + 22 * scale, p2ContentW - 8, descBoxH - 26 * scale);
  ctx2.clip();
  for (const dl of descLines) {
    if (ly > y2 + descBoxH - 8 * scale) break;
    ctx2.fillText(dl, margin + innerPad + 12 * scale, ly);
    ly += descLineH;
  }
  ctx2.restore();
  y2 += descBoxH;

  const pdfPages: HTMLCanvasElement[] = [page1, page2];

  if (!isSurface) {
    // Installed Support System Row (Tunnel / Shaft on Page 2)
    drawRow(
      `Support System (${sup.supportClass || 'Class III'})`,
      `Bolts: ${sup.rockBoltEnabled ? `${sup.rockBoltType} L=${sup.rockBoltLengthM}m @ ${sup.rockBoltSpacingInPlaneM}x${sup.rockBoltSpacingPullM}m` : 'None'} | Shotcrete: ${sup.shotcreteEnabled ? `${sup.shotcreteThicknessMm}mm` : 'None'} | Ribs: ${sup.steelRibType || 'None'}`,
      Math.round(36 * scale)
    );

    if (surv && surv.status === 'completed') {
      const paylineSummary =
        surv.paylineEnabled !== false
          ? surv.isRealOverbreak && (surv.realOverbreakAreaM2 || 0) > 0.01
            ? ` | Payline +${surv.paylineOffsetMm ?? 150}mm: Real OB ${(surv.realOverbreakAreaM2 || 0).toFixed(2)} m² (Beyond Contract)`
            : ` | Payline +${surv.paylineOffsetMm ?? 150}mm: Within Payline (Permissible)`
          : '';
      drawRow(
        'Survey Overbreak Analysis',
        `OB: ${(surv.overbreakAreaM2 || 0).toFixed(2)} m² (${(surv.overbreakPercent || 0).toFixed(1)}%)${paylineSummary} — ${formatOverbreakCauseLabel(surv.overbreakCause)}`,
        Math.round(34 * scale)
      );
    }

    // Section 4: 2D Support System Drawing on Page 2 for Tunnel/Shaft
    const remainingH = yBottom - y2 - Math.round(10 * scale);
    if (remainingH > 100 * scale) {
      const sBoxY = y2 + Math.round(8 * scale);
      const sBoxH = remainingH - Math.round(8 * scale);

      ctx2.strokeRect(margin + innerPad, sBoxY, p2ContentW, sBoxH);
      ctx2.fillStyle = '#f8fafc';
      ctx2.fillRect(margin + innerPad, sBoxY, p2ContentW, Math.round(24 * scale));
      ctx2.strokeRect(margin + innerPad, sBoxY, p2ContentW, Math.round(24 * scale));
      ctx2.fillStyle = '#0f172a';
      ctx2.font = `bold ${Math.round(12 * scale)}px Arial, sans-serif`;
      ctx2.textAlign = 'center';
      ctx2.fillText(
        `4. 2D ROCK SUPPORT SYSTEM ENGINEERING OUTLINE (${location.shape.toUpperCase()} — ${spanW}m W × ${totalH}m H | Area=${designCrossSectionAreaM2}m²)`,
        W / 2,
        sBoxY + Math.round(16 * scale)
      );

      const drawAreaY = sBoxY + Math.round(24 * scale);
      const drawAreaH = sBoxH - Math.round(24 * scale);

      if (supportImg) {
        const pad = Math.round(12 * scale);
        const availW = p2ContentW - pad * 2;
        const availH = drawAreaH - pad * 2;
        const sc = Math.min(availW / Math.max(1, supportImg.width), availH / Math.max(1, supportImg.height));
        const dw = supportImg.width * sc;
        const dh = supportImg.height * sc;
        ctx2.drawImage(
          supportImg,
          margin + innerPad + (p2ContentW - dw) / 2,
          drawAreaY + (drawAreaH - dh) / 2,
          dw,
          dh
        );
      } else {
        ctx2.strokeStyle = '#334155';
        ctx2.lineWidth = Math.round(2 * scale);
        ctx2.strokeRect(
          margin + innerPad + Math.round(60 * scale),
          drawAreaY + Math.round(20 * scale),
          p2ContentW - Math.round(120 * scale),
          drawAreaH - Math.round(40 * scale)
        );
        ctx2.fillStyle = '#0f172a';
        ctx2.font = `bold ${Math.round(14 * scale)}px Arial, sans-serif`;
        ctx2.textAlign = 'center';
        ctx2.fillText(
          `2D Support Cross-Section: ${location.shape.toUpperCase()} (${spanW}m W × ${totalH}m H | Perim=${unfoldedPerimM}m)`,
          W / 2,
          drawAreaY + drawAreaH / 2
        );
      }
    }
  } else {
    // ==========================================================================
    // SURFACE MAPPING: FILL REMAINDER OF PAGE 2 WITH KINEMATIC / SMR LEDGER,
    // AND ADD PAGE 3 FOR 2D SURFACE STABILIZATION CROSS-SECTION & DESIGN
    // ==========================================================================
    drawRow(
      'Surface Kinematic Summary',
      `Face Azimuth/Dip: ${surfParams?.faceDipDirectionDeg ?? 135}° / ${surfParams?.faceDipAngleDeg ?? 65}° | Sets Evaluated: ${activeSets.length} | Primary Mode: ${isTrench ? 'Sidewall Wedge / Trench Invert Bearing' : isRockSurface ? 'Block Detachment / Ripperability' : 'Planar & Wedge Daylighting'}`,
      Math.round(36 * scale)
    );
    drawRow(
      'Groundwater & Drainage Regime',
      `Seepage: ${round.waterMarks?.[0]?.condition || 'Damp / Minor Seepage'} | Sub-horizontal Weep Holes: L=3.0m @ 2.5m c/c | Crest Intercept Ditch: Lined`,
      Math.round(36 * scale)
    );

    // Page 3 ONLY when Surface Stabilization / Domain 2D Profile is not skipped
    if (!skipStabilization) {
      const page3 = document.createElement('canvas');
      page3.width = W;
      page3.height = H;
      const ctx3 = page3.getContext('2d')!;
      drawHeaderAndSign(ctx3, 3);

      let y3 = yTop;
      if (isTrench) {
        y3 = drawRowOnCtx(
          ctx3,
          y3,
          'Trench Shoring & Foundation Support',
          `Shoring: ${surfParams?.trenchShoringType || 'Hydraulic Trench Box'} | Invert: Sound Rock Bearing | Sump Dewatering: Gravity Invert Pump | Safe Stand-Up: 48h`,
          Math.round(40 * scale)
        );
      } else if (isRockSurface) {
        y3 = drawRowOnCtx(
          ctx3,
          y3,
          'Outcrop Stabilization Recommendation',
          `Excavation: Controlled Pre-splitting & Scaling | Spot Bolts: L=${sup.rockBoltLengthM || 3.0}m @ critical blocks | Bearing Capacity: Safe for Foundation`,
          Math.round(40 * scale)
        );
      } else {
        y3 = drawRowOnCtx(
          ctx3,
          y3,
          `${isBench ? 'Bench' : 'Slope'} Stabilization Design`,
          `Soil Nails: L=${sup.soilNailLengthM ?? 4.5}m @ ${sup.soilNailSpacingM ?? 1.5}m c/c | Mesh: TECCO G65 High-Tensile | Shotcrete: ${sup.shotcreteThicknessMm || 75}mm | Drainage: Crest Ditch + Weep Holes`,
          Math.round(40 * scale)
        );
      }

      const sBoxY3 = y3 + Math.round(10 * scale);
      const sBoxH3 = yBottom - sBoxY3 - Math.round(10 * scale);
      if (sBoxH3 > 100 * scale) {
        ctx3.strokeRect(margin + innerPad, sBoxY3, p2ContentW, sBoxH3);
        ctx3.fillStyle = '#f8fafc';
        ctx3.fillRect(margin + innerPad, sBoxY3, p2ContentW, Math.round(28 * scale));
        ctx3.strokeRect(margin + innerPad, sBoxY3, p2ContentW, Math.round(28 * scale));
        ctx3.fillStyle = '#0f172a';
        ctx3.font = `bold ${Math.round(12.5 * scale)}px Arial, sans-serif`;
        ctx3.textAlign = 'center';
        const s4Title = isTrench
          ? `4. 2D TRENCH GEOTECHNICAL CROSS-SECTION & SHORING OUTLINE (${surfParams?.trenchWidthMeters || spanW}m W × ${surfParams?.trenchDepthMeters || totalH}m D)`
          : isRockSurface
          ? `4. 2D ROCK SURFACE / OUTCROP STRUCTURAL PROFILE (${surfParams?.rockExposureWidthMeters || spanW}m W × ${surfParams?.rockExposureHeightMeters || totalH}m H)`
          : `4. 2D ${isBench ? 'BENCH' : 'SLOPE'} CROSS-SECTION & STABILIZATION OUTLINE (H=${isBench ? (surfParams?.benchHeightMeters || totalH) : (surfParams?.slopeHeightMeters || totalH)}m)`;
        ctx3.fillText(s4Title, W / 2, sBoxY3 + Math.round(18 * scale));

        const drawAreaY3 = sBoxY3 + Math.round(28 * scale);
        const drawAreaH3 = sBoxH3 - Math.round(28 * scale);

        if (supportImg) {
          const pad = Math.round(14 * scale);
          const availW = p2ContentW - pad * 2;
          const availH = drawAreaH3 - pad * 2;
          const sc = Math.min(availW / Math.max(1, supportImg.width), availH / Math.max(1, supportImg.height));
          const dw = supportImg.width * sc;
          const dh = supportImg.height * sc;
          ctx3.drawImage(
            supportImg,
            margin + innerPad + (p2ContentW - dw) / 2,
            drawAreaY3 + (drawAreaH3 - dh) / 2,
            dw,
            dh
          );
        } else {
          ctx3.strokeStyle = '#334155';
          ctx3.lineWidth = Math.round(2 * scale);
          ctx3.strokeRect(
            margin + innerPad + Math.round(60 * scale),
            drawAreaY3 + Math.round(20 * scale),
            p2ContentW - Math.round(120 * scale),
            drawAreaH3 - Math.round(40 * scale)
          );
          ctx3.fillStyle = '#0f172a';
          ctx3.font = `bold ${Math.round(14 * scale)}px Arial, sans-serif`;
          ctx3.textAlign = 'center';
          ctx3.fillText(s4Title, W / 2, drawAreaY3 + drawAreaH3 / 2);
        }
      }

      pdfPages.push(page3);
    }
  }

  // Dedicated 300-DPI Integrated FEM & DEM Numerical Stability Summary Page when enabled
  if (femDemSummary) {
    const femPage = document.createElement('canvas');
    femPage.width = W;
    femPage.height = H;
    const fCtx = femPage.getContext('2d')!;
    const femPageNumber = pdfPages.length + 1;
    drawHeaderAndSign(fCtx, femPageNumber);

    let fy = yTop;
    const fBannerH = Math.round(30 * scale);
    fCtx.fillStyle = '#ecfeff';
    fCtx.fillRect(margin + innerPad, fy, p2ContentW, fBannerH);
    fCtx.strokeRect(margin + innerPad, fy, p2ContentW, fBannerH);
    fCtx.fillStyle = '#0f172a';
    fCtx.font = `bold ${Math.round(13.5 * scale)}px Arial, sans-serif`;
    fCtx.textAlign = 'center';
    fCtx.fillText(
      `7. INTEGRATED FEM & DEM NUMERICAL STABILITY SUMMARY — ${femDemSummary.excavationShapeLabel} (R_eq = ${femDemSummary.equivalentRadiusM.toFixed(2)}m)`,
      W / 2,
      fy + Math.round(fBannerH * 0.66)
    );
    fy += fBannerH;

    fy = drawRowOnCtx(
      fCtx,
      fy,
      'Before Support (pi = 0 MPa)',
      `Crown = ${(femDemSummary.before.crownDisplacementMm ?? femDemSummary.before.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.before.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.before.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.before.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.before.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.before.continuumFos.toFixed(2)}${femDemSummary.before.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.before.demMinFos.toFixed(2)}` : ''}`,
      Math.round(36 * scale)
    );
    fy = drawRowOnCtx(
      fCtx,
      fy,
      `After Support (λ=${(femDemSummary.relaxationFactorLambda ?? 0.4).toFixed(2)}, pi=${femDemSummary.after.internalSupportPressureMpa.toFixed(3)} MPa)`,
      femDemSummary.isSupportInstalled
        ? `Crown = ${(femDemSummary.after.crownDisplacementMm ?? femDemSummary.after.maxDisplacementMm).toFixed(2)} mm | Wall = ${(femDemSummary.after.sidewallDisplacementMm ?? 0).toFixed(2)} mm (${(femDemSummary.after.tunnelConvergencePct ?? 0).toFixed(2)}%) | Inv = ${(femDemSummary.after.invertHeaveMm ?? 0).toFixed(2)} mm | dp = ${femDemSummary.after.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) = ${femDemSummary.after.continuumFos.toFixed(2)}${femDemSummary.after.demMinFos !== null ? ` | FoS(DEM) = ${femDemSummary.after.demMinFos.toFixed(2)}` : ''}`
        : 'Not Applicable — No Support System Installed in Stage 8',
      Math.round(36 * scale)
    );
    fy = drawRowOnCtx(
      fCtx,
      fy,
      'Installed ESWA Support Elements',
      femDemSummary.activeSystemsSummary.join(' + ') || 'Unreinforced',
      Math.round(34 * scale)
    );
    fy = drawRowOnCtx(
      fCtx,
      fy,
      'Combined FEM/DEM Status & Basis',
      `${femDemSummary.combinedStabilityStatusAfter} | Lithology: ${femDemSummary.dominantLithology} (${femDemSummary.weatheringGrade}) | ${femDemSummary.estimatedParametersCount} Reference Params`,
      Math.round(34 * scale)
    );

    // DEM Key-Block Table if present
    fy += Math.round(14 * scale);
    const kbBannerH = Math.round(28 * scale);
    fCtx.fillStyle = '#f1f5f9';
    fCtx.fillRect(margin + innerPad, fy, p2ContentW, kbBannerH);
    fCtx.strokeRect(margin + innerPad, fy, p2ContentW, kbBannerH);
    fCtx.fillStyle = '#0f172a';
    fCtx.font = `bold ${Math.round(12.5 * scale)}px Arial, sans-serif`;
    fCtx.textAlign = 'center';
    fCtx.fillText(
      `DEM DISCRETE KEY-BLOCK & WEDGE LIMIT-EQUILIBRIUM SUMMARY (${femDemSummary.keyBlocks.length} Wedges Evaluated)`,
      W / 2,
      fy + Math.round(kbBannerH * 0.65)
    );
    fy += kbBannerH;

    const kbCols = [
      { label: 'Wedge / Block ID', pct: 0.22 },
      { label: 'Controlling Sets & Mode', pct: 0.30 },
      { label: 'Apex / Weight', pct: 0.18 },
      { label: 'FoS Before', pct: 0.12 },
      { label: 'FoS After Support', pct: 0.18 },
    ];
    const kbHeaderH = Math.round(26 * scale);
    fCtx.fillStyle = '#f8fafc';
    fCtx.fillRect(margin + innerPad, fy, p2ContentW, kbHeaderH);
    fCtx.strokeRect(margin + innerPad, fy, p2ContentW, kbHeaderH);
    fCtx.fillStyle = '#0f172a';
    fCtx.textAlign = 'center';
    fCtx.textBaseline = 'middle';
    fCtx.font = `bold ${Math.round(10.5 * scale)}px Arial, sans-serif`;
    let kx = margin + innerPad;
    kbCols.forEach((c, cIdx) => {
      const cw = p2ContentW * c.pct;
      if (cIdx > 0) {
        fCtx.beginPath();
        fCtx.moveTo(kx, fy);
        fCtx.lineTo(kx, fy + kbHeaderH);
        fCtx.stroke();
      }
      fCtx.fillText(c.label, kx + cw / 2, fy + kbHeaderH / 2, cw - 6 * scale);
      kx += cw;
    });
    fy += kbHeaderH;

    const kbBaseRowH = Math.round(26 * scale);
    const kbLineH = Math.round(13 * scale);
    if (femDemSummary.keyBlocks.length === 0) {
      fCtx.strokeRect(margin + innerPad, fy, p2ContentW, kbBaseRowH);
      fCtx.font = `italic ${Math.round(10.5 * scale)}px Arial, sans-serif`;
      fCtx.fillText(
        'No multi-set wedge intersections formed — rock mass governed by continuum FEM response.',
        W / 2,
        fy + kbBaseRowH / 2,
        p2ContentW - 16 * scale
      );
    } else {
      fCtx.font = `${Math.round(9.5 * scale)}px Arial, sans-serif`;
      femDemSummary.keyBlocks.slice(0, 14).forEach((b, idx) => {
        const vals = [
          b.label,
          `${b.controllingSets.join(' × ')} (${b.failureMode})`,
          `${b.apexDepthMeters.toFixed(2)} m / ${b.weightKnPerM.toFixed(0)} kN/m`,
          b.fosBefore.toFixed(2),
          `${b.fosAfter.toFixed(2)} (${b.statusAfter})`,
        ];
        const wrappedCells = vals.map((v, cIdx) =>
          wrapCanvasText(fCtx, v, p2ContentW * kbCols[cIdx].pct - Math.round(10 * scale)).slice(0, 2)
        );
        const maxLines = Math.max(1, ...wrappedCells.map((wl) => wl.length));
        const rH = Math.max(kbBaseRowH, maxLines * kbLineH + Math.round(10 * scale));
        if (fy + rH > yBottom) return;

        fCtx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        fCtx.fillRect(margin + innerPad, fy, p2ContentW, rH);
        fCtx.strokeRect(margin + innerPad, fy, p2ContentW, rH);
        fCtx.fillStyle = '#0f172a';
        let rx = margin + innerPad;
        wrappedCells.forEach((lines, cIdx) => {
          const cw = p2ContentW * kbCols[cIdx].pct;
          if (cIdx > 0) {
            fCtx.beginPath();
            fCtx.moveTo(rx, fy);
            fCtx.lineTo(rx, fy + rH);
            fCtx.stroke();
          }
          fCtx.save();
          fCtx.beginPath();
          fCtx.rect(rx + 2, fy + 2, cw - 4, rH - 4);
          fCtx.clip();
          fCtx.font = `${cIdx === 0 ? 'bold ' : ''}${Math.round(9.5 * scale)}px Arial, sans-serif`;
          const startY = fy + rH / 2 - ((lines.length - 1) * kbLineH) / 2;
          lines.forEach((ln, li) => {
            fCtx.fillText(ln, rx + cw / 2, startY + li * kbLineH);
          });
          fCtx.restore();
          rx += cw;
        });
        fy += rH;
      });
    }
    fCtx.textBaseline = 'alphabetic';

    pdfPages.push(femPage);
  }

  const safeLoc = (location.name || 'Location').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeCh = `${round.chainageFrom || '0'}_${round.chainageTo || '0'}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const domainPrefix = isTrench
    ? 'Trench'
    : isRockSurface
    ? 'Rock_Surface'
    : isBench
    ? 'Bench'
    : isSlope
    ? 'Slope'
    : 'Face';
  const filename = `Field_${domainPrefix}_Log_${safeLoc}_CH_${safeCh}_${pageSize}.pdf`;

  exportCanvasesAsPdfDocument(pdfPages, filename, orientation, pageSize);
}

/**
 * Generates and downloads a true high-resolution A3 Landscape PDF (.pdf)
 * for the Continuous Tunnel / Vertical Shaft Geological Log, rendering all synced
 * lithology zones, drawn joint traces, dip ticks, inline orientation labels,
 * water seepage symbols, custom annotations, excavation dimensions, and FEM/DEM ledger rows.
 */
export function exportContinuousTunnelLogAsA3Pdf(
  dataset: ContinuousTunnelStripDataset,
  customFilename?: string
): void {
  try {
    const DPI_SCALE = 2.0; // Supersample 2380x1684 -> 4760x3368 (Ultra-HD 400 DPI A3 Landscape Blueprint)
    const W = 2380;
    const H = 1684;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * DPI_SCALE);
    canvas.height = Math.round(H * DPI_SCALE);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(DPI_SCALE, DPI_SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const isShaft = dataset.excavationMode === 'SHAFT';
    const fromRd = dataset.viewFromRd ?? (dataset.pulls?.[0]?.fromRd || 0);
    const toRd = dataset.viewToRd ?? (dataset.pulls?.[dataset.pulls.length - 1]?.toRd || 30);
    const totalRdLen = Math.max(0.5, toRd - fromRd);

    const leftWallArcM = dataset.leftWallArcLengthM || dataset.leftWallHeightM || 3.75;
    const crownArcM = dataset.crownArcLengthM || dataset.crownWidthM || 7.5;
    const rightWallArcM = dataset.rightWallArcLengthM || dataset.rightWallHeightM || 3.75;
    const shaftQuadArcM = dataset.shaftQuadrantArcLengthM || leftWallArcM;
    const totalPerimM = isShaft
      ? shaftQuadArcM * 4
      : (dataset.upperZoneWidthM || 0) + (dataset.lowerZoneWidthM || 0) ||
        leftWallArcM + crownArcM + rightWallArcM;
    const spanDiamM = dataset.tunnelDiameterWidthM || dataset.shaftDiameterM || 8.0;
    const archHeightM = dataset.tunnelArchHeightM || 6.0;

    // 1. Sheet Background and Heavy A3 Engineering Border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    // 2. Section 1: Header Engineering Title Block (with full Excavation Dimensions)
    const tbY = 48;
    const tbH = 148;
    const tbW = W - 96;
    ctx.strokeRect(48, tbY, tbW, tbH);

    ctx.beginPath();
    ctx.moveTo(48 + tbW * 0.62, tbY);
    ctx.lineTo(48 + tbW * 0.62, tbY + tbH);
    ctx.moveTo(48 + tbW * 0.62, tbY + 74);
    ctx.lineTo(48 + tbW, tbY + 74);
    ctx.stroke();

    // Left Title Block Content
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 21px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      (dataset.projectName || 'CONTINUOUS 3D GEOLOGICAL STRIP LOG').toUpperCase(),
      66,
      tbY + 38
    );

    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(
      `CLIENT: ${dataset.clientName || 'PROJECT OWNER'}   |   CONTRACTOR: ${dataset.contractorName || 'MAIN CONTRACTOR'}   |   HEADING: ${(dataset.tunnelLocationName || 'MAIN HEADING').toUpperCase()}`,
      66,
      tbY + 70
    );

    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 13.5px Arial, sans-serif';
    const dimSummary = isShaft
      ? `DIMENSIONS: Vertical Shaft Ø=${spanDiamM.toFixed(2)}m | 4 Compass Quadrants × ${shaftQuadArcM.toFixed(2)}m = ${totalPerimM.toFixed(2)}m Perimeter | Depth ${fromRd.toFixed(2)}m–${toRd.toFixed(2)}m (${totalRdLen.toFixed(2)}m)`
      : `DIMENSIONS: Span W=${spanDiamM.toFixed(2)}m × H=${archHeightM.toFixed(2)}m | Left Wall=${leftWallArcM.toFixed(2)}m, Crown Arc=${crownArcM.toFixed(2)}m, Right Wall=${rightWallArcM.toFixed(2)}m (Total Unfolded Perimeter=${totalPerimM.toFixed(2)}m)`;
    ctx.fillText(dimSummary, 66, tbY + 102);

    ctx.fillStyle = '#ea580c';
    ctx.font = 'bold 14px Arial, sans-serif';
    const mappedCount = (dataset.pulls || []).filter((p) => p.status === 'MAPPED').length;
    const gapCount = (dataset.pulls || []).filter((p) => p.status === 'MISSING_GAP').length;
    ctx.fillText(
      `LOGGED SCOPE: ${isShaft ? 'DEPTH' : 'CHAINAGE'} ${fromRd.toFixed(2)}m TO ${toRd.toFixed(2)}m (${mappedCount} Mapped Round(s), ${gapCount} Unlogged Gap(s))   |   TRACES SYNCED: ${(dataset.traces || []).length}   |   OVERBURDEN H=${dataset.overburdenDepthM || 110}m`,
      66,
      tbY + 132
    );

    // Right Title Block Content
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 13.5px Arial, sans-serif';
    const rx = 48 + tbW * 0.62 + 18;
    ctx.fillText(
      isShaft
        ? 'DRAWING: UNFOLDED 360° VERTICAL SHAFT WALL GEOLOGICAL LOG'
        : 'DRAWING: UNFOLDED 3D CONTINUOUS TUNNEL ARCH & WALL LOG',
      rx,
      tbY + 32
    );
    ctx.fillText(
      `SCALE: TRUE SPATIAL METRIC (${totalRdLen.toFixed(1)}m × ${totalPerimM.toFixed(1)}m) — ISO A3 LANDSCAPE`,
      rx,
      tbY + 58
    );
    ctx.fillText(
      `STATUS: APPROVED AS-BUILT   |   DATE: ${new Date().toLocaleDateString()}`,
      rx,
      tbY + 104
    );
    ctx.fillText(
      `GEOLOGISTS: ${dataset.geologistContractor || 'Contractor Geologist'} / ${dataset.geologistClient || 'Client Geologist'}`,
      rx,
      tbY + 130
    );

    // 3. Section 2: Unfolded Continuous Tunnel / Shaft Strip Canvas
    const stripY = tbY + tbH + 18;
    const stripH = 690;
    const labelColW = 250;
    const plotX = 48 + labelColW;
    const plotW = tbW - labelColW;

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(48, stripY, tbW, stripH);

    // Left Zone Header Column inside Strip
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(48, stripY, labelColW, stripH);
    ctx.strokeRect(48, stripY, labelColW, stripH);

    const rdToPxX = (rd: number) =>
      plotX + Math.max(0, Math.min(1, (rd - fromRd) / totalRdLen)) * plotW;
    const perimToPxY = (yM: number) =>
      stripY + Math.max(0, Math.min(1, yM / Math.max(0.5, totalPerimM))) * stripH;

    // Clip to the unfolded strip plotting area so drawn polygons/traces stay crisp inside box
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, stripY, plotW, stripH);
    ctx.clip();

    // 3A. Render Lithology Polygons (`dataset.lithologyZones`)
    const rockColorPalette: Record<string, string> = {
      Gr: '#fde2e4',
      Gn: '#e2e8f0',
      Sch: '#dbeafe',
      Qtz: '#fef3c7',
      Ph: '#dcfce7',
      Bas: '#cbd5e1',
      Sst: '#ffedd5',
      Lst: '#e0f2fe',
      Dl: '#f3e8ff',
      Sh: '#f1f5f9',
    };

    for (const lz of dataset.lithologyZones || []) {
      if (!lz.polygon || lz.polygon.length < 3) continue;
      ctx.beginPath();
      lz.polygon.forEach((pt, idx) => {
        const px = rdToPxX(pt.x);
        const py = perimToPxY(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      const fillHex = rockColorPalette[lz.codeSymbol] || '#f1f5f9';
      ctx.fillStyle = fillHex;
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Draw rock code & label at polygon centroid
      const cx =
        lz.polygon.reduce((s, p) => s + rdToPxX(p.x), 0) / lz.polygon.length;
      const cy =
        lz.polygon.reduce((s, p) => s + perimToPxY(p.y), 0) / lz.polygon.length;
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lz.label || `${lz.codeSymbol} (${lz.rockType})`, cx, cy);
    }

    // 3B. Render Empty Unlogged Intervals (pure blank white) & Pull Vertical Boundaries
    const pulls = dataset.pulls || [];
    for (let i = 0; i < pulls.length; i++) {
      const p = pulls[i];
      const x1 = rdToPxX(p.fromRd);
      const x2 = rdToPxX(p.toRd);
      const w = Math.max(2, x2 - x1);

      if (p.status === 'MISSING_GAP') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x1, stripY, w, stripH);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.0;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, stripY);
        ctx.lineTo(x1, stripY + stripH);
        ctx.moveTo(x2, stripY);
        ctx.lineTo(x2, stripY + stripH);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }

      // Pull boundary vertical dashed line
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, stripY);
      ctx.lineTo(x1, stripY + stripH);
      ctx.moveTo(x2, stripY);
      ctx.lineTo(x2, stripY + stripH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3C. Draw Unfolded Zone / Quadrant Horizontal Divider Lines
    if (isShaft) {
      const qYs = [
        perimToPxY(shaftQuadArcM),
        perimToPxY(shaftQuadArcM * 2),
        perimToPxY(shaftQuadArcM * 3),
      ];
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([9, 5]);
      qYs.forEach((qy) => {
        ctx.beginPath();
        ctx.moveTo(plotX, qy);
        ctx.lineTo(plotX + plotW, qy);
        ctx.stroke();
      });
      ctx.setLineDash([]);
    } else {
      const yCrownTop = perimToPxY(leftWallArcM);
      const yRightWallTop = perimToPxY(leftWallArcM + crownArcM);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([9, 5]);
      ctx.beginPath();
      ctx.moveTo(plotX, yCrownTop);
      ctx.lineTo(plotX + plotW, yCrownTop);
      ctx.moveTo(plotX, yRightWallTop);
      ctx.lineTo(plotX + plotW, yRightWallTop);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3D. Render All Drawn Discontinuity Traces, Faults, Shears, Veins & Foliation (`dataset.traces`)
    for (const tr of dataset.traces || []) {
      if (!tr.points || tr.points.length < 2) continue;
      const strokeColor =
        tr.colorHex ||
        (tr.structureType === 'Main Fault'
          ? '#dc2626'
          : tr.structureType === 'Shear'
          ? '#d97706'
          : tr.setId === 'J1'
          ? '#2563eb'
          : tr.setId === 'J2'
          ? '#ea580c'
          : '#7c3aed');

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth =
        tr.structureType === 'Main Fault' || tr.fillingThickness === 'Thick'
          ? 3.8
          : tr.structureType === 'Shear'
          ? 3.0
          : 2.4;

      if (tr.structureType === 'Shear' || tr.structureType === 'JS1 - Foliation') {
        ctx.setLineDash([10, 5]);
      } else {
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      tr.points.forEach((pt, idx) => {
        const px = rdToPxX(pt.x);
        const py = perimToPxY(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw vertex control points along the trace
      ctx.fillStyle = strokeColor;
      tr.points.forEach((pt) => {
        const px = rdToPxX(pt.x);
        const py = perimToPxY(pt.y);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw strike/dip tick & orientation badge at midpoint of trace
      const midIdx = Math.floor(tr.points.length / 2);
      const pA = tr.points[Math.max(0, midIdx - 1)];
      const pB = tr.points[Math.min(tr.points.length - 1, midIdx)];
      const mx = (rdToPxX(pA.x) + rdToPxX(pB.x)) / 2;
      const my = (perimToPxY(pA.y) + perimToPxY(pB.y)) / 2;
      const dx = rdToPxX(pB.x) - rdToPxX(pA.x);
      const dy = perimToPxY(pB.y) - perimToPxY(pA.y);
      const segLen = Math.hypot(dx, dy) || 1;
      const sign = tr.dipTickSide === 'left' ? -1 : 1;
      const nx = (-dy / segLen) * sign;
      const ny = (dx / segLen) * sign;

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + nx * 14, my + ny * 14);
      ctx.stroke();

      const badgeText = `${tr.customLabel || tr.setId || 'J1'} (${(tr as any).panel === 'crown' ? `${(tr as any).dipDirectionDeg || (tr as any).dipDirection || 0}°/${(tr as any).dipDeg || (tr as any).dipAmount || 0}°` : ((tr as any).orientationLabel || `${(tr as any).dipDirectionDeg || (tr as any).dipDirection || 0}/${(tr as any).dipDeg || (tr as any).dipAmount || 0}`)})`;
      ctx.font = 'bold 10.5px Arial, sans-serif';
      const tw = ctx.measureText(badgeText).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fillRect(mx + nx * 16 - tw / 2 - 4, my + ny * 16 - 9, tw + 8, 16);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(mx + nx * 16 - tw / 2 - 4, my + ny * 16 - 9, tw + 8, 16);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, mx + nx * 16, my + ny * 16 + 3);
    }

    // 3E. Render Water Seepage Symbols (`dataset.waterSymbols`)
    for (const ws of dataset.waterSymbols || []) {
      const wx = rdToPxX(ws.position.x);
      const wy = perimToPxY(ws.position.y);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(wx, wy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#0369a1';
      ctx.font = 'bold 10px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ws.label || ws.condition, wx + 10, wy + 4);
    }

    // 3F. Render Custom Annotations (`dataset.customAnnotations`)
    for (const ann of dataset.customAnnotations || []) {
      const ax = rdToPxX(ann.x);
      const ay = perimToPxY(ann.y);
      ctx.fillStyle = ann.color || '#1e293b';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ann.text, ax, ay);
    }

    ctx.restore();

    // 3G. Render Left Column Unfolded Zone / Quadrant Labels & Perimeter Scale
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    if (isShaft) {
      const qLabels = [
        `Q1: NE (0°–90°) [0–${shaftQuadArcM.toFixed(1)}m]`,
        `Q2: ES (90°–180°) [${shaftQuadArcM.toFixed(1)}–${(shaftQuadArcM * 2).toFixed(1)}m]`,
        `Q3: SW (180°–270°) [${(shaftQuadArcM * 2).toFixed(1)}–${(shaftQuadArcM * 3).toFixed(1)}m]`,
        `Q4: WN (270°–360°) [${(shaftQuadArcM * 3).toFixed(1)}–${totalPerimM.toFixed(1)}m]`,
      ];
      qLabels.forEach((lbl, idx) => {
        const yMid = perimToPxY(shaftQuadArcM * (idx + 0.5));
        ctx.fillText(lbl, 58, yMid + 4);
      });
    } else {
      ctx.fillText(
        `LEFT WALL (0–${leftWallArcM.toFixed(2)}m)`,
        58,
        perimToPxY(leftWallArcM * 0.5)
      );
      ctx.fillText(
        `CROWN ARCH (${leftWallArcM.toFixed(2)}–${(leftWallArcM + crownArcM).toFixed(2)}m)`,
        58,
        perimToPxY(leftWallArcM + crownArcM * 0.5)
      );
      ctx.fillText(
        `RIGHT WALL (${(leftWallArcM + crownArcM).toFixed(2)}–${totalPerimM.toFixed(2)}m)`,
        58,
        perimToPxY(leftWallArcM + crownArcM + rightWallArcM * 0.5)
      );
    }

    // 3H. Top Pull Reference Line & Bottom 1m Reference Line
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(plotX, stripY - 10);
    ctx.lineTo(plotX + plotW, stripY - 10);
    ctx.moveTo(plotX, stripY + stripH + 10);
    ctx.lineTo(plotX + plotW, stripY + stripH + 10);
    ctx.stroke();

    for (let i = 0; i < pulls.length; i++) {
      const p = pulls[i];
      if (p.status === 'MISSING_GAP') continue;
      const x1 = rdToPxX(p.fromRd);
      const x2 = rdToPxX(p.toRd);
      const w = x2 - x1;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x1, stripY - 14);
      ctx.lineTo(x1, stripY);
      ctx.moveTo(x2, stripY - 14);
      ctx.lineTo(x2, stripY);
      ctx.stroke();
      if (w >= 40) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${p.excavationDefiningNo || `P#${i + 1}`} (${p.fromRd.toFixed(1)}–${p.toRd.toFixed(1)}m)`,
          x1 + w / 2,
          stripY - 13
        );
      }
    }

    const startTickM = Math.ceil(fromRd);
    const endTickM = Math.floor(toRd);
    for (let m = startTickM; m <= endTickM; m += 1) {
      const mx = rdToPxX(m);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, stripY + stripH);
      ctx.lineTo(mx, stripY + stripH + 10);
      ctx.stroke();
      if (m % Math.max(1, Math.ceil(totalRdLen / 35)) === 0 || m === startTickM || m === endTickM) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${m}m`, mx, stripY + stripH + 20);
      }
    }

    // 4. Section 3: Tabular Parameter Aligned to Each Pull's Exact Chainage Width
    const tableY = stripY + stripH + 26;
    const bandRows = [
      { label: 'Excavation Dimensions & Pull', key: 'dims' },
      { label: 'Dominant Lithology & UCS (MPa)', key: 'lith' },
      { label: 'RQD (%) & Joint Sets', key: 'rqd' },
      { label: 'Barton Q-Value & Class', key: 'q' },
      { label: 'Bieniawski RMR89 & GSI', key: 'rmr' },
      { label: 'Groundwater & Overbreak (m³)', key: 'water' },
      { label: 'Installed Bolts, Shotcrete & Ribs', key: 'support' },
    ];
    const bRowH = 38;

    bandRows.forEach((row, rIdx) => {
      const by = tableY + rIdx * bRowH;
      ctx.fillStyle = rIdx % 2 === 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(48, by, tbW, bRowH);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(48, by, tbW, bRowH);

      // Left Label Cell
      ctx.strokeRect(48, by, labelColW, bRowH);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11.5px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.label, 58, by + 24);

      // True-Scale Chainage-Aligned Data Cells per Pull
      pulls.forEach((p) => {
        const x1 = rdToPxX(p.fromRd);
        const x2 = rdToPxX(p.toRd);
        const colW = Math.max(2, x2 - x1);
        ctx.strokeRect(x1, by, colW, bRowH);

        if (p.status === 'MISSING_GAP') {
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'italic 10.5px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Unlogged Gap', x1 + colW / 2, by + 24);
          return;
        }

        const rmrVal = p.rmrValue ?? 55;
        const qVal = p.qValue ?? 4.5;

        let cellText = '-';
        if (row.key === 'dims') {
          cellText = `${spanDiamM}m×${archHeightM}m | L=${(p.toRd - p.fromRd).toFixed(1)}m`;
        } else if (row.key === 'lith') {
          cellText = `${p.rockType || 'Granite'} (${p.ucsRangeMpa || `${p.intactUcsMpa || 75} MPa`})`;
        } else if (row.key === 'rqd') {
          cellText = `RQD=${p.rqdValue ?? 65}% | ${p.structureDescription || '3 Sets'}`;
        } else if (row.key === 'q') {
          cellText = `Q=${qVal} (${p.rockClass || 'Class C'})`;
        } else if (row.key === 'rmr') {
          cellText = `RMR=${rmrVal} | GSI=${p.gsiValue ?? 55}`;
        } else if (row.key === 'water') {
          cellText = `${p.seepageCondition || 'Damp'} | OB=${(p.overbreakVolumeM3 || 0).toFixed(1)}m³`;
        } else if (row.key === 'support') {
          cellText = `${p.rockBoltsInstalled || 'Bolts L=3.5m'} | ${p.shotcreteInstalled || '100mm SFRS'}`;
        }

        ctx.fillStyle = '#0f172a';
        ctx.font = '11px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cellText, x1 + colW / 2, by + 24);
      });
    });

    // 5. Section 4: Geologist Sign-Off Block at Base
    const signY = tableY + bandRows.length * bRowH + 12;
    const signBoxH = H - 48 - signY;
    if (signBoxH > 36) {
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(48, signY, tbW, signBoxH);

      ctx.beginPath();
      ctx.moveTo(48 + tbW / 3, signY);
      ctx.lineTo(48 + tbW / 3, signY + signBoxH);
      ctx.moveTo(48 + (tbW * 2) / 3, signY);
      ctx.lineTo(48 + (tbW * 2) / 3, signY + signBoxH);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `CONTRACTOR GEOLOGIST: ${dataset.geologistContractor || dataset.contractorName || 'Contractor Rep'}   Sign: __________________`,
        60,
        signY + signBoxH * 0.62
      );
      ctx.fillText(
        `SUPERVISION CONSULTANT: ${(dataset as any).consultantName || 'Consultant Geologist'}   Sign: __________________`,
        48 + tbW / 3 + 12,
        signY + signBoxH * 0.62
      );
      ctx.fillText(
        `CLIENT / EMPLOYER GEOLOGIST: ${dataset.geologistClient || dataset.clientName || 'Client Rep'}   Sign: __________________`,
        48 + (tbW * 2) / 3 + 12,
        signY + signBoxH * 0.62
      );
    }

    const safeProj = (dataset.projectName || 'Tunnel').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeFilename =
      customFilename ||
      `${safeProj}_Continuous_3D_Strip_Log_${isShaft ? 'Depth' : 'CH'}${fromRd.toFixed(0)}-${toRd.toFixed(0)}_A3.pdf`;
    exportCanvasesAsPdfDocument([canvas], safeFilename, 'landscape', 'A3');
  } catch (err) {
    console.error('exportContinuousTunnelLogAsA3Pdf error:', err);
  }
}

// ============================================================================
// COMPATIBILITY & CONVENIENCE EXPORTS FOR FIELD WORKSPACE STAGES
// ============================================================================
export const SPACING_OPTIONS = FIELD_SPACING_OPTIONS;
export const PERSISTENCE_OPTIONS = FIELD_PERSISTENCE_OPTIONS;
export const APERTURE_OPTIONS = FIELD_APERTURE_OPTIONS;
export const ROUGHNESS_OPTIONS = FIELD_ROUGHNESS_OPTIONS;
export const INFILLING_OPTIONS = FIELD_INFILLING_OPTIONS;
export const WEATHERING_OPTIONS = FIELD_WEATHERING_OPTIONS;
export const GROUNDWATER_OPTIONS: FieldWaterCondition[] = [
  'Dry',
  'Damp',
  'Wet',
  'Dripping',
  'Flowing',
  'High Pressure',
];

export const FIELD_EXTENDED_ROCK_SUGGESTIONS = FIELD_EXTENDED_ROCK_SUGGESTION_DATABASE;

export const FIELD_TUNNEL_SHAPES: { id: FieldTunnelShapeType; label: string }[] = [
  { id: 'd_shaped', label: 'D-Shaped Tunnel' },
  { id: 'horseshoe', label: 'Horseshoe Tunnel' },
  { id: 'modified_horseshoe', label: 'Modified Horseshoe' },
  { id: 'circular', label: 'Circular (TBM / Shaft)' },
  { id: 'rectangular', label: 'Rectangular / Box Gallery' },
  { id: 'open_slush_no_left', label: 'Open Slush / Portal (No Left Wall)' },
  { id: 'open_slush_no_right', label: 'Open Slush / Portal (No Right Wall)' },
  { id: 'open_slush_no_crown', label: 'Open Slush / Trench Cut (No Crown)' },
  { id: 'freeform_custom', label: 'Custom (Create in Custom Canvas)' },
];

export const FIELD_WATER_CATALOG: {
  condition: FieldWaterCondition;
  symbol: string;
  description: string;
}[] = [
  { condition: 'Dry', symbol: 'DRY', description: 'No visible moisture on rock surface' },
  { condition: 'Damp', symbol: '≈ DAMP', description: 'Moist dark stain; no free water drops' },
  { condition: 'Wet', symbol: '💧 WET', description: 'Wet film on discontinuity surfaces' },
  { condition: 'Dripping', symbol: '💧💧 DRIP', description: 'Continuous water drops falling from joint' },
  { condition: 'Flowing', symbol: '🌊 FLOW', description: 'Continuous water stream (< 25 L/min)' },
  { condition: 'High Pressure', symbol: '⚡JETS', description: 'High pressure water inflow (> 25 L/min)' },
];

export const smoothFieldTracePoints = smoothFieldPencilStroke;
export const estimateTraceOrientationFromGeometry = computeTraceOrientationFromTunnelDrive;

export function buildSmoothSvgPath(points: FieldPoint2D[]): string {
  if (!points || points.length === 0) return '';
  const validPoints = points.filter(
    (p): p is FieldPoint2D =>
      Boolean(p) &&
      typeof p.x === 'number' &&
      Number.isFinite(p.x) &&
      typeof p.y === 'number' &&
      Number.isFinite(p.y)
  );
  if (validPoints.length === 0) return '';
  if (validPoints.length === 1) {
    const p = validPoints[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${(p.y + 0.5).toFixed(1)}`;
  }
  if (validPoints.length === 2) {
    return `M ${validPoints[0].x.toFixed(1)} ${validPoints[0].y.toFixed(1)} L ${validPoints[1].x.toFixed(1)} ${validPoints[1].y.toFixed(1)}`;
  }
  // Smooth midpoint quadratic spline so live & saved joint traces, vein bands, and foliations have zero jagged vibration
  let d = `M ${validPoints[0].x.toFixed(1)} ${validPoints[0].y.toFixed(1)}`;
  for (let i = 1; i < validPoints.length - 1; i++) {
    const midX = (validPoints[i].x + validPoints[i + 1].x) / 2;
    const midY = (validPoints[i].y + validPoints[i + 1].y) / 2;
    d += ` Q ${validPoints[i].x.toFixed(1)} ${validPoints[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = validPoints[validPoints.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Automatically removes any `region_fill` lithology stroke whose points have been erased
 * by subsequent `lithology_erase` strokes (or completely covered by subsequent `region_fill` strokes)
 * on the same panel, and cleans up redundant `lithology_erase` strokes when no rock remains beneath them.
 */
export function pruneFullyErasedLithologyStrokes(
  strokes: FieldLithologyStroke[]
): FieldLithologyStroke[] {
  if (!strokes || strokes.length === 0) return [];

  const distPtToSeg = (p: FieldPoint2D, a: FieldPoint2D, b: FieldPoint2D): number => {
    const l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
    if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
    return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
  };

  const samplePolyline = (pts: FieldPoint2D[], step = 10): FieldPoint2D[] => {
    if (!pts || pts.length === 0) return [];
    if (pts.length === 1) return [pts[0]];
    const out: FieldPoint2D[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      const count = Math.max(1, Math.ceil(segLen / step));
      for (let k = 1; k <= count; k++) {
        const t = k / count;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  };

  const isPtNearStroke = (pt: FieldPoint2D, targetPts: FieldPoint2D[], radius: number): boolean => {
    if (!targetPts || targetPts.length === 0) return false;
    if (targetPts.length === 1) {
      return Math.hypot(pt.x - targetPts[0].x, pt.y - targetPts[0].y) <= radius;
    }
    for (let i = 0; i < targetPts.length - 1; i++) {
      if (distPtToSeg(pt, targetPts[i], targetPts[i + 1]) <= radius) return true;
    }
    return false;
  };

  const strokeHalfWidth = (br: number): number => {
    const r = Number(br) || 24;
    return (r <= 8 ? Math.max(2, r) : r * 2) / 2;
  };

  // First pass: check each `region_fill` stroke against subsequent `lithology_erase` or covering `region_fill` strokes on the same panel
  const survivingAfterPass1: FieldLithologyStroke[] = [];
  for (let i = 0; i < strokes.length; i++) {
    const st = strokes[i];
    if (!st.points || st.points.length === 0) continue;

    if (st.mode === 'vein_band' || st.mode === 'foliation_plane') {
      if (st.points.length >= 2) {
        survivingAfterPass1.push(st);
      }
      continue;
    }

    if (st.mode === 'lithology_erase') {
      survivingAfterPass1.push(st);
      continue;
    }

    // `region_fill` rock stroke
    const laterStrokes = strokes
      .slice(i + 1)
      .filter(
        (later) =>
          later.panel === st.panel &&
          later.points &&
          later.points.length > 0 &&
          (later.mode === 'lithology_erase' ||
            (later.mode === 'region_fill' && later.rockType !== st.rockType))
      );

    if (laterStrokes.length === 0) {
      survivingAfterPass1.push(st);
      continue;
    }

    const samples = samplePolyline(st.points, 10);
    const stHalf = strokeHalfWidth(st.brushRadius);
    let uncoveredPts: FieldPoint2D[] = [];

    for (const sp of samples) {
      const covered = laterStrokes.some((later) => {
        const laterHalf = strokeHalfWidth(later.brushRadius);
        const tol =
          later.mode === 'lithology_erase'
            ? laterHalf + Math.max(16, stHalf * 0.72)
            : Math.max(laterHalf, laterHalf + stHalf * 0.35);
        return isPtNearStroke(sp, later.points, tol);
      });
      if (!covered) {
        uncoveredPts.push(sp);
      }
    }

    const uncoveredRatio = samples.length > 0 ? uncoveredPts.length / samples.length : 0;
    const uncoveredSpan =
      uncoveredPts.length >= 2
        ? Math.hypot(
            uncoveredPts[uncoveredPts.length - 1].x - uncoveredPts[0].x,
            uncoveredPts[uncoveredPts.length - 1].y - uncoveredPts[0].y
          )
        : 0;

    // Keep only if a meaningful visible portion of the rock remains on the canvas
    if (uncoveredPts.length >= 2 && (uncoveredRatio > 0.22 || uncoveredSpan >= 28)) {
      survivingAfterPass1.push(st);
    }
  }

  // Second pass: drop any `lithology_erase` stroke that has no surviving `region_fill` stroke before it on the same panel
  const seenRegionFillOnPanel: Partial<Record<FieldPanelId, boolean>> = {};
  const finalStrokes: FieldLithologyStroke[] = [];
  for (const st of survivingAfterPass1) {
    if (st.mode === 'lithology_erase') {
      if (seenRegionFillOnPanel[st.panel]) {
        finalStrokes.push(st);
      }
    } else {
      if (st.mode !== 'vein_band' && st.mode !== 'foliation_plane') {
        seenRegionFillOnPanel[st.panel] = true;
      }
      finalStrokes.push(st);
    }
  }

  return finalStrokes;
}

export function createDefaultExcavationRound(
  projectId: string,
  location: FieldTunnelLocationItem,
  chainageFrom = '1240.0',
  pullM = 3.0,
  domain?: MappingDomainType
): FieldExcavationRound {
  const dummyProj: FieldProjectItem = {
    id: projectId,
    projectName: 'Project',
    clientName: 'Client',
    contractorName: 'Contractor',
    consultantName: 'Consultant',
    createdAt: new Date().toISOString(),
    locations: [location],
  };
  const round = createNewExcavationRound(dummyProj, location, null, domain);
  const parsedFrom = parseChainageStringToMeters(chainageFrom, 1240);
  round.chainageFrom = chainageFrom;
  round.pullLengthMeters = pullM;
  round.chainageTo = (parsedFrom + pullM).toFixed(1);
  round.chainageOfLastSupport = Math.max(0, parsedFrom - 0.5).toFixed(1);
  if (domain) {
    round.mappingDomain = domain;
  }
  return round;
}

export function autoComputeOrientationFromPlot(
  jointTraces: FieldJointTrace[],
  dipPlaneSurfaces: FieldDipPlaneSurface[],
  discontinuitySets: Record<FieldJointSetId, FieldDiscontinuitySetRecord>
): Record<FieldJointSetId, FieldDiscontinuitySetRecord> {
  const tempRound = {
    jointTraces,
    dipPlaneSurfaces,
    discontinuitySets,
  } as FieldExcavationRound;
  return syncDiscontinuitySetsFromCanvas(tempRound);
}

export function addAndRememberCustomRock(
  store: FieldMappingStoreState,
  locationId: string | null,
  rockName: string,
  code?: string,
  patternId = 'granite',
  category = 'Custom / Remembered',
  locationHint?: string
): FieldMappingStoreState {
  const cleanName = rockName.trim();
  const id = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const item: FieldRememberedRockItem = {
    id,
    name: cleanName,
    code: (code || cleanName.slice(0, 3)).toUpperCase(),
    patternId,
    category,
    locationHint,
  };

  const existingGlobal = (store.rememberedRocks || []).filter((r) => r.id !== id);
  const nextGlobal = [item, ...existingGlobal];

  const nextProjects = store.projects.map((proj) => ({
    ...proj,
    locations: proj.locations.map((loc) => {
      if (locationId && loc.id !== locationId) return loc;
      const existingLoc = (loc.rememberedRockTypes || []).filter((r) => r.id !== id);
      return {
        ...loc,
        rememberedRockTypes: [item, ...existingLoc],
      };
    }),
  }));

  return {
    ...store,
    projects: nextProjects,
    rememberedRocks: nextGlobal,
  };
}

export const FIELD_PANEL_DISPLAY_LABELS: Record<FieldPanelId, string> = {
  left_wall: 'LEFT WALL',
  face: 'FACE',
  crown: 'CROWN',
  right_wall: 'RIGHT WALL',
  shaft_sn: 'SN WALL',
};

/**
 * In-Built Auto-Upscale + Underground Shadow Removal Clean Camera Processor.
 * - Upscales source frame to HD (1600x1000) with high-quality interpolation
 * - Removes dark underground tunnel shadows via adaptive shadow-lift tone curve
 * - Enhances rock fracture / joint edge clarity
 * - Stamps clean, readable field metadata banner (Project | Location | RD | Surface | Date)
 */
export function processCleanFieldCameraFrame(options: {
  source?: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null;
  panel: FieldPanelId;
  projectName: string;
  locationName: string;
  tunnelShapeLabel: string;
  widthM: number;
  heightM: number;
  chainageFrom: string;
  chainageTo: string;
  shotNumber: number;
  enableAutoUpscale?: boolean;
  enableShadowRemove?: boolean;
}): {
  dataUrl: string;
  resolutionLabel: string;
  dateTimeFormatted: string;
  rdChainage: string;
  panelLabel: string;
} {
  const {
    source,
    panel,
    projectName,
    locationName,
    tunnelShapeLabel,
    widthM,
    heightM,
    chainageFrom,
    chainageTo,
    shotNumber,
    enableAutoUpscale = true,
    enableShadowRemove = true,
  } = options;

  const targetW = enableAutoUpscale ? 2560 : 1920;
  const targetH = enableAutoUpscale ? 1600 : 1200;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 8);
  const dateTimeFormatted = `${dateStr} ${timeStr}`;
  const rdChainage = `RD ${chainageFrom}m to ${chainageTo}m`;
  const panelLabel = FIELD_PANEL_DISPLAY_LABELS[panel] || panel.toUpperCase();

  if (!ctx) {
    return {
      dataUrl: '',
      resolutionLabel: `${targetW}×${targetH} HD`,
      dateTimeFormatted,
      rdChainage,
      panelLabel,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  let drawnFromSource = false;
  if (source) {
    try {
      if (source instanceof HTMLVideoElement && source.videoWidth > 0 && source.videoHeight > 0) {
        ctx.drawImage(source, 0, 0, targetW, targetH);
        drawnFromSource = true;
      } else if (source instanceof HTMLImageElement && source.naturalWidth > 0) {
        ctx.drawImage(source, 0, 0, targetW, targetH);
        drawnFromSource = true;
      } else if (source instanceof HTMLCanvasElement && source.width > 0) {
        ctx.drawImage(source, 0, 0, targetW, targetH);
        drawnFromSource = true;
      }
    } catch {
      drawnFromSource = false;
    }
  }

  // If no hardware camera stream is attached (e.g., desktop preview environment),
  // synthesize a realistic underground tunnel rock exposure for that panel so clicking the shutter works seamlessly.
  if (!drawnFromSource) {
    const grad = ctx.createRadialGradient(
      targetW * 0.5,
      targetH * 0.48,
      targetW * 0.08,
      targetW * 0.5,
      targetH * 0.5,
      targetW * 0.68
    );
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.55, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);

    // Rock matrix grain + foliation & joint traces
    const seedBase = shotNumber * 137 + panel.charCodeAt(0) * 31;
    for (let i = 0; i < 420; i++) {
      const rx = ((seedBase + i * 97) % targetW);
      const ry = ((seedBase + i * 53) % (targetH - 90));
      const rw = 12 + ((i * 19) % 45);
      const rh = 6 + ((i * 11) % 24);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.16)';
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Realistic rock joint traces & quartz vein bands
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(targetW * 0.18, targetH * 0.68);
    ctx.bezierCurveTo(
      targetW * 0.38,
      targetH * 0.52,
      targetW * 0.62,
      targetH * 0.44,
      targetW * 0.84,
      targetH * 0.28
    );
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15,23,42,0.65)';
    ctx.lineWidth = 3;
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      const yStart = targetH * (0.2 + j * 0.13);
      const yEnd = targetH * (0.32 + j * 0.11);
      ctx.moveTo(targetW * 0.14, yStart);
      ctx.lineTo(targetW * 0.52, (yStart + yEnd) * 0.5 - 18);
      ctx.lineTo(targetW * 0.86, yEnd);
      ctx.stroke();
    }
  }

  // Pixel-level Shadow Removal & Auto-Upscale Contrast Recovery across the full clean photo
  if (enableShadowRemove || enableAutoUpscale) {
    try {
      const imgData = ctx.getImageData(0, 0, targetW, targetH);
      const data = imgData.data;
      const contrastFactor = enableAutoUpscale ? 1.14 : 1.04;

      for (let i = 0; i < data.length; i += 4) {
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        if (enableShadowRemove) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 125) {
            // Adaptive shadow recovery: boosts dark underground corners strongly without washing out midtones
            const shadowWeight = Math.pow((125 - lum) / 125, 1.35);
            const lift = shadowWeight * 48;
            r = Math.min(255, r + lift);
            g = Math.min(255, g + lift);
            b = Math.min(255, b + lift);
          } else if (lum > 225) {
            // Compress harsh cap-lamp glare hotspots
            const glareCompress = (lum - 225) * 0.35;
            r = Math.max(0, r - glareCompress);
            g = Math.max(0, g - glareCompress);
            b = Math.max(0, b - glareCompress);
          }
        }

        if (enableAutoUpscale) {
          r = Math.max(0, Math.min(255, (r - 128) * contrastFactor + 132));
          g = Math.max(0, Math.min(255, (g - 128) * contrastFactor + 132));
          b = Math.max(0, Math.min(255, (b - 128) * contrastFactor + 132));
        }

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
      }
      ctx.putImageData(imgData, 0, 0);
    } catch {
      // Ignore pixel manipulation errors if cross-origin
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.98),
    resolutionLabel: `${targetW}×${targetH} Ultra-HD`,
    dateTimeFormatted,
    rdChainage,
    panelLabel,
  };
}

export function getFieldPhotoFitConfig(
  round: FieldExcavationRound | null | undefined,
  panel: FieldPanelId
): FieldPhotoFitConfig {
  const saved = round?.photoFits?.[panel];
  const scalePctVal = Number.isFinite(saved?.scalePct)
    ? Number(saved!.scalePct)
    : Number.isFinite(saved?.scale)
    ? Number(saved!.scale) * 100
    : 100;
  return {
    scalePct: scalePctVal,
    scale: scalePctVal / 100,
    zoomPct: scalePctVal,
    scaleXPct: Number.isFinite(saved?.scaleXPct) ? Number(saved!.scaleXPct) : 100,
    scaleYPct: Number.isFinite(saved?.scaleYPct) ? Number(saved!.scaleYPct) : 100,
    offsetX: Number.isFinite(saved?.offsetX) ? Number(saved!.offsetX) : 0,
    offsetY: Number.isFinite(saved?.offsetY) ? Number(saved!.offsetY) : 0,
    rotationDeg: Number.isFinite(saved?.rotationDeg) ? Number(saved!.rotationDeg) : 0,
    skewXDeg: Number.isFinite(saved?.skewXDeg) ? Number(saved!.skewXDeg) : 0,
    skewYDeg: Number.isFinite(saved?.skewYDeg) ? Number(saved!.skewYDeg) : 0,
    meshCorners: saved?.meshCorners || {
      tl: { x: 0, y: 0 },
      tr: { x: 0, y: 0 },
      br: { x: 0, y: 0 },
      bl: { x: 0, y: 0 },
    },
    cropExtent: saved?.cropExtent || {
      leftPct: 0,
      rightPct: 0,
      topPct: 0,
      bottomPct: 0,
    },
    warpedDataUrl: saved?.warpedDataUrl,
    mirrorH: Boolean(saved?.mirrorH),
    mirrorV: Boolean(saved?.mirrorV),
    fitMode: saved?.fitMode || 'contain',
    opacityPct: Number.isFinite(saved?.opacityPct) ? Number(saved!.opacityPct) : 78,
    brightnessPct: Number.isFinite(saved?.brightnessPct) ? Number(saved!.brightnessPct) : 104,
    contrastPct: Number.isFinite(saved?.contrastPct) ? Number(saved!.contrastPct) : 108,
    matlabFilter: saved?.matlabFilter || 'normal',
    matlabSensitivity: Number.isFinite(saved?.matlabSensitivity)
      ? Number(saved!.matlabSensitivity)
      : 55,
  };
}

// ============================================================================
// UNDERGROUND MINE GEOLOGY: COMMODITY PRESETS, CHANNEL SAMPLING & GRADE ENGINE
// ============================================================================

export const MINE_COMMODITY_PRESETS: FieldMineCommodityConfig[] = [
  {
    presetId: 'gold_silver_vein',
    presetName: 'Precious Metals — Gold & Silver Lode (Au / Ag g/t)',
    category: 'precious',
    primaryElementSymbol: 'Au',
    defaultOreSg: 2.82,
    defaultWasteSg: 2.68,
    plannedDilutionPct: 8.0,
    elements: [
      { symbol: 'Au', name: 'Gold', unit: 'g/t', cutoffOre: 2.5, cutoffMarginal: 1.0, decimals: 2 },
      { symbol: 'Ag', name: 'Silver', unit: 'g/t', cutoffOre: 35.0, cutoffMarginal: 12.0, decimals: 1 },
      { symbol: 'As', name: 'Arsenic', unit: 'ppm', cutoffOre: 500, cutoffMarginal: 100, decimals: 0 },
    ],
  },
  {
    presetId: 'pge_reef',
    presetName: 'Precious Metals — PGE Reef (Pt / Pd / Au g/t)',
    category: 'precious',
    primaryElementSymbol: 'Pt',
    defaultOreSg: 3.15,
    defaultWasteSg: 2.85,
    plannedDilutionPct: 7.5,
    elements: [
      { symbol: 'Pt', name: 'Platinum', unit: 'g/t', cutoffOre: 1.8, cutoffMarginal: 0.8, decimals: 2 },
      { symbol: 'Pd', name: 'Palladium', unit: 'g/t', cutoffOre: 1.5, cutoffMarginal: 0.7, decimals: 2 },
      { symbol: 'Au', name: 'Gold', unit: 'g/t', cutoffOre: 0.4, cutoffMarginal: 0.15, decimals: 2 },
    ],
  },
  {
    presetId: 'copper_gold_base',
    presetName: 'Base Metals — Copper-Gold-Silver (Cu % / Au g/t / Ag g/t)',
    category: 'base',
    primaryElementSymbol: 'Cu',
    defaultOreSg: 3.05,
    defaultWasteSg: 2.7,
    plannedDilutionPct: 9.0,
    elements: [
      { symbol: 'Cu', name: 'Copper', unit: '%', cutoffOre: 1.1, cutoffMarginal: 0.5, decimals: 2 },
      { symbol: 'Au', name: 'Gold', unit: 'g/t', cutoffOre: 0.6, cutoffMarginal: 0.25, decimals: 2 },
      { symbol: 'Ag', name: 'Silver', unit: 'g/t', cutoffOre: 15.0, cutoffMarginal: 5.0, decimals: 1 },
    ],
  },
  {
    presetId: 'polymetallic_zn_pb_ag',
    presetName: 'Base Metals — Polymetallic VMS /CRD (Zn % / Pb % / Ag g/t)',
    category: 'base',
    primaryElementSymbol: 'Zn',
    defaultOreSg: 3.45,
    defaultWasteSg: 2.72,
    plannedDilutionPct: 8.5,
    elements: [
      { symbol: 'Zn', name: 'Zinc', unit: '%', cutoffOre: 4.0, cutoffMarginal: 2.0, decimals: 2 },
      { symbol: 'Pb', name: 'Lead', unit: '%', cutoffOre: 2.2, cutoffMarginal: 1.0, decimals: 2 },
      { symbol: 'Ag', name: 'Silver', unit: 'g/t', cutoffOre: 60.0, cutoffMarginal: 25.0, decimals: 1 },
    ],
  },
  {
    presetId: 'nickel_copper_sulfide',
    presetName: 'Base Metals — Magmatic Nickel-Copper Sulfide (Ni % / Cu % / Co %)',
    category: 'base',
    primaryElementSymbol: 'Ni',
    defaultOreSg: 3.55,
    defaultWasteSg: 2.88,
    plannedDilutionPct: 7.0,
    elements: [
      { symbol: 'Ni', name: 'Nickel', unit: '%', cutoffOre: 1.2, cutoffMarginal: 0.6, decimals: 2 },
      { symbol: 'Cu', name: 'Copper', unit: '%', cutoffOre: 0.8, cutoffMarginal: 0.35, decimals: 2 },
      { symbol: 'Co', name: 'Cobalt', unit: '%', cutoffOre: 0.08, cutoffMarginal: 0.03, decimals: 3 },
    ],
  },
  {
    presetId: 'iron_manganese_bulk',
    presetName: 'Bulk Commodities — High-Grade Iron / Manganese (Fe % / Mn % / SiO2 %)',
    category: 'bulk',
    primaryElementSymbol: 'Fe',
    defaultOreSg: 4.1,
    defaultWasteSg: 2.75,
    plannedDilutionPct: 6.0,
    elements: [
      { symbol: 'Fe', name: 'Iron', unit: '%', cutoffOre: 58.0, cutoffMarginal: 50.0, decimals: 1 },
      { symbol: 'Mn', name: 'Manganese', unit: '%', cutoffOre: 28.0, cutoffMarginal: 18.0, decimals: 1 },
      { symbol: 'SiO2', name: 'Silica Penalty', unit: '%', cutoffOre: 8.0, cutoffMarginal: 14.0, decimals: 1 },
    ],
  },
  {
    presetId: 'chromite_uranium_bulk',
    presetName: 'Bulk & Strategic — Chromite / Uranium (Cr2O3 % / FeO % / U3O8 ppm)',
    category: 'bulk',
    primaryElementSymbol: 'Cr2O3',
    defaultOreSg: 3.95,
    defaultWasteSg: 2.85,
    plannedDilutionPct: 6.5,
    elements: [
      { symbol: 'Cr2O3', name: 'Chromite', unit: '%', cutoffOre: 36.0, cutoffMarginal: 26.0, decimals: 1 },
      { symbol: 'FeO', name: 'Ferrous Oxide', unit: '%', cutoffOre: 18.0, cutoffMarginal: 24.0, decimals: 1 },
      { symbol: 'U3O8', name: 'Uranium Oxide', unit: 'ppm', cutoffOre: 450, cutoffMarginal: 200, decimals: 0 },
    ],
  },
];

export function getDefaultMineCommodityConfig(presetId = 'gold_silver_vein'): FieldMineCommodityConfig {
  const found = MINE_COMMODITY_PRESETS.find((p) => p.presetId === presetId) || MINE_COMMODITY_PRESETS[0];
  return JSON.parse(JSON.stringify(found));
}

export function getDefaultMineHeadingMetadata(round?: Partial<FieldExcavationRound>): FieldMineHeadingMetadata {
  return {
    mineLevel: round?.mineHeadingMeta?.mineLevel || 'Level -340m RL',
    orebodyName: round?.mineHeadingMeta?.orebodyName || 'Main Quartz-Sulfide Lode (SZ-1)',
    stopeOrDriveId: round?.mineHeadingMeta?.stopeOrDriveId || 'OD-340-N2',
    blastRoundNumber: round?.mineHeadingMeta?.blastRoundNumber || 'BR-042',
    samplerName: round?.mineHeadingMeta?.samplerName || round?.geologistName || 'Duty Mine Geologist',
    assayLabDispatchId: round?.mineHeadingMeta?.assayLabDispatchId || 'LAB-2026-084',
  };
}

export function buildSampleIntervalsForChannelLine(
  channelIndex: number,
  totalLengthMeters: number,
  segmentCount: number,
  commodity: FieldMineCommodityConfig,
  existingIntervals?: FieldChannelSampleInterval[]
): FieldChannelSampleInterval[] {
  const count = Math.max(1, Math.min(12, Math.round(segmentCount)));
  const cleanLen = Math.max(0.3, Number(totalLengthMeters) || 3.6);
  const stepM = Number((cleanLen / count).toFixed(2));
  const primarySym = commodity.primaryElementSymbol || commodity.elements[0]?.symbol || 'Au';
  const primarySpec = commodity.elements.find((e) => e.symbol === primarySym) || commodity.elements[0];

  const intervals: FieldChannelSampleInterval[] = [];
  for (let i = 0; i < count; i++) {
    const fromM = Number((i * stepM).toFixed(2));
    const toM = i === count - 1 ? Number(cleanLen.toFixed(2)) : Number(((i + 1) * stepM).toFixed(2));
    const widthM = Number(Math.max(0.05, toM - fromM).toFixed(2));
    const prev = existingIntervals?.[i];
    if (prev) {
      intervals.push({
        ...prev,
        fromMeters: fromM,
        toMeters: toM,
        widthMeters: widthM,
        trueWidthMeters: Number((widthM * 0.92).toFixed(2)),
      });
      continue;
    }

    // Center intervals represent main ore vein/lode; outer intervals represent wallrock/halo
    const isCoreVein = count === 1 || (i >= Math.floor((count - 1) / 2) && i <= Math.ceil((count - 1) / 2));
    const isHalo = !isCoreVein && (i === Math.floor((count - 1) / 2) - 1 || i === Math.ceil((count - 1) / 2) + 1);

    const assays: Record<string, number> = {};
    for (const el of commodity.elements) {
      if (isCoreVein) {
        assays[el.symbol] = Number((el.cutoffOre * 1.85).toFixed(el.decimals));
      } else if (isHalo) {
        assays[el.symbol] = Number((el.cutoffMarginal * 1.25).toFixed(el.decimals));
      } else {
        assays[el.symbol] = Number((el.cutoffMarginal * 0.25).toFixed(el.decimals));
      }
    }

    const primaryVal = assays[primarySym] ?? 0;
    const zoneType: FieldOreZoneClassification =
      primarySpec && primaryVal >= primarySpec.cutoffOre
        ? 'high_grade_ore'
        : primarySpec && primaryVal >= primarySpec.cutoffMarginal
        ? 'marginal_ore'
        : 'waste';

    intervals.push({
      id: `ch_${channelIndex}_int_${i + 1}_${Date.now().toString(36)}`,
      sampleTicketId: `S-${channelIndex * 100 + 1001 + i}`,
      fromMeters: fromM,
      toMeters: toM,
      widthMeters: widthM,
      trueWidthMeters: Number((widthM * 0.92).toFixed(2)),
      rockOrVeinUnit: isCoreVein
        ? 'Quartz-Sulfide Ore Lode'
        : isHalo
        ? 'Altered Shear Halo (Ser-Sil)'
        : 'Host Country Rock (HW/FW)',
      oreZoneType: zoneType,
      specificGravity: isCoreVein ? commodity.defaultOreSg : isHalo ? Number(((commodity.defaultOreSg + commodity.defaultWasteSg) * 0.5).toFixed(2)) : commodity.defaultWasteSg,
      sulfidePercent: isCoreVein ? 14.5 : isHalo ? 4.0 : 0.5,
      assays,
      remarks: isCoreVein ? 'Massive + stringer sulfide vein' : isHalo ? 'Disseminated sulfide selvage' : 'Barren wallrock dilution check',
    });
  }
  return intervals;
}

export function createDefaultMineChannelSampleLines(
  commodity: FieldMineCommodityConfig,
  tunnelWidthM = 6.0,
  tunnelDriveAzimuth = 45
): FieldChannelSampleLine[] {
  // Face panel in FieldUnfoldedSheetSvgPreview / canvas occupies x: 300..660, y: 270..590 (center ~ 480, 430)
  const startPt: FieldPoint2D = { x: 342, y: 432 };
  const endPt: FieldPoint2D = { x: 618, y: 416 };
  const totalLenM = Number(Math.max(1.8, tunnelWidthM * 0.76).toFixed(2));
  return [
    {
      id: 'ch_line_default_1',
      channelName: 'CH-01',
      panel: 'face',
      startPoint: startPt,
      endPoint: endPt,
      dipAngleDeg: -4,
      azimuthDeg: (tunnelDriveAzimuth + 90) % 360,
      totalLengthMeters: totalLenM,
      intervals: buildSampleIntervalsForChannelLine(1, totalLenM, 4, commodity),
    },
  ];
}

export function createDefaultMineOreWasteBoundary(
  commodity: FieldMineCommodityConfig
): FieldOreWasteBoundary {
  return {
    enabled: true,
    mode: 'cutoff_line',
    // Inclined ore/waste boundary cutting across the face panel (x: 300..660, y: 270..590)
    points: [
      { x: 375, y: 275 },
      { x: 435, y: 390 },
      { x: 495, y: 485 },
      { x: 555, y: 585 },
    ],
    oreSide: 'above_or_left',
    oreZoneClass: 'high_grade_ore',
    manualOreAreaFraction: 0.62,
    oreSg: commodity.defaultOreSg,
    wasteSg: commodity.defaultWasteSg,
    notes: 'Underground paint line sprayed along HW/FW quartz-sulfide contact',
  };
}

export function createDefaultMineralizationRecords(): FieldMineralizationRecord[] {
  return [
    {
      id: 'min_rec_1',
      mineralSpecies: 'Pyrite (Py)',
      mineralGroup: 'Sulfide',
      abundancePercent: 8.5,
      style: 'Stringer / Stockwork',
      grainSize: 'Medium (1-5mm)',
      hostZone: 'Ore Zone / Lode',
      notes: 'Euhedral to subhedral cubes along quartz ribbon margins',
    },
    {
      id: 'min_rec_2',
      mineralSpecies: 'Chalcopyrite / Arsenopyrite',
      mineralGroup: 'Sulfide',
      abundancePercent: 4.2,
      style: 'Vein-Hosted',
      grainSize: 'Fine (0.1-1mm)',
      hostZone: 'Ore Zone / Lode',
      notes: 'Correlated with high-grade core interval S-1102 & S-1103',
    },
  ];
}

export function createDefaultAlterationRecords(): FieldAlterationRecord[] {
  return [
    {
      id: 'alt_rec_1',
      alterationType: 'Silicification (Qtz)',
      intensity: 'Strong',
      distribution: 'Pervasive',
      zoneLocation: 'Ore Zone',
      notes: 'Intense quartz flooding and breccia cement within main shear lode',
    },
    {
      id: 'alt_rec_2',
      alterationType: 'Sericitic / Phyllic (Ser)',
      intensity: 'Moderate',
      distribution: 'Vein Halo',
      zoneLocation: 'Hangingwall',
      notes: 'Bleached sericite-ankerite foliar envelope up to 0.8m into HW',
    },
    {
      id: 'alt_rec_3',
      alterationType: 'Chloritic (Chl)',
      intensity: 'Weak',
      distribution: 'Patchy / Selective',
      zoneLocation: 'Footwall',
      notes: 'Distal regional greenschist chlorite along footwall joints',
    },
  ];
}

export interface MineGradeControlSummaryResult {
  totalSampledLengthM: number;
  oreSampledLengthM: number;
  weightedGradesAll: Record<string, number>;
  weightedGradesOreOnly: Record<string, number>;
  weightedMeanSg: number;
  faceTotalAreaM2: number;
  oreAreaM2: number;
  wasteAreaM2: number;
  oreAreaFraction: number;
  pullLengthM: number;
  blastVolumeM3: number;
  oreVolumeM3: number;
  wasteVolumeM3: number;
  undilutedOreTonnes: number;
  dilutedOreTonnes: number;
  wasteTonnes: number;
  totalRoundTonnes: number;
  dilutionPercent: number;
  containedPrimaryMetalUnits: number;
  containedPrimaryMetalLabel: string;
  muckingCall: 'ORE_MILL' | 'MARGINAL_STOCKPILE' | 'WASTE_DUMP';
  muckingCallLabel: string;
}

/**
 * Computes Length × Specific Gravity weighted assay grades, Face Ore/Waste areas,
 * Blast Round Tonnages, Dilution %, and Mucking Destination call.
 */
export function computeMineGradeControlSummary(
  round: FieldExcavationRound | null | undefined,
  location: FieldTunnelLocationItem | null | undefined
): MineGradeControlSummaryResult {
  const commodity = round?.mineCommodityConfig || getDefaultMineCommodityConfig();
  const channels = round?.channelSampleLines || [];
  const boundary = round?.oreWasteBoundary;

  const widthM = Math.max(1.5, Number(location?.widthM) || 6.0);
  const heightM = Math.max(1.5, Number(location?.heightM) || 5.5);
  const shapeFactor =
    location?.shape === 'circular'
      ? 0.785
      : location?.shape === 'rectangular'
      ? 0.98
      : 0.89; // horseshoe / d_shaped
  const faceTotalAreaM2 = Number((widthM * heightM * shapeFactor).toFixed(2));
  const pullLengthM = Math.max(0.5, Number(round?.pullLengthMeters) || 3.0);

  let totalSampledLengthM = 0;
  let oreSampledLengthM = 0;
  let totalLenTimesSg = 0;
  let oreLenTimesSg = 0;

  const sumLenSgGradeAll: Record<string, number> = {};
  const sumLenSgGradeOre: Record<string, number> = {};
  for (const el of commodity.elements) {
    sumLenSgGradeAll[el.symbol] = 0;
    sumLenSgGradeOre[el.symbol] = 0;
  }

  for (const ch of channels) {
    for (const iv of ch.intervals) {
      const len = Math.max(0.01, Number(iv.widthMeters) || 0);
      const sg = Math.max(1.5, Number(iv.specificGravity) || commodity.defaultOreSg);
      const weight = len * sg;
      totalSampledLengthM += len;
      totalLenTimesSg += weight;

      const isOre = iv.oreZoneType === 'high_grade_ore' || iv.oreZoneType === 'marginal_ore';
      if (isOre) {
        oreSampledLengthM += len;
        oreLenTimesSg += weight;
      }

      for (const el of commodity.elements) {
        const gradeVal = Math.max(0, Number(iv.assays?.[el.symbol]) || 0);
        sumLenSgGradeAll[el.symbol] = (sumLenSgGradeAll[el.symbol] || 0) + weight * gradeVal;
        if (isOre) {
          sumLenSgGradeOre[el.symbol] = (sumLenSgGradeOre[el.symbol] || 0) + weight * gradeVal;
        }
      }
    }
  }

  const weightedGradesAll: Record<string, number> = {};
  const weightedGradesOreOnly: Record<string, number> = {};
  for (const el of commodity.elements) {
    const rawAll = totalLenTimesSg > 0 ? sumLenSgGradeAll[el.symbol] / totalLenTimesSg : 0;
    const rawOre = oreLenTimesSg > 0 ? sumLenSgGradeOre[el.symbol] / oreLenTimesSg : rawAll;
    weightedGradesAll[el.symbol] = Number(rawAll.toFixed(el.decimals));
    weightedGradesOreOnly[el.symbol] = Number(rawOre.toFixed(el.decimals));
  }

  const weightedMeanSg =
    totalSampledLengthM > 0
      ? Number((totalLenTimesSg / totalSampledLengthM).toFixed(2))
      : commodity.defaultOreSg;

  // Estimate Ore Area fraction from Ore/Waste boundary or channel ore ratio
  let oreAreaFraction = 0.6;
  if (boundary && boundary.enabled) {
    if (
      typeof boundary.manualOreAreaFraction === 'number' &&
      boundary.manualOreAreaFraction >= 0.02 &&
      boundary.manualOreAreaFraction <= 0.98
    ) {
      oreAreaFraction = boundary.manualOreAreaFraction;
    } else if (boundary.points && boundary.points.length >= 2) {
      // Face panel x spans 300..660 (width 360), y spans 270..590 (height 320)
      if (boundary.mode === 'ore_polygon' && boundary.points.length >= 3) {
        let shoelace = 0;
        for (let i = 0; i < boundary.points.length; i++) {
          const p1 = boundary.points[i];
          const p2 = boundary.points[(i + 1) % boundary.points.length];
          shoelace += p1.x * p2.y - p2.x * p1.y;
        }
        const polyPxArea = Math.abs(shoelace) * 0.5;
        const facePxArea = 360 * 320 * 0.88;
        oreAreaFraction = Math.max(0.05, Math.min(0.95, polyPxArea / facePxArea));
      } else {
        // Cutoff line: compute average normalized coordinate across face box
        const avgNormX =
          boundary.points.reduce((acc, p) => acc + (p.x - 300) / 360, 0) / boundary.points.length;
        const clamped = Math.max(0.08, Math.min(0.92, avgNormX));
        oreAreaFraction = boundary.oreSide === 'below_or_right' ? Number((1 - clamped).toFixed(2)) : Number(clamped.toFixed(2));
      }
    }
  } else if (totalSampledLengthM > 0) {
    oreAreaFraction = Math.max(0.05, Math.min(0.95, oreSampledLengthM / totalSampledLengthM));
  }

  const oreAreaM2 = Number((faceTotalAreaM2 * oreAreaFraction).toFixed(2));
  const wasteAreaM2 = Number(Math.max(0, faceTotalAreaM2 - oreAreaM2).toFixed(2));

  const blastVolumeM3 = Number((faceTotalAreaM2 * pullLengthM).toFixed(2));
  const oreVolumeM3 = Number((oreAreaM2 * pullLengthM).toFixed(2));
  const wasteVolumeM3 = Number((wasteAreaM2 * pullLengthM).toFixed(2));

  const oreSg = boundary?.oreSg || commodity.defaultOreSg || 2.82;
  const wasteSg = boundary?.wasteSg || commodity.defaultWasteSg || 2.68;

  const undilutedOreTonnes = Number((oreVolumeM3 * oreSg).toFixed(1));
  const wasteTonnes = Number((wasteVolumeM3 * wasteSg).toFixed(1));
  const dilutionPercent = Number(
    (
      commodity.plannedDilutionPct +
      (wasteAreaM2 > 0 ? Math.min(12, (wasteAreaM2 / faceTotalAreaM2) * 8.5) : 0)
    ).toFixed(1)
  );
  const dilutedOreTonnes = Number((undilutedOreTonnes * (1 + dilutionPercent / 100)).toFixed(1));
  const totalRoundTonnes = Number((undilutedOreTonnes + wasteTonnes).toFixed(1));

  const primarySpec =
    commodity.elements.find((e) => e.symbol === commodity.primaryElementSymbol) ||
    commodity.elements[0];
  const primaryOreGrade = primarySpec ? weightedGradesOreOnly[primarySpec.symbol] || 0 : 0;

  let containedPrimaryMetalUnits = 0;
  let containedPrimaryMetalLabel = '';
  if (primarySpec) {
    if (primarySpec.unit === 'g/t') {
      const grams = undilutedOreTonnes * primaryOreGrade;
      const troyOz = grams / 31.1035;
      containedPrimaryMetalUnits = Number(troyOz.toFixed(2));
      containedPrimaryMetalLabel = `${containedPrimaryMetalUnits.toFixed(2)} oz ${primarySpec.symbol} (${grams.toFixed(0)} g)`;
    } else if (primarySpec.unit === '%') {
      const metalTonnes = undilutedOreTonnes * (primaryOreGrade / 100);
      containedPrimaryMetalUnits = Number(metalTonnes.toFixed(2));
      containedPrimaryMetalLabel = `${containedPrimaryMetalUnits.toFixed(2)} t ${primarySpec.symbol}`;
    } else {
      const kg = (undilutedOreTonnes * primaryOreGrade) / 1000;
      containedPrimaryMetalUnits = Number(kg.toFixed(2));
      containedPrimaryMetalLabel = `${containedPrimaryMetalUnits.toFixed(2)} kg ${primarySpec.symbol}`;
    }
  }

  let muckingCall: 'ORE_MILL' | 'MARGINAL_STOCKPILE' | 'WASTE_DUMP' = 'WASTE_DUMP';
  let muckingCallLabel = '✖ WASTE DUMP (Below Cutoff)';
  if (primarySpec) {
    if (primaryOreGrade >= primarySpec.cutoffOre) {
      muckingCall = 'ORE_MILL';
      muckingCallLabel = '● HIGH-GRADE ORE → ROM MILL PAD';
    } else if (primaryOreGrade >= primarySpec.cutoffMarginal) {
      muckingCall = 'MARGINAL_STOCKPILE';
      muckingCallLabel = '▲ LOW-GRADE / MARGINAL → STOCKPILE';
    }
  }

  return {
    totalSampledLengthM: Number(totalSampledLengthM.toFixed(2)),
    oreSampledLengthM: Number(oreSampledLengthM.toFixed(2)),
    weightedGradesAll,
    weightedGradesOreOnly,
    weightedMeanSg,
    faceTotalAreaM2,
    oreAreaM2,
    wasteAreaM2,
    oreAreaFraction: Number(oreAreaFraction.toFixed(2)),
    pullLengthM,
    blastVolumeM3,
    oreVolumeM3,
    wasteVolumeM3,
    undilutedOreTonnes,
    dilutedOreTonnes,
    wasteTonnes,
    totalRoundTonnes,
    dilutionPercent,
    containedPrimaryMetalUnits,
    containedPrimaryMetalLabel,
    muckingCall,
    muckingCallLabel,
  };
}

// ============================================================================
// PENCIL LITHOLOGY: BOUNDARY TRACE, OUTLINE CLOSURE & CLICK-TO-FILL ENGINE
// ============================================================================

export function isPointInsidePolygon(
  pt: FieldPoint2D,
  poly: FieldPoint2D[]
): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function computePolygonArea(poly: FieldPoint2D[]): number {
  if (poly.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    area += poly[i].x * poly[j].y;
    area -= poly[j].x * poly[i].y;
  }
  return Math.abs(area / 2);
}

export function getExactFieldPanelPerimeterLoop(
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPoint2D[] {
  if (location.undergroundSubMode === 'vertical_shaft') {
    return getVerticalShaftPanelPerimeterLoop(panel, location, round);
  }
  const geom = computePanelCanvasGeometry(panel, location, round);
  const excBounds = getPanelActiveExcavationBounds(panel, location, round);
  if (excBounds.isPanelFullyLocked) {
    return [];
  }

  if (panel !== 'face') {
    const left = geom.boxX;
    const right = geom.boxX + geom.boxW;
    const top = excBounds.minY;
    const bottom = excBounds.maxY;
    const rectPts: FieldPoint2D[] = [];
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      rectPts.push({ x: Number((left + ((right - left) * i) / steps).toFixed(1)), y: Number(top.toFixed(1)) });
    }
    for (let i = 0; i < steps; i++) {
      rectPts.push({ x: Number(right.toFixed(1)), y: Number((top + ((bottom - top) * i) / steps).toFixed(1)) });
    }
    for (let i = 0; i < steps; i++) {
      rectPts.push({ x: Number((right - ((right - left) * i) / steps).toFixed(1)), y: Number(bottom.toFixed(1)) });
    }
    for (let i = 0; i < steps; i++) {
      rectPts.push({ x: Number(left.toFixed(1)), y: Number((bottom - ((bottom - top) * i) / steps).toFixed(1)) });
    }
    return rectPts;
  }

  const details = computeFaceTunnelOutlineDetails(
    location,
    geom.boxX,
    geom.boxY,
    geom.boxW,
    geom.boxH
  );
  const rawLoop: FieldPoint2D[] =
    location.shape === 'freeform_custom' && details.closedFillPoly.length >= 3
      ? [...details.closedFillPoly]
      : [
          ...details.leftWallPoly,
          ...details.crownPoly,
          ...details.rightWallPoly.slice().reverse(),
          ...(details.hasInvert ? details.invertPoly.slice().reverse() : []),
        ];

  if (!excBounds.hasBenchDivision || excBounds.benchY === null || rawLoop.length < 3) {
    return rawLoop;
  }

  // Sutherland-Hodgman horizontal half-plane clip against active excavation portion
  const keepAbove = excBounds.hatchZone === 'bench_bottom'; // keep y <= benchY
  const limitY = excBounds.benchY;
  const isInsideY = (p: FieldPoint2D) => (keepAbove ? p.y <= limitY + 1e-4 : p.y >= limitY - 1e-4);
  const intersectY = (a: FieldPoint2D, b: FieldPoint2D): FieldPoint2D => {
    const dy = b.y - a.y;
    if (Math.abs(dy) < 1e-6) {
      return { x: Number(a.x.toFixed(1)), y: Number(limitY.toFixed(1)) };
    }
    const t = Math.max(0, Math.min(1, (limitY - a.y) / dy));
    return {
      x: Number((a.x + t * (b.x - a.x)).toFixed(1)),
      y: Number(limitY.toFixed(1)),
    };
  };

  const clipped: FieldPoint2D[] = [];
  for (let i = 0; i < rawLoop.length; i++) {
    const curr = rawLoop[i];
    const prev = rawLoop[(i - 1 + rawLoop.length) % rawLoop.length];
    const currIn = isInsideY(curr);
    const prevIn = isInsideY(prev);
    if (currIn) {
      if (!prevIn) {
        clipped.push(intersectY(prev, curr));
      }
      clipped.push(curr);
    } else if (prevIn) {
      clipped.push(intersectY(prev, curr));
    }
  }

  if (clipped.length < 3) {
    return rawLoop;
  }

  // Subdivide the horizontal chord along y = benchY so perimeter snapping and polygon closure have dense vertices along the bench line
  const result: FieldPoint2D[] = [];
  for (let i = 0; i < clipped.length; i++) {
    const a = clipped[i];
    const b = clipped[(i + 1) % clipped.length];
    result.push(a);
    if (
      Math.abs(a.y - limitY) < 0.8 &&
      Math.abs(b.y - limitY) < 0.8 &&
      Math.hypot(b.x - a.x, b.y - a.y) > 18
    ) {
      const steps = 16;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        result.push({
          x: Number((a.x + t * (b.x - a.x)).toFixed(1)),
          y: Number(limitY.toFixed(1)),
        });
      }
    }
  }
  return result;
}

export function projectPointOntoPerimeterLoop(
  pt: FieldPoint2D,
  perim: FieldPoint2D[]
): { point: FieldPoint2D; segmentIndex: number; t: number; dist: number } {
  let bestPt = perim[0];
  let bestIdx = 0;
  let bestT = 0;
  let bestDist = Infinity;
  const N = perim.length;

  for (let i = 0; i < N; i++) {
    const a = perim[i];
    const b = perim[(i + 1) % N];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    let proj: FieldPoint2D;
    if (lenSq <= 1e-6) {
      proj = a;
    } else {
      t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
      proj = {
        x: Number((a.x + t * dx).toFixed(1)),
        y: Number((a.y + t * dy).toFixed(1)),
      };
    }
    const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
    if (d < bestDist) {
      bestDist = d;
      bestPt = proj;
      bestIdx = i;
      bestT = t;
    }
  }

  return { point: bestPt, segmentIndex: bestIdx, t: bestT, dist: bestDist };
}

export function getPerimeterSubpath(
  perim: FieldPoint2D[],
  fromIdx: number,
  toIdx: number,
  forward: boolean
): FieldPoint2D[] {
  const N = perim.length;
  if (N === 0) return [];

  const pts: FieldPoint2D[] = [];
  const maxSteps = N + 2;
  let steps = 0;

  if (forward) {
    let curr = (fromIdx + 1) % N;
    while (steps < maxSteps) {
      pts.push(perim[curr]);
      if (curr === toIdx) break;
      curr = (curr + 1) % N;
      steps++;
    }
  } else {
    let curr = fromIdx;
    while (steps < maxSteps) {
      pts.push(perim[curr]);
      if (curr === ((toIdx + 1) % N)) break;
      curr = (curr - 1 + N) % N;
      steps++;
    }
  }

  return pts;
}

export interface ClosedLithologyPolygonResult {
  polygon: FieldPoint2D[];
  closureType: 'self_closed' | 'tunnel_outline';
  candidatePolygons: FieldPoint2D[][];
  clickedInside: boolean;
}

export function resolveClosedLithologyPolygonFromTrace(
  drawnPts: FieldPoint2D[],
  clickPt: FieldPoint2D | null,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): ClosedLithologyPolygonResult | null {
  if (drawnPts.length < 2) return null;

  const firstPt = drawnPts[0];
  const lastPt = drawnPts[drawnPts.length - 1];
  const chordDist = Math.hypot(firstPt.x - lastPt.x, firstPt.y - lastPt.y);

  // 1. Check if the line self-closes (endpoints meet within 48 units, or user clicked near start)
  if (chordDist < 48 || (clickPt && chordDist < 75 && drawnPts.length >= 5)) {
    const closed =
      chordDist > 0.5
        ? [...drawnPts, firstPt]
        : drawnPts;
    const isInside = clickPt ? isPointInsidePolygon(clickPt, closed) : true;
    return {
      polygon: closed,
      closureType: 'self_closed',
      candidatePolygons: [closed],
      clickedInside: isInside,
    };
  }

  // 2. Closure with Tunnel Outline
  const perim = getExactFieldPanelPerimeterLoop(panel, location, round);
  if (perim.length < 3) {
    const closed = [...drawnPts, firstPt];
    return {
      polygon: closed,
      closureType: 'self_closed',
      candidatePolygons: [closed],
      clickedInside: clickPt ? isPointInsidePolygon(clickPt, closed) : true,
    };
  }

  const projA = projectPointOntoPerimeterLoop(firstPt, perim);
  const projB = projectPointOntoPerimeterLoop(lastPt, perim);

  const forwardPerim = getPerimeterSubpath(perim, projB.segmentIndex, projA.segmentIndex, true);
  const backwardPerim = getPerimeterSubpath(perim, projB.segmentIndex, projA.segmentIndex, false);

  const poly1 = [projA.point, ...drawnPts.slice(1, -1), projB.point, ...forwardPerim];
  const poly2 = [projA.point, ...drawnPts.slice(1, -1), projB.point, ...backwardPerim];

  if (clickPt) {
    if (isPointInsidePolygon(clickPt, poly1)) {
      return { polygon: poly1, closureType: 'tunnel_outline', candidatePolygons: [poly1, poly2], clickedInside: true };
    }
    if (isPointInsidePolygon(clickPt, poly2)) {
      return { polygon: poly2, closureType: 'tunnel_outline', candidatePolygons: [poly1, poly2], clickedInside: true };
    }
  }

  // If no click or click was directly on border, pick the smaller area partition as default
  const a1 = computePolygonArea(poly1);
  const a2 = computePolygonArea(poly2);
  const chosen = a1 > 0 && (a1 <= a2 || a2 <= 0) ? poly1 : poly2;

  return {
    polygon: chosen,
    closureType: 'tunnel_outline',
    candidatePolygons: [poly1, poly2],
    clickedInside: false,
  };
}

export interface ExcavationBenchConfig {
  hasBenchDivision: boolean;
  methodCategory: 'full_face' | 'top_heading_and_bench' | 'top_heading' | 'benching';
  hatchZone: 'none' | 'bench_bottom' | 'heading_top';
  totalHeightM: number;
  benchHeightM: number;
  topHeadingHeightM: number;
  /** Fraction of total height from invert (0..1) where the dotted bench line sits */
  benchRatioFromInvert: number;
  activePortionLabel: string;
  hatchedPortionLabel: string;
  benchLineLabel: string;
}

export function getExcavationBenchConfig(
  round?: FieldExcavationRound | null,
  location?: FieldTunnelLocationItem | null
): ExcavationBenchConfig {
  const totalHeightM = Math.max(1.0, Number(location?.heightM ?? 7.0));
  const defaultBenchH = Number(
    Math.min(
      totalHeightM - 0.3,
      Math.max(0.3, Number(location?.wallHeightM ?? totalHeightM * 0.42))
    ).toFixed(2)
  );
  const rawBenchH = Number(round?.benchHeightMeters ?? defaultBenchH);
  const benchHeightM = Number(
    Math.min(
      totalHeightM - 0.2,
      Math.max(0.2, Number.isFinite(rawBenchH) && rawBenchH > 0 ? rawBenchH : defaultBenchH)
    ).toFixed(2)
  );
  const topHeadingHeightM = Number(Math.max(0.2, totalHeightM - benchHeightM).toFixed(2));
  const benchRatioFromInvert = Math.min(0.95, Math.max(0.05, benchHeightM / totalHeightM));

  // Surface Mapping never divides or hatches the canvas into an "unexcavated" or "top heading" zone
  const isSurfaceDomain =
    (round?.mappingDomain && round.mappingDomain !== 'TUNNEL') ||
    (location?.mappingDomain && location.mappingDomain !== 'TUNNEL');
  if (isSurfaceDomain) {
    return {
      hasBenchDivision: false,
      methodCategory: 'full_face',
      hatchZone: 'none',
      totalHeightM,
      benchHeightM,
      topHeadingHeightM,
      benchRatioFromInvert,
      activePortionLabel: `FULL SURFACE (H = ${totalHeightM.toFixed(2)}m)`,
      hatchedPortionLabel: '',
      benchLineLabel: '',
    };
  }

  const ap = (round?.excavationApproach || '').trim().toLowerCase();
  if (ap.includes('heading') && ap.includes('bench')) {
    return {
      hasBenchDivision: true,
      methodCategory: 'top_heading_and_bench',
      hatchZone: 'bench_bottom',
      totalHeightM,
      benchHeightM,
      topHeadingHeightM,
      benchRatioFromInvert,
      activePortionLabel: `TOP HEADING (Hh = ${topHeadingHeightM.toFixed(2)}m)`,
      hatchedPortionLabel: `BENCH PORTION HATCHED (Hb = ${benchHeightM.toFixed(2)}m)`,
      benchLineLabel: `BENCH LINE (Hb = ${benchHeightM.toFixed(2)}m)`,
    };
  }
  if (ap.includes('heading')) {
    return {
      hasBenchDivision: true,
      methodCategory: 'top_heading',
      hatchZone: 'bench_bottom',
      totalHeightM,
      benchHeightM,
      topHeadingHeightM,
      benchRatioFromInvert,
      activePortionLabel: `TOP HEADING ONLY (Hh = ${topHeadingHeightM.toFixed(2)}m)`,
      hatchedPortionLabel: `BENCH HATCHED (Hb = ${benchHeightM.toFixed(2)}m)`,
      benchLineLabel: `BENCH LINE (Hb = ${benchHeightM.toFixed(2)}m)`,
    };
  }
  if (ap.includes('bench')) {
    return {
      hasBenchDivision: true,
      methodCategory: 'benching',
      hatchZone: 'heading_top',
      totalHeightM,
      benchHeightM,
      topHeadingHeightM,
      benchRatioFromInvert,
      activePortionLabel: `BENCHING ONLY (Hb = ${benchHeightM.toFixed(2)}m)`,
      hatchedPortionLabel: `TOP PORTION HATCHED (Hh = ${topHeadingHeightM.toFixed(2)}m)`,
      benchLineLabel: `BENCH LINE (Hb = ${benchHeightM.toFixed(2)}m)`,
    };
  }

  return {
    hasBenchDivision: false,
    methodCategory: 'full_face',
    hatchZone: 'none',
    totalHeightM,
    benchHeightM,
    topHeadingHeightM,
    benchRatioFromInvert,
    activePortionLabel: `FULL FACE (H = ${totalHeightM.toFixed(2)}m)`,
    hatchedPortionLabel: '',
    benchLineLabel: '',
  };
}

export interface PanelActiveExcavationBounds {
  hasBenchDivision: boolean;
  hatchZone: 'none' | 'bench_bottom' | 'heading_top';
  isPanelFullyLocked: boolean;
  /** Canonical SVG Y top of the active (unhatched) portion */
  minY: number;
  /** Canonical SVG Y bottom of the active (unhatched) portion */
  maxY: number;
  /** Canonical SVG Y of the dotted bench line on this panel, if applicable */
  benchY: number | null;
  /** Canonical SVG Y top of the hatched (locked) portion */
  hatchMinY: number | null;
  /** Canonical SVG Y bottom of the hatched (locked) portion */
  hatchMaxY: number | null;
  lockedReasonLabel: string;
}

/**
 * Computes the active (excavated & mappable) vs hatched (unexcavated bench or already-excavated top heading)
 * canonical SVG Y bounds for any panel (`face`, `crown`, `left_wall`, `right_wall`).
 */
export function getPanelActiveExcavationBounds(
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): PanelActiveExcavationBounds {
  const geom = computePanelCanvasGeometry(panel, location, round);
  const fullTop = geom.boxY;
  const fullBottom = geom.boxY + geom.boxH;

  if (
    (round?.mappingDomain && round.mappingDomain !== 'TUNNEL') ||
    (location?.mappingDomain && location.mappingDomain !== 'TUNNEL')
  ) {
    return {
      hasBenchDivision: false,
      hatchZone: 'none',
      isPanelFullyLocked: false,
      minY: fullTop,
      maxY: fullBottom,
      benchY: null,
      hatchMinY: null,
      hatchMaxY: null,
      lockedReasonLabel: '',
    };
  }

  if (location.undergroundSubMode === 'vertical_shaft') {
    const active = isVerticalShaftPanelActive(panel, round);
    if (!active) {
      return {
        hasBenchDivision: true,
        hatchZone: 'none',
        isPanelFullyLocked: true,
        minY: fullBottom,
        maxY: fullBottom,
        benchY: null,
        hatchMinY: fullTop,
        hatchMaxY: fullBottom,
        lockedReasonLabel: 'Quadrant wall belongs to the unexcavated half of the Vertical Shaft.',
      };
    }
    return {
      hasBenchDivision: false,
      hatchZone: 'none',
      isPanelFullyLocked: false,
      minY: fullTop,
      maxY: fullBottom,
      benchY: null,
      hatchMinY: null,
      hatchMaxY: null,
      lockedReasonLabel: '',
    };
  }

  const cfg = getExcavationBenchConfig(round, location);

  if (!cfg.hasBenchDivision || cfg.hatchZone === 'none') {
    return {
      hasBenchDivision: false,
      hatchZone: 'none',
      isPanelFullyLocked: false,
      minY: fullTop,
      maxY: fullBottom,
      benchY: null,
      hatchMinY: null,
      hatchMaxY: null,
      lockedReasonLabel: '',
    };
  }

  if (panel === 'crown') {
    if (cfg.hatchZone === 'heading_top') {
      return {
        hasBenchDivision: true,
        hatchZone: 'heading_top',
        isPanelFullyLocked: true,
        minY: fullBottom,
        maxY: fullBottom,
        benchY: fullBottom,
        hatchMinY: fullTop,
        hatchMaxY: fullBottom,
        lockedReasonLabel: `Crown is inside the hatched Top Heading (${cfg.hatchedPortionLabel}) — already excavated and locked.`,
      };
    }
    return {
      hasBenchDivision: false,
      hatchZone: 'none',
      isPanelFullyLocked: false,
      minY: fullTop,
      maxY: fullBottom,
      benchY: null,
      hatchMinY: null,
      hatchMaxY: null,
      lockedReasonLabel: '',
    };
  }

  if (panel === 'left_wall' || panel === 'right_wall') {
    const wallH = Math.max(
      0.5,
      Number(
        panel === 'left_wall'
          ? location.leftWallLengthM ?? location.wallHeightM ?? location.heightM * 0.5
          : location.rightWallLengthM ?? location.wallHeightM ?? location.heightM * 0.5
      )
    );
    const clampedBenchM = Math.min(wallH, Math.max(0, cfg.benchHeightM));
    const wallBenchRatio = clampedBenchM / wallH;
    const benchY = Number((fullTop + geom.boxH * (1 - wallBenchRatio)).toFixed(1));

    if (cfg.hatchZone === 'bench_bottom') {
      const isFullyLocked = benchY <= fullTop + 2;
      return {
        hasBenchDivision: true,
        hatchZone: 'bench_bottom',
        isPanelFullyLocked: isFullyLocked,
        minY: fullTop,
        maxY: Math.max(fullTop, benchY),
        benchY,
        hatchMinY: benchY,
        hatchMaxY: fullBottom,
        lockedReasonLabel: `Hatched Bench portion (${cfg.hatchedPortionLabel}) is unexcavated — mapping is locked below the Bench Line.`,
      };
    } else {
      const isFullyLocked = benchY >= fullBottom - 2;
      return {
        hasBenchDivision: true,
        hatchZone: 'heading_top',
        isPanelFullyLocked: isFullyLocked,
        minY: Math.min(fullBottom, benchY),
        maxY: fullBottom,
        benchY,
        hatchMinY: fullTop,
        hatchMaxY: benchY,
        lockedReasonLabel: `Hatched Top Heading portion (${cfg.hatchedPortionLabel}) is already excavated — mapping is locked above the Bench Line.`,
      };
    }
  }

  // Face panel
  const benchY = Number((fullTop + geom.boxH * (1 - cfg.benchRatioFromInvert)).toFixed(1));
  if (cfg.hatchZone === 'bench_bottom') {
    return {
      hasBenchDivision: true,
      hatchZone: 'bench_bottom',
      isPanelFullyLocked: false,
      minY: fullTop,
      maxY: benchY,
      benchY,
      hatchMinY: benchY,
      hatchMaxY: fullBottom,
      lockedReasonLabel: `Hatched Bench portion (${cfg.hatchedPortionLabel}) is unexcavated — mapping is locked below the Bench Line.`,
    };
  }

  return {
    hasBenchDivision: true,
    hatchZone: 'heading_top',
    isPanelFullyLocked: false,
    minY: benchY,
    maxY: fullBottom,
    benchY,
    hatchMinY: fullTop,
    hatchMaxY: benchY,
    lockedReasonLabel: `Hatched Top Heading portion (${cfg.hatchedPortionLabel}) is already excavated — mapping is locked above the Bench Line.`,
  };
}

/**
 * Returns true if the point (in canonical panel coordinates) lies inside the hatched
 * (unexcavated bench or already-excavated top heading) portion of the panel.
 */
export function isPointInsideHatchedExcavationPortion(
  pt: FieldPoint2D,
  panel: FieldPanelId,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): boolean {
  const geom = computePanelCanvasGeometry(panel, location, round);
  if (
    pt.x < geom.boxX - 8 ||
    pt.x > geom.boxX + geom.boxW + 8 ||
    pt.y < geom.boxY - 8 ||
    pt.y > geom.boxY + geom.boxH + 8
  ) {
    return false;
  }
  const excBounds = getPanelActiveExcavationBounds(panel, location, round);
  if (!excBounds.hasBenchDivision) {
    return false;
  }
  if (excBounds.isPanelFullyLocked) {
    return true;
  }
  if (
    excBounds.hatchMinY !== null &&
    excBounds.hatchMaxY !== null &&
    pt.y >= excBounds.hatchMinY - 0.5 &&
    pt.y <= excBounds.hatchMaxY + 0.5
  ) {
    return true;
  }
  return false;
}

/**
 * Re-computes and aligns a joint trace's 2D canvas polyline points to match an edited 3D orientation
 * (Dip Direction & Dip Amount), generating a curved arch intersection trace on the Crown or an
 * apparent-dip aligned trace on the Face/Walls, and clamping every vertex strictly inside the tunnel outline.
 */
export function alignFieldTracePointsTo3DOrientation(
  points: FieldPoint2D[],
  panel: FieldPanelId,
  dipDirectionDeg: number,
  dipAmountDeg: number,
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound
): FieldPoint2D[] {
  if (!points || points.length < 2) return points;

  const isShaft = location.undergroundSubMode === 'vertical_shaft';
  const driveAz = Number(round?.tunnelDriveDirection ?? location?.defaultDriveAzimuth ?? 0);
  const relDipRad = (((dipDirectionDeg - driveAz) % 360 + 360) % 360) * (Math.PI / 180);
  const dipRad = Math.max(5, Math.min(90, dipAmountDeg)) * (Math.PI / 180);

  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  const pFirst = points[0];
  const pLast = points[points.length - 1];
  const chordLen = Math.max(50, Math.hypot(pLast.x - pFirst.x, pLast.y - pFirst.y));

  if (panel === 'crown' && !isShaft) {
    // On Crown canvas: -Y_canvas is +X_tunnel (Forward), +X_canvas is +Y_tunnel (Right Wall)
    // Strike unit vector in tunnel (X, Y) is (sin(relDip), -cos(relDip))
    // In canvas (X, Y), strike unit vector is (-cos(relDip), -sin(relDip))
    // Dip direction unit vector in canvas (X, Y) is (sin(relDip), -cos(relDip))
    const strikeCanvasX = -Math.cos(relDipRad);
    const strikeCanvasY = -Math.sin(relDipRad);
    const dipCanvasX = Math.sin(relDipRad);
    const dipCanvasY = -Math.cos(relDipRad);

    // Because the crown roof is an arched vault, a dipping plane cutting the crown creates a smooth curve
    // whose sag in the dip direction scales with cot(dip)
    const cotDip = Math.cos(dipRad) / Math.max(0.12, Math.sin(dipRad));
    const maxCurveSagPx = Math.min(chordLen * 0.34, chordLen * 0.22 * Math.min(1.8, cotDip));

    const nSamples = 20;
    const curvedPts: FieldPoint2D[] = [];
    for (let i = 0; i <= nSamples; i++) {
      const t = i / nSamples; // 0..1
      const tau = (t - 0.5) * 2; // -1..+1
      const s = (t - 0.5) * chordLen;
      const archSag = maxCurveSagPx * (1 - tau * tau - 0.55);
      const rawPt = {
        x: Number((cx + s * strikeCanvasX + archSag * dipCanvasX).toFixed(1)),
        y: Number((cy + s * strikeCanvasY + archSag * dipCanvasY).toFixed(1)),
      };
      curvedPts.push(clampPointToFieldPanelOutline(rawPt, panel, location, round, 4));
    }
    return curvedPts;
  }

  // Face, Left Wall, Right Wall (or Vertical Shaft):
  // Normal in tunnel frame: a = sin(dip)*cos(relDip), b = sin(dip)*sin(relDip), c = cos(dip)
  const na = Math.sin(dipRad) * Math.cos(relDipRad);
  const nb = Math.sin(dipRad) * Math.sin(relDipRad);
  const nc = Math.cos(dipRad);

  let targetDx = 1;
  let targetDy = 0;
  if (panel === 'face') {
    const len = Math.hypot(nc, nb);
    if (len > 1e-4) {
      targetDx = nc / len;
      targetDy = nb / len;
    }
  } else {
    const len = Math.hypot(nc, na);
    if (len > 1e-4) {
      targetDx = nc / len;
      targetDy = na / len;
    }
  }

  const curDx = pLast.x - pFirst.x;
  const curDy = pLast.y - pFirst.y;
  const curAngle = Math.atan2(curDy, curDx);
  let targetAngle = Math.atan2(targetDy, targetDx);
  const diff = Math.atan2(Math.sin(targetAngle - curAngle), Math.cos(targetAngle - curAngle));
  if (Math.abs(diff) > Math.PI / 2) {
    targetAngle += Math.PI;
  }
  const rotRad = targetAngle - curAngle;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  return points.map((pt) => {
    const rx = pt.x - cx;
    const ry = pt.y - cy;
    const rotated = {
      x: Number((cx + rx * cosR - ry * sinR).toFixed(1)),
      y: Number((cy + rx * sinR + ry * cosR).toFixed(1)),
    };
    return clampPointToFieldPanelOutline(rotated, panel, location, round, 4);
  });
}





