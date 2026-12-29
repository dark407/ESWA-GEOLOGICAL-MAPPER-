import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Printer,
  Box,
  Layers,
  FolderGit2,
  CheckCircle2,
  FileText,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Download,
  Upload,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Compass,
} from 'lucide-react';
import {
  exportContinuousTunnelLogAsA3Pdf,
} from '../engine/fieldMappingEngine';
import { triggerSafeBlobDownload } from '../engine/safeDownload';
import { SavedProjectRecord } from '../types/tunnel';
import {
  ContinuousTunnelStripDataset,
  loadAllContinuousStripDatasets,
  saveAllContinuousStripDatasets,
  getUnifiedContinuousProjectsAndLocations,
  compileContinuousDatasetFromFieldAndSavedRecords,
  computeContinuous3DJointInspectionSchedule,
  exportContinuousStripToDXF,
  resolveStripTraceColor,
  syncStripTraceEditToFieldMappingStore,
  UnifiedContinuousProjectItem,
  UnifiedContinuousLocationItem,
} from '../engine/continuous3DStripEngine';
import { ContinuousTunnel3DCanvas } from './ContinuousTunnel3DCanvas';
import { ContinuousReadOnlyStripLogView } from './ContinuousReadOnlyStripLogView';
import {
  ContinuousStripSvgInterior,
  ContinuousStripSvgPatterns,
  resolveContinuousStripSourceData,
} from './ContinuousStripSvgContent';
import { isVerticalShaftCenterMedianPanel } from '../engine/verticalShaftEngine';
import { AdvanceStretchAnalysisModal } from './AdvanceStretchAnalysisModal';

export interface A3ContinuousTunnelLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset?: ContinuousTunnelStripDataset;
  onUpdateDataset?: (updated: ContinuousTunnelStripDataset) => void;
  initialCadOpen?: boolean;
  userDeviceId?: string;
  userEmail?: string;
  savedProjects?: SavedProjectRecord[];
  initialDatasetId?: string;
}

export const A3ContinuousTunnelLogModal: React.FC<A3ContinuousTunnelLogModalProps> = ({
  isOpen,
  onClose,
  dataset: propDataset,
  onUpdateDataset,
  initialCadOpen = false,
  savedProjects = [],
  initialDatasetId,
}) => {
  // 4-Stage Streamlined Pipeline State:
  // 1 = Setup & Range Sync | 2 = Continuous Strip Log | 3 = 3D Joint Inspection | 4 = Final A3 Report
  const [activeWizardStage, setActiveWizardStage] = useState<1 | 2 | 3 | 4>(
    initialCadOpen ? 2 : 4
  );
  const wizardStageHistoryRef = useRef<Array<1 | 2 | 3 | 4>>([]);
  const prevWizardStageRef = useRef<1 | 2 | 3 | 4>(initialCadOpen ? 2 : 4);
  const isPoppingWizardStageRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      const startStage = initialCadOpen ? 2 : 4;
      wizardStageHistoryRef.current = [];
      isPoppingWizardStageRef.current = true;
      prevWizardStageRef.current = startStage;
      setActiveWizardStage(startStage);
    }
  }, [isOpen, initialCadOpen]);

  useEffect(() => {
    if (isPoppingWizardStageRef.current) {
      isPoppingWizardStageRef.current = false;
      prevWizardStageRef.current = activeWizardStage;
      return;
    }
    if (prevWizardStageRef.current !== activeWizardStage) {
      const stack = wizardStageHistoryRef.current;
      if (stack[stack.length - 1] !== prevWizardStageRef.current) {
        stack.push(prevWizardStageRef.current);
        if (stack.length > 30) stack.shift();
      }
      prevWizardStageRef.current = activeWizardStage;
    }
  }, [activeWizardStage]);

  const storedDatasets = useMemo(() => loadAllContinuousStripDatasets(), [isOpen, propDataset?.id]);

  const [localDataset, setLocalDataset] = useState<ContinuousTunnelStripDataset>(
    () =>
      propDataset ||
      storedDatasets.find((d) => d.id === initialDatasetId) ||
      storedDatasets[0]
  );

  const importJsonInputRef = useRef<HTMLInputElement | null>(null);
  const [importErrorMsg, setImportErrorMsg] = useState<string | null>(null);
  const [isAdvanceAnalyseOpen, setIsAdvanceAnalyseOpen] = useState<boolean>(false);

  useEffect(() => {
    if (propDataset) {
      setLocalDataset(propDataset);
    }
  }, [propDataset]);

  // Stage 1 inline sync state
  const [syncExcavationMode, setSyncExcavationMode] = useState<'TUNNEL' | 'SHAFT'>(
    localDataset?.excavationMode || 'TUNNEL'
  );
  const projectList = useMemo<UnifiedContinuousProjectItem[]>(
    () => getUnifiedContinuousProjectsAndLocations(syncExcavationMode, savedProjects),
    [syncExcavationMode, savedProjects, isOpen]
  );

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [syncFromRd, setSyncFromRd] = useState<number>(localDataset?.viewFromRd ?? 0);
  const [syncToRd, setSyncToRd] = useState<number>(localDataset?.viewToRd ?? 25);

  useEffect(() => {
    if (projectList.length === 0) {
      setSelectedProjectId('');
      setSelectedLocationId('');
      return;
    }
    const proj =
      projectList.find((p) => p.id === selectedProjectId) ||
      projectList.find(
        (p) => p.projectName.toLowerCase() === (localDataset?.projectName || '').toLowerCase()
      ) ||
      projectList[0];
    setSelectedProjectId(proj.id);

    const loc =
      proj.locations.find((l) => l.id === selectedLocationId) ||
      proj.locations.find(
        (l) => l.name.toLowerCase() === (localDataset?.tunnelLocationName || '').toLowerCase()
      ) ||
      proj.locations[0];
    if (loc) {
      setSelectedLocationId(loc.id);
      if (loc.rounds.length > 0) {
        const minR = Math.min(...loc.rounds.map((r) => r.fromRd));
        const maxR = Math.max(...loc.rounds.map((r) => r.toRd));
        setSyncFromRd(minR);
        setSyncToRd(Math.max(minR + 2, maxR));
        // Automatically compile/sync latest drawn traces, lithologies & water symbols when modal opens
        if (isOpen && !propDataset) {
          const autoCompiled = compileContinuousDatasetFromFieldAndSavedRecords({
            excavationMode: syncExcavationMode,
            projectItem: proj,
            locationItem: loc,
            fromRd: minR,
            toRd: Math.max(minR + 2, maxR),
            existingDataset: localDataset,
          });
          setLocalDataset(autoCompiled);
        }
      }
    }
  }, [syncExcavationMode, projectList, isOpen]);

  const activeSyncProject = useMemo<UnifiedContinuousProjectItem | null>(
    () => projectList.find((p) => p.id === selectedProjectId) || projectList[0] || null,
    [projectList, selectedProjectId]
  );

  const activeSyncLocation = useMemo<UnifiedContinuousLocationItem | null>(
    () =>
      activeSyncProject?.locations.find((l) => l.id === selectedLocationId) ||
      activeSyncProject?.locations[0] ||
      null,
    [activeSyncProject, selectedLocationId]
  );

  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const stripSvgRef = useRef<SVGSVGElement | null>(null);

  // Build active dataset
  const dataset = useMemo<ContinuousTunnelStripDataset>(() => {
    return localDataset;
  }, [localDataset]);

  const stripSourceData = useMemo(
    () => (dataset ? resolveContinuousStripSourceData(dataset) : null),
    [dataset]
  );

  // Derived 3D joint schedule for Stage 3
  const jointInspectionSchedule = useMemo(
    () => (dataset ? computeContinuous3DJointInspectionSchedule(dataset) : []),
    [dataset]
  );

  // Stage 4 Final A3 Report zoom & pan state (unified pointer pinch + drag + cursor-anchored wheel)
  const reportViewportRef = useRef<HTMLDivElement | null>(null);
  const reportSheetRef = useRef<HTMLDivElement | null>(null);
  const [reportViewTransform, setReportViewTransform] = useState<{
    zoom: number;
    panX: number;
    panY: number;
  }>({ zoom: 0.75, panX: 16, panY: 16 });
  const reportViewRef = useRef(reportViewTransform);
  reportViewRef.current = reportViewTransform;
  const reportActivePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const reportPanAnchorRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);
  const reportPinchAnchorRef = useRef<{
    initialDist: number;
    startZoom: number;
    contentAnchorX: number;
    contentAnchorY: number;
  } | null>(null);
  const [isReportPanning, setIsReportPanning] = useState(false);

  const clampReportPan = useCallback((panX: number, panY: number, zoom: number) => {
    const vp = reportViewportRef.current;
    if (!vp) return { panX, panY };
    const sheetW = reportSheetRef.current?.offsetWidth || 1480;
    const sheetH = reportSheetRef.current?.offsetHeight || 1100;
    const scaledW = sheetW * zoom;
    const scaledH = sheetH * zoom;
    const pad = 72;
    const minX = Math.min(pad, vp.clientWidth - scaledW - pad);
    const maxX = Math.max(vp.clientWidth - pad, pad);
    const minY = Math.min(pad, vp.clientHeight - scaledH - pad);
    const maxY = Math.max(vp.clientHeight - pad, pad);
    return {
      panX: Math.max(minX, Math.min(maxX, panX)),
      panY: Math.max(minY, Math.min(maxY, panY)),
    };
  }, []);

  const handleFitReportView = useCallback(() => {
    const vp = reportViewportRef.current;
    if (!vp) return;
    const sheetW = reportSheetRef.current?.offsetWidth || 1480;
    const availW = Math.max(260, vp.clientWidth - 32);
    const fitZoom = Math.max(0.22, Math.min(1.25, availW / sheetW));
    const scaledW = sheetW * fitZoom;
    const centeredX = scaledW < vp.clientWidth ? (vp.clientWidth - scaledW) / 2 : 16;
    setReportViewTransform({
      zoom: fitZoom,
      panX: centeredX,
      panY: 16,
    });
  }, []);

  const handleZoomReportAtPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number) => {
      const vp = reportViewportRef.current;
      if (!vp) return;
      const prev = reportViewRef.current;
      const nextZoom = Math.max(0.2, Math.min(4.0, nextZoomRaw));
      if (Math.abs(nextZoom - prev.zoom) < 0.0005) return;

      const rect = vp.getBoundingClientRect();
      const focalX = clientX !== undefined ? clientX - rect.left : vp.clientWidth / 2;
      const focalY = clientY !== undefined ? clientY - rect.top : vp.clientHeight / 2;

      const contentX = (focalX - prev.panX) / prev.zoom;
      const contentY = (focalY - prev.panY) / prev.zoom;

      const clamped = clampReportPan(
        focalX - contentX * nextZoom,
        focalY - contentY * nextZoom,
        nextZoom
      );
      setReportViewTransform({
        zoom: nextZoom,
        panX: clamped.panX,
        panY: clamped.panY,
      });
    },
    [clampReportPan]
  );

  // Auto-fit Stage 4 sheet when entering Stage 4
  useEffect(() => {
    if (!isOpen || activeWizardStage !== 4) return;
    const rafId = window.requestAnimationFrame(() => {
      handleFitReportView();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, activeWizardStage, handleFitReportView]);

  // Non-passive wheel zoom/pan on Stage 4 A3 Report viewport
  useEffect(() => {
    if (!isOpen || activeWizardStage !== 4) return;
    const vp = reportViewportRef.current;
    if (!vp) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = reportViewRef.current;
      if (!e.ctrlKey && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
        const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
        const shiftDx = e.shiftKey && e.deltaX === 0 ? e.deltaY : dx;
        const clamped = clampReportPan(cur.panX - shiftDx, cur.panY - dy, cur.zoom);
        setReportViewTransform((prev) => ({ ...prev, panX: clamped.panX, panY: clamped.panY }));
        return;
      }
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      handleZoomReportAtPoint(cur.zoom * zoomFactor, e.clientX, e.clientY);
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [isOpen, activeWizardStage, clampReportPan, handleZoomReportAtPoint]);

  // Unified window pointer move/up/cancel for Stage 4 pinch-zoom and drag-move
  useEffect(() => {
    if (!isOpen || activeWizardStage !== 4) {
      reportActivePointersRef.current.clear();
      reportPanAnchorRef.current = null;
      reportPinchAnchorRef.current = null;
      setIsReportPanning(false);
      return;
    }

    const onPointerMove = (e: PointerEvent) => {
      const pointers = reportActivePointersRef.current;
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size >= 2) {
        const vp = reportViewportRef.current;
        if (!vp) return;
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midClientX = (pts[0].x + pts[1].x) / 2;
        const midClientY = (pts[0].y + pts[1].y) / 2;
        const rect = vp.getBoundingClientRect();
        const midLocalX = midClientX - rect.left;
        const midLocalY = midClientY - rect.top;

        if (!reportPinchAnchorRef.current || reportPinchAnchorRef.current.initialDist < 8) {
          const cur = reportViewRef.current;
          reportPinchAnchorRef.current = {
            initialDist: Math.max(10, dist),
            startZoom: cur.zoom,
            contentAnchorX: (midLocalX - cur.panX) / cur.zoom,
            contentAnchorY: (midLocalY - cur.panY) / cur.zoom,
          };
          return;
        }

        const anchor = reportPinchAnchorRef.current;
        const nextZoom = Math.max(
          0.2,
          Math.min(4.0, anchor.startZoom * (dist / anchor.initialDist))
        );
        const clamped = clampReportPan(
          midLocalX - anchor.contentAnchorX * nextZoom,
          midLocalY - anchor.contentAnchorY * nextZoom,
          nextZoom
        );
        setReportViewTransform({
          zoom: nextZoom,
          panX: clamped.panX,
          panY: clamped.panY,
        });
        return;
      }

      if (pointers.size === 1 && reportPanAnchorRef.current?.pointerId === e.pointerId) {
        const anchor = reportPanAnchorRef.current;
        const dx = e.clientX - anchor.startX;
        const dy = e.clientY - anchor.startY;
        const curZoom = reportViewRef.current.zoom;
        const clamped = clampReportPan(anchor.origPanX + dx, anchor.origPanY + dy, curZoom);
        setReportViewTransform((prev) => ({
          ...prev,
          panX: clamped.panX,
          panY: clamped.panY,
        }));
      }
    };

    const onPointerEnd = (e: PointerEvent) => {
      const pointers = reportActivePointersRef.current;
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);

      if (pointers.size >= 2) {
        const vp = reportViewportRef.current;
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (vp && dist >= 8) {
          const rect = vp.getBoundingClientRect();
          const midLocalX = (pts[0].x + pts[1].x) / 2 - rect.left;
          const midLocalY = (pts[0].y + pts[1].y) / 2 - rect.top;
          const cur = reportViewRef.current;
          reportPinchAnchorRef.current = {
            initialDist: dist,
            startZoom: cur.zoom,
            contentAnchorX: (midLocalX - cur.panX) / cur.zoom,
            contentAnchorY: (midLocalY - cur.panY) / cur.zoom,
          };
        } else {
          reportPinchAnchorRef.current = null;
        }
        return;
      }

      reportPinchAnchorRef.current = null;
      if (pointers.size === 1) {
        const [remId, remPos] = Array.from(pointers.entries())[0];
        const cur = reportViewRef.current;
        reportPanAnchorRef.current = {
          pointerId: remId,
          startX: remPos.x,
          startY: remPos.y,
          origPanX: cur.panX,
          origPanY: cur.panY,
        };
        setIsReportPanning(true);
      } else {
        reportPanAnchorRef.current = null;
        setIsReportPanning(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [isOpen, activeWizardStage, clampReportPan]);

  const handleReportPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    const targetEl = e.target as HTMLElement | null;
    if (
      reportActivePointersRef.current.size === 0 &&
      targetEl?.closest('input, textarea, select, button, a, label')
    ) {
      return;
    }

    const pointers = reportActivePointersRef.current;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      const vp = reportViewportRef.current;
      if (!vp) return;
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = vp.getBoundingClientRect();
      const midLocalX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midLocalY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const cur = reportViewRef.current;
      reportPinchAnchorRef.current =
        dist >= 8
          ? {
              initialDist: dist,
              startZoom: cur.zoom,
              contentAnchorX: (midLocalX - cur.panX) / cur.zoom,
              contentAnchorY: (midLocalY - cur.panY) / cur.zoom,
            }
          : null;
      reportPanAnchorRef.current = null;
      setIsReportPanning(true);
      return;
    }

    const cur = reportViewRef.current;
    reportPinchAnchorRef.current = null;
    reportPanAnchorRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: cur.panX,
      origPanY: cur.panY,
    };
    setIsReportPanning(true);
  }, []);

  if (!isOpen || !dataset) return null;

  const isShaft = dataset.excavationMode === 'SHAFT';
  const startRd = dataset.viewFromRd ?? 0;
  const endRd = dataset.viewToRd ?? 30;
  const totalRdLength = Math.max(1, endRd - startRd);

  // Match exact ESWA CAD canvas perimeter & zone dimensions
  const leftWallArcM = dataset.leftWallArcLengthM || dataset.leftWallHeightM || 3.75;
  const crownArcM = dataset.crownArcLengthM || dataset.crownWidthM || 7.5;
  const rightWallArcM = dataset.rightWallArcLengthM || dataset.rightWallHeightM || 3.75;
  const shaftQuadArcM = dataset.shaftQuadrantArcLengthM || leftWallArcM;
  const totalUnrolledWidthM = isShaft
    ? shaftQuadArcM * 4
    : (dataset.upperZoneWidthM || 0) + (dataset.lowerZoneWidthM || 0) ||
      leftWallArcM + crownArcM + rightWallArcM;

  const reportTotalPerimM = stripSourceData?.totalPerimM || totalUnrolledWidthM;
  const reportFaceGeom = stripSourceData?.faceGeom;
  const reportHasLeft = reportFaceGeom ? reportFaceGeom.hasLeftWall : true;
  const reportHasCrown = reportFaceGeom ? reportFaceGeom.hasCrown : true;
  const reportHasRight = reportFaceGeom ? reportFaceGeom.hasRightWall : true;
  const reportHasShaftSn = Boolean(stripSourceData?.hasShaftSn);

  // SVG coordinate system for the 2D unrolled strip chart in Stage 4 (Final A3 Report)
  const svgW = 1100;
  const padL = 96;
  const padR = 24;
  const padT = 36;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = Math.max(210, Math.min(340, Math.round(reportTotalPerimM * 17)));
  const svgH = padT + plotH + padB;

  const rdToX = (rd: number) => padL + ((rd - startRd) / totalRdLength) * plotW;

  const rLeftLenM = stripSourceData ? stripSourceData.leftWallLenM : leftWallArcM;
  const rCrownLenM = stripSourceData ? stripSourceData.crownLenM : crownArcM;
  const rRightLenM = stripSourceData ? stripSourceData.rightWallLenM : rightWallArcM;
  const rShaftSnLenM = stripSourceData ? stripSourceData.shaftSnLenM : 0;

  const leftWallH = (rLeftLenM / reportTotalPerimM) * plotH;
  const crownH = (rCrownLenM / reportTotalPerimM) * plotH;
  const rightWallH = (rRightLenM / reportTotalPerimM) * plotH;
  const shaftSnH = (rShaftSnLenM / reportTotalPerimM) * plotH;

  const leftWallTopY = padT;
  const crownTopY = leftWallTopY + leftWallH;
  const rightWallTopY = crownTopY + crownH;
  const shaftSnTopY = rightWallTopY + rightWallH;

  const handleSaveCadEdits = (updated: ContinuousTunnelStripDataset) => {
    setLocalDataset(updated);
    if (onUpdateDataset) {
      onUpdateDataset(updated);
    }
    const all = loadAllContinuousStripDatasets();
    const idx = all.findIndex((d) => d.id === updated.id);
    if (idx >= 0) all[idx] = updated;
    else all.unshift(updated);
    saveAllContinuousStripDatasets(all);
  };

  const handleSyncRangeInStage1 = () => {
    const fallbackProject: UnifiedContinuousProjectItem = activeSyncProject || {
      id: `proj-${syncExcavationMode.toLowerCase()}-default`,
      projectName: dataset.projectName || 'NATM Project',
      clientName: dataset.clientName || 'Client',
      contractorName: dataset.contractorName || 'Contractor',
      excavationMode: syncExcavationMode,
      locations: [],
    };
    const fallbackLocation: UnifiedContinuousLocationItem = activeSyncLocation || {
      id: `loc-${syncExcavationMode.toLowerCase()}-default`,
      name: dataset.tunnelLocationName || 'Main Heading',
      excavationMode: syncExcavationMode,
      diameterWidthM: dataset.tunnelDiameterWidthM || 8.0,
      heightM: dataset.tunnelArchHeightM || 6.0,
      driveAzimuthDeg: 45,
      overburdenDepthM: dataset.overburdenDepthM || 110,
      rounds: [],
    };

    const compiled = compileContinuousDatasetFromFieldAndSavedRecords({
      excavationMode: syncExcavationMode,
      projectItem: fallbackProject,
      locationItem: fallbackLocation,
      fromRd: Math.min(syncFromRd, syncToRd),
      toRd: Math.max(syncFromRd + 0.5, syncToRd),
      existingDataset: dataset,
    });
    handleSaveCadEdits(compiled);
    setActiveWizardStage(2);
  };

  const wizardSteps: Array<{
    stage: 1 | 2 | 3 | 4;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      stage: 1,
      title: '1. Setup & RD Sync',
      subtitle: isShaft ? 'Shaft Mode & Depth' : 'Tunnel Mode & RD',
      icon: <FolderGit2 className="w-3.5 h-3.5" />,
    },
    {
      stage: 2,
      title: '2. Continuous Strip Log',
      subtitle: 'Auto-Synced Face Strips',
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      stage: 3,
      title: '3. 3D Joint Inspect',
      subtitle: 'Planes & 3D Wedges',
      icon: <Box className="w-3.5 h-3.5" />,
    },
    {
      stage: 4,
      title: '4. Final A3 Report',
      subtitle: 'ISO A3 Engineering Sheet',
      icon: <FileText className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-[150] bg-slate-950/95 backdrop-blur-md flex flex-col overflow-hidden">
      {/* Top Unified 6-Stage Pipeline Bar (Hidden when printing) */}
      <div className="print:hidden bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex flex-col gap-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const prevStage = wizardStageHistoryRef.current.pop();
                if (prevStage && prevStage !== activeWizardStage) {
                  isPoppingWizardStageRef.current = true;
                  setActiveWizardStage(prevStage);
                  return;
                }
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-700 cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
              title="Return to previous stage or window"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Back</span>
            </button>
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black uppercase tracking-wider text-white">
                  Over NATM — Continuous 3D Logging &amp; Engineering Pipeline
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                    isShaft
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  }`}
                >
                  {isShaft
                    ? `VERTICAL SHAFT (${
                        dataset.shaftSubMode && dataset.shaftSubMode !== 'FULL_CIRCLE'
                          ? `Half-Circle • Median ${(dataset.shaftCenterMedianStatus || 'closed').toUpperCase()}`
                          : 'Full 360° Circle'
                      })`
                    : 'HORIZONTAL / INCLINED TUNNEL'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {dataset.projectName} • {dataset.tunnelLocationName} •{' '}
                {isShaft ? 'Depth' : 'RD'} {startRd.toFixed(1)}m to {endRd.toFixed(1)}m (
                {dataset.pulls.filter((p) => p.status === 'MAPPED').length} Mapped Rounds,{' '}
                {dataset.pulls.filter((p) => p.status === 'MISSING_GAP').length} Unlogged Gaps)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active Dataset Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Active Log:</span>
              <select
                value={dataset.id}
                onChange={(e) => {
                  const found = storedDatasets.find((d) => d.id === e.target.value);
                  if (found) {
                    setLocalDataset(found);
                    if (onUpdateDataset) onUpdateDataset(found);
                    setSelectedTraceId(null);
                  }
                }}
                className="bg-transparent text-xs font-bold text-amber-300 focus:outline-none cursor-pointer max-w-[260px] truncate"
              >
                {[dataset, ...storedDatasets.filter((d) => d.id !== dataset.id)].map((d) => (
                  <option key={d.id} value={d.id} className="bg-slate-900 text-white">
                    [{d.excavationMode === 'SHAFT' ? 'SHAFT' : 'TUNNEL'}] {d.projectName} —{' '}
                    {d.tunnelLocationName} ({d.viewFromRd}–{d.viewToRd}m)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setIsAdvanceAnalyseOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow transition-all cursor-pointer whitespace-nowrap"
              title="Open 3D Multi-Tunnel Stretch & Joint Projection Advance Analyse"
            >
              <Compass className="w-3.5 h-3.5" />
              Advance Analyse
            </button>

            <button
              onClick={() => {
                if (activeSyncProject && activeSyncLocation) {
                  const minR =
                    activeSyncLocation.rounds.length > 0
                      ? Math.min(...activeSyncLocation.rounds.map((r) => r.fromRd))
                      : syncFromRd;
                  const maxR =
                    activeSyncLocation.rounds.length > 0
                      ? Math.max(...activeSyncLocation.rounds.map((r) => r.toRd))
                      : syncToRd;
                  const compiled = compileContinuousDatasetFromFieldAndSavedRecords({
                    excavationMode: syncExcavationMode,
                    projectItem: activeSyncProject,
                    locationItem: activeSyncLocation,
                    fromRd: Math.min(minR, maxR),
                    toRd: Math.max(minR + 0.5, maxR),
                    existingDataset: dataset,
                  });
                  handleSaveCadEdits(compiled);
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 text-xs font-bold transition-all cursor-pointer"
              title="Re-sync all drawn joint traces, lithology zones, faults & water symbols from Underground Face Mapping"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Drawn Strip Log
            </button>

            <button
              onClick={() => {
                const dxfContent = exportContinuousStripToDXF(dataset);
                const blob = new Blob([dxfContent], { type: 'application/dxf' });
                triggerSafeBlobDownload(
                  blob,
                  `${(dataset.projectName || 'Project').replace(/\s+/g, '_')}_${(dataset.tunnelLocationName || 'Tunnel').replace(/\s+/g, '_')}_RD_${dataset.viewFromRd}_${dataset.viewToRd}m.dxf`
                );
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition-all cursor-pointer"
              title="Export Continuous Strip Log as AutoCAD DXF"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              Export DXF
            </button>

            <button
              onClick={() => {
                const jsonContent = JSON.stringify(dataset, null, 2);
                const blob = new Blob([jsonContent], { type: 'application/json' });
                triggerSafeBlobDownload(
                  blob,
                  `${(dataset.projectName || 'Project').replace(/\s+/g, '_')}_${(dataset.tunnelLocationName || 'Tunnel').replace(/\s+/g, '_')}_3D_Log.json`
                );
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition-all cursor-pointer"
              title="Export Continuous 3D Log Dataset as JSON"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              Export JSON
            </button>

            <button
              onClick={() => importJsonInputRef.current?.click()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition-all cursor-pointer"
              title="Import Continuous 3D Log Dataset from JSON"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              Import JSON
            </button>
            <input
              ref={importJsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setImportErrorMsg(null);
                const reader = new FileReader();
                reader.onload = (ev) => {
                  try {
                    const parsed = JSON.parse(String(ev.target?.result || ''));
                    const candidate: ContinuousTunnelStripDataset | null =
                      parsed && Array.isArray(parsed.pulls) && Array.isArray(parsed.traces)
                        ? parsed
                        : parsed?.dataset && Array.isArray(parsed.dataset.pulls)
                        ? parsed.dataset
                        : null;
                    if (candidate) {
                      const imported: ContinuousTunnelStripDataset = {
                        ...candidate,
                        id: candidate.id || `imported-ds-${Date.now()}`,
                        updatedAt: new Date().toISOString(),
                      };
                      handleSaveCadEdits(imported);
                    } else {
                      setImportErrorMsg('Selected JSON file is missing required pulls/traces strip dataset.');
                    }
                  } catch {
                    setImportErrorMsg('Unable to parse JSON file. Please choose a valid ESWA 3D Log JSON.');
                  }
                };
                reader.readAsText(file);
              }}
            />

            <button
              onClick={() => exportContinuousTunnelLogAsA3Pdf(dataset)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow transition-all cursor-pointer"
              title="Download standalone 400-DPI ISO A3 Landscape PDF file"
            >
              <Download className="w-4 h-4" />
              Download A3 PDF (400 DPI)
            </button>
            <button
              onClick={() => {
                if (activeWizardStage !== 4) {
                  setActiveWizardStage(4);
                  setTimeout(() => window.print(), 250);
                } else {
                  window.print();
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print A3 Landscape PDF
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/80 text-slate-400 hover:text-rose-300 border border-slate-700 transition-colors cursor-pointer"
              title="Close Continuous 3D Logging Pipeline"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {importErrorMsg && (
          <div className="mt-1 px-3 py-1.5 rounded-lg bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs flex items-center justify-between">
            <span>{importErrorMsg}</span>
            <button
              type="button"
              onClick={() => setImportErrorMsg(null)}
              className="text-rose-300 hover:text-white font-bold ml-3 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* 4-Step Wizard Navigation Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 pt-1">
          {wizardSteps.map((s) => {
            const isActive = activeWizardStage === s.stage;
            const isCompleted = activeWizardStage > s.stage;
            return (
              <button
                key={s.stage}
                onClick={() => setActiveWizardStage(s.stage)}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-sm'
                    : isCompleted
                    ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-300 hover:bg-slate-800'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`p-1 rounded ${
                      isActive
                        ? 'bg-amber-500 text-slate-950'
                        : isCompleted
                        ? 'bg-emerald-600/30 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {s.icon}
                  </div>
                  <div className="truncate">
                    <div className="text-[11px] font-black leading-tight truncate">{s.title}</div>
                    <div className="text-[9px] opacity-75 truncate">{s.subtitle}</div>
                  </div>
                </div>
                {isCompleted && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 ml-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================================
          STAGE 1: EXCAVATION MODE, PROJECT, LOCATION & RD / DEPTH RANGE SYNC
         ============================================================================ */}
      {activeWizardStage === 1 && (
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100">
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                    Stage 1 of 4 • Underground Face Mapping Synchronization
                  </span>
                  <h3 className="text-lg font-black text-white mt-0.5">
                    Select Excavation Mode, Project, Location &amp; Target{' '}
                    {syncExcavationMode === 'SHAFT' ? 'Depth' : 'Chainage (RD)'} Range
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Directly syncs with all logged Tunnel faces and Vertical Shaft rounds from Underground Face Mapping. Any missing RD/Depth intervals remain blank at true spatial scale.
                  </p>
                </div>

                {/* Excavation Mode Toggle */}
                <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                  <button
                    onClick={() => setSyncExcavationMode('TUNNEL')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase transition-all cursor-pointer ${
                      syncExcavationMode === 'TUNNEL'
                        ? 'bg-cyan-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Tunnel (Horizontal / Inclined)
                  </button>
                  <button
                    onClick={() => setSyncExcavationMode('SHAFT')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase transition-all cursor-pointer ${
                      syncExcavationMode === 'SHAFT'
                        ? 'bg-purple-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Vertical Shaft (Circle / Half-Circle)
                  </button>
                </div>
              </div>

              {/* Project & Location Selector + Range Pickers */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-1 bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                      1A. Project
                    </label>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => {
                        const nextProjId = e.target.value;
                        setSelectedProjectId(nextProjId);
                        const pObj = projectList.find((p) => p.id === nextProjId);
                        const firstLoc = pObj?.locations[0];
                        if (firstLoc) {
                          setSelectedLocationId(firstLoc.id);
                          if (firstLoc.rounds.length > 0) {
                            setSyncFromRd(Math.min(...firstLoc.rounds.map((r) => r.fromRd)));
                            setSyncToRd(Math.max(...firstLoc.rounds.map((r) => r.toRd)));
                          }
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-white"
                    >
                      {projectList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName} ({p.locations.length} loc)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                      1B. {syncExcavationMode === 'SHAFT' ? 'Shaft Location' : 'Tunnel Heading'}
                    </label>
                    <select
                      value={selectedLocationId}
                      onChange={(e) => {
                        const nextLocId = e.target.value;
                        setSelectedLocationId(nextLocId);
                        const lObj = activeSyncProject?.locations.find((l) => l.id === nextLocId);
                        if (lObj && lObj.rounds.length > 0) {
                          setSyncFromRd(Math.min(...lObj.rounds.map((r) => r.fromRd)));
                          setSyncToRd(Math.max(...lObj.rounds.map((r) => r.toRd)));
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-white"
                    >
                      {(activeSyncProject?.locations || []).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.rounds.length} logged rounds)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2 bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      2. Choose {syncExcavationMode === 'SHAFT' ? 'Shaft Depth Range (m)' : 'Chainage Range (From RD to To RD)'}
                    </label>
                    {activeSyncLocation && activeSyncLocation.rounds.length > 0 && (
                      <button
                        onClick={() => {
                          setSyncFromRd(Math.min(...activeSyncLocation.rounds.map((r) => r.fromRd)));
                          setSyncToRd(Math.max(...activeSyncLocation.rounds.map((r) => r.toRd)));
                        }}
                        className="text-[10px] font-bold text-amber-400 hover:underline cursor-pointer"
                      >
                        Reset to Full Logged Span
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">
                        From {syncExcavationMode === 'SHAFT' ? 'Depth (m)' : 'RD (m)'}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={syncFromRd}
                        onChange={(e) => setSyncFromRd(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">
                        To {syncExcavationMode === 'SHAFT' ? 'Depth (m)' : 'RD (m)'}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={syncToRd}
                        onChange={(e) => setSyncToRd(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Logged Rounds Table in Selected Project/Location */}
              {activeSyncLocation && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">
                      Logged Face / Shaft Rounds in {activeSyncProject?.projectName} — {activeSyncLocation.name}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Click Set From / Set To to bound the 3D strip log range
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-900/50 text-slate-400 border-b border-slate-800 text-[10px] uppercase">
                          <th className="py-2 px-3">Round</th>
                          <th className="py-2 px-3">
                            {syncExcavationMode === 'SHAFT' ? 'Depth Interval' : 'RD Interval'}
                          </th>
                          <th className="py-2 px-3">Pull Length</th>
                          <th className="py-2 px-3">Rock Class &amp; Q / RMR</th>
                          <th className="py-2 px-3">Rock Type</th>
                          <th className="py-2 px-3">Quick Range</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeSyncLocation.rounds.map((r, idx) => {
                          const inRange =
                            r.toRd > Math.min(syncFromRd, syncToRd) &&
                            r.fromRd < Math.max(syncFromRd, syncToRd);
                          return (
                            <tr
                              key={idx}
                              className={`border-b border-slate-800/60 ${
                                inRange ? 'bg-amber-500/10 text-white' : 'text-slate-400'
                              }`}
                            >
                              <td className="py-2 px-3 font-mono font-bold">#{r.roundNumber}</td>
                              <td className="py-2 px-3 font-mono font-bold text-amber-300">
                                {r.fromRd.toFixed(1)}m – {r.toRd.toFixed(1)}m
                              </td>
                              <td className="py-2 px-3 font-mono">{r.pullLengthM.toFixed(1)}m</td>
                              <td className="py-2 px-3">
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 font-bold text-[10px]">
                                  {r.rockClass}
                                </span>{' '}
                                <span className="font-mono text-[11px] text-cyan-300 ml-1">
                                  Q={r.qValue.toFixed(2)} | RMR={r.rmrValue}
                                </span>
                              </td>
                              <td className="py-2 px-3">{r.rockType}</td>
                              <td className="py-2 px-3 space-x-2">
                                <button
                                  onClick={() => setSyncFromRd(r.fromRd)}
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-600 text-[10px] font-bold text-slate-200 cursor-pointer"
                                >
                                  Set From ({r.fromRd}m)
                                </button>
                                <button
                                  onClick={() => setSyncToRd(r.toRd)}
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-amber-600 text-[10px] font-bold text-slate-200 cursor-pointer"
                                >
                                  Set To ({r.toRd}m)
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <div className="text-xs text-slate-400">
                  Unlogged intervals inside [{Math.min(syncFromRd, syncToRd).toFixed(1)}m –{' '}
                  {Math.max(syncFromRd, syncToRd).toFixed(1)}m] are preserved as clean blank gaps with dashed boundaries.
                </div>
                <button
                  onClick={handleSyncRangeInStage1}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Sync Selected Pulls into Stage 2 (ESWA 3D CAD)
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================
          STAGE 2: READ-ONLY CONTINUOUS FACE STRIP LOG (AUTO-SYNCED BY LOCATION & PULL)
         ============================================================================ */}
      {activeWizardStage === 2 && (
        <div className="flex-1 overflow-hidden flex flex-col">
          <ContinuousReadOnlyStripLogView
            dataset={dataset}
            savedProjects={savedProjects}
            onUpdateDataset={handleSaveCadEdits}
            onExportPdf={() => exportContinuousTunnelLogAsA3Pdf(dataset)}
            onPrintReport={() => {
              setActiveWizardStage(4);
              setTimeout(() => window.print(), 250);
            }}
          />
        </div>
      )}

      {/* ============================================================================
          STAGE 3: CLEAN 3D VIEW OF CONTINUOUS 2D LOG
         ============================================================================ */}
      {activeWizardStage === 3 && (
        <div className="flex-1 overflow-hidden flex flex-col bg-slate-950 text-slate-100">
          <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-cyan-400">
                Stage 3 · 3D View of Continuous 2D Log
              </span>
              <span className="text-xs text-slate-300 truncate">
                {dataset.projectName} — {dataset.tunnelLocationName} ({isShaft ? 'Depth' : 'RD'}{' '}
                {startRd.toFixed(1)}m–{endRd.toFixed(1)}m)
              </span>
            </div>
            <button
              onClick={() => setActiveWizardStage(4)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer shrink-0"
            >
              Next: Final A3 Report
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-0">
            <ContinuousTunnel3DCanvas
              dataset={dataset}
              selectedTraceId={selectedTraceId}
              onSelectTrace={(id) => setSelectedTraceId(id)}
              onUpdateTrace={(updatedTrace) => {
                syncStripTraceEditToFieldMappingStore(updatedTrace, dataset.excavationMode);
                handleSaveCadEdits({
                  ...dataset,
                  traces: (dataset.traces || []).map((t) =>
                    t.id === updatedTrace.id ? updatedTrace : t
                  ),
                  updatedAt: new Date().toISOString(),
                });
              }}
            />
          </div>
        </div>
      )}

      {/* ============================================================================
          STAGE 4: FINAL A3 LANDSCAPE CONTINUOUS ENGINEERING REPORT
         ============================================================================ */}
      {activeWizardStage === 4 && (
        <div
          ref={reportViewportRef}
          onPointerDown={handleReportPointerDown}
          style={{ touchAction: 'none' }}
          className={`flex-1 relative overflow-hidden bg-slate-950 select-none print:overflow-visible print:p-0 print:bg-white print:block ${
            isReportPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Floating Zoom / Fit Toolbar (Hidden on Print) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl px-2.5 py-1.5 shadow-2xl print:hidden"
          >
            <button
              type="button"
              onClick={() => handleZoomReportAtPoint(reportViewTransform.zoom / 1.2)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono font-bold text-slate-200 min-w-[44px] text-center">
              {Math.round(reportViewTransform.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomReportAtPoint(reportViewTransform.zoom * 1.2)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={handleFitReportView}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
              title="Fit A3 Sheet to Screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fit
            </button>
          </div>

          <div
            ref={reportSheetRef}
            id="a3-continuous-tunnel-sheet"
            style={{
              transform: `translate3d(${reportViewTransform.panX}px, ${reportViewTransform.panY}px, 0) scale(${reportViewTransform.zoom})`,
              transformOrigin: '0 0',
            }}
            className="w-[1480px] min-w-[1480px] bg-white text-slate-900 shadow-2xl border-2 border-slate-900 p-4 print:shadow-none print:border-slate-900 print:!transform-none"
          >
            <div className="border-2 border-slate-900 flex flex-col">
              {/* 1. TOP HEADER BAR */}
              <div className="grid grid-cols-12 border-b-2 border-slate-900 bg-slate-100 text-xs">
                <div className="col-span-5 p-2.5 border-r border-slate-900 flex flex-col justify-between">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    ISO / ISRM Standard Underground Engineering Geological Log (A3 Landscape)
                  </div>
                  <div className="text-base font-black uppercase tracking-tight text-slate-900">
                    {isShaft
                      ? `CONTINUOUS 3D VERTICAL SHAFT GEOLOGICAL LOG & FEM/DEM LEDGER (${
                          dataset.shaftSubMode && dataset.shaftSubMode !== 'FULL_CIRCLE'
                            ? `HALF-CIRCLE • MEDIAN ${(dataset.shaftCenterMedianStatus || 'closed').toUpperCase()}`
                            : 'FULL 360° CIRCLE'
                        })`
                      : 'CONTINUOUS 3D EXCAVATION GEOLOGICAL STRIP LOG & FEM/DEM LEDGER'}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700">
                    Project: <span className="font-bold text-slate-950">{dataset.projectName}</span>
                  </div>
                </div>

                <div className="col-span-4 p-2.5 border-r border-slate-900 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <div>
                    <span className="text-slate-500 font-semibold">
                      {isShaft ? 'Shaft Location:' : 'Heading / Adit:'}
                    </span>{' '}
                    <span className="font-bold text-slate-900">{dataset.tunnelLocationName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Client / Contractor:</span>{' '}
                    <span className="font-bold text-slate-900">
                      {dataset.clientName} / {dataset.contractorName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Span / Diameter:</span>{' '}
                    <span className="font-bold text-slate-900">
                      Ø{dataset.tunnelDiameterWidthM || dataset.shaftDiameterM || 8.0}m
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">
                      {isShaft ? 'Depth Interval:' : 'Chainage Interval:'}
                    </span>{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {isShaft ? 'Depth' : 'RD'} {startRd.toFixed(1)}m – {endRd.toFixed(1)}m
                    </span>
                  </div>
                </div>

                <div className="col-span-3 p-2.5 flex flex-col justify-between text-[11px] bg-slate-50">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-500">Drawing No:</span>
                    <span className="font-mono font-bold text-slate-900">
                      NATM-3D-{dataset.id.slice(0, 12).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-500">Projection Method:</span>
                    <span className="font-bold text-slate-900">
                      {isShaft
                        ? 'Unfolded 4-Quadrant (NE | ES | SW | WN)'
                        : 'Unfolded Arch (LW | Crown | RW)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-500">Mapped / Gaps:</span>
                    <span className="font-bold text-emerald-700">
                      {dataset.pulls.filter((p) => p.status === 'MAPPED').length} Pulls /{' '}
                      {dataset.pulls.filter((p) => p.status === 'MISSING_GAP').length} Blank Gaps
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. CONTINUOUS DEVELOPED GEOLOGICAL MAP (EXACT ESWA CAD 2D STRIP CANVAS VIEW) */}
              <div className="border-b-2 border-slate-900 relative bg-white">
                <div className="bg-slate-900 text-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest flex items-center justify-between">
                  <span>
                    Section 1 — ESWA CAD Developed Geological Map: Lithology Zones, Discontinuity Joint Traces, Strike/Dip Ticks &amp; Seepage (
                    {isShaft
                      ? 'Unfolded 4-Quadrant Shaft Wall: 1. NE 0°–90° | 2. ES 90°–180° | 3. SW 180°–270° | 4. WN 270°–360°'
                      : 'Unfolded Tunnel Perimeter: Left Wall | Crown Arch | Right Wall'}
                    )
                  </span>
                  <span className="font-mono text-amber-300">
                    Total Developed Perimeter = {totalUnrolledWidthM.toFixed(1)}m • Synchronized 1:1 with ESWA 3D CAD Canvas
                  </span>
                </div>

                {stripSourceData && (() => {
                  const gridChList: number[] = [];
                  const tickStep = totalRdLength > 80 ? 5 : totalRdLength > 35 ? 2 : 1;
                  for (let ch = Math.ceil(startRd); ch <= Math.floor(endRd); ch += tickStep) {
                    gridChList.push(ch);
                  }
                  const topPullSlots =
                    stripSourceData.matchedPulls.length > 0
                      ? stripSourceData.matchedPulls
                          .filter((s) => s.toRd > startRd && s.fromRd < endRd)
                          .map((s) => ({
                            id: s.id,
                            label: s.pullLabel,
                            fromRd: s.fromRd,
                            toRd: s.toRd,
                          }))
                      : (dataset.pulls || [])
                          .filter((p) => p.status !== 'MISSING_GAP')
                          .map((p, idx) => ({
                            id: p.id,
                            label: p.excavationDefiningNo || `Pull #${idx + 1}`,
                            fromRd: p.fromRd,
                            toRd: p.toRd,
                          }));

                  return (
                    <svg
                      ref={stripSvgRef}
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-auto max-h-[420px] select-none bg-white"
                    >
                      <ContinuousStripSvgPatterns
                        patIdPrefix="report-strip"
                        sourceData={stripSourceData}
                        colorMode="color"
                      />

                      {/* Top Pull Reference Bar */}
                      <line
                        x1={padL}
                        y1={padT - 12}
                        x2={padL + plotW}
                        y2={padT - 12}
                        stroke="#0f172a"
                        strokeWidth={0.95}
                      />
                      <text
                        x={padL - 10}
                        y={padT - 9}
                        textAnchor="end"
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily="monospace"
                        fill="#0f172a"
                      >
                        PULL REF
                      </text>

                      {topPullSlots.map((p, pIdx) => {
                        const x1 = rdToX(p.fromRd);
                        const x2 = rdToX(p.toRd);
                        const pw = x2 - x1;
                        return (
                          <g key={`rep-top-pull-${p.id}-${pIdx}`}>
                            <line
                              x1={x1}
                              y1={padT - 16}
                              x2={x1}
                              y2={padT}
                              stroke="#0f172a"
                              strokeWidth={0.9}
                            />
                            <line
                              x1={x2}
                              y1={padT - 16}
                              x2={x2}
                              y2={padT}
                              stroke="#0f172a"
                              strokeWidth={0.9}
                            />
                            {pw >= 26 && (
                              <text
                                x={(x1 + x2) / 2}
                                y={padT - 17}
                                fontSize={7.8}
                                fontFamily="monospace"
                                fontWeight={700}
                                fill="#0f172a"
                                textAnchor="middle"
                              >
                                {pw >= 92
                                  ? `${p.label} (${p.fromRd.toFixed(1)}–${p.toRd.toFixed(1)}m)`
                                  : p.label}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Left Margin Unfolded Zone Labels */}
                      {reportHasLeft && (
                        <text
                          x={padL - 10}
                          y={leftWallTopY + leftWallH / 2 + 3.5}
                          textAnchor="end"
                          fontSize={8.8}
                          fontWeight={700}
                          fontFamily="monospace"
                          fill="#0f172a"
                        >
                          {stripSourceData.isVerticalShaft
                            ? isVerticalShaftCenterMedianPanel('left_wall', stripSourceData.sampleRound)
                              ? '3. MEDIAN'
                              : '1. NE (0°–90°)'
                            : 'LEFT WALL'}
                        </text>
                      )}
                      {reportHasCrown && (
                        <text
                          x={padL - 10}
                          y={crownTopY + crownH / 2 + 3.5}
                          textAnchor="end"
                          fontSize={8.8}
                          fontWeight={700}
                          fontFamily="monospace"
                          fill="#0f172a"
                        >
                          {stripSourceData.isVerticalShaft ? '2. ES (90°–180°)' : 'CROWN'}
                        </text>
                      )}
                      {reportHasRight && (
                        <text
                          x={padL - 10}
                          y={rightWallTopY + rightWallH / 2 + 3.5}
                          textAnchor="end"
                          fontSize={8.8}
                          fontWeight={700}
                          fontFamily="monospace"
                          fill="#0f172a"
                        >
                          {stripSourceData.isVerticalShaft
                            ? isVerticalShaftCenterMedianPanel('right_wall', stripSourceData.sampleRound)
                              ? '3. MEDIAN'
                              : '3. SW (180°–270°)'
                            : 'RIGHT WALL'}
                        </text>
                      )}
                      {reportHasShaftSn && (
                        <text
                          x={padL - 10}
                          y={shaftSnTopY + shaftSnH / 2 + 3.5}
                          textAnchor="end"
                          fontSize={8.8}
                          fontWeight={700}
                          fontFamily="monospace"
                          fill="#0f172a"
                        >
                          4. WN (270°–360°)
                        </text>
                      )}

                      {/* Exact Continuous 2D Strip Log Interior (1:1 with Stage 2 Strip Log) */}
                      <ContinuousStripSvgInterior
                        dataset={dataset}
                        sourceData={stripSourceData}
                        originX={padL}
                        originY={padT}
                        plotW={plotW}
                        stripH={plotH}
                        svgH={svgH}
                        startRd={startRd}
                        endRd={endRd}
                        colorMode="color"
                        patIdPrefix="report-strip"
                        selectedTraceId={selectedTraceId}
                        onSelectTrace={(id) => setSelectedTraceId(id)}
                        showZoneSeamLabels={true}
                      />

                      {/* Bottom Meter / Depth Reference Line */}
                      <line
                        x1={padL}
                        y1={padT + plotH + 12}
                        x2={padL + plotW}
                        y2={padT + plotH + 12}
                        stroke="#0f172a"
                        strokeWidth={0.95}
                      />
                      <text
                        x={padL - 10}
                        y={padT + plotH + 15}
                        textAnchor="end"
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily="monospace"
                        fill="#0f172a"
                      >
                        {stripSourceData.isVerticalShaft ? 'DEPTH (m)' : 'METER (m)'}
                      </text>

                      {gridChList.map((ch) => {
                        const scrX = rdToX(ch);
                        return (
                          <g key={`rep-bot-m-${ch}`}>
                            <line
                              x1={scrX}
                              y1={padT + plotH}
                              x2={scrX}
                              y2={padT + plotH + 16}
                              stroke="#0f172a"
                              strokeWidth={0.9}
                            />
                            <text
                              x={scrX}
                              y={padT + plotH + 25}
                              fontSize={8}
                              fontFamily="monospace"
                              fontWeight={700}
                              fill="#0f172a"
                              textAnchor="middle"
                            >
                              {ch}m
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()}

                {/* Graphical ESWA CAD Legend Bar */}
                <div className="border-t border-slate-900 bg-slate-50 px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 text-[9.5px] font-bold text-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-black uppercase text-slate-950">ESWA CAD LEGEND:</span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3.5 h-2.5 bg-amber-500/25 border border-amber-600 inline-block" />
                      Qtz / Ss (Quartzite / Sandstone)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3.5 h-2.5 bg-sky-500/25 border border-sky-600 inline-block" />
                      Ph / Sch (Phyllite / Schist)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3.5 h-2.5 bg-red-500/25 border border-red-600 inline-block" />
                      Gr / Gn (Granite / Gneiss)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3.5 h-2.5 bg-emerald-500/25 border border-emerald-600 inline-block" />
                      Ls (Limestone)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                      Joint Trace + Strike/Dip Tick (J1 / J2 / J3)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-0 border-t-2 border-dashed border-rose-600 inline-block" />
                      Shear Zone / Fault Trace
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-700">
                      ● W — Groundwater Seepage Marker
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      ┆ Pull Boundary (RD / Depth)
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. CONTINUOUS PARAMETER & FEM/DEM LEDGER TABLE */}
              <div className="border-b-2 border-slate-900">
                <div className="bg-slate-900 text-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest flex justify-between">
                  <span>
                    Section 2 — Continuous Geotechnical, Rock Mass Classification &amp; Before/After FEM/DEM Verification Ledger
                  </span>
                  <span>
                    ISRM / Barton Q / Bieniawski RMR89 / Hoek-Brown Continuum &amp; Discrete Wedge DEM
                  </span>
                </div>

                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-200 border-b border-slate-900 font-black text-slate-900">
                      <th className="p-1.5 border-r border-slate-900 text-left w-[170px]">
                        Parameter / {isShaft ? 'Depth Interval' : 'Chainage RD'}
                      </th>
                      {dataset.pulls.map((p, i) => (
                        <th
                          key={`th-${i}-${p.fromRd}`}
                          className={`p-1.5 border-r border-slate-900 text-center font-mono ${
                            p.status === 'MISSING_GAP' ? 'bg-slate-100 text-slate-500' : ''
                          }`}
                        >
                          {p.status === 'MISSING_GAP' ? (
                            <>
                              <div>UNLOGGED GAP</div>
                              <div className="text-[9px] font-bold">
                                {p.fromRd}–{p.toRd}m
                              </div>
                            </>
                          ) : (
                            <>
                              <div>{p.excavationDefiningNo || `Pull #${i + 1}`}</div>
                              <div className="text-[9px] text-slate-700">
                                {isShaft ? 'D' : 'RD'} {p.fromRd}–{p.toRd}m
                              </div>
                            </>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-400">
                      <td className="p-1.5 border-r border-slate-900 font-bold bg-slate-50">
                        Lithology &amp; Weathering
                      </td>
                      {dataset.pulls.map((p, i) => (
                        <td key={i} className="p-1.5 border-r border-slate-300 text-center">
                          {p.status === 'MISSING_GAP' ? (
                            <span className="text-slate-400 italic">— Blank Gap —</span>
                          ) : (
                            <>
                              <div className="font-bold text-slate-900">{p.rockType}</div>
                              <div className="text-[9px] text-slate-600">
                                {p.weatheringCondition}
                              </div>
                            </>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b border-slate-400">
                      <td className="p-1.5 border-r border-slate-900 font-bold bg-slate-50">
                        RQD (%) / GSI / RMR₈₉ / Q
                      </td>
                      {dataset.pulls.map((p, i) => (
                        <td
                          key={i}
                          className="p-1.5 border-r border-slate-300 text-center font-mono"
                        >
                          {p.status === 'MISSING_GAP' ? (
                            '—'
                          ) : (
                            <span>
                              {p.rqdValue ?? 65}% | GSI {p.gsiValue ?? 55} | RMR {p.rmrValue ?? 58}{' '}
                              | <b>Q={(p.qValue ?? 4.0).toFixed(2)}</b>
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b border-slate-400">
                      <td className="p-1.5 border-r border-slate-900 font-bold bg-slate-50">
                        Rock Class &amp; Installed Support
                      </td>
                      {dataset.pulls.map((p, i) => (
                        <td key={i} className="p-1.5 border-r border-slate-300 text-center">
                          {p.status === 'MISSING_GAP' ? (
                            '—'
                          ) : (
                            <div>
                              <span className="font-black">{p.rockClass}</span>
                              <div className="text-[9px] text-slate-700">
                                {p.supportDescription}
                              </div>
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 4. BOTTOM SIGN-OFF & 3D JOINT INSPECTION SUMMARY */}
              <div className="grid grid-cols-12 text-[10px]">
                <div className="col-span-8 p-2.5 border-r border-slate-900">
                  <div className="font-black uppercase text-slate-800 mb-1">
                    Section 3 — High-Precision 3D Discontinuity &amp; Tetrahedral Wedge Summary
                  </div>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-1">
                    {jointInspectionSchedule.slice(0, 6).map((j) => (
                      <div key={j.traceId} className="leading-snug">
                        <span className="font-mono font-bold text-slate-900">
                          {j.label} ({j.setId}): {j.dipDeg}°/
                          {String(j.dipDirectionDeg).padStart(3, '0')}° ({j.persistenceLengthM}m)
                        </span>{' '}
                        <span className="font-mono text-[9px] text-slate-600">
                          — Vol {j.wedgeBlockVolumeM3.toFixed(2)}m³ | FoS {j.fosUnreinforced}→
                          <b>{j.fosReinforced}</b>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-4 p-2.5 flex flex-col justify-between bg-slate-50">
                  <div className="font-black uppercase text-slate-800">
                    Engineering Sign-Off &amp; Quality Assurance
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-3 text-[10px]">
                    <div className="border-t border-slate-400 pt-1">
                      <div className="font-bold text-slate-800">Contractor Geologist:</div>
                      <input
                        type="text"
                        value={dataset.geologistContractor || ''}
                        onChange={(e) =>
                          handleSaveCadEdits({ ...dataset, geologistContractor: e.target.value })
                        }
                        placeholder="Enter Geologist Name..."
                        className="w-full mt-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-slate-900 font-bold text-[10px] focus:border-slate-900 outline-none print:border-none print:bg-transparent print:p-0 print:placeholder-transparent"
                      />
                    </div>
                    <div className="border-t border-slate-400 pt-1">
                      <div className="font-bold text-slate-800">Client / Chief Geologist:</div>
                      <input
                        type="text"
                        value={dataset.geologistClient || ''}
                        onChange={(e) =>
                          handleSaveCadEdits({ ...dataset, geologistClient: e.target.value })
                        }
                        placeholder="Enter Reviewer / Client Name..."
                        className="w-full mt-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-slate-900 font-bold text-[10px] focus:border-slate-900 outline-none print:border-none print:bg-transparent print:p-0 print:placeholder-transparent"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdvanceStretchAnalysisModal
        isOpen={isAdvanceAnalyseOpen}
        onClose={() => setIsAdvanceAnalyseOpen(false)}
        dataset={dataset}
        onSaveDataset={handleSaveCadEdits}
      />
    </div>
  );
};
