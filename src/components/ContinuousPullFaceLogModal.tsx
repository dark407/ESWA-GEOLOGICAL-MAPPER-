import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  buildDipSurfaceOutlineAndCentroid,
  buildSmoothSvgPath,
  computeFaceTunnelOutlineDetails,
  computePanelCanvasGeometry,
  computeTraceInlineLabelPlacements,
  computeTraceScreenDipTickVector,
  FIELD_JOINT_GROUP_COLORS,
  FieldExcavationRound,
  FieldJointTrace,
  FieldPanelId,
  FieldRememberedRockItem,
  FieldTunnelLocationItem,
  getFieldPhotoFitConfig,
  getPanelActiveExcavationBounds,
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
  getVerticalShaftQuadrantMeta,
  isVerticalShaftCenterMedianPanel,
  isVerticalShaftLocation,
  normalizeVerticalShaftCenterMedianStatus,
  normalizeVerticalShaftExcavationApproach,
  normalizeVerticalShaftHalfSide,
} from '../engine/verticalShaftEngine';
import { registerStepBackHandler } from '../engine/stepBackNavigationEngine';
import {
  FieldDipSurfaceSvgElement,
  FieldMonochromeGeologicalPatterns,
  FieldStructuralFeatureSvgElement,
  FieldVeinFoliationBandSvgElement,
  FieldWaterSymbolSvgElement,
} from './FieldMappingCompassAndPatterns';
import { FittedPanelPhotoSvgImage } from './FieldPhotoFitAndReportsStages';

export interface ContinuousPullFaceSlot {
  id: string;
  pullLabel: string;
  fromRd: number;
  toRd: number;
  round: FieldExcavationRound;
}

export interface ContinuousPullFaceLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  locationItem: FieldTunnelLocationItem;
  rememberedRocks: FieldRememberedRockItem[];
  slot: ContinuousPullFaceSlot | null;
  initialColorMode?: 'color' | 'bw';
}

type FaceLogDisplayMode = 'photo_sketch' | 'sketch_only' | 'photo_only';

export const ContinuousPullFaceLogModal: React.FC<ContinuousPullFaceLogModalProps> = ({
  isOpen,
  onClose,
  projectName,
  locationItem,
  rememberedRocks,
  slot,
  initialColorMode = 'color',
}) => {
  const [displayMode, setDisplayMode] = useState<FaceLogDisplayMode>('photo_sketch');
  const [colorMode, setColorMode] = useState<'color' | 'bw'>(initialColorMode);
  const [viewTransform, setViewTransform] = useState<{
    zoom: number;
    panX: number;
    panY: number;
  }>({ zoom: 1, panX: 16, panY: 16 });
  const [isDraggingPan, setIsDraggingPan] = useState<boolean>(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewTransformRef = useRef(viewTransform);
  viewTransformRef.current = viewTransform;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const singleDragRef = useRef<{
    pointerId: number;
    prevX: number;
    prevY: number;
  } | null>(null);
  const pinchStateRef = useRef<{
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
  } | null>(null);

  useEffect(() => {
    setColorMode(initialColorMode);
  }, [initialColorMode]);

  // Base SVG canvas dimensions
  const svgW = 1220;
  const svgH = 820;

  const clampPan = (panX: number, panY: number, zoom: number) => {
    const el = scrollRef.current;
    const cw = el?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const ch = el?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 700);
    const minVisible = 72;
    const minX = minVisible - svgW * zoom;
    const maxX = cw - minVisible;
    const minY = minVisible - svgH * zoom;
    const maxY = ch - minVisible;
    return {
      panX: Math.max(minX, Math.min(maxX, panX)),
      panY: Math.max(minY, Math.min(maxY, panY)),
    };
  };

  const handleFitView = () => {
    const el = scrollRef.current;
    const cw = el?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth - 48 : 1100);
    const ch = el?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight - 140 : 640);
    const fitZoom = Math.max(
      0.2,
      Math.min(1.8, Math.min((cw - 32) / svgW, (ch - 32) / svgH))
    );
    const nextState = {
      zoom: Number(fitZoom.toFixed(4)),
      panX: (cw - svgW * fitZoom) / 2,
      panY: (ch - svgH * fitZoom) / 2,
    };
    viewTransformRef.current = nextState;
    setViewTransform(nextState);
  };

  const applyAnchoredZoom = (
    nextZoomRaw: number,
    anchorClientX?: number,
    anchorClientY?: number,
    deltaPanX = 0,
    deltaPanY = 0
  ) => {
    const el = scrollRef.current;
    const rect = el?.getBoundingClientRect();
    const prev = viewTransformRef.current;
    const nextZoom = Math.max(0.2, Math.min(6.0, Number(nextZoomRaw.toFixed(4))));
    const cx =
      anchorClientX !== undefined && rect
        ? anchorClientX - rect.left
        : (rect?.width || 800) / 2;
    const cy =
      anchorClientY !== undefined && rect
        ? anchorClientY - rect.top
        : (rect?.height || 600) / 2;
    const worldX = (cx - prev.panX) / Math.max(0.05, prev.zoom);
    const worldY = (cy - prev.panY) / Math.max(0.05, prev.zoom);
    const clamped = clampPan(
      cx - worldX * nextZoom + deltaPanX,
      cy - worldY * nextZoom + deltaPanY,
      nextZoom
    );
    const nextState = { zoom: nextZoom, panX: clamped.panX, panY: clamped.panY };
    viewTransformRef.current = nextState;
    setViewTransform(nextState);
  };

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      handleFitView();
    });
    return registerStepBackHandler(
      'continuous-pull-face-log-modal',
      () => {
        cancelAnimationFrame(raf);
        onClose();
        return true;
      },
      140,
      'Close Pull Face Log'
    );
  }, [isOpen, onClose, slot?.id]);

  // Native non-passive wheel zoom at cursor
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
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
  }, [isOpen]);

  // Unified Pointer Events for 1-finger move, 2-finger pinch zoom + move, and mouse drag
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerMove = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size >= 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const currDist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const currMidX = (pts[0].x + pts[1].x) / 2;
        const currMidY = (pts[0].y + pts[1].y) / 2;
        const ps = pinchStateRef.current;
        const factor = currDist / Math.max(8, ps.prevDist);
        const deltaPanX = currMidX - ps.prevMidX;
        const deltaPanY = currMidY - ps.prevMidY;
        ps.prevDist = currDist;
        ps.prevMidX = currMidX;
        ps.prevMidY = currMidY;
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
        const prev = viewTransformRef.current;
        const clamped = clampPan(prev.panX + dx, prev.panY + dy, prev.zoom);
        const nextState = { ...prev, panX: clamped.panX, panY: clamped.panY };
        viewTransformRef.current = nextState;
        setViewTransform(nextState);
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
        };
      } else {
        pinchStateRef.current = null;
        singleDragRef.current = null;
        setIsDraggingPan(false);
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
  }, [isOpen]);

  const round = slot?.round;

  const { extraLithDensities, altStrokes } = useMemo(() => {
    if (!round) return { extraLithDensities: [], altStrokes: [] };
    const visibleLithStrokes = pruneFullyErasedLithologyStrokes(round.lithologyStrokes || []);
    const extra = visibleLithStrokes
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
    const alt = (round.lithologyStrokes || []).filter(
      (s) =>
        (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
        (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
    );
    return { extraLithDensities: extra, altStrokes: alt };
  }, [round, rememberedRocks]);

  if (!isOpen || !slot || !round) return null;

  const isVerticalShaft = isVerticalShaftLocation(locationItem);
  const patPrefix = `pullface-pat-${slot.id}`;
  const showPhotos = displayMode === 'photo_sketch' || displayMode === 'photo_only';
  const showSketch = displayMode === 'photo_sketch' || displayMode === 'sketch_only';

  const faceGeom = computePanelCanvasGeometry('face', locationItem, round);
  const crownGeom = computePanelCanvasGeometry('crown', locationItem, round);
  const leftWallGeom = computePanelCanvasGeometry('left_wall', locationItem, round);
  const rightWallGeom = computePanelCanvasGeometry('right_wall', locationItem, round);
  const shaftSnGeom = computePanelCanvasGeometry('shaft_sn', locationItem, round);

  const activeShaftPanels = isVerticalShaft ? getActiveVerticalShaftPanels(round) : [];
  const shaftApproach = normalizeVerticalShaftExcavationApproach(
    round.excavationApproach || round.shaftExcavationMode
  );
  const isShaftHalfFace = isVerticalShaft && shaftApproach === 'Half Face';
  const shaftHalfSide = normalizeVerticalShaftHalfSide(round.shaftHalfSide);
  const shaftMedianStatus = normalizeVerticalShaftCenterMedianStatus(round.shaftCenterMedianStatus);

  const pullM = Math.max(0.5, round.pullLengthMeters || slot.toRd - slot.fromRd || 3.0);

  // Unified Cross-Layout Rectangles in SVG coordinates
  interface PanelPlacement {
    panel: FieldPanelId;
    title: string;
    subtitle: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const placements: PanelPlacement[] = [];
  let unifiedPxPerM = 58;

  if (!isVerticalShaft) {
    const faceW_M = Math.max(1.5, faceGeom.panelWidthM || locationItem.widthM || 8);
    const faceH_M = Math.max(1.5, faceGeom.panelHeightM || locationItem.heightM || 6.5);
    const crownW_M = faceGeom.hasCrown ? Math.max(1, crownGeom.panelWidthM) : 0;
    const crownH_M = faceGeom.hasCrown ? Math.max(0.5, crownGeom.panelHeightM) : 0;
    const leftW_M = faceGeom.hasLeftWall ? Math.max(0.5, leftWallGeom.panelWidthM) : 0;
    const leftH_M = faceGeom.hasLeftWall ? Math.max(0.5, leftWallGeom.panelHeightM) : 0;
    const rightW_M = faceGeom.hasRightWall ? Math.max(0.5, rightWallGeom.panelWidthM) : 0;
    const rightH_M = faceGeom.hasRightWall ? Math.max(0.5, rightWallGeom.panelHeightM) : 0;

    const gapX = 46;
    const gapY = 44;
    const padX = 76;
    const padTop = 58;
    const padBottom = 46;

    const centerMaxSpanM = Math.max(faceW_M, crownW_M);
    const totalM_W = leftW_M + centerMaxSpanM + rightW_M;
    const totalM_H = (faceGeom.hasCrown ? crownH_M : 0) + faceH_M;

    const availW = svgW - padX * 2 - (faceGeom.hasLeftWall ? gapX : 0) - (faceGeom.hasRightWall ? gapX : 0);
    const availH = svgH - padTop - padBottom - (faceGeom.hasCrown ? gapY : 0);

    unifiedPxPerM = Math.max(22, Math.min(availW / totalM_W, availH / totalM_H));

    const faceW = faceW_M * unifiedPxPerM;
    const faceH = faceH_M * unifiedPxPerM;
    const crownW = crownW_M * unifiedPxPerM;
    const crownH = crownH_M * unifiedPxPerM;
    const leftW = leftW_M * unifiedPxPerM;
    const leftH = leftH_M * unifiedPxPerM;
    const rightW = rightW_M * unifiedPxPerM;
    const rightH = rightH_M * unifiedPxPerM;

    const centerBlockW = Math.max(faceW, crownW);
    const totalDiagramW =
      (faceGeom.hasLeftWall ? leftW + gapX : 0) +
      centerBlockW +
      (faceGeom.hasRightWall ? gapX + rightW : 0);
    const diagramStartX = (svgW - totalDiagramW) / 2;
    const centerBlockCx =
      diagramStartX + (faceGeom.hasLeftWall ? leftW + gapX : 0) + centerBlockW / 2;

    const totalDiagramH = (faceGeom.hasCrown ? crownH + gapY : 0) + faceH;
    const diagramTopY = padTop + Math.max(0, (svgH - padTop - padBottom - totalDiagramH) / 2);

    const crownX = centerBlockCx - crownW / 2;
    const crownY = diagramTopY;

    const faceX = centerBlockCx - faceW / 2;
    const faceY = diagramTopY + (faceGeom.hasCrown ? crownH + gapY : 0);
    const faceInvertY = faceY + faceH;

    // Align walls vertically with invert floor up to SPL height
    const leftX = faceX - gapX - leftW;
    const leftY = faceInvertY - leftH;

    const rightX = faceX + faceW + gapX;
    const rightY = faceInvertY - rightH;

    if (faceGeom.hasCrown) {
      placements.push({
        panel: 'crown',
        title: 'CROWN / ROOF ARCH',
        subtitle: `Arc ${crownW_M.toFixed(1)}m × Pull ${pullM.toFixed(1)}m`,
        x: crownX,
        y: crownY,
        w: crownW,
        h: crownH,
      });
    }
    if (faceGeom.hasLeftWall) {
      placements.push({
        panel: 'left_wall',
        title: 'LEFT WALL',
        subtitle: `${leftH_M.toFixed(1)}m H × ${pullM.toFixed(1)}m Pull`,
        x: leftX,
        y: leftY,
        w: leftW,
        h: leftH,
      });
    }
    placements.push({
      panel: 'face',
      title: 'TUNNEL FACE',
      subtitle: `${faceW_M.toFixed(1)}m W × ${faceH_M.toFixed(1)}m H`,
      x: faceX,
      y: faceY,
      w: faceW,
      h: faceH,
    });
    if (faceGeom.hasRightWall) {
      placements.push({
        panel: 'right_wall',
        title: 'RIGHT WALL',
        subtitle: `${rightH_M.toFixed(1)}m H × ${pullM.toFixed(1)}m Pull`,
        x: rightX,
        y: rightY,
        w: rightW,
        h: rightH,
      });
    }
  } else {
    // Vertical Shaft Cross Layout: Circular Sump/Face in Center surrounded by Quadrant Walls
    const faceDiamM = Math.max(2, faceGeom.panelWidthM || locationItem.widthM || 6);
    const qArcM = Math.max(1, leftWallGeom.panelWidthM || (Math.PI * faceDiamM) / 4);
    const qSinkM = Math.max(0.5, leftWallGeom.panelHeightM || pullM);

    const gap = 42;
    const padX = 64;
    const padY = 54;
    const availW = svgW - padX * 2 - gap * 2;
    const availH = svgH - padY * 2 - gap * 2;

    unifiedPxPerM = Math.max(
      18,
      Math.min(
        availW / (qArcM * 2 + faceDiamM),
        availH / (qSinkM * 2 + faceDiamM)
      )
    );

    const faceSize = faceDiamM * unifiedPxPerM;
    const wallW = qArcM * unifiedPxPerM;
    const wallH = qSinkM * unifiedPxPerM;

    const cx = svgW / 2;
    const cy = padY + (svgH - padY * 2) / 2;
    const faceX = cx - faceSize / 2;
    const faceY = cy - faceSize / 2;

    placements.push({
      panel: 'face',
      title: 'SHAFT SUMP / FACE',
      subtitle: `Ø${faceDiamM.toFixed(1)}m`,
      x: faceX,
      y: faceY,
      w: faceSize,
      h: faceSize,
    });

    const getQuadTitle = (p: FieldPanelId) => {
      if (isVerticalShaftCenterMedianPanel(p, round)) {
        return 'CENTER MEDIAN WALL';
      }
      const meta = getVerticalShaftQuadrantMeta(p);
      return meta ? `${meta.quadrantIndex}. ${meta.shortLabel}` : p.toUpperCase();
    };

    if (activeShaftPanels.includes('left_wall')) {
      placements.push({
        panel: 'left_wall',
        title: getQuadTitle('left_wall'),
        subtitle: `Arc ${qArcM.toFixed(1)}m × ${qSinkM.toFixed(1)}m`,
        x: cx - wallW / 2,
        y: faceY - gap - wallH,
        w: wallW,
        h: wallH,
      });
    }
    if (activeShaftPanels.includes('crown')) {
      placements.push({
        panel: 'crown',
        title: getQuadTitle('crown'),
        subtitle: `Arc ${qArcM.toFixed(1)}m × ${qSinkM.toFixed(1)}m`,
        x: faceX + faceSize + gap,
        y: cy - wallH / 2,
        w: wallW,
        h: wallH,
      });
    }
    if (activeShaftPanels.includes('right_wall')) {
      placements.push({
        panel: 'right_wall',
        title: getQuadTitle('right_wall'),
        subtitle: `Arc ${qArcM.toFixed(1)}m × ${qSinkM.toFixed(1)}m`,
        x: cx - wallW / 2,
        y: faceY + faceSize + gap,
        w: wallW,
        h: wallH,
      });
    }
    if (activeShaftPanels.includes('shaft_sn')) {
      placements.push({
        panel: 'shaft_sn',
        title: getQuadTitle('shaft_sn'),
        subtitle: `Arc ${qArcM.toFixed(1)}m × ${qSinkM.toFixed(1)}m`,
        x: faceX - gap - wallW,
        y: cy - wallH / 2,
        w: wallW,
        h: wallH,
      });
    }
  }

  const placementByPanel = new Map<FieldPanelId, PanelPlacement>();
  placements.forEach((p) => placementByPanel.set(p.panel, p));

  const renderSurfacePanel = (pl: PanelPlacement) => {
    const { panel, title, subtitle, x, y, w, h } = pl;
    const pGeom =
      panel === 'face'
        ? faceGeom
        : panel === 'crown'
        ? crownGeom
        : panel === 'left_wall'
        ? leftWallGeom
        : panel === 'right_wall'
        ? rightWallGeom
        : shaftSnGeom;

    const scaleX = w / Math.max(1, pGeom.boxW);
    const scaleY = h / Math.max(1, pGeom.boxH);
    const offsetX = x - pGeom.boxX * scaleX;
    const offsetY = y - pGeom.boxY * scaleY;

    const photo = (round.collectedPhotos || [])
      .slice()
      .reverse()
      .find((p) => p.panel === panel);
    const fitCfg = getFieldPhotoFitConfig(round, panel);

    const faceDetails =
      panel === 'face' && !isVerticalShaft
        ? computeFaceTunnelOutlineDetails(locationItem, x, y, w, h)
        : null;

    const excBounds = getPanelActiveExcavationBounds(panel, locationItem, round);
    const clipId = `pullface-clip-${slot.id}-${panel}`;
    const activeExcClipId = `pullface-exc-${slot.id}-${panel}`;

    const strokes = (round.lithologyStrokes || []).filter((s) => s.panel === panel);
    const planes = (round.dipPlaneSurfaces || []).filter((p) => p.panel === panel);
    const features = (round.structuralFeatures || []).filter((f) => f.panel === panel);
    const directTraces = (round.jointTraces || []).filter((t) => t.panel === panel);
    const waters = (round.waterMarks || []).filter((wm) => wm.panel === panel);

    // Include 3D projected face cuts onto crown / walls when enabled
    const projectedTraces: FieldJointTrace[] = [];
    if (
      Boolean(round.show3DPlanePreview) &&
      !isVerticalShaft &&
      (panel === 'crown' || panel === 'left_wall' || panel === 'right_wall')
    ) {
      const faceTraces = (round.jointTraces || []).filter(
        (t) => t.panel === 'face' && !t.isProjectedCut && t.points && t.points.length >= 2
      );
      const spatialGeom: TunnelSpatialGeometry = {
        widthM: locationItem.widthM,
        heightM: locationItem.heightM,
        wallHeightM: locationItem.wallHeightM || locationItem.heightM * 0.58,
        pullLengthM: pullM,
        driveAzimuthDeg: round.tunnelDriveDirection || 0,
        tunnelShape: locationItem.shape as any,
        mappingDomain: locationItem.mappingDomain,
        hasLeftWall: faceGeom.hasLeftWall,
        hasRightWall: faceGeom.hasRightWall,
        hasCrown: faceGeom.hasCrown,
      };
      const archTable = computeRoofArchArcLengthTable(spatialGeom);
      const toPanelPx = (u: number, v: number) => ({
        x: pGeom.boxX + u * pGeom.boxW,
        y: pGeom.boxY + v * pGeom.boxH,
      });

      for (const ft of faceTraces) {
        if (typeof ft.dipDirection !== 'number' || typeof ft.dipAmount !== 'number') continue;
        if (ft.enabledCutPanels?.[panel] === false) continue;
        if (
          (round.jointTraces || []).some(
            (ex) => ex.isProjectedCut && ex.projectedFromId === ft.id && ex.panel === panel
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
        if (panel === 'left_wall' && inter.leftWall && inter.leftWall.lengthM > 0.05) {
          const seg = inter.leftWall;
          projectedTraces.push({
            ...ft,
            id: `pf-proj-${panel}-${ft.id}`,
            panel,
            points: [
              toPanelPx(
                Math.max(0, Math.min(1, seg.p1.x / spatialGeom.pullLengthM)),
                Math.max(0, Math.min(1, 1 - seg.p1.y / spatialGeom.wallHeightM))
              ),
              toPanelPx(
                Math.max(0, Math.min(1, seg.p2.x / spatialGeom.pullLengthM)),
                Math.max(0, Math.min(1, 1 - seg.p2.y / spatialGeom.wallHeightM))
              ),
            ],
            isProjectedCut: true,
            projectedFromId: ft.id,
          });
        } else if (panel === 'crown' && inter.crown && inter.crown.lengthM > 0.05) {
          if (inter.crown.curvedPoints && inter.crown.curvedPoints.length >= 2) {
            projectedTraces.push({
              ...ft,
              id: `pf-proj-${panel}-${ft.id}`,
              panel,
              points: inter.crown.curvedPoints.map((cp) =>
                toPanelPx(
                  Math.max(0, Math.min(1, cp.arcU ?? archTable.yToArcU(cp.y))),
                  Math.max(0, Math.min(1, 1 - cp.x / spatialGeom.pullLengthM))
                )
              ),
              isProjectedCut: true,
              projectedFromId: ft.id,
            });
          } else {
            const seg = inter.crown;
            projectedTraces.push({
              ...ft,
              id: `pf-proj-${panel}-${ft.id}`,
              panel,
              points: [
                toPanelPx(
                  Math.max(0, Math.min(1, archTable.yToArcU(seg.p1.y))),
                  Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM))
                ),
                toPanelPx(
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
          projectedTraces.push({
            ...ft,
            id: `pf-proj-${panel}-${ft.id}`,
            panel,
            points: [
              toPanelPx(
                Math.max(0, Math.min(1, 1 - seg.p1.x / spatialGeom.pullLengthM)),
                Math.max(0, Math.min(1, 1 - seg.p1.y / spatialGeom.wallHeightM))
              ),
              toPanelPx(
                Math.max(0, Math.min(1, 1 - seg.p2.x / spatialGeom.pullLengthM)),
                Math.max(0, Math.min(1, 1 - seg.p2.y / spatialGeom.wallHeightM))
              ),
            ],
            isProjectedCut: true,
            projectedFromId: ft.id,
          });
        }
      }
    }

    const traces = [...directTraces, ...projectedTraces];
    const inlineLabels = computeTraceInlineLabelPlacements(traces, {
      isVerticalShaft,
      fontSize: 13.5,
      panelBounds: {
        minX: pGeom.boxX + 12,
        maxX: pGeom.boxX + pGeom.boxW - 12,
        minY: pGeom.boxY + 12,
        maxY: pGeom.boxY + pGeom.boxH - 12,
      },
    });

    const shaftCx = x + w / 2;
    const shaftCy = y + h / 2;
    const shaftR = Math.min(w, h) / 2;

    const hasPhoto = Boolean(photo && photo.dataUrl);

    return (
      <g key={`panel-${panel}`}>
        <defs>
          <clipPath id={clipId}>
            {panel === 'face' && isVerticalShaft ? (
              <circle cx={shaftCx} cy={shaftCy} r={shaftR} />
            ) : panel === 'face' && faceDetails ? (
              <path d={faceDetails.closedFillPathD} />
            ) : (
              <rect x={x} y={y} width={w} height={h} />
            )}
          </clipPath>
          <clipPath id={activeExcClipId}>
            <rect
              x={pGeom.boxX}
              y={excBounds.minY}
              width={excBounds.isPanelFullyLocked ? 0 : pGeom.boxW}
              height={
                excBounds.isPanelFullyLocked ? 0 : Math.max(0, excBounds.maxY - excBounds.minY)
              }
            />
          </clipPath>
        </defs>

        {/* Panel Heading Label above each section */}
        <text
          x={x + w / 2}
          y={y - 16}
          textAnchor="middle"
          fontSize="11.5"
          fontWeight="bold"
          fontFamily="monospace"
          fill="#0f172a"
        >
          {title}
        </text>
        <text
          x={x + w / 2}
          y={y - 4.5}
          textAnchor="middle"
          fontSize="9.5"
          fontFamily="monospace"
          fill="#475569"
        >
          {subtitle}
        </text>

        {/* Surface White Background */}
        {panel === 'face' && isVerticalShaft ? (
          <circle cx={shaftCx} cy={shaftCy} r={shaftR} fill="#ffffff" />
        ) : panel === 'face' && faceDetails ? (
          <path d={faceDetails.closedFillPathD} fill="#ffffff" />
        ) : (
          <rect x={x} y={y} width={w} height={h} fill="#ffffff" />
        )}

        {/* Fitted Field Photograph Layer */}
        {showPhotos && hasPhoto && photo && (
          <g
            clipPath={`url(#${clipId})`}
            style={colorMode === 'bw' ? { filter: 'grayscale(100%) contrast(115%)' } : undefined}
          >
            <FittedPanelPhotoSvgImage
              photoUrl={photo.dataUrl}
              fitConfig={{
                ...fitCfg,
                offsetX: fitCfg.offsetX * scaleX,
                offsetY: fitCfg.offsetY * scaleY,
              }}
              boxX={x}
              boxY={y}
              boxW={w}
              boxH={h}
              overrideOpacity={showSketch ? 0.85 : 1}
            />
          </g>
        )}

        {/* Quiet Photo Placeholder ONLY in Photo-Only mode if user hasn't attached a photo */}
        {displayMode === 'photo_only' && !hasPhoto && (
          <g clipPath={`url(#${clipId})`}>
            <text
              x={x + w / 2}
              y={y + h / 2 + 4}
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="monospace"
              fill="#64748b"
            >
              No photo attached
            </text>
          </g>
        )}

        {/* Mapped Geological Sketch Overlay */}
        {showSketch && (
          <g clipPath={`url(#${clipId})`}>
            <g
              transform={`translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`}
              clipPath={excBounds.hasBenchDivision ? `url(#${activeExcClipId})` : undefined}
            >
              {/* 1. Lithology Fills & Vein / Foliation Bands */}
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
                      isVerticalShaft={isVerticalShaft}
                    />
                  );
                }

                const subsequentErases = strokes
                  .slice(idx + 1)
                  .filter((s) => s.mode === 'lithology_erase' && s.points.length > 0);
                const maskId =
                  subsequentErases.length > 0
                    ? `pullface-mask-${slot.id}-${panel}-${st.id}`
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
                        .map(
                          (p, pIdx) =>
                            `${pIdx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                        )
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
                const lithOpacity = showPhotos && hasPhoto ? 0.56 : 0.9;

                return (
                  <g key={st.id} opacity={lithOpacity}>
                    {maskId && (
                      <defs>
                        <mask
                          id={maskId}
                          maskUnits="userSpaceOnUse"
                          x={pGeom.boxX - 20}
                          y={pGeom.boxY - 20}
                          width={pGeom.boxW + 40}
                          height={pGeom.boxH + 40}
                        >
                          <rect
                            x={pGeom.boxX - 20}
                            y={pGeom.boxY - 20}
                            width={pGeom.boxW + 40}
                            height={pGeom.boxH + 40}
                            fill="white"
                          />
                          {subsequentErases.map((er) => (
                            <path
                              key={er.id}
                              d={buildSmoothSvgPath(er.points)}
                              fill="none"
                              stroke="black"
                              strokeWidth={
                                er.brushRadius <= 8
                                  ? Math.max(2, er.brushRadius)
                                  : er.brushRadius * 2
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
                          fillOpacity={colorMode === 'bw' ? 0.85 : 0.85}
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
              {planes.map((plItem) => (
                <FieldDipSurfaceSvgElement
                  key={plItem.id}
                  surface={plItem}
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
                  isVerticalShaft={isVerticalShaft}
                />
              ))}

              {/* 4. Joint Traces with dip tick & inline labels */}
              {traces.map((tr) => {
                if (tr.points.length < 2) return null;
                const d =
                  tr.lineMode === 'linear'
                    ? tr.points
                        .map(
                          (p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                        )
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
                    {showPhotos && hasPhoto && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={trW + 2.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={0.78}
                      />
                    )}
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

              {/* 5. Water Marks */}
              {waters.map((wm) => (
                <FieldWaterSymbolSvgElement
                  key={wm.id}
                  mark={wm}
                  colorMode={colorMode}
                />
              ))}

              {/* 6. Heading / Benching Hatch Overlay in Panel Coordinates */}
              {excBounds.hasBenchDivision &&
                excBounds.hatchMinY !== null &&
                excBounds.hatchMaxY !== null &&
                excBounds.hatchMaxY > excBounds.hatchMinY && (
                  <rect
                    x={pGeom.boxX}
                    y={excBounds.hatchMinY}
                    width={pGeom.boxW}
                    height={excBounds.hatchMaxY - excBounds.hatchMinY}
                    fill={`url(#${patPrefix}-bench-hatch)`}
                    stroke="#64748b"
                    strokeWidth="2"
                  />
                )}
            </g>
          </g>
        )}

        {/* Half-Face Unexcavated Hatch for Circular Shaft Face */}
        {isShaftHalfFace && panel === 'face' && (
          <g clipPath={`url(#${clipId})`} pointerEvents="none">
            <rect
              x={shaftHalfSide === 'right_half' ? x : shaftCx}
              y={y}
              width={w / 2}
              height={h}
              fill={`url(#${patPrefix}-bench-hatch)`}
              opacity={0.78}
            />
            <line
              x1={shaftCx}
              y1={y}
              x2={shaftCx}
              y2={y + h}
              stroke={shaftMedianStatus === 'closed' ? '#0f172a' : '#dc2626'}
              strokeWidth="2"
              strokeDasharray={shaftMedianStatus === 'closed' ? undefined : '6,4'}
            />
          </g>
        )}

        {/* Survey Overbreak Trace on Face if Present */}
        {panel === 'face' &&
          !isVerticalShaft &&
          round.surveyOverbreak &&
          round.surveyOverbreak.surveyPoints &&
          round.surveyOverbreak.surveyPoints.length >= 2 &&
          (() => {
            const wM = Number(locationItem.widthM) || pGeom.tunnelW || 8;
            const hM = Number(locationItem.heightM) || pGeom.tunnelH || 7;
            const mappedPts = round.surveyOverbreak.surveyPoints.map((pt) => {
              const maybeMetric = pt as { x: number; y: number; xM?: number; yM?: number };
              if (
                typeof maybeMetric.xM === 'number' &&
                typeof maybeMetric.yM === 'number' &&
                !isNaN(maybeMetric.xM) &&
                !isNaN(maybeMetric.yM)
              ) {
                const fx = pGeom.boxX + pGeom.boxW / 2 + (maybeMetric.xM / Math.max(0.1, wM)) * pGeom.boxW;
                const fy = pGeom.boxY + pGeom.boxH - (maybeMetric.yM / Math.max(0.1, hM)) * pGeom.boxH;
                return { x: offsetX + fx * scaleX, y: offsetY + fy * scaleY };
              }
              return { x: offsetX + pt.x * scaleX, y: offsetY + pt.y * scaleY };
            });
            const obColor = colorMode === 'bw' ? '#0f172a' : '#ea580c';
            return (
              <g pointerEvents="none">
                <polyline
                  points={mappedPts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke={obColor}
                  strokeWidth="2"
                  strokeDasharray="6,4"
                />
                {mappedPts.map((pt, idx) => (
                  <circle
                    key={`ob-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r="3"
                    fill={obColor}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                ))}
              </g>
            );
          })()}

        {/* Centerline & SPL Dashed Reference Lines */}
        <g clipPath={`url(#${clipId})`} pointerEvents="none">
          {panel === 'crown' && !isVerticalShaft && (
            <line
              x1={x + w / 2}
              y1={y}
              x2={x + w / 2}
              y2={y + h}
              stroke="#0f172a"
              strokeWidth="1.15"
              strokeDasharray="6 4"
              opacity="0.65"
            />
          )}
          {panel === 'face' && !isVerticalShaft && faceDetails && (
            <>
              <line
                x1={x + w / 2}
                y1={y}
                x2={x + w / 2}
                y2={y + h}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeDasharray="6 4"
                opacity="0.55"
              />
              {faceDetails.showSplLine && (
                <line
                  x1={x}
                  y1={faceDetails.splY}
                  x2={x + w}
                  y2={faceDetails.splY}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                  strokeDasharray="6 4"
                  opacity="0.65"
                />
              )}
            </>
          )}
          {panel === 'face' && isVerticalShaft && (
            <>
              <line
                x1={x}
                y1={shaftCy}
                x2={x + w}
                y2={shaftCy}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeDasharray="6 4"
                opacity="0.6"
              />
              <line
                x1={shaftCx}
                y1={y}
                x2={shaftCx}
                y2={y + h}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeDasharray="6 4"
                opacity="0.6"
              />
            </>
          )}
        </g>

        {/* Outer Engineering Perimeter Border */}
        {panel === 'face' && isVerticalShaft ? (
          <circle
            cx={shaftCx}
            cy={shaftCy}
            r={shaftR}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.8"
          />
        ) : panel === 'face' && faceDetails ? (
          <path
            d={faceDetails.closedFillPathD}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.8"
          />
        ) : (
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.6"
          />
        )}

        {/* Cardinal / Edge Seam Orientation Labels */}
        {!isVerticalShaft && panel === 'crown' && (
          <>
            <text
              x={x - 6}
              y={y + h / 2 + 3}
              textAnchor="end"
              fontSize="9"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#334155"
            >
              L-SPL
            </text>
            <text
              x={x + w + 6}
              y={y + h / 2 + 3}
              textAnchor="start"
              fontSize="9"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#334155"
            >
              R-SPL
            </text>
            <text
              x={x + 4}
              y={y + 11}
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              Face ({slot.toRd.toFixed(1)}m)
            </text>
            <text
              x={x + 4}
              y={y + h - 5}
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              Start ({slot.fromRd.toFixed(1)}m)
            </text>
          </>
        )}
        {!isVerticalShaft && panel === 'left_wall' && (
          <>
            <text
              x={x + 4}
              y={y + 11}
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              L-SPL
            </text>
            <text
              x={x + 4}
              y={y + h - 5}
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              L-INV
            </text>
            <text
              x={x + w / 2}
              y={y + h + 13}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="monospace"
              fill="#475569"
            >
              Start → Face
            </text>
          </>
        )}
        {!isVerticalShaft && panel === 'right_wall' && (
          <>
            <text
              x={x + w - 4}
              y={y + 11}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              R-SPL
            </text>
            <text
              x={x + w - 4}
              y={y + h - 5}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#475569"
            >
              R-INV
            </text>
            <text
              x={x + w / 2}
              y={y + h + 13}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="monospace"
              fill="#475569"
            >
              Face → Start
            </text>
          </>
        )}
      </g>
    );
  };

  // Connector lines linking Crown / Left Wall / Right Wall cleanly to Center Face
  const crownPl = placementByPanel.get('crown');
  const facePl = placementByPanel.get('face');
  const leftPl = placementByPanel.get('left_wall');
  const rightPl = placementByPanel.get('right_wall');

  return (
    <div
      className="fixed inset-0 z-[190] bg-slate-950/85 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${slot.pullLabel} Graphical Face Log`}
    >
      <div
        className="w-full h-full max-w-[1360px] max-h-[92vh] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Read-Only Modal Header */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="font-bold text-white text-sm">{slot.pullLabel} Face Log</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono tabular-nums text-amber-300 font-semibold">
                {isVerticalShaft ? 'Depth' : 'RD'} {slot.fromRd.toFixed(1)}–{slot.toRd.toFixed(1)} m
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="truncate text-slate-400">
                {projectName} / {locationItem.name}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Layer View Segmented Control */}
            <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setDisplayMode('photo_sketch')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  displayMode === 'photo_sketch'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Photo + Sketch
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('sketch_only')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  displayMode === 'sketch_only'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sketch Only
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('photo_only')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  displayMode === 'photo_only'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Photo Only
              </button>
            </div>

            {/* Color Mode */}
            <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setColorMode('color')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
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
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  colorMode === 'bw'
                    ? 'bg-slate-200 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                B&amp;W
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-950 border border-slate-800 px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => applyAnchoredZoom(viewTransform.zoom * 0.8)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums text-slate-300 px-1 min-w-10 text-center">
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
                onClick={handleFitView}
                className="px-1.5 py-0.5 rounded text-[11px] font-semibold text-amber-300 hover:bg-slate-800 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                title="Fit to screen"
              >
                <Maximize2 className="w-3 h-3" />
                Fit
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/80 text-slate-300 hover:text-rose-200 border border-slate-700 cursor-pointer"
              title="Close Pull Face Log (Esc)"
              aria-label="Close Pull Face Log"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Pinch-Zoomable / Drag-Movable Cross-Layout Graphic Canvas */}
        <div
          ref={scrollRef}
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
              setIsDraggingPan(true);
            } else {
              singleDragRef.current = {
                pointerId: e.pointerId,
                prevX: e.clientX,
                prevY: e.clientY,
              };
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
              <pattern
                id={`${patPrefix}-bench-hatch`}
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="10" stroke="#94a3b8" strokeWidth="1.4" />
              </pattern>
            </defs>

            {/* Subtle Fold Reference Connectors (Crown -> Face, Left/Right Walls -> Face) */}
            {!isVerticalShaft && facePl && (
              <g stroke="#94a3b8" strokeWidth="1" strokeDasharray="4,4" opacity="0.8">
                {crownPl && (
                  <>
                    <line
                      x1={crownPl.x}
                      y1={crownPl.y + crownPl.h}
                      x2={facePl.x}
                      y2={facePl.y}
                    />
                    <line
                      x1={crownPl.x + crownPl.w}
                      y1={crownPl.y + crownPl.h}
                      x2={facePl.x + facePl.w}
                      y2={facePl.y}
                    />
                  </>
                )}
                {leftPl && (
                  <>
                    <line
                      x1={leftPl.x + leftPl.w}
                      y1={leftPl.y}
                      x2={facePl.x}
                      y2={leftPl.y}
                    />
                    <line
                      x1={leftPl.x + leftPl.w}
                      y1={leftPl.y + leftPl.h}
                      x2={facePl.x}
                      y2={facePl.y + facePl.h}
                    />
                  </>
                )}
                {rightPl && (
                  <>
                    <line
                      x1={rightPl.x}
                      y1={rightPl.y}
                      x2={facePl.x + facePl.w}
                      y2={rightPl.y}
                    />
                    <line
                      x1={rightPl.x}
                      y1={rightPl.y + rightPl.h}
                      x2={facePl.x + facePl.w}
                      y2={facePl.y + facePl.h}
                    />
                  </>
                )}
              </g>
            )}

            {/* Render All Active Cross-Layout Surfaces */}
            {placements.map((pl) => renderSurfacePanel(pl))}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
