import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Columns,
  Cpu,
  Download,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  exportCanvasesAsPdfDocument,
  FieldExcavationRound,
  FieldProjectItem,
  FieldTunnelLocationItem,
  MappingDomainType,
} from '../engine/fieldMappingEngine';
import { SurfaceGeometryParameters } from '../engine/surfaceMappingEngine';
import {
  CompleteFemDemAnalysisResult,
  createDefaultFemDemConfig,
  exportStandaloneFemDemWordReport,
  FemDemAnalysisMode,
  FemDemParameterKey,
  ParameterProvenanceType,
  ResolvedGeotechParameter,
  runCompleteFemDemAnalysis,
} from '../engine/femDemAnalysisEngine';
import { buildMarchingTriangleIsoBands } from '../engine/femDemSolver2D';
import {
  isVerticalShaftLocation,
  normalizeVerticalShaftCenterMedianStatus,
  normalizeVerticalShaftHalfSide,
} from '../engine/verticalShaftEngine';
import { FieldTunnelBenchHatchAndLineSvg } from './FieldMappingCompassAndPatterns';

export interface FieldFemDemAnalysisStageProps {
  activeProject: FieldProjectItem;
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  mappingDomain?: MappingDomainType;
  surfaceParams?: SurfaceGeometryParameters;
  onUpdateRound: (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => void;
  onBackToSupport?: () => void;
  backStageLabel?: string;
  onContinueToNextStage?: () => void;
  nextStageLabel?: string;
}

type FemFieldContourMode = 'displacement' | 'sigma_theta' | 'strain' | 'fos' | 'lithology';
type CanvasViewportLayout = 'split' | 'before_only' | 'after_only';

// High-Contrast LIGHT Theme Provenance Styles for Crystal-Clear Parameter Visibility
const LIGHT_PROVENANCE_STYLE_MAP: Record<
  ParameterProvenanceType,
  {
    cardBg: string;
    cardBorder: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
  }
> = {
  SITE_TEST: {
    cardBg: 'bg-white',
    cardBorder: 'border-emerald-300',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-400',
  },
  ESWA_RECORDED: {
    cardBg: 'bg-white',
    cardBorder: 'border-sky-300',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-900',
    badgeBorder: 'border-sky-400',
  },
  REFERENCE_ESTIMATED: {
    cardBg: 'bg-amber-50/70',
    cardBorder: 'border-amber-300',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    badgeBorder: 'border-amber-400',
  },
  ENGINEER_OVERRIDE: {
    cardBg: 'bg-violet-50/80',
    cardBorder: 'border-violet-400',
    badgeBg: 'bg-violet-100',
    badgeText: 'text-violet-950',
    badgeBorder: 'border-violet-400',
  },
  MISSING_INPUT: {
    cardBg: 'bg-rose-50/80',
    cardBorder: 'border-rose-300',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-950',
    badgeBorder: 'border-rose-400',
  },
};

// High-contrast 11-stop Plaxis / RS2 Geotechnical Iso-Contour Scale (matching reference mesh & contour plot)
const CONTOUR_RAMP_COLORS = [
  '#00008b', // Band 1 - Deep Navy Blue (Invert Rebound Core)
  '#000f9e', // Band 2 - Royal Blue (Sub-Invert Floor Zone)
  '#0b3b3c', // Band 3 - Dark Slate Teal (Far-Field Rock Mass)
  '#006d0a', // Band 4 - Deep Forest Green (Outer Influence Envelope)
  '#009e0f', // Band 5 - Medium Green (Outer Flaring Plume)
  '#4ea800', // Band 6 - Bright Lime Green (Mid Flaring Plume)
  '#9ca300', // Band 7 - Olive / Chartreuse Yellow-Green (Upper Arch Plume)
  '#a84b00', // Band 8 - Warm Golden Ochre / Brown-Orange (High Displacement Plume)
  '#a82400', // Band 9 - Rust Orange-Red (Intensive Crown Dome)
  '#990000', // Band 10 - Crimson Red (Near-Crown Plastic Arch)
  '#780000', // Band 11 - Dark Maroon Red (Peak Crown Apex Concentration)
];

const FOS_RAMP_COLORS = [
  '#780000', // < 1.00 Unstable (Maroon Red)
  '#990000', // 1.00 - 1.15 Critical
  '#a82400', // 1.15 - 1.30 Marginal
  '#a84b00', // 1.30 - 1.45 Moderate
  '#9ca300', // 1.45 - 1.65 Adequate
  '#4ea800', // 1.65 - 1.90 Good
  '#009e0f', // 1.90 - 2.20 Stable
  '#006d0a', // 2.20 - 2.60 Very Stable
  '#0b3b3c', // > 2.60 Far-Field Elastic
];

export const FieldFemDemAnalysisStage: React.FC<FieldFemDemAnalysisStageProps> = ({
  activeProject,
  activeLocation,
  activeRound,
  mappingDomain = 'TUNNEL',
  surfaceParams,
  onUpdateRound,
  onBackToSupport,
  backStageLabel,
  onContinueToNextStage,
  nextStageLabel = 'Next: Survey Overbreak',
}) => {
  const femDemCfg = activeRound.femDemAnalysis || createDefaultFemDemConfig();
  const activeMode: FemDemAnalysisMode = femDemCfg.mode || 'combined';

  const [contourMode, setContourMode] = useState<FemFieldContourMode>('displacement');
  const [viewportLayout, setViewportLayout] = useState<CanvasViewportLayout>('split');
  const [showMeshWireframe, setShowMeshWireframe] = useState<boolean>(false);
  const [showMeshNodes, setShowMeshNodes] = useState<boolean>(false);
  const [showPlasticBoundary, setShowPlasticBoundary] = useState<boolean>(true);
  const [showDeformedBoundary, setShowDeformedBoundary] = useState<boolean>(true);
  const [showJointNetwork, setShowJointNetwork] = useState<boolean>(true);
  const [showKeyBlocks, setShowKeyBlocks] = useState<boolean>(true);
  const [showDeformationVectors, setShowDeformationVectors] = useState<boolean>(true);

  const isVertShaft =
    mappingDomain === 'TUNNEL' &&
    (isVerticalShaftLocation(activeLocation) ||
      activeRound.undergroundSubMode === 'vertical_shaft');
  const isShaftHalfFace =
    isVertShaft &&
    (activeRound.excavationApproach === 'Half Face' ||
      (activeRound.excavationApproach || '').startsWith('Half Face'));
  const shaftHalfSide =
    activeRound.excavationApproach === 'Half Face — 3rd & 4th Quad (SW–WN)'
      ? 'left_half'
      : activeRound.excavationApproach === 'Half Face — 1st & 2nd Quad (NE–ES)'
      ? 'right_half'
      : normalizeVerticalShaftHalfSide(activeRound.shaftHalfSide);
  const shaftMedianStatus = normalizeVerticalShaftCenterMedianStatus(
    activeRound.shaftCenterMedianStatus ||
      (activeRound as { shaftMedianDivisionCondition?: string }).shaftMedianDivisionCondition
  );

  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    isVertShaft ? 'KB-NE' : 'KB-CROWN'
  );
  const [isParametersSectionExpanded, setIsParametersSectionExpanded] = useState<boolean>(true);
  const [isParametersModalOpen, setIsParametersModalOpen] = useState<boolean>(false);
  const [selectedParamCategory, setSelectedParamCategory] = useState<
    'ALL' | ResolvedGeotechParameter['category']
  >('ALL');
  const [isStandaloneReportOpen, setIsStandaloneReportOpen] = useState<boolean>(false);
  const [diagReportTab, setDiagReportTab] = useState<
    'all' | 'input' | 'modeling' | 'support' | 'verify'
  >('all');
  const [isDetailedReportExpanded, setIsDetailedReportExpanded] = useState<boolean>(true);

  const [analysisResult, setAnalysisResult] = useState<CompleteFemDemAnalysisResult | null>(null);
  const [isComputingAnalysis, setIsComputingAnalysis] = useState<boolean>(true);
  const activeKeyRef = useRef<string>(`${activeLocation.id}::${activeRound.id}::${mappingDomain}`);

  useEffect(() => {
    const nextKey = `${activeLocation.id}::${activeRound.id}::${mappingDomain}`;
    const isRoundSwitch = activeKeyRef.current !== nextKey || analysisResult === null;
    if (activeKeyRef.current !== nextKey) {
      activeKeyRef.current = nextKey;
      setAnalysisResult(null);
    }

    let cancelled = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    setIsComputingAnalysis(true);

    // Yield one animation frame so the simple loading state paints immediately without UI freeze
    const delayMs = isRoundSwitch ? 16 : 120;
    rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        if (cancelled) return;
        const nextResult = runCompleteFemDemAnalysis(
          activeProject,
          activeLocation,
          activeRound,
          mappingDomain,
          surfaceParams
        );
        if (cancelled) return;
        setAnalysisResult(nextResult);
        setIsComputingAnalysis(false);
      }, delayMs);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [activeProject, activeLocation, activeRound, mappingDomain, surfaceParams]);

  const handleSetMode = (mode: FemDemAnalysisMode) => {
    onUpdateRound((r) => ({
      ...r,
      femDemAnalysis: {
        ...(r.femDemAnalysis || createDefaultFemDemConfig()),
        mode,
        lastUpdatedIso: new Date().toISOString(),
      },
    }));
  };

  const handleOverrideParameter = (key: FemDemParameterKey, rawVal: string) => {
    const num = parseFloat(rawVal);
    onUpdateRound((r) => {
      const prevCfg = r.femDemAnalysis || createDefaultFemDemConfig();
      const nextOverrides = { ...(prevCfg.parameterOverrides || {}) };
      if (rawVal.trim() === '' || isNaN(num)) {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = num;
      }
      return {
        ...r,
        femDemAnalysis: {
          ...prevCfg,
          overburdenDepthM:
            key === 'overburdenDepthM' && !isNaN(num) ? num : prevCfg.overburdenDepthM,
          horizontalStressRatioK0:
            key === 'horizontalStressRatioK0' && !isNaN(num)
              ? num
              : prevCfg.horizontalStressRatioK0,
          blastDamageFactorD:
            key === 'blastDamageFactorD' && !isNaN(num) ? num : prevCfg.blastDamageFactorD,
          parameterOverrides: nextOverrides,
          lastUpdatedIso: new Date().toISOString(),
        },
      };
    });
  };

  const handleChangeLambda = (rawVal: string) => {
    const num = parseFloat(rawVal);
    onUpdateRound((r) => {
      const prevCfg = r.femDemAnalysis || createDefaultFemDemConfig();
      const clamped = isNaN(num) ? 0.4 : Math.max(0, Math.min(1, Number(num.toFixed(2))));
      return {
        ...r,
        femDemAnalysis: {
          ...prevCfg,
          stressReleaseLambda: clamped,
          lastUpdatedIso: new Date().toISOString(),
        },
      };
    });
  };

  const handleResetAllOverrides = () => {
    onUpdateRound((r) => ({
      ...r,
      femDemAnalysis: {
        ...(r.femDemAnalysis || createDefaultFemDemConfig()),
        overburdenDepthM: undefined,
        horizontalStressRatioK0: undefined,
        blastDamageFactorD: undefined,
        parameterOverrides: {},
        lastUpdatedIso: new Date().toISOString(),
      },
    }));
  };

  const handleApplyAllLoggedReferenceValues = () => {
    if (!analysisResult) return;
    const refOverburden =
      (analysisResult.parameters || []).find((p) => p.key === 'overburdenDepthM')
        ?.defaultReferenceValue ?? 95;
    const refUcs =
      (analysisResult.parameters || []).find((p) => p.key === 'intactUcsMpa')
        ?.defaultReferenceValue ?? 75;
    setOverburdenDraft(String(refOverburden));
    setUcsDraft(String(refUcs));
    onUpdateRound((r) => {
      const prevCfg = r.femDemAnalysis || createDefaultFemDemConfig();
      return {
        ...r,
        gsiValue:
          r.gsiValue && Number(r.gsiValue) > 0
            ? r.gsiValue
            : analysisResult.loggedReferenceBasis.synthesizedGsi,
        femDemAnalysis: {
          ...prevCfg,
          overburdenDepthM: refOverburden,
          horizontalStressRatioK0: undefined,
          blastDamageFactorD: undefined,
          parameterOverrides: {
            overburdenDepthM: refOverburden,
          },
          lastUpdatedIso: new Date().toISOString(),
        },
      };
    });
  };

  const handleUseLoggedReferenceForParam = (key: FemDemParameterKey) => {
    onUpdateRound((r) => {
      const prevCfg = r.femDemAnalysis || createDefaultFemDemConfig();
      const nextOverrides = { ...(prevCfg.parameterOverrides || {}) };
      delete nextOverrides[key];
      return {
        ...r,
        femDemAnalysis: {
          ...prevCfg,
          overburdenDepthM:
            key === 'overburdenDepthM' ? undefined : prevCfg.overburdenDepthM,
          horizontalStressRatioK0:
            key === 'horizontalStressRatioK0'
              ? undefined
              : prevCfg.horizontalStressRatioK0,
          blastDamageFactorD:
            key === 'blastDamageFactorD' ? undefined : prevCfg.blastDamageFactorD,
          parameterOverrides: nextOverrides,
          lastUpdatedIso: new Date().toISOString(),
        },
      };
    });
  };

  const handleToggleIncludeInEswaReport = (checked: boolean) => {
    onUpdateRound((r) => ({
      ...r,
      femDemAnalysis: {
        ...(r.femDemAnalysis || createDefaultFemDemConfig()),
        includeInEswaReport: checked,
        lastUpdatedIso: new Date().toISOString(),
      },
    }));
  };

  const handleApplyRecommendedSupport = () => {
    const rec = analysisResult?.detailedEngineeringReport?.recommendedSupport;
    if (!rec) return;
    onUpdateRound((r) => ({
      ...r,
      supportSystem: {
        ...(r.supportSystem || {}),
        ...rec.recommendedConfig,
      },
    }));
  };

  const selectedElement = useMemo(
    () => (analysisResult?.meshElements || []).find((e) => e.id === selectedElementId) || null,
    [analysisResult?.meshElements, selectedElementId]
  );

  const selectedBlock = useMemo(
    () =>
      (analysisResult?.demKeyBlocks || []).find((b) => b.id === selectedBlockId) ||
      analysisResult?.criticalBlockBefore ||
      null,
    [analysisResult?.demKeyBlocks, analysisResult?.criticalBlockBefore, selectedBlockId]
  );

  const filteredParameters = useMemo(() => {
    const allParams = analysisResult?.parameters || [];
    if (selectedParamCategory === 'ALL') return allParams;
    return allParams.filter((p) => p.category === selectedParamCategory);
  }, [analysisResult?.parameters, selectedParamCategory]);

  const overburdenParam = (analysisResult?.parameters || []).find(
    (p) => p.key === 'overburdenDepthM'
  );
  const k0Param = (analysisResult?.parameters || []).find(
    (p) => p.key === 'horizontalStressRatioK0'
  );
  const ermParam = (analysisResult?.parameters || []).find(
    (p) => p.key === 'rockMassModulusErmGpa'
  );
  const ucsParam = (analysisResult?.parameters || []).find(
    (p) => p.key === 'intactUcsMpa'
  );

  const [overburdenDraft, setOverburdenDraft] = useState<string>(() => {
    const initVal =
      femDemCfg.overburdenDepthM ??
      femDemCfg.parameterOverrides?.overburdenDepthM ??
      '';
    return initVal !== undefined && initVal !== '' ? String(initVal) : '';
  });
  const [ucsDraft, setUcsDraft] = useState<string>(() => {
    const initUcs = femDemCfg.parameterOverrides?.intactUcsMpa ?? '';
    return initUcs !== undefined && initUcs !== '' ? String(initUcs) : '';
  });

  React.useEffect(() => {
    const committedH =
      femDemCfg.overburdenDepthM ??
      femDemCfg.parameterOverrides?.overburdenDepthM ??
      (analysisResult?.prerequisites.hasOverburden ? overburdenParam?.value : undefined);
    setOverburdenDraft(committedH !== undefined ? String(committedH) : '');
  }, [
    activeRound.id,
    femDemCfg.overburdenDepthM,
    femDemCfg.parameterOverrides?.overburdenDepthM,
    analysisResult?.prerequisites.hasOverburden,
    overburdenParam?.value,
  ]);

  React.useEffect(() => {
    const committedUcs =
      femDemCfg.parameterOverrides?.intactUcsMpa ??
      (analysisResult?.prerequisites.hasRockStrengthOrLithology ? ucsParam?.value : undefined);
    setUcsDraft(committedUcs !== undefined ? String(committedUcs) : '');
  }, [
    activeRound.id,
    femDemCfg.parameterOverrides?.intactUcsMpa,
    analysisResult?.prerequisites.hasRockStrengthOrLithology,
    ucsParam?.value,
  ]);

  const handleCommitOverburden = () => {
    const trimmed = overburdenDraft.trim();
    if (!trimmed) return;
    handleOverrideParameter('overburdenDepthM', trimmed);
  };

  const handleCommitUcs = () => {
    const trimmed = ucsDraft.trim();
    if (!trimmed) return;
    handleOverrideParameter('intactUcsMpa', trimmed);
  };

  // Shared Before/After FEA Scalar Field Range & Exact Marching-Triangles Iso-Contour Extraction
  const contourData = useMemo(() => {
    const nodes = analysisResult?.meshNodes || [];
    const elems = analysisResult?.meshElements || [];

    if (contourMode === 'lithology' || nodes.length === 0 || elems.length === 0) {
      return {
        rangeMin: 0,
        rangeMax: 1,
        unit: '',
        palette: CONTOUR_RAMP_COLORS,
        bandsBefore: [] as { color: string; pathD: string }[],
        bandsAfter: [] as { color: string; pathD: string }[],
      };
    }

    const palette = contourMode === 'fos' ? FOS_RAMP_COLORS : CONTOUR_RAMP_COLORS;
    const getNodeVal = (nd: (typeof nodes)[number], isAfter: boolean): number => {
      if (contourMode === 'displacement') return isAfter ? nd.dispAfterMm : nd.dispBeforeMm;
      if (contourMode === 'sigma_theta') return isAfter ? nd.sigmaThetaAfterMpa : nd.sigmaThetaBeforeMpa;
      if (contourMode === 'strain') return isAfter ? nd.strainAfterPct : nd.strainBeforePct;
      return isAfter ? nd.fosAfter : nd.fosBefore;
    };

    let minV = Infinity;
    let maxV = -Infinity;
    for (const nd of nodes) {
      const vb = getNodeVal(nd, false);
      const va = getNodeVal(nd, true);
      if (vb < minV) minV = vb;
      if (va < minV) minV = va;
      if (vb > maxV) maxV = vb;
      if (va > maxV) maxV = va;
    }

    let rangeMin = contourMode === 'fos' ? Math.max(0.4, Math.floor(minV * 10) / 10) : Math.max(0, minV);
    let rangeMax = contourMode === 'fos' ? Math.min(3.5, Math.max(2.2, maxV)) : maxV;
    if (contourMode === 'displacement' || contourMode === 'strain') rangeMin = 0;
    if (rangeMax - rangeMin < 1e-3) rangeMax = rangeMin + 1;

    const unit =
      contourMode === 'displacement'
        ? 'mm'
        : contourMode === 'sigma_theta'
        ? 'MPa'
        : contourMode === 'strain'
        ? '%'
        : 'FoS';

    const buildTris = (isAfter: boolean) =>
      elems.map((el) => {
        const [i0, i1, i2] = el.nodeIndices || [0, 0, 0];
        const n0 = nodes[i0];
        const n1 = nodes[i1];
        const n2 = nodes[i2];
        return [
          { x: n0.xSvg, y: n0.ySvg, v: getNodeVal(n0, isAfter) },
          { x: n1.xSvg, y: n1.ySvg, v: getNodeVal(n1, isAfter) },
          { x: n2.xSvg, y: n2.ySvg, v: getNodeVal(n2, isAfter) },
        ] as [
          { x: number; y: number; v: number },
          { x: number; y: number; v: number },
          { x: number; y: number; v: number },
        ];
      });

    return {
      rangeMin,
      rangeMax,
      unit,
      palette,
      bandsBefore: buildMarchingTriangleIsoBands(buildTris(false), rangeMin, rangeMax, palette),
      bandsAfter: buildMarchingTriangleIsoBands(buildTris(true), rangeMin, rangeMax, palette),
    };
  }, [analysisResult?.meshNodes, analysisResult?.meshElements, contourMode]);

  if (!analysisResult) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6 bg-[#0B0F19] text-slate-100">
        <div className="bg-slate-900 border border-slate-700/80 rounded-2xl px-7 py-6 max-w-sm w-full flex flex-col items-center text-center gap-3 shadow-xl">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          <div className="space-y-1">
            <div className="text-sm font-black tracking-wide text-white">
              Loading FEM &amp; DEM Analysis...
            </div>
            <p className="text-xs text-slate-400">
              Generating mesh and solving staged rock-support stability.
            </p>
          </div>
          {backStageLabel && onBackToSupport && (
            <button
              type="button"
              onClick={onBackToSupport}
              className="mt-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backStageLabel}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Render Genuine 1:1 True-Scale 2D Conformal CST Finite Element + DEM Cross-Section Viewport
  const renderCrossSectionSvg = (stageType: 'before' | 'after') => {
    const isAfter = stageType === 'after';
    const femState = isAfter ? analysisResult.femAfter : analysisResult.femBefore;
    const isSupportInstalled = analysisResult.supportBreakdown.isSupportConfirmedInstalled;

    const dMeta = analysisResult.domainMeta;
    const plotW = dMeta?.plotW ?? 492;
    const svgH = dMeta?.svgH ?? 440;
    const sidebarW = 86;
    const svgW = plotW + sidebarW; // 578

    const cx = dMeta?.cxSvg ?? 246;
    const cy = dMeta?.cySvg ?? svgH * 0.5;
    const pxPerM = dMeta?.pxPerMeter ?? 14;
    const domHalfW = dMeta?.domHalfW ?? 14;
    const domTopY = dMeta?.domTopY ?? 12;
    const domBotY = dMeta?.domBotY ?? 10;

    const domLeftSvg = cx - domHalfW * pxPerM;
    const domRightSvg = cx + domHalfW * pxPerM;
    const domTopSvg = cy - domTopY * pxPerM;
    const domBotSvg = cy + domBotY * pxPerM;
    const domRectW = domRightSvg - domLeftSvg;
    const domRectH = domBotSvg - domTopSvg;

    const tBox = analysisResult.tunnelSvgBox || {
      x: cx - (analysisResult.spanWidthM * pxPerM) / 2,
      y: cy - (analysisResult.totalHeightM * pxPerM) / 2,
      w: analysisResult.spanWidthM * pxPerM,
      h: analysisResult.totalHeightM * pxPerM,
    };

    const showFemLayers = activeMode === 'fem' || activeMode === 'combined';
    const showDemLayers = activeMode === 'dem' || activeMode === 'combined';

    const isoBands = isAfter ? contourData.bandsAfter : contourData.bandsBefore;
    const activePalette = contourData.palette;

    // Exact Solved Deformed Boundary Profile from Ring 0 FEA nodal displacements (ux, uy)
    const maxDispRef = Math.max(0.25, analysisResult.femBefore.maxDisplacementMm);
    const exagFactorPxPerMm = Math.min(18, Math.max(4, tBox.w * 0.14)) / maxDispRef;

    const ring0Nodes = (analysisResult.meshNodes || []).filter((nd) => nd.ringIndex === 0);
    const deformedBoundaryPoints = ring0Nodes
      .map((nd) => {
        const uxMm = isAfter ? nd.uxAfterMm : nd.uxBeforeMm;
        const uyMm = isAfter ? nd.uyAfterMm : nd.uyBeforeMm;
        const dxSvg = uxMm * exagFactorPxPerMm;
        const dySvg = -uyMm * exagFactorPxPerMm; // SVG Y points down
        return `${(nd.xSvg + dxSvg).toFixed(1)},${(nd.ySvg + dySvg).toFixed(1)}`;
      })
      .join(' ');

    // Sampled Displacement Vectors on Ring 0 perimeter directly from solved nodal (ux, uy)
    const vectorNodes = (analysisResult.meshNodes || []).filter(
      (nd) => nd.ringIndex === 0 && nd.sectorIndex % 4 === 0
    );

    const plasticPolyPts = (
      isAfter
        ? analysisResult.plasticZonePolygonAfterSvg
        : analysisResult.plasticZonePolygonBeforeSvg
    )
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const clipDomainId = `fea-domain-clip-${stageType}-${activeRound.id}`;
    const formatScalar = (v: number) =>
      contourMode === 'strain' || contourMode === 'fos'
        ? v.toFixed(2)
        : Math.abs(v) >= 100
        ? v.toFixed(0)
        : v.toFixed(1);

    const nBands = activePalette.length;
    const cbRowH = Math.min(18, Math.floor((svgH - 96) / nBands));

    return (
      <div className="relative w-full aspect-[578/440] max-h-[540px] mx-auto shrink-0 bg-[#0b1322] rounded-xl border border-slate-600 overflow-hidden shadow-md">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block select-none bg-[#0b1322]"
        >
          <defs>
            <clipPath id={clipDomainId}>
              <rect
                x={domLeftSvg}
                y={domTopSvg}
                width={domRectW}
                height={domRectH}
              />
            </clipPath>

            <marker
              id={`vec-arrow-${stageType}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.8"
              markerHeight="4.8"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 1 L 10 5 L 0 9 z"
                fill={isAfter ? '#34d399' : '#fde047'}
              />
            </marker>
          </defs>

          {/* Outer Domain Canvas Background */}
          <rect x="0" y="0" width={plotW} height={svgH} fill="#0b1322" />

          {/* =====================================================================
              1. REAL 2D CST FEA DOMAIN: MARCHING-TRIANGLES ISO-CONTOURS OR LITHOLOGY
              ===================================================================== */}
          <g clipPath={`url(#${clipDomainId})`}>
            {/* Domain Rock Base Backing */}
            <rect
              x={domLeftSvg}
              y={domTopSvg}
              width={domRectW}
              height={domRectH}
              fill={contourMode === 'lithology' ? '#1e293b' : activePalette[0]}
            />

            {/* True Solved Marching-Triangles Discrete Iso-Contour Bands */}
            {showFemLayers &&
              contourMode !== 'lithology' &&
              isoBands.map((band, bIdx) => (
                <path
                  key={`band-${bIdx}`}
                  d={band.pathD}
                  fill={band.color}
                  stroke={band.color}
                  strokeWidth="0.35"
                  shapeRendering="crispEdges"
                />
              ))}

            {/* Real Conformal 3-Node Triangular FEA Mesh Overlay (Interactive Click Selection) */}
            {showFemLayers &&
              (analysisResult.meshElements || []).map((el) => {
                const isSelected = selectedElementId === el.id;
                const fillLitho = contourMode === 'lithology';
                return (
                  <g
                    key={el.id}
                    onClick={() => setSelectedElementId(el.id)}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={(el.pointsSvg || []).map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={fillLitho ? el.lithologyColor : 'transparent'}
                      fillOpacity={fillLitho ? 0.94 : isSelected ? 0.35 : 0}
                      stroke={
                        isSelected
                          ? '#ffffff'
                          : showMeshWireframe
                          ? 'rgba(15, 23, 42, 0.38)'
                          : fillLitho
                          ? el.lithologyColor
                          : 'none'
                      }
                      strokeWidth={
                        isSelected ? '1.8' : showMeshWireframe ? '0.45' : fillLitho ? '0.4' : '0'
                      }
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

            {/* Solved Plastic Zone Envelope Polygon (Rp) */}
            {showFemLayers && showPlasticBoundary && plasticPolyPts && (
              <polygon
                points={plasticPolyPts}
                fill="none"
                stroke="#fde047"
                strokeWidth="1.4"
                strokeDasharray="4 2.5"
                strokeOpacity="0.92"
                pointerEvents="none"
              />
            )}

            {/* Triangular Mesh Nodes */}
            {showFemLayers &&
              showMeshNodes &&
              (analysisResult.meshNodes || []).map((nd) => (
                <circle
                  key={nd.id}
                  cx={nd.xSvg}
                  cy={nd.ySvg}
                  r="1.15"
                  fill="#0f172a"
                  stroke="#ffffff"
                  strokeWidth="0.35"
                  opacity="0.82"
                  pointerEvents="none"
                />
              ))}

            {/* Solved Nodal Displacement Vectors (ux, uy) */}
            {showFemLayers &&
              showDeformationVectors &&
              vectorNodes.map((nd) => {
                const uxMm = isAfter ? nd.uxAfterMm : nd.uxBeforeMm;
                const uyMm = isAfter ? nd.uyAfterMm : nd.uyBeforeMm;
                const magMm = Math.hypot(uxMm, uyMm);
                if (magMm < 0.05) return null;
                const vLen = Math.min(24, Math.max(3, magMm * exagFactorPxPerMm));
                const dirX = uxMm / magMm;
                const dirY = -uyMm / magMm;
                return (
                  <line
                    key={`vec-${nd.id}`}
                    x1={nd.xSvg}
                    y1={nd.ySvg}
                    x2={nd.xSvg + dirX * vLen}
                    y2={nd.ySvg + dirY * vLen}
                    stroke={isAfter ? '#34d399' : '#fde047'}
                    strokeWidth="1.05"
                    strokeOpacity="0.9"
                    markerEnd={`url(#vec-arrow-${stageType})`}
                    pointerEvents="none"
                  />
                );
              })}

            {/* =====================================================================
                2. INSTALLED RADIAL ROCKBOLTS (REAL SOLVED AXIAL UTILIZATION IN STAGE B)
                ===================================================================== */}
            <g pointerEvents="none">
              {(analysisResult.supportBoltVectorsSvg || []).map((bv, bIdx) => {
                const util = isAfter && isSupportInstalled ? bv.utilizationPct ?? 0 : 0;
                const boltStroke =
                  isAfter && isSupportInstalled
                    ? util > 85
                      ? '#ef4444'
                      : util > 55
                      ? '#f59e0b'
                      : '#1e293b'
                    : '#475569';
                return (
                  <line
                    key={`rb-mesh-${bIdx}`}
                    x1={bv.x1}
                    y1={bv.y1}
                    x2={bv.x2}
                    y2={bv.y2}
                    stroke={boltStroke}
                    strokeWidth={isAfter && isSupportInstalled ? '2.2' : '1.25'}
                    strokeDasharray={!isAfter ? '4 2.5' : undefined}
                    strokeOpacity={isAfter ? 0.96 : 0.65}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>

            {/* =====================================================================
                3. DEM DISCONTINUUM JOINT NETWORK & PERIMETER-SEATED KEY-BLOCK WEDGES
                ===================================================================== */}
            {showDemLayers &&
              showJointNetwork &&
              (analysisResult.demJointPlanes || []).map((jp) => {
                const isSliding = (isAfter ? jp.jointFosAfter : jp.jointFosBefore) < 1.15;
                return (
                  <line
                    key={jp.id}
                    x1={jp.x1Svg}
                    y1={jp.y1Svg}
                    x2={jp.x2Svg}
                    y2={jp.y2Svg}
                    stroke={jp.color}
                    strokeWidth={isSliding ? '1.7' : '1.25'}
                    strokeDasharray={isSliding ? '4.5 2.5' : undefined}
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                );
              })}

            {showDemLayers &&
              showKeyBlocks &&
              (analysisResult.demKeyBlocks || []).map((kb) => {
                const fos = isAfter ? kb.fosAfter : kb.fosBefore;
                const isSelected = selectedBlock?.id === kb.id;
                const blockColor =
                  fos < 1.05 ? '#dc2626' : fos < 1.45 ? '#d97706' : '#10b981';

                const shiftScale = !isAfter && fos < 1.15 ? 0.22 : 0.04;
                const tx = kb.moveVectorSvg.dx * shiftScale;
                const ty = kb.moveVectorSvg.dy * shiftScale;

                return (
                  <g
                    key={kb.id}
                    transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`}
                    onClick={() => setSelectedBlockId(kb.id)}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={(kb.polygonSvg || []).map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={blockColor}
                      fillOpacity={
                        activeMode === 'dem'
                          ? isSelected
                            ? 0.72
                            : 0.5
                          : isSelected
                          ? 0.48
                          : 0.28
                      }
                      stroke={isSelected ? '#ffffff' : '#0f172a'}
                      strokeWidth={isSelected ? '2.1' : '1.3'}
                      strokeDasharray={activeMode === 'combined' ? '4 2' : undefined}
                    />
                    {showDeformationVectors && activeMode === 'dem' && (
                      <line
                        x1={kb.centroidSvg.x}
                        y1={kb.centroidSvg.y}
                        x2={kb.centroidSvg.x + kb.moveVectorSvg.dx * (isAfter ? 0.55 : 1.05)}
                        y2={kb.centroidSvg.y + kb.moveVectorSvg.dy * (isAfter ? 0.55 : 1.05)}
                        stroke={isAfter ? '#10b981' : '#fde047'}
                        strokeWidth="1.8"
                        markerEnd={`url(#vec-arrow-${stageType})`}
                      />
                    )}
                    <rect
                      x={kb.centroidSvg.x - 31}
                      y={kb.centroidSvg.y - 7}
                      width="62"
                      height="13"
                      rx="3"
                      fill="#0f172a"
                      fillOpacity="0.88"
                      stroke={blockColor}
                      strokeWidth="1"
                    />
                    <text
                      x={kb.centroidSvg.x}
                      y={kb.centroidSvg.y + 2}
                      textAnchor="middle"
                      fontSize="7.2"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="bold"
                      fill="#ffffff"
                    >
                      {kb.id.replace('KB-', '')} FoS:{fos.toFixed(2)}
                    </text>
                  </g>
                );
              })}

            {/* =====================================================================
                4. EXACT 1:1 ORIGINAL EXCAVATED TUNNEL CAVITY & SOLVED DEFORMED PROFILE
                ===================================================================== */}
            <path
              d={analysisResult.tunnelClosedPathD}
              fill="#ffffff"
              stroke={
                isAfter && isSupportInstalled && analysisResult.supportBreakdown.shotcreteThicknessMm > 0
                  ? '#0f766e'
                  : '#1e293b'
              }
              strokeWidth={
                isAfter && isSupportInstalled && analysisResult.supportBreakdown.shotcreteThicknessMm > 0
                  ? '3.0'
                  : '1.6'
              }
              strokeLinejoin="round"
            />

            {/* Dotted Bench Line & Hatched Bench / Top Heading Portion inside True-Scale Tunnel Cavity */}
            {mappingDomain === 'TUNNEL' && !isVertShaft && (
              <FieldTunnelBenchHatchAndLineSvg
                location={activeLocation}
                round={activeRound}
                boxX={tBox.x}
                boxY={tBox.y}
                boxW={tBox.w}
                boxH={tBox.h}
                clipPathD={analysisResult.tunnelClosedPathD}
                darkBackground={false}
                idSuffix={`fem-${stageType}-${activeRound.id}`}
              />
            )}

            {/* True Tunnel Dimension Callout inside White Cavity */}
            <text
              x={cx}
              y={cy + 3}
              textAnchor="middle"
              fontSize="7.8"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill="#334155"
              pointerEvents="none"
            >
              {analysisResult.spanWidthM.toFixed(1)}m × {analysisResult.totalHeightM.toFixed(1)}m
            </text>

            {/* Circular Vertical Shaft 4-Quadrant Crosshairs & Half-Face Center Median */}
            {isVertShaft && (
              <g pointerEvents="none">
                <defs>
                  <pattern
                    id={`fem-shaft-half-hatch-${stageType}-${activeRound.id}`}
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="#64748b"
                      strokeWidth="1.6"
                      strokeOpacity="0.4"
                    />
                  </pattern>
                </defs>
                {isShaftHalfFace && (
                  <>
                    <path
                      d={
                        shaftHalfSide === 'right_half'
                          ? `M ${cx} ${tBox.y} A ${tBox.w / 2} ${tBox.w / 2} 0 0 0 ${cx} ${tBox.y + tBox.h} Z`
                          : `M ${cx} ${tBox.y} A ${tBox.w / 2} ${tBox.w / 2} 0 0 1 ${cx} ${tBox.y + tBox.h} Z`
                      }
                      fill={`url(#fem-shaft-half-hatch-${stageType}-${activeRound.id})`}
                    />
                    <line
                      x1={cx}
                      y1={tBox.y}
                      x2={cx}
                      y2={tBox.y + tBox.h}
                      stroke={shaftMedianStatus === 'closed' ? '#dc2626' : '#0284c7'}
                      strokeWidth="2.2"
                      strokeDasharray={shaftMedianStatus === 'closed' ? undefined : '5 3'}
                    />
                  </>
                )}
                <line
                  x1={cx}
                  y1={tBox.y + 4}
                  x2={cx}
                  y2={tBox.y + tBox.h - 4}
                  stroke="#94a3b8"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />
                <line
                  x1={tBox.x + 4}
                  y1={cy}
                  x2={tBox.x + tBox.w - 4}
                  y2={cy}
                  stroke="#94a3b8"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />
              </g>
            )}

            {/* Solved Deformed Excavation Profile (Scaled from FEA Ring 0 Nodal Displacements) */}
            {showDeformedBoundary && deformedBoundaryPoints && (
              <polygon
                points={deformedBoundaryPoints}
                fill={isAfter ? 'rgba(5, 150, 105, 0.08)' : 'rgba(220, 38, 38, 0.10)'}
                stroke={isAfter ? '#059669' : '#dc2626'}
                strokeWidth="1.5"
                strokeDasharray="4 2.5"
                pointerEvents="none"
              />
            )}
          </g>

          {/* Outer Domain Frame Border */}
          <rect
            x={domLeftSvg}
            y={domTopSvg}
            width={domRectW}
            height={domRectH}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1"
            pointerEvents="none"
          />

          {/* Compact Telemetry Badge in Top-Left Corner */}
          <g transform="translate(8, 8)" pointerEvents="none">
            <rect
              x="0"
              y="0"
              width="252"
              height="55"
              rx="5"
              fill="#0f172a"
              fillOpacity="0.9"
              stroke="#334155"
              strokeWidth="1"
            />
            <text
              x="7"
              y="13"
              fontSize="7.4"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill="#e2e8f0"
            >
              {analysisResult.excavationShapeLabel} ({analysisResult.spanWidthM}×{analysisResult.totalHeightM}m) | λ={(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)}
            </text>
            <text
              x="7"
              y="26"
              fontSize="7.8"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill={isAfter ? '#34d399' : '#fca5a5'}
            >
              Crn={femState.crownDisplacementMm.toFixed(2)} | Wall={femState.sidewallDisplacementMm.toFixed(2)} | Inv={femState.invertHeaveMm.toFixed(2)} mm
            </text>
            <text
              x="7"
              y="38"
              fontSize="7.3"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill="#cbd5e1"
            >
              Conv={femState.tunnelConvergencePct.toFixed(2)}% | dp={femState.plasticZoneDepthMeters.toFixed(2)}m | p_i={femState.internalSupportPressureMpa.toFixed(3)}MPa
            </text>
            <text
              x="7"
              y="50"
              fontSize="7.4"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill="#38bdf8"
            >
              FoS(FEM)={femState.continuumFactorOfSafety.toFixed(2)} | DEM={analysisResult.demKeyBlocks.length > 0 ? (isAfter ? analysisResult.minBlockFosAfter : analysisResult.minBlockFosBefore).toFixed(2) : 'N/A'} | {dMeta?.elementCount || 0}Δ
            </text>
          </g>

          {/* Domain Metric Size Badge Bottom-Left */}
          <g transform={`translate(8, ${svgH - 22})`} pointerEvents="none">
            <rect x="0" y="0" width="166" height="15" rx="3" fill="#0f172a" fillOpacity="0.85" stroke="#334155" strokeWidth="0.7" />
            <text x="6" y="10.5" fontSize="7.2" fontFamily="IBM Plex Mono, monospace" fill="#cbd5e1">
              1:1 Domain {(domHalfW * 2).toFixed(1)}×{(domTopY + domBotY).toFixed(1)}m | {dMeta?.nodeCount || 0} Nodes
            </text>
          </g>

          {/* =====================================================================
              5. RIGHT-HAND WHITE SIDEBAR WITH CALIBRATED STEPPED COLORBAR
              ===================================================================== */}
          <g transform={`translate(${plotW}, 0)`} pointerEvents="none">
            <rect x="0" y="0" width={sidebarW} height={svgH} fill="#ffffff" />
            <line x1="0" y1="0" x2="0" y2={svgH} stroke="#1e293b" strokeWidth="1" />

            <text
              x={sidebarW / 2}
              y="14"
              textAnchor="middle"
              fontSize="7.5"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill="#0f172a"
            >
              {contourMode === 'lithology'
                ? 'Lithology'
                : `${contourMode === 'sigma_theta' ? 'σθ' : contourMode === 'strain' ? 'γ' : contourMode === 'fos' ? 'FoS' : 'u_tot'} (${contourData.unit})`}
            </text>

            {contourMode !== 'lithology' ? (
              <>
                {activePalette.map((cHex, idx) => {
                  const bandMin =
                    contourData.rangeMin +
                    (idx / nBands) * (contourData.rangeMax - contourData.rangeMin);
                  return (
                    <g key={`cb-step-${idx}`}>
                      <rect
                        x="6"
                        y={22 + idx * cbRowH}
                        width="26"
                        height={cbRowH}
                        fill={cHex}
                        stroke="#111827"
                        strokeWidth="0.65"
                      />
                      <text
                        x="36"
                        y={22 + idx * cbRowH + cbRowH * 0.72}
                        fontSize="7.3"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#0f172a"
                      >
                        {formatScalar(bandMin)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x="36"
                  y={22 + nBands * cbRowH + 8}
                  fontSize="7.4"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="bold"
                  fill="#0f172a"
                >
                  {formatScalar(contourData.rangeMax)} {contourData.unit}
                </text>
              </>
            ) : (
              (analysisResult.loggedReferenceBasis.lithologyShares || []).slice(0, 8).map((sh, i) => (
                <g key={`cb-lith-${i}`} transform={`translate(6, ${26 + i * 24})`}>
                  <rect
                    x="0"
                    y="0"
                    width="14"
                    height="14"
                    fill={sh.colorHex}
                    stroke="#0f172a"
                    strokeWidth="0.7"
                  />
                  <text x="18" y="10" fontSize="7" fontFamily="sans-serif" fontWeight="bold" fill="#0f172a">
                    {sh.rockName.slice(0, 10)}
                  </text>
                </g>
              ))
            )}

            <text
              x="6"
              y={svgH - 42}
              fontSize="7.5"
              fontFamily="Arial, sans-serif"
              fontWeight="bold"
              fill="#334155"
            >
              Skyline LDL^T
            </text>
            <text
              x="6"
              y={svgH - 30}
              fontSize="7.1"
              fontFamily="IBM Plex Mono, monospace"
              fill="#0f172a"
            >
              λ={(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)} ({isAfter ? 'Stage c' : 'Stage a'})
            </text>
            <text
              x="6"
              y={svgH - 18}
              fontSize="7.0"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="bold"
              fill={isAfter ? '#047857' : '#be123c'}
            >
              {contourMode === 'fos'
                ? `FoS:${femState.continuumFactorOfSafety.toFixed(2)}`
                : contourMode === 'sigma_theta'
                ? `σθ:${femState.maxTangentialStressMpa.toFixed(1)}MPa`
                : contourMode === 'strain'
                ? `γ:${femState.maxShearStrainPct.toFixed(2)}%`
                : `Crn:${femState.crownDisplacementMm.toFixed(1)}mm`}
            </text>
            <text
              x="6"
              y={svgH - 6}
              fontSize="6.7"
              fontFamily="IBM Plex Mono, monospace"
              fill="#475569"
            >
              W:{femState.sidewallDisplacementMm.toFixed(1)} | I:{femState.invertHeaveMm.toFixed(1)}
            </text>
          </g>
        </svg>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 p-2.5 sm:p-3.5 bg-[#0B0F19] text-slate-100 overflow-y-auto">
      {/* 1. ATTRACTIVE PROFESSIONAL HEADER BAR */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-lg shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/40">
            <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
              FEM &amp; DEM Suite
            </span>
          </div>

          {isComputingAnalysis && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-200 text-[11px] font-bold">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300 shrink-0" />
              <span>Updating...</span>
            </div>
          )}

          {/* 3 Analysis Mode Tabs */}
          <div className="flex items-center bg-slate-950 border border-slate-700 rounded-xl p-1">
            {(
              [
                ['fem', '1. FEM Continuum (Triangular Mesh)'],
                ['dem', '2. DEM Discontinuum (Key-Blocks)'],
                ['combined', '3. FEM + DEM Coupled'],
              ] as [FemDemAnalysisMode, string][]
            ).map(([mKey, mLabel]) => (
              <button
                key={mKey}
                type="button"
                onClick={() => handleSetMode(mKey)}
                className={`px-3 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                  activeMode === mKey
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {mLabel}
              </button>
            ))}
          </div>

          {/* Present Scenario Context Pill */}
          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/90 border border-slate-700 text-[11px] font-mono">
            <span className="text-amber-300 font-bold">{analysisResult.projectName}</span>
            <span className="text-slate-500">•</span>
            <span className="text-cyan-300 font-bold">{analysisResult.locationName}</span>
            <span className="text-slate-500">•</span>
            <span className="text-emerald-300 font-bold">{analysisResult.chainageLabel}</span>
            <span className="text-slate-500">•</span>
            <span className="text-white font-semibold">
              {analysisResult.excavationShapeLabel} ({analysisResult.spanWidthM}m ×{' '}
              {analysisResult.totalHeightM}m)
            </span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleApplyAllLoggedReferenceValues}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Auto-populate and lock in all 20 FEM & DEM reference parameters from logged lithology, UCS, and joint/fault features"
          >
            <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Apply Logged Ref Values</span>
          </button>

          <button
            type="button"
            onClick={() => setIsParametersModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Open Full Parameters & Common Reference Values Window"
          >
            <Sliders className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Parameters ({analysisResult.parameters.length})</span>
          </button>

          <label
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-slate-900 border border-slate-300 text-[11px] font-extrabold cursor-pointer shadow-sm hover:bg-slate-100"
            title="Append FEM & DEM Analysis Summary section to the ESWA Geological Report"
          >
            <input
              type="checkbox"
              checked={Boolean(femDemCfg.includeInEswaReport)}
              onChange={(e) => handleToggleIncludeInEswaReport(e.target.checked)}
              className="w-3.5 h-3.5 accent-sky-600 cursor-pointer"
            />
            <span>Include in ESWA Report</span>
          </label>

          <button
            type="button"
            onClick={() => setIsStandaloneReportOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <FileText className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Report</span>
          </button>

          {onBackToSupport && (
            <button
              type="button"
              onClick={onBackToSupport}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backStageLabel || 'Back'}</span>
            </button>
          )}

          {onContinueToNextStage && (
            <button
              type="button"
              onClick={onContinueToNextStage}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-md"
            >
              <span>{nextStageLabel || 'Next'}</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>

      {/* 2. HIGH-CONTRAST LIGHT-THEMED QUICK PARAMETERS & CONTOUR CONTROLS BAR (SOLVES DARK VISIBILITY ISSUE) */}
      <div className="bg-white text-slate-900 border-2 border-slate-300 rounded-2xl px-3.5 py-2.5 shadow-md flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Left: Viewport Layout & Contour Field Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-100 border border-slate-300 rounded-xl p-0.5">
            {(
              [
                ['split', 'Split View'],
                ['before_only', 'Before Support'],
                ['after_only', 'After Support'],
              ] as [CanvasViewportLayout, string][]
            ).map(([vKey, vLabel]) => (
              <button
                key={vKey}
                type="button"
                onClick={() => setViewportLayout(vKey)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer flex items-center gap-1 ${
                  viewportLayout === vKey
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {vKey === 'split' ? (
                  <Columns className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>{vLabel}</span>
              </button>
            ))}
          </div>

          {(activeMode === 'fem' || activeMode === 'combined') && (
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 border border-slate-300 rounded-xl p-0.5">
              <span className="text-[10.5px] font-black uppercase text-slate-700 px-2">
                Contour:
              </span>
              {(
                [
                  ['displacement', 'Displacement (ur)'],
                  ['sigma_theta', 'Stress (σθ)'],
                  ['strain', 'Shear Strain (γ)'],
                  ['fos', 'Strength / Stress FoS'],
                  ['lithology', 'Lithology'],
                ] as [FemFieldContourMode, string][]
              ).map(([cKey, cLabel]) => (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => setContourMode(cKey)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                    contourMode === cKey
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {cLabel}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: High-Contrast Parameter Inputs & Layer Checkboxes on Bright Background */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-2 bg-slate-100 border border-slate-300 rounded-xl px-3 py-1 text-[11px] font-mono">
            <div className="flex items-center gap-1 font-bold text-slate-800">
              <span>Cover H(m):</span>
              <input
                type="number"
                step="5"
                value={overburdenDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setOverburdenDraft(val);
                  const n = parseFloat(val);
                  if (!isNaN(n) && n >= 1) {
                    handleOverrideParameter('overburdenDepthM', val);
                  }
                }}
                onBlur={handleCommitOverburden}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCommitOverburden();
                  }
                }}
                placeholder="e.g. 110"
                className="w-16 px-1.5 py-0.5 rounded-md bg-white border-2 border-slate-400 text-slate-950 font-black text-right focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCommitOverburden}
                className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] uppercase cursor-pointer shadow-xs"
                title="Confirm Overburden Depth H (m)"
              >
                OK
              </button>
            </div>
            <span className="text-slate-300">|</span>
            <label className="flex items-center gap-1 font-bold text-slate-800">
              <span>K0:</span>
              <input
                type="number"
                step="0.05"
                value={k0Param?.value ?? 1.15}
                onChange={(e) =>
                  handleOverrideParameter('horizontalStressRatioK0', e.target.value)
                }
                className="w-14 px-1.5 py-0.5 rounded-md bg-white border-2 border-slate-400 text-slate-950 font-black text-right focus:border-sky-600 focus:outline-none"
              />
            </label>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1 font-bold text-slate-800">
              <span>UCS(MPa):</span>
              <input
                type="number"
                step="5"
                value={ucsDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setUcsDraft(val);
                  const n = parseFloat(val);
                  if (!isNaN(n) && n >= 1) {
                    handleOverrideParameter('intactUcsMpa', val);
                  }
                }}
                onBlur={handleCommitUcs}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCommitUcs();
                  }
                }}
                className="w-16 px-1.5 py-0.5 rounded-md bg-white border-2 border-slate-400 text-slate-950 font-black text-right focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCommitUcs}
                className="px-2 py-0.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] uppercase cursor-pointer shadow-xs"
                title="Confirm Intact UCS (MPa)"
              >
                OK
              </button>
            </div>
            <span className="text-slate-300">|</span>
            <label className="flex items-center gap-1 font-bold text-slate-800">
              <span>Erm(GPa):</span>
              <input
                type="number"
                step="0.5"
                value={ermParam?.value ?? 6.5}
                onChange={(e) =>
                  handleOverrideParameter('rockMassModulusErmGpa', e.target.value)
                }
                className="w-16 px-1.5 py-0.5 rounded-md bg-white border-2 border-slate-400 text-slate-950 font-black text-right focus:border-sky-600 focus:outline-none"
              />
            </label>
            <span className="text-slate-300">|</span>
            <label
              className="flex items-center gap-1 font-bold text-slate-800"
              title="Stress relaxation fraction λ released prior to support installation (0 = immediate support, 0.4 = default, 1.0 = full unload before support)"
            >
              <span>λ(0–1):</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={femDemCfg.stressReleaseLambda ?? 0.4}
                onChange={(e) => handleChangeLambda(e.target.value)}
                className="w-14 px-1.5 py-0.5 rounded-md bg-white border-2 border-slate-400 text-slate-950 font-black text-right focus:border-sky-600 focus:outline-none"
              />
            </label>
          </div>

          {/* Layer Toggles on Crisp Light Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-800">
            {(activeMode === 'fem' || activeMode === 'combined') && (
              <>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showMeshWireframe}
                    onChange={(e) => setShowMeshWireframe(e.target.checked)}
                    className="accent-sky-600"
                  />
                  <span>Tri-Mesh</span>
                </label>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showMeshNodes}
                    onChange={(e) => setShowMeshNodes(e.target.checked)}
                    className="accent-slate-700"
                  />
                  <span>Nodes</span>
                </label>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showPlasticBoundary}
                    onChange={(e) => setShowPlasticBoundary(e.target.checked)}
                    className="accent-rose-600"
                  />
                  <span>Yield (Rp)</span>
                </label>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showDeformationVectors}
                    onChange={(e) => setShowDeformationVectors(e.target.checked)}
                    className="accent-amber-600"
                  />
                  <span>Vectors</span>
                </label>
              </>
            )}
            <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
              <input
                type="checkbox"
                checked={showDeformedBoundary}
                onChange={(e) => setShowDeformedBoundary(e.target.checked)}
                className="accent-amber-600"
              />
              <span>Deformed Profile</span>
            </label>
            {(activeMode === 'dem' || activeMode === 'combined') && (
              <>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showJointNetwork}
                    onChange={(e) => setShowJointNetwork(e.target.checked)}
                    className="accent-amber-600"
                  />
                  <span>Joints</span>
                </label>
                <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-300 cursor-pointer hover:bg-slate-200">
                  <input
                    type="checkbox"
                    checked={showKeyBlocks}
                    onChange={(e) => setShowKeyBlocks(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>Key-Blocks</span>
                </label>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2B. LOGGED GEOLOGICAL REFERENCE BASIS BANNER (AREA-WEIGHTED LITHOLOGY + LOGGED UCS + JOINT & FAULT DERIVATION) */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 border-2 border-cyan-500/45 rounded-2xl px-3.5 py-2.5 shadow-md flex flex-col gap-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10.5px] font-black uppercase tracking-wider">
              Logged-Data Reference Engine
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-cyan-200">
              Common Reference Values Synthesized Strictly from Logged Lithology, UCS &amp; Discontinuity Features
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {analysisResult.loggedReferenceBasis.lithologyShares.map((sh, idx) => (
                <span
                  key={`${sh.rockId}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono font-bold text-white"
                  title={`Family: ${sh.rockFamily} (UCS ${sh.ucsMpa} MPa, mi ${sh.mi})`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm border border-white/40 shrink-0"
                    style={{ backgroundColor: sh.colorHex }}
                  />
                  <span>{sh.rockName}</span>
                  <span className="text-cyan-300 font-black">{sh.weightPct}%</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={handleApplyAllLoggedReferenceValues}
              className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10.5px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3 h-3 stroke-[2.5]" />
              <span>Sync All to Logged Data</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] font-mono">
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200">
            <span className="text-amber-300 font-sans font-black uppercase text-[10px] block">
              1. Intact Rock &amp; UCS Basis (σci = {ucsParam?.value} MPa)
            </span>
            <span className="text-slate-300 text-[10.5px] leading-snug block truncate" title={analysisResult.loggedReferenceBasis.loggedUcsSourceLabel}>
              {analysisResult.loggedReferenceBasis.loggedUcsSourceLabel}
            </span>
          </div>
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200">
            <span className="text-cyan-300 font-sans font-black uppercase text-[10px] block">
              2. Joint &amp; Structural Basis (JRC, JCS, Kn, Ks, φj, cj)
            </span>
            <span className="text-slate-300 text-[10.5px] leading-snug block truncate" title={`${analysisResult.loggedReferenceBasis.loggedJointsSummaryLabel} • ${analysisResult.loggedReferenceBasis.loggedStructuresSummaryLabel}`}>
              {analysisResult.loggedReferenceBasis.loggedJointsSummaryLabel} • {analysisResult.loggedReferenceBasis.loggedStructuresSummaryLabel}
            </span>
          </div>
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200">
            <span className="text-emerald-300 font-sans font-black uppercase text-[10px] block">
              3. Rock Mass Classification Basis (Erm = {ermParam?.value} GPa)
            </span>
            <span className="text-slate-300 text-[10.5px] leading-snug block truncate" title={analysisResult.loggedReferenceBasis.classificationSourceLabel}>
              {analysisResult.loggedReferenceBasis.classificationSourceLabel}
            </span>
          </div>
        </div>
      </div>

      {/* 3. STRICT GEOTECHNICAL PREREQUISITE GATE OR HERO 2D TRIANGULAR FEM & DEM CANVAS VIEWPORTS */}
      {!analysisResult.prerequisites.isBeforeAnalysisReady ? (
        <div className="bg-rose-950/90 border-2 border-rose-500 rounded-2xl p-5 shadow-2xl space-y-4 shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rose-500/40 pb-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-rose-500 text-white text-[11px] font-black uppercase tracking-wider">
                  Solver Blocked — Missing Geotechnical Data
                </span>
                <span className="text-sm font-black uppercase tracking-wider text-rose-100">
                  FEM &amp; DEM Analysis Cannot Run Without Required Field &amp; Classification Inputs
                </span>
              </div>
              <p className="text-xs text-rose-200/90 leading-relaxed max-w-4xl">
                Click &ldquo;Apply Logged-Data Reference Values&rdquo; to auto-populate all missing stress, intact rock, and joint parameters directly from your logged lithologies and discontinuities, or return to previous stages to complete field logging:
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleApplyAllLoggedReferenceValues}
                className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-4 h-4 stroke-[2.5]" />
                <span>Apply Logged-Data Reference Values</span>
              </button>
              <button
                type="button"
                onClick={onBackToSupport}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                <span>Return to Previous Stages</span>
              </button>
            </div>
          </div>

          {/* Checklist of Required Geotechnical Prerequisites */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div
              className={`rounded-xl p-3 border ${
                analysisResult.prerequisites.hasClassification
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                  : 'bg-slate-950/80 border-rose-500/60 text-rose-100'
              }`}
            >
              <div className="flex items-center justify-between font-black uppercase text-[11px] mb-1">
                <span>1. Rock Mass Classification</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                    analysisResult.prerequisites.hasClassification
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {analysisResult.prerequisites.hasClassification ? 'READY' : 'MISSING'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 font-mono">
                RMR89: {analysisResult.rmrValue ?? 'Not Assessed'} | Q:{' '}
                {analysisResult.qValue ?? 'Not Assessed'} | GSI:{' '}
                {analysisResult.gsiValue ?? 'Not Assessed'}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 border ${
                analysisResult.prerequisites.hasRockStrengthOrLithology
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                  : 'bg-slate-950/80 border-rose-500/60 text-rose-100'
              }`}
            >
              <div className="flex items-center justify-between font-black uppercase text-[11px] mb-1">
                <span>2. Lithology &amp; Intact Strength</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                    analysisResult.prerequisites.hasRockStrengthOrLithology
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {analysisResult.prerequisites.hasRockStrengthOrLithology ? 'READY' : 'MISSING'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 font-mono">
                Lithology: {analysisResult.dominantLithology} • Weathering:{' '}
                {analysisResult.weatheringGrade}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 border ${
                analysisResult.prerequisites.hasOverburden
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                  : 'bg-slate-950/80 border-rose-500/60 text-rose-100'
              }`}
            >
              <div className="flex items-center justify-between font-black uppercase text-[11px] mb-1">
                <span>3. Overburden Cover Depth (H)</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                    analysisResult.prerequisites.hasOverburden
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {analysisResult.prerequisites.hasOverburden ? 'READY' : 'MISSING'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 font-mono">
                {analysisResult.prerequisites.hasOverburden
                  ? `H = ${overburdenParam?.value} m (σv = ${analysisResult.inSituVerticalStressMpa} MPa)`
                  : 'Enter Overburden Depth H(m) below'}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 border ${
                analysisResult.supportBreakdown.isSupportConfirmedInstalled
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                  : 'bg-amber-950/70 border-amber-500/60 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-between font-black uppercase text-[11px] mb-1">
                <span>4. Installed Support (Stage B)</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                    analysisResult.supportBreakdown.isSupportConfirmedInstalled
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {analysisResult.supportBreakdown.isSupportConfirmedInstalled
                    ? 'CONFIGURED'
                    : 'NOT CONFIGURED'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 font-mono">
                {analysisResult.supportBreakdown.isSupportConfirmedInstalled
                  ? analysisResult.supportBreakdown.activeSystemsSummary.join(' + ')
                  : 'Stage B (After Support) requires Support System'}
              </p>
            </div>
          </div>

          {/* Detailed Missing Items List + Direct Quick Entry for Overburden & UCS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
            <div className="lg:col-span-7 bg-slate-950/90 border border-rose-500/40 rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-black uppercase text-rose-300">
                Missing Prerequisite Items Blocking Analysis:
              </div>
              <ul className="space-y-1.5 text-xs text-rose-100 list-disc list-inside">
                {analysisResult.prerequisites.missingBeforeRequirements.map((req, idx) => (
                  <li key={idx} className="leading-snug">
                    {req}
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 bg-slate-950/90 border border-amber-500/50 rounded-xl p-3.5 space-y-2.5">
              <div className="text-xs font-black uppercase text-amber-300">
                Quick Field Entry for Stress &amp; Intact Rock Parameters:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">
                    Overburden Depth H (m):
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      step="5"
                      placeholder="e.g. 110"
                      value={overburdenDraft}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOverburdenDraft(val);
                        const n = parseFloat(val);
                        if (!isNaN(n) && n >= 1) {
                          handleOverrideParameter('overburdenDepthM', val);
                        }
                      }}
                      onBlur={handleCommitOverburden}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCommitOverburden();
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-amber-500/60 text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={handleCommitOverburden}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer shrink-0 shadow-md"
                    >
                      OK
                    </button>
                  </div>
                </div>
                <div className="block space-y-1">
                  <span className="text-[10.5px] font-bold text-slate-300">
                    Intact UCS σci (MPa):
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      step="5"
                      placeholder="e.g. 75"
                      value={ucsDraft}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUcsDraft(val);
                        const n = parseFloat(val);
                        if (!isNaN(n) && n >= 1) {
                          handleOverrideParameter('intactUcsMpa', val);
                        }
                      }}
                      onBlur={handleCommitUcs}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCommitUcs();
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-amber-500/60 text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={handleCommitUcs}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase cursor-pointer shrink-0 shadow-md"
                    >
                      OK
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`grid gap-3 shrink-0 ${
            viewportLayout === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {/* VIEWPORT 1: BEFORE SUPPORT (UNSUPPORTED EXCAVATION) */}
          {(viewportLayout === 'split' || viewportLayout === 'before_only') && (
            <div className="bg-slate-900 border-2 border-rose-500/45 rounded-2xl p-3 flex flex-col gap-2.5 shadow-xl shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
                  <span className="text-xs font-black uppercase tracking-wider text-rose-200">
                    Stage A: Before Support (Unreinforced • {analysisResult.excavationShapeLabel})
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-black border ${
                    analysisResult.combinedInteraction.combinedStabilityStatusBefore === 'STABLE'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : analysisResult.combinedInteraction.combinedStabilityStatusBefore ===
                        'MARGINAL / YIELDING'
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-rose-500 text-white border-rose-300'
                  }`}
                >
                  {analysisResult.combinedInteraction.combinedStabilityStatusBefore}
                </span>
              </div>

              {renderCrossSectionSvg('before')}

              {/* High-Contrast KPI Strip below Before-Support Canvas */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 text-[11px] font-mono">
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    Crown Disp
                  </div>
                  <div className="text-rose-700 font-black text-xs">
                    {analysisResult.femBefore.crownDisplacementMm.toFixed(2)} mm
                  </div>
                </div>
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    Wall Disp (Conv)
                  </div>
                  <div className="text-rose-700 font-black text-xs">
                    {analysisResult.femBefore.sidewallDisplacementMm.toFixed(2)} mm
                    <span className="text-[9.5px] text-slate-600 ml-1">
                      ({analysisResult.femBefore.tunnelConvergencePct.toFixed(2)}%)
                    </span>
                  </div>
                </div>
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    Invert Heave
                  </div>
                  <div className="text-rose-700 font-black text-xs">
                    {analysisResult.femBefore.invertHeaveMm.toFixed(2)} mm
                  </div>
                </div>
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    Yield Depth (dp)
                  </div>
                  <div className="text-rose-700 font-black text-xs">
                    {analysisResult.femBefore.plasticZoneDepthMeters.toFixed(2)} m
                  </div>
                </div>
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    FEM Continuum FoS
                  </div>
                  <div className="text-amber-700 font-black text-xs">
                    {analysisResult.femBefore.continuumFactorOfSafety.toFixed(2)}
                  </div>
                </div>
                <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                  <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                    DEM Key-Block FoS
                  </div>
                  <div className="text-rose-700 font-black text-xs">
                    {analysisResult.demKeyBlocks.length > 0
                      ? analysisResult.minBlockFosBefore.toFixed(2)
                      : 'N/A (No Joints)'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEWPORT 2: AFTER SUPPORT (REINFORCED WITH ESWA INSTALLED SUPPORT) */}
          {(viewportLayout === 'split' || viewportLayout === 'after_only') && (
            <div className="bg-slate-900 border-2 border-emerald-500/45 rounded-2xl p-3 flex flex-col gap-2.5 shadow-xl shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-3 h-3 rounded-full ${
                      analysisResult.supportBreakdown.isSupportConfirmedInstalled
                        ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                        : 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                    }`}
                  />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-200">
                    {analysisResult.supportBreakdown.isSupportConfirmedInstalled
                      ? `Stage B: After ESWA Support (λ = ${(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)}, pi = ${analysisResult.femAfter.internalSupportPressureMpa.toFixed(3)} MPa)`
                      : 'Stage B: After ESWA Support — Blocked (No Support Configured)'}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-black border ${
                    !analysisResult.supportBreakdown.isSupportConfirmedInstalled
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : analysisResult.combinedInteraction.combinedStabilityStatusAfter === 'STABLE'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : analysisResult.combinedInteraction.combinedStabilityStatusAfter ===
                        'MARGINAL / YIELDING'
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-rose-500 text-white border-rose-300'
                  }`}
                >
                  {!analysisResult.supportBreakdown.isSupportConfirmedInstalled
                    ? 'NO SUPPORT CONFIGURED'
                    : analysisResult.combinedInteraction.combinedStabilityStatusAfter}
                </span>
              </div>

              {!analysisResult.supportBreakdown.isSupportConfirmedInstalled ? (
                <div className="w-full h-[470px] xl:h-[540px] min-h-[450px] bg-slate-950/95 rounded-xl border-2 border-dashed border-amber-500/60 p-6 flex flex-col items-center justify-center text-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 font-black text-xl">
                    !
                  </div>
                  <div className="space-y-1.5 max-w-md">
                    <div className="text-sm font-black uppercase tracking-wider text-amber-300">
                      Stage B (After Support) Blocked — No Support System Installed
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Before/After support comparison cannot be simulated when no support system is configured. Please configure Rock Bolts, Shotcrete, Wire Mesh, Lattice Girders, or Steel Ribs in the Support System stage first.
                    </p>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-left text-[11px] text-amber-200/90 max-w-md w-full space-y-1">
                    <div className="font-black uppercase text-[10px] text-amber-400">
                      Missing Stage B Requirements:
                    </div>
                    {analysisResult.prerequisites.missingAfterRequirements.map((req, i) => (
                      <div key={i}>• {req}</div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onBackToSupport}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                    <span>Go to Support System Stage to Configure Support</span>
                  </button>
                </div>
              ) : (
                <>
                  {renderCrossSectionSvg('after')}

                  {/* High-Contrast KPI Strip below After-Support Canvas */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 text-[11px] font-mono">
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        Crown Disp
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.femAfter.crownDisplacementMm.toFixed(2)} mm
                      </div>
                    </div>
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        Wall Disp (Conv)
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.femAfter.sidewallDisplacementMm.toFixed(2)} mm
                        <span className="text-[9.5px] text-slate-600 ml-1">
                          ({analysisResult.femAfter.tunnelConvergencePct.toFixed(2)}%)
                        </span>
                      </div>
                    </div>
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        Invert Heave
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.femAfter.invertHeaveMm.toFixed(2)} mm
                      </div>
                    </div>
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        Yield Depth (dp)
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.femAfter.plasticZoneDepthMeters.toFixed(2)} m
                      </div>
                    </div>
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        FEM Continuum FoS
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.femAfter.continuumFactorOfSafety.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-white text-slate-900 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
                      <div className="text-slate-600 font-sans font-bold text-[9.5px] uppercase">
                        DEM Key-Block FoS
                      </div>
                      <div className="text-emerald-700 font-black text-xs">
                        {analysisResult.demKeyBlocks.length > 0
                          ? analysisResult.minBlockFosAfter.toFixed(2)
                          : 'N/A (No Joints)'}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. CRYSTAL-CLEAR LIGHT-THEMED GEOTECHNICAL PARAMETERS & INSPECTOR SECTION (NO DARK BACKGROUND VISIBILITY PROBLEM) */}
      <div className="bg-slate-100 text-slate-900 border-2 border-slate-300 rounded-2xl p-3.5 shadow-lg space-y-3 shrink-0">
        {/* Top Row: Selected Element / Block Inspector + Ground Reaction Curve on Crisp White Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Inspector Card (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-slate-300 rounded-xl p-3 shadow-sm flex flex-col justify-between gap-2">
            {selectedElement ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-sky-800">
                    Inspected 3-Node CST Element: {selectedElement.id} (
                    {selectedElement.lithologyName} • r/Req={selectedElement.radiusNorm} @{' '}
                    {selectedElement.sectorAngleDeg}°)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedElementId(null)}
                    className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10.5px] font-bold cursor-pointer"
                  >
                    Switch to Key-Block Inspector
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs font-mono">
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Major Principal σ1
                    </div>
                    <div className="text-slate-900 font-black">
                      {(selectedElement.sigma1BeforeMpa ?? selectedElement.sigmaThetaBeforeMpa).toFixed(2)} →{' '}
                      <span className="text-emerald-700">
                        {(selectedElement.sigma1AfterMpa ?? selectedElement.sigmaThetaAfterMpa).toFixed(2)} MPa
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Minor Principal σ3
                    </div>
                    <div className="text-slate-900 font-black">
                      {(selectedElement.sigma3BeforeMpa ?? selectedElement.sigmaRadialBeforeMpa).toFixed(2)} →{' '}
                      <span className="text-emerald-700">
                        {(selectedElement.sigma3AfterMpa ?? selectedElement.sigmaRadialAfterMpa).toFixed(2)} MPa
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Max Shear τmax
                    </div>
                    <div className="text-slate-900 font-black">
                      {(selectedElement.tauMaxBeforeMpa ?? 0).toFixed(2)} →{' '}
                      <span className="text-emerald-700">
                        {(selectedElement.tauMaxAfterMpa ?? 0).toFixed(2)} MPa
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Tangential σθ
                    </div>
                    <div className="text-slate-900 font-black">
                      {selectedElement.sigmaThetaBeforeMpa} →{' '}
                      <span className="text-emerald-700">
                        {selectedElement.sigmaThetaAfterMpa} MPa
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Total Disp |u|
                    </div>
                    <div className="text-slate-900 font-black">
                      {selectedElement.displacementBeforeMm} →{' '}
                      <span className="text-emerald-700">
                        {selectedElement.displacementAfterMm} mm
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Element FoS
                    </div>
                    <div className="text-slate-900 font-black">
                      {selectedElement.localFosBefore} →{' '}
                      <span className="text-emerald-700">{selectedElement.localFosAfter}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : selectedBlock ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase text-slate-900">
                    DEM Key-Block Inspector: {selectedBlock.label} (
                    {selectedBlock.controllingSets.join(' × ')} • {selectedBlock.failureMode})
                  </span>
                  <div className="flex items-center gap-1">
                    {(analysisResult.demKeyBlocks || []).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBlockId(b.id)}
                        className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-black cursor-pointer ${
                          selectedBlock.id === b.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                      >
                        {b.id.replace('KB-', '')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Apex / Weight
                    </div>
                    <div className="text-slate-900 font-black">
                      {selectedBlock.apexDepthMeters.toFixed(2)}m /{' '}
                      {selectedBlock.weightKnPerM.toFixed(0)} kN/m
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Driving vs Resist
                    </div>
                    <div className="text-slate-900 font-black">
                      {selectedBlock.drivingForceKn.toFixed(0)} vs{' '}
                      <span className="text-emerald-700">
                        {selectedBlock.resistingForceAfterKn.toFixed(0)} kN
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Block FoS (Before→After)
                    </div>
                    <div className="text-rose-700 font-black">
                      {selectedBlock.fosBefore.toFixed(2)} →{' '}
                      <span className="text-emerald-700">
                        {selectedBlock.fosAfter.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                    <div className="text-slate-600 font-sans font-bold text-[10px]">
                      Active ESWA Support
                    </div>
                    <div className="text-sky-800 font-black truncate">
                      +{selectedBlock.supportForceAddedKn.toFixed(0)} kN/m (
                      {selectedBlock.boltsIntersectingCount} bolts)
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5 py-2">
                <div className="text-xs font-black uppercase text-slate-800">
                  DEM Key-Block Inspector: No Discontinuities Fed
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Map joint traces, 3D dip surfaces, faults/shears on the Face Canvas or enable Discontinuity Sets in Stage 5/6 to evaluate discrete key-block wedges. Click any FEM triangle to inspect element stresses.
                </p>
              </div>
            )}
          </div>

          {/* Ground Reaction Curve (GRC) Card (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-slate-300 rounded-xl p-3 shadow-sm flex items-center gap-3">
            <svg
              viewBox="0 0 280 110"
              className="w-48 sm:w-56 h-24 shrink-0 bg-slate-900 rounded-lg border border-slate-700"
            >
              <line x1="28" y1="10" x2="28" y2="92" stroke="#64748b" strokeWidth="1" />
              <line x1="28" y1="92" x2="268" y2="92" stroke="#64748b" strokeWidth="1" />
              {(() => {
                const grcPts = analysisResult.grcCurve || [];
                const wallBefore = analysisResult.femBefore.sidewallDisplacementMm;
                const wallAfter = analysisResult.femAfter.sidewallDisplacementMm;
                const effLambda = analysisResult.relaxationFactorLambda ?? 0.4;
                const maxU = Math.max(5, wallBefore * 1.15, ...grcPts.map((pt) => pt.radialDisplacementMm * 1.08));
                const maxP = Math.max(0.5, analysisResult.inSituHydrostaticStressMpa);
                const polyPts = grcPts
                  .map((pt) => {
                    const x = 28 + (pt.radialDisplacementMm / maxU) * 228;
                    const y = 92 - (pt.supportPressureMpa / maxP) * 76;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                const eqX = 28 + (wallAfter / maxU) * 228;
                const eqY =
                  92 -
                  (analysisResult.femAfter.internalSupportPressureMpa / maxP) * 76;
                return (
                  <>
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.4"
                      points={polyPts}
                    />
                    {analysisResult.supportBreakdown.isSupportConfirmedInstalled &&
                      analysisResult.femAfter.internalSupportPressureMpa > 0 && (
                        <>
                          <line
                            x1={28 + ((wallBefore * effLambda) / maxU) * 228}
                            y1={92}
                            x2={eqX}
                            y2={eqY}
                            stroke="#10b981"
                            strokeWidth="2.2"
                            strokeDasharray="3 2"
                          />
                          <circle
                            cx={eqX}
                            cy={eqY}
                            r="4.2"
                            fill="#10b981"
                            stroke="#ffffff"
                            strokeWidth="1.2"
                          />
                        </>
                      )}
                  </>
                );
              })()}
              <text
                x="148"
                y="106"
                textAnchor="middle"
                fontSize="7.5"
                fill="#cbd5e1"
                fontFamily="monospace"
              >
                Wall Radial Disp u_wall (mm)
              </text>
              <text x="34" y="18" fontSize="7.5" fill="#38bdf8" fontFamily="monospace" fontWeight="bold">
                GRC: pi vs u_wall (λ={(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)})
              </text>
            </svg>
            <div className="flex-1 min-w-0 space-y-1 text-xs">
              <div className="font-black uppercase text-slate-900">
                Ground–Support Equilibrium (Stage c Reaction)
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-700 font-mono text-[11px]">
                <span>
                  p_cr ={' '}
                  <span className="text-amber-700 font-black">
                    {analysisResult.criticalSupportPressureMpa} MPa
                  </span>
                </span>
                <span>
                  p_i ={' '}
                  <span className="text-emerald-700 font-black">
                    {analysisResult.femAfter.internalSupportPressureMpa.toFixed(3)} MPa
                  </span>
                </span>
                <span>
                  λ ={' '}
                  <span className="text-slate-900 font-black">
                    {(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)}
                  </span>
                </span>
                <span>
                  k_s ={' '}
                  <span className="text-sky-700 font-black">
                    {analysisResult.supportBreakdown.totalSupportStiffnessMpaPerM.toFixed(1)} MPa/m
                  </span>
                </span>
              </div>
              {analysisResult.supportBreakdown.isSupportConfirmedInstalled ? (
                <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] font-mono">
                  {analysisResult.supportBreakdown.rockBoltsPressureMpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 flex justify-between gap-1">
                      <span>Bolts</span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.rockBoltsPressureMpa.toFixed(3)} MPa
                      </span>
                    </div>
                  )}
                  {analysisResult.supportBreakdown.spotBoltsPressureMpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-teal-900 flex justify-between gap-1">
                      <span>Spot</span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.spotBoltsPressureMpa.toFixed(3)} MPa
                      </span>
                    </div>
                  )}
                  {analysisResult.supportBreakdown.shotcretePressureMpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 flex justify-between gap-1">
                      <span>
                        Shotcrete{' '}
                        {analysisResult.supportBreakdown.shotcreteCrownThicknessMm ??
                          analysisResult.supportBreakdown.shotcreteThicknessMm}
                        mm
                      </span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.shotcretePressureMpa.toFixed(3)} MPa
                      </span>
                    </div>
                  )}
                  {analysisResult.supportBreakdown.wireMeshRetentionKpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 flex justify-between gap-1">
                      <span>Wire Mesh</span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.wireMeshRetentionKpa.toFixed(0)} kPa
                      </span>
                    </div>
                  )}
                  {analysisResult.supportBreakdown.steelSetOrLatticePressureMpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 flex justify-between gap-1">
                      <span>Ribs/LG</span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.steelSetOrLatticePressureMpa.toFixed(3)} MPa
                      </span>
                    </div>
                  )}
                  {analysisResult.supportBreakdown.forepolingOrCanopyPressureMpa > 0 && (
                    <div className="px-1.5 py-0.5 rounded bg-violet-50 border border-violet-200 text-violet-900 flex justify-between gap-1">
                      <span>Forepoling</span>
                      <span className="font-black">
                        {analysisResult.supportBreakdown.forepolingOrCanopyPressureMpa.toFixed(3)} MPa
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-amber-700 font-semibold text-[11px]">
                  No support enabled in Support System
                </div>
              )}
              <div
                className="text-slate-600 font-semibold text-[10px] truncate"
                title={analysisResult.supportBreakdown.activeSystemsSummary.join(' + ')}
              >
                {analysisResult.supportBreakdown.activeSystemsSummary.join(' • ')}
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            CRITICALITY ROOT-CAUSE DIAGNOSIS & SOLVER-VERIFIED SUPPORT RECOMMENDATION
           ===================================================================== */}
        {(() => {
          const diag = analysisResult.detailedEngineeringReport;
          const crit = diag.criticalityDiagnosis;
          const rec = diag.recommendedSupport;
          const isCritical = crit.overallStatus === 'CRITICAL INSTABILITY';
          const isMarginal = crit.overallStatus === 'MARGINAL / YIELDING';
          return (
            <div
              className={`rounded-xl border-2 shadow-sm overflow-hidden ${
                isCritical
                  ? 'bg-rose-50/80 border-rose-400'
                  : isMarginal
                  ? 'bg-amber-50/80 border-amber-400'
                  : 'bg-emerald-50/80 border-emerald-400'
              }`}
            >
              <div
                className={`px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                  isCritical
                    ? 'bg-rose-100/90 border-rose-300'
                    : isMarginal
                    ? 'bg-amber-100/90 border-amber-300'
                    : 'bg-emerald-100/90 border-emerald-300'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {crit.needsAction ? (
                    <ShieldAlert
                      className={`w-4 h-4 ${isCritical ? 'text-rose-700' : 'text-amber-700'}`}
                    />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  )}
                  <span className="text-xs font-black uppercase tracking-wider text-slate-950">
                    {crit.needsAction
                      ? `After-Support Criticality Diagnosis & Required Support Plan (${crit.overallStatus})`
                      : 'After-Support Stability Verified (Target FoS ≥ 1.50 Achieved)'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black font-mono border ${
                      isCritical
                        ? 'bg-rose-600 text-white border-rose-700'
                        : isMarginal
                        ? 'bg-amber-600 text-white border-amber-700'
                        : 'bg-emerald-600 text-white border-emerald-700'
                    }`}
                  >
                    FoS_FEM={crit.currentFemFos.toFixed(2)}
                    {crit.currentDemFos !== null
                      ? ` | FoS_DEM=${crit.currentDemFos.toFixed(2)}`
                      : ''}
                    {crit.invertMinFos !== null
                      ? ` | Invert=${crit.invertMinFos.toFixed(2)}`
                      : ''}
                  </span>
                  {crit.needsAction && (
                    <span className="px-2 py-0.5 rounded bg-white text-slate-900 border border-slate-300 text-[10px] font-mono font-bold">
                      Deficit: +{crit.requiredAdditionalConfinementMpa.toFixed(2)} MPa confinement
                      {crit.requiredAdditionalDemForceKn > 0
                        ? ` | +${crit.requiredAdditionalDemForceKn.toFixed(0)} kN/m wedge force`
                        : ''}
                    </span>
                  )}
                </div>

                {crit.needsAction && rec && (
                  <button
                    type="button"
                    onClick={handleApplyRecommendedSupport}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                    title="Apply the solver-verified required support configuration to this face round and re-run FEM/DEM"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Apply Recommended Support &amp; Re-Run</span>
                  </button>
                )}
              </div>

              <div className="p-3 space-y-3">
                {/* Calculated Criticality / Verification Reasons */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {crit.reasons.map((rsn, idx) => (
                    <div
                      key={`${rsn.code}-${idx}`}
                      className={`rounded-lg p-2.5 border bg-white shadow-xs ${
                        rsn.severity === 'CRITICAL'
                          ? 'border-rose-300'
                          : rsn.severity === 'MODERATE'
                          ? 'border-amber-300'
                          : 'border-emerald-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-[11.5px] font-black text-slate-900 leading-snug">
                          {rsn.title}
                        </span>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                            rsn.severity === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : rsn.severity === 'MODERATE'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          }`}
                        >
                          {rsn.severity}
                        </span>
                      </div>
                      <div className="px-2 py-1 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-900 mb-1.5 break-words">
                        {rsn.calculatedFormula}
                      </div>
                      <p className="text-[11px] text-slate-700 leading-relaxed">
                        {rsn.explanation}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Solver-Verified Recommended Required Support Plan */}
                {crit.needsAction && rec && (
                  <div className="rounded-xl border-2 border-emerald-400 bg-white overflow-hidden shadow-xs">
                    <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span className="text-[11.5px] font-black uppercase tracking-wide text-emerald-950">
                          Recommended Support to Achieve FoS ≥ {rec.targetFos.toFixed(2)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-black ${
                            rec.achievesTargetFos
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          Predicted FoS_FEM={rec.verifiedFemFos.toFixed(2)}
                          {rec.verifiedDemFos !== null
                            ? ` | FoS_DEM=${rec.verifiedDemFos.toFixed(2)}`
                            : ''}
                          {' | '}Crn={rec.verifiedCrownDispMm.toFixed(2)} mm | d_p=
                          {rec.verifiedPlasticDepthM.toFixed(2)} m | p_i=
                          {rec.verifiedTotalPressureMpa.toFixed(3)} MPa
                        </span>
                      </div>
                    </div>
                    <div className="px-3 py-2 text-[11px] text-slate-700 bg-slate-50/70 border-b border-slate-200">
                      <strong className="text-slate-900">Solver Verification:</strong>{' '}
                      {rec.verificationNote}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
                            <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                              Support Element
                            </th>
                            <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                              Current Configured
                            </th>
                            <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                              Recommended Required Spec
                            </th>
                            <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                              Calculated Engineering Reason
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {rec.changesList.map((chg, ci) => (
                            <tr key={ci} className="hover:bg-emerald-50/40">
                              <td className="py-1.5 px-2.5 font-black text-slate-900 whitespace-nowrap">
                                {chg.element}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono text-[10.5px] text-slate-600">
                                {chg.currentSpec}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono text-[10.5px] font-black text-emerald-800">
                                {chg.recommendedSpec}
                              </td>
                              <td className="py-1.5 px-2.5 text-slate-700">
                                {chg.engineeringReason}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* =====================================================================
            4-PILLAR DETAILED ENGINEERING CALCULATION, MODELING, SUPPORT RELATION & VERIFICATION REPORT
           ===================================================================== */}
        {(() => {
          const diag = analysisResult.detailedEngineeringReport;
          const showInput = diagReportTab === 'all' || diagReportTab === 'input';
          const showModel = diagReportTab === 'all' || diagReportTab === 'modeling';
          const showSupport = diagReportTab === 'all' || diagReportTab === 'support';
          const showVerify = diagReportTab === 'all' || diagReportTab === 'verify';
          const passCount = diag.verificationChecks.filter((v) => v.status === 'PASS').length;
          const failCount = diag.verificationChecks.filter((v) => v.status === 'FAIL').length;

          return (
            <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm">
              <div className="px-3.5 py-2.5 bg-slate-900 text-white border-b border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-black uppercase tracking-wider">
                    Detailed FEM &amp; DEM Calculation, Modeling, Support Relation &amp; Verification Report
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black font-mono ${
                      failCount > 0
                        ? 'bg-rose-500 text-white'
                        : passCount === diag.verificationChecks.length
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {passCount}/{diag.verificationChecks.length} VERIFIED PASS
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'All Report Sections'],
                      ['input', '1. Input Calc (6)'],
                      ['modeling', '2. Numerical Model (3)'],
                      ['support', '3. Support Relation (6)'],
                      ['verify', '4. Verification (6)'],
                    ] as const
                  ).map(([tKey, tLabel]) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => {
                        setDiagReportTab(tKey);
                        setIsDetailedReportExpanded(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer transition-all ${
                        diagReportTab === tKey
                          ? 'bg-cyan-400 text-slate-950 shadow-xs'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setIsDetailedReportExpanded((p) => !p)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer border border-slate-700"
                  >
                    {isDetailedReportExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Collapse</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Expand</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isDetailedReportExpanded && (
                <div className="p-3.5 space-y-4 bg-slate-50/70">
                  {/* PILLAR 1: HOW INPUTS ARE CALCULATED FROM LOGGED GEOLOGY */}
                  {showInput && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                        <Calculator className="w-4 h-4 text-sky-700" />
                        <span>
                          1. How Input Parameters Are Calculated (Empirical Formulas + Logged Face Data)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                        {diag.inputDerivationSteps.map((st) => (
                          <div
                            key={st.stepNumber}
                            className="rounded-lg border border-slate-300 bg-white p-2.5 shadow-xs space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11.5px] font-black text-slate-900">
                                Step {st.stepNumber}: {st.title}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300 font-mono text-[9.5px] font-black shrink-0">
                                {st.outputSummary}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-slate-600">
                              <strong className="text-slate-800">Logged Basis:</strong>{' '}
                              {st.loggedBasis}
                            </div>
                            <div className="px-2 py-1 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-900">
                              <div>{st.formula}</div>
                              <div className="text-sky-800 font-bold mt-0.5">
                                ⇒ {st.substitutedCalc}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PILLAR 2: HOW NUMERICAL MODELING IS EXECUTED */}
                  {showModel && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                        <Cpu className="w-4 h-4 text-indigo-700" />
                        <span>
                          2. How Numerical Modeling Is Done (2D CST FEM + Goodman–Shi DEM + Ground–Support Equilibrium)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                        {diag.numericalModelingSteps.map((ms, mIdx) => (
                          <div
                            key={mIdx}
                            className="rounded-lg border border-indigo-200 bg-white p-2.5 shadow-xs flex flex-col justify-between gap-1.5"
                          >
                            <div className="space-y-1">
                              <div className="text-[11.5px] font-black text-indigo-950 leading-snug">
                                {ms.stageName}
                              </div>
                              <div className="text-[10px] font-bold text-indigo-700">
                                {ms.solverMethod}
                              </div>
                              <div className="px-2 py-1 rounded bg-indigo-50/70 border border-indigo-200 font-mono text-[10px] text-slate-900">
                                {ms.liveConfiguration}
                              </div>
                              <p className="text-[10.5px] text-slate-700 leading-relaxed">
                                {ms.mathematicalLaw}
                              </p>
                            </div>
                            <div className="px-2 py-1 rounded bg-slate-900 text-cyan-200 font-mono text-[10px] font-bold">
                              {ms.computedOutcome}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PILLAR 3: HOW EACH SUPPORT RELATES TO AFTER-SUPPORT FEM & DEM */}
                  {showSupport && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                        <Layers className="w-4 h-4 text-emerald-700" />
                        <span>
                          3. How Each Support System Relates to After-Support Analysis (FEM Continuum &amp; DEM Key Blocks)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                        {diag.supportRelations.map((sr) => (
                          <div
                            key={sr.key}
                            className={`rounded-lg border p-2.5 shadow-xs space-y-1.5 ${
                              sr.active
                                ? 'bg-white border-emerald-400'
                                : 'bg-slate-100/80 border-slate-300 opacity-85'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[11.5px] font-black text-slate-900">
                                  {sr.name}
                                </div>
                                <div className="text-[10.5px] text-slate-700 font-medium">
                                  {sr.specSummary}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[9.5px] font-black uppercase shrink-0 ${
                                  sr.active
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-400'
                                    : 'bg-slate-200 text-slate-600 border border-slate-300'
                                }`}
                              >
                                {sr.active ? 'ACTIVE IN MODEL' : 'INACTIVE'}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                              <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200">
                                <span className="text-slate-500 block text-[9px]">Pressure p_i</span>
                                <strong className="text-slate-900">{sr.pressureLabel}</strong>
                              </div>
                              <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200">
                                <span className="text-slate-500 block text-[9px]">Stiffness k_s</span>
                                <strong className="text-slate-900">{sr.stiffnessLabel}</strong>
                              </div>
                              <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200">
                                <span className="text-slate-500 block text-[9px]">DEM Wedge</span>
                                <strong className="text-slate-900">{sr.demContributionLabel}</strong>
                              </div>
                            </div>

                            <div className="px-2 py-1 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-900">
                              {sr.calculationFormula}
                            </div>
                            <div className="text-[10.5px] text-slate-700 space-y-0.5">
                              <div>
                                <strong className="text-sky-900">FEM Coupling:</strong>{' '}
                                {sr.femMechanism}
                              </div>
                              <div>
                                <strong className="text-emerald-900">DEM Coupling:</strong>{' '}
                                {sr.demMechanism}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PILLAR 4: HOW IT IS VERIFIED */}
                  {showVerify && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
                        <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                        <span>
                          4. Automated Engineering Verification Checklist (How Outputs Are Verified)
                        </span>
                      </div>
                      <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
                              <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                                Verification Criterion
                              </th>
                              <th className="py-1.5 px-2.5 font-black uppercase text-[10px] text-center">
                                Status
                              </th>
                              <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                                Measured Solver Value
                              </th>
                              <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                                Target Standard
                              </th>
                              <th className="py-1.5 px-2.5 font-black uppercase text-[10px]">
                                Verification Method
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {diag.verificationChecks.map((vc) => (
                              <tr key={vc.id} className="hover:bg-slate-50">
                                <td className="py-1.5 px-2.5 font-black text-slate-900">
                                  {vc.criterion}
                                </td>
                                <td className="py-1.5 px-2.5 text-center">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[9.5px] font-black uppercase ${
                                      vc.status === 'PASS'
                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-400'
                                        : vc.status === 'WARN'
                                        ? 'bg-amber-100 text-amber-900 border border-amber-400'
                                        : 'bg-rose-100 text-rose-900 border border-rose-400'
                                    }`}
                                  >
                                    {vc.status}
                                  </span>
                                </td>
                                <td className="py-1.5 px-2.5 font-mono text-[10.5px] font-bold text-slate-900">
                                  {vc.measuredValue}
                                </td>
                                <td className="py-1.5 px-2.5 font-mono text-[10.5px] text-slate-700">
                                  {vc.targetCriterion}
                                </td>
                                <td className="py-1.5 px-2.5 text-slate-600">
                                  {vc.verificationMethod}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* High-Contrast Light-Themed Parameters & Reference Values Section */}
        <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-700" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                Geotechnical Parameters &amp; Common Reference Values ({analysisResult.dominantLithology} •{' '}
                {analysisResult.weatheringGrade})
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                {analysisResult.estimatedParametersCount} ESTIMATED / REFERENCE
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['ALL', 'All (20)'],
                  ['stress_hydraulic', 'Stress & Water'],
                  ['intact_rock', 'Intact Rock'],
                  ['rock_mass_fem', 'Rock Mass (FEM)'],
                  ['joint_dem', 'Joints (DEM)'],
                ] as const
              ).map(([catKey, catLabel]) => (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => {
                    setSelectedParamCategory(catKey);
                    setIsParametersSectionExpanded(true);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer transition-all ${
                    selectedParamCategory === catKey
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                  }`}
                >
                  {catLabel}
                </button>
              ))}

              <button
                type="button"
                onClick={handleApplyAllLoggedReferenceValues}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10.5px] font-black flex items-center gap-1 cursor-pointer shadow-xs"
                title="Reset any manual overrides and apply all 20 logged-data reference values"
              >
                <Sparkles className="w-3 h-3" />
                <span>Apply Logged Ref</span>
              </button>

              <button
                type="button"
                onClick={handleResetAllOverrides}
                className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => setIsParametersSectionExpanded((prev) => !prev)}
                className="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300 text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
              >
                {isParametersSectionExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Show</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isParametersSectionExpanded && (
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50/60">
              {filteredParameters.map((param) => {
                const lStyle = LIGHT_PROVENANCE_STYLE_MAP[param.provenance];
                const isOverridden = param.provenance === 'ENGINEER_OVERRIDE';
                return (
                  <div
                    key={param.key}
                    className={`rounded-xl p-2.5 border-2 ${lStyle.cardBg} ${lStyle.cardBorder} shadow-sm flex flex-col justify-between gap-1.5`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-black text-slate-900 leading-tight">
                          {param.label}{' '}
                          <span className="text-sky-700 font-mono">({param.symbol})</span>
                        </div>
                        <span
                          className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase border ${lStyle.badgeBg} ${lStyle.badgeText} ${lStyle.badgeBorder}`}
                        >
                          {param.provenanceBadge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          step="any"
                          value={
                            femDemCfg.parameterOverrides?.[param.key] !== undefined
                              ? femDemCfg.parameterOverrides[param.key]
                              : param.value
                          }
                          onChange={(e) => handleOverrideParameter(param.key, e.target.value)}
                          className={`w-20 px-2 py-1 rounded-lg bg-white border-2 text-xs font-mono font-black text-right focus:outline-none ${
                            isOverridden
                              ? 'border-violet-600 text-violet-950 bg-violet-50'
                              : 'border-slate-400 text-slate-950 focus:border-sky-600'
                          }`}
                        />
                        <span className="text-[10.5px] font-mono font-bold text-slate-700">
                          {param.unit}
                        </span>
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-700 font-mono font-semibold flex items-center justify-between border-t border-slate-200/80 pt-1">
                      <span>Range: {param.applicableRange}</span>
                      <span className="flex items-center gap-1">
                        <span>
                          Logged Ref: {param.defaultReferenceValue} {param.unit}
                        </span>
                        {isOverridden && (
                          <button
                            type="button"
                            onClick={() => handleUseLoggedReferenceForParam(param.key)}
                            className="px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-400 text-[9px] font-black cursor-pointer"
                            title="Restore Logged-Data Reference Value"
                          >
                            Use Ref
                          </button>
                        )}
                      </span>
                    </div>
                    <div
                      className="text-[10px] text-slate-600 font-medium truncate"
                      title={param.referenceSource}
                    >
                      Basis: {param.referenceSource}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* HIGH-CONTRAST LIGHT-THEMED PARAMETERS MODAL (When opened via Top Bar "Parameters" Button) */}
      {isParametersModalOpen && (
        <div
          onClick={() => setIsParametersModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full max-h-[88vh] bg-white text-slate-900 border-2 border-slate-300 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider">
                  Geotechnical Parameters &amp; Common Reference Values ({analysisResult.dominantLithology})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyAllLoggedReferenceValues}
                  className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Apply Logged Reference Values</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAllOverrides}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Overrides</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsParametersModalOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['ALL', 'All Parameters (20)'],
                    ['stress_hydraulic', 'Stress & Water'],
                    ['intact_rock', 'Intact Rock'],
                    ['rock_mass_fem', 'Rock Mass (FEM)'],
                    ['joint_dem', 'Joints (DEM)'],
                  ] as const
                ).map(([catKey, catLabel]) => (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setSelectedParamCategory(catKey)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                      selectedParamCategory === catKey
                        ? 'bg-slate-900 text-white shadow'
                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-emerald-950 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-md font-bold">
                Synthesized from Area-Weighted Logged Lithology ({analysisResult.loggedReferenceBasis.lithologyShares.map((s) => `${s.rockName} ${s.weightPct}%`).join(' + ')}) &amp; Joint Features
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50">
              {filteredParameters.map((param) => {
                const lStyle = LIGHT_PROVENANCE_STYLE_MAP[param.provenance];
                const isOverridden = param.provenance === 'ENGINEER_OVERRIDE';
                return (
                  <div
                    key={param.key}
                    className={`rounded-xl p-3 border-2 ${lStyle.cardBg} ${lStyle.cardBorder} shadow-sm flex flex-col justify-between gap-2`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-slate-900">
                          {param.label}{' '}
                          <span className="text-sky-700 font-mono">({param.symbol})</span>
                        </div>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded text-[9.5px] font-black uppercase border ${lStyle.badgeBg} ${lStyle.badgeText} ${lStyle.badgeBorder}`}
                        >
                          {param.provenanceBadge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          step="any"
                          value={
                            femDemCfg.parameterOverrides?.[param.key] !== undefined
                              ? femDemCfg.parameterOverrides[param.key]
                              : param.value
                          }
                          onChange={(e) => handleOverrideParameter(param.key, e.target.value)}
                          className={`w-24 px-2.5 py-1 rounded-lg bg-white border-2 text-xs font-mono font-black text-right ${
                            isOverridden
                              ? 'border-violet-600 text-violet-950 bg-violet-50'
                              : 'border-slate-400 text-slate-950'
                          }`}
                        />
                        <span className="text-xs font-mono font-bold text-slate-700">
                          {param.unit}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-800 font-mono font-semibold flex items-center justify-between border-t border-slate-200 pt-1.5">
                      <span>Valid Range: {param.applicableRange}</span>
                      <span className="flex items-center gap-1.5">
                        <span>
                          Logged Ref: {param.defaultReferenceValue} {param.unit}
                        </span>
                        {isOverridden && (
                          <button
                            type="button"
                            onClick={() => handleUseLoggedReferenceForParam(param.key)}
                            className="px-2 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-400 text-[10px] font-black cursor-pointer"
                          >
                            Use Logged Ref
                          </button>
                        )}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      <strong>Logged Derivation Basis:</strong> {param.referenceSource}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STANDALONE REPORT PREVIEW & EXPORT MODAL */}
      {isStandaloneReportOpen && (
        <div
          onClick={() => setIsStandaloneReportOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full max-h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  Standalone FEM &amp; DEM Geotechnical Analysis Report —{' '}
                  {analysisResult.chainageLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportStandaloneFemDemWordReport(analysisResult, activeRound)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Word (.DOC)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const DPI_SCALE = 2.0;
                    const W = 1240;
                    const H = 1754;
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.round(W * DPI_SCALE);
                    canvas.height = Math.round(H * DPI_SCALE);
                    const ctx = canvas.getContext('2d')!;
                    ctx.scale(DPI_SCALE, DPI_SCALE);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, W, H);
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(28, 28, W - 56, H - 56);

                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(36, 36, W - 72, 68);
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 20px Arial, sans-serif';
                    ctx.fillText(
                      'ESWA GEOLOGICAL MAPPER — STANDALONE FEM & DEM ANALYSIS REPORT',
                      54,
                      66
                    );
                    ctx.font = 'bold 13px monospace';
                    ctx.fillStyle = '#bae6fd';
                    ctx.fillText(
                      `Project: ${analysisResult.projectName}  |  Location: ${analysisResult.locationName}  |  Section: ${analysisResult.chainageLabel}  |  Profile: ${analysisResult.excavationShapeLabel}`,
                      54,
                      90
                    );

                    let y = 126;
                    const drawBoxRow = (label: string, value: string, h = 44) => {
                      ctx.strokeStyle = '#0f172a';
                      ctx.lineWidth = 1.5;
                      ctx.strokeRect(36, y, W - 72, h);
                      ctx.beginPath();
                      ctx.moveTo(340, y);
                      ctx.lineTo(340, y + h);
                      ctx.stroke();
                      ctx.fillStyle = '#0f172a';
                      ctx.font = 'bold 13px Arial, sans-serif';
                      ctx.fillText(label, 48, y + h * 0.62);
                      ctx.font = '13px monospace';
                      ctx.fillText(value.slice(0, 108), 354, y + h * 0.62);
                      y += h;
                    };

                    drawBoxRow(
                      'Rock Mass Classifications',
                      `Q = ${analysisResult.qValue ?? 'N/A'} (${analysisResult.qClass}) | RMR89 = ${analysisResult.rmrValue ?? 'N/A'} | GSI = ${analysisResult.gsiValue ?? 'N/A'}`
                    );
                    drawBoxRow(
                      'In-Situ Stress & Lithology',
                      `sv = ${analysisResult.inSituVerticalStressMpa} MPa, sh = ${analysisResult.inSituHorizontalStressMpa} MPa | ${analysisResult.dominantLithology} (${analysisResult.weatheringGrade})`
                    );
                    drawBoxRow(
                      'Before Support (pi = 0 MPa)',
                      analysisResult.prerequisites.isBeforeAnalysisReady
                        ? `Crn=${analysisResult.femBefore.crownDisplacementMm.toFixed(2)}mm | Wall=${analysisResult.femBefore.sidewallDisplacementMm.toFixed(2)}mm (${analysisResult.femBefore.tunnelConvergencePct.toFixed(2)}%) | Inv=${analysisResult.femBefore.invertHeaveMm.toFixed(2)}mm | dp=${analysisResult.femBefore.plasticZoneDepthMeters.toFixed(2)}m | FoS(FEM)=${analysisResult.femBefore.continuumFactorOfSafety.toFixed(2)}${analysisResult.demKeyBlocks.length > 0 ? ` | DEM=${analysisResult.minBlockFosBefore.toFixed(2)}` : ''}`
                        : 'Prerequisite Geotechnical Data Incomplete'
                    );
                    drawBoxRow(
                      `After Support (λ=${(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)}, pi=${analysisResult.femAfter.internalSupportPressureMpa.toFixed(3)} MPa)`,
                      analysisResult.supportBreakdown.isSupportConfirmedInstalled
                        ? `Crn=${analysisResult.femAfter.crownDisplacementMm.toFixed(2)}mm | Wall=${analysisResult.femAfter.sidewallDisplacementMm.toFixed(2)}mm (${analysisResult.femAfter.tunnelConvergencePct.toFixed(2)}%) | Inv=${analysisResult.femAfter.invertHeaveMm.toFixed(2)}mm | dp=${analysisResult.femAfter.plasticZoneDepthMeters.toFixed(2)}m | FoS(FEM)=${analysisResult.femAfter.continuumFactorOfSafety.toFixed(2)}${analysisResult.demKeyBlocks.length > 0 ? ` | DEM=${analysisResult.minBlockFosAfter.toFixed(2)}` : ''}`
                        : 'Not Simulated — No Support System Configured'
                    );
                    drawBoxRow(
                      'Installed ESWA Support',
                      analysisResult.supportBreakdown.activeSystemsSummary.join(' + ') || 'Unreinforced'
                    );
                    drawBoxRow(
                      'Coupled FEM/DEM Status',
                      analysisResult.combinedInteraction.combinedStabilityStatusAfter
                    );

                    y += 18;
                    ctx.fillStyle = '#f1f5f9';
                    ctx.fillRect(36, y, W - 72, 34);
                    ctx.strokeRect(36, y, W - 72, 34);
                    ctx.fillStyle = '#0f172a';
                    ctx.font = 'bold 14px Arial, sans-serif';
                    ctx.fillText(
                      `DEM KEY-BLOCK & WEDGE LIMIT-EQUILIBRIUM BREAKDOWN (${analysisResult.demKeyBlocks.length} Wedges)`,
                      48,
                      y + 22
                    );
                    y += 34;

                    if (analysisResult.demKeyBlocks.length === 0) {
                      ctx.strokeRect(36, y, W - 72, 36);
                      ctx.font = 'italic 13px Arial, sans-serif';
                      ctx.fillText(
                        'No multi-set joint wedges formed — stability governed by continuum FEM stress redistribution.',
                        48,
                        y + 23
                      );
                      y += 36;
                    } else {
                      analysisResult.demKeyBlocks.slice(0, 14).forEach((b) => {
                        drawBoxRow(
                          `${b.label} (${b.controllingSets.join('×')})`,
                          `${b.failureMode} | Apex ${b.apexDepthMeters.toFixed(2)}m | Wt ${b.weightKnPerM.toFixed(0)} kN/m | FoS: ${b.fosBefore.toFixed(2)} -> ${b.fosAfter.toFixed(2)} (${b.statusAfter})`,
                          36
                        );
                      });
                    }

                    y += 18;
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(36, y, W - 72, 32);
                    ctx.strokeRect(36, y, W - 72, 32);
                    ctx.fillStyle = '#0f172a';
                    ctx.font = 'bold 13px Arial, sans-serif';
                    ctx.fillText(
                      `CRITICALITY DIAGNOSIS (${analysisResult.detailedEngineeringReport.criticalityDiagnosis.overallStatus}) & VERIFICATION SUMMARY`,
                      48,
                      y + 21
                    );
                    y += 32;
                    ctx.font = '12px Arial, sans-serif';
                    analysisResult.detailedEngineeringReport.criticalityDiagnosis.reasons
                      .slice(0, 5)
                      .forEach((r) => {
                        if (y < H - 140) {
                          ctx.fillStyle = r.severity === 'CRITICAL' ? '#be123c' : r.severity === 'MODERATE' ? '#b45309' : '#047857';
                          ctx.font = 'bold 12px Arial, sans-serif';
                          ctx.fillText(`[${r.severity}] ${r.title.slice(0, 96)}`, 48, y + 18);
                          y += 18;
                          ctx.fillStyle = '#0f172a';
                          ctx.font = '11px monospace';
                          ctx.fillText(`  Formula: ${r.calculatedFormula.slice(0, 120)}`, 48, y + 15);
                          y += 20;
                        }
                      });
                    const recPdf = analysisResult.detailedEngineeringReport.recommendedSupport;
                    if (recPdf && y < H - 100) {
                      ctx.fillStyle = '#047857';
                      ctx.font = 'bold 12.5px Arial, sans-serif';
                      ctx.fillText(
                        `RECOMMENDED SUPPORT TO ACHIEVE FoS >= 1.50 (Predicted FoS_FEM=${recPdf.verifiedFemFos.toFixed(2)}${recPdf.verifiedDemFos !== null ? `, FoS_DEM=${recPdf.verifiedDemFos.toFixed(2)}` : ''}):`,
                        48,
                        y + 18
                      );
                      y += 20;
                      ctx.fillStyle = '#0f172a';
                      ctx.font = '11.5px Arial, sans-serif';
                      ctx.fillText(`  ${recPdf.summaryLabel.slice(0, 122)}`, 48, y + 16);
                      y += 22;
                    }
                    analysisResult.combinedInteraction.engineeringSynthesis.slice(0, 4).forEach((line) => {
                      if (y < H - 60) {
                        ctx.fillStyle = '#334155';
                        ctx.font = '11px Arial, sans-serif';
                        ctx.fillText(`• ${line.slice(0, 126)}`, 48, y + 16);
                        y += 19;
                      }
                    });

                    const cleanChain = analysisResult.chainageLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
                    exportCanvasesAsPdfDocument(
                      [canvas],
                      `ESWA_FEM_DEM_Analysis_${cleanChain}.pdf`,
                      'portrait',
                      'A4'
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF (.pdf)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStandaloneReportOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 bg-white text-slate-900 space-y-4 text-xs">
              <div className="border-b-2 border-slate-900 pb-2 flex items-start justify-between">
                <div>
                  <h2 className="text-base font-black uppercase text-slate-900">
                    ESWA GEOLOGICAL MAPPER — FEM &amp; DEM GEOTECHNICAL ANALYSIS REPORT
                  </h2>
                  <p className="text-xs text-slate-600 font-mono">
                    Project: {analysisResult.projectName} | Location: {analysisResult.locationName}{' '}
                    | Section: {analysisResult.chainageLabel} | Profile: {analysisResult.excavationShapeLabel}
                  </p>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-700">
                  <div>Mode: {activeMode.toUpperCase()}</div>
                  <div>
                    Q={analysisResult.qValue ?? 'Not Assessed'} | RMR=
                    {analysisResult.rmrValue ?? 'Not Assessed'} | GSI=
                    {analysisResult.gsiValue ?? 'Not Assessed'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-100 p-3 rounded-lg border border-slate-300">
                <div>
                  <div className="font-black uppercase text-[10px] text-slate-600">
                    Before Support (Unreinforced)
                  </div>
                  {!analysisResult.prerequisites.isBeforeAnalysisReady ? (
                    <div className="font-mono mt-1 text-rose-700 font-bold">
                      Prerequisite Geotechnical Data Incomplete
                    </div>
                  ) : (
                    <>
                      <div className="font-mono mt-1">
                        Crown: <strong>{analysisResult.femBefore.crownDisplacementMm.toFixed(2)} mm</strong> | Wall:{' '}
                        <strong>{analysisResult.femBefore.sidewallDisplacementMm.toFixed(2)} mm</strong> (
                        {analysisResult.femBefore.tunnelConvergencePct.toFixed(2)}%) | Inv:{' '}
                        <strong>{analysisResult.femBefore.invertHeaveMm.toFixed(2)} mm</strong>
                      </div>
                      <div className="font-mono">
                        Yield Depth: <strong>{analysisResult.femBefore.plasticZoneDepthMeters.toFixed(2)} m</strong> |
                        FoS (FEM):{' '}
                        <strong>{analysisResult.femBefore.continuumFactorOfSafety.toFixed(2)}</strong> | FoS
                        (DEM):{' '}
                        <strong>
                          {analysisResult.demKeyBlocks.length > 0
                            ? analysisResult.minBlockFosBefore.toFixed(2)
                            : 'N/A'}
                        </strong>
                      </div>
                    </>
                  )}
                </div>
                <div>
                  <div className="font-black uppercase text-[10px] text-slate-600">
                    After Support (λ = {(analysisResult.relaxationFactorLambda ?? 0.4).toFixed(2)}, pi ={' '}
                    {analysisResult.femAfter.internalSupportPressureMpa.toFixed(3)} MPa)
                  </div>
                  {!analysisResult.supportBreakdown.isSupportConfirmedInstalled ? (
                    <div className="font-mono mt-1 text-amber-800 font-bold">
                      Not Simulated — No Support System Configured
                    </div>
                  ) : (
                    <>
                      <div className="font-mono mt-1">
                        Crown: <strong>{analysisResult.femAfter.crownDisplacementMm.toFixed(2)} mm</strong> | Wall:{' '}
                        <strong>{analysisResult.femAfter.sidewallDisplacementMm.toFixed(2)} mm</strong> (
                        {analysisResult.femAfter.tunnelConvergencePct.toFixed(2)}%) | Inv:{' '}
                        <strong>{analysisResult.femAfter.invertHeaveMm.toFixed(2)} mm</strong>
                      </div>
                      <div className="font-mono">
                        Yield Depth: <strong>{analysisResult.femAfter.plasticZoneDepthMeters.toFixed(2)} m</strong> |
                        FoS (FEM):{' '}
                        <strong>{analysisResult.femAfter.continuumFactorOfSafety.toFixed(2)}</strong> | FoS
                        (DEM):{' '}
                        <strong>
                          {analysisResult.demKeyBlocks.length > 0
                            ? analysisResult.minBlockFosAfter.toFixed(2)
                            : 'N/A'}
                        </strong>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Detailed Breakdown Summary inside Standalone Report Modal */}
              <div className="space-y-3 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black uppercase text-slate-900 text-xs">
                    Criticality Reasons, Support Recommendation &amp; Verification Preview
                  </h3>
                  <span className="font-mono text-[10.5px] font-bold text-slate-600">
                    Full tables export into Word (.DOC) &amp; PDF
                  </span>
                </div>

                {analysisResult.detailedEngineeringReport.criticalityDiagnosis.reasons.map(
                  (r, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1"
                    >
                      <div className="font-black text-slate-900">
                        [{r.severity}] {r.title}
                      </div>
                      <div className="font-mono text-[10.5px] text-sky-900">
                        {r.calculatedFormula}
                      </div>
                      <div className="text-slate-700">{r.explanation}</div>
                    </div>
                  )
                )}

                {analysisResult.detailedEngineeringReport.recommendedSupport && (
                  <div className="p-2.5 rounded-lg border-2 border-emerald-400 bg-emerald-50/70 space-y-1">
                    <div className="font-black text-emerald-950 uppercase">
                      Recommended Required Support Plan (Predicted FoS_FEM ={' '}
                      {analysisResult.detailedEngineeringReport.recommendedSupport.verifiedFemFos.toFixed(
                        2
                      )}
                      {analysisResult.detailedEngineeringReport.recommendedSupport.verifiedDemFos !==
                      null
                        ? ` | FoS_DEM = ${analysisResult.detailedEngineeringReport.recommendedSupport.verifiedDemFos.toFixed(
                            2
                          )}`
                        : ''}
                      )
                    </div>
                    <div className="font-mono text-[10.5px] text-emerald-900">
                      {analysisResult.detailedEngineeringReport.recommendedSupport.summaryLabel}
                    </div>
                    <div className="text-slate-700">
                      {
                        analysisResult.detailedEngineeringReport.recommendedSupport
                          .verificationNote
                      }
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const FieldFemDemReportEmbedSection: React.FC<{
  activeProject: FieldProjectItem;
  activeLocation: FieldTunnelLocationItem;
  activeRound: FieldExcavationRound;
  mappingDomain?: MappingDomainType;
  surfaceParams?: SurfaceGeometryParameters;
}> = ({
  activeProject,
  activeLocation,
  activeRound,
  mappingDomain = 'TUNNEL',
  surfaceParams,
}) => {
  const [result, setResult] = useState<CompleteFemDemAnalysisResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        if (cancelled) return;
        const next = runCompleteFemDemAnalysis(
          activeProject,
          activeLocation,
          activeRound,
          mappingDomain,
          surfaceParams
        );
        if (!cancelled) setResult(next);
      }, 16);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [activeProject, activeLocation, activeRound, mappingDomain, surfaceParams]);

  if (!result) {
    return (
      <div className="w-full border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 flex items-center gap-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 shrink-0" />
        <span>Loading FEM &amp; DEM stability summary...</span>
      </div>
    );
  }

  return (
    <table className="w-full border-collapse border-2 border-cyan-900 text-[10px] bg-white">
      <thead>
        <tr className="bg-cyan-50">
          <th
            colSpan={4}
            className="border border-slate-900 bg-cyan-50 py-1 px-2 text-left font-black uppercase text-slate-950"
          >
            7. INTEGRATED FEM &amp; DEM NUMERICAL STABILITY SUMMARY — {result.excavationShapeLabel} (R_eq = {result.equivalentRadiusM.toFixed(2)}m)
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th className="border border-slate-900 bg-slate-50 px-2 py-1 text-left w-[24%]">
            Before Support (pi = 0 MPa)
          </th>
          <td className="border border-slate-900 px-2 py-1 font-mono w-[26%]">
            Crown = {result.femBefore.crownDisplacementMm.toFixed(2)} mm | Wall ={' '}
            {result.femBefore.sidewallDisplacementMm.toFixed(2)} mm (
            {result.femBefore.tunnelConvergencePct.toFixed(2)}%) | Inv ={' '}
            {result.femBefore.invertHeaveMm.toFixed(2)} mm | dp ={' '}
            {result.femBefore.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) ={' '}
            {result.femBefore.continuumFactorOfSafety.toFixed(2)}
            {result.demKeyBlocks.length > 0
              ? ` | FoS(DEM) = ${result.minBlockFosBefore.toFixed(2)}`
              : ''}
          </td>
          <th className="border border-slate-900 bg-slate-50 px-2 py-1 text-left w-[24%]">
            After Support (λ = {(result.relaxationFactorLambda ?? 0.4).toFixed(2)}, pi ={' '}
            {result.femAfter.internalSupportPressureMpa.toFixed(3)} MPa)
          </th>
          <td className="border border-slate-900 px-2 py-1 font-mono font-bold w-[26%]">
            {result.supportBreakdown.isSupportConfirmedInstalled ? (
              <>
                Crown = {result.femAfter.crownDisplacementMm.toFixed(2)} mm | Wall ={' '}
                {result.femAfter.sidewallDisplacementMm.toFixed(2)} mm (
                {result.femAfter.tunnelConvergencePct.toFixed(2)}%) | Inv ={' '}
                {result.femAfter.invertHeaveMm.toFixed(2)} mm | dp ={' '}
                {result.femAfter.plasticZoneDepthMeters.toFixed(2)} m | FoS(FEM) ={' '}
                {result.femAfter.continuumFactorOfSafety.toFixed(2)}
                {result.demKeyBlocks.length > 0
                  ? ` | FoS(DEM) = ${result.minBlockFosAfter.toFixed(2)}`
                  : ''}
              </>
            ) : (
              'Not Applicable — No Support System Installed'
            )}
          </td>
        </tr>
        <tr>
          <th className="border border-slate-900 bg-slate-50 px-2 py-1 text-left">
            Installed ESWA Support &amp; Reference Basis
          </th>
          <td colSpan={3} className="border border-slate-900 px-2 py-1">
            <strong>Profile:</strong> {result.excavationShapeLabel} | <strong>Support:</strong>{' '}
            {result.supportBreakdown.activeSystemsSummary.join(' + ') || 'Unreinforced'} |{' '}
            <strong>Status:</strong> {result.combinedInteraction.combinedStabilityStatusAfter} |{' '}
            <strong>DEM Wedges:</strong> {result.demKeyBlocks.length} ({result.demKeyBlocks.filter((b) => b.fosAfter >= 1.5).length} safe) |{' '}
            {result.estimatedParametersCount} reference parameters for {result.dominantLithology}, {result.weatheringGrade}.
          </td>
        </tr>
      </tbody>
    </table>
  );
};
