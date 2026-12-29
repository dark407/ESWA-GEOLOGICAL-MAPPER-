import React, { useRef, useState } from 'react';
import {
  buildDipSurfaceOutlineAndCentroid,
  buildSmoothSvgPath,
  computeCrownLengthMeters,
  computeDisplayPanelGeometry,
  computeFaceTunnelOutlineDetails,
  computePanelCanvasGeometry,
  computePanelOrientationReferenceMeta,
  computePaylinePolygon,
  computeTraceInlineLabelPlacements,
  computeTraceScreenDipTickVector,
  FIELD_JOINT_GROUP_COLORS,
  FIELD_JOINT_SET_IDS,
  FIELD_LITHOLOGY_CATALOG,
  FieldDipPlaneSurface,
  FieldExcavationRound,
  FieldJointGroupingId,
  FieldLithologyStroke,
  FieldPanelId,
  FieldJointTrace,
  FieldPoint2D,
  FieldRememberedRockItem,
  FieldStructuralFeature,
  FieldTransformStageMode,
  FieldTunnelLocationItem,
  FieldWaterCondition,
  FieldWaterMark,
  getExcavationBenchConfig,
  getPanelActiveExcavationBounds,
  pruneFullyErasedLithologyStrokes,
  resolveRockDisplayInfo,
} from '../engine/fieldMappingEngine';
import {
  Compass,
} from 'lucide-react';
import {
  getTunnelRelativeDirectionLabel,
  calculatePlaneSurfaceIntersections,
  constructJointPlane,
  deriveAnchorPointFromPoints,
  calculateSurfaceApparentTraceAngles,
  computeRoofArchArcLengthTable,
  TunnelSpatialGeometry,
} from '../engine/joint3DInspectorEngine';
import { getSurfacePanelLabelMap } from '../engine/surfaceMappingEngine';
import {
  VERTICAL_SHAFT_QUADRANT_META_MAP,
  computeVerticalShaftCircumferenceBreakdown,
  getActiveVerticalShaftPanels,
  getVerticalShaftAdjacentWallLabels,
  isVerticalShaftCenterMedianPanel,
  isVerticalShaftLocation,
  normalizeVerticalShaftCenterMedianStatus,
  normalizeVerticalShaftExcavationApproach,
  normalizeVerticalShaftHalfSide,
} from '../engine/verticalShaftEngine';

/**
 * Pure IS 7422-2 / 7422-3 / 7422-4 SVG Pattern Builder shared by canvas/report <defs>
 * and inline selector preview swatches.
 */
export const buildIs7422RockPatternDef = (
  patId: string,
  domId: string,
  rawDensity: number,
  bg: string,
  angleDeg: number = 0,
  extraPatternTransform?: string
) => {
  const clampedDensity = Math.max(25, Math.min(220, rawDensity || 85));
  const s = Number((100 / clampedDensity).toFixed(3));
  const sc = (val: number) => Number((val * s).toFixed(2));

  const buildPatternNode = () => {
    switch (patId) {
      case 'quartzite': {
        // IS 7422-4: Interlocking quartz grain stipple & metamorphic cross-ticks (+)
        const w = sc(48);
        const h = sc(44);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <circle cx={sc(8)} cy={sc(8)} r="1.25" fill="#0f172a" />
            <circle cx={sc(24)} cy={sc(6)} r="1.15" fill="#0f172a" />
            <circle cx={sc(40)} cy={sc(10)} r="1.25" fill="#0f172a" />
            <circle cx={sc(16)} cy={sc(22)} r="1.2" fill="#0f172a" />
            <circle cx={sc(44)} cy={sc(24)} r="1.15" fill="#0f172a" />
            <circle cx={sc(6)} cy={sc(34)} r="1.2" fill="#0f172a" />
            <circle cx={sc(26)} cy={sc(36)} r="1.25" fill="#0f172a" />
            <circle cx={sc(38)} cy={sc(39)} r="1.15" fill="#0f172a" />
            <path
              d={`M${sc(14) - 3.6} ${sc(13)} L${sc(14) + 3.6} ${sc(13)} M${sc(14)} ${sc(13) - 3.6} L${sc(14)} ${sc(13) + 3.6}`}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <path
              d={`M${sc(33) - 3.6} ${sc(27)} L${sc(33) + 3.6} ${sc(27)} M${sc(33)} ${sc(27) - 3.6} L${sc(33)} ${sc(27) + 3.6}`}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </pattern>
        );
      }
      case 'phyllite': {
        // IS 7422-4: Fine continuous crenulated / wavy phyllitic cleavage curves
        const w = sc(48);
        const h = sc(32);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <path
              d={`M0 ${sc(6)} Q ${sc(6)} ${sc(2.5)}, ${sc(12)} ${sc(6)} T ${sc(24)} ${sc(6)} T ${sc(36)} ${sc(6)} T ${w} ${sc(6)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
            />
            <path
              d={`M0 ${sc(16)} Q ${sc(6)} ${sc(19.5)}, ${sc(12)} ${sc(16)} T ${sc(24)} ${sc(16)} T ${sc(36)} ${sc(16)} T ${w} ${sc(16)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
            />
            <path
              d={`M0 ${sc(26)} Q ${sc(6)} ${sc(22.5)}, ${sc(12)} ${sc(26)} T ${sc(24)} ${sc(26)} T ${sc(36)} ${sc(26)} T ${w} ${sc(26)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
            />
          </pattern>
        );
      }
      case 'schist': {
        // IS 7422-4: Continuous undulating schistosity lines & fusiform mica lenses
        const w = sc(56);
        const h = sc(36);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <path
              d={`M0 ${sc(9)} C ${sc(14)} ${sc(3)}, ${sc(28)} ${sc(15)}, ${w} ${sc(9)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.35"
            />
            <path
              d={`M0 ${sc(27)} C ${sc(14)} ${sc(21)}, ${sc(28)} ${sc(33)}, ${w} ${sc(27)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.35"
            />
            <path
              d={`M${sc(10)} ${sc(18)} Q ${sc(17)} ${sc(14.5)}, ${sc(24)} ${sc(18)} Q ${sc(17)} ${sc(21.5)}, ${sc(10)} ${sc(18)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
            />
            <path
              d={`M${sc(36)} ${sc(18)} Q ${sc(43)} ${sc(14.5)}, ${sc(50)} ${sc(18)} Q ${sc(43)} ${sc(21.5)}, ${sc(36)} ${sc(18)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
            />
          </pattern>
        );
      }
      case 'gneiss': {
        // IS 7422-4: Alternating gneissic leucosome/melanosome bands & feldspar augen
        const w = sc(60);
        const h = sc(40);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            {/* Melanosome heavy foliation bands */}
            <path
              d={`M0 ${sc(8)} Q ${sc(15)} ${sc(5)}, ${sc(30)} ${sc(8)} T ${w} ${sc(8)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.9"
            />
            <path
              d={`M0 ${sc(32)} Q ${sc(15)} ${sc(35)}, ${sc(30)} ${sc(32)} T ${w} ${sc(32)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.9"
            />
            {/* Dashed leucosome streaks + pinched augen lens */}
            <line x1={sc(3)} y1={sc(20)} x2={sc(18)} y2={sc(20)} stroke="#0f172a" strokeWidth="1.2" />
            <path
              d={`M${sc(21)} ${sc(20)} Q ${sc(30)} ${sc(14)}, ${sc(39)} ${sc(20)} Q ${sc(30)} ${sc(26)}, ${sc(21)} ${sc(20)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <line x1={sc(42)} y1={sc(20)} x2={sc(57)} y2={sc(20)} stroke="#0f172a" strokeWidth="1.2" />
          </pattern>
        );
      }
      case 'granite': {
        // IS 7422-2: Massive plutonic isotropic "+" and randomly oriented cross-ticks
        const w = sc(48);
        const h = sc(48);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <g transform={`translate(${sc(12)}, ${sc(12)})`}>
              <path d="M-4 0 L4 0 M0 -4 L0 4" stroke="#0f172a" strokeWidth="1.35" />
            </g>
            <g transform={`translate(${sc(36)}, ${sc(13)}) rotate(32)`}>
              <path d="M-3.8 0 L3.8 0 M0 -3.8 L0 3.8" stroke="#0f172a" strokeWidth="1.25" />
            </g>
            <g transform={`translate(${sc(13)}, ${sc(36)}) rotate(-26)`}>
              <path d="M-3.8 0 L3.8 0 M0 -3.8 L0 3.8" stroke="#0f172a" strokeWidth="1.25" />
            </g>
            <g transform={`translate(${sc(36)}, ${sc(36)}) rotate(12)`}>
              <path d="M-4 0 L4 0 M0 -4 L0 4" stroke="#0f172a" strokeWidth="1.35" />
            </g>
          </pattern>
        );
      }
      case 'basalt': {
        // IS 7422-2: Fine volcanic "v" / inverted-"v" crow-foot ticks & vesicular specks
        const w = sc(46);
        const h = sc(42);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <path
              d={`M${sc(11) - 3.6} ${sc(12) - 2.6} L${sc(11)} ${sc(12) + 3} L${sc(11) + 3.6} ${sc(12) - 2.6}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.3"
            />
            <path
              d={`M${sc(34) - 3.6} ${sc(12) + 2.6} L${sc(34)} ${sc(12) - 3} L${sc(34) + 3.6} ${sc(12) + 2.6}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.3"
            />
            <path
              d={`M${sc(11) - 3.4} ${sc(32) + 2.6} L${sc(11)} ${sc(32) - 2.8} L${sc(11) + 3.4} ${sc(32) + 2.6}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <path
              d={`M${sc(35) - 3.6} ${sc(32) - 2.6} L${sc(35)} ${sc(32) + 3} L${sc(35) + 3.6} ${sc(32) - 2.6}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.3"
            />
            <circle cx={sc(23)} cy={sc(22)} r="1.45" fill="none" stroke="#0f172a" strokeWidth="1.05" />
          </pattern>
        );
      }
      case 'dolerite': {
        // IS 7422-2: Hypabyssal interlocking ophitic lath triangles & plagioclase bars
        const w = sc(48);
        const h = sc(44);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <polygon
              points={`${sc(13)},${sc(12) - 4.2} ${sc(13) - 4.4},${sc(12) + 3.4} ${sc(13) + 4.4},${sc(12) + 3.4}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <polygon
              points={`${sc(36)},${sc(32) + 4.2} ${sc(36) - 4.4},${sc(32) - 3.4} ${sc(36) + 4.4},${sc(32) - 3.4}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <line x1={sc(30)} y1={sc(10)} x2={sc(41)} y2={sc(16)} stroke="#0f172a" strokeWidth="1.25" />
            <line x1={sc(38)} y1={sc(8)} x2={sc(33)} y2={sc(18)} stroke="#0f172a" strokeWidth="1.15" />
            <line x1={sc(8)} y1={sc(34)} x2={sc(19)} y2={sc(29)} stroke="#0f172a" strokeWidth="1.25" />
            <line x1={sc(12)} y1={sc(27)} x2={sc(16)} y2={sc(37)} stroke="#0f172a" strokeWidth="1.15" />
          </pattern>
        );
      }
      case 'shale': {
        // IS 7422-3: Closely spaced staggered horizontal fissile bedding dashes
        const w = sc(48);
        const h = sc(28);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1={sc(2)} y1={sc(5)} x2={sc(18)} y2={sc(5)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(26)} y1={sc(5)} x2={sc(44)} y2={sc(5)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(13)} y1={sc(14)} x2={sc(31)} y2={sc(14)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(38)} y1={sc(14)} x2={w} y2={sc(14)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={0} y1={sc(14)} x2={sc(6)} y2={sc(14)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(4)} y1={sc(23)} x2={sc(20)} y2={sc(23)} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(28)} y1={sc(23)} x2={sc(45)} y2={sc(23)} stroke="#0f172a" strokeWidth="1.2" />
          </pattern>
        );
      }
      case 'limestone': {
        // IS 7422-3: Continuous bedded carbonate brickwork masonry courses
        const w = sc(56);
        const h = sc(32);
        const halfH = sc(16);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1="0" y1={halfH} x2={w} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1="0" y1={h} x2={w} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(14)} y1="0" x2={sc(14)} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(42)} y1="0" x2={sc(42)} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(28)} y1={halfH} x2={sc(28)} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={w} y1={halfH} x2={w} y2={h} stroke="#0f172a" strokeWidth="1.2" />
          </pattern>
        );
      }
      case 'dolomite': {
        // IS 7422-3: Continuous bedded carbonate brickwork with slanted 65° dolomitic joints
        const w = sc(56);
        const h = sc(32);
        const halfH = sc(16);
        const slant = sc(7.4);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1="0" y1={halfH} x2={w} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1="0" y1={h} x2={w} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(18)} y1="0" x2={sc(18) - slant} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(46)} y1="0" x2={sc(46) - slant} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(32)} y1={halfH} x2={sc(32) - slant} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(4)} y1={halfH} x2={sc(4) - slant} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={w + sc(4)} y1={halfH} x2={w + sc(4) - slant} y2={h} stroke="#0f172a" strokeWidth="1.2" />
          </pattern>
        );
      }
      case 'slate': {
        // IS 7422-4: Continuous closely-spaced parallel slaty cleavage lines with cross-slips
        const w = sc(48);
        const h = sc(30);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1="0" y1={sc(7)} x2={w} y2={sc(7)} stroke="#0f172a" strokeWidth="1.15" />
            <line x1="0" y1={sc(17)} x2={w} y2={sc(17)} stroke="#0f172a" strokeWidth="1.15" />
            <line x1="0" y1={sc(27)} x2={w} y2={sc(27)} stroke="#0f172a" strokeWidth="1.15" />
            <line x1={sc(12)} y1={sc(7)} x2={sc(16)} y2={sc(2.5)} stroke="#0f172a" strokeWidth="1.05" />
            <line x1={sc(34)} y1={sc(17)} x2={sc(38)} y2={sc(12.5)} stroke="#0f172a" strokeWidth="1.05" />
            <line x1={sc(20)} y1={sc(27)} x2={sc(24)} y2={sc(22.5)} stroke="#0f172a" strokeWidth="1.05" />
          </pattern>
        );
      }
      case 'amphibolite': {
        // IS 7422-4: Hornblende 120°/60° diamond cleavage prisms & nematoblastic needles
        const w = sc(54);
        const h = sc(42);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <polygon
              points={`${sc(15)},${sc(12) - 4.5} ${sc(15) + 7.5},${sc(12)} ${sc(15)},${sc(12) + 4.5} ${sc(15) - 7.5},${sc(12)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <line x1={sc(15) - 7.5} y1={sc(12)} x2={sc(15) + 7.5} y2={sc(12)} stroke="#0f172a" strokeWidth="1.0" />
            <polygon
              points={`${sc(41)},${sc(31) - 4.5} ${sc(41) + 7.5},${sc(31)} ${sc(41)},${sc(31) + 4.5} ${sc(41) - 7.5},${sc(31)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.25"
            />
            <line x1={sc(41) - 7.5} y1={sc(31)} x2={sc(41) + 7.5} y2={sc(31)} stroke="#0f172a" strokeWidth="1.0" />
            <line x1={sc(34)} y1={sc(11)} x2={sc(48)} y2={sc(11)} stroke="#0f172a" strokeWidth="1.25" />
            <line x1={sc(8)} y1={sc(31)} x2={sc(22)} y2={sc(31)} stroke="#0f172a" strokeWidth="1.25" />
          </pattern>
        );
      }
      case 'marble': {
        // IS 7422-4: Interlocking granoblastic carbonate brickwork blocks with calcite twin diagonals
        const w = sc(56);
        const h = sc(34);
        const halfH = sc(17);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1="0" y1={halfH} x2={w} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1="0" y1={h} x2={w} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(14)} y1="0" x2={sc(14)} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(42)} y1="0" x2={sc(42)} y2={halfH} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={sc(28)} y1={halfH} x2={sc(28)} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            <line x1={w} y1={halfH} x2={w} y2={h} stroke="#0f172a" strokeWidth="1.2" />
            {/* Calcite twin-lamellae diagonals inside blocks */}
            <line x1={sc(21)} y1={halfH} x2={sc(35)} y2="0" stroke="#0f172a" strokeWidth="1.0" />
            <line x1={sc(7)} y1={h} x2={sc(21)} y2={halfH} stroke="#0f172a" strokeWidth="1.0" />
            <line x1={sc(35)} y1={h} x2={sc(49)} y2={halfH} stroke="#0f172a" strokeWidth="1.0" />
          </pattern>
        );
      }
      case 'migmatite': {
        // IS 7422-4: Ptygmatic folded leucosome S-waves & granitic "+" symbols
        const w = sc(58);
        const h = sc(44);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <path
              d={`M${sc(6)} ${sc(14)} C ${sc(14)} ${sc(3)}, ${sc(22)} ${sc(25)}, ${sc(30)} ${sc(14)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.3"
            />
            <path
              d={`M${sc(26)} ${sc(34)} C ${sc(34)} ${sc(23)}, ${sc(42)} ${sc(45)}, ${sc(50)} ${sc(34)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.3"
            />
            <line x1={sc(4)} y1={sc(34)} x2={sc(18)} y2={sc(34)} stroke="#0f172a" strokeWidth="1.5" />
            <path
              d={`M${sc(44) - 3.6} ${sc(14)} L${sc(44) + 3.6} ${sc(14)} M${sc(44)} ${sc(14) - 3.6} L${sc(44)} ${sc(14) + 3.6}`}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </pattern>
        );
      }
      case 'conglomerate': {
        // IS 7422-3: Rounded pebble/cobble clasts within sandy matrix stipple
        const w = sc(56);
        const h = sc(46);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <ellipse cx={sc(15)} cy={sc(13)} rx="6.2" ry="4.2" fill="none" stroke="#0f172a" strokeWidth="1.25" />
            <ellipse cx={sc(42)} cy={sc(16)} rx="4.4" ry="3.2" fill="none" stroke="#0f172a" strokeWidth="1.2" />
            <ellipse cx={sc(35)} cy={sc(34)} rx="6.5" ry="4.3" fill="none" stroke="#0f172a" strokeWidth="1.25" />
            <circle cx={sc(12)} cy={sc(34)} r="2.8" fill="none" stroke="#0f172a" strokeWidth="1.15" />
            <circle cx={sc(29)} cy={sc(11)} r="1.25" fill="#0f172a" />
            <circle cx={sc(23)} cy={sc(26)} r="1.25" fill="#0f172a" />
            <circle cx={sc(49)} cy={sc(32)} r="1.25" fill="#0f172a" />
            <circle cx={sc(6)} cy={sc(24)} r="1.2" fill="#0f172a" />
          </pattern>
        );
      }
      case 'siltstone': {
        // IS 7422-3: Alternating short argillaceous dashes and fine sand dots
        const w = sc(48);
        const h = sc(32);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <line x1={sc(4)} y1={sc(8)} x2={sc(16)} y2={sc(8)} stroke="#0f172a" strokeWidth="1.2" />
            <circle cx={sc(25)} cy={sc(8)} r="1.3" fill="#0f172a" />
            <line x1={sc(33)} y1={sc(8)} x2={sc(44)} y2={sc(8)} stroke="#0f172a" strokeWidth="1.2" />
            <circle cx={sc(10)} cy={sc(22)} r="1.3" fill="#0f172a" />
            <line x1={sc(18)} y1={sc(22)} x2={sc(30)} y2={sc(22)} stroke="#0f172a" strokeWidth="1.2" />
            <circle cx={sc(39)} cy={sc(22)} r="1.3" fill="#0f172a" />
          </pattern>
        );
      }
      case 'charnockite': {
        // IS 7422-4: Granulite-facies hypersthene crossed double-bar (#) & "+" mosaic
        const w = sc(52);
        const h = sc(44);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            {/* Hypersthene crossed double-bar (#) */}
            <path
              d={`M${sc(14) - 2} ${sc(14) - 4.5} L${sc(14) - 2} ${sc(14) + 4.5} M${sc(14) + 2} ${sc(14) - 4.5} L${sc(14) + 2} ${sc(14) + 4.5} M${sc(14) - 4.5} ${sc(14) - 2} L${sc(14) + 4.5} ${sc(14) - 2} M${sc(14) - 4.5} ${sc(14) + 2} L${sc(14) + 4.5} ${sc(14) + 2}`}
              stroke="#0f172a"
              strokeWidth="1.15"
            />
            <path
              d={`M${sc(39) - 2} ${sc(31) - 4.5} L${sc(39) - 2} ${sc(31) + 4.5} M${sc(39) + 2} ${sc(31) - 4.5} L${sc(39) + 2} ${sc(31) + 4.5} M${sc(39) - 4.5} ${sc(31) - 2} L${sc(39) + 4.5} ${sc(31) - 2} M${sc(39) - 4.5} ${sc(31) + 2} L${sc(39) + 4.5} ${sc(31) + 2}`}
              stroke="#0f172a"
              strokeWidth="1.15"
            />
            {/* Mosaic "+" symbols */}
            <path
              d={`M${sc(38) - 3.6} ${sc(12)} L${sc(38) + 3.6} ${sc(12)} M${sc(38)} ${sc(12) - 3.6} L${sc(38)} ${sc(12) + 3.6}`}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <path
              d={`M${sc(14) - 3.6} ${sc(33)} L${sc(14) + 3.6} ${sc(33)} M${sc(14)} ${sc(33) - 3.6} L${sc(14)} ${sc(33) + 3.6}`}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </pattern>
        );
      }
      case 'gabbro': {
        // IS 7422-2: Coarse mafic plutonic heavy "+" and crossed "×" pyroxene laths
        const w = sc(50);
        const h = sc(44);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            {/* Heavy mafic "+" */}
            <path
              d={`M${sc(13) - 4.5} ${sc(13)} L${sc(13) + 4.5} ${sc(13)} M${sc(13)} ${sc(13) - 4.5} L${sc(13)} ${sc(13) + 4.5}`}
              stroke="#0f172a"
              strokeWidth="1.9"
            />
            <path
              d={`M${sc(38) - 4.5} ${sc(33)} L${sc(38) + 4.5} ${sc(33)} M${sc(38)} ${sc(33) - 4.5} L${sc(38)} ${sc(33) + 4.5}`}
              stroke="#0f172a"
              strokeWidth="1.9"
            />
            {/* Bold crossed "×" pyroxene laths */}
            <path
              d={`M${sc(37) - 4} ${sc(12) - 4} L${sc(37) + 4} ${sc(12) + 4} M${sc(37) - 4} ${sc(12) + 4} L${sc(37) + 4} ${sc(12) - 4}`}
              stroke="#0f172a"
              strokeWidth="1.6"
            />
            <path
              d={`M${sc(13) - 4} ${sc(33) - 4} L${sc(13) + 4} ${sc(33) + 4} M${sc(13) - 4} ${sc(33) + 4} L${sc(13) + 4} ${sc(33) - 4}`}
              stroke="#0f172a"
              strokeWidth="1.6"
            />
          </pattern>
        );
      }
      case 'serpentinite': {
        // IS 7422-4: Anastomosing mesh-textured serpentine sinusoidal vein loops
        const w = sc(52);
        const h = sc(38);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <path
              d={`M0 ${sc(10)} Q ${sc(13)} ${sc(2)}, ${sc(26)} ${sc(10)} T ${w} ${sc(10)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <path
              d={`M0 ${sc(10)} Q ${sc(13)} ${sc(18)}, ${sc(26)} ${sc(10)} T ${w} ${sc(10)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <path
              d={`M0 ${sc(29)} Q ${sc(13)} ${sc(21)}, ${sc(26)} ${sc(29)} T ${w} ${sc(29)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <path
              d={`M0 ${sc(29)} Q ${sc(13)} ${sc(37)}, ${sc(26)} ${sc(29)} T ${w} ${sc(29)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <circle cx={sc(13)} cy={sc(10)} r="1.15" fill="#0f172a" />
            <circle cx={sc(39)} cy={sc(29)} r="1.15" fill="#0f172a" />
          </pattern>
        );
      }
      case 'sandstone':
      default: {
        // IS 7422-3: Uniform staggered quartz sand stipple dots (no dashes)
        const w = sc(40);
        const h = sc(32);
        return (
          <pattern key={domId} id={domId} width={w} height={h} patternUnits="userSpaceOnUse">
            <rect width={w} height={h} fill={bg} fillOpacity="0.96" />
            <circle cx={sc(6)} cy={sc(6)} r="1.35" fill="#0f172a" />
            <circle cx={sc(20)} cy={sc(6)} r="1.25" fill="#0f172a" />
            <circle cx={sc(34)} cy={sc(6)} r="1.35" fill="#0f172a" />
            <circle cx={sc(13)} cy={sc(16)} r="1.3" fill="#0f172a" />
            <circle cx={sc(27)} cy={sc(16)} r="1.3" fill="#0f172a" />
            <circle cx={sc(6)} cy={sc(26)} r="1.35" fill="#0f172a" />
            <circle cx={sc(20)} cy={sc(26)} r="1.25" fill="#0f172a" />
            <circle cx={sc(34)} cy={sc(26)} r="1.35" fill="#0f172a" />
          </pattern>
        );
      }
    }
  };

  const patEl = buildPatternNode();
  const rotAngle = Math.round(angleDeg || 0);
  const transformParts: string[] = [];
  if (extraPatternTransform) transformParts.push(extraPatternTransform);
  if (rotAngle !== 0) transformParts.push(`rotate(${rotAngle}, 500, 500)`);
  if (transformParts.length > 0 && React.isValidElement(patEl)) {
    return React.cloneElement(patEl as React.ReactElement<{ patternTransform?: string }>, {
      patternTransform: transformParts.join(' '),
    });
  }
  return patEl;
};

/**
 * Small inline IS 7422 Lithology Pattern Swatch for selector buttons & legends
 */
export const FieldLithologyPatternPreviewSvg: React.FC<{
  patternId: string;
  colorTint?: string;
  colorMode?: 'bw' | 'color';
}> = ({ patternId, colorTint = '#f8fafc', colorMode = 'color' }) => {
  const uid = React.useId().replace(/:/g, '');
  const patDomId = `lith-sw-${uid}-${patternId}`;
  const bg = colorMode === 'color' ? colorTint : '#ffffff';
  return (
    <svg viewBox="0 0 36 22" className="w-8 h-5 shrink-0 rounded border border-slate-600 bg-white">
      <defs>{buildIs7422RockPatternDef(patternId, patDomId, 115, bg, 0)}</defs>
      <rect x="0" y="0" width="36" height="22" fill={`url(#${patDomId})`} />
    </svg>
  );
};

/**
 * Small inline IS 7422-5 Structural & Geological Feature Symbol Preview for selector buttons
 */
export const FieldStructuralFeatureSymbolPreviewSvg: React.FC<{
  featureType: FieldStructuralFeature['featureType'];
  faultSubType?: FieldStructuralFeature['faultSubType'];
  foldSubType?: FieldStructuralFeature['foldSubType'];
  colorMode?: 'bw' | 'color';
}> = ({ featureType, faultSubType, foldSubType, colorMode = 'color' }) => {
  const isColor = colorMode === 'color';
  const isFaultLike = featureType === 'fault' || featureType === 'thrust_fault';
  const isFold = featureType === 'fold_axis';
  const col = isColor
    ? isFaultLike
      ? '#b91c1c'
      : featureType === 'shear_zone'
      ? '#9333ea'
      : isFold
      ? '#0284c7'
      : '#0f172a'
    : '#0f172a';

  const resolvedFault =
    faultSubType || (featureType === 'thrust_fault' ? 'thrust_fault' : 'normal_fault');

  return (
    <svg viewBox="0 0 42 22" className="w-9 h-5 shrink-0 rounded border border-slate-600 bg-white">
      {featureType === 'shear_zone' || (isFaultLike && resolvedFault === 'shear_gouge') ? (
        <g stroke={col} fill="none">
          <rect x="2" y="6" width="38" height="10" fill={isColor ? '#f3e8ff' : '#e2e8f0'} stroke="none" />
          <line x1="2" y1="6" x2="40" y2="6" strokeWidth="1.4" strokeDasharray="4,2" />
          <line x1="2" y1="16" x2="40" y2="16" strokeWidth="1.4" strokeDasharray="4,2" />
          <path d="M8 11 Q 15 7, 21 11 Q 15 15, 8 11 M21 11 Q 28 7, 35 11 Q 28 15, 21 11" strokeWidth="1.2" />
        </g>
      ) : isFaultLike ? (
        <g stroke={col} fill={col}>
          <line x1="2" y1="12" x2="40" y2="12" strokeWidth="2.1" />
          {resolvedFault === 'thrust_fault' && (
            <>
              <polygon points="11,12 14,5 17,12" />
              <polygon points="26,12 29,5 32,12" />
            </>
          )}
          {resolvedFault === 'reverse_fault' && (
            <>
              <rect x="11" y="6.5" width="5.5" height="5.5" />
              <rect x="26" y="6.5" width="5.5" height="5.5" />
            </>
          )}
          {resolvedFault === 'strike_slip_fault' && (
            <g fill="none" strokeWidth="1.5" strokeLinecap="round">
              <path d="M9 8 L32 8 L27 4.5" />
              <path d="M33 16 L10 16 L15 19.5" />
            </g>
          )}
          {resolvedFault === 'oblique_fault' && (
            <>
              <line x1="21" y1="12" x2="21" y2="5.5" strokeWidth="1.6" />
              <circle cx="21" cy="5.5" r="1.8" />
              <path d="M6 16.5 L20 16.5 L16.5 19.5" fill="none" strokeWidth="1.4" />
              <path d="M36 7.5 L25 7.5 L28.5 4.5" fill="none" strokeWidth="1.4" />
            </>
          )}
          {(resolvedFault === 'normal_fault' || resolvedFault === 'normal') && (
            <>
              <line x1="14" y1="12" x2="14" y2="5.5" strokeWidth="1.6" />
              <circle cx="14" cy="5.5" r="1.9" />
              <line x1="28" y1="12" x2="28" y2="5.5" strokeWidth="1.6" />
              <circle cx="28" cy="5.5" r="1.9" />
            </>
          )}
        </g>
      ) : isFold ? (
        <g stroke={col} fill={col}>
          <line x1="2" y1="11" x2="40" y2="11" strokeWidth="1.8" strokeDasharray="8,3,2,3" />
          {foldSubType === 'syncline' ? (
            <>
              <line x1="21" y1="3" x2="21" y2="19" strokeWidth="1.4" />
              <polygon points="21,10 18.5,6 23.5,6" />
              <polygon points="21,12 18.5,16 23.5,16" />
            </>
          ) : foldSubType === 'overturned_fold' ? (
            <g fill="none" strokeWidth="1.4" strokeLinecap="round">
              <path d="M16 18 L16 6 Q 21 2, 26 6 L26 17" />
              <polygon points="16,19 14,15.5 18,15.5" fill={col} />
              <polygon points="26,19 24,15.5 28,15.5" fill={col} />
            </g>
          ) : foldSubType === 'chevron_fold' ? (
            <g fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 6 L16 11 L11 16" />
              <path d="M31 6 L26 11 L31 16" />
            </g>
          ) : foldSubType === 'recumbent_fold' ? (
            <g fill="none" strokeWidth="1.4" strokeLinecap="round">
              <path d="M14 17 C 14 4, 21 4, 21 11 C 21 18, 28 18, 28 5" />
              <polygon points="14,19 12,15.5 16,15.5" fill={col} />
              <polygon points="28,3 26,6.5 30,6.5" fill={col} />
            </g>
          ) : foldSubType === 'isoclinal_fold' ? (
            <>
              <line x1="17" y1="4" x2="17" y2="18" strokeWidth="1.4" />
              <polygon points="17,19 14.8,15 19.2,15" />
              <line x1="25" y1="4" x2="25" y2="18" strokeWidth="1.4" />
              <polygon points="25,19 22.8,15 27.2,15" />
            </>
          ) : (
            <>
              <line x1="21" y1="4" x2="21" y2="18" strokeWidth="1.4" />
              <polygon points="21,2.5 18.5,6.5 23.5,6.5" />
              <polygon points="21,19.5 18.5,15.5 23.5,15.5" />
            </>
          )}
        </g>
      ) : featureType === 'overbreak_cavity' ? (
        <g stroke={col} fill="none">
          <line x1="2" y1="14" x2="40" y2="14" strokeWidth="1.9" strokeDasharray="5,3" />
          <line x1="8" y1="14" x2="8" y2="5" strokeWidth="1.4" />
          <line x1="15" y1="14" x2="15" y2="8.5" strokeWidth="1.3" />
          <line x1="22" y1="14" x2="22" y2="5" strokeWidth="1.4" />
          <line x1="29" y1="14" x2="29" y2="8.5" strokeWidth="1.3" />
          <line x1="36" y1="14" x2="36" y2="5" strokeWidth="1.4" />
        </g>
      ) : (
        <g stroke={col} fill="none">
          <line x1="2" y1="12" x2="40" y2="12" strokeWidth="1.8" strokeDasharray="7,4" />
          <line x1="14" y1="12" x2="14" y2="7.5" strokeWidth="1.2" />
          <line x1="28" y1="12" x2="28" y2="7.5" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
};

/**
 * Geological SVG Hatch Patterns
 * Supports both Monochrome Black-to-Grey (Field Canvas & B/W Report) and Colourful (Color Report).
 */
export const FieldMonochromeGeologicalPatterns: React.FC<{
  prefix?: string;
  colorMode?: 'bw' | 'color';
  symbolDensity?: number;
  symbolDensityByPattern?: Record<string, number>;
  customColorsByRock?: Record<string, string>;
  extraLithologyDensities?: {
    patId: string;
    density: number;
    customColor?: string;
    domSuffix?: string;
    angleDeg?: number;
  }[];
  alternateStrokes?: FieldLithologyStroke[];
  alternatingStrokes?: FieldLithologyStroke[];
  rememberedRocks?: FieldRememberedRockItem[];
  bandSymbolDensity?: number;
  symbolAngleByPattern?: Record<string, number>;
  lithologyPatternAngle?: number;
  alternatingAngleDeg?: number;
}> = ({
  prefix = 'fpat',
  colorMode = 'bw',
  symbolDensity = 85,
  symbolDensityByPattern,
  customColorsByRock,
  extraLithologyDensities = [],
  alternateStrokes = [],
  alternatingStrokes = [],
  rememberedRocks = [],
  bandSymbolDensity = 85,
  symbolAngleByPattern,
  lithologyPatternAngle,
  alternatingAngleDeg,
}) => {
  const isColor = colorMode === 'color';
  const effectiveAltStrokes =
    alternatingStrokes && alternatingStrokes.length > 0
      ? alternatingStrokes
      : alternateStrokes;

  const renderRockPatternDef = (
    patId: string,
    domId: string,
    rawDensity: number,
    overrideColor?: string,
    angleDeg: number = 0
  ) => {
    const rockEntry = FIELD_LITHOLOGY_CATALOG.find(
      (r) => r.patternId === patId || r.id === patId
    );
    const chosenColor =
      overrideColor ||
      customColorsByRock?.[patId] ||
      (rockEntry ? customColorsByRock?.[rockEntry.id] : undefined) ||
      rockEntry?.colorTint ||
      '#f8fafc';
    const bg = isColor ? chosenColor : '#ffffff';
    return buildIs7422RockPatternDef(patId, domId, rawDensity, bg, angleDeg);
  };

  const baseRockPatterns = [
    'quartzite',
    'phyllite',
    'schist',
    'gneiss',
    'granite',
    'basalt',
    'dolerite',
    'shale',
    'limestone',
    'dolomite',
    'sandstone',
    'slate',
    'amphibolite',
    'marble',
    'migmatite',
    'conglomerate',
    'siltstone',
    'charnockite',
    'gabbro',
    'serpentinite',
  ];

  // Deduplicate extra (patId, density, customColor, angleDeg) pairs so each stroke/lithology gets its own exact density, colour & orientation angle
  const uniqueExtraMap = new Map<
    string,
    { patId: string; density: number; customColor?: string; angleDeg?: number }
  >();
  extraLithologyDensities.forEach((item) => {
    const d = Math.round(item.density || 85);
    const a = Math.round(
      item.angleDeg ??
        symbolAngleByPattern?.[item.patId] ??
        lithologyPatternAngle ??
        0
    );
    const angledSuffix = `${item.patId}-d${d}-a${a}`;
    const plainSuffix = `${item.patId}-d${d}`;
    const key = item.domSuffix || (a !== 0 ? angledSuffix : plainSuffix);
    if (!uniqueExtraMap.has(key)) {
      uniqueExtraMap.set(key, {
        patId: item.patId,
        density: d,
        customColor: item.customColor,
        angleDeg: a,
      });
    }
    // Also ensure plainSuffix is registered so fallback URLs always resolve
    if (!uniqueExtraMap.has(plainSuffix)) {
      uniqueExtraMap.set(plainSuffix, {
        patId: item.patId,
        density: d,
        customColor: item.customColor,
        angleDeg: a,
      });
    }
  });

  // Ensure all sub-rocks in any alternating lithology bands have their base pattern definitions registered with proper angle
  effectiveAltStrokes.forEach((st) => {
    const subRocks = st.alternatingRockIds?.length
      ? st.alternatingRockIds
      : st.alternateRockTypes || [];
    const stAngle = Math.round(st.alternateAngleDeg ?? alternatingAngleDeg ?? -22);
    if (subRocks.length >= 2) {
      subRocks.forEach((rId) => {
        const rm = resolveRockDisplayInfo(rId, rememberedRocks);
        const rPat = rm.patternId || 'quartzite';
        const rDens = Math.round(
          symbolDensityByPattern?.[rId] ??
            symbolDensityByPattern?.[rPat] ??
            symbolDensity ??
            85
        );
        const rCol =
          customColorsByRock?.[rId] ||
          customColorsByRock?.[rPat] ||
          rm.colorTint;
        const key = `${rPat}-d${rDens}`;
        if (!uniqueExtraMap.has(key)) {
          uniqueExtraMap.set(key, {
            patId: rPat,
            density: rDens,
            customColor: rCol,
            angleDeg: stAngle,
          });
        }
        const aKey = `${rPat}-d${rDens}-a${stAngle}`;
        if (!uniqueExtraMap.has(aKey)) {
          uniqueExtraMap.set(aKey, {
            patId: rPat,
            density: rDens,
            customColor: rCol,
            angleDeg: stAngle,
          });
        }
      });
    }
  });

  // Vein & Foliation Band spacing (sb): completely independent from Rock Lithology symbol density!
  const clampedBandDensity = Math.max(25, Math.min(220, bandSymbolDensity || 85));
  const sb = Number((100 / clampedBandDensity).toFixed(3));
  const scb = (val: number) => Number((val * sb).toFixed(2));

  return (
    <defs>
      {/* Standard per-lithology patterns */}
      {baseRockPatterns.map((patId) => {
        const rockAngle =
          symbolAngleByPattern?.[patId] ??
          lithologyPatternAngle ??
          0;
        return renderRockPatternDef(
          patId,
          `${prefix}-${patId}`,
          symbolDensityByPattern?.[patId] ?? symbolDensity,
          customColorsByRock?.[patId],
          rockAngle
        );
      })}

      {/* Per-stroke / per-custom-lithology specific density, colour & angle pattern instances */}
      {Array.from(uniqueExtraMap.entries()).map(([suffix, item]) =>
        renderRockPatternDef(
          item.patId,
          `${prefix}-${suffix}`,
          item.density,
          item.customColor,
          item.angleDeg ?? 0
        )
      )}

      {/* Alternating Sedimentary / Metamorphic Lithology Bands (2 or 3 Rocks with Choosable Spacing) */}
      {effectiveAltStrokes
        .filter((st) => {
          const rList = st.alternatingRockIds?.length
            ? st.alternatingRockIds
            : st.alternateRockTypes || [];
          return rList.length >= 2;
        })
        .map((st) => {
          const rawRocks = st.alternatingRockIds?.length
            ? st.alternatingRockIds
            : st.alternateRockTypes || [];
          const rocks = rawRocks.slice(0, 3);
          const bandW = Math.max(
            8,
            Math.min(180, st.alternatingSpacingPx ?? st.alternateSpacingPx ?? 24)
          );
          const totalPeriod = rocks.length * bandW;
          const angle = st.alternateAngleDeg ?? alternatingAngleDeg ?? -22;
          return (
            <pattern
              key={`${prefix}-alt-${st.id}`}
              id={`${prefix}-alt-${st.id}`}
              width="1400"
              height={totalPeriod}
              patternUnits="userSpaceOnUse"
              patternTransform={`rotate(${angle}, 500, 500)`}
            >
              {rocks.map((rId, idx) => {
                const rm = resolveRockDisplayInfo(rId, rememberedRocks);
                const rPat = rm.patternId || 'quartzite';
                const rDens = Math.round(
                  symbolDensityByPattern?.[rId] ??
                    symbolDensityByPattern?.[rPat] ??
                    symbolDensity ??
                    85
                );
                const rBg = isColor
                  ? customColorsByRock?.[rId] ||
                    customColorsByRock?.[rPat] ||
                    rm.colorTint ||
                    '#fef9c3'
                  : '#ffffff';
                return (
                  <g key={`${st.id}-alt-band-${idx}`}>
                    <rect
                      x="-600"
                      y={idx * bandW}
                      width="2600"
                      height={bandW}
                      fill={rBg}
                    />
                    <rect
                      x="-600"
                      y={idx * bandW}
                      width="2600"
                      height={bandW}
                      fill={`url(#${prefix}-${rPat}-d${rDens})`}
                    />
                    <line
                      x1="-600"
                      y1={(idx + 1) * bandW}
                      x2="2000"
                      y2={(idx + 1) * bandW}
                      stroke="#334155"
                      strokeWidth="1.25"
                      strokeDasharray="7,4"
                    />
                  </g>
                );
              })}
            </pattern>
          );
        })}

      {/* ==================== VEIN & FOLIATION BAND PATTERNS (Controlled ONLY by bandSymbolDensity) ==================== */}

      {/* Foliation / Schistosity Band (S1): constant-size sigmoidal foliation waves + cleavage ticks */}
      <pattern
        id={`${prefix}-band_foliation_s1`}
        width={scb(52)}
        height={scb(36)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(52)}
          height={scb(36)}
          fill={isColor ? '#dcfce7' : '#e2e8f0'}
          fillOpacity="0.92"
        />
        <path
          d={`M${scb(15) - 9} ${scb(11)} Q ${scb(15) - 4.5} ${scb(11) - 3.5}, ${scb(15)} ${scb(11)} T ${scb(15) + 9} ${scb(11)}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.25"
        />
        <line
          x1={scb(15)}
          y1={scb(11)}
          x2={scb(15)}
          y2={scb(11) + 4.5}
          stroke="#0f172a"
          strokeWidth="1.15"
        />
        <path
          d={`M${scb(38) - 9} ${scb(25)} Q ${scb(38) - 4.5} ${scb(25) - 3.5}, ${scb(38)} ${scb(25)} T ${scb(38) + 9} ${scb(25)}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.25"
        />
        <line
          x1={scb(38)}
          y1={scb(25)}
          x2={scb(38)}
          y2={scb(25) + 4.5}
          stroke="#0f172a"
          strokeWidth="1.15"
        />
      </pattern>

      {/* Bedding / Stratification Band (S0): constant-size parallel bedding lines + interbed dots */}
      <pattern
        id={`${prefix}-band_bedding_s0`}
        width={scb(50)}
        height={scb(36)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(50)}
          height={scb(36)}
          fill={isColor ? '#fef9c3' : '#e2e8f0'}
          fillOpacity="0.92"
        />
        <line
          x1={scb(16) - 9}
          y1={scb(11)}
          x2={scb(16) + 9}
          y2={scb(11)}
          stroke="#0f172a"
          strokeWidth="1.25"
        />
        <circle cx={scb(36)} cy={scb(11)} r="1.4" fill="#1e293b" />
        <circle cx={scb(14)} cy={scb(25)} r="1.4" fill="#1e293b" />
        <line
          x1={scb(34) - 9}
          y1={scb(25)}
          x2={scb(34) + 9}
          y2={scb(25)}
          stroke="#0f172a"
          strokeWidth="1.25"
        />
      </pattern>

      {/* Shale Band / Interbed: constant-size horizontal dashed laminations with adjustable band spacing */}
      <pattern
        id={`${prefix}-shale_vein`}
        width={scb(56)}
        height={scb(32)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(56)}
          height={scb(32)}
          fill={isColor ? '#e2e8f0' : '#cbd5e1'}
          fillOpacity="0.92"
        />
        <line
          x1={scb(15) - 7}
          y1={scb(10)}
          x2={scb(15) + 7}
          y2={scb(10)}
          stroke="#1e293b"
          strokeWidth="1.25"
        />
        <line
          x1={scb(39) - 7}
          y1={scb(22)}
          x2={scb(39) + 7}
          y2={scb(22)}
          stroke="#1e293b"
          strokeWidth="1.25"
        />
      </pattern>

      {/* Quartz / Calcite Vein Band: IS 7422-5 euhedral crystalline diamond & cross-vein ticks */}
      <pattern
        id={`${prefix}-quartz_vein`}
        width={scb(44)}
        height={scb(40)}
        patternUnits="userSpaceOnUse"
      >
        <rect width={scb(44)} height={scb(40)} fill="#ffffff" fillOpacity="0.95" />
        <polygon
          points={`${scb(22)},${scb(10)} ${scb(30)},${scb(20)} ${scb(22)},${scb(30)} ${scb(14)},${scb(20)}`}
          fill="none"
          stroke="#1e293b"
          strokeWidth="1.15"
        />
        <line x1={scb(14)} y1={scb(20)} x2={scb(30)} y2={scb(20)} stroke="#1e293b" strokeWidth="1.0" />
        <line x1={scb(22)} y1={scb(10)} x2={scb(22)} y2={scb(30)} stroke="#1e293b" strokeWidth="1.0" />
      </pattern>

      {/* Pegmatite / Aplite Vein Band: constant-size × and diamond crystalline symbols with adjustable band spacing */}
      <pattern
        id={`${prefix}-band_pegmatite`}
        width={scb(50)}
        height={scb(44)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(50)}
          height={scb(44)}
          fill={isColor ? '#ffe4e6' : '#f1f5f9'}
          fillOpacity="0.94"
        />
        <path
          d={`M${scb(15) - 4} ${scb(14) - 4} L${scb(15) + 4} ${scb(14) + 4} M${scb(15) - 4} ${scb(14) + 4} L${scb(15) + 4} ${scb(14) - 4}`}
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <polygon
          points={`${scb(36)},${scb(29) - 4.5} ${scb(36) + 4.5},${scb(29)} ${scb(36)},${scb(29) + 4.5} ${scb(36) - 4.5},${scb(29)}`}
          fill="none"
          stroke="#1e293b"
          strokeWidth="1.15"
        />
      </pattern>

      {/* Dolerite / Mafic Dyke Band: constant-size interlocking triangle laths with adjustable band spacing */}
      <pattern
        id={`${prefix}-band_mafic_dyke`}
        width={scb(48)}
        height={scb(44)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(48)}
          height={scb(44)}
          fill={isColor ? '#cbd5e1' : '#cbd5e1'}
          fillOpacity="0.94"
        />
        <polygon
          points={`${scb(15)},${scb(14) - 4} ${scb(15) - 4},${scb(14) + 3.5} ${scb(15) + 4},${scb(14) + 3.5}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <polygon
          points={`${scb(34)},${scb(30) + 4} ${scb(34) - 4},${scb(30) - 3.5} ${scb(34) + 4},${scb(30) - 3.5}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
      </pattern>

      {/* Shear / Fault Gouge Band: IS 7422-5 braided S-C shear phacoid lenses */}
      <pattern
        id={`${prefix}-shear_zone`}
        width={scb(48)}
        height={scb(36)}
        patternUnits="userSpaceOnUse"
      >
        <rect
          width={scb(48)}
          height={scb(36)}
          fill={isColor ? '#fee2e2' : '#cbd5e1'}
          fillOpacity="0.92"
        />
        <path
          d={`M0 ${scb(18)} Q ${scb(12)} ${scb(8)}, ${scb(24)} ${scb(18)} T ${scb(48)} ${scb(18)}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <path
          d={`M0 ${scb(18)} Q ${scb(12)} ${scb(28)}, ${scb(24)} ${scb(18)} T ${scb(48)} ${scb(18)}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <line x1={scb(9)} y1={scb(21)} x2={scb(15)} y2={scb(15)} stroke="#0f172a" strokeWidth="1.05" />
        <line x1={scb(33)} y1={scb(21)} x2={scb(39)} y2={scb(15)} stroke="#0f172a" strokeWidth="1.05" />
      </pattern>

      {/* Dip Plane Surface exposed facet shading */}
      <pattern id={`${prefix}-dip-plane`} width="28" height="28" patternUnits="userSpaceOnUse">
        <rect
          width="28"
          height="28"
          fill={isColor ? '#fef3c7' : '#cbd5e1'}
          fillOpacity="0.42"
        />
        <line x1="0" y1="28" x2="28" y2="0" stroke="#1e293b" strokeWidth="1.15" strokeDasharray="6,4" />
      </pattern>
    </defs>
  );
};

/**
 * Renders an individual geological structure symbol for a specific Vein / Foliation Band type,
 * centered at (0,0) and scaled to half-width `w` and half-height `h` (which grow with band thickness).
 */
export const renderVeinFoliationStructureSymbolAtOrigin = (
  patId: string,
  rockType: string,
  w: number,
  h: number,
  sw: number,
  strokeColor: string,
  _isColor: boolean
) => {
  const key = patId || rockType;
  const isColor = false;
  switch (key) {
    case 'band_foliation_s1':
    case 'foliation_s1':
      // Foliation / Schistosity Band (S1): Double sigmoidal S-cleavage waves + oblique foliation tick
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round">
          <path
            d={`M ${-w} ${-h * 0.38} Q ${-w * 0.48} ${-h * 0.95}, 0 ${-h * 0.38} T ${w} ${-h * 0.38}`}
          />
          <path
            d={`M ${-w} ${h * 0.38} Q ${-w * 0.48} ${-h * 0.18}, 0 ${h * 0.38} T ${w} ${h * 0.38}`}
          />
          <line x1={-w * 0.22} y1={-h * 0.72} x2={w * 0.22} y2={h * 0.72} strokeWidth={sw * 0.95} />
          <circle
            cx={0}
            cy={0}
            r={Math.max(1.3, h * 0.16)}
            fill={strokeColor}
            stroke="none"
          />
        </g>
      );

    case 'band_bedding_s0':
    case 'bedding_s0':
      // Bedding / Stratification Band (S0): Parallel sedimentary strata lines + cross-bed ties + graded grains
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round">
          <line x1={-w} y1={-h * 0.52} x2={w} y2={-h * 0.52} />
          <line x1={-w} y1={h * 0.52} x2={w} y2={h * 0.52} />
          <line x1={-w * 0.48} y1={-h * 0.52} x2={-w * 0.2} y2={h * 0.52} strokeWidth={sw * 0.85} />
          <line x1={w * 0.25} y1={-h * 0.52} x2={w * 0.52} y2={h * 0.52} strokeWidth={sw * 0.85} />
          <circle
            cx={0}
            cy={0}
            r={Math.max(1.5, h * 0.2)}
            fill={strokeColor}
            stroke="none"
          />
        </g>
      );

    case 'quartz_vein':
      // Quartz / Calcite Vein Band (QVN): Crystalline euhedral diamond prism + internal cross-axes + wall comb ticks
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon
            points={`0,${-h * 0.82} ${w * 0.72},0 0,${h * 0.82} ${-w * 0.72},0`}
            fill="none"
          />
          <line x1={-w * 0.72} y1={0} x2={w * 0.72} y2={0} strokeWidth={sw * 0.85} />
          <line x1={0} y1={-h * 0.82} x2={0} y2={h * 0.82} strokeWidth={sw * 0.85} />
          <line x1={-w * 0.92} y1={-h * 0.78} x2={-w * 0.68} y2={-h * 0.35} strokeWidth={sw * 0.8} />
          <line x1={w * 0.92} y1={h * 0.78} x2={w * 0.68} y2={h * 0.35} strokeWidth={sw * 0.8} />
        </g>
      );

    case 'shale_vein':
      // Shale / Argillaceous Interbed Band (SHL): Three-tier fissile laminated cleavage dashes + clay lenticles
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round">
          <line x1={-w * 0.95} y1={-h * 0.56} x2={-w * 0.12} y2={-h * 0.56} />
          <line x1={w * 0.12} y1={-h * 0.56} x2={w * 0.95} y2={-h * 0.56} />
          <line x1={-w * 0.65} y1={0} x2={w * 0.65} y2={0} strokeWidth={sw * 1.1} />
          <line x1={-w * 0.95} y1={h * 0.56} x2={-w * 0.12} y2={h * 0.56} />
          <line x1={w * 0.12} y1={h * 0.56} x2={w * 0.95} y2={h * 0.56} />
          <circle cx={-w * 0.82} cy={0} r={Math.max(1.2, h * 0.15)} fill={strokeColor} stroke="none" />
          <circle cx={w * 0.82} cy={0} r={Math.max(1.2, h * 0.15)} fill={strokeColor} stroke="none" />
        </g>
      );

    case 'band_pegmatite':
    case 'pegmatite_vein':
      // Pegmatite / Aplite Vein Band (PEG): Coarse crystalline graphic-granite star ×/+ with feldspar rhombs
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1={-w * 0.55} y1={-h * 0.72} x2={w * 0.55} y2={h * 0.72} />
          <line x1={-w * 0.55} y1={h * 0.72} x2={w * 0.55} y2={-h * 0.72} />
          <line x1={0} y1={-h * 0.82} x2={0} y2={h * 0.82} strokeWidth={sw * 0.85} />
          <polygon
            points={`${-w * 0.95},0 ${-w * 0.72},${-h * 0.36} ${-w * 0.48},0 ${-w * 0.72},${h * 0.36}`}
            fill="none"
            strokeWidth={sw * 0.85}
          />
          <polygon
            points={`${w * 0.48},0 ${w * 0.72},${-h * 0.36} ${w * 0.95},0 ${w * 0.72},${h * 0.36}`}
            fill="none"
            strokeWidth={sw * 0.85}
          />
        </g>
      );

    case 'band_mafic_dyke':
    case 'mafic_dyke_band':
      // Dolerite / Mafic Dyke Band (DYK): Interlocking ophitic triangles (△ ▽) + chilled-margin ticks
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon
            points={`${-w * 0.82},${h * 0.68} ${-w * 0.32},${-h * 0.72} ${w * 0.18},${h * 0.68}`}
            fill="none"
          />
          <polygon
            points={`${-w * 0.18},${-h * 0.68} ${w * 0.32},${h * 0.72} ${w * 0.82},${-h * 0.68}`}
            fill="none"
          />
        </g>
      );

    case 'shear_zone':
    default:
      // Shear / Clay Gouge Band (SHR): Anastomosing shear phacoid lens + Riedel opposing shear sense half-arrows (⇌)
      return (
        <g stroke={strokeColor} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M ${-w * 0.92} 0 Q 0 ${-h * 0.92} ${w * 0.92} 0 Q 0 ${h * 0.92} ${-w * 0.92} 0`}
            fill="none"
          />
          {/* Upper dextral half-arrow */}
          <path d={`M ${-w * 0.52} ${-h * 0.22} L ${w * 0.52} ${-h * 0.22} L ${w * 0.22} ${-h * 0.58}`} />
          {/* Lower opposing half-arrow */}
          <path d={`M ${w * 0.52} ${h * 0.22} L ${-w * 0.52} ${h * 0.22} L ${-w * 0.22} ${h * 0.58}`} />
        </g>
      );
  }
};

/**
 * Small inline preview badge for Tool 2 selector buttons & legends showing each band's geological structure symbol
 */
export const FieldVeinFoliationSymbolPreviewSvg: React.FC<{
  patternId: string;
  rockType: string;
  colorTint?: string;
  colorMode?: 'bw' | 'color';
}> = ({ patternId, rockType }) => {
  return (
    <svg viewBox="-22 -14 44 28" className="w-11 h-7 shrink-0 rounded border border-slate-600 bg-white">
      <line x1="-20" y1="-9" x2="20" y2="-9" stroke="#0f172a" strokeWidth="1.4" />
      <line x1="-20" y1="9" x2="20" y2="9" stroke="#0f172a" strokeWidth="1.4" />
      {renderVeinFoliationStructureSymbolAtOrigin(
        patternId,
        rockType,
        13,
        7.0,
        1.5,
        '#0f172a',
        false
      )}
    </svg>
  );
};

/**
 * Shared SVG Renderer for Vein & Foliation Bands (Tool 2) on both the Field Mapping Canvas and Unfolded Report.
 * - Shows a clear dual-rail geological band outline around the full band thickness (`bandThicknessPx`).
 * - Scales the internal geological structure symbols proportionally with `bandThicknessPx`.
 * - Spaces the symbols along the band trajectory according to that band's individual `symbolDensity`.
 */
export const FieldVeinFoliationBandSvgElement: React.FC<{
  stroke: FieldLithologyStroke;
  round: FieldExcavationRound;
  rememberedRocks?: FieldRememberedRockItem[];
  colorMode?: 'bw' | 'color';
  isSelected?: boolean;
  isReportSheet?: boolean;
  horizontalContinuousStrip?: boolean;
  isVerticalShaft?: boolean;
  onClick?: (e: React.MouseEvent<SVGGElement>) => void;
}> = ({
  stroke: st,
  round,
  rememberedRocks = [],
  colorMode = 'bw',
  isSelected = false,
  isReportSheet = false,
  horizontalContinuousStrip = false,
  isVerticalShaft = false,
  onClick,
}) => {
  if (!st.points || st.points.length === 0) return null;
  const isColor = colorMode === 'color';
  const rockMeta = resolveRockDisplayInfo(st.rockType, rememberedRocks);
  const patId = st.patternId || rockMeta.patternId || 'quartz_vein';

  // Resolve this band's individual showing thickness (px) — supports ultra-thin 2px up to 96px
  const bandThickPx = Math.max(
    2,
    Math.min(
      96,
      st.bandThicknessPx ??
        round.veinBandThicknessByType?.[st.rockType] ??
        round.veinBandThicknessByType?.[patId] ??
        round.defaultBandThicknessPx ??
        (st.brushRadius * 2 || 28)
    )
  );

  // Resolve this band's individual symbol density (%) — supports very low 10% up to 200%
  const bandDensity = Math.max(
    10,
    Math.min(
      200,
      Math.round(
        st.symbolDensity ??
          round.veinBandDensityByType?.[st.rockType] ??
          round.veinBandDensityByType?.[patId] ??
          round.veinBandSymbolDensity ??
          100
      )
    )
  );

  // Build left/right offset boundary rails at ±(bandThickPx / 2) and normal vectors at each vertex
  const pts = st.points;
  const halfW = bandThickPx / 2;
  const leftRailPts: { x: number; y: number }[] = [];
  const rightRailPts: { x: number; y: number }[] = [];

  if (pts.length === 1) {
    leftRailPts.push({ x: pts[0].x - 10, y: pts[0].y - halfW }, { x: pts[0].x + 10, y: pts[0].y - halfW });
    rightRailPts.push({ x: pts[0].x - 10, y: pts[0].y + halfW }, { x: pts[0].x + 10, y: pts[0].y + halfW });
  } else {
    for (let i = 0; i < pts.length; i++) {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      let dx = pNext.x - pPrev.x;
      let dy = pNext.y - pPrev.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) {
        dx = 1;
        dy = 0;
      } else {
        dx /= len;
        dy /= len;
      }
      const nx = -dy;
      const ny = dx;
      leftRailPts.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
      rightRailPts.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
    }
  }

  const leftRailD =
    leftRailPts.length > 1
      ? leftRailPts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : '';
  const rightRailD =
    rightRailPts.length > 1
      ? rightRailPts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : '';
  const startCapD =
    leftRailPts.length > 0 && rightRailPts.length > 0
      ? `M ${leftRailPts[0].x.toFixed(1)} ${leftRailPts[0].y.toFixed(1)} L ${rightRailPts[0].x.toFixed(1)} ${rightRailPts[0].y.toFixed(1)}`
      : '';
  const endCapD =
    leftRailPts.length > 1 && rightRailPts.length > 1
      ? `M ${leftRailPts[leftRailPts.length - 1].x.toFixed(1)} ${leftRailPts[leftRailPts.length - 1].y.toFixed(1)} L ${rightRailPts[rightRailPts.length - 1].x.toFixed(1)} ${rightRailPts[rightRailPts.length - 1].y.toFixed(1)}`
      : '';

  // Multi-row symbol scaling + individual symbolSize multiplier:
  // As band size increases, symbol size increases first; when band size increases further (>= 26px, >= 46px, >= 68px), add extra symbol rows!
  const bandSymSizePct = Math.max(
    40,
    Math.min(
      220,
      Math.round(st.symbolSize ?? round.veinBandSymbolSize ?? 100)
    )
  );
  const symSizeScale = bandSymSizePct / 100;
  const rowCount =
    bandThickPx >= 68 ? 4 : bandThickPx >= 46 ? 3 : bandThickPx >= 26 ? 2 : 1;
  const effectiveRowHeight = bandThickPx / rowCount;
  const symH = Math.max(1.8, effectiveRowHeight * 0.43 * symSizeScale);
  const symW = Math.max(2.4, effectiveRowHeight * 0.49 * symSizeScale);
  const symStrokeW = Math.max(
    0.75,
    Math.min(2.6, effectiveRowHeight * 0.085 * Math.sqrt(symSizeScale))
  );

  const rowOffsets: number[] =
    rowCount === 1
      ? [0]
      : rowCount === 2
      ? [-bandThickPx * 0.24, bandThickPx * 0.24]
      : rowCount === 3
      ? [-bandThickPx * 0.31, 0, bandThickPx * 0.31]
      : [-bandThickPx * 0.35, -bandThickPx * 0.12, bandThickPx * 0.12, bandThickPx * 0.35];

  // Spacing step along the curve: controlled by bandDensity (from 10% wide spacing to 200% tight spacing)
  const baseSpacing = Math.max(8, effectiveRowHeight * 1.05 * Math.sqrt(symSizeScale));
  const stepDist = Math.max(5.5, baseSpacing * (100 / bandDensity));

  const sampledSymbols: { x: number; y: number; nx: number; ny: number; angleDeg: number }[] = [];
  if (pts.length === 1) {
    sampledSymbols.push({ x: pts[0].x, y: pts[0].y, nx: 0, ny: 1, angleDeg: 0 });
  } else {
    // Compute cumulative arc length
    const segLengths: number[] = [];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      const sl = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      segLengths.push(sl);
      totalLen += sl;
    }
    if (totalLen < 6) {
      sampledSymbols.push({ x: pts[0].x, y: pts[0].y, nx: 0, ny: 1, angleDeg: 0 });
    } else {
      const startOffset = Math.min(stepDist * 0.5, totalLen * 0.25);
      for (let dist = startOffset; dist <= totalLen - startOffset * 0.35; dist += stepDist) {
        let acc = 0;
        for (let i = 0; i < segLengths.length; i++) {
          const sl = segLengths[i];
          if (acc + sl >= dist || i === segLengths.length - 1) {
            const t = sl > 0.001 ? Math.max(0, Math.min(1, (dist - acc) / sl)) : 0;
            const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t;
            const y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
            const dx = pts[i + 1].x - pts[i].x;
            const dy = pts[i + 1].y - pts[i].y;
            const dLen = Math.hypot(dx, dy) || 1;
            const nx = -dy / dLen;
            const ny = dx / dLen;
            const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            sampledSymbols.push({ x, y, nx, ny, angleDeg });
            break;
          }
          acc += sl;
        }
      }
      if (sampledSymbols.length === 0) {
        const midIdx = Math.floor(pts.length / 2);
        const mp = pts[midIdx];
        const p0 = pts[Math.max(0, midIdx - 1)];
        const p1 = pts[Math.min(pts.length - 1, midIdx + 1)];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dLen = Math.hypot(dx, dy) || 1;
        sampledSymbols.push({
          x: mp.x,
          y: mp.y,
          nx: -dy / dLen,
          ny: dx / dLen,
          angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
        });
      }
    }
  }

  // Midpoint orientation tick & label (only shown after user feeds Dip Direction & Dip Amount)
  const isOriMeasured =
    st.orientationMeasured !== false &&
    st.foliationDipDirection !== undefined &&
    st.foliationDipAmount !== undefined;
  const dipDir = st.foliationDipDirection ?? 135;
  const dipAmt = st.foliationDipAmount ?? 60;
  const {
    mid,
    ux: tickUx,
    uy: tickUy,
    labelAngleDeg: bandAngleDeg,
  } = computeTraceScreenDipTickVector(
    pts,
    st.panel,
    dipDir,
    round.tunnelDriveDirection,
    horizontalContinuousStrip
      ? { horizontalContinuousStrip: true, isVerticalShaft }
      : undefined
  );
  const tickLen = halfW + (isReportSheet ? 15 : 22);
  const tickX = mid.x + tickUx * tickLen;
  const tickY = mid.y + tickUy * tickLen;

  const outlineColor = isSelected ? '#d97706' : '#0f172a';
  const railStrokeW = bandThickPx < 6 ? 1.0 : isSelected ? 2.4 : 1.5;
  const bandPolygonD =
    isColor && leftRailPts.length > 1 && rightRailPts.length > 1
      ? `${leftRailPts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')} ${[...rightRailPts]
          .reverse()
          .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')} Z`
      : '';

  return (
    <g
      onClick={onClick}
      className={onClick ? 'cursor-pointer' : undefined}
    >
      {/* 0. Mild geological colour tint fill in Colour Mode */}
      {isColor && bandPolygonD && (
        <path
          d={bandPolygonD}
          fill={rockMeta.colorTint || '#fef9c3'}
          fillOpacity={0.68}
          stroke="none"
        />
      )}
      {/* 1. Clean Left & Right Parallel Geological Boundary Outline Rails */}
      {leftRailD && (
        <path
          d={leftRailD}
          fill="none"
          stroke={outlineColor}
          strokeWidth={railStrokeW}
          strokeDasharray={patId === 'shear_zone' ? '7,3' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {rightRailD && (
        <path
          d={rightRailD}
          fill="none"
          stroke={outlineColor}
          strokeWidth={railStrokeW}
          strokeDasharray={patId === 'shear_zone' ? '7,3' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {startCapD && (
        <path
          d={startCapD}
          fill="none"
          stroke={outlineColor}
          strokeWidth={railStrokeW * 0.85}
          strokeLinecap="round"
        />
      )}
      {endCapD && (
        <path
          d={endCapD}
          fill="none"
          stroke={outlineColor}
          strokeWidth={railStrokeW * 0.85}
          strokeLinecap="round"
        />
      )}

      {/* 2. Thickness-Scaled & Multi-Row Geological Structure Symbols Inside Outline */}
      {sampledSymbols.map((pt, idx) =>
        rowOffsets.map((rowOff, rIdx) => {
          // Stagger alternate rows slightly along tangent for natural geological symbol packing
          const tangentRad = (pt.angleDeg * Math.PI) / 180;
          const staggerAlong = rowCount > 1 && rIdx % 2 === 1 ? stepDist * 0.25 : 0;
          const sx = pt.x + pt.nx * rowOff + Math.cos(tangentRad) * staggerAlong;
          const sy = pt.y + pt.ny * rowOff + Math.sin(tangentRad) * staggerAlong;
          return (
            <g
              key={`${idx}-${rIdx}`}
              transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${pt.angleDeg.toFixed(1)})`}
            >
              {renderVeinFoliationStructureSymbolAtOrigin(
                patId,
                st.rockType,
                symW,
                symH,
                symStrokeW,
                outlineColor,
                false
              )}
            </g>
          );
        })
      )}

      {/* 5. Dip Direction Tick & Inline Label (dip values shown only after manual Compass input) */}
      {isOriMeasured && (
        <>
          <line
            x1={mid.x}
            y1={mid.y}
            x2={tickX}
            y2={tickY}
            stroke={outlineColor}
            strokeWidth={isReportSheet ? 2.4 : 2.9}
          />
          <circle
            cx={tickX}
            cy={tickY}
            r={isReportSheet ? 2.2 : 2.8}
            fill={outlineColor}
          />
        </>
      )}
      <text
        x={mid.x}
        y={mid.y - halfW - (isReportSheet ? 5 : 7)}
        textAnchor="middle"
        transform={`rotate(${bandAngleDeg.toFixed(1)}, ${mid.x.toFixed(1)}, ${(mid.y - halfW - (isReportSheet ? 5 : 7)).toFixed(1)})`}
        fontSize={isReportSheet ? '12.5' : '15.5'}
        fontWeight="900"
        fontFamily="Arial, sans-serif"
        fill={isSelected ? '#b45309' : '#0f172a'}
        stroke="#ffffff"
        strokeWidth={isReportSheet ? '3' : '3.6'}
        paintOrder="stroke"
      >
        {isOriMeasured
          ? `${rockMeta.code} ${String(dipDir).padStart(3, '0')}°/${dipAmt}°`
          : rockMeta.code}
      </text>
    </g>
  );
};

interface FieldLiveCompassInclinometerProps {
  tunnelDriveDirection?: number;
  tunnelDriveAzimuth?: number;
  activePanel: FieldPanelId;
  dipDirection: number;
  dipAmount: number;
  strike: number;
  crownDipSign: '+90' | '-90';
  selectedSetId: FieldJointGroupingId;
  activeToolMode?: string;
  modeLabel?: string;
  selectedItemLabel?: string | null;
  showGroupingSelector?: boolean;
  showSetSelector?: boolean;
  onChangeDipDirection: (nextDipDir: number) => void;
  onChangeDipAmount: (nextDipAmount: number) => void;
  onChangeCrownDipSign?: (nextSign: '+90' | '-90') => void;
  onChangeSetId: (nextSet: FieldJointGroupingId) => void;
  compact?: boolean;
  onUndo?: () => void;
  undoDisabled?: boolean;
  isStrikeMeasuredPanel?: boolean;
  tracePivotEndpoint?: 'start' | 'end' | null;
  orientationEditAxis?: 'dip_amount' | 'dip_direction' | null;
  isPivotPromptActive?: boolean;
  onSelectTracePivotEndpoint?: (endpoint: 'start' | 'end') => void;
  onCompletePivotStep?: () => void;
}

/**
 * Stagnant Tunnel-Drive Compass & Inclinometer Dial
 * - Outer compass frame is fixed ("stagnant") with Tunnel Drive Direction at the top (12 o'clock).
 * - Inner needle is rotatable by dragging directly on the dial, tapping +/- buttons, or typing degrees.
 * - Used across ALL panels (Face, Crown, Left Wall, Right Wall) & Dip Plane Surfaces for manual entry.
 */
export const FieldLiveCompassInclinometer: React.FC<
  FieldLiveCompassInclinometerProps
> = ({
  tunnelDriveDirection,
  tunnelDriveAzimuth,
  activePanel,
  dipDirection,
  dipAmount,
  strike,
  crownDipSign = '+90',
  selectedSetId,
  activeToolMode,
  modeLabel,
  selectedItemLabel,
  showGroupingSelector = false,
  showSetSelector = false,
  onChangeDipDirection,
  onChangeDipAmount,
  onChangeCrownDipSign,
  onChangeSetId,
  compact = false,
  onUndo,
  undoDisabled = false,
  isStrikeMeasuredPanel = false,
  tracePivotEndpoint = null,
  orientationEditAxis = null,
  isPivotPromptActive = false,
  onSelectTracePivotEndpoint,
  onCompletePivotStep,
}) => {
  const compassSvgRef = useRef<SVGSVGElement | null>(null);
  const inclinometerSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingCompass, setDraggingCompass] = useState(false);
  const [draggingInclinometer, setDraggingInclinometer] = useState(false);

  const effectiveDrive = Number.isFinite(tunnelDriveDirection)
    ? Number(tunnelDriveDirection)
    : Number.isFinite(tunnelDriveAzimuth)
    ? Number(tunnelDriveAzimuth)
    : 45;
  const normDrive = ((effectiveDrive % 360) + 360) % 360;
  // Tunnel Drive Quadrants: Top (12 o'clock) is ALWAYS Tunnel Drive Direction, then +90° clockwise per quadrant
  const panelTopAz = normDrive;
  const q1Drive = normDrive;
  const q2Drive = (normDrive + 90) % 360;
  const q3Drive = (normDrive + 180) % 360;
  const q4Drive = (normDrive + 270) % 360;

  const safeDipDir = Number.isFinite(dipDirection) ? ((dipDirection % 360) + 360) % 360 : 135;
  const safeDipAmt = Number.isFinite(dipAmount) ? Math.max(0, Math.min(90, dipAmount)) : 60;
  const needleRelativeDeg = (((safeDipDir - panelTopAz) % 360) + 360) % 360;

  const updateCompassFromPointer = (clientX: number, clientY: number) => {
    const svg = compassSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const relDeg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    const nextGlobalDipDir = Math.round((panelTopAz + relDeg) % 360);
    onChangeDipDirection(nextGlobalDipDir);
  };

  const updateInclinometerFromPointer = (clientX: number, clientY: number) => {
    const svg = inclinometerSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.25;
    const cy = rect.top + rect.height * 0.18;
    const dx = Math.max(1, clientX - cx);
    const dy = Math.max(0, clientY - cy);
    const degFromHoriz = Math.round(
      Math.max(0, Math.min(90, (Math.atan2(dy, dx) * 180) / Math.PI))
    );
    onChangeDipAmount(degFromHoriz);
  };

  const needleRad = ((needleRelativeDeg - 90) * Math.PI) / 180;
  const perpRad = needleRad + Math.PI / 2;
  const tipX = 75 + 50 * Math.cos(needleRad);
  const tipY = 75 + 50 * Math.sin(needleRad);
  const tailX = 75 - 38 * Math.cos(needleRad);
  const tailY = 75 - 38 * Math.sin(needleRad);
  const sideLx = 75 + 7 * Math.cos(perpRad);
  const sideLy = 75 + 7 * Math.sin(perpRad);
  const sideRx = 75 - 7 * Math.cos(perpRad);
  const sideRy = 75 - 7 * Math.sin(perpRad);

  const incRad = (safeDipAmt * Math.PI) / 180;
  const incPivotX = 28;
  const incPivotY = 22;
  const incRadius = 68;
  const incTipX = incPivotX + incRadius * Math.cos(incRad);
  const incTipY = incPivotY + incRadius * Math.sin(incRad);

  const relDirLabel = getTunnelRelativeDirectionLabel(safeDipDir);

  if (compact) {
    const matrix = calculateSurfaceApparentTraceAngles(safeDipDir, safeDipAmt, normDrive);
    const panelInfo =
      activePanel === 'face'
        ? matrix.face
        : activePanel === 'left_wall'
        ? matrix.leftWall
        : activePanel === 'right_wall'
        ? matrix.rightWall
        : matrix.crown;
    const computedStrike = Number.isFinite(strike)
      ? ((Math.round(strike) % 360) + 360) % 360
      : (Math.round(safeDipDir) - 90 + 360) % 360;

    return (
      <div className="bg-slate-950 text-slate-100 rounded-xl p-2 border border-slate-800 select-none shrink-0 flex flex-col gap-2">
        {/* Top Single-Line Instrument Summary & Quick Actions */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/90 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-mono min-w-0 truncate">
            <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-slate-100 font-bold truncate">
              {selectedItemLabel || modeLabel || 'Ready to Trace'}
            </span>
            <span className="text-slate-600 shrink-0">·</span>
            <span className="text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              Strike {String(computedStrike).padStart(3, '0')}°
            </span>
            <span className="text-slate-600 shrink-0">·</span>
            <span className="text-amber-300 font-bold tabular-nums whitespace-nowrap shrink-0">
              Trace {panelInfo.apparentDipDeg}° ({panelInfo.isTrueDip ? 'True' : 'App.'})
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onChangeCrownDipSign && (
              <button
                type="button"
                onClick={() => onChangeCrownDipSign(crownDipSign === '+90' ? '-90' : '+90')}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  crownDipSign === '+90'
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/50 hover:bg-sky-500/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/50 hover:bg-amber-500/30'
                }`}
                title="Flip Dip Direction 180° (Inwards vs Outwards)"
              >
                {crownDipSign === '+90' ? 'Inwards (+90°)' : 'Outwards (−90°)'}
              </button>
            )}
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={undoDisabled}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10.5px] font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                title="Undo Last Trace or Projection"
              >
                Undo
              </button>
            )}
          </div>
        </div>

        {/* 2-Column Expanded Compass & Inclinometer Station */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Left Instrument: Compass Azimuth (Dip Direction) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2 flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
              <span className="text-slate-400 font-bold uppercase tracking-wider">
                Dip Direction
              </span>
              <span className="text-amber-300 font-black text-xs tabular-nums whitespace-nowrap">
                {String(Math.round(safeDipDir)).padStart(3, '0')}° · {relDirLabel}
              </span>
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              <svg
                ref={compassSvgRef}
                viewBox="0 0 150 150"
                className="w-24 h-24 sm:w-28 sm:h-28 touch-none cursor-grab active:cursor-grabbing shrink-0"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingCompass(true);
                  updateCompassFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!draggingCompass) return;
                  updateCompassFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => setDraggingCompass(false)}
              >
                <circle cx="75" cy="75" r="68" fill="#0f172a" stroke="#475569" strokeWidth="2.2" />
                <circle cx="75" cy="75" r="48" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
                  const r = ((deg - 90) * Math.PI) / 180;
                  const innerR = deg % 90 === 0 ? 57 : 61;
                  return (
                    <line
                      key={deg}
                      x1={75 + innerR * Math.cos(r)}
                      y1={75 + innerR * Math.sin(r)}
                      x2={75 + 66 * Math.cos(r)}
                      y2={75 + 66 * Math.sin(r)}
                      stroke={deg % 90 === 0 ? '#64748b' : '#334155'}
                      strokeWidth={deg % 90 === 0 ? '1.6' : '1'}
                    />
                  );
                })}
                <line x1="75" y1="16" x2="75" y2="134" stroke="#1e293b" strokeWidth="1.1" />
                <line x1="16" y1="75" x2="134" y2="75" stroke="#1e293b" strokeWidth="1.1" />
                <polygon points="75,5 70,13 80,13" fill="#22d3ee" />
                <text x="75" y="24" textAnchor="middle" fill="#22d3ee" fontSize="9.5" fontWeight="900" fontFamily="monospace">
                  F {String(Math.round(q1Drive)).padStart(3, '0')}°
                </text>
                <text x="128" y="78" textAnchor="end" fill="#38bdf8" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                  R {Math.round(q2Drive)}°
                </text>
                <text x="22" y="78" textAnchor="start" fill="#cbd5e1" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                  L {Math.round(q4Drive)}°
                </text>
                <text x="75" y="136" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                  B {Math.round(q3Drive)}°
                </text>
                <polygon points={`${tailX},${tailY} ${sideLx},${sideLy} ${sideRx},${sideRy}`} fill="#94a3b8" stroke="#0f172a" strokeWidth="1" />
                <polygon points={`${tipX},${tipY} ${sideLx},${sideLy} ${sideRx},${sideRy}`} fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.2" />
                <circle cx={tipX} cy={tipY} r="5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />
                <circle cx="75" cy="75" r="5.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.8" />
              </svg>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={360}
                    value={dipDirection}
                    onChange={(e) =>
                      onChangeDipDirection(((parseInt(e.target.value, 10) || 0) % 360 + 360) % 360)
                    }
                    className="w-full text-center font-mono text-sm font-black text-amber-300 bg-slate-950 border border-slate-700 rounded-lg py-1.5 tabular-nums focus:outline-none focus:border-amber-400"
                    title="Dip Direction (0°–360°)"
                  />
                  <span className="text-xs font-mono text-slate-400 font-bold">°</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeDipDirection((safeDipDir - 5 + 360) % 360)}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Decrease Dip Direction by 5°"
                  >
                    −5°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipDirection((safeDipDir - 1 + 360) % 360)}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Decrease Dip Direction by 1°"
                  >
                    −1°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipDirection((safeDipDir + 1) % 360)}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Increase Dip Direction by 1°"
                  >
                    +1°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipDirection((safeDipDir + 5) % 360)}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Increase Dip Direction by 5°"
                  >
                    +5°
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Instrument: Quadrant Inclinometer (Dip Amount) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2 flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
              <span className="text-slate-400 font-bold uppercase tracking-wider">
                Dip Amount
              </span>
              <span className="text-emerald-400 font-black text-xs tabular-nums whitespace-nowrap">
                {Math.round(safeDipAmt)}° dip
              </span>
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              <svg
                ref={inclinometerSvgRef}
                viewBox="0 0 120 115"
                className="w-24 h-24 sm:w-28 sm:h-28 touch-none cursor-grab active:cursor-grabbing shrink-0"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingInclinometer(true);
                  updateInclinometerFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!draggingInclinometer) return;
                  updateInclinometerFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => setDraggingInclinometer(false)}
              >
                <path
                  d={`M ${incPivotX} ${incPivotY} L ${incPivotX + incRadius} ${incPivotY} A ${incRadius} ${incRadius} 0 0 1 ${incPivotX} ${
                    incPivotY + incRadius
                  } Z`}
                  fill="#0f172a"
                  stroke="#475569"
                  strokeWidth="2"
                />
                {[0, 15, 30, 45, 60, 75, 90].map((deg) => {
                  const r = (deg * Math.PI) / 180;
                  const major = deg % 30 === 0;
                  const x1 = incPivotX + (incRadius - (major ? 9 : 5)) * Math.cos(r);
                  const y1 = incPivotY + (incRadius - (major ? 9 : 5)) * Math.sin(r);
                  const x2 = incPivotX + incRadius * Math.cos(r);
                  const y2 = incPivotY + incRadius * Math.sin(r);
                  const tx = incPivotX + (incRadius + 11) * Math.cos(r);
                  const ty = incPivotY + (incRadius + 11) * Math.sin(r);
                  return (
                    <g key={deg}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={major ? '#94a3b8' : '#475569'}
                        strokeWidth={major ? '1.6' : '1'}
                      />
                      {major && (
                        <text
                          x={tx}
                          y={ty + 3}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {deg}°
                        </text>
                      )}
                    </g>
                  );
                })}
                <line
                  x1={incPivotX}
                  y1={incPivotY}
                  x2={incTipX}
                  y2={incTipY}
                  stroke="#10b981"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx={incTipX} cy={incTipY} r="5.5" fill="#10b981" stroke="#0f172a" strokeWidth="1.5" />
                <circle cx={incPivotX} cy={incPivotY} r="4.5" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
              </svg>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={dipAmount}
                    onChange={(e) =>
                      onChangeDipAmount(Math.max(0, Math.min(90, parseInt(e.target.value, 10) || 0)))
                    }
                    className="w-16 text-center font-mono text-sm font-black text-emerald-300 bg-slate-950 border border-slate-700 rounded-lg py-1 tabular-nums focus:outline-none focus:border-emerald-400"
                    title="Dip Amount (0°–90°)"
                  />
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={safeDipAmt}
                    onChange={(e) => onChangeDipAmount(parseInt(e.target.value, 10) || 0)}
                    className="flex-1 min-w-0 accent-emerald-400 cursor-pointer"
                    title="Slide to adjust Dip Amount (0°–90°)"
                  />
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeDipAmount(Math.max(0, dipAmount - 5))}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Decrease Dip Amount by 5°"
                  >
                    −5°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipAmount(Math.max(0, dipAmount - 1))}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Decrease Dip Amount by 1°"
                  >
                    −1°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipAmount(Math.min(90, dipAmount + 1))}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Increase Dip Amount by 1°"
                  >
                    +1°
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDipAmount(Math.min(90, dipAmount + 5))}
                    className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-[10.5px] font-mono font-bold text-slate-200 cursor-pointer tabular-nums"
                    title="Increase Dip Amount by 5°"
                  >
                    +5°
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 bg-slate-900 text-slate-100 rounded-xl p-2.5 border border-slate-700 select-none">
      <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
        <div className="flex items-center gap-1.5">
          <Compass className="w-4 h-4 text-amber-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-100">
            Tunnel-Relative Compass &amp; Clinometer
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-amber-300 truncate max-w-[140px]">
            {selectedItemLabel
              ? `Editing ${selectedItemLabel}`
              : modeLabel ||
                (activeToolMode === 'dip_surface'
                  ? 'Dip Surface Mode'
                  : 'Manual Compass Entry')}
          </span>
        </div>
      </div>

      {/* Only show Joint Grouping buttons when in Joint Grouping mode */}
      {(showGroupingSelector || showSetSelector) && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeSetId('unassigned')}
            className={`px-2 py-1 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
              selectedSetId === 'unassigned'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            J (Black)
          </button>
          {FIELD_JOINT_SET_IDS.map((setId) => {
            const col = FIELD_JOINT_GROUP_COLORS[setId];
            return (
              <button
                key={setId}
                type="button"
                onClick={() => onChangeSetId(setId)}
                style={{
                  borderColor: col.stroke,
                  backgroundColor:
                    selectedSetId === setId ? col.stroke : undefined,
                }}
                className={`px-2 py-1 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                  selectedSetId === setId
                    ? 'text-white shadow-xs'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {setId}
              </button>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Compass & Clinometer Dials (Enabled on ALL panels including Crown) */}
      <div className="grid grid-cols-2 gap-2 items-center">
        {/* 1. TUNNEL-RELATIVE COMPASS (Dip Direction 000°-360° across All Panels) */}
        <div className="flex flex-col items-center bg-slate-950/80 rounded-lg p-1.5 border border-slate-800">
          <div className="text-[10px] font-mono text-slate-400 mb-0.5 truncate max-w-[150px]">
            Dip: <strong className="text-amber-400">{String(safeDipDir).padStart(3, '0')}° ({relDirLabel})</strong>
          </div>
          <svg
            ref={compassSvgRef}
            viewBox="0 0 150 150"
            className="w-20 h-20 sm:w-24 sm:h-24 xl:w-28 xl:h-28 touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingCompass(true);
              updateCompassFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingCompass) return;
              updateCompassFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingCompass(false)}
          >
            <circle
              cx="75"
              cy="75"
              r="66"
              fill="#0f172a"
              stroke="#475569"
              strokeWidth="2.5"
            />
            <circle
              cx="75"
              cy="75"
              r="54"
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="2,3"
            />
            <line x1="75" y1="21" x2="75" y2="129" stroke="#1e293b" strokeWidth="1" />
            <line x1="21" y1="75" x2="129" y2="75" stroke="#1e293b" strokeWidth="1" />

            {/* Tunnel Reference Direction Labels (Top is always Tunnel Drive Direction, +90° each quadrant clockwise) */}
            <polygon points="75,6 70,15 80,15" fill="#22d3ee" />
            <text
              x="75"
              y="24"
              textAnchor="middle"
              fill="#22d3ee"
              fontSize="8"
              fontWeight="900"
              fontFamily="monospace"
            >
              {String(q1Drive).padStart(3, '0')}° FWD
            </text>
            <text
              x="129"
              y="78"
              textAnchor="middle"
              fill="#38bdf8"
              fontSize="7.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {String(q2Drive).padStart(3, '0')}° R
            </text>
            <text
              x="21"
              y="78"
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="7.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {String(q4Drive).padStart(3, '0')}° L
            </text>
            <text
              x="75"
              y="136"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="7.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {String(q3Drive).padStart(3, '0')}° BACK
            </text>

            {/* Rotatable Dip-Direction Pointer */}
            <g>
              <polygon
                points={`${tailX},${tailY} ${sideLx},${sideLy} ${sideRx},${sideRy}`}
                fill="#94a3b8"
                stroke="#0f172a"
                strokeWidth="1"
              />
              <polygon
                points={`${tipX},${tipY} ${sideLx},${sideLy} ${sideRx},${sideRy}`}
                fill="#f59e0b"
                stroke="#fef3c7"
                strokeWidth="1.2"
              />
              <circle
                cx={tipX}
                cy={tipY}
                r="4.5"
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
              <circle
                cx="75"
                cy="75"
                r="5.5"
                fill="#f8fafc"
                stroke="#0f172a"
                strokeWidth="1.8"
              />
            </g>
          </svg>

          <div className="flex items-center justify-between w-full mt-1 px-1">
            <button
              type="button"
              onClick={() => onChangeDipDirection((safeDipDir - 2 + 360) % 360)}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[10px] font-mono cursor-pointer"
              title="Decrease Dip Direction"
            >
              ◄
            </button>
            <span className="text-xs font-mono font-bold text-amber-400">
              {String(safeDipDir).padStart(3, '0')}°
            </span>
            <button
              type="button"
              onClick={() => onChangeDipDirection((safeDipDir + 2) % 360)}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[10px] font-mono cursor-pointer"
              title="Increase Dip Direction"
            >
              ►
            </button>
          </div>
          <span className="text-[9px] text-slate-400">{relDirLabel} (000°–360°)</span>
        </div>

        {/* 2. FIELD INCLINOMETER (Dip Amount 0-90° across All Panels) */}
        <div className="flex flex-col items-center bg-slate-950/80 rounded-lg p-1.5 border border-slate-800">
          <div className="text-[10px] font-mono text-slate-400 mb-0.5">
            Inclinometer:{' '}
            <strong className="text-emerald-400">{dipAmount}° Dip</strong>
          </div>
          <svg
            ref={inclinometerSvgRef}
            viewBox="0 0 120 115"
            className="w-20 h-20 sm:w-24 sm:h-24 xl:w-28 xl:h-28 touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingInclinometer(true);
              updateInclinometerFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingInclinometer) return;
              updateInclinometerFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingInclinometer(false)}
          >
            <path
              d={`M ${incPivotX} ${incPivotY} L ${incPivotX + incRadius} ${incPivotY} A ${incRadius} ${incRadius} 0 0 1 ${incPivotX} ${
                incPivotY + incRadius
              } Z`}
              fill="#0f172a"
              stroke="#475569"
              strokeWidth="2"
            />
            {[0, 15, 30, 45, 60, 75, 90].map((deg) => {
              const r = (deg * Math.PI) / 180;
              const x1 = incPivotX + (incRadius - 7) * Math.cos(r);
              const y1 = incPivotY + (incRadius - 7) * Math.sin(r);
              const x2 = incPivotX + incRadius * Math.cos(r);
              const y2 = incPivotY + incRadius * Math.sin(r);
              const tx = incPivotX + (incRadius + 11) * Math.cos(r);
              const ty = incPivotY + (incRadius + 11) * Math.sin(r);
              return (
                <g key={deg}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94a3b8" strokeWidth="1.2" />
                  {deg % 30 === 0 && (
                    <text
                      x={tx}
                      y={ty + 3}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      {deg}°
                    </text>
                  )}
                </g>
              );
            })}

            <line
              x1={incPivotX}
              y1={incPivotY}
              x2={incTipX}
              y2={incTipY}
              stroke="#10b981"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle
              cx={incTipX}
              cy={incTipY}
              r="5.5"
              fill="#10b981"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
            <circle
              cx={incPivotX}
              cy={incPivotY}
              r="4.5"
              fill="#e2e8f0"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          </svg>

          <div className="flex items-center justify-between w-full mt-1 px-1">
            <button
              type="button"
              onClick={() => onChangeDipAmount(Math.max(0, dipAmount - 2))}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[10px] font-mono cursor-pointer"
              title="Decrease Dip Amount"
            >
              ◄
            </button>
            <span className="text-xs font-mono font-bold text-emerald-400">
              {dipAmount}°
            </span>
            <button
              type="button"
              onClick={() => onChangeDipAmount(Math.min(90, dipAmount + 2))}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[10px] font-mono cursor-pointer"
              title="Increase Dip Amount"
            >
              ►
            </button>
          </div>
          <span className="text-[9px] text-slate-400">Dip Angle (0–90°)</span>
        </div>
      </div>

      {/* Direct Numeric Fine Edit Row (Enabled on all panels including Crown) */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <label className="flex items-center justify-between bg-slate-800/80 px-2 py-1 rounded text-[10px] font-mono border border-slate-700/70 focus-within:border-amber-400">
          <span className="text-slate-400">Dip Dir°:</span>
          <input
            type="number"
            min={0}
            max={360}
            value={dipDirection}
            onChange={(e) =>
              onChangeDipDirection(
                ((parseInt(e.target.value, 10) || 0) % 360 + 360) % 360
              )
            }
            className="w-12 text-right font-bold text-amber-300 bg-transparent focus:outline-none"
          />
        </label>
        <label className="flex items-center justify-between bg-slate-800/80 px-2 py-1 rounded text-[10px] font-mono border border-slate-700/70 focus-within:border-emerald-400">
          <span className="text-slate-400">Dip Amt°:</span>
          <input
            type="number"
            min={0}
            max={90}
            value={dipAmount}
            onChange={(e) =>
              onChangeDipAmount(
                Math.max(0, Math.min(90, parseInt(e.target.value, 10) || 0))
              )
            }
            className="w-12 text-right font-bold text-emerald-300 bg-transparent focus:outline-none"
          />
        </label>
      </div>

      {/* Real-time Surface Apparent Dip vs True Dip conversion indicator */}
      {(() => {
        const matrix = calculateSurfaceApparentTraceAngles(safeDipDir, safeDipAmt, normDrive);
        const panelInfo =
          activePanel === 'face'
            ? matrix.face
            : activePanel === 'left_wall'
            ? matrix.leftWall
            : activePanel === 'right_wall'
            ? matrix.rightWall
            : matrix.crown;

        return (
          <div className="mt-1 pt-1.5 border-t border-slate-800/80 text-[10px] font-mono flex items-center justify-between gap-1.5 flex-wrap">
            <span className="text-slate-400">
              {activePanel === 'face'
                ? 'Face Apparent Trace:'
                : activePanel === 'crown'
                ? 'Crown Apparent Trace:'
                : 'Sidewall Trace:'}
            </span>
            <div className="flex items-center gap-1.5">
              <strong className="text-amber-300 font-bold tabular-nums">
                {`${panelInfo.apparentDipDeg}°`}
              </strong>
              <span
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold ${
                  panelInfo.isTrueDip
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : panelInfo.isHorizontal
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-amber-950 text-amber-300 border border-amber-800'
                }`}
                title={panelInfo.geologicalNote}
              >
                {panelInfo.isTrueDip
                  ? 'True Dip'
                  : panelInfo.isHorizontal
                  ? 'Horizontal (0°)'
                  : 'Apparent Dip'}
              </span>
              {onChangeCrownDipSign && (
                <button
                  type="button"
                  onClick={() => onChangeCrownDipSign(crownDipSign === '+90' ? '-90' : '+90')}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-[9px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                  title="Toggle Inwards (+90°) / Outwards (−90°)"
                >
                  {crownDipSign === '+90' ? 'Inwards' : 'Outwards'}
                </button>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};


/**
 * Renders an ISRM / USGS Structural Feature (Fault, Thrust Fault, Shear Zone, Fold Axis, Contact, Overbreak)
 * with perpendicular Dip Direction tick and inline Dip Direction / Dip Amount readout.
 */
export const FieldStructuralFeatureSvgElement: React.FC<{
  feature: FieldStructuralFeature;
  colorMode?: 'bw' | 'color';
  tunnelDriveDirection?: number;
  isSelected?: boolean;
  isCompactStrip?: boolean;
  horizontalContinuousStrip?: boolean;
  isVerticalShaft?: boolean;
  onClick?: (e: React.MouseEvent<SVGGElement>) => void;
}> = ({
  feature,
  colorMode = 'bw',
  tunnelDriveDirection = 45,
  isSelected = false,
  isCompactStrip = false,
  horizontalContinuousStrip = false,
  isVerticalShaft = false,
  onClick,
}) => {
  if (feature.points.length < 2) return null;
  const isLinear = feature.lineMode === 'linear';
  const d = isLinear
    ? feature.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ')
    : buildSmoothSvgPath(feature.points);

  const {
    mid,
    ux: tickUx,
    uy: tickUy,
    labelAngleDeg: deg,
  } = computeTraceScreenDipTickVector(
    feature.points,
    feature.panel,
    feature.dipDirection,
    tunnelDriveDirection,
    horizontalContinuousStrip
      ? { horizontalContinuousStrip: true, isVerticalShaft }
      : undefined
  );

  // Compute an inline label point along the feature at 64% arc length (away from the 50% dip tick)
  const inlineLabelSample = React.useMemo(() => {
    const pts = feature.points;
    let total = 0;
    const lens: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      lens.push(l);
      total += l;
    }
    if (total <= 1e-3) return { x: mid.x, y: mid.y, deg };
    const target = total * 0.64;
    let acc = 0;
    for (let i = 0; i < lens.length; i++) {
      const l = lens[i];
      if (acc + l >= target || i === lens.length - 1) {
        const t = l > 1e-4 ? Math.max(0.15, Math.min(0.85, (target - acc) / l)) : 0.5;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        let aDeg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
        if (aDeg > 90) aDeg -= 180;
        if (aDeg < -90) aDeg += 180;
        return {
          x: p0.x + (p1.x - p0.x) * t,
          y: p0.y + (p1.y - p0.y) * t,
          deg: aDeg,
        };
      }
      acc += l;
    }
    return { x: mid.x, y: mid.y, deg };
  }, [feature.points, mid.x, mid.y, deg]);

  const isColor = colorMode === 'color';
  const isFaultLike =
    feature.featureType === 'fault' || feature.featureType === 'thrust_fault';
  const isFold = feature.featureType === 'fold_axis';

  const strokeCol = isSelected
    ? '#d97706'
    : isColor && isFaultLike
    ? '#b91c1c'
    : isColor && feature.featureType === 'shear_zone'
    ? '#9333ea'
    : isColor && isFold
    ? '#0284c7'
    : '#0f172a';

  const rawStrokeW = Math.max(
    1.2,
    Math.min(
      18,
      feature.strokeWidthPx ?? (isFaultLike ? 4.2 : 3.2)
    )
  );
  const baseStrokeW = isCompactStrip
    ? Math.max(1.1, Math.min(2.4, rawStrokeW * 0.48))
    : rawStrokeW;
  const rawSymScale = Math.max(0.4, Math.min(2.5, (feature.symbolSize ?? 100) / 100));
  const symSizeScale = isCompactStrip ? rawSymScale * 0.55 : rawSymScale;
  const symDensityPct = Math.max(20, Math.min(220, feature.symbolDensity ?? 100));

  // Sample geological feature symbols along the path scaled by symbolDensity & symbolSize
  const baseTickStep = Math.max(16, 42 * (100 / symDensityPct));
  const tickPts: { x: number; y: number; nx: number; ny: number; tx: number; ty: number }[] = [];
  let accum = 0;
  for (let i = 1; i < feature.points.length; i++) {
    const a = feature.points[i - 1];
    const b = feature.points[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1) continue;
    const tx = (b.x - a.x) / segLen;
    const ty = (b.y - a.y) / segLen;
    const nx = -ty;
    const ny = tx;
    let dAlong = baseTickStep * 0.45 - accum;
    while (dAlong <= segLen) {
      if (dAlong >= 0) {
        tickPts.push({
          x: a.x + tx * dAlong,
          y: a.y + ty * dAlong,
          nx,
          ny,
          tx,
          ty,
        });
      }
      dAlong += baseTickStep;
    }
    accum = (accum + segLen) % baseTickStep;
  }

  const tickLen = (feature.featureType === 'shear_zone' ? 18 : 14) * Math.sqrt(symSizeScale);
  const tickX = mid.x + tickUx * tickLen;
  const tickY = mid.y + tickUy * tickLen;

  // Fault sub-type & HW/FW calculation
  const faultTypeShort =
    feature.faultSubType === 'normal_fault'
      ? 'NF'
      : feature.faultSubType === 'reverse_fault'
      ? 'RF'
      : feature.faultSubType === 'thrust_fault'
      ? 'TF'
      : feature.faultSubType === 'strike_slip_fault'
      ? 'SSF'
      : feature.faultSubType === 'oblique_fault'
      ? 'OSF'
      : feature.faultSubType === 'shear_gouge'
      ? 'FGZ'
      : feature.featureType === 'thrust_fault'
      ? 'TF'
      : 'FLT';
  const faultRole = feature.faultElementRole || 'fault_complete';
  const isFootWallRole = faultRole === 'footwall' || faultRole === 'foot_wall';
  const hwSign = feature.flipHwFw ? -1 : 1;
  const hwUx = tickUx * hwSign;
  const hwUy = tickUy * hwSign;
  const fwUx = -hwUx;
  const fwUy = -hwUy;
  const hwOffset = (isCompactStrip ? 16 : 26) * Math.sqrt(symSizeScale);
  const hwPt = { x: mid.x + hwUx * hwOffset, y: mid.y + hwUy * hwOffset };
  const fwPt = { x: mid.x + fwUx * hwOffset, y: mid.y + fwUy * hwOffset };

  // Orient polyline normal consistently onto the true Hanging Wall side
  const midSegIdx = Math.max(
    0,
    Math.min(feature.points.length - 2, Math.floor((feature.points.length - 1) / 2))
  );
  const midSegA = feature.points[midSegIdx];
  const midSegB = feature.points[midSegIdx + 1];
  const midSegLen = Math.hypot(midSegB.x - midSegA.x, midSegB.y - midSegA.y) || 1;
  const midSegNx = -(midSegB.y - midSegA.y) / midSegLen;
  const midSegNy = (midSegB.x - midSegA.x) / midSegLen;
  const hwNormalSign = midSegNx * hwUx + midSegNy * hwUy >= 0 ? 1 : -1;

  const rawFaultSub =
    feature.faultSubType ||
    (feature.featureType === 'thrust_fault'
      ? 'thrust_fault'
      : feature.featureType === 'shear_zone'
      ? 'shear_gouge'
      : 'normal_fault');
  const resolvedFaultSub =
    rawFaultSub === 'normal'
      ? 'normal_fault'
      : rawFaultSub === 'thrust'
      ? 'thrust_fault'
      : rawFaultSub;

  const isShearZoneFeature =
    feature.featureType === 'shear_zone' ||
    (isFaultLike && resolvedFaultSub === 'shear_gouge');

  const isReverseOrThrust =
    resolvedFaultSub === 'reverse_fault' ||
    resolvedFaultSub === 'thrust_fault' ||
    feature.featureType === 'thrust_fault';

  // Build dual boundary rail paths for Shear / Fault Gouge Zones (IS 7422-5)
  const shearHalfBand = Math.max(
    isCompactStrip ? 4.5 : 8.5,
    (isCompactStrip ? 5.5 : 10) * symSizeScale
  );
  const shearLeftPts: { x: number; y: number }[] = [];
  const shearRightPts: { x: number; y: number }[] = [];
  if (isShearZoneFeature) {
    for (let i = 0; i < feature.points.length; i++) {
      const pPrev = feature.points[Math.max(0, i - 1)];
      const pNext = feature.points[Math.min(feature.points.length - 1, i + 1)];
      const l = Math.hypot(pNext.x - pPrev.x, pNext.y - pPrev.y) || 1;
      const nx = -(pNext.y - pPrev.y) / l;
      const ny = (pNext.x - pPrev.x) / l;
      shearLeftPts.push({
        x: feature.points[i].x + nx * shearHalfBand,
        y: feature.points[i].y + ny * shearHalfBand,
      });
      shearRightPts.push({
        x: feature.points[i].x - nx * shearHalfBand,
        y: feature.points[i].y - ny * shearHalfBand,
      });
    }
  }
  const shearLeftD =
    shearLeftPts.length > 1
      ? isLinear
        ? shearLeftPts
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ')
        : buildSmoothSvgPath(shearLeftPts)
      : '';
  const shearRightD =
    shearRightPts.length > 1
      ? isLinear
        ? shearRightPts
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ')
        : buildSmoothSvgPath(shearRightPts)
      : '';

  // Fold sub-type & Axis / Limb / Crest calculation
  const foldSub = feature.foldSubType || 'anticline';
  const foldTypeShort =
    foldSub === 'syncline'
      ? 'SYN'
      : foldSub === 'overturned_fold'
      ? 'OVF'
      : foldSub === 'chevron_fold'
      ? 'CHV'
      : foldSub === 'recumbent_fold'
      ? 'REC'
      : foldSub === 'isoclinal_fold'
      ? 'ISO'
      : 'ANT';
  const foldRole = feature.foldElementRole || 'fold_complete';
  const limbOffset = (isCompactStrip ? 15 : 24) * Math.sqrt(symSizeScale);
  const limb1Pt = { x: mid.x + tickUx * limbOffset, y: mid.y + tickUy * limbOffset };
  const limb2Pt = { x: mid.x - tickUx * limbOffset, y: mid.y - tickUy * limbOffset };

  const computedFeatureTitle = isFaultLike
    ? faultRole === 'hanging_wall'
      ? `HW (${faultTypeShort})`
      : isFootWallRole
      ? `FW (${faultTypeShort})`
      : faultRole === 'fault_plane'
      ? `FP (${faultTypeShort})`
      : `FP-${faultTypeShort}`
    : isFold
    ? foldRole === 'fold_limb'
      ? `Limb (${foldTypeShort})`
      : foldRole === 'fold_crest'
      ? `Crest (${foldTypeShort})`
      : foldRole === 'fold_axis'
      ? `FA (${foldTypeShort})`
      : `Fold-${foldTypeShort}`
    : feature.label;

  return (
    <g onClick={onClick} className={onClick ? 'cursor-pointer' : undefined}>
      {/* IS 7422-5 Shear Zone / Fault Gouge Zone: gouge band backdrop + dual dashed shear boundaries */}
      {isShearZoneFeature && (
        <g>
          <path
            d={d}
            fill="none"
            stroke={isColor ? '#f3e8ff' : '#cbd5e1'}
            strokeOpacity="0.65"
            strokeWidth={shearHalfBand * 2}
            strokeLinecap="round"
          />
          {shearLeftD && (
            <path
              d={shearLeftD}
              fill="none"
              stroke={strokeCol}
              strokeWidth={Math.max(1.2, baseStrokeW * 0.48)}
              strokeDasharray="7,4"
              strokeLinecap="round"
            />
          )}
          {shearRightD && (
            <path
              d={shearRightD}
              fill="none"
              stroke={strokeCol}
              strokeWidth={Math.max(1.2, baseStrokeW * 0.48)}
              strokeDasharray="7,4"
              strokeLinecap="round"
            />
          )}
        </g>
      )}
      {!isShearZoneFeature && (
        <path
          d={d}
          fill="none"
          stroke={strokeCol}
          strokeWidth={isSelected ? baseStrokeW + 1.5 : baseStrokeW}
          strokeDasharray={
            feature.featureType === 'litho_contact'
              ? '10,6'
              : isFold && foldRole === 'fold_limb'
              ? '8,4'
              : isFold && foldRole === 'fold_crest'
              ? '4,4'
              : isFold
              ? '14,5,3,5'
              : feature.featureType === 'overbreak_cavity'
              ? '7,4'
              : isFaultLike && (faultRole === 'hanging_wall' || isFootWallRole)
              ? '8,4'
              : undefined
          }
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* IS 7422-5 Fault Subtype Symbols along Fault Plane */}
      {isFaultLike &&
        !isShearZoneFeature &&
        faultRole !== 'hanging_wall' &&
        !isFootWallRole &&
        tickPts.map((tp, idx) => {
          const hwNx = tp.nx * hwNormalSign;
          const hwNy = tp.ny * hwNormalSign;

          if (resolvedFaultSub === 'thrust_fault') {
            // IS 7422-5 Thrust Fault: filled sawtooth triangles pointing into overriding HW block
            const th = 10.5 * symSizeScale;
            const tw = 6 * symSizeScale;
            return (
              <polygon
                key={idx}
                points={`${tp.x + hwNx * th},${tp.y + hwNy * th} ${tp.x - tp.tx * tw},${tp.y - tp.ty * tw} ${tp.x + tp.tx * tw},${tp.y + tp.ty * tw}`}
                fill={strokeCol}
              />
            );
          }

          if (resolvedFaultSub === 'reverse_fault') {
            // IS 7422-5 Reverse Fault: solid rectangular bars on upthrown HW side
            const bh = 7.2 * symSizeScale;
            const bw = 4.2 * symSizeScale;
            return (
              <polygon
                key={idx}
                points={`${tp.x - tp.tx * bw},${tp.y - tp.ty * bw} ${tp.x + tp.tx * bw},${tp.y + tp.ty * bw} ${tp.x + tp.tx * bw + hwNx * bh},${tp.y + tp.ty * bw + hwNy * bh} ${tp.x - tp.tx * bw + hwNx * bh},${tp.y - tp.ty * bw + hwNy * bh}`}
                fill={strokeCol}
              />
            );
          }

          if (resolvedFaultSub === 'strike_slip_fault') {
            // IS 7422-5 Strike-Slip Fault: opposing parallel shear half-arrows on opposite sides
            const off = 5.2 * symSizeScale;
            const halfLen = 9.5 * symSizeScale;
            const barb = 4.5 * symSizeScale;
            const ax1 = tp.x + hwNx * off;
            const ay1 = tp.y + hwNy * off;
            const ax2 = tp.x - hwNx * off;
            const ay2 = tp.y - hwNy * off;
            const sw = Math.max(1.3, baseStrokeW * 0.48);
            return (
              <g key={idx} stroke={strokeCol} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path
                  d={`M ${ax1 - tp.tx * halfLen} ${ay1 - tp.ty * halfLen} L ${ax1 + tp.tx * halfLen} ${ay1 + tp.ty * halfLen} L ${ax1 + tp.tx * (halfLen - barb) + hwNx * barb} ${ay1 + tp.ty * (halfLen - barb) + hwNy * barb}`}
                />
                <path
                  d={`M ${ax2 + tp.tx * halfLen} ${ay2 + tp.ty * halfLen} L ${ax2 - tp.tx * halfLen} ${ay2 - tp.ty * halfLen} L ${ax2 - tp.tx * (halfLen - barb) - hwNx * barb} ${ay2 - tp.ty * (halfLen - barb) - hwNy * barb}`}
                />
              </g>
            );
          }

          if (resolvedFaultSub === 'oblique_fault') {
            // IS 7422-5 Oblique-Slip Fault: HW downthrow bar+dot & opposing strike-slip half-arrow
            const barLen = 8.5 * symSizeScale;
            const off = 5.5 * symSizeScale;
            const halfLen = 8.5 * symSizeScale;
            const barb = 4.0 * symSizeScale;
            const sw = Math.max(1.3, baseStrokeW * 0.48);
            const tipX = tp.x + hwNx * barLen;
            const tipY = tp.y + hwNy * barLen;
            const ax1 = tp.x + hwNx * off + tp.tx * (5 * symSizeScale);
            const ay1 = tp.y + hwNy * off + tp.ty * (5 * symSizeScale);
            const ax2 = tp.x - hwNx * off - tp.tx * (3 * symSizeScale);
            const ay2 = tp.y - hwNy * off - tp.ty * (3 * symSizeScale);
            return (
              <g key={idx} stroke={strokeCol} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <line x1={tp.x} y1={tp.y} x2={tipX} y2={tipY} />
                <circle cx={tipX} cy={tipY} r={2.3 * symSizeScale} fill={strokeCol} stroke="none" />
                <path
                  d={`M ${ax1 - tp.tx * halfLen * 0.6} ${ay1 - tp.ty * halfLen * 0.6} L ${ax1 + tp.tx * halfLen * 0.7} ${ay1 + tp.ty * halfLen * 0.7} L ${ax1 + tp.tx * (halfLen * 0.7 - barb) + hwNx * barb} ${ay1 + tp.ty * (halfLen * 0.7 - barb) + hwNy * barb}`}
                />
                <path
                  d={`M ${ax2 + tp.tx * halfLen * 0.7} ${ay2 + tp.ty * halfLen * 0.7} L ${ax2 - tp.tx * halfLen * 0.7} ${ay2 - tp.ty * halfLen * 0.7} L ${ax2 - tp.tx * (halfLen * 0.7 - barb) - hwNx * barb} ${ay2 - tp.ty * (halfLen * 0.7 - barb) - hwNy * barb}`}
                />
              </g>
            );
          }

          // IS 7422-5 Normal Fault (default): perpendicular downthrow bar tick & filled dot on HW side
          const barLen = 8.8 * symSizeScale;
          const tipX = tp.x + hwNx * barLen;
          const tipY = tp.y + hwNy * barLen;
          return (
            <g key={idx}>
              <line
                x1={tp.x}
                y1={tp.y}
                x2={tipX}
                y2={tipY}
                stroke={strokeCol}
                strokeWidth={Math.max(1.4, baseStrokeW * 0.52)}
                strokeLinecap="round"
              />
              <circle cx={tipX} cy={tipY} r={2.5 * symSizeScale} fill={strokeCol} />
            </g>
          );
        })}

      {/* IS 7422-5 / ISRM Overbreak / Cavity Boundary: open alternating hachure ticks into cavity side */}
      {feature.featureType === 'overbreak_cavity' &&
        tickPts.map((tp, idx) => {
          const hwNx = tp.nx * hwNormalSign;
          const hwNy = tp.ny * hwNormalSign;
          const hMain = 9.5 * symSizeScale;
          const hSub = 5.5 * symSizeScale;
          const sw = Math.max(1.2, baseStrokeW * 0.5);
          const subX = tp.x + tp.tx * (8 * symSizeScale);
          const subY = tp.y + tp.ty * (8 * symSizeScale);
          return (
            <g key={idx} stroke={strokeCol} strokeWidth={sw} strokeLinecap="round">
              <line x1={tp.x} y1={tp.y} x2={tp.x + hwNx * hMain} y2={tp.y + hwNy * hMain} />
              <line x1={subX} y1={subY} x2={subX + hwNx * hSub} y2={subY + hwNy * hSub} />
            </g>
          );
        })}

      {/* Hanging Wall (HW) & Footwall (FW) Structural Block Denotation across Fault Plane */}
      {!isCompactStrip &&
        isFaultLike &&
        (faultRole === 'fault_complete' ||
          faultRole === 'hanging_wall' ||
          isFootWallRole) &&
        feature.showHwFw !== false && (
          <g>
            {(faultRole === 'fault_complete' || faultRole === 'hanging_wall') && (
              <g
                transform={`translate(${
                  faultRole === 'hanging_wall' ? mid.x : hwPt.x
                }, ${faultRole === 'hanging_wall' ? mid.y - 18 : hwPt.y})`}
              >
                <rect
                  x="-22"
                  y="-9"
                  width="44"
                  height="17"
                  rx="4"
                  fill={isColor ? '#fef2f2' : '#ffffff'}
                  stroke={strokeCol}
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={strokeCol}
                >
                  HW {isReverseOrThrust ? '▲' : '▼'}
                </text>
              </g>
            )}
            {(faultRole === 'fault_complete' || isFootWallRole) && (
              <g
                transform={`translate(${
                  isFootWallRole ? mid.x : fwPt.x
                }, ${isFootWallRole ? mid.y - 18 : fwPt.y})`}
              >
                <rect
                  x="-22"
                  y="-9"
                  width="44"
                  height="17"
                  rx="4"
                  fill={isColor ? '#f0fdf4' : '#ffffff'}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#0f172a"
                >
                  FW {isReverseOrThrust ? '▼' : '▲'}
                </text>
              </g>
            )}
          </g>
        )}

      {/* IS 7422-5 Shear Zone / Fault Gouge Braided S-C Lenses */}
      {isShearZoneFeature &&
        tickPts.map((tp, idx) => {
          const lx = 11 * symSizeScale;
          const ly = shearHalfBand * 0.72;
          const sw = Math.max(1.15, baseStrokeW * 0.45);
          return (
            <g key={idx} stroke={strokeCol} strokeWidth={sw} fill="none" strokeLinecap="round">
              <path
                d={`M ${tp.x - tp.tx * lx} ${tp.y - tp.ty * lx} Q ${tp.x + tp.nx * ly} ${tp.y + tp.ny * ly}, ${tp.x + tp.tx * lx} ${tp.y + tp.ty * lx} Q ${tp.x - tp.nx * ly} ${tp.y - tp.ny * ly}, ${tp.x - tp.tx * lx} ${tp.y - tp.ty * lx}`}
              />
              <line
                x1={tp.x - tp.nx * (ly * 0.55) - tp.tx * (lx * 0.38)}
                y1={tp.y - tp.ny * (ly * 0.55) - tp.ty * (lx * 0.38)}
                x2={tp.x + tp.nx * (ly * 0.55) + tp.tx * (lx * 0.38)}
                y2={tp.y + tp.ny * (ly * 0.55) + tp.ty * (lx * 0.38)}
              />
            </g>
          );
        })}

      {/* IS 7422-5 Fold Axis, Subtype Symbols, Fold Limb & Fold Crest Symbols */}
      {isFold &&
        tickPts.map((tp, idx) => {
          const aLen = 10 * symSizeScale;
          const aHead = 4 * symSizeScale;
          const hwNx = tp.nx * hwNormalSign;
          const hwNy = tp.ny * hwNormalSign;
          const sw = Math.max(1.2, baseStrokeW * 0.5);

          if (foldRole === 'fold_crest') {
            return (
              <path
                key={idx}
                d={`M ${tp.x - tp.tx * 7} ${tp.y - tp.ty * 7} Q ${tp.x + hwNx * 9 * symSizeScale} ${tp.y + hwNy * 9 * symSizeScale}, ${tp.x + tp.tx * 7} ${tp.y + tp.ty * 7}`}
                fill="none"
                stroke={strokeCol}
                strokeWidth={isCompactStrip ? '1.3' : '2'}
              />
            );
          }
          if (foldRole === 'fold_limb') {
            return (
              <line
                key={idx}
                x1={tp.x}
                y1={tp.y}
                x2={tp.x + hwNx * 8 * symSizeScale}
                y2={tp.y + hwNy * 8 * symSizeScale}
                stroke={strokeCol}
                strokeWidth={isCompactStrip ? '1.3' : '2'}
              />
            );
          }

          if (foldSub === 'overturned_fold') {
            // IS 7422-5 Overturned Fold: U-bent twin arrows curving around to point on same limb side
            const spanT = 4.5 * symSizeScale;
            const reachN = 10.5 * symSizeScale;
            const loopN = 14.5 * symSizeScale;
            const p1x = tp.x - tp.tx * spanT;
            const p1y = tp.y - tp.ty * spanT;
            const p2x = tp.x + tp.tx * spanT;
            const p2y = tp.y + tp.ty * spanT;
            const tip1x = p1x + hwNx * reachN;
            const tip1y = p1y + hwNy * reachN;
            const tip2x = p2x + hwNx * reachN;
            const tip2y = p2y + hwNy * reachN;
            const c1x = p1x - hwNx * loopN;
            const c1y = p1y - hwNy * loopN;
            const c2x = p2x - hwNx * loopN;
            const c2y = p2y - hwNy * loopN;
            return (
              <g key={idx}>
                <path
                  d={`M ${tip1x} ${tip1y} L ${p1x - hwNx * 6 * symSizeScale} ${p1y - hwNy * 6 * symSizeScale} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2x - hwNx * 6 * symSizeScale} ${p2y - hwNy * 6 * symSizeScale} L ${tip2x} ${tip2y}`}
                  fill="none"
                  stroke={strokeCol}
                  strokeWidth={sw}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${tip1x + hwNx * aHead},${tip1y + hwNy * aHead} ${tip1x - tp.tx * aHead * 0.8},${tip1y - tp.ty * aHead * 0.8} ${tip1x + tp.tx * aHead * 0.8},${tip1y + tp.ty * aHead * 0.8}`}
                  fill={strokeCol}
                />
                <polygon
                  points={`${tip2x + hwNx * aHead},${tip2y + hwNy * aHead} ${tip2x - tp.tx * aHead * 0.8},${tip2y - tp.ty * aHead * 0.8} ${tip2x + tp.tx * aHead * 0.8},${tip2y + tp.ty * aHead * 0.8}`}
                  fill={strokeCol}
                />
              </g>
            );
          }

          if (foldSub === 'chevron_fold') {
            // IS 7422-5 Chevron / Kink Fold: sharp angular V-kink chevron limb ticks straddling the axis
            const kinkT = 6.5 * symSizeScale;
            const wingN = 8.5 * symSizeScale;
            return (
              <g key={idx} fill="none" stroke={strokeCol} strokeWidth={sw * 1.15} strokeLinecap="round" strokeLinejoin="round">
                <path
                  d={`M ${tp.x - tp.tx * kinkT - hwNx * wingN} ${tp.y - tp.ty * kinkT - hwNy * wingN} L ${tp.x} ${tp.y} L ${tp.x - tp.tx * kinkT + hwNx * wingN} ${tp.y - tp.ty * kinkT + hwNy * wingN}`}
                />
                <path
                  d={`M ${tp.x + tp.tx * (kinkT * 0.85) - hwNx * (wingN * 0.75)} ${tp.y + tp.ty * (kinkT * 0.85) - hwNy * (wingN * 0.75)} L ${tp.x + tp.tx * (kinkT * 1.45)} ${tp.y + tp.ty * (kinkT * 1.45)} L ${tp.x + tp.tx * (kinkT * 0.85) + hwNx * (wingN * 0.75)} ${tp.y + tp.ty * (kinkT * 0.85) + hwNy * (wingN * 0.75)}`}
                />
              </g>
            );
          }

          if (foldSub === 'recumbent_fold') {
            // IS 7422-5 Recumbent Fold: double-loop recumbent limb arrows across sub-horizontal trace
            const spanT = 6 * symSizeScale;
            const reachN = 10 * symSizeScale;
            const axStart = tp.x - tp.tx * spanT - hwNx * reachN;
            const ayStart = tp.y - tp.ty * spanT - hwNy * reachN;
            const axEnd = tp.x + tp.tx * spanT + hwNx * reachN;
            const ayEnd = tp.y + tp.ty * spanT + hwNy * reachN;
            return (
              <g key={idx}>
                <path
                  d={`M ${axStart} ${ayStart} C ${tp.x - tp.tx * spanT + hwNx * reachN * 1.2} ${tp.y - tp.ty * spanT + hwNy * reachN * 1.2}, ${tp.x + tp.tx * spanT - hwNx * reachN * 1.2} ${tp.y + tp.ty * spanT - hwNy * reachN * 1.2}, ${axEnd} ${ayEnd}`}
                  fill="none"
                  stroke={strokeCol}
                  strokeWidth={sw}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${axStart - hwNx * aHead},${ayStart - hwNy * aHead} ${axStart - tp.tx * aHead * 0.85},${ayStart - tp.ty * aHead * 0.85} ${axStart + tp.tx * aHead * 0.85},${ayStart + tp.ty * aHead * 0.85}`}
                  fill={strokeCol}
                />
                <polygon
                  points={`${axEnd + hwNx * aHead},${ayEnd + hwNy * aHead} ${axEnd - tp.tx * aHead * 0.85},${ayEnd - tp.ty * aHead * 0.85} ${axEnd + tp.tx * aHead * 0.85},${ayEnd + tp.ty * aHead * 0.85}`}
                  fill={strokeCol}
                />
              </g>
            );
          }

          if (foldSub === 'isoclinal_fold') {
            // IS 7422-5 Isoclinal Fold: parallel paired same-way limb dip arrows
            const sepT = 3.8 * symSizeScale;
            const p1x = tp.x - tp.tx * sepT;
            const p1y = tp.y - tp.ty * sepT;
            const p2x = tp.x + tp.tx * sepT;
            const p2y = tp.y + tp.ty * sepT;
            const tip1x = p1x + hwNx * aLen;
            const tip1y = p1y + hwNy * aLen;
            const tip2x = p2x + hwNx * aLen;
            const tip2y = p2y + hwNy * aLen;
            return (
              <g key={idx}>
                <line
                  x1={p1x - hwNx * (aLen * 0.65)}
                  y1={p1y - hwNy * (aLen * 0.65)}
                  x2={tip1x}
                  y2={tip1y}
                  stroke={strokeCol}
                  strokeWidth={sw}
                />
                <line
                  x1={p2x - hwNx * (aLen * 0.65)}
                  y1={p2y - hwNy * (aLen * 0.65)}
                  x2={tip2x}
                  y2={tip2y}
                  stroke={strokeCol}
                  strokeWidth={sw}
                />
                <polygon
                  points={`${tip1x + hwNx * aHead},${tip1y + hwNy * aHead} ${tip1x - tp.tx * aHead * 0.8},${tip1y - tp.ty * aHead * 0.8} ${tip1x + tp.tx * aHead * 0.8},${tip1y + tp.ty * aHead * 0.8}`}
                  fill={strokeCol}
                />
                <polygon
                  points={`${tip2x + hwNx * aHead},${tip2y + hwNy * aHead} ${tip2x - tp.tx * aHead * 0.8},${tip2y - tp.ty * aHead * 0.8} ${tip2x + tp.tx * aHead * 0.8},${tip2y + tp.ty * aHead * 0.8}`}
                  fill={strokeCol}
                />
              </g>
            );
          }

          return (
            <g key={idx}>
              <line
                x1={tp.x - tp.nx * aLen}
                y1={tp.y - tp.ny * aLen}
                x2={tp.x + tp.nx * aLen}
                y2={tp.y + tp.ny * aLen}
                stroke={strokeCol}
                strokeWidth={sw}
              />
              {foldSub === 'syncline' ? (
                <>
                  <polygon
                    points={`${tp.x + tp.nx * 2},${tp.y + tp.ny * 2} ${tp.x + tp.nx * (2 + aHead) - tp.tx * aHead},${tp.y + tp.ny * (2 + aHead) - tp.ty * aHead} ${tp.x + tp.nx * (2 + aHead) + tp.tx * aHead},${tp.y + tp.ny * (2 + aHead) + tp.ty * aHead}`}
                    fill={strokeCol}
                  />
                  <polygon
                    points={`${tp.x - tp.nx * 2},${tp.y - tp.ny * 2} ${tp.x - tp.nx * (2 + aHead) - tp.tx * aHead},${tp.y - tp.ny * (2 + aHead) - tp.ty * aHead} ${tp.x - tp.nx * (2 + aHead) + tp.tx * aHead},${tp.y - tp.ny * (2 + aHead) + tp.ty * aHead}`}
                    fill={strokeCol}
                  />
                </>
              ) : (
                <>
                  <polygon
                    points={`${tp.x + tp.nx * (aLen + aHead)},${tp.y + tp.ny * (aLen + aHead)} ${tp.x + tp.nx * (aLen - 1) - tp.tx * aHead},${tp.y + tp.ny * (aLen - 1) - tp.ty * aHead} ${tp.x + tp.nx * (aLen - 1) + tp.tx * aHead},${tp.y + tp.ny * (aLen - 1) + tp.ty * aHead}`}
                    fill={strokeCol}
                  />
                  <polygon
                    points={`${tp.x - tp.nx * (aLen + aHead)},${tp.y - tp.ny * (aLen + aHead)} ${tp.x - tp.nx * (aLen - 1) - tp.tx * aHead},${tp.y - tp.ny * (aLen - 1) - tp.ty * aHead} ${tp.x - tp.nx * (aLen - 1) + tp.tx * aHead},${tp.y - tp.ny * (aLen - 1) + tp.ty * aHead}`}
                    fill={strokeCol}
                  />
                </>
              )}
            </g>
          );
        })}

      {/* Fold Crest (CR) & Opposing Limbs (L1 / L2) Badges when Fold Complete is active */}
      {!isCompactStrip && isFold && foldRole === 'fold_complete' && (
        <g>
          {feature.showFoldCrest !== false && (
            <g transform={`translate(${mid.x}, ${mid.y + 18 * symSizeScale})`}>
              <rect
                x="-28"
                y="-9"
                width="56"
                height="17"
                rx="4"
                fill={isColor ? '#e0f2fe' : '#ffffff'}
                stroke={strokeCol}
                strokeWidth="1.6"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="900"
                fontFamily="IBM Plex Mono, monospace"
                fill={strokeCol}
              >
                ⌒ CREST
              </text>
            </g>
          )}
          {feature.showFoldLimbs !== false && (
            <>
              <g transform={`translate(${limb1Pt.x}, ${limb1Pt.y})`}>
                <rect
                  x="-23"
                  y="-9"
                  width="46"
                  height="17"
                  rx="4"
                  fill={isColor ? '#f0f9ff' : '#ffffff'}
                  stroke={strokeCol}
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={strokeCol}
                >
                  LIMB 1
                </text>
              </g>
              <g transform={`translate(${limb2Pt.x}, ${limb2Pt.y})`}>
                <rect
                  x="-23"
                  y="-9"
                  width="46"
                  height="17"
                  rx="4"
                  fill={isColor ? '#f0f9ff' : '#ffffff'}
                  stroke={strokeCol}
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={strokeCol}
                >
                  LIMB 2
                </text>
              </g>
            </>
          )}
        </g>
      )}

      {feature.featureType === 'litho_contact' &&
        tickPts.map((tp, idx) => {
          const cLen = 4.8 * symSizeScale;
          const hwNx = tp.nx * hwNormalSign;
          const hwNy = tp.ny * hwNormalSign;
          return (
            <line
              key={idx}
              x1={tp.x}
              y1={tp.y}
              x2={tp.x + hwNx * cLen}
              y2={tp.y + hwNy * cLen}
              stroke={strokeCol}
              strokeWidth={Math.max(1.1, baseStrokeW * 0.45)}
            />
          );
        })}

      {/* Perpendicular Dip Direction Tick & Tip Dot at Midpoint (only after manual Compass input) */}
      {feature.orientationMeasured !== false && (
        <>
          <line
            x1={mid.x}
            y1={mid.y}
            x2={tickX}
            y2={tickY}
            stroke={strokeCol}
            strokeWidth={isCompactStrip ? '1.5' : '2.4'}
          />
          <circle cx={tickX} cy={tickY} r={(isCompactStrip ? 1.8 : 2.4) * Math.sqrt(symSizeScale)} fill={strokeCol} />
        </>
      )}

      {/* Clean inline structural label placed directly ON the feature line at its free segment */}
      <g transform={`translate(${inlineLabelSample.x.toFixed(1)}, ${inlineLabelSample.y.toFixed(1)}) rotate(${inlineLabelSample.deg.toFixed(1)})`}>
        <text
          x="0"
          y="0"
          dy="0.32em"
          textAnchor="middle"
          fontSize={isCompactStrip ? '8.2' : '12.5'}
          fontWeight="900"
          fontFamily="Arial, sans-serif"
          fill={strokeCol}
          stroke="#ffffff"
          strokeWidth={isCompactStrip ? '2.5' : '3.4'}
          paintOrder="stroke"
        >
          {feature.orientationMeasured !== false
            ? `${computedFeatureTitle} ${String(feature.dipDirection).padStart(3, '0')}°/${feature.dipAmount}°`
            : computedFeatureTitle}
        </text>
      </g>
    </g>
  );
};

/**
 * Dedicated ISRM / Engineering Geology Hydrogeological Symbol Glyph for each of the 6 Groundwater Conditions:
 * - 'Dry': Crossed-out dry circle (Ø) with radiating dry ticks (no moisture)
 * - 'Damp': Moist dark stain patch with double wavy capillary vapor lines & fine stipple dots (no free drops)
 * - 'Wet': Continuous wet surface film meniscus bar with surface sheen arc & 3 resting film beads
 * - 'Dripping': Overhanging rock joint ledge with 3 staggered falling teardrops + downward drip arrows & splash ring
 * - 'Flowing': Spring discharge orifice (○~) with 3 continuous sinusoidal flowing stream waves & flow arrowheads
 * - 'High Pressure': Pressurized fracture nozzle diamond/burst with 3 high-velocity radiating water jet arrows & pressure arcs
 */
export const FieldWaterConditionGlyph: React.FC<{
  condition: FieldWaterCondition;
  colorMode?: 'bw' | 'color';
}> = ({ condition, colorMode = 'color' }) => {
  const isColor = colorMode === 'color';

  if (condition === 'Dry') {
    const strokeCol = isColor ? '#b45309' : '#0f172a';
    const fillCol = isColor ? '#fef3c7' : '#ffffff';
    return (
      <g>
        <circle
          cx="0"
          cy="0"
          r="11"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="2.2"
          strokeDasharray="4,2.5"
        />
        {/* Diagonal dry strike-through (Ø) */}
        <line
          x1="-8.5"
          y1="8.5"
          x2="8.5"
          y2="-8.5"
          stroke={strokeCol}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Radiating dry surface ticks */}
        <line x1="0" y1="-15" x2="0" y2="-12" stroke={strokeCol} strokeWidth="1.8" />
        <line x1="0" y1="12" x2="0" y2="15" stroke={strokeCol} strokeWidth="1.8" />
        <line x1="-15" y1="0" x2="-12" y2="0" stroke={strokeCol} strokeWidth="1.8" />
        <line x1="12" y1="0" x2="15" y2="0" stroke={strokeCol} strokeWidth="1.8" />
      </g>
    );
  }

  if (condition === 'Damp') {
    const strokeCol = isColor ? '#0d9488' : '#0f172a';
    const fillCol = isColor ? 'rgba(204, 251, 241, 0.85)' : '#ffffff';
    return (
      <g>
        {/* Damp stain boundary ellipse */}
        <ellipse
          cx="0"
          cy="0"
          rx="15"
          ry="10"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="2"
          strokeDasharray="3,2"
        />
        {/* Double wavy moisture / capillary stain lines (≈) */}
        <path
          d="M -10 -3 Q -5 -6, 0 -3 T 10 -3"
          fill="none"
          stroke={strokeCol}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M -10 3 Q -5 0, 0 3 T 10 3"
          fill="none"
          stroke={strokeCol}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Fine damp pore stipple dots */}
        <circle cx="-6" cy="-6.5" r="1.3" fill={strokeCol} />
        <circle cx="5" cy="-6.5" r="1.3" fill={strokeCol} />
        <circle cx="-4" cy="6.8" r="1.3" fill={strokeCol} />
        <circle cx="6" cy="6.8" r="1.3" fill={strokeCol} />
      </g>
    );
  }

  if (condition === 'Wet') {
    const strokeCol = isColor ? '#0284c7' : '#0f172a';
    const fillCol = isColor ? '#bae6fd' : '#ffffff';
    return (
      <g>
        {/* Rock discontinuity plane baseline */}
        <line
          x1="-15"
          y1="6"
          x2="15"
          y2="6"
          stroke={strokeCol}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Wet film meniscus layer & sheen */}
        <path
          d="M -13 6 C -10 -3, 10 -3, 13 6 Z"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="2"
        />
        {/* 3 resting surface film beads along the wet plane */}
        <path
          d="M -9 6 A 3.2 3.2 0 0 1 -2.6 6 Z"
          fill={strokeCol}
        />
        <path
          d="M -3.2 6 A 3.6 3.6 0 0 1 3.2 6 Z"
          fill={strokeCol}
        />
        <path
          d="M 2.6 6 A 3.2 3.2 0 0 1 9 6 Z"
          fill={strokeCol}
        />
        {/* Parallel wet film underline */}
        <line
          x1="-12"
          y1="10"
          x2="12"
          y2="10"
          stroke={strokeCol}
          strokeWidth="1.8"
          strokeDasharray="4,2"
        />
      </g>
    );
  }

  if (condition === 'Dripping') {
    const strokeCol = isColor ? '#2563eb' : '#0f172a';
    const fillCol = isColor ? '#93c5fd' : '#ffffff';
    return (
      <g>
        {/* Top overhanging fracture ledge */}
        <line
          x1="-14"
          y1="-12"
          x2="14"
          y2="-12"
          stroke={strokeCol}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* 3 Staggered Falling Water Drops */}
        <path
          d="M -8 -9 C -6 -5, -4.5 -2, -4.5 0.5 A 3.5 3.5 0 1 1 -11.5 0.5 C -11.5 -2, -10 -5, -8 -9 Z"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="1.8"
        />
        <path
          d="M 0 -5 C 2 -1, 3.8 2, 3.8 4.8 A 3.8 3.8 0 1 1 -3.8 4.8 C -3.8 2, -2 -1, 0 -5 Z"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="1.8"
        />
        <path
          d="M 8 -9 C 10 -5, 11.5 -2, 11.5 0.5 A 3.5 3.5 0 1 1 4.5 0.5 C 4.5 -2, 6 -5, 8 -9 Z"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="1.8"
        />
        {/* Downward drip impact arrows & splash ring at bottom */}
        <line x1="0" y1="9" x2="0" y2="14" stroke={strokeCol} strokeWidth="1.8" />
        <ellipse
          cx="0"
          cy="14.5"
          rx="9"
          ry="2.5"
          fill="none"
          stroke={strokeCol}
          strokeWidth="1.6"
        />
      </g>
    );
  }

  if (condition === 'Flowing') {
    const strokeCol = isColor ? '#1d4ed8' : '#0f172a';
    const fillCol = isColor ? '#dbeafe' : '#ffffff';
    return (
      <g>
        {/* Hydrogeological spring / inflow source circle on left */}
        <circle
          cx="-11"
          cy="0"
          r="4.5"
          fill={fillCol}
          stroke={strokeCol}
          strokeWidth="2.2"
        />
        {/* 3 Continuous Flowing Sinusoidal Stream Waves with Arrowheads */}
        <path
          d="M -6 -6 Q -1 -11, 4 -6 T 14 -6"
          fill="none"
          stroke={strokeCol}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <polygon points="17,-6 12,-9 12,-3" fill={strokeCol} />

        <path
          d="M -6 0 Q -1 -5, 4 0 T 14 0"
          fill="none"
          stroke={strokeCol}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <polygon points="18,0 13,-3 13,3" fill={strokeCol} />

        <path
          d="M -6 6 Q -1 1, 4 6 T 14 6"
          fill="none"
          stroke={strokeCol}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <polygon points="17,6 12,3 12,9" fill={strokeCol} />
      </g>
    );
  }

  // 'High Pressure': Pressurized Water Inflow / Gusher Jet Symbol
  const nozzleCol = isColor ? '#dc2626' : '#0f172a';
  const jetCol = isColor ? '#0284c7' : '#0f172a';
  const fillCol = isColor ? '#fee2e2' : '#ffffff';
  return (
    <g>
      {/* Pressurized fracture diamond burst origin */}
      <polygon
        points="-14,0 -8,-7 -2,0 -8,7"
        fill={fillCol}
        stroke={nozzleCol}
        strokeWidth="2.2"
      />
      {/* 3 Radiating High-Velocity Pressurized Water Jets */}
      <line x1="-2" y1="-2" x2="15" y2="-11" stroke={jetCol} strokeWidth="2.5" />
      <polygon points="18,-13 11,-12 14,-7" fill={jetCol} />

      <line x1="-2" y1="0" x2="17" y2="0" stroke={jetCol} strokeWidth="2.8" />
      <polygon points="20,0 13,-3.5 13,3.5" fill={jetCol} />

      <line x1="-2" y1="2" x2="15" y2="11" stroke={jetCol} strokeWidth="2.5" />
      <polygon points="18,13 14,7 11,12" fill={jetCol} />

      {/* High-pressure shock wave arc */}
      <path
        d="M 5 -10 A 13 13 0 0 1 5 10"
        fill="none"
        stroke={nozzleCol}
        strokeWidth="1.9"
        strokeDasharray="2.5,2"
      />
    </g>
  );
};

export const FieldWaterSymbolPreviewSvg: React.FC<{
  condition: FieldWaterCondition;
  colorMode?: 'bw' | 'color';
}> = ({ condition, colorMode = 'color' }) => (
  <svg
    viewBox="-22 -18 44 36"
    className="w-11 h-8 rounded bg-white border border-slate-400 shrink-0"
  >
    <FieldWaterConditionGlyph condition={condition} colorMode={colorMode} />
  </svg>
);

/**
 * Renders ISRM Standard Hydrogeological Water / Seepage Symbol on Canvas & Sheet
 * Uses a dedicated symbol for each condition (Dry, Damp, Wet, Dripping, Flowing, High Pressure).
 */
export const FieldWaterSymbolSvgElement: React.FC<{
  mark: FieldWaterMark;
  colorMode?: 'bw' | 'color';
  scale?: number;
}> = ({ mark, colorMode = 'color', scale = 1 }) => {
  if (mark.points.length === 0) return null;
  const isColor = colorMode === 'color';
  const strokeCol =
    !isColor
      ? '#0f172a'
      : mark.condition === 'Dry'
      ? '#b45309'
      : mark.condition === 'Damp'
      ? '#0d9488'
      : mark.condition === 'Wet'
      ? '#0284c7'
      : mark.condition === 'Dripping'
      ? '#2563eb'
      : mark.condition === 'Flowing'
      ? '#1d4ed8'
      : '#dc2626';

  const midPt = mark.points[Math.floor(mark.points.length / 2)] || mark.points[0];
  const hasTrace =
    mark.points.length >= 2 &&
    Math.hypot(
      mark.points[mark.points.length - 1].x - mark.points[0].x,
      mark.points[mark.points.length - 1].y - mark.points[0].y
    ) > 12;

  return (
    <g>
      {/* If user dragged across a seepage zone / joint, render condition-specific seepage path */}
      {hasTrace && (
        <path
          d={buildSmoothSvgPath(mark.points)}
          fill="none"
          stroke={strokeCol}
          strokeWidth={mark.condition === 'Flowing' || mark.condition === 'High Pressure' ? 3.5 : 2.5}
          strokeDasharray={
            mark.condition === 'Dry'
              ? '6,4'
              : mark.condition === 'Damp'
              ? '2,4'
              : mark.condition === 'Wet'
              ? '10,3'
              : mark.condition === 'Dripping'
              ? '4,5'
              : undefined
          }
          strokeLinecap="round"
        />
      )}

      <g transform={`translate(${midPt.x}, ${midPt.y}) scale(${scale})`}>
        <FieldWaterConditionGlyph condition={mark.condition} colorMode={colorMode} />
        <text
          x="21"
          y="4"
          fontSize="12"
          fontWeight="900"
          fontFamily="IBM Plex Mono, monospace"
          fill={strokeCol}
          stroke="#ffffff"
          strokeWidth="3.5"
          paintOrder="stroke"
        >
          {mark.condition.toUpperCase()}
        </text>
      </g>
    </g>
  );
};

/**
 * Renders a Dip Plane Surface with a closed geological polygon outline and Dip Direction / Dip Amount inside
 */
export const FieldDipSurfaceSvgElement: React.FC<{
  surface: FieldDipPlaneSurface;
  isSelected?: boolean;
  colorMode?: 'bw' | 'color';
  patternPrefix?: string;
  onClick?: () => void;
}> = ({
  surface,
  isSelected = false,
  colorMode = 'bw',
  patternPrefix = 'fpat',
  onClick,
}) => {
  if (surface.points.length === 0) return null;
  const { outlinePolygon, centroid } =
    surface.outlinePolygon && surface.outlinePolygon.length >= 3
      ? {
          outlinePolygon: surface.outlinePolygon,
          centroid: {
            x:
              surface.outlinePolygon.reduce((s, p) => s + p.x, 0) /
              surface.outlinePolygon.length,
            y:
              surface.outlinePolygon.reduce((s, p) => s + p.y, 0) /
              surface.outlinePolygon.length,
          },
        }
      : buildDipSurfaceOutlineAndCentroid(surface.points, surface.brushRadius);

  const outlinePath =
    outlinePolygon.length >= 3
      ? outlinePolygon
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ') + ' Z'
      : '';

  const groupColor =
    colorMode === 'bw' && surface.setId !== 'unassigned'
      ? '#0f172a'
      : FIELD_JOINT_GROUP_COLORS[surface.setId]?.stroke || '#0f172a';

  const setPrefix = surface.setId === 'unassigned' ? '' : `${surface.setId} `;
  const dipRad = ((surface.dipDirection - 90) * Math.PI) / 180;
  const arrowX = centroid.x + 14 * Math.cos(dipRad);
  const arrowY = centroid.y - 8 + 14 * Math.sin(dipRad);

  return (
    <g onClick={onClick} className={onClick ? 'cursor-pointer' : undefined}>
      {outlinePath ? (
        <>
          <path
            d={outlinePath}
            fill={colorMode === 'bw' ? 'rgba(255,255,255,0.75)' : `${groupColor}18`}
            stroke="none"
          />
          <path
            d={outlinePath}
            fill={`url(#${patternPrefix}-dip-plane)`}
            stroke={isSelected ? '#d97706' : groupColor}
            strokeWidth={isSelected ? 3.5 : 2.2}
            strokeDasharray="6,3"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <circle
          cx={centroid.x}
          cy={centroid.y}
          r={surface.brushRadius}
          fill={`url(#${patternPrefix}-dip-plane)`}
          stroke={isSelected ? '#d97706' : groupColor}
          strokeWidth="2.2"
          strokeDasharray="6,3"
        />
      )}
      {/* Dip facet orientation symbol & clean interior text (dip values shown only after manual Compass input) */}
      {surface.orientationMeasured !== false && (
        <>
          <circle cx={centroid.x} cy={centroid.y - 8} r="3" fill={groupColor} />
          <line
            x1={centroid.x}
            y1={centroid.y - 8}
            x2={arrowX}
            y2={arrowY}
            stroke={groupColor}
            strokeWidth="2"
          />
        </>
      )}
      <text
        x={centroid.x}
        y={surface.orientationMeasured !== false ? centroid.y + 8 : centroid.y + 4}
        textAnchor="middle"
        fontSize="12"
        fontWeight="bold"
        fontFamily="monospace"
        fill={groupColor}
        stroke="#ffffff"
        strokeWidth="3.5"
        paintOrder="stroke"
      >
        {surface.orientationMeasured !== false
          ? `${setPrefix}${String(surface.dipDirection).padStart(3, '0')}°/${surface.dipAmount}°`
          : surface.setId === 'unassigned'
          ? 'Dip'
          : surface.setId}
      </text>
    </g>
  );
};

export function computeUnfoldedStripBoxes(
  location: FieldTunnelLocationItem,
  round: FieldExcavationRound,
  topStripOnly = false
) {
  const isVerticalShaft = isVerticalShaftLocation(location);
  const faceGeom = computePanelCanvasGeometry('face', location, round);
  const crownGeom = computePanelCanvasGeometry('crown', location, round);
  const leftWallGeom = computePanelCanvasGeometry('left_wall', location, round);
  const rightWallGeom = computePanelCanvasGeometry('right_wall', location, round);
  const shaftSnGeom = computePanelCanvasGeometry('shaft_sn', location, round);

  const splHeightM = faceGeom.splHeightM;
  const leftWallLengthM = faceGeom.leftWallLengthM || splHeightM;
  const rightWallLengthM = faceGeom.rightWallLengthM || splHeightM;
  const shaftSnLengthM = isVerticalShaft ? faceGeom.splHeightM : 0;
  const splRatio = faceGeom.splRatio;
  const crownLengthM = faceGeom.crownLengthM;
  const pullM = faceGeom.pullM;

  const activeShaftPanels = isVerticalShaft ? getActiveVerticalShaftPanels(round) : [];
  const hasShaftSn = isVerticalShaft && activeShaftPanels.includes('shaft_sn');

  const totalAvailW = topStripOnly ? 870 : 870;
  const maxAvailH = topStripOnly ? 260 : 145;
  const pullSpanM = Math.max(0.5, pullM);
  const leftSpanM = faceGeom.hasLeftWall ? Math.max(0.5, leftWallLengthM) : 0;
  const crownSpanM = faceGeom.hasCrown ? Math.max(0.5, crownLengthM) : 0;
  const rightSpanM = faceGeom.hasRightWall ? Math.max(0.5, rightWallLengthM) : 0;
  const shaftSnSpanM = hasShaftSn ? Math.max(0.5, shaftSnLengthM) : 0;
  const totalStripMetersW = Math.max(
    1,
    leftSpanM + crownSpanM + rightSpanM + shaftSnSpanM
  );
  const maxStripMetersH = pullSpanM;

  const stripPxPerMeter = Math.min(
    totalAvailW / totalStripMetersW,
    maxAvailH / Math.max(0.5, maxStripMetersH)
  );

  const stripLeftWallW = Number((leftSpanM * stripPxPerMeter).toFixed(1));
  const stripCrownW = Number((crownSpanM * stripPxPerMeter).toFixed(1));
  const stripRightWallW = Number((rightSpanM * stripPxPerMeter).toFixed(1));
  const stripShaftSnW = Number((shaftSnSpanM * stripPxPerMeter).toFixed(1));
  const stripWallW = stripLeftWallW || stripRightWallW || stripShaftSnW;
  const stripH = Number((pullSpanM * stripPxPerMeter).toFixed(1));
  const stripWallH = stripH;
  const stripCrownH = stripH;
  const stripLeftWallH = stripH;
  const stripRightWallH = stripH;
  const stripShaftSnH = stripH;

  const totalRenderedW =
    stripLeftWallW + stripCrownW + stripRightWallW + stripShaftSnW;
  const leftWallX = Number(((920 - totalRenderedW) / 2).toFixed(1));
  const crownX = Number((leftWallX + stripLeftWallW).toFixed(1));
  const rightWallX = Number((crownX + stripCrownW).toFixed(1));
  const shaftSnX = Number((rightWallX + stripRightWallW).toFixed(1));

  const maxFaceWidth = 510;
  const maxFaceHeight = 270;
  const facePxPerMeter = Math.min(
    maxFaceWidth / Math.max(1, faceGeom.tunnelW),
    maxFaceHeight / Math.max(1, faceGeom.tunnelH)
  );
  const idealFaceW = Number((faceGeom.tunnelW * facePxPerMeter).toFixed(1));
  const idealFaceH = Number((faceGeom.tunnelH * facePxPerMeter).toFixed(1));
  const stripY = topStripOnly ? 44 : 34;
  const faceTopY = topStripOnly ? 24 : Math.round(stripY + stripH + 155);
  const stripViewBoxH = topStripOnly ? Math.max(216, Math.round(stripY + stripH + 42)) : 790;

  return {
    faceGeom,
    crownGeom,
    leftWallGeom,
    rightWallGeom,
    shaftSnGeom,
    splHeightM,
    leftWallLengthM,
    rightWallLengthM,
    shaftSnLengthM,
    hasShaftSn,
    splRatio,
    crownLengthM,
    pullM,
    stripPxPerMeter,
    stripWallW,
    stripLeftWallW,
    stripRightWallW,
    stripCrownW,
    stripShaftSnW,
    totalRenderedW,
    stripWallH,
    stripLeftWallH,
    stripRightWallH,
    stripCrownH,
    stripShaftSnH,
    leftWallX,
    crownX,
    rightWallX,
    shaftSnX,
    faceTopY,
    idealFaceW,
    idealFaceH,
    stripY,
    stripH,
    stripViewBoxH,
  };
}

/**
 * Renders the combined Unfolded Geological Sketch (Left Wall | Crown | Right Wall + Tunnel Face)
 * in either Colourful ('color') or Monochrome Black & White ('bw') mode for Page 1 of the 2-Page Sheet,
 * OR renders ONLY the Top Portion (Left Wall | Crown | Right Wall) when topStripOnly={true}.
 */
export const FieldUnfoldedMonochromeSketchSvg: React.FC<{
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  rememberedRocks?: FieldRememberedRockItem[];
  colorMode?: 'color' | 'bw';
  topStripOnly?: boolean;
  hideLegend?: boolean;
  customViewBox?: string;
  svgClassName?: string;
  interactiveOverlay?: React.ReactNode;
  fullSvgOverlay?: React.ReactNode;
  onSvgPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onSvgPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onSvgPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}> = ({
  location,
  round,
  rememberedRocks = [],
  colorMode = 'color',
  topStripOnly = false,
  hideLegend = false,
  customViewBox,
  svgClassName,
  interactiveOverlay,
  fullSvgOverlay,
  onSvgPointerDown,
  onSvgPointerMove,
  onSvgPointerUp,
  svgRef,
}) => {
  const renderPanelContent = (
    panel: FieldPanelId,
    offsetX: number,
    offsetY: number,
    scaleX: number,
    scaleY: number,
    clipId: string,
    useContinuousCadMapping = false,
    targetBoxX = 0,
    targetBoxY = 0,
    targetBoxW = 100,
    targetBoxH = 100,
    panelGeom?: { boxX: number; boxY: number; boxW: number; boxH: number }
  ) => {
    const isVerticalShaftInStrip =
      location.undergroundSubMode === 'vertical_shaft' ||
      round.undergroundSubMode === 'vertical_shaft';

    const mapPt = (pt: FieldPoint2D): FieldPoint2D => {
      if (!useContinuousCadMapping || !panelGeom) return pt;
      const u = Math.max(
        0.002,
        Math.min(0.998, (pt.x - panelGeom.boxX) / Math.max(1, panelGeom.boxW))
      );
      const v = Math.max(
        0.002,
        Math.min(0.998, (pt.y - panelGeom.boxY) / Math.max(1, panelGeom.boxH))
      );
      if (
        isVerticalShaftInStrip &&
        (panel === 'left_wall' ||
          panel === 'crown' ||
          panel === 'right_wall' ||
          panel === 'shaft_sn')
      ) {
        return {
          x: Number((targetBoxX + u * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + v * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'left_wall') {
        // Horizontal X = Invert floor (v=1 -> sx=0) to Left Springline (v=0 -> sx=1)
        // Vertical Y = Face (u=1 -> sy=0 at top) to Start of Pull (u=0 -> sy=1 at bottom)
        const sx = 1 - v;
        const sy = 1 - u;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'crown') {
        // Horizontal X = Left Springline (u=0 -> sx=0) to Right Springline (u=1 -> sx=1)
        // Vertical Y = Face (v=0 -> sy=0 at top) to Start of Pull (v=1 -> sy=1 at bottom)
        const sx = u;
        const sy = v;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'right_wall' || panel === 'shaft_sn') {
        // Horizontal X = Right Springline (v=0 -> sx=0) to Right Invert floor (v=1 -> sx=1)
        // Vertical Y = Face (u=0 -> sy=0 at top) to Start of Pull (u=1 -> sy=1 at bottom)
        const sx = v;
        const sy = u;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      return pt;
    };

    const mapLithPt = (pt: FieldPoint2D): FieldPoint2D => {
      if (!useContinuousCadMapping || !panelGeom) return pt;
      const u = (pt.x - panelGeom.boxX) / Math.max(1, panelGeom.boxW);
      const v = (pt.y - panelGeom.boxY) / Math.max(1, panelGeom.boxH);
      if (
        isVerticalShaftInStrip &&
        (panel === 'left_wall' ||
          panel === 'crown' ||
          panel === 'right_wall' ||
          panel === 'shaft_sn')
      ) {
        return {
          x: Number((targetBoxX + u * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + v * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'left_wall') {
        const sx = 1 - v;
        const sy = 1 - u;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'crown') {
        const sx = u;
        const sy = v;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      if (panel === 'right_wall' || panel === 'shaft_sn') {
        const sx = v;
        const sy = u;
        return {
          x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
          y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
        };
      }
      return pt;
    };

    const dispGeomForPanel =
      useContinuousCadMapping && panel !== 'face'
        ? computeDisplayPanelGeometry(panel, location, round, 'field_canvas')
        : null;

    const scaleRadius =
      useContinuousCadMapping && panelGeom
        ? (() => {
            const isHorizPanel = isVerticalShaftInStrip || panel === 'crown';
            const sxScale = isHorizPanel
              ? targetBoxW / Math.max(1, panelGeom.boxW)
              : targetBoxW / Math.max(1, panelGeom.boxH);
            const syScale = isHorizPanel
              ? targetBoxH / Math.max(1, panelGeom.boxH)
              : targetBoxH / Math.max(1, panelGeom.boxW);
            const dispScale =
              dispGeomForPanel && dispGeomForPanel.pxPerMeter
                ? stripPxPerMeter / Math.max(1, dispGeomForPanel.pxPerMeter)
                : 0;
            return Math.max(sxScale, syScale, dispScale);
          })()
        : 1;

    const strokes = round.lithologyStrokes
      .filter((s) => s.panel === panel)
      .map((s) => {
        const rawStrokePoly =
          s.polygon && s.polygon.length >= 3 ? s.polygon : s.points;
        const isStrokeClosed =
          Boolean(s.isClosed) ||
          Boolean(s.polygon && s.polygon.length >= 3) ||
          (rawStrokePoly.length >= 3 &&
            Math.hypot(
              rawStrokePoly[0].x - rawStrokePoly[rawStrokePoly.length - 1].x,
              rawStrokePoly[0].y - rawStrokePoly[rawStrokePoly.length - 1].y
            ) < 48);
        const origRadius = s.brushRadius || 24;
        const rawPanelStrokeW =
          origRadius <= 8 ? Math.max(2, origRadius) : origRadius * 2;
        return useContinuousCadMapping
          ? {
              ...s,
              isClosed: isStrokeClosed,
              points: s.points.map(mapLithPt),
              polygon: s.polygon ? s.polygon.map(mapLithPt) : undefined,
              brushRadius: Math.max(2, Number((origRadius * scaleRadius).toFixed(1))),
              effectiveStrokeW: Math.max(
                2,
                Number((rawPanelStrokeW * scaleRadius).toFixed(1))
              ),
              bandThicknessPx: s.bandThicknessPx
                ? Math.max(4, Number((s.bandThicknessPx * scaleRadius).toFixed(1)))
                : undefined,
            }
          : {
              ...s,
              isClosed: isStrokeClosed,
              effectiveStrokeW: Math.max(2, Math.round(rawPanelStrokeW)),
            };
      });
    const planes = round.dipPlaneSurfaces
      .filter((p) => p.panel === panel)
      .map((p) => {
        const baseOutline =
          p.outlinePolygon && p.outlinePolygon.length >= 3
            ? p.outlinePolygon
            : buildDipSurfaceOutlineAndCentroid(p.points, p.brushRadius).outlinePolygon;
        return useContinuousCadMapping
          ? {
              ...p,
              points: p.points.map(mapPt),
              outlinePolygon: baseOutline.map(mapPt),
              brushRadius: Math.max(4, Number((p.brushRadius * scaleRadius).toFixed(1))),
            }
          : {
              ...p,
              outlinePolygon: baseOutline,
            };
      });
    const features = (round.structuralFeatures || [])
      .filter((f) => f.panel === panel)
      .map((f) => (useContinuousCadMapping ? { ...f, points: f.points.map(mapPt) } : f));
    const directTraces = round.jointTraces
      .filter((t) => t.panel === panel)
      .map((t) => {
        if (!useContinuousCadMapping) return t;
        if (t.metricPoints && t.metricPoints.length >= 2) {
          const pullLengthM = round.pullLengthMeters || 3.5;
          const wallHeightM = location.wallHeightM || location.heightM * 0.58;
          const widthM = location.widthM;
          const shaftArcLenM = Number(((Math.PI * Math.max(1, widthM)) / 4).toFixed(2));
          const mappedPoints = t.metricPoints.map((mp) => {
            let sx = 0;
            let sy = 0;
            if (isVerticalShaftInStrip) {
              sx = Math.max(0, Math.min(1, mp.x / Math.max(0.1, shaftArcLenM)));
              sy = Math.max(0, Math.min(1, (pullLengthM - mp.y) / pullLengthM));
            } else if (panel === 'left_wall') {
              sx = Math.max(0, Math.min(1, mp.y / wallHeightM));
              sy = Math.max(0, Math.min(1, (pullLengthM - mp.x) / pullLengthM));
            } else if (panel === 'crown') {
              const crownSpanM = Math.max(0.5, computeCrownLengthMeters(location) || widthM);
              sx = Math.max(0, Math.min(1, mp.x / crownSpanM));
              sy = Math.max(0, Math.min(1, (pullLengthM - mp.y) / pullLengthM));
            } else if (panel === 'right_wall' || panel === 'shaft_sn') {
              sx = Math.max(0, Math.min(1, (wallHeightM - mp.y) / wallHeightM));
              sy = Math.max(0, Math.min(1, (pullLengthM - mp.x) / pullLengthM));
            }
            return {
              x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
              y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
            };
          });
          return { ...t, points: mappedPoints };
        }
        return { ...t, points: t.points.map(mapPt) };
      });

    const projectedFaceTraces: FieldJointTrace[] = [];
    if (
      Boolean(round.show3DPlanePreview) &&
      useContinuousCadMapping &&
      (panel === 'left_wall' || panel === 'crown' || panel === 'right_wall') &&
      panelGeom
    ) {
      const faceTraces = round.jointTraces.filter(
        (t) =>
          t.panel === 'face' &&
          !t.isProjectedCut &&
          t.points &&
          t.points.length >= 2
      );
      const spatialGeom: TunnelSpatialGeometry = {
        widthM: location.widthM,
        heightM: location.heightM,
        wallHeightM: location.wallHeightM || location.heightM * 0.58,
        pullLengthM: round.pullLengthMeters || 3.5,
        driveAzimuthDeg: round.tunnelDriveDirection || 0,
        tunnelShape: location.shape as any,
        mappingDomain: location.mappingDomain,
        hasLeftWall: faceGeom.hasLeftWall,
        hasRightWall: faceGeom.hasRightWall,
        hasCrown: faceGeom.hasCrown,
      };
      const archTable = computeRoofArchArcLengthTable(spatialGeom);
      for (const ft of faceTraces) {
        if (typeof ft.dipDirection !== 'number' || typeof ft.dipAmount !== 'number') continue;
        if (ft.enabledCutPanels?.[panel] === false) continue;
        if (
          round.jointTraces.some(
            (existing) =>
              existing.isProjectedCut &&
              existing.projectedFromId === ft.id &&
              existing.panel === panel
          )
        ) {
          continue;
        }
        const anchor = deriveAnchorPointFromPoints(ft.points, 'face', spatialGeom);
        const plane = constructJointPlane(
          ft.dipDirection,
          ft.dipAmount,
          anchor,
          spatialGeom.driveAzimuthDeg
        );
        const inter = calculatePlaneSurfaceIntersections(plane, spatialGeom, 'face');

        let seg:
          | { p1: { x: number; y: number }; p2: { x: number; y: number }; lengthM: number }
          | undefined;
        let p1Mapped: FieldPoint2D | undefined;
        let p2Mapped: FieldPoint2D | undefined;

        if (panel === 'left_wall' && inter.leftWall && inter.leftWall.lengthM > 0.05) {
          seg = inter.leftWall;
          const sx1 = Math.max(0, Math.min(1, seg.p1.y / spatialGeom.wallHeightM));
          const sy1 = Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM));
          const sx2 = Math.max(0, Math.min(1, seg.p2.y / spatialGeom.wallHeightM));
          const sy2 = Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM));
          p1Mapped = {
            x: Number((targetBoxX + sx1 * targetBoxW).toFixed(1)),
            y: Number((targetBoxY + sy1 * targetBoxH).toFixed(1)),
          };
          p2Mapped = {
            x: Number((targetBoxX + sx2 * targetBoxW).toFixed(1)),
            y: Number((targetBoxY + sy2 * targetBoxH).toFixed(1)),
          };
        } else if (panel === 'crown' && inter.crown && inter.crown.lengthM > 0.05) {
          seg = inter.crown;
          if (inter.crown.curvedPoints && inter.crown.curvedPoints.length >= 2) {
            const mapCrownPts = (pts: { x: number; y: number; arcU?: number }[]) =>
              pts.map((cp) => {
                const sx = Math.max(0, Math.min(1, cp.arcU ?? archTable.yToArcU(cp.y)));
                const sy = Math.max(0, Math.min(1, 1 - cp.x / spatialGeom.pullLengthM));
                return {
                  x: Number((targetBoxX + sx * targetBoxW).toFixed(1)),
                  y: Number((targetBoxY + sy * targetBoxH).toFixed(1)),
                };
              });
            projectedFaceTraces.push({
              ...ft,
              id: `proj-${panel}-${ft.id}`,
              panel,
              points: mapCrownPts(inter.crown.curvedPoints),
              isProjectedCut: true,
              projectedFromId: ft.id,
            });
            if (inter.crown.secondaryCurvedSegments) {
              inter.crown.secondaryCurvedSegments.forEach((sec, secIdx) => {
                if (sec.points2D.length >= 2) {
                  projectedFaceTraces.push({
                    ...ft,
                    id: `proj-${panel}-${ft.id}-s${secIdx}`,
                    panel,
                    points: mapCrownPts(sec.points2D),
                    isProjectedCut: true,
                    projectedFromId: ft.id,
                  });
                }
              });
            }
            seg = undefined;
          } else {
            const sx1 = Math.max(0, Math.min(1, archTable.yToArcU(seg.p1.y)));
            const sy1 = Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM));
            const sx2 = Math.max(0, Math.min(1, archTable.yToArcU(seg.p2.y)));
            const sy2 = Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM));
            p1Mapped = {
              x: Number((targetBoxX + sx1 * targetBoxW).toFixed(1)),
              y: Number((targetBoxY + sy1 * targetBoxH).toFixed(1)),
            };
            p2Mapped = {
              x: Number((targetBoxX + sx2 * targetBoxW).toFixed(1)),
              y: Number((targetBoxY + sy2 * targetBoxH).toFixed(1)),
            };
          }
        } else if (panel === 'right_wall' && inter.rightWall && inter.rightWall.lengthM > 0.05) {
          seg = inter.rightWall;
          const sx1 = Math.max(0, Math.min(1, 1 - seg.p1.y / spatialGeom.wallHeightM));
          const sy1 = Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM));
          const sx2 = Math.max(0, Math.min(1, 1 - seg.p2.y / spatialGeom.wallHeightM));
          const sy2 = Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM));
          p1Mapped = {
            x: Number((targetBoxX + sx1 * targetBoxW).toFixed(1)),
            y: Number((targetBoxY + sy1 * targetBoxH).toFixed(1)),
          };
          p2Mapped = {
            x: Number((targetBoxX + sx2 * targetBoxW).toFixed(1)),
            y: Number((targetBoxY + sy2 * targetBoxH).toFixed(1)),
          };
        }

        if (seg && p1Mapped && p2Mapped) {
          projectedFaceTraces.push({
            ...ft,
            id: `proj-${panel}-${ft.id}`,
            panel,
            points: [p1Mapped, p2Mapped],
            isProjectedCut: true,
            projectedFromId: ft.id,
          });
        }
      }
    }
    const traces = [...directTraces, ...projectedFaceTraces];
    const waters = round.waterMarks
      .filter((w) => w.panel === panel)
      .map((w) =>
        useContinuousCadMapping
          ? {
              ...w,
              points: w.points.map(mapPt),
              brushRadius: Math.max(4, Number((w.brushRadius * scaleRadius).toFixed(1))),
            }
          : w
      );
    const isVerticalShaftForTraces =
      isVerticalShaftLocation(location) || round.undergroundSubMode === 'vertical_shaft';

    // Collect obstacles from structural features and dip surfaces so joint trace labels sit at the freest space on the trace
    const featureAndSurfaceObstacles: { x: number; y: number; radius?: number }[] = [];
    for (const f of features) {
      for (const fp of f.points) {
        featureAndSurfaceObstacles.push({ x: fp.x, y: fp.y, radius: useContinuousCadMapping ? 14 : 24 });
      }
    }
    for (const pl of planes) {
      if (pl.points && pl.points.length > 0) {
        const cx = pl.points.reduce((s, p) => s + p.x, 0) / pl.points.length;
        const cy = pl.points.reduce((s, p) => s + p.y, 0) / pl.points.length;
        featureAndSurfaceObstacles.push({ x: cx, y: cy, radius: useContinuousCadMapping ? 18 : 30 });
      }
    }

    const inlineLabels = computeTraceInlineLabelPlacements(traces, {
      isVerticalShaft: isVerticalShaftForTraces,
      fontSize: useContinuousCadMapping ? 7.6 : 10.2,
      extraObstacles: featureAndSurfaceObstacles,
      panelBounds: useContinuousCadMapping
        ? {
            minX: targetBoxX + 4,
            maxX: targetBoxX + targetBoxW - 4,
            minY: targetBoxY + 4,
            maxY: targetBoxY + targetBoxH - 4,
          }
        : undefined,
      location: useContinuousCadMapping ? undefined : location,
      round: useContinuousCadMapping ? undefined : round,
    });

    return (
      <g
        transform={
          useContinuousCadMapping
            ? undefined
            : `translate(${offsetX}, ${offsetY}) scale(${scaleX}, ${scaleY})`
        }
        clipPath={`url(#${clipId})`}
      >
        <g clipPath={!useContinuousCadMapping && panel === 'face' ? 'url(#clip-sheet-face-active)' : undefined}>
        {/* 1. Lithology fills (masked by any subsequent lithology_erase strokes), veins & foliation bands */}
        {strokes.map((st, idx) => {
          if (st.points.length === 0 || st.mode === 'lithology_erase') return null;
          const isBand = st.mode === 'vein_band' || st.mode === 'foliation_plane';
          if (isBand) {
            return (
              <FieldVeinFoliationBandSvgElement
                key={st.id}
                stroke={st}
                round={round}
                rememberedRocks={rememberedRocks}
                colorMode={colorMode}
                isReportSheet={true}
              />
            );
          }

          const subsequentErases = strokes
            .slice(idx + 1)
            .filter((s) => s.mode === 'lithology_erase' && s.points.length > 0);
          const maskId =
            subsequentErases.length > 0 ? `sheet-lith-mask-${panel}-${st.id}` : undefined;

          const info = resolveRockDisplayInfo(st.rockType, rememberedRocks);
          const patId = st.patternId || info.patternId;
          const strokePoly =
            st.polygon && st.polygon.length >= 3 ? st.polygon : st.points;
          const d =
            st.lineMode === 'linear'
              ? strokePoly
                  .map((p, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                  .join(' ')
              : buildSmoothSvgPath(strokePoly);
          const effectiveStrokeW =
            st.effectiveStrokeW ??
            Math.max(
              2,
              Math.round(
                st.brushRadius <= 8 ? Math.max(2, st.brushRadius) : st.brushRadius * 2
              )
            );
          const isClosed = Boolean(st.isClosed);
          const closedD = isClosed ? (d.endsWith('Z') || d.endsWith('z') ? d : `${d} Z`) : d;
          const indivLithDens = Math.round(
            st.symbolDensity ??
              round.lithologyDensityByRock?.[st.rockType] ??
              round.lithologyDensityByRock?.[patId] ??
              round.lithologySymbolDensity ??
              85
          );
          const indivLithAngle = Math.round(
            st.patternAngleDeg ??
              round.lithologyAngleByRock?.[st.rockType] ??
              round.lithologyAngleByRock?.[patId] ??
              round.lithologyPatternAngle ??
              0
          );
          const altRocks =
            st.alternatingRockIds && st.alternatingRockIds.length >= 2
              ? st.alternatingRockIds
              : st.alternateRockTypes && st.alternateRockTypes.length >= 2
              ? st.alternateRockTypes
              : null;
          const patternUrlId = altRocks
            ? `sheetpat-alt-${st.id}`
            : indivLithAngle !== 0
            ? `sheetpat-${patId}-d${indivLithDens}-a${indivLithAngle}`
            : `sheetpat-${patId}-d${indivLithDens}`;
          const customRockCol =
            st.customColor ||
            round.rockCustomColors?.[st.rockType] ||
            round.lithologyColorByRock?.[st.rockType] ||
            info.fillColor ||
            info.color ||
            '#fef08a';
          return (
            <g key={st.id} data-lithology-id={st.id}>
              {maskId && (
                <defs>
                  <mask
                    id={maskId}
                    maskUnits="userSpaceOnUse"
                    x="0"
                    y="0"
                    width="1000"
                    height="1000"
                  >
                    <rect x="0" y="0" width="1000" height="1000" fill="white" />
                    {subsequentErases.map((er) => (
                      <path
                        key={er.id}
                        d={buildSmoothSvgPath(er.points)}
                        fill="none"
                        stroke="black"
                        strokeWidth={
                          er.effectiveStrokeW ??
                          (er.brushRadius <= 8
                            ? Math.max(2, er.brushRadius)
                            : er.brushRadius * 2)
                        }
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </mask>
                </defs>
              )}
              {isClosed && (
                <>
                  {/* Rock color tint fill */}
                  <path
                    d={closedD}
                    fill={colorMode === 'bw' ? '#ffffff' : customRockCol}
                    fillOpacity={colorMode === 'bw' ? 1 : 0.88}
                    stroke="none"
                    mask={maskId ? `url(#${maskId})` : undefined}
                  />
                  {/* Rock geological pattern fill */}
                  <path
                    d={closedD}
                    fill={`url(#${patternUrlId})`}
                    fillOpacity={0.92}
                    stroke="none"
                    mask={maskId ? `url(#${maskId})` : undefined}
                  />
                </>
              )}
              {!altRocks && (
                <path
                  d={d}
                  fill="none"
                  stroke={colorMode === 'bw' ? '#ffffff' : customRockCol}
                  strokeWidth={effectiveStrokeW}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  mask={maskId ? `url(#${maskId})` : undefined}
                />
              )}
              <path
                d={d}
                fill="none"
                stroke={`url(#${patternUrlId})`}
                strokeWidth={effectiveStrokeW}
                strokeLinecap="round"
                strokeLinejoin="round"
                mask={maskId ? `url(#${maskId})` : undefined}
              />
            </g>
          );
        })}

        {/* 2. Dip Plane Surfaces with outline & interior dip angle/amount */}
        {planes.map((pl) => (
          <FieldDipSurfaceSvgElement
            key={pl.id}
            surface={pl}
            colorMode={colorMode}
            patternPrefix="sheetpat"
          />
        ))}

        {/* 3. Structural Features (Faults, Shears, Folds, Contacts) */}
        {features.map((feat) => (
          <FieldStructuralFeatureSvgElement
            key={feat.id}
            feature={feat}
            colorMode={colorMode}
            tunnelDriveDirection={round.tunnelDriveDirection}
            isCompactStrip={useContinuousCadMapping}
          />
        ))}

        {/* 4. Joint Traces with perpendicular dip tick and clean inline text inside free space along the trace */}
        {traces.map((tr) => {
          if (tr.points.length < 2) return null;
          const d =
            tr.lineMode === 'linear'
              ? tr.points
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                  .join(' ')
              : buildSmoothSvgPath(tr.points);
          const strokeColor =
            colorMode === 'bw'
              ? '#0f172a'
              : FIELD_JOINT_GROUP_COLORS[tr.setId]?.stroke || '#0f172a';
          const rawTrW = tr.strokeWidthPx ?? 2.6;
          const trW = useContinuousCadMapping
            ? Math.max(0.95, Math.min(1.9, rawTrW * 0.45))
            : Math.max(1.1, Math.min(2.6, rawTrW * 0.65));
          const lbl = inlineLabels[tr.id];
          const showDipTick = tr.orientationMeasured !== false;
          const {
            mid,
            ux: tickUx,
            uy: tickUy,
          } = computeTraceScreenDipTickVector(
            tr.points,
            tr.panel,
            tr.dipDirection,
            round.tunnelDriveDirection
          );
          const tickLen = useContinuousCadMapping ? 7.5 : 11;
          const tickX = mid.x + tickUx * tickLen;
          const tickY = mid.y + tickUy * tickLen;
          return (
            <g key={tr.id}>
              <path
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={trW}
                strokeDasharray={
                  tr.isProjectedCut
                    ? tr.projectedSourceType === 'dip_surface'
                      ? '4,3'
                      : '5,3'
                    : undefined
                }
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {showDipTick && (
                <line
                  x1={mid.x}
                  y1={mid.y}
                  x2={tickX}
                  y2={tickY}
                  stroke={strokeColor}
                  strokeWidth={useContinuousCadMapping ? '1.35' : '1.9'}
                />
              )}
              {lbl && (
                <g
                  transform={`translate(${lbl.x.toFixed(1)}, ${lbl.y.toFixed(1)}) rotate(${lbl.angleDeg.toFixed(1)})`}
                >
                  <text
                    x="0"
                    y="0"
                    dy="0.32em"
                    textAnchor="middle"
                    fontSize={useContinuousCadMapping ? '7.6' : '10.2'}
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill={strokeColor}
                    stroke="#ffffff"
                    strokeWidth={useContinuousCadMapping ? '2.4' : '3.0'}
                    paintOrder="stroke"
                  >
                    {lbl.text}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* 5. Water Marks */}
        {waters.map((wm) => (
          <FieldWaterSymbolSvgElement
            key={wm.id}
            mark={wm}
            colorMode={colorMode}
          />
        ))}
        </g>
      </g>
    );
  };

  const {
    faceGeom,
    crownGeom,
    leftWallGeom,
    rightWallGeom,
    shaftSnGeom,
    splHeightM,
    splRatio,
    leftWallLengthM,
    rightWallLengthM,
    shaftSnLengthM,
    hasShaftSn,
    crownLengthM,
    pullM,
    stripPxPerMeter,
    stripLeftWallW,
    stripRightWallW,
    stripCrownW,
    stripShaftSnW,
    totalRenderedW: rawTotalRenderedW,
    stripLeftWallH,
    stripRightWallH,
    stripCrownH,
    stripShaftSnH,
    leftWallX,
    crownX,
    rightWallX,
    shaftSnX,
    faceTopY,
    idealFaceW,
    idealFaceH,
    stripY: rawStripY,
    stripH,
    stripViewBoxH,
  } = computeUnfoldedStripBoxes(location, round, topStripOnly);
  const isVerticalShaft = isVerticalShaftLocation(location);

  const totalRenderedW =
    rawTotalRenderedW ??
    stripLeftWallW + stripCrownW + stripRightWallW + (stripShaftSnW || 0);

  const faceDetails = computeFaceTunnelOutlineDetails(
    location,
    faceGeom.boxX,
    faceGeom.boxY,
    faceGeom.boxW,
    faceGeom.boxH
  );
  const facePath = faceDetails.closedFillPathD;
  const faceStrokePath = faceDetails.wallStrokePathD;
  // Center the large Tunnel Face Picture prominently across the 920px sheet width:
  const faceTargetW = idealFaceW;
  const faceTargetH = idealFaceH;
  const faceScaleX = faceTargetW / Math.max(1, faceGeom.boxW);
  const faceScaleY = faceTargetH / Math.max(1, faceGeom.boxH);
  const faceTargetX = Number(((920 - faceTargetW) / 2).toFixed(1));
  const faceTargetY = faceTopY;
  const faceOffsetX = faceTargetX - faceGeom.boxX * faceScaleX;
  const faceOffsetY = faceTargetY - faceGeom.boxY * faceScaleY;

  // Build unique lithologies used in this round for the Legend (only shown when available on canvas)
  const visibleRoundLithStrokes = pruneFullyErasedLithologyStrokes(round.lithologyStrokes);
  const usedLithIds = Array.from(
    new Set(
      visibleRoundLithStrokes
        .filter((s) => s.mode !== 'lithology_erase')
        .map((s) => s.rockType)
    )
  );
  const legendLithItems = usedLithIds.map((id) => ({
    id,
    ...resolveRockDisplayInfo(id, rememberedRocks),
  }));
  const availableJointSets = FIELD_JOINT_SET_IDS.filter(
    (setId) =>
      round.jointTraces.some((t) => t.setId === setId) ||
      round.dipPlaneSurfaces.some((d) => d.setId === setId)
  );
  const hasUngroupedTraces = round.jointTraces.some((t) => t.setId === 'unassigned');

  const reportExtraLithDensities = round.lithologyStrokes
    .filter(
      (s) =>
        s.mode !== 'vein_band' &&
        s.mode !== 'foliation_plane' &&
        s.mode !== 'lithology_erase'
    )
    .map((s) => {
      const info = resolveRockDisplayInfo(s.rockType, rememberedRocks);
      const patId = s.patternId || info.patternId || 'quartzite';
      const density = Math.round(
        s.symbolDensity ??
          round.lithologyDensityByRock?.[s.rockType] ??
          round.lithologyDensityByRock?.[patId] ??
          round.lithologySymbolDensity ??
          85
      );
      const angleDeg = Math.round(
        s.patternAngleDeg ??
          round.lithologyAngleByRock?.[s.rockType] ??
          round.lithologyAngleByRock?.[patId] ??
          round.lithologyPatternAngle ??
          0
      );
      const customColor =
        s.customColor ||
        round.rockCustomColors?.[s.rockType] ||
        round.lithologyColorByRock?.[s.rockType] ||
        round.lithologyColorByRock?.[patId];
      return { patId, density, customColor, angleDeg };
    });

  const lithLegendDisplay = legendLithItems.slice(0, 6);
  const jointLegendDisplay = [
    ...availableJointSets.map((setId) => {
      const s = round.discontinuitySets[setId];
      return {
        key: setId,
        stroke:
          colorMode === 'bw'
            ? '#0f172a'
            : FIELD_JOINT_GROUP_COLORS[setId].stroke,
        text: `${setId}: ${String(s.dipDirectionFrom).padStart(3, '0')}°–${String(
          s.dipDirectionTo
        ).padStart(3, '0')}° / ${s.dipAmountFrom}°–${s.dipAmountTo}°`,
      };
    }),
    ...(hasUngroupedTraces
      ? [
          {
            key: 'unassigned',
            stroke: '#0f172a',
            text: 'J: Mapped Joint Trace',
          },
        ]
      : []),
  ].slice(0, 6);

  const lithRowCount = Math.max(1, Math.ceil(lithLegendDisplay.length / 2));
  const jointRowCount = Math.max(1, Math.ceil(jointLegendDisplay.length / 2));
  const legendRows = Math.max(lithRowCount, jointRowCount);
  const legendBoxX = 16;
  const legendBoxW = 888;
  const stripY = rawStripY;
  const legendBoxY = Math.round(faceTargetY + faceTargetH + 26);
  const legendBoxH = 34 + legendRows * 20;
  const fullReportSvgH = hideLegend
    ? Math.max(460, Math.round(faceTargetY + faceTargetH + 22))
    : Math.max(540, Math.round(legendBoxY + legendBoxH + 16));

  return (
    <svg
      id="field-unfolded-report-svg"
      ref={svgRef}
      viewBox={
        customViewBox ||
        (topStripOnly ? `0 0 920 ${stripViewBoxH}` : `0 0 920 ${fullReportSvgH}`)
      }
      onPointerDown={onSvgPointerDown}
      onPointerMove={onSvgPointerMove}
      onPointerUp={onSvgPointerUp}
      onPointerCancel={onSvgPointerUp}
      className={
        svgClassName ||
        `w-full h-auto select-none touch-none ${
          topStripOnly ? 'bg-transparent' : 'bg-white'
        }`
      }
    >
      <FieldMonochromeGeologicalPatterns
        prefix="sheetpat"
        colorMode={colorMode}
        symbolDensity={round.lithologySymbolDensity ?? 85}
        symbolDensityByPattern={round.lithologyDensityByRock}
        symbolAngleByPattern={round.lithologyAngleByRock}
        lithologyPatternAngle={round.lithologyPatternAngle ?? 0}
        customColorsByRock={{
          ...(round.lithologyColorByRock || {}),
          ...(round.rockCustomColors || {}),
        }}
        extraLithologyDensities={reportExtraLithDensities}
        alternatingStrokes={round.lithologyStrokes.filter(
          (s) =>
            (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
            (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
        )}
        alternateStrokes={round.lithologyStrokes.filter(
          (s) =>
            (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
            (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
        )}
        rememberedRocks={rememberedRocks}
        bandSymbolDensity={round.veinBandSymbolDensity ?? 85}
      />
      <defs>
        <clipPath id="clip-sheet-face">
          <path d={facePath} />
        </clipPath>
        {(() => {
          const benchCfg = getExcavationBenchConfig(round, location);
          const faceExc = getPanelActiveExcavationBounds('face', location, round);
          const wallBenchM = Math.min(leftWallLengthM, benchCfg.benchHeightM);
          const lwBenchW = Math.min(stripLeftWallW, wallBenchM * stripPxPerMeter);
          const rwBenchW = Math.min(stripRightWallW, wallBenchM * stripPxPerMeter);

          const lwActiveX = !benchCfg.hasBenchDivision
            ? leftWallX
            : benchCfg.hatchZone === 'bench_bottom'
            ? leftWallX + lwBenchW
            : leftWallX;
          const lwActiveW = !benchCfg.hasBenchDivision
            ? stripLeftWallW
            : benchCfg.hatchZone === 'bench_bottom'
            ? Math.max(0, stripLeftWallW - lwBenchW)
            : lwBenchW;

          const crActiveW =
            benchCfg.hasBenchDivision && benchCfg.hatchZone === 'heading_top'
              ? 0
              : stripCrownW;

          const rwActiveX = !benchCfg.hasBenchDivision
            ? rightWallX
            : benchCfg.hatchZone === 'bench_bottom'
            ? rightWallX
            : rightWallX + Math.max(0, stripRightWallW - rwBenchW);
          const rwActiveW = !benchCfg.hasBenchDivision
            ? stripRightWallW
            : benchCfg.hatchZone === 'bench_bottom'
            ? Math.max(0, stripRightWallW - rwBenchW)
            : rwBenchW;

          return (
            <>
              <clipPath id="clip-sheet-face-active">
                <rect
                  x={faceGeom.boxX}
                  y={faceExc.minY}
                  width={faceGeom.boxW}
                  height={Math.max(0, faceExc.maxY - faceExc.minY)}
                />
              </clipPath>
              <clipPath id="clip-sheet-left-wall">
                <rect
                  x={lwActiveX}
                  y={stripY}
                  width={lwActiveW}
                  height={stripLeftWallH}
                />
              </clipPath>
              <clipPath id="clip-sheet-crown">
                <rect
                  x={crownX}
                  y={stripY}
                  width={crActiveW}
                  height={stripCrownH}
                />
              </clipPath>
              <clipPath id="clip-sheet-right-wall">
                <rect
                  x={rwActiveX}
                  y={stripY}
                  width={rwActiveW}
                  height={stripRightWallH}
                />
              </clipPath>
              {hasShaftSn && (
                <clipPath id="clip-sheet-shaft-sn">
                  <rect
                    x={shaftSnX}
                    y={stripY}
                    width={stripShaftSnW}
                    height={stripShaftSnH}
                  />
                </clipPath>
              )}
            </>
          );
        })()}
      </defs>

      {/* Top Row: Compact Continuous CAD Unfolded Strip */}
      <g>
        <>
          <rect
            x={leftWallX}
            y={stripY}
            width={totalRenderedW}
            height={stripH}
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.6"
          />

          {faceGeom.hasLeftWall && (
            <>
              <text
                x={leftWallX + stripLeftWallW / 2}
                y={isVerticalShaft ? stripY - 21 : stripY - 14}
                textAnchor="middle"
                fontSize={isVerticalShaft ? '11.5' : '12.5'}
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft
                  ? isVerticalShaftCenterMedianPanel('left_wall', round)
                    ? '3. CENTER MEDIAN (0°N–180°S)'
                    : '1. NE (0°–90°)'
                  : `LEFT WALL (${leftWallLengthM.toFixed(2)}m)`}
              </text>
              {renderPanelContent(
                'left_wall',
                0,
                0,
                1,
                1,
                'clip-sheet-left-wall',
                true,
                leftWallX,
                stripY,
                stripLeftWallW,
                stripH,
                leftWallGeom
              )}
            </>
          )}

          {faceGeom.hasCrown && (
            <>
              <text
                x={crownX + stripCrownW / 2}
                y={isVerticalShaft ? stripY - 21 : stripY - 14}
                textAnchor="middle"
                fontSize={isVerticalShaft ? '11.5' : '12.5'}
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft
                  ? '2. ES (90°–180°)'
                  : `CROWN (${crownLengthM.toFixed(2)}m)`}
              </text>
              {renderPanelContent(
                'crown',
                0,
                0,
                1,
                1,
                'clip-sheet-crown',
                true,
                crownX,
                stripY,
                stripCrownW,
                stripH,
                crownGeom
              )}
              {!isVerticalShaft && (
                <>
                  {/* Vertical Centerline C at Mid-Crown */}
                  <line
                    x1={crownX + stripCrownW / 2}
                    y1={stripY - 7}
                    x2={crownX + stripCrownW / 2}
                    y2={stripY + stripH + 7}
                    stroke="#0f172a"
                    strokeWidth="1.3"
                    strokeDasharray="6,3,2,3"
                  />
                  <text
                    x={crownX + stripCrownW / 2}
                    y={stripY + stripH + 18}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill="#0f172a"
                  >
                    C
                  </text>
                </>
              )}
            </>
          )}

          {faceGeom.hasRightWall && (
            <>
              <text
                x={rightWallX + stripRightWallW / 2}
                y={isVerticalShaft ? stripY - 21 : stripY - 14}
                textAnchor="middle"
                fontSize={isVerticalShaft ? '11.5' : '12.5'}
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft
                  ? isVerticalShaftCenterMedianPanel('right_wall', round)
                    ? '3. CENTER MEDIAN (0°N–180°S)'
                    : '3. SW (180°–270°)'
                  : `RIGHT WALL (${rightWallLengthM.toFixed(2)}m)`}
              </text>
              {renderPanelContent(
                'right_wall',
                0,
                0,
                1,
                1,
                'clip-sheet-right-wall',
                true,
                rightWallX,
                stripY,
                stripRightWallW,
                stripH,
                rightWallGeom
              )}
            </>
          )}

          {hasShaftSn && (
            <>
              <text
                x={shaftSnX + stripShaftSnW / 2}
                y={stripY - 21}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                4. WN (270°–360°)
              </text>
              {renderPanelContent(
                'shaft_sn',
                0,
                0,
                1,
                1,
                'clip-sheet-shaft-sn',
                true,
                shaftSnX,
                stripY,
                stripShaftSnW,
                stripH,
                shaftSnGeom
              )}
            </>
          )}

          {/* Start & End North Boundary Bearing Labels on Strip Bottom in Vertical Shaft Mode */}
          {isVerticalShaft && faceGeom.hasLeftWall && (
            <text
              x={leftWallX}
              y={stripY + stripH + 18}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              0° N
            </text>
          )}
          {isVerticalShaft && hasShaftSn && (
            <text
              x={shaftSnX + stripShaftSnW}
              y={stripY + stripH + 18}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              360° N
            </text>
          )}

          {/* Vertical Fold / Quadrant Seam Lines */}
          {faceGeom.hasLeftWall && faceGeom.hasCrown && (
            <>
              <line
                x1={crownX}
                y1={stripY - 6}
                x2={crownX}
                y2={stripY + stripH + 6}
                stroke="#0f172a"
                strokeWidth="1.8"
                strokeDasharray="4,3"
              />
              <text
                x={crownX}
                y={stripY + stripH + 18}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft ? '90° E' : 'SPL'}
              </text>
            </>
          )}
          {faceGeom.hasCrown && faceGeom.hasRightWall && (
            <>
              <line
                x1={rightWallX}
                y1={stripY - 6}
                x2={rightWallX}
                y2={stripY + stripH + 6}
                stroke="#0f172a"
                strokeWidth="1.8"
                strokeDasharray="4,3"
              />
              <text
                x={rightWallX}
                y={stripY + stripH + 18}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft ? '180° S' : 'SPL'}
              </text>
            </>
          )}
          {faceGeom.hasRightWall && hasShaftSn && (
            <>
              <line
                x1={shaftSnX}
                y1={stripY - 6}
                x2={shaftSnX}
                y2={stripY + stripH + 6}
                stroke="#0f172a"
                strokeWidth="1.8"
                strokeDasharray="4,3"
              />
              <text
                x={shaftSnX}
                y={stripY + stripH + 18}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                270° W
              </text>
            </>
          )}

          {/* 1m Reference Pins along the Top Horizontal Edge of the Continuous Strip (All Quadrants Including 4th Quadrant WN) */}
          {faceGeom.hasLeftWall &&
            Array.from(
              { length: Math.floor(leftWallLengthM + 1e-4) },
              (_, idx) => idx + 1
            ).map((m) => {
              const xPos = leftWallX + m * stripPxPerMeter;
              if (xPos > crownX + 1) return null;
              const isSeam = Math.abs(xPos - crownX) < 2;
              return (
                <g key={`cad-lw-tk-${m}`}>
                  <line
                    x1={xPos}
                    y1={stripY - 5}
                    x2={xPos}
                    y2={stripY}
                    stroke="#0f172a"
                    strokeWidth="1.3"
                  />
                  {isVerticalShaft && (
                    <circle cx={xPos} cy={stripY - 5} r="1.5" fill="#0f172a" />
                  )}
                  <text
                    x={isSeam ? xPos - 3 : xPos}
                    y={isVerticalShaft ? stripY - 8 : stripY - 5}
                    textAnchor={isSeam ? 'end' : 'middle'}
                    fontSize={isVerticalShaft ? '10' : '11'}
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#0f172a"
                  >
                    {m}
                  </text>
                </g>
              );
            })}

          {faceGeom.hasCrown &&
            Array.from(
              { length: Math.floor(crownLengthM + 1e-4) },
              (_, idx) => idx + 1
            ).map((m) => {
              const xPos = crownX + m * stripPxPerMeter;
              if (xPos > rightWallX + 1) return null;
              const isSeam = Math.abs(xPos - rightWallX) < 2;
              return (
                <g key={`cad-cr-tk-${m}`}>
                  <line
                    x1={xPos}
                    y1={stripY - 5}
                    x2={xPos}
                    y2={stripY}
                    stroke="#0f172a"
                    strokeWidth="1.3"
                  />
                  {isVerticalShaft && (
                    <circle cx={xPos} cy={stripY - 5} r="1.5" fill="#0f172a" />
                  )}
                  <text
                    x={isSeam ? xPos - 3 : xPos}
                    y={isVerticalShaft ? stripY - 8 : stripY - 5}
                    textAnchor={isSeam ? 'end' : 'middle'}
                    fontSize={isVerticalShaft ? '10' : '11'}
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#0f172a"
                  >
                    {m}
                  </text>
                </g>
              );
            })}

          {faceGeom.hasRightWall &&
            (isVerticalShaft
              ? Array.from(
                  { length: Math.floor(rightWallLengthM + 1e-4) },
                  (_, idx) => idx + 1
                ).map((m) => {
                  const xPos = rightWallX + m * stripPxPerMeter;
                  if (xPos > shaftSnX + 1) return null;
                  const isSeam = Math.abs(xPos - shaftSnX) < 2;
                  return (
                    <g key={`cad-rw-shaft-tk-${m}`}>
                      <line
                        x1={xPos}
                        y1={stripY - 5}
                        x2={xPos}
                        y2={stripY}
                        stroke="#0f172a"
                        strokeWidth="1.3"
                      />
                      <circle cx={xPos} cy={stripY - 5} r="1.5" fill="#0f172a" />
                      <text
                        x={isSeam ? xPos - 3 : xPos}
                        y={stripY - 8}
                        textAnchor={isSeam ? 'end' : 'middle'}
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="bold"
                        fill="#0f172a"
                      >
                        {m}
                      </text>
                    </g>
                  );
                })
              : (() => {
                  const rwMax = Math.floor(rightWallLengthM + 1e-4);
                  return (
                    <>
                      {Array.from({ length: rwMax }, (_, k) => {
                        const mVal = rwMax - k;
                        const xPos = rightWallX + k * stripPxPerMeter;
                        if (xPos > rightWallX + stripRightWallW + 1) return null;
                        const isSeam = k === 0;
                        return (
                          <g key={`cad-rw-tk-${mVal}`}>
                            <line
                              x1={xPos}
                              y1={stripY - 5}
                              x2={xPos}
                              y2={stripY}
                              stroke="#0f172a"
                              strokeWidth="1.2"
                            />
                            <text
                              x={isSeam ? xPos + 3 : xPos}
                              y={stripY - 5}
                              textAnchor={isSeam ? 'start' : 'middle'}
                              fontSize="11"
                              fontFamily="monospace"
                              fontWeight="bold"
                              fill="#0f172a"
                            >
                              {mVal}
                            </text>
                          </g>
                        );
                      })}
                      {/* Outer Invert Tick Mark */}
                      <line
                        x1={rightWallX + stripRightWallW}
                        y1={stripY - 5}
                        x2={rightWallX + stripRightWallW}
                        y2={stripY}
                        stroke="#0f172a"
                        strokeWidth="1.2"
                      />
                    </>
                  );
                })())}

          {/* 4th Quadrant (WN 270°–360°) 1m Top Reference Pins */}
          {hasShaftSn && (
            <>
              {Array.from(
                { length: Math.floor(shaftSnLengthM + 1e-4) },
                (_, idx) => idx + 1
              ).map((m) => {
                const xPos = shaftSnX + m * stripPxPerMeter;
                const endEdgeX = shaftSnX + stripShaftSnW;
                if (xPos > endEdgeX + 1) return null;
                const isEndEdge = Math.abs(xPos - endEdgeX) < 2;
                return (
                  <g key={`cad-sn-tk-${m}`}>
                    <line
                      x1={xPos}
                      y1={stripY - 5}
                      x2={xPos}
                      y2={stripY}
                      stroke="#0f172a"
                      strokeWidth="1.3"
                    />
                    <circle cx={xPos} cy={stripY - 5} r="1.5" fill="#0f172a" />
                    <text
                      x={isEndEdge ? xPos - 3 : xPos}
                      y={stripY - 8}
                      textAnchor={isEndEdge ? 'end' : 'middle'}
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight="bold"
                      fill="#0f172a"
                    >
                      {m}
                    </text>
                  </g>
                );
              })}
              {/* Outer 360° N End Reference Tick */}
              <line
                x1={shaftSnX + stripShaftSnW}
                y1={stripY - 5}
                x2={shaftSnX + stripShaftSnW}
                y2={stripY}
                stroke="#0f172a"
                strokeWidth="1.3"
              />
            </>
          )}

          {/* 1m Pull Ticks along BOTH Left & Right Vertical Edges of the Continuous Strip (Bottom is 0 -> Top is 3 / pull depth) */}
          {Array.from(
            { length: Math.floor(pullM + 1e-4) + 1 },
            (_, m) => m
          ).map((m) => {
            const yPos = stripY + stripH - m * stripPxPerMeter;
            if (yPos < stripY - 1 || yPos > stripY + stripH + 1) return null;
            const startX = faceGeom.hasLeftWall
              ? leftWallX
              : faceGeom.hasCrown
              ? crownX
              : rightWallX;
            const endX = hasShaftSn
              ? shaftSnX + stripShaftSnW
              : faceGeom.hasRightWall
              ? rightWallX + stripRightWallW
              : faceGeom.hasCrown
              ? crownX + stripCrownW
              : leftWallX + stripLeftWallW;
            return (
              <g key={`cad-pull-tk-${m}`}>
                {/* Left vertical edge tick & number (Bottom 0 -> Top 3) */}
                <line
                  x1={startX - 5}
                  y1={yPos}
                  x2={startX}
                  y2={yPos}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                <text
                  x={startX - 7}
                  y={yPos + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="bold"
                  fill="#0f172a"
                >
                  {m}
                </text>

                {/* Right vertical edge tick & number (Bottom 0 -> Top 3) */}
                <line
                  x1={endX}
                  y1={yPos}
                  x2={endX + 5}
                  y2={yPos}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                <text
                  x={endX + 7}
                  y={yPos + 4}
                  textAnchor="start"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="bold"
                  fill="#0f172a"
                >
                  {m}
                </text>
              </g>
            );
          })}

          {/* Strip Hatched Bench / Top Heading Lock Overlay (Rendered in both Stage 6 Strip Align & Stage 11 Report) */}
          {(() => {
            const benchCfg = getExcavationBenchConfig(round, location);
            if (!benchCfg.hasBenchDivision) return null;
            const wallBenchM = Math.min(leftWallLengthM, benchCfg.benchHeightM);
            const lwBenchX = leftWallX + wallBenchM * stripPxPerMeter;
            const rwBenchX = rightWallX + (rightWallLengthM - wallBenchM) * stripPxPerMeter;
            const patId = `strip-bench-hatch-top-${round.id}-${colorMode}`;
            const strokeCol = colorMode === 'bw' ? '#0f172a' : '#d97706';
            return (
              <g pointerEvents="none">
                <defs>
                  <pattern
                    id={patId}
                    width="10"
                    height="10"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="10" height="10" fill="rgba(241, 245, 249, 0.72)" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="10"
                      stroke={strokeCol}
                      strokeWidth="2"
                      strokeOpacity="0.58"
                    />
                  </pattern>
                </defs>
                {benchCfg.hatchZone === 'bench_bottom' ? (
                  <>
                    {faceGeom.hasLeftWall && wallBenchM > 0.05 && (
                      <rect
                        x={leftWallX}
                        y={stripY}
                        width={Math.min(stripLeftWallW, wallBenchM * stripPxPerMeter)}
                        height={stripH}
                        fill={`url(#${patId})`}
                      />
                    )}
                    {faceGeom.hasRightWall && wallBenchM > 0.05 && (
                      <rect
                        x={Math.max(rightWallX, rwBenchX)}
                        y={stripY}
                        width={Math.min(stripRightWallW, wallBenchM * stripPxPerMeter)}
                        height={stripH}
                        fill={`url(#${patId})`}
                      />
                    )}
                  </>
                ) : (
                  <>
                    {faceGeom.hasCrown && (
                      <rect
                        x={crownX}
                        y={stripY}
                        width={stripCrownW}
                        height={stripH}
                        fill={`url(#${patId})`}
                      />
                    )}
                    {faceGeom.hasLeftWall && leftWallLengthM > wallBenchM && (
                      <rect
                        x={lwBenchX}
                        y={stripY}
                        width={Math.max(0, (leftWallLengthM - wallBenchM) * stripPxPerMeter)}
                        height={stripH}
                        fill={`url(#${patId})`}
                      />
                    )}
                    {faceGeom.hasRightWall && rightWallLengthM > wallBenchM && (
                      <rect
                        x={rightWallX}
                        y={stripY}
                        width={Math.max(0, (rightWallLengthM - wallBenchM) * stripPxPerMeter)}
                        height={stripH}
                        fill={`url(#${patId})`}
                      />
                    )}
                  </>
                )}
                {faceGeom.hasLeftWall && wallBenchM > 0.05 && wallBenchM < leftWallLengthM && (
                  <line
                    x1={lwBenchX}
                    y1={stripY}
                    x2={lwBenchX}
                    y2={stripY + stripH}
                    stroke={strokeCol}
                    strokeWidth="2.2"
                    strokeDasharray="6,4"
                  />
                )}
                {faceGeom.hasRightWall && wallBenchM > 0.05 && wallBenchM < rightWallLengthM && (
                  <line
                    x1={rwBenchX}
                    y1={stripY}
                    x2={rwBenchX}
                    y2={stripY + stripH}
                    stroke={strokeCol}
                    strokeWidth="2.2"
                    strokeDasharray="6,4"
                  />
                )}
              </g>
            );
          })()}
        </>
      </g>

      {/* Interactive Alignment Overlay (rendered when topStripOnly is active in Stage 5) */}
      {interactiveOverlay}

      {/* PRIMARY SECTION: TUNNEL FACE OUTLINE (IN THE MIDDLE BELOW STRIP) */}
      {!topStripOnly && (
        <g>
          {/* Clean Section Title positioned 28px below top strip, providing generous headroom above crown arch for overbreak lines & labels */}
          <text
            x="460"
            y={stripY + stripH + 28}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="bold"
            fontFamily="monospace"
            fill="#0f172a"
          >
            TUNNEL EXCAVATION FACE — {location.shape.replace(/_/g, ' ').toUpperCase()} ({location.widthM}m SPAN × {location.heightM}m HEIGHT | SPL {splHeightM}m)
          </text>

          {/* Left & Right Height Rulers + Width Scale Bar around the large Face Picture with generous side clearance */}
          <line
            x1={faceTargetX - 24}
            y1={faceTargetY}
            x2={faceTargetX - 24}
            y2={faceTargetY + faceTargetH}
            stroke="#0f172a"
            strokeWidth="1.3"
          />
          <line
            x1={faceTargetX - 29}
            y1={faceTargetY}
            x2={faceTargetX - 19}
            y2={faceTargetY}
            stroke="#0f172a"
            strokeWidth="1.3"
          />
          <line
            x1={faceTargetX - 29}
            y1={faceTargetY + faceTargetH}
            x2={faceTargetX - 19}
            y2={faceTargetY + faceTargetH}
            stroke="#0f172a"
            strokeWidth="1.3"
          />
          <text
            x={faceTargetX - 34}
            y={faceTargetY + faceTargetH / 2}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="bold"
            fontFamily="monospace"
            fill="#0f172a"
            transform={`rotate(-90, ${faceTargetX - 34}, ${faceTargetY + faceTargetH / 2})`}
          >
            Face Height H = {location.heightM.toFixed(2)} m
          </text>

          <line
            x1={faceTargetX}
            y1={faceTargetY + faceTargetH + 12}
            x2={faceTargetX + faceTargetW}
            y2={faceTargetY + faceTargetH + 12}
            stroke="#0f172a"
            strokeWidth="1.3"
          />
          <text
            x={faceTargetX + faceTargetW / 2}
            y={faceTargetY + faceTargetH + 25}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="bold"
            fontFamily="monospace"
            fill="#0f172a"
          >
            Face Span W = {location.widthM.toFixed(2)} m (CL at 0.0m)
          </text>

          {/* SPL Markers on Left and Right of the Large Face Picture (only for existing walls) */}
          {faceDetails.hasLeftWall && faceDetails.showSplLine && (
            <text
              x={faceTargetX - 10}
              y={faceTargetY + faceTargetH * (1 - splRatio) - 4}
              textAnchor="end"
              fontSize="11"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              L-SPL ({splHeightM}m)
            </text>
          )}
          {faceDetails.hasRightWall && faceDetails.showSplLine && (
            <text
              x={faceTargetX + faceTargetW + 10}
              y={faceTargetY + faceTargetH * (1 - splRatio) - 4}
              textAnchor="start"
              fontSize="11"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              R-SPL ({splHeightM}m)
            </text>
          )}

          {/* Survey Overbreak (OB) Pre-calculation & Geometry Fitting */}
          {(() => {
            const hasOverbreakSurvey =
              round.surveyOverbreak?.status === 'completed' &&
              (round.surveyOverbreak.surveyPoints?.length || 0) >= 2;

            let mappedSurveyPoints: { x: number; y: number; xM: number; yM: number }[] = [];
            let closedOverbreakPolygonPoints: { x: number; y: number }[] = [];
            let isLoopClosed = false;
            let strokeColor = '#059669';
            let fillColor = 'rgba(16, 185, 129, 0.20)';

            if (hasOverbreakSurvey && round.surveyOverbreak?.surveyPoints) {
              const W_m = Math.max(2, Number(location.widthM) || faceGeom.tunnelW || 8);
              const H_m = isVerticalShaft
                ? W_m
                : Math.max(2, Number(location.heightM) || faceGeom.tunnelH || 7);
              const advMaxBoxW = isVerticalShaft ? 330 : 430;
              const advMaxBoxH = isVerticalShaft ? 330 : 350;
              const advScale = Math.min(advMaxBoxW / W_m, advMaxBoxH / H_m);
              const advBoxW = Math.round(W_m * advScale);
              const advBoxH = isVerticalShaft ? advBoxW : Math.round(H_m * advScale);
              const advBoxX = Math.round(300 - advBoxW / 2);
              const advBoxY = Math.round(230 - advBoxH / 2);

              const rawSurveyPts = round.surveyOverbreak.surveyPoints;
              const allInsideStage10Viewport = rawSurveyPts.every(
                (p: any) =>
                  typeof p.x === 'number' &&
                  typeof p.y === 'number' &&
                  p.x >= -20 &&
                  p.x <= 620 &&
                  p.y >= -20 &&
                  p.y <= 480
              );

              mappedSurveyPoints = rawSurveyPts.map((pt: any) => {
                let xM: number;
                let yM: number;
                if (typeof pt.xM === 'number' && typeof pt.yM === 'number' && !isNaN(pt.xM) && !isNaN(pt.yM)) {
                  xM = pt.xM;
                  yM = pt.yM;
                } else if (allInsideStage10Viewport) {
                  xM = ((pt.x - (advBoxX + advBoxW / 2)) / Math.max(1, advBoxW)) * W_m;
                  yM = ((advBoxY + advBoxH - pt.y) / Math.max(1, advBoxH)) * H_m;
                } else {
                  xM = ((pt.x - (faceGeom.boxX + faceGeom.boxW / 2)) / Math.max(1, faceGeom.boxW)) * W_m;
                  yM = ((faceGeom.boxY + faceGeom.boxH - pt.y) / Math.max(1, faceGeom.boxH)) * H_m;
                }
                const targetX = faceGeom.boxX + faceGeom.boxW / 2 + (xM / Math.max(0.1, W_m)) * faceGeom.boxW;
                const targetY = faceGeom.boxY + faceGeom.boxH - (yM / Math.max(0.1, H_m)) * faceGeom.boxH;
                return {
                  x: Number(targetX.toFixed(1)),
                  y: Number(targetY.toFixed(1)),
                  xM: Number(xM.toFixed(2)),
                  yM: Number(yM.toFixed(2)),
                };
              });

              const isShaftHalfFace =
                isVerticalShaft &&
                normalizeVerticalShaftExcavationApproach(round.excavationApproach) === 'Half Face';

              if (mappedSurveyPoints.length >= 3) {
                const p0 = mappedSurveyPoints[0];
                const pEnd = mappedSurveyPoints[mappedSurveyPoints.length - 1];
                const distEnds = Math.hypot(p0.x - pEnd.x, p0.y - pEnd.y);
                isLoopClosed =
                  (isVerticalShaft && !isShaftHalfFace && mappedSurveyPoints.length >= 10) ||
                  distEnds < Math.max(24, faceGeom.boxW * 0.16);

                if (isLoopClosed || isVerticalShaft) {
                  closedOverbreakPolygonPoints = mappedSurveyPoints;
                } else {
                  const floorY = faceGeom.boxY + faceGeom.boxH;
                  closedOverbreakPolygonPoints = [
                    ...mappedSurveyPoints,
                    { x: pEnd.x, y: floorY },
                    { x: p0.x, y: floorY },
                  ];
                }
              }

              const isReal = Boolean(round.surveyOverbreak.isRealOverbreak);
              strokeColor = colorMode === 'bw' ? '#0f172a' : isReal ? '#dc2626' : '#059669';
              fillColor = colorMode === 'bw'
                ? 'rgba(15, 23, 42, 0.12)'
                : isReal
                ? 'rgba(239, 68, 68, 0.22)'
                : 'rgba(16, 185, 129, 0.18)';
            }

            return (
              <>
                {/* 1. Shaded Overbreak Excavation Polygon - RENDERED IN THE BACKGROUND BEHIND WHITE FACE */}
                {closedOverbreakPolygonPoints.length >= 3 && (
                  <g
                    transform={`translate(${faceOffsetX}, ${faceOffsetY}) scale(${faceScaleX}, ${faceScaleY})`}
                  >
                    <polygon
                      points={closedOverbreakPolygonPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth="1.8"
                      strokeDasharray="6,3"
                    />
                  </g>
                )}

                {/* 2. White Design Tunnel Face Mask & Reference CL / SPL Lines */}
                <g
                  transform={`translate(${faceOffsetX}, ${faceOffsetY}) scale(${faceScaleX}, ${faceScaleY})`}
                >
                  <path d={facePath} fill="#ffffff" stroke="none" />
                  <line
                    x1={faceGeom.boxX + faceGeom.boxW / 2}
                    y1={faceGeom.boxY}
                    x2={faceGeom.boxX + faceGeom.boxW / 2}
                    y2={faceGeom.boxY + faceGeom.boxH}
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeDasharray="12,5,3,5"
                  />
                  {faceDetails.showSplLine && (
                    <line
                      x1={faceDetails.splLeftPt.x}
                      y1={faceDetails.splLeftPt.y}
                      x2={faceDetails.splRightPt.x}
                      y2={faceDetails.splRightPt.y}
                      stroke="#0f172a"
                      strokeWidth="2.2"
                      strokeDasharray="10,5"
                    />
                  )}
                </g>

                {/* 3. Panel Geological Contents (Lithology, Joints, Planes) */}
                {renderPanelContent(
                  'face',
                  faceOffsetX,
                  faceOffsetY,
                  faceScaleX,
                  faceScaleY,
                  'clip-sheet-face'
                )}

                {/* 3B. Bench Line (Dotted) & Hatched Bench / Top Heading Portion on Face */}
                <g
                  transform={`translate(${faceOffsetX}, ${faceOffsetY}) scale(${faceScaleX}, ${faceScaleY})`}
                >
                  <FieldTunnelBenchHatchAndLineSvg
                    location={location}
                    round={round}
                    boxX={faceGeom.boxX}
                    boxY={faceGeom.boxY}
                    boxW={faceGeom.boxW}
                    boxH={faceGeom.boxH}
                    clipPathD={facePath}
                    colorMode={colorMode}
                    idSuffix={`sketch-face-${round.id}`}
                  />
                </g>

                {/* 4. Design Tunnel Profile Stroke, Payline & Survey Overbreak Outline */}
                <g
                  transform={`translate(${faceOffsetX}, ${faceOffsetY}) scale(${faceScaleX}, ${faceScaleY})`}
                >
                  <path d={faceStrokePath} fill="none" stroke="#0f172a" strokeWidth="3.6" />

                  {/* Payline Outline on Report Face Sketch */}
                  {(() => {
                    if (
                      round.surveyOverbreak?.status !== 'completed' ||
                      round.surveyOverbreak.paylineEnabled === false
                    ) {
                      return null;
                    }
                    const isCircularOrShaft = isVerticalShaft || location.shape === 'circular';
                    const facePolyPts = isCircularOrShaft
                      ? [
                          ...(faceDetails.leftWallPoly || []),
                          ...(faceDetails.crownPoly || []),
                          ...(faceDetails.rightWallPoly || []).slice().reverse(),
                        ]
                      : [
                          ...(faceDetails.leftWallPoly || []),
                          ...(faceDetails.crownPoly || []),
                          ...(faceDetails.rightWallPoly || []).slice().reverse(),
                          ...(faceDetails.invertPoly || []).slice().reverse(),
                        ];
                    if (facePolyPts.length < 3) return null;
                    const payOffM = (round.surveyOverbreak.paylineOffsetMm ?? 150) / 1000;
                    const scX = faceGeom.boxW / Math.max(0.1, location.widthM);
                    const scY = faceGeom.boxH / Math.max(0.1, isVerticalShaft ? location.widthM : location.heightM);
                    const c = {
                      x: faceGeom.boxX + faceGeom.boxW / 2,
                      y: isCircularOrShaft ? faceGeom.boxY + faceGeom.boxH * 0.5 : faceGeom.boxY + faceGeom.boxH * 0.55,
                    };
                    const payPts = computePaylinePolygon(facePolyPts, payOffM, scX, scY, c);
                    if (payPts.length < 3) return null;
                    return (
                      <g>
                        <polygon
                          points={payPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                          fill="none"
                          stroke={colorMode === 'bw' ? '#475569' : '#059669'}
                          strokeWidth="2.0"
                          strokeDasharray="6,3"
                        />
                        {payPts[Math.floor(payPts.length * 0.28)] && (
                          <text
                            x={payPts[Math.floor(payPts.length * 0.28)].x}
                            y={payPts[Math.floor(payPts.length * 0.28)].y - 6}
                            fontSize="11"
                            fontWeight="bold"
                            fontFamily="monospace"
                            fill={colorMode === 'bw' ? '#475569' : '#059669'}
                          >
                            PAYLINE (+{round.surveyOverbreak.paylineOffsetMm ?? 150}mm)
                          </text>
                        )}
                      </g>
                    );
                  })()}

                  {/* Survey Profile Outline (Traces excavated rock perimeter accurately) */}
                  {mappedSurveyPoints.length >= 2 &&
                    (isLoopClosed ? (
                      <polygon
                        points={mappedSurveyPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3.2"
                        strokeDasharray="9,4"
                      />
                    ) : (
                      <polyline
                        points={mappedSurveyPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3.2"
                        strokeDasharray="9,4"
                      />
                    ))}

                  {/* Survey Point Markers & Labels */}
                  {mappedSurveyPoints.map((pt, pIdx) => {
                    const nPts = mappedSurveyPoints.length;
                    const markerStep = nPts > 36 ? Math.ceil(nPts / 18) : 1;
                    const showMarker = pIdx === 0 || pIdx === nPts - 1 || pIdx % markerStep === 0;
                    if (!showMarker) return null;

                    const labelStep = nPts <= 16 ? 1 : Math.ceil(nPts / 12);
                    const showLabel = nPts <= 16 || pIdx === 0 || pIdx === nPts - 1 || pIdx % labelStep === 0;

                    const origPt = round.surveyOverbreak?.surveyPoints?.[pIdx];
                    const devMm = origPt?.deviationMm;
                    const devText =
                      devMm !== undefined && devMm !== 0
                        ? ` (${devMm > 0 ? '+' : ''}${devMm}mm)`
                        : '';
                    return (
                      <g key={`rpt-ob-pt-${pIdx}`}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={nPts > 24 ? '3.4' : '4.5'}
                          fill={strokeColor}
                          stroke="#ffffff"
                          strokeWidth="1.6"
                        />
                        {showLabel && (
                          <text
                            x={pt.x + (pt.x < faceGeom.boxX + faceGeom.boxW / 2 ? -7 : 7)}
                            y={pt.y - 6}
                            textAnchor={pt.x < faceGeom.boxX + faceGeom.boxW / 2 ? 'end' : 'start'}
                            fontSize="9.5"
                            fontWeight="bold"
                            fontFamily="monospace"
                            fill={strokeColor}
                            stroke="#ffffff"
                            strokeWidth="2.5"
                            paintOrder="stroke"
                          >
                            P{pIdx + 1}
                            {devText}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Clear Overbreak Callout Box when overbreak exists */}
                  {round.surveyOverbreak && round.surveyOverbreak.overbreakAreaM2 > 0 && (
                    <g transform={`translate(${faceGeom.boxX + faceGeom.boxW / 2}, ${faceGeom.boxY + faceGeom.boxH * 0.45})`}>
                      <rect
                        x="-105"
                        y="-13"
                        width="210"
                        height="26"
                        rx="4"
                        fill="#ffffff"
                        fillOpacity="0.94"
                        stroke={strokeColor}
                        strokeWidth="1.6"
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fontSize="9.8"
                        fontWeight="bold"
                        fontFamily="monospace"
                        fill={strokeColor}
                      >
                        SURVEY OB: {round.surveyOverbreak.overbreakAreaM2.toFixed(2)} m² ({round.surveyOverbreak.overbreakPercent.toFixed(1)}%)
                      </text>
                    </g>
                  )}

                  {/* 1m Reference Tick Lines along the Face Tunnel Outline for all shapes */}
                  {faceDetails.ticks
                    .filter((tk) => tk.zone !== 'invert')
                    .map((tk, idx) => (
                      <line
                        key={`fc-arch-tk-${idx}`}
                        x1={tk.x - tk.nx * 7}
                        y1={tk.y - tk.ny * 7}
                        x2={tk.x + tk.nx * 8}
                        y2={tk.y + tk.ny * 8}
                        stroke="#0f172a"
                        strokeWidth="2.6"
                      />
                    ))}
                </g>
              </>
            );
          })()}

          {/* Legend Box Positioned Directly BELOW BOTH the Strip and Tunnel Face */}
          {!hideLegend && (
            <>
          <rect
            x={legendBoxX}
            y={legendBoxY}
            width={legendBoxW}
            height={legendBoxH}
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.1"
          />
          <line
            x1={legendBoxX}
            y1={legendBoxY + 18}
            x2={legendBoxX + legendBoxW}
            y2={legendBoxY + 18}
            stroke="#0f172a"
            strokeWidth="1"
          />
          <line
            x1={legendBoxX + legendBoxW / 2}
            y1={legendBoxY}
            x2={legendBoxX + legendBoxW / 2}
            y2={legendBoxY + legendBoxH}
            stroke="#0f172a"
            strokeWidth="1"
          />
          <text
            x={legendBoxX + legendBoxW * 0.25}
            y={legendBoxY + 13}
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="monospace"
            fill="#0f172a"
          >
            LITHOLOGY &amp; VEIN / FOLIATION BANDS LEGEND
          </text>
          <text
            x={legendBoxX + legendBoxW * 0.75}
            y={legendBoxY + 13}
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="monospace"
            fill="#0f172a"
          >
            DISCONTINUITY / JOINT SETS LEGEND
          </text>

          {/* Left Half of Legend Box: Lithologies & Bands */}
          {lithLegendDisplay.length > 0 ? (
            lithLegendDisplay.map((item, idx) => {
              const colIdx = idx % 2;
              const rowIdx = Math.floor(idx / 2);
              const itemX = legendBoxX + 14 + colIdx * 205;
              const itemY = legendBoxY + 23 + rowIdx * 20;
              return (
                <g key={item.id} transform={`translate(${itemX}, ${itemY})`}>
                  <rect
                    x="0"
                    y="0"
                    width="28"
                    height="14"
                    fill={`url(#sheetpat-${item.patternId})`}
                    stroke="#0f172a"
                    strokeWidth="1"
                  />
                  <text
                    x="34"
                    y="10.5"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#0f172a"
                  >
                    {item.name.slice(0, 22)}
                  </text>
                </g>
              );
            })
          ) : (
            <text
              x={legendBoxX + legendBoxW * 0.25}
              y={legendBoxY + 36}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="monospace"
              fill="#0f172a"
            >
              No lithology units mapped on canvas
            </text>
          )}

          {/* Right Half of Legend Box: Discontinuity / Joint Sets */}
          {jointLegendDisplay.length > 0 ? (
            jointLegendDisplay.map((jItem, idx) => {
              const colIdx = idx % 2;
              const rowIdx = Math.floor(idx / 2);
              const itemX = legendBoxX + legendBoxW / 2 + 14 + colIdx * 205;
              const itemY = legendBoxY + 23 + rowIdx * 20;
              return (
                <g key={jItem.key} transform={`translate(${itemX}, ${itemY})`}>
                  <rect
                    x="0"
                    y="0"
                    width="26"
                    height="14"
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="1"
                  />
                  <line
                    x1="3"
                    y1="7"
                    x2="23"
                    y2="7"
                    stroke={jItem.stroke}
                    strokeWidth="2.8"
                  />
                  <text
                    x="32"
                    y="10.5"
                    fontSize="8"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill={jItem.stroke}
                  >
                    {jItem.text}
                  </text>
                </g>
              );
            })
          ) : (
            <text
              x={legendBoxX + legendBoxW * 0.75}
              y={legendBoxY + 36}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="monospace"
              fill="#0f172a"
            >
              No joint sets mapped on canvas
            </text>
          )}
            </>
          )}
        </g>
      )}
      {fullSvgOverlay}
    </svg>
  );
};

export const FieldUnfoldedSheetSvgPreview = FieldUnfoldedMonochromeSketchSvg;

export const FieldStructuralFeatureSvgRenderer: React.FC<{
  feature: FieldStructuralFeature;
  scale?: number;
  colorMode?: 'bw' | 'color';
  tunnelDriveDirection?: number;
  isSelected?: boolean;
  onClick?: (e: React.MouseEvent<SVGGElement>) => void;
}> = ({
  feature,
  colorMode = 'bw',
  tunnelDriveDirection = 45,
  isSelected = false,
  onClick,
}) => (
  <FieldStructuralFeatureSvgElement
    feature={feature}
    colorMode={colorMode}
    tunnelDriveDirection={tunnelDriveDirection}
    isSelected={isSelected}
    onClick={onClick}
  />
);

export const FieldWaterSymbolSvgRenderer: React.FC<{
  water: FieldWaterMark;
  scale?: number;
  colorMode?: 'bw' | 'color';
}> = ({ water, scale = 1, colorMode = 'color' }) => (
  <FieldWaterSymbolSvgElement mark={water} scale={scale} colorMode={colorMode} />
);

/**
 * Renders the 1m Reference Grid Lines, Springline (SPL), Center Line (CL),
 * and Physical Width × Height Dimension Bars for the active Field Mapping Canvas panel:
 * - Face: Width = Tunnel Span (widthM), Height = Tunnel Height (heightM), with SPL at wallHeightM & vertical CL
 * - Left Wall & Right Wall: Width = Pull (pullLengthMeters), Height = Wall Height (wallHeightM), with SPL & CL
 * - Crown: Width = Crown Length (computeCrownLengthMeters), Height = Pull (pullLengthMeters), with Left/Right SPL & CL
 */
export const FieldCanvasGeometryReferenceOverlay: React.FC<{
  activePanel: FieldPanelId;
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  boxX?: number;
  boxY?: number;
  boxW?: number;
  boxH?: number;
  layer: 'underlay_grid' | 'overlay_grid' | 'overlay_labels';
  compact?: boolean;
  isActivePanel?: boolean;
  stageMode?: FieldTransformStageMode;
  mappingDomain?: 'TUNNEL' | 'BENCH' | 'TRENCH' | 'SLOPE' | 'ROCK_SURFACE';
  graphScaleMetersPerCm?: number;
}> = ({
  activePanel,
  location,
  round,
  boxX: propBoxX,
  boxY: propBoxY,
  boxW: propBoxW,
  boxH: propBoxH,
  layer,
  compact = false,
  isActivePanel = false,
  stageMode = 'field_canvas',
  mappingDomain = 'TUNNEL',
  graphScaleMetersPerCm = 1.0,
}) => {
  const isSurface = mappingDomain !== 'TUNNEL';
  const effectiveLocation: FieldTunnelLocationItem = isSurface
    ? { ...location, shape: 'rectangular', wallHeightM: location.heightM }
    : location;
  const geom = computePanelCanvasGeometry(activePanel, effectiveLocation, round);
  const {
    tunnelW,
    tunnelH,
    splHeightM,
    pullM,
    crownLengthM,
  } = geom;

  const orientMeta = computePanelOrientationReferenceMeta(
    activePanel,
    round,
    splHeightM,
    crownLengthM,
    pullM,
    stageMode
  );

  const panelWidthM = activePanel === 'face' ? geom.panelWidthM : orientMeta.widthM;
  const panelHeightM = activePanel === 'face' ? geom.panelHeightM : orientMeta.heightM;

  const boxX = propBoxX ?? geom.boxX;
  const boxY = propBoxY ?? geom.boxY;
  const boxW = propBoxW ?? geom.boxW;
  const boxH = propBoxH ?? geom.boxH;

  const left = boxX;
  const right = boxX + boxW;
  const top = boxY;
  const bottom = boxY + boxH;
  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;

  // True 1.00-meter scale step in canvas pixels (stepX === stepY = 1:1 square geometry preserved)
  const stepX = boxW / Math.max(0.5, panelWidthM);
  const stepY = boxH / Math.max(0.5, panelHeightM);
  const faceSplY = bottom - (splHeightM / Math.max(0.5, tunnelH)) * boxH;

  if (layer === 'overlay_grid' && mappingDomain !== 'ROCK_SURFACE') {
    return null;
  }

  if (layer === 'underlay_grid' || layer === 'overlay_grid') {
    if (mappingDomain === 'ROCK_SURFACE') {
      const isOverlayPass = layer === 'overlay_grid';
      const cmIntervalM = Math.max(0.1, Number(graphScaleMetersPerCm) || 1.0);
      const cmPxX = Math.max(2, stepX * cmIntervalM);
      const cmPxY = Math.max(2, stepY * cmIntervalM);
      const minCmPx = Math.min(cmPxX, cmPxY);
      const subDivs = minCmPx >= 25 ? 10 : minCmPx >= 12 ? 5 : 1;
      const layerSlug = isOverlayPass ? 'ovl' : 'und';
      const patternId = `outcrop-mm-grid-${layerSlug}-${round.id}-${activePanel}-${stageMode}-${Math.round(cmPxX * 10)}`;
      const major5PatternId = `outcrop-5cm-grid-${layerSlug}-${round.id}-${activePanel}-${stageMode}-${Math.round(cmPxX * 10)}`;

      return (
        <g className="pointer-events-none" opacity={isOverlayPass ? 0.55 : 1}>
          <defs>
            <pattern
              id={patternId}
              x={left}
              y={bottom}
              width={cmPxX}
              height={cmPxY}
              patternUnits="userSpaceOnUse"
            >
              {subDivs > 1 && Array.from({ length: subDivs }).map((_, idx) => {
                if (idx === 0) return null;
                const isHalfCm = subDivs === 10 && idx === 5;
                if (isOverlayPass && !isHalfCm) return null;
                const sx = (cmPxX / subDivs) * idx;
                const sy = (cmPxY / subDivs) * idx;
                const mmStroke = isHalfCm
                  ? isOverlayPass
                    ? 'rgba(14, 116, 144, 0.28)'
                    : 'rgba(14, 116, 144, 0.34)'
                  : 'rgba(14, 116, 144, 0.16)';
                return (
                  <React.Fragment key={idx}>
                    <line
                      x1={sx}
                      y1={0}
                      x2={sx}
                      y2={cmPxY}
                      stroke={mmStroke}
                      strokeWidth={isHalfCm ? '0.9' : '0.55'}
                    />
                    <line
                      x1={0}
                      y1={sy}
                      x2={cmPxX}
                      y2={sy}
                      stroke={mmStroke}
                      strokeWidth={isHalfCm ? '0.9' : '0.55'}
                    />
                  </React.Fragment>
                );
              })}
              {/* 1 cm Major Grid Lines */}
              <rect
                x="0"
                y="0"
                width={cmPxX}
                height={cmPxY}
                fill="none"
                stroke={isOverlayPass ? 'rgba(14, 116, 144, 0.56)' : 'rgba(14, 116, 144, 0.58)'}
                strokeWidth={isOverlayPass ? '1.15' : '1.2'}
              />
            </pattern>
            <pattern
              id={major5PatternId}
              x={left}
              y={bottom}
              width={cmPxX * 5}
              height={cmPxY * 5}
              patternUnits="userSpaceOnUse"
            >
              {/* 5 cm Accent Grid Lines */}
              <rect
                x="0"
                y="0"
                width={cmPxX * 5}
                height={cmPxY * 5}
                fill="none"
                stroke={isOverlayPass ? 'rgba(3, 105, 161, 0.72)' : 'rgba(3, 105, 161, 0.75)'}
                strokeWidth={isOverlayPass ? '1.6' : '1.7'}
              />
            </pattern>
          </defs>

          <rect
            x={left}
            y={top}
            width={boxW}
            height={boxH}
            fill={`url(#${patternId})`}
          />
          <rect
            x={left}
            y={top}
            width={boxW}
            height={boxH}
            fill={`url(#${major5PatternId})`}
          />
          {/* Subtle Reference Crosshairs at Center (underlay only) */}
          {!isOverlayPass && (
            <>
              <line
                x1={cx}
                y1={top}
                x2={cx}
                y2={bottom}
                stroke="rgba(2, 132, 199, 0.28)"
                strokeWidth="1.1"
                strokeDasharray="8,4"
              />
              <line
                x1={left}
                y1={cy}
                x2={right}
                y2={cy}
                stroke="rgba(2, 132, 199, 0.28)"
                strokeWidth="1.1"
                strokeDasharray="8,4"
              />
            </>
          )}
        </g>
      );
    }

    return (
      <g className="pointer-events-none">
        {/* Center Line (CL) and SPL inside panel */}
        {activePanel === 'face' && (
          <>
            <line
              x1={cx}
              y1={top}
              x2={cx}
              y2={bottom}
              stroke="rgba(2, 132, 199, 0.55)"
              strokeWidth="1.8"
              strokeDasharray="10,4,2,4"
            />
            {!isSurface &&
              effectiveLocation.shape !== 'circular' &&
              (() => {
                const faceDetailsForGrid = computeFaceTunnelOutlineDetails(
                  effectiveLocation,
                  boxX,
                  boxY,
                  boxW,
                  boxH
                );
                if (!faceDetailsForGrid.showSplLine) return null;
                return (
                  <line
                    x1={faceDetailsForGrid.splLeftPt.x}
                    y1={faceDetailsForGrid.splLeftPt.y}
                    x2={faceDetailsForGrid.splRightPt.x}
                    y2={faceDetailsForGrid.splRightPt.y}
                    stroke="rgba(217, 119, 6, 0.65)"
                    strokeWidth="2.2"
                    strokeDasharray="8,4"
                  />
                );
              })()}
            {!isSurface && (
              <FieldTunnelBenchHatchAndLineSvg
                location={effectiveLocation}
                round={round}
                boxX={boxX}
                boxY={boxY}
                boxW={boxW}
                boxH={boxH}
                idSuffix={`canvas-face-${round.id}-${stageMode}`}
              />
            )}
          </>
        )}
        {!isSurface && (activePanel === 'left_wall' || activePanel === 'right_wall' || activePanel === 'crown') && (
          <FieldTunnelWallOrCrownBenchOverlaySvg
            activePanel={activePanel}
            location={effectiveLocation}
            round={round}
            boxX={boxX}
            boxY={boxY}
            boxW={boxW}
            boxH={boxH}
            isRotated90={orientMeta.isRotated90}
            idSuffix={`canvas-${activePanel}-${round.id}-${stageMode}`}
          />
        )}
        {activePanel === 'crown' && (
          !orientMeta.isRotated90 ? (
            <line
              x1={cx}
              y1={top}
              x2={cx}
              y2={bottom}
              stroke="rgba(2, 132, 199, 0.65)"
              strokeWidth="1.8"
              strokeDasharray="10,4,2,4"
            />
          ) : (
            <line
              x1={left}
              y1={cy}
              x2={right}
              y2={cy}
              stroke="rgba(2, 132, 199, 0.65)"
              strokeWidth="1.8"
              strokeDasharray="10,4,2,4"
            />
          )
        )}
      </g>
    );
  }

  // ====================================================================
  // OUTER LINE 1.00m SPACING SCALE TICKS, SECTION LENGTHS, SPL/CREST/TOE & CENTER (CL)
  // Rendered cleanly along the outer perimeter of the active surface
  // ====================================================================
  const tickColor = '#0369A1';
  const textColor = '#0F172A';
  const accentSplColor = '#B45309';
  const accentCenterColor = '#047857';
  const driveAzColor = '#0284C7';
  const haloColor = 'rgba(255,255,255,0.92)';
  const normDrive = ((Number(round.tunnelDriveDirection || 0) % 360) + 360) % 360;
  const oppDrive = (normDrive + 180) % 360;
  const rightAz = (normDrive + 90) % 360;
  const leftAz = (normDrive + 270) % 360;

  // Outcrop Graph Canvas Mode: Sharp Rectangular Border with 4-Sided Graduated Metric Rulers
  if (mappingDomain === 'ROCK_SURFACE') {
    const cmIntervalM = Math.max(0.1, Number(graphScaleMetersPerCm) || 1.0);
    const cmPxX = Math.max(2, stepX * cmIntervalM);
    const cmPxY = Math.max(2, stepY * cmIntervalM);
    const minCmPx = Math.min(cmPxX, cmPxY);
    const subDivs = minCmPx >= 25 ? 10 : minCmPx >= 12 ? 5 : 1;
    const topRulerH = compact ? 16 : 22;
    const bottomRulerH = compact ? 14 : 20;
    const leftRulerW = compact ? 28 : 38;
    const rightRulerW = compact ? 26 : 36;
    const labelFontSize = compact ? 8 : 9.5;
    const headerFontSize = compact ? 10 : 11.5;

    const totalCmX = panelWidthM / cmIntervalM;
    const totalCmY = panelHeightM / cmIntervalM;
    const xLabelEveryCm = Math.max(1, Math.ceil(32 / Math.max(1, cmPxX)));
    const yLabelEveryCm = Math.max(1, Math.ceil(22 / Math.max(1, cmPxY)));

    const horizRulerTicks: { m: number; x: number; showLabel: boolean; isMajor5: boolean }[] = [];
    const maxCmK_X = Math.floor(totalCmX + 1e-6);
    for (let k = 0; k <= maxCmK_X; k += 1) {
      const mVal = Number((k * cmIntervalM).toFixed(2));
      const xPos = left + k * cmPxX;
      if (xPos <= right + 0.5) {
        horizRulerTicks.push({
          m: mVal,
          x: xPos,
          showLabel:
            k % xLabelEveryCm === 0 ||
            (k === maxCmK_X && (maxCmK_X % xLabelEveryCm) * cmPxX >= 28),
          isMajor5: k % 5 === 0,
        });
      }
    }

    const horizSubTicks: { x: number; isHalfCm: boolean }[] = [];
    if (subDivs > 1 && cmPxX >= 14) {
      const totalSubX = Math.floor(totalCmX * subDivs + 1e-6);
      for (let s = 1; s <= totalSubX; s += 1) {
        if (s % subDivs === 0) continue;
        const xPos = left + (s * cmPxX) / subDivs;
        if (xPos <= right - 0.5) {
          horizSubTicks.push({
            x: xPos,
            isHalfCm: subDivs === 10 && s % 5 === 0,
          });
        }
      }
    }

    const vertRulerTicks: { m: number; y: number; showLabel: boolean; isMajor5: boolean }[] = [];
    const maxCmK_Y = Math.floor(totalCmY + 1e-6);
    for (let k = 0; k <= maxCmK_Y; k += 1) {
      const mVal = Number((k * cmIntervalM).toFixed(2));
      const yPos = bottom - k * cmPxY;
      if (yPos >= top - 0.5) {
        vertRulerTicks.push({
          m: mVal,
          y: yPos,
          showLabel:
            k % yLabelEveryCm === 0 ||
            (k === maxCmK_Y && (maxCmK_Y % yLabelEveryCm) * cmPxY >= 18),
          isMajor5: k % 5 === 0,
        });
      }
    }

    const vertSubTicks: { y: number; isHalfCm: boolean }[] = [];
    if (subDivs > 1 && cmPxY >= 14) {
      const totalSubY = Math.floor(totalCmY * subDivs + 1e-6);
      for (let s = 1; s <= totalSubY; s += 1) {
        if (s % subDivs === 0) continue;
        const yPos = bottom - (s * cmPxY) / subDivs;
        if (yPos >= top + 0.5) {
          vertSubTicks.push({
            y: yPos,
            isHalfCm: subDivs === 10 && s % 5 === 0,
          });
        }
      }
    }

    const scaleBarCmCount = cmPxX < 18 ? 5 : cmPxX < 35 ? 2 : 1;
    const scaleBarPx = Math.min(boxW * 0.35, cmPxX * scaleBarCmCount);
    const scaleBarMeters = Number((cmIntervalM * scaleBarCmCount).toFixed(2));
    const rulerBg = 'rgba(248, 250, 252, 0.96)';

    return (
      <g
        className="pointer-events-none select-none"
        fontFamily="IBM Plex Mono, monospace"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {/* Top Ruler Strip */}
        <rect
          x={left}
          y={top - topRulerH}
          width={boxW}
          height={topRulerH}
          fill={rulerBg}
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {horizSubTicks.map((st, idx) => (
          <line
            key={`top-sub-${idx}`}
            x1={st.x}
            y1={top - (st.isHalfCm ? topRulerH * 0.3 : topRulerH * 0.18)}
            x2={st.x}
            y2={top}
            stroke={st.isHalfCm ? '#475569' : '#94A3B8'}
            strokeWidth={st.isHalfCm ? '1' : '0.7'}
          />
        ))}
        {horizRulerTicks.map((tk, idx) => (
          <g key={`top-tk-${idx}`}>
            <line
              x1={tk.x}
              y1={top - (tk.isMajor5 ? topRulerH * 0.52 : topRulerH * 0.38)}
              x2={tk.x}
              y2={top}
              stroke="#0F172A"
              strokeWidth={tk.isMajor5 ? '1.6' : '1.15'}
            />
            {tk.showLabel && (
              <text
                x={idx === 0 ? tk.x + 2.5 : tk.x > right - 14 ? tk.x - 2 : tk.x}
                y={top - topRulerH + (compact ? 7.5 : 9.5)}
                textAnchor={
                  idx === 0
                    ? 'start'
                    : tk.x > right - 14
                    ? 'end'
                    : 'middle'
                }
                fontSize={labelFontSize}
                fontWeight={tk.isMajor5 ? '900' : '700'}
                fill="#0F172A"
              >
                {tk.m}m
              </text>
            )}
          </g>
        ))}

        {/* Bottom Ruler Strip */}
        <rect
          x={left}
          y={bottom}
          width={boxW}
          height={bottomRulerH}
          fill={rulerBg}
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {horizSubTicks.map((st, idx) => (
          <line
            key={`bot-sub-${idx}`}
            x1={st.x}
            y1={bottom}
            x2={st.x}
            y2={bottom + (st.isHalfCm ? bottomRulerH * 0.32 : bottomRulerH * 0.2)}
            stroke={st.isHalfCm ? '#475569' : '#94A3B8'}
            strokeWidth={st.isHalfCm ? '1' : '0.7'}
          />
        ))}
        {horizRulerTicks.map((tk, idx) => (
          <g key={`bot-tk-${idx}`}>
            <line
              x1={tk.x}
              y1={bottom}
              x2={tk.x}
              y2={bottom + (tk.isMajor5 ? bottomRulerH * 0.52 : bottomRulerH * 0.38)}
              stroke="#0F172A"
              strokeWidth={tk.isMajor5 ? '1.6' : '1.15'}
            />
            {tk.showLabel && (
              <text
                x={idx === 0 ? tk.x + 2.5 : tk.x > right - 14 ? tk.x - 2 : tk.x}
                y={bottom + bottomRulerH - (compact ? 2.5 : 4)}
                textAnchor={
                  idx === 0
                    ? 'start'
                    : tk.x > right - 14
                    ? 'end'
                    : 'middle'
                }
                fontSize={labelFontSize}
                fontWeight={tk.isMajor5 ? '900' : '700'}
                fill="#0F172A"
              >
                {tk.m}m
              </text>
            )}
          </g>
        ))}

        {/* Left Side Ruler Strip */}
        <rect
          x={left - leftRulerW}
          y={top}
          width={leftRulerW}
          height={boxH}
          fill={rulerBg}
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {vertSubTicks.map((st, idx) => (
          <line
            key={`left-sub-${idx}`}
            x1={left - (st.isHalfCm ? 6 : 3.5)}
            y1={st.y}
            x2={left}
            y2={st.y}
            stroke={st.isHalfCm ? '#475569' : '#94A3B8'}
            strokeWidth={st.isHalfCm ? '1' : '0.7'}
          />
        ))}
        {vertRulerTicks.map((tk, idx) => (
          <g key={`left-tk-${idx}`}>
            <line
              x1={left - (tk.isMajor5 ? 10 : 7)}
              y1={tk.y}
              x2={left}
              y2={tk.y}
              stroke="#0F172A"
              strokeWidth={tk.isMajor5 ? '1.6' : '1.15'}
            />
            {tk.showLabel && (
              <text
                x={left - (tk.isMajor5 ? 12 : 9)}
                y={idx === 0 ? tk.y - 2 : tk.y < top + 10 ? tk.y + 7.5 : tk.y + 3}
                textAnchor="end"
                fontSize={labelFontSize}
                fontWeight={tk.isMajor5 ? '900' : '700'}
                fill="#0F172A"
              >
                {tk.m}m
              </text>
            )}
          </g>
        ))}

        {/* Right Side Ruler Strip */}
        <rect
          x={right}
          y={top}
          width={rightRulerW}
          height={boxH}
          fill={rulerBg}
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {vertSubTicks.map((st, idx) => (
          <line
            key={`right-sub-${idx}`}
            x1={right}
            y1={st.y}
            x2={right + (st.isHalfCm ? 6 : 3.5)}
            y2={st.y}
            stroke={st.isHalfCm ? '#475569' : '#94A3B8'}
            strokeWidth={st.isHalfCm ? '1' : '0.7'}
          />
        ))}
        {vertRulerTicks.map((tk, idx) => (
          <g key={`right-tk-${idx}`}>
            <line
              x1={right}
              y1={tk.y}
              x2={right + (tk.isMajor5 ? 10 : 7)}
              y2={tk.y}
              stroke="#0F172A"
              strokeWidth={tk.isMajor5 ? '1.6' : '1.15'}
            />
            {tk.showLabel && (
              <text
                x={right + (tk.isMajor5 ? 12 : 9)}
                y={idx === 0 ? tk.y - 2 : tk.y < top + 10 ? tk.y + 7.5 : tk.y + 3}
                textAnchor="start"
                fontSize={labelFontSize}
                fontWeight={tk.isMajor5 ? '900' : '700'}
                fill="#0F172A"
              >
                {tk.m}m
              </text>
            )}
          </g>
        ))}

        {/* 4 Corner Ruler Junction Boxes */}
        <rect
          x={left - leftRulerW}
          y={top - topRulerH}
          width={leftRulerW}
          height={topRulerH}
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        <text
          x={left - leftRulerW / 2}
          y={top - topRulerH / 2 + 3.5}
          textAnchor="middle"
          fontSize={compact ? '7.5' : '8.5'}
          fontWeight="900"
          fill="#0F172A"
        >
          1cm
        </text>

        <rect
          x={right}
          y={top - topRulerH}
          width={rightRulerW}
          height={topRulerH}
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        <text
          x={right + rightRulerW / 2}
          y={top - topRulerH / 2 + 3.5}
          textAnchor="middle"
          fontSize={compact ? '7.5' : '8.5'}
          fontWeight="900"
          fill="#0F172A"
        >
          mm
        </text>

        <rect
          x={left - leftRulerW}
          y={bottom}
          width={leftRulerW}
          height={bottomRulerH}
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        <text
          x={left - leftRulerW / 2}
          y={bottom + bottomRulerH / 2 + 3}
          textAnchor="middle"
          fontSize={compact ? '7.5' : '8.5'}
          fontWeight="900"
          fill="#0F172A"
        >
          0,0
        </text>

        <rect
          x={right}
          y={bottom}
          width={rightRulerW}
          height={bottomRulerH}
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        <text
          x={right + rightRulerW / 2}
          y={bottom + bottomRulerH / 2 + 3}
          textAnchor="middle"
          fontSize={compact ? '7.5' : '8.5'}
          fontWeight="900"
          fill="#0F172A"
        >
          m
        </text>

        {/* Sharp Rectangular Outer Border */}
        <rect
          x={left}
          y={top}
          width={boxW}
          height={boxH}
          fill="none"
          stroke={isActivePanel ? '#0284C7' : '#0F172A'}
          strokeWidth="2.2"
        />

        {/* Top Graph Sheet Title & Scale Header */}
        <text
          x={cx}
          y={top - topRulerH - (compact ? 8 : 11)}
          textAnchor="middle"
          fontSize={headerFontSize}
          fontWeight="900"
          fill="#0F172A"
          stroke={haloColor}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {`OUTCROP GRAPH · ${panelWidthM.toFixed(1)}m W × ${panelHeightM.toFixed(1)}m H · 1 cm = ${cmIntervalM} m (${subDivs} div) · DIP DIR ${String(normDrive).padStart(3, '0')}°`}
        </text>

        {/* Bottom Graphic Scale Bar & Dimensions */}
        {!compact && (
          <g transform={`translate(${left}, ${bottom + bottomRulerH + 10})`}>
            <rect x={0} y={0} width={scaleBarPx} height={5} fill="#0F172A" />
            <rect
              x={0}
              y={0}
              width={scaleBarPx / 2}
              height={5}
              fill="#FFFFFF"
              stroke="#0F172A"
              strokeWidth="1"
            />
            <text x={scaleBarPx + 8} y={5} fontSize="10" fontWeight="800" fill="#0F172A" stroke={haloColor} strokeWidth="2.5" paintOrder="stroke">
              {`0 — ${scaleBarMeters}m (${scaleBarCmCount} cm)`}
            </text>
            <text
              x={boxW}
              y={5}
              textAnchor="end"
              fontSize="10"
              fontWeight="800"
              fill={tickColor}
              stroke={haloColor}
              strokeWidth="2.5"
              paintOrder="stroke"
            >
              {`SPAN W = ${panelWidthM.toFixed(2)}m · HEIGHT H = ${panelHeightM.toFixed(2)}m`}
            </text>
          </g>
        )}
      </g>
    );
  }

  if (activePanel === 'face') {
    if (isVerticalShaftLocation(effectiveLocation)) {
      const shaftBreakdown = computeVerticalShaftCircumferenceBreakdown(
        effectiveLocation,
        round
      );
      const rx = boxW / 2;
      const ry = boxH / 2;
      const faceFontScale = Math.max(
        1.0,
        Math.min(1.2, Math.min(boxW, boxH) / 480)
      );
      const fSize = (11.5 * faceFontScale).toFixed(1);
      const qSize = (11.0 * faceFontScale).toFixed(1);

      // 1m Reference Line starting from North (0°, top = 0m) to South (180°, bottom = D m)
      const diaM = Math.max(1, shaftBreakdown.diameterM);
      const pxPerM = boxH / diaM;
      const maxMeterInt = Math.floor(diaM + 1e-4);
      const refLineTicks: { m: number; y: number }[] = [];
      for (let m = 0; m <= maxMeterInt; m += 1) {
        refLineTicks.push({ m, y: top + m * pxPerM });
      }
      if (Math.abs(diaM - maxMeterInt) > 0.05) {
        refLineTicks.push({ m: Number(diaM.toFixed(2)), y: bottom });
      }

      // 1m Circumference Ticks starting clockwise from North (0° = 0m)
      const circumM = Math.max(1, shaftBreakdown.fullCircumferenceM);
      const maxCircumInt = Math.floor(circumM - 0.15);
      const circumStride = compact ? 2 : 1;
      const circumTicks: { m: number; deg: number }[] = [];
      for (let m = 0; m <= maxCircumInt; m += circumStride) {
        circumTicks.push({ m, deg: (m / circumM) * 360 });
      }

      const quadCallouts: {
        id: Exclude<FieldPanelId, 'face'>;
        angleDeg: number;
        label: string;
        short: string;
        color: string;
      }[] = [
        {
          id: 'left_wall',
          angleDeg: -45, // NE (top-right in SVG)
          label: '1st Quad: NORTH-EAST (0°–90°)',
          short: `NE (0°–90°) · ${shaftBreakdown.quadrantArcLengthM}m`,
          color: '#047857',
        },
        {
          id: 'crown',
          angleDeg: 45, // ES (bottom-right in SVG)
          label: '2nd Quad: EAST-SOUTH (90°–180°)',
          short: `ES (90°–180°) · ${shaftBreakdown.quadrantArcLengthM}m`,
          color: '#B45309',
        },
        {
          id: 'right_wall',
          angleDeg: 135, // SW (bottom-left in SVG)
          label: '3rd Quad: SOUTH-WEST (180°–270°)',
          short: `SW (180°–270°) · ${shaftBreakdown.quadrantArcLengthM}m`,
          color: '#6D28D9',
        },
        {
          id: 'shaft_sn',
          angleDeg: -135, // WN (top-left in SVG)
          label: '4th Quad: WEST-NORTH (270°–360°)',
          short: `WN (270°–360°) · ${shaftBreakdown.quadrantArcLengthM}m`,
          color: '#BE185D',
        },
      ];

      return (
        <g
          className="pointer-events-none select-none"
          fontFamily="IBM Plex Mono, monospace"
        >
          {/* ==============================================================
              1M REFERENCE LINE STARTING FROM NORTH (0°, TOP = 0m) TO SOUTH (180°, BOTTOM = D m)
              ============================================================== */}
          <g>
            <line
              x1={cx}
              y1={top}
              x2={cx}
              y2={bottom}
              stroke="#DC2626"
              strokeWidth={compact ? '2.0' : '2.6'}
              strokeDasharray="8,4"
            />
            {/* East-West Cross Reference Diameter Line (270° W to 90° E) */}
            <line
              x1={left}
              y1={cy}
              x2={right}
              y2={cy}
              stroke="rgba(3, 105, 161, 0.45)"
              strokeWidth="1.5"
              strokeDasharray="6,4"
            />
            {refLineTicks.map((tk) => {
              const isStartNorth = tk.m === 0;
              const isEndSouth = Math.abs(tk.m - diaM) < 0.05;
              return (
                <g key={`ns-ref-1m-${tk.m}`}>
                  <line
                    x1={cx - (isStartNorth || isEndSouth ? 9 : 6)}
                    y1={tk.y}
                    x2={cx + (isStartNorth || isEndSouth ? 9 : 6)}
                    y2={tk.y}
                    stroke="#DC2626"
                    strokeWidth={isStartNorth || isEndSouth ? '2.4' : '1.8'}
                  />
                  <circle
                    cx={cx}
                    cy={tk.y}
                    r={isStartNorth || isEndSouth ? '3.5' : '2.3'}
                    fill="#DC2626"
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                  <text
                    x={cx + 11}
                    y={tk.y + 3.5}
                    textAnchor="start"
                    fontSize={compact ? '9.5' : '11.0'}
                    fontWeight="900"
                    fill="#B91C1C"
                    stroke={haloColor}
                    strokeWidth="2.8"
                    paintOrder="stroke"
                  >
                    {isStartNorth
                      ? '0m (N 0° REF START)'
                      : isEndSouth
                      ? `${tk.m}m (S 180°)`
                      : `${tk.m}m`}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 1m Circumference Ticks around Circular Perimeter starting from North (0°) */}
          <g>
            {circumTicks.map((ct) => {
              const rad = ((ct.deg - 90) * Math.PI) / 180;
              const xIn = cx + (rx - 5) * Math.cos(rad);
              const yIn = cy + (ry - 5) * Math.sin(rad);
              const xOut = cx + (rx + 5) * Math.cos(rad);
              const yOut = cy + (ry + 5) * Math.sin(rad);
              return (
                <line
                  key={`circum-1m-${ct.m}`}
                  x1={xIn}
                  y1={yIn}
                  x2={xOut}
                  y2={yOut}
                  stroke="#0369A1"
                  strokeWidth="1.5"
                  opacity="0.75"
                />
              );
            })}
          </g>

          {/* Cardinal Compass Markers around Circular Vertical Shaft (0° N, 90° E, 180° S, 270° W) */}
          <g>
            {/* 0° NORTH (Top) */}
            <line
              x1={cx}
              y1={top - 22}
              x2={cx}
              y2={top}
              stroke="#047857"
              strokeWidth="2.6"
            />
            <circle
              cx={cx}
              cy={top - 6}
              r="4.5"
              fill="#047857"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={cx}
              y={top - 28}
              textAnchor="middle"
              fontSize={fSize}
              fontWeight="900"
              fill="#047857"
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              ▲ 0° / 360° NORTH (REF LINE START 0m · 1m STEP) · AZIMUTH {String(normDrive).padStart(3, '0')}°
            </text>

            {/* 90° EAST (Right) */}
            <line
              x1={right}
              y1={cy}
              x2={right + 22}
              y2={cy}
              stroke="#0369A1"
              strokeWidth="2.5"
            />
            <circle
              cx={right + 6}
              cy={cy}
              r="4.5"
              fill="#0369A1"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={right + 28}
              y={cy + 4}
              textAnchor="start"
              fontSize={fSize}
              fontWeight="900"
              fill="#0369A1"
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              90° EAST ▶
            </text>

            {/* 180° SOUTH (Bottom) */}
            <line
              x1={cx}
              y1={bottom}
              x2={cx}
              y2={bottom + 22}
              stroke="#047857"
              strokeWidth="2.5"
            />
            <circle
              cx={cx}
              cy={bottom + 6}
              r="4.5"
              fill="#047857"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={cx}
              y={bottom + 36}
              textAnchor="middle"
              fontSize={fSize}
              fontWeight="900"
              fill="#047857"
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              ▼ 180° SOUTH (REF LINE END {shaftBreakdown.diameterM.toFixed(1)}m)
            </text>

            {/* 270° WEST (Left) */}
            <line
              x1={left - 22}
              y1={cy}
              x2={left}
              y2={cy}
              stroke="#0369A1"
              strokeWidth="2.5"
            />
            <circle
              cx={left - 6}
              cy={cy}
              r="4.5"
              fill="#0369A1"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={left - 28}
              y={cy + 4}
              textAnchor="end"
              fontSize={fSize}
              fontWeight="900"
              fill="#0369A1"
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              ◀ 270° WEST
            </text>
          </g>

          {/* 4 Quadrant Arc Callouts at 45°, 135°, 225°, 315° */}
          {quadCallouts.map((qc) => {
            const isQuadActive = shaftBreakdown.activePanels.includes(qc.id);
            const rad = (qc.angleDeg * Math.PI) / 180;
            const px = cx + (rx + 18) * Math.cos(rad);
            const py = cy + (ry + 18) * Math.sin(rad);
            const anchor = Math.cos(rad) >= 0 ? 'start' : 'end';
            return (
              <g key={qc.id} opacity={isQuadActive ? 1 : 0.48}>
                <text
                  x={px}
                  y={py}
                  textAnchor={anchor}
                  fontSize={qSize}
                  fontWeight="800"
                  fill={isQuadActive ? qc.color : '#64748b'}
                  stroke={haloColor}
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {compact ? qc.short : `${qc.label} [${shaftBreakdown.quadrantArcLengthM}m]`}
                  {!isQuadActive ? ' (UNEXCAVATED)' : ''}
                </text>
              </g>
            );
          })}

          {/* Bottom Circumference & Excavation Summary */}
          <text
            x={cx}
            y={bottom + 54}
            textAnchor="middle"
            fontSize={fSize}
            fontWeight="800"
            fill={tickColor}
            stroke={haloColor}
            strokeWidth="3"
            paintOrder="stroke"
          >
            {`SHAFT DIA D = ${shaftBreakdown.diameterM.toFixed(2)}m (1m N→S REF LINE) · CIRCUMFERENCE C = πD = ${shaftBreakdown.fullCircumferenceM.toFixed(2)}m · QUADRANT ARC = ${shaftBreakdown.quadrantArcLengthM.toFixed(2)}m`}
          </text>
        </g>
      );
    }

    const faceDetails = computeFaceTunnelOutlineDetails(effectiveLocation, boxX, boxY, boxW, boxH);
    const leftWallMidY = (faceDetails.splLeftPt.y + bottom) / 2;
    const rightWallMidY = (faceDetails.splRightPt.y + bottom) / 2;
    const isRectOutline = isSurface || effectiveLocation.shape === 'rectangular';
    const showFaceLeftEdge = faceDetails.hasLeftWall || isSurface;
    const showFaceRightEdge = faceDetails.hasRightWall || isSurface;
    const showFaceTopEdge = faceDetails.hasCrown || isSurface;
    const leftWallLenM = isSurface
      ? tunnelH
      : faceDetails.hasLeftWall
      ? geom.leftWallLengthM || effectiveLocation.leftWallLengthM || splHeightM
      : 0;
    const rightWallLenM = isSurface
      ? tunnelH
      : faceDetails.hasRightWall
      ? geom.rightWallLengthM || effectiveLocation.rightWallLengthM || splHeightM
      : 0;
    const totalPerimM =
      (showFaceLeftEdge ? leftWallLenM : 0) +
      (showFaceTopEdge ? (isSurface ? tunnelW : crownLengthM) : 0) +
      (showFaceRightEdge ? rightWallLenM : 0);

    return (
      <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
        {/* Shape-Adaptive 1m Reference Ticks following the actual outline (Strictly Exterior) */}
        {faceDetails.ticks.map((tk, idx) => {
          const faceFontScale = Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480));
          const isInvert = tk.zone === 'invert';
          const isZeroInvert = isInvert && tk.m === 0;
          const tickLen = isZeroInvert ? 14 : 10;
          // Ticks point purely outwards along unit normal (nx, ny)
          const x1 = tk.x;
          const y1 = tk.y;
          const x2 = tk.x + tk.nx * tickLen;
          const y2 = tk.y + tk.ny * tickLen;
          // Generous exterior offset distance so numbers never touch or intrude inside the outline
          const lblDist = Math.max(26, tk.labelOffsetDist + 12);
          const lx = tk.x + tk.nx * lblDist;
          const ly = tk.y + tk.ny * lblDist + (isInvert ? 6 : 4);
          const anchor =
            Math.abs(tk.nx) > 0.4
              ? tk.nx < 0
                ? 'end'
                : 'start'
              : 'middle';
          const labelStr = isInvert
            ? isZeroInvert
              ? isSurface
                ? '0m (TOE C/L)'
                : '0m (CENTER)'
              : `${tk.m > 0 ? `+${tk.m}` : tk.m}m`
            : `${tk.m}m`;

          return (
            <g key={`face-tk-${tk.zone}-${tk.m}-${idx}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isZeroInvert ? accentCenterColor : tickColor}
                strokeWidth={isZeroInvert ? '2.4' : '1.8'}
              />
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                fontSize={(11.0 * faceFontScale).toFixed(1)}
                fontWeight="700"
                fill={isZeroInvert ? accentCenterColor : textColor}
                stroke={haloColor}
                strokeWidth="2.8"
                paintOrder="stroke"
              >
                {labelStr}
              </text>
            </g>
          );
        })}

        {/* LEFT SPL / CREST Marker & Label - Strictly OUTSIDE the perimeter */}
        {showFaceLeftEdge && effectiveLocation.shape !== 'circular' && (
          <g>
            <line
              x1={faceDetails.splLeftPt.x - 24}
              y1={faceDetails.splLeftPt.y}
              x2={faceDetails.splLeftPt.x}
              y2={faceDetails.splLeftPt.y}
              stroke={accentSplColor}
              strokeWidth="2.5"
            />
            {/* Control Point Circle placed strictly exterior to outline */}
            <circle
              cx={faceDetails.splLeftPt.x - 6}
              cy={faceDetails.splLeftPt.y}
              r="4.5"
              fill={accentSplColor}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={faceDetails.splLeftPt.x - 28}
              y={faceDetails.splLeftPt.y + (isRectOutline ? -12 : 3.5)}
              textAnchor="end"
              fontSize={(11.5 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
              fontWeight="800"
              fill={accentSplColor}
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              {isSurface
                ? `CREST (L) ${leftWallLenM.toFixed(2)}m`
                : `SPL (L) ${leftWallLenM.toFixed(2)}m`}
            </text>
          </g>
        )}

        {/* RIGHT SPL / CREST Marker & Label - Strictly OUTSIDE the perimeter */}
        {showFaceRightEdge && effectiveLocation.shape !== 'circular' && (
          <g>
            <line
              x1={faceDetails.splRightPt.x}
              y1={faceDetails.splRightPt.y}
              x2={faceDetails.splRightPt.x + 24}
              y2={faceDetails.splRightPt.y}
              stroke={accentSplColor}
              strokeWidth="2.5"
            />
            {/* Control Point Circle placed strictly exterior to outline */}
            <circle
              cx={faceDetails.splRightPt.x + 6}
              cy={faceDetails.splRightPt.y}
              r="4.5"
              fill={accentSplColor}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={faceDetails.splRightPt.x + 28}
              y={faceDetails.splRightPt.y + (isRectOutline ? -12 : 3.5)}
              textAnchor="start"
              fontSize={(11.5 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
              fontWeight="800"
              fill={accentSplColor}
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              {isSurface
                ? `CREST (R) ${rightWallLenM.toFixed(2)}m`
                : `SPL (R) ${rightWallLenM.toFixed(2)}m`}
            </text>
          </g>
        )}

        {/* CROWN / CREST CENTER (CL) Outer Marker - Strictly OUTSIDE top apex */}
        {showFaceTopEdge && (
          <g>
            <line
              x1={faceDetails.clTopPt.x}
              y1={faceDetails.clTopPt.y - 24}
              x2={faceDetails.clTopPt.x}
              y2={faceDetails.clTopPt.y}
              stroke={accentCenterColor}
              strokeWidth="2.5"
            />
            {/* Control Point Circle placed strictly exterior above outline */}
            <circle
              cx={faceDetails.clTopPt.x}
              cy={faceDetails.clTopPt.y - 7}
              r="4.5"
              fill={accentCenterColor}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={cx}
              y={top - 30}
              textAnchor="middle"
              fontSize={(11.5 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
              fontWeight="800"
              fill={accentCenterColor}
              stroke={haloColor}
              strokeWidth="3"
              paintOrder="stroke"
            >
              {isSurface
                ? `▲ FACE DIP DIR ${String(normDrive).padStart(3, '0')}° (CREST C/L) · CREST SPAN = ${tunnelW.toFixed(2)}m`
                : `▲ DRIVE ${String(normDrive).padStart(3, '0')}° (C/L) · CROWN ARC = ${crownLengthM.toFixed(2)}m · ▼ ${String(oppDrive).padStart(3, '0')}°`}
            </text>
          </g>
        )}

        {/* Left Wall / Batter Height Label - Omitted completely if Left Wall portion is Open */}
        {showFaceLeftEdge && (
          <text
            x={left - 42}
            y={leftWallMidY}
            textAnchor="middle"
            fontSize={(11.0 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
            fontWeight="800"
            fill={tickColor}
            stroke={haloColor}
            strokeWidth="3"
            paintOrder="stroke"
            transform={`rotate(-90, ${left - 32}, ${leftWallMidY})`}
          >
            {isSurface
              ? `${mappingDomain} HEIGHT (L) = ${leftWallLenM.toFixed(2)}m`
              : `LEFT WALL LENGTH = ${leftWallLenM.toFixed(2)}m`}
          </text>
        )}

        {/* Right Wall / Batter Height Label - Omitted completely if Right Wall portion is Open */}
        {showFaceRightEdge && (
          <text
            x={right + 42}
            y={rightWallMidY}
            textAnchor="middle"
            fontSize={(11.0 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
            fontWeight="800"
            fill={tickColor}
            stroke={haloColor}
            strokeWidth="3"
            paintOrder="stroke"
            transform={`rotate(90, ${right + 42}, ${rightWallMidY})`}
          >
            {isSurface
              ? `${mappingDomain} HEIGHT (R) = ${rightWallLenM.toFixed(2)}m`
              : `RIGHT WALL LENGTH = ${rightWallLenM.toFixed(2)}m`}
          </text>
        )}

        {/* Bottom Total Span & Toe Label - Strictly OUTSIDE bottom invert */}
        <text
          x={cx}
          y={bottom + 48}
          textAnchor="middle"
          fontSize={(11.5 * Math.max(1.0, Math.min(1.2, Math.min(boxW, boxH) / 480))).toFixed(1)}
          fontWeight="800"
          fill={tickColor}
          stroke={haloColor}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {isSurface
            ? `TOE / BASE SPAN = ${tunnelW.toFixed(2)}m · FACE HEIGHT = ${tunnelH.toFixed(2)}m (1m SPACING)`
            : `SPAN LENGTH = ${tunnelW.toFixed(2)}m · TOTAL MAPPED PERIMETER = ${totalPerimM.toFixed(2)}m (1m SPACING)`}
        </text>
      </g>
    );
  }

  const driveStr = String(normDrive).padStart(3, '0');
  const oppStr = String(oppDrive).padStart(3, '0');
  const isVerticalShaft = isVerticalShaftLocation(effectiveLocation);
  const domainPanelMeta = getSurfacePanelLabelMap(mappingDomain, isVerticalShaft);
  const isCenterMedianWall =
    isVerticalShaft && isVerticalShaftCenterMedianPanel(activePanel, round);
  const shaftQuadMeta = isVerticalShaft
    ? VERTICAL_SHAFT_QUADRANT_META_MAP[activePanel]
    : null;
  const panelDisplayName = isCenterMedianWall
    ? '3. CENTER MEDIAN WALL (0°N–180°S)'
    : shaftQuadMeta
    ? shaftQuadMeta.numberedLabel
    : isSurface
    ? activePanel === 'crown'
      ? domainPanelMeta.crown.shortLabel.toUpperCase()
      : activePanel === 'left_wall'
      ? domainPanelMeta.leftWall.shortLabel.toUpperCase()
      : domainPanelMeta.rightWall.shortLabel.toUpperCase()
    : activePanel === 'left_wall'
    ? 'LEFT WALL'
    : activePanel === 'crown'
    ? 'CROWN'
    : 'RIGHT WALL';

  const pullWord = isSurface
    ? mappingDomain === 'BENCH'
      ? 'BENCH LENGTH'
      : mappingDomain === 'TRENCH'
      ? 'TRENCH INTERVAL'
      : mappingDomain === 'SLOPE'
      ? 'SECTOR WIDTH'
      : 'EXPOSURE SPAN'
    : 'PULL';
  const pullWordTitle = isSurface
    ? mappingDomain === 'BENCH'
      ? 'Bench Length'
      : mappingDomain === 'TRENCH'
      ? 'Trench Interval'
      : mappingDomain === 'SLOPE'
      ? 'Sector Width'
      : 'Exposure Span'
    : 'Pull';
  const driveWord = isSurface
    ? mappingDomain === 'TRENCH'
      ? 'AXIS AZIMUTH'
      : 'DIP DIR'
    : 'DRIVE';
  const driveWordTitle = isSurface
    ? mappingDomain === 'TRENCH'
      ? 'Axis Azimuth'
      : 'Dip Dir'
    : 'Drive';
  const splLeftWord = isSurface
    ? mappingDomain === 'BENCH'
      ? 'TOE TRACE'
      : mappingDomain === 'TRENCH'
      ? 'LEFT TOP'
      : mappingDomain === 'SLOPE'
      ? 'TOE DITCH'
      : 'LEFT FLANK'
    : 'LEFT SPL';
  const splRightWord = isSurface
    ? mappingDomain === 'BENCH'
      ? 'SIDE FLANK'
      : mappingDomain === 'TRENCH'
      ? 'RIGHT TOP'
      : mappingDomain === 'SLOPE'
      ? 'FLANK CUT'
      : 'RIGHT FLANK'
    : 'RIGHT SPL';
  const splLeftShort = isSurface
    ? mappingDomain === 'BENCH'
      ? 'TOE'
      : mappingDomain === 'TRENCH'
      ? 'L-TOP'
      : mappingDomain === 'SLOPE'
      ? 'TOE'
      : 'L-FLANK'
    : 'L-SPL';
  const splRightShort = isSurface
    ? mappingDomain === 'BENCH'
      ? 'FLANK'
      : mappingDomain === 'TRENCH'
      ? 'R-TOP'
      : mappingDomain === 'SLOPE'
      ? 'FLANK'
      : 'R-FLANK'
    : 'R-SPL';
  const invertWord = isSurface
    ? mappingDomain === 'BENCH'
      ? 'SUB-GRADE TOE'
      : mappingDomain === 'TRENCH'
      ? 'INVERT FLOOR'
      : mappingDomain === 'SLOPE'
      ? 'TOE CATCH'
      : 'EXPOSURE BASE'
    : 'INVERT';
  const crownWordTitle = shaftQuadMeta
    ? shaftQuadMeta.shortLabel
    : isSurface
    ? mappingDomain === 'TRENCH'
      ? 'Floor Width Wt'
      : mappingDomain === 'BENCH'
      ? 'Berm Width Wb'
      : mappingDomain === 'SLOPE'
      ? 'Crest Zone'
      : 'Crest Ledge'
    : 'Crown';
  const heightDimName = shaftQuadMeta
    ? `${shaftQuadMeta.shortCode} Arc`
    : isSurface
    ? mappingDomain === 'TRENCH'
      ? 'Depth Dt'
      : mappingDomain === 'BENCH'
      ? 'Bench Height Hb'
      : mappingDomain === 'SLOPE'
      ? 'Slope Height Hs'
      : 'Exposure Height Hr'
    : 'Height';

  const xMaxInt = Math.max(1, Math.floor(panelWidthM + 1e-4));
  const xStepStride = compact && xMaxInt > 8 ? 2 : 1;
  const horizTicks: { m: number; cx: number }[] = [];
  for (let m = 0; m <= xMaxInt; m += xStepStride) {
    const xCoord = orientMeta.xZeroAtStart ? left + m * stepX : right - m * stepX;
    horizTicks.push({ m, cx: xCoord });
  }
  if (horizTicks[horizTicks.length - 1]?.m !== xMaxInt) {
    const xCoord = orientMeta.xZeroAtStart ? left + xMaxInt * stepX : right - xMaxInt * stepX;
    horizTicks.push({ m: xMaxInt, cx: xCoord });
  }

  const yMaxInt = Math.max(1, Math.floor(panelHeightM + 1e-4));
  const yStepStride = compact && yMaxInt > 8 ? 2 : 1;
  const vertTicks: { m: number; cy: number }[] = [];
  for (let m = 0; m <= yMaxInt; m += yStepStride) {
    const yCoord = orientMeta.yZeroAtStart ? top + m * stepY : bottom - m * stepY;
    vertTicks.push({ m, cy: yCoord });
  }
  if (vertTicks[vertTicks.length - 1]?.m !== yMaxInt) {
    const yCoord = orientMeta.yZeroAtStart ? top + yMaxInt * stepY : bottom - yMaxInt * stepY;
    vertTicks.push({ m: yMaxInt, cy: yCoord });
  }

  const driveArrowBadge =
    orientMeta.driveDirectionSide === 'right'
      ? `${driveWordTitle} ${driveStr}° ▶`
      : orientMeta.driveDirectionSide === 'left'
      ? `◀ ${driveWordTitle} ${driveStr}°`
      : orientMeta.driveDirectionSide === 'top'
      ? `▲ ${driveWordTitle} ${driveStr}°`
      : `▼ ${driveWordTitle} ${driveStr}°`;

  const shaftAdjInfo = isVerticalShaft
    ? getVerticalShaftAdjacentWallLabels(activePanel, round)
    : null;

  const compactScale = Math.max(0.85, Math.min(1.15, Math.min(boxW, boxH) / 260));
  if (compact) {
    const xAxisLabel = isVerticalShaft && shaftAdjInfo
      ? `◀ ${shaftAdjInfo.startAngleLabel} · ${panelWidthM.toFixed(2)}m · ${shaftAdjInfo.endAngleLabel} ▶`
      : orientMeta.xAxisKind === 'pull'
      ? orientMeta.xZeroAtStart
        ? `X: ${pullWordTitle} (0–${pullM}m) ▶`
        : `◀ X: ${pullWordTitle} (${pullM}–0m)`
      : activePanel === 'crown'
      ? orientMeta.xZeroAtStart
        ? `X: ${crownWordTitle} (0–${crownLengthM}m)`
        : `X: ${crownWordTitle} (${crownLengthM}–0m)`
      : orientMeta.xZeroAtStart
      ? `X: ${heightDimName} (0–${splHeightM}m)`
      : `X: ${heightDimName} (${splHeightM}–0m)`;

    const yAxisLabel = isVerticalShaft
      ? `▲ PULL (0→${pullM}m)`
      : orientMeta.yAxisKind === 'length'
      ? activePanel === 'crown'
        ? orientMeta.yZeroAtStart
          ? `Y: ${crownWordTitle} (0→${crownLengthM}m)`
          : `Y: ${crownWordTitle} (${crownLengthM}→0m)`
        : orientMeta.yZeroAtStart
        ? `Y: ${heightDimName} (0→${splHeightM}m)`
        : `Y: ${heightDimName} (${splHeightM}→0m)`
      : orientMeta.yZeroAtStart
      ? `Y: ${pullWordTitle} (0→${pullM}m) ▼`
      : `▲ Y: ${pullWordTitle} (${pullM}←0m)`;

    const yTicksOnRight = !isVerticalShaft && activePanel === 'right_wall';

    return (
      <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
        {/* Panel Title & Transform Status */}
        <text
          x={cx}
          y={top - 22}
          textAnchor="middle"
          fontSize={Math.max(12.5, 14 * compactScale).toFixed(1)}
          fontWeight="900"
          fill={isActivePanel ? '#0284C7' : '#0F172A'}
          stroke={haloColor}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {panelDisplayName}
        </text>

        {isVerticalShaft && shaftAdjInfo ? (
          <>
            <text
              x={left}
              y={top - 7}
              textAnchor="start"
              fontSize={Math.max(10, 11 * compactScale).toFixed(1)}
              fontWeight="900"
              fill="#B45309"
              stroke={haloColor}
              strokeWidth="2.6"
              paintOrder="stroke"
            >
              {`◀ ${shaftAdjInfo.leftNearestShort}`}
            </text>
            <text
              x={right}
              y={top - 7}
              textAnchor="end"
              fontSize={Math.max(10, 11 * compactScale).toFixed(1)}
              fontWeight="900"
              fill="#047857"
              stroke={haloColor}
              strokeWidth="2.6"
              paintOrder="stroke"
            >
              {`${shaftAdjInfo.rightNearestShort} ▶`}
            </text>
          </>
        ) : (
          <text
            x={
              orientMeta.driveDirectionSide === 'left'
                ? left
                : orientMeta.driveDirectionSide === 'right'
                ? right
                : cx
            }
            y={top - 7}
            textAnchor={
              orientMeta.driveDirectionSide === 'left'
                ? 'start'
                : orientMeta.driveDirectionSide === 'right'
                ? 'end'
                : 'middle'
            }
            fontSize={Math.max(11, 12.5 * compactScale).toFixed(1)}
            fontWeight="900"
            fill={driveAzColor}
            stroke={haloColor}
            strokeWidth="2.6"
            paintOrder="stroke"
          >
            {driveArrowBadge}
          </text>
        )}

        {horizTicks.map((tk) => (
          <g key={`c-h-${tk.m}`}>
            <line
              x1={tk.cx}
              y1={bottom}
              x2={tk.cx}
              y2={bottom + 5}
              stroke="#0F172A"
              strokeWidth="1.6"
            />
            <text
              x={tk.cx}
              y={bottom + 16}
              textAnchor="middle"
              fontSize={Math.max(10.5, 12 * compactScale).toFixed(1)}
              fontWeight="900"
              fill="#0F172A"
              stroke={haloColor}
              strokeWidth="2.5"
              paintOrder="stroke"
            >
              {tk.m}
            </text>
          </g>
        ))}
        <text
          x={cx}
          y={bottom + 30}
          textAnchor="middle"
          fontSize={Math.max(10.5, 12 * compactScale).toFixed(1)}
          fontWeight="800"
          fill="#334155"
          stroke={haloColor}
          strokeWidth="2.5"
          paintOrder="stroke"
        >
          {xAxisLabel}
        </text>

        {vertTicks.map((tk) => (
          <g key={`c-v-${tk.m}`}>
            <line
              x1={yTicksOnRight ? right : left - 5}
              y1={tk.cy}
              x2={yTicksOnRight ? right + 5 : left}
              y2={tk.cy}
              stroke={activePanel === 'crown' ? accentSplColor : tickColor}
              strokeWidth="1.6"
            />
            <text
              x={yTicksOnRight ? right + 8 : left - 7}
              y={tk.cy + 3.5}
              textAnchor={yTicksOnRight ? 'start' : 'end'}
              fontSize={Math.max(10.5, 12 * compactScale).toFixed(1)}
              fontWeight="800"
              fill={activePanel === 'crown' ? accentSplColor : '#0F172A'}
              stroke={haloColor}
              strokeWidth="2.5"
              paintOrder="stroke"
            >
              {tk.m}
            </text>
          </g>
        ))}
        <text
          x={yTicksOnRight ? right + 22 : left - 20}
          y={cy}
          textAnchor="middle"
          fontSize={Math.max(11, 12.5 * compactScale).toFixed(1)}
          fontWeight="800"
          fill={activePanel === 'crown' ? accentSplColor : tickColor}
          stroke={haloColor}
          strokeWidth="2.5"
          paintOrder="stroke"
          transform={`rotate(${yTicksOnRight ? 90 : -90}, ${
            yTicksOnRight ? right + 22 : left - 20
          }, ${cy})`}
        >
          {yAxisLabel}
        </text>
      </g>
    );
  }

  // Full Single-Panel Mode Labels & Ticks
  const singleFontScale = Math.max(0.85, Math.min(1.15, Math.min(boxW, boxH) / 480));
  const fTick = (12.0 * singleFontScale).toFixed(1);
  const fEdge = (12.5 * singleFontScale).toFixed(1);
  const fTitle = (13.5 * singleFontScale).toFixed(1);

  const horizTitle =
    isVerticalShaft && shaftAdjInfo
      ? `${shaftAdjInfo.quadrantTitle} · ARC ${panelWidthM.toFixed(2)}m (◀ ${shaftAdjInfo.startAngleLabel} → ${shaftAdjInfo.endAngleLabel} ▶)`
      : orientMeta.xAxisKind === 'pull'
      ? orientMeta.xZeroAtStart
        ? `◀ ${oppStr}° — ${pullWord} = ${pullM.toFixed(2)}m (0→${pullM}m) — ${driveWord} ${driveStr}° ▶`
        : `◀ ${driveWord} ${driveStr}° — ${pullWord} = ${pullM.toFixed(2)}m (${pullM}←0m) — ${oppStr}° ▶`
      : activePanel === 'crown'
      ? orientMeta.xZeroAtStart
        ? `${panelDisplayName} WIDTH = ${crownLengthM.toFixed(2)}m (◀ ${splLeftShort} ${String(leftAz).padStart(3, '0')}° · C/L · ${splRightShort} ${String(rightAz).padStart(3, '0')}° ▶)`
        : `${panelDisplayName} WIDTH = ${crownLengthM.toFixed(2)}m (◀ ${splRightShort} ${String(rightAz).padStart(3, '0')}° · C/L · ${splLeftShort} ${String(leftAz).padStart(3, '0')}° ▶)`
      : activePanel === 'left_wall'
      ? orientMeta.xZeroAtStart
        ? `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (◀ ${invertWord} 0m / ${splLeftShort} ${splHeightM.toFixed(2)}m ▶)`
        : `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (◀ ${splLeftShort} ${splHeightM.toFixed(2)}m / ${invertWord} 0m ▶)`
      : orientMeta.xZeroAtStart
      ? `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (◀ ${splRightShort} 0m / ${invertWord} ${splHeightM.toFixed(2)}m ▶)`
      : `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (◀ ${invertWord} ${splHeightM.toFixed(2)}m / ${splRightShort} 0m ▶)`;

  const leftVertTitle =
    isVerticalShaft && shaftAdjInfo
      ? `◀ LEFT: ${shaftAdjInfo.leftNearestShort} (${shaftAdjInfo.leftBoundaryDeg}) · PULL 0→${pullM.toFixed(1)}m`
      : orientMeta.yAxisKind === 'pull'
      ? `▲ ${driveWord} ${driveStr}° — ${pullWord} = ${pullM.toFixed(2)}m (${pullM.toFixed(2)}m ← 0m) — ${oppStr}° ▼`
      : activePanel === 'crown'
      ? `${panelDisplayName} WIDTH = ${crownLengthM.toFixed(2)}m (▲ ${splRightShort} ${String(rightAz).padStart(3, '0')}° · C/L · ${splLeftShort} ${String(leftAz).padStart(3, '0')}° ▼)`
      : activePanel === 'left_wall'
      ? `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (▲ ${splLeftShort} ${splHeightM.toFixed(2)}m / ▼ ${invertWord} 0m)`
      : `${panelDisplayName} HEIGHT = ${splHeightM.toFixed(2)}m (▲ ${splRightShort} ${splHeightM.toFixed(2)}m / ▼ ${invertWord} 0m)`;

  const rightVertTitle =
    isVerticalShaft && shaftAdjInfo
      ? `RIGHT: ${shaftAdjInfo.rightNearestShort} (${shaftAdjInfo.rightBoundaryDeg}) ▶ · PULL 0→${pullM.toFixed(1)}m`
      : leftVertTitle;

  const topEdgeLabel =
    isVerticalShaft && shaftAdjInfo
      ? `◀ ${shaftAdjInfo.leftNearestShort}`
      : orientMeta.yAxisKind === 'pull'
      ? `▲ ${driveWord} ${driveStr}° (${pullWord} ${pullM.toFixed(2)}m)`
      : activePanel === 'crown'
      ? `▲ ${splRightWord} (${crownLengthM.toFixed(2)}m)`
      : activePanel === 'left_wall'
      ? `▲ ${splLeftWord} (${splHeightM.toFixed(2)}m)`
      : `▲ ${splRightWord} (${splHeightM.toFixed(2)}m)`;

  const topRightEdgeLabel =
    isVerticalShaft && shaftAdjInfo
      ? `${shaftAdjInfo.rightNearestShort} ▶`
      : driveArrowBadge;

  const bottomEdgeLabel =
    isVerticalShaft
      ? `▼ PULL 0m (BOTTOM) → ${pullM.toFixed(1)}m (TOP)`
      : orientMeta.yAxisKind === 'pull'
      ? `▼ ${pullWord} 0.00m (${oppStr}°)`
      : activePanel === 'crown'
      ? `▼ ${splLeftWord} (0.00m)`
      : `▼ ${invertWord} (0.00m)`;

  return (
    <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
      {/* Top & Bottom 1m Spacing Ticks on Outer Line */}
      {horizTicks.map((tk) => (
        <g key={`h-1m-${tk.m}`}>
          <line
            x1={tk.cx}
            y1={top}
            x2={tk.cx}
            y2={top - 8}
            stroke={tickColor}
            strokeWidth="1.8"
          />
          <line
            x1={tk.cx}
            y1={bottom}
            x2={tk.cx}
            y2={bottom + 8}
            stroke={tickColor}
            strokeWidth="1.8"
          />
          <text
            x={tk.cx}
            y={bottom + 20}
            textAnchor="middle"
            fontSize={fTick}
            fontWeight="700"
            fill={textColor}
            stroke={haloColor}
            strokeWidth="2.8"
            paintOrder="stroke"
          >
            {tk.m}m
          </text>
        </g>
      ))}

      {/* Left & Right 1m Spacing Ticks on Outer Line */}
      {vertTicks.map((tk) => (
        <g key={`v-1m-${tk.m}`}>
          <line
            x1={left}
            y1={tk.cy}
            x2={left - 8}
            y2={tk.cy}
            stroke={tickColor}
            strokeWidth="1.8"
          />
          <line
            x1={right}
            y1={tk.cy}
            x2={right + 8}
            y2={tk.cy}
            stroke={tickColor}
            strokeWidth="1.8"
          />
          <text
            x={left - 12}
            y={tk.cy + 3.5}
            textAnchor="end"
            fontSize={fTick}
            fontWeight="700"
            fill={textColor}
            stroke={haloColor}
            strokeWidth="2.8"
            paintOrder="stroke"
          >
            {tk.m}m
          </text>
        </g>
      ))}

      {/* Crown or Shaft Wall Center Line (C/L) Callout */}
      {(activePanel === 'crown' || isVerticalShaft) && (
        !orientMeta.isRotated90 ? (
          <text
            x={cx}
            y={top - 11}
            textAnchor="middle"
            fontSize={fTick}
            fontWeight="900"
            fill={accentCenterColor}
            stroke={haloColor}
            strokeWidth="3"
            paintOrder="stroke"
          >
            {isVerticalShaft
              ? `▲ PULL ${pullM.toFixed(1)}m · C/L ${(panelWidthM / 2).toFixed(2)}m`
              : `▼ C/L (${(crownLengthM / 2).toFixed(2)}m)`}
          </text>
        ) : (
          <text
            x={right + 12}
            y={cy + 3.5}
            textAnchor="start"
            fontSize={fTick}
            fontWeight="900"
            fill={accentCenterColor}
            stroke={haloColor}
            strokeWidth="3"
            paintOrder="stroke"
          >
            ◀ C/L ({(panelWidthM / 2).toFixed(2)}m)
          </text>
        )
      )}

      {/* Top-Left & Top-Right Nearest Wall / Boundary Callouts */}
      <text
        x={left + 4}
        y={top - 11}
        textAnchor="start"
        fontSize={fEdge}
        fontWeight="800"
        fill={accentSplColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {topEdgeLabel}
      </text>
      <text
        x={right - 4}
        y={top - 11}
        textAnchor="end"
        fontSize={fEdge}
        fontWeight="800"
        fill={driveAzColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {topRightEdgeLabel}
      </text>
      <text
        x={left + 4}
        y={bottom + 33}
        textAnchor="start"
        fontSize={fEdge}
        fontWeight="800"
        fill={accentSplColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {bottomEdgeLabel}
      </text>

      {isVerticalShaft && shaftAdjInfo && (
        <text
          x={right - 4}
          y={bottom + 33}
          textAnchor="end"
          fontSize={fEdge}
          fontWeight="800"
          fill="#047857"
          stroke={haloColor}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {`◀ ${shaftAdjInfo.startAngleLabel} → ${shaftAdjInfo.endAngleLabel} ▶`}
        </text>
      )}

      {/* Top Outer Length & Center Callout */}
      <text
        x={cx}
        y={top - 25}
        textAnchor="middle"
        fontSize={fTitle}
        fontWeight="800"
        fill={accentCenterColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {horizTitle}
      </text>

      {/* Left & Right Vertical Callouts (showing Nearest Left Wall & Nearest Right Wall in Vertical Shaft mode) */}
      <text
        x={left - 34}
        y={cy}
        textAnchor="middle"
        fontSize={fEdge}
        fontWeight="800"
        fill={isVerticalShaft ? '#B45309' : tickColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
        transform={`rotate(-90, ${left - 34}, ${cy})`}
      >
        {leftVertTitle}
      </text>
      <text
        x={right + 25}
        y={cy}
        textAnchor="middle"
        fontSize={fEdge}
        fontWeight="800"
        fill={isVerticalShaft ? '#047857' : tickColor}
        stroke={haloColor}
        strokeWidth="3"
        paintOrder="stroke"
        transform={`rotate(90, ${right + 25}, ${cy})`}
      >
        {rightVertTitle}
      </text>

      {/* Bottom Summary (only in horizontal tunnel mode to avoid redundancy in shaft mode) */}
      {!isVerticalShaft && (
        <text
          x={cx}
          y={bottom + 46}
          textAnchor="middle"
          fontSize={fEdge}
          fontWeight="800"
          fill={tickColor}
          stroke={haloColor}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {horizTitle}
        </text>
      )}
    </g>
  );
};

/**
 * Reusable SVG overlay that renders the dotted Bench Line and diagonal Hatching on a Tunnel Face cross-section:
 * - If Top Heading & Benching or Top Heading is selected: draws dotted Bench Line at Hb from invert and hatches the Bench (bottom portion).
 * - If Benching is selected: draws dotted Bench Line at Hb from invert, hatches the Top Heading portion, and shows Benching Only active below.
 */
export const FieldTunnelBenchHatchAndLineSvg: React.FC<{
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  clipPathD?: string;
  colorMode?: 'color' | 'bw';
  darkBackground?: boolean;
  idSuffix?: string;
}> = ({
  location,
  round,
  boxX,
  boxY,
  boxW,
  boxH,
  clipPathD,
  colorMode = 'color',
  darkBackground = false,
  idSuffix = 'default',
}) => {
  if (
    (round?.mappingDomain && round.mappingDomain !== 'TUNNEL') ||
    (location?.mappingDomain && location.mappingDomain !== 'TUNNEL')
  ) {
    return null;
  }
  if (isVerticalShaftLocation(location)) {
    const cx = boxX + boxW / 2;
    const cy = boxY + boxH / 2;
    const rx = boxW / 2;
    const ry = boxH / 2;
    const safeId = idSuffix.replace(/[^a-zA-Z0-9_-]/g, '_');
    const clipId = `shaft-face-clip-${safeId}`;
    const patId = `shaft-face-hatch-${safeId}`;
    const circlePathD =
      clipPathD ||
      `M ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(
        1
      )} 0 1 1 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(
        1
      )} ${ry.toFixed(1)} 0 1 1 ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} Z`;

    const approach = normalizeVerticalShaftExcavationApproach(
      round?.excavationApproach
    );
    const isHalfFace = approach === 'Half Face';
    const halfSide = normalizeVerticalShaftHalfSide(round?.shaftHalfSide);
    const medianStatus = normalizeVerticalShaftCenterMedianStatus(
      round?.shaftCenterMedianStatus
    );
    const isMedianClosed = medianStatus === 'closed';

    const fontScale = Math.max(0.75, Math.min(1.15, Math.min(boxW, boxH) / 360));
    const strokeColor =
      colorMode === 'bw'
        ? '#0f172a'
        : isMedianClosed
        ? darkBackground
          ? '#fbbf24'
          : '#b45309'
        : darkBackground
        ? '#22d3ee'
        : '#0284c7';

    const hatchTintFill =
      colorMode === 'bw'
        ? 'rgba(15, 23, 42, 0.09)'
        : isMedianClosed
        ? darkBackground
          ? 'rgba(217, 119, 6, 0.18)'
          : 'rgba(217, 119, 6, 0.13)'
        : darkBackground
        ? 'rgba(8, 145, 178, 0.16)'
        : 'rgba(2, 132, 199, 0.11)';

    // If left_half is active (West 180°–360°), the Right half (x from cx to boxX+boxW) is unexcavated/hatched.
    // If right_half is active (East 0°–180°), the Left half (x from boxX to cx) is unexcavated/hatched.
    const hatchX = halfSide === 'left_half' ? cx : boxX - 6;
    const hatchW = rx + 6;
    const hatchedCenterX = halfSide === 'left_half' ? cx + rx * 0.52 : cx - rx * 0.52;
    const activeCenterX = halfSide === 'left_half' ? cx - rx * 0.52 : cx + rx * 0.52;

    return (
      <g
        className="pointer-events-none select-none"
        fontFamily="IBM Plex Mono, monospace"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={circlePathD} />
          </clipPath>
          <pattern
            id={patId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="12" height="12" fill={hatchTintFill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="12"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeOpacity={colorMode === 'bw' ? '0.55' : '0.65'}
            />
          </pattern>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Orthogonal Quadrant Divider Lines (0° N - 180° S and 270° W - 90° E) */}
          <line
            x1={boxX}
            y1={cy}
            x2={boxX + boxW}
            y2={cy}
            stroke="rgba(3, 105, 161, 0.45)"
            strokeWidth={1.6 * fontScale}
            strokeDasharray="8,4,2,4"
          />
          {!isHalfFace && (
            <line
              x1={cx}
              y1={boxY}
              x2={cx}
              y2={boxY + boxH}
              stroke="rgba(3, 105, 161, 0.45)"
              strokeWidth={1.6 * fontScale}
              strokeDasharray="8,4,2,4"
            />
          )}

          {isHalfFace && (
            <>
              {/* Hatched Inactive Half of Circular Vertical Shaft */}
              <rect
                x={hatchX}
                y={boxY - 6}
                width={hatchW}
                height={boxH + 12}
                fill={`url(#${patId})`}
              />

              {/* Center Median Line along 0° N – 180° S Diameter */}
              <line
                x1={cx}
                y1={boxY - 6}
                x2={cx}
                y2={boxY + boxH + 6}
                stroke={strokeColor}
                strokeWidth={(isMedianClosed ? 3.4 : 2.6) * fontScale}
                strokeDasharray={isMedianClosed ? undefined : '7,5'}
              />
            </>
          )}
        </g>

        {isHalfFace && (
          <>
            {/* Center Median Status Badge */}
            <g transform={`translate(${cx}, ${cy - ry * 0.56})`}>
              <rect
                x={-114 * fontScale}
                y={-9.5 * fontScale}
                width={228 * fontScale}
                height={19 * fontScale}
                rx={4 * fontScale}
                fill={darkBackground ? '#0f172a' : '#ffffff'}
                fillOpacity="0.94"
                stroke={strokeColor}
                strokeWidth={1.5 * fontScale}
                strokeDasharray={isMedianClosed ? undefined : '4,2'}
              />
              <text
                x="0"
                y={3.5 * fontScale}
                textAnchor="middle"
                fontSize={8.8 * fontScale}
                fontWeight="900"
                fill={strokeColor}
              >
                {isMedianClosed
                  ? '┃ CENTER MEDIAN: CLOSED (ROCK WALL) ┃'
                  : '┆ CENTER MEDIAN: OPEN (EXCAVATED) ┆'}
              </text>
            </g>

            {/* Active Half Callout Badge */}
            <g transform={`translate(${activeCenterX}, ${cy + ry * 0.25})`}>
              <rect
                x={-78 * fontScale}
                y={-15 * fontScale}
                width={156 * fontScale}
                height={30 * fontScale}
                rx={4 * fontScale}
                fill={
                  darkBackground
                    ? 'rgba(15, 23, 42, 0.88)'
                    : 'rgba(255, 255, 255, 0.92)'
                }
                stroke={colorMode === 'bw' ? '#334155' : '#059669'}
                strokeWidth={1.2 * fontScale}
              />
              <text
                x="0"
                y={-2 * fontScale}
                textAnchor="middle"
                fontSize={8.2 * fontScale}
                fontWeight="900"
                fill={
                  colorMode === 'bw'
                    ? '#0f172a'
                    : darkBackground
                    ? '#34d399'
                    : '#047857'
                }
              >
                {halfSide === 'left_half'
                  ? '✓ LEFT HALF ACTIVE'
                  : '✓ RIGHT HALF ACTIVE'}
              </text>
              <text
                x="0"
                y={9.5 * fontScale}
                textAnchor="middle"
                fontSize={7.5 * fontScale}
                fontWeight="800"
                fill={
                  colorMode === 'bw'
                    ? '#334155'
                    : darkBackground
                    ? '#a7f3d0'
                    : '#065f46'
                }
              >
                {halfSide === 'left_half'
                  ? 'Q3 SW (180–270°) & Q4 WN (270–360°)'
                  : 'Q1 NE (0–90°) & Q2 ES (90–180°)'}
              </text>
            </g>

            {/* Hatched Inactive Half Callout Badge */}
            <g transform={`translate(${hatchedCenterX}, ${cy + ry * 0.25})`}>
              <rect
                x={-78 * fontScale}
                y={-15 * fontScale}
                width={156 * fontScale}
                height={30 * fontScale}
                rx={4 * fontScale}
                fill={darkBackground ? '#0f172a' : '#ffffff'}
                fillOpacity="0.90"
                stroke={strokeColor}
                strokeWidth={1.2 * fontScale}
              />
              <text
                x="0"
                y={-2 * fontScale}
                textAnchor="middle"
                fontSize={8.2 * fontScale}
                fontWeight="900"
                fill={strokeColor}
              >
                {halfSide === 'left_half'
                  ? '▨ RIGHT HALF HATCHED'
                  : '▨ LEFT HALF HATCHED'}
              </text>
              <text
                x="0"
                y={9.5 * fontScale}
                textAnchor="middle"
                fontSize={7.5 * fontScale}
                fontWeight="800"
                fill={strokeColor}
              >
                {isMedianClosed
                  ? 'UNEXCAVATED ROCK MASS'
                  : 'PREVIOUSLY EXCAVATED HALF'}
              </text>
            </g>
          </>
        )}
      </g>
    );
  }

  const cfg = getExcavationBenchConfig(round, location);
  if (!cfg.hasBenchDivision) return null;

  const faceDetails = computeFaceTunnelOutlineDetails(location, boxX, boxY, boxW, boxH);
  const effectiveClipD = clipPathD || faceDetails.closedFillPathD;

  const benchY = boxY + boxH * (1 - cfg.benchRatioFromInvert);
  const cx = boxX + boxW / 2;
  const safeId = idSuffix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const clipId = `bench-face-clip-${safeId}`;
  const patId = `bench-face-hatch-${safeId}`;

  const isBenchingOnly = cfg.hatchZone === 'heading_top';
  const strokeColor =
    colorMode === 'bw'
      ? '#0f172a'
      : darkBackground
      ? isBenchingOnly
        ? '#22d3ee'
        : '#fbbf24'
      : isBenchingOnly
      ? '#0284c7'
      : '#b45309';

  const hatchTintFill =
    colorMode === 'bw'
      ? 'rgba(15, 23, 42, 0.08)'
      : darkBackground
      ? isBenchingOnly
        ? 'rgba(8, 145, 178, 0.16)'
        : 'rgba(217, 119, 6, 0.16)'
      : isBenchingOnly
      ? 'rgba(2, 132, 199, 0.11)'
      : 'rgba(217, 119, 6, 0.12)';

  const hatchY = cfg.hatchZone === 'bench_bottom' ? benchY : boxY - 4;
  const hatchH =
    cfg.hatchZone === 'bench_bottom'
      ? Math.max(0, boxY + boxH - benchY + 4)
      : Math.max(0, benchY - boxY + 4);

  const hatchedCenterY =
    cfg.hatchZone === 'bench_bottom'
      ? (benchY + (boxY + boxH)) / 2
      : (boxY + benchY) / 2;
  const activeCenterY =
    cfg.hatchZone === 'bench_bottom'
      ? (boxY + benchY) / 2
      : (benchY + (boxY + boxH)) / 2;

  const fontScale = Math.max(0.75, Math.min(1.15, Math.min(boxW, boxH) / 360));

  return (
    <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
      <defs>
        <clipPath id={clipId}>
          <path d={effectiveClipD} />
        </clipPath>
        <pattern
          id={patId}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="12" height="12" fill={hatchTintFill} />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeOpacity={colorMode === 'bw' ? '0.55' : '0.62'}
          />
        </pattern>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Hatched Zone (Bench Bottom for Top Heading & Benching / Top Heading; Top Portion for Benching) */}
        <rect
          x={boxX - 6}
          y={hatchY}
          width={boxW + 12}
          height={hatchH}
          fill={`url(#${patId})`}
        />

        {/* Dotted Bench Line across the Tunnel Face */}
        <line
          x1={boxX - 6}
          y1={benchY}
          x2={boxX + boxW + 6}
          y2={benchY}
          stroke={strokeColor}
          strokeWidth={2.8 * fontScale}
          strokeDasharray="6,5"
        />
      </g>

      {/* Bench Line Callout Tag */}
      <g transform={`translate(${cx}, ${benchY})`}>
        <rect
          x={-98 * fontScale}
          y={-9 * fontScale}
          width={196 * fontScale}
          height={18 * fontScale}
          rx={4 * fontScale}
          fill={darkBackground ? '#0f172a' : '#ffffff'}
          fillOpacity="0.93"
          stroke={strokeColor}
          strokeWidth={1.4 * fontScale}
          strokeDasharray="3,2"
        />
        <text
          x="0"
          y={3.5 * fontScale}
          textAnchor="middle"
          fontSize={9.2 * fontScale}
          fontWeight="900"
          fill={strokeColor}
        >
          ⋯ {cfg.benchLineLabel} ⋯
        </text>
      </g>

      {/* Hatched Portion Callout Badge */}
      {hatchH > 26 && (
        <g transform={`translate(${cx}, ${hatchedCenterY})`}>
          <rect
            x={-110 * fontScale}
            y={-8.5 * fontScale}
            width={220 * fontScale}
            height={17 * fontScale}
            rx={3.5 * fontScale}
            fill={darkBackground ? '#0f172a' : '#ffffff'}
            fillOpacity="0.88"
            stroke={strokeColor}
            strokeWidth={1.1 * fontScale}
          />
          <text
            x="0"
            y={3.2 * fontScale}
            textAnchor="middle"
            fontSize={8.5 * fontScale}
            fontWeight="800"
            fill={strokeColor}
          >
            ▨ {cfg.hatchedPortionLabel}
          </text>
        </g>
      )}

      {/* Active Portion Callout Badge */}
      {boxH - hatchH > 28 && (
        <g transform={`translate(${cx}, ${activeCenterY})`}>
          <rect
            x={-95 * fontScale}
            y={-8 * fontScale}
            width={190 * fontScale}
            height={16 * fontScale}
            rx={3.5 * fontScale}
            fill={darkBackground ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 255, 255, 0.85)'}
            stroke={colorMode === 'bw' ? '#334155' : '#059669'}
            strokeWidth={1.1 * fontScale}
          />
          <text
            x="0"
            y={3 * fontScale}
            textAnchor="middle"
            fontSize={8.4 * fontScale}
            fontWeight="800"
            fill={colorMode === 'bw' ? '#0f172a' : darkBackground ? '#34d399' : '#047857'}
          >
            ✓ {cfg.activePortionLabel}
          </text>
        </g>
      )}
    </g>
  );
};

/**
 * Renders the dotted Bench Line and hatching on Left Wall, Right Wall, or Crown panels
 * in both Stage 4 (single panel / 2D canvas) and Stage 5 (unfolded T-canvas).
 */
export const FieldTunnelWallOrCrownBenchOverlaySvg: React.FC<{
  activePanel: FieldPanelId;
  location: FieldTunnelLocationItem;
  round: FieldExcavationRound;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  isRotated90?: boolean;
  colorMode?: 'color' | 'bw';
  idSuffix?: string;
}> = ({
  activePanel,
  location,
  round,
  boxX,
  boxY,
  boxW,
  boxH,
  isRotated90 = false,
  colorMode = 'color',
  idSuffix = 'wall',
}) => {
  const cfg = getExcavationBenchConfig(round, location);
  if (!cfg.hasBenchDivision) return null;

  const isBenchingOnly = cfg.hatchZone === 'heading_top';
  const strokeColor =
    colorMode === 'bw' ? '#0f172a' : isBenchingOnly ? '#0284c7' : '#b45309';
  const hatchTintFill =
    colorMode === 'bw'
      ? 'rgba(15, 23, 42, 0.08)'
      : isBenchingOnly
      ? 'rgba(2, 132, 199, 0.11)'
      : 'rgba(217, 119, 6, 0.12)';
  const safeId = idSuffix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const patId = `bench-wall-hatch-${safeId}`;

  // For Crown: if Benching Only is selected, the entire Crown is part of the Top Heading and is hatched!
  if (activePanel === 'crown') {
    if (!isBenchingOnly) return null;
    return (
      <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
        <defs>
          <pattern
            id={patId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="12" height="12" fill={hatchTintFill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="12"
              stroke={strokeColor}
              strokeWidth="2.0"
              strokeOpacity="0.6"
            />
          </pattern>
        </defs>
        <rect x={boxX} y={boxY} width={boxW} height={boxH} fill={`url(#${patId})`} />
        <text
          x={boxX + boxW / 2}
          y={boxY + boxH / 2}
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill={strokeColor}
          stroke="#ffffff"
          strokeWidth="3"
          paintOrder="stroke"
        >
          ▨ CROWN IN TOP HEADING (HATCHED — BENCHING ONLY)
        </text>
      </g>
    );
  }

  // Left Wall or Right Wall: wallHeightM is the total height of the wall panel
  const wallH = Math.max(
    0.5,
    Number(
      activePanel === 'left_wall'
        ? location.leftWallLengthM ?? location.wallHeightM ?? location.heightM * 0.5
        : location.rightWallLengthM ?? location.wallHeightM ?? location.heightM * 0.5
    )
  );
  const clampedBenchM = Math.min(wallH, Math.max(0, cfg.benchHeightM));
  const wallBenchRatio = clampedBenchM / wallH;

  // In standard (non-rotated) wall view: top = SPL (wallH), bottom = Invert (0m)
  // In rotated90 (unfolded T-canvas):
  //   Left Wall: left = Invert (0m), right = SPL (wallH)
  //   Right Wall: left = SPL (wallH), right = Invert (0m)
  if (!isRotated90) {
    const benchY = boxY + boxH * (1 - wallBenchRatio);
    const hatchY = cfg.hatchZone === 'bench_bottom' ? benchY : boxY;
    const hatchH =
      cfg.hatchZone === 'bench_bottom'
        ? Math.max(0, boxY + boxH - benchY)
        : Math.max(0, benchY - boxY);
    return (
      <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
        <defs>
          <pattern
            id={patId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="12" height="12" fill={hatchTintFill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="12"
              stroke={strokeColor}
              strokeWidth="2.0"
              strokeOpacity="0.6"
            />
          </pattern>
        </defs>
        {hatchH > 1 && (
          <rect x={boxX} y={hatchY} width={boxW} height={hatchH} fill={`url(#${patId})`} />
        )}
        {clampedBenchM > 0.05 && clampedBenchM < wallH - 0.05 && (
          <line
            x1={boxX}
            y1={benchY}
            x2={boxX + boxW}
            y2={benchY}
            stroke={strokeColor}
            strokeWidth="2.4"
            strokeDasharray="6,5"
          />
        )}
      </g>
    );
  }

  // Rotated 90 deg (Stage 5 T-canvas walls):
  const benchX =
    activePanel === 'left_wall'
      ? boxX + boxW * wallBenchRatio
      : boxX + boxW * (1 - wallBenchRatio);
  const hatchX =
    cfg.hatchZone === 'bench_bottom'
      ? activePanel === 'left_wall'
        ? boxX
        : benchX
      : activePanel === 'left_wall'
      ? benchX
      : boxX;
  const hatchW =
    cfg.hatchZone === 'bench_bottom'
      ? activePanel === 'left_wall'
        ? Math.max(0, benchX - boxX)
        : Math.max(0, boxX + boxW - benchX)
      : activePanel === 'left_wall'
      ? Math.max(0, boxX + boxW - benchX)
      : Math.max(0, benchX - boxX);

  return (
    <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
      <defs>
        <pattern
          id={patId}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="12" height="12" fill={hatchTintFill} />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke={strokeColor}
            strokeWidth="2.0"
            strokeOpacity="0.6"
          />
        </pattern>
      </defs>
      {hatchW > 1 && (
        <rect x={hatchX} y={boxY} width={hatchW} height={boxH} fill={`url(#${patId})`} />
      )}
      {clampedBenchM > 0.05 && clampedBenchM < wallH - 0.05 && (
        <line
          x1={benchX}
          y1={boxY}
          x2={benchX}
          y2={boxY + boxH}
          stroke={strokeColor}
          strokeWidth="2.4"
          strokeDasharray="6,5"
        />
      )}
    </g>
  );
};
