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
  ContinuousTunnelStripDataset,
  getUnifiedContinuousProjectsAndLocations,
  compileContinuousDatasetFromFieldAndSavedRecords,
} from '../engine/continuous3DStripEngine';
import { SavedProjectRecord } from '../types/tunnel';
import { isVerticalShaftCenterMedianPanel } from '../engine/verticalShaftEngine';
import {
  ContinuousStripSvgInterior,
  ContinuousStripSvgPatterns,
  MatchedPullSlot,
  resolveContinuousStripSourceData,
} from './ContinuousStripSvgContent';

export interface ContinuousReadOnlyStripLogViewProps {
  dataset: ContinuousTunnelStripDataset;
  savedProjects?: SavedProjectRecord[];
  onUpdateDataset?: (updated: ContinuousTunnelStripDataset) => void;
  onExportPdf?: () => void;
  onPrintReport?: () => void;
}

export const ContinuousReadOnlyStripLogView: React.FC<ContinuousReadOnlyStripLogViewProps> = ({
  dataset,
  savedProjects = [],
  onUpdateDataset,
  onExportPdf,
  onPrintReport,
}) => {
  const [colorMode, setColorMode] = useState<'color' | 'bw'>('color');
  const [viewTransform, setViewTransform] = useState<{
    zoom: number;
    panX: number;
    panY: number;
  }>({ zoom: 1, panX: 16, panY: 16 });
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [selectedPullSlot, setSelectedPullSlot] = useState<ContinuousPullFaceSlot | null>(null);
  const [hoveredPullId, setHoveredPullId] = useState<string | null>(null);
  const [isDraggingPan, setIsDraggingPan] = useState<boolean>(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewTransformRef = useRef(viewTransform);
  viewTransformRef.current = viewTransform;
  const didInitFitRef = useRef<string | null>(null);

  const didRecentDragRef = useRef<boolean>(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const singleDragRef = useRef<{
    pointerId: number;
    prevX: number;
    prevY: number;
    totalDist: number;
  } | null>(null);
  const pinchStateRef = useRef<{
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
  } | null>(null);

  // Listen for live updates from local storage if user logged another face in the background
  useEffect(() => {
    const handleStorage = () => setRefreshTick((v) => v + 1);
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isShaft = dataset.excavationMode === 'SHAFT';

  // Pull real FieldTunnelLocationItem + FieldExcavationRound[] straight from Underground Face Mapping store
  const stripSourceData = useMemo(
    () => resolveContinuousStripSourceData(dataset),
    [dataset, refreshTick]
  );
  const {
    locationItem,
    matchedPulls,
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
  } = stripSourceData;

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

  // SVG Layout geometry:
  // Top side = Pull Reference Line
  // Middle = Unfolded Continuous Strip (Left -> Right = fromRd -> toRd, Top -> Bottom = Perimeter)
  // Bottom side = Each 1-meter Reference Line
  const marginLeft = 108;
  const marginRight = 36;
  const stripTopY = 58;
  const stripBottomPad = 52;
  const basePxPerM = 64;
  const perimPxPerM = 36;
  const stripH = Math.round(totalPerimM * perimPxPerM);
  const plotW = Math.max(680, Math.round(totalSpanM * basePxPerM));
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

  const clampViewPan = (panX: number, panY: number, zoom: number) => {
    const el = scrollContainerRef.current;
    const cw = el?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const ch = el?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 700);
    const minVisible = 72;
    const scaledW = svgW * zoom;
    const scaledH = svgH * zoom;
    const minX = minVisible - scaledW;
    const maxX = cw - minVisible;
    const minY = minVisible - scaledH;
    const maxY = ch - minVisible;
    return {
      panX: Math.max(minX, Math.min(maxX, panX)),
      panY: Math.max(minY, Math.min(maxY, panY)),
    };
  };

  const handleFitSpan = () => {
    const el = scrollContainerRef.current;
    const cw = el?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth - 64 : 1100);
    const ch = el?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight - 200 : 560);
    const fitZoom = Math.max(
      0.1,
      Math.min(2.5, Math.min((cw - 32) / Math.max(1, svgW), (ch - 32) / Math.max(1, svgH)))
    );
    const panX = (cw - svgW * fitZoom) / 2;
    const panY = (ch - svgH * fitZoom) / 2;
    setViewTransform({ zoom: Number(fitZoom.toFixed(4)), panX, panY });
  };

  // Auto-fit on first mount or dataset change
  useLayoutEffect(() => {
    const key = `${dataset.id}-${svgW}-${svgH}`;
    if (didInitFitRef.current === key) return;
    const el = scrollContainerRef.current;
    if (!el || el.clientWidth <= 0 || el.clientHeight <= 0) return;
    didInitFitRef.current = key;
    handleFitSpan();
  }, [dataset.id, svgW, svgH]);

  const applyAnchoredZoom = (
    nextZoomRaw: number,
    anchorClientX?: number,
    anchorClientY?: number,
    deltaPanX = 0,
    deltaPanY = 0
  ) => {
    const el = scrollContainerRef.current;
    const rect = el?.getBoundingClientRect();
    const prev = viewTransformRef.current;
    const nextZoom = Math.max(0.1, Math.min(6.0, Number(nextZoomRaw.toFixed(4))));

    const cx =
      anchorClientX !== undefined && rect
        ? anchorClientX - rect.left
        : (rect?.width || 800) / 2;
    const cy =
      anchorClientY !== undefined && rect
        ? anchorClientY - rect.top
        : (rect?.height || 500) / 2;

    const worldX = (cx - prev.panX) / Math.max(0.05, prev.zoom);
    const worldY = (cy - prev.panY) / Math.max(0.05, prev.zoom);
    const rawPanX = cx - worldX * nextZoom + deltaPanX;
    const rawPanY = cy - worldY * nextZoom + deltaPanY;
    const clamped = clampViewPan(rawPanX, rawPanY, nextZoom);
    const nextState = { zoom: nextZoom, panX: clamped.panX, panY: clamped.panY };
    viewTransformRef.current = nextState;
    setViewTransform(nextState);
  };

  // Non-passive mouse wheel & trackpad pinch-zoom anchored at cursor
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.shiftKey || (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2)) {
        const prev = viewTransformRef.current;
        const dx = e.shiftKey && e.deltaX === 0 ? -e.deltaY : -e.deltaX;
        const dy = e.shiftKey ? 0 : -e.deltaY;
        const clamped = clampViewPan(prev.panX + dx, prev.panY + dy, prev.zoom);
        const nextState = { ...prev, panX: clamped.panX, panY: clamped.panY };
        viewTransformRef.current = nextState;
        setViewTransform(nextState);
        return;
      }

      const factor =
        e.ctrlKey || e.metaKey
          ? Math.exp(-e.deltaY * 0.012)
          : e.deltaY < 0
          ? 1.14
          : 1 / 1.14;
      applyAnchoredZoom(viewTransformRef.current.zoom * factor, e.clientX, e.clientY);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [svgW, svgH]);

  // Unified window-level Pointer Events for 1-finger move, 2-finger pinch-zoom + move, and mouse drag
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size >= 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const currDist = Math.max(8, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const currMidX = (p1.x + p2.x) / 2;
        const currMidY = (p1.y + p2.y) / 2;
        const ps = pinchStateRef.current;

        const factor = currDist / Math.max(8, ps.prevDist);
        const deltaPanX = currMidX - ps.prevMidX;
        const deltaPanY = currMidY - ps.prevMidY;
        ps.prevDist = currDist;
        ps.prevMidX = currMidX;
        ps.prevMidY = currMidY;
        didRecentDragRef.current = true;

        applyAnchoredZoom(
          viewTransformRef.current.zoom * factor,
          currMidX,
          currMidY,
          deltaPanX,
          deltaPanY
        );
        return;
      }

      if (activePointersRef.current.size === 1 && singleDragRef.current?.pointerId === e.pointerId) {
        const drag = singleDragRef.current;
        const dx = e.clientX - drag.prevX;
        const dy = e.clientY - drag.prevY;
        drag.prevX = e.clientX;
        drag.prevY = e.clientY;
        drag.totalDist += Math.hypot(dx, dy);
        if (drag.totalDist > 5) {
          didRecentDragRef.current = true;
          const prev = viewTransformRef.current;
          const clamped = clampViewPan(prev.panX + dx, prev.panY + dy, prev.zoom);
          const nextState = { ...prev, panX: clamped.panX, panY: clamped.panY };
          viewTransformRef.current = nextState;
          setViewTransform(nextState);
        }
      }
    };

    const handlePointerUpOrCancel = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);

      if (activePointersRef.current.size >= 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchStateRef.current = {
          prevDist: Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          prevMidX: (pts[0].x + pts[1].x) / 2,
          prevMidY: (pts[0].y + pts[1].y) / 2,
        };
      } else if (activePointersRef.current.size === 1) {
        pinchStateRef.current = null;
        const [remId, remPos] = Array.from(activePointersRef.current.entries())[0];
        singleDragRef.current = {
          pointerId: remId,
          prevX: remPos.x,
          prevY: remPos.y,
          totalDist: 10,
        };
      } else {
        pinchStateRef.current = null;
        const wasDrag = didRecentDragRef.current;
        singleDragRef.current = null;
        setIsDraggingPan(false);
        if (wasDrag) {
          setTimeout(() => {
            didRecentDragRef.current = false;
          }, 90);
        } else {
          didRecentDragRef.current = false;
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUpOrCancel);
    window.addEventListener('pointercancel', handlePointerUpOrCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUpOrCancel);
      window.removeEventListener('pointercancel', handlePointerUpOrCancel);
    };
  }, [svgW, svgH]);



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
              onClick={() => applyAnchoredZoom(viewTransform.zoom * 0.8)}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-300 px-1 min-w-11 text-center">
              {Math.round(viewTransform.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => applyAnchoredZoom(viewTransform.zoom * 1.25)}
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

      {/* Interactive Continuous Unfolded Face Strip Log Viewport (Drag-to-Move + 2-Finger Pinch-Zoom & Move) */}
      <div
        ref={scrollContainerRef}
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

          if (activePointersRef.current.size >= 2) {
            const pts = Array.from(activePointersRef.current.values());
            pinchStateRef.current = {
              prevDist: Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
              prevMidX: (pts[0].x + pts[1].x) / 2,
              prevMidY: (pts[0].y + pts[1].y) / 2,
            };
            singleDragRef.current = null;
            didRecentDragRef.current = true;
            setIsDraggingPan(true);
          } else {
            singleDragRef.current = {
              pointerId: e.pointerId,
              prevX: e.clientX,
              prevY: e.clientY,
              totalDist: 0,
            };
            didRecentDragRef.current = false;
            setIsDraggingPan(true);
          }
        }}
        className={`flex-1 relative overflow-hidden bg-slate-100 select-none ${
          isDraggingPan ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `translate3d(${viewTransform.panX.toFixed(1)}px, ${viewTransform.panY.toFixed(1)}px, 0)`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0 will-change-transform"
        >
          <svg
            ref={svgRef}
            width={Math.round(svgW * viewTransform.zoom)}
            height={Math.round(svgH * viewTransform.zoom)}
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="block select-none bg-white shadow-md border border-slate-300"
          >
            {/* Define per-round exact geological patterns (keeping every round's densities, angles & alternating rocks) */}
            <ContinuousStripSvgPatterns
              patIdPrefix="cstrip"
              sourceData={stripSourceData}
              colorMode={colorMode}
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

            {/* Shared Continuous Unfolded Strip Log Interior (Lithology, Patterns, Dip Planes, Features, Joints, Water, Seam Lines) */}
            <ContinuousStripSvgInterior
              dataset={dataset}
              sourceData={stripSourceData}
              originX={marginLeft}
              originY={stripTopY}
              plotW={plotW}
              stripH={stripH}
              svgH={svgH}
              startRd={startRd}
              endRd={endRd}
              colorMode={colorMode}
              patIdPrefix="cstrip"
              showZoneSeamLabels={true}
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
