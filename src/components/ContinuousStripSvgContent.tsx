import React from 'react';
import {
  buildDipSurfaceOutlineAndCentroid,
  buildSmoothSvgPath,
  computeCrownLengthMeters,
  computeDisplayPanelGeometry,
  computeFaceTunnelOutlineDetails,
  computePanelCanvasGeometry,
  computeTraceInlineLabelPlacements,
  computeTraceScreenDipTickVector,
  FIELD_JOINT_GROUP_COLORS,
  FieldExcavationRound,
  FieldJointTrace,
  FieldPanelId,
  FieldPoint2D,
  FieldRememberedRockItem,
  FieldTunnelLocationItem,
  getExcavationBenchConfig,
  getPanelActiveExcavationBounds,
  loadFieldMappingStore,
  pruneFullyErasedLithologyStrokes,
  resolveRockDisplayInfo,
} from '../engine/fieldMappingEngine';
import {
  calculatePlaneSurfaceIntersections,
  computeRoofArchArcLengthTable,
  constructJointPlane,
  deriveAnchorPointFromPoints,
  TunnelSpatialGeometry,
} from '../engine/joint3DInspectorEngine';
import {
  getActiveVerticalShaftPanels,
  isVerticalShaftLocation,
} from '../engine/verticalShaftEngine';
import {
  ContinuousTunnelStripDataset,
  resolveStripTraceColor,
} from '../engine/continuous3DStripEngine';
import {
  FieldDipSurfaceSvgElement,
  FieldMonochromeGeologicalPatterns,
  FieldStructuralFeatureSvgElement,
  FieldVeinFoliationBandSvgElement,
  FieldWaterSymbolSvgElement,
} from './FieldMappingCompassAndPatterns';

export interface MatchedPullSlot {
  id: string;
  pullLabel: string;
  fromRd: number;
  toRd: number;
  round: FieldExcavationRound;
}

export interface ContinuousStripSourceData {
  locationItem: FieldTunnelLocationItem;
  matchedPulls: MatchedPullSlot[];
  rememberedRocks: FieldRememberedRockItem[];
  sampleRound: FieldExcavationRound;
  faceGeom: ReturnType<typeof computePanelCanvasGeometry>;
  isVerticalShaft: boolean;
  hasShaftSn: boolean;
  leftWallLenM: number;
  crownLenM: number;
  rightWallLenM: number;
  shaftSnLenM: number;
  totalPerimM: number;
}

const FALLBACK_CAD_ROCKS = [
  { id: 'Qtz', label: 'Qtz - Quartzite', color: '#eab308', pattern: 'dots' },
  { id: 'Ph', label: 'Ph - Phyllite', color: '#10b981', pattern: 'lines' },
  { id: 'Sch', label: 'Sch - Schist', color: '#059669', pattern: 'lines' },
  { id: 'Gr', label: 'Gr - Granite', color: '#ef4444', pattern: 'cross' },
  { id: 'Gn', label: 'Gn - Gneiss', color: '#8b5cf6', pattern: 'wavy' },
  { id: 'Ls', label: 'Ls - Limestone / Dolomite', color: '#3b82f6', pattern: 'brick' },
  { id: 'Bas', label: 'Bas - Basalt / Dolerite', color: '#475569', pattern: 'cross' },
  { id: 'Sl', label: 'Sl - Shale / Siltstone', color: '#94a3b8', pattern: 'dashes' },
  { id: 'Ss', label: 'Ss - Sandstone', color: '#f59e0b', pattern: 'dots' },
  { id: 'QP', label: 'QP - Quartzitic Phyllite', color: '#84cc16', pattern: 'hatch' },
  { id: 'FaultGouge', label: 'Fault Gouge / Shear Zone', color: '#dc2626', pattern: 'zigzag' },
];

function getFallbackRockDef(rockType?: string, codeSym?: string) {
  const exact =
    FALLBACK_CAD_ROCKS.find((r) => r.id === rockType) ||
    FALLBACK_CAD_ROCKS.find((r) => r.id === codeSym);
  if (exact) return exact;
  const rl = (rockType || codeSym || '').toLowerCase();
  if (rl.includes('granite') || rl === 'gr') return FALLBACK_CAD_ROCKS[3];
  if (rl.includes('gneiss') || rl === 'gn') return FALLBACK_CAD_ROCKS[4];
  if (rl.includes('phyllite') && rl.includes('quartz')) return FALLBACK_CAD_ROCKS[9];
  if (rl.includes('schist') || rl === 'sch') return FALLBACK_CAD_ROCKS[2];
  if (rl.includes('phyllite') || rl === 'ph') return FALLBACK_CAD_ROCKS[1];
  if (rl.includes('limestone') || rl.includes('dolomite') || rl === 'ls') return FALLBACK_CAD_ROCKS[5];
  if (rl.includes('basalt') || rl.includes('dolerite') || rl === 'bas') return FALLBACK_CAD_ROCKS[6];
  if (rl.includes('shale') || rl.includes('siltstone') || rl === 'sl') return FALLBACK_CAD_ROCKS[7];
  if (rl.includes('sandstone') || rl === 'ss') return FALLBACK_CAD_ROCKS[8];
  if (rl.includes('fault') || rl.includes('gouge')) return FALLBACK_CAD_ROCKS[10];
  return FALLBACK_CAD_ROCKS[0];
}

function parseChainageVal(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const cleaned = String(raw).replace(/,/g, '').trim();
  const plusMatch = cleaned.match(/(\d+)\+(\d+(?:\.\d+)?)/);
  if (plusMatch) {
    return Number(plusMatch[1]) * 1000 + Number(plusMatch[2]);
  }
  const numMatch = cleaned.match(/-?\d+(?:\.\d+)?/);
  return numMatch ? Number(numMatch[0]) : fallback;
}

function resolvePullInterval(
  round: FieldExcavationRound,
  fallbackStart: number
): { fromRd: number; toRd: number } {
  const pullLen = Math.max(0.2, round.pullLengthMeters || 2.5);
  const f = parseChainageVal(round.chainageFrom, fallbackStart);
  const t = parseChainageVal(round.chainageTo, f + pullLen);
  const minR = Math.min(f, t);
  const maxR = Math.max(f, t) > minR ? Math.max(f, t) : minR + pullLen;
  return {
    fromRd: Number(minR.toFixed(2)),
    toRd: Number(maxR.toFixed(2)),
  };
}

export function resolveContinuousStripSourceData(
  dataset: ContinuousTunnelStripDataset
): ContinuousStripSourceData {
  const isShaft = dataset.excavationMode === 'SHAFT';
  const store = loadFieldMappingStore('TUNNEL', isShaft ? 'vertical_shaft' : 'tunnel');
  const otherStore = loadFieldMappingStore('TUNNEL', isShaft ? 'tunnel' : 'vertical_shaft');
  const allProjects = [...(store.projects || []), ...(otherStore.projects || [])];
  const allRoundsMap = new Map<string, FieldExcavationRound>();
  for (const r of [...(store.rounds || []), ...(otherStore.rounds || [])]) {
    if (!allRoundsMap.has(r.id)) allRoundsMap.set(r.id, r);
  }
  const allRounds = Array.from(allRoundsMap.values());
  const rememberedRocks: FieldRememberedRockItem[] = [
    ...(store.rememberedRocks || []),
    ...(otherStore.rememberedRocks || []),
  ];

  const projNameLower = (dataset.projectName || '').trim().toLowerCase();
  const locNameLower = (dataset.tunnelLocationName || '').trim().toLowerCase();

  const matchedProject =
    allProjects.find(
      (p) => projNameLower && p.projectName.trim().toLowerCase() === projNameLower
    ) || allProjects[0];

  const matchedLoc =
    matchedProject?.locations.find(
      (l) => locNameLower && l.name.trim().toLowerCase() === locNameLower
    ) ||
    allProjects
      .flatMap((p) => p.locations || [])
      .find((l) => locNameLower && l.name.trim().toLowerCase() === locNameLower);

  const locationItem: FieldTunnelLocationItem = matchedLoc || {
    id: 'synthetic-loc',
    name: dataset.tunnelLocationName || 'Heading',
    shape: (dataset.tunnelShape as any) || (isShaft ? 'circular' : 'd_shaped'),
    widthM: dataset.tunnelDiameterWidthM || dataset.shaftDiameterM || 8.0,
    heightM: dataset.tunnelArchHeightM || 6.5,
    wallHeightM: dataset.leftWallHeightM || 3.5,
    crownRadiusM: (dataset.tunnelDiameterWidthM || 8.0) / 2,
    defaultDriveAzimuth: dataset.pulls?.[0]?.driveAzimuthDeg ?? 45,
    defaultExcavationMode: isShaft ? 'Vertical Shaft' : 'Drill & Blast',
    defaultExcavationApproach:
      dataset.shaftSubMode && dataset.shaftSubMode !== 'FULL_CIRCLE'
        ? 'half_face'
        : 'full_face',
    undergroundSubMode: isShaft ? 'vertical_shaft' : 'tunnel',
  };

  const locRounds = matchedLoc
    ? allRounds.filter(
        (r) =>
          r.locationId === matchedLoc.id ||
          (matchedProject &&
            r.projectId === matchedProject.id &&
            (matchedProject.locations || []).length === 1)
      )
    : [];

  const slots: MatchedPullSlot[] = [];
  const usedRoundIds = new Set<string>();

  const datasetPulls = (dataset.pulls || []).filter((p) => p.status !== 'MISSING_GAP');
  for (let i = 0; i < datasetPulls.length; i++) {
    const dp = datasetPulls[i];
    const byId = locRounds.find(
      (r) =>
        (dp.linkedFieldRoundId && r.id === dp.linkedFieldRoundId) ||
        dp.id.endsWith(r.id)
    );
    if (byId) {
      usedRoundIds.add(byId.id);
      slots.push({
        id: byId.id,
        pullLabel: `Pull #${byId.roundNumber || i + 1}`,
        fromRd: dp.fromRd,
        toRd: dp.toRd,
        round: byId,
      });
    }
  }

  let cursor = dataset.viewFromRd ?? 0;
  for (let i = 0; i < locRounds.length; i++) {
    const r = locRounds[i];
    if (usedRoundIds.has(r.id)) continue;
    const interval = resolvePullInterval(r, cursor);
    cursor = interval.toRd;
    slots.push({
      id: r.id,
      pullLabel: `Pull #${r.roundNumber || slots.length + 1}`,
      fromRd: interval.fromRd,
      toRd: interval.toRd,
      round: r,
    });
  }

  slots.sort((a, b) => a.fromRd - b.fromRd);

  const sampleRound: FieldExcavationRound =
    slots[0]?.round ||
    ({
      id: 'ref-round',
      locationId: locationItem.id,
      projectId: 'ref-proj',
      roundNumber: 1,
      pullLengthMeters: 3.0,
      undergroundSubMode: isShaft ? 'vertical_shaft' : 'tunnel',
      lithologyStrokes: [],
      jointTraces: [],
      dipPlaneSurfaces: [],
      structuralFeatures: [],
      waterMarks: [],
      discontinuitySets: {} as any,
      tunnelDriveDirection: dataset.pulls?.[0]?.driveAzimuthDeg ?? 45,
    } as FieldExcavationRound);

  const faceGeom = computePanelCanvasGeometry('face', locationItem, sampleRound);
  const isVerticalShaft = isShaft || isVerticalShaftLocation(locationItem);
  const activeShaftPanels = isVerticalShaft ? getActiveVerticalShaftPanels(sampleRound) : [];
  const hasShaftSn = isVerticalShaft && activeShaftPanels.includes('shaft_sn');

  const leftWallLenM = faceGeom.hasLeftWall
    ? Math.max(0.5, faceGeom.leftWallLengthM || faceGeom.splHeightM || 3.5)
    : 0;
  const crownLenM = faceGeom.hasCrown
    ? Math.max(0.5, faceGeom.crownLengthM || locationItem.widthM || 7.5)
    : 0;
  const rightWallLenM = faceGeom.hasRightWall
    ? Math.max(0.5, faceGeom.rightWallLengthM || faceGeom.splHeightM || 3.5)
    : 0;
  const shaftSnLenM = hasShaftSn
    ? Math.max(0.5, faceGeom.splHeightM || 3.5)
    : 0;
  const totalPerimM = Math.max(
    1,
    leftWallLenM + crownLenM + rightWallLenM + shaftSnLenM
  );

  return {
    locationItem,
    matchedPulls: slots,
    rememberedRocks,
    sampleRound,
    faceGeom,
    isVerticalShaft,
    hasShaftSn,
    leftWallLenM,
    crownLenM,
    rightWallLenM,
    shaftSnLenM,
    totalPerimM,
  };
}

export interface ContinuousStripSvgPatternsProps {
  patIdPrefix: string;
  sourceData: ContinuousStripSourceData;
  colorMode: 'color' | 'bw';
}

export const ContinuousStripSvgPatterns: React.FC<ContinuousStripSvgPatternsProps> = ({
  patIdPrefix,
  sourceData,
  colorMode,
}) => {
  const { matchedPulls, rememberedRocks } = sourceData;
  return (
    <>
      {matchedPulls.map((slot, slotIdx) => {
        const r = slot.round;
        const patPrefix = `${patIdPrefix}-pat-${slotIdx}`;
        const visibleLithStrokes = pruneFullyErasedLithologyStrokes(
          r.lithologyStrokes || []
        );
        const extraLithDensities = visibleLithStrokes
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
                r.lithologyDensityByRock?.[s.rockType] ??
                r.lithologyDensityByRock?.[patId] ??
                r.lithologySymbolDensity ??
                85
            );
            const angleDeg = Math.round(
              s.patternAngleDeg ??
                r.lithologyAngleByRock?.[s.rockType] ??
                r.lithologyAngleByRock?.[patId] ??
                r.lithologyPatternAngle ??
                0
            );
            const customColor =
              s.customColor ||
              r.rockCustomColors?.[s.rockType] ||
              r.lithologyColorByRock?.[s.rockType] ||
              r.lithologyColorByRock?.[patId];
            return { patId, density, customColor, angleDeg };
          });

        const altStrokes = (r.lithologyStrokes || []).filter(
          (s) =>
            (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
            (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
        );

        return (
          <React.Fragment key={`pats-${patIdPrefix}-${slot.id}-${slotIdx}`}>
            <FieldMonochromeGeologicalPatterns
              prefix={patPrefix}
              colorMode={colorMode}
              symbolDensity={r.lithologySymbolDensity ?? 85}
              symbolDensityByPattern={r.lithologyDensityByRock}
              symbolAngleByPattern={r.lithologyAngleByRock}
              lithologyPatternAngle={r.lithologyPatternAngle ?? 0}
              customColorsByRock={{
                ...(r.lithologyColorByRock || {}),
                ...(r.rockCustomColors || {}),
              }}
              extraLithologyDensities={extraLithDensities}
              alternatingStrokes={altStrokes}
              alternateStrokes={altStrokes}
              rememberedRocks={rememberedRocks}
              bandSymbolDensity={r.veinBandSymbolDensity ?? 85}
            />
            <defs>
              <pattern
                id={`${patPrefix}-bench-hatch`}
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="10"
                  stroke="#94a3b8"
                  strokeWidth="1.2"
                />
              </pattern>
            </defs>
          </React.Fragment>
        );
      })}

      {/* Fallback CAD geological patterns for imported / unlinked datasets */}
      <defs>
        <pattern id={`${patIdPrefix}-fb-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.2" fill="rgba(0,0,0,0.22)" />
          <circle cx="10" cy="10" r="1.2" fill="rgba(0,0,0,0.22)" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-cross`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 7 10 L 13 10 M 10 7 L 10 13" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-brick`} width="22" height="20" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="22" y2="0" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
          <line x1="0" y1="10" x2="22" y2="10" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
          <line x1="11" y1="10" x2="11" y2="20" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-lines`} width="14" height="20" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="14" y2="20" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-wavy`} width="20" height="14" patternUnits="userSpaceOnUse">
          <path d="M 0 7 Q 5 4 10 7 T 20 7" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-hatch`} width="18" height="18" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="18" y2="18" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
          <line x1="18" y1="0" x2="0" y2="18" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-dashes`} width="14" height="10" patternUnits="userSpaceOnUse">
          <line x1="2" y1="3" x2="8" y2="3" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
          <line x1="7" y1="8" x2="13" y2="8" stroke="rgba(0,0,0,0.2)" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${patIdPrefix}-fb-zigzag`} width="14" height="14" patternUnits="userSpaceOnUse">
          <polyline points="0,7 4,3 9,11 14,7" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="0.9" />
        </pattern>
      </defs>
    </>
  );
};

export interface ContinuousStripSvgInteriorProps {
  dataset: ContinuousTunnelStripDataset;
  sourceData: ContinuousStripSourceData;
  originX: number;
  originY: number;
  plotW: number;
  stripH: number;
  svgH: number;
  startRd: number;
  endRd: number;
  colorMode: 'color' | 'bw';
  patIdPrefix: string;
  selectedTraceId?: string | null;
  onSelectTrace?: (traceId: string) => void;
  showZoneSeamLabels?: boolean;
  showLithology?: boolean;
  showDipSurface?: boolean;
  showPullBoundaryLines?: boolean;
  traceWidthBoost?: number;
}

export const ContinuousStripSvgInterior: React.FC<ContinuousStripSvgInteriorProps> = ({
  dataset,
  sourceData,
  originX,
  originY,
  plotW,
  stripH,
  svgH,
  startRd,
  endRd,
  colorMode,
  patIdPrefix,
  selectedTraceId,
  onSelectTrace,
  showZoneSeamLabels = true,
  showLithology = true,
  showDipSurface = true,
  showPullBoundaryLines = true,
  traceWidthBoost = 1,
}) => {
  const {
    locationItem,
    matchedPulls,
    rememberedRocks,
    faceGeom,
    isVerticalShaft,
    hasShaftSn,
    leftWallLenM,
    crownLenM,
    rightWallLenM,
    shaftSnLenM,
    totalPerimM,
  } = sourceData;

  const totalSpanM = Math.max(0.5, endRd - startRd);
  const perimPxPerM = stripH / Math.max(0.5, totalPerimM);
  const rdToX = (rd: number) => originX + ((rd - startRd) / totalSpanM) * plotW;
  const yToSvgY = (yM: number) => originY + (yM / totalPerimM) * stripH;

  const leftWallH = (leftWallLenM / totalPerimM) * stripH;
  const crownH = (crownLenM / totalPerimM) * stripH;
  const rightWallH = (rightWallLenM / totalPerimM) * stripH;
  const shaftSnH = (shaftSnLenM / totalPerimM) * stripH;

  const leftWallTopY = originY;
  const crownTopY = leftWallTopY + leftWallH;
  const rightWallTopY = crownTopY + crownH;
  const shaftSnTopY = rightWallTopY + rightWallH;

  const visiblePulls = matchedPulls.filter(
    (p) => p.toRd > startRd && p.fromRd < endRd
  );

  const renderHorizontalPullPanel = (
    slot: MatchedPullSlot,
    slotIdx: number,
    panel: FieldPanelId,
    panelTopY: number,
    panelH: number,
    panelGeom: { boxX: number; boxY: number; boxW: number; boxH: number },
    xPullStart: number,
    pullW: number,
    patPrefix: string
  ) => {
    if (panelH <= 1 || pullW <= 1) return null;
    const round = slot.round;
    const pullM = Math.max(0.2, round.pullLengthMeters || slot.toRd - slot.fromRd || 3.0);
    const wallHeightM = locationItem.wallHeightM || locationItem.heightM * 0.58;
    const widthM = locationItem.widthM || 8.0;
    const shaftArcLenM = Number(((Math.PI * Math.max(1, widthM)) / 4).toFixed(2));
    const crownSpanM = Math.max(0.5, computeCrownLengthMeters(locationItem) || widthM);

    const toNormSxSy = (pt: FieldPoint2D, clamped = true): { sx: number; sy: number } => {
      const rawU = (pt.x - panelGeom.boxX) / Math.max(1, panelGeom.boxW);
      const rawV = (pt.y - panelGeom.boxY) / Math.max(1, panelGeom.boxH);
      const u = clamped ? Math.max(0.002, Math.min(0.998, rawU)) : rawU;
      const v = clamped ? Math.max(0.002, Math.min(0.998, rawV)) : rawV;

      if (
        isVerticalShaft &&
        (panel === 'left_wall' ||
          panel === 'crown' ||
          panel === 'right_wall' ||
          panel === 'shaft_sn')
      ) {
        return { sx: u, sy: v };
      }
      if (panel === 'left_wall') {
        return { sx: 1 - v, sy: 1 - u };
      }
      if (panel === 'crown') {
        return { sx: u, sy: v };
      }
      return { sx: v, sy: u };
    };

    const mapPtHoriz = (pt: FieldPoint2D, clamped = true): FieldPoint2D => {
      const { sx, sy } = toNormSxSy(pt, clamped);
      return {
        x: Number((xPullStart + (1 - sy) * pullW).toFixed(1)),
        y: Number((panelTopY + sx * panelH).toFixed(1)),
      };
    };

    const dispGeom = computeDisplayPanelGeometry(panel, locationItem, round, 'field_canvas');
    const isHorizOrig = isVerticalShaft || panel === 'crown';
    const sxScale = isHorizOrig
      ? pullW / Math.max(1, panelGeom.boxH)
      : pullW / Math.max(1, panelGeom.boxW);
    const syScale = isHorizOrig
      ? panelH / Math.max(1, panelGeom.boxW)
      : panelH / Math.max(1, panelGeom.boxH);
    const dispScale =
      dispGeom && dispGeom.pxPerMeter
        ? perimPxPerM / Math.max(1, dispGeom.pxPerMeter)
        : 0;
    const scaleRadius = Math.max(0.2, Math.min(1.6, Math.max(sxScale, syScale, dispScale)));

    const strokes = (round.lithologyStrokes || [])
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
        return {
          ...s,
          isClosed: isStrokeClosed,
          points: s.points.map((p) => mapPtHoriz(p, false)),
          polygon: s.polygon ? s.polygon.map((p) => mapPtHoriz(p, false)) : undefined,
          brushRadius: Math.max(2, Number((origRadius * scaleRadius).toFixed(1))),
          effectiveStrokeW: Math.max(
            2,
            Number((rawPanelStrokeW * scaleRadius).toFixed(1))
          ),
          bandThicknessPx: s.bandThicknessPx
            ? Math.max(4, Number((s.bandThicknessPx * scaleRadius).toFixed(1)))
            : undefined,
        };
      });

    const planes = (round.dipPlaneSurfaces || [])
      .filter((p) => p.panel === panel)
      .map((p) => {
        const baseOutline =
          p.outlinePolygon && p.outlinePolygon.length >= 3
            ? p.outlinePolygon
            : buildDipSurfaceOutlineAndCentroid(p.points, p.brushRadius).outlinePolygon;
        return {
          ...p,
          points: p.points.map((pt) => mapPtHoriz(pt, true)),
          outlinePolygon: baseOutline.map((pt) => mapPtHoriz(pt, true)),
          brushRadius: Math.max(4, Number((p.brushRadius * scaleRadius).toFixed(1))),
        };
      });

    const features = (round.structuralFeatures || [])
      .filter((f) => f.panel === panel)
      .map((f) => ({ ...f, points: f.points.map((pt) => mapPtHoriz(pt, true)) }));

    const directTraces: FieldJointTrace[] = (round.jointTraces || [])
      .filter((t) => t.panel === panel)
      .map((t) => {
        if (t.metricPoints && t.metricPoints.length >= 2) {
          const mappedPoints = t.metricPoints.map((mp) => {
            let sx = 0;
            let sy = 0;
            if (isVerticalShaft) {
              sx = Math.max(0, Math.min(1, mp.x / Math.max(0.1, shaftArcLenM)));
              sy = Math.max(0, Math.min(1, (pullM - mp.y) / pullM));
            } else if (panel === 'left_wall') {
              sx = Math.max(0, Math.min(1, mp.y / Math.max(0.1, wallHeightM)));
              sy = Math.max(0, Math.min(1, (pullM - mp.x) / pullM));
            } else if (panel === 'crown') {
              sx = Math.max(0, Math.min(1, mp.x / crownSpanM));
              sy = Math.max(0, Math.min(1, (pullM - mp.y) / pullM));
            } else {
              sx = Math.max(
                0,
                Math.min(1, (wallHeightM - mp.y) / Math.max(0.1, wallHeightM))
              );
              sy = Math.max(0, Math.min(1, (pullM - mp.x) / pullM));
            }
            return {
              x: Number((xPullStart + (1 - sy) * pullW).toFixed(1)),
              y: Number((panelTopY + sx * panelH).toFixed(1)),
            };
          });
          return { ...t, points: mappedPoints };
        }
        return { ...t, points: t.points.map((pt) => mapPtHoriz(pt, true)) };
      });

    const projectedFaceTraces: FieldJointTrace[] = [];
    if (
      Boolean(round.show3DPlanePreview) &&
      (panel === 'left_wall' || panel === 'crown' || panel === 'right_wall')
    ) {
      const faceTraces = (round.jointTraces || []).filter(
        (t) => t.panel === 'face' && !t.isProjectedCut && t.points && t.points.length >= 2
      );
      const rFaceGeom = computePanelCanvasGeometry('face', locationItem, round);
      const spatialGeom: TunnelSpatialGeometry = {
        widthM: locationItem.widthM,
        heightM: locationItem.heightM,
        wallHeightM: locationItem.wallHeightM || locationItem.heightM * 0.58,
        pullLengthM: pullM,
        driveAzimuthDeg: round.tunnelDriveDirection || 0,
        tunnelShape: locationItem.shape as any,
        mappingDomain: locationItem.mappingDomain,
        hasLeftWall: rFaceGeom.hasLeftWall,
        hasRightWall: rFaceGeom.hasRightWall,
        hasCrown: rFaceGeom.hasCrown,
      };
      const archTable = computeRoofArchArcLengthTable(spatialGeom);
      for (const ft of faceTraces) {
        if (typeof ft.dipDirection !== 'number' || typeof ft.dipAmount !== 'number') continue;
        if (ft.enabledCutPanels?.[panel] === false) continue;
        if (
          (round.jointTraces || []).some(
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
        const mapSxSyToHoriz = (sx: number, sy: number): FieldPoint2D => ({
          x: Number((xPullStart + (1 - sy) * pullW).toFixed(1)),
          y: Number((panelTopY + sx * panelH).toFixed(1)),
        });

        if (panel === 'left_wall' && inter.leftWall && inter.leftWall.lengthM > 0.05) {
          const seg = inter.leftWall;
          projectedFaceTraces.push({
            ...ft,
            id: `proj-${round.id}-${panel}-${ft.id}`,
            panel,
            points: [
              mapSxSyToHoriz(
                Math.max(0, Math.min(1, seg.p1.y / spatialGeom.wallHeightM)),
                Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM))
              ),
              mapSxSyToHoriz(
                Math.max(0, Math.min(1, seg.p2.y / spatialGeom.wallHeightM)),
                Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM))
              ),
            ],
            isProjectedCut: true,
            projectedFromId: ft.id,
          });
        } else if (panel === 'crown' && inter.crown && inter.crown.lengthM > 0.05) {
          if (inter.crown.curvedPoints && inter.crown.curvedPoints.length >= 2) {
            const mapCrownPts = (pts: { x: number; y: number; arcU?: number }[]) =>
              pts.map((cp) =>
                mapSxSyToHoriz(
                  Math.max(0, Math.min(1, cp.arcU ?? archTable.yToArcU(cp.y))),
                  Math.max(0, Math.min(1, 1 - cp.x / spatialGeom.pullLengthM))
                )
              );
            projectedFaceTraces.push({
              ...ft,
              id: `proj-${round.id}-${panel}-${ft.id}`,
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
                    id: `proj-${round.id}-${panel}-${ft.id}-s${secIdx}`,
                    panel,
                    points: mapCrownPts(sec.points2D),
                    isProjectedCut: true,
                    projectedFromId: ft.id,
                  });
                }
              });
            }
          } else {
            const seg = inter.crown;
            projectedFaceTraces.push({
              ...ft,
              id: `proj-${round.id}-${panel}-${ft.id}`,
              panel,
              points: [
                mapSxSyToHoriz(
                  Math.max(0, Math.min(1, archTable.yToArcU(seg.p1.y))),
                  Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM))
                ),
                mapSxSyToHoriz(
                  Math.max(0, Math.min(1, archTable.yToArcU(seg.p2.y))),
                  Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM))
                ),
              ],
              isProjectedCut: true,
              projectedFromId: ft.id,
            });
          }
        } else if (panel === 'right_wall' && inter.rightWall && inter.rightWall.lengthM > 0.05) {
          const seg = inter.rightWall;
          projectedFaceTraces.push({
            ...ft,
            id: `proj-${round.id}-${panel}-${ft.id}`,
            panel,
            points: [
              mapSxSyToHoriz(
                Math.max(0, Math.min(1, 1 - seg.p1.y / spatialGeom.wallHeightM)),
                Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM))
              ),
              mapSxSyToHoriz(
                Math.max(0, Math.min(1, 1 - seg.p2.y / spatialGeom.wallHeightM)),
                Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM))
              ),
            ],
            isProjectedCut: true,
            projectedFromId: ft.id,
          });
        }
      }
    }

    const traces = [...directTraces, ...projectedFaceTraces];
    const waters = (round.waterMarks || [])
      .filter((w) => w.panel === panel)
      .map((w) => ({
        ...w,
        points: w.points.map((pt) => mapPtHoriz(pt, true)),
        brushRadius: Math.max(4, Number((w.brushRadius * scaleRadius).toFixed(1))),
      }));

    const obstacles: { x: number; y: number; radius?: number }[] = [];
    for (const f of features) {
      for (const fp of f.points) {
        obstacles.push({ x: fp.x, y: fp.y, radius: 14 });
      }
    }
    for (const pl of planes) {
      if (pl.points && pl.points.length > 0) {
        const cx = pl.points.reduce((s, p) => s + p.x, 0) / pl.points.length;
        const cy = pl.points.reduce((s, p) => s + p.y, 0) / pl.points.length;
        obstacles.push({ x: cx, y: cy, radius: 18 });
      }
    }

    const inlineLabels = computeTraceInlineLabelPlacements(traces, {
      isVerticalShaft,
      fontSize: Math.max(6.8, Math.min(8.2, perimPxPerM * 0.24)),
      extraObstacles: obstacles,
      panelBounds: {
        minX: xPullStart + 4,
        maxX: xPullStart + pullW - 4,
        minY: panelTopY + 4,
        maxY: panelTopY + panelH - 4,
      },
    });

    const benchCfg = getExcavationBenchConfig(round, locationItem);
    let activeY = panelTopY;
    let activeH = panelH;
    if (benchCfg.hasBenchDivision && !isVerticalShaft) {
      const benchFrac = Math.min(1, benchCfg.benchHeightM / Math.max(0.2, leftWallLenM));
      const wallBenchH = panelH * benchFrac;
      if (panel === 'left_wall') {
        if (benchCfg.hatchZone === 'bench_bottom') {
          activeY = panelTopY + wallBenchH;
          activeH = Math.max(0, panelH - wallBenchH);
        } else {
          activeY = panelTopY;
          activeH = wallBenchH;
        }
      } else if (panel === 'crown') {
        if (benchCfg.hatchZone === 'heading_top') {
          activeH = 0;
        }
      } else if (panel === 'right_wall') {
        if (benchCfg.hatchZone === 'bench_bottom') {
          activeY = panelTopY;
          activeH = Math.max(0, panelH - wallBenchH);
        } else {
          activeY = panelTopY + Math.max(0, panelH - wallBenchH);
          activeH = wallBenchH;
        }
      }
    }

    const clipId = `${patIdPrefix}-clip-${slotIdx}-${panel}`;

    return (
      <g key={`${slot.id}-${panel}`}>
        <defs>
          <clipPath id={clipId}>
            <rect
              x={xPullStart}
              y={activeY}
              width={Math.max(0, pullW)}
              height={Math.max(0, activeH)}
            />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* 1. Lithology Fills, Full-Radius Brush Strokes & Vein/Foliation Bands */}
          {showLithology &&
            strokes.map((st, idx) => {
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
                  horizontalContinuousStrip={true}
                  isVerticalShaft={isVerticalShaft}
                />
              );
            }

            const subsequentErases = strokes
              .slice(idx + 1)
              .filter((s) => s.mode === 'lithology_erase' && s.points.length > 0);
            const maskId =
              subsequentErases.length > 0
                ? `${patIdPrefix}-mask-${slotIdx}-${panel}-${st.id}`
                : undefined;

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
              ? `${patPrefix}-alt-${st.id}`
              : indivLithAngle !== 0
              ? `${patPrefix}-${patId}-d${indivLithDens}-a${indivLithAngle}`
              : `${patPrefix}-${patId}-d${indivLithDens}`;
            const customRockCol =
              st.customColor ||
              round.rockCustomColors?.[st.rockType] ||
              round.lithologyColorByRock?.[st.rockType] ||
              info.fillColor ||
              info.color ||
              '#fef08a';

            return (
              <g key={st.id}>
                {maskId && (
                  <defs>
                    <mask
                      id={maskId}
                      maskUnits="userSpaceOnUse"
                      x={Math.floor(xPullStart - 10)}
                      y={0}
                      width={Math.ceil(pullW + 20)}
                      height={svgH}
                    >
                      <rect
                        x={Math.floor(xPullStart - 10)}
                        y={0}
                        width={Math.ceil(pullW + 20)}
                        height={svgH}
                        fill="white"
                      />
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
                    <path
                      d={closedD}
                      fill={colorMode === 'bw' ? '#ffffff' : customRockCol}
                      fillOpacity={colorMode === 'bw' ? 1 : 0.88}
                      stroke="none"
                      mask={maskId ? `url(#${maskId})` : undefined}
                    />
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

          {/* 2. Dip Plane Surfaces */}
          {showDipSurface &&
            planes.map((pl) => (
              <FieldDipSurfaceSvgElement
                key={pl.id}
                surface={pl}
                colorMode={colorMode}
                patternPrefix={patPrefix}
              />
            ))}

          {/* 3. Structural & Geological Features */}
          {showLithology &&
            features.map((feat) => (
              <FieldStructuralFeatureSvgElement
                key={feat.id}
                feature={feat}
                colorMode={colorMode}
                tunnelDriveDirection={round.tunnelDriveDirection}
                isCompactStrip={true}
                horizontalContinuousStrip={true}
                isVerticalShaft={isVerticalShaft}
              />
            ))}

          {/* 4. Joint Traces with rotated perpendicular down-dip tick & inline labels */}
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
            const trW = Number(
              (Math.max(0.95, Math.min(1.9, rawTrW * 0.45)) * traceWidthBoost).toFixed(2)
            );
            const lbl = inlineLabels[tr.id];
            const showDipTick = tr.orientationMeasured !== false;
            const { mid, ux: tickUx, uy: tickUy } = computeTraceScreenDipTickVector(
              tr.points,
              tr.panel,
              tr.dipDirection,
              round.tunnelDriveDirection,
              { horizontalContinuousStrip: true, isVerticalShaft }
            );
            const tickLen = 7.5;
            const tickStrokeW = Number((1.35 * Math.max(1, traceWidthBoost * 0.9)).toFixed(2));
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
                    x2={mid.x + tickUx * tickLen}
                    y2={mid.y + tickUy * tickLen}
                    stroke={strokeColor}
                    strokeWidth={tickStrokeW}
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
                      fontSize="7.8"
                      fontWeight="bold"
                      fontFamily="monospace"
                      fill={strokeColor}
                      stroke="#ffffff"
                      strokeWidth="2.4"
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
          {showLithology &&
            waters.map((wm) => (
              <FieldWaterSymbolSvgElement
                key={wm.id}
                mark={wm}
                colorMode={colorMode}
                scale={0.85}
              />
            ))}
        </g>

        {/* Benching Hatch Overlay when pull is divided into Heading / Bench */}
        {benchCfg.hasBenchDivision && !isVerticalShaft && (() => {
          const benchFrac = Math.min(1, benchCfg.benchHeightM / Math.max(0.2, leftWallLenM));
          const wallBenchH = panelH * benchFrac;
          let bx = xPullStart;
          let by = panelTopY;
          let bw = pullW;
          let bh = 0;

          if (panel === 'left_wall') {
            by = benchCfg.hatchZone === 'bench_bottom' ? panelTopY : panelTopY + wallBenchH;
            bh =
              benchCfg.hatchZone === 'bench_bottom'
                ? wallBenchH
                : Math.max(0, panelH - wallBenchH);
          } else if (panel === 'crown' && benchCfg.hatchZone === 'heading_top') {
            by = panelTopY;
            bh = panelH;
          } else if (panel === 'right_wall') {
            by =
              benchCfg.hatchZone === 'bench_bottom'
                ? panelTopY + Math.max(0, panelH - wallBenchH)
                : panelTopY;
            bh =
              benchCfg.hatchZone === 'bench_bottom'
                ? wallBenchH
                : Math.max(0, panelH - wallBenchH);
          }

          if (bh <= 1) return null;
          return (
            <rect
              x={bx}
              y={by}
              width={bw}
              height={bh}
              fill={`url(#${patPrefix}-bench-hatch)`}
              stroke="#64748b"
              strokeWidth="0.8"
            />
          );
        })()}
      </g>
    );
  };

  // Fallback / Custom CAD layers for any spans not backed by matchedPulls (e.g. JSON import or CAD-added items)
  const hasMatchedPulls = visiblePulls.length > 0;
  const fallbackZones = (dataset.lithologyZones || []).filter((z) =>
    hasMatchedPulls ? z.id.startsWith('cad-') : true
  );
  const fallbackTraces = (dataset.traces || []).filter((t) =>
    hasMatchedPulls ? t.id.startsWith('cad-') : true
  );
  const fallbackWaters = (dataset.waterSymbols || []).filter((w) =>
    hasMatchedPulls ? w.id.startsWith('cad-') : true
  );

  const interiorClipId = `${patIdPrefix}-interior-clip`;

  return (
    <g>
      <defs>
        <clipPath id={interiorClipId}>
          <rect x={originX} y={originY} width={plotW} height={stripH} />
        </clipPath>
      </defs>

      {/* Pure White Strip Canvas Interior */}
      <rect
        x={originX}
        y={originY}
        width={plotW}
        height={stripH}
        fill="#ffffff"
      />

      <g clipPath={`url(#${interiorClipId})`}>
        {/* A. Full-Fidelity Field Excavation Rounds (Lithology, Patterns, Dip Planes, Features, Joints, Water) */}
        {matchedPulls.map((slot, slotIdx) => {
          if (slot.toRd <= startRd || slot.fromRd >= endRd) return null;
          const xPullStart = rdToX(slot.fromRd);
          const xPullEnd = rdToX(slot.toRd);
          const pullW = Math.max(0, xPullEnd - xPullStart);
          const patPrefix = `${patIdPrefix}-pat-${slotIdx}`;

          const rLeftGeom = computePanelCanvasGeometry('left_wall', locationItem, slot.round);
          const rCrownGeom = computePanelCanvasGeometry('crown', locationItem, slot.round);
          const rRightGeom = computePanelCanvasGeometry('right_wall', locationItem, slot.round);
          const rShaftSnGeom = computePanelCanvasGeometry('shaft_sn', locationItem, slot.round);

          return (
            <g key={`pull-body-${slot.id}-${slotIdx}`}>
              {faceGeom.hasLeftWall &&
                renderHorizontalPullPanel(
                  slot,
                  slotIdx,
                  'left_wall',
                  leftWallTopY,
                  leftWallH,
                  rLeftGeom,
                  xPullStart,
                  pullW,
                  patPrefix
                )}
              {faceGeom.hasCrown &&
                renderHorizontalPullPanel(
                  slot,
                  slotIdx,
                  'crown',
                  crownTopY,
                  crownH,
                  rCrownGeom,
                  xPullStart,
                  pullW,
                  patPrefix
                )}
              {faceGeom.hasRightWall &&
                renderHorizontalPullPanel(
                  slot,
                  slotIdx,
                  'right_wall',
                  rightWallTopY,
                  rightWallH,
                  rRightGeom,
                  xPullStart,
                  pullW,
                  patPrefix
                )}
              {hasShaftSn &&
                renderHorizontalPullPanel(
                  slot,
                  slotIdx,
                  'shaft_sn',
                  shaftSnTopY,
                  shaftSnH,
                  rShaftSnGeom,
                  xPullStart,
                  pullW,
                  patPrefix
                )}

              {/* Crisp Pull Start / End Vertical Dashed Boundaries (shown in 2D strip & report; hidden in 3D to avoid round hoops) */}
              {showPullBoundaryLines && (
                <>
                  <line
                    x1={xPullStart}
                    y1={originY}
                    x2={xPullStart}
                    y2={originY + stripH}
                    stroke="#475569"
                    strokeWidth="1"
                    strokeDasharray="4,3"
                  />
                  <line
                    x1={xPullEnd}
                    y1={originY}
                    x2={xPullEnd}
                    y2={originY + stripH}
                    stroke="#475569"
                    strokeWidth="1"
                    strokeDasharray="4,3"
                  />
                </>
              )}
            </g>
          );
        })}

        {/* B. Fallback CAD Zones / Unlogged Blank Gaps */}
        {showLithology &&
          fallbackZones.map((zone) => {
            if (!zone.polygon || zone.polygon.length < 3) return null;
            const rockDef = getFallbackRockDef(zone.rockType, zone.codeSymbol);
            const polyPts = zone.polygon
              .map((pt) => `${rdToX(pt.x).toFixed(1)},${yToSvgY(pt.y).toFixed(1)}`)
              .join(' ');
            const patUrl = `url(#${patIdPrefix}-fb-${rockDef.pattern})`;
            return (
              <g key={`fb-z-${zone.id}`}>
                <polygon
                  points={polyPts}
                  fill={colorMode === 'bw' ? '#ffffff' : `${rockDef.color}38`}
                  stroke={colorMode === 'bw' ? '#334155' : rockDef.color}
                  strokeWidth={1.1}
                />
                <polygon points={polyPts} fill={patUrl} />
              </g>
            );
          })}

        {(dataset.pulls || [])
          .filter((p) => p.status === 'MISSING_GAP')
          .map((gap, idx) => {
            const gx1 = rdToX(gap.fromRd);
            const gx2 = rdToX(gap.toRd);
            return (
              <g key={`gap-${gap.fromRd}-${gap.toRd}-${idx}`}>
                <rect
                  x={gx1}
                  y={originY}
                  width={Math.max(1, gx2 - gx1)}
                  height={stripH}
                  fill="#ffffff"
                />
                <line
                  x1={gx1}
                  y1={originY}
                  x2={gx1}
                  y2={originY + stripH}
                  stroke="#64748b"
                  strokeWidth={1.1}
                  strokeDasharray="5,4"
                />
                <line
                  x1={gx2}
                  y1={originY}
                  x2={gx2}
                  y2={originY + stripH}
                  stroke="#64748b"
                  strokeWidth={1.1}
                  strokeDasharray="5,4"
                />
              </g>
            );
          })}

        {fallbackTraces.map((trace) => {
          const pts = trace.points || [];
          if (pts.length < 2) return null;
          const isSel = trace.id === selectedTraceId;
          const color =
            colorMode === 'bw' ? '#0f172a' : resolveStripTraceColor(trace);
          const dPath = pts
            .map(
              (pt, idx) =>
                `${idx === 0 ? 'M' : 'L'} ${rdToX(pt.x).toFixed(1)} ${yToSvgY(pt.y).toFixed(1)}`
            )
            .join(' ');
          const midPt = pts[Math.floor(pts.length / 2)];
          const lblTxt = trace.hideLabel
            ? ''
            : `${trace.customLabel || trace.setId} (${String(trace.dipDirectionDeg).padStart(3, '0')}°/${trace.dipDeg}°)`;
          return (
            <g key={`fb-tr-${trace.id}`}>
              <path
                d={dPath}
                fill="none"
                stroke={isSel ? '#f59e0b' : color}
                strokeWidth={Number(((isSel ? 2.1 : 1.3) * traceWidthBoost).toFixed(2))}
                strokeLinecap="round"
                strokeLinejoin="round"
                onClick={onSelectTrace ? () => onSelectTrace(trace.id) : undefined}
                className={onSelectTrace ? 'cursor-pointer' : undefined}
              />
              {lblTxt && midPt && (
                <text
                  x={rdToX(midPt.x)}
                  y={yToSvgY(midPt.y) - 4}
                  fontSize="7.8"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill={isSel ? '#b45309' : color}
                  textAnchor="middle"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  paintOrder="stroke"
                >
                  {lblTxt}
                </text>
              )}
            </g>
          );
        })}

        {/* B2. Fed 3D Joint Plane Cuts Projected Across Walls, Crown & Adjacent Pulls */}
        {(dataset.traces || []).map((trace) => {
          if (!trace.fedCutPolylines || trace.fedCutPolylines.length === 0) return null;
          const isSel = trace.id === selectedTraceId;
          const color = colorMode === 'bw' ? '#0f172a' : resolveStripTraceColor(trace);
          let longestPts: typeof trace.fedCutPolylines[number] | null = null;
          for (const poly of trace.fedCutPolylines) {
            if (poly.length >= 2 && (!longestPts || poly.length > longestPts.length)) {
              longestPts = poly;
            }
          }
          const lblTxt = trace.hideLabel
            ? ''
            : `${trace.customLabel || trace.setId} Cut (${String(trace.dipDirectionDeg).padStart(3, '0')}°/${trace.dipDeg}°)`;
          const midPt = longestPts ? longestPts[Math.floor(longestPts.length / 2)] : null;
          return (
            <g key={`fed-cuts-${trace.id}`}>
              {trace.fedCutPolylines.map((poly, pIdx) => {
                if (poly.length < 2) return null;
                const dPath = poly
                  .map(
                    (pt, idx) =>
                      `${idx === 0 ? 'M' : 'L'} ${rdToX(pt.x).toFixed(1)} ${yToSvgY(pt.y).toFixed(1)}`
                  )
                  .join(' ');
                return (
                  <path
                    key={`fed-cut-${trace.id}-${pIdx}`}
                    d={dPath}
                    fill="none"
                    stroke={isSel ? '#f59e0b' : color}
                    strokeWidth={Number(((isSel ? 2.1 : 1.5) * traceWidthBoost).toFixed(2))}
                    strokeDasharray="6,3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    onClick={onSelectTrace ? () => onSelectTrace(trace.id) : undefined}
                    className={onSelectTrace ? 'cursor-pointer' : undefined}
                  />
                );
              })}
              {lblTxt && midPt && (
                <text
                  x={rdToX(midPt.x)}
                  y={yToSvgY(midPt.y) - 5}
                  fontSize="7.6"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill={isSel ? '#b45309' : color}
                  textAnchor="middle"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  paintOrder="stroke"
                >
                  {lblTxt}
                </text>
              )}
            </g>
          );
        })}

        {showLithology &&
          fallbackWaters.map((sym) => {
            const sx = rdToX(sym.position.x);
            const sy = yToSvgY(sym.position.y);
            return (
              <g key={`fb-w-${sym.id}`}>
                <circle cx={sx} cy={sy} r={4.5} fill={colorMode === 'bw' ? '#0f172a' : '#0284c7'} />
                <text
                  x={sx}
                  y={sy + 0.5}
                  fontSize={6.5}
                  fontWeight="bold"
                  fill="#ffffff"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  W
                </text>
              </g>
            );
          })}

        {/* C. Custom Text Annotations */}
        {(dataset.customAnnotations || []).map((ann) => (
          <text
            key={`ann-${ann.id}`}
            x={rdToX(ann.x)}
            y={yToSvgY(ann.y)}
            fontSize={8.5}
            fontWeight={800}
            fill={colorMode === 'bw' ? '#0f172a' : ann.color || '#0f172a'}
            textAnchor="middle"
            stroke="#ffffff"
            strokeWidth={2.2}
            paintOrder="stroke"
          >
            {ann.text}
          </text>
        ))}
      </g>

      {/* D. Horizontal Seam / Quadrant Fold Lines (SPL, C, 90°E / 180°S / 270°W) */}
      {faceGeom.hasLeftWall && faceGeom.hasCrown && (
        <>
          <line
            x1={showZoneSeamLabels ? originX - 6 : originX}
            y1={crownTopY}
            x2={showZoneSeamLabels ? originX + plotW + 6 : originX + plotW}
            y2={crownTopY}
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeDasharray="5,3"
          />
          {showZoneSeamLabels && (
            <text
              x={originX - 10}
              y={crownTopY + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              {isVerticalShaft ? '90°E' : 'SPL'}
            </text>
          )}
        </>
      )}

      {!isVerticalShaft && faceGeom.hasCrown && (
        <>
          <line
            x1={showZoneSeamLabels ? originX - 6 : originX}
            y1={crownTopY + crownH / 2}
            x2={showZoneSeamLabels ? originX + plotW + 6 : originX + plotW}
            y2={crownTopY + crownH / 2}
            stroke="#0f172a"
            strokeWidth="1.1"
            strokeDasharray="6,3,2,3"
          />
          {showZoneSeamLabels && (
            <text
              x={originX - 10}
              y={crownTopY + crownH / 2 + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              C
            </text>
          )}
        </>
      )}

      {faceGeom.hasCrown && faceGeom.hasRightWall && (
        <>
          <line
            x1={showZoneSeamLabels ? originX - 6 : originX}
            y1={rightWallTopY}
            x2={showZoneSeamLabels ? originX + plotW + 6 : originX + plotW}
            y2={rightWallTopY}
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeDasharray="5,3"
          />
          {showZoneSeamLabels && (
            <text
              x={originX - 10}
              y={rightWallTopY + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              {isVerticalShaft ? '180°S' : 'SPL'}
            </text>
          )}
        </>
      )}

      {faceGeom.hasRightWall && hasShaftSn && (
        <>
          <line
            x1={showZoneSeamLabels ? originX - 6 : originX}
            y1={shaftSnTopY}
            x2={showZoneSeamLabels ? originX + plotW + 6 : originX + plotW}
            y2={shaftSnTopY}
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeDasharray="5,3"
          />
          {showZoneSeamLabels && (
            <text
              x={originX - 10}
              y={shaftSnTopY + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              270°W
            </text>
          )}
        </>
      )}

      {/* Outer Strip Border Frame (full box in 2D; top/bottom springline-invert edges only in 3D so no vertical hoops wrap the portal ends) */}
      {showPullBoundaryLines ? (
        <rect
          x={originX}
          y={originY}
          width={plotW}
          height={stripH}
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.6"
        />
      ) : (
        <>
          <line
            x1={originX}
            y1={originY}
            x2={originX + plotW}
            y2={originY}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
          <line
            x1={originX}
            y1={originY + stripH}
            x2={originX + plotW}
            y2={originY + stripH}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
        </>
      )}
    </g>
  );
};

export interface ContinuousPullFaceTextureSvgContentProps {
  slot: MatchedPullSlot;
  locationItem: FieldTunnelLocationItem;
  rememberedRocks: FieldRememberedRockItem[];
  texW: number;
  texH: number;
  colorMode: 'color' | 'bw';
  showLithology?: boolean;
  showDipSurface?: boolean;
  patIdPrefix?: string;
}

/** Renders the exact 2D mapped excavation face (`panel === 'face'`) of a Pull for 1:1 3D face bulkhead wrapping */
export const ContinuousPullFaceTextureSvgContent: React.FC<ContinuousPullFaceTextureSvgContentProps> = ({
  slot,
  locationItem,
  rememberedRocks,
  texW,
  texH,
  colorMode,
  showLithology = true,
  showDipSurface = true,
  patIdPrefix = 'pf3d',
}) => {
  const round = slot.round;
  const isVerticalShaft =
    round.undergroundSubMode === 'vertical_shaft' || isVerticalShaftLocation(locationItem);
  const faceGeom = computePanelCanvasGeometry('face', locationItem, round);
  const excBounds = getPanelActiveExcavationBounds('face', locationItem, round);

  const scaleX = texW / Math.max(1, faceGeom.boxW);
  const scaleY = texH / Math.max(1, faceGeom.boxH);
  const offsetX = -faceGeom.boxX * scaleX;
  const offsetY = -faceGeom.boxY * scaleY;

  const patPrefix = `${patIdPrefix}-${slot.id}`;
  const clipId = `${patIdPrefix}-clip-${slot.id}`;
  const excClipId = `${patIdPrefix}-exc-${slot.id}`;

  const visibleLithStrokes = pruneFullyErasedLithologyStrokes(round.lithologyStrokes || []);
  const extraLithDensities = visibleLithStrokes
    .filter(
      (s) =>
        s.panel === 'face' &&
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

  const altStrokes = (round.lithologyStrokes || []).filter(
    (s) =>
      s.panel === 'face' &&
      ((s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
        (s.alternateRockTypes && s.alternateRockTypes.length >= 2))
  );

  const strokes = (round.lithologyStrokes || []).filter((s) => s.panel === 'face');
  const planes = (round.dipPlaneSurfaces || []).filter((p) => p.panel === 'face');
  const features = (round.structuralFeatures || []).filter((f) => f.panel === 'face');
  const traces = (round.jointTraces || []).filter((t) => t.panel === 'face');
  const waters = (round.waterMarks || []).filter((wm) => wm.panel === 'face');

  const inlineLabels = computeTraceInlineLabelPlacements(traces, {
    isVerticalShaft,
    fontSize: 13.5,
    panelBounds: {
      minX: faceGeom.boxX + 10,
      maxX: faceGeom.boxX + faceGeom.boxW - 10,
      minY: faceGeom.boxY + 10,
      maxY: faceGeom.boxY + faceGeom.boxH - 10,
    },
  });

  const faceDetails = !isVerticalShaft
    ? computeFaceTunnelOutlineDetails(locationItem, 0, 0, texW, texH)
    : null;
  const shaftCx = texW / 2;
  const shaftCy = texH / 2;
  const shaftR = Math.min(texW, texH) / 2;

  return (
    <>
      <FieldMonochromeGeologicalPatterns
        prefix={patPrefix}
        colorMode={colorMode}
        symbolDensity={round.lithologySymbolDensity ?? 85}
        symbolDensityByPattern={round.lithologyDensityByRock}
        symbolAngleByPattern={round.lithologyAngleByRock}
        lithologyPatternAngle={round.lithologyPatternAngle ?? 0}
        customColorsByRock={{
          ...(round.lithologyColorByRock || {}),
          ...(round.rockCustomColors || {}),
        }}
        extraLithologyDensities={extraLithDensities}
        alternatingStrokes={altStrokes}
        alternateStrokes={altStrokes}
        rememberedRocks={rememberedRocks}
        bandSymbolDensity={round.veinBandSymbolDensity ?? 85}
      />
      <defs>
        <clipPath id={clipId}>
          {isVerticalShaft ? (
            <circle cx={shaftCx} cy={shaftCy} r={shaftR} />
          ) : faceDetails ? (
            <path d={faceDetails.closedFillPathD} />
          ) : (
            <rect x={0} y={0} width={texW} height={texH} />
          )}
        </clipPath>
        <clipPath id={excClipId}>
          <rect
            x={faceGeom.boxX}
            y={excBounds.minY}
            width={excBounds.isPanelFullyLocked ? 0 : faceGeom.boxW}
            height={
              excBounds.isPanelFullyLocked ? 0 : Math.max(0, excBounds.maxY - excBounds.minY)
            }
          />
        </clipPath>
      </defs>

      <rect x={0} y={0} width={texW} height={texH} fill="#ffffff" />

      <g clipPath={`url(#${clipId})`}>
        <g
          transform={`translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`}
          clipPath={excBounds.hasBenchDivision ? `url(#${excClipId})` : undefined}
        >
          {/* 1. Face Lithology & Vein/Foliation Bands */}
          {showLithology &&
            strokes.map((st, idx) => {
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
                    isVerticalShaft={isVerticalShaft}
                  />
                );
              }

              const subsequentErases = strokes
                .slice(idx + 1)
                .filter((s) => s.mode === 'lithology_erase' && s.points.length > 0);
              const maskId =
                subsequentErases.length > 0
                  ? `${patIdPrefix}-mask-${slot.id}-${st.id}`
                  : undefined;

              const info = resolveRockDisplayInfo(st.rockType, rememberedRocks);
              const patId = st.patternId || info.patternId;
              const rawStrokePoly =
                st.polygon && st.polygon.length >= 3 ? st.polygon : st.points;
              const isClosed =
                Boolean(st.isClosed) ||
                Boolean(st.polygon && st.polygon.length >= 3) ||
                (rawStrokePoly.length >= 3 &&
                  Math.hypot(
                    rawStrokePoly[0].x - rawStrokePoly[rawStrokePoly.length - 1].x,
                    rawStrokePoly[0].y - rawStrokePoly[rawStrokePoly.length - 1].y
                  ) < 48);
              const d =
                st.lineMode === 'linear'
                  ? rawStrokePoly
                      .map((p, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                      .join(' ')
                  : buildSmoothSvgPath(rawStrokePoly);
              const effectiveStrokeW =
                st.brushRadius <= 8 ? Math.max(2, st.brushRadius) : st.brushRadius * 2;
              const closedD = isClosed
                ? d.endsWith('Z') || d.endsWith('z')
                  ? d
                  : `${d} Z`
                : d;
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
                ? `${patPrefix}-alt-${st.id}`
                : indivLithAngle !== 0
                ? `${patPrefix}-${patId}-d${indivLithDens}-a${indivLithAngle}`
                : `${patPrefix}-${patId}-d${indivLithDens}`;
              const customRockCol =
                st.customColor ||
                round.rockCustomColors?.[st.rockType] ||
                round.lithologyColorByRock?.[st.rockType] ||
                info.fillColor ||
                info.color ||
                '#fef08a';

              return (
                <g key={st.id} opacity={0.94}>
                  {maskId && (
                    <defs>
                      <mask
                        id={maskId}
                        maskUnits="userSpaceOnUse"
                        x={faceGeom.boxX - 20}
                        y={faceGeom.boxY - 20}
                        width={faceGeom.boxW + 40}
                        height={faceGeom.boxH + 40}
                      >
                        <rect
                          x={faceGeom.boxX - 20}
                          y={faceGeom.boxY - 20}
                          width={faceGeom.boxW + 40}
                          height={faceGeom.boxH + 40}
                          fill="white"
                        />
                        {subsequentErases.map((er) => (
                          <path
                            key={er.id}
                            d={buildSmoothSvgPath(er.points)}
                            fill="none"
                            stroke="black"
                            strokeWidth={
                              er.brushRadius <= 8 ? Math.max(2, er.brushRadius) : er.brushRadius * 2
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
                      <path
                        d={closedD}
                        fill={colorMode === 'bw' ? '#ffffff' : customRockCol}
                        fillOpacity={colorMode === 'bw' ? 0.9 : 0.88}
                        stroke="none"
                        mask={maskId ? `url(#${maskId})` : undefined}
                      />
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

          {/* 2. Face Dip Plane Surfaces */}
          {showDipSurface &&
            planes.map((plItem) => (
              <FieldDipSurfaceSvgElement
                key={plItem.id}
                surface={plItem}
                colorMode={colorMode}
                patternPrefix={patPrefix}
              />
            ))}

          {/* 3. Face Structural & Geological Features */}
          {showLithology &&
            features.map((feat) => (
              <FieldStructuralFeatureSvgElement
                key={feat.id}
                feature={feat}
                colorMode={colorMode}
                tunnelDriveDirection={round.tunnelDriveDirection}
                isVerticalShaft={isVerticalShaft}
              />
            ))}

          {/* 4. Face Joint Traces with Dip Tick & Inline Labels */}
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
            const trW = Math.max(1.8, Math.min(12, tr.strokeWidthPx ?? 3.6));
            const lbl = inlineLabels[tr.id];
            const { mid, ux, uy } = computeTraceScreenDipTickVector(
              tr.points,
              tr.panel,
              tr.dipDirection,
              round.tunnelDriveDirection,
              { isVerticalShaft }
            );
            return (
              <g key={tr.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={trW}
                  strokeDasharray={tr.isProjectedCut ? '7,4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {tr.orientationMeasured !== false && (
                  <line
                    x1={mid.x}
                    y1={mid.y}
                    x2={mid.x + ux * 15}
                    y2={mid.y + uy * 15}
                    stroke={strokeColor}
                    strokeWidth="2.5"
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
                      fontSize="13.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                      fill={strokeColor}
                      stroke="#ffffff"
                      strokeWidth="3.5"
                      paintOrder="stroke"
                    >
                      {lbl.text}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 5. Face Water Marks */}
          {showLithology &&
            waters.map((wm) => (
              <FieldWaterSymbolSvgElement key={wm.id} mark={wm} colorMode={colorMode} scale={1.1} />
            ))}
        </g>
      </g>

      {/* Face Perimeter Outline */}
      {isVerticalShaft ? (
        <circle
          cx={shaftCx}
          cy={shaftCy}
          r={shaftR - 2}
          fill="none"
          stroke="#0f172a"
          strokeWidth="2.5"
        />
      ) : faceDetails ? (
        <path
          d={faceDetails.closedFillPathD}
          fill="none"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ) : (
        <rect x={1} y={1} width={texW - 2} height={texH - 2} fill="none" stroke="#0f172a" strokeWidth="2.5" />
      )}
    </>
  );
};
