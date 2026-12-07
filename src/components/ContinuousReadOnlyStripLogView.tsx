import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Maximize2,
  Printer,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ContinuousPullFaceLogModal,
  ContinuousPullFaceSlot,
} from './ContinuousPullFaceLogModal';
import {
  buildDipSurfaceOutlineAndCentroid,
  buildSmoothSvgPath,
  computeCrownLengthMeters,
  computeDisplayPanelGeometry,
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
  isVerticalShaftCenterMedianPanel,
  isVerticalShaftLocation,
} from '../engine/verticalShaftEngine';
import {
  ContinuousTunnelStripDataset,
  getUnifiedContinuousProjectsAndLocations,
  compileContinuousDatasetFromFieldAndSavedRecords,
} from '../engine/continuous3DStripEngine';
import { SavedProjectRecord } from '../types/tunnel';
import {
  FieldDipSurfaceSvgElement,
  FieldMonochromeGeologicalPatterns,
  FieldStructuralFeatureSvgElement,
  FieldVeinFoliationBandSvgElement,
  FieldWaterSymbolSvgElement,
} from './FieldMappingCompassAndPatterns';

export interface ContinuousReadOnlyStripLogViewProps {
  dataset: ContinuousTunnelStripDataset;
  savedProjects?: SavedProjectRecord[];
  onUpdateDataset?: (updated: ContinuousTunnelStripDataset) => void;
  onExportPdf?: () => void;
  onPrintReport?: () => void;
}

interface MatchedPullSlot {
  id: string;
  pullLabel: string;
  fromRd: number;
  toRd: number;
  round: FieldExcavationRound;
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

export const ContinuousReadOnlyStripLogView: React.FC<ContinuousReadOnlyStripLogViewProps> = ({
  dataset,
  savedProjects = [],
  onUpdateDataset,
  onExportPdf,
  onPrintReport,
}) => {
  const [colorMode, setColorMode] = useState<'color' | 'bw'>('color');
  const [pxPerMeter, setPxPerMeter] = useState<number>(64);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [selectedPullSlot, setSelectedPullSlot] = useState<ContinuousPullFaceSlot | null>(null);
  const [hoveredPullId, setHoveredPullId] = useState<string | null>(null);
  const [isDraggingPan, setIsDraggingPan] = useState<boolean>(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pxPerMeterRef = useRef<number>(pxPerMeter);
  pxPerMeterRef.current = pxPerMeter;

  const didRecentDragRef = useRef<boolean>(false);
  const pendingZoomAnchorRef = useRef<{
    fracX: number;
    clientX: number;
  } | null>(null);

  const mousePanRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    maxDist: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    maxDist: 0,
  });

  // Listen for live updates from local storage if user logged another face in the background
  useEffect(() => {
    const handleStorage = () => setRefreshTick((v) => v + 1);
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isShaft = dataset.excavationMode === 'SHAFT';

  // Pull real FieldTunnelLocationItem + FieldExcavationRound[] straight from Underground Face Mapping store
  const { locationItem, matchedPulls, rememberedRocks } = useMemo<{
    locationItem: FieldTunnelLocationItem;
    matchedPulls: MatchedPullSlot[];
    rememberedRocks: FieldRememberedRockItem[];
  }>(() => {
    const store = loadFieldMappingStore(
      'TUNNEL',
      isShaft ? 'vertical_shaft' : 'tunnel'
    );
    const otherStore = loadFieldMappingStore(
      'TUNNEL',
      isShaft ? 'tunnel' : 'vertical_shaft'
    );
    const allProjects = [...(store.projects || []), ...(otherStore.projects || [])];
    const allRoundsMap = new Map<string, FieldExcavationRound>();
    for (const r of [...(store.rounds || []), ...(otherStore.rounds || [])]) {
      if (!allRoundsMap.has(r.id)) allRoundsMap.set(r.id, r);
    }
    const allRounds = Array.from(allRoundsMap.values());
    const combinedRemembered: FieldRememberedRockItem[] = [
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
        .find(
          (l) => locNameLower && l.name.trim().toLowerCase() === locNameLower
        );

    const syntheticLocation: FieldTunnelLocationItem = matchedLoc || {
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

    // Collect logged FieldExcavationRound objects matching this location (and fallback from dataset.pulls)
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

    // First match dataset.pulls against real FieldExcavationRound by linkedFieldRoundId / id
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

    // Also include any newly logged FieldExcavationRound entries in this location not yet in dataset.pulls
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

    return {
      locationItem: syntheticLocation,
      matchedPulls: slots,
      rememberedRocks: combinedRemembered,
    };
  }, [dataset, isShaft, refreshTick]);

  // Determine actual logged pull boundaries
  const minLoggedRd = useMemo(() => {
    if (matchedPulls.length === 0) return dataset.viewFromRd ?? 0;
    return Number(Math.min(...matchedPulls.map((p) => p.fromRd)).toFixed(2));
  }, [matchedPulls, dataset.viewFromRd]);

  const maxLoggedRd = useMemo(() => {
    if (matchedPulls.length === 0) return dataset.viewToRd ?? 10;
    return Number(Math.max(...matchedPulls.map((p) => p.toRd)).toFixed(2));
  }, [matchedPulls, dataset.viewToRd]);

  // Range mode:
  // 'logged' = strictly from minLoggedRd to maxLoggedRd (zero empty prefix/suffix white logs!)
  // 'padded' = minLoggedRd - 2.5m to maxLoggedRd + 2.5m
  // 'all' = full project setup span
  // 'custom' = user entered specific From and To values
  const [rangeMode, setRangeMode] = useState<'logged' | 'padded' | 'all' | 'custom'>('logged');
  const [userFromInput, setUserFromInput] = useState<string>(String(minLoggedRd));
  const [userToInput, setUserToInput] = useState<string>(String(maxLoggedRd));

  // Sync inputs when minLoggedRd or maxLoggedRd changes if in logged mode
  useEffect(() => {
    if (rangeMode === 'logged') {
      setUserFromInput(String(minLoggedRd));
      setUserToInput(String(maxLoggedRd));
    }
  }, [minLoggedRd, maxLoggedRd, rangeMode]);

  // Compute active chainage/depth span [startRd .. endRd] based on chosen mode / inputs
  const { startRd, endRd, totalSpanM } = useMemo(() => {
    let s = minLoggedRd;
    let e = maxLoggedRd;

    if (rangeMode === 'logged') {
      s = minLoggedRd;
      e = Math.max(minLoggedRd + 0.5, maxLoggedRd);
    } else if (rangeMode === 'padded') {
      s = Math.max(0, Number((minLoggedRd - 2.5).toFixed(2)));
      e = Number((maxLoggedRd + 2.5).toFixed(2));
    } else if (rangeMode === 'all') {
      const fullStart = Math.min(minLoggedRd, dataset.viewFromRd ?? minLoggedRd);
      const fullEnd = Math.max(maxLoggedRd, dataset.viewToRd ?? maxLoggedRd, fullStart + 0.5);
      s = Number(fullStart.toFixed(2));
      e = Number(fullEnd.toFixed(2));
    } else if (rangeMode === 'custom') {
      const parsedF = parseFloat(userFromInput);
      const parsedT = parseFloat(userToInput);
      if (!isNaN(parsedF)) s = parsedF;
      if (!isNaN(parsedT)) e = parsedT;
      if (e <= s) e = s + 1;
    }

    s = Number(s.toFixed(2));
    e = Number(e.toFixed(2));
    const span = Math.max(0.5, Number((e - s).toFixed(2)));

    return {
      startRd: s,
      endRd: e,
      totalSpanM: span,
    };
  }, [rangeMode, minLoggedRd, maxLoggedRd, userFromInput, userToInput, dataset.viewFromRd, dataset.viewToRd]);

  // Visible pulls within chosen RD window
  const visiblePulls = useMemo(() => {
    return matchedPulls.filter((p) => p.toRd > startRd && p.fromRd < endRd);
  }, [matchedPulls, startRd, endRd]);

  const handleSelectPreset = (mode: 'logged' | 'padded' | 'all') => {
    setRangeMode(mode);
    let newStart = minLoggedRd;
    let newEnd = maxLoggedRd;
    if (mode === 'logged') {
      newStart = minLoggedRd;
      newEnd = maxLoggedRd;
    } else if (mode === 'padded') {
      newStart = Math.max(0, Number((minLoggedRd - 2.5).toFixed(2)));
      newEnd = Number((maxLoggedRd + 2.5).toFixed(2));
    } else if (mode === 'all') {
      newStart = Math.min(minLoggedRd, dataset.viewFromRd ?? minLoggedRd);
      newEnd = Math.max(maxLoggedRd, dataset.viewToRd ?? maxLoggedRd, newStart + 0.5);
    }
    setUserFromInput(String(newStart));
    setUserToInput(String(newEnd));
    if (onUpdateDataset) {
      onUpdateDataset({
        ...dataset,
        viewFromRd: newStart,
        viewToRd: newEnd,
      });
    }
  };

  const handleApplyCustomRange = (fromStr: string, toStr: string) => {
    const f = parseFloat(fromStr);
    const t = parseFloat(toStr);
    if (!isNaN(f) && !isNaN(t) && t > f) {
      setRangeMode('custom');
      setUserFromInput(String(f));
      setUserToInput(String(t));
      if (onUpdateDataset) {
        onUpdateDataset({
          ...dataset,
          viewFromRd: f,
          viewToRd: t,
        });
      }
    }
  };

  // Perimeter zone dimensions (matching FieldUnfoldedMonochromeSketchSvg)
  const sampleRound = matchedPulls[0]?.round || ({
    id: 'ref-round',
    locationId: locationItem.id,
    projectId: matchedPulls[0]?.round?.projectId || 'ref-proj',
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

  // SVG Layout geometry:
  // Top side = Pull Reference Line
  // Middle = Unfolded Continuous Strip (Left -> Right = fromRd -> toRd, Top -> Bottom = Perimeter)
  // Bottom side = Each 1-meter Reference Line
  const marginLeft = 108;
  const marginRight = 36;
  const stripTopY = 58;
  const stripBottomPad = 52;
  const perimPxPerM = Math.max(24, Math.min(48, pxPerMeter * 0.56));
  const stripH = Math.round(totalPerimM * perimPxPerM);
  const plotW = Math.max(680, Math.round(totalSpanM * pxPerMeter));
  const svgW = marginLeft + plotW + marginRight;
  const svgH = stripTopY + stripH + stripBottomPad;

  const rdToX = (rd: number) =>
    marginLeft + ((rd - startRd) / totalSpanM) * plotW;

  const leftWallH = (leftWallLenM / totalPerimM) * stripH;
  const crownH = (crownLenM / totalPerimM) * stripH;
  const rightWallH = (rightWallLenM / totalPerimM) * stripH;
  const shaftSnH = (shaftSnLenM / totalPerimM) * stripH;

  const leftWallTopY = stripTopY;
  const crownTopY = leftWallTopY + leftWallH;
  const rightWallTopY = crownTopY + crownH;
  const shaftSnTopY = rightWallTopY + rightWallH;

  const meterTicks = useMemo(() => {
    const list: number[] = [];
    const firstM = Math.ceil(startRd);
    const lastM = Math.floor(endRd);
    const step = totalSpanM > 120 ? 5 : totalSpanM > 60 ? 2 : 1;
    for (let m = firstM; m <= lastM; m += step) {
      list.push(m);
    }
    return list;
  }, [startRd, endRd, totalSpanM]);

  const handleRefreshSync = () => {
    setRefreshTick((v) => v + 1);
    if (onUpdateDataset) {
      const unified = getUnifiedContinuousProjectsAndLocations(
        dataset.excavationMode || 'TUNNEL',
        savedProjects
      );
      const proj =
        unified.find(
          (p) => p.projectName.toLowerCase() === (dataset.projectName || '').toLowerCase()
        ) || unified[0];
      const loc =
        proj?.locations.find(
          (l) => l.name.toLowerCase() === (dataset.tunnelLocationName || '').toLowerCase()
        ) || proj?.locations[0];
      if (proj && loc) {
        const minR =
          loc.rounds.length > 0
            ? Math.min(...loc.rounds.map((r) => r.fromRd))
            : dataset.viewFromRd;
        const maxR =
          loc.rounds.length > 0
            ? Math.max(...loc.rounds.map((r) => r.toRd))
            : dataset.viewToRd;
        const recompiled = compileContinuousDatasetFromFieldAndSavedRecords({
          excavationMode: dataset.excavationMode || 'TUNNEL',
          projectItem: proj,
          locationItem: loc,
          fromRd: Math.min(minR, maxR),
          toRd: Math.max(minR + 0.5, maxR),
          existingDataset: dataset,
        });
        onUpdateDataset(recompiled);
      }
    }
  };

  const handleFitSpan = () => {
    const availW = Math.max(760, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 180);
    const ideal = Math.max(24, Math.min(120, Math.round(availW / Math.max(1, totalSpanM))));
    setPxPerMeter(ideal);
  };

  const applyAnchoredZoom = (nextPx: number, anchorClientX?: number) => {
    const clamped = Math.max(20, Math.min(240, Math.round(nextPx)));
    if (clamped === pxPerMeterRef.current) return;
    const svgEl = svgRef.current;
    const el = scrollContainerRef.current;
    if (svgEl && el) {
      const svgRect = svgEl.getBoundingClientRect();
      const targetClientX =
        anchorClientX !== undefined
          ? anchorClientX
          : el.getBoundingClientRect().left + el.clientWidth / 2;
      const fracX = (targetClientX - svgRect.left - marginLeft) / Math.max(1, plotW);
      pendingZoomAnchorRef.current = { fracX, clientX: targetClientX };
    }
    setPxPerMeter(clamped);
  };

  useLayoutEffect(() => {
    const anchor = pendingZoomAnchorRef.current;
    const el = scrollContainerRef.current;
    const svgEl = svgRef.current;
    if (!anchor || !el || !svgEl) return;
    pendingZoomAnchorRef.current = null;
    const svgRect = svgEl.getBoundingClientRect();
    const curX = svgRect.left + marginLeft + anchor.fracX * plotW;
    el.scrollLeft = Math.max(0, el.scrollLeft + (curX - anchor.clientX));
  }, [plotW, marginLeft]);

  // Native non-passive touch pan (1 finger), pinch zoom (2 fingers) & trackpad Ctrl+wheel zoom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const touchState = {
      mode: 'none' as 'none' | 'pan' | 'pinch',
      startX: 0,
      startY: 0,
      scrollLeft: 0,
      scrollTop: 0,
      maxDist: 0,
      startDist: 0,
      startPx: 64,
    };

    const getDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const d = getDist(e.touches[0], e.touches[1]);
        touchState.mode = 'pinch';
        touchState.startDist = Math.max(10, d);
        touchState.startPx = pxPerMeterRef.current;
        touchState.maxDist = 999;
        didRecentDragRef.current = true;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        touchState.mode = 'pan';
        touchState.startX = t.clientX;
        touchState.startY = t.clientY;
        touchState.scrollLeft = el.scrollLeft;
        touchState.scrollTop = el.scrollTop;
        touchState.maxDist = 0;
        didRecentDragRef.current = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchState.mode === 'pinch' && e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const d = getDist(t1, t2);
        const midX = (t1.clientX + t2.clientX) / 2;
        const nextPx = Math.max(
          20,
          Math.min(240, Math.round(touchState.startPx * (d / touchState.startDist)))
        );
        const svgEl = svgRef.current;
        if (svgEl && nextPx !== pxPerMeterRef.current) {
          const svgRect = svgEl.getBoundingClientRect();
          const curPlotW = Math.max(680, Math.round(totalSpanM * pxPerMeterRef.current));
          pendingZoomAnchorRef.current = {
            fracX: (midX - svgRect.left - marginLeft) / Math.max(1, curPlotW),
            clientX: midX,
          };
          setPxPerMeter(nextPx);
        }
      } else if (touchState.mode === 'pan' && e.touches.length === 1) {
        const t = e.touches[0];
        const dx = t.clientX - touchState.startX;
        const dy = t.clientY - touchState.startY;
        const dist = Math.hypot(dx, dy);
        if (dist > touchState.maxDist) touchState.maxDist = dist;
        if (touchState.maxDist > 5) {
          e.preventDefault();
          didRecentDragRef.current = true;
          el.scrollLeft = Math.max(0, touchState.scrollLeft - dx);
          el.scrollTop = Math.max(0, touchState.scrollTop - dy);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        touchState.mode = 'pan';
        touchState.startX = t.clientX;
        touchState.startY = t.clientY;
        touchState.scrollLeft = el.scrollLeft;
        touchState.scrollTop = el.scrollTop;
      } else if (e.touches.length === 0) {
        if (touchState.maxDist > 6) {
          setTimeout(() => {
            didRecentDragRef.current = false;
          }, 90);
        } else {
          didRecentDragRef.current = false;
        }
        touchState.mode = 'none';
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextPx = Math.max(20, Math.min(240, Math.round(pxPerMeterRef.current * factor)));
      const svgEl = svgRef.current;
      if (svgEl && nextPx !== pxPerMeterRef.current) {
        const svgRect = svgEl.getBoundingClientRect();
        const curPlotW = Math.max(680, Math.round(totalSpanM * pxPerMeterRef.current));
        pendingZoomAnchorRef.current = {
          fracX: (e.clientX - svgRect.left - marginLeft) / Math.max(1, curPlotW),
          clientX: e.clientX,
        };
        setPxPerMeter(nextPx);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [totalSpanM, marginLeft]);

  // Desktop mouse drag-to-pan across strip canvas
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const p = mousePanRef.current;
      const el = scrollContainerRef.current;
      if (!p.active || !el) return;
      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;
      const dist = Math.hypot(dx, dy);
      if (dist > p.maxDist) p.maxDist = dist;
      if (p.maxDist > 5) {
        didRecentDragRef.current = true;
      }
      el.scrollLeft = Math.max(0, p.scrollLeft - dx);
      el.scrollTop = Math.max(0, p.scrollTop - dy);
    };
    const handleMouseUp = () => {
      if (!mousePanRef.current.active) return;
      const moved = mousePanRef.current.maxDist > 6;
      mousePanRef.current.active = false;
      setIsDraggingPan(false);
      if (moved) {
        setTimeout(() => {
          didRecentDragRef.current = false;
        }, 90);
      } else {
        didRecentDragRef.current = false;
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Helper to render one panel of one logged pull in horizontal orientation
  // Exact 1:1 fidelity to FieldUnfoldedMonochromeSketchSvg rotated 90° clockwise:
  //   X = Start (fromRd) -> Face (toRd)
  //   Y = Left INV -> Left SPL -> Crown -> Right SPL -> Right INV (or Shaft 0° -> 360°)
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
      // right_wall / shaft_sn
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

    // Include 3D plane-projection cuts when show3DPlanePreview is enabled on that round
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

    // Collect obstacles for collision-free inline joint trace labels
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
      fontSize: 7.8,
      extraObstacles: obstacles,
      panelBounds: {
        minX: xPullStart + 4,
        maxX: xPullStart + pullW - 4,
        minY: panelTopY + 4,
        maxY: panelTopY + panelH - 4,
      },
    });

    // Respect Heading & Benching clip bounds for each pull's panels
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

    const clipId = `cstrip-clip-${slotIdx}-${panel}`;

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
          {/* 1. Lithology Fills & Vein/Foliation Bands */}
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
                ? `cstrip-mask-${slotIdx}-${panel}-${st.id}`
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
          {planes.map((pl) => (
            <FieldDipSurfaceSvgElement
              key={pl.id}
              surface={pl}
              colorMode={colorMode}
              patternPrefix={patPrefix}
            />
          ))}

          {/* 3. Structural Features */}
          {features.map((feat) => (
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
            const trW = Math.max(0.95, Math.min(1.9, rawTrW * 0.45));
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
                    strokeWidth="1.35"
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
          {waters.map((wm) => (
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

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Compact Read-Only Header Bar (Zero Edit Controls) */}
      <div className="print:hidden bg-slate-900 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-bold text-white truncate">
            {dataset.projectName} — {dataset.tunnelLocationName}
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {isVerticalShaft ? 'Depth' : 'RD'} {startRd.toFixed(1)}m – {endRd.toFixed(1)}m ·{' '}
            {matchedPulls.length} Pull{matchedPulls.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setColorMode('color')}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                colorMode === 'color'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Color
            </button>
            <button
              type="button"
              onClick={() => setColorMode('bw')}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                colorMode === 'bw'
                  ? 'bg-slate-200 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              B&amp;W
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-950 border border-slate-800 px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => applyAnchoredZoom(pxPerMeter - 12)}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-300 px-1">
              {pxPerMeter} px/m
            </span>
            <button
              type="button"
              onClick={() => applyAnchoredZoom(pxPerMeter + 12)}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitSpan}
              className="px-1.5 py-0.5 rounded text-[11px] font-semibold text-amber-300 hover:bg-slate-800 cursor-pointer flex items-center gap-1"
              title="Fit full span to screen"
            >
              <Maximize2 className="w-3 h-3" />
              Fit
            </button>
          </div>

          <button
            type="button"
            onClick={handleRefreshSync}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Sync Face Logs</span>
          </button>

          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          )}

          {onPrintReport && (
            <button
              type="button"
              onClick={onPrintReport}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Pure Continuous Unfolded Face Strip Log Canvas (Drag-to-Pan + Pinch-to-Zoom) */}
      <div
        ref={scrollContainerRef}
        style={{ touchAction: 'none' }}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          const el = scrollContainerRef.current;
          if (!el) return;
          mousePanRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            scrollLeft: el.scrollLeft,
            scrollTop: el.scrollTop,
            maxDist: 0,
          };
          setIsDraggingPan(true);
        }}
        className={`flex-1 overflow-auto bg-white p-4 sm:p-6 ${
          isDraggingPan ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div className="inline-block min-w-full">
          <svg
            ref={svgRef}
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="block select-none bg-white"
          >
            {/* Define per-round exact geological patterns (keeping every round's densities, angles & alternating rocks) */}
            {matchedPulls.map((slot, slotIdx) => {
              const r = slot.round;
              const patPrefix = `cstrip-pat-${slotIdx}`;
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
                <React.Fragment key={`pats-${slot.id}-${slotIdx}`}>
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

            {/* Pure White Strip Canvas Frame */}
            <rect
              x={marginLeft}
              y={stripTopY}
              width={plotW}
              height={stripH}
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="1.6"
            />

            {/* TOP SIDE: Pull Reference Line */}
            <line
              x1={marginLeft}
              y1={stripTopY - 22}
              x2={marginLeft + plotW}
              y2={stripTopY - 22}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <text
              x={marginLeft - 10}
              y={stripTopY - 19}
              textAnchor="end"
              fontSize="10"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              PULL REF
            </text>

            {matchedPulls.map((slot, slotIdx) => {
              const x1 = rdToX(slot.fromRd);
              const x2 = rdToX(slot.toRd);
              const w = x2 - x1;
              const midX = (x1 + x2) / 2;
              const fullText = `${slot.pullLabel} (${slot.fromRd.toFixed(1)}–${slot.toRd.toFixed(1)}m)`;
              const compactText = `${slot.pullLabel}`;
              const labelStr = w >= 120 ? fullText : w >= 48 ? compactText : `P${slotIdx + 1}`;
              const isHovered = hoveredPullId === slot.id;
              return (
                <g
                  key={`top-pull-${slot.id}-${slotIdx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (didRecentDragRef.current) return;
                    setSelectedPullSlot(slot);
                  }}
                  onMouseEnter={() => setHoveredPullId(slot.id)}
                  onMouseLeave={() => setHoveredPullId((prev) => (prev === slot.id ? null : prev))}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPullSlot(slot);
                    }
                  }}
                >
                  <title>{`Click to view ${slot.pullLabel} Face, Crown & Walls Graphical Log`}</title>
                  <line
                    x1={x1}
                    y1={stripTopY - 28}
                    x2={x1}
                    y2={stripTopY}
                    stroke={isHovered ? '#0284c7' : '#0f172a'}
                    strokeWidth={isHovered ? '1.6' : '1.15'}
                  />
                  <line
                    x1={x2}
                    y1={stripTopY - 28}
                    x2={x2}
                    y2={stripTopY}
                    stroke={isHovered ? '#0284c7' : '#0f172a'}
                    strokeWidth={isHovered ? '1.6' : '1.15'}
                  />
                  {/* Interactive Pull Header Hit & Visual Tab */}
                  <rect
                    x={x1 + 2}
                    y={stripTopY - 48}
                    width={Math.max(24, w - 4)}
                    height={22}
                    rx="4"
                    fill={isHovered ? '#e0f2fe' : '#f8fafc'}
                    stroke={isHovered ? '#0284c7' : '#cbd5e1'}
                    strokeWidth={isHovered ? '1.4' : '1'}
                  />
                  <text
                    x={midX}
                    y={stripTopY - 33.5}
                    textAnchor="middle"
                    fontSize={w >= 70 ? '10.5' : '9'}
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill={isHovered ? '#0369a1' : '#0f172a'}
                  >
                    {labelStr}
                  </text>
                </g>
              );
            })}

            {/* LEFT MARGIN: Unfolded Zone Labels matching real Strip Log */}
            {faceGeom.hasLeftWall && (
              <text
                x={marginLeft - 10}
                y={leftWallTopY + leftWallH / 2 + 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft
                  ? isVerticalShaftCenterMedianPanel('left_wall', sampleRound)
                    ? '3. MEDIAN'
                    : '1. NE (0°–90°)'
                  : 'LEFT WALL'}
              </text>
            )}
            {faceGeom.hasCrown && (
              <text
                x={marginLeft - 10}
                y={crownTopY + crownH / 2 + 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft ? '2. ES (90°–180°)' : 'CROWN'}
              </text>
            )}
            {faceGeom.hasRightWall && (
              <text
                x={marginLeft - 10}
                y={rightWallTopY + rightWallH / 2 + 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                {isVerticalShaft
                  ? isVerticalShaftCenterMedianPanel('right_wall', sampleRound)
                    ? '3. MEDIAN'
                    : '3. SW (180°–270°)'
                  : 'RIGHT WALL'}
              </text>
            )}
            {hasShaftSn && (
              <text
                x={marginLeft - 10}
                y={shaftSnTopY + shaftSnH / 2 + 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
                fill="#0f172a"
              >
                4. WN (270°–360°)
              </text>
            )}

            {/* RENDER LOGGED PULL STRIPS AUTOMATICALLY BY LOCATION & PULL (UNLOGGED SPACES REMAIN EMPTY WHITE) */}
            {matchedPulls.map((slot, slotIdx) => {
              const xPullStart = rdToX(slot.fromRd);
              const xPullEnd = rdToX(slot.toRd);
              const pullW = Math.max(0, xPullEnd - xPullStart);
              const patPrefix = `cstrip-pat-${slotIdx}`;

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

                  {/* Crisp Pull Start / End Vertical Dashed Boundaries */}
                  <line
                    x1={xPullStart}
                    y1={stripTopY}
                    x2={xPullStart}
                    y2={stripTopY + stripH}
                    stroke="#475569"
                    strokeWidth="1"
                    strokeDasharray="4,3"
                  />
                  <line
                    x1={xPullEnd}
                    y1={stripTopY}
                    x2={xPullEnd}
                    y2={stripTopY + stripH}
                    stroke="#475569"
                    strokeWidth="1"
                    strokeDasharray="4,3"
                  />
                </g>
              );
            })}

            {/* Horizontal Seam / Quadrant Fold Lines (SPL, C, 90E/180S/270W) */}
            {faceGeom.hasLeftWall && faceGeom.hasCrown && (
              <>
                <line
                  x1={marginLeft - 6}
                  y1={crownTopY}
                  x2={marginLeft + plotW + 6}
                  y2={crownTopY}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  strokeDasharray="5,3"
                />
                <text
                  x={marginLeft - 10}
                  y={crownTopY + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  {isVerticalShaft ? '90°E' : 'SPL'}
                </text>
              </>
            )}

            {!isVerticalShaft && faceGeom.hasCrown && (
              <>
                <line
                  x1={marginLeft - 6}
                  y1={crownTopY + crownH / 2}
                  x2={marginLeft + plotW + 6}
                  y2={crownTopY + crownH / 2}
                  stroke="#0f172a"
                  strokeWidth="1.15"
                  strokeDasharray="6,3,2,3"
                />
                <text
                  x={marginLeft - 10}
                  y={crownTopY + crownH / 2 + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  C
                </text>
              </>
            )}

            {faceGeom.hasCrown && faceGeom.hasRightWall && (
              <>
                <line
                  x1={marginLeft - 6}
                  y1={rightWallTopY}
                  x2={marginLeft + plotW + 6}
                  y2={rightWallTopY}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  strokeDasharray="5,3"
                />
                <text
                  x={marginLeft - 10}
                  y={rightWallTopY + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  {isVerticalShaft ? '180°S' : 'SPL'}
                </text>
              </>
            )}

            {faceGeom.hasRightWall && hasShaftSn && (
              <>
                <line
                  x1={marginLeft - 6}
                  y1={shaftSnTopY}
                  x2={marginLeft + plotW + 6}
                  y2={shaftSnTopY}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  strokeDasharray="5,3"
                />
                <text
                  x={marginLeft - 10}
                  y={shaftSnTopY + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  270°W
                </text>
              </>
            )}

            {/* Outer Strip Border Frame on top of seam lines */}
            <rect
              x={marginLeft}
              y={stripTopY}
              width={plotW}
              height={stripH}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.6"
            />

            {/* BOTTOM SIDE: Each 1-Meter Reference Line */}
            <line
              x1={marginLeft}
              y1={stripTopY + stripH + 18}
              x2={marginLeft + plotW}
              y2={stripTopY + stripH + 18}
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <text
              x={marginLeft - 10}
              y={stripTopY + stripH + 22}
              textAnchor="end"
              fontSize="10"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              {isVerticalShaft ? 'DEPTH (m)' : 'METER (m)'}
            </text>

            {meterTicks.map((m) => {
              const tx = rdToX(m);
              return (
                <g key={`bot-m-${m}`}>
                  <line
                    x1={tx}
                    y1={stripTopY + stripH}
                    x2={tx}
                    y2={stripTopY + stripH + 23}
                    stroke="#0f172a"
                    strokeWidth="1.15"
                  />
                  <text
                    x={tx}
                    y={stripTopY + stripH + 36}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill="#0f172a"
                  >
                    {m}m
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <ContinuousPullFaceLogModal
        isOpen={Boolean(selectedPullSlot)}
        onClose={() => setSelectedPullSlot(null)}
        projectName={dataset.projectName}
        locationItem={locationItem}
        rememberedRocks={rememberedRocks}
        slot={selectedPullSlot}
        initialColorMode={colorMode}
      />
    </div>
  );
};
