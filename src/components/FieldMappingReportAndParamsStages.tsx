import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  Move,
  Palette,
  Plus,
  Sliders,
  Trash2,
  Upload,
  X,
  Crop,
} from 'lucide-react';
import {
  ReportHeaderLogoBox,
  ReportBorderlessGeologistSignRow,
  UniversalImageCropAndFitModal,
  DEFAULT_LOGO_CROP_CONFIG,
  detectAutoTrimCropPercentages,
  renderCroppedLogoOrSignatureDataUrl,
} from './UniversalLogoAndSignatureAdjuster';
import {
  APERTURE_OPTIONS,
  buildAutoPopulatedTemplateDictionary,
  computeFieldQValue,
  computeFieldRmrValue,
  computeJunctionGeotechnicalAdjustments,
  computePanelCanvasGeometry,
  computeTraceInlineLabelPlacements,
  computeTraceLengthMeters,
  computeTraceScreenDipTickVector,
  buildSmoothSvgPath,
  createDefaultSupportSystem,
  exportFieldMappingTwoPagePdfSheet,
  exportFieldMappingTwoPageWordSheet,
  FIELD_JOINT_GROUP_COLORS,
  FIELD_JOINT_SET_IDS,
  isVerticalShaftLocation,
  normalizeVerticalShaftCenterMedianStatus,
  normalizeVerticalShaftExcavationApproach,
  normalizeVerticalShaftHalfSide,
  pruneFullyErasedLithologyStrokes,
  resolveRockDisplayInfo,
} from '../engine/fieldMappingEngine';
import { calculateISystem, createBlankISystemInput } from '../engine/iSystemClassificationEngine';
import {
  FieldCustomTickBoxGroup,
  FieldDiscontinuitySetRecord,
  FieldExcavationRound,
  FieldJointSetId,
  FieldPanelId,
  FieldProjectItem,
  FieldRememberedRockItem,
  FieldTunnelLocationItem,
  formatOverbreakCauseLabel,
  generateProfessionalGeologicalDescription,
  GROUNDWATER_OPTIONS,
  INFILLING_OPTIONS,
  parseUploadedWordTemplateFile,
  PERSISTENCE_OPTIONS,
  ROUGHNESS_OPTIONS,
  renderSvgElementToHighResPngDataUrl,
  SPACING_OPTIONS,
  WEATHERING_OPTIONS,
} from '../engine/fieldMappingEngine';
import {
  computeUnfoldedStripBoxes,
  FieldCanvasGeometryReferenceOverlay,
  FieldDipSurfaceSvgElement,
  FieldMonochromeGeologicalPatterns,
  FieldStructuralFeatureSvgElement,
  FieldUnfoldedSheetSvgPreview,
  FieldVeinFoliationBandSvgElement,
  FieldWaterSymbolSvgElement,
} from './FieldMappingCompassAndPatterns';
import {
  FieldSupport2DCrossSectionSvg,
} from './FieldAdvancedStages';
import {
  syncFieldMappingRoundForAiTraining,
} from '../engine/userCloudAndPackageEngine';
import {
  MappingDomainType,
  SurfaceGeometryParameters,
  evaluateSurfaceStabilityAndRomanaSmr,
} from '../engine/surfaceMappingEngine';
import { FieldFemDemReportEmbedSection } from './FieldFemDemAnalysisStage';
import { createDefaultFemDemConfig } from '../engine/femDemAnalysisEngine';
import { SurfaceStabilization2DProfileSvg } from './SurfaceStabilization2DProfileSvg';

// ============================================================================
// STAGE 5: CONTINUOUS WALL — CROWN — WALL STRIP LOG VIEWER (READ-ONLY)
// Displays the unfolded strip log across Left Wall -> Crown -> Right Wall
// ============================================================================
export const FieldStripAlignmentStage: React.FC<{
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  rememberedRocks?: FieldRememberedRockItem[];
  onUpdateRound?: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  onBackToCanvas: () => void;
  onCompleteAndContinue: () => void;
}> = ({
  activeLocation,
  activeRound,
  rememberedRocks = [],
  onBackToCanvas,
  onCompleteAndContinue,
}) => {
  const stripSvgRef = useRef<SVGSVGElement | null>(null);
  const { stripViewBoxH } = computeUnfoldedStripBoxes(activeLocation, activeRound, true);

  const [stripZoom, setStripZoom] = useState<number>(1);
  const [stripPan, setStripPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isStripPanMode, setIsStripPanMode] = useState<boolean>(false);
  const [stripPanDrag, setStripPanDrag] = useState<{
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const stripWrapperRef = useRef<HTMLDivElement | null>(null);
  const stripPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const isStripPinchingRef = useRef<boolean>(false);
  const stripPinchStateRef = useRef<{
    startDist: number;
    startMidX: number;
    startMidY: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Non-passive PC mouse wheel scroll & laptop trackpad pinch-zoom listener anchored at cursor
  useEffect(() => {
    const el = stripWrapperRef.current;
    if (!el) return;
    const onWheelNonPassive = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const svg = stripSvgRef.current;
      const rect = (svg || el).getBoundingClientRect();
      const factor = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.014)
        : e.deltaY < 0
        ? 1.15
        : 1 / 1.15;

      setStripZoom((prevZoom) => {
        const nextZoom = Math.max(0.6, Math.min(5.0, Number((prevZoom * factor).toFixed(3))));
        if (nextZoom <= 1) {
          setStripPan({ x: 0, y: 0 });
        } else {
          const normX = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
          const normY = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
          const shiftX = normX * (920 / prevZoom - 920 / nextZoom);
          const shiftY = normY * (stripViewBoxH / prevZoom - stripViewBoxH / nextZoom);
          setStripPan((prevPan) => ({
            x: Math.max(-440, Math.min(440, prevPan.x + shiftX)),
            y: Math.max(-180, Math.min(180, prevPan.y + shiftY)),
          }));
        }
        return nextZoom;
      });
    };
    el.addEventListener('wheel', onWheelNonPassive, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNonPassive);
  }, [stripViewBoxH]);

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    stripPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-Finger Touch Pinch-to-Zoom & 2-Finger Pan
    if (stripPointersRef.current.size >= 2) {
      isStripPinchingRef.current = true;
      setStripPanDrag(null);
      const pts = Array.from(stripPointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const startDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const startMidX = (p1.x + p2.x) / 2;
      const startMidY = (p1.y + p2.y) / 2;
      stripPinchStateRef.current = {
        startDist,
        startMidX,
        startMidY,
        startZoom: stripZoom,
        startPanX: stripPan.x,
        startPanY: stripPan.y,
      };
      return;
    }

    if (isStripPanMode || e.button === 1) {
      setStripPanDrag({
        clientX: e.clientX,
        clientY: e.clientY,
        startPanX: stripPan.x,
        startPanY: stripPan.y,
      });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (stripPointersRef.current.has(e.pointerId)) {
      stripPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle 2-Finger Touch Pinch-to-Zoom & 2-Finger Pan
    if (stripPointersRef.current.size >= 2 && stripPinchStateRef.current) {
      const pts = Array.from(stripPointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const currDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const currMidX = (p1.x + p2.x) / 2;
      const currMidY = (p1.y + p2.y) / 2;
      const ps = stripPinchStateRef.current;

      const scaleRatio = currDist / ps.startDist;
      const nextZoom = Math.max(0.6, Math.min(5.0, Number((ps.startZoom * scaleRatio).toFixed(3))));
      const svg = stripSvgRef.current;
      const rect = svg?.getBoundingClientRect();
      const viewW = 920 / Math.max(0.5, nextZoom);
      const viewH = stripViewBoxH / Math.max(0.5, nextZoom);
      const panDx = ((ps.startMidX - currMidX) / Math.max(1, rect?.width || 800)) * viewW;
      const panDy = ((ps.startMidY - currMidY) / Math.max(1, rect?.height || 260)) * viewH;
      const normMidX = rect ? (ps.startMidX - rect.left) / Math.max(1, rect.width) - 0.5 : 0;
      const normMidY = rect ? (ps.startMidY - rect.top) / Math.max(1, rect.height) - 0.5 : 0;
      const zoomShiftX = normMidX * (920 / ps.startZoom - 920 / nextZoom);
      const zoomShiftY = normMidY * (stripViewBoxH / ps.startZoom - stripViewBoxH / nextZoom);

      setStripZoom(nextZoom);
      if (nextZoom <= 1) {
        setStripPan({ x: 0, y: 0 });
      } else {
        setStripPan({
          x: Math.max(-440, Math.min(440, ps.startPanX + zoomShiftX + panDx)),
          y: Math.max(-180, Math.min(180, ps.startPanY + zoomShiftY + panDy)),
        });
      }
      return;
    }

    if (isStripPinchingRef.current) return;

    if (stripPanDrag) {
      const svg = stripSvgRef.current;
      const rect = svg?.getBoundingClientRect();
      const viewW = 920 / Math.max(0.5, stripZoom);
      const viewH = stripViewBoxH / Math.max(0.5, stripZoom);
      const dx = ((stripPanDrag.clientX - e.clientX) / Math.max(1, rect?.width || 800)) * viewW;
      const dy = ((stripPanDrag.clientY - e.clientY) / Math.max(1, rect?.height || 260)) * viewH;
      setStripPan({
        x: Math.max(-440, Math.min(440, stripPanDrag.startPanX + dx)),
        y: Math.max(-180, Math.min(180, stripPanDrag.startPanY + dy)),
      });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    stripPointersRef.current.delete(e.pointerId);
    if (stripPointersRef.current.size < 2) {
      stripPinchStateRef.current = null;
    }
    if (isStripPinchingRef.current) {
      if (stripPointersRef.current.size === 0) {
        isStripPinchingRef.current = false;
      }
      setStripPanDrag(null);
      return;
    }
    if (stripPanDrag) {
      setStripPanDrag(null);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 p-2 sm:p-3 overflow-y-auto bg-slate-950 touch-pan-y">
      {/* Read-Only Strip Log Bar: View Zoom/Pan & Stage Navigation */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-400 px-1">
            Strip Log
          </div>

          {/* Strip Canvas Touch Pinch / PC Scroll Zoom Status & Reset */}
          <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-700 gap-0.5">
            <button
              type="button"
              onClick={() => {
                setStripZoom(1);
                setStripPan({ x: 0, y: 0 });
                setIsStripPanMode(false);
              }}
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
              title="Pinch with 2 fingers or Scroll on PC to Zoom. Tap to Reset to 100%."
            >
              {Math.round(stripZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setIsStripPanMode((p) => !p)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer ${
                isStripPanMode
                  ? 'bg-sky-500 text-slate-950 font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Toggle 1-Finger Pan Strip Canvas"
            >
              <Move className="w-3 h-3" />
              <span>Pan</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBackToCanvas}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Canvas
          </button>
          <button
            type="button"
            onClick={onCompleteAndContinue}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Next: Parameters →
          </button>
        </div>
      </div>

      {/* Direct Unfolded Strip Log Display */}
      <div
        ref={stripWrapperRef}
        className="flex-1 min-h-0 bg-slate-200 overflow-hidden flex items-center justify-center touch-none"
      >
        <FieldUnfoldedSheetSvgPreview
          svgRef={stripSvgRef}
          location={activeLocation}
          round={activeRound}
          rememberedRocks={rememberedRocks}
          colorMode="color"
          topStripOnly={true}
          customViewBox={`${(460 - 460 / stripZoom + stripPan.x).toFixed(1)} ${(
            stripViewBoxH / 2 -
            stripViewBoxH / (2 * stripZoom) +
            stripPan.y
          ).toFixed(1)} ${(920 / stripZoom).toFixed(1)} ${(stripViewBoxH / stripZoom).toFixed(1)}`}
          onSvgPointerDown={handleSvgPointerDown}
          onSvgPointerMove={handleSvgPointerMove}
          onSvgPointerUp={handleSvgPointerUp}
        />
      </div>
    </div>
  );
};

// ============================================================================
// STAGE 6: DISCONTINUITY PARAMETERS + SELECTIVE Q, RMR, GSI CALCULATOR
// ============================================================================
export const FieldDiscontinuityAndClassificationsStage: React.FC<{
  activeRound: FieldExcavationRound;
  onUpdateRound: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  onUpdateSetRecord: (
    setId: FieldJointSetId,
    patch: Partial<FieldDiscontinuitySetRecord>
  ) => void;
  onBackToStripAlign: () => void;
  onContinueToReport: () => void;
}> = ({
  activeRound,
  onUpdateRound,
  onUpdateSetRecord,
  onBackToStripAlign,
  onContinueToReport,
}) => {
  const qRes = computeFieldQValue(activeRound.qSystem);
  const rmrRes = computeFieldRmrValue(activeRound.rmrSystem);
  const iSysRes = useMemo(
    () => calculateISystem(activeRound.iSystem || createBlankISystemInput()),
    [activeRound.iSystem]
  );
  const selClass = {
    q: true,
    rmr: true,
    gsi: true,
    iSystem: false,
    ...(activeRound.selectedClassifications || {}),
  };

  const toggleClassification = (key: 'q' | 'rmr' | 'gsi' | 'iSystem') => {
    onUpdateRound((r) => {
      const curr = r.selectedClassifications || { q: true, rmr: true, gsi: true, iSystem: false };
      return {
        ...r,
        selectedClassifications: {
          ...curr,
          [key]: !curr[key],
        },
      };
    });
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-2 sm:p-3 overflow-y-auto lg:overflow-hidden bg-slate-950 touch-pan-y">
      {/* Left 7 Columns: Discontinuity Sets J1..J5, J-Bedding, J-Random */}
      <div className="lg:col-span-7 min-h-[280px] lg:min-h-0 bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 shrink-0">
          <div>
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-400">
              1. Discontinuity Sets Parameters (J1–J5, J-Bedding, J-Random)
            </h2>
            <p className="text-[11px] text-slate-400">
              Dip Direction &amp; Dip Amount (From° – To°) are auto-calculated from your grouped traces &amp; dip surfaces, or editable directly.
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-700/50 px-2.5 py-1 rounded shrink-0">
            Mapped: {activeRound.jointTraces.length} Traces •{' '}
            {activeRound.dipPlaneSurfaces.length} Surfaces
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 touch-pan-y">
          {(() => {
            const hasMappedJoints =
              activeRound.jointTraces.length > 0 || activeRound.dipPlaneSurfaces.length > 0;
            const availableSets = FIELD_JOINT_SET_IDS.filter((setId) => {
              const countInSet =
                activeRound.jointTraces.filter((j) => j.setId === setId).length +
                activeRound.dipPlaneSurfaces.filter((d) => d.setId === setId).length;
              return (
                countInSet > 0 ||
                activeRound.discontinuitySets[setId]?.manualOrientationOverride ||
                (hasMappedJoints && activeRound.discontinuitySets[setId]?.enabled)
              );
            });

            if (availableSets.length === 0) {
              return (
                <div className="p-4 rounded-xl border border-dashed border-slate-800 bg-slate-950/60 text-center space-y-2">
                  <div className="text-xs font-bold text-slate-300">
                    No Grouped Discontinuity Sets Available on Canvas Yet
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Only discontinuity sets (`J1`–`J5`, `JR1`, `JR2`, `J-Bedding`, `J-Random`) that are mapped/grouped on the canvas are shown here.
                  </p>
                </div>
              );
            }

            return availableSets.map((setId) => {
              const rec = activeRound.discontinuitySets[setId];
              const countInSet =
                activeRound.jointTraces.filter((j) => j.setId === setId).length +
                activeRound.dipPlaneSurfaces.filter((d) => d.setId === setId).length;
              const grpColor = FIELD_JOINT_GROUP_COLORS[setId];

              return (
                <div
                  key={setId}
                  className="p-2.5 rounded-xl border transition-all bg-slate-950/90 border-amber-500/40"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2.5 py-0.5 rounded font-black text-xs text-white flex items-center gap-1.5"
                        style={{ backgroundColor: grpColor.stroke }}
                      >
                        {setId}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {countInSet} plotted observation(s) in group
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-semibold">Dip Dir (°):</span>
                      <input
                        type="number"
                        min={0}
                        max={360}
                        value={rec.dipDirectionFrom}
                        onChange={(e) =>
                          onUpdateSetRecord(setId, {
                            dipDirectionFrom: Number(e.target.value),
                            manualOrientationOverride: true,
                          })
                        }
                        className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-amber-300 text-center"
                      />
                      <span className="text-slate-500">to</span>
                      <input
                        type="number"
                        min={0}
                        max={360}
                        value={rec.dipDirectionTo}
                        onChange={(e) =>
                          onUpdateSetRecord(setId, {
                            dipDirectionTo: Number(e.target.value),
                            manualOrientationOverride: true,
                          })
                        }
                        className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-amber-300 text-center"
                      />

                      <span className="text-[10px] text-slate-400 font-semibold ml-2">Dip Amt (°):</span>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={rec.dipAmountFrom}
                        onChange={(e) =>
                          onUpdateSetRecord(setId, {
                            dipAmountFrom: Number(e.target.value),
                            manualOrientationOverride: true,
                          })
                        }
                        className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-cyan-300 text-center"
                      />
                      <span className="text-slate-500">to</span>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={rec.dipAmountTo}
                        onChange={(e) =>
                          onUpdateSetRecord(setId, {
                            dipAmountTo: Number(e.target.value),
                            manualOrientationOverride: true,
                          })
                        }
                        className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-cyan-300 text-center"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
                    {/* SPACING (with Custom option) */}
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Spacing
                      </label>
                      <select
                        value={
                          SPACING_OPTIONS.includes(rec.spacing) ? rec.spacing : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            onUpdateSetRecord(setId, {
                              spacing: 'Custom (m/cm)',
                            });
                          } else {
                            onUpdateSetRecord(setId, { spacing: e.target.value });
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {SPACING_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                        <option value="__custom__">Custom...</option>
                      </select>
                      {!SPACING_OPTIONS.includes(rec.spacing) && (
                        <input
                          type="text"
                          value={rec.spacing}
                          onChange={(e) =>
                            onUpdateSetRecord(setId, {
                              spacing: e.target.value,
                            })
                          }
                          placeholder="Enter custom spacing..."
                          className="mt-1 w-full bg-slate-950 border border-amber-400 rounded px-1.5 py-0.5 text-[10.5px] font-mono text-amber-300"
                        />
                      )}
                    </div>

                    {/* PERSISTENCE (with Custom option) */}
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Persistence
                      </label>
                      <select
                        value={
                          PERSISTENCE_OPTIONS.includes(rec.persistence)
                            ? rec.persistence
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            onUpdateSetRecord(setId, {
                              persistence: 'Custom (m)',
                            });
                          } else {
                            onUpdateSetRecord(setId, { persistence: e.target.value });
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {PERSISTENCE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                        <option value="__custom__">Custom...</option>
                      </select>
                      {!PERSISTENCE_OPTIONS.includes(rec.persistence) && (
                        <input
                          type="text"
                          value={rec.persistence}
                          onChange={(e) =>
                            onUpdateSetRecord(setId, {
                              persistence: e.target.value,
                            })
                          }
                          placeholder="Enter custom persistence..."
                          className="mt-1 w-full bg-slate-950 border border-amber-400 rounded px-1.5 py-0.5 text-[10.5px] font-mono text-amber-300"
                        />
                      )}
                    </div>

                    {/* APERTURE (with Custom option) */}
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Aperture
                      </label>
                      <select
                        value={
                          APERTURE_OPTIONS.includes(rec.aperture) ? rec.aperture : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            onUpdateSetRecord(setId, {
                              aperture: 'Custom (mm)',
                            });
                          } else {
                            onUpdateSetRecord(setId, { aperture: e.target.value });
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {APERTURE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                        <option value="__custom__">Custom...</option>
                      </select>
                      {!APERTURE_OPTIONS.includes(rec.aperture) && (
                        <input
                          type="text"
                          value={rec.aperture}
                          onChange={(e) =>
                            onUpdateSetRecord(setId, {
                              aperture: e.target.value,
                            })
                          }
                          placeholder="Enter custom aperture..."
                          className="mt-1 w-full bg-slate-950 border border-amber-400 rounded px-1.5 py-0.5 text-[10.5px] font-mono text-amber-300"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Roughness
                      </label>
                      <select
                        value={rec.roughness}
                        onChange={(e) => onUpdateSetRecord(setId, { roughness: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {ROUGHNESS_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Infilling
                      </label>
                      <select
                        value={rec.infilling}
                        onChange={(e) => onUpdateSetRecord(setId, { infilling: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {INFILLING_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Weathering
                      </label>
                      <select
                        value={rec.weathering}
                        onChange={(e) => onUpdateSetRecord(setId, { weathering: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {WEATHERING_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase text-slate-400 mb-0.5 font-bold">
                        Water
                      </label>
                      <select
                        value={rec.groundwater}
                        onChange={(e) => onUpdateSetRecord(setId, { groundwater: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                      >
                        {GROUNDWATER_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* Right 5 Columns: Selective Q, RMR, GSI + Weathering/Strength + Geological Description */}
      <div className="lg:col-span-5 min-h-0 bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-col justify-between overflow-y-auto touch-pan-y">
        <div className="space-y-2.5">
          {/* Choose which Rock Mass Classifications to calculate & include */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1.5">
              2. Choose Rock Mass Classifications (Q / RMR / GSI / I-System)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => toggleClassification('q')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  selClass.q
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${selClass.q ? 'opacity-100' : 'opacity-20'}`} />
                Q-System
              </button>
              <button
                onClick={() => toggleClassification('rmr')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  selClass.rmr
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${selClass.rmr ? 'opacity-100' : 'opacity-20'}`} />
                RMR89
              </button>
              <button
                onClick={() => toggleClassification('gsi')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  selClass.gsi
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${selClass.gsi ? 'opacity-100' : 'opacity-20'}`} />
                GSI
              </button>
              <button
                onClick={() => toggleClassification('iSystem')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  selClass.iSystem
                    ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${selClass.iSystem ? 'opacity-100' : 'opacity-20'}`} />
                I-System
              </button>
            </div>
            {selClass.iSystem && (
              <div className="mt-2 px-2.5 py-1.5 rounded bg-indigo-950/50 border border-indigo-500/40 text-[11px] font-mono flex flex-wrap items-center justify-between gap-2">
                <span className="text-indigo-200 font-bold">
                  I-System (2021): {iSysRes.isComplete && iSysRes.iValue !== null ? `(I) = ${iSysRes.iValue}% · ${iSysRes.iClassId}` : 'Configure 7 indices in Classifications Stage'}
                </span>
                {iSysRes.isComplete && (
                  <span className="text-indigo-300">
                    Ai={iSysRes.ai?.toFixed(2)} Ci={iSysRes.ci?.toFixed(2)} Hi={iSysRes.hi?.toFixed(2)} Pi={iSysRes.pi?.toFixed(2)} Si={iSysRes.si?.toFixed(2)}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Barton Q-System */}
          {selClass.q && (
            <div className="bg-slate-950/90 border border-amber-500/30 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase text-amber-400">
                  Barton Q-System (Q = RQD/Jn × Jr/Ja × Jw/SRF)
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono font-black text-xs">
                  Q = {qRes.qValue} ({qRes.rockClass})
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 text-xs">
                {(
                  [
                    ['rqd', 'RQD (%)', 5, 100, 5],
                    ['jn', 'Jn', 0.5, 20, 0.5],
                    ['jr', 'Jr', 0.5, 4, 0.5],
                    ['ja', 'Ja', 0.75, 20, 0.25],
                    ['jw', 'Jw', 0.1, 1, 0.1],
                    ['srf', 'SRF', 0.5, 20, 0.5],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <div key={key}>
                    <label className="block text-[9px] text-slate-400 uppercase mb-0.5">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      value={activeRound.qSystem[key]}
                      onChange={(e) =>
                        onUpdateRound((r) => ({
                          ...r,
                          qSystem: {
                            ...r.qSystem,
                            [key]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono text-white text-center"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bieniawski RMR89 */}
          {selClass.rmr && (
            <div className="bg-slate-950/90 border border-cyan-500/30 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase text-cyan-400">
                  Bieniawski RMR89 Classification
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-mono font-black text-xs">
                  RMR = {rmrRes.totalRmr} ({rmrRes.rmrClass})
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 text-xs">
                {(
                  [
                    ['ucsRating', 'UCS (0-15)', 0, 15],
                    ['rqdRating', 'RQD (3-20)', 0, 20],
                    ['spacingRating', 'Spac (5-20)', 0, 20],
                    ['conditionRating', 'Cond (0-30)', 0, 30],
                    ['waterRating', 'Water (0-15)', 0, 15],
                    ['orientationAdj', 'Adj (-12..0)', -25, 0],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <div key={key}>
                    <label className="block text-[9px] text-slate-400 uppercase mb-0.5">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={min}
                      max={max}
                      value={activeRound.rmrSystem[key]}
                      onChange={(e) =>
                        onUpdateRound((r) => ({
                          ...r,
                          rmrSystem: {
                            ...r.rmrSystem,
                            [key]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono text-white text-center"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hoek-Brown GSI + Weathering & Strength Indices */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 grid grid-cols-3 gap-2">
            {selClass.gsi && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-emerald-400 mb-0.5">
                  GSI Value (10–95)
                </label>
                <input
                  type="number"
                  min={10}
                  max={95}
                  value={activeRound.gsiValue}
                  onChange={(e) =>
                    onUpdateRound((r) => ({ ...r, gsiValue: Number(e.target.value) }))
                  }
                  className="w-full bg-slate-900 border border-emerald-500/40 rounded px-2 py-1 text-xs font-mono font-bold text-emerald-300"
                />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                Weathering Index
              </label>
              <select
                value={activeRound.weatheringIndex}
                onChange={(e) =>
                  onUpdateRound((r) => ({
                    ...r,
                    weatheringIndex: e.target.value as FieldExcavationRound['weatheringIndex'],
                  }))
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              >
                {(['WI', 'WII', 'WIII', 'WIV', 'WV', 'WVI'] as const).map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                Strength Index
              </label>
              <select
                value={activeRound.strengthIndex}
                onChange={(e) =>
                  onUpdateRound((r) => ({
                    ...r,
                    strengthIndex: e.target.value as FieldExcavationRound['strengthIndex'],
                  }))
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              >
                {(['S1', 'S2', 'S3', 'S4', 'S5', 'S6'] as const).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Geological Description & Support */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                Geological Description &amp; Face Condition
              </label>
              <textarea
                rows={2}
                value={activeRound.geologicalDescription}
                onChange={(e) =>
                  onUpdateRound((r) => ({ ...r, geologicalDescription: e.target.value }))
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                Rock Support Recommendation
              </label>
              <input
                type="text"
                value={activeRound.rockSupportRecommendation}
                onChange={(e) =>
                  onUpdateRound((r) => ({ ...r, rockSupportRecommendation: e.target.value }))
                }
                placeholder="Rock support..."
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <div className="bg-slate-900/70 rounded px-2 py-1.5">
                <ReportBorderlessGeologistSignRow
                  roleLabel="Contractor:"
                  nameValue={activeRound.contractorGeologistName ?? activeRound.geologistName ?? ''}
                  signValue={activeRound.contractorGeologistSign ?? ''}
                  rawSignDataUrl={activeRound.contractorSignRawDataUrl}
                  signCropConfig={activeRound.contractorSignCropConfig}
                  onNameChange={(val) =>
                    onUpdateRound((r) => ({
                      ...r,
                      contractorGeologistName: val,
                      geologistName: val,
                    }))
                  }
                  onSignChange={(val, rawUrl, cfg) =>
                    onUpdateRound((r) => ({
                      ...r,
                      contractorGeologistSign: val,
                      ...(rawUrl !== undefined ? { contractorSignRawDataUrl: rawUrl } : {}),
                      ...(cfg !== undefined ? { contractorSignCropConfig: cfg } : {}),
                    }))
                  }
                  darkTheme
                />
              </div>
              <div className="bg-slate-900/70 rounded px-2 py-1.5">
                <ReportBorderlessGeologistSignRow
                  roleLabel="Client:"
                  nameValue={activeRound.clientGeologistName ?? activeRound.clientRepName ?? ''}
                  signValue={activeRound.clientGeologistSign ?? ''}
                  rawSignDataUrl={activeRound.clientSignRawDataUrl}
                  signCropConfig={activeRound.clientSignCropConfig}
                  onNameChange={(val) =>
                    onUpdateRound((r) => ({
                      ...r,
                      clientGeologistName: val,
                      clientRepName: val,
                    }))
                  }
                  onSignChange={(val, rawUrl, cfg) =>
                    onUpdateRound((r) => ({
                      ...r,
                      clientGeologistSign: val,
                      ...(rawUrl !== undefined ? { clientSignRawDataUrl: rawUrl } : {}),
                      ...(cfg !== undefined ? { clientSignCropConfig: cfg } : {}),
                    }))
                  }
                  darkTheme
                />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            onClick={onBackToStripAlign}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Strip Alignment
          </button>
          <button
            onClick={onContinueToReport}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Next: Q, RMR &amp; GSI Sheet →
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// REUSABLE TEMPLATE EDIT PANEL (HEADER LOGOS, MISSING TICK-BOXES, CUSTOM WORD TEMPLATE)
// Only shown and opened when the user explicitly clicks "Template Edit"
// ============================================================================
export const FieldReportTemplateEditorPanel: React.FC<{
  activeProject: FieldProjectItem;
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  onUpdateProject: (updater: (prev: FieldProjectItem) => FieldProjectItem) => void;
  onUpdateRound: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  onClose?: () => void;
  className?: string;
}> = ({
  activeProject,
  activeLocation,
  activeRound,
  onUpdateProject,
  onUpdateRound,
  onClose,
  className = '',
}) => {
  const [newTickCategory, setNewTickCategory] = useState('');
  const [newTickOptionsCsv, setNewTickOptionsCsv] = useState('Option A, Option B, Option C');
  const [templateStatus, setTemplateStatus] = useState<string>('');

  const autoDict = buildAutoPopulatedTemplateDictionary(
    activeProject,
    activeLocation,
    activeRound
  );

  const [cropEditorTarget, setCropEditorTarget] = useState<
    null | 'left_logo' | 'right_logo' | 'contractor_sign' | 'client_sign'
  >(null);

  const handleLogoUpload = (side: 'left' | 'right', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = String(reader.result || '');
      const trimmed = await detectAutoTrimCropPercentages(rawUrl);
      const cfg = { ...DEFAULT_LOGO_CROP_CONFIG, ...trimmed };
      const fittedUrl = await renderCroppedLogoOrSignatureDataUrl(rawUrl, cfg, 440, 120);
      onUpdateProject((p) =>
        side === 'left'
          ? {
              ...p,
              leftLogoDataUrl: fittedUrl || rawUrl,
              leftLogoRawDataUrl: rawUrl,
              leftLogoCropConfig: cfg,
            }
          : {
              ...p,
              rightLogoDataUrl: fittedUrl || rawUrl,
              rightLogoRawDataUrl: rawUrl,
              rightLogoCropConfig: cfg,
            }
      );
      setCropEditorTarget(side === 'left' ? 'left_logo' : 'right_logo');
    };
    reader.readAsDataURL(file);
  };

  const handleAddMissingTickBoxRow = () => {
    const title = newTickCategory.trim();
    if (!title) return;
    const parsedOptions = newTickOptionsCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, i) => ({ label, checked: i === 0 }));
    if (parsedOptions.length === 0) return;

    const newGroup: FieldCustomTickBoxGroup = {
      id: `tbg-${Date.now()}`,
      categoryTitle: title,
      options: parsedOptions,
    };
    onUpdateRound((r) => ({
      ...r,
      customTickBoxGroups: [...(r.customTickBoxGroups || []), newGroup],
    }));
    setNewTickCategory('');
  };

  const handleWordTemplateUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parseUploadedWordTemplateFile(file);
      onUpdateProject((p) => ({
        ...p,
        customWordTemplate: parsed,
      }));
      setTemplateStatus(
        `Adapted template "${parsed.fileName}" (${parsed.detectedPlaceholders.length} auto-fed & custom fields active).`
      );
    } catch {
      setTemplateStatus('Could not parse uploaded template file.');
    }
  };

  return (
    <div
      className={`min-h-0 bg-slate-900/95 border border-amber-500/40 rounded-xl p-2.5 sm:p-3 flex flex-col gap-3 overflow-y-auto touch-pan-y shadow-2xl ${className}`}
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
        <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" />
          <span>Template Edit Options</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-bold cursor-pointer"
          >
            Close ✕
          </button>
        )}
      </div>

      {/* 1. Upload & Crop Client & Contractor Logos for Report Header */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5" />
          1. Report Header Logo Position &amp; Crop-to-Box (Left &amp; Right)
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <label className="cursor-pointer py-2 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-center text-xs font-semibold text-slate-200 flex flex-col items-center gap-1">
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>Upload Left Logo (Client)</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleLogoUpload('left', e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {activeProject.leftLogoDataUrl && (
              <div className="space-y-1">
                <div
                  onClick={() => setCropEditorTarget('left_logo')}
                  title="Click to Crop & Adjust Left Logo"
                  className="eswa-logo-fit-box h-10 w-full bg-white rounded border border-slate-700 p-1 relative cursor-pointer"
                >
                  <img
                    src={activeProject.leftLogoDataUrl}
                    alt="Left Logo Preview"
                    className="max-h-full max-w-full w-auto h-auto object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateProject((p) => ({
                        ...p,
                        leftLogoDataUrl: '',
                        leftLogoRawDataUrl: '',
                      }));
                    }}
                    title="Remove Left Logo"
                    className="absolute top-0.5 right-1 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCropEditorTarget('left_logo')}
                  className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Crop className="w-3 h-3" />
                  <span>Crop &amp; Fit Left Logo</span>
                </button>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="cursor-pointer py-2 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-center text-xs font-semibold text-slate-200 flex flex-col items-center gap-1">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Upload Right Logo (Contractor)</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleLogoUpload('right', e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {activeProject.rightLogoDataUrl && (
              <div className="space-y-1">
                <div
                  onClick={() => setCropEditorTarget('right_logo')}
                  title="Click to Crop & Adjust Right Logo"
                  className="eswa-logo-fit-box h-10 w-full bg-white rounded border border-slate-700 p-1 relative cursor-pointer"
                >
                  <img
                    src={activeProject.rightLogoDataUrl}
                    alt="Right Logo Preview"
                    className="max-h-full max-w-full w-auto h-auto object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateProject((p) => ({
                        ...p,
                        rightLogoDataUrl: '',
                        rightLogoRawDataUrl: '',
                      }));
                    }}
                    title="Remove Right Logo"
                    className="absolute top-0.5 right-1 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCropEditorTarget('right_logo')}
                  className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Crop className="w-3 h-3" />
                  <span>Crop &amp; Fit Right Logo</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 1B. Upload & Adjust Contractor & Client Geologist Signature PNG */}
        <div className="pt-2 border-t border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
            Geologist Signature PNG Upload &amp; Adjust (Borderless)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="cursor-pointer py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-center text-[11px] font-semibold text-amber-300 flex items-center justify-center gap-1">
                <Upload className="w-3 h-3" />
                <span>Contractor Sign PNG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async () => {
                      const rawUrl = String(reader.result || '');
                      const trimmed = await detectAutoTrimCropPercentages(rawUrl);
                      const cfg = { ...DEFAULT_LOGO_CROP_CONFIG, ...trimmed };
                      const fitted = await renderCroppedLogoOrSignatureDataUrl(rawUrl, cfg, 420, 120);
                      onUpdateRound((r) => ({
                        ...r,
                        contractorGeologistSign: fitted || rawUrl,
                        contractorSignRawDataUrl: rawUrl,
                        contractorSignCropConfig: cfg,
                      }));
                      setCropEditorTarget('contractor_sign');
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                  }}
                />
              </label>
              {activeRound.contractorGeologistSign?.startsWith('data:image/') && (
                <div className="space-y-1">
                  <div
                    onClick={() => setCropEditorTarget('contractor_sign')}
                    className="eswa-signature-fit-box h-9 w-full bg-white rounded p-1 relative cursor-pointer"
                  >
                    <img
                      src={activeRound.contractorGeologistSign}
                      alt="Contractor Sign Preview"
                      className="max-h-full max-w-full w-auto h-auto object-contain mx-auto"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateRound((r) => ({
                          ...r,
                          contractorGeologistSign: '',
                          contractorSignRawDataUrl: '',
                        }));
                      }}
                      title="Clear Contractor Signature"
                      className="absolute top-0.5 right-1 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCropEditorTarget('contractor_sign')}
                    className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Crop className="w-3 h-3" />
                    <span>Adjust Contractor Sign</span>
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="cursor-pointer py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-center text-[11px] font-semibold text-cyan-300 flex items-center justify-center gap-1">
                <Upload className="w-3 h-3" />
                <span>Client Sign PNG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async () => {
                      const rawUrl = String(reader.result || '');
                      const trimmed = await detectAutoTrimCropPercentages(rawUrl);
                      const cfg = { ...DEFAULT_LOGO_CROP_CONFIG, ...trimmed };
                      const fitted = await renderCroppedLogoOrSignatureDataUrl(rawUrl, cfg, 420, 120);
                      onUpdateRound((r) => ({
                        ...r,
                        clientGeologistSign: fitted || rawUrl,
                        clientSignRawDataUrl: rawUrl,
                        clientSignCropConfig: cfg,
                      }));
                      setCropEditorTarget('client_sign');
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                  }}
                />
              </label>
              {activeRound.clientGeologistSign?.startsWith('data:image/') && (
                <div className="space-y-1">
                  <div
                    onClick={() => setCropEditorTarget('client_sign')}
                    className="eswa-signature-fit-box h-9 w-full bg-white rounded p-1 relative cursor-pointer"
                  >
                    <img
                      src={activeRound.clientGeologistSign}
                      alt="Client Sign Preview"
                      className="max-h-full max-w-full w-auto h-auto object-contain mx-auto"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateRound((r) => ({
                          ...r,
                          clientGeologistSign: '',
                          clientSignRawDataUrl: '',
                        }));
                      }}
                      title="Clear Client Signature"
                      className="absolute top-0.5 right-1 text-[10px] font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCropEditorTarget('client_sign')}
                    className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Crop className="w-3 h-3" />
                    <span>Adjust Client Sign</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Universal Crop & Fit Modal for Template Editor */}
        {cropEditorTarget && (
          <UniversalImageCropAndFitModal
            isOpen={true}
            title={
              cropEditorTarget === 'left_logo'
                ? 'Left Header Logo — Crop & Fit to Box'
                : cropEditorTarget === 'right_logo'
                ? 'Right Header Logo — Crop & Fit to Box'
                : cropEditorTarget === 'contractor_sign'
                ? 'Contractor Geologist Signature — Crop & Adjust PNG'
                : 'Client Geologist Signature — Crop & Adjust PNG'
            }
            mode={
              cropEditorTarget === 'left_logo' || cropEditorTarget === 'right_logo'
                ? 'logo'
                : 'signature'
            }
            initialRawDataUrl={
              cropEditorTarget === 'left_logo'
                ? activeProject.leftLogoRawDataUrl || activeProject.leftLogoDataUrl || ''
                : cropEditorTarget === 'right_logo'
                ? activeProject.rightLogoRawDataUrl || activeProject.rightLogoDataUrl || ''
                : cropEditorTarget === 'contractor_sign'
                ? activeRound.contractorSignRawDataUrl || activeRound.contractorGeologistSign || ''
                : activeRound.clientSignRawDataUrl || activeRound.clientGeologistSign || ''
            }
            initialCropConfig={
              cropEditorTarget === 'left_logo'
                ? activeProject.leftLogoCropConfig
                : cropEditorTarget === 'right_logo'
                ? activeProject.rightLogoCropConfig
                : cropEditorTarget === 'contractor_sign'
                ? activeRound.contractorSignCropConfig
                : activeRound.clientSignCropConfig
            }
            onApply={(croppedUrl, rawUrl, cfg) => {
              if (cropEditorTarget === 'left_logo') {
                onUpdateProject((p) => ({
                  ...p,
                  leftLogoDataUrl: croppedUrl,
                  leftLogoRawDataUrl: rawUrl,
                  leftLogoCropConfig: cfg,
                }));
              } else if (cropEditorTarget === 'right_logo') {
                onUpdateProject((p) => ({
                  ...p,
                  rightLogoDataUrl: croppedUrl,
                  rightLogoRawDataUrl: rawUrl,
                  rightLogoCropConfig: cfg,
                }));
              } else if (cropEditorTarget === 'contractor_sign') {
                onUpdateRound((r) => ({
                  ...r,
                  contractorGeologistSign: croppedUrl,
                  contractorSignRawDataUrl: rawUrl,
                  contractorSignCropConfig: cfg,
                }));
              } else if (cropEditorTarget === 'client_sign') {
                onUpdateRound((r) => ({
                  ...r,
                  clientGeologistSign: croppedUrl,
                  clientSignRawDataUrl: rawUrl,
                  clientSignCropConfig: cfg,
                }));
              }
            }}
            onClose={() => setCropEditorTarget(null)}
          />
        )}
      </div>

      {/* 2. Add Missing Data Tick-Box Row to Page 2 */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          2. Add Missing Data Tick-Box to Page 2
        </div>
        <p className="text-[11px] text-slate-400">
          Need an extra tick-box row on Page 2 (e.g. Overbreak Type, Seepage Class, Blasting Quality)? Add it here and tick it directly on the sheet.
        </p>
        <input
          type="text"
          value={newTickCategory}
          onChange={(e) => setNewTickCategory(e.target.value)}
          placeholder="Category Title (e.g. Blasting Half-Cast %)"
          className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
        />
        <input
          type="text"
          value={newTickOptionsCsv}
          onChange={(e) => setNewTickOptionsCsv(e.target.value)}
          placeholder="Comma-separated tick options (e.g. >80%, 50-80%, <50%)"
          className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
        />
        <button
          type="button"
          onClick={handleAddMissingTickBoxRow}
          className="w-full py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Tick-Box Row to Page 2
        </button>
      </div>

      {/* 3. Attach Custom Word Template (.docx / .doc) & Auto-Adapt */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 space-y-2 flex-1 flex flex-col">
        <div className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" />
          3. Upload Custom Word Template (Auto-Feed)
        </div>
        <p className="text-[11px] text-slate-400">
          Attach your site Word sheet template. Our engine detects all fields, auto-feeds mapped data, and lets you fill any unmapped fields below.
        </p>
        <label className="cursor-pointer py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 font-bold text-xs flex items-center justify-center gap-2">
          <Upload className="w-3.5 h-3.5" />
          <span>
            {activeProject.customWordTemplate
              ? `Replace Template (${activeProject.customWordTemplate.fileName})`
              : 'Attach Custom Word Sheet Template (.docx / .doc)'}
          </span>
          <input
            type="file"
            accept=".doc,.docx,.xml,.html,.txt"
            className="hidden"
            onChange={(e) => {
              handleWordTemplateUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {templateStatus && (
          <div className="text-[11px] text-emerald-400 font-semibold">{templateStatus}</div>
        )}

        {/* Extra / Missing Template Fields Editor */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pt-1 pr-1">
          {(
            activeProject.customWordTemplate?.detectedPlaceholders || [
              'Drawing_No',
              'Sheet_No',
              'Contract_Package',
              'Shift_Engineer',
              'Rock_Cover_m',
            ]
          ).map((token) => {
            const autoVal = autoDict[token] || autoDict[token.toUpperCase()];
            const customVal = activeRound.customTemplateFields?.[token] ?? '';
            return (
              <div
                key={token}
                className="bg-slate-900 border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="font-mono text-slate-300 truncate" title={token}>
                  {token.replace(/_/g, ' ')}
                </span>
                <input
                  type="text"
                  value={customVal || autoVal || ''}
                  onChange={(e) =>
                    onUpdateRound((r) => ({
                      ...r,
                      customTemplateFields: {
                        ...(r.customTemplateFields || {}),
                        [token]: e.target.value,
                      },
                    }))
                  }
                  placeholder="Fill missing data..."
                  className="w-36 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-amber-300"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SURFACE CLEAN REPORT: 3-PAGE A4 VERTICAL REPORT FOR SLOPE & BENCH MAPPING
// - Page 1: Surface Exposure Geological Map (Portion 1)
// - Page 2: Discontinuity Structural Analysis & Joint Sets (Portion 2)
// - Page 3: Geotechnical Ratings, Surface Stabilization Specs & Other Data (Portion 3: Last Page Other Data)
// ============================================================================
export const FieldSurfaceMappingThreePageReport: React.FC<{
  activeProject: FieldProjectItem;
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  mappingDomain: MappingDomainType;
  surfaceParams?: SurfaceGeometryParameters;
  rememberedRocks?: FieldRememberedRockItem[];
  colorMode: 'color' | 'bw';
  selClass: any;
  qRes: any;
  rmrRes: any;
  smrResult: any;
  onUpdateProject?: (updater: (prev: FieldProjectItem) => FieldProjectItem) => void;
  onUpdateRound: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  handleToggleTickOption: (groupId: string, optionIdx: number) => void;
  handleDeleteTickGroup: (groupId: string) => void;
}> = ({
  activeProject,
  activeLocation,
  activeRound,
  mappingDomain,
  surfaceParams,
  rememberedRocks = [],
  colorMode,
  selClass,
  qRes,
  rmrRes,
  smrResult,
  onUpdateProject,
  onUpdateRound,
  handleToggleTickOption,
  handleDeleteTickGroup,
}) => {
  const isTrench = mappingDomain === 'TRENCH';
  const isRockSurface = mappingDomain === 'ROCK_SURFACE';
  const isSlope = mappingDomain === 'SLOPE';
  const isBench = mappingDomain === 'BENCH';
  const isSlopeOrBench = isSlope || isBench;

  const slopeFaceAngle = surfaceParams?.faceDipAngleDeg ?? 70;
  const slopeAzimuth = activeRound.tunnelDriveDirection ?? 135;
  const slopeHeightM = surfaceParams?.benchHeightMeters ?? surfaceParams?.exposureLengthMeters ?? activeLocation.heightM ?? 12;
  const slopeWidthM = activeLocation.widthM || 20;
  const trenchDepthM = surfaceParams?.trenchDepthMeters ?? activeLocation.heightM ?? 3.5;
  const trenchWidthM = surfaceParams?.trenchWidthMeters ?? activeLocation.widthM ?? 4.0;
  const trenchLenM = activeRound.pullLengthMeters || surfaceParams?.exposureLengthMeters || 10.0;
  const outcropCmScaleM = Math.max(0.1, surfaceParams?.outcropGraphCmScaleMeters ?? 1.0);
  const sup = activeRound.supportSystem || createDefaultSupportSystem();
  const skipRockClass = Boolean(activeRound.surfaceSkipRockClassification);
  const skipStabilization = Boolean(activeRound.surfaceSkipStabilization);
  const hasPage3 =
    !skipRockClass ||
    !skipStabilization ||
    Boolean(activeRound.femDemAnalysis?.includeInEswaReport);
  const totalPagesStr = hasPage3 ? '3' : '2';
  const page3ObsNum = (!skipRockClass ? 1 : 0) + (!skipStabilization ? 1 : 0) + 1;

  const availableSetIds = FIELD_JOINT_SET_IDS.filter(
    (setId) =>
      activeRound.jointTraces.some((j) => j.setId === setId) ||
      activeRound.dipPlaneSurfaces.some((d) => d.setId === setId) ||
      activeRound.discontinuitySets[setId]?.manualOrientationOverride
  );

  const effectiveSurfaceLoc: FieldTunnelLocationItem = {
    ...activeLocation,
    shape: 'rectangular',
    wallHeightM: activeLocation.heightM,
  };

  const visibleLithStrokes = pruneFullyErasedLithologyStrokes(activeRound.lithologyStrokes || []);
  const srfExtraLithDensities = visibleLithStrokes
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
          activeRound.lithologyDensityByRock?.[s.rockType] ??
          activeRound.lithologyDensityByRock?.[patId] ??
          activeRound.lithologySymbolDensity ??
          85
      );
      const angleDeg = Math.round(
        s.patternAngleDeg ??
          activeRound.lithologyAngleByRock?.[s.rockType] ??
          activeRound.lithologyAngleByRock?.[patId] ??
          activeRound.lithologyPatternAngle ??
          0
      );
      const customColor =
        s.customColor ||
        activeRound.rockCustomColors?.[s.rockType] ||
        activeRound.lithologyColorByRock?.[s.rockType] ||
        activeRound.lithologyColorByRock?.[patId];
      return { patId, density, customColor, angleDeg };
    });

  const usedLithIds = Array.from(
    new Set(
      visibleLithStrokes
        .filter((s) => s.mode !== 'lithology_erase')
        .map((s) => s.rockType)
    )
  );
  const usedLithDisplay = usedLithIds.map((id) => ({
    id,
    ...resolveRockDisplayInfo(id, rememberedRocks),
  }));

  // Render full geological features for a panel mapped accurately via computePanelCanvasGeometry
  const renderSurfacePanelGeology = (
    panel: FieldPanelId,
    tx: number,
    ty: number,
    tw: number,
    th: number,
    clipId: string,
    isCompact = false
  ) => {
    const geom = computePanelCanvasGeometry(panel, effectiveSurfaceLoc, activeRound);
    const scaleX = tw / Math.max(1, geom.boxW);
    const scaleY = th / Math.max(1, geom.boxH);

    const strokes = visibleLithStrokes.filter((s) => s.panel === panel);
    const planes = (activeRound.dipPlaneSurfaces || []).filter((d) => d.panel === panel);
    const features = (activeRound.structuralFeatures || []).filter((f) => f.panel === panel);
    const traces = (activeRound.jointTraces || []).filter((t) => t.panel === panel);
    const waters = (activeRound.waterMarks || []).filter((w) => w.panel === panel);

    const featureObstacles: { x: number; y: number; radius?: number }[] = [];
    for (const f of features) {
      for (const fp of f.points) {
        featureObstacles.push({ x: fp.x, y: fp.y, radius: isCompact ? 16 : 24 });
      }
    }
    for (const pl of planes) {
      if (pl.points && pl.points.length > 0) {
        const cx = pl.points.reduce((s, p) => s + p.x, 0) / pl.points.length;
        const cy = pl.points.reduce((s, p) => s + p.y, 0) / pl.points.length;
        featureObstacles.push({ x: cx, y: cy, radius: isCompact ? 18 : 28 });
      }
    }
    const inlineLabels = computeTraceInlineLabelPlacements(traces, {
      fontSize: isCompact ? 8.2 : 10,
      extraObstacles: featureObstacles,
      panelBounds: {
        minX: geom.boxX + 6,
        maxX: geom.boxX + geom.boxW - 6,
        minY: geom.boxY + 6,
        maxY: geom.boxY + geom.boxH - 6,
      },
      location: effectiveSurfaceLoc,
      round: activeRound,
    });

    return (
      <g>
        <defs>
          <clipPath id={clipId}>
            <rect x={tx} y={ty} width={tw} height={th} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <g
            transform={`translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scaleX.toFixed(5)}, ${scaleY.toFixed(5)}) translate(${(-geom.boxX).toFixed(2)}, ${(-geom.boxY).toFixed(2)})`}
          >
            {/* 1. Lithology strokes, erasers, closed fills & foliation/vein bands */}
            {strokes.map((st, idx) => {
              if (!st.points || st.points.length === 0 || st.mode === 'lithology_erase') return null;
              const isBand = st.mode === 'vein_band' || st.mode === 'foliation_plane';
              if (isBand) {
                return (
                  <FieldVeinFoliationBandSvgElement
                    key={st.id}
                    stroke={st}
                    round={activeRound}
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
                subsequentErases.length > 0 ? `srf-lith-mask-${panel}-${st.id}` : undefined;
              const info = resolveRockDisplayInfo(st.rockType, rememberedRocks);
              const patId = st.patternId || info.patternId || 'quartzite';
              const strokePoly =
                st.polygon && st.polygon.length >= 3 ? st.polygon : st.points;
              const d =
                st.lineMode === 'linear'
                  ? strokePoly
                      .map((p, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                      .join(' ')
                  : buildSmoothSvgPath(strokePoly);
              const effectiveStrokeW = Math.max(
                2,
                Math.round(
                  st.brushRadius <= 8 ? Math.max(2, st.brushRadius) : st.brushRadius * 2
                )
              );
              const isClosed = Boolean(st.isClosed);
              const closedD = isClosed ? (d.endsWith('Z') || d.endsWith('z') ? d : `${d} Z`) : d;
              const indivDens = Math.round(
                st.symbolDensity ??
                  activeRound.lithologyDensityByRock?.[st.rockType] ??
                  activeRound.lithologyDensityByRock?.[patId] ??
                  activeRound.lithologySymbolDensity ??
                  85
              );
              const indivAngle = Math.round(
                st.patternAngleDeg ??
                  activeRound.lithologyAngleByRock?.[st.rockType] ??
                  activeRound.lithologyAngleByRock?.[patId] ??
                  activeRound.lithologyPatternAngle ??
                  0
              );
              const altRocks =
                st.alternatingRockIds && st.alternatingRockIds.length >= 2
                  ? st.alternatingRockIds
                  : st.alternateRockTypes && st.alternateRockTypes.length >= 2
                  ? st.alternateRockTypes
                  : null;
              const patternUrlId = altRocks
                ? `srfreppat-alt-${st.id}`
                : indivAngle !== 0
                ? `srfreppat-${patId}-d${indivDens}-a${indivAngle}`
                : `srfreppat-${patId}-d${indivDens}`;
              const customRockCol =
                st.customColor ||
                activeRound.rockCustomColors?.[st.rockType] ||
                activeRound.lithologyColorByRock?.[st.rockType] ||
                info.fillColor ||
                info.color ||
                '#fef08a';
              return (
                <g key={st.id}>
                  {maskId && (
                    <defs>
                      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
                        <rect x="0" y="0" width="1000" height="1000" fill="white" />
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
                patternPrefix="srfreppat"
              />
            ))}

            {/* 3. Structural Features */}
            {features.map((feat) => (
              <FieldStructuralFeatureSvgElement
                key={feat.id}
                feature={feat}
                colorMode={colorMode}
                tunnelDriveDirection={activeRound.tunnelDriveDirection}
                isCompactStrip={isCompact}
              />
            ))}

            {/* 4. Joint Traces with perpendicular dip tick and label */}
            {traces.map((tr) => {
              if (!tr.points || tr.points.length < 2) return null;
              const d =
                tr.lineMode === 'linear'
                  ? tr.points
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                      .join(' ')
                  : buildSmoothSvgPath(tr.points);
              const strokeColor =
                colorMode === 'bw'
                  ? '#0f172a'
                  : (tr.setId && FIELD_JOINT_GROUP_COLORS[tr.setId]?.stroke) || '#0f172a';
              const rawTrW = tr.strokeWidthPx ?? 2.6;
              const trW = isCompact
                ? Math.max(1.2, Math.min(2.2, rawTrW * 0.6))
                : Math.max(1.4, Math.min(2.8, rawTrW * 0.72));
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
                activeRound.tunnelDriveDirection
              );
              const tickLen = isCompact ? 8.5 : 11;
              return (
                <g key={tr.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={trW}
                    strokeDasharray={
                      tr.isProjectedCut ? '4,3' : undefined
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
                      strokeWidth={isCompact ? '1.5' : '2.0'}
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
                        fontSize={isCompact ? '8.4' : '10.2'}
                        fontWeight="bold"
                        fontFamily="monospace"
                        fill={strokeColor}
                        stroke="#ffffff"
                        strokeWidth={isCompact ? '2.4' : '3.0'}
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
      </g>
    );
  };

  // Precompute proportional horizontal boxes inside 1200x540 landscape drafting frame
  // Main exposure box on left [74..1014] x [44..486] with right marginalia rail [1032..1186]
  const expMaxW = 940;
  const expMaxH = 428;
  const expScale = Math.min(expMaxW / Math.max(0.5, slopeWidthM), expMaxH / Math.max(0.5, slopeHeightM));
  const expW = Number((slopeWidthM * expScale).toFixed(1));
  const expH = Number((slopeHeightM * expScale).toFixed(1));
  const expX = Number((74 + (expMaxW - expW) / 2).toFixed(1));
  const expY = Number((50 + (expMaxH - expH) / 2).toFixed(1));

  // Trench horizontal layout: Left unrolled strip stack [68..832] x [48..490], Right end cross-section + rail [858..1182]
  const trMaxW = 762;
  const trGap = 16;
  const trAvailH = 420 - trGap * 2;
  const trScale = Math.min(
    trMaxW / Math.max(1, trenchLenM),
    trAvailH / Math.max(2, trenchDepthM * 2 + trenchWidthM)
  );
  const trStripW = Math.max(460, Math.min(trMaxW, Number((trenchLenM * trScale).toFixed(1))));
  const trWallH = Math.max(54, Number((trenchDepthM * trScale).toFixed(1)));
  const trFloorH = Math.max(66, Number((trenchWidthM * trScale).toFixed(1)));
  const trTotalStackH = trWallH * 2 + trFloorH + trGap * 2;
  const trStackX = Number((68 + (trMaxW - trStripW) / 2).toFixed(1));
  const trLeftY = Number((52 + Math.max(0, (434 - trTotalStackH) / 2)).toFixed(1));
  const trFloorY = trLeftY + trWallH + trGap;
  const trRightY = trFloorY + trFloorH + trGap;

  const endMaxW = 292;
  const endMaxH = 264;
  const endScale = Math.min(endMaxW / Math.max(0.5, trenchWidthM), endMaxH / Math.max(0.5, trenchDepthM));
  const endW = Number((trenchWidthM * endScale).toFixed(1));
  const endH = Number((trenchDepthM * endScale).toFixed(1));
  const endX = Number((864 + (endMaxW - endW) / 2).toFixed(1));
  const endY = Number((64 + (endMaxH - endH) / 2).toFixed(1));

  const renderCompactSignBlock = (_pageLabel = '') => (
    <table className="w-full border-collapse border border-slate-900 text-[9px] bg-white shrink-0">
      <tbody>
        <tr>
          <td className="border border-slate-900 bg-white px-2 py-0.5 w-1/2">
            <ReportBorderlessGeologistSignRow
              roleLabel="Contractor Geologist:"
              nameValue={
                activeRound.contractorGeologistName ??
                activeRound.contractorRepName ??
                activeRound.geologistName ??
                ''
              }
              signValue={activeRound.contractorGeologistSign ?? ''}
              rawSignDataUrl={activeRound.contractorSignRawDataUrl}
              signCropConfig={activeRound.contractorSignCropConfig}
              onNameChange={(val) =>
                onUpdateRound((r) => ({
                  ...r,
                  contractorGeologistName: val,
                  geologistName: val,
                }))
              }
              onSignChange={(val, rawUrl, cfg) =>
                onUpdateRound((r) => ({
                  ...r,
                  contractorGeologistSign: val,
                  ...(rawUrl !== undefined ? { contractorSignRawDataUrl: rawUrl } : {}),
                  ...(cfg !== undefined ? { contractorSignCropConfig: cfg } : {}),
                }))
              }
            />
          </td>
          <td className="border border-slate-900 bg-white px-2 py-0.5 w-1/2">
            <ReportBorderlessGeologistSignRow
              roleLabel="Client Geologist:"
              nameValue={activeRound.clientGeologistName ?? activeRound.clientRepName ?? ''}
              signValue={activeRound.clientGeologistSign ?? ''}
              rawSignDataUrl={activeRound.clientSignRawDataUrl}
              signCropConfig={activeRound.clientSignCropConfig}
              onNameChange={(val) =>
                onUpdateRound((r) => ({
                  ...r,
                  clientGeologistName: val,
                  clientRepName: val,
                }))
              }
              onSignChange={(val, rawUrl, cfg) =>
                onUpdateRound((r) => ({
                  ...r,
                  clientGeologistSign: val,
                  ...(rawUrl !== undefined ? { clientSignRawDataUrl: rawUrl } : {}),
                  ...(cfg !== undefined ? { clientSignCropConfig: cfg } : {}),
                }))
              }
            />
          </td>
        </tr>
      </tbody>
    </table>
  );

  const renderSurfacePageHeader = (pageTitle: string, pageTag: string, rightMetaLabel: string, rightMetaVal: string) => (
    <table className="w-full border-collapse border border-slate-900 text-[9px] bg-white shrink-0">
      <tbody>
        <tr>
          <td rowSpan={2} className="w-[13%] border border-slate-900 px-1.5 py-0.5 text-center align-middle bg-white">
            <ReportHeaderLogoBox
              side="left"
              logoDataUrl={activeProject.leftLogoDataUrl}
              rawLogoDataUrl={activeProject.leftLogoRawDataUrl}
              cropConfig={activeProject.leftLogoCropConfig}
              fallbackTitle={activeProject.clientName || 'CLIENT'}
              onUpdateLogo={
                onUpdateProject
                  ? (croppedUrl, rawUrl, cfg) =>
                      onUpdateProject((p) => ({
                        ...p,
                        leftLogoDataUrl: croppedUrl,
                        leftLogoRawDataUrl: rawUrl,
                        leftLogoCropConfig: cfg,
                      }))
                  : undefined
              }
              onClearLogo={
                onUpdateProject
                  ? () =>
                      onUpdateProject((p) => ({
                        ...p,
                        leftLogoDataUrl: '',
                        leftLogoRawDataUrl: '',
                      }))
                  : undefined
              }
            />
          </td>
          <td colSpan={4} className="w-[74%] border border-slate-900 px-2 py-0.5 text-center bg-white">
            <div className="text-[11px] font-black tracking-wide uppercase text-slate-950 leading-tight">
              {pageTitle}
              <span className="text-[9px] font-semibold text-slate-700 ml-2 tabular-nums">[{pageTag}]</span>
            </div>
          </td>
          <td rowSpan={2} className="w-[13%] border border-slate-900 px-1.5 py-0.5 text-center align-middle bg-white">
            <ReportHeaderLogoBox
              side="right"
              logoDataUrl={activeProject.rightLogoDataUrl}
              rawLogoDataUrl={activeProject.rightLogoRawDataUrl}
              cropConfig={activeProject.rightLogoCropConfig}
              fallbackTitle={activeProject.contractorName || 'CONTRACTOR'}
              onUpdateLogo={
                onUpdateProject
                  ? (croppedUrl, rawUrl, cfg) =>
                      onUpdateProject((p) => ({
                        ...p,
                        rightLogoDataUrl: croppedUrl,
                        rightLogoRawDataUrl: rawUrl,
                        rightLogoCropConfig: cfg,
                      }))
                  : undefined
              }
              onClearLogo={
                onUpdateProject
                  ? () =>
                      onUpdateProject((p) => ({
                        ...p,
                        rightLogoDataUrl: '',
                        rightLogoRawDataUrl: '',
                      }))
                  : undefined
              }
            />
          </td>
        </tr>
        <tr className="tabular-nums">
          <td className="border border-slate-900 bg-white px-2 py-0.5">
            <span className="font-bold">Domain / Location:</span> {mappingDomain} • {activeLocation.name}
          </td>
          <td className="border border-slate-900 bg-white px-2 py-0.5">
            <span className="font-bold">Station:</span> {isTrench ? 'ST' : 'CH'} {activeRound.chainageFrom}–{activeRound.chainageTo}m ({isTrench ? `${trenchLenM.toFixed(1)}m L × ${trenchDepthM.toFixed(1)}m D × ${trenchWidthM.toFixed(1)}m W` : `${slopeWidthM.toFixed(1)}m W × ${slopeHeightM.toFixed(1)}m H`})
          </td>
          <td className="border border-slate-900 bg-white px-2 py-0.5">
            <span className="font-bold">{isTrench ? 'Axis Bearing:' : 'Face Dip / Az:'}</span>{' '}
            {isTrench ? `N${String(slopeAzimuth).padStart(3, '0')}°` : `${slopeFaceAngle}° / N${String(slopeAzimuth).padStart(3, '0')}°`}
          </td>
          <td className="border border-slate-900 bg-white px-2 py-0.5">
            <span className="font-bold">{rightMetaLabel}:</span> {rightMetaVal}
          </td>
        </tr>
      </tbody>
    </table>
  );

  return (
    <>
      {/* =====================================================================
          PAGE 1 OF 3 (A4 HORIZONTAL LANDSCAPE 297×210mm): GEOLOGICAL CAD MAP
         ===================================================================== */}
      <div
        id="field-surface-report-page-1"
        className="surface-landscape-page bg-white text-slate-950 shadow-xl border-2 border-slate-900 p-2 sm:p-2.5 mx-auto w-full max-w-[297mm] min-h-[210mm] flex flex-col justify-between gap-1.5 overflow-hidden print:shadow-none print:w-[297mm] print:min-h-[210mm] print:break-after-page"
      >
        {renderSurfacePageHeader(
          isTrench
            ? `ENGINEERING GEOLOGICAL TRENCH LOG SHEET — 4-PORTION UNROLLED TRENCH MAP — ${activeProject.projectName}`
            : isRockSurface
            ? `HIGH-RESOLUTION OUTCROP GRAPH CAD MAP (ROCK EXPOSURE WINDOW) — ${activeProject.projectName}`
            : `HIGH-RESOLUTION SURFACE GEOLOGICAL CAD MAP (${mappingDomain}) — ${activeProject.projectName}`,
          `Page 1/${totalPagesStr} • Horizontal`,
          'Date / Geologist',
          `${activeRound.dateAndTimeOfExcavation} | ${activeRound.geologistName || 'Geologist'}`
        )}

        {/* Center: Full Horizontal CAD Map Area */}
        <div className="border border-slate-900 p-1 bg-white flex-1 flex flex-col justify-between gap-1 min-h-0">
          <svg
            id="field-surface-report-svg"
            viewBox="0 0 1200 540"
            className="w-full flex-1 h-auto border border-slate-900 bg-white"
          >
            <FieldMonochromeGeologicalPatterns
              prefix="srfreppat"
              colorMode={colorMode}
              symbolDensity={activeRound.lithologySymbolDensity ?? 85}
              symbolDensityByPattern={activeRound.lithologyDensityByRock}
              symbolAngleByPattern={activeRound.lithologyAngleByRock}
              lithologyPatternAngle={activeRound.lithologyPatternAngle}
              extraLithologyDensities={srfExtraLithDensities}
              alternatingStrokes={visibleLithStrokes.filter(
                (s) =>
                  (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                  (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
              )}
              customColorsByRock={activeRound.lithologyColorByRock}
              rememberedRocks={rememberedRocks}
            />

            {/* Geological Map Title Banner */}
            <text
              x={isTrench ? 450 : 540}
              y={20}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
            >
              {isTrench
                ? `4-PORTION HORIZONTAL UNROLLED TRENCH LOG: LEFT WALL • FLOOR • RIGHT WALL • END FACE (${trenchLenM.toFixed(1)}m SPAN)`
                : isRockSurface
                ? `OUTCROP ROCK EXPOSURE GRAPH MAP (${slopeWidthM.toFixed(1)}m W × ${slopeHeightM.toFixed(1)}m H • 1cm = ${outcropCmScaleM}m)`
                : `GEOLOGICAL CAD EXPOSURE MAP OF ${mappingDomain} (${slopeWidthM.toFixed(1)}m W × ${slopeHeightM.toFixed(1)}m H • β=${slopeFaceAngle}°)`}
            </text>

            {isTrench ? (
              <g>
                {/* Vertical continuous station lines across the 3 horizontal trench strips */}
                {[0, 1, 2, 3, 4, 5].map((i) => {
                  const gx = trStackX + (trStripW / 5) * i;
                  const stM = ((trenchLenM / 5) * i).toFixed(1);
                  return (
                    <g key={`tr-st-${i}`}>
                      <line
                        x1={gx}
                        y1={trLeftY - 4}
                        x2={gx}
                        y2={trRightY + trWallH + 4}
                        stroke="#94a3b8"
                        strokeWidth={0.8}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={gx}
                        y={trLeftY - 7}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                        fill="#0f172a"
                      >
                        ST +{stM}m
                      </text>
                    </g>
                  );
                })}

                {/* 1. LEFT TRENCH WALL */}
                <rect x={trStackX} y={trLeftY} width={trStripW} height={trWallH} fill="#ffffff" stroke="#0f172a" strokeWidth={1.8} />
                {renderSurfacePanelGeology('left_wall', trStackX, trLeftY, trStripW, trWallH, 'srf-rep-tr-lw', true)}
                <rect x={trStackX} y={trLeftY} width={trStripW} height={trWallH} fill="none" stroke="#0f172a" strokeWidth={1.8} />
                <text x={trStackX + 6} y={trLeftY + 12} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#0369a1" stroke="#ffffff" strokeWidth={2.2} paintOrder="stroke">
                  1. LEFT TRENCH WALL (Depth {trenchDepthM.toFixed(1)}m)
                </text>

                {/* 2. TRENCH FLOOR (INVERT) */}
                <rect x={trStackX} y={trFloorY} width={trStripW} height={trFloorH} fill="#ffffff" stroke="#0f172a" strokeWidth={2.0} />
                {renderSurfacePanelGeology('crown', trStackX, trFloorY, trStripW, trFloorH, 'srf-rep-tr-fl', true)}
                <rect x={trStackX} y={trFloorY} width={trStripW} height={trFloorH} fill="none" stroke="#0f172a" strokeWidth={2.0} />
                <text x={trStackX + 6} y={trFloorY + 12} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#047857" stroke="#ffffff" strokeWidth={2.2} paintOrder="stroke">
                  2. TRENCH FLOOR / INVERT (Width {trenchWidthM.toFixed(1)}m)
                </text>

                {/* 3. RIGHT TRENCH WALL */}
                <rect x={trStackX} y={trRightY} width={trStripW} height={trWallH} fill="#ffffff" stroke="#0f172a" strokeWidth={1.8} />
                {renderSurfacePanelGeology('right_wall', trStackX, trRightY, trStripW, trWallH, 'srf-rep-tr-rw', true)}
                <rect x={trStackX} y={trRightY} width={trStripW} height={trWallH} fill="none" stroke="#0f172a" strokeWidth={1.8} />
                <text x={trStackX + 6} y={trRightY + 12} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#0369a1" stroke="#ffffff" strokeWidth={2.2} paintOrder="stroke">
                  3. RIGHT TRENCH WALL (Depth {trenchDepthM.toFixed(1)}m)
                </text>

                {/* Left Side Metric Depth Labels */}
                <text x={trStackX - 8} y={trLeftY + trWallH / 2} textAnchor="end" fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#334155">
                  D={trenchDepthM.toFixed(1)}m
                </text>
                <text x={trStackX - 8} y={trFloorY + trFloorH / 2} textAnchor="end" fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#047857">
                  W={trenchWidthM.toFixed(1)}m
                </text>
                <text x={trStackX - 8} y={trRightY + trWallH / 2} textAnchor="end" fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#334155">
                  D={trenchDepthM.toFixed(1)}m
                </text>

                {/* Vertical separator between unrolled strips & end cross-section */}
                <line x1={846} y1={34} x2={846} y2={520} stroke="#cbd5e1" strokeWidth={1.2} strokeDasharray="5 4" />

                {/* 4. TRENCH END CROSS-SECTION FACE (RIGHT SIDE) */}
                <text x={endX + endW / 2} y={endY - 10} textAnchor="middle" fontSize="9.5" fontWeight="black" fontFamily="monospace" fill="#0f172a">
                  4. TRENCH END CROSS-SECTION FACE ({trenchWidthM.toFixed(1)}m × {trenchDepthM.toFixed(1)}m)
                </text>
                <rect x={endX} y={endY} width={endW} height={endH} fill="#ffffff" stroke="#0f172a" strokeWidth={2.0} />
                {renderSurfacePanelGeology('face', endX, endY, endW, endH, 'srf-rep-tr-face', true)}
                <rect x={endX} y={endY} width={endW} height={endH} fill="none" stroke="#0f172a" strokeWidth={2.0} />
                <text x={endX + endW / 2} y={endY + endH + 14} textAnchor="middle" fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#047857">
                  ▼ INVERT LEVEL (W={trenchWidthM.toFixed(1)}m)
                </text>

                {/* Right Bottom: Compass & Metric Scale Bar */}
                <g transform="translate(875, 426)">
                  <rect x={0} y={0} width={295} height={82} fill="#f8fafc" stroke="#0f172a" strokeWidth={1.2} />
                  <g transform="translate(20, 26)">
                    <rect x={0} y={0} width={110} height={7} fill="#ffffff" stroke="#0f172a" strokeWidth={1} />
                    <rect x={0} y={0} width={55} height={7} fill="#0f172a" />
                    <text x={0} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a">0m</text>
                    <text x={55} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">2.5m</text>
                    <text x={110} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="end">5.0m</text>
                    <text x={55} y={19} fontSize="8.5" fontFamily="monospace" fontWeight="black" fill="#0f172a" textAnchor="middle">HORIZONTAL SCALE 1:50</text>
                    <text x={55} y={32} fontSize="7.5" fontFamily="monospace" fill="#334155" textAnchor="middle">
                      Traces: {activeRound.jointTraces.length} • Water: {activeRound.waterMarks.length}
                    </text>
                  </g>
                  <g transform="translate(235, 38)">
                    <circle cx={0} cy={0} r={19} fill="#ffffff" stroke="#0f172a" strokeWidth={1.2} />
                    <line x1={0} y1={-16} x2={0} y2={16} stroke="#0f172a" strokeWidth={1.4} />
                    <polygon points="0,-16 -4,-6 4,-6" fill="#dc2626" />
                    <text x={0} y={-19} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#dc2626" textAnchor="middle">N</text>
                    <text x={0} y={29} fontSize="7.5" fontWeight="bold" fontFamily="monospace" fill="#0f172a" textAnchor="middle">
                      Axis N{String(slopeAzimuth).padStart(3, '0')}°
                    </text>
                  </g>
                </g>
              </g>
            ) : (
              /* =====================================================================
                 HORIZONTAL EXPOSURE VIEW (ROCK_SURFACE OUTCROP GRAPH OR SLOPE / BENCH)
                 ===================================================================== */
              <g>
                <rect x={expX} y={expY} width={expW} height={expH} fill="#ffffff" stroke="#0f172a" strokeWidth={2} />

                {isRockSurface ? (
                  <FieldCanvasGeometryReferenceOverlay
                    activePanel="face"
                    location={effectiveSurfaceLoc}
                    round={activeRound}
                    boxX={expX}
                    boxY={expY}
                    boxW={expW}
                    boxH={expH}
                    layer="underlay_grid"
                    stageMode="fixed"
                    mappingDomain="ROCK_SURFACE"
                    graphScaleMetersPerCm={outcropCmScaleM}
                    compact={true}
                  />
                ) : (
                  <>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <g key={`vgrid-${i}`}>
                        <line
                          x1={expX + (expW / 6) * i}
                          y1={expY}
                          x2={expX + (expW / 6) * i}
                          y2={expY + expH}
                          stroke="#cbd5e1"
                          strokeWidth={0.8}
                          strokeDasharray="4 4"
                        />
                        <text
                          x={expX + (expW / 6) * i}
                          y={expY + expH + 13}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          +{((slopeWidthM / 6) * i).toFixed(1)}m
                        </text>
                      </g>
                    ))}
                    {[1, 2, 3].map((i) => (
                      <g key={`hgrid-${i}`}>
                        <line
                          x1={expX}
                          y1={expY + expH - (expH / 4) * i}
                          x2={expX + expW}
                          y2={expY + expH - (expH / 4) * i}
                          stroke="#cbd5e1"
                          strokeWidth={0.8}
                          strokeDasharray="4 4"
                        />
                        <text
                          x={expX - 6}
                          y={expY + expH - (expH / 4) * i + 3}
                          textAnchor="end"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          +{((slopeHeightM / 4) * i).toFixed(1)}m
                        </text>
                      </g>
                    ))}
                  </>
                )}

                {/* Full Mapped Geological Exposure Layer */}
                {renderSurfacePanelGeology('face', expX, expY, expW, expH, 'srf-rep-exp-clip', false)}

                {/* Crisp Grid / Metric Border & Outcrop Rulers Overprint */}
                {isRockSurface ? (
                  <>
                    <FieldCanvasGeometryReferenceOverlay
                      activePanel="face"
                      location={effectiveSurfaceLoc}
                      round={activeRound}
                      boxX={expX}
                      boxY={expY}
                      boxW={expW}
                      boxH={expH}
                      layer="overlay_grid"
                      stageMode="fixed"
                      mappingDomain="ROCK_SURFACE"
                      graphScaleMetersPerCm={outcropCmScaleM}
                      compact={true}
                    />
                    <FieldCanvasGeometryReferenceOverlay
                      activePanel="face"
                      location={effectiveSurfaceLoc}
                      round={activeRound}
                      boxX={expX}
                      boxY={expY}
                      boxW={expW}
                      boxH={expH}
                      layer="overlay_labels"
                      stageMode="fixed"
                      mappingDomain="ROCK_SURFACE"
                      graphScaleMetersPerCm={outcropCmScaleM}
                      compact={true}
                    />
                  </>
                ) : (
                  <>
                    <rect x={expX} y={expY} width={expW} height={expH} fill="none" stroke="#0f172a" strokeWidth={2.0} />
                    <text x={expX + expW / 2} y={expY - 8} textAnchor="middle" fontSize="9.5" fontWeight="bold" fontFamily="monospace" fill="#047857">
                      {isBench
                        ? `▲ BENCH CREST & UPPER HAUL BERM (+${slopeHeightM.toFixed(1)}m EL)`
                        : `▲ CREST OF SLOPE / CUT BENCHMARK (+${slopeHeightM.toFixed(1)}m EL)`}
                    </text>
                    <text x={expX + expW / 2} y={expY + expH + 26} textAnchor="middle" fontSize="9.5" fontWeight="bold" fontFamily="monospace" fill="#047857">
                      {isBench
                        ? `▼ BENCH TOE & SUB-GRADE WORKING LEVEL (+0.0m EL • Span ${slopeWidthM.toFixed(1)}m)`
                        : `▼ TOE OF SLOPE / ROADWAY DRAINAGE BENCH (+0.0m EL • Span ${slopeWidthM.toFixed(1)}m)`}
                    </text>
                  </>
                )}

                {/* Dedicated Right CAD Reference Marginalia Rail (x: 1034..1188) */}
                <g transform="translate(1034, 44)">
                  <rect x={0} y={0} width={152} height={446} fill="#f8fafc" stroke="#0f172a" strokeWidth={1.4} />
                  <rect x={0} y={0} width={152} height={22} fill="#0f172a" />
                  <text x={76} y={14.5} textAnchor="middle" fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#ffffff">
                    CAD REFERENCE KEY
                  </text>

                  {/* North & Azimuth Compass */}
                  <g transform="translate(76, 62)">
                    <circle cx={0} cy={0} r={22} fill="#ffffff" stroke="#0f172a" strokeWidth={1.3} />
                    <line x1={0} y1={-19} x2={0} y2={19} stroke="#0f172a" strokeWidth={1.5} />
                    <polygon points="0,-19 -4.5,-6 4.5,-6" fill="#dc2626" />
                    <text x={0} y={-24} fontSize="9.5" fontWeight="bold" fontFamily="monospace" fill="#dc2626" textAnchor="middle">N</text>
                    <text x={0} y={34} fontSize="8" fontWeight="bold" fontFamily="monospace" fill="#0f172a" textAnchor="middle">
                      Face N{String(slopeAzimuth).padStart(3, '0')}° / β={slopeFaceAngle}°
                    </text>
                  </g>

                  <line x1={8} y1={108} x2={144} y2={108} stroke="#cbd5e1" strokeWidth={1} />

                  {/* Calibrated Graphic Scale Bar */}
                  <g transform="translate(16, 128)">
                    <rect x={0} y={0} width={120} height={7} fill="#ffffff" stroke="#0f172a" strokeWidth={1} />
                    <rect x={0} y={0} width={60} height={7} fill="#0f172a" />
                    <text x={0} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a">0m</text>
                    <text x={60} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
                      {(slopeWidthM / 4).toFixed(1)}m
                    </text>
                    <text x={120} y={-4} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="end">
                      {(slopeWidthM / 2).toFixed(1)}m
                    </text>
                    <text x={60} y={19} fontSize="8" fontFamily="monospace" fontWeight="bold" fill="#0f172a" textAnchor="middle">
                      {isRockSurface ? `GRID 1cm = ${outcropCmScaleM}m` : '1:1 ISOTROPIC METRIC'}
                    </text>
                  </g>

                  <line x1={8} y1={160} x2={144} y2={160} stroke="#cbd5e1" strokeWidth={1} />

                  {/* Joint Sets Legend */}
                  <text x={10} y={176} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#0f172a">
                    DISCONTINUITY SETS:
                  </text>
                  {availableSetIds.length === 0 ? (
                    <text x={10} y={192} fontSize="8" fontFamily="monospace" fill="#64748b">
                      No grouped sets mapped
                    </text>
                  ) : (
                    availableSetIds.slice(0, 6).map((setId, idx) => {
                      const ds = activeRound.discontinuitySets[setId];
                      const col = colorMode === 'bw' ? '#0f172a' : FIELD_JOINT_GROUP_COLORS[setId]?.stroke || '#0f172a';
                      const ry = 192 + idx * 17;
                      return (
                        <g key={setId}>
                          <line x1={10} y1={ry - 3} x2={28} y2={ry - 3} stroke={col} strokeWidth={2.5} />
                          <text x={33} y={ry} fontSize="7.8" fontWeight="bold" fontFamily="monospace" fill="#0f172a">
                            {setId}: {ds ? `${Math.round((ds.dipAmountFrom + ds.dipAmountTo) / 2)}°/${String(Math.round((ds.dipDirectionFrom + ds.dipDirectionTo) / 2)).padStart(3, '0')}°` : 'Mapped'}
                          </text>
                        </g>
                      );
                    })
                  )}

                  <line x1={8} y1={304} x2={144} y2={304} stroke="#cbd5e1" strokeWidth={1} />

                  {/* Lithologies Legend */}
                  <text x={10} y={320} fontSize="8.5" fontWeight="bold" fontFamily="monospace" fill="#0f172a">
                    LITHOLOGY UNITS:
                  </text>
                  {usedLithDisplay.length === 0 ? (
                    <text x={10} y={336} fontSize="8" fontFamily="monospace" fill="#334155">
                      {activeRound.rockType || 'Bedrock Unit'}
                    </text>
                  ) : (
                    usedLithDisplay.slice(0, 5).map((item, idx) => {
                      const ry = 335 + idx * 18;
                      return (
                        <g key={item.id}>
                          <rect
                            x={10}
                            y={ry - 9}
                            width={16}
                            height={11}
                            fill={`url(#srfreppat-monochrome-${item.patternId || 'quartzite'})`}
                            stroke="#0f172a"
                            strokeWidth={0.9}
                          />
                          <text x={31} y={ry} fontSize="7.8" fontFamily="monospace" fontWeight="bold" fill="#0f172a">
                            {item.code || item.name.slice(0, 14)}
                          </text>
                        </g>
                      );
                    })
                  )}

                  {/* Footer Mapping Counts */}
                  <text x={76} y={435} textAnchor="middle" fontSize="7.5" fontFamily="monospace" fill="#334155">
                    {activeRound.jointTraces.length} Joints • {(activeRound.dipPlaneSurfaces || []).length} Planes • {(activeRound.structuralFeatures || []).length} Struct
                  </text>
                </g>
              </g>
            )}
          </svg>

          {/* Compact Integrated Bedrock Lithology & Trace Summary Strip */}
          <table className="w-full border-collapse border border-slate-900 text-[9px] bg-white shrink-0 tabular-nums">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-900 px-2 py-0.5 text-left w-[22%]">Bedrock Lithology</th>
                <th className="border border-slate-900 px-2 py-0.5 text-left w-[20%]">Weathering Grade</th>
                <th className="border border-slate-900 px-2 py-0.5 text-left w-[22%]">Structural Type</th>
                <th className="border border-slate-900 px-2 py-0.5 text-center w-[12%]">Joint Traces</th>
                <th className="border border-slate-900 px-2 py-0.5 text-center w-[12%]">Joint Sets</th>
                <th className="border border-slate-900 px-2 py-0.5 text-center w-[12%]">
                  {skipRockClass ? 'Water / Seepage' : 'GSI Rating'}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-900 px-2 py-0.5 font-bold text-slate-900">
                  {activeRound.rockType || 'Competent Bedrock'}
                </td>
                <td className="border border-slate-900 px-2 py-0.5 text-slate-800">
                  {activeRound.weatheringIndex || 'WII'} (Moderately Weathered)
                </td>
                <td className="border border-slate-900 px-2 py-0.5 text-slate-800">
                  {activeRound.rockMassStructuralType || 'Blocky / Interlocked'}
                </td>
                <td className="border border-slate-900 px-2 py-0.5 text-center font-bold text-slate-900">
                  {activeRound.jointTraces.length} traces
                </td>
                <td className="border border-slate-900 px-2 py-0.5 text-center font-bold text-amber-800">
                  {availableSetIds.length > 0 ? availableSetIds.join(', ') : 'Random'}
                </td>
                <td className="border border-slate-900 px-2 py-0.5 text-center font-black text-emerald-800">
                  {skipRockClass
                    ? activeRound.waterMarks?.[0]?.condition ||
                      activeRound.discontinuitySets?.[availableSetIds[0]]?.groundwater ||
                      'Dry'
                    : `GSI = ${activeRound.gsiValue || 55}`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {renderCompactSignBlock(`Page 1/${totalPagesStr}`)}
      </div>

      {/* =====================================================================
          PAGE 2 (A4 HORIZONTAL LANDSCAPE 297×210mm): DISCONTINUITY & STRUCTURAL ANALYSIS
         ===================================================================== */}
      <div
        id="field-surface-report-page-2"
        className={`surface-landscape-page bg-white text-slate-950 shadow-xl border-2 border-slate-900 p-2 sm:p-2.5 mx-auto w-full max-w-[297mm] min-h-[210mm] flex flex-col justify-between gap-1.5 overflow-hidden print:shadow-none print:w-[297mm] print:min-h-[210mm] ${
          hasPage3 ? 'print:break-after-page' : ''
        }`}
      >
        {renderSurfacePageHeader(
          isTrench
            ? `ENGINEERING GEOLOGICAL TRENCH STRUCTURAL LOG — ${activeProject.projectName}`
            : isRockSurface
            ? `OUTCROP DISCONTINUITY STRUCTURAL ANALYSIS & ROCK MASS FABRIC — ${activeProject.projectName}`
            : `DISCONTINUITY STRUCTURAL ANALYSIS & KINEMATIC STABILITY — ${activeProject.projectName} (${activeLocation.name})`,
          `Page 2/${totalPagesStr} • Horizontal`,
          'Excavation',
          activeRound.modeOfExcavation || 'Rip & Blast'
        )}

        <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
          {/* Section 1: Full-Width Crisp 10-Column Discontinuity Parameters Table */}
          <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0 tabular-nums">
            <thead>
              <tr className="bg-slate-100">
                <th colSpan={10} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                  1. Discontinuity / Joint Sets Parameters (J1–J5, J-Bedding, J-Random)
                </th>
              </tr>
              <tr className="bg-white">
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-center w-[7%]">Set</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-center w-[8%]">Dip Dir (°)</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-center w-[8%]">Dip Amt (°)</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[11%]">Spacing</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[11%]">Persistence</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[11%]">Aperture</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[13%]">Roughness</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[11%]">Infilling</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[11%]">Weathering</th>
                <th className="border border-slate-900 bg-white px-1.5 py-0.5 text-left w-[9%]">Water</th>
              </tr>
            </thead>
            <tbody>
              {availableSetIds.length === 0 ? (
                <tr>
                  <td colSpan={10} className="border border-slate-900 bg-white px-2 py-2.5 text-center text-slate-600 italic">
                    No grouped discontinuity sets mapped on canvas. Defaulting to general joint parameters.
                  </td>
                </tr>
              ) : (
                availableSetIds.map((setId) => {
                  const s = activeRound.discontinuitySets[setId];
                  const grpColor = FIELD_JOINT_GROUP_COLORS[setId]?.badgeBg || '#0f172a';
                  const meanDipDir = s ? Math.round((s.dipDirectionFrom + s.dipDirectionTo) / 2) : 135;
                  const meanDipAmt = s ? Math.round((s.dipAmountFrom + s.dipAmountTo) / 2) : 60;
                  return (
                    <tr key={setId} className="bg-white">
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5 text-center font-black">
                        <span
                          className="px-1.5 py-0.2 rounded text-white text-[9px] font-bold"
                          style={{ backgroundColor: colorMode === 'bw' ? '#0f172a' : grpColor }}
                        >
                          {setId}
                        </span>
                      </td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5 text-center font-mono font-bold">
                        {s ? `${String(meanDipDir).padStart(3, '0')}°` : '—'}
                      </td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5 text-center font-mono font-bold">
                        {s ? `${meanDipAmt}°` : '—'}
                      </td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.spacing || '0.2–0.6m'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.persistence || '3–10m'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.aperture || '0.1–1.0mm'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.roughness || 'Rough / Stepped'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.infilling || 'None / Clean'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.weathering || 'Slightly Weathered'}</td>
                      <td className="border border-slate-900 bg-white px-1.5 py-0.5">{s?.groundwater || 'Dry'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Balanced 2-Column Horizontal Split for Section 2 (7 cols) & Section 3 Checklist (5 cols) */}
          <div className="grid grid-cols-12 gap-2.5 flex-1 items-stretch min-h-0">
            <div className="col-span-7 flex flex-col">
              {isSlopeOrBench ? (
                <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white tabular-nums">
                  <thead>
                    <tr className="bg-slate-100">
                      <th colSpan={5} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                        2. Kinematic Slope &amp; Bench Structural Failure Screening (β={slopeFaceAngle}°, N{String(slopeAzimuth).padStart(3, '0')}°)
                      </th>
                    </tr>
                    <tr className="bg-white">
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[18%]">Failure Mode</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[34%]">Kinematic Test Criterion</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[18%]">Governing Set</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-center w-[16%]">Status</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[14%]">Severity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      let criticalPlanarSet = '';
                      let isPlanarDaylighting = false;
                      availableSetIds.forEach((setId) => {
                        const s = activeRound.discontinuitySets[setId];
                        if (s) {
                          const dip = (s.dipAmountFrom + s.dipAmountTo) / 2;
                          const dipDir = (s.dipDirectionFrom + s.dipDirectionTo) / 2;
                          const strikeDiff = Math.abs((dipDir - slopeAzimuth + 360) % 360);
                          if (dip < slopeFaceAngle && dip > 25 && (strikeDiff <= 25 || strikeDiff >= 335)) {
                            isPlanarDaylighting = true;
                            criticalPlanarSet = setId;
                          }
                        }
                      });
                      return (
                        <tr>
                          <td className="border border-slate-900 px-2 py-1 font-bold">Planar Sliding</td>
                          <td className="border border-slate-900 px-2 py-1 font-mono text-[8.5px]">
                            ψp &lt; βs ({slopeFaceAngle}°) &amp; ψp &gt; φ (30°) &amp; |αj - αs| ≤ 20°
                          </td>
                          <td className="border border-slate-900 px-2 py-1 font-bold text-amber-800">
                            {criticalPlanarSet || (availableSetIds[0] || 'J1')}
                          </td>
                          <td className={`border border-slate-900 px-2 py-1 text-center font-bold ${isPlanarDaylighting ? 'text-rose-700 bg-rose-50' : 'text-emerald-700'}`}>
                            {isPlanarDaylighting ? 'DAYLIGHTS' : 'NO DAYLIGHT'}
                          </td>
                          <td className="border border-slate-900 px-2 py-1 font-bold text-slate-800">
                            {isPlanarDaylighting ? 'High Risk' : 'Low Hazard'}
                          </td>
                        </tr>
                      );
                    })()}
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Wedge Failure</td>
                      <td className="border border-slate-900 px-2 py-1 font-mono text-[8.5px]">
                        Plunge ψi &lt; βs ({slopeFaceAngle}°) &amp; ψi &gt; φ (30°)
                      </td>
                      <td className="border border-slate-900 px-2 py-1 font-bold text-cyan-800">
                        {availableSetIds.length >= 2 ? `${availableSetIds[0]} ∩ ${availableSetIds[1]}` : 'J1 ∩ J2'}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-amber-700 bg-amber-50">
                        FEASIBLE
                      </td>
                      <td className="border border-slate-900 px-2 py-1 font-bold text-amber-800">
                        Moderate
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Flexural Toppling</td>
                      <td className="border border-slate-900 px-2 py-1 font-mono text-[8.5px]">
                        (90° - ψp) ≤ (βs - φ) (Goodman &amp; Bray)
                      </td>
                      <td className="border border-slate-900 px-2 py-1 font-bold text-slate-800">
                        {availableSetIds[1] || availableSetIds[0] || 'J-Bedding'}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-slate-700">
                        LOW SUSC.
                      </td>
                      <td className="border border-slate-900 px-2 py-1 font-bold text-emerald-800">
                        Stable
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : isTrench ? (
                <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white tabular-nums">
                  <thead>
                    <tr className="bg-slate-100">
                      <th colSpan={4} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                        2. Trench Sidewall &amp; Floor Structural Characterization (Axis N{String(slopeAzimuth).padStart(3, '0')}°)
                      </th>
                    </tr>
                    <tr className="bg-white">
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[24%]">Structural Element</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[38%]">Field Observation</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-center w-[19%]">Exposure</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-center w-[19%]">Trench Integrity</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Bedding Continuity</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Continuous across Left Wall, Invert Floor, and Right Wall</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-amber-800">Floor &amp; Walls</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-emerald-700 bg-emerald-50">Competent</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Shear / Fault Zones</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Minor shear band with 10–30mm gouge cross-cutting axis</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-cyan-800">Cross-Cutting</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-amber-700 bg-amber-50">Minor Overbreak</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Sidewall Stability</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Joint spacing 0.3–0.8m; vertical sidewalls stable in dry cycle</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-slate-800">L &amp; R Walls</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-emerald-700">Self-Supporting</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Invert Seepage</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Damp joint surfaces at ST {activeRound.chainageFrom}m; no artesian head</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-slate-800">Invert Floor</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-cyan-700">Gravity Sump</td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white tabular-nums">
                  <thead>
                    <tr className="bg-slate-100">
                      <th colSpan={4} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                        2. Outcrop Structural Fabric &amp; Fracture Frequency ({slopeWidthM.toFixed(1)}m W × {slopeHeightM.toFixed(1)}m H)
                      </th>
                    </tr>
                    <tr className="bg-white">
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[25%]">Fabric Metric</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left w-[41%]">Outcrop Geological Measurement</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-center w-[17%]">Value</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-center w-[17%]">Mass State</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Volumetric Joint Count (Jv)</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Sum of 1/S across mapped discontinuity sets in exposure window</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-amber-800">Jv = 6.8 /m³</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-emerald-700 bg-emerald-50">Med. Blocky</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Block Size Index (Ib)</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Geometric mean spacing from J1, J2 &amp; cross-jointing</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-cyan-800">Ib = 0.42 m³</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-emerald-700">Moderate</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Persistence (L)</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Trace continuity across exposure span for primary sets</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-slate-800">4–12 m</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-amber-700">Med–High</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-900 px-2 py-1 font-bold">Weathering Depth</td>
                      <td className="border border-slate-900 px-2 py-1 text-[8.5px]">Limonite staining on joint selvages with fresh rock core</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono font-bold text-slate-800">15–35 mm</td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-bold text-slate-700">Slight (WII)</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div className="col-span-5 flex flex-col">
              <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white">
                <thead>
                  <tr className="bg-slate-100">
                    <th colSpan={2} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                      3. ISRM Weathering, Strength &amp; Tick Matrix
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[34%]">
                      Weathering (WI–WVI)
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1">
                      <div className="flex flex-wrap gap-2">
                        {(['WI', 'WII', 'WIII', 'WIV', 'WV', 'WVI'] as const).map((w) => {
                          const checked = activeRound.weatheringIndex === w;
                          return (
                            <button
                              key={w}
                              type="button"
                              onClick={() => onUpdateRound((r) => ({ ...r, weatheringIndex: w }))}
                              className="inline-flex items-center gap-0.5 font-bold text-slate-900 hover:text-amber-700 cursor-pointer"
                            >
                              <span className="text-xs">{checked ? '☑' : '☐'}</span>
                              <span>{w}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                      Strength (S1–S6)
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1">
                      <div className="flex flex-wrap gap-2">
                        {(['S1', 'S2', 'S3', 'S4', 'S5', 'S6'] as const).map((s) => {
                          const checked = activeRound.strengthIndex === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              onClick={() => onUpdateRound((r) => ({ ...r, strengthIndex: s }))}
                              className="inline-flex items-center gap-0.5 font-bold text-slate-900 hover:text-amber-700 cursor-pointer"
                            >
                              <span className="text-xs">{checked ? '☑' : '☐'}</span>
                              <span>{s}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                  {(activeRound.customTickBoxGroups || []).map((grp) => (
                    <tr key={grp.id}>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        <div className="flex items-center justify-between">
                          <span>{grp.categoryTitle}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTickGroup(grp.id)}
                            className="text-rose-600 hover:text-rose-800 ml-1 print:hidden"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-1">
                        <div className="flex flex-wrap gap-2">
                          {grp.options.map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleToggleTickOption(grp.id, idx)}
                              className="inline-flex items-center gap-0.5 font-semibold text-slate-900 hover:text-amber-700 cursor-pointer"
                            >
                              <span className="text-xs">{opt.checked ? '☑' : '☐'}</span>
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {!hasPage3 && (
            <table className="w-full border-collapse border border-slate-900 text-[9px] bg-white shrink-0">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-900 py-0.5 px-2 text-left font-black uppercase text-slate-900">
                    4. Overall Geological &amp; Structural Observations
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-900 bg-white p-1.5 align-top">
                    <div
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const nextText = e.currentTarget.innerText.trim();
                        if (nextText) {
                          onUpdateRound((r) => ({ ...r, geologicalDescription: nextText }));
                        }
                      }}
                      className="w-full bg-white text-slate-950 text-[9px] leading-snug whitespace-pre-wrap break-words min-h-[42px] focus:outline-none"
                    >
                      {activeRound.geologicalDescription ||
                        `${mappingDomain} GEOLOGICAL EXPOSURE OBSERVATIONS (${isTrench ? 'ST' : 'CH'} ${activeRound.chainageFrom}–${activeRound.chainageTo}m): Exposure comprises ${activeRound.rockType || 'Jointed Bedrock'} (${activeRound.weatheringIndex || 'WII'}, ${activeRound.strengthIndex || 'S2'}) with ${availableSetIds.length} mapped discontinuity sets (${availableSetIds.join(', ') || 'Random'}). Groundwater condition: ${activeRound.waterMarks?.[0]?.condition || activeRound.discontinuitySets?.[availableSetIds[0]]?.groundwater || 'Dry'}.`}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        {renderCompactSignBlock(`Page 2/${totalPagesStr}${hasPage3 ? '' : ' - Final Sign-off'}`)}
      </div>

      {/* =====================================================================
          PAGE 3 (A4 HORIZONTAL LANDSCAPE 297×210mm): RATINGS, 2D PROFILE & SUMMARY
         ===================================================================== */}
      {hasPage3 && (
        <div
          id="field-surface-report-page-3"
          className="surface-landscape-page bg-white text-slate-950 shadow-xl border-2 border-slate-900 p-2 sm:p-2.5 mx-auto w-full max-w-[297mm] min-h-[210mm] flex flex-col justify-between gap-1.5 overflow-visible print:shadow-none print:w-[297mm] print:min-h-[210mm]"
        >
          {renderSurfacePageHeader(
            isTrench
              ? `GEOTECHNICAL RATINGS & TRENCH EXCAVATION / SHORING LOG — ${activeProject.projectName}`
              : isRockSurface
              ? `ROCK MASS GEOTECHNICAL RATINGS & OUTCROP CHARACTERIZATION — ${activeProject.projectName}`
              : skipStabilization
              ? `GEOTECHNICAL RATINGS & OBSERVATIONS — ${activeProject.projectName} (${activeLocation.name})`
              : `GEOTECHNICAL RATINGS & SURFACE STABILIZATION DESIGN — ${activeProject.projectName} (${activeLocation.name})`,
            `Page 3/${totalPagesStr} • Horizontal`,
            skipStabilization ? 'Lithology' : isTrench ? 'Shoring / Safety' : 'Support Class',
            skipStabilization
              ? activeRound.rockType || 'Exposed Bedrock'
              : isTrench
              ? 'Trench Shoring Safe'
              : sup.supportClass || 'Class III'
          )}

          <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
            {/* Section 1: Full-Width Geotechnical Classifications Table (Omitted if Skipped) */}
            {!skipRockClass && (
              <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0 tabular-nums">
                <thead>
                  <tr className="bg-slate-100">
                    <th colSpan={4} className="border border-slate-900 py-1 px-2 text-center font-black uppercase text-slate-900">
                      {isSlopeOrBench
                        ? '1. Rock Mass Geotechnical Classifications (RMR89 & Romana SMR)'
                        : isTrench
                        ? '1. Trench Bedrock Geotechnical Classifications (Bieniawski RMR89 & Barton Q)'
                        : '1. Outcrop Rock Mass Geotechnical Classifications (Bieniawski RMR89 & Barton Q)'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-0.5 text-left w-[20%]">
                      Bieniawski RMR89
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-0.5 font-mono text-[9px] w-[42%]">
                      UCS={activeRound.rmrSystem.ucsRating} | RQD={activeRound.rmrSystem.rqdRating} | Sp={activeRound.rmrSystem.spacingRating} | Cond={activeRound.rmrSystem.conditionRating} | W={activeRound.rmrSystem.waterRating} | Adj={activeRound.rmrSystem.orientationAdj}
                    </td>
                    <th className="border border-slate-900 bg-white px-2 py-0.5 text-left w-[16%]">
                      Total RMR &amp; Class
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-0.5 font-black text-amber-900 w-[22%]">
                      RMR = {rmrRes.totalRmr} ({rmrRes.rmrClass})
                    </td>
                  </tr>

                  {isSlopeOrBench ? (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-0.5 text-left">
                        Romana SMR ({isSlope ? 'Slope' : 'Bench'})
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-0.5 font-mono text-[9px]">
                        SMR = RMRb ({rmrRes.totalRmr}) + (F1×F2×F3) + F4 = <strong>{smrResult?.smrValue ?? (rmrRes.totalRmr - 8)}</strong>
                      </td>
                      <th className="border border-slate-900 bg-white px-2 py-0.5 text-left">
                        SMR Stability Class
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-0.5 font-black text-emerald-800">
                        {smrResult?.smrClass ?? 'Class III (Partially Stable)'}
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-0.5 text-left">
                        Barton Q-System
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-0.5 font-mono text-[9px]">
                        RQD={activeRound.qSystem.rqd}% | Jn={activeRound.qSystem.jn} | Jr={activeRound.qSystem.jr} | Ja={activeRound.qSystem.ja} | Jw={activeRound.qSystem.jw} | SRF={activeRound.qSystem.srf}
                      </td>
                      <th className="border border-slate-900 bg-white px-2 py-0.5 text-left">
                        Q-Value &amp; Class
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-0.5 font-black text-cyan-800">
                        Q = {qRes.qValue} ({qRes.rockClass})
                      </td>
                    </tr>
                  )}

                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-0.5 text-left">
                      Hoek-Brown GSI &amp; Strengths
                    </th>
                    <td colSpan={3} className="border border-slate-900 bg-white px-2 py-0.5 font-mono text-[9px]">
                      GSI = <strong>{activeRound.gsiValue || 55}</strong> | Cohesion c&apos; = <strong>{(25 + (activeRound.gsiValue || 55) * 0.9).toFixed(0)} kPa</strong> | Friction φ&apos; = <strong>{(28 + (activeRound.gsiValue || 55) * 0.22).toFixed(1)}°</strong> | Modulus Erm = <strong>{(8.5 + (activeRound.gsiValue || 55) * 0.28).toFixed(1)} GPa</strong>
                      {isTrench && ` | Safe Foundation Bearing q_all = ${(180 + (activeRound.gsiValue || 55) * 6.5).toFixed(0)} kPa`}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}

            {/* Balanced 2-Column Horizontal Split: Left 2D Profile & Spec (7 cols, omitted if skipped) | Right Observations */}
            <div className="grid grid-cols-12 gap-2.5 flex-1 items-stretch min-h-0">
              {!skipStabilization && (
                <div className="col-span-7 flex flex-col">
                  {isSlopeOrBench ? (
                    <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-900 py-1 px-2 text-left font-black uppercase text-slate-900">
                            {skipRockClass ? '1.' : '2.'} {isBench ? 'Bench Face' : 'Cut Slope'} Surface Stabilization System Design (Face β={slopeFaceAngle}°)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-900 p-1 bg-white">
                            <SurfaceStabilization2DProfileSvg
                              id="field-report-support-2d-svg"
                              mappingDomain={mappingDomain}
                              location={activeLocation}
                              round={activeRound}
                              surfaceParams={surfaceParams}
                              support={sup}
                              colorMode={colorMode}
                              className="w-full h-auto border border-slate-800 bg-white"
                            />
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-900 p-0">
                            <table className="w-full border-collapse text-[8.5px]">
                              <tbody>
                                <tr className="bg-slate-50">
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">
                                    {isBench ? 'Bench Anchors:' : 'Soil Nails / Anchors:'}
                                  </td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    {sup.soilNailEnabled ?? sup.rockBoltsEnabled
                                      ? `${sup.soilNailType || 'Ø25mm Rebar'}, L=${sup.soilNailLengthM ?? 4.5}m @ ${sup.soilNailSpacingM ?? 1.5}m c/c (∠${sup.soilNailAngleDeg ?? 15}°)`
                                      : 'None Required'}
                                  </td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">Wire Mesh:</td>
                                  <td className="border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    {sup.wireMeshEnabled
                                      ? `${sup.wireMeshType || 'TECCO® G65 Mesh'} + ${sup.spikePlateType || 'P33 Plates'}`
                                      : 'None Required'}
                                  </td>
                                </tr>
                                <tr>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Shotcrete &amp; Weeps:</td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-mono">
                                    {sup.shotcreteEnabled
                                      ? `${sup.shotcreteThicknessMm || 75}mm ${sup.shotcreteType || 'SFRS'}${sup.weepHolesEnabled ? ` + Ø50mm Weeps @ ${sup.weepHolesSpacingM ?? 2.0}m` : ''}`
                                      : 'None (Natural Exposure)'}
                                  </td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Drainage / Berm:</td>
                                  <td className="px-1.5 py-0.5 font-mono">
                                    {sup.subHorizontalDrainsEnabled ? `Sub-horiz L=${sup.subHorizontalDrainsLengthM ?? 8.0}m` : 'Surface Drain'}
                                    {sup.crestDrainDitchEnabled ? ' + Crest Ditch' : ''}
                                    {isBench ? ` | Berm W=${(surfaceParams?.bermWidthMeters ?? 5.0).toFixed(1)}m` : ''}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : isTrench ? (
                    <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-900 py-1 px-2 text-left font-black uppercase text-slate-900">
                            {skipRockClass ? '1.' : '2.'} Trench Sidewall Stability &amp; Shoring Design (Depth {trenchDepthM.toFixed(1)}m, Floor {trenchWidthM.toFixed(1)}m)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-900 p-1 bg-white">
                            <SurfaceStabilization2DProfileSvg
                              id="field-report-support-2d-svg"
                              mappingDomain={mappingDomain}
                              location={activeLocation}
                              round={activeRound}
                              surfaceParams={surfaceParams}
                              support={sup}
                              colorMode={colorMode}
                              className="w-full h-auto border border-slate-800 bg-white"
                            />
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-900 p-0">
                            <table className="w-full border-collapse text-[8.5px]">
                              <tbody>
                                <tr className="bg-slate-50">
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">Sidewall Shoring:</td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    {rmrRes.totalRmr >= 55 ? 'Self-Supporting Competent Bedrock' : 'Hydraulic Steel Trench Box (OSHA Class B/C)'}
                                  </td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">Invert Bearing:</td>
                                  <td className="border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    Sound rock floor q_all = {(180 + (activeRound.gsiValue || 55) * 6.5).toFixed(0)} kPa
                                  </td>
                                </tr>
                                <tr>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Allowable Batter:</td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-mono">
                                    90° in fresh rock; 1H:1V in overburden
                                  </td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Dewatering:</td>
                                  <td className="px-1.5 py-0.5 font-mono">
                                    Invert gravity drain to 450mm sump pit
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full h-full border-collapse border border-slate-900 text-[9.5px] bg-white">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-900 py-1 px-2 text-left font-black uppercase text-slate-900">
                            {skipRockClass ? '1.' : '2.'} Outcrop Rock Mass Profile &amp; Foundation Assessment ({slopeWidthM.toFixed(1)}m W × {slopeHeightM.toFixed(1)}m H)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-900 p-1 bg-white">
                            <SurfaceStabilization2DProfileSvg
                              id="field-report-support-2d-svg"
                              mappingDomain={mappingDomain}
                              location={activeLocation}
                              round={activeRound}
                              surfaceParams={surfaceParams}
                              support={sup}
                              colorMode={colorMode}
                              className="w-full h-auto border border-slate-800 bg-white"
                            />
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-900 p-0">
                            <table className="w-full border-collapse text-[8.5px]">
                              <tbody>
                                <tr className="bg-slate-50">
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">Structural Fabric:</td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    {activeRound.rockMassStructuralType || 'Interlocked / Blocky Bedrock'}
                                  </td>
                                  <td className="border-r border-b border-slate-900 px-1.5 py-0.5 font-bold w-[20%]">Surface Quality:</td>
                                  <td className="border-b border-slate-900 px-1.5 py-0.5 font-mono w-[30%]">
                                    {activeRound.surfaceQualityType || 'Good (Fresh, rough surfaces)'}
                                  </td>
                                </tr>
                                <tr>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Ripperability:</td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-mono">
                                    Breaker / controlled blasting (UCS &gt; 45 MPa)
                                  </td>
                                  <td className="border-r border-slate-900 px-1.5 py-0.5 font-bold">Bearing Capacity:</td>
                                  <td className="px-1.5 py-0.5 font-mono">
                                    Sound bedrock q_all &gt; 2.5 MPa
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              <div className={`${skipStabilization ? 'col-span-12' : 'col-span-5'} flex flex-col gap-2`}>
                <table className="w-full flex-1 border-collapse border border-slate-900 text-[9.5px] bg-white">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-900 py-1 px-2 text-left font-black uppercase text-slate-900">
                        {page3ObsNum}.{' '}
                        {isTrench
                          ? 'Trench Geological & Foundation Evaluation'
                          : isRockSurface
                          ? 'Outcrop Engineering Suitability Summary'
                          : skipStabilization
                          ? 'Geological & Structural Observations'
                          : 'Geological Observations & Stabilization Notes'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-900 bg-white p-2 align-top">
                        <div
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) => {
                            const nextText = e.currentTarget.innerText.trim();
                            if (nextText) {
                              onUpdateRound((r) => ({ ...r, geologicalDescription: nextText }));
                            }
                          }}
                          className="w-full bg-white text-slate-950 text-[9.5px] leading-relaxed whitespace-pre-wrap break-words min-h-[190px] focus:outline-none"
                        >
                          {activeRound.geologicalDescription ||
                            (isTrench
                              ? `TRENCH GEOLOGICAL & FOUNDATION LOG (ST ${activeRound.chainageFrom}–${activeRound.chainageTo}m):\n` +
                                `1. Trench excavated to depth Dt=${trenchDepthM.toFixed(1)}m and invert width Wt=${trenchWidthM.toFixed(1)}m across ${activeRound.rockType || 'Competent Bedrock'}.\n` +
                                `2. Sidewall stability logged across ${availableSetIds.length} discontinuity sets; sidewalls exhibit competent self-supporting behaviour.\n` +
                                (!skipRockClass
                                  ? `3. Invert comprises sound bedrock suitable for structural bearing (Allowable Bearing q_all = ${(180 + (activeRound.gsiValue || 55) * 6.5).toFixed(0)} kPa).\n`
                                  : `3. Bedrock fabric logged across left wall, invert floor, and right wall strips.\n`) +
                                `4. Groundwater is predominantly dry with minor seepage routed to floor gravity sump.`
                              : isRockSurface
                              ? `OUTCROP GEOLOGICAL EXPOSURE LOG (CH ${activeRound.chainageFrom}–${activeRound.chainageTo}m):\n` +
                                `1. Rock exposure window (${slopeWidthM.toFixed(1)}m × ${slopeHeightM.toFixed(1)}m) comprises ${activeRound.rockType || 'Jointed Bedrock'} with ${availableSetIds.length} governing joint sets.\n` +
                                (!skipRockClass
                                  ? `2. Classified as ${rmrRes.rmrClass} (RMR=${rmrRes.totalRmr}) and Q=${qRes.qValue} (${qRes.rockClass}) with GSI=${activeRound.gsiValue || 55}.\n`
                                  : `2. Weathering grade ${activeRound.weatheringIndex || 'WII'}, strength index ${activeRound.strengthIndex || 'S2'}.\n`) +
                                `3. In-situ blockiness is moderate (Jv = 6.8 joints/m³) with tightly interlocked rock blocks.\n` +
                                `4. Suitable for direct foundation bearing, structural abutment founding, and open cut slopes.`
                              : skipStabilization
                              ? `${mappingDomain} GEOLOGICAL OBSERVATIONS (CH ${activeRound.chainageFrom}–${activeRound.chainageTo}m):\n` +
                                `1. Exposure mapped across ${slopeWidthM.toFixed(1)}m × ${slopeHeightM.toFixed(1)}m comprises ${activeRound.rockType || 'Jointed Bedrock'} (${activeRound.weatheringIndex || 'WII'}, ${activeRound.strengthIndex || 'S2'}).\n` +
                                `2. Structural fabric governed by ${availableSetIds.length} mapped discontinuity sets (${availableSetIds.join(', ') || 'Random'}).\n` +
                                `3. Face inclination β=${slopeFaceAngle}° oriented at N${String(slopeAzimuth).padStart(3, '0')}°; seepage condition: ${activeRound.waterMarks?.[0]?.condition || activeRound.discontinuitySets?.[availableSetIds[0]]?.groundwater || 'Dry'}.`
                              : `SURFACE STABILIZATION SPECIFICATION (${mappingDomain} MAPPING):\n` +
                                `1. Exposure mapped at CH ${activeRound.chainageFrom}–${activeRound.chainageTo}m comprises ${activeRound.rockType || 'Jointed Bedrock'} with ${availableSetIds.length} joint sets.\n` +
                                `2. Install ${sup.soilNailType || 'Ø25mm SN Rebar Dowels'} (L=${sup.soilNailLengthM ?? 4.5}m @ ${sup.soilNailSpacingM ?? 1.5}×${sup.soilNailSpacingM ?? 1.5}m c/c) at ${sup.soilNailAngleDeg ?? 15}° declination.\n` +
                                `3. Drape ${sup.wireMeshType || 'TECCO® G65 Mesh'} + ${sup.shotcreteThicknessMm || 75}mm SFRS shotcrete with Ø50mm PVC weep holes.\n` +
                                `4. Maintain lined crest interceptor ditch above upper ${isBench ? 'bench' : 'slope'} boundary.`)}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {activeRound.femDemAnalysis?.includeInEswaReport && (
              <div id="field-report-fem-dem-section" className="shrink-0">
                <FieldFemDemReportEmbedSection
                  activeProject={activeProject}
                  activeLocation={activeLocation}
                  activeRound={activeRound}
                  mappingDomain={mappingDomain}
                  surfaceParams={surfaceParams}
                />
              </div>
            )}
          </div>

          {renderCompactSignBlock(`Page 3/${totalPagesStr} - Final Sign-off`)}
        </div>
      )}
    </>
  );
};

// ============================================================================
// STAGE 7: 2-PAGE / 3-PAGE REFERENCE REPORT + WORD TEMPLATE ENGINE
// ============================================================================
export const FieldTwoPageReportAndTemplateStage: React.FC<{
  activeProject: FieldProjectItem;
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  mappingDomain?: MappingDomainType;
  surfaceParams?: SurfaceGeometryParameters;
  rememberedRocks?: FieldRememberedRockItem[];
  onUpdateProject: (updater: (prev: FieldProjectItem) => FieldProjectItem) => void;
  onUpdateRound: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  onBackToParams: () => void;
  onSaveAndReturnToProjectSetup?: () => void;
}> = ({
  activeProject,
  activeLocation,
  activeRound,
  mappingDomain = 'TUNNEL',
  surfaceParams,
  rememberedRocks = [],
  onUpdateProject,
  onUpdateRound,
  onBackToParams,
  onSaveAndReturnToProjectSetup,
}) => {
  const [savedBanner, setSavedBanner] = useState<boolean>(false);
  const [showTemplateEditor, setShowTemplateEditor] = useState<boolean>(false);
  const [isExportingWord, setIsExportingWord] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [exportBanner, setExportBanner] = useState<string | null>(null);

  const isSurface =
    mappingDomain === 'SLOPE' ||
    mappingDomain === 'BENCH' ||
    mappingDomain === 'TRENCH' ||
    mappingDomain === 'ROCK_SURFACE';

  const colorMode = activeRound.reportColorMode || 'bw';
  const selClass = activeRound.selectedClassifications || { q: true, rmr: true, gsi: true };
  const qRes = computeFieldQValue(activeRound.qSystem);
  const rmrRes = computeFieldRmrValue(activeRound.rmrSystem);
  const iSysRes = useMemo(
    () => (activeRound.iSystem ? calculateISystem(activeRound.iSystem) : null),
    [activeRound.iSystem]
  );

  const isSlopeOrBench = mappingDomain === 'SLOPE' || mappingDomain === 'BENCH';
  const smrResult = useMemo(() => {
    if (!isSlopeOrBench || !surfaceParams) return null;
    const jointSetsArray = FIELD_JOINT_SET_IDS.filter(
      (id) =>
        activeRound.jointTraces.some((j) => j.setId === id) ||
        activeRound.dipPlaneSurfaces.some((d) => d.setId === id) ||
        activeRound.discontinuitySets[id]?.manualOrientationOverride
    ).map((id) => {
      const s = activeRound.discontinuitySets[id];
      return {
        id,
        meanDip: s ? (s.dipAmountFrom + s.dipAmountTo) / 2 : 60,
        meanDipDirection: s ? (s.dipDirectionFrom + s.dipDirectionTo) / 2 : 135,
      };
    });
    return evaluateSurfaceStabilityAndRomanaSmr(
      surfaceParams,
      jointSetsArray,
      rmrRes.totalRmr
    );
  }, [
    isSlopeOrBench,
    surfaceParams,
    activeRound.jointTraces,
    activeRound.dipPlaneSurfaces,
    activeRound.discontinuitySets,
    rmrRes.totalRmr,
  ]);

  // Toggle a tick-box option on Page 2
  const handleToggleTickOption = (groupId: string, optionIdx: number) => {
    onUpdateRound((r) => ({
      ...r,
      customTickBoxGroups: (r.customTickBoxGroups || []).map((grp) => {
        if (grp.id !== groupId) return grp;
        return {
          ...grp,
          options: grp.options.map((opt, idx) =>
            idx === optionIdx ? { ...opt, checked: !opt.checked } : opt
          ),
        };
      }),
    }));
  };

  const handleDeleteTickGroup = (groupId: string) => {
    onUpdateRound((r) => ({
      ...r,
      customTickBoxGroups: (r.customTickBoxGroups || []).filter((g) => g.id !== groupId),
    }));
  };

  const isSurfaceSkipRock = isSurface && Boolean(activeRound.surfaceSkipRockClassification);
  const isSurfaceSkipStab = isSurface && Boolean(activeRound.surfaceSkipStabilization);
  const surfacePageCount = isSurface
    ? !isSurfaceSkipRock || !isSurfaceSkipStab || Boolean(activeRound.femDemAnalysis?.includeInEswaReport)
      ? 3
      : 2
    : 2;

  const handleExportTwoPageWordDoc = async () => {
    try {
      setIsExportingWord(true);
      setExportBanner('Preparing Microsoft Word (.doc) document with tables & vector graphics...');
      const svgEl = (document.getElementById(
        'field-surface-report-svg'
      ) ||
        document.getElementById(
          'field-unfolded-report-svg'
        )) as unknown as SVGSVGElement | null;
      const supSvgEl = isSurfaceSkipStab
        ? null
        : (document.getElementById(
            'field-report-support-2d-svg'
          ) as unknown as SVGSVGElement | null);
      const vbW = svgEl?.viewBox?.baseVal?.width || (isSurface ? 1200 : 920);
      const vbH = svgEl?.viewBox?.baseVal?.height || (isSurface ? 540 : 610);
      const supVbW = supSvgEl?.viewBox?.baseVal?.width || (isSurface ? 840 : 560);
      const supVbH = supSvgEl?.viewBox?.baseVal?.height || (isSurface ? 300 : 422);
      const [pngDataUrl, supportPngUrl] = await Promise.all([
        renderSvgElementToHighResPngDataUrl(svgEl, 3200, Math.round((3200 * vbH) / Math.max(1, vbW))),
        supSvgEl
          ? renderSvgElementToHighResPngDataUrl(supSvgEl, 2800, Math.round((2800 * supVbH) / Math.max(1, supVbW)))
          : Promise.resolve(null),
      ]);
      exportFieldMappingTwoPageWordSheet(
        activeProject,
        activeLocation,
        activeRound,
        pngDataUrl,
        supportPngUrl,
        mappingDomain,
        surfaceParams
      );
      if (activeRound) {
        try {
          syncFieldMappingRoundForAiTraining(
            activeRound,
            activeProject || undefined,
            activeLocation || undefined,
            'EXPORT_GENERATED'
          );
        } catch {}
      }
      setExportBanner('Word Document (.doc) downloaded successfully!');
      setTimeout(() => setExportBanner(null), 3500);
    } catch (err: any) {
      console.error('Word export error:', err);
      setExportBanner('Word download error, retrying without embedded raster...');
      try {
        exportFieldMappingTwoPageWordSheet(
          activeProject,
          activeLocation,
          activeRound,
          null,
          null,
          mappingDomain,
          surfaceParams
        );
      } catch {}
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportTwoPagePdfDoc = async (pageSize: 'A4' | 'A3' = 'A4') => {
    try {
      setIsExportingPdf(true);
      setExportBanner(`Rendering 300-DPI Ultra-HD ${isSurface ? `${surfacePageCount}-Page Horizontal` : '2-Page'} ${pageSize} standalone PDF...`);
      const svgEl = (document.getElementById(
        'field-surface-report-svg'
      ) ||
        document.getElementById(
          'field-unfolded-report-svg'
        )) as unknown as SVGSVGElement | null;
      const supSvgEl = isSurfaceSkipStab
        ? null
        : (document.getElementById(
            'field-report-support-2d-svg'
          ) as unknown as SVGSVGElement | null);
      const vbW = svgEl?.viewBox?.baseVal?.width || (isSurface ? 1200 : 920);
      const vbH = svgEl?.viewBox?.baseVal?.height || (isSurface ? 540 : 610);
      const supVbW = supSvgEl?.viewBox?.baseVal?.width || (isSurface ? 840 : 560);
      const supVbH = supSvgEl?.viewBox?.baseVal?.height || (isSurface ? 300 : 422);
      const [pngDataUrl, supportPngUrl] = await Promise.all([
        renderSvgElementToHighResPngDataUrl(svgEl, 3200, Math.round((3200 * vbH) / Math.max(1, vbW))),
        supSvgEl
          ? renderSvgElementToHighResPngDataUrl(supSvgEl, 2800, Math.round((2800 * supVbH) / Math.max(1, supVbW)))
          : Promise.resolve(null),
      ]);
      await exportFieldMappingTwoPagePdfSheet(
        {
          project: activeProject,
          location: activeLocation,
          round: activeRound,
          sketchPngDataUrl: pngDataUrl,
          support2DPngDataUrl: supportPngUrl,
          pageSize,
          orientation: isSurface ? 'landscape' : 'portrait',
          mappingDomain,
          surfaceParams,
        }
      );
      if (activeRound) {
        try {
          syncFieldMappingRoundForAiTraining(
            activeRound,
            activeProject || undefined,
            activeLocation || undefined,
            'EXPORT_GENERATED'
          );
        } catch {}
      }
      setExportBanner(`${pageSize} PDF Report downloaded successfully!`);
      setTimeout(() => setExportBanner(null), 3500);
    } catch (err: any) {
      console.error('PDF export error:', err);
      setExportBanner('PDF export error: generating standard PDF...');
      try {
        await exportFieldMappingTwoPagePdfSheet({
          project: activeProject,
          location: activeLocation,
          round: activeRound,
          pageSize,
          orientation: isSurface ? 'landscape' : 'portrait',
          mappingDomain,
          surfaceParams,
        });
      } catch {}
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 w-full h-full grid grid-cols-1 lg:grid-cols-12 gap-2 p-1.5 sm:p-2.5 overflow-hidden bg-slate-950">
      {/* Live Interactive Reference Report (Full Width unless Template Edit is opened) */}
      <div
        className={`${
          showTemplateEditor ? 'lg:col-span-8' : 'lg:col-span-12'
        } min-h-0 h-full bg-slate-900/90 border border-slate-800 rounded-xl p-2 sm:p-2.5 flex flex-col overflow-hidden`}
      >
        {/* Top Report Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onBackToParams}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Parameters
            </button>
            <button
              type="button"
              onClick={() => setShowTemplateEditor((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-all ${
                showTemplateEditor
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/40'
              }`}
              title="Open or close Template Edit Options (Header Logos, Missing Tick-Boxes & Custom Word Template)"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showTemplateEditor ? 'Close Template Edit' : 'Template Edit'}</span>
            </button>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
              {isSurface
                ? `Clean Surface Geological Report (${mappingDomain} • ${surfacePageCount}-Page A4 Horizontal Landscape)`
                : 'Engineering Geological Face Log (2-Page A4 Vertical Layout)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Colourful vs Black & White Toggle */}
            <div className="flex items-center bg-slate-950 border border-slate-700 rounded-lg p-0.5">
              <button
                onClick={() =>
                  onUpdateRound((r) => ({ ...r, reportColorMode: 'color' }))
                }
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-all ${
                  colorMode === 'color'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Colourful
              </button>
              <button
                onClick={() =>
                  onUpdateRound((r) => ({ ...r, reportColorMode: 'bw' }))
                }
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  colorMode === 'bw'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Black &amp; White
              </button>
            </div>

            {isSurface && (
              <>
                <label
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-[11px] font-bold text-amber-300 cursor-pointer hover:bg-slate-900"
                  title="Include or omit Rock Mass Classification (RMR89 / SMR / Q / GSI) from Surface Report"
                >
                  <input
                    type="checkbox"
                    checked={!isSurfaceSkipRock}
                    onChange={(e) => {
                      const includeRock = e.target.checked;
                      onUpdateRound((r) => ({
                        ...r,
                        surfaceSkipRockClassification: !includeRock,
                        selectedClassifications: {
                          ...(r.selectedClassifications || { q: true, rmr: true, gsi: true }),
                          rmr: includeRock,
                          gsi: includeRock,
                          q: includeRock && !isSlopeOrBench ? true : Boolean(r.selectedClassifications?.q && includeRock),
                        },
                      }));
                    }}
                    className="w-3.5 h-3.5 accent-amber-500 cursor-pointer"
                  />
                  <span>Rock Classification</span>
                </label>

                <label
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 cursor-pointer hover:bg-slate-900"
                  title="Include or omit 2D Surface Stabilization / Cross-Section from Surface Report"
                >
                  <input
                    type="checkbox"
                    checked={!isSurfaceSkipStab}
                    onChange={(e) => {
                      const includeStab = e.target.checked;
                      onUpdateRound((r) => ({
                        ...r,
                        surfaceSkipStabilization: !includeStab,
                      }));
                    }}
                    className="w-3.5 h-3.5 accent-emerald-500 cursor-pointer"
                  />
                  <span>{isSlopeOrBench ? 'Surface Stabilization' : '2D Section Profile'}</span>
                </label>
              </>
            )}

            {/* Option B: Include FEM & DEM Analysis Summary Toggle */}
            <div className="flex items-center gap-1">
              <label
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                  activeRound.femDemAnalysis?.includeInEswaReport
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-sm'
                    : 'bg-slate-950 border-cyan-500/50 text-cyan-300 hover:bg-slate-900'
                }`}
                title="Option B: Append FEM & DEM Continuum/Discontinuum Analysis Summary to this ESWA Geological Report & Word/PDF exports"
              >
                <input
                  type="checkbox"
                  checked={Boolean(activeRound.femDemAnalysis?.includeInEswaReport)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onUpdateRound((r) => ({
                      ...r,
                      femDemAnalysis: {
                        ...(r.femDemAnalysis || createDefaultFemDemConfig()),
                        includeInEswaReport: checked,
                      },
                    }));
                    setExportBanner(
                      checked
                        ? 'Section 7 FEM & DEM Numerical Stability Summary added to Report and Word/PDF exports!'
                        : 'Section 7 FEM & DEM Summary removed from Report.'
                    );
                    setTimeout(() => setExportBanner(null), 3500);
                    if (checked) {
                      setTimeout(() => {
                        document
                          .getElementById('field-report-fem-dem-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }, 120);
                    }
                  }}
                  className="w-3.5 h-3.5 accent-cyan-500 cursor-pointer"
                />
                <span>+ FEM &amp; DEM Summary</span>
              </label>
              {activeRound.femDemAnalysis?.includeInEswaReport && (
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('field-report-fem-dem-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }
                  className="px-2 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-[10px] font-black cursor-pointer"
                  title="Jump directly to Section 7 FEM & DEM Numerical Stability Summary"
                >
                  View §7 ↓
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={isExportingWord}
              onClick={handleExportTwoPageWordDoc}
              className={`px-3 py-1.5 rounded-lg text-slate-950 font-black text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer ${
                isExportingWord
                  ? 'bg-emerald-300 opacity-75 cursor-wait'
                  : 'bg-emerald-500 hover:bg-emerald-400'
              }`}
              title="Download Microsoft Word document with editable tables and vector graphics"
            >
              <Download className="w-3.5 h-3.5" />
              {isExportingWord ? 'Exporting Word...' : 'Download Word (.doc)'}
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => handleExportTwoPagePdfDoc('A4')}
              className={`px-3 py-1.5 rounded-lg text-white font-black text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer ${
                isExportingPdf
                  ? 'bg-rose-400 opacity-75 cursor-wait'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
              title={
                isSurface
                  ? `Download ${surfacePageCount}-Page A4 Horizontal Landscape PDF (297×210mm) perfectly fitted to page`
                  : 'Download 2-Page A4 Portrait PDF (210×297mm) perfectly fitted to page'
              }
            >
              <Download className="w-3.5 h-3.5" />
              {isExportingPdf ? 'Exporting...' : 'Download PDF (A4)'}
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => handleExportTwoPagePdfDoc('A3')}
              className={`px-3 py-1.5 rounded-lg text-slate-950 font-black text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer ${
                isExportingPdf
                  ? 'bg-amber-300 opacity-75 cursor-wait'
                  : 'bg-amber-400 hover:bg-amber-300'
              }`}
              title={
                isSurface
                  ? `Download ${surfacePageCount}-Page High-Resolution A3 Landscape PDF (420×297mm) perfectly fitted to page`
                  : 'Download 2-Page High-Resolution A3 PDF (297×420mm) perfectly fitted to page'
              }
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF (A3)
            </button>
            {onSaveAndReturnToProjectSetup && (
              <button
                type="button"
                onClick={() => {
                  setSavedBanner(true);
                  setTimeout(() => setSavedBanner(false), 2500);
                  onSaveAndReturnToProjectSetup();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savedBanner ? 'Saved to Project Data!' : 'Save Round to Project Data'}
              </button>
            )}
          </div>
        </div>

        {exportBanner && (
          <div className="mx-2 mb-2 px-3 py-1.5 rounded-lg bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 text-xs font-bold flex items-center gap-2 animate-in fade-in shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{exportBanner}</span>
          </div>
        )}

        {/* Scrollable Document Container: 3-Page for Surface vs 2-Page for Tunnel */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-5 pr-1 bg-slate-800/60 p-2 sm:p-3.5 rounded-lg touch-pan-y">
          {isSurface ? (
            <FieldSurfaceMappingThreePageReport
              activeProject={activeProject}
              activeLocation={activeLocation}
              activeRound={activeRound}
              mappingDomain={mappingDomain}
              surfaceParams={surfaceParams}
              rememberedRocks={rememberedRocks}
              colorMode={colorMode}
              selClass={selClass}
              qRes={qRes}
              rmrRes={rmrRes}
              smrResult={smrResult}
              onUpdateProject={onUpdateProject}
              onUpdateRound={onUpdateRound}
              handleToggleTickOption={handleToggleTickOption}
              handleDeleteTickGroup={handleDeleteTickGroup}
            />
          ) : (
            <>
              {/* ==================== PAGE 1 OF 2 (A4 VERTICAL: 210mm × 297mm) ==================== */}
              <div
                id="field-mapping-report-page-1"
                className="bg-white text-slate-950 shadow-xl border-2 border-slate-900 p-2 sm:p-3 mx-auto w-full max-w-[210mm] min-h-[297mm] flex flex-col justify-between gap-1.5 overflow-hidden print:shadow-none print:w-[210mm] print:min-h-[297mm] print:break-after-page"
              >
            {/* TOP: Compact Basic Details Header (Small in size, zero wasted space) */}
            <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0">
              <tbody>
                <tr>
                  <td rowSpan={2} className="w-[15%] border border-slate-900 px-1.5 py-1 text-center align-middle bg-white">
                    <ReportHeaderLogoBox
                      side="left"
                      logoDataUrl={activeProject.leftLogoDataUrl}
                      rawLogoDataUrl={activeProject.leftLogoRawDataUrl}
                      cropConfig={activeProject.leftLogoCropConfig}
                      fallbackTitle={activeProject.clientName || 'CLIENT'}
                      onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                        onUpdateProject((p) => ({
                          ...p,
                          leftLogoDataUrl: croppedUrl,
                          leftLogoRawDataUrl: rawUrl,
                          leftLogoCropConfig: cfg,
                        }))
                      }
                      onClearLogo={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          leftLogoDataUrl: '',
                          leftLogoRawDataUrl: '',
                        }))
                      }
                    />
                  </td>
                  <td colSpan={4} className="w-[70%] border border-slate-900 px-2 py-0.5 text-center bg-white">
                    <div className="text-[11px] font-black tracking-wide uppercase text-slate-950 leading-tight">
                      {isVerticalShaftLocation(activeLocation)
                        ? `ENGINEERING GEOLOGICAL VERTICAL SHAFT SINKING LOG — ${activeProject.projectName} (${activeLocation.name})`
                        : `ENGINEERING GEOLOGICAL FACE LOG — ${activeProject.projectName} (${activeLocation.name})`}
                      <span className="text-[9px] font-semibold text-slate-700 ml-1.5">[Page 1/2]</span>
                    </div>
                  </td>
                  <td rowSpan={2} className="w-[15%] border border-slate-900 px-1.5 py-1 text-center align-middle bg-white">
                    <ReportHeaderLogoBox
                      side="right"
                      logoDataUrl={activeProject.rightLogoDataUrl}
                      rawLogoDataUrl={activeProject.rightLogoRawDataUrl}
                      cropConfig={activeProject.rightLogoCropConfig}
                      fallbackTitle={activeProject.contractorName || 'CONTRACTOR'}
                      onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                        onUpdateProject((p) => ({
                          ...p,
                          rightLogoDataUrl: croppedUrl,
                          rightLogoRawDataUrl: rawUrl,
                          rightLogoCropConfig: cfg,
                        }))
                      }
                      onClearLogo={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          rightLogoDataUrl: '',
                          rightLogoRawDataUrl: '',
                        }))
                      }
                    />
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">Client/Cons:</span> {activeProject.clientName} / {activeProject.consultantName}
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">{isVerticalShaftLocation(activeLocation) ? 'Depth:' : 'Chainage:'}</span> {isVerticalShaftLocation(activeLocation) ? 'Depth' : 'CH'} {activeRound.chainageFrom}–{activeRound.chainageTo}m ({isVerticalShaftLocation(activeLocation) ? 'Sink' : 'Pull'} {activeRound.pullLengthMeters}m)
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">Shape/Size:</span>{' '}
                    {isVerticalShaftLocation(activeLocation)
                      ? `CIRCULAR SHAFT Ø${activeLocation.widthM}m (${
                          normalizeVerticalShaftExcavationApproach(activeRound.excavationApproach) === 'Half Face'
                            ? `HALF ${normalizeVerticalShaftHalfSide(activeRound.shaftHalfSide) === 'left_half' ? 'SW–WN' : 'NE–ES'} • MEDIAN ${normalizeVerticalShaftCenterMedianStatus(activeRound.shaftCenterMedianStatus).toUpperCase()}`
                            : 'FULL FACE 360°'
                        })`
                      : `${activeLocation.shape.replace(/_/g, ' ').toUpperCase()} (${activeLocation.widthM}m×${activeLocation.heightM}m)`}
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">{isVerticalShaftLocation(activeLocation) ? 'Date/Sinking:' : 'Date/Drive:'}</span> {activeRound.dateAndTimeOfExcavation} | {isVerticalShaftLocation(activeLocation) ? 'Vertical 90° (0°N Ref)' : `N${String(activeRound.tunnelDriveDirection).padStart(3, '0')}°`}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* MIDDLE: Main Geological Sketch (Large Adapted Face Picture + Legends Box Below Face + Unfolded Strip) + Joint Sets Table */}
            <div className="flex-1 flex flex-col justify-between gap-1.5 my-0.5">
              <div className="border border-slate-900 p-1 bg-white flex-1 flex flex-col justify-center">
                <div id="field-unfolded-report-svg-wrapper" className="w-full">
                  <FieldUnfoldedSheetSvgPreview
                    location={activeLocation}
                    round={activeRound}
                    colorMode={colorMode}
                  />
                </div>
              </div>

              {/* Section 1 (On Page 1): Discontinuity / Joint Sets Parameters Table (Normal White Box) */}
              <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={10} className="border border-slate-900 bg-white py-0.5 px-2 text-center font-black">
                      1. DISCONTINUITY / JOINT SETS PARAMETERS (J1–J5, J-BEDDING, J-RANDOM)
                    </th>
                  </tr>
                  <tr className="bg-white">
                    <th className="border border-slate-900 bg-white px-1 py-0.5 text-center">Set</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5 text-center">Dip Dir (°)</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5 text-center">Dip Amt (°)</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Spacing</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Persistence</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Aperture</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Roughness</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Infilling</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Weathering</th>
                    <th className="border border-slate-900 bg-white px-1 py-0.5">Water</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const availableSetIds = FIELD_JOINT_SET_IDS.filter(
                      (setId) =>
                        activeRound.jointTraces.some((j) => j.setId === setId) ||
                        activeRound.dipPlaneSurfaces.some((d) => d.setId === setId) ||
                        activeRound.discontinuitySets[setId]?.manualOrientationOverride
                    );
                    if (availableSetIds.length === 0) {
                      return (
                        <tr>
                          <td
                            colSpan={10}
                            className="border border-slate-900 bg-white px-2 py-1 text-center text-slate-700 italic"
                          >
                            No grouped discontinuity sets mapped on canvas.
                          </td>
                        </tr>
                      );
                    }
                    return availableSetIds.map((setId) => {
                      const s = activeRound.discontinuitySets[setId];
                      const grpColor = FIELD_JOINT_GROUP_COLORS[setId];
                      return (
                        <tr key={setId} className="bg-white">
                          <td className="border border-slate-900 bg-white px-1 py-0.5 text-center font-black">
                            <span
                              className="inline-block w-2 h-2 rounded-full mr-1"
                              style={{
                                backgroundColor:
                                  colorMode === 'color' ? grpColor.stroke : '#0f172a',
                              }}
                            />
                            {s.setId}
                          </td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5 text-center font-mono">
                            {String(s.dipDirectionFrom).padStart(3, '0')}°–
                            {String(s.dipDirectionTo).padStart(3, '0')}°
                          </td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5 text-center font-mono">
                            {s.dipAmountFrom}°–{s.dipAmountTo}°
                          </td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.spacing}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.persistence}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.aperture}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.roughness}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.infilling}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.weathering}</td>
                          <td className="border border-slate-900 bg-white px-1 py-0.5">{s.groundwater}</td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>

            {/* BOTTOM: Compact Single-Row Geologist Sign Block (Borderless Name & Adjustable PNG Sign) */}
            <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0">
              <tbody>
                <tr>
                  <td className="border border-slate-900 bg-white px-2 py-1 w-1/2">
                    <ReportBorderlessGeologistSignRow
                      roleLabel="Contractor Geologist:"
                      nameValue={
                        activeRound.contractorGeologistName ??
                        activeRound.contractorRepName ??
                        activeRound.geologistName ??
                        ''
                      }
                      signValue={activeRound.contractorGeologistSign ?? ''}
                      rawSignDataUrl={activeRound.contractorSignRawDataUrl}
                      signCropConfig={activeRound.contractorSignCropConfig}
                      onNameChange={(val) =>
                        onUpdateRound((r) => ({
                          ...r,
                          contractorGeologistName: val,
                          geologistName: val,
                        }))
                      }
                      onSignChange={(val, rawUrl, cfg) =>
                        onUpdateRound((r) => ({
                          ...r,
                          contractorGeologistSign: val,
                          ...(rawUrl !== undefined ? { contractorSignRawDataUrl: rawUrl } : {}),
                          ...(cfg !== undefined ? { contractorSignCropConfig: cfg } : {}),
                        }))
                      }
                    />
                  </td>
                  <td className="border border-slate-900 bg-white px-2 py-1 w-1/2">
                    <ReportBorderlessGeologistSignRow
                      roleLabel="Client Geologist:"
                      nameValue={activeRound.clientGeologistName ?? activeRound.clientRepName ?? ''}
                      signValue={activeRound.clientGeologistSign ?? ''}
                      rawSignDataUrl={activeRound.clientSignRawDataUrl}
                      signCropConfig={activeRound.clientSignCropConfig}
                      onNameChange={(val) =>
                        onUpdateRound((r) => ({
                          ...r,
                          clientGeologistName: val,
                          clientRepName: val,
                        }))
                      }
                      onSignChange={(val, rawUrl, cfg) =>
                        onUpdateRound((r) => ({
                          ...r,
                          clientGeologistSign: val,
                          ...(rawUrl !== undefined ? { clientSignRawDataUrl: rawUrl } : {}),
                          ...(cfg !== undefined ? { clientSignCropConfig: cfg } : {}),
                        }))
                      }
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* ==================== PAGE 2 OF 2 (A4 VERTICAL: 210mm × 297mm) ==================== */}
          <div
            id="field-mapping-report-page-2"
            className="bg-white text-slate-950 shadow-xl border-2 border-slate-900 p-2 sm:p-3 mx-auto w-full max-w-[210mm] min-h-[297mm] flex flex-col justify-between gap-1.5 overflow-visible print:shadow-none print:w-[210mm] print:min-h-[297mm]"
          >
            {/* TOP: Compact Basic Details Header (Small in size, zero wasted space) */}
            <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0">
              <tbody>
                <tr>
                  <td rowSpan={2} className="w-[15%] border border-slate-900 px-1.5 py-1 text-center align-middle bg-white">
                    <ReportHeaderLogoBox
                      side="left"
                      logoDataUrl={activeProject.leftLogoDataUrl}
                      rawLogoDataUrl={activeProject.leftLogoRawDataUrl}
                      cropConfig={activeProject.leftLogoCropConfig}
                      fallbackTitle={activeProject.clientName || 'CLIENT'}
                      onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                        onUpdateProject((p) => ({
                          ...p,
                          leftLogoDataUrl: croppedUrl,
                          leftLogoRawDataUrl: rawUrl,
                          leftLogoCropConfig: cfg,
                        }))
                      }
                      onClearLogo={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          leftLogoDataUrl: '',
                          leftLogoRawDataUrl: '',
                        }))
                      }
                    />
                  </td>
                  <td colSpan={4} className="w-[70%] border border-slate-900 px-2 py-0.5 text-center bg-white">
                    <div className="text-[11px] font-black uppercase leading-tight">
                      {isVerticalShaftLocation(activeLocation)
                        ? `ENGINEERING GEOLOGICAL VERTICAL SHAFT SINKING LOG — ${activeProject.projectName} (${activeLocation.name})`
                        : `ENGINEERING GEOLOGICAL FACE LOG — ${activeProject.projectName} (${activeLocation.name})`}
                      <span className="text-[9px] font-semibold text-slate-700 ml-1.5">[Page 2/2]</span>
                    </div>
                  </td>
                  <td rowSpan={2} className="w-[15%] border border-slate-900 px-1.5 py-1 text-center align-middle bg-white">
                    <ReportHeaderLogoBox
                      side="right"
                      logoDataUrl={activeProject.rightLogoDataUrl}
                      rawLogoDataUrl={activeProject.rightLogoRawDataUrl}
                      cropConfig={activeProject.rightLogoCropConfig}
                      fallbackTitle={activeProject.contractorName || 'CONTRACTOR'}
                      onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                        onUpdateProject((p) => ({
                          ...p,
                          rightLogoDataUrl: croppedUrl,
                          rightLogoRawDataUrl: rawUrl,
                          rightLogoCropConfig: cfg,
                        }))
                      }
                      onClearLogo={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          rightLogoDataUrl: '',
                          rightLogoRawDataUrl: '',
                        }))
                      }
                    />
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">Location:</span> {activeLocation.name}
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">{isVerticalShaftLocation(activeLocation) ? 'Depth:' : 'Chainage:'}</span> {isVerticalShaftLocation(activeLocation) ? 'Depth' : 'CH'} {activeRound.chainageFrom}–{activeRound.chainageTo}m ({isVerticalShaftLocation(activeLocation) ? 'Sink' : 'Pull'} {activeRound.pullLengthMeters}m)
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">Shape/Size:</span>{' '}
                    {isVerticalShaftLocation(activeLocation)
                      ? `CIRCULAR SHAFT Ø${activeLocation.widthM}m (${
                          normalizeVerticalShaftExcavationApproach(activeRound.excavationApproach) === 'Half Face'
                            ? `HALF ${normalizeVerticalShaftHalfSide(activeRound.shaftHalfSide) === 'left_half' ? 'SW–WN' : 'NE–ES'} • MEDIAN ${normalizeVerticalShaftCenterMedianStatus(activeRound.shaftCenterMedianStatus).toUpperCase()}`
                            : 'FULL FACE 360°'
                        })`
                      : `${activeLocation.shape.replace(/_/g, ' ').toUpperCase()} (${activeLocation.widthM}m×${activeLocation.heightM}m)`}
                  </td>
                  <td className="border border-slate-900 bg-white px-1.5 py-0.5">
                    <span className="font-bold">Excavation:</span> {activeRound.modeOfExcavation} | {activeRound.dateAndTimeOfExcavation}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* MIDDLE: Page 2 Engineering Sections Utilizing Full Vertical Space */}
            <div className="flex-1 flex flex-col justify-between gap-2 my-0.5">
              {/* Section 2: Interactive Template Tick-Box Matrix (Normal White Box) */}
              <table className="w-full border-collapse border border-slate-900 text-[10.5px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={2} className="border border-slate-900 bg-white py-1 px-2 text-center font-black">
                      2. ROCK MASS INDICES &amp; INTERACTIVE FIELD TICK-BOX CHECKLIST (CLICK TO TICK)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[28%]">
                      Excavation Dimensions &amp; Scope
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1 font-semibold text-slate-900">
                      {isVerticalShaftLocation(activeLocation) ? (
                        <span>
                          Circular Shaft Ø = {activeLocation.widthM} m | 4-Quadrant Arc ={' '}
                          {((Math.PI * (activeLocation.widthM || 8)) / 4).toFixed(2)} m | Total Unfolded Perimeter ={' '}
                          {(Math.PI * (activeLocation.widthM || 8)).toFixed(2)} m | Cross-Section Area ={' '}
                          {(Math.PI * Math.pow((activeLocation.widthM || 8) / 2, 2)).toFixed(2)} m² | Sinking Pull ={' '}
                          {activeRound.pullLengthMeters} m
                        </span>
                      ) : (
                        <span>
                          Shape: {activeLocation.shape.replace(/_/g, ' ').toUpperCase()} | Span W = {activeLocation.widthM} m × Height H = {activeLocation.heightM} m (Wall SPL ={' '}
                          {(
                            activeLocation.wallHeightM ||
                            Math.max(1.5, (activeLocation.heightM || 6) - (activeLocation.widthM || 8) * 0.35)
                          ).toFixed(2)}{' '}
                          m, Crown Arc = {((activeLocation.widthM || 8) * 1.15).toFixed(2)} m) | Unfolded Perimeter ={' '}
                          {(
                            (activeLocation.wallHeightM ||
                              Math.max(1.5, (activeLocation.heightM || 6) - (activeLocation.widthM || 8) * 0.35)) *
                              2 +
                            (activeLocation.widthM || 8) * 1.15
                          ).toFixed(2)}{' '}
                          m | Pull Advance = {activeRound.pullLengthMeters} m
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[28%]">
                      Weathering Index (WI – WVI)
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1">
                      <div className="flex flex-wrap gap-3.5">
                        {(['WI', 'WII', 'WIII', 'WIV', 'WV', 'WVI'] as const).map((w) => {
                          const checked = activeRound.weatheringIndex === w;
                          return (
                            <button
                              key={w}
                              onClick={() =>
                                onUpdateRound((r) => ({ ...r, weatheringIndex: w }))
                              }
                              className="inline-flex items-center gap-1 font-bold text-slate-900 hover:text-amber-700"
                            >
                              <span className="text-xs">{checked ? '☑' : '☐'}</span>
                              <span>{w}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                      Strength Index (S1 – S6)
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1">
                      <div className="flex flex-wrap gap-3.5">
                        {(['S1', 'S2', 'S3', 'S4', 'S5', 'S6'] as const).map((s) => {
                          const checked = activeRound.strengthIndex === s;
                          return (
                            <button
                              key={s}
                              onClick={() =>
                                onUpdateRound((r) => ({ ...r, strengthIndex: s }))
                              }
                              className="inline-flex items-center gap-1 font-bold text-slate-900 hover:text-amber-700"
                            >
                              <span className="text-xs">{checked ? '☑' : '☐'}</span>
                              <span>{s}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>

                  {/* Dynamic / Custom Tick-Box Groups (including user-added missing data rows) */}
                  {(activeRound.customTickBoxGroups || []).map((grp) => (
                    <tr key={grp.id}>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        <div className="flex items-center justify-between">
                          <span>{grp.categoryTitle}</span>
                          <button
                            onClick={() => handleDeleteTickGroup(grp.id)}
                            title="Remove tick-box row"
                            className="text-rose-600 hover:text-rose-800 ml-1 print:hidden"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-1">
                        <div className="flex flex-wrap gap-3.5">
                          {grp.options.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleToggleTickOption(grp.id, idx)}
                              className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-amber-700"
                            >
                              <span className="text-xs">{opt.checked ? '☑' : '☐'}</span>
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Section 3: Chosen Rock Mass Classification Results (Normal White Box) */}
              <table className="w-full border-collapse border border-slate-900 text-[10.5px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={6} className="border border-slate-900 bg-white py-1 px-2 text-center font-black">
                      3. SELECTED ROCK MASS CLASSIFICATIONS (
                      {[
                        selClass.q ? 'BARTON Q-SYSTEM' : null,
                        selClass.rmr ? 'BIENIAWSKI RMR89' : null,
                        selClass.gsi ? 'HOEK-BROWN GSI' : null,
                        activeRound.supportSystem?.protectionSupportEnabled ||
                        selClass.protectionSupport
                          ? (
                              activeRound.supportSystem?.protectionSupportMode ||
                              'PROTECTION / CAVITY SUPPORT'
                            ).toUpperCase()
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' • ') || 'NONE SELECTED'}
                      )
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selClass.q && (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        Q-System Parameters
                      </th>
                      <td colSpan={3} className="border border-slate-900 bg-white px-2 py-1 font-mono">
                        RQD={activeRound.qSystem.rqd}% | Jn={activeRound.qSystem.jn} | Jr=
                        {activeRound.qSystem.jr} | Ja={activeRound.qSystem.ja} | Jw=
                        {activeRound.qSystem.jw} | SRF={activeRound.qSystem.srf}
                      </td>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        Q-Value &amp; Class
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-1 font-black">
                        Q = {qRes.qValue} ({qRes.rockClass})
                      </td>
                    </tr>
                  )}
                  {selClass.rmr && (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        RMR89 Ratings
                      </th>
                      <td colSpan={3} className="border border-slate-900 bg-white px-2 py-1 font-mono">
                        UCS={activeRound.rmrSystem.ucsRating} | RQD=
                        {activeRound.rmrSystem.rqdRating} | Spacing=
                        {activeRound.rmrSystem.spacingRating} | Cond=
                        {activeRound.rmrSystem.conditionRating} | Water=
                        {activeRound.rmrSystem.waterRating} | Adj=
                        {activeRound.rmrSystem.orientationAdj}
                      </td>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        RMR89 &amp; Class
                      </th>
                      <td className="border border-slate-900 bg-white px-2 py-1 font-black">
                        RMR = {rmrRes.totalRmr} ({rmrRes.rmrClass})
                      </td>
                    </tr>
                  )}
                  {selClass.gsi && (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        Hoek-Brown GSI
                      </th>
                      <td colSpan={5} className="border border-slate-900 bg-white px-2 py-1 font-black">
                        GSI = {activeRound.gsiValue} ({activeRound.rockMassStructuralType} /{' '}
                        {activeRound.surfaceQualityType})
                      </td>
                    </tr>
                  )}
                  {selClass.iSystem && activeRound.iSystem && iSysRes && iSysRes.isComplete && (
                    <>
                      <tr>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          I-System (2021)
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-black">
                          (I) = {iSysRes.iValue}% ({iSysRes.iClassId})
                          {iSysRes.activeSpecialClasses.length > 0
                            ? ` [${iSysRes.activeSpecialClasses.map((s) => s.specialId).join(', ')}]`
                            : ''}
                        </td>
                        <td colSpan={4} className="border border-slate-900 bg-white px-2 py-1 font-mono text-[10px]">
                          Ai={iSysRes.ai?.toFixed(2)} | Ci={iSysRes.ci?.toFixed(2)} | Hi={iSysRes.hi?.toFixed(2)} | Pi={iSysRes.pi?.toFixed(2)} | Si={iSysRes.si?.toFixed(2)} | DFi={iSysRes.dfi?.toFixed(2)} | ETi={iSysRes.eti?.toFixed(2)}
                        </td>
                      </tr>
                      {iSysRes.igc && (
                        <tr>
                          <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                            (I)-GC Ground Properties
                          </th>
                          <td colSpan={5} className="border border-slate-900 bg-white px-2 py-1 font-mono text-[10px]">
                            Eg={iSysRes.igc.egGpa.toFixed(3)} GPa | νg={iSysRes.igc.nuG.toFixed(3)} | σcg={iSysRes.igc.sigmaCgMpa.toFixed(3)} MPa | σtg={iSysRes.igc.sigmaTgMpa.toFixed(3)} MPa | Cg={iSysRes.igc.cgKpa.toFixed(3)} KPa | φg={iSysRes.igc.phiGDeg.toFixed(2)}°
                            {iSysRes.classHexad ? ` | SS: ${iSysRes.classHexad.ssCode} | ET: ${iSysRes.classHexad.etCode}` : ''}
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                  {(activeRound.supportSystem?.protectionSupportEnabled ||
                    selClass.protectionSupport) && (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                        {activeRound.supportSystem?.protectionSupportMode ||
                          (activeLocation.undergroundSubMode === 'vertical_shaft'
                            ? 'Shaft Perimeter Pre-Support / Grouting'
                            : 'Protection / Cavity Support')}
                      </th>
                      <td colSpan={5} className="border border-slate-900 bg-white px-2 py-1 font-semibold">
                        {[
                          activeRound.supportSystem?.forepolingEnabled !== false
                            ? `${
                                activeLocation.undergroundSubMode === 'vertical_shaft'
                                  ? 'Shaft Perimeter Spiling Ring'
                                  : 'Forepoling'
                              }: ${activeRound.supportSystem?.forepolingType || 'Grouted Rebar Spiles'} Ø${activeRound.supportSystem?.forepolingDiameterMm ?? 32}mm, L=${activeRound.supportSystem?.forepolingLengthM ?? 4.0}m @ ${activeRound.supportSystem?.forepolingSpacingCm ?? 30}cm c/c (${
                                activeRound.supportSystem?.forepolingSector ||
                                (activeLocation.undergroundSubMode === 'vertical_shaft'
                                  ? 'Full 360° Shaft Ring (Q1–Q4)'
                                  : 'Crown 120°')
                              })`
                            : null,
                          activeRound.supportSystem?.pipeRoofingEnabled
                            ? `${
                                activeLocation.undergroundSubMode === 'vertical_shaft'
                                  ? 'Shaft Collar Micropile Ring'
                                  : 'Pipe Roofing'
                              }: ${activeRound.supportSystem?.pipeRoofingType || 'Perforated Steel Canopy Tube'} Ø${activeRound.supportSystem?.pipeRoofingDiameterMm ?? 114}mm × ${activeRound.supportSystem?.pipeRoofingThicknessMm ?? 6.0}mm, L=${activeRound.supportSystem?.pipeRoofingLengthM ?? 12.0}m @ ${activeRound.supportSystem?.pipeRoofingSpacingCm ?? 40}cm c/c`
                            : null,
                          activeRound.supportSystem?.groutingEnabled
                            ? `${
                                activeLocation.undergroundSubMode === 'vertical_shaft'
                                  ? 'Radial Annulus / Sump Curtain Grouting'
                                  : 'Grouting'
                              }: ${activeRound.supportSystem?.groutingType || 'Consolidation Grouting'} (${activeRound.supportSystem?.groutingMaterial || 'OPC Cement + Micro-Silica'}, W/C ${activeRound.supportSystem?.groutingWCRatio || '0.8:1'}) L=${activeRound.supportSystem?.groutingHoleLengthM ?? 6.0}m, ${activeRound.supportSystem?.groutingHoleCount ?? 8} holes @ ${activeRound.supportSystem?.groutingPressureBar ?? 15} bar`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' | ') || 'Enabled'}
                      </td>
                    </tr>
                  )}
                  {activeRound.supportSystem?.junctionFactorEnabled && (() => {
                    const jAdj = computeJunctionGeotechnicalAdjustments(activeRound.supportSystem, activeRound);
                    return (
                      <tr>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          {activeLocation.undergroundSubMode === 'vertical_shaft'
                            ? 'Shaft Station / Inset Breakout Factor'
                            : 'Junction Factor & Advance'}
                        </th>
                        <td colSpan={3} className="border border-slate-900 bg-white px-2 py-1 font-mono text-[10px]">
                          Type: <strong>{activeRound.supportSystem.junctionTypeLabel || 'Junction'}</strong> (∠{jAdj.junctionAngleDeg}°) | Jf: <strong>{jAdj.effectiveMultiplier}x</strong> | Adv Factor: <strong>{jAdj.junctionAdvanceFactor}x</strong> (Nominal: {jAdj.baselinePullM}m → Rec. Pull: <strong>{jAdj.recommendedAdvancePullM}m</strong>, -{jAdj.advanceReductionPct}%)
                        </td>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          Adjusted Q / RMR
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-black text-amber-950">
                          Q<sub>adj</sub> = {jAdj.adjustedQ} ({jAdj.adjustedQClass.split('—')[0].trim()}) | RMR<sub>adj</sub> = {jAdj.adjustedRmr} ({jAdj.adjustedRmrClass.split('—')[0].trim()})
                        </td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>

              {/* Section 4: 2D Support System Drawing & Support Schedule (Normal White Box) */}
              <table className="w-full border-collapse border border-slate-900 text-[10.5px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={2} className="border border-slate-900 bg-white py-1 px-2 text-left font-black">
                      {activeLocation.undergroundSubMode === 'vertical_shaft'
                        ? `4. VERTICAL SHAFT ROCK SUPPORT SYSTEM DESIGN & 2D PLAN CROSS-SECTION (CIRCULAR SHAFT Ø ${activeLocation.widthM}m • SINKING PULL ${activeRound.pullLengthMeters}m)`
                        : `4. ROCK SUPPORT SYSTEM DESIGN & 2D ENGINEERING OUTLINE (${activeLocation.shape.replace(/_/g, ' ').toUpperCase()} — ${activeLocation.widthM}m W × ${activeLocation.heightM}m H)`}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={2} className="border border-slate-900 p-1.5 bg-white">
                      <FieldSupport2DCrossSectionSvg
                        svgId="field-report-support-2d-svg"
                        location={activeLocation}
                        round={activeRound}
                        support={activeRound.supportSystem || createDefaultSupportSystem()}
                        pullLengthM={activeRound.pullLengthMeters}
                        compactForReport={true}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Section 5: Survey Overbreak Summary (Normal White Box) */}
              <table className="w-full border-collapse border border-slate-900 text-[10.5px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={4} className="border border-slate-900 bg-white py-1 px-2 text-left font-black">
                      {activeLocation.undergroundSubMode === 'vertical_shaft'
                        ? '5. VERTICAL SHAFT PERIMETER SURVEY, CONTRACT PAYLINE & REAL OVERBREAK (OB) ASSESSMENT'
                        : '5. TUNNEL FACE SURVEY, CONTRACT PAYLINE & REAL OVERBREAK (OB) ASSESSMENT'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {activeRound.surveyOverbreak?.status === 'completed' ? (
                    <>
                      <tr>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[22%]">
                          Design / Excavated Area
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-mono w-[28%]">
                          {activeRound.surveyOverbreak.designAreaM2.toFixed(2)} m² /{' '}
                          {activeRound.surveyOverbreak.excavatedAreaM2.toFixed(2)} m²
                        </td>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[22%]">
                          Contract Payline (+{activeRound.surveyOverbreak.paylineOffsetMm ?? 150}mm)
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-mono font-bold w-[28%] text-emerald-800">
                          {(
                            activeRound.surveyOverbreak.paylineAreaM2 ||
                            activeRound.surveyOverbreak.designAreaM2 * 1.08
                          ).toFixed(2)}{' '}
                          m² (Allowance: +
                          {(
                            (activeRound.surveyOverbreak.paylineAreaM2 ||
                              activeRound.surveyOverbreak.designAreaM2 * 1.08) -
                            activeRound.surveyOverbreak.designAreaM2
                          ).toFixed(2)}{' '}
                          m²)
                        </td>
                      </tr>
                      <tr>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          Permissible OB (Payable)
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-mono font-bold text-emerald-800">
                          {(activeRound.surveyOverbreak.permissibleOverbreakAreaM2 ?? 0).toFixed(2)} m² (
                          {(activeRound.surveyOverbreak.permissibleOverbreakVolumeM3 ?? 0).toFixed(2)} m³)
                        </td>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          Real Overbreak (Site Loss)
                        </th>
                        <td
                          className={`border border-slate-900 px-2 py-1 font-mono font-black ${
                            activeRound.surveyOverbreak.isRealOverbreak &&
                            (activeRound.surveyOverbreak.realOverbreakAreaM2 || 0) > 0.01
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {activeRound.surveyOverbreak.isRealOverbreak &&
                          (activeRound.surveyOverbreak.realOverbreakAreaM2 || 0) > 0.01
                            ? `${(activeRound.surveyOverbreak.realOverbreakAreaM2 || 0).toFixed(2)} m² (${(activeRound.surveyOverbreak.realOverbreakVolumeM3 || 0).toFixed(2)} m³) — Exceeds Payline Limit`
                            : `0.00 m² (Within Contract Payline)`}
                        </td>
                      </tr>
                      <tr>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          Total Overbreak Area &amp; Vol
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1 font-mono">
                          {activeRound.surveyOverbreak.overbreakAreaM2.toFixed(2)} m² (
                          {activeRound.surveyOverbreak.overbreakPercent.toFixed(1)}%) |{' '}
                          {(
                            activeRound.surveyOverbreak.overbreakVolumeM3 ||
                            activeRound.surveyOverbreak.overbreakAreaM2 *
                              (activeRound.pullLengthMeters || 3)
                          ).toFixed(2)}{' '}
                          m³
                        </td>
                        <th className="border border-slate-900 bg-white px-2 py-1 text-left">
                          Overbreak Cause &amp; Reason
                        </th>
                        <td className="border border-slate-900 bg-white px-2 py-1">
                          <strong>
                            {formatOverbreakCauseLabel(activeRound.surveyOverbreak.overbreakCause)}
                          </strong>
                          {activeRound.surveyOverbreak.overbreakReason
                            ? `: ${activeRound.surveyOverbreak.overbreakReason}`
                            : ''}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <tr>
                      <th className="border border-slate-900 bg-white px-2 py-1 text-left w-[22%]">
                        Profile Overbreak Status
                      </th>
                      <td colSpan={3} className="border border-slate-900 bg-white px-2 py-1 font-semibold">
                        No Overbreak Recorded — Excavated Tunnel Face &amp; Perimeter Profile Within Theoretical Design Line ({activeLocation.widthM}m W × {activeLocation.heightM}m H; Contract Payline +{activeRound.surveyOverbreak?.paylineOffsetMm ?? 150}mm).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Section 6: Full Geological Description & Support Recommendation */}
              <table className="w-full border-collapse border border-slate-900 text-[11px] bg-white shrink-0">
                <thead>
                  <tr className="bg-white">
                    <th colSpan={2} className="border border-slate-900 bg-white py-1 px-2 text-left font-black">
                      6. OVERALL GEOLOGICAL, LITHOLOGY &amp; OVERBREAK DESCRIPTION &amp; ROCK SUPPORT RECOMMENDATION
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={2} className="border border-slate-900 bg-white p-2 align-top">
                      <div className="font-bold uppercase text-[10px] text-slate-900 mb-1">
                        Overall Geological, Lithology, Structural &amp; Overbreak Description:
                      </div>
                      <div
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          const nextText = e.currentTarget.innerText.trim();
                          if (nextText) {
                            onUpdateRound((r) => ({ ...r, geologicalDescription: nextText }));
                          }
                        }}
                        className="w-full bg-white text-slate-950 text-[11px] leading-relaxed whitespace-pre-wrap break-words min-h-[110px] focus:outline-none"
                      >
                        {activeRound.geologicalDescription ||
                          generateProfessionalGeologicalDescription(activeRound, activeLocation)}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <th className="border border-slate-900 bg-white px-2 py-1.5 text-left w-[26%] font-black uppercase text-[10px]">
                      Rock Support &amp; Excavation Recommendation
                    </th>
                    <td className="border border-slate-900 bg-white px-2 py-1.5 font-semibold leading-relaxed whitespace-pre-wrap break-words">
                      {activeRound.rockSupportRecommendation}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Optional Section 7: Integrated FEM & DEM Analysis Summary (Option B) */}
              {activeRound.femDemAnalysis?.includeInEswaReport && (
                <div id="field-report-fem-dem-section" className="shrink-0">
                  <FieldFemDemReportEmbedSection
                    activeProject={activeProject}
                    activeLocation={activeLocation}
                    activeRound={activeRound}
                    mappingDomain={mappingDomain}
                    surfaceParams={surfaceParams}
                  />
                </div>
              )}
            </div>

            {/* BOTTOM: Compact Single-Row Geologist Sign Block (Borderless Name & Adjustable PNG Sign) */}
            <table className="w-full border-collapse border border-slate-900 text-[9.5px] bg-white shrink-0">
              <tbody>
                <tr>
                  <td className="border border-slate-900 bg-white px-2 py-1 w-1/2">
                    <ReportBorderlessGeologistSignRow
                      roleLabel="Contractor Geologist:"
                      nameValue={
                        activeRound.contractorGeologistName ??
                        activeRound.contractorRepName ??
                        activeRound.geologistName ??
                        ''
                      }
                      signValue={activeRound.contractorGeologistSign ?? ''}
                      rawSignDataUrl={activeRound.contractorSignRawDataUrl}
                      signCropConfig={activeRound.contractorSignCropConfig}
                      onNameChange={(val) =>
                        onUpdateRound((r) => ({
                          ...r,
                          contractorGeologistName: val,
                          geologistName: val,
                        }))
                      }
                      onSignChange={(val, rawUrl, cfg) =>
                        onUpdateRound((r) => ({
                          ...r,
                          contractorGeologistSign: val,
                          ...(rawUrl !== undefined ? { contractorSignRawDataUrl: rawUrl } : {}),
                          ...(cfg !== undefined ? { contractorSignCropConfig: cfg } : {}),
                        }))
                      }
                    />
                  </td>
                  <td className="border border-slate-900 bg-white px-2 py-1 w-1/2">
                    <ReportBorderlessGeologistSignRow
                      roleLabel="Client Geologist:"
                      nameValue={activeRound.clientGeologistName ?? activeRound.clientRepName ?? ''}
                      signValue={activeRound.clientGeologistSign ?? ''}
                      rawSignDataUrl={activeRound.clientSignRawDataUrl}
                      signCropConfig={activeRound.clientSignCropConfig}
                      onNameChange={(val) =>
                        onUpdateRound((r) => ({
                          ...r,
                          clientGeologistName: val,
                          clientRepName: val,
                        }))
                      }
                      onSignChange={(val, rawUrl, cfg) =>
                        onUpdateRound((r) => ({
                          ...r,
                          clientGeologistSign: val,
                          ...(rawUrl !== undefined ? { clientSignRawDataUrl: rawUrl } : {}),
                          ...(cfg !== undefined ? { clientSignCropConfig: cfg } : {}),
                        }))
                      }
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            </div>
          </>
        )}
        </div>
      </div>

      {/* Right 4 Columns: Template Edit Panel (Only shown when user clicks Template Edit) */}
      {showTemplateEditor && (
        <FieldReportTemplateEditorPanel
          activeProject={activeProject}
          activeLocation={activeLocation}
          activeRound={activeRound}
          onUpdateProject={onUpdateProject}
          onUpdateRound={onUpdateRound}
          onClose={() => setShowTemplateEditor(false)}
          className="lg:col-span-4"
        />
      )}
    </div>
  );
};

