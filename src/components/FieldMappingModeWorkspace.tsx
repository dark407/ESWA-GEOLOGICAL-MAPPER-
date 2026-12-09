import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  BookmarkCheck,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Columns,
  Compass,
  Crosshair,
  Database,
  Droplets,
  Eraser,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  Paintbrush,
  Pencil,
  Pickaxe,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Undo2,
  X,
  Zap,
  Ruler,
} from 'lucide-react';
import { IndustryMode, JointSet, SurfaceType, LithologyRegion, Point2D, LithologyPatternType } from '../types/tunnel';
import { AdvancedGeologicalAnalysisModal } from './AdvancedGeologicalAnalysisModal';
import { MiningStopeFaceInspectorModal } from './MiningStopeFaceInspectorModal';
import { TbmShieldInspectorModal } from './TbmShieldInspectorModal';
import { ReportHeaderLogoBox } from './UniversalLogoAndSignatureAdjuster';
import { FreePlaneDraftState, NatmJoint3DInspectorModal, NatmReflectProjectedCutsPayload } from './NatmJoint3DInspectorModal';
import { TunnelMonitoringModal } from './TunnelMonitoringModal';
import {
  buildCanonicalProjectedCutTracesForRound,
  computeLinkedCrossPanelContinuationCandidates,
  constructJointPlane,
  isDipDirectionInwardForPanel,
  isStrikeMeasuredOnPanel,
  LinkedPanelContinuationCandidate,
  PanelBoxesMap,
  TunnelSpatialGeometry,
} from '../engine/joint3DInspectorEngine';
import {
  seedHimalayanTunnelFieldSample,
  seedHimalayanShaftFieldSample,
  seedHimalayanSurfaceFieldSample,
} from '../engine/himalayanSampleDataEngine';
import {
  computeVerticalShaftCircumferenceBreakdown,
  getActiveVerticalShaftPanels,
  isVerticalShaftCenterMedianPanel,
  normalizeVerticalShaftCenterMedianStatus,
  normalizeVerticalShaftHalfSide,
} from '../engine/verticalShaftEngine';
import {
  addAndRememberCustomRock,
  autoComputeOrientationFromPlot,
  buildDipSurfaceOutlineAndCentroid,
  buildDipSurfacePolygonWithOutlineSnap,
  buildSmoothSvgPath,
  computeBandOrientedPolygon,
  clampPointToFieldPanelOutline,
  clipSegmentToFieldPanelOutline,
  computeDisplayPanelGeometry,
  computeFieldQValue,
  computeFaceTunnelOutlineDetails,
  computePanelCanvasGeometry,
  computePhysicalMetricPoints,
  computeTCanvasLayout,
  computeTraceInlineLabelPlacements,
  computeTraceLengthMeters,
  computeTraceScreenDipTickVector,
  createDefaultExcavationRound,
  getFieldPanelTransform,
  interpolateCatmullRomSpline,
  isPanelAtIdealPosition,
  isPointInsideFieldPanelOutline,
  mapPanelPointToUnfoldedBox,
  mapUnfoldedBoxPointToPanel,
  panelPointToTCanvasPoint,
  resolveTCanvasPanelAtPoint,
  saveIdealPanelTransform,
  snapPointToExactFieldPanelOutline,
  tCanvasPointToPanelPoint,
  resolveClosedLithologyPolygonFromTrace,
  isPointInsidePolygon,
  getExactFieldPanelPerimeterLoop,
  getPanelActiveExcavationBounds,
  isPointInsideHatchedExcavationPortion,
  FIELD_EXTENDED_ROCK_SUGGESTIONS,
  FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS,
  FIELD_FAULT_ELEMENT_ROLES,
  FIELD_FAULT_SUBTYPE_CATALOG,
  FIELD_FOLD_ELEMENT_ROLES,
  FIELD_FOLD_SUBTYPE_CATALOG,
  FIELD_JOINT_GROUP_COLORS,
  FIELD_LITHOLOGY_CATALOG,
  FIELD_LITHOLOGY_COLOR_FAMILIES,
  FIELD_PANEL_DISPLAY_LABELS,
  FIELD_STRUCTURAL_FEATURE_CATALOG,
  FIELD_TUNNEL_SHAPES,
  FIELD_VEIN_AND_FOLIATION_CATALOG,
  FIELD_WATER_CATALOG,
  FieldCanvasSnapshot,
  FieldCollectedPhoto,
  FieldDipPlaneSurface,
  FieldDiscontinuitySetRecord,
  FieldExcavationRound,
  FieldFaultElementRole,
  FieldFaultSubType,
  FieldFoldElementRole,
  FieldFoldSubType,
  FieldJointGroupingId,
  FieldJointSetId,
  FieldJointTrace,
  FieldLithologyBandItem,
  FieldLithologyId,
  FieldLithologyStroke,
  FieldMappingStoreState,
  FieldPanelId,
  FieldPoint2D,
  FieldProjectItem,
  FieldRememberedRockItem,
  FieldStructuralFeature,
  FieldStructuralFeatureType,
  FieldTransformStageMode,
  FieldTunnelLocationItem,
  FieldTunnelShapeType,
  FieldWaterCondition,
  FieldWaterMark,
  getFieldPhotoFitConfig,
  loadFieldMappingStore,
  processCleanFieldCameraFrame,
  pruneFullyErasedLithologyStrokes,
  resolveLithologyFamilyForHex,
  resolveRockDisplayInfo,
  saveFieldMappingStore,
  saveFieldMappingStoreImmediate,
  smoothFieldTracePoints,
} from '../engine/fieldMappingEngine';
import {
  evaluateCustomProfileGeometry,
} from '../engine/customProfileEngine';
import {
  FieldCanvasGeometryReferenceOverlay,
  FieldLithologyPatternPreviewSvg,
  FieldLiveCompassInclinometer,
  FieldMonochromeGeologicalPatterns,
  FieldStructuralFeatureSvgRenderer,
  FieldStructuralFeatureSymbolPreviewSvg,
  FieldVeinFoliationBandSvgElement,
  FieldVeinFoliationSymbolPreviewSvg,
  FieldWaterConditionGlyph,
  FieldWaterSymbolPreviewSvg,
  FieldWaterSymbolSvgRenderer,
} from './FieldMappingCompassAndPatterns';
import {
  FieldStripAlignmentStage,
  FieldTwoPageReportAndTemplateStage,
} from './FieldMappingReportAndParamsStages';
import {
  FieldDiscontinuitySetsStage,
  FieldRockMassClassificationsStage,
  FieldSupportSystemStage,
  FieldSurveyOverbreakStage,
} from './FieldAdvancedStages';
import {
  Tunnel3DPhotoCanvas,
} from './Tunnel3DPhotoCanvas';
import {
  Field3DTunnelGeologicalReportStage,
  FieldCanvasAdvanceMatlabPanel,
  FieldFourPhotoUploadStage,
  FieldInBuiltCameraStage,
  FieldPhotoFitStage,
  FieldSvgMatlabFilterDefs,
  FieldTwoPagePhotoReportStage,
  FittedPanelPhotoSvgImage,
} from './FieldPhotoFitAndReportsStages';
import {
  FreeformCustomProfileEditor,
} from './FreeformCustomProfileEditor';
import {
  Field3DNewTraceUnfoldedSyncBox,
  Field3DSyncTraceState,
  Field3DTunnelCanvas,
  getFieldToolCursorDataUri,
} from './Field3DTunnelCanvas';
import {
  createTunnelGeometry,
} from '../engine/geometryEngine';
import {
  generateSampleTunnelPhotograph,
} from '../engine/sampleFieldData';
import {
  ProfileType,
  TunnelGeometry,
  SavedProjectRecord,
  Joint,
  QIndexParameters,
  RmrParameters,
  QSystemParamKey,
  ParameterInputStatus,
  TunnelSettings,
} from '../types/tunnel';
import {
  createDefaultRmrParameters,
  createDefaultQParamStatus,
} from '../engine/rockMassClassificationEngine';
import { ProjectConfigurationAndGeotechModal } from './ProjectConfigurationAndGeotechModal';
import {
  loadAllContinuousStripDatasets,
  parsePullIntervalFromRecord,
  saveAllContinuousStripDatasets,
  syncSavedProjectsIntoStripDatasets,
} from '../engine/continuous3DStripEngine';
import {
  createDefaultQIndexParameters,
} from '../engine/photoWarpEngine';
import {
  EswaAppBackgroundWatermark,
  EswaTunnelLogo,
} from './EswaBrandIdentity';
import {
  ThemeToggleButton,
} from '../context/ThemeContext';
import {
  GlobalSettingsModal,
} from './GlobalSettingsModal';
import {
  FIELD_STAGE_LABELS,
  getActiveGeologistProfile,
  GeologistUserProfile,
  loadFieldMappingResumeState,
  saveFieldMappingResumeState,
  stampGeologistSignatureIntoRound,
  syncFieldMappingRoundForAiTraining,
} from '../engine/userCloudAndPackageEngine';
import {
  FaceCompletionAndReviewBar,
} from './DeviceIdReviewAndNotificationCenter';
import {
  computeSegmentCanvasViewBox,
  computeSurfaceSegments,
  evaluateSurfaceStabilityAndRomanaSmr,
  getDomainExcavationMethodOptions,
  getSurfacePanelLabelMap,
  loadSavedSurfaceGeometryParameters,
  MappingDomainType,
  saveSurfaceGeometryParameters,
  saveSurfaceMappingResumeState,
  SurfaceGeometryParameters,
  SurfaceMappingSubType,
  SurfaceSegmentItem,
} from '../engine/surfaceMappingEngine';
import {
  FaceCanvasLayerShuffleModal,
  CanvasLayerId,
  DEFAULT_CANVAS_LAYER_ORDER,
} from './FaceCanvasLayerShuffleModal';
import {
  extractStylusTelemetry,
  PalmRejectionController,
  StylusTelemetry,
  PalmRejectionMode,
} from '../engine/tabletStylusAndZeroLagEngine';
import { StylusHudAndQuickRadialMenu } from './StylusHudAndQuickRadialMenu';
import {
  FieldCanvasFloatingControls,
  CrossPortionBoundaryOption,
} from './FieldCanvasFloatingControls';
import { FieldFemDemAnalysisStage } from './FieldFemDemAnalysisStage';
import { registerEscapeHandler } from '../engine/stepBackNavigationEngine';

interface FieldMappingModeWorkspaceProps {
  onBackToWelcome?: () => void;
  onExitToWelcome?: () => void;
  onOpenDataStorage?: () => void;
  onOpenCoreLogging?: () => void;
  onOpenContinuousTunnelLog?: () => void;
  initialWorkflowMode?: 'photo_mapping' | 'field_mapping';
  onChangeWorkflowMode?: (mode: 'photo_mapping' | 'field_mapping') => void;
  resumeAtLastStage?: boolean;
  initialStage?: FieldWorkflowStage;
  initialMappingDomain?: MappingDomainType;
  onChangeMappingDomain?: (domain: MappingDomainType) => void;
  industryMode?: IndustryMode;
  onChangeIndustryMode?: (mode: IndustryMode) => void;
}

export type FieldWorkflowStage =
  | 'project_setup'
  | 'excavation_round'
  | 'camera_prompt'
  | 'photo_fit'
  | 'digital_twin_3d'
  | 'field_canvas'
  | 'joint_grouping'
  | 'strip_align'
  | 'discontinuity_sets'
  | 'q_rmr_gsi'
  | 'support_system'
  | 'fem_dem_analysis'
  | 'survey_overbreak'
  | 'discontinuity_q_rmr'
  | 'word_template_export'
  | 'photo_2d_report'
  | 'advance_analysis'
  | 'geology_3d_report';

export type SplitPhotoFilterType =
  | 'normal'
  | 'negative'
  | 'bw_contrast'
  | 'rgb_red'
  | 'rgb_green'
  | 'rgb_blue'
  | 'ridge_edge'
  | 'clahe'
  | 'thermal'
  | 'sepia';

export const SPLIT_PHOTO_FILTER_LABELS: Record<SplitPhotoFilterType, string> = {
  normal: 'Original',
  negative: 'Negative (Invert)',
  bw_contrast: 'High B&W',
  rgb_red: 'Red (Iron Oxide)',
  rgb_green: 'Green (Chlorite)',
  rgb_blue: 'Blue (Seepage)',
  ridge_edge: 'Ridge (Edges)',
  clahe: 'CLAHE (Stretch)',
  thermal: 'Thermal Heatmap',
  sepia: 'Sepia Warm',
};

type FieldCanvasTool =
  | '1_lithology'
  | '2_vein_foliation'
  | '3_joint_trace'
  | '4_dip_surface'
  | '5_geo_feature'
  | '6_water_mark'
  | 'eraser'
  | 'litho_eraser';

export const FieldMappingModeWorkspace: React.FC<FieldMappingModeWorkspaceProps> = React.memo(({
  onBackToWelcome,
  onExitToWelcome,
  onOpenDataStorage,
  onOpenCoreLogging,
  onOpenContinuousTunnelLog,
  initialWorkflowMode = 'field_mapping',
  resumeAtLastStage = false,
  initialStage,
  initialMappingDomain = 'TUNNEL',
  onChangeMappingDomain,
  industryMode: propIndustryMode,
  onChangeIndustryMode,
}) => {
  const [currentIndustryMode, setCurrentIndustryMode] = useState<IndustryMode>(() => {
    if (propIndustryMode) return propIndustryMode;
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('eswa_active_industry_mode_v1');
      if (
        saved === 'NATM' ||
        saved === 'TBM' ||
        saved === 'MINING' ||
        saved === 'SURFACE_MAPPING'
      ) {
        return saved as IndustryMode;
      }
    }
    return 'NATM';
  });

  const [isMiningInspectorOpen, setIsMiningInspectorOpen] = useState<boolean>(false);
  const [isTbmInspectorOpen, setIsTbmInspectorOpen] = useState<boolean>(false);
  const [isFieldMonitoringModalOpen, setIsFieldMonitoringModalOpen] = useState<boolean>(false);

  const handleModeSwitch = (m: IndustryMode) => {
    setCurrentIndustryMode(m);
    try {
      localStorage.setItem('eswa_active_industry_mode_v1', m);
    } catch {
      // Ignore
    }
    if (onChangeIndustryMode) {
      onChangeIndustryMode(m);
    }
  };

  const [workflowMode, setWorkflowMode] = useState<'field_mapping' | 'photo_mapping'>(
    initialWorkflowMode
  );
  const [cameraViewTab, setCameraViewTab] = useState<'live_camera' | 'upload_grid'>('live_camera');
  const [mappingDomain, setMappingDomain] = useState<MappingDomainType>(initialMappingDomain);
  const [surfaceParams, setSurfaceParams] = useState<SurfaceGeometryParameters>(() =>
    loadSavedSurfaceGeometryParameters(
      initialMappingDomain !== 'TUNNEL' ? (initialMappingDomain as SurfaceMappingSubType) : 'BENCH'
    )
  );
  const [showSurfaceConfigBar, setShowSurfaceConfigBar] = useState<boolean>(
    initialMappingDomain !== 'TUNNEL'
  );
  const [isGlobalSettingsOpen, setIsGlobalSettingsOpen] = useState(false);
  const [activeGeologist, setActiveGeologist] = useState<GeologistUserProfile | null>(() =>
    getActiveGeologistProfile()
  );

  // Tablet Stylus & Palm Rejection Telemetry State
  const [stylusTelemetry, setStylusTelemetry] = useState<StylusTelemetry | null>(null);
  const [radialMenuPos, setRadialMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [applyStylusTiltToDip, setApplyStylusTiltToDip] = useState<boolean>(true);
  const [palmRejectionMode, setPalmRejectionMode] = useState<PalmRejectionMode>('auto');
  const palmRejectionRef = useRef<PalmRejectionController>(new PalmRejectionController('auto'));
  const lastStylusTelemetryRef = useRef<StylusTelemetry | null>(null);

  useEffect(() => {
    palmRejectionRef.current.setMode(palmRejectionMode);
  }, [palmRejectionMode]);

  useEffect(() => {
    const handleProfileChange = () => {
      setActiveGeologist(getActiveGeologistProfile());
    };
    window.addEventListener('eswa-geologist-profile-changed', handleProfileChange);
    return () => window.removeEventListener('eswa-geologist-profile-changed', handleProfileChange);
  }, []);

  const mappingDomainRef = useRef<MappingDomainType>(mappingDomain);
  mappingDomainRef.current = mappingDomain;

  const [undergroundSubMode, setUndergroundSubMode] = useState<'tunnel' | 'vertical_shaft'>(() => {
    if (typeof window !== 'undefined') {
      const savedSub = localStorage.getItem('eswa_active_underground_submode_v1');
      if (savedSub === 'vertical_shaft' || savedSub === 'tunnel') {
        return savedSub;
      }
    }
    return 'tunnel';
  });
  const undergroundSubModeRef = useRef<'tunnel' | 'vertical_shaft'>(undergroundSubMode);
  undergroundSubModeRef.current = undergroundSubMode;

  const savedResume = useMemo(
    () => loadFieldMappingResumeState(initialMappingDomain, undergroundSubMode),
    [initialMappingDomain, undergroundSubMode]
  );

  useEffect(() => {
    setWorkflowMode(initialWorkflowMode);
  }, [initialWorkflowMode]);

  // 100% Automatic Persistent Store - strictly isolated by mapping domain AND underground sub-mode (Tunnel vs Vertical Shaft)
  const [store, setStore] = useState<FieldMappingStoreState>(() => {
    let loaded = loadFieldMappingStore(initialMappingDomain, undergroundSubMode);
    if (loaded.projects.length === 0) {
      if (initialMappingDomain === 'TUNNEL' && undergroundSubMode === 'vertical_shaft') {
        loaded = seedHimalayanShaftFieldSample(false);
      } else if (initialMappingDomain === 'TUNNEL') {
        loaded = seedHimalayanTunnelFieldSample(false);
      } else {
        loaded = seedHimalayanSurfaceFieldSample(initialMappingDomain, false);
      }
    }
    const initialResume = loadFieldMappingResumeState(initialMappingDomain, undergroundSubMode);
    if (resumeAtLastStage && initialResume) {
      return {
        ...loaded,
        activeProjectId: initialResume.activeProjectId || loaded.activeProjectId,
        activeLocationId: initialResume.activeLocationId || loaded.activeLocationId,
        activeRoundId: initialResume.activeRoundId || loaded.activeRoundId,
      };
    }
    return loaded;
  });
  const [stage, setStage] = useState<FieldWorkflowStage>(() => {
    if (initialStage) return initialStage;
    if (resumeAtLastStage && savedResume?.stage) {
      return savedResume.stage as FieldWorkflowStage;
    }
    return 'project_setup';
  });

  const stageHistoryStorageKey = `eswa_field_stage_history_v1_${initialMappingDomain}_${undergroundSubMode}`;
  const stageHistoryRef = useRef<FieldWorkflowStage[]>((() => {
    if (!resumeAtLastStage || typeof window === 'undefined') {
      try {
        sessionStorage.removeItem(stageHistoryStorageKey);
      } catch {
        // Ignore
      }
      return [];
    }
    try {
      const raw = sessionStorage.getItem(stageHistoryStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as FieldWorkflowStage[]) : [];
    } catch {
      return [];
    }
  })());
  const prevStageRef = useRef<FieldWorkflowStage>(stage);
  const isPoppingStageRef = useRef<boolean>(false);
  const [hasStageHistory, setHasStageHistory] = useState<boolean>(
    () => stageHistoryRef.current.length > 0
  );

  useEffect(() => {
    if (isPoppingStageRef.current) {
      isPoppingStageRef.current = false;
      prevStageRef.current = stage;
      setHasStageHistory(stageHistoryRef.current.length > 0);
      return;
    }
    if (prevStageRef.current !== stage) {
      const stack = stageHistoryRef.current;
      if (stack[stack.length - 1] !== prevStageRef.current) {
        stack.push(prevStageRef.current);
        if (stack.length > 40) stack.shift();
      }
      prevStageRef.current = stage;
      setHasStageHistory(stack.length > 0);
      try {
        sessionStorage.setItem(stageHistoryStorageKey, JSON.stringify(stack));
      } catch {
        // Ignore
      }
    }
  }, [stage, stageHistoryStorageKey]);

  const stageNavBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageNavBarRef.current;
    if (!el) return;
    const activeEl = el.querySelector(`[data-stage-key="${stage}"]`) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [stage]);

  // Underground Mine Geology interactive sub-tool & interval hover states
  const [activeMineSubTool, setActiveMineSubTool] = useState<
    'none' | 'channel_line' | 'ore_waste_line'
  >('none');
  const [hoveredMineIntervalId, setHoveredMineIntervalId] = useState<string | null>(null);
  const [isAdvanceGeologicalAnalysisOpen, setIsAdvanceGeologicalAnalysisOpen] = useState<boolean>(false);

  // Debounced auto-save strictly to active mapping domain & underground sub-mode
  const latestStoreRef = useRef(store);
  latestStoreRef.current = store;

  useEffect(() => {
    if (initialMappingDomain !== mappingDomain) {
      saveFieldMappingStoreImmediate(
        latestStoreRef.current,
        mappingDomain,
        undergroundSubModeRef.current
      );
      setMappingDomain(initialMappingDomain);
      mappingDomainRef.current = initialMappingDomain;
      const nextStore = loadFieldMappingStore(
        initialMappingDomain,
        undergroundSubModeRef.current
      );
      setStore(nextStore);
      latestStoreRef.current = nextStore;
    }
    if (initialMappingDomain !== 'TUNNEL') {
      setSurfaceParams((prev) => {
        const next =
          prev.subType === initialMappingDomain
            ? prev
            : loadSavedSurfaceGeometryParameters(initialMappingDomain as SurfaceMappingSubType);
        saveSurfaceGeometryParameters(next);
        return next;
      });
      setShowSurfaceConfigBar(true);
    } else {
      setShowSurfaceConfigBar(false);
    }
  }, [initialMappingDomain]);

  const handleSelectMappingDomain = (nextDomain: MappingDomainType) => {
    if (nextDomain === mappingDomain) return;
    // 1. Immediately flush/save active store to current domain & sub-mode's isolated key
    saveFieldMappingStoreImmediate(
      latestStoreRef.current,
      mappingDomain,
      undergroundSubModeRef.current
    );

    // 2. Switch domain
    setMappingDomain(nextDomain);
    mappingDomainRef.current = nextDomain;
    if (onChangeMappingDomain) onChangeMappingDomain(nextDomain);

    // 3. Load target domain's independent store
    let nextStore = loadFieldMappingStore(nextDomain, undergroundSubModeRef.current);
    if (nextStore.projects.length === 0) {
      if (nextDomain === 'TUNNEL') {
        nextStore =
          undergroundSubModeRef.current === 'vertical_shaft'
            ? seedHimalayanShaftFieldSample(false)
            : seedHimalayanTunnelFieldSample(false);
      } else {
        nextStore = seedHimalayanSurfaceFieldSample(nextDomain, false);
      }
    }
    setStore(nextStore);
    latestStoreRef.current = nextStore;

    // 4. Update surface geometry parameters
    if (nextDomain !== 'TUNNEL') {
      if (
        stage === 'digital_twin_3d' ||
        stage === 'strip_align' ||
        stage === 'survey_overbreak' ||
        stage === 'fem_dem_analysis' ||
        stage === 'advance_analysis'
      ) {
        setStage('field_canvas');
      }
      const loaded = loadSavedSurfaceGeometryParameters(nextDomain as SurfaceMappingSubType);
      const updated = { ...loaded, subType: nextDomain as SurfaceMappingSubType };
      setSurfaceParams(updated);
      saveSurfaceGeometryParameters(updated);
      setShowSurfaceConfigBar(true);
    } else {
      setShowSurfaceConfigBar(false);
    }
  };

  const isVerticalShaftMode =
    mappingDomain === 'TUNNEL' && undergroundSubMode === 'vertical_shaft';

  const handleSelectUndergroundSubMode = (mode: 'tunnel' | 'vertical_shaft') => {
    if (mode === undergroundSubModeRef.current) return;

    // 1. Immediately flush/save the current sub-mode's store to its isolated key before switching
    saveFieldMappingStoreImmediate(
      latestStoreRef.current,
      mappingDomainRef.current,
      undergroundSubModeRef.current
    );

    // 2. Switch active underground sub-mode and persist user preference
    setUndergroundSubMode(mode);
    undergroundSubModeRef.current = mode;
    try {
      localStorage.setItem('eswa_active_underground_submode_v1', mode);
    } catch {
      // Ignore
    }

    // 3. Load the target sub-mode's completely independent store (zero data intersection)
    let nextStore = loadFieldMappingStore(mappingDomainRef.current, mode);
    if (nextStore.projects.length === 0 && mappingDomainRef.current === 'TUNNEL') {
      nextStore =
        mode === 'vertical_shaft'
          ? seedHimalayanShaftFieldSample(false)
          : seedHimalayanTunnelFieldSample(false);
    }
    setStore(nextStore);
    latestStoreRef.current = nextStore;

    // 4. Reset transient creation/editing form state so Tunnel and Vertical Shaft inputs never bleed across modes
    setEditingProjectId(null);
    setEditingLocationId(null);
    setShowNewProjectForm(false);
    setShowNewLocationForm(false);
    setShowNewFaceModal(false);
    setNewProjName('');
    setNewLocName('');
    setNewLocShape(mode === 'vertical_shaft' ? 'circular' : '');
    setNewLocWidth('');
    setNewLocHeight('');
    setNewLocWallHeight('');
    setNewLocCrownRadius('');
    setNewLocAzimuth('');
    setNewLocInclination('90');
    setLocValidationAttempted(false);
    setFaceValidationAttempted(false);
    setSetupWizardToast(null);
    if (mode === 'tunnel' && activePanel === 'shaft_sn') {
      setActivePanel('face');
    }
    if (!nextStore.activeProjectId) {
      setSetupWindowStep('project');
    } else if (!nextStore.activeLocationId) {
      setSetupWindowStep('location');
    } else {
      setSetupWindowStep('face');
    }
  };

  const rawActiveRoundForLabels = useMemo(() => {
    return store.rounds.find((r) => r.id === store.activeRoundId) || store.rounds[0] || null;
  }, [store.rounds, store.activeRoundId]);

  const domainPanelMap = useMemo(() => {
    const base = getSurfacePanelLabelMap(mappingDomain, isVerticalShaftMode);
    if (isVerticalShaftMode && rawActiveRoundForLabels) {
      if (isVerticalShaftCenterMedianPanel('left_wall', rawActiveRoundForLabels)) {
        return {
          ...base,
          leftWall: {
            label: '3. CENTER MEDIAN WALL (0°N–180°S)',
            shortLabel: '3. Center Median (N–S)',
            topEdgeRef: '0m Pull (Top / Prev)',
            bottomEdgeRef: 'Pull Depth (Shaft Face)',
            leftEdgeRef: '0° (N)',
            rightEdgeRef: '180° (S)',
          },
        };
      }
      if (isVerticalShaftCenterMedianPanel('right_wall', rawActiveRoundForLabels)) {
        return {
          ...base,
          rightWall: {
            label: '3. CENTER MEDIAN WALL (0°N–180°S)',
            shortLabel: '3. Center Median (N–S)',
            topEdgeRef: '0m Pull (Top / Prev)',
            bottomEdgeRef: 'Pull Depth (Shaft Face)',
            leftEdgeRef: '0° (N)',
            rightEdgeRef: '180° (S)',
          },
        };
      }
    }
    return base;
  }, [mappingDomain, isVerticalShaftMode, rawActiveRoundForLabels]);

  const formatProjectNameForDomain = (rawName: string): string => {
    if (mappingDomain === 'TUNNEL') return rawName;
    if (/tunnel|hrt|adit|cavern/i.test(rawName)) {
      if (mappingDomain === 'BENCH') return 'Open-Pit & Quarry Bench Mapping Project';
      if (mappingDomain === 'TRENCH') return 'Geological Trench & Test-Pit Logging Project';
      if (mappingDomain === 'SLOPE') return 'Engineered & Natural Slope Mapping Project';
      return 'General Rock Surface & Outcrop Mapping Project';
    }
    return rawName;
  };

  const formatLocationNameForDomain = (rawLocName: string): string => {
    if (mappingDomain === 'TUNNEL') return rawLocName;
    if (/tunnel|hrt|adit|heading|shaft/i.test(rawLocName)) {
      if (mappingDomain === 'BENCH') return surfaceParams.benchNumberLabel || 'Bench Level BL-1240';
      if (mappingDomain === 'TRENCH') return surfaceParams.trenchIdLabel || 'Trench TR-01';
      if (mappingDomain === 'SLOPE') return surfaceParams.slopeIdLabel || 'Cut Slope CS-01';
      return surfaceParams.rockSurfaceIdLabel || 'Rock Exposure RS-01';
    }
    return rawLocName;
  };
  const formatDomainProjName = formatProjectNameForDomain;
  const formatDomainLocName = formatLocationNameForDomain;

  // Ensure Underground Mapping never lands on 'digital_twin_3d' (now a standalone module in NATM Main Window)
  useEffect(() => {
    if (stage === 'digital_twin_3d' || (workflowMode === 'field_mapping' && stage === 'photo_fit')) {
      setStage('field_canvas');
    }
  }, [workflowMode, stage]);

  // In surface mapping no need for FEM, DEM, or Advance Analysis
  useEffect(() => {
    if (
      mappingDomain !== 'TUNNEL' &&
      (stage === 'fem_dem_analysis' || stage === 'advance_analysis')
    ) {
      setStage('field_canvas');
    }
  }, [mappingDomain, stage]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveFieldMappingStore(
        latestStoreRef.current,
        mappingDomainRef.current,
        undergroundSubModeRef.current
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [store]);

  useEffect(() => {
    const flushStoreNow = () => {
      saveFieldMappingStoreImmediate(
        latestStoreRef.current,
        mappingDomainRef.current,
        undergroundSubModeRef.current
      );
    };
    window.addEventListener('beforeunload', flushStoreNow);
    return () => {
      flushStoreNow();
      window.removeEventListener('beforeunload', flushStoreNow);
    };
  }, []);

  // Active Project, Location, and Excavation Round
  const activeProject = useMemo(() => {
    const rawProj =
      store.projects.find((p) => p.id === store.activeProjectId) || store.projects[0] || null;
    if (!rawProj) return null;
    if (mappingDomain !== 'TUNNEL') {
      return {
        ...rawProj,
        projectName: formatProjectNameForDomain(rawProj.projectName),
      };
    }
    return rawProj;
  }, [store.projects, store.activeProjectId, mappingDomain]);

  const activeLocation = useMemo(() => {
    if (!activeProject) return null;
    const rawLoc =
      activeProject.locations.find((l) => l.id === store.activeLocationId) ||
      activeProject.locations[0] ||
      null;
    if (!rawLoc) return null;
    if (mappingDomain !== 'TUNNEL') {
      const nextW =
        mappingDomain === 'TRENCH'
          ? Math.max(0.8, Number(surfaceParams.trenchWidthMeters) || 2.0)
          : mappingDomain === 'ROCK_SURFACE'
          ? Math.max(1.5, Number(surfaceParams.rockExposureWidthMeters) || 12.0)
          : Math.max(2.0, Number(surfaceParams.exposureLengthMeters) || rawLoc.widthM || 15.0);
      const nextH =
        mappingDomain === 'TRENCH'
          ? Math.max(0.8, Number(surfaceParams.trenchDepthMeters) || 2.5)
          : mappingDomain === 'SLOPE'
          ? Math.max(2.0, Number(surfaceParams.slopeHeightMeters) || 18.0)
          : mappingDomain === 'ROCK_SURFACE'
          ? Math.max(1.5, Number(surfaceParams.rockExposureHeightMeters) || 8.0)
          : Math.max(1.5, Number(surfaceParams.benchHeightMeters) || 10.0);
      const bermDepthM = Math.max(0, Number(surfaceParams.bermWidthMeters) ?? 5.0);
      const nextCrownLen = nextW;
      const parsedAz = Number(surfaceParams.faceDipDirectionDeg);
      const isSinglePanel =
        mappingDomain === 'ROCK_SURFACE' &&
        surfaceParams.rockSurfaceSinglePanelOnly !== false &&
        surfaceParams.rockSurfaceLayoutMode !== 'MULTI_PANEL' &&
        surfaceParams.rockSurfaceLayout !== 'MULTI_PANEL';
      const hasCrown =
        mappingDomain === 'TRENCH'
          ? true
          : mappingDomain === 'ROCK_SURFACE'
          ? !isSinglePanel
          : mappingDomain === 'SLOPE'
          ? bermDepthM > 0 &&
            (surfaceParams.numberOfBenches === undefined ||
              Number(surfaceParams.numberOfBenches) > 0)
          : bermDepthM > 0;
      const hasFlankWalls =
        mappingDomain === 'TRENCH' || (mappingDomain === 'ROCK_SURFACE' && !isSinglePanel);

      return {
        ...rawLoc,
        name: formatLocationNameForDomain(rawLoc.name),
        mappingDomain,
        shape: 'rectangular' as FieldTunnelShapeType,
        widthM: nextW,
        heightM: nextH,
        wallHeightM: nextH,
        crownLengthM: nextCrownLen,
        bermDepthM: bermDepthM > 0 ? bermDepthM : 5.0,
        defaultDriveAzimuth:
          surfaceParams.faceDipDirectionDeg !== ('' as unknown as number) && Number.isFinite(parsedAz)
            ? parsedAz
            : rawLoc.defaultDriveAzimuth,
        singlePanelOnly: isSinglePanel,
        hasCrown,
        hasLeftWall: hasFlankWalls,
        hasRightWall: hasFlankWalls,
      } as FieldTunnelLocationItem;
    }
    if (isVerticalShaftMode && rawLoc.undergroundSubMode !== 'vertical_shaft') {
      return {
        ...rawLoc,
        undergroundSubMode: 'vertical_shaft',
        shape: 'circular' as FieldTunnelShapeType,
      } as FieldTunnelLocationItem;
    }
    return rawLoc;
  }, [activeProject, store.activeLocationId, mappingDomain, surfaceParams, isVerticalShaftMode]);

  const activeRound = useMemo(() => {
    if (!activeProject || !activeLocation) return null;
    const found =
      store.rounds.find(
        (r) =>
          r.id === store.activeRoundId &&
          r.projectId === activeProject.id &&
          r.locationId === activeLocation.id
      ) ||
      store.rounds.find(
        (r) => r.projectId === activeProject.id && r.locationId === activeLocation.id
      ) ||
      null;
    if (!found) return null;
    if (mappingDomain !== 'TUNNEL') {
      const surfPullDepth =
        mappingDomain === 'TRENCH'
          ? Math.max(1.0, Number(surfaceParams.exposureLengthMeters) || found.pullLengthMeters || 10.0)
          : mappingDomain === 'BENCH' || mappingDomain === 'SLOPE'
          ? Math.max(0.5, Number(surfaceParams.bermWidthMeters) || 5.0)
          : Math.max(1.5, Number(surfaceParams.rockExposureWidthMeters) || 12.0);
      const parsedAz = Number(surfaceParams.faceDipDirectionDeg);
      return {
        ...found,
        mappingDomain,
        excavationApproach: 'Full Face',
        benchHeightMeters: undefined,
        topHeadingHeightMeters: undefined,
        pullLengthMeters: surfPullDepth,
        tunnelDriveDirection:
          surfaceParams.faceDipDirectionDeg !== ('' as unknown as number) && Number.isFinite(parsedAz)
            ? parsedAz
            : found.tunnelDriveDirection,
      } as FieldExcavationRound;
    }
    if (isVerticalShaftMode && found.undergroundSubMode !== 'vertical_shaft') {
      return {
        ...found,
        undergroundSubMode: 'vertical_shaft',
      } as FieldExcavationRound;
    }
    return found;
  }, [
    store.rounds,
    store.activeRoundId,
    activeProject,
    activeLocation,
    isVerticalShaftMode,
    mappingDomain,
    surfaceParams,
  ]);

  const activeRoundRef = useRef(activeRound);
  activeRoundRef.current = activeRound;

  const updateActiveRound = React.useCallback(
    (updater: (prev: FieldExcavationRound) => FieldExcavationRound) => {
      const currentRoundId = activeRoundRef.current?.id;
      if (!currentRoundId) return;
      setStore((prev) => ({
        ...prev,
        rounds: prev.rounds.map((r) => {
          if (r.id !== currentRoundId) return r;
          const updated = updater(r);
          return {
            ...updated,
            updatedAt: new Date().toISOString(),
            discontinuitySets: autoComputeOrientationFromPlot(
              updated.jointTraces,
              updated.dipPlaneSurfaces,
              updated.discontinuitySets
            ),
          };
        }),
      }));
    },
    []
  );

  const [statusMessage, setStatusMessageState] = useState<string | null>(null);
  const statusMessageTimerRef = useRef<number | null>(null);
  const setStatusMessage = useCallback((msg: string | null) => {
    setStatusMessageState(msg);
    if (statusMessageTimerRef.current) {
      window.clearTimeout(statusMessageTimerRef.current);
      statusMessageTimerRef.current = null;
    }
    if (msg) {
      statusMessageTimerRef.current = window.setTimeout(() => {
        setStatusMessageState(null);
      }, 3500);
    }
  }, []);

  // Automatic non-blocking telemetry sync for AI training on key workflow milestones
  useEffect(() => {
    if (!activeRound) return;
    if (stage === 'joint_grouping' || stage === 'strip_align') {
      syncFieldMappingRoundForAiTraining(
        activeRound,
        activeProject || undefined,
        activeLocation || undefined,
        'MANUAL_TRACE_SAVED'
      );
    } else if (stage === 'support_system' || stage === 'survey_overbreak') {
      syncFieldMappingRoundForAiTraining(
        activeRound,
        activeProject || undefined,
        activeLocation || undefined,
        'GEOTECH_CALCULATED'
      );
    } else if (
      stage === 'word_template_export' ||
      stage === 'photo_2d_report' ||
      stage === 'fem_dem_analysis' ||
      stage === 'advance_analysis' ||
      stage === 'geology_3d_report'
    ) {
      syncFieldMappingRoundForAiTraining(
        activeRound,
        activeProject || undefined,
        activeLocation || undefined,
        'EXPORT_GENERATED'
      );
    }
  }, [stage, activeRound?.id, activeProject, activeLocation]);

  // Continuous background synchronization:
  // Whenever traces or parameters update on Face, Left Wall, Crown, or Right Wall in Tunnel mode,
  // automatically synchronize with continuous 3D strip datasets in the background!
  // Strictly isolated: Vertical Shaft mode never mutates or writes into Tunnel's Continuous 3D Strip Datasets.
  useEffect(() => {
    if (!activeRound || !activeLocation) return;
    if (isVerticalShaftMode || activeLocation.undergroundSubMode === 'vertical_shaft') return;
    const syncTimer = window.setTimeout(() => {
      try {
        const fromSt = activeRound.chainageFrom || '';
        const toSt = activeRound.chainageTo || '';
        const pullLen = activeRound.pullLengthMeters || 3.5;
        const liveInterval = parsePullIntervalFromRecord(
          fromSt,
          toSt,
          pullLen
        );
        const projName = (activeProject?.projectName || 'Tunnel Project').trim();
        const locName = (activeLocation.name || 'Main Tunnel').trim();

        const allow3DProj = Boolean(activeRound.show3DPlanePreview);
        const convertedJoints: Joint[] = [
          ...activeRound.jointTraces.map((tr) => {
            const metricPts =
              tr.metricPoints && tr.metricPoints.length === tr.points.length
                ? tr.metricPoints
                : computePhysicalMetricPoints(tr.points, tr.panel, activeLocation, activeRound);
            return {
              id: tr.id,
              surface: (
                tr.panel === 'left_wall'
                  ? 'leftWall'
                  : tr.panel === 'right_wall'
                  ? 'rightWall'
                  : tr.panel === 'crown'
                  ? 'crown'
                  : 'face'
              ) as SurfaceType,
              geometry: metricPts,
              traceAngle: tr.strike || 0,
              strike: tr.strike || 0,
              dip: tr.dipAmount || 45,
              dipDirection: tr.dipDirection || 90,
              set: (tr.setId || 'J1') as unknown as JointSet,
              featureType: 'joint' as const,
              confidence: 'High' as const,
              confidenceScore: 0.9,
              confidenceBreakdown: { detection: 90, trace: 90, geometric: 90, orientation: 90 },
              source: 'MANUAL' as const,
              accepted: true,
              persistenceMeters: tr.traceLengthM || 1.5,
              orientationStatus: (
                tr.editedByCompass ? 'DIRECTLY_MEASURED' : 'GEOMETRICALLY_CALCULATED'
              ) as any,
              allow3DPlaneProjection: allow3DProj,
            } as unknown as Joint;
          }),
          ...(activeRound.structuralFeatures || [])
            .filter(
              (sf) =>
                sf.panel === 'left_wall' || sf.panel === 'crown' || sf.panel === 'right_wall'
            )
            .map((sf) => {
              const metricPts = computePhysicalMetricPoints(
                sf.points,
                sf.panel,
                activeLocation,
                activeRound
              );
              return {
                id: sf.id,
                surface: (
                  sf.panel === 'left_wall'
                    ? 'leftWall'
                    : sf.panel === 'right_wall'
                    ? 'rightWall'
                    : 'crown'
                ) as SurfaceType,
                geometry: metricPts,
                traceAngle: ((sf.dipDirection - 90 + 360) % 360),
                strike: ((sf.dipDirection - 90 + 360) % 360),
                dip: sf.dipAmount || 60,
                dipDirection: sf.dipDirection || 90,
                set: 'F1' as unknown as JointSet,
                featureType: (
                  sf.featureType === 'shear_zone' || sf.featureType === 'fault'
                    ? 'shear'
                    : 'joint'
                ) as any,
                confidence: 'High' as const,
                confidenceScore: 0.95,
                confidenceBreakdown: { detection: 95, trace: 95, geometric: 95, orientation: 95 },
                source: 'MANUAL' as const,
                accepted: true,
                persistenceMeters: 2.0,
                orientationStatus: 'DIRECTLY_MEASURED' as any,
                allow3DPlaneProjection: false,
              } as unknown as Joint;
            }),
          ...(activeRound.dipPlaneSurfaces || [])
            .filter(
              (ds) =>
                ds.panel === 'left_wall' || ds.panel === 'crown' || ds.panel === 'right_wall'
            )
            .map((ds) => {
              const srcPts =
                ds.outlinePolygon && ds.outlinePolygon.length >= 2 ? ds.outlinePolygon : ds.points;
              const metricPts = computePhysicalMetricPoints(
                srcPts,
                ds.panel,
                activeLocation,
                activeRound
              );
              return {
                id: ds.id,
                surface: (
                  ds.panel === 'left_wall'
                    ? 'leftWall'
                    : ds.panel === 'right_wall'
                    ? 'rightWall'
                    : 'crown'
                ) as SurfaceType,
                geometry: metricPts,
                traceAngle: ds.strike || ((ds.dipDirection - 90 + 360) % 360),
                strike: ds.strike || ((ds.dipDirection - 90 + 360) % 360),
                dip: ds.dipAmount || 45,
                dipDirection: ds.dipDirection || 90,
                set: (ds.setId && ds.setId !== 'unassigned' ? ds.setId : 'J1') as unknown as JointSet,
                featureType: 'joint' as const,
                confidence: 'High' as const,
                confidenceScore: 0.95,
                confidenceBreakdown: { detection: 95, trace: 95, geometric: 95, orientation: 95 },
                source: 'MANUAL' as const,
                accepted: true,
                persistenceMeters: 1.5,
                orientationStatus: 'DIRECTLY_MEASURED' as any,
                allow3DPlaneProjection: false,
              } as unknown as Joint;
            }),
        ];

        const convertedLithology: LithologyRegion[] = (activeRound.lithologyStrokes || [])
          .filter((st) => st.mode !== 'lithology_erase' && (st.panel === 'left_wall' || st.panel === 'crown' || st.panel === 'right_wall'))
          .map((st) => {
            const surf: SurfaceType =
              st.panel === 'left_wall'
                ? 'leftWall'
                : st.panel === 'right_wall'
                ? 'rightWall'
                : 'crown';
            const srcPts = st.polygon && st.polygon.length >= 3 ? st.polygon : st.points;
            let metricPolygon: Point2D[];
            if (srcPts.length >= 3 && (st.isClosed || (st.polygon && st.polygon.length >= 3))) {
              metricPolygon = srcPts.map((p) => {
                const [mPt] = computePhysicalMetricPoints([p], st.panel, activeLocation, activeRound);
                return mPt;
              });
            } else {
              // Open brush stroke: expand centerline with brush radius into ribbon polygon
              const halfM = Math.max(0.25, (st.brushRadius || 24) * 0.02);
              const mPts = srcPts.map((p) => {
                const [mPt] = computePhysicalMetricPoints([p], st.panel, activeLocation, activeRound);
                return mPt;
              });
              const leftSide: Point2D[] = [];
              const rightSide: Point2D[] = [];
              for (let i = 0; i < mPts.length; i++) {
                const prev = mPts[Math.max(0, i - 1)];
                const next = mPts[Math.min(mPts.length - 1, i + 1)];
                const dx = next.x - prev.x;
                const dy = next.y - prev.y;
                const len = Math.hypot(dx, dy) || 1;
                const nx = -dy / len;
                const ny = dx / len;
                leftSide.push({ x: mPts[i].x + nx * halfM, y: mPts[i].y + ny * halfM });
                rightSide.push({ x: mPts[i].x - nx * halfM, y: mPts[i].y - ny * halfM });
              }
              metricPolygon = [...leftSide, ...rightSide.reverse(), leftSide[0]];
            }
            const pat = (st.patternId || st.rockType || 'quartzite') as LithologyPatternType;
            return {
              id: st.id,
              surface: surf,
              polygon: metricPolygon,
              polygonPoints: metricPolygon,
              lithologyName: st.rockName || 'Lithology',
              lithologyType: st.rockType,
              rockType: st.rockType,
              patternType: pat,
              colorHex: st.color || '#fef08a',
              opacity: 0.35,
              description: st.rockName || 'Rock Mass',
              structuralFeatures: '',
              userApproved: true,
            };
          });

        const defQ = createDefaultQIndexParameters();
        const syntheticRecord: SavedProjectRecord = {
          id: `auto-round-${activeRound.id}`,
          projectName: projName,
          tunnelName: locName,
          location: locName,
          chainage: fromSt || `RD ${liveInterval.fromRd}m - ${liveInterval.toRd}m`,
          faceChainage: toSt || `RD ${liveInterval.toRd}m`,
          numericChainageMeters: liveInterval.toRd,
          date: activeRound.createdAt || activeRound.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
          savedAt: new Date().toISOString(),
          mappingMode: 'tunnel_3d',
          geometry: {
            width: activeLocation.widthM,
            height: activeLocation.heightM,
            wallHeight: activeLocation.wallHeightM || activeLocation.heightM * 0.58,
            leftWallArcLength: activeLocation.leftWallLengthM || activeLocation.wallHeightM || 4.2,
            rightWallArcLength: activeLocation.rightWallLengthM || activeLocation.wallHeightM || 4.2,
            crownArcLength: activeLocation.crownLengthM || activeLocation.widthM * 1.25,
            crownGeometry: (activeLocation.shape as any) || 'horseshoe',
            crownRadius: activeLocation.widthM * 0.5,
            crossSectionPoints: activeLocation.customCrossSectionPoints || [],
            hasLeftWall: activeLocation.hasLeftWall ?? activeLocation.customGeometry?.hasLeftWall ?? true,
            hasCrown: activeLocation.hasCrown ?? activeLocation.customGeometry?.hasCrown ?? true,
            hasRightWall: activeLocation.hasRightWall ?? activeLocation.customGeometry?.hasRightWall ?? true,
            hasInvert: activeLocation.hasInvert ?? activeLocation.customGeometry?.hasInvert ?? false,
            units: 'm',
            source: activeLocation.shape === 'freeform_custom' ? 'custom_profile' : 'manual',
          },
          settings: {
            projectName: projName,
            tunnelName: locName,
            location: locName,
            driveDirectionInput: String(activeRound.tunnelDriveDirection || 0),
            driveDirection: activeRound.tunnelDriveDirection || 0,
            chainage: fromSt || `RD ${liveInterval.fromRd}m - ${liveInterval.toRd}m`,
            faceChainage: toSt || `RD ${liveInterval.toRd}m`,
            roundLength: pullLen,
            date: activeRound.createdAt || activeRound.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
            mappedBy: activeRound.geologistName || '',
            lithology: activeRound.lithologyStrokes?.[0]?.rockName || 'Rock Mass',
          },
          joints: convertedJoints,
          lithologyRegions: convertedLithology,
          customJointSetOverrides: {},
          qIndexParams: {
            ...defQ,
            rqd: activeRound.qSystem?.rqd ?? 75,
            jn: activeRound.qSystem?.jn ?? 9,
            jr: activeRound.qSystem?.jr ?? 1.5,
            ja: activeRound.qSystem?.ja ?? 2,
            jw: activeRound.qSystem?.jw ?? 1,
            srf: activeRound.qSystem?.srf ?? 2.5,
            qValue: computeFieldQValue(activeRound.qSystem).qValue,
          },
          rmrParams: {
            intactStrengthRating: activeRound.rmrSystem?.ucsRating ?? 12,
            rqdRating: activeRound.rmrSystem?.rqdRating ?? 17,
            spacingRating: activeRound.rmrSystem?.spacingRating ?? 10,
            conditionRating: activeRound.rmrSystem?.conditionRating ?? 20,
            groundwaterRating: activeRound.rmrSystem?.waterRating ?? 10,
            orientationAdjustmentRating: activeRound.rmrSystem?.orientationAdj ?? -5,
          } as any,
        } as any;

        const existing = loadAllContinuousStripDatasets();
        const updated = syncSavedProjectsIntoStripDatasets(existing, [syntheticRecord]);
        saveAllContinuousStripDatasets(updated);
      } catch {
        // Non-blocking background sync
      }
    }, 650);
    return () => window.clearTimeout(syncTimer);
  }, [
    activeRound?.jointTraces,
    activeRound?.lithologyStrokes,
    activeRound?.structuralFeatures,
    activeRound?.dipPlaneSurfaces,
    activeRound?.show3DPlanePreview,
    activeRound?.chainageFrom,
    activeRound?.chainageTo,
    activeRound?.pullLengthMeters,
    activeRound?.tunnelDriveDirection,
    activeLocation,
    activeProject,
  ]);

  // Automatically stamp active geologist name & PNG signature into active round based on role
  useEffect(() => {
    if (!activeRound?.id || !activeGeologist) return;
    setStore((prev) => {
      const idx = prev.rounds.findIndex((r) => r.id === activeRound.id);
      if (idx === -1) return prev;
      const target = prev.rounds[idx];
      const stamped = stampGeologistSignatureIntoRound(target, activeGeologist);
      if (
        stamped.contractorGeologistSign === target.contractorGeologistSign &&
        stamped.contractorGeologistName === target.contractorGeologistName &&
        stamped.consultantGeologistSign === target.consultantGeologistSign &&
        stamped.consultantGeologistName === target.consultantGeologistName &&
        stamped.clientGeologistSign === target.clientGeologistSign &&
        stamped.clientGeologistName === target.clientGeologistName
      ) {
        return prev;
      }
      const nextRounds = [...prev.rounds];
      nextRounds[idx] = stamped;
      return { ...prev, rounds: nextRounds };
    });
  }, [activeRound?.id, activeGeologist?.id, activeGeologist?.pngSignatureDataUrl]);

  // Stage 1: New Project & New Tunnel Location Modal / Form state
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjClient, setNewProjClient] = useState('');
  const [newProjContractor, setNewProjContractor] = useState('');
  const [newProjConsultant, setNewProjConsultant] = useState('');

  const [showNewLocationForm, setShowNewLocationForm] = useState(false);
  const [newLocName, setNewLocName] = useState('');
  const [newLocShape, setNewLocShape] = useState<FieldTunnelShapeType | ''>('');
  const [newLocWidth, setNewLocWidth] = useState<string>('');
  const [newLocHeight, setNewLocHeight] = useState<string>('');
  const [newLocWallHeight, setNewLocWallHeight] = useState<string>('');
  const [newLocCrownRadius, setNewLocCrownRadius] = useState<string>('');
  const [newLocAzimuth, setNewLocAzimuth] = useState<string>('');
  const [newLocInclination, setNewLocInclination] = useState<string>('90');
  const [newLocExcavationMode, setNewLocExcavationMode] = useState('');
  const [newLocExcavationApproach, setNewLocExcavationApproach] = useState('Full Face');
  const [locValidationAttempted, setLocValidationAttempted] = useState(false);
  const [setupWizardToast, setSetupWizardToast] = useState<string | null>(null);
  const newLocNameInputRef = useRef<HTMLInputElement | null>(null);
  const newLocShapeSelectRef = useRef<HTMLSelectElement | null>(null);
  const newLocWidthInputRef = useRef<HTMLInputElement | null>(null);
  const newLocHeightInputRef = useRef<HTMLInputElement | null>(null);
  const [newLocCustomPoints, setNewLocCustomPoints] = useState<
    { x: number; y: number }[] | undefined
  >(undefined);
  const [newLocCustomGeometry, setNewLocCustomGeometry] = useState<
    TunnelGeometry | undefined
  >(undefined);
  const [customBuilderTarget, setCustomBuilderTarget] = useState<
    'new_location' | 'edit_location' | 'active_location' | null
  >(null);
  const [customBuilderLocationId, setCustomBuilderLocationId] = useState<string | null>(null);

  // Edit Project State
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjName, setEditProjName] = useState('');
  const [editProjClient, setEditProjClient] = useState('');
  const [editProjContractor, setEditProjContractor] = useState('');
  const [editProjConsultant, setEditProjConsultant] = useState('');
  const [editProjChainageInterval, setEditProjChainageInterval] = useState<number>(25);

  // Edit Location State
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [editLocName, setEditLocName] = useState('');
  const [editLocShape, setEditLocShape] = useState<FieldTunnelShapeType>('d_shaped');
  const [editLocWidth, setEditLocWidth] = useState(8.5);
  const [editLocHeight, setEditLocHeight] = useState(7.5);
  const [editLocWallHeight, setEditLocWallHeight] = useState(4.0);
  const [editLocCrownRadius, setEditLocCrownRadius] = useState(4.25);
  const [editLocAzimuth, setEditLocAzimuth] = useState(45);
  const [editLocInclination, setEditLocInclination] = useState(90);
  const [editLocExcavationMode, setEditLocExcavationMode] = useState('Drill & Blast (Full Face)');
  const [editLocExcavationApproach, setEditLocExcavationApproach] = useState('Full Face');

  // Sequential Setup Window step: Surface Type (for Surface Mapping) -> 1. Project -> 2. Location -> 3. Face / Station
  const [setupWindowStep, setSetupWindowStep] = useState<
    'surface_type' | 'project' | 'location' | 'face'
  >(() => (initialMappingDomain !== 'TUNNEL' && !resumeAtLastStage ? 'surface_type' : 'project'));
  const [setupLayoutMode, setSetupLayoutMode] = useState<'wizard' | 'columns'>('wizard');

  // New Face / Station modal state (asks Face Details + Field vs Photogrammetry Method)
  const [showNewFaceModal, setShowNewFaceModal] = useState(false);
  const [newFaceChainageFrom, setNewFaceChainageFrom] = useState('');
  const [newFacePullLength, setNewFacePullLength] = useState<string>('');
  const [newFaceGeologist, setNewFaceGeologist] = useState('');
  const [newFaceExcavationMode, setNewFaceExcavationMode] = useState('');
  const [faceValidationAttempted, setFaceValidationAttempted] = useState(false);
  const newFaceChainageInputRef = useRef<HTMLInputElement | null>(null);
  const newFacePullInputRef = useRef<HTMLInputElement | null>(null);
  const [newFaceMethod, setNewFaceMethod] = useState<'field_mapping' | 'photo_mapping'>(
    initialWorkflowMode
  );

  // Photogrammetry Dual-Canvas Face Mapping States (Clean Outline on Left + Rock Photo on Right, Crown on Bottom)
  const [confirmedPhotoJointIds, setConfirmedPhotoJointIds] = useState<Set<string>>(() => new Set());
  const [isPeekingTracesOnPhoto, setIsPeekingTracesOnPhoto] = useState<boolean>(false);
  const [pendingPhotogrammetryJoint, setPendingPhotogrammetryJoint] = useState<FieldJointTrace | null>(null);
  const [photogrammetryDuplicateWarning, setPhotogrammetryDuplicateWarning] = useState<{
    matchId: string;
    distance: number;
  } | null>(null);

  // Photogrammetry Dual-Canvas View & Realtime Sync States
  const [isPhotogrammetryDualCanvas, setIsPhotogrammetryDualCanvas] = useState<boolean>(false);
  const [syncPhotoZoomPan, setSyncPhotoZoomPan] = useState<boolean>(true);
  const [photoBrightness, setPhotoBrightness] = useState<number>(100);
  const [photoContrast, setPhotoContrast] = useState<number>(100);
  const [photoMatlabFilter, setPhotoMatlabFilter] = useState<boolean>(false);
  const [splitPhotoFilter, setSplitPhotoFilter] = useState<SplitPhotoFilterType>('normal');
  const [syncCursorCoord, setSyncCursorCoord] = useState<FieldPoint2D | null>(null);
  const [dualCanvasMobileTab, setDualCanvasMobileTab] = useState<'map' | 'photo' | 'split'>('map');
  const [photoCanvasViewMode, setPhotoCanvasViewMode] = useState<'2d' | '3d'>('2d');
  const [photoCanvasTheme, setPhotoCanvasTheme] = useState<'light' | 'dark'>('light');
  const photoCanvasSvgRef = useRef<SVGSVGElement | null>(null);

  // Default authentic high-contrast rock photograph if user hasn't uploaded one yet
  const defaultSampleFacePhoto = useMemo(() => {
    if (!activeLocation) return '';
    try {
      const geom =
        activeLocation.customGeometry ||
        createTunnelGeometry(
          activeLocation.widthM || 8.5,
          activeLocation.heightM || 7.5,
          4.0,
          'd_shaped'
        );
      return generateSampleTunnelPhotograph('face', geom);
    } catch {
      return '';
    }
  }, [activeLocation]);

  const effectiveFacePhotoDataUrl = useMemo(() => {
    const p = activeRound?.collectedPhotos
      ? activeRound.collectedPhotos.slice().reverse().find((ph) => ph.panel === 'face')
      : undefined;
    return p?.dataUrl || defaultSampleFacePhoto;
  }, [activeRound?.collectedPhotos, defaultSampleFacePhoto]);

  // Shift key peeking: hold Shift to temporarily reveal confirmed joints over rock photo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsPeekingTracesOnPhoto(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsPeekingTracesOnPhoto(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);



  // Face Canvas Layer Shuffle & Visibility States
  const [canvasLayerOrder, setCanvasLayerOrder] = useState<CanvasLayerId[]>(DEFAULT_CANVAS_LAYER_ORDER);
  const [canvasLayerVisibility, setCanvasLayerVisibility] = useState<Record<CanvasLayerId, boolean>>({
    photo: true,
    underlay_grid: true,
    lithology: true,
    dip_surfaces: true,
    features: true,
    water: true,
    joints: true,
    channels: true,
    design_outline: true,
  });
  const [isLayerShuffleModalOpen, setIsLayerShuffleModalOpen] = useState<boolean>(false);
  const [isProjectConfigModalOpen, setIsProjectConfigModalOpen] = useState<boolean>(false);
  const [fieldRmrParams, setFieldRmrParams] = useState<RmrParameters>(() => createDefaultRmrParameters());
  const [fieldQIndexParams, setFieldQIndexParams] = useState<QIndexParameters>(() => createDefaultQIndexParameters());
  const [fieldQParamStatus, setFieldQParamStatus] = useState<Record<QSystemParamKey, ParameterInputStatus>>(() => createDefaultQParamStatus());

  // Canvas Element Label Text Size (user-editable from toolbar, 9px to 32px)
  const [canvasTextSize, setCanvasTextSize] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem('eswa_canvas_text_size_v1'));
      if (saved && saved >= 9 && saved <= 32) return saved;
    }
    return 15;
  });

  const handleUpdateCanvasTextSize = useCallback((newSize: number) => {
    const clamped = Math.max(9, Math.min(32, Math.round(newSize)));
    setCanvasTextSize(clamped);
    try {
      localStorage.setItem('eswa_canvas_text_size_v1', String(clamped));
    } catch {
      // safe
    }
  }, []);

  const [selectedVeinBandId, setSelectedVeinBandId] = useState<string | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [selectedDipSurfaceId, setSelectedDipSurfaceId] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [is3DJointInspectorOpen, setIs3DJointInspectorOpen] = useState<boolean>(false);
  const [inspectedJointId, setInspectedJointId] = useState<string | null>(null);
  const [inspectedDipSurfaceId, setInspectedDipSurfaceId] = useState<string | null>(null);
  const [inspectTargetType, setInspectTargetType] = useState<'joint' | 'dip_surface'>('joint');
  const [isInspectionModeActive, setIsInspectionModeActive] = useState<boolean>(false);
  const [autoOpen3DInspector, setAutoOpen3DInspector] = useState<boolean>(() => {
    try {
      return localStorage.getItem('eswa_auto_open_3d_inspector_v1') === 'true';
    } catch {
      return false;
    }
  });
  const toggleAutoOpen3DInspector = useCallback(() => {
    setAutoOpen3DInspector((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('eswa_auto_open_3d_inspector_v1', String(next));
      } catch {
        // safe
      }
      setStatusMessage(
        next
          ? 'Auto-Open 3D Joint Inspector enabled: finishes each traced joint into 3D Inspector.'
          : 'Auto-Open 3D Joint Inspector disabled: use manual 3D Joint Inspector button.'
      );
      return next;
    });
  }, []);
  const [pendingLinkedContinuationPrompt, setPendingLinkedContinuationPrompt] = useState<{
    sourceTraceId: string;
    sourcePanel: FieldPanelId;
    candidates: LinkedPanelContinuationCandidate[];
    openInspectorAfter: boolean;
  } | null>(null);
  const activeTunnelSpatialGeometry = useMemo<TunnelSpatialGeometry | null>(() => {
    if (!activeLocation || !activeRound) return null;
    const fGeom = computePanelCanvasGeometry('face', activeLocation, activeRound);
    const evalCustom = activeLocation?.customGeometry?.customProfile
      ? evaluateCustomProfileGeometry(activeLocation.customGeometry.customProfile)
      : null;
    const crossPts =
      evalCustom?.crossSectionPoints ||
      activeLocation?.customGeometry?.crossSectionPoints ||
      activeLocation?.customCrossSectionPoints;

    return {
      widthM: fGeom?.tunnelW || activeLocation?.widthM || 8.5,
      heightM: fGeom?.tunnelH || activeLocation?.heightM || 7.5,
      wallHeightM: fGeom?.splHeightM || activeLocation?.wallHeightM || activeLocation?.heightM || 4.2,
      leftWallHeightM:
        activeLocation?.customGeometry?.leftWallHeight ??
        fGeom?.leftWallLengthM ??
        activeLocation?.wallHeightM ??
        4.2,
      rightWallHeightM:
        activeLocation?.customGeometry?.rightWallHeight ??
        fGeom?.rightWallLengthM ??
        activeLocation?.wallHeightM ??
        4.2,
      crownRadiusM: activeLocation?.crownRadiusM,
      pullLengthM:
        mappingDomain === 'BENCH' || mappingDomain === 'SLOPE'
          ? Math.max(0.5, Number(surfaceParams.bermWidthMeters) || 5.0)
          : activeRound?.pullLengthMeters || 3.0,
      driveAzimuthDeg: activeRound?.tunnelDriveDirection ?? activeLocation?.defaultDriveAzimuth,
      currentChainageM: parseFloat(activeRound.chainageTo) || 100,
      tunnelShape: isVerticalShaftMode ? 'circular' : (activeLocation?.shape || 'd_shaped'),
      crossSectionPoints: crossPts,
      customProfile: activeLocation?.customGeometry?.customProfile,
      hasLeftWall: fGeom?.hasLeftWall ?? true,
      hasRightWall: fGeom?.hasRightWall ?? true,
      hasCrown: fGeom?.hasCrown ?? true,
      hasInvert: mappingDomain !== 'TUNNEL' ? false : (fGeom?.hasInvert ?? true),
      isClosed: fGeom?.isClosed ?? true,
      isVerticalShaft: isVerticalShaftMode,
      mappingDomain,
      excavationApproach: activeRound?.excavationApproach,
      shaftHalfSide: activeRound?.shaftHalfSide || 'left_half',
      shaftCenterMedianStatus: activeRound?.shaftCenterMedianStatus || 'closed',
    };
  }, [
    activeLocation,
    activeRound,
    mappingDomain,
    surfaceParams.bermWidthMeters,
    isVerticalShaftMode,
  ]);
  const [lastCompletedBoundaryOption, setLastCompletedBoundaryOption] =
    useState<CrossPortionBoundaryOption | null>(null);
  const [boundarySnapBeacon, setBoundarySnapBeacon] = useState<{
    panel: FieldPanelId;
    point: FieldPoint2D;
    label: string;
    sourcePanel: FieldPanelId;
    sourcePanelLabel: string;
    tool: string;
  } | null>(null);

  const [freePlaneDraft, setFreePlaneDraft] = useState<FreePlaneDraftState>({
    active: false,
    anchorMetric: { x: 1.5, y: 4.25, z: 3.75 },
    dipDirection: 135,
    dipAmount: 60,
    crownDipSign: '+90',
    setId: 'J1',
    isLocked: false,
    planeDisplayMode: 'CLIPPED',
    enabledCutPanels: { face: true, left_wall: true, crown: true, right_wall: true },
  });
  const [freePlaneNotice, setFreePlaneNotice] = useState<string | null>(null);

  // Double-tap & double-click tracker to jump into 3D Joint Inspector for a joint set
  const lastJointTapTimeRef = useRef<{ id: string; time: number } | null>(null);
  const isDualTracerInspectorSplitRef = useRef<boolean>(false);
  const handleOpen3DForJoint = useCallback((jointId: string) => {
    setSelectedTraceId(jointId);
    setSelectedDipSurfaceId(null);
    setInspectedJointId(jointId);
    setInspectTargetType('joint');
    if (!isDualTracerInspectorSplitRef.current) {
      setIs3DJointInspectorOpen(true);
    }
  }, []);

  const handleOpen3DForDipSurface = useCallback((dipSurfId: string) => {
    setSelectedDipSurfaceId(dipSurfId);
    setSelectedTraceId(null);
    setInspectedDipSurfaceId(dipSurfId);
    setInspectTargetType('dip_surface');
    if (!isDualTracerInspectorSplitRef.current) {
      setIs3DJointInspectorOpen(true);
    }
  }, []);

  const handleJointTextPointerUp = useCallback((e: React.PointerEvent, jointId: string) => {
    e.stopPropagation();
    if (isInspectionModeActive) {
      handleOpen3DForJoint(jointId);
      return;
    }
    const now = Date.now();
    const prevTap = lastJointTapTimeRef.current;
    if (prevTap && prevTap.id === jointId && now - prevTap.time < 350) {
      lastJointTapTimeRef.current = null;
      handleOpen3DForJoint(jointId);
    } else {
      lastJointTapTimeRef.current = { id: jointId, time: now };
    }
  }, [handleOpen3DForJoint, isInspectionModeActive]);

  // Stage 4: Field Mapping Canvas State (Single Panel in Stage 4; Full 4-Panel in Stage 5 Group Joints; or 3D Tunnel Mode)
  const [activePanel, setActivePanel] = useState<FieldPanelId>(() =>
    resumeAtLastStage && savedResume?.activePanel ? savedResume.activePanel : 'face'
  );

  const activePanelUploadedPhoto = useMemo(() => {
    if (!activeRound?.collectedPhotos) return null;
    return (
      activeRound.collectedPhotos
        .slice()
        .reverse()
        .find(
          (ph) =>
            ph.panel === activePanel &&
            Boolean(ph.dataUrl && ph.dataUrl.trim().length > 0)
        ) || null
    );
  }, [activeRound?.collectedPhotos, activePanel]);

  const hasPhotoForActivePanel = Boolean(activePanelUploadedPhoto?.dataUrl);

  const effectiveActivePanelPhotoDataUrl = useMemo(() => {
    if (activePanelUploadedPhoto?.dataUrl) {
      return activePanelUploadedPhoto.dataUrl;
    }
    // Only fall back to sample photo on the face if user has not uploaded one yet in photogrammetry mode
    if (workflowMode === 'photo_mapping' && activePanel === 'face') {
      return defaultSampleFacePhoto;
    }
    return '';
  }, [activePanelUploadedPhoto, activePanel, workflowMode, defaultSampleFacePhoto]);

  // Split option is shown ONLY in photogrammetry mode AND ONLY if a photo is uploaded for the active portion
  const canShowSplitOption =
    workflowMode === 'photo_mapping' && hasPhotoForActivePanel;

  // Auto-collapse split view if current panel has no photo or in field mapping mode
  useEffect(() => {
    if (!canShowSplitOption && dualCanvasMobileTab === 'split') {
      setDualCanvasMobileTab('map');
    }
  }, [canShowSplitOption, dualCanvasMobileTab]);
  const [is3DMappingMode, setIs3DMappingMode] = useState<boolean>(() =>
    resumeAtLastStage && typeof savedResume?.is3DMappingMode === 'boolean'
      ? savedResume.is3DMappingMode && initialMappingDomain === 'TUNNEL'
      : false
  );
  const [syncTrace3DState, setSyncTrace3DState] = useState<Field3DSyncTraceState | null>(null);

  // Surface mapping domains (Trench, Rock Surface, Slope, Bench) strictly use 2D canvas - reset 3D mode
  useEffect(() => {
    if (mappingDomain !== 'TUNNEL' && is3DMappingMode) {
      setIs3DMappingMode(false);
    }
  }, [mappingDomain, is3DMappingMode]);

  // Automatically persist where the user is working (debounced so it never blocks drawing, plus immediate flush on unmount)
  const persistResumeRef = useRef<() => void>(() => {});
  persistResumeRef.current = () => {
    const curDom = mappingDomainRef.current;
    if (curDom === 'TUNNEL') {
      const curSub = undergroundSubModeRef.current;
      saveFieldMappingResumeState(
        {
          stage,
          activeProjectId: activeProject?.id || store.activeProjectId,
          activeLocationId: activeLocation?.id || store.activeLocationId,
          activeRoundId: activeRound?.id || store.activeRoundId,
          activePanel,
          is3DMappingMode,
          mappingDomain: 'TUNNEL',
          undergroundSubMode: curSub,
          chainageLabel: activeRound
            ? `CH ${activeRound.chainageFrom}m–${activeRound.chainageTo}m`
            : 'Field Session',
          locationLabel: activeLocation?.name || activeProject?.projectName || 'Tunnel Heading',
          stageLabel: FIELD_STAGE_LABELS[stage] || stage,
          updatedAt: new Date().toISOString(),
        },
        'TUNNEL',
        curSub
      );
    } else {
      saveSurfaceMappingResumeState({
        subType: curDom as SurfaceMappingSubType,
        stage,
        activeProjectId: activeProject?.id || store.activeProjectId,
        activeLocationId: activeLocation?.id || store.activeLocationId,
        activeRoundId: activeRound?.id || store.activeRoundId,
        activePanel,
        workflowMode: workflowMode === 'photo_mapping' ? 'PHOTOGRAMMETRY' : 'FIELD',
        stationLabel: activeRound
          ? `Station ${activeRound.chainageFrom}m–${activeRound.chainageTo}m`
          : 'Surface Session',
        locationLabel: activeLocation?.name || activeProject?.projectName || 'Surface Exposure',
        stageLabel: stage,
        updatedAt: new Date().toISOString(),
      });
      saveFieldMappingResumeState(
        {
          stage,
          activeProjectId: activeProject?.id || store.activeProjectId,
          activeLocationId: activeLocation?.id || store.activeLocationId,
          activeRoundId: activeRound?.id || store.activeRoundId,
          activePanel,
          is3DMappingMode,
          mappingDomain: curDom,
          chainageLabel: activeRound
            ? `Station ${activeRound.chainageFrom}m–${activeRound.chainageTo}m`
            : 'Surface Session',
          locationLabel: activeLocation?.name || activeProject?.projectName || 'Surface Exposure',
          stageLabel: FIELD_STAGE_LABELS[stage] || stage,
          updatedAt: new Date().toISOString(),
        },
        curDom
      );
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistResumeRef.current();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    stage,
    activeProject?.id,
    activeProject?.projectName,
    activeLocation?.id,
    activeLocation?.name,
    activeRound?.id,
    activeRound?.chainageFrom,
    activeRound?.chainageTo,
    store.activeProjectId,
    store.activeLocationId,
    store.activeRoundId,
    activePanel,
    is3DMappingMode,
  ]);

  useEffect(() => {
    return () => {
      persistResumeRef.current();
    };
  }, []);

  const canvasViewMode: 'unfolded_t' | 'single_panel' =
    stage === 'joint_grouping' ? 'unfolded_t' : 'single_panel';
  const drawingPanelRef = useRef<FieldPanelId>('face');
  const [activeTool, setActiveTool] = useState<FieldCanvasTool>('1_lithology');
  const isDualTracerInspectorSplit =
    stage === 'field_canvas' &&
    Boolean(activeProject && activeLocation && activeRound) &&
    (activeTool === '3_joint_trace' || activeTool === '4_dip_surface');
  isDualTracerInspectorSplitRef.current = isDualTracerInspectorSplit;

  useEffect(() => {
    if (!isDualTracerInspectorSplit || !activeRound) return;
    if (activeTool === '4_dip_surface') {
      setInspectTargetType('dip_surface');
      const existingDip =
        activeRound.dipPlaneSurfaces.find((d) => d.id === (selectedDipSurfaceId || inspectedDipSurfaceId)) ||
        activeRound.dipPlaneSurfaces[activeRound.dipPlaneSurfaces.length - 1];
      if (existingDip) {
        if (selectedDipSurfaceId !== existingDip.id) setSelectedDipSurfaceId(existingDip.id);
        if (inspectedDipSurfaceId !== existingDip.id) setInspectedDipSurfaceId(existingDip.id);
        setLiveDipDirection(existingDip.dipDirection);
        setLiveDipAmount(existingDip.dipAmount);
        if (activeTunnelSpatialGeometry) {
          setLiveCrownSign(
            isDipDirectionInwardForPanel(
              existingDip.dipDirection,
              existingDip.panel || activePanel,
              activeTunnelSpatialGeometry
            ) === 'outwards'
              ? '-90'
              : '+90'
          );
        } else if (existingDip.crownDipSign) {
          setLiveCrownSign(existingDip.crownDipSign);
        }
      }
    } else if (activeTool === '3_joint_trace') {
      setInspectTargetType('joint');
      const nonProjectedTraces = activeRound.jointTraces.filter((t) => !t.isProjectedCut);
      const existingTrace =
        nonProjectedTraces.find((t) => t.id === (selectedTraceId || inspectedJointId)) ||
        nonProjectedTraces[nonProjectedTraces.length - 1];
      if (existingTrace) {
        if (selectedTraceId !== existingTrace.id) setSelectedTraceId(existingTrace.id);
        if (inspectedJointId !== existingTrace.id) setInspectedJointId(existingTrace.id);
        setLiveDipDirection(existingTrace.dipDirection);
        setLiveDipAmount(existingTrace.dipAmount);
        if (activeTunnelSpatialGeometry) {
          setLiveCrownSign(
            isDipDirectionInwardForPanel(
              existingTrace.dipDirection,
              existingTrace.panel || activePanel,
              activeTunnelSpatialGeometry
            ) === 'outwards'
              ? '-90'
              : '+90'
          );
        } else if (existingTrace.crownDipSign) {
          setLiveCrownSign(existingTrace.crownDipSign);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool, stage, activeRound?.id]);

  const [selectedRockType, setSelectedRockType] = useState<FieldLithologyId>('quartzite');
  const [lithologySubMode, setLithologySubMode] = useState<'paint' | 'erase_area'>('paint');
  const [showOtherRockSearch, setShowOtherRockSearch] = useState(false);
  const [rockSearchQuery, setRockSearchQuery] = useState('');

  // Canvas Zoom In / Zoom Out & Pan state (1000x1000 world space)
  const [canvasZoom, setCanvasZoom] = useState<number>(1);
  const [canvasPan, setCanvasPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isCanvasPanMode, setIsCanvasPanMode] = useState<boolean>(false);
  const [panDragOrigin, setPanDragOrigin] = useState<{
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Panel Move / Rotate / MirrorVertical / MirrorHorizontal state for Left Wall, Crown, Right Wall (non-Face panels)
  const [isPanelMoveMode, setIsPanelMoveMode] = useState<boolean>(false);
  const [transformTargetPanel, setTransformTargetPanel] = useState<
    'left_wall' | 'crown' | 'right_wall' | 'shaft_sn'
  >('crown');
  const [panelMoveDrag, setPanelMoveDrag] = useState<{
    panel: 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn';
    startSvgX: number;
    startSvgY: number;
    startOffsetX: number;
    startOffsetY: number;
    isTCanvas: boolean;
  } | null>(null);

  const activeStageTransformMode: FieldTransformStageMode =
    stage === 'joint_grouping' ? 'joint_grouping' : 'field_canvas';

  // Surface Segmented Mapping Mode (e.g. 10m surface split into 2m x 5 segments)
  const [isSurfaceSegmentedMode, setIsSurfaceSegmentedMode] = useState<boolean>(false);
  const [surfaceSegmentSpanM, setSurfaceSegmentSpanM] = useState<number>(2.0);
  const [surfaceActiveSegmentIdx, setSurfaceActiveSegmentIdx] = useState<number>(0);

  const surfaceSegments: SurfaceSegmentItem[] = useMemo(() => {
    if (mappingDomain === 'TUNNEL' || !activeLocation) return [];
    return computeSurfaceSegments(activeLocation.widthM || 10, surfaceSegmentSpanM);
  }, [mappingDomain, activeLocation?.widthM, surfaceSegmentSpanM]);

  const activeSurfaceSegment: SurfaceSegmentItem | undefined = useMemo(() => {
    if (surfaceSegments.length === 0) return undefined;
    return surfaceSegments[Math.max(0, Math.min(surfaceSegments.length - 1, surfaceActiveSegmentIdx))];
  }, [surfaceSegments, surfaceActiveSegmentIdx]);

  const jumpToSurfaceSegment = useCallback((segIdx: number, overrideSpanM?: number) => {
    if (!activeLocation || !activeRound) return;
    const spanM = overrideSpanM ?? surfaceSegmentSpanM;
    const totalW = activeLocation.widthM || 10;
    const segs = computeSurfaceSegments(totalW, spanM);
    if (segs.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(segs.length - 1, segIdx));
    setSurfaceActiveSegmentIdx(clampedIdx);

    const dispGeom = computeDisplayPanelGeometry(
      'face',
      activeLocation,
      activeRound,
      activeStageTransformMode
    );
    const targetBox = {
      x: dispGeom.boxX,
      y: dispGeom.boxY,
      w: dispGeom.boxW,
      h: dispGeom.boxH,
    };

    const targetView = computeSegmentCanvasViewBox(
      clampedIdx,
      segs.length,
      targetBox,
      spanM,
      totalW
    );

    setCanvasZoom(targetView.zoom);
    setCanvasPan({ x: targetView.panX, y: targetView.panY });
    setIsCanvasPanMode(false);
  }, [activeLocation, surfaceSegmentSpanM, activeRound, activeStageTransformMode]);

  useEffect(() => {
    if (
      activePanel === 'left_wall' ||
      activePanel === 'crown' ||
      activePanel === 'right_wall' ||
      activePanel === 'shaft_sn'
    ) {
      setTransformTargetPanel(activePanel);
    } else if (stage === 'field_canvas') {
      setIsPanelMoveMode(false);
    }
  }, [activePanel, stage]);

  // If custom tunnel shape or Vertical Shaft Half-Face mode leaves a portion open, ensure activePanel & transformTargetPanel fall back to an available panel
  useEffect(() => {
    if (!activeLocation || !activeRound) return;
    if (isVerticalShaftMode) {
      const activePanels = getActiveVerticalShaftPanels(activeRound);
      if (!activePanels.includes(activePanel)) {
        setActivePanel('face');
      }
      const activeWallPanels = activePanels.filter(
        (p): p is 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn' => p !== 'face'
      );
      if (activeWallPanels.length > 0 && !activeWallPanels.includes(transformTargetPanel)) {
        setTransformTargetPanel(activeWallPanels[0]);
      }
      return;
    }
    const fGeom = computePanelCanvasGeometry('face', activeLocation, activeRound);
    if (
      (activePanel === 'left_wall' && !fGeom.hasLeftWall) ||
      (activePanel === 'crown' && !fGeom.hasCrown) ||
      (activePanel === 'right_wall' && !fGeom.hasRightWall)
    ) {
      setActivePanel('face');
    }
    if (
      (transformTargetPanel === 'left_wall' && !fGeom.hasLeftWall) ||
      (transformTargetPanel === 'crown' && !fGeom.hasCrown) ||
      (transformTargetPanel === 'right_wall' && !fGeom.hasRightWall)
    ) {
      if (fGeom.hasCrown) setTransformTargetPanel('crown');
      else if (fGeom.hasLeftWall) setTransformTargetPanel('left_wall');
      else if (fGeom.hasRightWall) setTransformTargetPanel('right_wall');
    }
  }, [activeLocation, activeRound, activePanel, transformTargetPanel, isVerticalShaftMode]);

  const updatePanelTransform = (
    panel: 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn',
    updater: (
      prev: ReturnType<typeof getFieldPanelTransform>
    ) => ReturnType<typeof getFieldPanelTransform>
  ) => {
    const mode: FieldTransformStageMode =
      stage === 'joint_grouping' ? 'joint_grouping' : 'field_canvas';
    updateActiveRound((r) => {
      const current = getFieldPanelTransform(r, panel, mode);
      const next = updater(current);
      // Persist as Ideal Position isolated by domain and underground sub-mode (Tunnel vs Vertical Shaft)
      saveIdealPanelTransform(
        panel,
        next,
        mode,
        mappingDomainRef.current,
        undergroundSubModeRef.current
      );
      if (mode === 'joint_grouping') {
        return {
          ...r,
          groupJointPanelTransforms: {
            ...(r.groupJointPanelTransforms || {}),
            [panel]: next,
          },
        };
      }
      return {
        ...r,
        panelTransforms: {
          ...(r.panelTransforms || {}),
          [panel]: next,
        },
      };
    });
  };

  const lockCurrentPanelAsIdealPosition = (
    panel: 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn'
  ) => {
    if (!activeRound) return;
    const mode: FieldTransformStageMode =
      stage === 'joint_grouping' ? 'joint_grouping' : 'field_canvas';
    const current = getFieldPanelTransform(activeRound, panel, mode);
    saveIdealPanelTransform(
      panel,
      current,
      mode,
      mappingDomainRef.current,
      undergroundSubModeRef.current
    );
    setIsPanelMoveMode(false);
    setStore((prev) => ({
      ...prev,
      idealPanelTransforms:
        mode === 'field_canvas'
          ? { ...(prev.idealPanelTransforms || {}), [panel]: current }
          : prev.idealPanelTransforms,
      idealGroupJointPanelTransforms:
        mode === 'joint_grouping'
          ? { ...(prev.idealGroupJointPanelTransforms || {}), [panel]: current }
          : prev.idealGroupJointPanelTransforms,
      rounds: prev.rounds.map((r) =>
        mode === 'joint_grouping'
          ? {
              ...r,
              groupJointPanelTransforms: {
                ...(r.groupJointPanelTransforms || {}),
                [panel]: current,
              },
            }
          : {
              ...r,
              panelTransforms: {
                ...(r.panelTransforms || {}),
                [panel]: current,
              },
            }
      ),
    }));
  };

  // Tool 2: Vein Band vs Foliation Plane Direction sub-mode + Other / Search Vein & Foliation
  const [veinOrFoliationSubMode, setVeinOrFoliationSubMode] = useState<
    'vein_band' | 'foliation_plane'
  >('vein_band');
  const [selectedVeinRockId, setSelectedVeinRockId] = useState<string>('quartz_vein');
  const [showOtherVeinSearch, setShowOtherVeinSearch] = useState(false);
  const [veinSearchQuery, setVeinSearchQuery] = useState('');

  // Tool 5: Structural / Geological Feature type
  const [selectedGeoFeatureType, setSelectedGeoFeatureType] =
    useState<FieldStructuralFeatureType>('fault');
  // Fault & Fold structural options
  const [selectedFaultSubType, setSelectedFaultSubType] =
    useState<FieldFaultSubType>('normal');
  const [selectedFaultElementRole, setSelectedFaultElementRole] =
    useState<FieldFaultElementRole>('fault_plane');
  const [showHwFwBadges, setShowHwFwBadges] = useState<boolean>(true);
  const [selectedFoldSubType, setSelectedFoldSubType] =
    useState<FieldFoldSubType>('anticline');
  const [selectedFoldElementRole, setSelectedFoldElementRole] =
    useState<FieldFoldElementRole>('fold_axis');
  const [showFoldLimbCrestBadges, setShowFoldLimbCrestBadges] = useState<boolean>(true);

  // Lithology Custom Colour & Gradient Picker + Alternating Sedimentary/Metamorphic Bands
  const [activeColorFamilyId, setActiveColorFamilyId] = useState<string>('red');
  const [alternatingBandMode, setAlternatingBandMode] = useState<boolean>(false);
  const [alternatingRockIds, setAlternatingRockIds] = useState<string[]>([
    'sandstone',
    'shale',
  ]);
  const [alternatingSpacingPx, setAlternatingSpacingPx] = useState<number>(18);
  const [alternatingAngleDeg, setAlternatingAngleDeg] = useState<number>(() => {
    return activeRound?.alternateLithologyConfig?.angleDeg ?? -22;
  });
  const [lithologyPatternAngle, setLithologyPatternAngle] = useState<number>(() => {
    return activeRound?.lithologyPatternAngle ?? 0;
  });

  useEffect(() => {
    if (activeRound?.alternateLithologyConfig?.angleDeg !== undefined) {
      setAlternatingAngleDeg(activeRound.alternateLithologyConfig.angleDeg);
    }
    if (activeRound?.alternateLithologyConfig?.enabled !== undefined) {
      setAlternatingBandMode(activeRound.alternateLithologyConfig.enabled);
    }
    if (activeRound?.lithologyPatternAngle !== undefined) {
      setLithologyPatternAngle(activeRound.lithologyPatternAngle);
    }
  }, [
    activeRound?.alternateLithologyConfig?.angleDeg,
    activeRound?.alternateLithologyConfig?.enabled,
    activeRound?.lithologyPatternAngle,
  ]);

  // Multi-Band Alternate Lithology Engine
  const [activePlacingBandId, setActivePlacingBandId] = useState<string | null>(null);
  const [selectedBandId, setSelectedBandId] = useState<string | null>(null);
  const [hoverCanvasPoint, setHoverCanvasPoint] = useState<FieldPoint2D | null>(null);
  const [alternateLithologyMode, setAlternateLithologyMode] = useState<
    'layered_bands' | 'uniform_stripes'
  >('layered_bands');

  const currentBands: FieldLithologyBandItem[] = useMemo(() => {
    if (
      activeRound?.alternateLithologyConfig?.bands &&
      activeRound.alternateLithologyConfig.bands.length > 0
    ) {
      return activeRound.alternateLithologyConfig.bands;
    }
    return [
      {
        id: 'band-1',
        name: 'Band #1 (Second Lithology)',
        rockType: alternatingRockIds[1] || 'shale',
        angleDeg: alternatingAngleDeg ?? -22,
        thicknessPx: 26,
        anchorPoint: { x: 500, y: 400 },
        enabled: true,
      },
    ];
  }, [
    activeRound?.alternateLithologyConfig?.bands,
    alternatingRockIds,
    alternatingAngleDeg,
  ]);

  const activeBaseRockType: string = useMemo(() => {
    return (
      activeRound?.alternateLithologyConfig?.baseRockType ||
      selectedRockType ||
      'quartzite'
    );
  }, [activeRound?.alternateLithologyConfig?.baseRockType, selectedRockType]);

  const handleAddBand = useCallback(() => {
    const nextIdx = (activeRound?.alternateLithologyConfig?.bands?.length || currentBands.length) + 1;
    const defaultRocks = ['shale', 'phyllite', 'mica_schist', 'quartz_vein', 'pegmatite', 'basalt'];
    const chosenRock = defaultRocks[(nextIdx - 1) % defaultRocks.length];
    const newBand: FieldLithologyBandItem = {
      id: `band-${Date.now()}-${nextIdx}`,
      name: `Band #${nextIdx}`,
      rockType: chosenRock,
      angleDeg: alternatingAngleDeg ?? -22,
      thicknessPx: 24,
      anchorPoint: { x: 500, y: Math.max(150, Math.min(850, 320 + ((nextIdx * 85) % 400))) },
      enabled: true,
    };
    updateActiveRound((r) => {
      const curCfg = r.alternateLithologyConfig || {
        enabled: true,
        count: 2,
        rockTypes: alternatingRockIds,
        spacingPx: alternatingSpacingPx,
        angleDeg: alternatingAngleDeg,
      };
      const existing = curCfg.bands && curCfg.bands.length > 0 ? curCfg.bands : currentBands;
      const updatedBands = [...existing, newBand];
      return {
        ...r,
        alternateLithologyConfig: {
          ...curCfg,
          enabled: true,
          baseRockType: curCfg.baseRockType || selectedRockType,
          bands: updatedBands,
        },
      };
    });
    setSelectedBandId(newBand.id);
    setActivePlacingBandId(newBand.id);
    setStatusMessage(`Added Band #${nextIdx} (${chosenRock}). Tap anywhere on face canvas to position.`);
  }, [
    activeRound?.alternateLithologyConfig?.bands,
    currentBands,
    alternatingAngleDeg,
    updateActiveRound,
    alternatingRockIds,
    alternatingSpacingPx,
    selectedRockType,
    setStatusMessage,
  ]);

  const handleUpdateBand = useCallback((bandId: string, updates: Partial<FieldLithologyBandItem>) => {
    updateActiveRound((r) => {
      const curCfg = r.alternateLithologyConfig || {
        enabled: true,
        count: 2,
        rockTypes: alternatingRockIds,
        spacingPx: alternatingSpacingPx,
        angleDeg: alternatingAngleDeg,
      };
      const existing = curCfg.bands && curCfg.bands.length > 0 ? curCfg.bands : currentBands;
      const updatedBands = existing.map((b) => (b.id === bandId ? { ...b, ...updates } : b));
      return {
        ...r,
        alternateLithologyConfig: {
          ...curCfg,
          enabled: true,
          baseRockType: curCfg.baseRockType || selectedRockType,
          bands: updatedBands,
        },
      };
    });
  }, [
    updateActiveRound,
    alternatingRockIds,
    alternatingSpacingPx,
    alternatingAngleDeg,
    currentBands,
    selectedRockType,
  ]);

  const handleDeleteBand = useCallback((bandId: string) => {
    updateActiveRound((r) => {
      const curCfg = r.alternateLithologyConfig || {
        enabled: true,
        count: 2,
        rockTypes: alternatingRockIds,
        spacingPx: alternatingSpacingPx,
        angleDeg: alternatingAngleDeg,
      };
      const existing = curCfg.bands && curCfg.bands.length > 0 ? curCfg.bands : currentBands;
      const updatedBands = existing.filter((b) => b.id !== bandId);
      return {
        ...r,
        alternateLithologyConfig: {
          ...curCfg,
          bands: updatedBands,
        },
      };
    });
    setSelectedBandId((prev) => (prev === bandId ? null : prev));
    setActivePlacingBandId((prev) => (prev === bandId ? null : prev));
  }, [
    updateActiveRound,
    alternatingRockIds,
    alternatingSpacingPx,
    alternatingAngleDeg,
    currentBands,
  ]);

  const handleSetBaseRockType = useCallback((rockId: string) => {
    updateActiveRound((r) => {
      const curCfg = r.alternateLithologyConfig || {
        enabled: true,
        count: 2,
        rockTypes: alternatingRockIds,
        spacingPx: alternatingSpacingPx,
        angleDeg: alternatingAngleDeg,
      };
      return {
        ...r,
        alternateLithologyConfig: {
          ...curCfg,
          enabled: true,
          baseRockType: rockId,
          bands: curCfg.bands && curCfg.bands.length > 0 ? curCfg.bands : currentBands,
        },
      };
    });
    setStatusMessage(`Base lithology updated to ${rockId}.`);
  }, [
    updateActiveRound,
    alternatingRockIds,
    alternatingSpacingPx,
    alternatingAngleDeg,
    currentBands,
    setStatusMessage,
  ]);

  // Collapsible & Draggable Left and Right sidebars on Stage 4 / Stage 5 Canvas (Prioritizes Canvas on Android & Compact screens)
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && (window.innerWidth < 1024 || window.innerHeight < 640)) return true;
    return false;
  });
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && (window.innerWidth < 1280 || window.innerHeight < 640)) return true;
    return false;
  });
  const [leftSidebarWidth, setLeftSidebarWidth] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1280) return Math.min(240, Math.max(190, Math.floor(window.innerWidth * 0.22)));
    return 264;
  });
  const [rightSidebarWidth, setRightSidebarWidth] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1280) return Math.min(250, Math.max(190, Math.floor(window.innerWidth * 0.22)));
    return 276;
  });
  // Android Portrait & Landscape responsive state + Full-Screen Canvas Focus Mode
  const [isMobileFullScreenCanvas, setIsMobileFullScreenCanvas] = useState<boolean>(false);
  const [mobileBottomSheetSnap, setMobileBottomSheetSnap] = useState<'half' | 'expanded'>('half');
  const [viewportDims, setViewportDims] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewportDims({ w, h });
      // Prevent both sidebars from simultaneously crushing the canvas on Android Portrait or Landscape
      if (w < 1024 || h < 640) {
        setLeftSidebarCollapsed((prevLeft) => {
          if (!prevLeft) {
            setRightSidebarCollapsed(true);
          }
          return prevLeft;
        });
      }
    };
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const isPortraitMobileViewport = viewportDims.w < 768 && viewportDims.h >= viewportDims.w;
  const isCompactMobileViewport = viewportDims.w < 1024 || viewportDims.h < 640;

  const toggleMobileLeftDrawer = useCallback((forceOpen?: boolean) => {
    setLeftSidebarCollapsed((prev) => {
      const nextCollapsed = forceOpen !== undefined ? !forceOpen : !prev;
      if (!nextCollapsed && (window.innerWidth < 1024 || window.innerHeight < 640)) {
        setRightSidebarCollapsed(true);
      }
      return nextCollapsed;
    });
  }, []);

  const toggleMobileRightDrawer = useCallback((forceOpen?: boolean) => {
    setRightSidebarCollapsed((prev) => {
      const nextCollapsed = forceOpen !== undefined ? !forceOpen : !prev;
      if (!nextCollapsed && (window.innerWidth < 1024 || window.innerHeight < 640)) {
        setLeftSidebarCollapsed(true);
      }
      return nextCollapsed;
    });
  }, []);

  const [draggingSidebarSide, setDraggingSidebarSide] = useState<'left' | 'right' | null>(null);
  const workspaceColumnsRef = useRef<HTMLDivElement | null>(null);
  const sidebarDragRef = useRef<{
    side: 'left' | 'right';
    startX: number;
    wasCollapsed: boolean;
    moved: boolean;
  } | null>(null);

  const startSidebarDrag = (side: 'left' | 'right', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    sidebarDragRef.current = {
      side,
      startX: e.clientX,
      wasCollapsed: side === 'left' ? leftSidebarCollapsed : rightSidebarCollapsed,
      moved: false,
    };
    setDraggingSidebarSide(side);
  };

  useEffect(() => {
    if (!draggingSidebarSide) return;

    const handleWindowPointerMove = (ev: PointerEvent) => {
      const drag = sidebarDragRef.current;
      if (!drag) return;
      if (Math.abs(ev.clientX - drag.startX) > 4) {
        drag.moved = true;
      }
      if (!drag.moved) return;

      const containerEl = workspaceColumnsRef.current;
      const rect = containerEl?.getBoundingClientRect();
      const containerLeft = rect ? rect.left : 0;
      const containerRight = rect ? rect.right : window.innerWidth;
      const containerWidth = rect ? rect.width : window.innerWidth;
      const maxAllowedWidth = Math.max(220, Math.min(540, Math.floor(containerWidth * 0.44)));

      if (drag.side === 'left') {
        const rawLeftW = ev.clientX - containerLeft;
        if (rawLeftW < 105) {
          setLeftSidebarCollapsed(true);
        } else {
          setLeftSidebarCollapsed(false);
          if (window.innerWidth < 1024 || window.innerHeight < 640) {
            setRightSidebarCollapsed(true);
          }
          setLeftSidebarWidth(Math.max(155, Math.min(maxAllowedWidth, Math.round(rawLeftW))));
        }
      } else {
        const rawRightW = containerRight - ev.clientX;
        if (rawRightW < 105) {
          setRightSidebarCollapsed(true);
        } else {
          setRightSidebarCollapsed(false);
          if (window.innerWidth < 1024 || window.innerHeight < 640) {
            setLeftSidebarCollapsed(true);
          }
          setRightSidebarWidth(Math.max(155, Math.min(maxAllowedWidth, Math.round(rawRightW))));
        }
      }
    };

    const handleWindowPointerUp = () => {
      const drag = sidebarDragRef.current;
      if (drag && !drag.moved) {
        if (drag.side === 'left') {
          setLeftSidebarCollapsed((prev) => {
            const next = !prev;
            if (!next) {
              if (leftSidebarWidth < 160) setLeftSidebarWidth(264);
              if (window.innerWidth < 1024 || window.innerHeight < 640) {
                setRightSidebarCollapsed(true);
              }
            }
            return next;
          });
        } else {
          setRightSidebarCollapsed((prev) => {
            const next = !prev;
            if (!next) {
              if (rightSidebarWidth < 160) setRightSidebarWidth(276);
              if (window.innerWidth < 1024 || window.innerHeight < 640) {
                setLeftSidebarCollapsed(true);
              }
            }
            return next;
          });
        }
      }
      sidebarDragRef.current = null;
      setDraggingSidebarSide(null);
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [draggingSidebarSide, leftSidebarWidth, rightSidebarWidth]);

  // Tool 6: Water Condition
  const [selectedWaterCondition, setSelectedWaterCondition] =
    useState<FieldWaterCondition>('Dripping');

  // Tool 7 / Stage 5: Active Joint Grouping Set (J1..J5, JR1, JR2, J-Bedding, J-Random, unassigned)
  const [activeGroupingSet, setActiveGroupingSet] = useState<FieldJointGroupingId>('J1');

  // Brush radius, Lithology Symbol Density, Vein/Foliation Band Size, Symbol Size & Density, Joint Pencil Size, Feature Pencil/Symbol Size & Density
  const [brushRadius, setBrushRadius] = useState<number>(36);
  const [lithologySymbolDensity, setLithologySymbolDensity] = useState<number>(85);
  const [veinBandSymbolDensity, setVeinBandSymbolDensity] = useState<number>(85);
  const [veinBandSymbolSize, setVeinBandSymbolSize] = useState<number>(100);
  const [veinBandThicknessPx, setVeinBandThicknessPx] = useState<number>(28);
  const [jointPencilSizePx, setJointPencilSizePx] = useState<number>(3.8);
  const [geoFeaturePencilSizePx, setGeoFeaturePencilSizePx] = useState<number>(4.2);
  const [geoFeatureSymbolSize, setGeoFeatureSymbolSize] = useState<number>(100);
  const [geoFeatureSymbolDensity, setGeoFeatureSymbolDensity] = useState<number>(100);
  const [pencilLineMode, setPencilLineMode] = useState<'smooth' | 'linear'>('smooth');
  const [showPhotoUnderlay] = useState<boolean>(false);

  // Drawing sub-tool ('pencil' | 'brush' | 'spline' | 'polyline') for ALL features other than Mark Water ('6_water_mark') & Erase ('eraser')
  type FeatureDrawSubTool = 'pencil' | 'brush' | 'spline' | 'polyline';
  const [featureDrawSubTools, setFeatureDrawSubTools] = useState<
    Record<string, FeatureDrawSubTool>
  >({
    '1_lithology': 'brush',
    '2_vein_foliation': 'pencil',
    '3_joint_trace': 'pencil',
    '4_dip_surface': 'pencil',
    '5_geo_feature': 'pencil',
  });

  const hasFourDrawSubTools =
    activeTool === '1_lithology' ||
    activeTool === '2_vein_foliation' ||
    activeTool === '3_joint_trace' ||
    activeTool === '4_dip_surface' ||
    activeTool === '5_geo_feature';

  const activeDrawSubTool: FeatureDrawSubTool = hasFourDrawSubTools
    ? featureDrawSubTools[activeTool] || (activeTool === '1_lithology' ? 'brush' : 'pencil')
    : 'brush';

  const isPencilTool =
    hasFourDrawSubTools &&
    (activeDrawSubTool === 'pencil' ||
      activeDrawSubTool === 'spline' ||
      activeDrawSubTool === 'polyline');
  const effectivePencilLineMode: 'smooth' | 'linear' =
    activeDrawSubTool === 'polyline' ? 'linear' : 'smooth';

  // Live Stagnant Compass & Inclinometer state (0..360 deg Dip Dir, 0..90 deg Dip Amt, Crown ±90°)
  const [liveDipDirection, setLiveDipDirection] = useState<number>(135);
  const [liveDipAmount, setLiveDipAmount] = useState<number>(62);
  const [liveCrownSign, setLiveCrownSign] = useState<'+90' | '-90'>('+90');

  // Undo / Redo Stacks per Round
  const [undoStack, setUndoStack] = useState<FieldCanvasSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<FieldCanvasSnapshot[]>([]);

  // Active Drawing Points inside the 1000x1000 SVG ViewBox
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<FieldPoint2D[]>([]);
  const [outlineSnapPreviewPt, setOutlineSnapPreviewPt] = useState<{
    panel: FieldPanelId;
    point: FieldPoint2D;
  } | null>(null);
  const [hoverPanelPt, setHoverPanelPt] = useState<{
    panel: FieldPanelId;
    point: FieldPoint2D;
  } | null>(null);

  // Pending resumable 2D trace (for Pencil, Spline & Polyline tools across all 5 geological features)
  const [pending2DTrace, setPending2DTrace] = useState<{
    tool: FieldCanvasTool;
    subTool?: FeatureDrawSubTool;
    panel: FieldPanelId;
    points: FieldPoint2D[];
    dipDirection: number;
    dipAmount: number;
    strike?: number;
    crownDipSign?: '+90' | '-90';
    editedByCompass?: boolean;
    isClosed?: boolean;
    polygon?: FieldPoint2D[];
    clickPt?: FieldPoint2D;
  } | null>(null);

  const setActiveDrawSubToolForCurrentFeature = (nextSubTool: FeatureDrawSubTool) => {
    if (!hasFourDrawSubTools) return;
    if (pending2DTrace && pending2DTrace.points.length >= 2) {
      commitPending2DTraceToRound(pending2DTrace);
    } else if (pending2DTrace) {
      setPending2DTrace(null);
    }
    setFeatureDrawSubTools((prev) => ({
      ...prev,
      [activeTool]: nextSubTool,
    }));
    if (activeTool === '1_lithology' && lithologySubMode === 'erase_area') {
      setLithologySubMode('paint');
    }
    if (nextSubTool === 'polyline') {
      setPencilLineMode('linear');
    } else if (nextSubTool === 'pencil' || nextSubTool === 'spline') {
      setPencilLineMode('smooth');
    }
  };

  const renderFeatureDrawSubToolSelector = (compact = false) => {
    if (!hasFourDrawSubTools) return null;
    const subToolItems: { id: FeatureDrawSubTool; label: string; title: string }[] = [
      {
        id: 'pencil',
        label: 'Pencil',
        title: 'Pencil Tool — Freehand trace (snaps cleanly to exact tunnel outline)',
      },
      {
        id: 'brush',
        label: 'Brush',
        title: 'Brush Tool — Paint stroke/surface using Brush Size',
      },
      {
        id: 'spline',
        label: 'Spline',
        title: 'Spline Tool — Click points or drag to form a smooth curved spline trace from exact outline',
      },
      {
        id: 'polyline',
        label: 'Polyline',
        title: 'Polyline Tool — Click vertices or drag straight segments from exact outline',
      },
    ];
    return (
      <div
        className={
          compact
            ? 'inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-amber-500/40 gap-0.5'
            : 'grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-amber-500/40'
        }
      >
        {subToolItems.map((item) => {
          const isSel =
            activeDrawSubTool === item.id &&
            !(activeTool === '1_lithology' && lithologySubMode === 'erase_area');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveDrawSubToolForCurrentFeature(item.id)}
              title={item.title}
              className={`${
                compact ? 'px-2 py-0.5 text-[10px]' : 'py-1 px-1 text-[10px]'
              } rounded-lg font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
                isSel
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {item.id === 'pencil' && <Pencil className="w-3 h-3 shrink-0" />}
              {item.id === 'brush' && <Paintbrush className="w-3 h-3 shrink-0" />}
              {item.id === 'spline' && (
                <svg
                  viewBox="0 0 24 24"
                  className="w-3 h-3 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                >
                  <path d="M3 18C7 6 17 18 21 6" />
                  <circle cx="3" cy="18" r="2" fill="currentColor" />
                  <circle cx="12" cy="12" r="2" fill="currentColor" />
                  <circle cx="21" cy="6" r="2" fill="currentColor" />
                </svg>
              )}
              {item.id === 'polyline' && (
                <svg
                  viewBox="0 0 24 24"
                  className="w-3 h-3 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="3 18 9 8 15 15 21 6" />
                  <circle cx="3" cy="18" r="2" fill="currentColor" />
                  <circle cx="9" cy="8" r="2" fill="currentColor" />
                  <circle cx="15" cy="15" r="2" fill="currentColor" />
                  <circle cx="21" cy="6" r="2" fill="currentColor" />
                </svg>
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  // Pointer start screen-space tracker
  const pointerStartClientRef = useRef<{ x: number; y: number; movedEnough: boolean } | null>(
    null
  );
  // Stage 1 Project Settings & Chainage From-To Grouping state
  const [showProjectSettingsBox, setShowProjectSettingsBox] = useState<boolean>(false);
  const [chainageGroupIntervalM, setChainageGroupIntervalM] = useState<number>(25);
  const [selectedChainageBucket, setSelectedChainageBucket] = useState<string>('ALL');
  const [roundFilterQuery, setRoundFilterQuery] = useState<string>('');
  const [pendingDeleteConfirm, setPendingDeleteConfirm] = useState<{
    kind: 'project' | 'location' | 'round';
    id: string;
    label: string;
  } | null>(null);

  const [pendingEditConfirm, setPendingEditConfirm] = useState<{
    kind: 'project' | 'location' | 'face' | 'project_setup_stage';
    title: string;
    targetLabel: string;
    warningDetail: string;
    onConfirm: () => void;
  } | null>(null);

  const requestEditConfirmation = useCallback(
    (
      kind: 'project' | 'location' | 'face' | 'project_setup_stage',
      targetLabel: string,
      onConfirm: () => void
    ) => {
      const titleMap = {
        project: 'Warning: Edit Project Details',
        location: 'Warning: Edit Tunnel Location & Geometry',
        face: 'Warning: Edit Face / Round Details',
        project_setup_stage: 'Warning: Edit Project, Location or Face',
      };
      const detailMap = {
        project:
          'Editing project details or chainage grouping settings will update all linked tunnel locations, face mapping records, and generated reports. Click OK to proceed.',
        location:
          'Editing tunnel location name, cross-section shape, width/height dimensions, or drive azimuth will affect face mapping geometry and 3D structural projections. Click OK to proceed.',
        face:
          'Editing face chainage, advance/pull length, drive direction, or excavation parameters will recalculate round metrics and update the active face mapping record. Click OK to proceed.',
        project_setup_stage:
          'You are about to open Project, Location & Face Setup. Modifying project, tunnel location geometry, or face parameters will update the active underground face mapping session. Click OK to proceed.',
      };
      setPendingEditConfirm({
        kind,
        title: titleMap[kind],
        targetLabel,
        warningDetail: detailMap[kind],
        onConfirm,
      });
    },
    []
  );

  const handleConfirmDeleteItem = () => {
    if (!pendingDeleteConfirm) return;
    const { kind, id } = pendingDeleteConfirm;
    setStore((prev) => {
      if (kind === 'project') {
        const nextProjects = prev.projects.filter((p) => p.id !== id);
        const nextRounds = prev.rounds.filter((r) => r.projectId !== id);
        const nextProj =
          prev.activeProjectId === id
            ? nextProjects[0] || null
            : nextProjects.find((p) => p.id === prev.activeProjectId) || nextProjects[0] || null;
        const nextLocId =
          prev.activeProjectId === id
            ? nextProj?.locations[0]?.id || null
            : prev.activeLocationId;
        const nextRoundId =
          nextRounds.find(
            (r) => r.projectId === nextProj?.id && r.locationId === nextLocId
          )?.id || null;
        return {
          ...prev,
          projects: nextProjects,
          rounds: nextRounds,
          activeProjectId: nextProj?.id || null,
          activeLocationId: nextLocId,
          activeRoundId: nextRoundId,
        };
      }
      if (kind === 'location') {
        const nextProjects = prev.projects.map((p) =>
          p.id === prev.activeProjectId
            ? { ...p, locations: p.locations.filter((l) => l.id !== id) }
            : p
        );
        const nextRounds = prev.rounds.filter((r) => r.locationId !== id);
        const currentProj = nextProjects.find((p) => p.id === prev.activeProjectId) || null;
        const nextLocId =
          prev.activeLocationId === id
            ? currentProj?.locations[0]?.id || null
            : prev.activeLocationId;
        const nextRoundId =
          nextRounds.find(
            (r) => r.projectId === currentProj?.id && r.locationId === nextLocId
          )?.id || null;
        return {
          ...prev,
          projects: nextProjects,
          rounds: nextRounds,
          activeLocationId: nextLocId,
          activeRoundId: nextRoundId,
        };
      }
      // kind === 'round'
      const nextRounds = prev.rounds.filter((r) => r.id !== id);
      const nextRoundId =
        prev.activeRoundId === id
          ? nextRounds.find(
              (r) =>
                r.projectId === prev.activeProjectId &&
                r.locationId === prev.activeLocationId
            )?.id || null
          : prev.activeRoundId;
      return {
        ...prev,
        rounds: nextRounds,
        activeRoundId: nextRoundId,
      };
    });
    setPendingDeleteConfirm(null);
  };

  const canvasSvgRef = useRef<SVGSVGElement | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  // Multi-touch 2-finger pinch-to-zoom & 2-finger pan state refs
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const isPinchingRef = useRef<boolean>(false);
  const pinchStateRef = useRef<{
    startDist: number;
    startMidX: number;
    startMidY: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Non-passive PC mouse wheel scroll & laptop trackpad pinch-zoom listener anchored at cursor
  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el) return;
    const onWheelNonPassive = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const svg = canvasSvgRef.current;
      const rect = (svg || el).getBoundingClientRect();
      const factor = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.014)
        : e.deltaY < 0
        ? 1.15
        : 1 / 1.15;

      setCanvasZoom((prevZoom) => {
        // Infinite zoom in and out: down to 0.02 (super macro) and up to 250.0 (micro-crack detail)
        const nextZoom = Math.max(0.02, Math.min(250.0, Number((prevZoom * factor).toFixed(4))));
        const normX = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const normY = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        const shiftX = normX * (1000 / prevZoom - 1000 / nextZoom);
        const shiftY = normY * (1000 / prevZoom - 1000 / nextZoom);
        const maxOffset = Math.max(1500, (5000 / nextZoom) + 3000);
        setCanvasPan((prevPan) => ({
          x: Math.max(-maxOffset, Math.min(maxOffset, prevPan.x + shiftX)),
          y: Math.max(-maxOffset, Math.min(maxOffset, prevPan.y + shiftY)),
        }));
        return nextZoom;
      });
    };
    el.addEventListener('wheel', onWheelNonPassive, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNonPassive);
  }, [stage]);

  // Update helpers
  const updateActiveProject = (updater: (prev: FieldProjectItem) => FieldProjectItem) => {
    if (!activeProject) return;
    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === activeProject.id ? updater(p) : p)),
    }));
  };

  const pushUndoSnapshot = React.useCallback(() => {
    const r = activeRoundRef.current;
    if (!r) return;
    const snap: FieldCanvasSnapshot = {
      lithologyStrokes: r.lithologyStrokes,
      jointTraces: r.jointTraces,
      dipPlaneSurfaces: r.dipPlaneSurfaces,
      structuralFeatures: r.structuralFeatures || [],
      waterMarks: r.waterMarks,
    };
    setUndoStack((prev) => [...prev.slice(-29), snap]);
    setRedoStack([]);
  }, []);

  const handleSelectTraceId3D = React.useCallback((id: string | null, panel?: FieldPanelId) => {
    setSelectedTraceId(id);
    if (panel) setActivePanel(panel);
    const tr = activeRoundRef.current?.jointTraces.find((t) => t.id === id);
    if (tr) {
      setLiveDipDirection(tr.dipDirection);
      setLiveDipAmount(tr.dipAmount);
    }
  }, []);

  const handleSetLiveOrientation3D = React.useCallback((dipDir: number, dipAmt: number) => {
    setLiveDipDirection(dipDir);
    setLiveDipAmount(dipAmt);
  }, []);

  const buildCurrentPanelBoxes = useCallback((): PanelBoxesMap => {
    if (!activeLocation || !activeRound) return {};
    const fBox = computePanelCanvasGeometry('face', activeLocation, activeRound);
    const lBox = computePanelCanvasGeometry('left_wall', activeLocation, activeRound);
    const cBox = computePanelCanvasGeometry('crown', activeLocation, activeRound);
    const rBox = computePanelCanvasGeometry('right_wall', activeLocation, activeRound);
    return {
      face: {
        boxX: fBox.boxX,
        boxY: fBox.boxY,
        boxW: fBox.boxW,
        boxH: fBox.boxH,
        hasLeftWall: fBox.hasLeftWall,
        hasCrown: fBox.hasCrown,
        hasRightWall: fBox.hasRightWall,
        splRatio: fBox.splHeightM / Math.max(0.5, fBox.tunnelH),
        wallHeightM: fBox.splHeightM,
      },
      left_wall: {
        boxX: lBox.boxX,
        boxY: lBox.boxY,
        boxW: lBox.boxW,
        boxH: lBox.boxH,
        wallHeightM: lBox.leftWallLengthM,
      },
      crown: {
        boxX: cBox.boxX,
        boxY: cBox.boxY,
        boxW: cBox.boxW,
        boxH: cBox.boxH,
        crownLengthM: cBox.crownLengthM,
      },
      right_wall: {
        boxX: rBox.boxX,
        boxY: rBox.boxY,
        boxW: rBox.boxW,
        boxH: rBox.boxH,
        wallHeightM: rBox.rightWallLengthM,
      },
    };
  }, [activeLocation, activeRound]);

  const triggerPostJointTraceWorkflow = useCallback(
    (sourceTrace: FieldJointTrace, alreadyLinkedPanels?: Set<FieldPanelId>): boolean => {
      if (
        mappingDomain === 'TUNNEL' &&
        !isVerticalShaftMode &&
        activeTunnelSpatialGeometry &&
        activeLocation &&
        activeRound &&
        (sourceTrace.panel === 'face' || sourceTrace.panel === 'crown')
      ) {
        const candidates = computeLinkedCrossPanelContinuationCandidates({
          sourceTrace,
          geom: activeTunnelSpatialGeometry,
          panelBoxes: buildCurrentPanelBoxes(),
          panelLabels: {
            face: domainPanelMap.face.shortLabel || 'Face',
            left_wall: domainPanelMap.leftWall.shortLabel || 'Left Wall',
            crown: domainPanelMap.crown.shortLabel || 'Crown',
            right_wall: domainPanelMap.rightWall.shortLabel || 'Right Wall',
          },
          alreadyLinkedPanels,
        });
        if (candidates.length > 0) {
          setLastCompletedBoundaryOption(null);
          setPendingLinkedContinuationPrompt({
            sourceTraceId: sourceTrace.id,
            sourcePanel: sourceTrace.panel,
            candidates,
            openInspectorAfter: autoOpen3DInspector,
          });
          return true;
        }
      }

      if (autoOpen3DInspector) {
        handleOpen3DForJoint(sourceTrace.id);
      }
      return false;
    },
    [
      mappingDomain,
      isVerticalShaftMode,
      activeTunnelSpatialGeometry,
      activeLocation,
      activeRound,
      buildCurrentPanelBoxes,
      domainPanelMap,
      autoOpen3DInspector,
      handleOpen3DForJoint,
    ]
  );

  const handleAcceptLinkedContinuations = useCallback(() => {
    if (!pendingLinkedContinuationPrompt || !activeLocation || !activeRound) return;
    const { sourceTraceId, candidates, openInspectorAfter } = pendingLinkedContinuationPrompt;
    const sourceTrace = activeRound.jointTraces.find((t) => t.id === sourceTraceId);
    if (!sourceTrace) {
      setPendingLinkedContinuationPrompt(null);
      return;
    }

    pushUndoSnapshot();
    const now = Date.now();
    const createdTraces: FieldJointTrace[] = [];

    candidates.forEach((cand, idx) => {
      const clampedPts = cand.targetPoints.map((pt) =>
        clampPointToFieldPanelOutline(pt, cand.targetPanel, activeLocation, activeRound)
      );
      if (clampedPts.length < 2) return;
      const traceId = `jtr-link-${now}-${idx}-${cand.targetPanel}`;
      createdTraces.push({
        id: traceId,
        label: sourceTrace.label || 'J',
        panel: cand.targetPanel,
        points: clampedPts,
        dipDirection: cand.dipDirection,
        dipAmount: cand.dipAmount,
        strike: cand.strike,
        crownDipSign: cand.crownDipSign ?? sourceTrace.crownDipSign,
        setId: sourceTrace.setId || 'unassigned',
        traceLengthM: cand.metricLengthM,
        metricPoints: computePhysicalMetricPoints(
          clampedPts,
          cand.targetPanel,
          activeLocation,
          activeRound
        ),
        strokeWidthPx: sourceTrace.strokeWidthPx ?? jointPencilSizePx,
        lineMode: cand.targetPanel === 'crown' ? 'smooth' : sourceTrace.lineMode ?? 'smooth',
        editedByCompass: sourceTrace.editedByCompass,
      });
    });

    const allLinkedIds = [sourceTrace.id, ...createdTraces.map((t) => t.id)];
    const finalCreated = createdTraces.map((tr) => ({
      ...tr,
      inspection3D: {
        ...(tr.inspection3D || {}),
        linkedTraceIds: allLinkedIds.filter((id) => id !== tr.id),
      } as any,
    }));

    updateActiveRound((r) => ({
      ...r,
      jointTraces: [
        ...r.jointTraces.map((t) =>
          t.id === sourceTrace.id
            ? {
                ...t,
                inspection3D: {
                  ...(t.inspection3D || {}),
                  linkedTraceIds: Array.from(
                    new Set([
                      ...((t.inspection3D?.linkedTraceIds as string[] | undefined) || []),
                      ...finalCreated.map((c) => c.id),
                    ])
                  ),
                } as any,
              }
            : t
        ),
        ...finalCreated,
      ],
    }));

    const targetLabels = finalCreated.map((c) => domainPanelMap[
      c.panel === 'left_wall' ? 'leftWall' : c.panel === 'right_wall' ? 'rightWall' : c.panel === 'crown' ? 'crown' : 'face'
    ]?.shortLabel || c.panel).join(' + ');
    setStatusMessage(`Created linked continuation trace(s) on ${targetLabels}.`);
    setPendingLinkedContinuationPrompt(null);

    if (openInspectorAfter) {
      handleOpen3DForJoint(sourceTrace.id);
    }
  }, [
    pendingLinkedContinuationPrompt,
    activeLocation,
    activeRound,
    pushUndoSnapshot,
    jointPencilSizePx,
    updateActiveRound,
    domainPanelMap,
    handleOpen3DForJoint,
  ]);

  const handleDismissLinkedContinuations = useCallback(() => {
    if (!pendingLinkedContinuationPrompt) return;
    const { sourceTraceId, openInspectorAfter } = pendingLinkedContinuationPrompt;
    setPendingLinkedContinuationPrompt(null);
    if (openInspectorAfter) {
      handleOpen3DForJoint(sourceTraceId);
    }
  }, [pendingLinkedContinuationPrompt, handleOpen3DForJoint]);

  const handle3DJointFinished = useCallback(
    (
      _finishedTraceIds: string[],
      primaryTraceId: string,
      _lastPanel: FieldPanelId,
      drawnPanels: FieldPanelId[]
    ) => {
      const round = activeRoundRef.current;
      const primary = round?.jointTraces.find((t) => t.id === primaryTraceId);
      if (!primary) return;
      triggerPostJointTraceWorkflow(primary, new Set(drawnPanels));
    },
    [triggerPostJointTraceWorkflow]
  );

  const handleUndo = () => {
    if (!activeRound || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    const currentSnap: FieldCanvasSnapshot = {
      lithologyStrokes: activeRound.lithologyStrokes,
      jointTraces: activeRound.jointTraces,
      dipPlaneSurfaces: activeRound.dipPlaneSurfaces,
      structuralFeatures: activeRound.structuralFeatures || [],
      waterMarks: activeRound.waterMarks,
    };
    setRedoStack((prev) => [...prev, currentSnap]);
    setUndoStack((prev) => prev.slice(0, -1));
    updateActiveRound((r) => ({
      ...r,
      lithologyStrokes: last.lithologyStrokes,
      jointTraces: last.jointTraces,
      dipPlaneSurfaces: last.dipPlaneSurfaces,
      structuralFeatures: last.structuralFeatures,
      waterMarks: last.waterMarks,
    }));
  };

  const handleRedo = () => {
    if (!activeRound || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const currentSnap: FieldCanvasSnapshot = {
      lithologyStrokes: activeRound.lithologyStrokes,
      jointTraces: activeRound.jointTraces,
      dipPlaneSurfaces: activeRound.dipPlaneSurfaces,
      structuralFeatures: activeRound.structuralFeatures || [],
      waterMarks: activeRound.waterMarks,
    };
    setUndoStack((prev) => [...prev, currentSnap]);
    setRedoStack((prev) => prev.slice(0, -1));
    updateActiveRound((r) => ({
      ...r,
      lithologyStrokes: next.lithologyStrokes,
      jointTraces: next.jointTraces,
      dipPlaneSurfaces: next.dipPlaneSurfaces,
      structuralFeatures: next.structuralFeatures,
      waterMarks: next.waterMarks,
    }));
  };

  // Ref-backed comprehensive Keyboard Shortcuts & Esc-for-Undo handler for Field & Surface Mapping
  const fieldKeyboardStateRef = useRef({
    stage,
    activeTool,
    hasFourDrawSubTools,
    activePanel,
    mappingDomain,
    is3DMappingMode,
    isVerticalShaftMode,
    activeLocation,
    activeRound,
    isDrawing,
    pending2DTrace,
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    isMobileFullScreenCanvas,
    isCanvasPanMode,
    hasInWorkspaceModal:
      isGlobalSettingsOpen ||
      isProjectConfigModalOpen ||
      isLayerShuffleModalOpen ||
      is3DJointInspectorOpen ||
      isMiningInspectorOpen ||
      isTbmInspectorOpen ||
      isFieldMonitoringModalOpen ||
      isAdvanceGeologicalAnalysisOpen ||
      showNewFaceModal ||
      showNewLocationForm ||
      showNewProjectForm ||
      Boolean(pendingPhotogrammetryJoint) ||
      Boolean(pendingLinkedContinuationPrompt) ||
      showOtherRockSearch ||
      showOtherVeinSearch ||
      Boolean(radialMenuPos) ||
      Boolean(activePlacingBandId),
    closeTopModalOrCancelDraft: () => false as boolean,
    handleUndo,
    handleRedo,
    commitPending2DTraceToRound: (item?: typeof pending2DTrace) =>
      commitPending2DTraceToRound(item),
    setActiveDrawSubToolForCurrentFeature,
    saveOffline: () => {
      saveFieldMappingStoreImmediate(
        latestStoreRef.current,
        mappingDomainRef.current,
        undergroundSubModeRef.current
      );
      setStatusMessage('Project saved offline (Ctrl+S)');
    },
  });

  fieldKeyboardStateRef.current = {
    stage,
    activeTool,
    hasFourDrawSubTools,
    activePanel,
    mappingDomain,
    is3DMappingMode,
    isVerticalShaftMode,
    activeLocation,
    activeRound,
    isDrawing,
    pending2DTrace,
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    isMobileFullScreenCanvas,
    isCanvasPanMode,
    hasInWorkspaceModal:
      isGlobalSettingsOpen ||
      isProjectConfigModalOpen ||
      isLayerShuffleModalOpen ||
      is3DJointInspectorOpen ||
      isMiningInspectorOpen ||
      isTbmInspectorOpen ||
      isFieldMonitoringModalOpen ||
      isAdvanceGeologicalAnalysisOpen ||
      showNewFaceModal ||
      showNewLocationForm ||
      showNewProjectForm ||
      Boolean(pendingPhotogrammetryJoint) ||
      Boolean(pendingLinkedContinuationPrompt) ||
      showOtherRockSearch ||
      showOtherVeinSearch ||
      Boolean(radialMenuPos) ||
      Boolean(activePlacingBandId),
    closeTopModalOrCancelDraft: () => {
      if (isGlobalSettingsOpen) { setIsGlobalSettingsOpen(false); return true; }
      if (isProjectConfigModalOpen) { setIsProjectConfigModalOpen(false); return true; }
      if (isLayerShuffleModalOpen) { setIsLayerShuffleModalOpen(false); return true; }
      if (is3DJointInspectorOpen) { setIs3DJointInspectorOpen(false); return true; }
      if (isMiningInspectorOpen) { setIsMiningInspectorOpen(false); return true; }
      if (isTbmInspectorOpen) { setIsTbmInspectorOpen(false); return true; }
      if (isFieldMonitoringModalOpen) { setIsFieldMonitoringModalOpen(false); return true; }
      if (isAdvanceGeologicalAnalysisOpen) { setIsAdvanceGeologicalAnalysisOpen(false); return true; }
      if (showNewFaceModal) { setShowNewFaceModal(false); return true; }
      if (showNewLocationForm) { setShowNewLocationForm(false); return true; }
      if (showNewProjectForm) { setShowNewProjectForm(false); return true; }
      if (pendingPhotogrammetryJoint) { setPendingPhotogrammetryJoint(null); return true; }
      if (pendingLinkedContinuationPrompt) { setPendingLinkedContinuationPrompt(null); return true; }
      if (showOtherRockSearch) { setShowOtherRockSearch(false); return true; }
      if (showOtherVeinSearch) { setShowOtherVeinSearch(false); return true; }
      if (radialMenuPos) { setRadialMenuPos(null); return true; }
      if (activePlacingBandId) { setActivePlacingBandId(null); return true; }
      return false;
    },
    handleUndo,
    handleRedo,
    commitPending2DTraceToRound: (item?: typeof pending2DTrace) =>
      commitPending2DTraceToRound(item),
    setActiveDrawSubToolForCurrentFeature,
    saveOffline: () => {
      saveFieldMappingStoreImmediate(
        latestStoreRef.current,
        mappingDomainRef.current,
        undergroundSubModeRef.current
      );
      setStatusMessage('Project saved offline (Ctrl+S)');
    },
  };

  useEffect(() => {
    const spacePanTempRef = { active: false };

    const unregisterEsc = registerEscapeHandler(
      'field_mapping_workspace_esc',
      () => {
        const s = fieldKeyboardStateRef.current;
        if (s.closeTopModalOrCancelDraft()) {
          return true;
        }
        if (s.isDrawing || s.pending2DTrace) {
          setIsDrawing(false);
          setCurrentPoints([]);
          setPending2DTrace(null);
          setOutlineSnapPreviewPt(null);
          setStatusMessage('Cancelled active trace');
          return true;
        }
        if (s.isMobileFullScreenCanvas) {
          setIsMobileFullScreenCanvas(false);
          return true;
        }
        if (s.stage === 'field_canvas' || s.stage === 'joint_grouping') {
          if (s.undoCount > 0) {
            s.handleUndo();
            setStatusMessage('Undid last action (Esc)');
          } else {
            setStatusMessage('Nothing left to undo');
          }
          return true;
        }
        return false;
      },
      90
    );

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable ||
          target!.getAttribute('contenteditable') === 'true');

      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const s = fieldKeyboardStateRef.current;

      if (isCtrlOrMeta && key === 's') {
        e.preventDefault();
        s.saveOffline();
        return;
      }

      if (isTyping) return;

      if (isCtrlOrMeta && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (s.redoCount > 0) {
            s.handleRedo();
            setStatusMessage('Redid action (Ctrl+Shift+Z)');
          }
        } else if (s.undoCount > 0) {
          s.handleUndo();
          setStatusMessage('Undid last action (Ctrl+Z)');
        }
        return;
      }

      if (isCtrlOrMeta && key === 'y') {
        e.preventDefault();
        if (s.redoCount > 0) {
          s.handleRedo();
          setStatusMessage('Redid action (Ctrl+Y)');
        }
        return;
      }

      if (isCtrlOrMeta || e.altKey || s.hasInWorkspaceModal) return;

      const isCanvasStage = s.stage === 'field_canvas' || s.stage === 'joint_grouping';
      if (!isCanvasStage) return;

      // Spacebar hold for temporary Pan
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (!s.isCanvasPanMode) {
          spacePanTempRef.active = true;
          setIsCanvasPanMode(true);
        }
        return;
      }

      // Zoom In / Out / Reset
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setCanvasZoom((z) => Math.min(5.0, Number((z * 1.15).toFixed(2))));
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        setCanvasZoom((z) => {
          const next = Math.max(0.6, Number((z / 1.15).toFixed(2)));
          if (next <= 1) setCanvasPan({ x: 0, y: 0 });
          return next;
        });
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        setCanvasZoom(1);
        setCanvasPan({ x: 0, y: 0 });
        setIsCanvasPanMode(false);
        return;
      }

      if (key === 'h') {
        e.preventDefault();
        setIsCanvasPanMode((p) => !p);
        return;
      }

      if (key === 'f') {
        e.preventDefault();
        setIsMobileFullScreenCanvas((p) => !p);
        return;
      }

      if (key === 'm' && s.mappingDomain === 'TUNNEL' && s.stage === 'field_canvas') {
        e.preventDefault();
        setIs3DMappingMode((p) => !p);
        return;
      }

      // Cycle active panels with [ and ]
      if ((e.key === '[' || e.key === ']') && s.mappingDomain === 'TUNNEL' && s.activeLocation && s.activeRound) {
        e.preventDefault();
        const fGeom = computePanelCanvasGeometry('face', s.activeLocation, s.activeRound);
        const panels: FieldPanelId[] = s.isVerticalShaftMode
          ? getActiveVerticalShaftPanels(s.activeRound)
          : ([
              'face',
              ...(fGeom.hasLeftWall ? ['left_wall' as const] : []),
              ...(fGeom.hasCrown ? ['crown' as const] : []),
              ...(fGeom.hasRightWall ? ['right_wall' as const] : []),
            ] as FieldPanelId[]);
        if (panels.length > 1) {
          const curIdx = Math.max(0, panels.indexOf(s.activePanel));
          const delta = e.key === ']' ? 1 : -1;
          const nextPanel = panels[(curIdx + delta + panels.length) % panels.length];
          setActivePanel(nextPanel);
        }
        return;
      }

      if (s.stage !== 'field_canvas') return;

      // Primary Drawing Tools (1-6, E, L)
      if (e.key === '1') { e.preventDefault(); setActiveTool('1_lithology'); return; }
      if (e.key === '2') { e.preventDefault(); setActiveTool('2_vein_foliation'); return; }
      if (e.key === '3') { e.preventDefault(); setActiveTool('3_joint_trace'); return; }
      if (e.key === '4') { e.preventDefault(); setActiveTool('4_dip_surface'); return; }
      if (e.key === '5') { e.preventDefault(); setActiveTool('5_geo_feature'); return; }
      if (e.key === '6') { e.preventDefault(); setActiveTool('6_water_mark'); return; }
      if (key === 'e') { e.preventDefault(); setActiveTool('eraser'); return; }
      if (key === 'l') { e.preventDefault(); setActiveTool('litho_eraser'); return; }

      // Draw sub-tools (B = Brush, D = Pencil, S = Spline, P = Polyline)
      if (s.hasFourDrawSubTools) {
        if (key === 'b') { e.preventDefault(); s.setActiveDrawSubToolForCurrentFeature('brush'); return; }
        if (key === 'd') { e.preventDefault(); s.setActiveDrawSubToolForCurrentFeature('pencil'); return; }
        if (key === 's') { e.preventDefault(); s.setActiveDrawSubToolForCurrentFeature('spline'); return; }
        if (key === 'p') { e.preventDefault(); s.setActiveDrawSubToolForCurrentFeature('polyline'); return; }
      }

      // Pending multi-vertex trace navigation
      if (e.key === 'Enter' && s.pending2DTrace && s.pending2DTrace.points.length >= 2) {
        e.preventDefault();
        s.commitPending2DTraceToRound(s.pending2DTrace);
        return;
      }
      if (e.key === 'Backspace' && s.pending2DTrace) {
        e.preventDefault();
        if (s.pending2DTrace.points.length <= 1) {
          setPending2DTrace(null);
        } else {
          setPending2DTrace((prev) =>
            prev ? { ...prev, points: prev.points.slice(0, -1) } : null
          );
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spacePanTempRef.active) {
        spacePanTempRef.active = false;
        setIsCanvasPanMode(false);
        setPanDragOrigin(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      unregisterEsc();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setStatusMessage]);

  /**
   * EXACT SVG MATRIX COORDINATE LOCATOR:
   * Uses `svg.createSVGPoint()` and `svg.getScreenCTM().inverse()` so touch/stylus/mouse coordinates
   * map with 100% sub-pixel accuracy inside the `0 0 1000 1000` viewBox regardless of aspect ratio or zoom!
   */
  const getNormalizedCanvasPoint = (e: React.PointerEvent<SVGSVGElement>): FieldPoint2D => {
    const svg = (e.currentTarget as SVGSVGElement) || canvasSvgRef.current;
    if (!svg) return { x: 500, y: 500 };

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return {
        x: Math.max(2, Math.min(998, Number(transformed.x.toFixed(1)))),
        y: Math.max(2, Math.min(998, Number(transformed.y.toFixed(1)))),
      };
    }

    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 1000;
    return {
      x: Math.max(2, Math.min(998, Number(x.toFixed(1)))),
      y: Math.max(2, Math.min(998, Number(y.toFixed(1)))),
    };
  };

  // Helper: Shortest distance from point P to segment AB
  const distToSegment = (p: FieldPoint2D, a: FieldPoint2D, b: FieldPoint2D): number => {
    const l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
    if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
  };

  // Automatically prune any lithology strokes that have been completely erased on the canvas
  useEffect(() => {
    if (!activeRound || !activeRound.lithologyStrokes || activeRound.lithologyStrokes.length === 0) {
      return;
    }
    const pruned = pruneFullyErasedLithologyStrokes(activeRound.lithologyStrokes);
    if (pruned.length !== activeRound.lithologyStrokes.length) {
      updateActiveRound((r) => ({
        ...r,
        lithologyStrokes: pruneFullyErasedLithologyStrokes(r.lithologyStrokes),
      }));
    }
  }, [activeRound?.id, activeRound?.lithologyStrokes]);

  // Helper to check if point is inside polygon for closed lithology contours
  const isPtInPoly = (p: FieldPoint2D, poly: FieldPoint2D[]) => {
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect =
        yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Normal Eraser: Erases ONLY Overlays (Joint Traces, Dip Surfaces, Structural Features & Water Marks).
  // CRITICAL REQUIREMENT: Normal eraser NEVER erases Rock Mass Lithology ('region_fill') strokes!
  const eraseNearPoint = (pt: FieldPoint2D, targetPanel: FieldPanelId = activePanel) => {
    if (!activeRound) return;
    const hitRadius = Math.max(28, brushRadius);
    const nearPointsOrSegments = (pts: FieldPoint2D[], extraRadius = 0) => {
      if (!pts || pts.length === 0) return false;
      const r = hitRadius + extraRadius;
      if (pts.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= r)) return true;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(pt, pts[i], pts[i + 1]) <= r) return true;
      }
      return false;
    };

    updateActiveRound((r) => {
      const nextTraces = r.jointTraces.filter(
        (t) => t.panel !== targetPanel || !nearPointsOrSegments(t.points, 6)
      );
      const nextDipSurfaces = r.dipPlaneSurfaces.filter(
        (d) =>
          d.panel !== targetPanel ||
          !nearPointsOrSegments(
            d.outlinePolygon?.length ? d.outlinePolygon : d.points,
            d.brushRadius * 0.5
          )
      );
      const nextFeatures = (r.structuralFeatures || []).filter(
        (f) => f.panel !== targetPanel || !nearPointsOrSegments(f.points, 8)
      );
      const nextWater = r.waterMarks.filter(
        (w) => w.panel !== targetPanel || !nearPointsOrSegments(w.points, 12)
      );

      // Normal eraser NEVER modifies rock mass lithology strokes!
      return {
        ...r,
        jointTraces: nextTraces,
        dipPlaneSurfaces: nextDipSurfaces,
        structuralFeatures: nextFeatures,
        waterMarks: nextWater,
      };
    });
  };

  // Dedicated Litho Eraser: ONLY erases Rock Lithology ('region_fill' or vein/foliation bands).
  // Does NOT erase joint traces or structural overlays!
  const eraseLithologyNearPoint = (pt: FieldPoint2D, targetPanel: FieldPanelId = activePanel) => {
    if (!activeRound) return;
    const hitRadius = Math.max(30, brushRadius);
    const nearPointsOrSegments = (pts: FieldPoint2D[], extraRadius = 0) => {
      if (!pts || pts.length === 0) return false;
      const r = hitRadius + extraRadius;
      if (pts.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= r)) return true;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(pt, pts[i], pts[i + 1]) <= r) return true;
      }
      return false;
    };

    updateActiveRound((r) => {
      const filteredLith = r.lithologyStrokes.filter((s) => {
        if (s.panel !== targetPanel) return true;
        if (s.polygon && s.polygon.length >= 3) {
          if (isPtInPoly(pt, s.polygon)) return false;
        }
        if (s.mode === 'region_fill') {
          return !nearPointsOrSegments(s.points, s.brushRadius * 0.7);
        }
        if (s.mode === 'vein_band' || s.mode === 'foliation_plane') {
          return !nearPointsOrSegments(s.points, s.brushRadius * 0.5);
        }
        return true;
      });

      return {
        ...r,
        lithologyStrokes: pruneFullyErasedLithologyStrokes(filteredLith),
      };
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeRound) return;
    // Auto-collapse open drawers on Android Portrait & Landscape when user begins drawing/touching the canvas
    if (typeof window !== 'undefined' && (window.innerWidth < 1024 || window.innerHeight < 640)) {
      if (!leftSidebarCollapsed) setLeftSidebarCollapsed(true);
      if (!rightSidebarCollapsed) setRightSidebarCollapsed(true);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const palmDecision = palmRejectionRef.current.evaluatePointerEvent(e.nativeEvent);
    if (!palmDecision.allow) {
      return;
    }

    const driveAzimuth = activeRound.tunnelDriveDirection ?? 0;
    const telemetry = extractStylusTelemetry(e.nativeEvent, driveAzimuth);
    lastStylusTelemetryRef.current = telemetry;
    setStylusTelemetry(telemetry);

    if (telemetry.isBarrelButton || e.button === 2) {
      e.preventDefault();
      setRadialMenuPos({ x: e.clientX, y: e.clientY });
      return;
    }

    if (radialMenuPos) {
      setRadialMenuPos(null);
    }

    if (telemetry.isEraserTip && activeTool !== 'eraser') {
      setActiveTool('eraser');
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-Finger Touch Pinch-to-Zoom & 2-Finger Pan
    if (activePointersRef.current.size >= 2) {
      isPinchingRef.current = true;
      setIsDrawing(false);
      setCurrentPoints([]);
      setPanDragOrigin(null);
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const startDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const startMidX = (p1.x + p2.x) / 2;
      const startMidY = (p1.y + p2.y) / 2;
      pinchStateRef.current = {
        startDist,
        startMidX,
        startMidY,
        startZoom: canvasZoom,
        startPanX: canvasPan.x,
        startPanY: canvasPan.y,
      };
      return;
    }

    if (isCanvasPanMode || e.button === 1) {
      setPanDragOrigin({
        clientX: e.clientX,
        clientY: e.clientY,
        startPanX: canvasPan.x,
        startPanY: canvasPan.y,
      });
      return;
    }

    const rawPt = getNormalizedCanvasPoint(e);
    if (!activeLocation) return;

    // Handle Panel Move Mode for Left Wall, Crown, Right Wall (excludes Face)
    const canMovePanel =
      isPanelMoveMode && (stage === 'joint_grouping' || activePanel !== 'face');
    if (canMovePanel) {
      let moveTarget: 'left_wall' | 'crown' | 'right_wall' | 'shaft_sn' =
        activePanel !== 'face' ? activePanel : transformTargetPanel;
      if (canvasViewMode === 'unfolded_t') {
        const hit = resolveTCanvasPanelAtPoint(rawPt, activeLocation, activeRound, 14);
        if (hit && hit !== 'face') {
          moveTarget = hit;
          setActivePanel(hit);
          setTransformTargetPanel(hit);
        }
      }
      const curTr = getFieldPanelTransform(activeRound, moveTarget, activeStageTransformMode);
      setPanelMoveDrag({
        panel: moveTarget,
        startSvgX: rawPt.x,
        startSvgY: rawPt.y,
        startOffsetX: canvasViewMode === 'unfolded_t' ? curTr.tOffsetX : curTr.offsetX,
        startOffsetY: canvasViewMode === 'unfolded_t' ? curTr.tOffsetY : curTr.offsetY,
        isTCanvas: canvasViewMode === 'unfolded_t',
      });
      return;
    }

    let targetPanel: FieldPanelId = activePanel;
    let panelSpacePt: FieldPoint2D = rawPt;

    if (canvasViewMode === 'unfolded_t') {
      const hitPanel = resolveTCanvasPanelAtPoint(rawPt, activeLocation, activeRound, 36);
      if (!hitPanel) {
        return;
      }
      targetPanel = hitPanel;
      drawingPanelRef.current = hitPanel;
      if (activePanel !== hitPanel) {
        setActivePanel(hitPanel);
      }
      if (hitPanel !== 'face') {
        setTransformTargetPanel(hitPanel);
      }
      panelSpacePt = tCanvasPointToPanelPoint(rawPt, hitPanel, activeLocation, activeRound);

      if (isPointInsideHatchedExcavationPortion(panelSpacePt, hitPanel, activeLocation, activeRound)) {
        const excBounds = getPanelActiveExcavationBounds(hitPanel, activeLocation, activeRound);
        setStatusMessage(
          excBounds.lockedReasonLabel ||
            'Hatched excavation portion is unexcavated / already excavated and locked.'
        );
        return;
      }

      // In Stage 5 (Group Joints), tapping or brushing near any Joint Trace or Dip Surface assigns it to activeGroupingSet
      if (stage === 'joint_grouping') {
        const hitRadius = 30;
        const isNearPolyline = (pts: FieldPoint2D[], tol: number) => {
          if (!pts || pts.length === 0) return false;
          if (pts.some((p) => Math.hypot(p.x - panelSpacePt.x, p.y - panelSpacePt.y) <= tol)) {
            return true;
          }
          for (let i = 0; i < pts.length - 1; i++) {
            if (distToSegment(panelSpacePt, pts[i], pts[i + 1]) <= tol) {
              return true;
            }
          }
          return false;
        };

        const nearTrace = activeRound.jointTraces.find(
          (tr) => tr.panel === hitPanel && isNearPolyline(tr.points, hitRadius)
        );
        if (nearTrace) {
          setSelectedTraceId(nearTrace.id);
          setSelectedDipSurfaceId(null);
          setLiveDipDirection(nearTrace.dipDirection);
          setLiveDipAmount(nearTrace.dipAmount);
          if (nearTrace.setId !== activeGroupingSet) {
            pushUndoSnapshot();
            updateActiveRound((r) => ({
              ...r,
              jointTraces: r.jointTraces.map((t) =>
                t.id === nearTrace.id
                  ? {
                      ...t,
                      setId: activeGroupingSet,
                      label: activeGroupingSet === 'unassigned' ? 'J' : activeGroupingSet,
                    }
                  : t
              ),
            }));
          }
          return;
        }

        const nearDipSurf = activeRound.dipPlaneSurfaces.find(
          (ds) =>
            ds.panel === hitPanel &&
            isNearPolyline(
              ds.outlinePolygon?.length ? ds.outlinePolygon : ds.points,
              hitRadius + 14
            )
        );
        if (nearDipSurf) {
          setSelectedDipSurfaceId(nearDipSurf.id);
          setSelectedTraceId(null);
          setLiveDipDirection(nearDipSurf.dipDirection);
          setLiveDipAmount(nearDipSurf.dipAmount);
          if (nearDipSurf.setId !== activeGroupingSet) {
            pushUndoSnapshot();
            updateActiveRound((r) => ({
              ...r,
              dipPlaneSurfaces: r.dipPlaneSurfaces.map((d) =>
                d.id === nearDipSurf.id ? { ...d, setId: activeGroupingSet } : d
              ),
            }));
          }
          return;
        }
        return;
      }

      if (
        !isPointInsideFieldPanelOutline(
          panelSpacePt,
          hitPanel,
          activeLocation,
          activeRound,
          52
        )
      ) {
        return;
      }
    } else {
      drawingPanelRef.current = activePanel;
      const dispGeom = computeDisplayPanelGeometry(
        activePanel,
        activeLocation,
        activeRound,
        activeStageTransformMode
      );
      // Generous 52px outer catch zone around the tunnel outline so starting near the outline
      // (inside or slightly outside) always captures the stroke and snaps to the exact outline!
      const catchPad = 52;
      if (
        rawPt.x < dispGeom.boxX - catchPad ||
        rawPt.x > dispGeom.boxX + dispGeom.boxW + catchPad ||
        rawPt.y < dispGeom.boxY - catchPad ||
        rawPt.y > dispGeom.boxY + dispGeom.boxH + catchPad
      ) {
        return;
      }
      if (activePanel !== 'face') {
        const canonGeom = computePanelCanvasGeometry(activePanel, activeLocation, activeRound);
        panelSpacePt = mapUnfoldedBoxPointToPanel(
          rawPt,
          activePanel,
          canonGeom,
          { x: dispGeom.boxX, y: dispGeom.boxY, w: dispGeom.boxW, h: dispGeom.boxH },
          activeRound,
          activeStageTransformMode
        );
      }
      if (
        isPointInsideHatchedExcavationPortion(
          panelSpacePt,
          activePanel,
          activeLocation,
          activeRound
        )
      ) {
        const excBounds = getPanelActiveExcavationBounds(
          activePanel,
          activeLocation,
          activeRound
        );
        setStatusMessage(
          excBounds.lockedReasonLabel ||
            'Hatched excavation portion is unexcavated / already excavated and locked.'
        );
        return;
      }
      if (
        !isPointInsideFieldPanelOutline(
          panelSpacePt,
          activePanel,
          activeLocation,
          activeRound,
          catchPad
        )
      ) {
        return;
      }
    }

    // Snap start point to the exact tunnel outline when starting near the outline (within 30 SVG units inside or 52 outside)
    const shouldSnapOutline =
      activeTool !== 'eraser' &&
      activeTool !== '6_water_mark' &&
      (activeDrawSubTool === 'pencil' ||
        activeDrawSubTool === 'spline' ||
        activeDrawSubTool === 'polyline');
    // If a Cross-Portion Boundary Snap Beacon is active on this panel and user starts drawing within 75px,
    // snap the start point directly to the exact cross-portion boundary continuation coordinate!
    const snapResult =
      boundarySnapBeacon &&
      boundarySnapBeacon.panel === targetPanel &&
      Math.hypot(
        panelSpacePt.x - boundarySnapBeacon.point.x,
        panelSpacePt.y - boundarySnapBeacon.point.y
      ) <= 75
        ? {
            point: boundarySnapBeacon.point,
            snapped: true,
          }
        : shouldSnapOutline
        ? snapPointToExactFieldPanelOutline(
            panelSpacePt,
            targetPanel,
            activeLocation,
            activeRound,
            30
          )
        : {
            point: clampPointToFieldPanelOutline(
              panelSpacePt,
              targetPanel,
              activeLocation,
              activeRound,
              0
            ),
            snapped: false,
          };
    const pt = snapResult.point;
    if (snapResult.snapped) {
      setOutlineSnapPreviewPt({ panel: targetPanel, point: pt });
    } else {
      setOutlineSnapPreviewPt(null);
    }

    const isLithoEraserActive =
      activeTool === 'litho_eraser' ||
      (activeTool === '1_lithology' && lithologySubMode === 'erase_area');

    if (isLithoEraserActive) {
      pushUndoSnapshot();
      setIsDrawing(true);
      eraseLithologyNearPoint(pt, targetPanel);
      return;
    }

    if (activeTool === 'eraser') {
      pushUndoSnapshot();
      setIsDrawing(true);
      eraseNearPoint(pt, targetPanel);
      return;
    }

    // If switching panels or tools while a pending 2D trace exists, commit it first
    if (
      pending2DTrace &&
      (pending2DTrace.panel !== targetPanel ||
        pending2DTrace.tool !== activeTool ||
        (pending2DTrace.subTool && pending2DTrace.subTool !== activeDrawSubTool))
    ) {
      if (pending2DTrace.points.length >= 2) {
        commitPending2DTraceToRound(pending2DTrace);
      }
      setPending2DTrace(null);
    }

    pointerStartClientRef.current = {
      x: e.clientX,
      y: e.clientY,
      movedEnough: true,
    };
    setIsDrawing(true);
    setCurrentPoints([pt]);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const palmDecision = palmRejectionRef.current.evaluatePointerEvent(e.nativeEvent);
    if (!palmDecision.allow) {
      return;
    }

    if (activeRound) {
      const driveAzimuth = activeRound.tunnelDriveDirection ?? 0;
      const telemetry = extractStylusTelemetry(e.nativeEvent, driveAzimuth);
      lastStylusTelemetryRef.current = telemetry;
      if (telemetry.pointerType === 'pen') {
        setStylusTelemetry(telemetry);
      }
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle 2-Finger Touch Pinch-to-Zoom & 2-Finger Pan
    if (activePointersRef.current.size >= 2 && pinchStateRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const currDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const currMidX = (p1.x + p2.x) / 2;
      const currMidY = (p1.y + p2.y) / 2;
      const ps = pinchStateRef.current;

      const scaleRatio = currDist / ps.startDist;
      // Infinite zoom with touch fingers: down to 0.02 and up to 250.0
      const nextZoom = Math.max(0.02, Math.min(250.0, Number((ps.startZoom * scaleRatio).toFixed(4))));
      const svg = canvasSvgRef.current;
      const rect = svg?.getBoundingClientRect();
      const viewSpan = 1000 / Math.max(0.02, nextZoom);
      const scaleX = viewSpan / Math.max(1, rect?.width || 600);
      const scaleY = viewSpan / Math.max(1, rect?.height || 600);

      const panDx = (ps.startMidX - currMidX) * scaleX;
      const panDy = (ps.startMidY - currMidY) * scaleY;
      const normMidX = rect ? (ps.startMidX - rect.left) / Math.max(1, rect.width) - 0.5 : 0;
      const normMidY = rect ? (ps.startMidY - rect.top) / Math.max(1, rect.height) - 0.5 : 0;
      const zoomShiftX = normMidX * (1000 / ps.startZoom - 1000 / nextZoom);
      const zoomShiftY = normMidY * (1000 / ps.startZoom - 1000 / nextZoom);

      const maxOffset = Math.max(1500, (5000 / nextZoom) + 3000);
      setCanvasZoom(nextZoom);
      setCanvasPan({
        x: Math.max(-maxOffset, Math.min(maxOffset, ps.startPanX + zoomShiftX + panDx)),
        y: Math.max(-maxOffset, Math.min(maxOffset, ps.startPanY + zoomShiftY + panDy)),
      });
      return;
    }

    if (isPinchingRef.current) return;

    if (panDragOrigin) {
      const svg = canvasSvgRef.current;
      const rect = svg?.getBoundingClientRect();
      const viewSpan = 1000 / Math.max(0.02, canvasZoom);
      const scaleX = viewSpan / Math.max(1, rect?.width || 600);
      const scaleY = viewSpan / Math.max(1, rect?.height || 600);
      const dx = (panDragOrigin.clientX - e.clientX) * scaleX;
      const dy = (panDragOrigin.clientY - e.clientY) * scaleY;
      const maxOffset = Math.max(1500, (5000 / Math.max(0.02, canvasZoom)) + 3000);
      setCanvasPan({
        x: Math.max(-maxOffset, Math.min(maxOffset, panDragOrigin.startPanX + dx)),
        y: Math.max(-maxOffset, Math.min(maxOffset, panDragOrigin.startPanY + dy)),
      });
      return;
    }

    if (panelMoveDrag) {
      const rawPt = getNormalizedCanvasPoint(e);
      const dx = Number((rawPt.x - panelMoveDrag.startSvgX).toFixed(1));
      const dy = Number((rawPt.y - panelMoveDrag.startSvgY).toFixed(1));
      updatePanelTransform(panelMoveDrag.panel, (prev) =>
        panelMoveDrag.isTCanvas
          ? {
              ...prev,
              tOffsetX: Number(
                Math.max(-360, Math.min(360, panelMoveDrag.startOffsetX + dx)).toFixed(1)
              ),
              tOffsetY: Number(
                Math.max(-320, Math.min(320, panelMoveDrag.startOffsetY + dy)).toFixed(1)
              ),
            }
          : {
              ...prev,
              offsetX: Number(
                Math.max(-360, Math.min(360, panelMoveDrag.startOffsetX + dx)).toFixed(1)
              ),
              offsetY: Number(
                Math.max(-320, Math.min(320, panelMoveDrag.startOffsetY + dy)).toFixed(1)
              ),
            }
      );
      return;
    }

    if (!activeLocation || !activeRound) return;
    const rawPt = getNormalizedCanvasPoint(e);
    // Cursor coordinate tracking disabled per user preference
    const hoverTargetPanel =
      canvasViewMode === 'unfolded_t'
        ? isDrawing
          ? drawingPanelRef.current
          : resolveTCanvasPanelAtPoint(rawPt, activeLocation, activeRound, 36) || activePanel
        : activePanel;
    const panelSpacePt =
      canvasViewMode === 'unfolded_t'
        ? tCanvasPointToPanelPoint(rawPt, hoverTargetPanel, activeLocation, activeRound)
        : hoverTargetPanel !== 'face'
        ? (() => {
            const canonGeom = computePanelCanvasGeometry(
              hoverTargetPanel,
              activeLocation,
              activeRound
            );
            const dispGeom = computeDisplayPanelGeometry(
              hoverTargetPanel,
              activeLocation,
              activeRound,
              activeStageTransformMode
            );
            return mapUnfoldedBoxPointToPanel(
              rawPt,
              hoverTargetPanel,
              canonGeom,
              { x: dispGeom.boxX, y: dispGeom.boxY, w: dispGeom.boxW, h: dispGeom.boxH },
              activeRound,
              activeStageTransformMode
            );
          })()
        : rawPt;

    // Only update hoverPanelPt when actively previewing a multi-click Spline or Polyline trace!
    // Eliminates 60fps full-workspace React re-renders when simply moving the mouse over the 2D canvas.
    if (
      !isDrawing &&
      stage === 'field_canvas' &&
      pending2DTrace &&
      pending2DTrace.panel === hoverTargetPanel &&
      (activeDrawSubTool === 'spline' || activeDrawSubTool === 'polyline') &&
      isPointInsideFieldPanelOutline(panelSpacePt, hoverTargetPanel, activeLocation, activeRound, 48)
    ) {
      const snapCheck = snapPointToExactFieldPanelOutline(
        panelSpacePt,
        hoverTargetPanel,
        activeLocation,
        activeRound,
        28
      );
      setHoverPanelPt({
        panel: hoverTargetPanel,
        point: snapCheck.snapped
          ? snapCheck.point
          : clampPointToFieldPanelOutline(
              panelSpacePt,
              hoverTargetPanel,
              activeLocation,
              activeRound,
              0
            ),
      });
    } else if (!isDrawing && hoverPanelPt) {
      setHoverPanelPt(null);
    }

    if (!isDrawing) return;
    const targetPanel = canvasViewMode === 'unfolded_t' ? drawingPanelRef.current : activePanel;

    const isInside = isPointInsideFieldPanelOutline(
      panelSpacePt,
      targetPanel,
      activeLocation,
      activeRound,
      0
    );

    const isLithoEraserActive =
      activeTool === 'litho_eraser' ||
      (activeTool === '1_lithology' && lithologySubMode === 'erase_area');

    if (isLithoEraserActive) {
      if (isInside) {
        eraseLithologyNearPoint(
          clampPointToFieldPanelOutline(panelSpacePt, targetPanel, activeLocation, activeRound, 0),
          targetPanel
        );
      }
      return;
    }

    if (activeTool === 'eraser') {
      if (isInside) {
        eraseNearPoint(
          clampPointToFieldPanelOutline(panelSpacePt, targetPanel, activeLocation, activeRound, 0),
          targetPanel
        );
      }
      return;
    }

    const last = currentPoints[currentPoints.length - 1];
    let pt: FieldPoint2D;
    if (isInside) {
      pt = clampPointToFieldPanelOutline(panelSpacePt, targetPanel, activeLocation, activeRound, 0);
    } else if (last) {
      // Clip stroke cleanly right where it crosses the exact tunnel outline boundary
      pt = clipSegmentToFieldPanelOutline(
        last,
        panelSpacePt,
        targetPanel,
        activeLocation,
        activeRound,
        0
      );
    } else {
      return;
    }

    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5) return;

    const nextPts = [...currentPoints, pt];
    setCurrentPoints(nextPts);
  };

  // Shapes a trace according to its subTool ('pencil' | 'spline' | 'polyline') and snaps start/end points to exact outline if near
  const shapeTracePointsForSubTool = (
    rawPts: FieldPoint2D[],
    subTool: FeatureDrawSubTool,
    targetPanel: FieldPanelId
  ): FieldPoint2D[] => {
    if (!activeLocation || !activeRound || rawPts.length === 0) return rawPts;
    const clamped = rawPts.map((p) =>
      clampPointToFieldPanelOutline(p, targetPanel, activeLocation, activeRound, 0)
    );
    const startSnap = snapPointToExactFieldPanelOutline(
      clamped[0],
      targetPanel,
      activeLocation,
      activeRound,
      30
    );
    const endSnap = snapPointToExactFieldPanelOutline(
      clamped[clamped.length - 1],
      targetPanel,
      activeLocation,
      activeRound,
      30
    );
    const snappedEndpointsCollide =
      clamped.length >= 2 &&
      Math.hypot(
        endSnap.point.x - startSnap.point.x,
        endSnap.point.y - startSnap.point.y
      ) < 3 &&
      Math.hypot(
        clamped[clamped.length - 1].x - clamped[0].x,
        clamped[clamped.length - 1].y - clamped[0].y
      ) >= 3;
    const effStartPt = snappedEndpointsCollide ? clamped[0] : startSnap.point;
    const effEndPt = snappedEndpointsCollide
      ? clamped[clamped.length - 1]
      : endSnap.point;

    const anchored = [...clamped];
    anchored[0] = effStartPt;
    anchored[anchored.length - 1] = effEndPt;

    if (anchored.length < 2) return anchored;

    if (subTool === 'polyline') {
      return anchored;
    }
    if (subTool === 'spline') {
      const splined = interpolateCatmullRomSpline(anchored, 10).map((p) =>
        clampPointToFieldPanelOutline(p, targetPanel, activeLocation, activeRound, 0)
      );
      if (splined.length >= 2) {
        splined[0] = effStartPt;
        splined[splined.length - 1] = effEndPt;
      }
      return splined;
    }
    // 'pencil'
    const smoothed = smoothFieldTracePoints(anchored).map((p) =>
      clampPointToFieldPanelOutline(p, targetPanel, activeLocation, activeRound, 0)
    );
    if (smoothed.length >= 2) {
      smoothed[0] = effStartPt;
      smoothed[smoothed.length - 1] = effEndPt;
    }
    return smoothed;
  };

  // Commit a resumable 2D trace (Pencil, Spline, or Polyline) when the user clicks "✓ Confirm" or switches tools
  function commitPending2DTraceToRound(
    pendingItem = pending2DTrace
  ) {
    if (!pendingItem || !activeRound || !activeLocation) return;
    const {
      tool: pTool,
      subTool: pSubTool = activeDrawSubTool,
      panel: targetPanel,
      points: rawPendingPts,
    } = pendingItem;
    if (rawPendingPts.length < 2) {
      setPending2DTrace(null);
      return;
    }
    const clampAllToOutline = (ptsArr: FieldPoint2D[]) =>
      ptsArr.map((p) =>
        clampPointToFieldPanelOutline(p, targetPanel, activeLocation, activeRound, 0)
      );

    const effectiveToolLineMode: 'smooth' | 'linear' =
      pSubTool === 'polyline' ? 'linear' : 'smooth';
    const shapedPts = shapeTracePointsForSubTool(rawPendingPts, pSubTool, targetPanel);
    const computedTraceLenM = computeTraceLengthMeters(
      shapedPts,
      activeLocation.widthM,
      activeLocation.heightM
    );

    const hasManualOri = Boolean(pendingItem.editedByCompass);
    const effectiveDipDir =
      pendingItem.dipDirection !== undefined
        ? pendingItem.dipDirection
        : liveDipDirection !== undefined
        ? liveDipDirection
        : 135;

    const effectiveDipAmt =
      pendingItem.dipAmount !== undefined
        ? pendingItem.dipAmount
        : liveDipAmount !== undefined
        ? liveDipAmount
        : 65;

    const effectiveStrike =
      pendingItem.strike !== undefined
        ? pendingItem.strike
        : ((effectiveDipDir - 90 + 360) % 360);

    const effectiveCrownSign = pendingItem.crownDipSign || liveCrownSign;

    setLiveDipDirection(effectiveDipDir);
    setLiveDipAmount(effectiveDipAmt);
    setLiveCrownSign(effectiveCrownSign);
    pushUndoSnapshot();

    if (pTool === '1_lithology') {
      const rockInfo = resolveRockDisplayInfo(selectedRockType, store.rememberedRocks);
      const customRockColor = (activeRound.rockCustomColors || {})[selectedRockType];
      const isAltBands = alternatingBandMode && alternatingRockIds.length >= 2;
      const altNames = isAltBands
        ? alternatingRockIds.map(
            (rid) => resolveRockDisplayInfo(rid, store.rememberedRocks).name
          )
        : undefined;
      const currentDensity =
        activeRound.lithologyDensityByRock?.[selectedRockType] ??
        activeRound.lithologyDensityByRock?.[rockInfo.patternId] ??
        activeRound.lithologySymbolDensity ??
        lithologySymbolDensity;
      const currentRockAngle =
        activeRound.lithologyAngleByRock?.[selectedRockType] ??
        activeRound.lithologyAngleByRock?.[rockInfo.patternId] ??
        activeRound.lithologyPatternAngle ??
        lithologyPatternAngle ??
        0;

      const explicitPoly = (pendingItem as any).polygon as FieldPoint2D[] | undefined;
      const clickPt = (pendingItem as any).clickPt as FieldPoint2D | undefined;
      const resolved = explicitPoly
        ? { polygon: explicitPoly, closureType: 'self_closed' as const, candidatePolygons: [explicitPoly], clickedInside: true }
        : resolveClosedLithologyPolygonFromTrace(
            shapedPts,
            clickPt || null,
            targetPanel,
            activeLocation,
            activeRound
          );

      const isShapeClosed =
        Boolean((pendingItem as any).isClosed) ||
        Boolean(explicitPoly) ||
        Boolean(resolved) ||
        (shapedPts.length >= 3 &&
          Math.hypot(
            shapedPts[0].x - shapedPts[shapedPts.length - 1].x,
            shapedPts[0].y - shapedPts[shapedPts.length - 1].y
          ) < 48);

      const finalPts = resolved?.polygon || (isShapeClosed
        ? Math.hypot(
            shapedPts[0].x - shapedPts[shapedPts.length - 1].x,
            shapedPts[0].y - shapedPts[shapedPts.length - 1].y
          ) > 0.1
          ? [...shapedPts, shapedPts[0]]
          : shapedPts
        : shapedPts);

      const stroke: FieldLithologyStroke = {
        id: `lith-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        rockType: selectedRockType,
        rockName: isAltBands ? altNames!.join(' / ') : rockInfo.name,
        rockCode: rockInfo.code,
        color: customRockColor || rockInfo.color,
        fillColor: customRockColor || rockInfo.fillColor,
        customColor: customRockColor,
        patternId: rockInfo.patternId,
        patternAngleDeg: currentRockAngle,
        mode: 'region_fill',
        points: finalPts,
        isClosed: isShapeClosed,
        polygon: isShapeClosed ? finalPts : undefined,
        brushRadius: pSubTool !== 'brush' ? 2.5 : brushRadius,
        symbolDensity: currentDensity,
        lineMode: effectiveToolLineMode,
        alternatingRockIds: isAltBands ? [...alternatingRockIds] : undefined,
        alternateRockTypes: isAltBands ? [...alternatingRockIds] : undefined,
        alternatingRockNames: altNames,
        alternatingSpacingPx: isAltBands ? alternatingSpacingPx : undefined,
        alternateSpacingPx: isAltBands ? alternatingSpacingPx : undefined,
        alternateAngleDeg: isAltBands ? alternatingAngleDeg : undefined,
      };
      updateActiveRound((r) => ({
        ...r,
        lithologyDensityByRock: {
          ...(r.lithologyDensityByRock || {}),
          [selectedRockType]: currentDensity,
          [rockInfo.patternId]: currentDensity,
        },
        lithologyStrokes: pruneFullyErasedLithologyStrokes([
          ...r.lithologyStrokes,
          stroke,
        ]),
      }));
    } else if (pTool === '2_vein_foliation') {
      const catalogMatch = FIELD_VEIN_AND_FOLIATION_CATALOG.find(
        (v) => v.id === selectedVeinRockId
      );
      const resolvedMeta = resolveRockDisplayInfo(selectedVeinRockId, store.rememberedRocks);
      const veinMeta = catalogMatch || {
        id: selectedVeinRockId,
        name: resolvedMeta.name,
        code: resolvedMeta.code,
        patternId: resolvedMeta.patternId || 'quartz_vein',
      };
      const effectiveBandThickness =
        activeRound.veinBandThicknessByType?.[veinMeta.id] ??
        activeRound.veinBandThicknessByType?.[veinMeta.patternId] ??
        activeRound.defaultBandThicknessPx ??
        veinBandThicknessPx;
      const effectiveBandDensity =
        activeRound.veinBandDensityByType?.[veinMeta.id] ??
        activeRound.veinBandDensityByType?.[veinMeta.patternId] ??
        activeRound.veinBandSymbolDensity ??
        veinBandSymbolDensity;
      const effectiveBandSymSize =
        activeRound.veinBandSymbolSizeByType?.[veinMeta.id] ??
        activeRound.veinBandSymbolSizeByType?.[veinMeta.patternId] ??
        activeRound.veinBandSymbolSize ??
        veinBandSymbolSize;
      const stroke: FieldLithologyStroke = {
        id: `vein-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        rockType: veinMeta.id,
        rockName: veinMeta.name,
        patternId: veinMeta.patternId,
        mode: 'vein_band',
        points: shapedPts,
        brushRadius: Math.max(1, Math.round(effectiveBandThickness / 2)),
        bandThicknessPx: effectiveBandThickness,
        symbolSize: effectiveBandSymSize,
        symbolDensity: effectiveBandDensity,
        lineMode: effectiveToolLineMode,
        foliationDipDirection: effectiveDipDir,
        foliationDipAmount: effectiveDipAmt,
        orientationMeasured: hasManualOri,
      };
      setSelectedVeinBandId(stroke.id);
      setSelectedTraceId(null);
      setSelectedDipSurfaceId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        veinBandThicknessByType: {
          ...(r.veinBandThicknessByType || {}),
          [veinMeta.id]: effectiveBandThickness,
          [veinMeta.patternId]: effectiveBandThickness,
        },
        veinBandDensityByType: {
          ...(r.veinBandDensityByType || {}),
          [veinMeta.id]: effectiveBandDensity,
          [veinMeta.patternId]: effectiveBandDensity,
        },
        veinBandSymbolSizeByType: {
          ...(r.veinBandSymbolSizeByType || {}),
          [veinMeta.id]: effectiveBandSymSize,
          [veinMeta.patternId]: effectiveBandSymSize,
        },
        lithologyStrokes: [...r.lithologyStrokes, stroke],
      }));
    } else if (pTool === '3_joint_trace') {
      const tele = lastStylusTelemetryRef.current;
      const newTrace: FieldJointTrace = {
        id: `jtr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: 'J',
        panel: targetPanel,
        points: shapedPts,
        dipDirection: effectiveDipDir,
        dipAmount: effectiveDipAmt,
        strike: effectiveStrike,
        crownDipSign: effectiveCrownSign,
        setId: 'unassigned',
        editedByCompass: hasManualOri,
        orientationMeasured: hasManualOri,
        traceLengthM: computedTraceLenM,
        metricPoints: computePhysicalMetricPoints(shapedPts, targetPanel, activeLocation, activeRound),
        strokeWidthPx: tele?.hasHardwarePressure ? tele.strokeWidthPx : jointPencilSizePx,
        lineMode: effectiveToolLineMode,
      };
      setSelectedTraceId(newTrace.id);
      setSelectedDipSurfaceId(null);
      setSelectedVeinBandId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        jointTraces: [...r.jointTraces, newTrace],
      }));
      if (workflowMode === 'photo_mapping') {
        const existing = activeRound.jointTraces.filter((t) => t.panel === targetPanel);
        for (const ex of existing) {
          if (ex.points.length >= 2 && newTrace.points.length >= 2) {
            const p0 = newTrace.points[0];
            const pEnd = newTrace.points[newTrace.points.length - 1];
            const pMid = newTrace.points[Math.floor(newTrace.points.length / 2)];
            const ex0 = ex.points[0];
            const exEnd = ex.points[ex.points.length - 1];
            const exMid = ex.points[Math.floor(ex.points.length / 2)];
            const d0 = Math.min(Math.hypot(p0.x - ex0.x, p0.y - ex0.y), Math.hypot(p0.x - exEnd.x, p0.y - exEnd.y));
            const dEnd = Math.min(Math.hypot(pEnd.x - ex0.x, pEnd.y - exEnd.y), Math.hypot(pEnd.x - exEnd.x, pEnd.y - exEnd.y));
            const dMid = Math.hypot(pMid.x - exMid.x, pMid.y - exMid.y);
            const avgD = (d0 + dEnd + dMid) / 3;
            if (avgD < 25) {
              setPhotogrammetryDuplicateWarning({ matchId: ex.id, distance: avgD });
              break;
            }
          }
        }
        setPendingPhotogrammetryJoint(newTrace);
      }
      triggerPostJointTraceWorkflow(newTrace);
    } else if (pTool === '4_dip_surface') {
      const { outlinePolygon } = buildDipSurfacePolygonWithOutlineSnap(
        shapedPts,
        targetPanel,
        activeLocation,
        activeRound
      );
      const clampedOutlinePolygon = clampAllToOutline(outlinePolygon);
      const newSurf: FieldDipPlaneSurface = {
        id: `dips-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: 'Dip Surface',
        panel: targetPanel,
        points: shapedPts,
        outlinePolygon: clampedOutlinePolygon,
        brushRadius: 6,
        dipDirection: effectiveDipDir,
        dipAmount: effectiveDipAmt,
        strike: effectiveStrike,
        crownDipSign: effectiveCrownSign,
        setId: 'unassigned',
        lineMode: effectiveToolLineMode,
        orientationMeasured: hasManualOri,
      };
      setSelectedDipSurfaceId(newSurf.id);
      setSelectedTraceId(null);
      setSelectedVeinBandId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: [...r.dipPlaneSurfaces, newSurf],
      }));
    } else if (pTool === '5_geo_feature') {
      const meta =
        FIELD_STRUCTURAL_FEATURE_CATALOG.find((f) => f.id === selectedGeoFeatureType) ||
        FIELD_STRUCTURAL_FEATURE_CATALOG[0];
      const isFaultLike =
        selectedGeoFeatureType === 'fault' ||
        selectedGeoFeatureType === 'thrust_fault' ||
        selectedGeoFeatureType === 'shear_zone';
      const isFoldLike = selectedGeoFeatureType === 'fold_axis';
      const feat: FieldStructuralFeature = {
        id: `sfeat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        featureType: selectedGeoFeatureType,
        label: meta.shortCode,
        points: shapedPts,
        dipDirection: effectiveDipDir,
        dipAmount: effectiveDipAmt,
        orientationMeasured: hasManualOri,
        strokeWidthPx: geoFeaturePencilSizePx,
        symbolSize: geoFeatureSymbolSize,
        symbolDensity: geoFeatureSymbolDensity,
        lineMode: effectiveToolLineMode,
        faultSubType: isFaultLike ? selectedFaultSubType : undefined,
        faultElementRole: isFaultLike ? selectedFaultElementRole : undefined,
        showHwFwBadges: isFaultLike ? showHwFwBadges : undefined,
        foldSubType: isFoldLike ? selectedFoldSubType : undefined,
        foldElementRole: isFoldLike ? selectedFoldElementRole : undefined,
        showFoldLimbCrestBadges: isFoldLike ? showFoldLimbCrestBadges : undefined,
      };
      setSelectedFeatureId(feat.id);
      setSelectedTraceId(null);
      setSelectedDipSurfaceId(null);
      setSelectedVeinBandId(null);
      updateActiveRound((r) => ({
        ...r,
        structuralFeatures: [...(r.structuralFeatures || []), feat],
      }));
    }
    setPending2DTrace(null);
  }

  /**
   * Resolves if a trace endpoint on `sourcePanel` stopped at/near a shared outline boundary with an adjacent tunnel portion
   * (`Face ↔ Crown`, `Face ↔ Left Wall`, `Face ↔ Right Wall`, `Left Wall ↔ Crown`, `Right Wall ↔ Crown`)
   * and returns the exact corresponding start coordinate on the adjacent panel.
   */
  const resolveCrossPortionBoundaryExtension = useCallback(
    (
      pts: FieldPoint2D[],
      sourcePanel: FieldPanelId
    ): CrossPortionBoundaryOption | null => {
      if (
        !activeLocation ||
        !activeRound ||
        mappingDomain !== 'TUNNEL' ||
        pts.length < 2
      ) {
        return null;
      }
      const lastPt = pts[pts.length - 1];
      const fGeom = computePanelCanvasGeometry('face', activeLocation, activeRound);
      const lwGeom = computePanelCanvasGeometry('left_wall', activeLocation, activeRound);
      const crGeom = computePanelCanvasGeometry('crown', activeLocation, activeRound);
      const rwGeom = computePanelCanvasGeometry('right_wall', activeLocation, activeRound);
      const snGeom = computePanelCanvasGeometry('shaft_sn', activeLocation, activeRound);

      const panelNames: Record<FieldPanelId, string> = {
        face: domainPanelMap.face.shortLabel || 'Face',
        left_wall: domainPanelMap.leftWall.shortLabel || 'Left Wall',
        crown: domainPanelMap.crown.shortLabel || 'Crown',
        right_wall: domainPanelMap.rightWall.shortLabel || 'Right Wall',
        shaft_sn: domainPanelMap.shaftSn?.shortLabel || '4. WN (270°–360°)',
      };

      const pullM = Math.max(0.5, activeRound.pullLengthMeters || 3.5);
      const wallH = Math.max(0.5, activeLocation.wallHeightM || activeLocation.heightM * 0.58);
      const crownSpanM = Math.max(0.5, fGeom.crownLengthM || activeLocation.widthM);
      const faceWallTopY = fGeom.boxY + fGeom.boxH * (1 - (fGeom.splRatio ?? 0.58));

      // Vertical Shaft Mode: Sump Face (0°–360° circular perimeter) ↔ 4 Quadrant Walls (Q1 NE, Q2 ES, Q3 SW, Q4 WN) & Quadrant-to-Quadrant vertical seams
      if (isVerticalShaftMode) {
        const activeShaftPanels = getActiveVerticalShaftPanels(activeRound);
        const cx = fGeom.boxX + fGeom.boxW / 2;
        const cy = fGeom.boxY + fGeom.boxH / 2;
        const r = Math.min(fGeom.boxW, fGeom.boxH) / 2;

        if (sourcePanel === 'face') {
          const snap = snapPointToExactFieldPanelOutline(
            lastPt,
            'face',
            activeLocation,
            activeRound,
            42
          );
          if (!snap.snapped) return null;
          const sp = snap.point;
          const distFromCenter = Math.hypot(sp.x - cx, sp.y - cy);
          // Only extend when point is on the circular shaft perimeter (not on the interior half-face median line)
          if (distFromCenter < r - 24) return null;

          const deg = ((Math.atan2(sp.x - cx, -(sp.y - cy)) * 180) / Math.PI + 360) % 360;
          let targetPanel: FieldPanelId = 'left_wall';
          let u = 0.5;
          if (deg >= 0 && deg < 90) {
            targetPanel = 'left_wall';
            u = deg / 90;
          } else if (deg >= 90 && deg < 180) {
            targetPanel = 'crown';
            u = (deg - 90) / 90;
          } else if (deg >= 180 && deg < 270) {
            targetPanel = 'right_wall';
            u = (deg - 180) / 90;
          } else {
            targetPanel = 'shaft_sn';
            u = (deg - 270) / 90;
          }

          if (!activeShaftPanels.includes(targetPanel)) return null;
          const tGeom =
            targetPanel === 'left_wall'
              ? lwGeom
              : targetPanel === 'crown'
              ? crGeom
              : targetPanel === 'right_wall'
              ? rwGeom
              : snGeom;
          const clampedU = Math.max(0.02, Math.min(0.98, u));
          const targetPt = clampPointToFieldPanelOutline(
            {
              x: Number((tGeom.boxX + clampedU * tGeom.boxW).toFixed(1)),
              y: Number((tGeom.boxY + 2).toFixed(1)),
            },
            targetPanel,
            activeLocation,
            activeRound,
            0
          );
          const mLabel = `Az ${Math.round(deg)}° @ Sump Rim`;
          return {
            sourcePanel: 'face',
            sourcePanelLabel: panelNames.face,
            targetPanel,
            targetPanelLabel: panelNames[targetPanel],
            targetPoint: targetPt,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }

        const quadOrder: {
          id: FieldPanelId;
          startDeg: number;
          endDeg: number;
          geom: typeof lwGeom;
        }[] = [
          { id: 'left_wall', startDeg: 0, endDeg: 90, geom: lwGeom },
          { id: 'crown', startDeg: 90, endDeg: 180, geom: crGeom },
          { id: 'right_wall', startDeg: 180, endDeg: 270, geom: rwGeom },
          { id: 'shaft_sn', startDeg: 270, endDeg: 360, geom: snGeom },
        ];
        const qIdx = quadOrder.findIndex((q) => q.id === sourcePanel);
        if (qIdx >= 0) {
          const curQ = quadOrder[qIdx];
          const sGeom = curQ.geom;
          const u = Math.max(
            0,
            Math.min(1, (lastPt.x - sGeom.boxX) / Math.max(1, sGeom.boxW))
          );
          const v = Math.max(
            0,
            Math.min(1, (lastPt.y - sGeom.boxY) / Math.max(1, sGeom.boxH))
          );
          const tolX = 42 / Math.max(1, sGeom.boxW);
          const tolY = 42 / Math.max(1, sGeom.boxH);

          // 1. Top edge (v ~ 0) -> Sump Face at corresponding azimuth on perimeter arc
          if (v <= tolY) {
            const deg = (curQ.startDeg + u * 90) % 360;
            const rad = (deg * Math.PI) / 180;
            const rawFacePt = {
              x: cx + (r - 2) * Math.sin(rad),
              y: cy - (r - 2) * Math.cos(rad),
            };
            const snappedFace = snapPointToExactFieldPanelOutline(
              rawFacePt,
              'face',
              activeLocation,
              activeRound,
              120
            );
            const mLabel = `Az ${Math.round(deg)}° @ Sump Rim`;
            return {
              sourcePanel,
              sourcePanelLabel: panelNames[sourcePanel],
              targetPanel: 'face',
              targetPanelLabel: panelNames.face,
              targetPoint: snappedFace.point,
              metricLabel: mLabel,
              boundaryMetricLabel: mLabel,
            };
          }

          // 2. Right edge (u ~ 1) -> Clockwise Next Quadrant Wall
          if (u >= 1 - tolX) {
            const nextQ = quadOrder[(qIdx + 1) % 4];
            if (activeShaftPanels.includes(nextQ.id)) {
              const nGeom = nextQ.geom;
              const clampedV = Math.max(0.02, Math.min(0.98, v));
              const mLabel = `Az ${curQ.endDeg % 360}° Seam · Pull ${(clampedV * pullM).toFixed(1)}m`;
              return {
                sourcePanel,
                sourcePanelLabel: panelNames[sourcePanel],
                targetPanel: nextQ.id,
                targetPanelLabel: panelNames[nextQ.id],
                targetPoint: {
                  x: Number((nGeom.boxX + 2).toFixed(1)),
                  y: Number((nGeom.boxY + clampedV * nGeom.boxH).toFixed(1)),
                },
                metricLabel: mLabel,
                boundaryMetricLabel: mLabel,
              };
            }
          }

          // 3. Left edge (u ~ 0) -> Counter-Clockwise Previous Quadrant Wall
          if (u <= tolX) {
            const prevQ = quadOrder[(qIdx + 3) % 4];
            if (activeShaftPanels.includes(prevQ.id)) {
              const pGeom = prevQ.geom;
              const clampedV = Math.max(0.02, Math.min(0.98, v));
              const mLabel = `Az ${curQ.startDeg}° Seam · Pull ${(clampedV * pullM).toFixed(1)}m`;
              return {
                sourcePanel,
                sourcePanelLabel: panelNames[sourcePanel],
                targetPanel: prevQ.id,
                targetPanelLabel: panelNames[prevQ.id],
                targetPoint: {
                  x: Number((pGeom.boxX + pGeom.boxW - 2).toFixed(1)),
                  y: Number((pGeom.boxY + clampedV * pGeom.boxH).toFixed(1)),
                },
                metricLabel: mLabel,
                boundaryMetricLabel: mLabel,
              };
            }
          }
        }

        return null;
      }

      if (sourcePanel === 'face') {
        const snap = snapPointToExactFieldPanelOutline(
          lastPt,
          'face',
          activeLocation,
          activeRound,
          42
        );
        if (!snap.snapped) return null;
        const sp = snap.point;
        const bottomEdgeDist = Math.abs(sp.y - (fGeom.boxY + fGeom.boxH));
        // Ignore floor/invert edge unless near left/right wall corners
        if (
          bottomEdgeDist < 14 &&
          sp.x > fGeom.boxX + 28 &&
          sp.x < fGeom.boxX + fGeom.boxW - 28
        ) {
          return null;
        }

        // 1. Face -> Crown Arch (above Springline faceWallTopY)
        if (sp.y <= faceWallTopY + 14 && fGeom.hasCrown) {
          const u = Math.max(
            0.02,
            Math.min(0.98, (sp.x - fGeom.boxX) / Math.max(1, fGeom.boxW))
          );
          const targetPt = clampPointToFieldPanelOutline(
            {
              x: Number((crGeom.boxX + u * crGeom.boxW).toFixed(1)),
              y: Number((crGeom.boxY + 2).toFixed(1)),
            },
            'crown',
            activeLocation,
            activeRound,
            0
          );
          const mLabel = `Arc ${(u * crownSpanM).toFixed(1)}m @ Face Edge`;
          return {
            sourcePanel: 'face',
            sourcePanelLabel: panelNames.face,
            targetPanel: 'crown',
            targetPanelLabel: panelNames.crown,
            targetPoint: targetPt,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }

        // 2. Face -> Left Wall (left side below Springline)
        if (sp.x <= fGeom.boxX + fGeom.boxW * 0.45 && fGeom.hasLeftWall) {
          const vWall = Math.max(
            0.02,
            Math.min(
              0.98,
              (sp.y - faceWallTopY) /
                Math.max(1, fGeom.boxY + fGeom.boxH - faceWallTopY)
            )
          );
          const targetPt = clampPointToFieldPanelOutline(
            {
              x: Number((lwGeom.boxX + lwGeom.boxW - 2).toFixed(1)),
              y: Number((lwGeom.boxY + vWall * lwGeom.boxH).toFixed(1)),
            },
            'left_wall',
            activeLocation,
            activeRound,
            0
          );
          const mLabel = `H=${((1 - vWall) * wallH).toFixed(1)}m @ Face Edge`;
          return {
            sourcePanel: 'face',
            sourcePanelLabel: panelNames.face,
            targetPanel: 'left_wall',
            targetPanelLabel: panelNames.left_wall,
            targetPoint: targetPt,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }

        // 3. Face -> Right Wall (right side below Springline)
        if (sp.x >= fGeom.boxX + fGeom.boxW * 0.55 && fGeom.hasRightWall) {
          const vWall = Math.max(
            0.02,
            Math.min(
              0.98,
              (sp.y - faceWallTopY) /
                Math.max(1, fGeom.boxY + fGeom.boxH - faceWallTopY)
            )
          );
          const targetPt = clampPointToFieldPanelOutline(
            {
              x: Number((rwGeom.boxX + 2).toFixed(1)),
              y: Number((rwGeom.boxY + vWall * rwGeom.boxH).toFixed(1)),
            },
            'right_wall',
            activeLocation,
            activeRound,
            0
          );
          const mLabel = `H=${((1 - vWall) * wallH).toFixed(1)}m @ Face Edge`;
          return {
            sourcePanel: 'face',
            sourcePanelLabel: panelNames.face,
            targetPanel: 'right_wall',
            targetPanelLabel: panelNames.right_wall,
            targetPoint: targetPt,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
      }

      if (sourcePanel === 'crown') {
        const u = Math.max(
          0,
          Math.min(1, (lastPt.x - crGeom.boxX) / Math.max(1, crGeom.boxW))
        );
        const v = Math.max(
          0,
          Math.min(1, (lastPt.y - crGeom.boxY) / Math.max(1, crGeom.boxH))
        );
        const tolX = 42 / Math.max(1, crGeom.boxW);
        const tolY = 42 / Math.max(1, crGeom.boxH);

        // Top edge (v ~ 0) -> Face Crown Arch
        if (v <= tolY) {
          const rawFacePt = {
            x: fGeom.boxX + u * fGeom.boxW,
            y: fGeom.boxY + 4,
          };
          const snappedFace = snapPointToExactFieldPanelOutline(
            rawFacePt,
            'face',
            activeLocation,
            activeRound,
            240
          );
          const mLabel = `Crown Arc ${(u * crownSpanM).toFixed(1)}m`;
          return {
            sourcePanel: 'crown',
            sourcePanelLabel: panelNames.crown,
            targetPanel: 'face',
            targetPanelLabel: panelNames.face,
            targetPoint: snappedFace.point,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
        // Left edge (u ~ 0) -> Left Wall SPL (Top edge of Left Wall, u_lw = 1 - v)
        if (u <= tolX && fGeom.hasLeftWall) {
          const uLw = Math.max(0.02, Math.min(0.98, 1 - v));
          const mLabel = `Left SPL · Pull ${((1 - v) * pullM).toFixed(1)}m`;
          return {
            sourcePanel: 'crown',
            sourcePanelLabel: panelNames.crown,
            targetPanel: 'left_wall',
            targetPanelLabel: panelNames.left_wall,
            targetPoint: {
              x: Number((lwGeom.boxX + uLw * lwGeom.boxW).toFixed(1)),
              y: Number((lwGeom.boxY + 2).toFixed(1)),
            },
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
        // Right edge (u ~ 1) -> Right Wall SPL (Top edge of Right Wall, u_rw = v)
        if (u >= 1 - tolX && fGeom.hasRightWall) {
          const uRw = Math.max(0.02, Math.min(0.98, v));
          const mLabel = `Right SPL · Pull ${((1 - v) * pullM).toFixed(1)}m`;
          return {
            sourcePanel: 'crown',
            sourcePanelLabel: panelNames.crown,
            targetPanel: 'right_wall',
            targetPanelLabel: panelNames.right_wall,
            targetPoint: {
              x: Number((rwGeom.boxX + uRw * rwGeom.boxW).toFixed(1)),
              y: Number((rwGeom.boxY + 2).toFixed(1)),
            },
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
      }

      if (sourcePanel === 'left_wall') {
        const u = Math.max(
          0,
          Math.min(1, (lastPt.x - lwGeom.boxX) / Math.max(1, lwGeom.boxW))
        );
        const v = Math.max(
          0,
          Math.min(1, (lastPt.y - lwGeom.boxY) / Math.max(1, lwGeom.boxH))
        );
        const tolX = 42 / Math.max(1, lwGeom.boxW);
        const tolY = 42 / Math.max(1, lwGeom.boxH);

        // Right edge (u ~ 1) -> Face Left Wall
        if (u >= 1 - tolX) {
          const rawFacePt = {
            x: fGeom.boxX + 2,
            y: faceWallTopY + v * (fGeom.boxY + fGeom.boxH - faceWallTopY),
          };
          const snappedFace = snapPointToExactFieldPanelOutline(
            rawFacePt,
            'face',
            activeLocation,
            activeRound,
            120
          );
          const mLabel = `Left Wall H=${((1 - v) * wallH).toFixed(1)}m`;
          return {
            sourcePanel: 'left_wall',
            sourcePanelLabel: panelNames.left_wall,
            targetPanel: 'face',
            targetPanelLabel: panelNames.face,
            targetPoint: snappedFace.point,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
        // Top edge (v ~ 0) -> Crown Left SPL (u_crown = 0, v_crown = 1 - u)
        if (v <= tolY && fGeom.hasCrown) {
          const vCr = Math.max(0.02, Math.min(0.98, 1 - u));
          const mLabel = `Left SPL · Pull ${(u * pullM).toFixed(1)}m`;
          return {
            sourcePanel: 'left_wall',
            sourcePanelLabel: panelNames.left_wall,
            targetPanel: 'crown',
            targetPanelLabel: panelNames.crown,
            targetPoint: {
              x: Number((crGeom.boxX + 2).toFixed(1)),
              y: Number((crGeom.boxY + vCr * crGeom.boxH).toFixed(1)),
            },
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
      }

      if (sourcePanel === 'right_wall') {
        const u = Math.max(
          0,
          Math.min(1, (lastPt.x - rwGeom.boxX) / Math.max(1, rwGeom.boxW))
        );
        const v = Math.max(
          0,
          Math.min(1, (lastPt.y - rwGeom.boxY) / Math.max(1, rwGeom.boxH))
        );
        const tolX = 42 / Math.max(1, rwGeom.boxW);
        const tolY = 42 / Math.max(1, rwGeom.boxH);

        // Left edge (u ~ 0) -> Face Right Wall
        if (u <= tolX) {
          const rawFacePt = {
            x: fGeom.boxX + fGeom.boxW - 2,
            y: faceWallTopY + v * (fGeom.boxY + fGeom.boxH - faceWallTopY),
          };
          const snappedFace = snapPointToExactFieldPanelOutline(
            rawFacePt,
            'face',
            activeLocation,
            activeRound,
            120
          );
          const mLabel = `Right Wall H=${((1 - v) * wallH).toFixed(1)}m`;
          return {
            sourcePanel: 'right_wall',
            sourcePanelLabel: panelNames.right_wall,
            targetPanel: 'face',
            targetPanelLabel: panelNames.face,
            targetPoint: snappedFace.point,
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
        // Top edge (v ~ 0) -> Crown Right SPL (u_crown = 1, v_crown = u)
        if (v <= tolY && fGeom.hasCrown) {
          const vCr = Math.max(0.02, Math.min(0.98, u));
          const mLabel = `Right SPL · Pull ${((1 - u) * pullM).toFixed(1)}m`;
          return {
            sourcePanel: 'right_wall',
            sourcePanelLabel: panelNames.right_wall,
            targetPanel: 'crown',
            targetPanelLabel: panelNames.crown,
            targetPoint: {
              x: Number((crGeom.boxX + crGeom.boxW - 2).toFixed(1)),
              y: Number((crGeom.boxY + vCr * crGeom.boxH).toFixed(1)),
            },
            metricLabel: mLabel,
            boundaryMetricLabel: mLabel,
          };
        }
      }

      return null;
    },
    [activeLocation, activeRound, mappingDomain, isVerticalShaftMode, domainPanelMap]
  );

  const activeBoundaryExtensionOption = useMemo<CrossPortionBoundaryOption | null>(() => {
    if (stage !== 'field_canvas' || mappingDomain !== 'TUNNEL') {
      return null;
    }
    if (pending2DTrace && pending2DTrace.points.length >= 2) {
      return resolveCrossPortionBoundaryExtension(
        pending2DTrace.points,
        pending2DTrace.panel
      );
    }
    if (lastCompletedBoundaryOption && lastCompletedBoundaryOption.sourcePanel === activePanel) {
      return lastCompletedBoundaryOption;
    }
    return null;
  }, [
    stage,
    mappingDomain,
    pending2DTrace,
    lastCompletedBoundaryOption,
    activePanel,
    resolveCrossPortionBoundaryExtension,
  ]);

  const handleExtendToRelatedPortion = useCallback(
    (option: CrossPortionBoundaryOption) => {
      if (pending2DTrace && pending2DTrace.points.length >= 2) {
        commitPending2DTraceToRound(pending2DTrace);
      }
      setLastCompletedBoundaryOption(null);
      setIs3DMappingMode(false);
      setActivePanel(option.targetPanel);
      const bLabel = option.boundaryMetricLabel || option.metricLabel || '';
      const srcLabel = option.sourcePanelLabel || option.sourcePanel;
      setBoundarySnapBeacon({
        panel: option.targetPanel,
        point: option.targetPoint,
        label: bLabel,
        sourcePanel: option.sourcePanel,
        sourcePanelLabel: srcLabel,
        tool: activeTool,
      });
      if (
        activeDrawSubTool === 'pencil' ||
        activeDrawSubTool === 'spline' ||
        activeDrawSubTool === 'polyline'
      ) {
        setPending2DTrace({
          tool: activeTool,
          subTool: activeDrawSubTool,
          panel: option.targetPanel,
          points: [option.targetPoint],
          dipDirection: liveDipDirection,
          dipAmount: liveDipAmount,
          strike: (liveDipDirection - 90 + 360) % 360,
          editedByCompass: pending2DTrace?.editedByCompass,
        });
      }
      setStatusMessage(
        `Switched to ${option.targetPanelLabel} — start point anchored at ${bLabel} from ${srcLabel}.`
      );
    },
    [
      pending2DTrace,
      activeTool,
      activeDrawSubTool,
      liveDipDirection,
      liveDipAmount,
      setStatusMessage,
    ]
  );

  useEffect(() => {
    if (!isPencilTool && pending2DTrace) {
      if (pending2DTrace.points.length >= 2) {
        const boundaryOpt = resolveCrossPortionBoundaryExtension(
          pending2DTrace.points,
          pending2DTrace.panel
        );
        commitPending2DTraceToRound(pending2DTrace);
        if (boundaryOpt) {
          setLastCompletedBoundaryOption(boundaryOpt);
        }
      } else {
        setPending2DTrace(null);
      }
    }
  }, [isPencilTool]);

  const handleRadialAction = (actionId: string) => {
    setRadialMenuPos(null);
    switch (actionId) {
      case 'joint_j1':
        setActiveTool('3_joint_trace');
        setActiveGroupingSet('J1');
        break;
      case 'joint_j2':
        setActiveTool('3_joint_trace');
        setActiveGroupingSet('J2');
        break;
      case 'fault_shear':
        setActiveTool('5_geo_feature');
        setSelectedGeoFeatureType('fault');
        break;
      case 'lithology_contact':
        setActiveTool('1_lithology');
        break;
      case 'lock_3d_dip':
        if (lastStylusTelemetryRef.current?.hasHardwareTilt) {
          const t = lastStylusTelemetryRef.current;
          setLiveDipDirection(t.inferredDipDirection);
          setLiveDipAmount(t.inferredDipAngle);
          if (selectedTraceId) {
            updateActiveRound((r) => ({
              ...r,
              jointTraces: r.jointTraces.map((tr) =>
                tr.id === selectedTraceId
                  ? {
                      ...tr,
                      dipDirection: t.inferredDipDirection,
                      dipAmount: t.inferredDipAngle,
                      strike: t.strikeAzimuth,
                      editedByCompass: true,
                    }
                  : tr
              ),
            }));
          }
        }
        break;
      case 'channel_sample':
        setActiveTool('2_vein_foliation');
        break;
      case 'eraser':
        setActiveTool('eraser');
        break;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    palmRejectionRef.current.evaluatePointerEvent(e.nativeEvent);
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
    if (isPinchingRef.current) {
      if (activePointersRef.current.size === 0) {
        isPinchingRef.current = false;
      }
      setIsDrawing(false);
      setCurrentPoints([]);
      return;
    }

    if (panDragOrigin) {
      setPanDragOrigin(null);
      return;
    }
    if (panelMoveDrag) {
      setPanelMoveDrag(null);
      return;
    }
    if (!isDrawing || !activeRound || !activeLocation) return;
    setIsDrawing(false);

    if (activeTool === 'eraser') {
      setCurrentPoints([]);
      return;
    }

    if (currentPoints.length === 0) return;
    const targetPanel = canvasViewMode === 'unfolded_t' ? drawingPanelRef.current : activePanel;

    const clampAllToOutline = (ptsArr: FieldPoint2D[]) =>
      ptsArr.map((p) =>
        clampPointToFieldPanelOutline(p, targetPanel, activeLocation, activeRound, 0)
      );

    // Handle Pencil, Spline, and Polyline sub-tools across all 5 features (1_lithology .. 5_geo_feature)
    const isUsingEraseArea =
      activeTool === '1_lithology' && lithologySubMode === 'erase_area';

    if (hasFourDrawSubTools && !isUsingEraseArea && activeDrawSubTool !== 'brush') {
      const rawClampedSeg = clampAllToOutline(currentPoints);
      const rawFirstPt = rawClampedSeg[0];
      const rawLastPt = rawClampedSeg[rawClampedSeg.length - 1];
      const rawSegChord = Math.hypot(
        rawLastPt.x - rawFirstPt.x,
        rawLastPt.y - rawFirstPt.y
      );
      const snappedFirstCandidate = snapPointToExactFieldPanelOutline(
        rawFirstPt,
        targetPanel,
        activeLocation,
        activeRound,
        30
      ).point;
      const snappedLastCandidate = snapPointToExactFieldPanelOutline(
        rawLastPt,
        targetPanel,
        activeLocation,
        activeRound,
        30
      ).point;
      const snappedEndpointsCollide =
        rawClampedSeg.length >= 2 &&
        rawSegChord >= 4 &&
        Math.hypot(
          snappedLastCandidate.x - snappedFirstCandidate.x,
          snappedLastCandidate.y - snappedFirstCandidate.y
        ) < 4;
      const snappedFirst = snappedEndpointsCollide ? rawFirstPt : snappedFirstCandidate;
      const snappedLast = snappedEndpointsCollide ? rawLastPt : snappedLastCandidate;
      const segChord = Math.max(
        rawSegChord,
        Math.hypot(
          snappedLast.x - snappedFirst.x,
          snappedLast.y - snappedFirst.y
        )
      );

      let nextPendingPts: FieldPoint2D[] = [];
      const existingPendingPts =
        pending2DTrace &&
        pending2DTrace.tool === activeTool &&
        pending2DTrace.subTool === activeDrawSubTool &&
        pending2DTrace.panel === targetPanel
          ? pending2DTrace.points
          : [];

      // LITHOLOGY PENCIL: If user clicked/tapped inside an active pencil boundary trace, close & fill the lithology!
      if (
        activeTool === '1_lithology' &&
        existingPendingPts.length >= 2 &&
        (segChord < 8 || rawClampedSeg.length <= 2)
      ) {
        const closure = resolveClosedLithologyPolygonFromTrace(
          existingPendingPts,
          snappedFirst,
          targetPanel,
          activeLocation,
          activeRound
        );
        if (closure && (closure.clickedInside || closure.closureType === 'self_closed')) {
          commitPending2DTraceToRound({
            ...pending2DTrace,
            polygon: closure.polygon,
            clickPt: snappedFirst,
            isClosed: true,
          });
          setPending2DTrace(null);
          setCurrentPoints([]);
          pointerStartClientRef.current = null;
          return;
        }
      }

      if (activeDrawSubTool === 'polyline') {
        if (segChord < 6) {
          // Point-by-point vertex click
          nextPendingPts = [...existingPendingPts, snappedFirst];
        } else {
          // Straight dragged segment
          nextPendingPts =
            existingPendingPts.length > 0
              ? [...existingPendingPts, snappedLast]
              : [snappedFirst, snappedLast];
        }
      } else if (activeDrawSubTool === 'spline') {
        if (segChord < 6) {
          // Point-by-point spline control node click
          nextPendingPts = [...existingPendingPts, snappedFirst];
        } else {
          // Dragged curve: extract 3–5 representative control points preserving exact snapped endpoints
          const midIdx = Math.floor(rawClampedSeg.length / 2);
          const q1Idx = Math.floor(rawClampedSeg.length / 4);
          const q3Idx = Math.floor((rawClampedSeg.length * 3) / 4);
          const sampled =
            rawClampedSeg.length >= 8
              ? [
                  snappedFirst,
                  rawClampedSeg[q1Idx],
                  rawClampedSeg[midIdx],
                  rawClampedSeg[q3Idx],
                  snappedLast,
                ]
              : rawClampedSeg.length >= 4
              ? [snappedFirst, rawClampedSeg[midIdx], snappedLast]
              : [snappedFirst, snappedLast];
          nextPendingPts =
            existingPendingPts.length > 0
              ? [...existingPendingPts, ...sampled.slice(1)]
              : sampled;
        }
      } else {
        // 'pencil' freehand trace: anchor start and end points onto the exact tunnel outline when near
        const anchoredSeg = [...rawClampedSeg];
        anchoredSeg[0] = snappedFirst;
        anchoredSeg[anchoredSeg.length - 1] = snappedLast;
        if (anchoredSeg.length === 1) {
          if (existingPendingPts.length > 0) {
            nextPendingPts = [...existingPendingPts, snappedFirst];
          } else {
            // Single click/tap near outline starts the trace anchor on the exact outline!
            nextPendingPts = [snappedFirst];
          }
        } else {
          nextPendingPts =
            existingPendingPts.length > 0
              ? [...existingPendingPts, ...anchoredSeg]
              : anchoredSeg;
        }
      }

      const keepManualOri = Boolean(
        pending2DTrace &&
          pending2DTrace.tool === activeTool &&
          pending2DTrace.panel === targetPanel &&
          pending2DTrace.editedByCompass
      );
      const nextDipDir =
        keepManualOri && pending2DTrace?.dipDirection !== undefined
          ? pending2DTrace.dipDirection
          : liveDipDirection;
      const nextDipAmt =
        keepManualOri && pending2DTrace?.dipAmount !== undefined
          ? pending2DTrace.dipAmount
          : liveDipAmount;
      const nextStrike =
        keepManualOri && pending2DTrace?.strike !== undefined
          ? pending2DTrace.strike
          : ((nextDipDir - 90 + 360) % 360);

      // If the user closed the Pencil loop (start & end points meet after drawing a loop),
      // immediately convert the closed portion into the chosen element!
      let pendingArcLen = 0;
      for (let i = 1; i < nextPendingPts.length; i++) {
        pendingArcLen += Math.hypot(
          nextPendingPts[i].x - nextPendingPts[i - 1].x,
          nextPendingPts[i].y - nextPendingPts[i - 1].y
        );
      }
      const startEndGap =
        nextPendingPts.length >= 4
          ? Math.hypot(
              nextPendingPts[0].x - nextPendingPts[nextPendingPts.length - 1].x,
              nextPendingPts[0].y - nextPendingPts[nextPendingPts.length - 1].y
            )
          : Infinity;
      if (
        (activeTool === '1_lithology' ||
          activeTool === '2_vein_foliation' ||
          activeTool === '4_dip_surface') &&
        nextPendingPts.length >= 4 &&
        startEndGap < 48 &&
        pendingArcLen >= Math.max(75, startEndGap * 2.3)
      ) {
        const closedPoly =
          startEndGap > 0.5 ? [...nextPendingPts, nextPendingPts[0]] : nextPendingPts;
        commitPending2DTraceToRound({
          tool: activeTool,
          subTool: activeDrawSubTool,
          panel: targetPanel,
          points: closedPoly,
          polygon: closedPoly,
          isClosed: true,
          dipDirection: nextDipDir,
          dipAmount: nextDipAmt,
          strike: nextStrike,
          editedByCompass: keepManualOri,
        } as any);
        setPending2DTrace(null);
        setCurrentPoints([]);
        pointerStartClientRef.current = null;
        return;
      }

      setPending2DTrace({
        tool: activeTool,
        subTool: activeDrawSubTool,
        panel: targetPanel,
        points: nextPendingPts,
        dipDirection: nextDipDir,
        dipAmount: nextDipAmt,
        strike: nextStrike,
        editedByCompass: keepManualOri,
      });
      setCurrentPoints([]);
      pointerStartClientRef.current = null;
      return;
    }

    pushUndoSnapshot();

    // 1. Rock Lithology (Brush & Lithology Eraser — Supports Custom Colour & Alternating Bands!)
    if (activeTool === '1_lithology') {
      const pts = clampAllToOutline(
        currentPoints.length === 1
          ? [currentPoints[0], { x: currentPoints[0].x + 2, y: currentPoints[0].y + 2 }]
          : currentPoints
      );

      if (lithologySubMode === 'erase_area') {
        const eraseStroke: FieldLithologyStroke = {
          id: `lith-erase-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          panel: targetPanel,
          rockType: selectedRockType,
          rockName: 'Lithology Erase',
          mode: 'lithology_erase',
          points: pts,
          brushRadius,
        };
        updateActiveRound((r) => ({
          ...r,
          lithologyStrokes: pruneFullyErasedLithologyStrokes([
            ...r.lithologyStrokes,
            eraseStroke,
          ]),
        }));
        setCurrentPoints([]);
        return;
      }

      const rockInfo = resolveRockDisplayInfo(selectedRockType, store.rememberedRocks);
      const customRockColor = (activeRound.rockCustomColors || {})[selectedRockType];
      const isAltBands = alternatingBandMode && alternatingRockIds.length >= 2;
      const altNames = isAltBands
        ? alternatingRockIds.map(
            (rid) => resolveRockDisplayInfo(rid, store.rememberedRocks).name
          )
        : undefined;
      const currentDensity =
        activeRound.lithologyDensityByRock?.[selectedRockType] ??
        activeRound.lithologyDensityByRock?.[rockInfo.patternId] ??
        activeRound.lithologySymbolDensity ??
        lithologySymbolDensity;
      const currentRockAngle =
        activeRound.lithologyAngleByRock?.[selectedRockType] ??
        activeRound.lithologyAngleByRock?.[rockInfo.patternId] ??
        activeRound.lithologyPatternAngle ??
        lithologyPatternAngle ??
        0;
      const isClosedLoop =
        pts.length >= 3 &&
        Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 48;
      const finalPolygon = isClosedLoop ? [...pts, pts[0]] : undefined;

      const stroke: FieldLithologyStroke = {
        id: `lith-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        rockType: selectedRockType,
        rockName: isAltBands ? altNames!.join(' / ') : rockInfo.name,
        rockCode: rockInfo.code,
        color: customRockColor || rockInfo.color,
        fillColor: customRockColor || rockInfo.fillColor,
        customColor: customRockColor,
        patternId: rockInfo.patternId,
        patternAngleDeg: currentRockAngle,
        mode: 'region_fill',
        points: pts,
        isClosed: isClosedLoop,
        polygon: finalPolygon,
        brushRadius,
        symbolDensity: currentDensity,
        alternatingRockIds: isAltBands ? [...alternatingRockIds] : undefined,
        alternateRockTypes: isAltBands ? [...alternatingRockIds] : undefined,
        alternatingRockNames: altNames,
        alternatingSpacingPx: isAltBands ? alternatingSpacingPx : undefined,
        alternateSpacingPx: isAltBands ? alternatingSpacingPx : undefined,
        alternateAngleDeg: isAltBands ? alternatingAngleDeg : undefined,
      };
      updateActiveRound((r) => ({
        ...r,
        lithologyDensityByRock: {
          ...(r.lithologyDensityByRock || {}),
          [selectedRockType]: currentDensity,
          [rockInfo.patternId]: currentDensity,
        },
        lithologyStrokes: pruneFullyErasedLithologyStrokes([
          ...r.lithologyStrokes,
          stroke,
        ]),
      }));
      setCurrentPoints([]);
      return;
    }

    // 2. Unified Vein & Foliation Band (Brush mode)
    if (activeTool === '2_vein_foliation') {
      const catalogMatch = FIELD_VEIN_AND_FOLIATION_CATALOG.find(
        (v) => v.id === selectedVeinRockId
      );
      const resolvedMeta = resolveRockDisplayInfo(selectedVeinRockId, store.rememberedRocks);
      const veinMeta = catalogMatch || {
        id: selectedVeinRockId,
        name: resolvedMeta.name,
        code: resolvedMeta.code,
        patternId: resolvedMeta.patternId || 'quartz_vein',
      };
      const pts = shapeTracePointsForSubTool(
        currentPoints.length === 1
          ? [currentPoints[0], { x: currentPoints[0].x + 55, y: currentPoints[0].y - 22 }]
          : currentPoints,
        'pencil',
        targetPanel
      );

      const effectiveBandThickness =
        activeDrawSubTool === 'brush'
          ? Math.max(8, brushRadius)
          : activeRound.veinBandThicknessByType?.[veinMeta.id] ??
            activeRound.veinBandThicknessByType?.[veinMeta.patternId] ??
            activeRound.defaultBandThicknessPx ??
            veinBandThicknessPx;
      const effectiveBandDensity =
        activeRound.veinBandDensityByType?.[veinMeta.id] ??
        activeRound.veinBandDensityByType?.[veinMeta.patternId] ??
        activeRound.veinBandSymbolDensity ??
        veinBandSymbolDensity;

      const stroke: FieldLithologyStroke = {
        id: `vein-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        rockType: veinMeta.id,
        rockName: veinMeta.name,
        patternId: veinMeta.patternId,
        mode: 'vein_band',
        points: pts,
        brushRadius: Math.max(1, Math.round(effectiveBandThickness / 2)),
        bandThicknessPx: effectiveBandThickness,
        symbolDensity: effectiveBandDensity,
        foliationDipDirection: liveDipDirection,
        foliationDipAmount: liveDipAmount,
        orientationMeasured: false,
      };
      setSelectedVeinBandId(stroke.id);
      setSelectedTraceId(null);
      setSelectedDipSurfaceId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        veinBandThicknessByType: {
          ...(r.veinBandThicknessByType || {}),
          [veinMeta.id]: effectiveBandThickness,
          [veinMeta.patternId]: effectiveBandThickness,
        },
        veinBandDensityByType: {
          ...(r.veinBandDensityByType || {}),
          [veinMeta.id]: effectiveBandDensity,
          [veinMeta.patternId]: effectiveBandDensity,
        },
        lithologyStrokes: [...r.lithologyStrokes, stroke],
      }));
      setCurrentPoints([]);
      return;
    }

    // 3. Draw Joint Trace (Brush mode)
    if (activeTool === '3_joint_trace') {
      const rawPts =
        currentPoints.length === 1
          ? [
              { x: Math.max(10, currentPoints[0].x - 45), y: Math.max(10, currentPoints[0].y - 25) },
              { x: Math.min(990, currentPoints[0].x + 45), y: Math.min(990, currentPoints[0].y + 25) },
            ]
          : currentPoints;
      const smoothed = shapeTracePointsForSubTool(rawPts, 'pencil', targetPanel);
      const traceLengthM = computeTraceLengthMeters(
        smoothed,
        activeLocation.widthM,
        activeLocation.heightM
      );
      const tele = lastStylusTelemetryRef.current;
      const useStylusTilt = Boolean(applyStylusTiltToDip && tele?.hasHardwareTilt);
      const effectiveDipDir =
        useStylusTilt && tele?.inferredDipDirection !== undefined
          ? tele.inferredDipDirection
          : liveDipDirection;
      const effectiveDipAmt =
        useStylusTilt && tele?.inferredDipAngle !== undefined
          ? tele.inferredDipAngle
          : liveDipAmount;
      const effectiveStrike =
        useStylusTilt && tele?.strikeAzimuth !== undefined
          ? tele.strikeAzimuth
          : ((effectiveDipDir - 90 + 360) % 360);

      if (useStylusTilt) {
        setLiveDipDirection(effectiveDipDir);
        setLiveDipAmount(effectiveDipAmt);
      }

      const newTrace: FieldJointTrace = {
        id: `jtr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: 'J',
        panel: targetPanel,
        points: smoothed,
        dipDirection: effectiveDipDir,
        dipAmount: effectiveDipAmt,
        strike: effectiveStrike,
        crownDipSign: liveCrownSign,
        setId: 'unassigned',
        editedByCompass: useStylusTilt,
        orientationMeasured: useStylusTilt,
        traceLengthM,
        metricPoints: computePhysicalMetricPoints(smoothed, targetPanel, activeLocation, activeRound),
        strokeWidthPx:
          tele?.hasHardwarePressure
            ? tele.strokeWidthPx
            : activeDrawSubTool === 'brush'
            ? Math.max(2, Math.min(16, Number((brushRadius / 4).toFixed(1))))
            : jointPencilSizePx,
      };

      setSelectedTraceId(newTrace.id);
      setSelectedDipSurfaceId(null);
      setSelectedVeinBandId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        jointTraces: [...r.jointTraces, newTrace],
      }));
      if (workflowMode === 'photo_mapping') {
        const existing = activeRound.jointTraces.filter((t) => t.panel === targetPanel);
        for (const ex of existing) {
          if (ex.points.length >= 2 && newTrace.points.length >= 2) {
            const p0 = newTrace.points[0];
            const pEnd = newTrace.points[newTrace.points.length - 1];
            const pMid = newTrace.points[Math.floor(newTrace.points.length / 2)];
            const ex0 = ex.points[0];
            const exEnd = ex.points[ex.points.length - 1];
            const exMid = ex.points[Math.floor(ex.points.length / 2)];
            const d0 = Math.min(Math.hypot(p0.x - ex0.x, p0.y - ex0.y), Math.hypot(p0.x - exEnd.x, p0.y - exEnd.y));
            const dEnd = Math.min(Math.hypot(pEnd.x - ex0.x, pEnd.y - exEnd.y), Math.hypot(pEnd.x - exEnd.x, pEnd.y - exEnd.y));
            const dMid = Math.hypot(pMid.x - exMid.x, pMid.y - exMid.y);
            const avgD = (d0 + dEnd + dMid) / 3;
            if (avgD < 25) {
              setPhotogrammetryDuplicateWarning({ matchId: ex.id, distance: avgD });
              break;
            }
          }
        }
        setPendingPhotogrammetryJoint(newTrace);
      }
      const promptedLinked = triggerPostJointTraceWorkflow(newTrace);
      if (!promptedLinked) {
        const boundaryOpt = resolveCrossPortionBoundaryExtension(smoothed, targetPanel);
        setLastCompletedBoundaryOption(boundaryOpt);
      }
      setCurrentPoints([]);
      return;
    }

    // 4. Dip Plane Surface (Brush mode)
    if (activeTool === '4_dip_surface') {
      const pts = clampAllToOutline(
        currentPoints.length === 1
          ? [currentPoints[0], { x: currentPoints[0].x + 28, y: currentPoints[0].y + 18 }]
          : smoothFieldTracePoints(currentPoints)
      );
      const { outlinePolygon } = buildDipSurfaceOutlineAndCentroid(pts, brushRadius);
      const clampedOutlinePolygon = clampAllToOutline(outlinePolygon);
      const newSurf: FieldDipPlaneSurface = {
        id: `dips-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: 'Dip Surface',
        panel: targetPanel,
        points: pts,
        outlinePolygon: clampedOutlinePolygon,
        brushRadius,
        dipDirection: liveDipDirection,
        dipAmount: liveDipAmount,
        strike: (liveDipDirection - 90 + 360) % 360,
        crownDipSign: liveCrownSign,
        setId: 'unassigned',
        orientationMeasured: false,
      };
      setSelectedDipSurfaceId(newSurf.id);
      setSelectedTraceId(null);
      setSelectedVeinBandId(null);
      setSelectedFeatureId(null);
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: [...r.dipPlaneSurfaces, newSurf],
      }));
      setCurrentPoints([]);
      return;
    }

    // 5. Geological / Structural Features (Brush mode)
    if (activeTool === '5_geo_feature') {
      const meta =
        FIELD_STRUCTURAL_FEATURE_CATALOG.find((f) => f.id === selectedGeoFeatureType) ||
        FIELD_STRUCTURAL_FEATURE_CATALOG[0];
      const pts = shapeTracePointsForSubTool(
        currentPoints.length === 1
          ? [
              { x: Math.max(20, currentPoints[0].x - 60), y: currentPoints[0].y - 24 },
              { x: Math.min(980, currentPoints[0].x + 60), y: Math.min(980, currentPoints[0].y + 24) },
            ]
          : currentPoints,
        'pencil',
        targetPanel
      );
      const isFaultLike =
        selectedGeoFeatureType === 'fault' ||
        selectedGeoFeatureType === 'thrust_fault' ||
        selectedGeoFeatureType === 'shear_zone';
      const isFoldLike = selectedGeoFeatureType === 'fold_axis';
      const feat: FieldStructuralFeature = {
        id: `sfeat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        featureType: selectedGeoFeatureType,
        label: meta.shortCode,
        points: pts,
        dipDirection: liveDipDirection,
        dipAmount: liveDipAmount,
        orientationMeasured: false,
        strokeWidthPx:
          activeDrawSubTool === 'brush'
            ? Math.max(2.5, Math.min(16, Number((brushRadius / 4).toFixed(1))))
            : geoFeaturePencilSizePx,
        symbolSize: geoFeatureSymbolSize,
        symbolDensity: geoFeatureSymbolDensity,
        faultSubType: isFaultLike ? selectedFaultSubType : undefined,
        faultElementRole: isFaultLike ? selectedFaultElementRole : undefined,
        showHwFwBadges: isFaultLike ? showHwFwBadges : undefined,
        foldSubType: isFoldLike ? selectedFoldSubType : undefined,
        foldElementRole: isFoldLike ? selectedFoldElementRole : undefined,
        showFoldLimbCrestBadges: isFoldLike ? showFoldLimbCrestBadges : undefined,
      };
      setSelectedFeatureId(feat.id);
      setSelectedTraceId(null);
      setSelectedDipSurfaceId(null);
      setSelectedVeinBandId(null);
      updateActiveRound((r) => ({
        ...r,
        structuralFeatures: [...(r.structuralFeatures || []), feat],
      }));
      setCurrentPoints([]);
      return;
    }

    // 6. Mark Water (Damp, Wet, Dripping, Flowing, High Pressure with hydrogeological symbols)
    if (activeTool === '6_water_mark') {
      const pts = clampAllToOutline(
        currentPoints.length === 1
          ? [currentPoints[0]]
          : smoothFieldTracePoints(currentPoints)
      );
      const wm: FieldWaterMark = {
        id: `wtr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        panel: targetPanel,
        condition: selectedWaterCondition,
        points: pts,
        brushRadius: Math.max(24, brushRadius),
      };
      updateActiveRound((r) => ({
        ...r,
        waterMarks: [...r.waterMarks, wm],
      }));
      setCurrentPoints([]);
    }
  };

  // Live Compass & Inclinometer reflection onto selected Joint Trace, Vein/Foliation Band, Structural Feature, or Dip Plane Surface
  const handleCompassDipDirectionChange = (newDipDir: number) => {
    const normDir = ((Math.round(newDipDir) % 360) + 360) % 360;
    const syncedSign: '+90' | '-90' = activeTunnelSpatialGeometry
      ? isDipDirectionInwardForPanel(normDir, activePanel, activeTunnelSpatialGeometry) === 'outwards'
        ? '-90'
        : '+90'
      : liveCrownSign;
    setLiveDipDirection(normDir);
    setLiveCrownSign(syncedSign);
    const newStrike = (normDir - 90 + 360) % 360;

    // Immediately sync to active pending trace so confirming commits this exact value
    setPending2DTrace((prev) =>
      prev
        ? {
            ...prev,
            dipDirection: normDir,
            strike: newStrike,
            crownDipSign: syncedSign,
            editedByCompass: true,
          }
        : null
    );

    if (freePlaneDraft.active) {
      if (freePlaneDraft.isLocked) {
        setFreePlaneNotice('Plane orientation is locked — click Locked in the Free Plane dock to unlock.');
        return;
      }
      setFreePlaneNotice(null);
      setFreePlaneDraft((prev) => ({
        ...prev,
        dipDirection: normDir,
        crownDipSign: syncedSign,
      }));
      return;
    }

    if (!activeRound) return;
    if (selectedTraceId) {
      updateActiveRound((r) => ({
        ...r,
        jointTraces: r.jointTraces.map((tr) =>
          tr.id === selectedTraceId
            ? {
                ...tr,
                dipDirection: normDir,
                strike: newStrike,
                crownDipSign: activeTunnelSpatialGeometry
                  ? isDipDirectionInwardForPanel(
                      normDir,
                      tr.panel || activePanel,
                      activeTunnelSpatialGeometry
                    ) === 'outwards'
                    ? '-90'
                    : '+90'
                  : syncedSign,
                editedByCompass: true,
                orientationMeasured: true,
              }
            : tr
        ),
      }));
    } else if (selectedDipSurfaceId) {
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: r.dipPlaneSurfaces.map((ds) =>
          ds.id === selectedDipSurfaceId
            ? {
                ...ds,
                dipDirection: normDir,
                strike: newStrike,
                crownDipSign: activeTunnelSpatialGeometry
                  ? isDipDirectionInwardForPanel(
                      normDir,
                      ds.panel || activePanel,
                      activeTunnelSpatialGeometry
                    ) === 'outwards'
                    ? '-90'
                    : '+90'
                  : syncedSign,
                orientationMeasured: true,
              }
            : ds
        ),
      }));
    } else if (selectedVeinBandId) {
      updateActiveRound((r) => ({
        ...r,
        lithologyStrokes: r.lithologyStrokes.map((st) =>
          st.id === selectedVeinBandId
            ? { ...st, foliationDipDirection: normDir, orientationMeasured: true }
            : st
        ),
      }));
    } else if (selectedFeatureId) {
      updateActiveRound((r) => ({
        ...r,
        structuralFeatures: (r.structuralFeatures || []).map((ft) =>
          ft.id === selectedFeatureId
            ? { ...ft, dipDirection: normDir, orientationMeasured: true }
            : ft
        ),
      }));
    }
  };

  const handleCompassDipAmountChange = (newDipAmt: number) => {
    const clampedDip = Math.max(0, Math.min(90, Math.round(newDipAmt)));
    setLiveDipAmount(clampedDip);

    // Immediately sync to active pending trace without modifying Dip Direction
    setPending2DTrace((prev) =>
      prev
        ? {
            ...prev,
            dipAmount: clampedDip,
            editedByCompass: true,
          }
        : null
    );

    if (freePlaneDraft.active) {
      if (freePlaneDraft.isLocked) {
        setFreePlaneNotice('Plane orientation is locked — click Locked in the Free Plane dock to unlock.');
        return;
      }
      setFreePlaneNotice(null);
      setFreePlaneDraft((prev) => ({
        ...prev,
        dipAmount: clampedDip,
      }));
      return;
    }

    if (!activeRound) return;
    if (selectedTraceId) {
      updateActiveRound((r) => ({
        ...r,
        jointTraces: r.jointTraces.map((tr) =>
          tr.id === selectedTraceId
            ? { ...tr, dipAmount: clampedDip, editedByCompass: true, orientationMeasured: true }
            : tr
        ),
      }));
    } else if (selectedDipSurfaceId) {
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: r.dipPlaneSurfaces.map((ds) =>
          ds.id === selectedDipSurfaceId
            ? { ...ds, dipAmount: clampedDip, orientationMeasured: true }
            : ds
        ),
      }));
    } else if (selectedVeinBandId) {
      updateActiveRound((r) => ({
        ...r,
        lithologyStrokes: r.lithologyStrokes.map((st) =>
          st.id === selectedVeinBandId
            ? { ...st, foliationDipAmount: clampedDip, orientationMeasured: true }
            : st
        ),
      }));
    } else if (selectedFeatureId) {
      updateActiveRound((r) => ({
        ...r,
        structuralFeatures: (r.structuralFeatures || []).map((ft) =>
          ft.id === selectedFeatureId
            ? { ...ft, dipAmount: clampedDip, orientationMeasured: true }
            : ft
        ),
      }));
    }
  };

  const handleCrownSignChange = (sign: '+90' | '-90') => {
    const targetSense = sign === '-90' ? 'outwards' : 'inwards';
    const currentSense = activeTunnelSpatialGeometry
      ? isDipDirectionInwardForPanel(liveDipDirection, activePanel, activeTunnelSpatialGeometry)
      : liveCrownSign === '-90'
      ? 'outwards'
      : 'inwards';
    const flippedLiveDir =
      targetSense !== currentSense ? (liveDipDirection + 180) % 360 : liveDipDirection;
    setLiveCrownSign(sign);
    setLiveDipDirection(flippedLiveDir);
    setPending2DTrace((prev) =>
      prev
        ? {
            ...prev,
            dipDirection: flippedLiveDir,
            strike: (flippedLiveDir - 90 + 360) % 360,
            crownDipSign: sign,
          }
        : null
    );
    if (freePlaneDraft.active) {
      if (freePlaneDraft.isLocked) {
        setFreePlaneNotice('Plane orientation is locked — click Locked in the Free Plane dock to unlock.');
        return;
      }
      setFreePlaneNotice(null);
      setFreePlaneDraft((prev) => ({
        ...prev,
        dipDirection: flippedLiveDir,
        crownDipSign: sign,
      }));
      return;
    }
    if (!activeRound) return;
    if (selectedDipSurfaceId) {
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: r.dipPlaneSurfaces.map((ds) => {
          if (ds.id !== selectedDipSurfaceId) return ds;
          const dsSense = activeTunnelSpatialGeometry
            ? isDipDirectionInwardForPanel(
                ds.dipDirection,
                ds.panel || activePanel,
                activeTunnelSpatialGeometry
              )
            : (ds.crownDipSign ?? '+90') === '-90'
            ? 'outwards'
            : 'inwards';
          const nextDipDir =
            targetSense !== dsSense ? (ds.dipDirection + 180) % 360 : ds.dipDirection;
          setLiveDipDirection(nextDipDir);
          return {
            ...ds,
            crownDipSign: sign,
            dipDirection: nextDipDir,
            strike: (nextDipDir - 90 + 360) % 360,
            orientationMeasured: true,
          };
        }),
      }));
      return;
    }
    if (!selectedTraceId) return;
    updateActiveRound((r) => ({
      ...r,
      jointTraces: r.jointTraces.map((tr) => {
        if (tr.id !== selectedTraceId) return tr;
        const trSense = activeTunnelSpatialGeometry
          ? isDipDirectionInwardForPanel(
              tr.dipDirection,
              tr.panel || activePanel,
              activeTunnelSpatialGeometry
            )
          : (tr.crownDipSign ?? '+90') === '-90'
          ? 'outwards'
          : 'inwards';
        const nextDipDir =
          targetSense !== trSense ? (tr.dipDirection + 180) % 360 : tr.dipDirection;
        setLiveDipDirection(nextDipDir);
        return {
          ...tr,
          crownDipSign: sign,
          dipDirection: nextDipDir,
          strike: (nextDipDir - 90 + 360) % 360,
          orientationMeasured: true,
        };
      }),
    }));
  };

  const handleSplitLiveOrientationChange = (
    dir: number,
    amt: number,
    sign: '+90' | '-90'
  ) => {
    const syncedSign: '+90' | '-90' = activeTunnelSpatialGeometry
      ? isDipDirectionInwardForPanel(dir, activePanel, activeTunnelSpatialGeometry) === 'outwards'
        ? '-90'
        : '+90'
      : sign;
    setLiveDipDirection(dir);
    setLiveDipAmount(amt);
    setLiveCrownSign(syncedSign);
    const nextStrike = (dir - 90 + 360) % 360;
    setPending2DTrace((prev) =>
      prev
        ? {
            ...prev,
            dipDirection: dir,
            dipAmount: amt,
            strike: nextStrike,
            crownDipSign: syncedSign,
            editedByCompass: true,
          }
        : null
    );
    if (freePlaneDraft.active) {
      if (freePlaneDraft.isLocked) {
        setFreePlaneNotice('Plane orientation is locked — click Locked in the Free Plane dock to unlock.');
        return;
      }
      setFreePlaneNotice(null);
      setFreePlaneDraft((prev) => ({
        ...prev,
        dipDirection: dir,
        dipAmount: amt,
        crownDipSign: syncedSign,
      }));
      return;
    }
    if (!activeRound) return;
    if (inspectTargetType === 'dip_surface' || (!selectedTraceId && selectedDipSurfaceId)) {
      const targetDipId = selectedDipSurfaceId || inspectedDipSurfaceId;
      if (!targetDipId) return;
      updateActiveRound((r) => ({
        ...r,
        dipPlaneSurfaces: r.dipPlaneSurfaces.map((ds) =>
          ds.id === targetDipId
            ? {
                ...ds,
                dipDirection: dir,
                dipAmount: amt,
                strike: nextStrike,
                crownDipSign: activeTunnelSpatialGeometry
                  ? isDipDirectionInwardForPanel(
                      dir,
                      ds.panel || activePanel,
                      activeTunnelSpatialGeometry
                    ) === 'outwards'
                    ? '-90'
                    : '+90'
                  : syncedSign,
                orientationMeasured: true,
              }
            : ds
        ),
      }));
    } else {
      const targetTraceId = selectedTraceId || inspectedJointId;
      if (!targetTraceId) return;
      updateActiveRound((r) => ({
        ...r,
        jointTraces: r.jointTraces.map((tr) =>
          tr.id === targetTraceId
            ? {
                ...tr,
                dipDirection: dir,
                dipAmount: amt,
                strike: nextStrike,
                crownDipSign: activeTunnelSpatialGeometry
                  ? isDipDirectionInwardForPanel(
                      dir,
                      tr.panel || activePanel,
                      activeTunnelSpatialGeometry
                    ) === 'outwards'
                    ? '-90'
                    : '+90'
                  : syncedSign,
                editedByCompass: true,
                orientationMeasured: true,
              }
            : tr
        ),
      }));
    }
  };

  const handleReflectProjectedCuts = (payload: NatmReflectProjectedCutsPayload) => {
    if (!activeRound || !activeTunnelSpatialGeometry || !activeLocation) return;
    pushUndoSnapshot();
    const existingLabel =
      payload.sourceType === 'joint'
        ? activeRound.jointTraces.find((t) => t.id === payload.sourceId)?.label
        : activeRound.dipPlaneSurfaces.find((d) => d.id === payload.sourceId)?.label;

    const rawProjected = buildCanonicalProjectedCutTracesForRound({
      sourceId: payload.sourceId,
      sourceType: payload.sourceType,
      sourcePanel: payload.sourcePanel,
      setId: payload.setId,
      label: existingLabel,
      dipDirection: payload.dipDirection,
      dipAmount: payload.dipAmount,
      strike: payload.strike,
      crownDipSign: payload.crownDipSign,
      plane: payload.plane,
      anchorPoint: payload.anchorPoint,
      traceLengthM: payload.traceLengthM,
      planeDisplayMode: payload.planeDisplayMode,
      enabledCutPanels: payload.enabledCutPanels,
      geom: activeTunnelSpatialGeometry,
    });

    const enrichedProjected: FieldJointTrace[] = rawProjected.map((cut) => ({
      ...cut,
      metricPoints: computePhysicalMetricPoints(
        cut.points,
        cut.panel,
        activeLocation,
        activeRound
      ),
    }));

    updateActiveRound((r) => ({
      ...r,
      show3DPlanePreview: true,
      jointTraces: [
        ...r.jointTraces
          .filter((t) => !(t.isProjectedCut && t.projectedFromId === payload.sourceId))
          .map((t) =>
            payload.sourceType === 'joint' && t.id === payload.sourceId
              ? {
                  ...t,
                  dipDirection: payload.dipDirection,
                  dipAmount: payload.dipAmount,
                  strike: payload.strike,
                  crownDipSign: payload.crownDipSign,
                  setId: payload.setId,
                  enabledCutPanels: payload.enabledCutPanels,
                  orientationMeasured: true,
                  editedByCompass: true,
                }
              : t
          ),
        ...enrichedProjected,
      ],
      dipPlaneSurfaces:
        payload.sourceType === 'dip_surface'
          ? r.dipPlaneSurfaces.map((d) =>
              d.id === payload.sourceId
                ? {
                    ...d,
                    dipDirection: payload.dipDirection,
                    dipAmount: payload.dipAmount,
                    strike: payload.strike,
                    crownDipSign: payload.crownDipSign,
                    setId: payload.setId,
                    enabledCutPanels: payload.enabledCutPanels,
                    orientationMeasured: true,
                  }
                : d
            )
          : r.dipPlaneSurfaces,
    }));

    setLiveDipDirection(payload.dipDirection);
    setLiveDipAmount(payload.dipAmount);
    setLiveCrownSign(payload.crownDipSign);
    const activePortions = Object.entries(payload.enabledCutPanels)
      .filter(([, isOn]) => isOn)
      .map(([pId]) =>
        pId === 'left_wall'
          ? domainPanelMap.leftWall.shortLabel
          : pId === 'right_wall'
          ? domainPanelMap.rightWall.shortLabel
          : pId === 'crown'
          ? domainPanelMap.crown.shortLabel
          : pId === 'shaft_sn'
          ? domainPanelMap.shaftSn?.shortLabel || 'WN'
          : domainPanelMap.face.shortLabel
      );
    setStatusMessage(
      `OK: Projected ${enrichedProjected.length} cut trace(s) onto Tracer Canvas (${
        activePortions.length > 0 ? activePortions.join(', ') : 'none selected'
      }).`
    );
  };

  useEffect(() => {
    if (freePlaneDraft.active && (activeTool !== '3_joint_trace' || stage !== 'field_canvas')) {
      setFreePlaneDraft((prev) => ({ ...prev, active: false, isLocked: false }));
      setFreePlaneNotice(null);
    }
  }, [freePlaneDraft.active, activeTool, stage]);

  useEffect(() => {
    setFreePlaneDraft((prev) => (prev.active ? { ...prev, active: false, isLocked: false } : prev));
    setFreePlaneNotice(null);
  }, [activeRound?.id, activeLocation?.id]);

  const handleOpenFreePlane = useCallback(() => {
    if (!activeTunnelSpatialGeometry) return;
    const isShaft = Boolean(activeTunnelSpatialGeometry.isVerticalShaft);
    const w = activeTunnelSpatialGeometry.widthM || 8.5;
    const h = activeTunnelSpatialGeometry.heightM || 7.5;
    const pullL = activeTunnelSpatialGeometry.pullLengthM || 3.0;
    const defaultDipDir = Math.round(((activeRound?.tunnelDriveDirection ?? 0) + 125) % 360);
    const enabledCutPanels: Partial<Record<FieldPanelId, boolean>> = isShaft
      ? { face: true, left_wall: true, crown: true, right_wall: true, shaft_sn: true }
      : {
          face: true,
          left_wall: activeTunnelSpatialGeometry.hasLeftWall !== false,
          crown: activeTunnelSpatialGeometry.hasCrown !== false,
          right_wall: activeTunnelSpatialGeometry.hasRightWall !== false,
        };
    const initialSign: '+90' | '-90' =
      isDipDirectionInwardForPanel(defaultDipDir, 'face', activeTunnelSpatialGeometry) === 'outwards'
        ? '-90'
        : '+90';
    const initialDraft: FreePlaneDraftState = {
      active: true,
      anchorMetric: isShaft
        ? {
            x: Number((w * 0.5).toFixed(2)),
            y: Number((w * 0.5).toFixed(2)),
            z: Number((pullL * 0.5).toFixed(2)),
          }
        : {
            x: Number((pullL * 0.65).toFixed(2)),
            y: Number((w * 0.5).toFixed(2)),
            z: Number((h * 0.5).toFixed(2)),
          },
      dipDirection: defaultDipDir,
      dipAmount: 60,
      crownDipSign: initialSign,
      setId: 'J1',
      isLocked: false,
      planeDisplayMode: 'CLIPPED',
      enabledCutPanels,
    };

    setActiveTool('3_joint_trace');
    setStage('field_canvas');
    setIs3DMappingMode(false);
    setSelectedTraceId(null);
    setSelectedDipSurfaceId(null);
    setSelectedVeinBandId(null);
    setSelectedFeatureId(null);
    setPending2DTrace(null);
    setCurrentPoints([]);
    setIsDrawing(false);
    setFreePlaneDraft(initialDraft);
    setFreePlaneNotice(null);
    setLiveDipDirection(initialDraft.dipDirection);
    setLiveDipAmount(initialDraft.dipAmount);
    setLiveCrownSign(initialDraft.crownDipSign);
    setStatusMessage(
      'Free Plane active: drag in 3D or adjust X/Y/Z & Dip, click Lock Plane, pick cut portions, then click OK.'
    );
  }, [activeTunnelSpatialGeometry, activeRound?.tunnelDriveDirection]);

  const handleCancelFreePlane = useCallback(() => {
    setFreePlaneDraft((prev) => ({ ...prev, active: false, isLocked: false }));
    setFreePlaneNotice(null);
    setStatusMessage('Free Plane cancelled.');
  }, []);

  const handleToggleFreePlane = useCallback(() => {
    if (freePlaneDraft.active) {
      handleCancelFreePlane();
    } else {
      handleOpenFreePlane();
    }
  }, [freePlaneDraft.active, handleCancelFreePlane, handleOpenFreePlane]);

  const handleUpdateFreePlane = useCallback((patch: Partial<FreePlaneDraftState>) => {
    setFreePlaneNotice(null);
    setFreePlaneDraft((prev) => {
      const next: FreePlaneDraftState = {
        ...prev,
        ...patch,
        anchorMetric: patch.anchorMetric ? { ...patch.anchorMetric } : prev.anchorMetric,
        enabledCutPanels: patch.enabledCutPanels
          ? { ...patch.enabledCutPanels }
          : prev.enabledCutPanels,
      };
      if (patch.dipDirection !== undefined) {
        setLiveDipDirection(patch.dipDirection);
      }
      if (patch.dipAmount !== undefined) {
        setLiveDipAmount(patch.dipAmount);
      }
      if (patch.crownDipSign !== undefined) {
        setLiveCrownSign(patch.crownDipSign);
      }
      return next;
    });
  }, []);

  const freePlanePreviewCuts = useMemo<FieldJointTrace[]>(() => {
    if (!freePlaneDraft.active || !activeTunnelSpatialGeometry) return [];
    const plane = constructJointPlane(
      freePlaneDraft.dipDirection,
      freePlaneDraft.dipAmount,
      freePlaneDraft.anchorMetric,
      activeTunnelSpatialGeometry.driveAzimuthDeg ?? 0,
      Boolean(activeTunnelSpatialGeometry.isVerticalShaft)
    );
    const strike = (freePlaneDraft.dipDirection - 90 + 360) % 360;
    return buildCanonicalProjectedCutTracesForRound({
      sourceId: 'FREE-PLANE-PREVIEW',
      sourceType: 'dip_surface',
      sourcePanel: activePanel,
      setId: freePlaneDraft.setId,
      label: freePlaneDraft.setId !== 'unassigned' ? `${freePlaneDraft.setId}·FP` : 'FP',
      dipDirection: freePlaneDraft.dipDirection,
      dipAmount: freePlaneDraft.dipAmount,
      strike,
      crownDipSign: freePlaneDraft.crownDipSign,
      plane,
      anchorPoint: freePlaneDraft.anchorMetric,
      traceLengthM: Math.max(activeTunnelSpatialGeometry.widthM, activeTunnelSpatialGeometry.heightM),
      planeDisplayMode: freePlaneDraft.planeDisplayMode,
      enabledCutPanels: freePlaneDraft.enabledCutPanels,
      geom: activeTunnelSpatialGeometry,
    });
  }, [freePlaneDraft, activeTunnelSpatialGeometry, activePanel]);

  const handleCommitFreePlaneToCanvas = useCallback(() => {
    if (!activeRound || !activeLocation || !activeTunnelSpatialGeometry || !freePlaneDraft.active) {
      return;
    }
    if (freePlanePreviewCuts.length === 0) {
      setFreePlaneNotice(
        'Plane does not cut any enabled portion — unlock & move X/Y/Z or Dip, or enable a cut portion.'
      );
      return;
    }
    pushUndoSnapshot();
    const primaryId = `JT-${Date.now().toString(36).toUpperCase()}-FP`;
    const faceCutIdx = freePlanePreviewCuts.findIndex((c) => c.panel === 'face');
    const activePanelCutIdx = freePlanePreviewCuts.findIndex((c) => c.panel === activePanel);
    const primaryIdx =
      faceCutIdx >= 0 ? faceCutIdx : activePanelCutIdx >= 0 ? activePanelCutIdx : 0;
    const primaryLabel = freePlaneDraft.setId !== 'unassigned' ? freePlaneDraft.setId : 'J';

    const committedTraces: FieldJointTrace[] = freePlanePreviewCuts.map((cut, idx) => {
      const isPrimary = idx === primaryIdx;
      const metricPoints = computePhysicalMetricPoints(
        cut.points,
        cut.panel,
        activeLocation,
        activeRound
      );
      if (isPrimary) {
        return {
          ...cut,
          id: primaryId,
          label: primaryLabel,
          setId: freePlaneDraft.setId,
          isProjectedCut: false,
          projectedFromId: undefined,
          projectedSourceType: undefined,
          projectedPlaneMode: undefined,
          enabledCutPanels: { ...freePlaneDraft.enabledCutPanels },
          metricPoints,
          orientationMeasured: true,
          editedByCompass: true,
        };
      }
      return {
        ...cut,
        id: `${primaryId}-cut-${idx}-${cut.panel}`,
        label: freePlaneDraft.setId !== 'unassigned' ? `${freePlaneDraft.setId}·P` : 'PROJ',
        setId: freePlaneDraft.setId,
        isProjectedCut: true,
        projectedFromId: primaryId,
        projectedSourceType: 'joint',
        projectedPlaneMode: freePlaneDraft.planeDisplayMode,
        metricPoints,
        orientationMeasured: true,
        editedByCompass: true,
      };
    });

    const primaryCutPanel = committedTraces[primaryIdx]?.panel || activePanel;

    updateActiveRound((r) => ({
      ...r,
      show3DPlanePreview: true,
      jointTraces: [...r.jointTraces, ...committedTraces],
    }));

    setFreePlaneDraft((prev) => ({ ...prev, active: false, isLocked: false }));
    setFreePlaneNotice(null);
    setActivePanel(primaryCutPanel);
    setSelectedTraceId(primaryId);
    setSelectedDipSurfaceId(null);
    setInspectedJointId(primaryId);
    setInspectTargetType('joint');
    setLiveDipDirection(freePlaneDraft.dipDirection);
    setLiveDipAmount(freePlaneDraft.dipAmount);
    setLiveCrownSign(freePlaneDraft.crownDipSign);
    setStatusMessage(
      `Committed ${committedTraces.length} Free Plane joint trace(s) onto Face Mapping canvas.`
    );
  }, [
    activeRound,
    activeLocation,
    activeTunnelSpatialGeometry,
    freePlaneDraft,
    freePlanePreviewCuts,
    activePanel,
    pushUndoSnapshot,
    updateActiveRound,
  ]);

  // Filtered rock suggestions based on search query & tunnel location
  const filteredRockSuggestions = useMemo(() => {
    const q = rockSearchQuery.trim().toLowerCase();
    const locName = (activeLocation?.name || '').toLowerCase();
    const list = FIELD_EXTENDED_ROCK_SUGGESTIONS.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.locationHint && r.locationHint.toLowerCase().includes(q))
      );
    });
    // Prioritize rocks matching location hint if any
    return list.sort((a, b) => {
      const aMatch = a.locationHint && locName.includes(a.locationHint.toLowerCase()) ? -1 : 0;
      const bMatch = b.locationHint && locName.includes(b.locationHint.toLowerCase()) ? -1 : 0;
      return aMatch - bMatch;
    });
  }, [rockSearchQuery, activeLocation]);

  // Select or create a remembered custom rock from the search box
  const handleChooseOrRememberRock = (
    rockName: string,
    code?: string,
    patternId = 'granite',
    category = 'Custom / Remembered'
  ) => {
    const updatedStore = addAndRememberCustomRock(
      store,
      activeLocation?.id || null,
      rockName,
      code,
      patternId,
      category,
      activeLocation?.name
    );
    setStore(updatedStore);
    const idSlug = rockName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    setSelectedRockType(idSlug);
    setShowOtherRockSearch(false);
    setRockSearchQuery('');
  };

  // Filtered Vein & Foliation suggestions for Tool 2 "Other / Search Band"
  const filteredVeinSuggestions = useMemo(() => {
    const q = veinSearchQuery.trim().toLowerCase();
    if (!q) return FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS;
    return FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );
  }, [veinSearchQuery]);

  // Select or create a remembered custom Vein / Foliation Band from Tool 2 search box
  const handleChooseOrRememberVeinBand = (
    bandName: string,
    code?: string,
    patternId?: string,
    category = 'Vein / Foliation Band'
  ) => {
    const lower = bandName.toLowerCase();
    const resolvedPattern =
      patternId ||
      (lower.includes('foliation') ||
      lower.includes('cleavage') ||
      lower.includes('schist') ||
      lower.includes('s1') ||
      lower.includes('s2') ||
      lower.includes('s3')
        ? 'band_foliation_s1'
        : lower.includes('shear') ||
          lower.includes('gouge') ||
          lower.includes('mylonite') ||
          lower.includes('breccia') ||
          lower.includes('fault')
        ? 'shear_zone'
        : lower.includes('shale') ||
          lower.includes('clay') ||
          lower.includes('seam') ||
          lower.includes('coal') ||
          lower.includes('graphite')
        ? 'shale_vein'
        : lower.includes('pegmatite') || lower.includes('aplite') || lower.includes('tourmaline')
        ? 'band_pegmatite'
        : lower.includes('dyke') || lower.includes('dolerite') || lower.includes('mafic')
        ? 'band_mafic_dyke'
        : lower.includes('bed') || lower.includes('chert') || lower.includes('s0')
        ? 'band_bedding_s0'
        : 'quartz_vein');

    const updatedStore = addAndRememberCustomRock(
      store,
      activeLocation?.id || null,
      bandName,
      code,
      resolvedPattern,
      `Vein/Band • ${category}`,
      activeLocation?.name
    );
    setStore(updatedStore);
    const existingExt = FIELD_EXTENDED_VEIN_FOLIATION_SUGGESTIONS.find(
      (v) => v.name.toLowerCase() === bandName.trim().toLowerCase()
    );
    const idSlug = existingExt
      ? existingExt.id
      : bandName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_');
    setSelectedVeinRockId(idSlug);
    setShowOtherVeinSearch(false);
    setVeinSearchQuery('');
  };

  // Current panel items for Stage 4 Canvas
  const panelPhoto = useMemo(
    () =>
      activeRound?.collectedPhotos
        .slice()
        .reverse()
        .find((p) => p.panel === activePanel) || null,
    [activeRound?.collectedPhotos, activePanel]
  );

  const panelLithStrokes = useMemo(
    () => (activeRound?.lithologyStrokes || []).filter((s) => s.panel === activePanel),
    [activeRound?.lithologyStrokes, activePanel]
  );

  const panelTraces = useMemo(
    () => (activeRound?.jointTraces || []).filter((t) => t.panel === activePanel),
    [activeRound?.jointTraces, activePanel]
  );

  const panelTraceLabelMap = useMemo(
    () => computeTraceInlineLabelPlacements(panelTraces),
    [panelTraces]
  );

  const panelDipSurfaces = useMemo(
    () => (activeRound?.dipPlaneSurfaces || []).filter((d) => d.panel === activePanel),
    [activeRound?.dipPlaneSurfaces, activePanel]
  );

  const panelStructuralFeatures = useMemo(
    () => (activeRound?.structuralFeatures || []).filter((f) => f.panel === activePanel),
    [activeRound?.structuralFeatures, activePanel]
  );

  const panelWaterMarks = useMemo(
    () => (activeRound?.waterMarks || []).filter((w) => w.panel === activePanel),
    [activeRound?.waterMarks, activePanel]
  );

  // Exact proportional canvas geometry for the active panel (Face, Crown, Left Wall, Right Wall)
  const activePanelGeom = useMemo(() => {
    if (!activeLocation || !activeRound) {
      return {
        boxX: 90,
        boxY: 105,
        boxW: 790,
        boxH: 720,
        panelWidthM: 8.5,
        panelHeightM: 7.5,
        tunnelW: 8.5,
        tunnelH: 7.5,
        splHeightM: 4.0,
        crownRiseM: 3.5,
        splRatio: 4.0 / 7.5,
        pullM: 3.0,
        crownLengthM: 11.8,
        pxPerMeter: 92,
      };
    }
    return computePanelCanvasGeometry(activePanel, activeLocation, activeRound);
  }, [activePanel, activeLocation, activeRound]);

  // Remembered rocks combining location remembered rocks + store remembered rocks
  const rememberedRocksList: FieldRememberedRockItem[] = useMemo(() => {
    const map = new Map<string, FieldRememberedRockItem>();
    for (const r of store.rememberedRocks || []) map.set(r.id, r);
    for (const r of activeLocation?.rememberedRockTypes || []) map.set(r.id, r);
    return Array.from(map.values());
  }, [store.rememberedRocks, activeLocation?.rememberedRockTypes]);

  // Create new project handler
  const handleCreateProject = () => {
    if (!newProjName.trim()) return;
    const projId = `fproj-${Date.now()}`;
    const locId = `floc-${Date.now() + 1}`;
    const defaultLoc: FieldTunnelLocationItem = {
      id: locId,
      name: isVerticalShaftMode ? 'Vertical Shaft - Sinking Stage 1' : 'Main Drive - Face 1',
      shape: isVerticalShaftMode ? 'circular' : 'd_shaped',
      widthM: isVerticalShaftMode ? 8.0 : 8.5,
      heightM: isVerticalShaftMode ? 8.0 : 7.5,
      wallHeightM: 4.0,
      crownRadiusM: isVerticalShaftMode ? 4.0 : 4.25,
      defaultDriveAzimuth: 45,
      shaftInclinationDeg: isVerticalShaftMode ? 90 : undefined,
      undergroundSubMode: undergroundSubMode,
      defaultExcavationMode: 'Drill & Blast (Full Face)',
      defaultExcavationApproach: isVerticalShaftMode ? 'Full Face' : 'Heading & Bench',
      rememberedRockTypes: [],
    };
    const newProj: FieldProjectItem = {
      id: projId,
      projectName: newProjName.trim(),
      clientName: newProjClient.trim() || 'Client',
      contractorName: newProjContractor.trim() || 'Contractor',
      consultantName: newProjConsultant.trim() || 'Consultant',
      createdAt: new Date().toISOString(),
      locations: [defaultLoc],
      customWordTemplate: null,
      undergroundSubMode: undergroundSubMode,
    };
    const newRound = createDefaultExcavationRound(projId, defaultLoc, '100.0', 3.0);
    setStore((prev) => ({
      ...prev,
      projects: [...prev.projects, newProj],
      rounds: [newRound, ...prev.rounds],
      activeProjectId: projId,
      activeLocationId: locId,
      activeRoundId: newRound.id,
    }));
    setNewProjName('');
    setShowNewProjectForm(false);
    setSetupWindowStep('location');
  };

  // Create new tunnel location handler with strict validation & focus guards
  const handleCreateLocation = () => {
    if (!activeProject) {
      setSetupWizardToast('Please select or create a Project first.');
      return;
    }
    setLocValidationAttempted(true);
    const trimmedName = newLocName.trim();
    if (!trimmedName) {
      setSetupWizardToast('Location / Sector Name is required. Please enter a name.');
      newLocNameInputRef.current?.focus();
      return;
    }

    if (mappingDomain === 'TUNNEL') {
      const resolvedShape: FieldTunnelShapeType | '' = isVerticalShaftMode
        ? 'circular'
        : newLocShape;
      if (!resolvedShape) {
        setSetupWizardToast('Please select a Tunnel Shape from the dropdown (No Selection currently).');
        newLocShapeSelectRef.current?.focus();
        return;
      }
      const w = parseFloat(newLocWidth);
      if (isNaN(w) || w <= 0) {
        setSetupWizardToast(
          isVerticalShaftMode
            ? 'Shaft Width / Diameter is required (must be > 0 m).'
            : 'Tunnel Width / Span is required (must be > 0 m).'
        );
        newLocWidthInputRef.current?.focus();
        return;
      }
      const h = isVerticalShaftMode ? w : parseFloat(newLocHeight);
      if (isNaN(h) || h <= 0) {
        setSetupWizardToast('Tunnel Height is required (must be > 0 m).');
        newLocHeightInputRef.current?.focus();
        return;
      }
      if (isVerticalShaftMode) {
        const azCheck = parseFloat(newLocAzimuth);
        if (newLocAzimuth.trim() === '' || isNaN(azCheck)) {
          setSetupWizardToast('Shaft Reference Azimuth (°) is required.');
          return;
        }
        const inclCheck = parseFloat(newLocInclination);
        if (newLocInclination.trim() === '' || isNaN(inclCheck)) {
          setSetupWizardToast('Shaft Inclination (°) is required.');
          return;
        }
      }

      const wallH = isVerticalShaftMode
        ? Number((w * 0.5).toFixed(2))
        : parseFloat(newLocWallHeight) || Number((h * 0.55).toFixed(2));
      const crownR = isVerticalShaftMode
        ? Number((w * 0.5).toFixed(2))
        : parseFloat(newLocCrownRadius) || Number((w * 0.5).toFixed(2));
      const az = parseFloat(newLocAzimuth) || 0;
      const incl = parseFloat(newLocInclination) || 90;

      const locId = `floc-${Date.now()}`;
      const evalNewCustom = newLocCustomGeometry?.customProfile
        ? evaluateCustomProfileGeometry(newLocCustomGeometry.customProfile)
        : null;
      const loc: FieldTunnelLocationItem = {
        id: locId,
        name: trimmedName,
        shape: resolvedShape as FieldTunnelShapeType,
        widthM: w,
        heightM: h,
        wallHeightM: wallH,
        crownRadiusM: crownR,
        crownLengthM: evalNewCustom
          ? Number(evalNewCustom.crownArcLength.toFixed(2))
          : newLocCustomGeometry?.crownArcLength,
        leftWallLengthM: evalNewCustom
          ? Number(evalNewCustom.leftWallArcLength.toFixed(2))
          : newLocCustomGeometry?.leftWallHeight,
        rightWallLengthM: evalNewCustom
          ? Number(evalNewCustom.rightWallArcLength.toFixed(2))
          : newLocCustomGeometry?.rightWallHeight,
        defaultDriveAzimuth: az,
        shaftInclinationDeg: isVerticalShaftMode ? incl : undefined,
        undergroundSubMode: undergroundSubMode,
        defaultExcavationMode: newLocExcavationMode.trim() || 'Drill & Blast (Full Face)',
        defaultExcavationApproach: isVerticalShaftMode
          ? newLocExcavationApproach === 'Half Face'
            ? 'Half Face'
            : 'Full Face'
          : newLocExcavationApproach.trim() || 'Full Face',
        customCrossSectionPoints: newLocCustomPoints,
        customGeometry: newLocCustomGeometry,
        rememberedRockTypes: [],
      };
      const newRound = createDefaultExcavationRound(activeProject.id, loc, '', 3.0);
      setStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === activeProject.id ? { ...p, locations: [...p.locations, loc] } : p
        ),
        rounds: [newRound, ...prev.rounds],
        activeLocationId: locId,
        activeRoundId: newRound.id,
      }));
      setNewLocName('');
      setNewLocShape(isVerticalShaftMode ? 'circular' : '');
      setNewLocWidth('');
      setNewLocHeight('');
      setNewLocWallHeight('');
      setNewLocCrownRadius('');
      setNewLocAzimuth('');
      setNewLocInclination('90');
      setNewLocCustomPoints(undefined);
      setNewLocCustomGeometry(undefined);
      setLocValidationAttempted(false);
      setSetupWizardToast(null);
      setShowNewLocationForm(false);
      setSetupWindowStep('face');
    } else {
      const w = parseFloat(newLocWidth);
      if (isNaN(w) || w <= 0) {
        setSetupWizardToast('Width / Exposure Span is required (must be > 0 m).');
        newLocWidthInputRef.current?.focus();
        return;
      }
      const h = parseFloat(newLocHeight);
      if (isNaN(h) || h <= 0) {
        setSetupWizardToast('Height / Depth is required (must be > 0 m).');
        newLocHeightInputRef.current?.focus();
        return;
      }
      const az = Number.isFinite(parseFloat(newLocAzimuth)) ? parseFloat(newLocAzimuth) : 0;
      const locId = `floc-${Date.now()}`;
      const loc: FieldTunnelLocationItem = {
        id: locId,
        name: trimmedName,
        shape: 'rectangular',
        widthM: w,
        heightM: h,
        wallHeightM: h,
        crownRadiusM: 0,
        defaultDriveAzimuth: az,
        defaultExcavationMode: newLocExcavationMode.trim() || 'Mechanical Cut',
        defaultExcavationApproach: newLocExcavationApproach.trim() || 'Full Face',
        rememberedRockTypes: [],
      };
      const nextSurf: SurfaceGeometryParameters = {
        ...surfaceParams,
        faceDipDirectionDeg: az,
        ...(mappingDomain === 'TRENCH'
          ? { trenchWidthMeters: w, trenchDepthMeters: h }
          : mappingDomain === 'ROCK_SURFACE'
          ? { rockExposureWidthMeters: w, rockExposureHeightMeters: h, exposureLengthMeters: w }
          : mappingDomain === 'SLOPE'
          ? { exposureLengthMeters: w, slopeHeightMeters: h }
          : { exposureLengthMeters: w, benchHeightMeters: h }),
      };
      setSurfaceParams(nextSurf);
      saveSurfaceGeometryParameters(nextSurf);
      const defaultSpanM = mappingDomain === 'TRENCH' ? (Number(surfaceParams.exposureLengthMeters) || 10.0) : w;
      const newRound = createDefaultExcavationRound(activeProject.id, loc, '0.0', defaultSpanM);
      setStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === activeProject.id ? { ...p, locations: [...p.locations, loc] } : p
        ),
        rounds: [newRound, ...prev.rounds],
        activeLocationId: locId,
        activeRoundId: newRound.id,
      }));
      setNewLocName('');
      setNewLocWidth('');
      setNewLocHeight('');
      setNewLocAzimuth('');
      setLocValidationAttempted(false);
      setSetupWizardToast(null);
      setShowNewLocationForm(false);
      setSetupWindowStep('face');
    }
  };

  // Edit Project Handlers
  const handleStartEditProject = (proj: FieldProjectItem) => {
    requestEditConfirmation('project', formatDomainProjName(proj.projectName), () => {
      setEditingProjectId(proj.id);
      setEditProjName(proj.projectName);
      setEditProjClient(proj.clientName);
      setEditProjContractor(proj.contractorName);
      setEditProjConsultant(proj.consultantName);
      setEditProjChainageInterval(proj.chainageGroupIntervalM || 25);
    });
  };

  const handleSaveEditProject = (projId: string) => {
    if (!editProjName.trim()) return;
    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projId) return p;
        return {
          ...p,
          projectName: editProjName.trim(),
          clientName: editProjClient.trim() || 'Client',
          contractorName: editProjContractor.trim() || 'Contractor',
          consultantName: editProjConsultant.trim() || 'Consultant',
          chainageGroupIntervalM: editProjChainageInterval,
        };
      }),
    }));
    setEditingProjectId(null);
  };

  const handleCancelEditProject = () => {
    setEditingProjectId(null);
  };

  // Edit Location Handlers
  const handleStartEditLocation = (loc: FieldTunnelLocationItem) => {
    requestEditConfirmation('location', formatDomainLocName(loc.name), () => {
      setEditingLocationId(loc.id);
      setEditLocName(loc.name);
      setEditLocShape(isVerticalShaftMode ? 'circular' : loc.shape || 'd_shaped');
      setEditLocWidth(loc.widthM || 8.5);
      setEditLocHeight(isVerticalShaftMode ? loc.widthM || 8.5 : loc.heightM || 7.5);
      setEditLocWallHeight(loc.wallHeightM || Number(((loc.heightM || 7.5) * 0.55).toFixed(2)));
      setEditLocCrownRadius(loc.crownRadiusM || Number(((loc.widthM || 8.5) * 0.5).toFixed(2)));
      setEditLocAzimuth(loc.defaultDriveAzimuth || 45);
      setEditLocInclination(loc.shaftInclinationDeg ?? 90);
      setEditLocExcavationMode(loc.defaultExcavationMode || 'Drill & Blast (Full Face)');
      setEditLocExcavationApproach(
        isVerticalShaftMode
          ? loc.defaultExcavationApproach === 'Half Face'
            ? 'Half Face'
            : 'Full Face'
          : loc.defaultExcavationApproach || 'Full Face'
      );
    });
  };

  const handleSaveEditLocation = (locId: string) => {
    if (!activeProject || !editLocName.trim()) return;
    const w = Number(editLocWidth) || 8.5;
    const h = isVerticalShaftMode ? w : Number(editLocHeight) || 7.5;
    const wallH = isVerticalShaftMode
      ? Number((w * 0.5).toFixed(2))
      : Number(editLocWallHeight) || Number((h * 0.55).toFixed(2));
    const crownR = isVerticalShaftMode
      ? Number((w * 0.5).toFixed(2))
      : Number(editLocCrownRadius) || Number((w * 0.5).toFixed(2));
    const az = Number.isFinite(Number(editLocAzimuth)) ? Number(editLocAzimuth) : 0;
    const incl = Number(editLocInclination) || 90;

    if (mappingDomain !== 'TUNNEL') {
      const nextSurf: SurfaceGeometryParameters = {
        ...surfaceParams,
        faceDipDirectionDeg: az,
        ...(mappingDomain === 'TRENCH'
          ? { trenchWidthMeters: w, trenchDepthMeters: h }
          : mappingDomain === 'ROCK_SURFACE'
          ? { rockExposureWidthMeters: w, rockExposureHeightMeters: h, exposureLengthMeters: w }
          : mappingDomain === 'SLOPE'
          ? { exposureLengthMeters: w, slopeHeightMeters: h }
          : { exposureLengthMeters: w, benchHeightMeters: h }),
      };
      setSurfaceParams(nextSurf);
      saveSurfaceGeometryParameters(nextSurf);
    }

    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== activeProject.id) return p;
        return {
          ...p,
          locations: p.locations.map((l) => {
            if (l.id !== locId) return l;
            return {
              ...l,
              name: editLocName.trim(),
              shape: isVerticalShaftMode ? 'circular' : mappingDomain !== 'TUNNEL' ? 'rectangular' : editLocShape,
              widthM: w,
              heightM: h,
              wallHeightM: mappingDomain !== 'TUNNEL' ? h : wallH,
              crownRadiusM: crownR,
              defaultDriveAzimuth: az,
              shaftInclinationDeg: isVerticalShaftMode ? incl : l.shaftInclinationDeg,
              undergroundSubMode: undergroundSubMode,
              defaultExcavationMode: editLocExcavationMode.trim() || l.defaultExcavationMode,
              defaultExcavationApproach: isVerticalShaftMode
                ? editLocExcavationApproach === 'Half Face'
                  ? 'Half Face'
                  : 'Full Face'
                : editLocExcavationApproach.trim() || l.defaultExcavationApproach,
            };
          }),
        };
      }),
    }));
    setEditingLocationId(null);
  };

  const handleCancelEditLocation = () => {
    setEditingLocationId(null);
  };

  // Open New Face / Station dialog to ask Details + Field vs Photogrammetry Method
  const handleStartNewRoundForLocation = (loc: FieldTunnelLocationItem) => {
    if (!activeProject) return;
    setStore((prev) => ({
      ...prev,
      activeLocationId: loc.id,
    }));
    const existingLocRounds = store.rounds.filter(
      (r) => r.projectId === activeProject.id && r.locationId === loc.id
    );
    const prevChainageTo = existingLocRounds[0]?.chainageTo || '0.0';
    setNewFaceChainageFrom(mappingDomain !== 'TUNNEL' ? prevChainageTo : '');
    setNewFacePullLength(
      mappingDomain !== 'TUNNEL'
        ? String(
            mappingDomain === 'TRENCH'
              ? Number(surfaceParams.exposureLengthMeters) || 10
              : loc.widthM || Number(surfaceParams.exposureLengthMeters) || 15
          )
        : ''
    );
    setNewFaceGeologist('');
    setNewFaceExcavationMode(
      mappingDomain !== 'TUNNEL'
        ? surfaceParams.excavationMethod ||
          getDomainExcavationMethodOptions(mappingDomain)[0]?.value ||
          'Mechanical Excavation'
        : loc.defaultExcavationMode || 'Drill & Blast (Full Face)'
    );
    setNewFaceMethod(workflowMode);
    setFaceValidationAttempted(false);
    setSetupWizardToast(null);
    setSetupWindowStep('face');
    setShowNewFaceModal(true);
  };

  const handleConfirmCreateNewFace = () => {
    if (!activeProject || !activeLocation) return;
    setFaceValidationAttempted(true);
    if (!newFaceChainageFrom.trim()) {
      setSetupWizardToast('Chainage / Station is required before creating a Face.');
      newFaceChainageInputRef.current?.focus();
      return;
    }
    const pull = parseFloat(String(newFacePullLength));
    if (isNaN(pull) || pull <= 0) {
      setSetupWizardToast('Pull / Advance Length is required (must be > 0 m).');
      newFacePullInputRef.current?.focus();
      return;
    }

    if (mappingDomain !== 'TUNNEL') {
      const nextSurf: SurfaceGeometryParameters = {
        ...surfaceParams,
        exposureLengthMeters: pull,
        ...(mappingDomain === 'ROCK_SURFACE' ? { rockExposureWidthMeters: pull } : {}),
      };
      setSurfaceParams(nextSurf);
      saveSurfaceGeometryParameters(nextSurf);
    }

    setFaceValidationAttempted(false);
    setSetupWizardToast(null);
    const baseRound = createDefaultExcavationRound(
      activeProject.id,
      activeLocation,
      newFaceChainageFrom.trim(),
      pull
    );
    const newRound: FieldExcavationRound = {
      ...baseRound,
      geologistName: newFaceGeologist.trim() || 'Site Engineering Geologist',
      modeOfExcavation: newFaceExcavationMode.trim() || baseRound.modeOfExcavation,
      mappingMethod: newFaceMethod,
      completionStatus: 'in_progress',
      reviewStatus: 'none',
    };
    setWorkflowMode(newFaceMethod);
    setStore((prev) => ({
      ...prev,
      rounds: [newRound, ...prev.rounds],
      activeLocationId: activeLocation.id,
      activeRoundId: newRound.id,
    }));
    setShowNewFaceModal(false);
    setStage('excavation_round');
  };

  // Update a Discontinuity Set record in Stage 6
  const handleUpdateDiscontinuitySet = (
    setId: FieldJointSetId,
    patch: Partial<FieldDiscontinuitySetRecord>
  ) => {
    updateActiveRound((r) => ({
      ...r,
      discontinuitySets: {
        ...r.discontinuitySets,
        [setId]: {
          ...r.discontinuitySets[setId],
          ...patch,
        },
      },
    }));
  };

  // Helper to update Chainage From or Pull and automatically recalculate Chainage To
  const handleUpdateChainageAndPull = (newChainageFrom: string, newPullM: number) => {
    const raw = (newChainageFrom || '').trim();
    const stationMatch = raw.match(/([+-]?\d+)\s*\+\s*(\d+(?:\.\d+)?)/);
    let parsedFrom = 0;
    if (stationMatch) {
      const km = parseFloat(stationMatch[1]);
      const m = parseFloat(stationMatch[2]);
      if (Number.isFinite(km) && Number.isFinite(m)) {
        parsedFrom = km * 1000 + m;
      }
    } else {
      const numMatch = raw.match(/[+-]?\d+(?:\.\d+)?/);
      if (numMatch) {
        parsedFrom = parseFloat(numMatch[0]) || 0;
      }
    }
    const pull = Math.max(0.1, Number(newPullM) || 0);
    const computedTo = (parsedFrom + pull).toFixed(1);
    updateActiveRound((r) => ({
      ...r,
      chainageFrom: newChainageFrom,
      pullLengthMeters: pull,
      chainageTo: computedTo,
    }));
  };

  const isReportStage =
    stage === 'word_template_export' ||
    stage === 'photo_2d_report' ||
    stage === 'advance_analysis' ||
    stage === 'geology_3d_report';

  const surfaceSmrAnalysis = useMemo(() => {
    if (mappingDomain !== 'SLOPE' && mappingDomain !== 'BENCH') return null;
    const rawDiscontinuitySets = activeRound?.discontinuitySets
      ? Array.isArray(activeRound.discontinuitySets)
        ? activeRound.discontinuitySets
        : Object.values(activeRound.discontinuitySets)
      : [];
    const sets = rawDiscontinuitySets
      .filter((ds) => ds && ds.enabled !== false)
      .map((ds) => ({
        id: ds.setId || 'J1',
        meanDip: Number(ds.dipAmount) || 55,
        meanDipDirection: Number(ds.dipDirection) || 120,
      }));
    const fallbackSets =
      sets.length > 0
        ? sets
        : [
            {
              id: 'J1',
              meanDip: 58,
              meanDipDirection: surfaceParams.faceDipDirectionDeg,
            },
            {
              id: 'J2',
              meanDip: 66,
              meanDipDirection: (surfaceParams.faceDipDirectionDeg + 75) % 360,
            },
          ];
    const rmrVal = Number(activeRound?.rmrTotal) || 64;
    return evaluateSurfaceStabilityAndRomanaSmr(surfaceParams, rmrVal, fallbackSets);
  }, [mappingDomain, activeRound?.discontinuitySets, activeRound?.rmrTotal, surfaceParams]);

  useEffect(() => {
    if (mappingDomain !== 'TUNNEL') {
      saveSurfaceMappingResumeState({
        subType: mappingDomain as SurfaceMappingSubType,
        workflowMode: 'FIELD',
        stageOrScreen: stage,
        projectName: activeProject?.projectName || 'Surface Project',
        locationName: activeLocation?.name || surfaceParams.benchNumberLabel,
        stationLabel: activeRound
          ? `ST ${activeRound.chainageFrom}m–${activeRound.chainageTo}m`
          : surfaceParams.benchNumberLabel,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [
    mappingDomain,
    stage,
    activeProject?.projectName,
    activeLocation?.name,
    activeRound,
    surfaceParams.benchNumberLabel,
  ]);

  const handleApplySurfaceDimensionsToLocation = () => {
    if (!activeProject || !activeLocation) return;
    const nextW =
      mappingDomain === 'TRENCH'
        ? Math.max(0.8, Number(surfaceParams.trenchWidthMeters) || 2.0)
        : mappingDomain === 'ROCK_SURFACE'
        ? Math.max(1.5, Number(surfaceParams.rockExposureWidthMeters) || 12.0)
        : Math.max(2.0, Number(surfaceParams.exposureLengthMeters) || 15.0);
    const nextH =
      mappingDomain === 'TRENCH'
        ? Math.max(0.8, Number(surfaceParams.trenchDepthMeters) || 2.5)
        : mappingDomain === 'SLOPE'
        ? Math.max(2.0, Number(surfaceParams.slopeHeightMeters) || 18.0)
        : mappingDomain === 'ROCK_SURFACE'
        ? Math.max(1.5, Number(surfaceParams.rockExposureHeightMeters) || 8.0)
        : Math.max(1.5, Number(surfaceParams.benchHeightMeters) || 10.0);

    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              locations: p.locations.map((l) =>
                l.id === activeLocation.id
                  ? {
                      ...l,
                      shape: 'rectangular',
                      widthM: nextW,
                      heightM: nextH,
                      wallHeightM: nextH,
                    }
                  : l
              ),
            }
          : p
      ),
    }));
  };

  return (
    <div
      className={`relative h-dvh w-full max-w-full min-h-0 overflow-hidden flex flex-col select-none ${
        isReportStage ? 'bg-white text-slate-900' : 'bg-transparent text-slate-100'
      }`}
    >
      {/* Subtle Background ESWA Official Logo Watermark & Geological Orange Map (No Logo Watermark on Canvas Areas or Reports) */}
      <EswaAppBackgroundWatermark
        visible={!isReportStage}
        showLogoWatermark={
          !isReportStage &&
          stage !== 'field_canvas' &&
          stage !== 'joint_grouping' &&
          stage !== 'photo_fit' &&
          stage !== 'digital_twin_3d' &&
          stage !== 'fem_dem_analysis'
        }
      />

      {/* ==================== TOP HORIZONTAL FIELD BAR ==================== */}
      {!(isMobileFullScreenCanvas && (stage === 'field_canvas' || stage === 'joint_grouping')) && (
      <header
        data-window="field-top-header"
        className="relative z-20 eswa-landscape-compact-header min-h-9 sm:min-h-10 h-10 sm:h-11 px-1.5 sm:px-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 overflow-hidden safe-area-inset-box"
      >
        <div className="flex items-center gap-1.5 shrink-0" style={{ minWidth: 'max-content' }}>
          <EswaTunnelLogo size="xs" variant="emblem" />
          <button
            type="button"
            onClick={() => {
              if (pending2DTrace) {
                commitPending2DTraceToRound(pending2DTrace);
              }
              if (stage === 'project_setup') {
                if (setupWindowStep === 'face') {
                  setSetupWindowStep('location');
                  return;
                }
                if (setupWindowStep === 'location') {
                  setSetupWindowStep('project');
                  return;
                }
                if (setupWindowStep === 'project' && mappingDomain !== 'TUNNEL') {
                  setSetupWindowStep('surface_type');
                  return;
                }
              }
              const prevStage = stageHistoryRef.current.pop();
              if (prevStage && prevStage !== stage) {
                isPoppingStageRef.current = true;
                setHasStageHistory(stageHistoryRef.current.length > 0);
                try {
                  sessionStorage.setItem(
                    stageHistoryStorageKey,
                    JSON.stringify(stageHistoryRef.current)
                  );
                } catch {
                  // Ignore
                }
                setStage(prevStage);
                return;
              }
              if (onBackToWelcome) {
                onBackToWelcome();
              } else if (onExitToWelcome) {
                onExitToWelcome();
              }
            }}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] flex items-center gap-1 border border-slate-700 cursor-pointer shrink-0 whitespace-nowrap"
            title="Return to previous stage or window"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>
              {hasStageHistory ? 'Back' : 'Menu'}
            </span>
          </button>



          {currentIndustryMode === 'MINING' && (
            <button
              type="button"
              onClick={() => setIsMiningInspectorOpen(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/50 hover:bg-amber-500/30 transition-all cursor-pointer shadow-sm shrink-0"
              title="Open Mining Stope, Veins & Mathews Stability Inspector"
            >
              <Pickaxe className="w-3 h-3 text-amber-400" />
              <span>Stope &amp; Veins</span>
            </button>
          )}

          {currentIndustryMode === 'TBM' && (
            <button
              type="button"
              onClick={() => setIsTbmInspectorOpen(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 hover:bg-cyan-500/30 transition-all cursor-pointer shadow-sm shrink-0"
              title="Open TBM Shield & Ring Inspector"
            >
              <CircleDot className="w-3 h-3 text-cyan-400" />
              <span>TBM Shield</span>
            </button>
          )}
        </div>

        {/* Horizontal Field & Photo Mapping Workflow Navigation */}
        <div
          ref={stageNavBarRef}
          data-window="field-stage-navigation-bar"
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar mouse-scrollable touch-pan-x whitespace-nowrap select-none px-1"
          style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {(() => {
            const isSurface = mappingDomain !== 'TUNNEL';
            const isSlopeOrBench = mappingDomain === 'SLOPE' || mappingDomain === 'BENCH';

            const rawStages: [FieldWorkflowStage, string][] = [];
            let stepNum = 1;

            rawStages.push(['project_setup', `${stepNum++}. Project & Data`]);
            rawStages.push([
              'excavation_round',
              mappingDomain === 'TUNNEL'
                ? `${stepNum++}. Round & Pull`
                : `${stepNum++}. ${domainPanelMap.domainTitle.replace(' Mapping', '')} Station`,
            ]);

            if (workflowMode === 'photo_mapping') {
              rawStages.push(['camera_prompt', `${stepNum++}. Upload Photos`]);
              rawStages.push(['photo_fit', `${stepNum++}. Photo Fit`]);
            }

            rawStages.push([
              'field_canvas',
              mappingDomain === 'TUNNEL'
                ? `${stepNum++}. Face Canvas`
                : `${stepNum++}. ${domainPanelMap.face.shortLabel}`,
            ]);

            rawStages.push([
              'joint_grouping',
              mappingDomain === 'TRENCH'
                ? `${stepNum++}. Unrolled 3-Panel Log`
                : `${stepNum++}. Group Joints`,
            ]);

            // Strip Log: Restored for underground face mapping (TUNNEL)
            if (!isSurface) {
              rawStages.push([
                'strip_align',
                `${stepNum++}. Strip Log`,
              ]);
            }

            rawStages.push([
              'discontinuity_sets',
              `${stepNum++}. Discontinuity Sets`,
            ]);

            // RMR & SMR: Simple RMR & SMR for surface mapping
            rawStages.push([
              'q_rmr_gsi',
              mappingDomain === 'TUNNEL'
                ? `${stepNum++}. Q / RMR / GSI`
                : `${stepNum++}. Simple RMR & SMR${activeRound?.surfaceSkipRockClassification ? ' (Skipped)' : ''}`,
            ]);

            // Surface Stabilization: only for Slope & Bench (or Tunnel support system)
            if (isSlopeOrBench) {
              rawStages.push([
                'support_system',
                `${stepNum++}. Surface Stabilization${activeRound?.surfaceSkipStabilization ? ' (Skipped)' : ''}`,
              ]);
            } else if (!isSurface) {
              rawStages.push([
                'support_system',
                `${stepNum++}. Support System`,
              ]);
            }

            // Survey & Overbreak: Restored for underground face mapping (TUNNEL)
            if (!isSurface) {
              rawStages.push([
                'survey_overbreak',
                `${stepNum++}. Survey & Overbreak`,
              ]);
            }

            rawStages.push([
              'word_template_export',
              `${stepNum++}. Clean Report`,
            ]);

            rawStages.push([
              'photo_2d_report',
              `${stepNum++}. 2D Photo Report`,
            ]);

            // FEM & DEM Analysis: strictly for underground tunnel face mapping (TUNNEL) before Advance Analysis
            if (!isSurface) {
              rawStages.push([
                'fem_dem_analysis',
                `${stepNum++}. FEM & DEM Analysis`,
              ]);
            }

            // Advance Analysis: strictly for underground tunnel face mapping (TUNNEL)
            if (!isSurface) {
              rawStages.push([
                'advance_analysis',
                `${stepNum++}. Advance Analysis`,
              ]);
            }

            return rawStages;
          })().map(([stKey, label]) => {
            const isAdv = stKey === 'advance_analysis';
            const isFemDem = stKey === 'fem_dem_analysis';
            const isActive = stage === stKey;
            return (
              <button
                key={stKey}
                data-stage-key={stKey}
                onClick={() => {
                  if (stKey === 'project_setup' && stage !== 'project_setup') {
                    requestEditConfirmation(
                      'project_setup_stage',
                      `${activeProject ? formatDomainProjName(activeProject.projectName) : 'Project'} • ${
                        activeLocation ? formatDomainLocName(activeLocation.name) : 'Location'
                      }`,
                      () => {
                        if (pending2DTrace) {
                          commitPending2DTraceToRound(pending2DTrace);
                        }
                        setStage('project_setup');
                      }
                    );
                    return;
                  }
                  if (stKey === 'excavation_round' && stage !== 'excavation_round') {
                    requestEditConfirmation(
                      'face',
                      activeRound
                        ? `${mappingDomain === 'TUNNEL' ? 'CH' : 'ST'} ${activeRound.chainageFrom}m → ${activeRound.chainageTo}m`
                        : 'Active Face Round',
                      () => {
                        if (pending2DTrace) {
                          commitPending2DTraceToRound(pending2DTrace);
                        }
                        setStage('excavation_round');
                      }
                    );
                    return;
                  }
                  if (pending2DTrace) {
                    commitPending2DTraceToRound(pending2DTrace);
                  }
                  setStage(stKey);
                }}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  isActive
                    ? isAdv
                      ? 'bg-amber-500 text-slate-950 font-black shadow-[0_2px_12px_rgba(245,158,11,0.55)] ring-2 ring-amber-300'
                      : isFemDem
                      ? 'bg-cyan-500 text-slate-950 font-black shadow-[0_2px_12px_rgba(6,182,212,0.55)] ring-2 ring-cyan-300'
                      : 'bg-orange-500 text-white shadow-[0_2px_10px_rgba(234,88,12,0.38)]'
                    : isAdv
                    ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40 hover:bg-amber-900/80 hover:text-amber-200'
                    : isFemDem
                    ? 'bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-900/80 hover:text-cyan-200'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
                title={
                  isAdv
                    ? 'Advance Geological Analysis: Wedge FoS, 4-Surface Apparent Dip, Face Look-Ahead & Inflow'
                    : isFemDem
                    ? 'FEM & DEM Numerical Analysis: Continuum Plasticity & Distinct Element Joint Discontinuities'
                    : label
                }
              >
                {isAdv && <Zap className="w-3.5 h-3.5 fill-current" />}
                {isFemDem && <Layers className="w-3.5 h-3.5" />}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1 text-[10.5px] text-emerald-500 font-semibold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Saved</span>
          </div>
        </div>
      </header>
      )}

      <div
        key={stage}
        className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden eswa-stage-transition"
      >

      {/* ==================== STAGE 1: SEQUENTIAL PROJECT -> LOCATION -> FACE / STATION WINDOWS ==================== */}
      {stage === 'project_setup' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2 p-2 sm:p-2.5 overflow-y-auto md:overflow-hidden touch-pan-y">
          {/* Sequential Window Stepper Bar */}
          <div className="bg-slate-900/95 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {mappingDomain !== 'TUNNEL' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSetupWindowStep('surface_type')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                      setupWindowStep === 'surface_type'
                        ? 'bg-orange-500 text-slate-950 shadow'
                        : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                    }`}
                  >
                    <span>0. Surface Type: {mappingDomain.replace('_', ' ')}</span>
                  </button>
                  <span className="text-slate-600 text-xs font-black">→</span>
                </>
              )}
              <button
                type="button"
                onClick={() => setSetupWindowStep('project')}
                className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  setupWindowStep === 'project'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>
                  1. Project ({activeProject ? formatDomainProjName(activeProject.projectName) : 'Select'})
                </span>
              </button>
              <span className="text-slate-600 text-xs font-black">→</span>
              <button
                type="button"
                onClick={() => {
                  if (!activeProject) {
                    setSetupWizardToast('Please select or create a Project first before proceeding to Location.');
                    return;
                  }
                  setSetupWizardToast(null);
                  setSetupWindowStep('location');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  setupWindowStep === 'location'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  2. Location ({activeLocation ? formatDomainLocName(activeLocation.name) : 'Select'})
                </span>
              </button>
              <span className="text-slate-600 text-xs font-black">→</span>
              <button
                type="button"
                onClick={() => {
                  if (!activeLocation) {
                    setSetupWizardToast('Please select or create a Location first before proceeding to Face Details.');
                    return;
                  }
                  setSetupWizardToast(null);
                  setSetupWindowStep('face');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  setupWindowStep === 'face'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>3. Face Details</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {mappingDomain === 'TUNNEL' && (
                <div className="flex items-center bg-slate-950 border border-slate-700 rounded-lg p-0.5 mr-1">
                  <button
                    type="button"
                    onClick={() => handleSelectUndergroundSubMode('tunnel')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                      undergroundSubMode === 'tunnel'
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Tunnel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectUndergroundSubMode('vertical_shaft')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                      undergroundSubMode === 'vertical_shaft'
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Vertical Shaft
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  setSetupLayoutMode((m) => (m === 'wizard' ? 'columns' : 'wizard'))
                }
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-300 cursor-pointer"
                title="Switch between Step-by-Step Window view and 3-Column Overview"
              >
                {setupLayoutMode === 'wizard' ? 'Show All 3 Columns' : 'Step-by-Step Windows'}
              </button>
            </div>
          </div>

          {/* STEP 0 (SURFACE MAPPING ONLY): FIRST ASK BENCH, TRENCH, ROCK SURFACE, OR SLOPE */}
          {mappingDomain !== 'TUNNEL' &&
            setupLayoutMode === 'wizard' &&
            setupWindowStep === 'surface_type' && (
              <div className="flex-1 min-h-0 bg-slate-900/95 border border-amber-500/40 rounded-2xl p-4 sm:p-6 flex flex-col justify-center overflow-y-auto">
                <div className="max-w-3xl mx-auto w-full space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        {
                          id: 'BENCH' as MappingDomainType,
                          title: '1. Bench Mapping',
                          badge: 'Bench Face & Berm',
                        },
                        {
                          id: 'TRENCH' as MappingDomainType,
                          title: '2. Trench Mapping',
                          badge: '3-Panel Trench',
                        },
                        {
                          id: 'ROCK_SURFACE' as MappingDomainType,
                          title: '3. Surface / Outcrop Mapping',
                          badge: 'Rock Surface',
                        },
                        {
                          id: 'SLOPE' as MappingDomainType,
                          title: '4. Slope Mapping',
                          badge: 'Cut / Natural Slope',
                        },
                      ]
                    ).map((item) => {
                      const active = mappingDomain === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            handleSelectMappingDomain(item.id);
                            setSetupWindowStep('project');
                          }}
                          className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 shadow-lg'
                              : 'bg-slate-950/80 border-slate-800 hover:border-amber-500/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-white">{item.title}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                              {item.badge}
                            </span>
                          </div>
                          <div className="text-[11px] font-black text-amber-400 flex items-center justify-end gap-1 pt-1">
                            <span>Select &amp; Continue to Project Window →</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

          {!(
            mappingDomain !== 'TUNNEL' &&
            setupLayoutMode === 'wizard' &&
            setupWindowStep === 'surface_type'
          ) && (
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-2 sm:gap-2.5 overflow-y-auto md:overflow-hidden touch-pan-y">
          {/* Col 1-4: Window 1 - Projects List */}
          <div
            className={`${
              setupLayoutMode === 'wizard'
                ? setupWindowStep === 'project'
                  ? 'md:col-span-12 max-w-4xl mx-auto w-full'
                  : 'hidden'
                : 'md:col-span-4'
            } min-h-[220px] md:min-h-0 h-full bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col overflow-hidden`}
          >
            <div className="flex flex-wrap items-center justify-between mb-2 gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <FolderPlus className="w-4 h-4" />
                  1. Select Existing Project or Create New
                </h2>
                {mappingDomain === 'TUNNEL' && (
                  <div className="inline-flex items-center bg-slate-950 border border-slate-700 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => handleSelectUndergroundSubMode('tunnel')}
                      className={`px-2 py-0.5 rounded text-[10px] font-black transition-all cursor-pointer ${
                        undergroundSubMode === 'tunnel'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Tunnel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectUndergroundSubMode('vertical_shaft')}
                      className={`px-2 py-0.5 rounded text-[10px] font-black transition-all cursor-pointer ${
                        undergroundSubMode === 'vertical_shaft'
                          ? 'bg-cyan-400 text-slate-950 shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Vertical Shaft
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const seeded =
                      mappingDomain === 'TUNNEL'
                        ? undergroundSubMode === 'vertical_shaft'
                          ? seedHimalayanShaftFieldSample(true)
                          : seedHimalayanTunnelFieldSample(true)
                        : seedHimalayanSurfaceFieldSample(mappingDomain, true);
                    setStore(seeded);
                    latestStoreRef.current = seeded;
                    setSetupWizardToast(
                      mappingDomain === 'TUNNEL'
                        ? undergroundSubMode === 'vertical_shaft'
                          ? 'Loaded 64 m Himalayan Surge Shaft sample (20 lifts, all geology zones).'
                          : 'Loaded 105 m Himalayan HRT Tunnel sample (28 pulls, 5 rock zones + full Q/RMR/I-System/GSI).'
                        : `Loaded ${mappingDomain} Himalayan multi-station sample (60–75 m exposure).`
                    );
                  }}
                  className="px-2 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/40 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  title="Load multi-geology Himalayan sample dataset (50m–105m)"
                >
                  <Sparkles className="w-3 h-3" />
                  Load Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showProjectSettingsBox) {
                      setShowProjectSettingsBox(false);
                    } else {
                      requestEditConfirmation(
                        'project',
                        activeProject
                          ? formatDomainProjName(activeProject.projectName)
                          : 'Active Project',
                        () => setShowProjectSettingsBox(true)
                      );
                    }
                  }}
                  className={`px-2 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 border cursor-pointer ${
                    showProjectSettingsBox
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-cyan-500/40'
                  }`}
                  title="Project Settings & Chainage Data Grouping"
                >
                  <Sliders className="w-3 h-3" />
                  Project Settings
                </button>
                <button
                  onClick={() => setShowNewProjectForm(!showNewProjectForm)}
                  className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              </div>
            </div>

            {showProjectSettingsBox && activeProject && (
              <div className="bg-slate-950 border border-cyan-500/50 rounded-xl p-2.5 mb-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-cyan-300">
                    Project Settings &amp; Data Grouping ({activeProject.projectName})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowProjectSettingsBox(false)}
                    className="text-slate-400 hover:text-white text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[9.5px] text-slate-400">Project Name</label>
                    <input
                      type="text"
                      value={activeProject.projectName}
                      onChange={(e) =>
                        updateActiveProject((p) => ({ ...p, projectName: e.target.value }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] text-slate-400">Client Name</label>
                    <input
                      type="text"
                      value={activeProject.clientName}
                      onChange={(e) =>
                        updateActiveProject((p) => ({ ...p, clientName: e.target.value }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] text-slate-400">Contractor</label>
                    <input
                      type="text"
                      value={activeProject.contractorName}
                      onChange={(e) =>
                        updateActiveProject((p) => ({ ...p, contractorName: e.target.value }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] text-slate-400">Consultant</label>
                    <input
                      type="text"
                      value={activeProject.consultantName}
                      onChange={(e) =>
                        updateActiveProject((p) => ({ ...p, consultantName: e.target.value }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="pt-1.5 border-t border-slate-800">
                  <label className="block text-[10px] font-bold text-amber-300 mb-1">
                    Universal Report Header Logos (Click to Upload, Crop &amp; Fit to Box)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-white rounded border border-slate-700 p-1">
                      <ReportHeaderLogoBox
                        side="left"
                        logoDataUrl={activeProject.leftLogoDataUrl}
                        rawLogoDataUrl={activeProject.leftLogoRawDataUrl}
                        cropConfig={activeProject.leftLogoCropConfig}
                        fallbackTitle={activeProject.clientName || 'LEFT LOGO (CLIENT)'}
                        onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                          updateActiveProject((p) => ({
                            ...p,
                            leftLogoDataUrl: croppedUrl,
                            leftLogoRawDataUrl: rawUrl,
                            leftLogoCropConfig: cfg,
                          }))
                        }
                        onClearLogo={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            leftLogoDataUrl: '',
                            leftLogoRawDataUrl: '',
                          }))
                        }
                      />
                    </div>
                    <div className="bg-white rounded border border-slate-700 p-1">
                      <ReportHeaderLogoBox
                        side="right"
                        logoDataUrl={activeProject.rightLogoDataUrl}
                        rawLogoDataUrl={activeProject.rightLogoRawDataUrl}
                        cropConfig={activeProject.rightLogoCropConfig}
                        fallbackTitle={activeProject.contractorName || 'RIGHT LOGO (CONTRACTOR)'}
                        onUpdateLogo={(croppedUrl, rawUrl, cfg) =>
                          updateActiveProject((p) => ({
                            ...p,
                            rightLogoDataUrl: croppedUrl,
                            rightLogoRawDataUrl: rawUrl,
                            rightLogoCropConfig: cfg,
                          }))
                        }
                        onClearLogo={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            rightLogoDataUrl: '',
                            rightLogoRawDataUrl: '',
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-slate-800">
                  <label className="block text-[10px] font-bold text-cyan-300 mb-1">
                    {mappingDomain === 'TUNNEL'
                      ? 'Face Data Chainage Grouping Range (From → To)'
                      : `${domainPanelMap.domainTitle} Station Grouping Range (From → To)`}
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {[10, 20, 25, 50, 100].map((span) => (
                      <button
                        key={span}
                        type="button"
                        onClick={() => {
                          setChainageGroupIntervalM(span);
                          setSelectedChainageBucket('ALL');
                        }}
                        className={`py-1 rounded text-[10px] font-black border cursor-pointer ${
                          chainageGroupIntervalM === span
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                        }`}
                      >
                        {span}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {showNewProjectForm && (
              <div className="bg-slate-950 border border-amber-500/40 rounded-lg p-2.5 mb-2 space-y-2">
                <input
                  type="text"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder={
                    mappingDomain === 'TUNNEL'
                      ? 'Project Name (e.g. Himalayan HEP Lot-2)'
                      : `Project Name (e.g. ${domainPanelMap.domainTitle} Lot-1)`
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={newProjClient}
                    onChange={(e) => setNewProjClient(e.target.value)}
                    placeholder="Client"
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newProjContractor}
                    onChange={(e) => setNewProjContractor(e.target.value)}
                    placeholder="Contractor"
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newProjConsultant}
                    onChange={(e) => setNewProjConsultant(e.target.value)}
                    placeholder="Consultant"
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <button
                  onClick={handleCreateProject}
                  className="w-full py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  Save Project
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {store.projects.map((proj) => {
                const isSelected = activeProject?.id === proj.id;
                const isEditing = editingProjectId === proj.id;

                if (isEditing) {
                  return (
                    <div
                      key={proj.id}
                      className="p-3 rounded-xl border-2 border-amber-400 bg-slate-950 shadow-xl space-y-2.5 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Pencil className="w-3.5 h-3.5 text-amber-400" />
                          Edit Project Details
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelEditProject}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer text-xs"
                          title="Cancel Editing"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-300 mb-0.5">
                            Project Name
                          </label>
                          <input
                            type="text"
                            value={editProjName}
                            onChange={(e) => setEditProjName(e.target.value)}
                            placeholder="Project Name"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                            autoFocus
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                              Client Name
                            </label>
                            <input
                              type="text"
                              value={editProjClient}
                              onChange={(e) => setEditProjClient(e.target.value)}
                              placeholder="Client"
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                              Contractor
                            </label>
                            <input
                              type="text"
                              value={editProjContractor}
                              onChange={(e) => setEditProjContractor(e.target.value)}
                              placeholder="Contractor"
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                              Consultant
                            </label>
                            <input
                              type="text"
                              value={editProjConsultant}
                              onChange={(e) => setEditProjConsultant(e.target.value)}
                              placeholder="Consultant"
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-400 mb-1">
                            Chainage Data Grouping Range (m)
                          </label>
                          <div className="grid grid-cols-5 gap-1">
                            {[10, 20, 25, 50, 100].map((span) => (
                              <button
                                key={span}
                                type="button"
                                onClick={() => setEditProjChainageInterval(span)}
                                className={`py-1 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                                  editProjChainageInterval === span
                                    ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                }`}
                              >
                                {span}m
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={handleCancelEditProject}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditProject(proj.id)}
                          className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shadow"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save Project Changes
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={proj.id}
                    onClick={() => {
                      setStore((prev) => ({
                        ...prev,
                        activeProjectId: proj.id,
                        activeLocationId: proj.locations[0]?.id || null,
                      }));
                      setSetupWindowStep('location');
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 shadow'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-sm text-white truncate">
                        {formatDomainProjName(proj.projectName)}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditProject(proj);
                          }}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 hover:text-white cursor-pointer shrink-0 flex items-center gap-1 text-[10.5px] font-bold"
                          title="Edit Project Details"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteConfirm({
                              kind: 'project',
                              id: proj.id,
                              label: formatDomainProjName(proj.projectName),
                            });
                          }}
                          className="p-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/50 text-rose-300 cursor-pointer shrink-0"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Client: {proj.clientName} • Contractor: {proj.contractorName}
                      {proj.consultantName ? ` • Consultant: ${proj.consultantName}` : ''}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-amber-400 font-semibold">
                        {proj.locations.length}{' '}
                        {mappingDomain === 'TUNNEL'
                          ? 'Tunnel Location(s)'
                          : `${domainPanelMap.domainTitle} Sector(s)`}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[10.5px]">
                        Select Project → Location Window
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Col 5-8: Window 2 - Locations / Surface Sectors & Geometry */}
          <div
            className={`${
              setupLayoutMode === 'wizard'
                ? setupWindowStep === 'location'
                  ? 'md:col-span-12 max-w-4xl mx-auto w-full'
                  : 'hidden'
                : 'md:col-span-4'
            } min-h-[240px] md:min-h-0 h-full bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col overflow-hidden`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {setupLayoutMode === 'wizard' && (
                  <button
                    type="button"
                    onClick={() => setSetupWindowStep('project')}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    ← Back to Projects
                  </button>
                )}
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                {mappingDomain === 'TUNNEL'
                  ? '2. Tunnel Location, Shape & Size'
                  : mappingDomain === 'BENCH'
                  ? '2. Bench Sector, Height & Berm Width'
                  : mappingDomain === 'TRENCH'
                  ? '2. Trench Sector, Width & Depth'
                  : mappingDomain === 'ROCK_SURFACE'
                  ? '2. Rock Surface Sector & Window Size'
                  : '2. Slope Sector, Height & Angle'}
              </h2>
              </div>
              <button
                onClick={() => {
                  if (mappingDomain !== 'TUNNEL') {
                    setNewLocShape('rectangular');
                  }
                  setShowNewLocationForm(!showNewLocationForm);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {mappingDomain === 'TUNNEL' ? 'Add Location' : 'Add Sector'}
              </button>
            </div>

            {showNewLocationForm && (
              <div className="bg-slate-950 border-2 border-amber-400 rounded-xl p-3 mb-2 space-y-2.5 shadow-xl transition-all">
                <div className="flex items-center justify-between pb-1 border-b border-slate-800 gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    {mappingDomain === 'TUNNEL'
                      ? 'New Tunnel Location Details'
                      : `New ${domainPanelMap.domainTitle} Sector Details`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewLocationForm(false)}
                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer text-xs"
                    title="Cancel Adding Location"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-300 mb-0.5">
                      {mappingDomain === 'TUNNEL' ? 'Tunnel Location Name' : 'Sector / Outcrop Name'}
                    </label>
                    <input
                      ref={newLocNameInputRef}
                      type="text"
                      value={newLocName}
                      onChange={(e) => {
                        setNewLocName(e.target.value);
                        if (setupWizardToast) setSetupWizardToast(null);
                      }}
                      placeholder={
                        mappingDomain === 'TUNNEL'
                          ? 'Tunnel Location (e.g. Headrace Tunnel Adit-2)'
                          : mappingDomain === 'BENCH'
                          ? 'Bench Sector (e.g. Pit Bench RL 280–270m North)'
                          : mappingDomain === 'TRENCH'
                          ? 'Trench Sector (e.g. Foundation Trench TR-01)'
                          : mappingDomain === 'ROCK_SURFACE'
                          ? 'Rock Surface Sector (e.g. Outcrop Window RS-01)'
                          : 'Slope Sector (e.g. Portal Cut Slope CS-01)'
                      }
                      className={`w-full bg-slate-900 border rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none ${
                        locValidationAttempted && !newLocName.trim()
                          ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                          : 'border-slate-700 focus:border-amber-400'
                      }`}
                      autoFocus
                    />
                  </div>

                  {mappingDomain === 'TUNNEL' ? (
                    isVerticalShaftMode ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <div>
                          <label className="block text-[9.5px] font-bold text-cyan-300 mb-0.5">
                            Shaft Shape (Circular Only)
                          </label>
                          <input
                            type="text"
                            readOnly
                            value="Circular (Vertical Shaft)"
                            className="w-full bg-slate-900 border border-cyan-500/50 rounded px-2 py-1 text-xs text-cyan-300 font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-amber-300 mb-0.5">
                            Azimuth (°) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={360}
                            placeholder="e.g. 0"
                            value={newLocAzimuth}
                            onChange={(e) => {
                              setNewLocAzimuth(e.target.value);
                              if (setupWizardToast) setSetupWizardToast(null);
                            }}
                            className={`w-full bg-slate-900 border rounded px-2 py-1 text-xs text-white font-mono ${
                              locValidationAttempted && newLocAzimuth.trim() === ''
                                ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                                : 'border-slate-700'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-amber-300 mb-0.5">
                            Inclination (°) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={90}
                            placeholder="e.g. 90"
                            value={newLocInclination}
                            onChange={(e) => {
                              setNewLocInclination(e.target.value);
                              if (setupWizardToast) setSetupWizardToast(null);
                            }}
                            className={`w-full bg-slate-900 border rounded px-2 py-1 text-xs text-white font-mono ${
                              locValidationAttempted && newLocInclination.trim() === ''
                                ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                                : 'border-slate-700'
                            }`}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <div>
                          <div className="flex items-center justify-between mb-0.5">
                            <label className="block text-[9.5px] font-bold text-slate-400">Tunnel Shape</label>
                            {newLocShape === 'freeform_custom' && (
                              <button
                                type="button"
                                onClick={() => setCustomBuilderTarget('new_location')}
                                className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 font-bold text-[9px] flex items-center gap-1 cursor-pointer"
                                title="Open Quick Sketch Shape Creator"
                              >
                                <span>✏️ Shape Creator</span>
                              </button>
                            )}
                          </div>
                          <select
                            ref={newLocShapeSelectRef}
                            value={newLocShape}
                            onChange={(e) => {
                              const val = e.target.value as FieldTunnelShapeType | '';
                              setNewLocShape(val);
                              if (setupWizardToast) setSetupWizardToast(null);
                              if (val === 'freeform_custom') {
                                setCustomBuilderTarget('new_location');
                              }
                            }}
                            onClick={(e) => {
                              const target = e.target as HTMLSelectElement;
                              if (target.value === 'freeform_custom') {
                                setCustomBuilderTarget('new_location');
                              }
                            }}
                            className={`w-full bg-slate-900 border rounded px-2 py-1 text-xs text-white focus:outline-none ${
                              locValidationAttempted && !newLocShape
                                ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                                : 'border-slate-700 focus:border-amber-400'
                            }`}
                          >
                            <option value="">-- Select Tunnel Shape (No Selection) --</option>
                            {FIELD_TUNNEL_SHAPES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          {newLocShape === 'freeform_custom' && (
                            <div className="mt-1 flex items-center justify-between gap-1 p-1 bg-amber-500/10 border border-amber-500/30 rounded text-[9.5px] text-amber-300">
                              <span>Custom profile active ({newLocCustomPoints?.length || 0} pts)</span>
                              <button
                                type="button"
                                onClick={() => setCustomBuilderTarget('new_location')}
                                className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black cursor-pointer hover:bg-amber-400"
                              >
                                Open Shape Creator →
                              </button>
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">Drive Azimuth (°)</label>
                          <input
                            type="number"
                            min={0}
                            max={360}
                            value={newLocAzimuth}
                            onChange={(e) => setNewLocAzimuth(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                          />
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">Surface Geometry</label>
                        <input
                          type="text"
                          readOnly
                          value={
                            mappingDomain === 'BENCH'
                              ? 'Bench Face & Berm (Rectangular)'
                              : mappingDomain === 'TRENCH'
                              ? '3-Panel Trench Log (L-Wall/Floor/R-Wall)'
                              : mappingDomain === 'ROCK_SURFACE'
                              ? 'Exposed Rock Surface Window'
                              : 'Cut / Natural Slope Face (Rectangular)'
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                          {mappingDomain === 'TRENCH'
                            ? 'Trench Axis Azimuth (°)'
                            : 'Face Dip Direction (°)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={360}
                          value={newLocAzimuth}
                          onChange={(e) => setNewLocAzimuth(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                        />
                      </div>
                    </div>
                  )}

                  <div className={`grid ${isVerticalShaftMode ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4'} gap-1.5`}>
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                        {isVerticalShaftMode
                          ? 'Width / Shaft Diameter (m) *'
                          : mappingDomain === 'TUNNEL'
                          ? 'Width / Span (m)'
                          : mappingDomain === 'TRENCH'
                          ? 'Trench Width Wt (m)'
                          : 'Exposure Length (m)'}
                      </label>
                      <input
                        ref={newLocWidthInputRef}
                        type="number"
                        step={0.1}
                        placeholder="e.g. 8.0"
                        value={newLocWidth}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewLocWidth(val);
                          const w = Number(val);
                          if (!isNaN(w) && w > 0) {
                            setNewLocCrownRadius(String(Number((w * 0.5).toFixed(2))));
                            if (isVerticalShaftMode) {
                              setNewLocHeight(String(w));
                              setNewLocWallHeight(String(Number((w * 0.5).toFixed(2))));
                            }
                          }
                          if (setupWizardToast) setSetupWizardToast(null);
                        }}
                        className={`w-full bg-slate-900 border rounded px-2 py-1 text-xs text-white font-mono focus:outline-none ${
                          locValidationAttempted && (!newLocWidth || Number(newLocWidth) <= 0)
                            ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                            : 'border-slate-700 focus:border-amber-400'
                        }`}
                      />
                    </div>
                    {!isVerticalShaftMode && (
                      <div>
                        <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                          {mappingDomain === 'TUNNEL'
                            ? 'Height (m)'
                            : mappingDomain === 'BENCH'
                            ? 'Bench Height Hb (m)'
                            : mappingDomain === 'TRENCH'
                            ? 'Trench Depth Dt (m)'
                            : mappingDomain === 'ROCK_SURFACE'
                            ? 'Exposure Height Hr (m)'
                            : 'Slope Height Hs (m)'}
                        </label>
                        <input
                          ref={newLocHeightInputRef}
                          type="number"
                          step={0.1}
                          placeholder="e.g. 7.2"
                          value={newLocHeight}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewLocHeight(val);
                            const h = Number(val);
                            if (!isNaN(h) && h > 0) {
                              setNewLocWallHeight(String(Number((h * 0.55).toFixed(2))));
                            }
                            if (setupWizardToast) setSetupWizardToast(null);
                          }}
                          className={`w-full bg-slate-900 border rounded px-2 py-1 text-xs text-white font-mono focus:outline-none ${
                            locValidationAttempted && (!newLocHeight || Number(newLocHeight) <= 0)
                              ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                              : 'border-slate-700 focus:border-amber-400'
                          }`}
                        />
                      </div>
                    )}
                    {mappingDomain === 'TUNNEL' && !isVerticalShaftMode && (
                      <>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                            Wall Height (m)
                          </label>
                          <input
                            type="number"
                            step={0.1}
                            placeholder="e.g. 4.0"
                            value={newLocWallHeight}
                            onChange={(e) => setNewLocWallHeight(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                            Crown Radius (m)
                          </label>
                          <input
                            type="number"
                            step={0.1}
                            placeholder="e.g. 4.2"
                            value={newLocCrownRadius}
                            onChange={(e) => setNewLocCrownRadius(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {mappingDomain === 'TUNNEL' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                          Excavation Mode
                        </label>
                        <input
                          type="text"
                          value={newLocExcavationMode}
                          onChange={(e) => setNewLocExcavationMode(e.target.value)}
                          placeholder="e.g. Drill & Blast (Full Face)"
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                          Excavation Approach
                        </label>
                        <select
                          value={
                            isVerticalShaftMode
                              ? newLocExcavationApproach === 'Half Face'
                                ? 'Half Face'
                                : 'Full Face'
                              : newLocExcavationApproach
                          }
                          onChange={(e) => setNewLocExcavationApproach(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        >
                          {isVerticalShaftMode ? (
                            <>
                              <option value="Full Face">Full Face</option>
                              <option value="Half Face">Half Face</option>
                            </>
                          ) : (
                            <>
                              <option value="Full Face">Full Face</option>
                              <option value="Heading & Bench">Heading &amp; Bench</option>
                              <option value="Multiple Drift / Top Heading & Benches">
                                Multiple Drift / Top Heading &amp; Benches
                              </option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {setupWizardToast && (
                  <div className="p-2.5 rounded-lg bg-rose-950/90 border border-rose-500/80 text-rose-100 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span className="font-medium">{setupWizardToast}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewLocationForm(false);
                      setSetupWizardToast(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateLocation}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shadow"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {mappingDomain === 'TUNNEL'
                      ? 'Create Tunnel Location'
                      : `Create ${domainPanelMap.domainTitle} Sector`}
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-2 pr-1">
              {activeProject?.locations.map((loc) => {
                const isSelected = activeLocation?.id === loc.id;
                const isEditing = editingLocationId === loc.id;
                const displayW =
                  mappingDomain !== 'TUNNEL' && isSelected ? activeLocation.widthM : loc.widthM;
                const displayH =
                  mappingDomain !== 'TUNNEL' && isSelected ? activeLocation.heightM : loc.heightM;

                if (isEditing) {
                  return (
                    <div
                      key={loc.id}
                      className="p-3 rounded-xl border-2 border-amber-400 bg-slate-950 shadow-xl space-y-2.5 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Pencil className="w-3.5 h-3.5 text-amber-400" />
                          {mappingDomain === 'TUNNEL'
                            ? 'Edit Tunnel Location Details'
                            : `Edit ${domainPanelMap.domainTitle} Sector Details`}
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelEditLocation}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer text-xs"
                          title="Cancel Editing"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-300 mb-0.5">
                            {mappingDomain === 'TUNNEL' ? 'Tunnel Location Name' : 'Sector / Outcrop Name'}
                          </label>
                          <input
                            type="text"
                            value={editLocName}
                            onChange={(e) => setEditLocName(e.target.value)}
                            placeholder="Location Name"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                            autoFocus
                          />
                        </div>

                        {mappingDomain === 'TUNNEL' ? (
                          isVerticalShaftMode ? (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              <div>
                                <label className="block text-[9.5px] font-bold text-cyan-300 mb-0.5">
                                  Shaft Shape (Circular Only)
                                </label>
                                <input
                                  type="text"
                                  readOnly
                                  value="Circular (Vertical Shaft)"
                                  className="w-full bg-slate-900 border border-cyan-500/50 rounded px-2 py-1 text-xs text-cyan-300 font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-bold text-amber-300 mb-0.5">
                                  Azimuth (°) *
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={360}
                                  value={editLocAzimuth}
                                  onChange={(e) => setEditLocAzimuth(Number(e.target.value))}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-bold text-amber-300 mb-0.5">
                                  Inclination (°) *
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={90}
                                  value={editLocInclination}
                                  onChange={(e) => setEditLocInclination(Number(e.target.value))}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              <div>
                                <div className="flex items-center justify-between mb-0.5">
                                  <label className="block text-[9.5px] font-bold text-slate-400">
                                    Tunnel Shape
                                  </label>
                                  {editLocShape === 'freeform_custom' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCustomBuilderLocationId(loc.id);
                                        setCustomBuilderTarget('edit_location');
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 font-bold text-[9px] flex items-center gap-1 cursor-pointer"
                                      title="Open Quick Sketch Shape Creator"
                                    >
                                      <span>✏️ Shape Creator</span>
                                    </button>
                                  )}
                                </div>
                                <select
                                  value={editLocShape}
                                  onChange={(e) => {
                                    const val = e.target.value as FieldTunnelShapeType;
                                    setEditLocShape(val);
                                    if (val === 'freeform_custom') {
                                      setCustomBuilderLocationId(loc.id);
                                      setCustomBuilderTarget('edit_location');
                                    }
                                  }}
                                  onClick={(e) => {
                                    const target = e.target as HTMLSelectElement;
                                    if (target.value === 'freeform_custom') {
                                      setCustomBuilderLocationId(loc.id);
                                      setCustomBuilderTarget('edit_location');
                                    }
                                  }}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                                >
                                  {FIELD_TUNNEL_SHAPES.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.label}
                                    </option>
                                  ))}
                                </select>
                                {editLocShape === 'freeform_custom' && (
                                  <div className="mt-1 flex items-center justify-between gap-1 p-1 bg-amber-500/10 border border-amber-500/30 rounded text-[9.5px] text-amber-300">
                                    <span>Custom profile active ({loc.customCrossSectionPoints?.length || 0} pts)</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCustomBuilderLocationId(loc.id);
                                        setCustomBuilderTarget('edit_location');
                                      }}
                                      className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black cursor-pointer hover:bg-amber-400"
                                    >
                                      Open Shape Creator →
                                    </button>
                                  </div>
                                )}
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                  Drive Azimuth (°)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={360}
                                  value={editLocAzimuth}
                                  onChange={(e) => setEditLocAzimuth(Number(e.target.value))}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                                />
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <div>
                              <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                Surface Geometry
                              </label>
                              <input
                                type="text"
                                readOnly
                                value={`${mappingDomain} Sector Profile`}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                {mappingDomain === 'TRENCH' ? 'Trench Axis Azimuth (°)' : 'Face Dip Direction (°)'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={360}
                                value={editLocAzimuth}
                                onChange={(e) => setEditLocAzimuth(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                              />
                            </div>
                          </div>
                        )}

                        <div className={`grid ${isVerticalShaftMode ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4'} gap-1.5`}>
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                              {isVerticalShaftMode
                                ? 'Width / Shaft Diameter (m) *'
                                : mappingDomain === 'TUNNEL'
                                ? 'Width (m)'
                                : mappingDomain === 'TRENCH'
                                ? 'Width Wt (m)'
                                : 'Span / Length (m)'}
                            </label>
                            <input
                              type="number"
                              step={0.1}
                              value={editLocWidth}
                              onChange={(e) => {
                                const w = Number(e.target.value);
                                setEditLocWidth(w);
                                setEditLocCrownRadius(Number((w * 0.5).toFixed(2)));
                                if (isVerticalShaftMode) {
                                  setEditLocHeight(w);
                                  setEditLocWallHeight(Number((w * 0.5).toFixed(2)));
                                }
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                            />
                          </div>
                          {!isVerticalShaftMode && (
                            <div>
                              <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                {mappingDomain === 'TUNNEL'
                                  ? 'Height (m)'
                                  : mappingDomain === 'BENCH'
                                  ? 'Height Hb (m)'
                                  : mappingDomain === 'TRENCH'
                                  ? 'Depth Dt (m)'
                                  : 'Height (m)'}
                              </label>
                              <input
                                type="number"
                                step={0.1}
                                value={editLocHeight}
                                onChange={(e) => {
                                  const h = Number(e.target.value);
                                  setEditLocHeight(h);
                                  setEditLocWallHeight(Number((h * 0.55).toFixed(2)));
                                }}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                              />
                            </div>
                          )}
                          {mappingDomain === 'TUNNEL' && !isVerticalShaftMode && (
                            <>
                              <div>
                                <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                  Wall Height (m)
                                </label>
                                <input
                                  type="number"
                                  step={0.1}
                                  value={editLocWallHeight}
                                  onChange={(e) => setEditLocWallHeight(Number(e.target.value))}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                  Crown Radius (m)
                                </label>
                                <input
                                  type="number"
                                  step={0.1}
                                  value={editLocCrownRadius}
                                  onChange={(e) => setEditLocCrownRadius(Number(e.target.value))}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                                />
                              </div>
                            </>
                          )}
                        </div>

                        {mappingDomain === 'TUNNEL' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <div>
                              <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                Excavation Mode
                              </label>
                              <input
                                type="text"
                                value={editLocExcavationMode}
                                onChange={(e) => setEditLocExcavationMode(e.target.value)}
                                placeholder="e.g. Drill & Blast (Full Face)"
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[9.5px] font-bold text-slate-400 mb-0.5">
                                Excavation Approach
                              </label>
                              <select
                                value={
                                  isVerticalShaftMode
                                    ? editLocExcavationApproach === 'Half Face'
                                      ? 'Half Face'
                                      : 'Full Face'
                                    : editLocExcavationApproach
                                }
                                onChange={(e) => setEditLocExcavationApproach(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                              >
                                {isVerticalShaftMode ? (
                                  <>
                                    <option value="Full Face">Full Face</option>
                                    <option value="Half Face">Half Face</option>
                                  </>
                                ) : (
                                  <>
                                    <option value="Full Face">Full Face</option>
                                    <option value="Heading & Bench">Heading &amp; Bench</option>
                                    <option value="Multiple Drift / Top Heading & Benches">
                                      Multiple Drift / Top Heading &amp; Benches
                                    </option>
                                  </>
                                )}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={handleCancelEditLocation}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditLocation(loc.id)}
                          className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shadow"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save Location Changes
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={loc.id}
                    onClick={() => {
                      setStore((prev) => ({
                        ...prev,
                        activeLocationId: loc.id,
                      }));
                      setSetupWindowStep('face');
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 shadow'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white truncate">
                        {formatDomainLocName(loc.name)}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[10px] uppercase">
                          {mappingDomain === 'TUNNEL'
                            ? loc.shape.replace(/_/g, ' ')
                            : `${mappingDomain} PROFILE`}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditLocation(loc);
                          }}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 hover:text-white cursor-pointer shrink-0 flex items-center gap-1 text-[10.5px] font-bold"
                          title="Edit Location / Sector Details"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteConfirm({
                              kind: 'location',
                              id: loc.id,
                              label: formatDomainLocName(loc.name),
                            });
                          }}
                          className="p-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/50 text-rose-300 cursor-pointer"
                          title="Delete Location / Sector"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-slate-300 mt-1 font-mono">
                      {mappingDomain === 'TUNNEL' ? (
                        isVerticalShaftMode ? (
                          <>
                            Diameter: <strong>{displayW}m (Circular)</strong> • Shaft Azimuth: N
                            {String(loc.defaultDriveAzimuth).padStart(3, '0')}° • Incl:{' '}
                            <strong>{loc.shaftInclinationDeg ?? 90}°</strong>
                          </>
                        ) : (
                          <>
                            Size: <strong>{displayW}m (W)</strong> × <strong>{displayH}m (H)</strong>{' '}
                            • Drive: N{String(loc.defaultDriveAzimuth).padStart(3, '0')}°
                          </>
                        )
                      ) : mappingDomain === 'BENCH' ? (
                        <>
                          Bench Face: <strong>{displayW}m Span</strong> ×{' '}
                          <strong>{surfaceParams.benchHeightMeters}m Hb</strong> • Berm:{' '}
                          <strong>{surfaceParams.bermWidthMeters}m</strong> • Dip Dir:{' '}
                          <strong>
                            {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°/
                            {surfaceParams.faceDipAngleDeg}°
                          </strong>
                        </>
                      ) : mappingDomain === 'TRENCH' ? (
                        <>
                          Trench: <strong>{surfaceParams.trenchWidthMeters}m Wt</strong> ×{' '}
                          <strong>{surfaceParams.trenchDepthMeters}m Dt</strong> • Axis:{' '}
                          <strong>
                            N{String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°
                          </strong>
                        </>
                      ) : mappingDomain === 'ROCK_SURFACE' ? (
                        <>
                          Rock Surface: <strong>{displayW}m Wr</strong> ×{' '}
                          <strong>{displayH}m Hr</strong> • Dip:{' '}
                          <strong>
                            {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°/
                            {surfaceParams.faceDipAngleDeg}°
                          </strong>{' '}
                          •{' '}
                          <strong>
                            {surfaceParams.rockSurfaceSinglePanelOnly
                              ? '1-Panel Window'
                              : 'Multi-Panel'}
                          </strong>
                        </>
                      ) : (
                        <>
                          Slope: <strong>{displayW}m Span</strong> ×{' '}
                          <strong>{surfaceParams.slopeHeightMeters}m Hs</strong> • Angle:{' '}
                          <strong>{surfaceParams.overallSlopeAngleDeg}°</strong> • Dip Dir:{' '}
                          <strong>
                            {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°
                          </strong>
                        </>
                      )}
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-2"
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setStore((prev) => ({
                            ...prev,
                            activeLocationId: loc.id,
                          }));
                          setSetupWindowStep('face');
                        }}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Open Face Window (View / Create Faces) →
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartNewRoundForLocation(loc);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        + New Face
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Col 9-12: Window 3 - Stored Mapping Rounds / Stations with Completion & Review Status */}
          <div
            className={`${
              setupLayoutMode === 'wizard'
                ? setupWindowStep === 'face'
                  ? 'md:col-span-12 max-w-5xl mx-auto w-full'
                  : 'hidden'
                : 'md:col-span-4'
            } min-h-[220px] md:min-h-0 h-full bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col overflow-hidden`}
          >
            {/* Unified Single Option Div for Face Header & New Face Creation */}
            <div
              className={`mb-2 shrink-0 transition-all ${
                showNewFaceModal && activeLocation
                  ? 'p-3 rounded-xl bg-slate-950 border-2 border-emerald-500/60 shadow-xl space-y-2.5'
                  : 'flex items-center justify-between mb-1.5 gap-2'
              }`}
            >
              {!showNewFaceModal || !activeLocation ? (
                <>
                  <div className="flex items-center gap-2">
                    {setupLayoutMode === 'wizard' && (
                      <button
                        type="button"
                        onClick={() => setSetupWindowStep('location')}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        ← Back to Locations
                      </button>
                    )}
                    <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      {mappingDomain === 'TUNNEL'
                        ? '3. Face Details & Completion / Review Status'
                        : `3. ${domainPanelMap.domainTitle} Face Details & Status`}
                    </h2>
                  </div>
                  {activeLocation && (
                    <button
                      type="button"
                      onClick={() => handleStartNewRoundForLocation(activeLocation)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shadow"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {mappingDomain === 'TUNNEL'
                        ? 'New Face (Ask Details & Method)'
                        : `New ${mappingDomain === 'BENCH' ? 'Bench' : mappingDomain === 'TRENCH' ? 'Trench' : 'Slope'} Face`}
                    </button>
                  )}
                </>
              ) : (
                <>
                  {/* Integrated New Face Options in Single Div */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                      Create New {mappingDomain === 'TUNNEL' ? 'Tunnel Face' : `${domainPanelMap.domainTitle} Station`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNewFaceModal(false)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                      title="Close"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                        {mappingDomain === 'TUNNEL'
                          ? 'Chainage From (m)'
                          : `${domainPanelMap.stationPrefix} From (m)`}
                      </label>
                      <input
                        ref={newFaceChainageInputRef}
                        type="text"
                        placeholder="e.g. 100.0"
                        value={newFaceChainageFrom}
                        onChange={(e) => {
                          setNewFaceChainageFrom(e.target.value);
                          if (setupWizardToast) setSetupWizardToast(null);
                        }}
                        className={`w-full bg-slate-900 border rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none ${
                          faceValidationAttempted && !newFaceChainageFrom.trim()
                            ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                            : 'border-slate-700 focus:border-emerald-400'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                        {mappingDomain === 'TUNNEL'
                          ? 'Pull / Advance Length (m)'
                          : domainPanelMap.roundLengthLabel}
                      </label>
                      <input
                        ref={newFacePullInputRef}
                        type="number"
                        step={0.1}
                        min={0.1}
                        placeholder="e.g. 3.0"
                        value={newFacePullLength}
                        onChange={(e) => {
                          setNewFacePullLength(e.target.value);
                          if (setupWizardToast) setSetupWizardToast(null);
                        }}
                        className={`w-full bg-slate-900 border rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none ${
                          faceValidationAttempted && (!newFacePullLength || Number(newFacePullLength) <= 0)
                            ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-500/10'
                            : 'border-slate-700 focus:border-emerald-400'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                        Geologist Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Site Geologist"
                        value={newFaceGeologist}
                        onChange={(e) => setNewFaceGeologist(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                        {mappingDomain === 'TUNNEL'
                          ? 'Excavation Method'
                          : mappingDomain === 'ROCK_SURFACE'
                          ? 'Surface / Outcrop Type'
                          : 'Excavation Method'}
                      </label>
                      {mappingDomain === 'TUNNEL' ? (
                        <input
                          type="text"
                          value={newFaceExcavationMode}
                          onChange={(e) => setNewFaceExcavationMode(e.target.value)}
                          placeholder="e.g. Drill & Blast (Full Face)"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                        />
                      ) : (
                        <select
                          value={newFaceExcavationMode}
                          onChange={(e) => setNewFaceExcavationMode(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                        >
                          {getDomainExcavationMethodOptions(mappingDomain).map((opt) => (
                            <option key={opt.value} value={opt.label}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                      Mapping Method:
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/90 border border-slate-700/80 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setNewFaceMethod('field_mapping')}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                          newFaceMethod === 'field_mapping'
                            ? 'bg-emerald-500 text-slate-950 font-black shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <span>Field Mapping</span>
                        {newFaceMethod === 'field_mapping' && (
                          <span className="text-[10px] bg-slate-950/20 px-1.5 py-0.2 rounded font-black">
                            ✓
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewFaceMethod('photo_mapping')}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                          newFaceMethod === 'photo_mapping'
                            ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <span>Photogrammetry Mode</span>
                        {newFaceMethod === 'photo_mapping' && (
                          <span className="text-[10px] bg-slate-950/20 px-1.5 py-0.2 rounded font-black">
                            ✓
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {setupWizardToast && (
                    <div className="p-2.5 rounded-lg bg-rose-950/90 border border-rose-500/80 text-rose-100 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="font-medium">{setupWizardToast}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewFaceModal(false);
                        setSetupWizardToast(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmCreateNewFace}
                      className={`px-4 py-1.5 rounded-lg font-black text-xs cursor-pointer shadow transition-all ${
                        newFaceMethod === 'photo_mapping'
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {newFaceMethod === 'photo_mapping'
                        ? 'Create Face & Start Photogrammetry →'
                        : 'Create Face & Start Field Mapping →'}
                    </button>
                  </div>
                </>
              )}
            </div>

            {(() => {
              const locRounds = store.rounds
                .filter(
                  (r) =>
                    r.projectId === activeProject?.id && r.locationId === activeLocation?.id
                )
                .sort((a, b) => {
                  const ca = parseFloat(String(a.chainageFrom).replace(/[^0-9.]/g, '')) || 0;
                  const cb = parseFloat(String(b.chainageFrom).replace(/[^0-9.]/g, '')) || 0;
                  return ca - cb;
                });

              const span = Math.max(5, chainageGroupIntervalM || 25);
              const bucketMap = new Map<string, FieldExcavationRound[]>();
              for (const rd of locRounds) {
                const chVal = parseFloat(String(rd.chainageFrom).replace(/[^0-9.]/g, '')) || 0;
                const bStart = Math.floor(chVal / span) * span;
                const bEnd = bStart + span;
                const key = `CH ${bStart}m – ${bEnd}m`;
                const arr = bucketMap.get(key) || [];
                arr.push(rd);
                bucketMap.set(key, arr);
              }
              const bucketKeys = Array.from(bucketMap.keys());
              const effectiveBucket =
                selectedChainageBucket !== 'ALL' && bucketMap.has(selectedChainageBucket)
                  ? selectedChainageBucket
                  : 'ALL';

              const visibleRounds = (
                effectiveBucket === 'ALL' ? locRounds : bucketMap.get(effectiveBucket) || []
              ).filter((rd) => {
                if (!roundFilterQuery.trim()) return true;
                const q = roundFilterQuery.trim().toLowerCase();
                return (
                  String(rd.chainageFrom).toLowerCase().includes(q) ||
                  String(rd.chainageTo).toLowerCase().includes(q) ||
                  String(rd.geologistName || '').toLowerCase().includes(q)
                );
              });

              return (
                <>
                  {/* Chainage From-To Group Filter Pills + Quick Search */}
                  <div className="space-y-1.5 mb-2 shrink-0">
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedChainageBucket('ALL')}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black whitespace-nowrap border cursor-pointer ${
                          effectiveBucket === 'ALL'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        All ({locRounds.length})
                      </button>
                      {bucketKeys.map((bKey) => {
                        const cnt = bucketMap.get(bKey)?.length || 0;
                        const active = effectiveBucket === bKey;
                        return (
                          <button
                            key={bKey}
                            type="button"
                            onClick={() => setSelectedChainageBucket(bKey)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold whitespace-nowrap border cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                                : 'bg-slate-950 text-amber-300 border-slate-800 hover:border-amber-500/40'
                            }`}
                          >
                            {bKey} ({cnt})
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={roundFilterQuery}
                      onChange={(e) => setRoundFilterQuery(e.target.value)}
                      placeholder={
                        mappingDomain === 'TUNNEL'
                          ? 'Filter face by Chainage From / To (e.g. 103.0)...'
                          : `Filter ${domainPanelMap.domainTitle} station by Chainage...`
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-white"
                    />
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-2 pr-1">
                    {visibleRounds.map((rd) => {
                      const isSel = activeRound?.id === rd.id;
                      const roundLabel = `${mappingDomain === 'TUNNEL' ? 'CH' : 'ST'} ${rd.chainageFrom}m → ${rd.chainageTo}m`;
                      const isCompleted =
                        rd.completionStatus === 'completed' || rd.reviewStatus === 'approved';
                      const isReviewReq =
                        rd.completionStatus === 'review_required' ||
                        rd.reviewStatus === 'pending_review';
                      const isChangesReq = rd.reviewStatus === 'changes_requested';
                      return (
                        <div
                          key={rd.id}
                          onClick={() => {
                            requestEditConfirmation('face', roundLabel, () => {
                              if (rd.mappingMethod) {
                                setWorkflowMode(rd.mappingMethod);
                              }
                              setStore((prev) => ({ ...prev, activeRoundId: rd.id }));
                              setStage('excavation_round');
                            });
                          }}
                          className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                            isSel
                              ? 'bg-emerald-500/15 border-emerald-400 shadow'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-bold text-sm text-white truncate">
                                {roundLabel}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase ${
                                  rd.mappingMethod === 'photo_mapping'
                                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                }`}
                              >
                                {rd.mappingMethod === 'photo_mapping'
                                  ? 'Photogrammetry'
                                  : 'Field Mapping'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {/* Outside Completion & Review Status Badge */}
                              {isCompleted ? (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-black text-[10px] flex items-center gap-1 shadow">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  {rd.reviewStatus === 'approved'
                                    ? 'Approved & Completed'
                                    : 'Completed'}
                                </span>
                              ) : isChangesReq ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white font-black text-[10px]">
                                  ! Changes Requested
                                </span>
                              ) : isReviewReq ? (
                                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[10px]">
                                  ⏳ Review Required
                                  {rd.reviewerDeviceId ? ` (${rd.reviewerDeviceId})` : ''}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px] font-bold">
                                  In Progress
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                                {mappingDomain === 'TUNNEL'
                                  ? `Pull: ${rd.pullLengthMeters}m`
                                  : `Span: ${rd.pullLengthMeters}m`}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestEditConfirmation('face', roundLabel, () => {
                                    if (rd.mappingMethod) {
                                      setWorkflowMode(rd.mappingMethod);
                                    }
                                    setStore((prev) => ({ ...prev, activeRoundId: rd.id }));
                                    setStage('excavation_round');
                                  });
                                }}
                                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 hover:text-white cursor-pointer shrink-0 flex items-center gap-1 text-[10.5px] font-bold"
                                title="Edit Face / Excavation Round Details"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDeleteConfirm({
                                    kind: 'round',
                                    id: rd.id,
                                    label: roundLabel,
                                  });
                                }}
                                className="p-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/50 text-rose-300 cursor-pointer"
                                title="Delete Face Round / Station"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="text-[10.5px] text-slate-400 mt-0.5">
                            {mappingDomain === 'TUNNEL' ? (
                              <>
                                {rd.modeOfExcavation} •{' '}
                                {isVerticalShaftMode ? 'Shaft Azimuth' : 'Drive'} N
                                {String(rd.tunnelDriveDirection).padStart(3, '0')}° • Support:{' '}
                                {rd.supportSystem?.supportClass ||
                                  rd.supportSystem?.rockClass ||
                                  'Class III'}
                              </>
                            ) : (
                              <>
                                {mappingDomain === 'TRENCH' ? (
                                  <>
                                    Trench ST {rd.chainageFrom}–{rd.chainageTo}m • W={surfaceParams.trenchWidthMeters || 2.0}m × D={surfaceParams.trenchDepthMeters || 2.5}m • Shoring: {surfaceParams.trenchShoringType || 'Trench Box'}
                                  </>
                                ) : mappingDomain === 'ROCK_SURFACE' ? (
                                  <>
                                    Outcrop Exposure • W={surfaceParams.rockExposureWidthMeters || 12.0}m × H={surfaceParams.rockExposureHeightMeters || 8.0}m • Dip Dir {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°/{surfaceParams.faceDipAngleDeg}°
                                  </>
                                ) : mappingDomain === 'SLOPE' ? (
                                  <>
                                    Slope Cut • H={surfaceParams.slopeHeightMeters || 18.0}m • Dip Dir {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°/{surfaceParams.faceDipAngleDeg}° • {surfaceSmrAnalysis ? `SMR ${surfaceSmrAnalysis.governingSmrScore} (${surfaceSmrAnalysis.governingSmrClass})` : surfaceParams.excavationMethod}
                                  </>
                                ) : (
                                  <>
                                    Bench {surfaceParams.benchNumberLabel} • H={surfaceParams.benchHeightMeters || 10.0}m, Berm={surfaceParams.bermWidthMeters || 6.0}m • Dip Dir {String(surfaceParams.faceDipDirectionDeg).padStart(3, '0')}°/{surfaceParams.faceDipAngleDeg}° • {surfaceSmrAnalysis ? `SMR ${surfaceSmrAnalysis.governingSmrScore} (${surfaceSmrAnalysis.governingSmrClass})` : surfaceParams.excavationMethod}
                                  </>
                                )}
                              </>
                            )}
                          </div>
                          {rd.reviewerRemarks && (
                            <div className="mt-1 px-2 py-1 rounded bg-slate-900 border border-amber-500/30 text-[10px] text-amber-200">
                              <strong>Reviewer Remark:</strong> {rd.reviewerRemarks}
                            </div>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (rd.mappingMethod) setWorkflowMode(rd.mappingMethod);
                                setStore((prev) => ({ ...prev, activeRoundId: rd.id }));
                                setStage('field_canvas');
                              }}
                              className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[10.5px] cursor-pointer"
                            >
                              {mappingDomain === 'TUNNEL'
                                ? 'Face Canvas'
                                : domainPanelMap.face.shortLabel}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
          </div>
          )}

          {/* Delete Confirmation Modal */}
          {pendingDeleteConfirm && (
            <div
              onClick={() => setPendingDeleteConfirm(null)}
              className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-sm w-full bg-slate-900 border border-rose-500/50 rounded-2xl p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-center gap-2.5 text-rose-400">
                  <Trash2 className="w-5 h-5 shrink-0" />
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">
                    Confirm Delete
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <strong className="text-amber-300">{pendingDeleteConfirm.label}</strong>?
                  {pendingDeleteConfirm.kind === 'project'
                    ? ' This will also remove all locations and rounds inside this project.'
                    : pendingDeleteConfirm.kind === 'location'
                    ? ' This will also remove all saved rounds inside this location.'
                    : ' This action cannot be undone.'}
                </p>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPendingDeleteConfirm(null)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteItem}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg"
                  >
                    Yes, Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== STAGE 2: EXCAVATION ROUND (TUNNEL) OR SURFACE STATION & GEOMETRY DETAILS (BENCH / TRENCH / SLOPE) ==================== */}
      {stage === 'excavation_round' && activeProject && activeLocation && activeRound && (
        <div className="flex-1 min-h-0 flex items-start justify-center p-2 sm:p-4 overflow-y-auto touch-pan-y">
          <div className="w-full max-w-4xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-2xl space-y-3 sm:space-y-4">
            {mappingDomain === 'TUNNEL' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-400">
                      {isVerticalShaftMode
                        ? 'Vertical Shaft Excavation Round Details'
                        : 'Face Mapping Excavation Round Details'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Location: <strong>{activeLocation.name}</strong> (
                      {isVerticalShaftMode
                        ? `CIRCULAR — Ø ${activeLocation.widthM}m • Inclination ${activeLocation.shaftInclinationDeg ?? 90}°`
                        : `${activeLocation.shape.replace(/_/g, ' ').toUpperCase()} — ${activeLocation.widthM}m W × ${activeLocation.heightM}m H`}
                      )
                    </p>
                  </div>
                </div>

                {/* Chainage From, PULL (m), Chainage To, Last Support Chainage */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Chainage From (m)
                    </label>
                    <input
                      type="text"
                      value={activeRound.chainageFrom}
                      onChange={(e) =>
                        handleUpdateChainageAndPull(e.target.value, activeRound.pullLengthMeters)
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-amber-400 mb-1">
                      Pull / Advance Length (m)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0.1}
                      max={50}
                      value={activeRound.pullLengthMeters}
                      onChange={(e) =>
                        handleUpdateChainageAndPull(
                          activeRound.chainageFrom,
                          Number(e.target.value)
                        )
                      }
                      className="w-full bg-amber-500/10 border-2 border-amber-400 rounded-lg px-3 py-2 text-sm font-mono font-black text-amber-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Chainage To (m) [Auto / Edit]
                    </label>
                    <input
                      type="text"
                      value={activeRound.chainageTo}
                      onChange={(e) =>
                        updateActiveRound((r) => ({ ...r, chainageTo: e.target.value }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-emerald-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Chainage of Last Support (m)
                    </label>
                    <input
                      type="text"
                      value={activeRound.chainageOfLastSupport}
                      onChange={(e) =>
                        updateActiveRound((r) => ({
                          ...r,
                          chainageOfLastSupport: e.target.value,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-cyan-300"
                    />
                  </div>
                </div>

                {/* Date & Time, Mode of Excavation, Shaft Azimuth / Tunnel Drive Direction, Excavation Approach */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Date &amp; Time of Excavation
                    </label>
                    <input
                      type="datetime-local"
                      value={activeRound.dateAndTimeOfExcavation}
                      onChange={(e) =>
                        updateActiveRound((r) => ({
                          ...r,
                          dateAndTimeOfExcavation: e.target.value,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Mode of Excavation
                    </label>
                    <select
                      value={activeRound.modeOfExcavation}
                      onChange={(e) =>
                        updateActiveRound((r) => ({ ...r, modeOfExcavation: e.target.value }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      {[
                        'Drill & Blast (Full Face)',
                        'Drill & Blast (Controlled)',
                        'Roadheader / Mechanical',
                        'TBM',
                        'Hydraulic Breaker / NATM',
                      ].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-amber-400 mb-1">
                      {isVerticalShaftMode
                        ? 'Shaft Azimuth (0°–360°)'
                        : 'Tunnel Drive Direction (0°–360°)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      value={activeRound.tunnelDriveDirection}
                      onChange={(e) =>
                        updateActiveRound((r) => ({
                          ...r,
                          tunnelDriveDirection: Number(e.target.value),
                        }))
                      }
                      className="w-full bg-slate-950 border border-amber-500/50 rounded-lg px-3 py-2 text-sm font-mono font-bold text-amber-300"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Excavation Approach (Method)
                    </label>
                    <select
                      value={
                        isVerticalShaftMode
                          ? activeRound.excavationApproach === 'Half Face'
                            ? 'Half Face'
                            : 'Full Face'
                          : activeRound.excavationApproach
                      }
                      onChange={(e) => {
                        const nextApproach = e.target.value;
                        if (isVerticalShaftMode) {
                          updateActiveRound((r) => ({
                            ...r,
                            excavationApproach:
                              nextApproach === 'Half Face' ? 'Half Face' : 'Full Face',
                          }));
                          return;
                        }
                        const totalH = Math.max(1.5, Number(activeLocation?.heightM ?? 7.0));
                        const defaultBenchH = Number(
                          Math.min(
                            totalH - 0.5,
                            Math.max(0.5, Number(activeLocation?.wallHeightM ?? totalH * 0.42))
                          ).toFixed(2)
                        );
                        updateActiveRound((r) => ({
                          ...r,
                          excavationApproach: nextApproach,
                          benchHeightMeters:
                            r.benchHeightMeters !== undefined && r.benchHeightMeters > 0
                              ? r.benchHeightMeters
                              : defaultBenchH,
                        }));
                      }}
                      className="w-full bg-slate-950 border border-amber-500/50 rounded-lg px-2.5 py-2 text-xs font-bold text-white"
                    >
                      {isVerticalShaftMode ? (
                        <>
                          <option value="Full Face">Full Face</option>
                          <option value="Half Face">Half Face</option>
                        </>
                      ) : (
                        <>
                          <option value="Full Face">Full Face</option>
                          <option value="Top Heading & Bench">Top Heading &amp; Benching</option>
                          <option value="Heading Only">Top Heading (Heading Only)</option>
                          <option value="Bench Only">Benching (Bench Only)</option>
                          <option value="Multiple Drift / Side Drift">Multiple Drift / Side Drift</option>
                        </>
                      )}
                    </select>

                    {(() => {
                      if (isVerticalShaftMode) {
                        const shaftBreakdown = computeVerticalShaftCircumferenceBreakdown(
                          activeLocation,
                          activeRound
                        );
                        const isHalfFace = activeRound.excavationApproach === 'Half Face';
                        const halfSide = normalizeVerticalShaftHalfSide(activeRound.shaftHalfSide);
                        const medianStatus = normalizeVerticalShaftCenterMedianStatus(
                          activeRound.shaftCenterMedianStatus
                        );
                        return (
                          <div className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-cyan-500/40 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10px] font-black text-cyan-300 uppercase tracking-wider">
                                Vertical Shaft Circumference &amp; 4-Quadrant Division (No Crown)
                              </span>
                              <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                                ØD = {shaftBreakdown.diameterM.toFixed(2)}m | C = πD = {shaftBreakdown.circumferenceM.toFixed(2)}m | Quad Arc = {shaftBreakdown.quadrantArcLengthM.toFixed(2)}m
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                              {[
                                {
                                  id: 'left_wall' as FieldPanelId,
                                  title: 'Q1: NORTH-EAST',
                                  range: '0°–90°',
                                },
                                {
                                  id: 'crown' as FieldPanelId,
                                  title: 'Q2: EAST-SOUTH',
                                  range: '90°–180°',
                                },
                                {
                                  id: 'right_wall' as FieldPanelId,
                                  title: 'Q3: SOUTH-WEST',
                                  range: '180°–270°',
                                },
                                {
                                  id: 'shaft_sn' as FieldPanelId,
                                  title: 'Q4: WEST-NORTH',
                                  range: '270°–360°',
                                },
                              ].map((q) => {
                                const isQuadActive = shaftBreakdown.activeQuadrantPanels.includes(
                                  q.id as any
                                );
                                return (
                                  <div
                                    key={q.id}
                                    className={`px-2 py-1.5 rounded border ${
                                      isQuadActive
                                        ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-200'
                                        : 'bg-slate-900/60 border-slate-800 text-slate-500 line-through'
                                    }`}
                                  >
                                    <div className="font-black">{q.title}</div>
                                    <div className="font-mono text-[9.5px]">
                                      {q.range} • {shaftBreakdown.quadrantArcLengthM.toFixed(2)}m ×{' '}
                                      {(activeRound.pullLengthMeters || 3.5).toFixed(1)}m
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {isHalfFace && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                                <div>
                                  <label className="text-[10px] font-black text-amber-300 uppercase block mb-1">
                                    Active Half-Shaft Selection
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateActiveRound((r) => {
                                          const next = {
                                            ...r,
                                            shaftHalfSide: 'left_half' as const,
                                          };
                                          const allowed = getActiveVerticalShaftPanels(next);
                                          if (!allowed.includes(activePanel)) {
                                            setActivePanel('face');
                                          }
                                          return next;
                                        });
                                      }}
                                      className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                        halfSide === 'left_half'
                                          ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/50'
                                      }`}
                                    >
                                      <div className="text-[10.5px] font-black uppercase">
                                        Left Half (180°–360°)
                                      </div>
                                      <div className="text-[9px] opacity-85">
                                        Q3 SW (180–270°) + Q4 WN (270–360°)
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateActiveRound((r) => {
                                          const next = {
                                            ...r,
                                            shaftHalfSide: 'right_half' as const,
                                          };
                                          const allowed = getActiveVerticalShaftPanels(next);
                                          if (!allowed.includes(activePanel)) {
                                            setActivePanel('face');
                                          }
                                          return next;
                                        });
                                      }}
                                      className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                        halfSide === 'right_half'
                                          ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/50'
                                      }`}
                                    >
                                      <div className="text-[10.5px] font-black uppercase">
                                        Right Half (0°–180°)
                                      </div>
                                      <div className="text-[9px] opacity-85">
                                        Q1 NE (0–90°) + Q2 ES (90–180°)
                                      </div>
                                    </button>
                                  </div>
                                </div>

                                <div>
                                  <label className="text-[10px] font-black text-cyan-300 uppercase block mb-1">
                                    Center Median Status (Opposite Half: {halfSide === 'left_half' ? 'Right Half' : 'Left Half'})
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActiveRound((r) => ({
                                          ...r,
                                          shaftCenterMedianStatus: 'closed',
                                        }))
                                      }
                                      className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                        medianStatus === 'closed'
                                          ? 'bg-rose-500 text-white border-rose-300 font-black shadow'
                                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-rose-500/50'
                                      }`}
                                    >
                                      <div className="text-[10.5px] font-black uppercase">
                                        Median CLOSED
                                      </div>
                                      <div className="text-[9px] opacity-90">
                                        Opposite Half Unexcavated (Rock Wall)
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActiveRound((r) => ({
                                          ...r,
                                          shaftCenterMedianStatus: 'open',
                                        }))
                                      }
                                      className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                        medianStatus === 'open'
                                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-black shadow'
                                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-500/50'
                                      }`}
                                    >
                                      <div className="text-[10.5px] font-black uppercase">
                                        Median OPEN
                                      </div>
                                      <div className="text-[9px] opacity-90">
                                        Opposite Half Already Excavated
                                      </div>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }
                      const ap = (activeRound.excavationApproach || '').toLowerCase();
                      const isBenchMethod =
                        ap.includes('heading') || ap.includes('bench');
                      if (!isBenchMethod) return null;

                      const totalH = Math.max(1.0, Number(activeLocation?.heightM ?? 7.0));
                      const defaultBenchH = Number(
                        Math.min(
                          totalH - 0.5,
                          Math.max(0.5, Number(activeLocation?.wallHeightM ?? totalH * 0.42))
                        ).toFixed(2)
                      );
                      const benchH = Number(
                        Math.min(
                          totalH - 0.3,
                          Math.max(0.3, Number(activeRound.benchHeightMeters ?? defaultBenchH))
                        ).toFixed(2)
                      );
                      const headingH = Number(Math.max(0.3, totalH - benchH).toFixed(2));
                      const isBenchingOnly =
                        ap === 'bench only' || ap === 'benching' || (ap.includes('bench') && !ap.includes('heading'));

                      return (
                        <div className="mt-2.5 p-3 rounded-xl bg-slate-950/90 border border-amber-500/40 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 block">
                                Bench Height (Hb from Invert) — Required for {activeRound.excavationApproach}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Sets the dotted Bench Line elevation &amp; hatched zone in 2D Canvas, Strip Align, Support, Survey &amp; Reports
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                isBenchingOnly
                                  ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
                                  : 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                              }`}
                            >
                              {isBenchingOnly
                                ? 'TOP PORTION HATCHED • BENCHING ONLY ACTIVE'
                                : 'BENCH LINE DOTTED • BENCH HATCHED'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                            <div>
                              <label className="block text-[10px] font-bold text-amber-200 mb-1">
                                Bench Height Hb (m)
                              </label>
                              <input
                                type="number"
                                step="0.1"
                                min={0.3}
                                max={Number((totalH - 0.3).toFixed(2))}
                                value={activeRound.benchHeightMeters ?? defaultBenchH}
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value);
                                  const clamped = Number.isFinite(raw)
                                    ? Math.min(totalH - 0.2, Math.max(0.2, raw))
                                    : defaultBenchH;
                                  updateActiveRound((r) => ({
                                    ...r,
                                    benchHeightMeters: clamped,
                                  }));
                                }}
                                className="w-full bg-slate-900 border border-amber-400/60 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-amber-300"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1">
                                Top Heading Height Hh (m)
                              </label>
                              <div className="w-full bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-sky-300">
                                {headingH.toFixed(2)} m{' '}
                                <span className="text-[10px] text-slate-400 font-normal">
                                  (Total H = {totalH.toFixed(2)}m)
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {[
                                {
                                  label: `SPL (${Number(activeLocation?.wallHeightM ?? totalH * 0.42).toFixed(1)}m)`,
                                  val: Number(
                                    Math.min(
                                      totalH - 0.3,
                                      Math.max(0.3, Number(activeLocation?.wallHeightM ?? totalH * 0.42))
                                    ).toFixed(2)
                                  ),
                                },
                                {
                                  label: `40% H (${(totalH * 0.4).toFixed(1)}m)`,
                                  val: Number((totalH * 0.4).toFixed(2)),
                                },
                                {
                                  label: `50% H (${(totalH * 0.5).toFixed(1)}m)`,
                                  val: Number((totalH * 0.5).toFixed(2)),
                                },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    updateActiveRound((r) => ({
                                      ...r,
                                      benchHeightMeters: preset.val,
                                    }))
                                  }
                                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-200 border border-slate-700 cursor-pointer"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setStage('project_setup')}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    ← Back to Locations
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    {workflowMode === 'field_mapping' && (
                      <button
                        type="button"
                        onClick={() => setStage('field_canvas')}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs border border-emerald-500/40 cursor-pointer"
                      >
                        Skip Field Camera → Face Canvas
                      </button>
                    )}
                    <button
                      onClick={() => setStage('camera_prompt')}
                      className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                    >
                      {workflowMode === 'field_mapping'
                        ? 'Save Round & Open Field Camera →'
                        : `Save Round Details & Upload ${isVerticalShaftMode ? 'Shaft' : '4'} Photos →`}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-400">
                      {mappingDomain === 'BENCH'
                        ? 'Bench Mapping Station & Bench Geometry Details'
                        : mappingDomain === 'TRENCH'
                        ? 'Trench Mapping Station & 3-Wall Log Geometry Details'
                        : mappingDomain === 'ROCK_SURFACE'
                        ? 'Rock Surface Station & Exposure Geometry Details'
                        : 'Slope Mapping Station & Cut / Natural Slope Details'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Sector: <strong>{surfaceParams.benchNumberLabel}</strong> (
                      {mappingDomain === 'BENCH'
                        ? `Hb = ${surfaceParams.benchHeightMeters}m · Berm Wb = ${surfaceParams.bermWidthMeters}m · Exposure = ${surfaceParams.exposureLengthMeters}m`
                        : mappingDomain === 'TRENCH'
                        ? `Dt = ${surfaceParams.trenchDepthMeters}m · Bottom Wt = ${surfaceParams.trenchWidthMeters}m · Log Span = ${surfaceParams.exposureLengthMeters}m`
                        : mappingDomain === 'SLOPE'
                        ? `Hs = ${surfaceParams.slopeHeightMeters}m · Angle = ${surfaceParams.overallSlopeAngleDeg}° · Sector Span = ${surfaceParams.exposureLengthMeters}m`
                        : `Wr = ${surfaceParams.rockExposureWidthMeters || surfaceParams.exposureLengthMeters}m · Hr = ${surfaceParams.rockExposureHeightMeters || surfaceParams.benchHeightMeters}m`}
                      )
                    </p>
                  </div>
                  {surfaceSmrAnalysis && (
                    <div className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-mono text-amber-300 font-bold">
                      Romana SMR: {surfaceSmrAnalysis.governingSmrScore} (Class{' '}
                      {surfaceSmrAnalysis.governingSmrClass} — {surfaceSmrAnalysis.stabilityLabel})
                    </div>
                  )}
                </div>

                {/* Row 1: Station From, Mapped Span (m), Station To, Sector/Location ID */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {domainPanelMap.stationPrefix} From (m)
                    </label>
                    <input
                      type="text"
                      value={activeRound.chainageFrom}
                      onChange={(e) =>
                        handleUpdateChainageAndPull(e.target.value, activeRound.pullLengthMeters)
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-amber-400 mb-1">
                      {domainPanelMap.roundLengthLabel}
                    </label>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      max={200}
                      value={
                        mappingDomain === 'TRENCH'
                          ? activeRound.pullLengthMeters
                          : mappingDomain === 'ROCK_SURFACE'
                          ? surfaceParams.rockExposureWidthMeters
                          : surfaceParams.exposureLengthMeters
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          const nextSurf = {
                            ...surfaceParams,
                            ...(mappingDomain === 'ROCK_SURFACE'
                              ? { rockExposureWidthMeters: '' as unknown as number }
                              : { exposureLengthMeters: '' as unknown as number }),
                          };
                          setSurfaceParams(nextSurf);
                          return;
                        }
                        const val = parseFloat(raw);
                        if (!Number.isFinite(val)) return;
                        handleUpdateChainageAndPull(activeRound.chainageFrom, val);
                        const nextSurf = {
                          ...surfaceParams,
                          exposureLengthMeters: val,
                          ...(mappingDomain === 'ROCK_SURFACE'
                            ? { rockExposureWidthMeters: val }
                            : {}),
                        };
                        setSurfaceParams(nextSurf);
                        saveSurfaceGeometryParameters(nextSurf);
                      }}
                      onBlur={(e) => {
                        const val = Math.max(0.5, parseFloat(e.target.value) || 10);
                        handleUpdateChainageAndPull(activeRound.chainageFrom, val);
                        const nextSurf = {
                          ...surfaceParams,
                          exposureLengthMeters: val,
                          ...(mappingDomain === 'ROCK_SURFACE'
                            ? { rockExposureWidthMeters: val }
                            : {}),
                        };
                        setSurfaceParams(nextSurf);
                        saveSurfaceGeometryParameters(nextSurf);
                      }}
                      className="w-full bg-amber-500/10 border-2 border-amber-400 rounded-lg px-3 py-2 text-sm font-mono font-black text-amber-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {domainPanelMap.stationPrefix} To (m)
                    </label>
                    <input
                      type="text"
                      value={activeRound.chainageTo}
                      onChange={(e) =>
                        updateActiveRound((r) => ({ ...r, chainageTo: e.target.value }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-emerald-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {mappingDomain === 'BENCH'
                        ? 'Bench ID & Level / RL'
                        : mappingDomain === 'TRENCH'
                        ? 'Trench ID & Reference'
                        : mappingDomain === 'ROCK_SURFACE'
                        ? 'Exposure Reference ID'
                        : 'Slope Cut / Sector ID'}
                    </label>
                    <input
                      type="text"
                      value={surfaceParams.benchNumberLabel}
                      onChange={(e) => {
                        const next = { ...surfaceParams, benchNumberLabel: e.target.value };
                        setSurfaceParams(next);
                        saveSurfaceGeometryParameters(next);
                        updateActiveRound((r) => ({
                          ...r,
                          chainageOfLastSupport: e.target.value,
                        }));
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-cyan-300"
                    />
                  </div>
                </div>

                {/* Row 2: Dedicated Bench / Trench / Slope Geometry Parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 bg-slate-950/80 border border-amber-500/30 rounded-xl p-3">
                  {mappingDomain === 'BENCH' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Bench Height Hb (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.benchHeightMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              benchHeightMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              benchHeightMeters: Math.max(0.5, parseFloat(e.target.value) || 10),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Berm Width Wb (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.bermWidthMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              bermWidthMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              bermWidthMeters: Math.max(0.5, parseFloat(e.target.value) || 5),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          Crest Elevation RL (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.crestElevationRl}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              crestElevationRl:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              crestElevationRl: Number.isFinite(parseFloat(e.target.value))
                                ? parseFloat(e.target.value)
                                : 280,
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          Toe Elevation RL (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.toeElevationRl}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              toeElevationRl:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              toeElevationRl: Number.isFinite(parseFloat(e.target.value))
                                ? parseFloat(e.target.value)
                                : 270,
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-cyan-300"
                        />
                      </div>
                    </>
                  )}

                  {mappingDomain === 'TRENCH' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Trench Depth Dt (m)
                        </label>
                        <input
                          type="number"
                          step="0.2"
                          value={surfaceParams.trenchDepthMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              trenchDepthMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              trenchDepthMeters: Math.max(0.5, parseFloat(e.target.value) || 2.5),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Trench Width Wt (m)
                        </label>
                        <input
                          type="number"
                          step="0.2"
                          value={surfaceParams.trenchWidthMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              trenchWidthMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              trenchWidthMeters: Math.max(0.5, parseFloat(e.target.value) || 2.0),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          Soil / Overburden (m)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={surfaceParams.overburdenThicknessMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              overburdenThicknessMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              overburdenThicknessMeters: Math.max(
                                0,
                                Number.isFinite(parseFloat(e.target.value))
                                  ? parseFloat(e.target.value)
                                  : 0.5
                              ),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          Floor Invert RL (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.toeElevationRl}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              toeElevationRl:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              toeElevationRl: Number.isFinite(parseFloat(e.target.value))
                                ? parseFloat(e.target.value)
                                : 245,
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-cyan-300"
                        />
                      </div>
                    </>
                  )}

                  {mappingDomain === 'SLOPE' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Overall Slope Height Hs (m)
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={surfaceParams.slopeHeightMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              slopeHeightMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              slopeHeightMeters: Math.max(1.0, parseFloat(e.target.value) || 20),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Overall Slope Angle (°)
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={surfaceParams.overallSlopeAngleDeg}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              overallSlopeAngleDeg:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              overallSlopeAngleDeg: Math.max(5, Math.min(90, parseFloat(e.target.value) || 55)),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          No. of Catch Berms
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={surfaceParams.numberOfBenches}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              numberOfBenches:
                                raw === ''
                                  ? ('' as unknown as number)
                                  : Math.max(1, parseInt(raw, 10) || 1),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseInt(raw, 10))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              numberOfBenches: Math.max(1, parseInt(e.target.value, 10) || 1),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-emerald-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          Catch Berm Width (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.bermWidthMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              bermWidthMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              bermWidthMeters: Math.max(0.5, parseFloat(e.target.value) || 4),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-cyan-300"
                        />
                      </div>
                    </>
                  )}

                  {mappingDomain === 'ROCK_SURFACE' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Rock Exposure Width Wr (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.rockExposureWidthMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              rockExposureWidthMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                              ...(raw !== '' && Number.isFinite(parseFloat(raw))
                                ? { exposureLengthMeters: parseFloat(raw) }
                                : {}),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              handleUpdateChainageAndPull(activeRound.chainageFrom, parseFloat(raw));
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const val = Math.max(1.0, parseFloat(e.target.value) || 12);
                            const next = {
                              ...surfaceParams,
                              rockExposureWidthMeters: val,
                              exposureLengthMeters: val,
                            };
                            setSurfaceParams(next);
                            handleUpdateChainageAndPull(activeRound.chainageFrom, val);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-amber-300 mb-1">
                          Rock Exposure Height Hr (m)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={surfaceParams.rockExposureHeightMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const next = {
                              ...surfaceParams,
                              rockExposureHeightMeters:
                                raw === '' ? ('' as unknown as number) : parseFloat(raw),
                            };
                            setSurfaceParams(next);
                            if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                              saveSurfaceGeometryParameters(next);
                            }
                          }}
                          onBlur={(e) => {
                            const next = {
                              ...surfaceParams,
                              rockExposureHeightMeters: Math.max(1.0, parseFloat(e.target.value) || 8),
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-emerald-300 mb-1">
                          Active Canvas Panels (1-Panel vs Multi-Panel)
                        </label>
                        <select
                          value={
                            surfaceParams.rockSurfaceSinglePanelOnly ||
                            surfaceParams.rockSurfaceLayoutMode === 'SINGLE_PANEL' ||
                            surfaceParams.rockSurfaceLayout === 'SINGLE_PANEL'
                              ? 'single'
                              : 'multi'
                          }
                          onChange={(e) => {
                            const isSingle = e.target.value === 'single';
                            const next: SurfaceGeometryParameters = {
                              ...surfaceParams,
                              rockSurfaceSinglePanelOnly: isSingle,
                              rockSurfaceLayoutMode: isSingle ? 'SINGLE_PANEL' : 'MULTI_PANEL',
                              rockSurfaceLayout: isSingle ? 'SINGLE_PANEL' : 'MULTI_PANEL',
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                            if (isSingle && activePanel !== 'face') {
                              setActivePanel('face');
                            }
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-emerald-300"
                        >
                          <option value="single">1-Panel Rock Surface Window Only</option>
                          <option value="multi">
                            Multi-Panel Rock Exposure (Main Window + Overhang/Ledge + Flanks)
                          </option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-cyan-300 mb-1">
                          Outcrop Graph Paper Scale (1 cm Major Box = X Meters)
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[0.5, 1, 2, 5, 10].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                const next: SurfaceGeometryParameters = {
                                  ...surfaceParams,
                                  outcropGraphCmScaleMeters: preset,
                                };
                                setSurfaceParams(next);
                                saveSurfaceGeometryParameters(next);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                                (surfaceParams.outcropGraphCmScaleMeters || 1) === preset
                                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                              }`}
                            >
                              1cm = {preset}m
                            </button>
                          ))}
                          <input
                            type="number"
                            min={0.1}
                            step={0.5}
                            value={surfaceParams.outcropGraphCmScaleMeters ?? 1}
                            onChange={(e) => {
                              const val = Math.max(0.1, parseFloat(e.target.value) || 1);
                              const next: SurfaceGeometryParameters = {
                                ...surfaceParams,
                                outcropGraphCmScaleMeters: val,
                              };
                              setSurfaceParams(next);
                              saveSurfaceGeometryParameters(next);
                            }}
                            className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-cyan-300"
                            title="Custom meters per 1 cm graph square"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Row 3: Date & Time, Surface Excavation Method (F4), Face Dip Direction & Dip Angle, Surface Configuration */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Date &amp; Time of Mapping
                    </label>
                    <input
                      type="datetime-local"
                      value={activeRound.dateAndTimeOfExcavation}
                      onChange={(e) =>
                        updateActiveRound((r) => ({
                          ...r,
                          dateAndTimeOfExcavation: e.target.value,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {domainPanelMap.domainTitle.replace(' Mapping', '')} Method (Romana F4)
                    </label>
                    <select
                      value={surfaceParams.excavationMethod}
                      onChange={(e) => {
                        const method = e.target
                          .value as SurfaceGeometryParameters['excavationMethod'];
                        const next = { ...surfaceParams, excavationMethod: method };
                        setSurfaceParams(next);
                        saveSurfaceGeometryParameters(next);
                        updateActiveRound((r) => ({ ...r, modeOfExcavation: method }));
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      {getDomainExcavationMethodOptions(mappingDomain).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-amber-400 mb-1">
                      {mappingDomain === 'TRENCH'
                        ? 'Trench Axis Azimuth / Wall Dip (°)'
                        : 'Face Dip Direction / Angle (°)'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={360}
                        value={surfaceParams.faceDipDirectionDeg}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setSurfaceParams({
                              ...surfaceParams,
                              faceDipDirectionDeg: '' as unknown as number,
                            });
                            return;
                          }
                          const dir = parseFloat(raw);
                          if (!Number.isFinite(dir)) return;
                          const next = { ...surfaceParams, faceDipDirectionDeg: dir };
                          setSurfaceParams(next);
                          saveSurfaceGeometryParameters(next);
                          updateActiveRound((r) => ({
                            ...r,
                            tunnelDriveDirection: dir,
                          }));
                        }}
                        onBlur={(e) => {
                          const parsed = parseFloat(e.target.value);
                          const dir = Number.isFinite(parsed)
                            ? ((parsed % 360) + 360) % 360
                            : 120;
                          const next = { ...surfaceParams, faceDipDirectionDeg: dir };
                          setSurfaceParams(next);
                          saveSurfaceGeometryParameters(next);
                          updateActiveRound((r) => ({
                            ...r,
                            tunnelDriveDirection: dir,
                          }));
                        }}
                        className="w-1/2 bg-slate-950 border border-amber-500/50 rounded-lg px-2.5 py-2 text-sm font-mono font-bold text-amber-300"
                        title="Face Dip Direction (0°–360°)"
                      />
                      <input
                        type="number"
                        min={15}
                        max={90}
                        value={surfaceParams.faceDipAngleDeg}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const next = {
                            ...surfaceParams,
                            faceDipAngleDeg:
                              raw === '' ? ('' as unknown as number) : parseFloat(raw),
                          };
                          setSurfaceParams(next);
                          if (raw !== '' && Number.isFinite(parseFloat(raw))) {
                            saveSurfaceGeometryParameters(next);
                          }
                        }}
                        onBlur={(e) => {
                          const dip = Math.max(15, Math.min(90, parseFloat(e.target.value) || 75));
                          const next = { ...surfaceParams, faceDipAngleDeg: dip };
                          setSurfaceParams(next);
                          saveSurfaceGeometryParameters(next);
                        }}
                        className="w-1/2 bg-slate-950 border border-amber-500/50 rounded-lg px-2.5 py-2 text-sm font-mono font-bold text-cyan-300"
                        title="Face / Batter Dip Angle (°)"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {mappingDomain === 'BENCH'
                        ? 'Bench Layout Configuration'
                        : mappingDomain === 'TRENCH'
                        ? 'Trench Logging Layout'
                        : mappingDomain === 'ROCK_SURFACE'
                        ? 'Rock Surface Exposure Type'
                        : 'Slope Profile Configuration'}
                    </label>
                    <select
                      value={activeRound.excavationApproach}
                      onChange={(e) =>
                        updateActiveRound((r) => ({ ...r, excavationApproach: e.target.value }))
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      {(mappingDomain === 'BENCH'
                        ? [
                            'Single Bench Face & Catch Berm',
                            'Double Bench Stack (Multi-Berm)',
                            'Quarry Production Bench',
                            'Haul Road Cut Bench',
                            'Final Pit Wall Batter & Berm',
                          ]
                        : mappingDomain === 'TRENCH'
                        ? [
                            'Unrolled 3-Panel Log (Left Wall + Floor + Right Wall)',
                            'Vertical Shear / Fault Investigation Trench',
                            'Foundation Cut & Key Trench',
                            'Stepped / Benched Deep Trench',
                          ]
                        : mappingDomain === 'ROCK_SURFACE'
                        ? [
                            'Natural Outcrop Window Mapping',
                            'Foundation Bedrock Exposure',
                            'Quarry / Road Cut Rock Face',
                            'Abutment / Spillway Rock Exposure',
                          ]
                        : [
                            'Engineered Cut Slope with Catch Berms',
                            'Natural Hill / Valley Rock Slope',
                            'Portal / Dam Abutment Cut Slope',
                            'Highway / Railway Rock Cut Batter',
                          ]
                      ).map((ap) => (
                        <option key={ap} value={ap}>
                          {ap}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setStage('project_setup')}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    ← Back to {domainPanelMap.domainTitle} Sectors
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    {workflowMode === 'field_mapping' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleApplySurfaceDimensionsToLocation();
                            setStage('field_canvas');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs border border-emerald-500/40 cursor-pointer"
                        >
                          Skip Field Camera → Canvas
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleApplySurfaceDimensionsToLocation();
                            setCameraViewTab('live_camera');
                            setStage('camera_prompt');
                          }}
                          className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer flex items-center gap-2"
                        >
                          <span>
                            {`Save ${domainPanelMap.domainTitle.replace(' Mapping', '')} Station & Open Field Camera →`}
                          </span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleApplySurfaceDimensionsToLocation();
                          setStage('camera_prompt');
                        }}
                        className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer flex items-center gap-2"
                      >
                        <span>
                          {`Save ${domainPanelMap.domainTitle.replace(' Mapping', '')} Station & Upload Photos →`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== STAGE 3: FIELD CAMERA & PHOTO UPLOAD ==================== */}
      {stage === 'camera_prompt' &&
        activeRound &&
        activeProject &&
        activeLocation &&
        (cameraViewTab === 'upload_grid' ? (
          <FieldFourPhotoUploadStage
            activeProject={activeProject}
            activeLocation={activeLocation}
            activeRound={activeRound}
            mappingDomain={mappingDomain}
            onUpdateRound={updateActiveRound}
            onBackToRoundDetails={() => setStage('excavation_round')}
            onProceedToPhotoFit={() => setStage('photo_fit')}
            onSwitchToLiveCamera={() => setCameraViewTab('live_camera')}
          />
        ) : (
          <FieldInBuiltCameraStage
            activeProject={activeProject}
            activeLocation={activeLocation}
            activeRound={activeRound}
            mappingDomain={mappingDomain}
            workflowMode={workflowMode}
            onUpdateRound={updateActiveRound}
            onBackToRoundDetails={() => setStage('excavation_round')}
            onSkipOrProceedToCanvas={() =>
              workflowMode === 'photo_mapping'
                ? setStage('photo_fit')
                : setStage('field_canvas')
            }
            onProceedToPhotoFit={() => setStage('photo_fit')}
            onSwitchToUploadGrid={() => setCameraViewTab('upload_grid')}
          />
        ))}

      {/* ==================== STAGE 4: INTERACTIVE PHOTO FIT TO SHAPE & SIZE (PHOTOGRAMMETRY ONLY) ==================== */}
      {stage === 'photo_fit' &&
        workflowMode === 'photo_mapping' &&
        activeRound &&
        activeProject &&
        activeLocation && (
          <FieldPhotoFitStage
            activeLocation={activeLocation}
            activeRound={activeRound}
            mappingDomain={mappingDomain}
            onUpdateRound={updateActiveRound}
            onBackToUpload={() => setStage('camera_prompt')}
            onProceedToFaceCanvas={() => setStage('field_canvas')}
          />
        )}

      {/* ==================== STAGE 4 (FACE CANVAS) & STAGE 5 (GROUP JOINTS ON FULL 4-PANEL CANVAS) ==================== */}
      {(stage === 'field_canvas' || stage === 'joint_grouping') &&
        activeProject &&
        activeLocation &&
        activeRound && (
        <div
          ref={workspaceColumnsRef}
          className={`${
            isDualTracerInspectorSplit
              ? 'flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-1.5 p-1 overflow-y-auto md:overflow-hidden bg-transparent'
              : 'flex-1 min-h-0 flex items-stretch p-1 overflow-hidden bg-transparent'
          } ${draggingSidebarSide ? 'select-none' : ''}`}
        >
          {/* DUAL-WINDOW SPLIT LEFT HALF (50%): Embedded 3D Plane + Unrolled 2D Strip-Log Projection Inspector */}
          {isDualTracerInspectorSplit && activeTunnelSpatialGeometry && (
            <div className="min-w-0 min-h-[360px] md:min-h-0 h-full flex flex-col overflow-hidden">
              <NatmJoint3DInspectorModal
                isOpen={true}
                embeddedSplitMode={true}
                activeToolMode={activeTool === '4_dip_surface' ? '4_dip_surface' : '3_joint_trace'}
                onClose={() => setActiveTool('1_lithology')}
                activeJoint={
                  (activeRound.jointTraces.find(
                    (t) => !t.isProjectedCut && t.id === (selectedTraceId || inspectedJointId)
                  ) ||
                    activeRound.jointTraces.find((t) => !t.isProjectedCut) ||
                    null) as FieldJointTrace | null
                }
                allRoundJoints={activeRound.jointTraces}
                activeDipSurface={
                  activeRound.dipPlaneSurfaces.find(
                    (d) => d.id === (selectedDipSurfaceId || inspectedDipSurfaceId)
                  ) ||
                  activeRound.dipPlaneSurfaces[activeRound.dipPlaneSurfaces.length - 1] ||
                  null
                }
                allRoundDipSurfaces={activeRound.dipPlaneSurfaces}
                initialInspectTargetType={
                  activeTool === '4_dip_surface' ? 'dip_surface' : inspectTargetType
                }
                tunnelGeometry={activeTunnelSpatialGeometry}
                externalDipDirection={liveDipDirection}
                externalDipAmount={liveDipAmount}
                externalCrownDipSign={liveCrownSign}
                onLiveOrientationChange={handleSplitLiveOrientationChange}
                onSelectInspectTarget={(tType, id) => {
                  setInspectTargetType(tType);
                  if (tType === 'dip_surface') {
                    setSelectedDipSurfaceId(id);
                    setSelectedTraceId(null);
                    setInspectedDipSurfaceId(id);
                    const ds = activeRound.dipPlaneSurfaces.find((d) => d.id === id);
                    if (ds) {
                      setLiveDipDirection(ds.dipDirection);
                      setLiveDipAmount(ds.dipAmount);
                      if (ds.crownDipSign) setLiveCrownSign(ds.crownDipSign);
                    }
                  } else {
                    setSelectedTraceId(id);
                    setSelectedDipSurfaceId(null);
                    setInspectedJointId(id);
                    const tr = activeRound.jointTraces.find((t) => t.id === id);
                    if (tr) {
                      setLiveDipDirection(tr.dipDirection);
                      setLiveDipAmount(tr.dipAmount);
                      if (tr.crownDipSign) setLiveCrownSign(tr.crownDipSign);
                    }
                  }
                }}
                onReflectProjectedCuts={handleReflectProjectedCuts}
                freePlaneState={activeTool === '3_joint_trace' ? freePlaneDraft : null}
                onUpdateFreePlane={handleUpdateFreePlane}
                onCommitFreePlane={handleCommitFreePlaneToCanvas}
                onCancelFreePlane={handleCancelFreePlane}
                freePlaneStatusNotice={freePlaneNotice}
                onSaveJoint={(updated) => {
                  updateActiveRound((r) => {
                    const clampedPts = (updated.points || []).map((pt) =>
                      clampPointToFieldPanelOutline(pt, updated.panel, activeLocation, r)
                    );
                    const metricPoints = computePhysicalMetricPoints(
                      clampedPts,
                      updated.panel,
                      activeLocation,
                      r
                    );
                    const syncedJoint: FieldJointTrace = {
                      ...updated,
                      points: clampedPts,
                      metricPoints,
                    };
                    return {
                      ...r,
                      jointTraces: r.jointTraces.map((t) =>
                        t.id === updated.id ? syncedJoint : t
                      ),
                    };
                  });
                  setLiveDipDirection(updated.dipDirection);
                  setLiveDipAmount(updated.dipAmount);
                  if (updated.crownDipSign) setLiveCrownSign(updated.crownDipSign);
                }}
                onSaveDipSurface={(updatedDipSurf) => {
                  updateActiveRound((r) => ({
                    ...r,
                    dipPlaneSurfaces: r.dipPlaneSurfaces.map((d) =>
                      d.id === updatedDipSurf.id ? updatedDipSurf : d
                    ),
                  }));
                  setLiveDipDirection(updatedDipSurf.dipDirection);
                  setLiveDipAmount(updatedDipSurf.dipAmount);
                  if (updatedDipSurf.crownDipSign) setLiveCrownSign(updatedDipSurf.crownDipSign);
                }}
              />
            </div>
          )}

          {/* LEFT COLUMN: Collapsible Rectangular Strip when collapsed | Left Tool Inspector (Hidden in 50/50 Dual Split Mode) */}
          {!isDualTracerInspectorSplit && (leftSidebarCollapsed ? (
            !isPortraitMobileViewport && !isMobileFullScreenCanvas ? (
              <button
                type="button"
                onPointerDown={(e) => startSidebarDrag('left', e)}
                className="w-8 sm:w-9 shrink-0 min-h-0 h-full bg-slate-900/95 hover:bg-slate-800 border-2 border-amber-500/60 rounded-xl flex flex-col items-center justify-between py-3 px-1 cursor-ew-resize touch-none shadow-lg group transition-colors"
                title="Tap or drag right to expand Left Tool Inspector Sidebar"
              >
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px]">
                  ▶
                </span>
                <span
                  className="text-[10px] font-black uppercase tracking-widest text-amber-300 group-hover:text-white select-none"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  TOOL INSPECTOR • DRAG OR TAP TO EXPAND
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              </button>
            ) : null
          ) : (
          <div
            style={
              isPortraitMobileViewport
                ? {
                    height: mobileBottomSheetSnap === 'expanded' ? '80dvh' : '48dvh',
                    width: '100%',
                  }
                : {
                    width: `${
                      isCompactMobileViewport
                        ? Math.min(leftSidebarWidth, Math.floor(viewportDims.w * 0.36))
                        : leftSidebarWidth
                    }px`,
                  }
            }
            className={
              isPortraitMobileViewport
                ? 'fixed inset-x-0 bottom-0 z-[95] bg-slate-950/98 border-t-2 border-amber-500/80 rounded-t-2xl p-2.5 flex flex-col justify-between overflow-hidden shadow-[0_-16px_48px_rgba(0,0,0,0.85)] safe-area-inset-box'
                : 'shrink-0 min-h-0 h-full bg-slate-900/95 border border-slate-800 rounded-xl p-1.5 flex flex-col justify-between overflow-hidden'
            }
          >
            {/* Collapse / Drag-Resize Left Sidebar / Mobile Bottom Sheet Header Bar */}
            <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-800 shrink-0 gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 truncate flex items-center gap-1">
                <span>🛠 {stage === 'joint_grouping' ? 'Joint Sets Palette' : 'Tool Inspector'}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {isPortraitMobileViewport && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleMobileRightDrawer(true)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 font-black text-[9.5px] border border-cyan-500/40 cursor-pointer"
                    >
                      🧭 Params →
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMobileBottomSheetSnap((s) => (s === 'expanded' ? 'half' : 'expanded'))
                      }
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-200 font-black text-[9.5px] border border-slate-700 flex items-center gap-0.5 cursor-pointer"
                    >
                      {mobileBottomSheetSnap === 'expanded' ? (
                        <>
                          <ChevronDown className="w-3 h-3" />
                          <span>Half</span>
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3 h-3" />
                          <span>Full</span>
                        </>
                      )}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLeftSidebarCollapsed(true)}
                  className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-black text-[9.5px] flex items-center gap-0.5 cursor-pointer border border-amber-500/50"
                  title="Close / Shrink Left Tool Inspector"
                >
                  <span>{isPortraitMobileViewport ? '✕ Close' : '◀ Shrink'}</span>
                </button>
              </div>
            </div>
            {stage === 'joint_grouping' ? (
              <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-2 pr-0.5">
                <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl p-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    5. Group Joints ({isVerticalShaftMode ? 'All Shaft Surfaces' : 'All 4 Panels'})
                  </div>
                  <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                    1. Choose a Joint Set below (`J1`–`J5`, `J-Bedding`, `J-Random`).
                    <br />
                    2. Tap any Joint Trace or Dip Surface on{' '}
                    <strong>{domainPanelMap.face.shortLabel}</strong>,{' '}
                    <strong>{domainPanelMap.leftWall.shortLabel}</strong>,{' '}
                    <strong>{domainPanelMap.crown.shortLabel}</strong>,{' '}
                    {isVerticalShaftMode && domainPanelMap.shaftSn ? (
                      <>
                        <strong>{domainPanelMap.rightWall.shortLabel}</strong>, or{' '}
                        <strong>{domainPanelMap.shaftSn.shortLabel}</strong>
                      </>
                    ) : (
                      <>
                        or <strong>{domainPanelMap.rightWall.shortLabel}</strong>
                      </>
                    )}{' '}
                    to group it!
                  </p>
                </div>

                {/* One-Click Auto-Group & Reset Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      pushUndoSnapshot();
                      updateActiveRound((r) => {
                        const allItems = [
                          ...r.jointTraces.map((t) => ({
                            id: t.id,
                            dir: t.dipDirection,
                            dip: t.dipAmount,
                          })),
                          ...r.dipPlaneSurfaces.map((d) => ({
                            id: d.id,
                            dir: d.dipDirection,
                            dip: d.dipAmount,
                          })),
                        ];
                        const clusters: { setId: FieldJointSetId; dir: number; dip: number }[] = [];
                        const candidateSets: FieldJointSetId[] = [
                          'J1',
                          'J2',
                          'J3',
                          'J4',
                          'J5',
                          'JR1',
                          'JR2',
                        ];
                        const assignedMap: Record<string, FieldJointSetId> = {};
                        for (const it of allItems) {
                          let matched: FieldJointSetId | null = null;
                          for (const c of clusters) {
                            const rawDiff = Math.abs(it.dir - c.dir) % 360;
                            const dirDiff = rawDiff > 180 ? 360 - rawDiff : rawDiff;
                            const dipDiff = Math.abs(it.dip - c.dip);
                            if (dirDiff <= 28 && dipDiff <= 22) {
                              matched = c.setId;
                              break;
                            }
                          }
                          if (!matched) {
                            const idx = Math.min(clusters.length, candidateSets.length - 1);
                            matched = candidateSets[idx];
                            if (clusters.length < candidateSets.length) {
                              clusters.push({ setId: matched, dir: it.dir, dip: it.dip });
                            }
                          }
                          assignedMap[it.id] = matched;
                        }
                        return {
                          ...r,
                          jointTraces: r.jointTraces.map((t) => ({
                            ...t,
                            setId: assignedMap[t.id] || 'J1',
                            label: assignedMap[t.id] || 'J1',
                          })),
                          dipPlaneSurfaces: r.dipPlaneSurfaces.map((d) => ({
                            ...d,
                            setId: assignedMap[d.id] || 'J1',
                          })),
                        };
                      });
                    }}
                    className="py-1.5 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10.5px] flex items-center justify-center gap-1 shadow cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Auto-Group Sets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      pushUndoSnapshot();
                      updateActiveRound((r) => ({
                        ...r,
                        jointTraces: r.jointTraces.map((t) => ({
                          ...t,
                          setId: 'unassigned',
                          label: 'J',
                        })),
                        dipPlaneSurfaces: r.dipPlaneSurfaces.map((d) => ({
                          ...d,
                          setId: 'unassigned',
                        })),
                      }));
                    }}
                    className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 font-bold text-[10.5px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 shrink-0" />
                    <span>Reset All to J</span>
                  </button>
                </div>

                {/* Joint Set Palette Buttons */}
                <div className="space-y-1">
                  {(
                    [
                      'J1',
                      'J2',
                      'J3',
                      'J4',
                      'J5',
                      'J-Bedding',
                      'J-Random',
                      'JR1',
                      'JR2',
                      'unassigned',
                    ] as FieldJointGroupingId[]
                  ).map((setKey) => {
                    const meta = FIELD_JOINT_GROUP_COLORS[setKey];
                    const isSel = activeGroupingSet === setKey;
                    const count =
                      activeRound.jointTraces.filter((t) => (t.setId || 'unassigned') === setKey)
                        .length +
                      activeRound.dipPlaneSurfaces.filter(
                        (d) => (d.setId || 'unassigned') === setKey
                      ).length;
                    const setRec =
                      setKey !== 'unassigned' ? activeRound.discontinuitySets[setKey] : null;

                    return (
                      <button
                        key={setKey}
                        type="button"
                        onClick={() => setActiveGroupingSet(setKey)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isSel
                            ? 'bg-slate-800 border-amber-400 ring-1 ring-amber-400/50 shadow'
                            : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
                            style={{ backgroundColor: meta.stroke }}
                          />
                          <div className="truncate">
                            <div className="text-xs font-black text-white leading-tight">
                              {meta.label}
                            </div>
                            {setRec && count > 0 && (
                              <div className="text-[10px] font-mono text-amber-300">
                                {String(setRec.dipDirectionFrom).padStart(3, '0')}°–
                                {String(setRec.dipDirectionTo).padStart(3, '0')}° /{' '}
                                {setRec.dipAmountFrom}°–{setRec.dipAmountTo}°
                              </div>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black shrink-0 ${
                            count > 0
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 text-slate-500'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
            <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-2 pr-0.5">
              {/* ==================== LEFT INSPECTOR: TOOL 1 ROCK LITHOLOGY CATALOG & SEARCH ==================== */}
              {activeTool === '1_lithology' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                      1. Choose Rock Lithology
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOtherRockSearch(!showOtherRockSearch)}
                      className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 text-[9.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Search className="w-3 h-3" />
                      Search
                    </button>
                  </div>

                  {/* 4 Drawing Tools: Pencil, Brush, Spline, Polyline */}
                  {renderFeatureDrawSubToolSelector()}

                  {/* Search & Location Suggestion Box */}
                  {showOtherRockSearch && (
                    <div className="bg-slate-950 border border-amber-500/50 rounded-xl p-2 space-y-1.5">
                      <input
                        type="text"
                        value={rockSearchQuery}
                        onChange={(e) => setRockSearchQuery(e.target.value)}
                        placeholder="Type rock name (e.g. Migmatite...)"
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        autoFocus
                      />
                      {rockSearchQuery.trim().length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleChooseOrRememberRock(rockSearchQuery.trim())}
                          className="w-full py-1 px-2 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          Use &amp; Remember "{rockSearchQuery.trim()}"
                        </button>
                      )}
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                        {filteredRockSuggestions.slice(0, 14).map((sug) => (
                          <button
                            key={sug.name}
                            type="button"
                            onClick={() =>
                              handleChooseOrRememberRock(
                                sug.name,
                                sug.code,
                                sug.patternId,
                                sug.category
                              )
                            }
                            className="w-full text-left px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-[11px] cursor-pointer"
                          >
                            <span className="font-bold text-white truncate">{sug.name}</span>
                            <span className="font-mono text-[9.5px] text-amber-400 font-bold">
                              {sug.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Remembered Location Rocks */}
                  {rememberedRocksList.length > 0 && (
                    <div className="bg-slate-950 border border-emerald-500/30 rounded-lg p-1.5">
                      <div className="text-[9.5px] font-bold uppercase text-emerald-400 mb-1 flex items-center gap-1">
                        <BookmarkCheck className="w-3 h-3" />
                        Remembered Location Rocks
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {rememberedRocksList.map((rem) => (
                          <button
                            key={rem.id}
                            type="button"
                            onClick={() => setSelectedRockType(rem.id)}
                            className={`px-1.5 py-1 rounded text-left text-[10.5px] font-bold border truncate cursor-pointer ${
                              selectedRockType === rem.id
                                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                                : 'bg-slate-900 text-emerald-200 border-slate-800'
                            }`}
                          >
                            {rem.name} ({rem.code})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Main Geological Rock Types Grid */}
                  <div className="grid grid-cols-2 gap-1">
                    {FIELD_LITHOLOGY_CATALOG.map((rock) => {
                      const isSel = selectedRockType === rock.id;
                      const customHex = (activeRound.rockCustomColors || {})[rock.id];
                      return (
                        <button
                          key={rock.id}
                          type="button"
                          onClick={() => {
                            setSelectedRockType(rock.id);
                            if (customHex) {
                              setActiveColorFamilyId(resolveLithologyFamilyForHex(customHex));
                            }
                          }}
                          className={`p-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                            isSel
                              ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                              : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold truncate flex items-center gap-1.5">
                              <FieldLithologyPatternPreviewSvg
                                patternId={rock.patternId}
                                colorTint={customHex || rock.colorTint}
                                colorMode={activeRound.reportColorMode ?? 'color'}
                              />
                              <span className="truncate">{rock.name}</span>
                            </span>
                            <span
                              className={`text-[9.5px] font-mono px-1 rounded ${
                                isSel ? 'bg-slate-950 text-amber-300' : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {rock.code}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: TOOL 2 VEIN & FOLIATION BAND CATALOG ==================== */}
              {activeTool === '2_vein_foliation' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                      2. Vein &amp; Foliation Band
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOtherVeinSearch(!showOtherVeinSearch)}
                      className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 text-[9.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Search className="w-3 h-3" />
                      Search
                    </button>
                  </div>

                  {/* 4 Drawing Tools: Pencil, Brush, Spline, Polyline */}
                  {renderFeatureDrawSubToolSelector()}

                  {showOtherVeinSearch && (
                    <div className="bg-slate-950 border border-amber-500/50 rounded-xl p-2 space-y-1.5">
                      <input
                        type="text"
                        value={veinSearchQuery}
                        onChange={(e) => setVeinSearchQuery(e.target.value)}
                        placeholder="Type band (Calcite, Epidote, S2...)"
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        autoFocus
                      />
                      {veinSearchQuery.trim().length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleChooseOrRememberVeinBand(veinSearchQuery.trim())}
                          className="w-full py-1 px-2 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          Use &amp; Remember "{veinSearchQuery.trim()}"
                        </button>
                      )}
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                        {filteredVeinSuggestions.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() =>
                              handleChooseOrRememberVeinBand(
                                sug.name,
                                sug.code,
                                sug.patternId,
                                sug.category
                              )
                            }
                            className="w-full text-left px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-[11px] cursor-pointer"
                          >
                            <span className="font-bold text-white truncate">{sug.name}</span>
                            <span className="font-mono text-[9.5px] text-amber-400 font-bold">
                              {sug.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    {FIELD_VEIN_AND_FOLIATION_CATALOG.map((vf) => {
                      const isSel = selectedVeinRockId === vf.id;
                      return (
                        <button
                          key={vf.id}
                          type="button"
                          onClick={() => {
                            setSelectedVeinRockId(vf.id);
                            setVeinOrFoliationSubMode('vein_band');
                            const matching = activeRound.lithologyStrokes.filter(
                              (s) =>
                                s.panel === activePanel &&
                                (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                                s.rockType === vf.id
                            );
                            if (matching.length > 0) {
                              setSelectedVeinBandId(matching[matching.length - 1].id);
                            }
                          }}
                          className={`w-full text-left p-1.5 rounded-lg border transition-all flex items-center gap-2 cursor-pointer ${
                            isSel
                              ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                              : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <FieldVeinFoliationSymbolPreviewSvg
                            patternId={vf.patternId}
                            rockType={vf.id}
                            colorTint={vf.colorTint}
                            colorMode={activeRound.reportColorMode ?? 'color'}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between text-[11px] font-bold gap-1">
                              <span className="truncate">{vf.name}</span>
                              <span
                                className={`font-mono text-[9.5px] px-1 rounded shrink-0 ${
                                  isSel
                                    ? 'bg-slate-950 text-amber-300'
                                    : 'bg-slate-800 text-amber-400'
                                }`}
                              >
                                {vf.code}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: TOOL 3 JOINT TRACE PENCIL SIZE & MAPPED LIST ==================== */}
              {activeTool === '3_joint_trace' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                      3. Joint Trace
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleFreePlane}
                      className={`px-2 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 cursor-pointer transition-colors ${
                        freePlaneDraft.active
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                          : 'bg-slate-950 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/15'
                      }`}
                      title="Create a 3D Free Plane directly without drawing a joint trace first"
                    >
                      <Layers className="w-3 h-3 shrink-0" />
                      <span>{freePlaneDraft.active ? 'Free Plane ON' : 'Free Plane'}</span>
                    </button>
                  </div>
                  {/* 4 Drawing Tools: Pencil, Brush, Spline, Polyline */}
                  {renderFeatureDrawSubToolSelector()}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Joint Trace Pencil Size
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                        {jointPencilSizePx} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.5}
                      max={14}
                      step={0.5}
                      value={jointPencilSizePx}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setJointPencilSizePx(val);
                        if (selectedTraceId) {
                          updateActiveRound((r) => ({
                            ...r,
                            jointTraces: r.jointTraces.map((t) =>
                              t.id === selectedTraceId ? { ...t, strokeWidthPx: val } : t
                            ),
                          }));
                        }
                      }}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-5 gap-1">
                      {[2, 3.5, 5, 8, 12].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setJointPencilSizePx(sz);
                            if (selectedTraceId) {
                              updateActiveRound((r) => ({
                                ...r,
                                jointTraces: r.jointTraces.map((t) =>
                                  t.id === selectedTraceId ? { ...t, strokeWidthPx: sz } : t
                                ),
                              }));
                            }
                          }}
                          className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(jointPencilSizePx - sz) <= 0.4
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          }`}
                        >
                          {sz}px
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mapped Joint Traces on Active Panel */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                      <span>Mapped Joint Traces ({activePanel.replace('_', ' ')})</span>
                      <span className="font-mono text-amber-400">
                        {activeRound.jointTraces.filter((t) => t.panel === activePanel).length}
                      </span>
                    </div>
                    <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                      {activeRound.jointTraces
                        .filter((t) => t.panel === activePanel)
                        .map((tr, idx) => {
                          const isSel = selectedTraceId === tr.id;
                          return (
                            <div
                              key={tr.id}
                              onClick={() => {
                                setSelectedTraceId(tr.id);
                                setSelectedDipSurfaceId(null);
                                setLiveDipDirection(tr.dipDirection);
                                setLiveDipAmount(tr.dipAmount);
                              }}
                              className={`p-1.5 rounded-lg border text-[10.5px] flex items-center justify-between gap-1 cursor-pointer ${
                                isSel
                                  ? 'bg-slate-800 border-amber-400 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="font-bold">
                                #{idx + 1} • {tr.setId === 'unassigned' ? 'J' : tr.setId}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono font-bold ${
                                    tr.orientationMeasured !== false ? 'text-amber-300' : 'text-slate-400'
                                  }`}
                                >
                                  {tr.orientationMeasured !== false
                                    ? `${String(tr.dipDirection).padStart(3, '0')}°/${tr.dipAmount}°`
                                    : '--° / --°'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTraceId(tr.id);
                                    setInspectedJointId(tr.id);
                                    setIs3DJointInspectorOpen(true);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/30 text-[9px] font-bold cursor-pointer transition-all"
                                  title="Inspect joint in 3D"
                                >
                                  3D
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: TOOL 4 DIP PLANE SURFACE ==================== */}
              {activeTool === '4_dip_surface' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    4. Dip Plane Surface
                  </div>
                  {/* 4 Drawing Tools: Pencil, Brush, Spline, Polyline */}
                  {renderFeatureDrawSubToolSelector()}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-[10.5px] text-slate-300 space-y-1">
                    <div className="font-bold text-amber-300">
                      Dip Plane Surface ({activeDrawSubTool.toUpperCase()})
                    </div>
                    <p className="leading-snug text-slate-400">
                      Draw or paint the exposed dip plane boundary with Pencil, Brush, Spline, or Polyline. Traces starting/ending near the tunnel outline snap cleanly along the outline.
                    </p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                      <span>Mapped Dip Surfaces ({activePanel.replace('_', ' ')})</span>
                      <span className="font-mono text-amber-400">
                        {activeRound.dipPlaneSurfaces.filter((d) => d.panel === activePanel).length}
                      </span>
                    </div>
                    <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                      {activeRound.dipPlaneSurfaces
                        .filter((d) => d.panel === activePanel)
                        .map((ds, idx) => {
                          const isSel = selectedDipSurfaceId === ds.id;
                          return (
                            <div
                              key={ds.id}
                              onClick={() => {
                                setSelectedDipSurfaceId(ds.id);
                                setSelectedTraceId(null);
                                setInspectedDipSurfaceId(ds.id);
                                setInspectTargetType('dip_surface');
                                setLiveDipDirection(ds.dipDirection);
                                setLiveDipAmount(ds.dipAmount);
                                if (activeTunnelSpatialGeometry) {
                                  setLiveCrownSign(
                                    isDipDirectionInwardForPanel(
                                      ds.dipDirection,
                                      ds.panel || activePanel,
                                      activeTunnelSpatialGeometry
                                    ) === 'outwards'
                                      ? '-90'
                                      : '+90'
                                  );
                                } else if (ds.crownDipSign) {
                                  setLiveCrownSign(ds.crownDipSign);
                                }
                              }}
                              className={`p-1.5 rounded-lg border text-[10.5px] flex items-center justify-between gap-1 cursor-pointer ${
                                isSel
                                  ? 'bg-slate-800 border-amber-400 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="font-bold">Dip Surface #{idx + 1}</span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono font-bold ${
                                    ds.orientationMeasured !== false ? 'text-cyan-300' : 'text-slate-400'
                                  }`}
                                >
                                  {ds.orientationMeasured !== false
                                    ? `${String(ds.dipDirection).padStart(3, '0')}°/${ds.dipAmount}°`
                                    : '--° / --°'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpen3DForDipSurface(ds.id);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-500/40 text-[9px] font-bold cursor-pointer transition-all"
                                  title="Inspect dip surface in 3D"
                                >
                                  3D
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: TOOL 5 GEOLOGICAL FEATURES (FAULT, FOLD & STRUCTURAL TYPES) ==================== */}
              {activeTool === '5_geo_feature' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    5. Geological Features
                  </div>

                  {/* 4 Drawing Tools: Pencil, Brush, Spline, Polyline */}
                  {renderFeatureDrawSubToolSelector()}

                  {/* Quick 3-Tab Switcher for FAULT vs FOLD vs OTHER */}
                  <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setSelectedGeoFeatureType('fault')}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black uppercase cursor-pointer transition-all ${
                        selectedGeoFeatureType === 'fault' ||
                        selectedGeoFeatureType === 'thrust_fault' ||
                        selectedGeoFeatureType === 'shear_zone'
                          ? 'bg-rose-500 text-white shadow'
                          : 'bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      ⚡ Fault
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGeoFeatureType('fold_axis')}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black uppercase cursor-pointer transition-all ${
                        selectedGeoFeatureType === 'fold_axis'
                          ? 'bg-purple-500 text-white shadow'
                          : 'bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      〰️ Fold
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGeoFeatureType('litho_contact')}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black uppercase cursor-pointer transition-all ${
                        selectedGeoFeatureType === 'litho_contact' ||
                        selectedGeoFeatureType === 'overbreak_cavity'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      📐 Contact
                    </button>
                  </div>

                  {/* DEDICATED FAULT OPTIONS: Fault Type + Fault Plane (FP), Hanging Wall (HW), Foot Wall (FW) */}
                  {(selectedGeoFeatureType === 'fault' ||
                    selectedGeoFeatureType === 'thrust_fault' ||
                    selectedGeoFeatureType === 'shear_zone') && (
                    <div className="bg-slate-950 border border-rose-500/40 rounded-xl p-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-rose-400">
                          Fault Type &amp; Kinematics
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextVal = !showHwFwBadges;
                            setShowHwFwBadges(nextVal);
                            if (selectedFeatureId) {
                              updateActiveRound((r) => ({
                                ...r,
                                structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                  f.id === selectedFeatureId
                                    ? { ...f, showHwFwBadges: nextVal }
                                    : f
                                ),
                              }));
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-black border cursor-pointer ${
                            showHwFwBadges
                              ? 'bg-rose-500 text-white border-rose-300'
                              : 'bg-slate-900 text-slate-400 border-slate-700'
                          }`}
                        >
                          {showHwFwBadges ? '✓ Auto HW/FW' : 'HW/FW Off'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1">
                        {FIELD_FAULT_SUBTYPE_CATALOG.map((ft) => {
                          const isSel = selectedFaultSubType === ft.id;
                          return (
                            <button
                              key={ft.id}
                              type="button"
                              onClick={() => {
                                setSelectedFaultSubType(ft.id);
                                if (ft.id === 'thrust_fault') setSelectedGeoFeatureType('thrust_fault');
                                else if (selectedGeoFeatureType === 'thrust_fault')
                                  setSelectedGeoFeatureType('fault');
                                if (selectedFeatureId) {
                                  updateActiveRound((r) => ({
                                    ...r,
                                    structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                      f.id === selectedFeatureId
                                        ? { ...f, faultSubType: ft.id }
                                        : f
                                    ),
                                  }));
                                }
                              }}
                              className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all space-y-1 ${
                                isSel
                                  ? 'bg-rose-500 text-white border-rose-300 font-black shadow'
                                  : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-700'
                              }`}
                              title={ft.description}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <FieldStructuralFeatureSymbolPreviewSvg
                                  featureType={ft.id === 'thrust_fault' ? 'thrust_fault' : 'fault'}
                                  faultSubType={ft.id}
                                  colorMode={activeRound.reportColorMode ?? 'color'}
                                />
                                <span className="font-mono text-[9px] px-1 rounded bg-black/30 shrink-0">
                                  {ft.shortCode}
                                </span>
                              </div>
                              <div className="text-[9.5px] font-bold truncate">{ft.name}</div>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <div className="text-[9px] font-bold uppercase text-slate-300 mb-1">
                          Denote Fault Element on Canvas:
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {FIELD_FAULT_ELEMENT_ROLES.map((role) => {
                            const isRoleSel = selectedFaultElementRole === role.id;
                            return (
                              <button
                                key={role.id}
                                type="button"
                                onClick={() => {
                                  setSelectedFaultElementRole(role.id);
                                  if (selectedFeatureId) {
                                    updateActiveRound((r) => ({
                                      ...r,
                                      structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                        f.id === selectedFeatureId
                                          ? { ...f, faultElementRole: role.id }
                                          : f
                                      ),
                                    }));
                                  }
                                }}
                                className={`p-1 rounded-lg border text-center cursor-pointer transition-all ${
                                  isRoleSel
                                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                }`}
                                title={role.description}
                              >
                                <div className="text-[9.5px] font-black">{role.shortCode}</div>
                                <div className="text-[8px] truncate">{role.name}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* DEDICATED FOLD OPTIONS: Fold Type + Fold Axis (FA), Fold Limb, Fold Crest */}
                  {selectedGeoFeatureType === 'fold_axis' && (
                    <div className="bg-slate-950 border border-purple-500/40 rounded-xl p-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-purple-300">
                          Fold Type &amp; Geometry
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextVal = !showFoldLimbCrestBadges;
                            setShowFoldLimbCrestBadges(nextVal);
                            if (selectedFeatureId) {
                              updateActiveRound((r) => ({
                                ...r,
                                structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                  f.id === selectedFeatureId
                                    ? { ...f, showFoldLimbCrestBadges: nextVal }
                                    : f
                                ),
                              }));
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-black border cursor-pointer ${
                            showFoldLimbCrestBadges
                              ? 'bg-purple-500 text-white border-purple-300'
                              : 'bg-slate-900 text-slate-400 border-slate-700'
                          }`}
                        >
                          {showFoldLimbCrestBadges ? '✓ Crest & Limbs' : 'Crest Off'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1">
                        {FIELD_FOLD_SUBTYPE_CATALOG.map((fd) => {
                          const isSel = selectedFoldSubType === fd.id;
                          return (
                            <button
                              key={fd.id}
                              type="button"
                              onClick={() => {
                                setSelectedFoldSubType(fd.id);
                                if (selectedFeatureId) {
                                  updateActiveRound((r) => ({
                                    ...r,
                                    structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                      f.id === selectedFeatureId
                                        ? { ...f, foldSubType: fd.id }
                                        : f
                                    ),
                                  }));
                                }
                              }}
                              className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all space-y-1 ${
                                isSel
                                  ? 'bg-purple-500 text-white border-purple-300 font-black shadow'
                                  : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-700'
                              }`}
                              title={fd.description}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <FieldStructuralFeatureSymbolPreviewSvg
                                  featureType="fold_axis"
                                  foldSubType={fd.id}
                                  colorMode={activeRound.reportColorMode ?? 'color'}
                                />
                                <span className="font-mono text-[9px] px-1 rounded bg-black/30 shrink-0">
                                  {fd.shortCode}
                                </span>
                              </div>
                              <div className="text-[9.5px] font-bold truncate">{fd.name}</div>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <div className="text-[9px] font-bold uppercase text-slate-300 mb-1">
                          Denote Fold Element on Canvas:
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {FIELD_FOLD_ELEMENT_ROLES.map((role) => {
                            const isRoleSel = selectedFoldElementRole === role.id;
                            return (
                              <button
                                key={role.id}
                                type="button"
                                onClick={() => {
                                  setSelectedFoldElementRole(role.id);
                                  if (selectedFeatureId) {
                                    updateActiveRound((r) => ({
                                      ...r,
                                      structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                        f.id === selectedFeatureId
                                          ? { ...f, foldElementRole: role.id }
                                          : f
                                      ),
                                    }));
                                  }
                                }}
                                className={`p-1 rounded-lg border text-center cursor-pointer transition-all ${
                                  isRoleSel
                                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-black shadow'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                }`}
                                title={role.description}
                              >
                                <div className="text-[9.5px] font-black">{role.shortCode}</div>
                                <div className="text-[8px] truncate">{role.name}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    {FIELD_STRUCTURAL_FEATURE_CATALOG.map((feat) => (
                      <button
                        key={feat.id}
                        type="button"
                        onClick={() => setSelectedGeoFeatureType(feat.id)}
                        className={`w-full text-left p-1.5 rounded-lg border transition-all flex items-center gap-2 cursor-pointer ${
                          selectedGeoFeatureType === feat.id
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                            : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-700'
                        }`}
                        title={feat.description}
                      >
                        <FieldStructuralFeatureSymbolPreviewSvg
                          featureType={feat.id}
                          faultSubType={
                            feat.id === 'fault'
                              ? selectedFaultSubType
                              : feat.id === 'thrust_fault'
                              ? 'thrust_fault'
                              : undefined
                          }
                          foldSubType={feat.id === 'fold_axis' ? selectedFoldSubType : undefined}
                          colorMode={activeRound.reportColorMode ?? 'color'}
                        />
                        <div className="flex-1 min-w-0 flex items-center justify-between text-xs font-bold gap-1">
                          <span className="truncate">{feat.name}</span>
                          <span className="font-mono text-[10px] shrink-0">{feat.shortCode}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: TOOL 6 GROUNDWATER SYMBOL CATALOG ==================== */}
              {activeTool === '6_water_mark' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                    6. Mark Groundwater / Seepage
                  </div>
                  <div className="space-y-1.5">
                    {FIELD_WATER_CATALOG.map((w) => (
                      <button
                        key={w.condition}
                        type="button"
                        onClick={() => setSelectedWaterCondition(w.condition)}
                        className={`w-full text-left p-1.5 rounded-xl border transition-all flex items-center gap-2 cursor-pointer ${
                          selectedWaterCondition === w.condition
                            ? 'bg-sky-500 text-slate-950 border-sky-300 font-black shadow'
                            : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <FieldWaterSymbolPreviewSvg
                          condition={w.condition}
                          colorMode={activeRound.reportColorMode ?? 'color'}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-xs font-bold gap-1">
                            <span>{w.condition}</span>
                            <span
                              className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded shrink-0 ${
                                selectedWaterCondition === w.condition
                                  ? 'bg-slate-950 text-sky-300'
                                  : 'bg-slate-900 text-sky-400'
                              }`}
                            >
                              {w.symbol}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: NORMAL ERASER (JOINTS / FEATURES) ==================== */}
              {activeTool === 'eraser' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="font-black uppercase text-rose-400">Eraser (Joints &amp; Features)</span>
                    <span className="font-mono font-bold text-amber-400">{brushRadius} px</span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    Erases Joint Traces, Dip Surfaces, Structural Features, and Water Marks. <span className="text-amber-300 font-bold">Never erases rock lithology</span> (use dedicated Litho Eraser for rock layers).
                  </p>
                  <input
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {[2, 8, 20, 40, 75].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setBrushRadius(sz)}
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                          Math.abs(brushRadius - sz) <= 1
                            ? 'bg-rose-500 text-white border-rose-300'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ==================== LEFT INSPECTOR: DEDICATED LITHO ERASER ==================== */}
              {activeTool === 'litho_eraser' && (
                <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="font-black uppercase text-amber-400 flex items-center gap-1">
                      <Pickaxe className="w-3.5 h-3.5" />
                      Litho Eraser
                    </span>
                    <span className="font-mono font-bold text-amber-400">{brushRadius} px</span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-tight">
                    Dedicated Lithology Eraser: <span className="text-emerald-400 font-bold">Erases only rock lithology layers &amp; fills</span>. Leaves all joint traces, structural features, and water marks completely intact.
                  </p>
                  <input
                    type="range"
                    min={2}
                    max={120}
                    step={1}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {[4, 12, 25, 50, 90].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setBrushRadius(sz)}
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                          Math.abs(brushRadius - sz) <= 1
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Photo Underlay Toggle & Field Camera Module Trigger */}
            <div className="pt-1.5 mt-1 border-t border-slate-800 shrink-0 space-y-1">

              <button
                type="button"
                onClick={() => {
                  setCameraViewTab('live_camera');
                  setStage('camera_prompt');
                }}
                className={`w-full py-1.5 px-2 rounded-lg bg-slate-950 border ${
                  workflowMode === 'photo_mapping'
                    ? 'border-amber-500/40 text-amber-300 hover:bg-amber-950/20'
                    : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/20'
                } text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm`}
                title="Open Underground Field Camera module"
              >
                <Camera
                  className={`w-3.5 h-3.5 ${
                    workflowMode === 'photo_mapping' ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                />
                <span>Field Camera ({activeRound.collectedPhotos.length} Stored)</span>
              </button>
            </div>
          </div>
          ))}

          {/* LEFT DRAG / PUSH RESIZE HANDLE (Hidden on Portrait Mobile, Full-Screen Canvas Mode, or 50/50 Dual Split Mode) */}
          {!isDualTracerInspectorSplit && !isPortraitMobileViewport && !isMobileFullScreenCanvas && (
          <div
            onPointerDown={(e) => startSidebarDrag('left', e)}
            onDoubleClick={() => {
              if (leftSidebarCollapsed) {
                toggleMobileLeftDrawer(true);
                setLeftSidebarWidth(264);
              } else {
                setLeftSidebarCollapsed(true);
              }
            }}
            title="Drag or push left/right to shrink or expand Left Sidebar (Tap/Double-click to toggle)"
            className="w-3 shrink-0 min-h-0 h-full flex flex-col items-center justify-center cursor-col-resize touch-none select-none group relative z-20"
          >
            <div
              className={`w-[2px] h-full rounded-full transition-colors ${
                draggingSidebarSide === 'left'
                  ? 'bg-amber-400'
                  : 'bg-slate-800/80 group-hover:bg-amber-400/70'
              }`}
            />
            <div
              className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-16 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-md transition-all ${
                draggingSidebarSide === 'left'
                  ? 'bg-amber-500 text-slate-950 border-amber-200 scale-105'
                  : 'bg-slate-900/95 text-amber-300 border-amber-500/50 group-hover:bg-slate-800 group-hover:border-amber-400 group-hover:text-white'
              }`}
            >
              <span className="text-[7px] font-black leading-none">◀▶</span>
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
            </div>
          </div>
          )}

          {/* CENTER COLUMN (or Right 50% Window in 50/50 Dual Split Mode): Top Mapping Tools Bar + Field Mapping Canvas + Bottom Switcher (+ Compact Compass Dock in Split Mode) */}
          <div
            className={`${
              isDualTracerInspectorSplit ? 'min-h-[420px] md:min-h-0' : 'flex-1 min-h-0'
            } min-w-0 h-full bg-slate-900 border border-slate-800 rounded-xl p-1 flex flex-col overflow-hidden relative`}
          >
            {/* FLOATING COMPACT FOCUS PILL WHEN FULL-SCREEN CANVAS FOCUS MODE IS ACTIVE */}
            {isMobileFullScreenCanvas && !isDualTracerInspectorSplit && (
              <div className="absolute top-2 right-2 z-[75] flex items-center gap-1 bg-slate-950/95 border border-amber-500/70 rounded-xl px-2 py-1 shadow-2xl overflow-x-auto no-scrollbar max-w-[96vw]">
                <button
                  type="button"
                  onClick={() => toggleMobileLeftDrawer()}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0 border ${
                    !leftSidebarCollapsed
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-amber-300 border-amber-500/40'
                  }`}
                >
                  🛠 Tools
                </button>
                <button
                  type="button"
                  onClick={() => toggleMobileRightDrawer()}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0 border ${
                    !rightSidebarCollapsed
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-900 text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  🧭 Params
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="p-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer shrink-0"
                  title="Undo (Esc / Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="p-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer shrink-0"
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFullScreenCanvas(false)}
                  className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] flex items-center gap-1 cursor-pointer shrink-0 shadow"
                  title="Exit Full-Screen Canvas Focus Mode"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Exit Focus</span>
                </button>
              </div>
            )}

            {/* UNIFIED FACE CANVAS CONTROLS & TOOLBAR BAR — Merged into a single div component for Photogrammetry & Face Mapping (visible in both 2D and 3D Tunnel Mapping) */}
            {(!isMobileFullScreenCanvas || isDualTracerInspectorSplit) && (
              <div
                className="bg-slate-950 border border-amber-500/40 rounded-xl p-1.5 mb-1 flex flex-col gap-1.5 shrink-0 shadow-lg select-none"
                data-window="face-canvas-main-toolbar"
                data-element-id="face-canvas-main-toolbar-container"
                data-role="toolbar"
              >
                {/* 1. Primary Geological Mapping Tools (Hidden during Stage 5 Joint Grouping) */}
                {stage !== 'joint_grouping' && (
                  <div
                    className={`flex ${
                      isDualTracerInspectorSplit
                        ? 'flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar pb-1'
                        : 'flex-wrap items-center justify-between gap-1 pb-1'
                    } border-b border-slate-800/80`}
                    data-element-id="face-canvas-primary-tools-row"
                  >
                    <div
                      className={`flex ${
                        isDualTracerInspectorSplit
                          ? 'flex-nowrap items-center gap-1 shrink-0'
                          : 'flex-wrap items-center gap-1'
                      }`}
                    >
                      {(
                        [
                          ['1_lithology', isDualTracerInspectorSplit ? '1. Litho' : '1. Rock Lithology', Paintbrush],
                          ['2_vein_foliation', isDualTracerInspectorSplit ? '2. Vein' : '2. Vein & Foliation', Layers],
                          ['3_joint_trace', '3. Joint Trace', Pencil],
                          ['4_dip_surface', isDualTracerInspectorSplit ? '4. Dip Surface' : '4. Dip Plane Surface', Pencil],
                          ['5_geo_feature', isDualTracerInspectorSplit ? '5. Geo' : '5. Geological Features', Sparkles],
                          ['6_water_mark', isDualTracerInspectorSplit ? '6. Water' : '6. Mark Water', Droplets],
                          ['eraser', isDualTracerInspectorSplit ? 'Erase' : 'Erase Features', Eraser],
                          ['litho_eraser', isDualTracerInspectorSplit ? 'Litho Erase' : 'Litho Eraser', Pickaxe],
                        ] as [FieldCanvasTool, string, any][]
                      ).map(([tId, lbl, IconC]) => (
                        <button
                          key={tId}
                          type="button"
                          data-window="face-canvas-main-toolbar"
                          data-element-id={`tool-btn-${tId}`}
                          data-tool={tId}
                          data-role="button"
                          data-action={`select-tool-${tId}`}
                          onClick={() => {
                            setActiveTool(tId);
                          }}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-black flex items-center gap-1 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                            activeTool === tId
                              ? tId === 'eraser'
                                ? 'bg-rose-500 text-white shadow ring-1 ring-rose-300'
                                : tId === 'litho_eraser'
                                ? 'bg-amber-600 text-white shadow ring-1 ring-amber-300'
                                : 'bg-amber-500 text-slate-950 shadow'
                              : tId === 'litho_eraser'
                              ? 'bg-slate-900 text-amber-300 hover:text-white border border-amber-500/40'
                              : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                          }`}
                          title={
                            tId === 'eraser'
                              ? 'Feature & Joint Eraser: Erases joint traces, dip surfaces, features, and water marks (Will NOT erase rock lithology)'
                              : tId === 'litho_eraser'
                              ? 'Litho Eraser: Erases ONLY Rock Lithology layers and fills'
                              : lbl
                          }
                        >
                          <IconC className="w-3.5 h-3.5 shrink-0" />
                          <span>{lbl}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={undoStack.length === 0}
                        data-window="face-canvas-main-toolbar"
                        data-element-id="face-canvas-btn-undo"
                        data-tool="history"
                        data-role="button"
                        data-action="undo"
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10.5px] font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                        title="Undo (Esc / Ctrl+Z)"
                      >
                        <Undo2 className="w-3 h-3 shrink-0" />
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={redoStack.length === 0}
                        data-window="face-canvas-main-toolbar"
                        data-element-id="face-canvas-btn-redo"
                        data-tool="history"
                        data-role="button"
                        data-action="redo"
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10.5px] font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                        title="Redo (Ctrl+Y)"
                      >
                        <Redo2 className="w-3 h-3 shrink-0" />
                        <span>Redo</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. Secondary Canvas Controls: Panel Transforms, Zoom, Sub-tools, Advance, Dual Canvas, 3D Inspector, B&W/Colour, Layers, Photo Filters */}
                <div
                  className={`flex items-center justify-between shrink-0 gap-1 ${
                    isDualTracerInspectorSplit
                      ? 'flex-nowrap overflow-x-auto no-scrollbar'
                      : 'flex-wrap'
                  }`}
                >
                  {!(stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL') &&
                  (stage === 'joint_grouping' || activePanel !== 'face') ? (
                    (() => {
                      const targetP: Exclude<FieldPanelId, 'face'> =
                        activePanel !== 'face' ? activePanel : transformTargetPanel;
                      const tr = getFieldPanelTransform(
                        activeRound,
                        targetP,
                        activeStageTransformMode
                      );
                      const fGeomForTabs = computePanelCanvasGeometry(
                        'face',
                        activeLocation,
                        activeRound
                      );
                      const activeShaftPanelsForTabs = isVerticalShaftMode
                        ? getActiveVerticalShaftPanels(activeRound)
                        : null;
                      const hasTransform =
                        tr.rotationDeg !== 0 ||
                        tr.mirrorH ||
                        tr.mirrorV ||
                        tr.offsetX !== 0 ||
                        tr.offsetY !== 0 ||
                        tr.tOffsetX !== 0 ||
                        tr.tOffsetY !== 0;

                      return (
                        <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
                          {stage === 'joint_grouping' && (
                            <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800 gap-0.5 shrink-0">
                              {(
                                isVerticalShaftMode && activeShaftPanelsForTabs
                                  ? ([
                                      ['left_wall', domainPanelMap.leftWall.shortLabel],
                                      ['crown', domainPanelMap.crown.shortLabel],
                                      ['right_wall', domainPanelMap.rightWall.shortLabel],
                                      ['shaft_sn', domainPanelMap.shaftSn?.shortLabel || 'WN (270°–360°)'],
                                    ] as [Exclude<FieldPanelId, 'face'>, string][]).filter(([pid]) =>
                                      activeShaftPanelsForTabs.includes(pid)
                                    )
                                  : [
                                      ...(fGeomForTabs.hasLeftWall
                                        ? ([['left_wall', domainPanelMap.leftWall.shortLabel]] as [
                                            Exclude<FieldPanelId, 'face'>,
                                            string,
                                          ][])
                                        : []),
                                      ...(fGeomForTabs.hasCrown
                                        ? ([['crown', domainPanelMap.crown.shortLabel]] as [
                                            Exclude<FieldPanelId, 'face'>,
                                            string,
                                          ][])
                                        : []),
                                      ...(fGeomForTabs.hasRightWall
                                        ? ([['right_wall', domainPanelMap.rightWall.shortLabel]] as [
                                            Exclude<FieldPanelId, 'face'>,
                                            string,
                                          ][])
                                        : []),
                                    ]
                              ).map(([pid, lbl]) => {
                                const isSel = targetP === pid;
                                return (
                                  <button
                                    key={pid}
                                    type="button"
                                    onClick={() => {
                                      setTransformTargetPanel(pid);
                                      setActivePanel(pid);
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase transition-all cursor-pointer ${
                                      isSel
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                    title={`Select ${lbl} for Move / Rotate / Mirror`}
                                  >
                                    {lbl}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* 1. MOVE BUTTON */}
                          <button
                            type="button"
                            onClick={() => setIsPanelMoveMode((m) => !m)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                              isPanelMoveMode
                                ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                                : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-amber-400/60 hover:text-white'
                            }`}
                            title="Move Panel (Drag on canvas to reposition panel & outline reference)"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3.5 h-3.5 shrink-0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="5 9 2 12 5 15" />
                              <polyline points="9 5 12 2 15 5" />
                              <polyline points="15 19 12 22 9 19" />
                              <polyline points="19 9 22 12 19 15" />
                              <line x1="2" y1="12" x2="22" y2="12" />
                              <line x1="12" y1="2" x2="12" y2="22" />
                            </svg>
                            <span>Move</span>
                          </button>

                          {/* 2. ROTATE 90° BUTTON */}
                          <button
                            type="button"
                            onClick={() =>
                              updatePanelTransform(targetP, (prev) => ({
                                ...prev,
                                rotationDeg: (((prev.rotationDeg + 90) % 360) as
                                  | 0
                                  | 90
                                  | 180
                                  | 270),
                              }))
                            }
                            className={`px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                              tr.rotationDeg !== 0
                                ? 'bg-sky-500 text-slate-950 border-sky-300 shadow'
                                : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-sky-400/60 hover:text-white'
                            }`}
                            title="Rotate Panel 90° (Swaps X/Y axes while keeping 1m×1m square grid & outline reference in place)"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3.5 h-3.5 shrink-0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                              <path d="M21 3v5h-5" />
                            </svg>
                            <span>Rotate{tr.rotationDeg ? ` ${tr.rotationDeg}°` : ''}</span>
                          </button>

                          {/* 3. VERTICAL MIRROR BUTTON */}
                          <button
                            type="button"
                            onClick={() =>
                              updatePanelTransform(targetP, (prev) => ({
                                ...prev,
                                mirrorV: !prev.mirrorV,
                              }))
                            }
                            className={`px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                              tr.mirrorV
                                ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                                : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-emerald-400/60 hover:text-white'
                            }`}
                            title="Vertical Mirror (Flip Top ↔ Bottom with outline reference updated in place)"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3.5 h-3.5 shrink-0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M3 12h18" strokeDasharray="3 2" />
                              <polygon points="12 3 7 9 17 9" />
                              <polygon points="12 21 7 15 17 15" />
                            </svg>
                            <span>Mirror V</span>
                          </button>

                          {/* 4. HORIZONTAL MIRROR BUTTON */}
                          <button
                            type="button"
                            onClick={() =>
                              updatePanelTransform(targetP, (prev) => ({
                                ...prev,
                                mirrorH: !prev.mirrorH,
                              }))
                            }
                            className={`px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                              tr.mirrorH
                                ? 'bg-violet-500 text-white border-violet-300 shadow'
                                : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-violet-400/60 hover:text-white'
                            }`}
                            title="Horizontal Mirror (Flip Left ↔ Right with outline reference & Drive direction updated in place)"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3.5 h-3.5 shrink-0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 3v18" strokeDasharray="3 2" />
                              <polygon points="3 12 9 7 9 17" />
                              <polygon points="21 12 15 7 15 17" />
                            </svg>
                            <span>Mirror H</span>
                          </button>

                          {/* 5. IDEAL POSITION LOCK / STATUS BUTTON */}
                          <button
                            type="button"
                            onClick={() => lockCurrentPanelAsIdealPosition(targetP)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                              isPanelAtIdealPosition(activeRound, targetP, activeStageTransformMode) &&
                              !isPanelMoveMode
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                                : 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                            }`}
                            title="Lock current position & orientation as the Ideal Position across all rounds"
                          >
                            <Check className="w-3 h-3" />
                            <span>
                              {isPanelAtIdealPosition(activeRound, targetP, activeStageTransformMode) &&
                              !isPanelMoveMode
                                ? 'Ideal Position'
                                : 'Set Ideal Position'}
                            </span>
                          </button>

                          {hasTransform && (
                            <button
                              type="button"
                              onClick={() => {
                                const zeroTr = {
                                  offsetX: 0,
                                  offsetY: 0,
                                  tOffsetX: 0,
                                  tOffsetY: 0,
                                  rotationDeg: 0 as const,
                                  mirrorH: false,
                                  mirrorV: false,
                                };
                                saveIdealPanelTransform(targetP, zeroTr, activeStageTransformMode);
                                updatePanelTransform(targetP, () => zeroTr);
                              }}
                              className="px-1.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-0.5 shrink-0 cursor-pointer"
                              title="Reset Move, Rotate & Mirror to 0°"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex items-center gap-1 min-w-0" />
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* 1-Tap Full-Screen Canvas Focus Toggle & Mobile Drawer Quick Toggles (Hidden in Dual Split Mode) */}
                    {!isDualTracerInspectorSplit && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMobileFullScreenCanvas((prev) => {
                            const next = !prev;
                            if (next) {
                              setLeftSidebarCollapsed(true);
                              setRightSidebarCollapsed(true);
                            }
                            return next;
                          });
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer shrink-0 ${
                          isMobileFullScreenCanvas
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                            : 'bg-slate-900 text-emerald-300 border-emerald-500/50 hover:bg-slate-800'
                        }`}
                        title="Toggle Full-Screen Canvas Focus Mode (Hides headers and sidebars for maximum drawing area on mobile)"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Full Canvas</span>
                      </button>
                    )}

                    {/* Touch Pinch / PC Scroll Zoom Status & 100% Reset Pill (2D Canvas only; 3D uses its own viewZoom/Rotate) */}
                    {!(stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL') && (
                      <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-700 gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCanvasZoom(1);
                            setCanvasPan({ x: 0, y: 0 });
                            setIsCanvasPanMode(false);
                          }}
                          className="px-2 py-0.5 rounded text-[10px] font-mono font-bold text-amber-300 hover:bg-slate-800 cursor-pointer transition-colors"
                          title="Zoom with Mouse Wheel or 2-Finger Touch Pinch. Click to reset to 100%."
                        >
                          {Math.round(canvasZoom * 100)}%
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCanvasPanMode((p) => !p)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer ${
                            isCanvasPanMode
                              ? 'bg-sky-500 text-slate-950 font-black'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title="Toggle 1-Finger Pan / Move Canvas Mode"
                        >
                          <Move className="w-3 h-3" />
                          <span className="hidden sm:inline">Pan</span>
                        </button>
                      </div>
                    )}

                    {/* Undo / Redo Controls in Top Canvas Bar during Stage 5 Group Joints */}
                    {stage === 'joint_grouping' && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={handleUndo}
                          disabled={undoStack.length === 0}
                          className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer flex items-center gap-1"
                          title="Undo Joint Grouping (Esc / Ctrl+Z)"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Undo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRedo}
                          disabled={redoStack.length === 0}
                          className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer flex items-center gap-1"
                          title="Redo Joint Grouping"
                        >
                          <Redo2 className="w-3 h-3" />
                          <span>Redo</span>
                        </button>
                      </div>
                    )}

                    {/* Surface Segment Mapping Mode Toggle (e.g. 10m split into 2m x 5 segments) */}
                    {mappingDomain !== 'TUNNEL' && stage === 'field_canvas' && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = !isSurfaceSegmentedMode;
                          setIsSurfaceSegmentedMode(next);
                          if (next) {
                            jumpToSurfaceSegment(0);
                          } else {
                            setCanvasZoom(1);
                            setCanvasPan({ x: 0, y: 0 });
                          }
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer ${
                          isSurfaceSegmentedMode
                            ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                            : 'bg-slate-950 text-amber-300 border-amber-500/40 hover:bg-slate-800'
                        }`}
                        title="Split long surface exposure into custom segments (e.g. 2m windows) to trace window-by-window"
                      >
                        <Layers className="w-3 h-3" />
                        <span>{isSurfaceSegmentedMode ? `Segments: ${surfaceSegmentSpanM}m` : 'Segments'}</span>
                      </button>
                    )}

                    {/* Outcrop Graph Paper Scale (1 cm = X m) Selector inside standard Canvas Toolbar */}
                    {mappingDomain === 'ROCK_SURFACE' && stage === 'field_canvas' && (
                      <div
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-1.5 py-0.5 border border-cyan-500/40 shrink-0"
                        title="Outcrop Millimeter Graph Grid Scale (1 cm Major Box)"
                      >
                        <Ruler className="w-3 h-3 text-cyan-400 shrink-0" />
                        <span className="text-[9.5px] font-mono font-bold text-slate-300 whitespace-nowrap">
                          1cm=
                        </span>
                        <select
                          value={surfaceParams.outcropGraphCmScaleMeters || 1}
                          onChange={(e) => {
                            const val = Math.max(0.1, parseFloat(e.target.value) || 1);
                            const next: SurfaceGeometryParameters = {
                              ...surfaceParams,
                              outcropGraphCmScaleMeters: val,
                            };
                            setSurfaceParams(next);
                            saveSurfaceGeometryParameters(next);
                          }}
                          className="bg-slate-900 text-cyan-300 text-[10px] font-mono font-black rounded px-1 py-0.5 border border-slate-700 cursor-pointer focus:outline-none"
                        >
                          <option value={0.5}>0.5m</option>
                          <option value={1}>1m</option>
                          <option value={2}>2m</option>
                          <option value={5}>5m</option>
                          <option value={10}>10m</option>
                          <option value={25}>25m</option>
                          <option value={50}>50m</option>
                          <option value={100}>100m</option>
                        </select>
                      </div>
                    )}

                    {/* 4 Drawing Tools (Pencil, Brush, Spline, Polyline) in Top Bar for all features except Mark Water */}
                    {stage === 'field_canvas' && hasFourDrawSubTools && (
                      <div className="inline-flex items-center gap-1">
                        {renderFeatureDrawSubToolSelector(true)}
                        {isDualTracerInspectorSplit && activeTool === '3_joint_trace' && (
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-950 p-0.5 border border-slate-700 shrink-0" title="Joint Trace Pencil Size">
                              {[2, 3.5, 5, 8].map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => {
                                    setJointPencilSizePx(sz);
                                    if (selectedTraceId) {
                                      updateActiveRound((r) => ({
                                        ...r,
                                        jointTraces: r.jointTraces.map((t) =>
                                          t.id === selectedTraceId ? { ...t, strokeWidthPx: sz } : t
                                        ),
                                      }));
                                    }
                                  }}
                                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer ${
                                    Math.abs(jointPencilSizePx - sz) <= 0.4
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {sz}px
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={handleToggleFreePlane}
                              className={`px-2 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                                freePlaneDraft.active
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                                  : 'bg-slate-950 text-emerald-300 border-emerald-500/60 hover:bg-emerald-500/20'
                              }`}
                              title="Open 3D Free Plane builder (position X/Y/Z, change dip/direction, lock plane, choose cut portions & OK)"
                            >
                              <Layers className="w-3.5 h-3.5 shrink-0" />
                              <span>{freePlaneDraft.active ? 'Free Plane ON' : 'Free Plane'}</span>
                            </button>
                          </div>
                        )}
                        {isDualTracerInspectorSplit && activeTool === '4_dip_surface' && (
                          <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-950 p-0.5 border border-slate-700 shrink-0" title="Dip Surface Brush Size">
                            {[20, 36, 56, 80].map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setBrushRadius(sz)}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer ${
                                  Math.abs(brushRadius - sz) <= 6
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        )}
                        {pending2DTrace && pending2DTrace.points.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => commitPending2DTraceToRound(pending2DTrace)}
                            className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black cursor-pointer"
                            title="Confirm current trace"
                          >
                            ✓ Confirm
                          </button>
                        )}
                      </div>
                    )}


                    {/* Dual Canvas (Photogrammetry Mode: 2D Tunnel Portion Rock Photo + Realtime Sync) */}
                    {stage === 'field_canvas' &&
                      canShowSplitOption &&
                      !isDualTracerInspectorSplit &&
                      !(is3DMappingMode && mappingDomain === 'TUNNEL') && (
                      <button
                        type="button"
                        data-window="face-canvas-main-toolbar"
                        data-element-id="face-canvas-btn-dual-canvas"
                        data-tool="display-mode"
                        data-role="button"
                        data-action="toggle-dual-canvas"
                        onClick={() => {
                          setIsPhotogrammetryDualCanvas((prev) => {
                            const next = !prev;
                            if (next && dualCanvasMobileTab === 'map') {
                              setDualCanvasMobileTab('split');
                            }
                            return next;
                          });
                        }}
                        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer ${
                          isPhotogrammetryDualCanvas
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow font-black'
                            : 'bg-slate-950 text-cyan-300 border-cyan-500/40 hover:bg-slate-800'
                        }`}
                        title={`Toggle Dual Canvas Mode: ${mappingDomain === 'TUNNEL' ? 'Tunnel' : domainPanelMap.domainTitle.replace(' Mapping', '')} ${domainPanelMap[activePanel]?.label || FIELD_PANEL_DISPLAY_LABELS[activePanel] || activePanel} Photo on right canvas with real-time synchronization`}
                      >
                        <Columns className="w-3 h-3" />
                        <span>{isPhotogrammetryDualCanvas ? 'Dual Canvas: ON' : 'Dual Canvas'}</span>
                      </button>
                    )}

                    {/* 3D Joint & Dip Surface Inspector + Touch Inspection Mode Toggle (Hidden while 50/50 Split Inspector is already docked) */}
                    {stage === 'field_canvas' && !isDualTracerInspectorSplit && (
                      <>
                        {!(is3DMappingMode && mappingDomain === 'TUNNEL') && (
                          <button
                            type="button"
                            data-window="face-canvas-main-toolbar"
                            data-element-id="face-canvas-btn-toggle-inspection-mode"
                            data-tool="inspector-toggle"
                            data-role="button"
                            data-action="toggle-3d-inspection-mode"
                            onClick={() => {
                              setIsInspectionModeActive((prev) => {
                                const next = !prev;
                                setStatusMessage(
                                  next
                                    ? '3D Inspection Mode ON: Touch any Joint Trace or Dip Surface on the canvas to inspect & edit in 3D.'
                                    : '3D Inspection Mode OFF: Normal mapping tools active.'
                                );
                                return next;
                              });
                            }}
                            className={`px-2 py-1 rounded border font-black text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all shrink-0 shadow-xs ${
                              isInspectionModeActive
                                ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-md ring-2 ring-emerald-400/50'
                                : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
                            }`}
                            title="Toggle Touch 3D Inspection Mode — when ON, touching any Joint Trace or Dip Surface on the canvas opens the 3D Inspector Module"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isInspectionModeActive ? 'Inspect 3D: ON' : 'Inspect 3D: OFF'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-window="face-canvas-main-toolbar"
                          data-element-id="face-canvas-btn-3d-joint-inspector"
                          data-tool="inspector"
                          data-role="button"
                          data-action="open-3d-joint-inspector"
                          onClick={() => {
                            if (!activeRound) return;
                            if (selectedDipSurfaceId) {
                              handleOpen3DForDipSurface(selectedDipSurfaceId);
                              return;
                            }
                            const targetId = selectedTraceId || activeRound.jointTraces[0]?.id;
                            if (targetId) {
                              handleOpen3DForJoint(targetId);
                            } else if (activeRound.dipPlaneSurfaces.length > 0) {
                              handleOpen3DForDipSurface(activeRound.dipPlaneSurfaces[0].id);
                            } else {
                              // Create a default joint trace on active panel so the inspector is ready immediately
                              const newTr: FieldJointTrace = {
                                id: `JT-${Date.now().toString(36).toUpperCase()}`,
                                panel: activePanel,
                                points: [
                                  { x: 250, y: 350 },
                                  { x: 500, y: 450 },
                                  { x: 750, y: 550 },
                                ],
                                dipDirection: activeRound.tunnelDriveDirection || 135,
                                dipAmount: 65,
                                strike: ((activeRound.tunnelDriveDirection || 135) - 90 + 360) % 360,
                                setId: 'J1',
                                strokeWidthPx: 3.8,
                                lineMode: 'smooth',
                                orientationMeasured: false,
                              };
                              updateActiveRound((r) => ({
                                ...r,
                                jointTraces: [newTr],
                              }));
                              handleOpen3DForJoint(newTr.id);
                            }
                          }}
                        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer ${
                          selectedTraceId
                            ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                            : 'bg-slate-950 text-amber-300 border-amber-500/40 hover:bg-slate-800'
                        }`}
                        title="Open 3D Joint Inspector: 3D Orientation, Multi-Surface Intersections, Trace Extent & Persistence Analysis"
                      >
                          <Box className="w-3 h-3" />
                          <span>3D Joint &amp; Dip Inspector</span>
                        </button>
                        {mappingDomain === 'TUNNEL' && (
                          <button
                            type="button"
                            onClick={toggleAutoOpen3DInspector}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer ${
                              autoOpen3DInspector
                                ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow'
                                : 'bg-slate-950 text-cyan-300 border-cyan-500/40 hover:bg-slate-800'
                            }`}
                            title="Optional toggle: Automatically open 3D Joint Inspector right after finishing each traced joint"
                          >
                            <Zap className="w-3 h-3" />
                            <span>{autoOpen3DInspector ? 'Auto 3D: ON' : 'Auto 3D: OFF'}</span>
                          </button>
                        )}
                      </>
                    )}

                    {/* Small Top Button for Black & White vs Colour on Canvas (2D only; 3D canvas has its own B&W/Colour switch) */}
                    {!(stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL') && (
                      <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-700" data-element-id="face-canvas-color-mode-toggle">
                        <button
                          type="button"
                          data-window="face-canvas-main-toolbar"
                          data-element-id="face-canvas-btn-color-bw"
                          data-tool="color-mode"
                          data-role="button"
                          data-action="switch-bw-mode"
                          onClick={() =>
                            updateActiveRound((r) => ({ ...r, reportColorMode: 'bw' }))
                          }
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all cursor-pointer ${
                            (activeRound.reportColorMode ?? 'color') === 'bw'
                              ? 'bg-slate-200 text-slate-950 shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title="Switch Canvas to Black & White Mode"
                        >
                          B&amp;W
                        </button>
                        <button
                          type="button"
                          data-window="face-canvas-main-toolbar"
                          data-element-id="face-canvas-btn-color-geological"
                          data-tool="color-mode"
                          data-role="button"
                          data-action="switch-color-mode"
                          onClick={() =>
                            updateActiveRound((r) => ({ ...r, reportColorMode: 'color' }))
                          }
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all cursor-pointer ${
                            (activeRound.reportColorMode ?? 'color') === 'color'
                              ? 'bg-amber-500 text-slate-950 shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title="Switch Canvas to Geological Colour Mode"
                        >
                          Colour
                        </button>
                      </div>
                    )}

                    {/* Face Canvas Layers Shuffle / Reorder Button (2D Canvas only) */}
                    {stage === 'field_canvas' &&
                      !isDualTracerInspectorSplit &&
                      !(is3DMappingMode && mappingDomain === 'TUNNEL') && (
                      <button
                        type="button"
                        data-window="face-canvas-main-toolbar"
                        data-element-id="face-canvas-btn-layers"
                        data-tool="layer-manager"
                        data-role="button"
                        data-action="open-layer-shuffle"
                        onClick={() => setIsLayerShuffleModalOpen(true)}
                        className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer bg-slate-950 text-amber-300 border-amber-500/40 hover:bg-slate-800"
                        title="Shuffle and reorder canvas layers (Lithology, Joints, Dip Surfaces, Features, Water, Grid, Photo)"
                      >
                        <Layers className="w-3 h-3 text-amber-400" />
                        <span>Layers</span>
                      </button>
                    )}

                    {/* Face Canvas Element Text Size Control (2D Canvas only) */}
                    {!isDualTracerInspectorSplit &&
                      !(stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL') && (
                      <div
                        className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px]"
                        title="Adjust font size of joint labels and geological text on canvas"
                      >
                        <span className="text-[10px] text-slate-400 font-bold px-1 hidden sm:inline">Text Size:</span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCanvasTextSize(canvasTextSize - 2)}
                          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold cursor-pointer transition-colors"
                          title="Decrease canvas text size"
                        >
                          A-
                        </button>
                        <span className="font-mono text-amber-300 font-bold px-1 min-w-[28px] text-center">
                          {canvasTextSize}px
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCanvasTextSize(canvasTextSize + 2)}
                          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold cursor-pointer transition-colors"
                          title="Increase canvas text size"
                        >
                          A+
                        </button>
                      </div>
                    )}

                  </div>
                </div>
              </div>
            )}

            {/* Ask-Once Cross-Panel Linked Continuation Confirmation Banner (2D & 3D) */}
            {stage === 'field_canvas' && pendingLinkedContinuationPrompt && (
              <div
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-[94vw] bg-slate-950/95 border-2 border-cyan-400 rounded-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2.5 backdrop-blur"
                data-window="face-canvas-linked-continuation-prompt"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping shrink-0" />
                <div className="text-xs font-bold text-slate-100">
                  <span className="text-cyan-300 font-black uppercase mr-1.5">
                    Boundary Touched:
                  </span>
                  <span className="text-slate-200">
                    Create linked 3D-projected trace
                    {pendingLinkedContinuationPrompt.candidates.length > 1 ? 's' : ''} on{' '}
                    <span className="text-amber-300 font-black">
                      {pendingLinkedContinuationPrompt.candidates
                        .map((c) => `${c.targetPanelLabel} (${c.metricLengthM.toFixed(1)}m)`)
                        .join(' & ')}
                    </span>
                    ?
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAcceptLinkedContinuations}
                  className="px-3 py-1 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-black text-xs flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Create Linked Trace{pendingLinkedContinuationPrompt.candidates.length > 1 ? 's' : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissLinkedContinuations}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold cursor-pointer border border-slate-700"
                >
                  Skip
                </button>
              </div>
            )}

            {/* Interactive 3D Tunnel Mapping Canvas (when 3D tab selected) OR 1000×1000 2D Field Canvas */}
            {stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL' ? (
              <Field3DTunnelCanvas
                activeLocation={activeLocation}
                activeRound={activeRound}
                activeTool={activeTool}
                selectedRockType={selectedRockType}
                lithologySubMode={lithologySubMode}
                veinOrFoliationSubMode={veinOrFoliationSubMode}
                selectedVeinRockId={selectedVeinRockId}
                selectedGeoFeatureType={selectedGeoFeatureType}
                selectedFaultSubType={selectedFaultSubType}
                selectedFaultElementRole={selectedFaultElementRole}
                showHwFwBadges={showHwFwBadges}
                selectedFoldSubType={selectedFoldSubType}
                selectedFoldElementRole={selectedFoldElementRole}
                showFoldLimbCrestBadges={showFoldLimbCrestBadges}
                alternatingBandMode={alternatingBandMode}
                alternatingRockIds={alternatingRockIds}
                alternatingSpacingPx={alternatingSpacingPx}
                selectedWaterCondition={selectedWaterCondition}
                activeGroupingSet={activeGroupingSet}
                brushRadius={brushRadius}
                lithologySymbolDensity={lithologySymbolDensity}
                veinBandSymbolDensity={veinBandSymbolDensity}
                veinBandSymbolSize={veinBandSymbolSize}
                veinBandThicknessPx={veinBandThicknessPx}
                jointPencilSizePx={jointPencilSizePx}
                geoFeaturePencilSizePx={geoFeaturePencilSizePx}
                geoFeatureSymbolSize={geoFeatureSymbolSize}
                geoFeatureSymbolDensity={geoFeatureSymbolDensity}
                pencilLineMode={effectivePencilLineMode}
                onChangePencilLineMode={setPencilLineMode}
                liveDipDirection={liveDipDirection}
                liveDipAmount={liveDipAmount}
                liveCrownSign={liveCrownSign}
                rememberedRocksList={rememberedRocksList}
                selectedTraceId={selectedTraceId}
                onSelectTraceId={handleSelectTraceId3D}
                onOpen3DJointInspector={(jointId) => {
                  handleOpen3DForJoint(jointId);
                }}
                onJointFinished={handle3DJointFinished}
                onSetLiveOrientation={handleSetLiveOrientation3D}
                onPushUndo={pushUndoSnapshot}
                onUpdateRound={updateActiveRound}
                onSyncTraceStateChange={setSyncTrace3DState}
              />
            ) : (() => {
              const isDualCanvasActive =
                stage === 'field_canvas' && canShowSplitOption && isPhotogrammetryDualCanvas;
              return (
                <div
                  ref={canvasWrapperRef}
                  data-window="face-canvas-workspace"
                  data-element-id="face-canvas-main-viewport"
                  data-tool="canvas-viewport"
                  data-role="region"
                  className={`flex-1 ${
                    isDualTracerInspectorSplit ? 'min-h-[180px]' : 'min-h-0'
                  } ${photoCanvasTheme === 'light' ? 'bg-slate-200' : 'bg-slate-950'} overflow-hidden flex flex-col items-stretch justify-center relative touch-none rounded-lg`}
                >
                  {/* Top selector bar containing view labels, tab toggle, theme, AND rock photo extraction filters/controls — Merged into a SINGLE top div */}
                  {canShowSplitOption && isDualCanvasActive && (
                    <div
                      className={`flex flex-wrap items-center justify-between px-3 py-1.5 ${
                        photoCanvasTheme === 'light'
                          ? 'bg-slate-100 border-b border-slate-300 text-slate-700'
                          : 'bg-slate-900 border-b border-slate-800 text-slate-300'
                      } text-[11px] font-semibold shrink-0 select-none z-10 w-full gap-2`}
                    >
                      {/* Left Side: Face Canvas label, Dual View Switcher, Theme Toggle */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                          <span className={`font-semibold ${photoCanvasTheme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>
                            1. {FIELD_PANEL_DISPLAY_LABELS[activePanel] || 'Face'} CAD Map
                          </span>
                        </div>
                        {/* Map Only vs Split Buttons */}
                        <div
                          className={`flex items-center rounded-lg p-0.5 border ${
                            photoCanvasTheme === 'light'
                              ? 'bg-slate-200 border-slate-300'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setDualCanvasMobileTab('map')}
                            className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                              dualCanvasMobileTab === 'map'
                                ? 'bg-cyan-500 text-slate-950 shadow'
                                : photoCanvasTheme === 'light'
                                ? 'text-slate-600 hover:text-slate-900'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Map Only
                          </button>
                          <button
                            type="button"
                            onClick={() => setDualCanvasMobileTab('split')}
                            className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                              dualCanvasMobileTab === 'split'
                                ? 'bg-cyan-500 text-slate-950 shadow font-extrabold ring-1 ring-cyan-300'
                                : photoCanvasTheme === 'light'
                                ? 'text-slate-600 hover:text-slate-900'
                                : 'text-slate-400 hover:text-white'
                            }`}
                            title={`Show synchronized 2D Geological Map & ${mappingDomain === 'TUNNEL' ? 'Tunnel' : domainPanelMap.domainTitle.replace(' Mapping', '')} Outline Fitted Photo side-by-side`}
                          >
                            <Columns className="w-3 h-3 shrink-0" />
                            <span>Split (Map + 2D Photo)</span>
                          </button>
                        </div>
                        {/* Theme Toggle */}
                        <button
                          type="button"
                          onClick={() => setPhotoCanvasTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition-colors ${
                            photoCanvasTheme === 'light'
                              ? 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                              : 'bg-slate-800 text-amber-300 border-slate-700 hover:bg-slate-700'
                          }`}
                          title="Toggle Light Engineering Mode vs Dark Rock Mode"
                        >
                          {photoCanvasTheme === 'light' ? '☀️ Light' : '🌙 Dark'}
                        </button>
                      </div>

                      {/* Right Side: 2. Fitted Photo Controls, Filters & Brightness/Contrast merged into this single div */}
                      {dualCanvasMobileTab !== 'map' && (
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <div className="flex items-center gap-1 min-w-0 mr-1">
                            <Camera className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                            <span className={`${photoCanvasTheme === 'light' ? 'text-cyan-800' : 'text-cyan-300'} font-mono font-bold truncate text-[10.5px]`}>
                              2. {domainPanelMap[activePanel]?.label || FIELD_PANEL_DISPLAY_LABELS[activePanel] || activePanel.toUpperCase()} Fitted Photo
                            </span>
                          </div>

                          {/* Filter Dropdown */}
                          <div className="inline-flex items-center bg-slate-950 rounded p-0.5 border border-slate-700 gap-1">
                            <Sliders className="w-3 h-3 text-cyan-400 shrink-0 ml-1" />
                            <select
                              value={splitPhotoFilter}
                              onChange={(e) => setSplitPhotoFilter(e.target.value as SplitPhotoFilterType)}
                              className="bg-slate-900 border-none text-cyan-300 text-[10px] rounded px-1.5 py-0.5 font-bold cursor-pointer focus:outline-none focus:ring-1 focus:ring-cyan-500"
                              title="Geological Filters for Joint & Trace Extraction"
                            >
                              <option value="normal">Normal (RGB Clean)</option>
                              <option value="negative">Negative (Invert - Joint Extraction)</option>
                              <option value="bw_contrast">High B&W (Fracture Aperture)</option>
                              <option value="rgb_red">Red Channel (Iron Oxide)</option>
                              <option value="rgb_green">Green Channel (Chlorite)</option>
                              <option value="rgb_blue">Blue Channel (Water Seepage)</option>
                              <option value="ridge_edge">Ridge (Edge Convolution)</option>
                              <option value="clahe">CLAHE (Adaptive Local Contrast)</option>
                              <option value="thermal">Thermal Heatmap (Relief)</option>
                              <option value="sepia">Sepia (Warm Tone)</option>
                            </select>
                          </div>

                          {/* Quick Filter Buttons */}
                          <div className="hidden sm:inline-flex items-center rounded bg-slate-950 p-0.5 border border-slate-800 gap-0.5">
                            <button
                              type="button"
                              onClick={() => setSplitPhotoFilter('negative')}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${
                                splitPhotoFilter === 'negative'
                                  ? 'bg-amber-500 text-slate-950 shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                              title="Invert photo to extract dark fracture lines on white ground"
                            >
                              Invert
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitPhotoFilter('bw_contrast')}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${
                                splitPhotoFilter === 'bw_contrast'
                                  ? 'bg-amber-500 text-slate-950 shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                              title="High-contrast black & white for open joints"
                            >
                              B&W
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitPhotoFilter('ridge_edge')}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${
                                splitPhotoFilter === 'ridge_edge'
                                  ? 'bg-amber-500 text-slate-950 shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                              title="Edge detection for crack traces"
                            >
                              Ridge
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitPhotoFilter('rgb_red')}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${
                                splitPhotoFilter === 'rgb_red'
                                  ? 'bg-rose-500 text-white shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                              title="Isolate Red channel (hematite / iron staining)"
                            >
                              Red
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitPhotoFilter('normal')}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${
                                splitPhotoFilter === 'normal'
                                  ? 'bg-cyan-500 text-slate-950 shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                              title="Reset filter to original"
                            >
                              Orig
                            </button>
                          </div>

                          {/* Brightness & Contrast Controls */}
                          <div className="inline-flex items-center bg-slate-950 rounded p-0.5 border border-slate-800 gap-0.5">
                            <button
                              type="button"
                              onClick={() => setPhotoBrightness((b) => Math.max(40, b - 15))}
                              className="px-1 text-[9px] font-mono text-slate-400 hover:text-white cursor-pointer"
                              title="Decrease Photo Brightness"
                            >
                              ☀-
                            </button>
                            <span className="text-[9px] font-mono text-amber-300 px-0.5">{photoBrightness}%</span>
                            <button
                              type="button"
                              onClick={() => setPhotoBrightness((b) => Math.min(220, b + 15))}
                              className="px-1 text-[9px] font-mono text-slate-400 hover:text-white cursor-pointer"
                              title="Increase Photo Brightness"
                            >
                              ☀+
                            </button>
                            <span className="text-slate-700">|</span>
                            <button
                              type="button"
                              onClick={() => setPhotoContrast((c) => Math.max(40, c - 15))}
                              className="px-1 text-[9px] font-mono text-slate-400 hover:text-white cursor-pointer"
                              title="Decrease Photo Contrast"
                            >
                              ◐-
                            </button>
                            <span className="text-[9px] font-mono text-cyan-300 px-0.5">{photoContrast}%</span>
                            <button
                              type="button"
                              onClick={() => setPhotoContrast((c) => Math.min(250, c + 15))}
                              className="px-1 text-[9px] font-mono text-slate-400 hover:text-white cursor-pointer"
                              title="Increase Photo Contrast"
                            >
                              ◐+
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPhotoBrightness(100);
                                setPhotoContrast(100);
                                setSplitPhotoFilter('normal');
                              }}
                              className="px-1 text-[9px] text-slate-400 hover:text-amber-300 cursor-pointer"
                              title="Reset Filters, Brightness, and Contrast to default"
                            >
                              ↺
                            </button>
                          </div>

                          {/* Peek Traces on Photo Toggle */}
                          <button
                            type="button"
                            onClick={() => setIsPeekingTracesOnPhoto((prev) => !prev)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                              isPeekingTracesOnPhoto
                                ? 'bg-amber-500 text-slate-950 shadow'
                                : 'bg-slate-800 text-slate-300 hover:text-white'
                            }`}
                            title="Show/Hide confirmed geological traces over rock photo (or hold Shift)"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isPeekingTracesOnPhoto ? 'Traces: ON' : 'Peek'}</span>
                          </button>

                          {/* Upload / Change Photo */}
                          <label
                            className="px-1.5 py-0.5 rounded bg-cyan-700/80 hover:bg-cyan-600 text-white text-[10px] font-black cursor-pointer flex items-center gap-0.5 shadow-sm"
                            title={`Upload Photo for ${domainPanelMap[activePanel]?.label || FIELD_PANEL_DISPLAY_LABELS[activePanel] || activePanel}`}
                          >
                            <span>Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = (ev) => {
                                    const url = ev.target?.result as string;
                                    if (url) {
                                      updateActiveRound((r) => {
                                        const otherPhotos = r.collectedPhotos.filter((p) => p.panel !== activePanel);
                                        const newP: FieldCollectedPhoto = {
                                          id: `photo-${activePanel}-${Date.now()}`,
                                          panel: activePanel,
                                          dataUrl: url,
                                          label: `${mappingDomain === 'TUNNEL' ? 'Underground Tunnel' : domainPanelMap.domainTitle.replace(' Mapping', '')} ${domainPanelMap[activePanel]?.label || activePanel} High-Resolution Rock Photo`,
                                          capturedAt: new Date().toISOString(),
                                        };
                                        return {
                                          ...r,
                                          collectedPhotos: [...otherPhotos, newP],
                                        };
                                      });
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dual or Single Canvas Container */}
                  <div
                    className={`flex-1 min-h-0 overflow-hidden flex ${
                      isDualCanvasActive && dualCanvasMobileTab === 'split' ? 'lg:flex-row gap-1' : ''
                    } items-stretch justify-center relative w-full h-full`}
                  >
                    {/* 1. GEOLOGICAL MAPPING CANVAS PANE */}
                    <div
                      className={`flex-1 min-w-0 min-h-0 flex flex-col ${
                        photoCanvasTheme === 'light' ? 'bg-[#F1F5F9]' : 'bg-[#0B0F19]'
                      } overflow-hidden relative w-full h-full ${
                        isDualCanvasActive && dualCanvasMobileTab === 'photo' ? 'hidden' : 'flex'
                      }`}
                    >
                      {/* Segmented Surface Mapping Navigation Bar */}
                      {mappingDomain !== 'TUNNEL' && isSurfaceSegmentedMode && stage === 'field_canvas' && (
                        <div className="bg-slate-900/95 border-b border-amber-500/30 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs shrink-0 z-10 shadow-md">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-amber-400 uppercase tracking-wider text-[11px] flex items-center gap-1 shrink-0">
                              <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="hidden sm:inline">{domainPanelMap.domainTitle.replace(' Mapping', '')}</span> Segment:
                            </span>

                            {/* Segment Width Selector */}
                            <div className="inline-flex items-center bg-slate-950 rounded p-0.5 border border-slate-700 text-[10px]">
                              {[1.0, 2.0, 3.0, 5.0].map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => {
                                    setSurfaceSegmentSpanM(sz);
                                    jumpToSurfaceSegment(0, sz);
                                  }}
                                  className={`px-1.5 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                                    surfaceSegmentSpanM === sz
                                      ? 'bg-amber-500 text-slate-950 font-black'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                  title={`Split face into ${sz}m windows`}
                                >
                                  {sz}m
                                </button>
                              ))}
                            </div>

                            <span className="text-[10.5px] font-mono text-cyan-300 font-bold shrink-0">
                              {activeSurfaceSegment
                                ? `${activeSurfaceSegment.label} (${activeSurfaceSegment.index + 1}/${surfaceSegments.length})`
                                : ''}
                            </span>
                          </div>

                          {/* Segment Pills & Sliding Stepper */}
                          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                            <button
                              type="button"
                              disabled={surfaceActiveSegmentIdx <= 0}
                              onClick={() => jumpToSurfaceSegment(surfaceActiveSegmentIdx - 1)}
                              className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-30 disabled:pointer-events-none hover:bg-slate-700 text-white font-bold text-[10.5px] flex items-center gap-0.5 cursor-pointer"
                              title="Slide canvas back to previous segment (moves right)"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Prev</span>
                            </button>

                            <div className="flex items-center gap-0.5 max-w-[280px] sm:max-w-none overflow-x-auto no-scrollbar">
                              {surfaceSegments.map((seg) => (
                                <button
                                  key={seg.index}
                                  type="button"
                                  onClick={() => jumpToSurfaceSegment(seg.index)}
                                  className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] whitespace-nowrap transition-all cursor-pointer ${
                                    surfaceActiveSegmentIdx === seg.index
                                      ? 'bg-amber-500 text-slate-950 font-black shadow ring-1 ring-amber-300'
                                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                                  }`}
                                  title={`Jump to ${seg.label}`}
                                >
                                  {seg.label}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              disabled={surfaceActiveSegmentIdx >= surfaceSegments.length - 1}
                              onClick={() => jumpToSurfaceSegment(surfaceActiveSegmentIdx + 1)}
                              className="px-2.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-30 disabled:pointer-events-none text-slate-950 font-black text-[10.5px] flex items-center gap-0.5 shadow cursor-pointer"
                              title="Slide canvas forward to next segment (old slides left, next spawns right)"
                            >
                              <span>Next</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setCanvasZoom(1);
                                setCanvasPan({ x: 0, y: 0 });
                              }}
                              className="ml-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-[10px] flex items-center gap-1 cursor-pointer border border-cyan-500/30"
                              title="View full exposure overview"
                            >
                              <Maximize2 className="w-3 h-3" />
                              <span className="hidden sm:inline">Overview</span>
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="flex-1 min-h-0 relative flex items-center justify-center w-full h-full">
                      <svg
                        ref={canvasSvgRef}
                        data-window="face-cad-canvas"
                        data-element-id="face-cad-svg-canvas"
                        data-tool="geological-cad"
                        data-role="canvas"
                        viewBox={`${(500 - 500 / canvasZoom + canvasPan.x).toFixed(1)} ${(
                          500 -
                          500 / canvasZoom +
                          canvasPan.y
                        ).toFixed(1)} ${(1000 / canvasZoom).toFixed(1)} ${(1000 / canvasZoom).toFixed(1)}`}
                        preserveAspectRatio="xMidYMid meet"
                        style={{
                          backgroundColor: photoCanvasTheme === 'light' ? '#F8FAFC' : '#0B0F19',
                          width: '100%',
                          height: '100%',
                          maxWidth: '100%',
                          maxHeight: '100%',
                          cursor:
                            isCanvasPanMode ||
                            (isPanelMoveMode && (stage === 'joint_grouping' || activePanel !== 'face'))
                              ? 'grab'
                              : stage === 'field_canvas'
                              ? getFieldToolCursorDataUri(activeTool, lithologySubMode, {
                                  jointColor: (
                                    FIELD_JOINT_GROUP_COLORS[activeGroupingSet] ||
                                    FIELD_JOINT_GROUP_COLORS.unassigned
                                  ).stroke,
                                  rockColor:
                                    (activeRound.rockCustomColors || {})[selectedRockType] ||
                                    resolveRockDisplayInfo(selectedRockType, rememberedRocksList).colorTint,
                                  geoFeatureType: selectedGeoFeatureType,
                                })
                              : 'crosshair',
                        }}
                        onPointerDown={handleCanvasPointerDown}
                        onPointerMove={handleCanvasPointerMove}
                        onPointerUp={handleCanvasPointerUp}
                        onPointerCancel={handleCanvasPointerUp}
                        onPointerLeave={() => setSyncCursorCoord(null)}
                        className="w-full h-full touch-none select-none m-auto transition-all"
                      >
                <FieldMonochromeGeologicalPatterns
                  prefix="fcanv"
                  colorMode={activeRound.reportColorMode ?? 'color'}
                  symbolDensity={activeRound.lithologySymbolDensity ?? lithologySymbolDensity}
                  symbolDensityByPattern={activeRound.lithologyDensityByRock}
                  symbolAngleByPattern={activeRound.lithologyAngleByRock}
                  lithologyPatternAngle={lithologyPatternAngle}
                  alternatingAngleDeg={alternatingAngleDeg}
                  customColorsByRock={activeRound.rockCustomColors}
                  alternatingStrokes={[
                    ...activeRound.lithologyStrokes.filter(
                      (s) =>
                        (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                        (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
                    ),
                    ...(alternatingBandMode && alternatingRockIds.length >= 2
                      ? [
                          {
                            id: 'live-preview',
                            panel: activePanel,
                            rockType: selectedRockType,
                            rockName: 'Live Alternating Preview',
                            mode: 'region_fill' as const,
                            points: [],
                            brushRadius,
                            alternatingRockIds: [...alternatingRockIds],
                            alternateRockTypes: [...alternatingRockIds],
                            alternatingSpacingPx,
                            alternateSpacingPx: alternatingSpacingPx,
                            alternateAngleDeg: alternatingAngleDeg,
                          },
                        ]
                      : []),
                  ]}
                  rememberedRocks={rememberedRocksList}
                  extraLithologyDensities={activeRound.lithologyStrokes
                    .filter(
                      (s) =>
                        s.mode !== 'vein_band' &&
                        s.mode !== 'foliation_plane' &&
                        s.mode !== 'lithology_erase'
                    )
                    .map((s) => {
                      const rm = resolveRockDisplayInfo(s.rockType, rememberedRocksList);
                      const pid = s.patternId || rm.patternId || 'quartzite';
                      const dens = Math.round(
                        s.symbolDensity ??
                          activeRound.lithologyDensityByRock?.[s.rockType] ??
                          activeRound.lithologyDensityByRock?.[pid] ??
                          activeRound.lithologySymbolDensity ??
                          lithologySymbolDensity
                      );
                      const ang = Math.round(
                        s.patternAngleDeg ??
                          activeRound.lithologyAngleByRock?.[s.rockType] ??
                          activeRound.lithologyAngleByRock?.[pid] ??
                          activeRound.lithologyPatternAngle ??
                          lithologyPatternAngle ??
                          0
                      );
                      return { patId: pid, density: dens, angleDeg: ang };
                    })}
                  bandSymbolDensity={activeRound.veinBandSymbolDensity ?? veinBandSymbolDensity}
                />
                <FieldSvgMatlabFilterDefs round={activeRound} idPrefix="fcanv-matlab" />

                {(() => {
                  const tLayout = computeTCanvasLayout(activeLocation, activeRound);
                  const activeShaftPanelsForT =
                    isVerticalShaftMode ||
                    activeLocation.undergroundSubMode === 'vertical_shaft'
                      ? getActiveVerticalShaftPanels(activeRound)
                      : null;
                  const panelsToRender: FieldPanelId[] =
                    canvasViewMode === 'unfolded_t'
                      ? activeShaftPanelsForT
                        ? [
                            ...activeShaftPanelsForT.filter((p) => p !== 'face'),
                            'face',
                          ]
                        : [
                            ...(tLayout.faceGeom.hasLeftWall
                              ? (['left_wall'] as FieldPanelId[])
                              : []),
                            ...(tLayout.faceGeom.hasCrown ? (['crown'] as FieldPanelId[]) : []),
                            ...(tLayout.faceGeom.hasRightWall
                              ? (['right_wall'] as FieldPanelId[])
                              : []),
                            'face',
                          ]
                      : [activePanel];

                  const renderPanelBoxLayer = (panelId: FieldPanelId) => {
                    const isTCanvas = canvasViewMode === 'unfolded_t';
                    const pGeom = computePanelCanvasGeometry(panelId, activeLocation, activeRound);
                    const dispGeom = computeDisplayPanelGeometry(
                      panelId,
                      activeLocation,
                      activeRound,
                      activeStageTransformMode
                    );
                    const targetBox = isTCanvas
                      ? tLayout.boxes[panelId]
                      : {
                          x: dispGeom.boxX,
                          y: dispGeom.boxY,
                          w: dispGeom.boxW,
                          h: dispGeom.boxH,
                        };
                    const scaleFactor = isTCanvas
                      ? Math.min(
                          targetBox.w / Math.max(1, dispGeom.boxW),
                          targetBox.h / Math.max(1, dispGeom.boxH)
                        )
                      : 1;

                    const ptToBox = (p: FieldPoint2D): FieldPoint2D =>
                      isTCanvas
                        ? panelPointToTCanvasPoint(p, panelId, activeLocation, activeRound)
                        : panelId !== 'face'
                        ? mapPanelPointToUnfoldedBox(
                            p,
                            panelId,
                            pGeom,
                            targetBox,
                            activeRound,
                            activeStageTransformMode
                          )
                        : p;

                    const pLithStrokes =
                      stage === 'joint_grouping'
                        ? []
                        : activeRound.lithologyStrokes.filter((s) => s.panel === panelId);
                    const pTraces = activeRound.jointTraces.filter((t) => t.panel === panelId);
                    const pDipSurfaces = activeRound.dipPlaneSurfaces.filter(
                      (d) => d.panel === panelId
                    );
                    const pFeatures =
                      stage === 'joint_grouping'
                        ? []
                        : (activeRound.structuralFeatures || []).filter((f) => f.panel === panelId);
                    const pWaterMarks =
                      stage === 'joint_grouping'
                        ? []
                        : activeRound.waterMarks.filter((w) => w.panel === panelId);
                    const pPhoto =
                      activeRound.collectedPhotos
                        .slice()
                        .reverse()
                        .find((p) => p.panel === panelId) || null;

                    const mappedTracesForLabels = pTraces.map((t) => ({
                      ...t,
                      points: t.points.map(ptToBox),
                    }));
                    const dipObstacles = [
                      ...pDipSurfaces.map((ds) => {
                        const pts = ds.points.map(ptToBox);
                        let cx = 0;
                        let cy = 0;
                        pts.forEach((p) => {
                          cx += p.x;
                          cy += p.y;
                        });
                        return {
                          x: cx / Math.max(1, pts.length),
                          y: cy / Math.max(1, pts.length),
                          radius: isTCanvas ? 30 : 42,
                        };
                      }),
                      ...pFeatures.flatMap((ft) =>
                        ft.points.map((pt) => {
                          const mp = ptToBox(pt);
                          return { x: mp.x, y: mp.y, radius: isTCanvas ? 20 : 28 };
                        })
                      ),
                    ];
                    const effectiveLabelFontSize = isTCanvas
                      ? Math.max(8, Math.round(canvasTextSize * 0.78))
                      : canvasTextSize;
                    const pTraceLabelMap = computeTraceInlineLabelPlacements(mappedTracesForLabels, {
                      fontSize: effectiveLabelFontSize,
                      extraObstacles: dipObstacles,
                      isVerticalShaft: isVerticalShaftMode,
                      panelBounds: {
                        minX: targetBox.x,
                        maxX: targetBox.x + targetBox.w,
                        minY: targetBox.y,
                        maxY: targetBox.y + targetBox.h,
                      },
                      location: isTCanvas ? undefined : activeLocation,
                      round: isTCanvas ? undefined : activeRound,
                    });

                    const clipId = `field-panel-clip-${panelId}`;
                    const activeExcavationClipId = `field-panel-active-exc-clip-${panelId}`;
                    const excBounds = getPanelActiveExcavationBounds(
                      panelId,
                      activeLocation,
                      activeRound
                    );
                    const activeCornerA = ptToBox({ x: pGeom.boxX, y: excBounds.minY });
                    const activeCornerB = ptToBox({
                      x: pGeom.boxX + pGeom.boxW,
                      y: excBounds.maxY,
                    });
                    const activeClipX = Math.min(activeCornerA.x, activeCornerB.x);
                    const activeClipY = Math.min(activeCornerA.y, activeCornerB.y);
                    const activeClipW = excBounds.isPanelFullyLocked
                      ? 0
                      : Math.max(0, Math.abs(activeCornerB.x - activeCornerA.x));
                    const activeClipH = excBounds.isPanelFullyLocked
                      ? 0
                      : Math.max(0, Math.abs(activeCornerB.y - activeCornerA.y));

                    const faceOutlineDetails =
                      panelId === 'face'
                        ? computeFaceTunnelOutlineDetails(
                            activeLocation,
                            targetBox.x,
                            targetBox.y,
                            targetBox.w,
                            targetBox.h
                          )
                        : null;
                    const faceOutlineD = faceOutlineDetails
                      ? faceOutlineDetails.closedFillPathD
                      : '';
                    const faceWallStrokeD = faceOutlineDetails
                      ? faceOutlineDetails.wallStrokePathD
                      : '';

                    const isPanelActive = activePanel === panelId;
                    const isDrawingOnThisPanel =
                      isDrawing &&
                      (isTCanvas ? drawingPanelRef.current === panelId : activePanel === panelId) &&
                      currentPoints.length > 0;

                    return (
                      <g key={panelId}>
                        <defs>
                          <clipPath id={clipId}>
                            {panelId === 'face' ? (
                              <path d={faceOutlineD} />
                            ) : (
                              <rect
                                x={targetBox.x}
                                y={targetBox.y}
                                width={targetBox.w}
                                height={targetBox.h}
                              />
                            )}
                          </clipPath>
                          <clipPath id={activeExcavationClipId}>
                            <rect
                              x={activeClipX}
                              y={activeClipY}
                              width={activeClipW}
                              height={activeClipH}
                            />
                          </clipPath>
                          {/* Red channel filter for iron oxide staining */}
                          <filter id="split-filter-red-channel" colorInterpolationFilters="sRGB">
                            <feColorMatrix type="matrix" values="1.8 0 0 0 0  0 0.1 0 0 0  0 0 0.1 0 0  0 0 0 1 0" />
                            <feComponentTransfer>
                              <feFuncR type="linear" slope="1.3" intercept="-0.05" />
                            </feComponentTransfer>
                          </filter>

                          {/* Green channel filter for chlorite / epidote seams */}
                          <filter id="split-filter-green-channel" colorInterpolationFilters="sRGB">
                            <feColorMatrix type="matrix" values="0.1 0 0 0 0  0 1.8 0 0 0  0 0 0.1 0 0  0 0 0 1 0" />
                            <feComponentTransfer>
                              <feFuncG type="linear" slope="1.3" intercept="-0.05" />
                            </feComponentTransfer>
                          </filter>

                          {/* Blue channel filter for water seepage & moisture tracking */}
                          <filter id="split-filter-blue-channel" colorInterpolationFilters="sRGB">
                            <feColorMatrix type="matrix" values="0.1 0 0 0 0  0 0.1 0 0 0  0 0 1.9 0 0  0 0 0 1 0" />
                            <feComponentTransfer>
                              <feFuncB type="linear" slope="1.3" intercept="-0.05" />
                            </feComponentTransfer>
                          </filter>

                          {/* Ridge / Edge detection convolution kernel for joint traces */}
                          <filter id="split-filter-ridge" colorInterpolationFilters="sRGB">
                            <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 1 0" />
                            <feConvolveMatrix order="3 3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
                            <feComponentTransfer>
                              <feFuncR type="linear" slope="2.4" intercept="0.08" />
                              <feFuncG type="linear" slope="2.4" intercept="0.08" />
                              <feFuncB type="linear" slope="2.4" intercept="0.08" />
                            </feComponentTransfer>
                          </filter>

                          {/* False-color thermal / relief mapping for rock facet gradient */}
                          <filter id="split-filter-thermal" colorInterpolationFilters="sRGB">
                            <feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" result="lum" />
                            <feComponentTransfer in="lum">
                              <feFuncR type="table" tableValues="0.05 0.15 0.7 1.0 0.95" />
                              <feFuncG type="table" tableValues="0.05 0.6 0.9 0.3 0.1" />
                              <feFuncB type="table" tableValues="0.7 0.9 0.2 0.05 0.05" />
                            </feComponentTransfer>
                          </filter>
                        </defs>

                        {/* Master Tunnel Surface Interior White Background */}
                        {panelId === 'face' ? (
                          <path d={faceOutlineD} fill="#FFFFFF" />
                        ) : (
                          <rect
                            x={targetBox.x}
                            y={targetBox.y}
                            width={targetBox.w}
                            height={targetBox.h}
                            fill="#FFFFFF"
                            data-ideal-position="true"
                          />
                        )}

                        {/* Clipped Geological Mapping Layers (Reorderable via canvasLayerOrder & Shuffle Modal) */}
                        <g clipPath={`url(#${clipId})`}>
                          {canvasLayerOrder.map((layerKey) => {
                            if (canvasLayerVisibility[layerKey] === false) return null;

                            if (layerKey === 'photo') {
                              // Strictly never lay the photo on the primary tunnel canvas (photo is exclusively displayed on the second canvas in dual canvas mode)
                              return null;
                            }

                            if (layerKey === 'underlay_grid') {
                              return (
                                <FieldCanvasGeometryReferenceOverlay
                                  key="fcanv-layer-grid"
                                  activePanel={panelId}
                                  location={activeLocation}
                                  round={activeRound}
                                  boxX={targetBox.x}
                                  boxY={targetBox.y}
                                  boxW={targetBox.w}
                                  boxH={targetBox.h}
                                  layer="underlay_grid"
                                  stageMode={activeStageTransformMode}
                                  mappingDomain={mappingDomain}
                                  graphScaleMetersPerCm={surfaceParams.outcropGraphCmScaleMeters || 1.0}
                                />
                              );
                            }

                            if (layerKey === 'lithology') {
                              return (
                                <g
                                  key="fcanv-layer-lithology"
                                  clipPath={
                                    excBounds.hasBenchDivision
                                      ? `url(#${activeExcavationClipId})`
                                      : undefined
                                  }
                                >
                                  {/* 1 & 2. Lithology Region Strokes & Unified Vein / Foliation Bands */}
                                  {pLithStrokes.map((st, stIdx) => {
                            if (st.mode === 'lithology_erase') return null;
                            const isBand =
                              st.mode === 'vein_band' || st.mode === 'foliation_plane';
                            const rawPtsToMap = st.polygon && st.polygon.length >= 3 ? st.polygon : st.points;
                            const mappedPoints = rawPtsToMap.map(ptToBox);

                            if (isBand) {
                              const scaledBandStroke: FieldLithologyStroke = {
                                ...st,
                                points: mappedPoints,
                                brushRadius: Math.max(
                                  1,
                                  Math.round(st.brushRadius * scaleFactor)
                                ),
                                bandThicknessPx: st.bandThicknessPx
                                  ? Math.max(2, Math.round(st.bandThicknessPx * scaleFactor))
                                  : undefined,
                              };
                              return (
                                <FieldVeinFoliationBandSvgElement
                                  key={st.id}
                                  stroke={scaledBandStroke}
                                  round={activeRound}
                                  rememberedRocks={rememberedRocksList}
                                  colorMode={activeRound.reportColorMode ?? 'color'}
                                  isSelected={selectedVeinBandId === st.id}
                                  isReportSheet={isTCanvas}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActivePanel(panelId);
                                    setSelectedVeinBandId(st.id);
                                    setSelectedVeinRockId(st.rockType);
                                    const rm = resolveRockDisplayInfo(
                                      st.rockType,
                                      rememberedRocksList
                                    );
                                    const pid = st.patternId || rm.patternId || 'quartz_vein';
                                    const thick =
                                      st.bandThicknessPx ??
                                      activeRound.veinBandThicknessByType?.[st.rockType] ??
                                      activeRound.veinBandThicknessByType?.[pid] ??
                                      st.brushRadius * 2;
                                    const dens =
                                      st.symbolDensity ??
                                      activeRound.veinBandDensityByType?.[st.rockType] ??
                                      activeRound.veinBandDensityByType?.[pid] ??
                                      activeRound.veinBandSymbolDensity ??
                                      veinBandSymbolDensity;
                                    setVeinBandThicknessPx(thick);
                                    setVeinBandSymbolDensity(dens);
                                    if (st.foliationDipDirection !== undefined) {
                                      setLiveDipDirection(st.foliationDipDirection);
                                    }
                                    if (st.foliationDipAmount !== undefined) {
                                      setLiveDipAmount(st.foliationDipAmount);
                                    }
                                  }}
                                />
                              );
                            }

                            const subsequentErases = pLithStrokes
                              .slice(stIdx + 1)
                              .filter((s) => s.mode === 'lithology_erase' && s.points.length > 0);
                            const hasLiveLithErase =
                              isDrawingOnThisPanel &&
                              activeTool === '1_lithology' &&
                              lithologySubMode === 'erase_area';
                            const needsEraseMask = subsequentErases.length > 0 || hasLiveLithErase;
                            const maskId = needsEraseMask ? `fcanv-lith-mask-${st.id}` : undefined;

                            const d =
                              st.lineMode === 'linear'
                                ? mappedPoints
                                    .map(
                                      (p, idx) =>
                                        `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                                    )
                                    .join(' ')
                                : buildSmoothSvgPath(mappedPoints);
                            const rockMeta = resolveRockDisplayInfo(
                              st.rockType,
                              rememberedRocksList
                            );
                            const patId = st.patternId || rockMeta.patternId || 'quartzite';
                            const rawStrokeW =
                              st.brushRadius <= 8
                                ? Math.max(2, st.brushRadius)
                                : st.brushRadius * 2;
                            const effectiveStrokeWidth = Math.max(
                              2,
                              Math.round(rawStrokeW * scaleFactor)
                            );
                            const indivLithDens = Math.round(
                              st.symbolDensity ??
                                activeRound.lithologyDensityByRock?.[st.rockType] ??
                                activeRound.lithologyDensityByRock?.[patId] ??
                                activeRound.lithologySymbolDensity ??
                                lithologySymbolDensity
                            );
                            const isAltBandStroke =
                              (st.alternatingRockIds && st.alternatingRockIds.length >= 2) ||
                              (st.alternateRockTypes && st.alternateRockTypes.length >= 2);
                            const indivAngle = Math.round(
                              st.patternAngleDeg ??
                                activeRound.lithologyAngleByRock?.[st.rockType] ??
                                activeRound.lithologyAngleByRock?.[patId] ??
                                activeRound.lithologyPatternAngle ??
                                lithologyPatternAngle ??
                                0
                            );
                            const strokePatternUrl = isAltBandStroke
                              ? `url(#fcanv-alt-${st.id})`
                              : indivAngle !== 0
                              ? `url(#fcanv-${patId}-d${indivLithDens}-a${indivAngle})`
                              : `url(#fcanv-${patId}-d${indivLithDens})`;
                            const customRockCol =
                              st.customColor ||
                              (activeRound.rockCustomColors || {})[st.rockType];

                            return (
                              <g key={st.id}>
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
                                      {subsequentErases.map((er) => {
                                        const rawErW =
                                          er.brushRadius <= 8
                                            ? Math.max(2, er.brushRadius)
                                            : er.brushRadius * 2;
                                        return (
                                          <path
                                            key={er.id}
                                            d={buildSmoothSvgPath(er.points.map(ptToBox))}
                                            fill="none"
                                            stroke="black"
                                            strokeWidth={Math.max(
                                              2,
                                              Math.round(rawErW * scaleFactor)
                                            )}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          />
                                        );
                                      })}
                                      {hasLiveLithErase && (
                                        <path
                                          d={buildSmoothSvgPath(currentPoints.map(ptToBox))}
                                          fill="none"
                                          stroke="black"
                                          strokeWidth={Math.max(
                                            2,
                                            Math.round(
                                              (brushRadius <= 8
                                                ? Math.max(2, brushRadius)
                                                : brushRadius * 2) * scaleFactor
                                            )
                                          )}
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      )}
                                    </mask>
                                  </defs>
                                )}
                                {(() => {
                                  const isStrokeClosed = Boolean(
                                    st.isClosed ||
                                    (st.polygon && st.polygon.length >= 3) ||
                                    (mappedPoints.length >= 3 &&
                                      Math.hypot(
                                        mappedPoints[0].x - mappedPoints[mappedPoints.length - 1].x,
                                        mappedPoints[0].y - mappedPoints[mappedPoints.length - 1].y
                                      ) < 48)
                                  );
                                  const closedD = isStrokeClosed
                                    ? d.endsWith('Z') || d.endsWith('z')
                                      ? d
                                      : `${d} Z`
                                    : d;
                                  return (
                                    <>
                                      {isStrokeClosed && (
                                        <>
                                          <path
                                            d={closedD}
                                            fill={
                                              (activeRound.reportColorMode ?? 'color') === 'bw'
                                                ? '#ffffff'
                                                : customRockCol || rockMeta.colorTint || '#fef9c3'
                                            }
                                            fillOpacity={0.88}
                                            stroke="none"
                                            mask={maskId ? `url(#${maskId})` : undefined}
                                          />
                                          <path
                                            d={closedD}
                                            fill={strokePatternUrl}
                                            fillOpacity={0.92}
                                            stroke="none"
                                            mask={maskId ? `url(#${maskId})` : undefined}
                                          />
                                        </>
                                      )}
                                      {!isAltBandStroke &&
                                        (activeRound.reportColorMode ?? 'color') === 'color' && (
                                          <path
                                            d={d}
                                            fill="none"
                                            stroke={customRockCol || rockMeta.colorTint || '#fef9c3'}
                                            strokeWidth={effectiveStrokeWidth}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            mask={maskId ? `url(#${maskId})` : undefined}
                                          />
                                        )}
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke={strokePatternUrl}
                                        strokeWidth={effectiveStrokeWidth}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        mask={maskId ? `url(#${maskId})` : undefined}
                                      />
                                    </>
                                  );
                                })()}
                              </g>
                            );
                          })}
                        </g>
                      );
                    }

                    if (layerKey === 'dip_surfaces') {
                      return (
                        <g
                          key="fcanv-layer-dip-surfaces"
                          clipPath={
                            excBounds.hasBenchDivision
                              ? `url(#${activeExcavationClipId})`
                              : undefined
                          }
                        >
                          {/* 4. Dip Plane Surfaces */}
                          {pDipSurfaces.map((ds) => {
                            const mappedPts = ds.points.map(ptToBox);
                            const { outlinePolygon, centroid } = buildDipSurfaceOutlineAndCentroid(
                              mappedPts,
                              Math.max(4, Math.round(ds.brushRadius * scaleFactor))
                            );
                            const mappedPolyPts = ds.outlinePolygon?.length
                              ? ds.outlinePolygon.map(ptToBox)
                              : outlinePolygon;
                            const polyPts = mappedPolyPts
                              .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                              .join(' ');
                            const grp =
                              FIELD_JOINT_GROUP_COLORS[ds.setId || 'unassigned'] ||
                              FIELD_JOINT_GROUP_COLORS.unassigned;
                            const isSel = selectedDipSurfaceId === ds.id;
                            const tagPrefix =
                              ds.setId && ds.setId !== 'unassigned' ? `${ds.setId} ` : '';
                            const dipTickPts =
                              mappedPts.length >= 2 ? mappedPts : mappedPolyPts;
                            const {
                              ux: dipTickUx,
                              uy: dipTickUy,
                            } = computeTraceScreenDipTickVector(
                              dipTickPts,
                              panelId,
                              ds.dipDirection,
                              activeRound.tunnelDriveDirection
                            );
                            const dipTickLen = isTCanvas ? 12 : 18;
                            const dipTickX = centroid.x + dipTickUx * dipTickLen;
                            const dipTickY = centroid.y + dipTickUy * dipTickLen;
                            return (
                              <g
                                key={ds.id}
                                onPointerDown={(e) => {
                                  if (isInspectionModeActive) {
                                    e.stopPropagation();
                                    setActivePanel(panelId);
                                    handleOpen3DForDipSurface(ds.id);
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePanel(panelId);
                                  setSelectedDipSurfaceId(ds.id);
                                  setSelectedTraceId(null);
                                  setInspectedDipSurfaceId(ds.id);
                                  setInspectTargetType('dip_surface');
                                  setLiveDipDirection(ds.dipDirection);
                                  setLiveDipAmount(ds.dipAmount);
                                  if (activeTunnelSpatialGeometry) {
                                    setLiveCrownSign(
                                      isDipDirectionInwardForPanel(
                                        ds.dipDirection,
                                        ds.panel || panelId,
                                        activeTunnelSpatialGeometry
                                      ) === 'outwards'
                                        ? '-90'
                                        : '+90'
                                    );
                                  } else if (ds.crownDipSign) {
                                    setLiveCrownSign(ds.crownDipSign);
                                  }
                                  if (isInspectionModeActive) {
                                    handleOpen3DForDipSurface(ds.id);
                                    return;
                                  }
                                  if (stage === 'joint_grouping' && ds.setId !== activeGroupingSet) {
                                    pushUndoSnapshot();
                                    updateActiveRound((r) => ({
                                      ...r,
                                      dipPlaneSurfaces: r.dipPlaneSurfaces.map((item) =>
                                        item.id === ds.id
                                          ? { ...item, setId: activeGroupingSet }
                                          : item
                                      ),
                                    }));
                                  }
                                }}
                                className="cursor-pointer"
                              >
                                <polygon
                                  points={polyPts}
                                  fill={
                                    ds.setId && ds.setId !== 'unassigned'
                                      ? `${grp.fill}28`
                                      : 'rgba(15, 23, 42, 0.14)'
                                  }
                                  stroke={grp.stroke}
                                  strokeWidth={isSel ? '4' : '2.6'}
                                  strokeDasharray="8,4"
                                />
                                {ds.orientationMeasured !== false && (
                                  <g>
                                    <line
                                      x1={centroid.x}
                                      y1={centroid.y}
                                      x2={dipTickX}
                                      y2={dipTickY}
                                      stroke={grp.stroke}
                                      strokeWidth={isTCanvas ? '2.1' : '2.8'}
                                    />
                                    <circle
                                      cx={dipTickX}
                                      cy={dipTickY}
                                      r={isTCanvas ? '2.2' : '2.8'}
                                      fill={grp.stroke}
                                    />
                                  </g>
                                )}
                                <text
                                  x={centroid.x}
                                  y={centroid.y}
                                  dominantBaseline="central"
                                  textAnchor="middle"
                                  fontSize={isTCanvas ? effectiveLabelFontSize * 0.9 : effectiveLabelFontSize * 1.05}
                                  fontWeight="900"
                                  fill={grp.stroke}
                                  stroke="#ffffff"
                                  strokeWidth="3.5"
                                  paintOrder="stroke"
                                >
                                  {ds.orientationMeasured !== false
                                    ? `${tagPrefix}${String(ds.dipDirection).padStart(3, '0')}° / ${ds.dipAmount}°`
                                    : tagPrefix ? tagPrefix.trim() : 'Dip'}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    }

                    if (layerKey === 'features') {
                      return (
                        <g
                          key="fcanv-layer-features"
                          clipPath={
                            excBounds.hasBenchDivision
                              ? `url(#${activeExcavationClipId})`
                              : undefined
                          }
                        >
                          {/* 5. Geological / Structural Features */}
                          {pFeatures.map((feat) => (
                            <FieldStructuralFeatureSvgRenderer
                              key={feat.id}
                              feature={{
                                ...feat,
                                points: feat.points.map(ptToBox),
                              }}
                              scale={isTCanvas ? 0.85 : 1.25}
                              colorMode={activeRound.reportColorMode ?? 'color'}
                              tunnelDriveDirection={activeRound.tunnelDriveDirection}
                              isSelected={selectedFeatureId === feat.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActivePanel(panelId);
                                setSelectedFeatureId(feat.id);
                                setSelectedTraceId(null);
                                setSelectedDipSurfaceId(null);
                                setSelectedVeinBandId(null);
                                setLiveDipDirection(feat.dipDirection);
                                setLiveDipAmount(feat.dipAmount);
                              }}
                            />
                          ))}
                        </g>
                      );
                    }

                    if (layerKey === 'water') {
                      return (
                        <g
                          key="fcanv-layer-water"
                          clipPath={
                            excBounds.hasBenchDivision
                              ? `url(#${activeExcavationClipId})`
                              : undefined
                          }
                        >
                          {/* 6. Water Condition Symbols */}
                          {pWaterMarks.map((wm) => (
                            <FieldWaterSymbolSvgRenderer
                              key={wm.id}
                              water={{
                                ...wm,
                                points: wm.points.map(ptToBox),
                              }}
                              scale={isTCanvas ? 0.85 : 1.25}
                              colorMode={activeRound.reportColorMode ?? 'color'}
                            />
                          ))}
                        </g>
                      );
                    }

                    if (layerKey === 'joints') {
                      return (
                        <g
                          key="fcanv-layer-joints"
                          clipPath={
                            excBounds.hasBenchDivision
                              ? `url(#${activeExcavationClipId})`
                              : undefined
                          }
                        >
                          {/* 3. Joint Traces + Committed 3D Projected Cuts */}
                          {pTraces.map((tr) => {
                            const mappedPts = tr.points.map(ptToBox);
                            const d =
                              tr.lineMode === 'linear'
                                ? mappedPts
                                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                                    .join(' ')
                                : buildSmoothSvgPath(mappedPts);
                            const grpColor =
                              FIELD_JOINT_GROUP_COLORS[tr.setId || 'unassigned'] ||
                              FIELD_JOINT_GROUP_COLORS.unassigned;
                            const isProjected = Boolean(tr.isProjectedCut);
                            const isSel = isProjected
                              ? selectedTraceId === tr.projectedFromId ||
                                selectedDipSurfaceId === tr.projectedFromId
                              : selectedTraceId === tr.id;
                            const baseTrW = Math.max(1.2, Math.min(16, tr.strokeWidthPx ?? 3.6));
                            const isOriMeasured = tr.orientationMeasured !== false;
                            const prefixLabel =
                              tr.label ||
                              (tr.setId && tr.setId !== 'unassigned'
                                ? isProjected
                                  ? `${tr.setId}·P`
                                  : tr.setId
                                : isProjected
                                ? 'PROJ'
                                : 'J');
                            const placement = pTraceLabelMap[tr.id];
                            const inlineText = isOriMeasured
                              ? `${prefixLabel} ${String(tr.dipDirection).padStart(3, '0')}°/${tr.dipAmount}°`
                              : prefixLabel;

                            const {
                              mid,
                              ux: tickUx,
                              uy: tickUy,
                            } = computeTraceScreenDipTickVector(
                              mappedPts,
                              panelId,
                              tr.dipDirection,
                              activeRound.tunnelDriveDirection
                            );
                            const tickLen = isTCanvas ? 12 : 18;
                            const tickX = mid.x + tickUx * tickLen;
                            const tickY = mid.y + tickUy * tickLen;

                            const selectTraceOrProjectedSource = () => {
                              setActivePanel(panelId);
                              if (isProjected && tr.projectedFromId) {
                                if (tr.projectedSourceType === 'dip_surface') {
                                  setSelectedDipSurfaceId(tr.projectedFromId);
                                  setSelectedTraceId(null);
                                  setInspectedDipSurfaceId(tr.projectedFromId);
                                  setInspectTargetType('dip_surface');
                                } else {
                                  setSelectedTraceId(tr.projectedFromId);
                                  setSelectedDipSurfaceId(null);
                                  setInspectedJointId(tr.projectedFromId);
                                  setInspectTargetType('joint');
                                }
                              } else {
                                setSelectedTraceId(tr.id);
                                setSelectedDipSurfaceId(null);
                                setInspectedJointId(tr.id);
                                setInspectTargetType('joint');
                              }
                              setSelectedVeinBandId(null);
                              setSelectedFeatureId(null);
                              setLiveDipDirection(tr.dipDirection);
                              setLiveDipAmount(tr.dipAmount);
                              if (tr.crownDipSign) setLiveCrownSign(tr.crownDipSign);
                              if (!isProjected && tr.strokeWidthPx) {
                                setJointPencilSizePx(tr.strokeWidthPx);
                              }
                            };

                            return (
                              <g
                                key={tr.id}
                                onPointerDown={(e) => {
                                  if (isInspectionModeActive) {
                                    e.stopPropagation();
                                    setActivePanel(panelId);
                                    if (isProjected && tr.projectedFromId) {
                                      if (tr.projectedSourceType === 'dip_surface') {
                                        handleOpen3DForDipSurface(tr.projectedFromId);
                                      } else {
                                        handleOpen3DForJoint(tr.projectedFromId);
                                      }
                                    } else {
                                      handleOpen3DForJoint(tr.id);
                                    }
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectTraceOrProjectedSource();
                                  if (isInspectionModeActive) {
                                    if (isProjected && tr.projectedFromId) {
                                      if (tr.projectedSourceType === 'dip_surface') {
                                        handleOpen3DForDipSurface(tr.projectedFromId);
                                      } else {
                                        handleOpen3DForJoint(tr.projectedFromId);
                                      }
                                    } else {
                                      handleOpen3DForJoint(tr.id);
                                    }
                                    return;
                                  }
                                  if (
                                    stage === 'joint_grouping' &&
                                    !isProjected &&
                                    tr.setId !== activeGroupingSet
                                  ) {
                                    pushUndoSnapshot();
                                    updateActiveRound((r) => ({
                                      ...r,
                                      jointTraces: r.jointTraces.map((item) =>
                                        item.id === tr.id
                                          ? {
                                              ...item,
                                              setId: activeGroupingSet,
                                              label:
                                                activeGroupingSet === 'unassigned'
                                                  ? 'J'
                                                  : activeGroupingSet,
                                            }
                                          : item
                                      ),
                                    }));
                                  }
                                }}
                                className="cursor-pointer"
                              >
                                <path
                                  d={d}
                                  fill="none"
                                  stroke={grpColor.stroke}
                                  strokeOpacity={isProjected ? 0.85 : 1}
                                  strokeDasharray={isProjected ? '7,4' : undefined}
                                  strokeWidth={
                                    isSel
                                      ? (isTCanvas ? baseTrW * 0.75 : baseTrW) + 1.8
                                      : isTCanvas
                                      ? baseTrW * 0.75
                                      : baseTrW
                                  }
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />

                                {isOriMeasured && (
                                  <g opacity={isProjected ? 0.85 : 1}>
                                    <line
                                      x1={mid.x}
                                      y1={mid.y}
                                      x2={tickX}
                                      y2={tickY}
                                      stroke={grpColor.stroke}
                                      strokeWidth={isTCanvas ? '2.1' : '2.8'}
                                    />
                                    <circle
                                      cx={tickX}
                                      cy={tickY}
                                      r={isTCanvas ? '2.2' : '2.8'}
                                      fill={grpColor.stroke}
                                    />
                                  </g>
                                )}
                                {placement && (
                                  <g
                                    className="cursor-pointer group"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      selectTraceOrProjectedSource();
                                    }}
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      if (isProjected && tr.projectedFromId) {
                                        if (tr.projectedSourceType === 'dip_surface') {
                                          handleOpen3DForDipSurface(tr.projectedFromId);
                                        } else {
                                          handleOpen3DForJoint(tr.projectedFromId);
                                        }
                                      } else {
                                        handleOpen3DForJoint(tr.id);
                                      }
                                    }}
                                    onPointerUp={(e) => {
                                      if (isProjected && tr.projectedFromId) {
                                        e.stopPropagation();
                                        selectTraceOrProjectedSource();
                                      } else {
                                        handleJointTextPointerUp(e, tr.id);
                                      }
                                    }}
                                  >
                                    <title>
                                      {isProjected
                                        ? `Projected 3D Cut (${prefixLabel}): ${inlineText} · Click to highlight source plane`
                                        : `Joint ${prefixLabel}: ${inlineText} · Double-click or double-tap to inspect in 3D`}
                                    </title>
                                    <text
                                      x={placement.x}
                                      y={placement.y}
                                      dy="0.32em"
                                      textAnchor="middle"
                                      transform={`rotate(${placement.angleDeg.toFixed(
                                        1
                                      )}, ${placement.x.toFixed(1)}, ${placement.y.toFixed(1)})`}
                                      fontSize={effectiveLabelFontSize}
                                      fontWeight="900"
                                      fontFamily="Arial, sans-serif"
                                      fill={grpColor.stroke}
                                      stroke="#ffffff"
                                      strokeWidth="4.2"
                                      paintOrder="stroke"
                                    >
                                      {inlineText}
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          })}

                          {/* Live Free Plane Intersection Traces Preview on Active Face Mapping Canvas */}
                          {freePlaneDraft.active &&
                            freePlanePreviewCuts
                              .filter((fp) => fp.panel === panelId && fp.points.length >= 2)
                              .map((fp) => {
                                const mappedPts = fp.points.map(ptToBox);
                                const d = buildSmoothSvgPath(mappedPts);
                                const grpColor =
                                  FIELD_JOINT_GROUP_COLORS[fp.setId || 'unassigned'] ||
                                  FIELD_JOINT_GROUP_COLORS.J1;
                                const {
                                  mid,
                                  ux: tickUx,
                                  uy: tickUy,
                                  labelAngleDeg,
                                } = computeTraceScreenDipTickVector(
                                  mappedPts,
                                  panelId,
                                  fp.dipDirection,
                                  activeRound.tunnelDriveDirection
                                );
                                const tickLen = isTCanvas ? 14 : 20;
                                const tickX = mid.x + tickUx * tickLen;
                                const tickY = mid.y + tickUy * tickLen;
                                const lblX = mid.x - tickUx * (isTCanvas ? 10 : 14);
                                const lblY = mid.y - tickUy * (isTCanvas ? 10 : 14);
                                const fpPrefix =
                                  fp.setId && fp.setId !== 'unassigned' ? `${fp.setId}·FP` : 'FP';
                                const fpText = `${fpPrefix} ${String(fp.dipDirection).padStart(
                                  3,
                                  '0'
                                )}°/${fp.dipAmount}°`;

                                return (
                                  <g
                                    key={`${fp.id}-${panelId}`}
                                    className="pointer-events-none select-none"
                                  >
                                    <path
                                      d={d}
                                      fill="none"
                                      stroke={freePlaneDraft.isLocked ? '#f59e0b' : grpColor.stroke}
                                      strokeWidth={isTCanvas ? 3.2 : 4.2}
                                      strokeDasharray="8,4"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                    <line
                                      x1={mid.x}
                                      y1={mid.y}
                                      x2={tickX}
                                      y2={tickY}
                                      stroke={freePlaneDraft.isLocked ? '#f59e0b' : grpColor.stroke}
                                      strokeWidth={isTCanvas ? 2.4 : 3.0}
                                    />
                                    <circle
                                      cx={tickX}
                                      cy={tickY}
                                      r={isTCanvas ? 2.4 : 3.2}
                                      fill={freePlaneDraft.isLocked ? '#f59e0b' : grpColor.stroke}
                                    />
                                    <text
                                      x={lblX}
                                      y={lblY}
                                      dy="0.32em"
                                      textAnchor="middle"
                                      transform={`rotate(${labelAngleDeg.toFixed(
                                        1
                                      )}, ${lblX.toFixed(1)}, ${lblY.toFixed(1)})`}
                                      fontSize={effectiveLabelFontSize}
                                      fontWeight="900"
                                      fontFamily="Arial, sans-serif"
                                      fill={freePlaneDraft.isLocked ? '#d97706' : grpColor.stroke}
                                      stroke="#ffffff"
                                      strokeWidth="4.2"
                                      paintOrder="stroke"
                                    >
                                      {fpText}
                                    </text>
                                  </g>
                                );
                              })}
                        </g>
                      );
                    }

                    if (layerKey === 'design_outline') {
                      return (
                        <g
                          key="fcanv-layer-active-draw"
                          clipPath={
                            excBounds.hasBenchDivision
                              ? `url(#${activeExcavationClipId})`
                              : undefined
                          }
                        >
                          {/* Exact Outline Snap Target Ring when hovering or starting/ending near the tunnel outline */}
                          {outlineSnapPreviewPt &&
                            outlineSnapPreviewPt.panel === panelId &&
                            (() => {
                              const snapBoxPt = ptToBox(outlineSnapPreviewPt.point);
                              return (
                                <g className="pointer-events-none">
                                  <circle
                                    cx={snapBoxPt.x}
                                    cy={snapBoxPt.y}
                                    r={isTCanvas ? 5.5 : 8}
                                    fill="none"
                                    stroke="#10b981"
                                    strokeWidth="2.4"
                                  />
                                  <circle
                                    cx={snapBoxPt.x}
                                    cy={snapBoxPt.y}
                                    r={isTCanvas ? 2.2 : 3.2}
                                    fill="#10b981"
                                  />
                                </g>
                              );
                            })()}

                          {/* Active Live Drawing Stroke Preview OR Resumable Pending 2D Trace (Pencil, Spline, Polyline) */}
                          {((isDrawingOnThisPanel && currentPoints.length >= 1) ||
                            (isPencilTool && pending2DTrace && pending2DTrace.panel === panelId)) && (() => {
                            const activePendingPts =
                              isPencilTool &&
                              pending2DTrace &&
                              pending2DTrace.panel === panelId &&
                              (!isDrawingOnThisPanel || pending2DTrace.tool === activeTool)
                                ? pending2DTrace.points
                                : [];
                            const combinedRawPts = [
                              ...activePendingPts,
                              ...(isDrawingOnThisPanel ? currentPoints : []),
                            ];
                            const previewTool =
                              isPencilTool &&
                              pending2DTrace &&
                              pending2DTrace.panel === panelId &&
                              !isDrawingOnThisPanel
                                ? pending2DTrace.tool
                                : activeTool;
                            const previewSubTool: FeatureDrawSubTool =
                              isPencilTool &&
                              pending2DTrace &&
                              pending2DTrace.panel === panelId &&
                              !isDrawingOnThisPanel &&
                              pending2DTrace.subTool
                                ? pending2DTrace.subTool
                                : activeDrawSubTool;

                            // Include rubber-band hover point when in Spline or Polyline mode and not currently dragging
                            const ptsWithHover =
                              !isDrawingOnThisPanel &&
                              (previewSubTool === 'spline' || previewSubTool === 'polyline') &&
                              combinedRawPts.length >= 1 &&
                              hoverPanelPt &&
                              hoverPanelPt.panel === panelId
                                ? [...combinedRawPts, hoverPanelPt.point]
                                : combinedRawPts;

                            const isTraceTool =
                              previewTool === '3_joint_trace' ||
                              previewTool === '2_vein_foliation' ||
                              previewTool === '5_geo_feature' ||
                              previewTool === '4_dip_surface';

                            const canonicalPreviewPts =
                              ptsWithHover.length >= 2 && previewSubTool !== 'brush'
                                ? shapeTracePointsForSubTool(
                                    ptsWithHover,
                                    previewSubTool,
                                    panelId
                                  )
                                : ptsWithHover;
                            const livePreviewPts = canonicalPreviewPts.map(ptToBox);
                            const controlVertexPts = combinedRawPts.map(ptToBox);
                            const isLiveAltLith =
                              previewTool === '1_lithology' &&
                              lithologySubMode !== 'erase_area' &&
                              alternatingBandMode &&
                              alternatingRockIds.length >= 2;
                            const liveRockMeta = resolveRockDisplayInfo(selectedRockType, rememberedRocksList);
                            const livePatId = liveRockMeta.patternId || 'quartzite';
                            const liveLithDens = Math.round(
                              activeRound.lithologyDensityByRock?.[selectedRockType] ??
                                activeRound.lithologyDensityByRock?.[livePatId] ??
                                activeRound.lithologySymbolDensity ??
                                lithologySymbolDensity
                            );
                            const liveAngle = Math.round(
                              activeRound.lithologyAngleByRock?.[selectedRockType] ??
                                activeRound.lithologyAngleByRock?.[livePatId] ??
                                activeRound.lithologyPatternAngle ??
                                lithologyPatternAngle ??
                                0
                            );
                            const liveSingleLithUrl = liveAngle !== 0
                              ? `url(#fcanv-${livePatId}-d${liveLithDens}-a${liveAngle})`
                              : `url(#fcanv-${livePatId}-d${liveLithDens})`;
                            const liveStrokeColor =
                              previewTool === '1_lithology' && lithologySubMode === 'erase_area'
                                ? '#f43f5e'
                                : isLiveAltLith
                                ? 'url(#fcanv-alt-live-preview)'
                                : previewTool === '1_lithology'
                                ? previewSubTool !== 'brush'
                                  ? '#f59e0b'
                                  : liveSingleLithUrl
                                : previewTool === '3_joint_trace'
                                ? '#0f172a'
                                : previewTool === '6_water_mark'
                                ? '#0284c7'
                                : previewTool === '5_geo_feature'
                                ? '#b91c1c'
                                : '#d97706';
                            const rawLiveW =
                              previewTool === '1_lithology'
                                ? previewSubTool !== 'brush'
                                  ? 2.8
                                  : brushRadius <= 8
                                  ? Math.max(2, brushRadius)
                                  : brushRadius * 2
                                : previewTool === '3_joint_trace'
                                ? previewSubTool === 'brush'
                                  ? Math.max(2, Math.min(16, brushRadius / 4))
                                  : jointPencilSizePx
                                : previewTool === '5_geo_feature'
                                ? previewSubTool === 'brush'
                                  ? Math.max(2.5, Math.min(16, brushRadius / 4))
                                  : geoFeaturePencilSizePx
                                : previewTool === '4_dip_surface'
                                ? previewSubTool === 'brush'
                                  ? Math.max(10, brushRadius)
                                  : 3.5
                                : previewTool === '2_vein_foliation'
                                ? previewSubTool === 'brush'
                                  ? Math.max(8, brushRadius)
                                  : activeRound.veinBandThicknessByType?.[selectedVeinRockId] ??
                                    activeRound.defaultBandThicknessPx ??
                                    veinBandThicknessPx
                                : 4;
                            const liveStrokeW = Math.max(
                              1.5,
                              Number((rawLiveW * scaleFactor).toFixed(1))
                            );

                            let liveOriOverlay: React.ReactNode = null;
                            if (isTraceTool && canonicalPreviewPts.length >= 2) {
                              const isLiveOriMeasured = Boolean(
                                pending2DTrace &&
                                  pending2DTrace.panel === panelId &&
                                  pending2DTrace.editedByCompass
                              );
                              const previewDipDir =
                                pending2DTrace && pending2DTrace.panel === panelId && pending2DTrace.dipDirection !== undefined
                                  ? pending2DTrace.dipDirection
                                  : liveDipDirection;
                              const previewDipAmt =
                                pending2DTrace && pending2DTrace.panel === panelId && pending2DTrace.dipAmount !== undefined
                                  ? pending2DTrace.dipAmount
                                  : liveDipAmount;

                              const {
                                mid,
                                ux: tickUx,
                                uy: tickUy,
                                labelAngleDeg,
                              } = computeTraceScreenDipTickVector(
                                livePreviewPts,
                                panelId,
                                previewDipDir,
                                activeRound.tunnelDriveDirection
                              );
                              const halfOffset =
                                previewTool === '2_vein_foliation' ? liveStrokeW / 2 : 3;
                              const tickLen = halfOffset + (isTCanvas ? 14 : 22);
                              const tickX = mid.x + tickUx * tickLen;
                              const tickY = mid.y + tickUy * tickLen;

                              const prefixTag =
                                previewTool === '3_joint_trace'
                                  ? 'J'
                                  : previewTool === '2_vein_foliation'
                                  ? resolveRockDisplayInfo(
                                      selectedVeinRockId,
                                      store.rememberedRocks
                                    ).code
                                  : previewTool === '5_geo_feature'
                                  ? FIELD_STRUCTURAL_FEATURE_CATALOG.find(
                                      (f) => f.id === selectedGeoFeatureType
                                    )?.shortCode || 'FLT'
                                  : 'Dip';

                              const liveText = isLiveOriMeasured
                                ? `${prefixTag} ${String(previewDipDir).padStart(3, '0')}°/${previewDipAmt}°`
                                : prefixTag;

                              const lblX = mid.x - tickUx * (halfOffset + (isTCanvas ? 10 : 14));
                              const lblY = mid.y - tickUy * (halfOffset + (isTCanvas ? 10 : 14));

                              liveOriOverlay = (
                                <g>
                                  {isLiveOriMeasured && (
                                    <>
                                      <line
                                        x1={mid.x}
                                        y1={mid.y}
                                        x2={tickX}
                                        y2={tickY}
                                        stroke={liveStrokeColor}
                                        strokeWidth={isTCanvas ? '2.4' : '3.2'}
                                      />
                                      <circle
                                        cx={tickX}
                                        cy={tickY}
                                        r={isTCanvas ? '2.4' : '3.2'}
                                        fill={liveStrokeColor}
                                      />
                                    </>
                                  )}
                                  <text
                                    x={lblX}
                                    y={lblY}
                                    textAnchor="middle"
                                    transform={`rotate(${labelAngleDeg.toFixed(
                                      1
                                    )}, ${lblX.toFixed(1)}, ${lblY.toFixed(1)})`}
                                    fontSize={isTCanvas ? '13.5' : '18'}
                                    fontWeight="900"
                                    fontFamily="Arial, sans-serif"
                                    fill={liveStrokeColor}
                                    stroke="#ffffff"
                                    strokeWidth="3.5"
                                    paintOrder="stroke"
                                  >
                                    {liveText}
                                  </text>
                                </g>
                              );
                            } else if (previewTool === '6_water_mark' && livePreviewPts.length > 0) {
                              const midW = livePreviewPts[Math.floor(livePreviewPts.length / 2)];
                              liveOriOverlay = (
                                <g
                                  transform={`translate(${midW.x}, ${midW.y}) scale(${
                                    isTCanvas ? 0.85 : 1.25
                                  })`}
                                >
                                  <FieldWaterConditionGlyph
                                    condition={selectedWaterCondition}
                                    colorMode={activeRound.reportColorMode ?? 'color'}
                                  />
                                </g>
                              );
                            }

                            const livePathString =
                              livePreviewPts.length >= 2
                                ? previewSubTool === 'polyline'
                                  ? livePreviewPts
                                      .map(
                                        (p, idx) =>
                                          `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                                      )
                                      .join(' ')
                                  : buildSmoothSvgPath(livePreviewPts)
                                : '';

                            return (
                              <g>
                                {livePathString && (
                                  <path
                                    d={livePathString}
                                    fill="none"
                                    stroke={liveStrokeColor}
                                    strokeWidth={liveStrokeW}
                                    strokeOpacity={
                                      isLiveAltLith
                                        ? 0.92
                                        : previewTool === '1_lithology' ||
                                          previewTool === '4_dip_surface' ||
                                          previewTool === '2_vein_foliation'
                                        ? 0.55
                                        : 0.95
                                    }
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                )}
                                {previewTool === '1_lithology' &&
                                  previewSubTool !== 'brush' &&
                                  canonicalPreviewPts.length >= 2 &&
                                  (() => {
                                    const closure = resolveClosedLithologyPolygonFromTrace(
                                      canonicalPreviewPts,
                                      hoverPanelPt?.panel === panelId ? hoverPanelPt.point : null,
                                      panelId,
                                      activeLocation,
                                      activeRound
                                    );
                                    if (!closure || closure.polygon.length < 3) return null;
                                    const mappedClosed = closure.polygon.map(ptToBox);
                                    const closedD =
                                      mappedClosed
                                        .map(
                                          (p, i) =>
                                            `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                                        )
                                        .join(' ') + ' Z';
                                    let cx = 0;
                                    let cy = 0;
                                    mappedClosed.forEach((p) => {
                                      cx += p.x;
                                      cy += p.y;
                                    });
                                    cx /= mappedClosed.length;
                                    cy /= mappedClosed.length;

                                    return (
                                      <g className="pointer-events-none select-none">
                                        <path
                                          d={closedD}
                                          fill={liveSingleLithUrl}
                                          fillOpacity={0.34}
                                          stroke="#f59e0b"
                                          strokeWidth="1.8"
                                          strokeDasharray="5 3"
                                        />
                                        {closure.closureType === 'tunnel_outline' && (
                                          <path
                                            d={closedD}
                                            fill="none"
                                            stroke="#10b981"
                                            strokeWidth="2.5"
                                            strokeDasharray="4 2"
                                            opacity="0.85"
                                          />
                                        )}
                                        <rect
                                          x={cx - 105}
                                          y={cy - 14}
                                          width="210"
                                          height="28"
                                          rx="7"
                                          fill="#020617"
                                          fillOpacity="0.88"
                                          stroke="#f59e0b"
                                          strokeWidth="1.2"
                                        />
                                        <text
                                          x={cx}
                                          y={cy + 4}
                                          textAnchor="middle"
                                          fill="#fbbf24"
                                          fontSize="10"
                                          fontWeight="900"
                                          fontFamily="system-ui, sans-serif"
                                        >
                                          👆 Click inside to fill {liveRockMeta.name}
                                        </text>
                                      </g>
                                    );
                                  })()}
                                {/* Render start anchor & control point vertices for Pencil, Spline, and Polyline */}
                                {previewSubTool !== 'brush' &&
                                  controlVertexPts.map((vp, vIdx) => {
                                    const isEndpoint =
                                      vIdx === 0 || vIdx === controlVertexPts.length - 1;
                                    if (
                                      previewSubTool === 'pencil' &&
                                      !isEndpoint
                                    ) {
                                      return null;
                                    }
                                    return (
                                      <circle
                                        key={`ctrl-v-${vIdx}`}
                                        cx={vp.x}
                                        cy={vp.y}
                                        r={isEndpoint ? (isTCanvas ? 4 : 5.5) : isTCanvas ? 3 : 4}
                                        fill={vIdx === 0 ? '#10b981' : '#f59e0b'}
                                        stroke="#ffffff"
                                        strokeWidth="1.8"
                                      />
                                    );
                                  })}
                                {liveOriOverlay}
                              </g>
                            );
                          })()}
                        </g>
                      );
                    }

                    return null;
                  })}
                  {mappingDomain === 'ROCK_SURFACE' &&
                    canvasLayerVisibility.underlay_grid !== false && (
                      <FieldCanvasGeometryReferenceOverlay
                        key="fcanv-layer-outcrop-overlay-grid"
                        activePanel={panelId}
                        location={activeLocation}
                        round={activeRound}
                        boxX={targetBox.x}
                        boxY={targetBox.y}
                        boxW={targetBox.w}
                        boxH={targetBox.h}
                        layer="overlay_grid"
                        stageMode={activeStageTransformMode}
                        mappingDomain={mappingDomain}
                        graphScaleMetersPerCm={surfaceParams.outcropGraphCmScaleMeters || 1.0}
                      />
                    )}
                </g>

                        {/* Authoritative Master Tunnel Geometry Outline (omits wall stroke on open/unclosed custom shape portions) */}
                        {panelId === 'face' ? (
                          <path
                            d={faceWallStrokeD}
                            fill="none"
                            stroke={isPanelActive ? '#0284C7' : '#0F172A'}
                            strokeWidth={isPanelActive ? '3.5' : '2.5'}
                          />
                        ) : (
                          <rect
                            x={targetBox.x}
                            y={targetBox.y}
                            width={targetBox.w}
                            height={targetBox.h}
                            fill="none"
                            stroke={isPanelActive ? '#0284C7' : '#0F172A'}
                            strokeWidth={isPanelActive ? '3.5' : '2.5'}
                          />
                        )}

                        {(!isTCanvas || panelId !== 'face') && (
                          <FieldCanvasGeometryReferenceOverlay
                            activePanel={panelId}
                            location={activeLocation}
                            round={activeRound}
                            boxX={targetBox.x}
                            boxY={targetBox.y}
                            boxW={targetBox.w}
                            boxH={targetBox.h}
                            layer="overlay_labels"
                            compact={isTCanvas}
                            isActivePanel={isPanelActive}
                            stageMode={activeStageTransformMode}
                            mappingDomain={mappingDomain}
                            graphScaleMetersPerCm={surfaceParams.outcropGraphCmScaleMeters || 1.0}
                          />
                        )}

                        {/* Segment Grid & Boundary Markers for Surface Mapping */}
                        {panelId === 'face' && mappingDomain !== 'TUNNEL' && surfaceSegments.length > 1 && (
                          <g className="pointer-events-none opacity-90">
                            {surfaceSegments.map((seg, sIdx) => {
                              const pxPerM = targetBox.w / Math.max(0.5, activeLocation.widthM || 10);
                              const bX = targetBox.x + seg.stationFromM * pxPerM;
                              const bW = seg.spanM * pxPerM;
                              const isActiveSeg = isSurfaceSegmentedMode && surfaceActiveSegmentIdx === sIdx;
                              return (
                                <g key={`face-seg-${seg.index}`}>
                                  {/* Active Segment Tinted Region */}
                                  {isActiveSeg && (
                                    <rect
                                      x={bX}
                                      y={targetBox.y}
                                      width={bW}
                                      height={targetBox.h}
                                      fill="rgba(245, 158, 11, 0.08)"
                                      stroke="#F59E0B"
                                      strokeWidth="2.5"
                                      strokeDasharray="6 3"
                                    />
                                  )}

                                  {/* Boundary Division Line */}
                                  {sIdx > 0 && (
                                    <line
                                      x1={bX}
                                      y1={targetBox.y}
                                      x2={bX}
                                      y2={targetBox.y + targetBox.h}
                                      stroke="#F59E0B"
                                      strokeWidth="2"
                                      strokeDasharray="4 4"
                                      opacity="0.85"
                                    />
                                  )}

                                  {/* Boundary Metric Station Label */}
                                  <text
                                    x={bX + 4}
                                    y={targetBox.y + 14}
                                    fontSize="10"
                                    fontWeight="900"
                                    fill="#F59E0B"
                                    stroke="rgba(0,0,0,0.85)"
                                    strokeWidth="3"
                                    paintOrder="stroke"
                                    fontFamily="IBM Plex Mono, monospace"
                                  >
                                    {seg.stationFromM.toFixed(1)}m
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        )}
                      </g>
                    );
                  };

                  return (
                    <>
                      {panelsToRender.map((pid) => renderPanelBoxLayer(pid))}

                      {/* Top Center Face Title & Shape-Adaptive 1m Reference Ticks in 4-Panel Unfolded View */}
                      {canvasViewMode === 'unfolded_t' && mappingDomain !== 'ROCK_SURFACE' && (() => {
                        const driveStr = String(activeRound.tunnelDriveDirection).padStart(3, '0');
                        const tFaceDetails = computeFaceTunnelOutlineDetails(
                          activeLocation,
                          tLayout.faceX,
                          tLayout.faceY,
                          tLayout.faceW,
                          tLayout.faceH
                        );
                        return (
                          <g className="pointer-events-none select-none" fontFamily="IBM Plex Mono, monospace">
                            {tFaceDetails.ticks
                              .filter((tk) => tk.zone !== 'invert')
                              .map((tk, idx) => (
                                <line
                                  key={`tface-tk-${idx}`}
                                  x1={tk.x}
                                  y1={tk.y}
                                  x2={tk.x + tk.nx * 7}
                                  y2={tk.y + tk.ny * 7}
                                  stroke="#0369A1"
                                  strokeWidth="1.8"
                                />
                              ))}
                            <text
                              x={tLayout.faceX + tLayout.faceW / 2}
                              y={tLayout.faceY - 14}
                              textAnchor="middle"
                              fontSize="15.5"
                              fontWeight="900"
                              fill={activePanel === 'face' ? '#0284C7' : '#0F172A'}
                              stroke="rgba(255,255,255,0.92)"
                              strokeWidth="3.5"
                              paintOrder="stroke"
                            >
                              {(() => {
                                const dimStr =
                                  mappingDomain === 'BENCH'
                                    ? `${tLayout.tunnelW}m L × ${tLayout.tunnelH}m Hb | Strike ${driveStr}° ▲`
                                    : mappingDomain === 'TRENCH'
                                    ? `${tLayout.tunnelW}m Wt × ${tLayout.tunnelH}m Dt | Axis ${driveStr}° ▲`
                                    : mappingDomain === 'SLOPE'
                                    ? `${tLayout.tunnelW}m W × ${tLayout.tunnelH}m Hs | Strike ${driveStr}° ▲`
                                    : `${tLayout.tunnelW}m W × ${tLayout.tunnelH}m H | Drive ${driveStr}° ▲`;
                                return `${domainPanelMap.face.shortLabel.toUpperCase()} (${dimStr})`;
                              })()}
                            </text>
                          </g>
                        );
                      })()}
                      {/* Cross-Portion Boundary Continuation Snap Beacon */}
                      {boundarySnapBeacon && boundarySnapBeacon.panel === activePanel && (() => {
                        const bp = boundarySnapBeacon.point;
                        const bx = Math.min(680, Math.max(24, bp.x + 14));
                        const by = Math.min(930, Math.max(28, bp.y - 18));
                        return (
                          <g className="select-none">
                            <circle
                              cx={bp.x}
                              cy={bp.y}
                              r="18"
                              fill="none"
                              stroke="#06B6D4"
                              strokeWidth="3"
                              className="animate-ping pointer-events-none"
                              opacity="0.85"
                            />
                            <circle
                              cx={bp.x}
                              cy={bp.y}
                              r="7"
                              fill="#06B6D4"
                              stroke="#FFFFFF"
                              strokeWidth="2"
                              className="pointer-events-none"
                            />
                            <rect
                              x={bx}
                              y={by}
                              width="265"
                              height="24"
                              rx="6"
                              fill="rgba(8, 51, 68, 0.95)"
                              stroke="#22D3EE"
                              strokeWidth="1.5"
                              className="pointer-events-none"
                            />
                            <text
                              x={bx + 8}
                              y={by + 15.5}
                              fontSize="9.5"
                              fontWeight="900"
                              fill="#A5F3FC"
                              fontFamily="IBM Plex Mono, monospace"
                              className="pointer-events-none"
                            >
                              {`🔗 Start from ${boundarySnapBeacon.sourcePanelLabel} (${boundarySnapBeacon.label})`}
                            </text>
                          </g>
                        );
                      })()}
                      {/* Glowing Continuation Anchor & Direct On-Canvas Confirm Button at last trace point */}
                      {pending2DTrace && pending2DTrace.points.length >= 1 && (() => {
                        const lastPt = pending2DTrace.points[pending2DTrace.points.length - 1];
                        if (!lastPt) return null;
                        const canConfirmHere = pending2DTrace.points.length >= 2;
                        const badgeX = Math.min(720, Math.max(24, lastPt.x + 10));
                        const badgeY = Math.min(930, Math.max(28, lastPt.y - 16));
                        return (
                          <g className="select-none">
                            <circle
                              cx={lastPt.x}
                              cy={lastPt.y}
                              r="13"
                              fill="none"
                              stroke="#10B981"
                              strokeWidth="2.5"
                              className="animate-ping pointer-events-none"
                              opacity="0.8"
                            />
                            <circle
                              cx={lastPt.x}
                              cy={lastPt.y}
                              r="5.5"
                              fill="#10B981"
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                              className="pointer-events-none"
                            />
                            <rect
                              x={badgeX}
                              y={badgeY}
                              width="148"
                              height="22"
                              rx="5"
                              fill="rgba(15, 23, 42, 0.94)"
                              stroke="#10B981"
                              strokeWidth="1"
                              className="pointer-events-none"
                            />
                            <text
                              x={badgeX + 6}
                              y={badgeY + 14.5}
                              fontSize="9.5"
                              fontWeight="bold"
                              fill="#34D399"
                              fontFamily="IBM Plex Mono, monospace"
                              className="pointer-events-none"
                            >
                              {isCanvasPanMode
                                ? '✋ Canvas Move active'
                                : '📍 Draw to continue'}
                            </text>
                            {canConfirmHere && (
                              <g
                                className="cursor-pointer pointer-events-auto"
                                onPointerDown={(ev) => {
                                  ev.stopPropagation();
                                  ev.preventDefault();
                                  commitPending2DTraceToRound(pending2DTrace);
                                }}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  commitPending2DTraceToRound(pending2DTrace);
                                }}
                              >
                                <rect
                                  x={badgeX + 154}
                                  y={badgeY}
                                  width="84"
                                  height="22"
                                  rx="5"
                                  fill="#10B981"
                                  stroke="#A7F3D0"
                                  strokeWidth="1.5"
                                />
                                <text
                                  x={badgeX + 196}
                                  y={badgeY + 14.5}
                                  textAnchor="middle"
                                  fontSize="10.5"
                                  fontWeight="900"
                                  fill="#022C22"
                                  fontFamily="IBM Plex Mono, monospace"
                                >
                                  ✓ Confirm
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })()}
                    </>
                  );
                })()}
              </svg>

              {/* Tablet Stylus Geological HUD, Telemetry Pill & Quick Radial Menu */}
              <StylusHudAndQuickRadialMenu
                telemetry={stylusTelemetry}
                radialMenuPos={radialMenuPos}
                onCloseRadialMenu={() => setRadialMenuPos(null)}
                onSelectRadialAction={handleRadialAction}
                applyStylusTiltToDip={applyStylusTiltToDip}
                onToggleApplyStylusTiltToDip={() => setApplyStylusTiltToDip((prev) => !prev)}
                palmRejectionMode={palmRejectionMode}
                onChangePalmRejectionMode={setPalmRejectionMode}
              />

              {/* Temporary Toast / Status Message Banner */}
              {statusMessage && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-auto max-w-md px-3.5 py-2 rounded-lg bg-slate-900/95 border border-amber-500/80 text-amber-200 text-xs shadow-2xl flex items-center gap-2 backdrop-blur animate-fade-in">
                  <span className="font-semibold">{statusMessage}</span>
                  <button
                    type="button"
                    onClick={() => setStatusMessage(null)}
                    className="ml-2 text-slate-400 hover:text-white p-0.5 rounded cursor-pointer leading-none text-base"
                    aria-label="Dismiss toast"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Resumable 2D Trace Confirmation Bar for Pencil, Spline & Polyline + Cross-Portion Continuation */}
              <FieldCanvasFloatingControls
                isPencilTool={isPencilTool}
                pending2DTrace={pending2DTrace}
                setPending2DTrace={setPending2DTrace}
                isCanvasPanMode={isCanvasPanMode}
                setIsCanvasPanMode={setIsCanvasPanMode}
                mappingDomain={mappingDomain}
                isVerticalShaftMode={isVerticalShaftMode}
                isSurfaceSegmentedMode={isSurfaceSegmentedMode}
                surfaceActiveSegmentIdx={surfaceActiveSegmentIdx}
                surfaceSegments={surfaceSegments}
                onJumpToSurfaceSegment={jumpToSurfaceSegment}
                onCommitPending2DTrace={(item) => {
                  if (item && item.points.length >= 2 && item.tool !== '3_joint_trace') {
                    const bOpt = resolveCrossPortionBoundaryExtension(item.points, item.panel);
                    commitPending2DTraceToRound(item);
                    setLastCompletedBoundaryOption(bOpt);
                  } else {
                    commitPending2DTraceToRound(item);
                  }
                }}
                boundaryExtensionOption={
                  pendingLinkedContinuationPrompt ? null : activeBoundaryExtensionOption
                }
                onExtendToRelatedPortion={handleExtendToRelatedPortion}
                onDismissBoundaryOption={() => setLastCompletedBoundaryOption(null)}
              />
            </div>
          </div>

          {/* 2. TUNNEL ROCK PHOTO CANVAS (2D OUTLINE-FITTED PORTION PHOTO WITH GEOLOGICAL FILTERS) */}
          {isDualCanvasActive && (
            <div
              className={`flex-1 min-w-0 min-h-0 flex flex-col ${
                photoCanvasTheme === 'light'
                  ? 'bg-slate-100'
                  : 'bg-slate-950'
              } overflow-hidden relative w-full h-full ${
                dualCanvasMobileTab === 'map' ? 'hidden' : 'flex'
              }`}
            >
              {/* Photo SVG Canvas with Outline-Fitted Photo & Synced Drawing — Identical sizing & aspect ratio to Left CAD Canvas */}
              <div className={`flex-1 min-h-0 relative flex items-center justify-center w-full h-full ${
                photoCanvasTheme === 'light' ? 'bg-[#E2E8F0]' : 'bg-slate-950'
              }`}>
                <svg
                  ref={photoCanvasSvgRef}
                  data-window="face-photo-fitted-2d"
                  data-element-id="face-photo-fitted-svg-canvas"
                  data-tool="photogrammetry-fit"
                  data-role="canvas"
                  viewBox={`${(500 - 500 / canvasZoom + canvasPan.x).toFixed(1)} ${(
                    500 -
                    500 / canvasZoom +
                    canvasPan.y
                  ).toFixed(1)} ${(1000 / canvasZoom).toFixed(1)} ${(1000 / canvasZoom).toFixed(1)}`}
                  preserveAspectRatio="xMidYMid meet"
                  style={{
                    backgroundColor: photoCanvasTheme === 'light' ? '#E2E8F0' : '#020617',
                    width: '100%',
                    height: '100%',
                    maxWidth: '100%',
                    maxHeight: '100%',
                    cursor:
                      isCanvasPanMode
                        ? 'grab'
                        : getFieldToolCursorDataUri(activeTool, lithologySubMode, {
                            jointColor: (
                              FIELD_JOINT_GROUP_COLORS[activeGroupingSet] ||
                              FIELD_JOINT_GROUP_COLORS.unassigned
                            ).stroke,
                            rockColor:
                              (activeRound.rockCustomColors || {})[selectedRockType] ||
                              resolveRockDisplayInfo(selectedRockType, rememberedRocksList).colorTint,
                            geoFeatureType: selectedGeoFeatureType,
                          }),
                  }}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onPointerLeave={() => setSyncCursorCoord(null)}
                  className="w-full h-full touch-none select-none m-auto transition-all"
                >
                  <defs>
                    {/* Red channel filter for iron oxide staining */}
                    <filter id="split-filter-red-channel" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values="1.8 0 0 0 0  0 0.1 0 0 0  0 0 0.1 0 0  0 0 0 1 0" />
                      <feComponentTransfer>
                        <feFuncR type="linear" slope="1.3" intercept="-0.05" />
                      </feComponentTransfer>
                    </filter>

                    {/* Green channel filter for chlorite / epidote seams */}
                    <filter id="split-filter-green-channel" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values="0.1 0 0 0 0  0 1.8 0 0 0  0 0 0.1 0 0  0 0 0 1 0" />
                      <feComponentTransfer>
                        <feFuncG type="linear" slope="1.3" intercept="-0.05" />
                      </feComponentTransfer>
                    </filter>

                    {/* Blue channel filter for water seepage & moisture tracking */}
                    <filter id="split-filter-blue-channel" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values="0.1 0 0 0 0  0 0.1 0 0 0  0 0 1.9 0 0  0 0 0 1 0" />
                      <feComponentTransfer>
                        <feFuncB type="linear" slope="1.3" intercept="-0.05" />
                      </feComponentTransfer>
                    </filter>

                    {/* Ridge / Edge detection convolution kernel for joint traces */}
                    <filter id="split-filter-ridge" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 1 0" />
                      <feConvolveMatrix order="3 3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
                      <feComponentTransfer>
                        <feFuncR type="linear" slope="2.4" intercept="0.08" />
                        <feFuncG type="linear" slope="2.4" intercept="0.08" />
                        <feFuncB type="linear" slope="2.4" intercept="0.08" />
                      </feComponentTransfer>
                    </filter>

                    {/* False-color thermal / relief mapping for rock facet gradient */}
                    <filter id="split-filter-thermal" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" result="lum" />
                      <feComponentTransfer in="lum">
                        <feFuncR type="table" tableValues="0.05 0.15 0.7 1.0 0.95" />
                        <feFuncG type="table" tableValues="0.05 0.6 0.9 0.3 0.1" />
                        <feFuncB type="table" tableValues="0.7 0.9 0.2 0.05 0.05" />
                      </feComponentTransfer>
                    </filter>
                  </defs>

                  {(() => {
                    const dispGeom = computeDisplayPanelGeometry(
                      activePanel,
                      activeLocation,
                      activeRound,
                      activeStageTransformMode
                    );
                    const targetBox = {
                      x: dispGeom.boxX,
                      y: dispGeom.boxY,
                      w: dispGeom.boxW,
                      h: dispGeom.boxH,
                    };
                    const faceOutline =
                      activePanel === 'face'
                        ? computeFaceTunnelOutlineDetails(
                            activeLocation,
                            targetBox.x,
                            targetBox.y,
                            targetBox.w,
                            targetBox.h
                          )
                        : null;
                    const panelOutlinePathD =
                      faceOutline?.closedFillPathD ||
                      `M ${targetBox.x} ${targetBox.y} L ${targetBox.x + targetBox.w} ${targetBox.y} L ${targetBox.x + targetBox.w} ${targetBox.y + targetBox.h} L ${targetBox.x} ${targetBox.y + targetBox.h} Z`;

                    const clipPathId = `split-panel-clip-${activePanel}`;

                    // Calculate CSS filter based on selected filter mode and user brightness/contrast
                    let computedCssFilter = `brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    if (splitPhotoFilter === 'negative') {
                      computedCssFilter = `invert(100%) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    } else if (splitPhotoFilter === 'bw_contrast') {
                      computedCssFilter = `grayscale(100%) contrast(${Math.round(photoContrast * 1.8)}%) brightness(${photoBrightness}%)`;
                    } else if (splitPhotoFilter === 'sepia') {
                      computedCssFilter = `sepia(100%) contrast(${Math.round(photoContrast * 1.3)}%) brightness(${photoBrightness}%)`;
                    } else if (splitPhotoFilter === 'clahe') {
                      computedCssFilter = `contrast(${Math.round(photoContrast * 1.6)}%) saturate(160%) brightness(${photoBrightness}%)`;
                    } else if (splitPhotoFilter === 'rgb_red') {
                      computedCssFilter = `url(#split-filter-red-channel) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    } else if (splitPhotoFilter === 'rgb_green') {
                      computedCssFilter = `url(#split-filter-green-channel) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    } else if (splitPhotoFilter === 'rgb_blue') {
                      computedCssFilter = `url(#split-filter-blue-channel) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    } else if (splitPhotoFilter === 'ridge_edge') {
                      computedCssFilter = `url(#split-filter-ridge) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    } else if (splitPhotoFilter === 'thermal') {
                      computedCssFilter = `url(#split-filter-thermal) brightness(${photoBrightness}%) contrast(${photoContrast}%)`;
                    }

                    return (
                      <>
                        {/* Clipped Outline for Active Portion */}
                        <clipPath id={clipPathId}>
                          <path d={panelOutlinePathD} />
                        </clipPath>

                        {/* Background Tunnel Profile Grid & Outline Area */}
                        <path
                          d={panelOutlinePathD}
                          fill={photoCanvasTheme === 'light' ? '#E2E8F0' : '#1E293B'}
                          stroke="#0284C7"
                          strokeWidth="2.5"
                        />

                        {/* Outline-Fitted Photo for the exact active tunnel portion */}
                        {effectiveActivePanelPhotoDataUrl && (
                          <FittedPanelPhotoSvgImage
                            photoUrl={effectiveActivePanelPhotoDataUrl}
                            fitConfig={getFieldPhotoFitConfig(activeRound, activePanel)}
                            boxX={targetBox.x}
                            boxY={targetBox.y}
                            boxW={targetBox.w}
                            boxH={targetBox.h}
                            clipPathId={clipPathId}
                            cssFilter={computedCssFilter}
                            overrideOpacity={1}
                          />
                        )}

                        {/* Portion-specific Tunnel Reference Grid, Springline (SPL), Centerline (CL) */}
                        <FieldCanvasGeometryReferenceOverlay
                          activePanel={activePanel}
                          location={activeLocation}
                          round={activeRound}
                          boxX={targetBox.x}
                          boxY={targetBox.y}
                          boxW={targetBox.w}
                          boxH={targetBox.h}
                          layer="underlay_grid"
                          stageMode={activeStageTransformMode}
                          mappingDomain={mappingDomain}
                          graphScaleMetersPerCm={surfaceParams.outcropGraphCmScaleMeters || 1.0}
                        />

                        {/* Outer Profile Golden Perimeter Line */}
                        <path
                          d={panelOutlinePathD}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="2.5"
                        />

                        {/* Real-time Drawing Stroke overlay (syncs as user draws on either canvas!) */}
                        {isDrawing && currentPoints.length >= 2 && (
                          <path
                            d={buildSmoothSvgPath(currentPoints)}
                            fill="none"
                            stroke={
                              activeTool === '1_lithology'
                                ? '#38BDF8'
                                : (
                                    FIELD_JOINT_GROUP_COLORS[activeGroupingSet] ||
                                    FIELD_JOINT_GROUP_COLORS.unassigned
                                  ).stroke
                            }
                            strokeWidth={Math.max(2.5, Math.min(8, jointPencilSizePx))}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {/* Real-time Pending 2D Trace overlay */}
                        {pending2DTrace && pending2DTrace.points.length >= 2 && (
                          <path
                            d={buildSmoothSvgPath(pending2DTrace.points)}
                            fill="none"
                            stroke="#FACC15"
                            strokeWidth="3"
                            strokeDasharray="5 3"
                            strokeLinecap="round"
                          />
                        )}

                        {/* Peek Traces on Photo (Confirmed Joint Traces & Geology) */}
                        {isPeekingTracesOnPhoto && (
                          <g className="pointer-events-none opacity-90">
                            {panelTraces.map((trItem) => {
                              const grpCol =
                                FIELD_JOINT_GROUP_COLORS[trItem.setId || 'unassigned'] ||
                                FIELD_JOINT_GROUP_COLORS.unassigned;
                              return (
                                <path
                                  key={`peek-tr-${trItem.id}`}
                                  d={buildSmoothSvgPath(trItem.points)}
                                  fill="none"
                                  stroke={grpCol.stroke}
                                  strokeWidth={Math.max(2, trItem.strokeWidthPx || 2)}
                                  strokeLinecap="round"
                                />
                              );
                            })}
                          </g>
                        )}
                      </>
                    );
                  })()}
                </svg>
              </div>
            </div>
          )}
          </div>
        </div>
      );
    })()}

            {/* Bottom Bar: Stage 4 shows Mobile Drawer Dock + Face, Left Wall, Right Wall, Crown, then 3D; Stage 5 shows Group Joints navigation */}
            <div
              className="pt-1 mt-0.5 flex items-center justify-between gap-1 shrink-0 overflow-x-auto no-scrollbar touch-pan-x"
              data-window="field-bottom-panel-bar"
              data-element-id="field-bottom-panel-switcher"
              data-role="navigation"
            >
              {/* Mobile / Android Bottom Sheet Drawer Quick Triggers (Prevents Sidebars from Crushing Canvas) */}
              {isCompactMobileViewport && (
                <div className="flex items-center gap-1 shrink-0 pr-1 border-r border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleMobileLeftDrawer()}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black uppercase whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
                      !leftSidebarCollapsed
                        ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                        : 'bg-slate-950 text-amber-300 border-amber-500/50 hover:bg-slate-800'
                    }`}
                    title="Open / Close Tool Inspector Drawer"
                  >
                    🛠 Tools
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMobileRightDrawer()}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black uppercase whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
                      !rightSidebarCollapsed
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow'
                        : 'bg-slate-950 text-cyan-300 border-cyan-500/50 hover:bg-slate-800'
                    }`}
                    title="Open / Close Parameters & Compass Drawer"
                  >
                    🧭 Params
                  </button>
                </div>
              )}

              {stage === 'field_canvas' ? (
                <>
                  <div className="flex items-center gap-1 shrink-0" data-element-id="field-bottom-panel-tabs-group">
                    {(() => {
                      const fGeomBottom = computePanelCanvasGeometry(
                        'face',
                        activeLocation,
                        activeRound
                      );
                      const activeShaftPanelsBottom = isVerticalShaftMode
                        ? getActiveVerticalShaftPanels(activeRound)
                        : null;
                      const labelByPanelId: Record<FieldPanelId, string> = {
                        face: domainPanelMap.face.shortLabel,
                        left_wall: domainPanelMap.leftWall.shortLabel,
                        crown: domainPanelMap.crown.shortLabel,
                        right_wall: domainPanelMap.rightWall.shortLabel,
                        shaft_sn: domainPanelMap.shaftSn?.shortLabel || '4. WN (270°–360°)',
                      };
                      const availableTabs: [FieldPanelId, string][] = isVerticalShaftMode && activeShaftPanelsBottom
                        ? ([
                            'face',
                            ...activeShaftPanelsBottom.filter((pid) => pid !== 'face'),
                          ] as FieldPanelId[]).map((pid) => [pid, labelByPanelId[pid]])
                        : [
                            ['face', domainPanelMap.face.shortLabel],
                            ...(fGeomBottom.hasLeftWall
                              ? ([['left_wall', domainPanelMap.leftWall.shortLabel]] as [
                                  FieldPanelId,
                                  string,
                                ][])
                              : []),
                            ...(fGeomBottom.hasRightWall
                              ? ([['right_wall', domainPanelMap.rightWall.shortLabel]] as [
                                  FieldPanelId,
                                  string,
                                ][])
                              : []),
                            ...(fGeomBottom.hasCrown
                              ? ([['crown', domainPanelMap.crown.shortLabel]] as [
                                  FieldPanelId,
                                  string,
                                ][])
                              : []),
                          ];
                      return availableTabs.map(([pid, label]) => (
                        <button
                          key={pid}
                          type="button"
                          data-window="field-bottom-panel-bar"
                          data-element-id={`panel-tab-${pid}`}
                          data-tool="panel-nav"
                          data-role="tab"
                          data-action={`switch-panel-${pid}`}
                          onClick={() => {
                            setIs3DMappingMode(false);
                            setActivePanel(pid);
                          }}
                          className={`px-3 py-1 rounded-lg text-[10.5px] sm:text-xs font-black uppercase transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                            !is3DMappingMode && activePanel === pid
                              ? 'bg-amber-500 text-slate-950 shadow'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ));
                    })()}
                    {mappingDomain === 'TUNNEL' && (
                      <>
                        <button
                          type="button"
                          data-window="field-bottom-panel-bar"
                          data-element-id="panel-tab-3d"
                          data-tool="3d-mode-toggle"
                          data-role="button"
                          data-action="switch-3d-mapping"
                          onClick={() => setIs3DMappingMode(true)}
                          className={`px-3 py-1 rounded-lg text-[10.5px] sm:text-xs font-black uppercase transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                            is3DMappingMode
                              ? 'bg-cyan-500 text-slate-950 shadow'
                              : 'bg-slate-800 text-cyan-300 border border-cyan-500/40 hover:text-white'
                          }`}
                          title="Switch to 3D Tunnel Mapping"
                        >
                          <span>3D</span>
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() => setStage('joint_grouping')}
                    data-window="field-bottom-panel-bar"
                    data-element-id="btn-navigate-stage-5-group-joints"
                    data-tool="workflow-navigation"
                    data-role="button"
                    data-action="navigate-to-group-joints"
                    className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10.5px] sm:text-xs uppercase tracking-wider flex items-center gap-1 shadow whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      5. Group Joints (
                      {isVerticalShaftMode
                        ? `All ${getActiveVerticalShaftPanels(activeRound).length}`
                        : 'All 4'}
                      ) →
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setStage('field_canvas')}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>4. {domainPanelMap.face.shortLabel} Canvas</span>
                  </button>
                  <div className="text-[11px] font-mono text-amber-300 truncate">
                    Grouped:{' '}
                    {
                      activeRound.jointTraces.filter(
                        (t) => t.setId && t.setId !== 'unassigned'
                      ).length
                    }
                    /{activeRound.jointTraces.length} Traces •{' '}
                    {
                      activeRound.dipPlaneSurfaces.filter(
                        (d) => d.setId && d.setId !== 'unassigned'
                      ).length
                    }
                    /{activeRound.dipPlaneSurfaces.length} Surfaces
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setStage(mappingDomain === 'TUNNEL' ? 'strip_align' : 'discontinuity_sets')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] sm:text-xs uppercase tracking-wider flex items-center gap-1.5 shadow whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{mappingDomain === 'TUNNEL' ? 'Strip Log →' : 'Discontinuity Sets →'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Compact Live Compass & Inclinometer Station Docked at Bottom of Right Split Window */}
            {isDualTracerInspectorSplit && (
              <div className="mt-1 shrink-0">
                <FieldLiveCompassInclinometer
                  compact
                  tunnelDriveAzimuth={activeRound.tunnelDriveDirection}
                  activePanel={activePanel}
                  dipDirection={freePlaneDraft.active ? freePlaneDraft.dipDirection : liveDipDirection}
                  dipAmount={freePlaneDraft.active ? freePlaneDraft.dipAmount : liveDipAmount}
                  strike={
                    ((freePlaneDraft.active ? freePlaneDraft.dipDirection : liveDipDirection) -
                      90 +
                      360) %
                    360
                  }
                  crownDipSign={
                    activeTunnelSpatialGeometry
                      ? isDipDirectionInwardForPanel(
                          freePlaneDraft.active ? freePlaneDraft.dipDirection : liveDipDirection,
                          activePanel,
                          activeTunnelSpatialGeometry
                        ) === 'outwards'
                        ? '-90'
                        : '+90'
                      : freePlaneDraft.active
                      ? freePlaneDraft.crownDipSign
                      : liveCrownSign
                  }
                  selectedSetId={freePlaneDraft.active ? freePlaneDraft.setId : 'J1'}
                  showSetSelector={false}
                  selectedItemLabel={
                    freePlaneDraft.active
                      ? freePlaneDraft.isLocked
                        ? 'Free Plane (Locked)'
                        : 'Free Plane (Live)'
                      : activeTool === '4_dip_surface'
                      ? activeRound.dipPlaneSurfaces.find((d) => d.id === selectedDipSurfaceId)
                          ?.label || 'Dip Surface'
                      : activeRound.jointTraces.find((t) => t.id === selectedTraceId)?.label ||
                        'Joint Trace'
                  }
                  onChangeDipDirection={handleCompassDipDirectionChange}
                  onChangeDipAmount={handleCompassDipAmountChange}
                  onChangeCrownDipSign={handleCrownSignChange}
                  onChangeSetId={() => {}}
                  onUndo={handleUndo}
                  undoDisabled={undoStack.length === 0}
                />
              </div>
            )}
          </div>

          {/* RIGHT DRAG / PUSH RESIZE HANDLE (Hidden on Portrait Mobile, Full-Screen Canvas Mode, or 50/50 Dual Split Mode) */}
          {!isDualTracerInspectorSplit && !isPortraitMobileViewport && !isMobileFullScreenCanvas && (
          <div
            onPointerDown={(e) => startSidebarDrag('right', e)}
            onDoubleClick={() => {
              if (rightSidebarCollapsed) {
                toggleMobileRightDrawer(true);
                setRightSidebarWidth(276);
              } else {
                setRightSidebarCollapsed(true);
              }
            }}
            title="Drag or push left/right to expand or shrink Right Sidebar (Tap/Double-click to toggle)"
            className="w-3 shrink-0 min-h-0 h-full flex flex-col items-center justify-center cursor-col-resize touch-none select-none group relative z-20"
          >
            <div
              className={`w-[2px] h-full rounded-full transition-colors ${
                draggingSidebarSide === 'right'
                  ? 'bg-amber-400'
                  : 'bg-slate-800/80 group-hover:bg-amber-400/70'
              }`}
            />
            <div
              className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-16 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-md transition-all ${
                draggingSidebarSide === 'right'
                  ? 'bg-amber-500 text-slate-950 border-amber-200 scale-105'
                  : 'bg-slate-900/95 text-amber-300 border-amber-500/50 group-hover:bg-slate-800 group-hover:border-amber-400 group-hover:text-white'
              }`}
            >
              <span className="text-[7px] font-black leading-none">◀▶</span>
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
              <span className="w-1 h-1 rounded-full bg-current opacity-80" />
            </div>
          </div>
          )}

          {/* RIGHT COLUMN: Collapsible Rectangular Strip when collapsed | Parameters & Compass (Hidden in 50/50 Dual Split Mode) */}
          {!isDualTracerInspectorSplit && (rightSidebarCollapsed ? (
            !isPortraitMobileViewport && !isMobileFullScreenCanvas ? (
              <button
                type="button"
                onPointerDown={(e) => startSidebarDrag('right', e)}
                className="w-8 sm:w-9 shrink-0 min-h-0 h-full bg-slate-900/95 hover:bg-slate-800 border-2 border-amber-500/60 rounded-xl flex flex-col items-center justify-between py-3 px-1 cursor-ew-resize touch-none shadow-lg group transition-colors"
                title="Tap or drag left to expand Right Parameters & Compass Sidebar"
              >
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px]">
                  ◀
                </span>
                <span
                  className="text-[10px] font-black uppercase tracking-widest text-amber-300 group-hover:text-white select-none"
                  style={{ writingMode: 'vertical-rl' }}
                >
                  PARAMETERS • DRAG OR TAP TO EXPAND
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              </button>
            ) : null
          ) : (
          <div
            style={
              isPortraitMobileViewport
                ? {
                    height: mobileBottomSheetSnap === 'expanded' ? '80dvh' : '48dvh',
                    width: '100%',
                  }
                : {
                    width: `${
                      isCompactMobileViewport
                        ? Math.min(rightSidebarWidth, Math.floor(viewportDims.w * 0.36))
                        : rightSidebarWidth
                    }px`,
                  }
            }
            data-window="field-right-sidebar"
            data-element-id="field-right-sidebar-parameters-compass"
            data-tool="geological-parameters"
            data-role="complementary"
            className={
              isPortraitMobileViewport
                ? 'fixed inset-x-0 bottom-0 z-[95] bg-slate-950/98 border-t-2 border-cyan-500/80 rounded-t-2xl p-2.5 flex flex-col justify-between overflow-y-auto touch-pan-y shadow-[0_-16px_48px_rgba(0,0,0,0.85)] safe-area-inset-box'
                : 'shrink-0 min-h-0 h-full bg-slate-900/95 border border-slate-800 rounded-xl p-1.5 flex flex-col justify-between overflow-y-auto touch-pan-y'
            }
          >
            {/* Collapse / Drag-Resize Right Sidebar / Mobile Bottom Sheet Header Bar */}
            <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-800 shrink-0 gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 truncate flex items-center gap-1">
                <span>🧭 {stage === 'joint_grouping' ? 'Joints & Compass' : 'Parameters & Compass'}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {isPortraitMobileViewport && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleMobileLeftDrawer(true)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-black text-[9.5px] border border-amber-500/40 cursor-pointer"
                    >
                      ← 🛠 Tools
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMobileBottomSheetSnap((s) => (s === 'expanded' ? 'half' : 'expanded'))
                      }
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-200 font-black text-[9.5px] border border-slate-700 flex items-center gap-0.5 cursor-pointer"
                    >
                      {mobileBottomSheetSnap === 'expanded' ? (
                        <>
                          <ChevronDown className="w-3 h-3" />
                          <span>Half</span>
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3 h-3" />
                          <span>Full</span>
                        </>
                      )}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setRightSidebarCollapsed(true)}
                  className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-black text-[9.5px] flex items-center gap-0.5 cursor-pointer border border-cyan-500/50"
                  title="Close / Shrink Right Parameters & Compass Sidebar"
                >
                  <span>{isPortraitMobileViewport ? '✕ Close' : 'Shrink ▶'}</span>
                </button>
              </div>
            </div>
            {stage === 'field_canvas' && is3DMappingMode && mappingDomain === 'TUNNEL' && (
              <div className="mb-1.5 shrink-0">
                <Field3DNewTraceUnfoldedSyncBox
                  activeLocation={activeLocation}
                  activeRound={activeRound}
                  syncState={syncTrace3DState}
                  onClearNewTraceSync={() =>
                    setSyncTrace3DState((prev) =>
                      prev ? { ...prev, latestCompletedIds: [] } : null
                    )
                  }
                />
              </div>
            )}
            {stage === 'field_canvas' && activeRound.advanceCanvasEnabled && (
              <div className="mb-2 shrink-0">
                <FieldCanvasAdvanceMatlabPanel
                  activeRound={activeRound}
                  activePanel={activePanel}
                  activeLocation={activeLocation}
                  onUpdateRound={updateActiveRound}
                  onPushUndo={pushUndoSnapshot}
                />
              </div>
            )}
            {stage === 'joint_grouping' ? (
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                  Joint Sets &amp; Orientation Visualizer
                </div>

                {/* Live Compass & Inclinometer when a Joint Trace or Dip Surface is selected */}
                {(selectedTraceId || selectedDipSurfaceId) && (
                  <FieldLiveCompassInclinometer
                    tunnelDriveAzimuth={activeRound.tunnelDriveDirection}
                    activePanel={activePanel}
                    dipDirection={liveDipDirection}
                    dipAmount={liveDipAmount}
                    strike={(liveDipDirection - 90 + 360) % 360}
                    crownDipSign={liveCrownSign}
                    selectedSetId={
                      activeGroupingSet === 'unassigned' ? 'J1' : activeGroupingSet
                    }
                    showSetSelector={false}
                    modeLabel="Selected Joint Orientation (Live)"
                    onChangeDipDirection={handleCompassDipDirectionChange}
                    onChangeDipAmount={handleCompassDipAmountChange}
                    onChangeCrownDipSign={handleCrownSignChange}
                    onChangeSetId={() => {}}
                  />
                )}

                {/* List of all mapped Joint Traces & Dip Surfaces across all 4 panels for easy grouping */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-300">
                    <span>All Mapped Joints (All 4 Panels)</span>
                    <span className="font-mono text-amber-400">
                      {activeRound.jointTraces.length + activeRound.dipPlaneSurfaces.length} total
                    </span>
                  </div>

                  {activeRound.jointTraces.length === 0 &&
                  activeRound.dipPlaneSurfaces.length === 0 ? (
                    <div className="p-3 text-center text-[11px] text-slate-500">
                      No Joint Traces or Dip Surfaces mapped yet. Draw traces on{' '}
                      <button
                        type="button"
                        onClick={() => setStage('field_canvas')}
                        className="text-amber-400 underline font-bold"
                      >
                        4. Face Canvas
                      </button>{' '}
                      first.
                    </div>
                  ) : (
                    <div className="max-h-[340px] overflow-y-auto space-y-1 pr-0.5">
                      {activeRound.jointTraces.map((tr, idx) => {
                        const grpMeta =
                          FIELD_JOINT_GROUP_COLORS[tr.setId || 'unassigned'] ||
                          FIELD_JOINT_GROUP_COLORS.unassigned;
                        const isSel = selectedTraceId === tr.id;
                        return (
                          <div
                            key={tr.id}
                            onClick={() => {
                              setActivePanel(tr.panel);
                              setSelectedTraceId(tr.id);
                              setSelectedDipSurfaceId(null);
                              setLiveDipDirection(tr.dipDirection);
                              setLiveDipAmount(tr.dipAmount);
                            }}
                            className={`p-1.5 rounded-lg border text-[10.5px] cursor-pointer transition-all ${
                              isSel
                                ? 'bg-slate-800 border-amber-400'
                                : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="px-2 py-0.5 rounded font-black text-xs text-white"
                                  style={{ backgroundColor: grpMeta.stroke }}
                                >
                                  {tr.setId === 'unassigned' ? 'J' : tr.setId}
                                </span>
                                <span className="font-bold text-slate-200 uppercase text-xs">
                                  {tr.panel.replace('_', ' ')} #{idx + 1}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono font-bold text-xs ${
                                    tr.orientationMeasured !== false ? 'text-amber-300' : 'text-slate-400'
                                  }`}
                                >
                                  {tr.orientationMeasured !== false
                                    ? `${String(tr.dipDirection).padStart(3, '0')}°/${tr.dipAmount}°`
                                    : '--° / --° (Manual)'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTraceId(tr.id);
                                    setInspectedJointId(tr.id);
                                    setIs3DJointInspectorOpen(true);
                                  }}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition-all ${
                                    tr.inspection3D
                                      ? 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border-emerald-500/40'
                                      : 'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border-amber-500/30'
                                  }`}
                                  title="Inspect joint in 3D"
                                >
                                  {tr.inspection3D ? '3D ✓' : '3D'}
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {(
                                [
                                  'J1',
                                  'J2',
                                  'J3',
                                  'J4',
                                  'J5',
                                  'J-Bedding',
                                  'J-Random',
                                  'unassigned',
                                ] as FieldJointGroupingId[]
                              ).map((sKey) => {
                                const active = (tr.setId || 'unassigned') === sKey;
                                const col = FIELD_JOINT_GROUP_COLORS[sKey].stroke;
                                return (
                                  <button
                                    key={sKey}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      pushUndoSnapshot();
                                      updateActiveRound((r) => ({
                                        ...r,
                                        jointTraces: r.jointTraces.map((item) =>
                                          item.id === tr.id
                                            ? {
                                                ...item,
                                                setId: sKey,
                                                label: sKey === 'unassigned' ? 'J' : sKey,
                                              }
                                            : item
                                        ),
                                      }));
                                    }}
                                    className={`px-2 py-0.5 rounded text-[11px] font-black border cursor-pointer ${
                                      active
                                        ? 'text-white border-white shadow'
                                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                                    }`}
                                    style={active ? { backgroundColor: col } : undefined}
                                  >
                                    {sKey === 'unassigned'
                                      ? 'J'
                                      : sKey === 'J-Bedding'
                                      ? 'S0'
                                      : sKey === 'J-Random'
                                      ? 'JR'
                                      : sKey}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}

                      {activeRound.dipPlaneSurfaces.map((ds, idx) => {
                        const grpMeta =
                          FIELD_JOINT_GROUP_COLORS[ds.setId || 'unassigned'] ||
                          FIELD_JOINT_GROUP_COLORS.unassigned;
                        const isSel = selectedDipSurfaceId === ds.id;
                        return (
                          <div
                            key={ds.id}
                            onClick={() => {
                              setActivePanel(ds.panel);
                              setSelectedDipSurfaceId(ds.id);
                              setSelectedTraceId(null);
                              setLiveDipDirection(ds.dipDirection);
                              setLiveDipAmount(ds.dipAmount);
                            }}
                            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                              isSel
                                ? 'bg-slate-800 border-amber-400'
                                : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="px-2 py-0.5 rounded font-black text-xs text-white"
                                  style={{ backgroundColor: grpMeta.stroke }}
                                >
                                  {ds.setId === 'unassigned' ? 'Dip' : ds.setId}
                                </span>
                                <span className="font-bold text-slate-200 uppercase text-xs">
                                  {ds.panel.replace('_', ' ')} Surf #{idx + 1}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono font-bold text-xs ${
                                    ds.orientationMeasured !== false ? 'text-cyan-300' : 'text-slate-400'
                                  }`}
                                >
                                  {ds.orientationMeasured !== false
                                    ? `${String(ds.dipDirection).padStart(3, '0')}°/${ds.dipAmount}°`
                                    : '--° / --° (Manual)'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpen3DForDipSurface(ds.id);
                                  }}
                                  className="px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition-all bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border-cyan-500/40"
                                  title="Inspect & Edit Dip Surface in 3D"
                                >
                                  3D
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {(
                                [
                                  'J1',
                                  'J2',
                                  'J3',
                                  'J4',
                                  'J5',
                                  'J-Bedding',
                                  'J-Random',
                                  'unassigned',
                                ] as FieldJointGroupingId[]
                              ).map((sKey) => {
                                const active = (ds.setId || 'unassigned') === sKey;
                                const col = FIELD_JOINT_GROUP_COLORS[sKey].stroke;
                                return (
                                  <button
                                    key={sKey}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      pushUndoSnapshot();
                                      updateActiveRound((r) => ({
                                        ...r,
                                        dipPlaneSurfaces: r.dipPlaneSurfaces.map((item) =>
                                          item.id === ds.id ? { ...item, setId: sKey } : item
                                        ),
                                      }));
                                    }}
                                    className={`px-2 py-0.5 rounded text-[11px] font-black border cursor-pointer ${
                                      active
                                        ? 'text-white border-white shadow'
                                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                                    }`}
                                    style={active ? { backgroundColor: col } : undefined}
                                  >
                                    {sKey === 'unassigned'
                                      ? 'J'
                                      : sKey === 'J-Bedding'
                                      ? 'S0'
                                      : sKey === 'J-Random'
                                      ? 'JR'
                                      : sKey}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
            <>
            {/* ==================== RIGHT INSPECTOR: TOOL 1 BRUSH SIZE, COLOUR GRADIENT, ALTERNATING BANDS & DENSITY ==================== */}
            {activeTool === '1_lithology' && (
              <div className="space-y-2.5">
                {/* Brush / Lithology Eraser Size Bar */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span className="font-black uppercase tracking-wider text-amber-400">
                      {lithologySubMode === 'erase_area' ? 'Litho Eraser Size' : 'Lithology Brush Size'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 font-mono font-bold text-amber-300">
                      {brushRadius} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {[2, 8, 20, 40, 75].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setBrushRadius(sz)}
                        className={`py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                          Math.abs(brushRadius - sz) <= 1
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>

                {/* ==================== PER-LITHOLOGY INDIVIDUAL SYMBOL DENSITY CONTROL (ONLY SHOWN WHEN ROCK IS AVAILABLE ON ACTIVE CANVAS) ==================== */}
                {(() => {
                  const visibleLithStrokes = pruneFullyErasedLithologyStrokes(
                    activeRound.lithologyStrokes
                  ).filter((s) =>
                    is3DMappingMode || canvasViewMode === 'unfolded_t'
                      ? true
                      : s.panel === activePanel
                  );

                  const mappedLithRockTypes = Array.from(
                    new Set(
                      visibleLithStrokes
                        .filter(
                          (s) =>
                            s.mode !== 'vein_band' &&
                            s.mode !== 'foliation_plane' &&
                            s.mode !== 'lithology_erase'
                        )
                        .map((s) => s.rockType)
                    )
                  );

                  // Automatically remove/hide rock density controls if no lithology rock is available on the canvas
                  if (mappedLithRockTypes.length === 0) return null;

                  const effectiveRockType = mappedLithRockTypes.includes(selectedRockType)
                    ? selectedRockType
                    : mappedLithRockTypes[0];
                  const activeRockMeta = resolveRockDisplayInfo(
                    effectiveRockType,
                    rememberedRocksList
                  );
                  const currentRockDensity =
                    activeRound.lithologyDensityByRock?.[effectiveRockType] ??
                    activeRound.lithologyDensityByRock?.[activeRockMeta.patternId] ??
                    activeRound.lithologySymbolDensity ??
                    lithologySymbolDensity;

                  const applyIndividualRockDensity = (nextDens: number) => {
                    setLithologySymbolDensity(nextDens);
                    updateActiveRound((r) => ({
                      ...r,
                      lithologyDensityByRock: {
                        ...(r.lithologyDensityByRock || {}),
                        [effectiveRockType]: nextDens,
                        [activeRockMeta.patternId]: nextDens,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        s.mode !== 'vein_band' &&
                        s.mode !== 'foliation_plane' &&
                        s.rockType === effectiveRockType
                          ? { ...s, symbolDensity: nextDens }
                          : s
                      ),
                    }));
                  };

                  return (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {mappedLithRockTypes.map((rId) => {
                          const rm = resolveRockDisplayInfo(rId, rememberedRocksList);
                          const rDens =
                            activeRound.lithologyDensityByRock?.[rId] ??
                            activeRound.lithologyDensityByRock?.[rm.patternId] ??
                            activeRound.lithologySymbolDensity ??
                            85;
                          const isCur = effectiveRockType === rId;
                          return (
                            <button
                              key={rId}
                              type="button"
                              onClick={() => setSelectedRockType(rId)}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                                isCur
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                              }`}
                            >
                              {rm.name} ({rm.code}): {rDens}%
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 truncate">
                          Symbols Density — {activeRockMeta.name} ({activeRockMeta.code})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold shrink-0">
                          {currentRockDensity}%
                        </span>
                      </div>

                      <input
                        type="range"
                        min={30}
                        max={180}
                        step={5}
                        value={currentRockDensity}
                        onChange={(e) => applyIndividualRockDensity(Number(e.target.value))}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            [45, 'Sparse'],
                            [70, 'Spacious'],
                            [95, 'Normal'],
                            [140, 'Dense'],
                          ] as [number, string][]
                        ).map(([densVal, label]) => {
                          const isPreset = Math.abs(currentRockDensity - densVal) <= 5;
                          return (
                            <button
                              key={label}
                              type="button"
                              onClick={() => applyIndividualRockDensity(densVal)}
                              className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                isPreset
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* ==================== ROCK LITHOLOGY SYMBOL ANGLE (DIP / BEDDING / FOLIATION ORIENTATION) ==================== */}
                {(() => {
                  const activeRockMeta = resolveRockDisplayInfo(
                    selectedRockType,
                    rememberedRocksList
                  );
                  const currentRockAngle =
                    activeRound.lithologyAngleByRock?.[selectedRockType] ??
                    activeRound.lithologyAngleByRock?.[activeRockMeta.patternId] ??
                    activeRound.lithologyPatternAngle ??
                    lithologyPatternAngle ??
                    0;

                  const applyRockAngle = (angleVal: number) => {
                    const normalized = Math.max(-180, Math.min(180, Math.round(angleVal)));
                    setLithologyPatternAngle(normalized);
                    updateActiveRound((r) => ({
                      ...r,
                      lithologyPatternAngle: normalized,
                      lithologyAngleByRock: {
                        ...(r.lithologyAngleByRock || {}),
                        [selectedRockType]: normalized,
                        [activeRockMeta.patternId]: normalized,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        s.rockType === selectedRockType &&
                        s.mode === 'region_fill' &&
                        (!s.alternatingRockIds || s.alternatingRockIds.length < 2)
                          ? { ...s, patternAngleDeg: normalized }
                          : s
                      ),
                    }));
                  };

                  return (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 truncate">
                            Symbol Angle — {activeRockMeta.name} ({activeRockMeta.code})
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Mini interactive compass angle indicator */}
                          <div
                            className="w-7 h-7 rounded-full bg-slate-900 border border-amber-400/60 relative flex items-center justify-center shadow-inner"
                            title={`Current Symbol Dip Angle: ${currentRockAngle}°`}
                          >
                            <div className="absolute w-full h-[1px] bg-slate-700/60" />
                            <div
                              className="absolute w-6 h-[2px] bg-amber-400 rounded-full transition-transform duration-150"
                              style={{ transform: `rotate(${currentRockAngle}deg)` }}
                            />
                            <div className="w-1.5 h-1.5 rounded-full bg-amber-300 z-10" />
                          </div>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                            {currentRockAngle > 0 ? `+${currentRockAngle}°` : `${currentRockAngle}°`}
                          </span>
                        </div>
                      </div>

                      {/* Angle Slider (-90° to +90°) */}
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono text-slate-400 shrink-0">-90°</span>
                        <input
                          type="range"
                          min={-90}
                          max={90}
                          step={5}
                          value={currentRockAngle}
                          onChange={(e) => applyRockAngle(Number(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <span className="text-[9px] font-mono text-slate-400 shrink-0">+90°</span>
                      </div>

                      {/* Quick Angle Presets */}
                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            [-60, '-60°'],
                            [-45, '-45°'],
                            [-30, '-30°'],
                            [0, '0° Flat'],
                            [30, '+30°'],
                            [45, '+45°'],
                            [60, '+60°'],
                            [90, '90° Vert'],
                            [-90, '-90° Vert'],
                            [180, '180°'],
                          ] as [number, string][]
                        ).map(([angVal, label]) => {
                          const isSel = currentRockAngle === angVal;
                          return (
                            <button
                              key={`ang-${angVal}`}
                              type="button"
                              onClick={() => applyRockAngle(angVal)}
                              className={`py-0.5 px-1 rounded text-[9px] font-bold border cursor-pointer transition-all ${
                                isSel
                                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow font-black'
                                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* ==================== ROCK COLOUR & SMALL SIDE GRADIENT BOX PICKER ==================== */}
                {(() => {
                  const activeRockMeta = resolveRockDisplayInfo(
                    selectedRockType,
                    rememberedRocksList
                  );
                  const currentRockHex =
                    (activeRound.rockCustomColors || {})[selectedRockType] ||
                    activeRockMeta.colorTint ||
                    '#fecaca';
                  const activeFam =
                    FIELD_LITHOLOGY_COLOR_FAMILIES.find((f) => f.id === activeColorFamilyId) ||
                    FIELD_LITHOLOGY_COLOR_FAMILIES[0];

                  const applyRockCustomColor = (hex: string) => {
                    updateActiveRound((r) => ({
                      ...r,
                      rockCustomColors: {
                        ...(r.rockCustomColors || {}),
                        [selectedRockType]: hex,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        s.rockType === selectedRockType &&
                        s.mode !== 'vein_band' &&
                        s.mode !== 'foliation_plane'
                          ? { ...s, customColor: hex, fillColor: hex, color: hex }
                          : s
                      ),
                    }));
                  };

                  return (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 truncate">
                          Rock Colour — {activeRockMeta.name} ({activeRockMeta.code})
                        </span>
                        <span
                          className="px-2 py-0.5 rounded border border-slate-700 font-mono text-[9.5px] font-bold text-slate-950 shadow-inner"
                          style={{ backgroundColor: currentRockHex }}
                        >
                          {currentRockHex}
                        </span>
                      </div>

                      {/* Left Base Colour Swatches + Side Small Gradient Box */}
                      <div className="grid grid-cols-12 gap-2 items-stretch">
                        {/* Base Colour Families (Red, Orange, Amber, Green, Teal, Blue, Purple, Slate) */}
                        <div className="col-span-5 grid grid-cols-2 gap-1">
                          {FIELD_LITHOLOGY_COLOR_FAMILIES.map((fam) => {
                            const isFamSel = activeColorFamilyId === fam.id;
                            return (
                              <button
                                key={fam.id}
                                type="button"
                                onClick={() => {
                                  setActiveColorFamilyId(fam.id);
                                  applyRockCustomColor(fam.shades[2]);
                                }}
                                className={`px-1.5 py-1 rounded text-[9.5px] font-bold flex items-center gap-1 border cursor-pointer transition-all ${
                                  isFamSel
                                    ? 'bg-slate-800 text-white border-amber-400 shadow'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                }`}
                                title={`Choose ${fam.label} colour family`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-sm border border-black/40 shrink-0"
                                  style={{ backgroundColor: fam.baseHex }}
                                />
                                <span className="truncate">{fam.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Side Small Gradient Box for Selected Colour Family */}
                        <div className="col-span-7 bg-slate-900 border border-slate-700 rounded-lg p-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-[9.5px] font-bold text-slate-300 mb-1">
                            <span>{activeFam.label} Gradient Box</span>
                            <span className="text-[8.5px] text-amber-300">Pick Shade</span>
                          </div>
                          {/* Continuous visual gradient bar */}
                          <div
                            className="h-3.5 w-full rounded border border-slate-600 mb-1.5"
                            style={{
                              background: `linear-gradient(90deg, ${activeFam.shades.join(', ')})`,
                            }}
                          />
                          {/* 6 Pickable Gradient Shade Swatches */}
                          <div className="grid grid-cols-6 gap-1">
                            {activeFam.shades.map((shHex, idx) => {
                              const isShadeActive =
                                currentRockHex.toLowerCase() === shHex.toLowerCase();
                              return (
                                <button
                                  key={shHex}
                                  type="button"
                                  onClick={() => applyRockCustomColor(shHex)}
                                  className={`h-6 rounded border transition-all cursor-pointer ${
                                    isShadeActive
                                      ? 'border-2 border-white scale-105 shadow-md'
                                      : 'border-slate-700 hover:border-amber-300'
                                  }`}
                                  style={{ backgroundColor: shHex }}
                                  title={`Pick ${activeFam.label} shade ${idx + 1} (${shHex})`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* ==================== ALTERNATING SEDIMENTARY & METAMORPHIC BANDS (2 OR 3 LITHOLOGIES + SPACING) ==================== */}
                <div className="bg-slate-950 border border-cyan-500/40 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                        Alternate Lithology Bands (2–3 Rocks)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextMode = !alternatingBandMode;
                        setAlternatingBandMode(nextMode);
                        // Also apply or clear on existing active-panel region_fill strokes so the user sees it immediately on canvas
                        if (nextMode && alternatingRockIds.length >= 2) {
                          const altNames = alternatingRockIds.map(
                            (rid) => resolveRockDisplayInfo(rid, rememberedRocksList).name
                          );
                          updateActiveRound((r) => {
                            const panelRegionStrokes = r.lithologyStrokes.filter(
                              (s) => s.panel === activePanel && s.mode === 'region_fill'
                            );
                            if (panelRegionStrokes.length === 0) return r;
                            const hasAnyAlt = panelRegionStrokes.some(
                              (s) => s.alternatingRockIds && s.alternatingRockIds.length >= 2
                            );
                            const targetStrokeId =
                              panelRegionStrokes[panelRegionStrokes.length - 1].id;
                            return {
                              ...r,
                              lithologyStrokes: r.lithologyStrokes.map((s) => {
                                if (
                                  s.panel === activePanel &&
                                  s.mode === 'region_fill' &&
                                  (hasAnyAlt
                                    ? s.alternatingRockIds && s.alternatingRockIds.length >= 2
                                    : s.id === targetStrokeId)
                                ) {
                                  return {
                                    ...s,
                                    rockName: altNames.join(' / '),
                                    alternatingRockIds: [...alternatingRockIds],
                                    alternateRockTypes: [...alternatingRockIds],
                                    alternatingRockNames: altNames,
                                    alternatingSpacingPx,
                                    alternateSpacingPx: alternatingSpacingPx,
                                  };
                                }
                                return s;
                              }),
                            };
                          });
                        }
                      }}
                      className={`px-2 py-1 rounded text-[9.5px] font-black uppercase border cursor-pointer transition-all ${
                        alternatingBandMode
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                      }`}
                    >
                      {alternatingBandMode ? '✓ Active' : 'Enable'}
                    </button>
                  </div>

                  {alternatingBandMode && (
                    <div className="space-y-2 pt-1.5 border-t border-slate-800">
                      <div className="flex items-center justify-between text-[9.5px]">
                        <span className="text-slate-300 font-bold">
                          Selected Alternating Rocks ({alternatingRockIds.length}/3):
                        </span>
                        <span className="font-mono text-cyan-300 font-bold">
                          {alternatingRockIds
                            .map((id) => resolveRockDisplayInfo(id, rememberedRocksList).code)
                            .join(' ⇄ ')}
                        </span>
                      </div>

                      {/* Quick 2 or 3 Rock Multi-Selector */}
                      <div className="grid grid-cols-3 gap-1 max-h-28 overflow-y-auto pr-0.5">
                        {FIELD_LITHOLOGY_CATALOG.map((r) => {
                          const idxInAlt = alternatingRockIds.indexOf(r.id);
                          const isChosen = idxInAlt !== -1;
                          return (
                            <button
                              key={`alt-${r.id}`}
                              type="button"
                              onClick={() => {
                                let computedNext: string[] = alternatingRockIds;
                                if (alternatingRockIds.includes(r.id)) {
                                  if (alternatingRockIds.length > 2) {
                                    computedNext = alternatingRockIds.filter((x) => x !== r.id);
                                  }
                                } else if (alternatingRockIds.length >= 3) {
                                  computedNext = [
                                    alternatingRockIds[1],
                                    alternatingRockIds[2],
                                    r.id,
                                  ];
                                } else {
                                  computedNext = [...alternatingRockIds, r.id];
                                }
                                setAlternatingRockIds(computedNext);
                                const altNames = computedNext.map(
                                  (rid) => resolveRockDisplayInfo(rid, rememberedRocksList).name
                                );
                                updateActiveRound((roundPrev) => ({
                                  ...roundPrev,
                                  lithologyStrokes: roundPrev.lithologyStrokes.map((s) =>
                                    s.panel === activePanel &&
                                    ((s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                                      (s.alternateRockTypes && s.alternateRockTypes.length >= 2))
                                      ? {
                                          ...s,
                                          rockName: altNames.join(' / '),
                                          alternatingRockIds: [...computedNext],
                                          alternateRockTypes: [...computedNext],
                                          alternatingRockNames: altNames,
                                          alternatingSpacingPx,
                                          alternateSpacingPx: alternatingSpacingPx,
                                        }
                                      : s
                                  ),
                                }));
                              }}
                              className={`px-1.5 py-1 rounded text-[9.5px] font-bold border text-left truncate flex items-center justify-between cursor-pointer ${
                                isChosen
                                  ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-black'
                                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                              }`}
                            >
                              <span className="truncate">{r.code}</span>
                              {isChosen && (
                                <span className="px-1 rounded bg-slate-950 text-cyan-300 text-[8.5px] font-mono">
                                  #{idxInAlt + 1}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Lithology Band Spacing Control */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold uppercase text-cyan-300">
                            Lithology Band Spacing
                          </span>
                          <span className="px-2 py-0.5 rounded bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300">
                            {alternatingSpacingPx} px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={8}
                          max={48}
                          step={2}
                          value={alternatingSpacingPx}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setAlternatingSpacingPx(val);
                            updateActiveRound((r) => ({
                              ...r,
                              lithologyStrokes: r.lithologyStrokes.map((s) =>
                                (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                                (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
                                  ? {
                                      ...s,
                                      alternatingSpacingPx: val,
                                      alternateSpacingPx: val,
                                    }
                                  : s
                              ),
                            }));
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                        <div className="grid grid-cols-4 gap-1 mt-1">
                          {(
                            [
                              [10, 'Thin (10px)'],
                              [18, 'Med (18px)'],
                              [28, 'Wide (28px)'],
                              [40, 'Broad (40px)'],
                            ] as [number, string][]
                          ).map(([spVal, lbl]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => {
                                setAlternatingSpacingPx(spVal);
                                updateActiveRound((r) => ({
                                  ...r,
                                  lithologyStrokes: r.lithologyStrokes.map((s) =>
                                    (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                                    (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
                                      ? {
                                          ...s,
                                          alternatingSpacingPx: spVal,
                                          alternateSpacingPx: spVal,
                                        }
                                      : s
                                  ),
                                }));
                              }}
                              className={`py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                Math.abs(alternatingSpacingPx - spVal) <= 2
                                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Alternating Strata & Symbols Angle Control (Interbedding Dip) */}
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-[10px] font-black uppercase text-cyan-300">
                              Alternating Bands &amp; Symbols Angle
                            </span>
                            <div className="text-[8.5px] text-slate-400">
                              Rotates alternating strata bands and lithology symbols together
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Mini rotating strata preview */}
                            <div
                              className="w-7 h-7 rounded-lg bg-slate-900 border border-cyan-400/60 overflow-hidden relative flex items-center justify-center shadow-inner"
                              title={`Current Alternating Angle: ${alternatingAngleDeg}°`}
                            >
                              <div
                                className="w-10 h-10 flex flex-col justify-center gap-0.5 transition-transform duration-150"
                                style={{ transform: `rotate(${alternatingAngleDeg}deg)` }}
                              >
                                <div className="w-full h-1 bg-cyan-400/80 rounded-full" />
                                <div className="w-full h-1 bg-amber-400/80 rounded-full" />
                                <div className="w-full h-1 bg-teal-400/80 rounded-full" />
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300">
                              {alternatingAngleDeg > 0 ? `+${alternatingAngleDeg}°` : `${alternatingAngleDeg}°`}
                            </span>
                          </div>
                        </div>

                        {/* Angle Slider (-90° to +90°) */}
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-mono text-slate-400 shrink-0">-90°</span>
                          <input
                            type="range"
                            min={-90}
                            max={90}
                            step={5}
                            value={alternatingAngleDeg}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setAlternatingAngleDeg(val);
                              updateActiveRound((r) => ({
                                ...r,
                                alternateLithologyConfig: {
                                  ...(r.alternateLithologyConfig || {
                                    enabled: true,
                                    count: (alternatingRockIds.length as 2 | 3) || 2,
                                    rockTypes: alternatingRockIds,
                                    spacingPx: alternatingSpacingPx,
                                    angleDeg: val,
                                  }),
                                  angleDeg: val,
                                },
                                lithologyStrokes: r.lithologyStrokes.map((s) =>
                                  (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                                  (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
                                    ? {
                                        ...s,
                                        alternateAngleDeg: val,
                                      }
                                    : s
                                ),
                              }));
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                          <span className="text-[9px] font-mono text-slate-400 shrink-0">+90°</span>
                        </div>

                        {/* Quick Presets for Alternating Bands */}
                        <div className="grid grid-cols-5 gap-1">
                          {(
                            [
                              [-60, '-60°'],
                              [-45, '-45°'],
                              [-22, '-22° Nat'],
                              [0, '0° Flat'],
                              [30, '+30°'],
                              [45, '+45°'],
                              [60, '+60°'],
                              [90, '90° Vert'],
                              [-90, '-90° Vert'],
                              [180, '180°'],
                            ] as [number, string][]
                          ).map(([angVal, lbl]) => {
                            const isAltSel = alternatingAngleDeg === angVal;
                            return (
                              <button
                                key={`alt-ang-${angVal}`}
                                type="button"
                                onClick={() => {
                                  setAlternatingAngleDeg(angVal);
                                  updateActiveRound((r) => ({
                                    ...r,
                                    alternateLithologyConfig: {
                                      ...(r.alternateLithologyConfig || {
                                        enabled: true,
                                        count: (alternatingRockIds.length as 2 | 3) || 2,
                                        rockTypes: alternatingRockIds,
                                        spacingPx: alternatingSpacingPx,
                                        angleDeg: angVal,
                                      }),
                                      angleDeg: angVal,
                                    },
                                    lithologyStrokes: r.lithologyStrokes.map((s) =>
                                      (s.alternatingRockIds && s.alternatingRockIds.length >= 2) ||
                                      (s.alternateRockTypes && s.alternateRockTypes.length >= 2)
                                        ? {
                                            ...s,
                                            alternateAngleDeg: angVal,
                                          }
                                        : s
                                    ),
                                  }));
                                }}
                                className={`py-0.5 px-1 rounded text-[9px] font-bold border cursor-pointer transition-all ${
                                  isAltSel
                                    ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-black'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700'
                                }`}
                              >
                                {lbl}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== RIGHT INSPECTOR: TOOL 2 VEIN & FOLIATION BAND THICKNESS, SYMBOL SIZE, SYMBOL DENSITY & COMPASS ==================== */}
            {activeTool === '2_vein_foliation' && (
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                  2. Vein &amp; Foliation Parameters
                </div>
                {(() => {
                  const drawnBandTypeIds: string[] = Array.from(
                    new Set<string>(
                      activeRound.lithologyStrokes
                        .filter(
                          (s) =>
                            (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                            (is3DMappingMode || canvasViewMode === 'unfolded_t'
                              ? true
                              : s.panel === activePanel)
                        )
                        .map((s) => String(s.rockType))
                    )
                  );

                  const isSelectedBandAvailable = drawnBandTypeIds.includes(selectedVeinRockId);
                  const catalogBand = FIELD_VEIN_AND_FOLIATION_CATALOG.find(
                    (v) => v.id === selectedVeinRockId
                  );
                  const resolvedBand = resolveRockDisplayInfo(
                    selectedVeinRockId,
                    store.rememberedRocks
                  );
                  const activeBandMeta = catalogBand || {
                    id: selectedVeinRockId,
                    name: resolvedBand.name,
                    code: resolvedBand.code,
                    patternId: resolvedBand.patternId || 'quartz_vein',
                  };
                  const activeBandPatId = activeBandMeta.patternId;

                  const matchingBandStrokes = activeRound.lithologyStrokes.filter(
                    (s) =>
                      (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                      s.rockType === selectedVeinRockId
                  );
                  const currentBandThick = Math.max(
                    2,
                    Math.round(
                      activeRound.veinBandThicknessByType?.[selectedVeinRockId] ??
                        activeRound.veinBandThicknessByType?.[activeBandPatId] ??
                        matchingBandStrokes[matchingBandStrokes.length - 1]?.bandThicknessPx ??
                        activeRound.defaultBandThicknessPx ??
                        veinBandThicknessPx
                    )
                  );

                  const currentBandSymSize = Math.max(
                    40,
                    Math.round(
                      activeRound.veinBandSymbolSizeByType?.[selectedVeinRockId] ??
                        activeRound.veinBandSymbolSizeByType?.[activeBandPatId] ??
                        matchingBandStrokes[matchingBandStrokes.length - 1]?.symbolSize ??
                        activeRound.veinBandSymbolSize ??
                        veinBandSymbolSize
                    )
                  );

                  const currentBandDensity = Math.max(
                    10,
                    Math.round(
                      activeRound.veinBandDensityByType?.[selectedVeinRockId] ??
                        activeRound.veinBandDensityByType?.[activeBandPatId] ??
                        matchingBandStrokes[matchingBandStrokes.length - 1]?.symbolDensity ??
                        activeRound.veinBandSymbolDensity ??
                        veinBandSymbolDensity
                    )
                  );

                  const applyIndividualBandThickness = (nextThick: number) => {
                    const clampedThick = Math.max(2, Math.min(92, nextThick));
                    setVeinBandThicknessPx(clampedThick);
                    updateActiveRound((r) => ({
                      ...r,
                      veinBandThicknessByType: {
                        ...(r.veinBandThicknessByType || {}),
                        [selectedVeinRockId]: clampedThick,
                        [activeBandPatId]: clampedThick,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                        (s.rockType === selectedVeinRockId || s.id === selectedVeinBandId)
                          ? {
                              ...s,
                              bandThicknessPx: clampedThick,
                              brushRadius: Math.max(1, Math.round(clampedThick / 2)),
                            }
                          : s
                      ),
                    }));
                  };

                  const applyIndividualBandSymbolSize = (nextSize: number) => {
                    const clampedSize = Math.max(40, Math.min(200, nextSize));
                    setVeinBandSymbolSize(clampedSize);
                    updateActiveRound((r) => ({
                      ...r,
                      veinBandSymbolSize: clampedSize,
                      veinBandSymbolSizeByType: {
                        ...(r.veinBandSymbolSizeByType || {}),
                        [selectedVeinRockId]: clampedSize,
                        [activeBandPatId]: clampedSize,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                        (s.rockType === selectedVeinRockId || s.id === selectedVeinBandId)
                          ? {
                              ...s,
                              symbolSize: clampedSize,
                            }
                          : s
                      ),
                    }));
                  };

                  const applyIndividualBandDensity = (nextDens: number) => {
                    const clampedDens = Math.max(10, Math.min(200, nextDens));
                    setVeinBandSymbolDensity(clampedDens);
                    updateActiveRound((r) => ({
                      ...r,
                      veinBandDensityByType: {
                        ...(r.veinBandDensityByType || {}),
                        [selectedVeinRockId]: clampedDens,
                        [activeBandPatId]: clampedDens,
                      },
                      lithologyStrokes: r.lithologyStrokes.map((s) =>
                        (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                        (s.rockType === selectedVeinRockId || s.id === selectedVeinBandId)
                          ? {
                              ...s,
                              symbolDensity: clampedDens,
                            }
                          : s
                      ),
                    }));
                  };

                  return (
                    <>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2.5">
                        {/* Quick switcher for mapped band types available on canvas */}
                        {drawnBandTypeIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 pb-1.5 border-b border-slate-800/80">
                            {drawnBandTypeIds.map((bId) => {
                              const bMeta =
                                FIELD_VEIN_AND_FOLIATION_CATALOG.find((v) => v.id === bId) ||
                                resolveRockDisplayInfo(bId, store.rememberedRocks);
                              const bThick = Math.round(
                                activeRound.veinBandThicknessByType?.[bId] ??
                                  activeRound.lithologyStrokes.find(
                                    (s) =>
                                      (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                                      s.rockType === bId
                                  )?.bandThicknessPx ??
                                  28
                              );
                              const bDens = Math.round(
                                activeRound.veinBandDensityByType?.[bId] ??
                                  activeRound.lithologyStrokes.find(
                                    (s) =>
                                      (s.mode === 'vein_band' || s.mode === 'foliation_plane') &&
                                      s.rockType === bId
                                  )?.symbolDensity ??
                                  85
                              );
                              const isCur = selectedVeinRockId === bId;
                              return (
                                <button
                                  key={bId}
                                  type="button"
                                  onClick={() => setSelectedVeinRockId(bId)}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-all cursor-pointer ${
                                    isCur
                                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {bMeta.code}: {bThick}px · {bDens}%
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 1. Band Showing Thickness (2px to 92px) */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 truncate">
                              Band Thickness — {activeBandMeta.code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold shrink-0">
                              {currentBandThick} px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={92}
                            step={1}
                            value={currentBandThick}
                            onChange={(e) => applyIndividualBandThickness(Number(e.target.value))}
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                          <div className="grid grid-cols-5 gap-1 mt-1.5">
                            {(
                              [
                                [2, '2px'],
                                [8, '8px'],
                                [18, '18px'],
                                [30, '30px'],
                                [52, '52px'],
                              ] as [number, string][]
                            ).map(([thickVal, label]) => {
                              const isPreset = Math.abs(currentBandThick - thickVal) <= 1;
                              return (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() => applyIndividualBandThickness(thickVal)}
                                  className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                    isPreset
                                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Band Symbol Size (40% to 200%) */}
                        <div className="pt-2 border-t border-slate-800/80">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold uppercase text-cyan-400 truncate">
                              Symbol Size — {activeBandMeta.code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300 shrink-0">
                              {currentBandSymSize}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={200}
                            step={5}
                            value={currentBandSymSize}
                            onChange={(e) => applyIndividualBandSymbolSize(Number(e.target.value))}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                          <div className="grid grid-cols-4 gap-1 mt-1.5">
                            {(
                              [
                                [60, 'Small'],
                                [100, 'Normal'],
                                [140, 'Large'],
                                [180, 'X-Large'],
                              ] as [number, string][]
                            ).map(([szVal, label]) => {
                              const isPreset = Math.abs(currentBandSymSize - szVal) <= 5;
                              return (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() => applyIndividualBandSymbolSize(szVal)}
                                  className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                    isPreset
                                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Band Symbol Density (10% to 200%) */}
                        <div className="pt-2 border-t border-slate-800/80">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold uppercase text-emerald-400 truncate">
                              Symbol Density — {activeBandMeta.code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/20 font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                              {currentBandDensity}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={200}
                            step={5}
                            value={currentBandDensity}
                            onChange={(e) => applyIndividualBandDensity(Number(e.target.value))}
                            className="w-full accent-emerald-500 cursor-pointer"
                          />
                          <div className="grid grid-cols-5 gap-1 mt-1.5">
                            {(
                              [
                                [15, '15%'],
                                [45, '45%'],
                                [80, '80%'],
                                [100, '100%'],
                                [150, '150%'],
                              ] as [number, string][]
                            ).map(([densVal, label]) => {
                              const isPreset = Math.abs(currentBandDensity - densVal) <= 5;
                              return (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() => applyIndividualBandDensity(densVal)}
                                  className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                    isPreset
                                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {isSelectedBandAvailable && (
                        <FieldLiveCompassInclinometer
                          tunnelDriveAzimuth={activeRound.tunnelDriveDirection}
                          activePanel={activePanel}
                          dipDirection={liveDipDirection}
                          dipAmount={liveDipAmount}
                          strike={(liveDipDirection - 90 + 360) % 360}
                          crownDipSign={liveCrownSign}
                          selectedSetId="J-Bedding"
                          showSetSelector={false}
                          modeLabel="Vein / Foliation Band Direction & Dip"
                          onChangeDipDirection={(nextDir) => {
                            setLiveDipDirection(nextDir);
                            updateActiveRound((r) => {
                              const panelBands = r.lithologyStrokes.filter(
                                (s) =>
                                  s.panel === activePanel &&
                                  (s.mode === 'vein_band' || s.mode === 'foliation_plane')
                              );
                              const targetBandId =
                                selectedVeinBandId &&
                                panelBands.some((b) => b.id === selectedVeinBandId)
                                  ? selectedVeinBandId
                                  : panelBands.length > 0
                                  ? panelBands[panelBands.length - 1].id
                                  : null;
                              if (!targetBandId) return r;
                              return {
                                ...r,
                                lithologyStrokes: r.lithologyStrokes.map((s) =>
                                  s.id === targetBandId
                                    ? { ...s, foliationDipDirection: nextDir, orientationMeasured: true }
                                    : s
                                ),
                              };
                            });
                          }}
                          onChangeDipAmount={(nextAmt) => {
                            setLiveDipAmount(nextAmt);
                            updateActiveRound((r) => {
                              const panelBands = r.lithologyStrokes.filter(
                                (s) =>
                                  s.panel === activePanel &&
                                  (s.mode === 'vein_band' || s.mode === 'foliation_plane')
                              );
                              const targetBandId =
                                selectedVeinBandId &&
                                panelBands.some((b) => b.id === selectedVeinBandId)
                                  ? selectedVeinBandId
                                  : panelBands.length > 0
                                  ? panelBands[panelBands.length - 1].id
                                  : null;
                              if (!targetBandId) return r;
                              return {
                                ...r,
                                lithologyStrokes: r.lithologyStrokes.map((s) =>
                                  s.id === targetBandId
                                    ? { ...s, foliationDipAmount: nextAmt, orientationMeasured: true }
                                    : s
                                ),
                              };
                            });
                          }}
                          onChangeCrownDipSign={setLiveCrownSign}
                          onChangeSetId={() => {}}
                        />
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {/* ==================== TOOL 3 & TOOL 4: JOINT TRACE PENCIL SIZE BAR + COMPASS & INCLINOMETER ==================== */}
            {(activeTool === '3_joint_trace' || activeTool === '4_dip_surface') && (
              <div className="space-y-2.5">
                {activeTool === '3_joint_trace' && (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Joint Trace &amp; Free Plane
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleFreePlane}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 cursor-pointer transition-colors ${
                          freePlaneDraft.active
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                            : 'bg-slate-900 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/20'
                        }`}
                      >
                        <Layers className="w-3 h-3 shrink-0" />
                        <span>{freePlaneDraft.active ? 'Free Plane ON' : 'Free Plane'}</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Joint Trace Pencil Size
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                        {jointPencilSizePx} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.5}
                      max={14}
                      step={0.5}
                      value={jointPencilSizePx}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setJointPencilSizePx(val);
                        if (selectedTraceId) {
                          updateActiveRound((r) => ({
                            ...r,
                            jointTraces: r.jointTraces.map((t) =>
                              t.id === selectedTraceId ? { ...t, strokeWidthPx: val } : t
                            ),
                          }));
                        }
                      }}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-5 gap-1">
                      {[2, 3.5, 5, 8, 12].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setJointPencilSizePx(sz);
                            if (selectedTraceId) {
                              updateActiveRound((r) => ({
                                ...r,
                                jointTraces: r.jointTraces.map((t) =>
                                  t.id === selectedTraceId ? { ...t, strokeWidthPx: sz } : t
                                ),
                              }));
                            }
                          }}
                          className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(jointPencilSizePx - sz) <= 0.4
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          }`}
                        >
                          {sz}px
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(activeTool === '3_joint_trace'
                  ? freePlaneDraft.active || activeRound.jointTraces.length > 0 || (isDrawing && currentPoints.length >= 2)
                  : activeRound.dipPlaneSurfaces.length > 0 || (isDrawing && currentPoints.length >= 2)) ? (
                  <FieldLiveCompassInclinometer
                    tunnelDriveAzimuth={activeRound.tunnelDriveDirection}
                    activePanel={activePanel}
                    dipDirection={freePlaneDraft.active ? freePlaneDraft.dipDirection : liveDipDirection}
                    dipAmount={freePlaneDraft.active ? freePlaneDraft.dipAmount : liveDipAmount}
                    strike={
                      ((freePlaneDraft.active ? freePlaneDraft.dipDirection : liveDipDirection) -
                        90 +
                        360) %
                      360
                    }
                    crownDipSign={freePlaneDraft.active ? freePlaneDraft.crownDipSign : liveCrownSign}
                    selectedSetId={freePlaneDraft.active ? freePlaneDraft.setId : 'J1'}
                    showSetSelector={false}
                    modeLabel={
                      freePlaneDraft.active
                        ? freePlaneDraft.isLocked
                          ? 'Free Plane Compass (Locked)'
                          : 'Free Plane Compass & Inclinometer'
                        : activeTool === '3_joint_trace'
                        ? 'Joint Trace Compass & Inclinometer (Live)'
                        : 'Dip Surface Compass & Inclinometer (Live)'
                    }
                    onChangeDipDirection={handleCompassDipDirectionChange}
                    onChangeDipAmount={handleCompassDipAmountChange}
                    onChangeCrownDipSign={handleCrownSignChange}
                    onChangeSetId={() => {}}
                  />
                ) : (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-400">
                    Draw a{' '}
                    <strong className="text-amber-300">
                      {activeTool === '3_joint_trace' ? 'Joint Trace' : 'Dip Plane Surface'}
                    </strong>{' '}
                    on the canvas to display its live Compass &amp; Inclinometer controls.
                  </div>
                )}
              </div>
            )}

            {/* ==================== RIGHT INSPECTOR: TOOL 5 GEOLOGICAL FEATURE PENCIL SIZE, SYMBOL SIZE, SYMBOL DENSITY & COMPASS ==================== */}
            {activeTool === '5_geo_feature' && (
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                  5. Geological Feature Parameters
                </div>
                {/* Geological Feature Pencil Size, Symbol Size & Symbol Density Controls */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Feature Pencil Size
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                        {geoFeaturePencilSizePx} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.5}
                      max={14}
                      step={0.5}
                      value={geoFeaturePencilSizePx}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setGeoFeaturePencilSizePx(val);
                        updateActiveRound((r) => ({
                          ...r,
                          structuralFeatures: (r.structuralFeatures || []).map((f) =>
                            f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                              ? { ...f, strokeWidthPx: val }
                              : f
                          ),
                        }));
                      }}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-5 gap-1 mt-1">
                      {[2, 3.5, 5, 8, 12].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setGeoFeaturePencilSizePx(sz);
                            updateActiveRound((r) => ({
                              ...r,
                              structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                                  ? { ...f, strokeWidthPx: sz }
                                  : f
                              ),
                            }));
                          }}
                          className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(geoFeaturePencilSizePx - sz) <= 0.4
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          }`}
                        >
                          {sz}px
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase text-cyan-400">
                        Feature Symbol Size
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300">
                        {geoFeatureSymbolSize}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={220}
                      step={5}
                      value={geoFeatureSymbolSize}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setGeoFeatureSymbolSize(val);
                        updateActiveRound((r) => ({
                          ...r,
                          structuralFeatures: (r.structuralFeatures || []).map((f) =>
                            f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                              ? { ...f, symbolSize: val }
                              : f
                          ),
                        }));
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1 mt-1">
                      {(
                        [
                          [60, 'Small'],
                          [100, 'Normal'],
                          [140, 'Large'],
                          [180, 'X-Large'],
                        ] as [number, string][]
                      ).map(([szVal, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setGeoFeatureSymbolSize(szVal);
                            updateActiveRound((r) => ({
                              ...r,
                              structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                                  ? { ...f, symbolSize: szVal }
                                  : f
                              ),
                            }));
                          }}
                          className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(geoFeatureSymbolSize - szVal) <= 5
                              ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-400">
                        Feature Symbol Density
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 font-mono text-[10px] font-bold text-emerald-300">
                        {geoFeatureSymbolDensity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={200}
                      step={5}
                      value={geoFeatureSymbolDensity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setGeoFeatureSymbolDensity(val);
                        updateActiveRound((r) => ({
                          ...r,
                          structuralFeatures: (r.structuralFeatures || []).map((f) =>
                            f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                              ? { ...f, symbolDensity: val }
                              : f
                          ),
                        }));
                      }}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1 mt-1">
                      {(
                        [
                          [50, 'Sparse'],
                          [100, 'Normal'],
                          [140, 'Dense'],
                          [180, 'V.Dense'],
                        ] as [number, string][]
                      ).map(([densVal, label]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setGeoFeatureSymbolDensity(densVal);
                            updateActiveRound((r) => ({
                              ...r,
                              structuralFeatures: (r.structuralFeatures || []).map((f) =>
                                f.id === selectedFeatureId || f.featureType === selectedGeoFeatureType
                                  ? { ...f, symbolDensity: densVal }
                                  : f
                              ),
                            }));
                          }}
                          className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            Math.abs(geoFeatureSymbolDensity - densVal) <= 5
                              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {((activeRound.structuralFeatures || []).some(
                  (f) => f.featureType === selectedGeoFeatureType
                ) ||
                  (isDrawing && currentPoints.length >= 2)) && (
                  <FieldLiveCompassInclinometer
                    tunnelDriveAzimuth={activeRound.tunnelDriveDirection}
                    activePanel={activePanel}
                    dipDirection={liveDipDirection}
                    dipAmount={liveDipAmount}
                    strike={(liveDipDirection - 90 + 360) % 360}
                    crownDipSign={liveCrownSign}
                    selectedSetId="J1"
                    showSetSelector={false}
                    modeLabel="Fault / Feature Dip Direction & Dip (Live)"
                    onChangeDipDirection={handleCompassDipDirectionChange}
                    onChangeDipAmount={handleCompassDipAmountChange}
                    onChangeCrownDipSign={handleCrownSignChange}
                    onChangeSetId={() => {}}
                  />
                )}
              </div>
            )}

            {/* ==================== TOOL 6: MARK WATER CONDITIONS ==================== */}
            {activeTool === '6_water_mark' && (
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-sky-400">
                  6. Mark Groundwater / Seepage Symbol
                </div>
                <div className="space-y-1.5">
                  {FIELD_WATER_CATALOG.map((w) => (
                    <button
                      key={w.condition}
                      onClick={() => setSelectedWaterCondition(w.condition)}
                      className={`w-full text-left p-2 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer ${
                        selectedWaterCondition === w.condition
                          ? 'bg-sky-500 text-slate-950 border-sky-300 font-black shadow'
                          : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <FieldWaterSymbolPreviewSvg
                        condition={w.condition}
                        colorMode={activeRound.reportColorMode ?? 'color'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-xs font-bold gap-1">
                          <span>{w.condition}</span>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                              selectedWaterCondition === w.condition
                                ? 'bg-slate-950 text-sky-300'
                                : 'bg-slate-900 text-sky-400'
                            }`}
                          >
                            {w.symbol}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            </>
            )}
          </div>
          ))}
        </div>
      )}

      {/* ==================== STAGE 6: WALL & CROWN UNFOLDED STRIP ALIGNMENT ==================== */}
      {stage === 'strip_align' && activeLocation && activeRound && (
        <FieldStripAlignmentStage
          activeLocation={activeLocation}
          activeRound={activeRound}
          rememberedRocks={store.rememberedRocks || []}
          onUpdateRound={updateActiveRound}
          onBackToCanvas={() => setStage('joint_grouping')}
          onCompleteAndContinue={() => setStage('discontinuity_sets')}
        />
      )}

      {/* ==================== STAGE 7: DEDICATED DISCONTINUITY SETS (WITH CUSTOM OPTIONS) ==================== */}
      {(stage === 'discontinuity_sets' || stage === 'discontinuity_q_rmr') && activeRound && (
        <FieldDiscontinuitySetsStage
          activeProject={activeProject}
          activeLocation={activeLocation}
          activeRound={activeRound}
          mappingDomain={mappingDomain}
          onUpdateProject={updateActiveProject}
          onUpdateRound={updateActiveRound}
          onUpdateSetRecord={handleUpdateDiscontinuitySet}
          onBackToStripAlign={() => setStage(mappingDomain === 'TUNNEL' ? 'strip_align' : 'joint_grouping')}
          onContinueToClassifications={() => setStage('q_rmr_gsi')}
          onSkipClassifications={() => {
            updateActiveRound((r) => ({
              ...r,
              surfaceSkipRockClassification: true,
              selectedClassifications: {
                ...(r.selectedClassifications || { q: true, rmr: true, gsi: true }),
                q: false,
                rmr: false,
                gsi: false,
                iSystem: false,
              },
            }));
            setStage(
              mappingDomain === 'SLOPE' || mappingDomain === 'BENCH'
                ? 'support_system'
                : 'word_template_export'
            );
          }}
        />
      )}

      {/* ==================== STAGE 8: DEDICATED Q-SYSTEM, RMR89 & GSI SHEET (OR SIMPLE RMR & SMR) ==================== */}
      {stage === 'q_rmr_gsi' && activeRound && (
        <FieldRockMassClassificationsStage
          activeLocation={activeLocation}
          activeRound={activeRound}
          mappingDomain={mappingDomain}
          surfaceParams={surfaceParams}
          onUpdateRound={updateActiveRound}
          onBackToSets={() => setStage('discontinuity_sets')}
          onContinueToSupport={() => {
            if (mappingDomain === 'SLOPE' || mappingDomain === 'BENCH' || mappingDomain === 'TUNNEL') {
              setStage('support_system');
            } else {
              setStage('word_template_export');
            }
          }}
        />
      )}

      {/* ==================== STAGE 9: DEDICATED SUPPORT SYSTEM / SURFACE STABILIZATION (SLOPE & BENCH) ==================== */}
      {stage === 'support_system' && activeLocation && activeRound && (
        <FieldSupportSystemStage
          activeLocation={activeLocation}
          activeRound={activeRound}
          mappingDomain={mappingDomain}
          surfaceParams={surfaceParams}
          onUpdateRound={updateActiveRound}
          onBackToClassifications={() => setStage('q_rmr_gsi')}
          onContinueToSurvey={() =>
            setStage(mappingDomain === 'TUNNEL' ? 'survey_overbreak' : 'word_template_export')
          }
        />
      )}

      {/* ==================== STAGE 9B: INTEGRATED FEM & DEM ANALYSIS (PRESENT SCENARIO) ==================== */}
      {stage === 'fem_dem_analysis' && activeProject && activeLocation && activeRound && (
        <FieldFemDemAnalysisStage
          activeProject={activeProject}
          activeLocation={activeLocation}
          activeRound={activeRound}
          mappingDomain={mappingDomain}
          surfaceParams={surfaceParams}
          onUpdateRound={updateActiveRound}
          onBackToSupport={() => setStage('photo_2d_report')}
          backStageLabel="2D Photo Report"
          onContinueToNextStage={() =>
            setStage(mappingDomain === 'TUNNEL' ? 'advance_analysis' : 'word_template_export')
          }
          nextStageLabel={
            mappingDomain === 'TUNNEL' ? 'Next: Advance Analysis' : 'Next: Clean Report'
          }
        />
      )}

      {/* ==================== STAGE 10: DEDICATED TUNNEL FACE SURVEY & OVERBREAK (Omitted if not needed) ==================== */}
      {stage === 'survey_overbreak' && activeLocation && activeRound && (
        <FieldSurveyOverbreakStage
          activeProject={activeProject}
          activeLocation={activeLocation}
          activeRound={activeRound}
          onUpdateProject={updateActiveProject}
          onUpdateRound={updateActiveRound}
          onBackToSupport={() => setStage('support_system')}
          onContinueToReport={() => setStage('word_template_export')}
        />
      )}

      {/* ==================== STAGE 12: CLEAN PROFESSIONAL GEOLOGICAL REPORT + SAVE TO PROJECT 1 ==================== */}
      {stage === 'word_template_export' && activeProject && activeLocation && activeRound && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <FieldTwoPageReportAndTemplateStage
              activeProject={activeProject}
              activeLocation={activeLocation}
              activeRound={activeRound}
              mappingDomain={mappingDomain}
              surfaceParams={surfaceParams}
              rememberedRocks={rememberedRocksList}
              onUpdateProject={updateActiveProject}
              onUpdateRound={updateActiveRound}
              onBackToParams={() => {
                if (mappingDomain === 'TUNNEL') {
                  setStage('survey_overbreak');
                } else if (
                  (mappingDomain === 'SLOPE' || mappingDomain === 'BENCH') &&
                  !activeRound.surfaceSkipStabilization
                ) {
                  setStage('support_system');
                } else if (!activeRound.surfaceSkipRockClassification) {
                  setStage('q_rmr_gsi');
                } else {
                  setStage('discontinuity_sets');
                }
              }}
              onSaveAndReturnToProjectSetup={() => {
                saveFieldMappingStore(store, mappingDomainRef.current);
                setStage('photo_2d_report');
              }}
            />
          </div>
        </div>
      )}

      {/* ==================== STAGE 13: 2-PAGE 2D PHOTO REPORT (PAGE 1 FACE PHOTO + PAGE 2 CROWN TOP & WALLS BOTTOM) ==================== */}
      {stage === 'photo_2d_report' && activeProject && activeLocation && activeRound && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <FaceCompletionAndReviewBar
            activeProject={activeProject}
            activeLocation={activeLocation}
            activeRound={activeRound}
            mappingDomain={mappingDomain}
            onUpdateRound={(patch) => {
              updateActiveRound((r) => ({ ...r, ...patch }));
              saveFieldMappingStore(latestStoreRef.current, mappingDomainRef.current);
            }}
            onReturnToFaceList={() => {
              saveFieldMappingStore(latestStoreRef.current, mappingDomainRef.current);
              setSetupWindowStep('face');
              setStage('project_setup');
            }}
          />
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <FieldTwoPagePhotoReportStage
              activeProject={activeProject}
              activeLocation={activeLocation}
              activeRound={activeRound}
              mappingDomain={mappingDomain}
              surfaceParams={surfaceParams}
              rememberedRocks={rememberedRocksList}
              onUpdateProject={updateActiveProject}
              onUpdateRound={updateActiveRound}
              onBackToCleanReport={() => setStage('word_template_export')}
              onProceedTo3DReport={() => {
                if (mappingDomain === 'TUNNEL') {
                  setStage('fem_dem_analysis');
                } else {
                  setStage('word_template_export');
                }
              }}
              nextButtonLabel={mappingDomain === 'TUNNEL' ? 'Next: FEM & DEM Analysis' : undefined}
            />
          </div>
        </div>
      )}

      {/* ==================== STAGE 12 / 14: ADVANCE GEOLOGICAL ANALYSIS VIEW (Directly Embedded) ==================== */}
      {(stage === 'advance_analysis' || stage === 'geology_3d_report') && activeProject && activeLocation && activeRound && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <FaceCompletionAndReviewBar
            activeProject={activeProject}
            activeLocation={activeLocation}
            activeRound={activeRound}
            mappingDomain={mappingDomain}
            onUpdateRound={(patch) => {
              updateActiveRound((r) => ({ ...r, ...patch }));
              saveFieldMappingStore(latestStoreRef.current, mappingDomainRef.current);
            }}
            onReturnToFaceList={() => {
              saveFieldMappingStore(latestStoreRef.current, mappingDomainRef.current);
              setSetupWindowStep('face');
              setStage('project_setup');
            }}
          />
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
            <AdvancedGeologicalAnalysisModal
              fullPage
              isOpen={true}
              onClose={() => setStage('fem_dem_analysis')}
              backLabel="Back to FEM & DEM"
              activeProject={activeProject}
              activeLocation={activeLocation}
              activeRound={activeRound}
              onUpdateRound={updateActiveRound}
              mappingDomain={mappingDomain}
              surfaceParams={surfaceParams}
              surfaceSmrAnalysis={surfaceSmrAnalysis}
              activeExcavationApproach={activeRound?.excavationApproach || 'full_face'}
              isVerticalShaft={isVerticalShaftMode || activeLocation?.undergroundSubMode === 'vertical_shaft'}
              shaftHalfSide={normalizeVerticalShaftHalfSide(activeRound?.shaftHalfSide)}
              shaftCenterMedianStatus={normalizeVerticalShaftCenterMedianStatus(activeRound?.shaftCenterMedianStatus)}
              geometry={(() => {
                const baseShape =
                  activeLocation?.shape === 'horseshoe'
                    ? 'horseshoe'
                    : activeLocation?.shape === 'circular'
                    ? 'circular'
                    : activeLocation?.shape === 'modified_horseshoe'
                    ? 'modified_horseshoe'
                    : activeLocation?.shape === 'rectangular'
                    ? 'rectangular'
                    : activeLocation?.shape === 'freeform_custom'
                    ? 'freeform_custom'
                    : 'd_shaped';
                const w = activeLocation?.widthM || 8.5;
                const h = activeLocation?.heightM || 7.5;
                const wh = activeLocation?.wallHeightM || 4.2;
                const g =
                  activeLocation?.customGeometry ||
                  createTunnelGeometry(w, h, wh, baseShape);
                return {
                  ...g,
                  type: baseShape,
                  width: activeLocation?.widthM || g.width || 8.5,
                  height: activeLocation?.heightM || g.height || 7.5,
                  wallHeight: activeLocation?.wallHeightM || g.wallHeight || 4.2,
                  crownRadius: (activeLocation as any)?.crownRadiusM || g.crownRadius || w / 2,
                  crossSectionPoints:
                    activeLocation?.customCrossSectionPoints &&
                    activeLocation.customCrossSectionPoints.length >= 3
                      ? activeLocation.customCrossSectionPoints
                      : g.crossSectionPoints,
                };
              })()}
              settings={{
                projectName: activeProject?.projectName || 'Tunnel Field Project',
                tunnelName: activeLocation?.name || 'Heading 1',
                location: activeLocation?.name || '',
                locationName: activeLocation?.name || 'Active Face',
                driveDirectionInput: `N ${Math.round(activeRound?.tunnelDriveDirection ?? activeLocation?.defaultDriveAzimuth ?? 0)}° E`,
                driveDirection: activeRound?.tunnelDriveDirection ?? activeLocation?.defaultDriveAzimuth ?? 0,
                chainage: `RD ${activeRound?.chainageFrom || '0.00'}m - ${activeRound?.chainageTo || '3.00'}m`,
                faceChainage: `RD ${activeRound?.chainageTo || '3.00'}m`,
                roundLength: activeRound?.pullLengthMeters || 3.0,
                date: activeRound?.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
                mappedBy: activeRound?.geologistName || '',
                lithology:
                  activeRound?.rockType ||
                  activeRound?.lithologyStrokes?.[0]?.rockName ||
                  'Unspecified Lithology',
              }}
              joints={(() => {
                const parseSpacingM = (spStr?: string) => {
                  if (!spStr) return 0.45;
                  if (spStr.includes('< 0.06')) return 0.04;
                  if (spStr.includes('0.06m - 0.2m')) return 0.13;
                  if (spStr.includes('0.2m - 0.6m')) return 0.4;
                  if (spStr.includes('0.6m - 2m')) return 1.2;
                  if (spStr.includes('2m - 6m')) return 3.5;
                  if (spStr.includes('> 6m')) return 6.5;
                  const m = spStr.match(/(\d+(?:\.\d+)?)/);
                  return m ? parseFloat(m[1]) : 0.45;
                };
                const parseApertureMm = (apStr?: string) => {
                  if (!apStr || apStr === 'None') return 0.5;
                  if (apStr.includes('< 0.1')) return 0.1;
                  if (apStr.includes('0.1 - 1.0')) return 0.5;
                  if (apStr.includes('1.0 - 5.0')) return 2.5;
                  if (apStr.includes('> 5.0')) return 8.0;
                  return 1.0;
                };

                const traceJoints = (activeRound?.jointTraces || []).map((t) => {
                  const setRec = activeRound?.discontinuitySets?.[t.setId as FieldJointSetId];
                  const setDipDir = setRec ? Math.round((setRec.dipDirectionFrom + setRec.dipDirectionTo) / 2) : 135;
                  const setDip = setRec ? Math.round((setRec.dipAmountFrom + setRec.dipAmountTo) / 2) : 65;
                  const spacingM = parseSpacingM(setRec?.spacing);
                  const apertureMm = parseApertureMm(setRec?.aperture);
                  return {
                    id: t.id,
                    surface: (t.panel === 'left_wall'
                      ? 'leftWall'
                      : t.panel === 'right_wall' || t.panel === 'shaft_sn'
                      ? 'rightWall'
                      : t.panel) as SurfaceType,
                    points: t.points.map((p) => ({ x: p.x, y: p.y })),
                    dipDirection: t.dipDirection ?? setDipDir,
                    dip: t.dipAmount ?? setDip,
                    strike: t.strike ?? (((t.dipDirection ?? setDipDir) - 90 + 360) % 360),
                    set: t.setId || 'J1',
                    featureType: 'joint',
                    type: 'Joint',
                    persistenceMeters: t.traceLengthM || (t as any).lengthMeters || 2.5,
                    spacingMeters: spacingM,
                    spacingM: spacingM,
                    roughness: 'ROUGH_PLANAR' as const,
                    apertureMm,
                    weathering: 'SLIGHTLY_WEATHERED' as const,
                    infilling: 'NONE' as const,
                    seepageCondition: 'DRY' as const,
                    visible: true,
                  };
                });

                const dipSurfaceJoints = (activeRound?.dipPlaneSurfaces || []).map((s) => {
                  const setRec = activeRound?.discontinuitySets?.[s.setId as FieldJointSetId];
                  const setDipDir = setRec ? Math.round((setRec.dipDirectionFrom + setRec.dipDirectionTo) / 2) : 135;
                  const setDip = setRec ? Math.round((setRec.dipAmountFrom + setRec.dipAmountTo) / 2) : 60;
                  const spacingM = parseSpacingM(setRec?.spacing);
                  const apertureMm = parseApertureMm(setRec?.aperture);
                  return {
                    id: s.id,
                    surface: (s.panel === 'left_wall'
                      ? 'leftWall'
                      : s.panel === 'right_wall' || s.panel === 'shaft_sn'
                      ? 'rightWall'
                      : s.panel) as SurfaceType,
                    points: (s.outlinePolygon || s.points || []).map((p) => ({ x: p.x, y: p.y })),
                    dipDirection: s.dipDirection ?? setDipDir,
                    dip: s.dipAmount ?? setDip,
                    strike: s.strike ?? (((s.dipDirection ?? setDipDir) - 90 + 360) % 360),
                    set: s.setId || 'J1',
                    featureType: 'joint',
                    type: 'Dip Surface',
                    persistenceMeters: 3.0,
                    spacingMeters: spacingM,
                    spacingM: spacingM,
                    roughness: 'ROUGH_PLANAR' as const,
                    apertureMm,
                    weathering: 'SLIGHTLY_WEATHERED' as const,
                    infilling: 'NONE' as const,
                    seepageCondition: 'DRY' as const,
                    visible: true,
                  };
                });

                const structuralJoints = (activeRound?.structuralFeatures || []).map((f, idx) => {
                  const isFaultOrShear =
                    f.featureType === 'fault' ||
                    f.featureType === 'thrust_fault' ||
                    f.featureType === 'shear_zone';
                  const thickMm = f.thicknessCm ? f.thicknessCm * 10 : isFaultOrShear ? 350 : 25;
                  return {
                    id: f.id,
                    surface: (f.panel === 'left_wall'
                      ? 'leftWall'
                      : f.panel === 'right_wall' || f.panel === 'shaft_sn'
                      ? 'rightWall'
                      : f.panel) as SurfaceType,
                    points: (f.points || []).map((p) => ({ x: p.x, y: p.y })),
                    dipDirection: f.dipDirection ?? 140,
                    dip: f.dipAmount ?? 65,
                    strike: (((f.dipDirection ?? 140) - 90 + 360) % 360),
                    set: isFaultOrShear ? `F${idx + 1}` : 'J1',
                    featureType: isFaultOrShear ? 'fault' : 'bedding',
                    type: f.featureType,
                    persistenceMeters: 5.0,
                    spacingMeters: 1.0,
                    spacingM: 1.0,
                    roughness: 'SLICKENSIDED_PLANAR' as const,
                    apertureMm: thickMm,
                    weathering: 'HIGHLY_WEATHERED' as const,
                    infilling: 'SOFT_GOUGE' as const,
                    seepageCondition: 'DAMP' as const,
                    visible: true,
                  };
                });

                return [...traceJoints, ...dipSurfaceJoints, ...structuralJoints] as unknown as Joint[];
              })()}
              jointSets={(() => {
                const rawSets = activeRound?.discontinuitySets
                  ? Object.values(activeRound.discontinuitySets)
                  : [];
                const activeSets = rawSets.filter((s) => {
                  const traceMatchCount =
                    (activeRound?.jointTraces || []).filter((t) => t.setId === s.setId).length +
                    (activeRound?.dipPlaneSurfaces || []).filter((d) => d.setId === s.setId).length;
                  return (
                    traceMatchCount > 0 ||
                    (s.manualOrientationOverride && s.dipAmountTo > 0)
                  );
                });
                return activeSets.map((s, idx) => {
                  const traceCount =
                    (activeRound?.jointTraces || []).filter((t) => t.setId === s.setId).length +
                      (activeRound?.dipPlaneSurfaces || []).filter((d) => d.setId === s.setId).length ||
                    1;
                  const meanDipDirection = Math.round((s.dipDirectionFrom + s.dipDirectionTo) / 2) || 135;
                  const meanDip = Math.round((s.dipAmountFrom + s.dipAmountTo) / 2) || 65;
                  return {
                    id: s.setId || `J${idx + 1}`,
                    name: `Joint Set ${s.setId || `J${idx + 1}`}`,
                    color:
                      idx === 0
                        ? '#ef4444'
                        : idx === 1
                        ? '#3b82f6'
                        : idx === 2
                        ? '#10b981'
                        : '#f59e0b',
                    meanDipDirection,
                    meanDip,
                    spacing: s.spacing || '0.2m - 0.6m',
                    persistence: s.persistence || '3m - 10m',
                    jrc: 8,
                    jcs: 85,
                    roughness: s.roughness || 'Rough planar',
                    traceCount,
                  };
                }) as unknown as JointSet[];
              })()}
              qIndexParams={(() => {
                if (!activeRound || activeRound.selectedClassifications?.q === false) return undefined;
                const hasMappedFeatures =
                  (activeRound.jointTraces?.length || 0) > 0 ||
                  (activeRound.dipPlaneSurfaces?.length || 0) > 0 ||
                  (activeRound.structuralFeatures?.length || 0) > 0 ||
                  (activeRound.lithologyStrokes?.length || 0) > 0 ||
                  (activeRound.waterMarks?.length || 0) > 0;
                const hasEditedQ =
                  activeRound.qSystem?.selectedRowCodes &&
                  Object.keys(activeRound.qSystem.selectedRowCodes).length > 0;
                if (!hasMappedFeatures && !hasEditedQ) return undefined;
                const qCalc = computeFieldQValue(activeRound.qSystem);
                const defQ = createDefaultQIndexParameters();
                return {
                  ...defQ,
                  rqd: activeRound.qSystem.rqd,
                  jn: activeRound.qSystem.jn,
                  jr: activeRound.qSystem.jr,
                  ja: activeRound.qSystem.ja,
                  jw: activeRound.qSystem.jw,
                  srf: activeRound.qSystem.srf,
                  qValue: qCalc.qValue,
                  rockClass: qCalc.rockClass,
                };
              })()}
              rmrParams={(() => {
                if (!activeRound || activeRound.selectedClassifications?.rmr === false) return undefined;
                const hasMappedFeatures =
                  (activeRound.jointTraces?.length || 0) > 0 ||
                  (activeRound.dipPlaneSurfaces?.length || 0) > 0 ||
                  (activeRound.structuralFeatures?.length || 0) > 0 ||
                  (activeRound.lithologyStrokes?.length || 0) > 0 ||
                  (activeRound.waterMarks?.length || 0) > 0;
                const rmrSys = activeRound.rmrSystem;
                const hasEditedRmr =
                  rmrSys &&
                  (rmrSys.ucsRating !== 12 ||
                    rmrSys.rqdRating !== 13 ||
                    rmrSys.spacingRating !== 10 ||
                    rmrSys.conditionRating !== 20 ||
                    rmrSys.waterRating !== 10);
                if (!hasMappedFeatures && !hasEditedRmr) return undefined;
                const totalRmr = Math.max(
                  0,
                  Math.min(
                    100,
                    (rmrSys?.ucsRating ?? 12) +
                      (rmrSys?.rqdRating ?? 13) +
                      (rmrSys?.spacingRating ?? 10) +
                      (rmrSys?.conditionRating ?? 20) +
                      (rmrSys?.waterRating ?? 10) +
                      (rmrSys?.orientationAdj ?? -5)
                  )
                );
                const defRmr = createDefaultRmrParameters();
                return {
                  ...defRmr,
                  ucsRating: rmrSys?.ucsRating ?? 12,
                  rqdRating: rmrSys?.rqdRating ?? 13,
                  spacingRating: rmrSys?.spacingRating ?? 10,
                  conditionRating: rmrSys?.conditionRating ?? 20,
                  groundwaterRating: rmrSys?.waterRating ?? 10,
                  orientationAdjustment: rmrSys?.orientationAdj ?? -5,
                  totalRmr,
                };
              })()}
              savedProjects={(() => {
                if (!activeLocation) return [];
                const locRounds = (store.rounds || []).filter(
                  (r) =>
                    r.locationId === activeLocation.id &&
                    ((r.jointTraces?.length || 0) > 0 ||
                      (r.dipPlaneSurfaces?.length || 0) > 0 ||
                      (r.structuralFeatures?.length || 0) > 0 ||
                      (r.lithologyStrokes?.length || 0) > 0)
                );
                const baseShape =
                  activeLocation.shape === 'horseshoe'
                    ? 'horseshoe'
                    : activeLocation.shape === 'circular'
                    ? 'circular'
                    : activeLocation.shape === 'modified_horseshoe'
                    ? 'modified_horseshoe'
                    : activeLocation.shape === 'rectangular'
                    ? 'rectangular'
                    : activeLocation.shape === 'freeform_custom'
                    ? 'freeform_custom'
                    : 'd_shaped';
                const locW = activeLocation.widthM || 8.5;
                const locH = activeLocation.heightM || 7.5;
                const locWh = activeLocation.wallHeightM || 4.2;
                const baseGeom =
                  activeLocation.customGeometry ||
                  createTunnelGeometry(locW, locH, locWh, baseShape);
                const exactGeom = {
                  ...baseGeom,
                  type: baseShape,
                  width: locW,
                  height: locH,
                  wallHeight: locWh,
                  crownRadius: (activeLocation as any).crownRadiusM || baseGeom.crownRadius || locW / 2,
                  crossSectionPoints:
                    activeLocation.customCrossSectionPoints &&
                    activeLocation.customCrossSectionPoints.length >= 3
                      ? activeLocation.customCrossSectionPoints
                      : baseGeom.crossSectionPoints,
                };

                return locRounds.map((r) => {
                  const pullLen = r.pullLengthMeters || 3.0;
                  const parsed = parsePullIntervalFromRecord(r.chainageFrom || '', r.chainageTo || '', pullLen);
                  const qCalc = computeFieldQValue(r.qSystem);
                  const rmrSys = r.rmrSystem;
                  const totalRmr = Math.max(
                    0,
                    Math.min(
                      100,
                      (rmrSys?.ucsRating ?? 12) +
                        (rmrSys?.rqdRating ?? 13) +
                        (rmrSys?.spacingRating ?? 10) +
                        (rmrSys?.conditionRating ?? 20) +
                        (rmrSys?.waterRating ?? 10) +
                        (rmrSys?.orientationAdj ?? -5)
                    )
                  );
                  return {
                    id: r.id,
                    projectName: activeProject?.projectName || 'Tunnel Project',
                    tunnelName: activeLocation.name,
                    location: activeLocation.name,
                    chainage: `RD ${r.chainageFrom || '0.00'}m - ${r.chainageTo || '3.00'}m`,
                    faceChainage: `RD ${r.chainageTo || parsed.toRd.toFixed(1)}m`,
                    numericChainageMeters: parsed.toRd,
                    date: r.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
                    savedAt: r.updatedAt || new Date().toISOString(),
                    mappingMode: 'tunnel_3d',
                    geometry: exactGeom,
                    settings: {
                      projectName: activeProject?.projectName || 'Tunnel Project',
                      tunnelName: activeLocation.name,
                      location: activeLocation.name,
                      driveDirectionInput: String(r.tunnelDriveDirection || 0),
                      driveDirection: r.tunnelDriveDirection || 0,
                      chainage: `RD ${r.chainageFrom || '0.00'}m - ${r.chainageTo || '3.00'}m`,
                      faceChainage: `RD ${r.chainageTo || parsed.toRd.toFixed(1)}m`,
                      roundLength: pullLen,
                      date: r.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
                      mappedBy: r.geologistName || '',
                      lithology: r.rockType || r.lithologyStrokes?.[0]?.rockName || 'Rock Mass',
                    },
                    joints: (r.jointTraces || []).map((jt) => ({
                      id: jt.id,
                      surface: (jt.panel === 'left_wall'
                        ? 'leftWall'
                        : jt.panel === 'right_wall'
                        ? 'rightWall'
                        : jt.panel || 'face') as SurfaceType,
                      points: jt.points.map((pt) => {
                        const isNorm = pt.x >= -0.05 && pt.x <= 1.05 && pt.y >= -0.05 && pt.y <= 1.05;
                        return isNorm
                          ? { x: (pt.x - 0.5) * locW, y: (1 - pt.y) * locH }
                          : { x: pt.x, y: pt.y };
                      }),
                      dipDirection: jt.dipDirection ?? 135,
                      dip: jt.dipAmount ?? 65,
                      strike: jt.strike ?? 45,
                      set: jt.setId || 'J1',
                    })),
                    lithologyRegions: (r.lithologyStrokes || [])
                      .filter((st) => st.mode !== 'lithology_erase')
                      .map((st) => ({
                        id: st.id,
                        surface: 'face',
                        polygon: (st.polygon && st.polygon.length >= 2 ? st.polygon : st.points).map((pt) => {
                          const isNorm = pt.x >= -0.05 && pt.x <= 1.05 && pt.y >= -0.05 && pt.y <= 1.05;
                          return isNorm
                            ? { x: (pt.x - 0.5) * locW, y: (1 - pt.y) * locH }
                            : { x: pt.x, y: pt.y };
                        }),
                        lithologyName: st.rockName || r.rockType || 'Rock Mass',
                      })),
                    qIndexParams: {
                      ...createDefaultQIndexParameters(),
                      qValue: qCalc.qValue,
                    },
                    rmrParams: {
                      ...createDefaultRmrParameters(),
                      totalRmr,
                    },
                  } as unknown as SavedProjectRecord;
                });
              })()}
            />
          </div>
        </div>
      )}

      {/* ==================== CUSTOM TUNNEL SHAPE BUILDER MODAL (SAME AS PHOTOGRAMMETRY) ==================== */}
      {customBuilderTarget && (() => {
        const targetEditLoc = customBuilderLocationId
          ? activeProject?.locations.find((l) => l.id === customBuilderLocationId)
          : null;
        return (
          <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto">
            <FreeformCustomProfileEditor
              geometry={
                (customBuilderTarget === 'new_location'
                  ? newLocCustomGeometry
                  : customBuilderTarget === 'edit_location' && targetEditLoc
                  ? targetEditLoc.customGeometry
                  : activeLocation?.customGeometry) ||
                createTunnelGeometry(
                  customBuilderTarget === 'new_location'
                    ? Number(newLocWidth) || 8.5
                    : customBuilderTarget === 'edit_location' && targetEditLoc
                    ? targetEditLoc.widthM || editLocWidth || 8.5
                    : activeLocation?.widthM || 8.5,
                  customBuilderTarget === 'new_location'
                    ? Number(newLocHeight) || 7.5
                    : customBuilderTarget === 'edit_location' && targetEditLoc
                    ? targetEditLoc.heightM || editLocHeight || 7.5
                    : activeLocation?.heightM || 7.5,
                  4.0,
                  'd_shaped',
                  4.25
                )
              }
              settings={{
                projectName: activeProject?.projectName || 'Tunnel Project',
                tunnelName:
                  customBuilderTarget === 'edit_location' && targetEditLoc
                    ? targetEditLoc.name
                    : activeLocation?.name || newLocName || 'Main Tunnel',
                driveDirectionInput: String(
                  customBuilderTarget === 'edit_location' && targetEditLoc
                    ? targetEditLoc.defaultDriveAzimuth || 45
                    : activeLocation?.defaultDriveAzimuth || newLocAzimuth || 45
                ),
                driveDirection: Number(
                  customBuilderTarget === 'edit_location' && targetEditLoc
                    ? targetEditLoc.defaultDriveAzimuth || 45
                    : activeLocation?.defaultDriveAzimuth || newLocAzimuth || 45
                ),
                chainage: `${activeRound?.chainageFrom || '100.0'} - ${
                  activeRound?.chainageTo || '103.0'
                }`,
                faceChainage: activeRound?.chainageTo || '103.0',
                roundLength: 3.0,
                date: new Date().toISOString().slice(0, 10),
                mappedBy: activeRound?.geologistName || '',
                lithology: 'Quartzite',
              }}
              savedGeometries={[]}
              chainageSchedule={[]}
              initialTab="sketch_solver"
              onApplyGeometry={(nextGeometry: TunnelGeometry) => {
                const evalProf = nextGeometry.customProfile
                  ? evaluateCustomProfileGeometry(nextGeometry.customProfile)
                  : null;
                const pts =
                  evalProf && evalProf.crossSectionPoints.length >= 2
                    ? evalProf.crossSectionPoints
                    : nextGeometry.crossSectionPoints &&
                      nextGeometry.crossSectionPoints.length >= 2
                    ? nextGeometry.crossSectionPoints
                    : undefined;
                const spanW = Number(
                  (evalProf?.width || nextGeometry.width || 8.5).toFixed(2)
                );
                const totalH = Number(
                  (evalProf?.height || nextGeometry.height || 7.5).toFixed(2)
                );
                const wallH = Number(
                  (
                    evalProf?.wallHeight ||
                    nextGeometry.wallHeight ||
                    totalH * 0.55
                  ).toFixed(2)
                );

                const nextHasLeft = evalProf?.hasLeftWall ?? nextGeometry.hasLeftWall ?? true;
                const nextHasRight = evalProf?.hasRightWall ?? nextGeometry.hasRightWall ?? true;
                const nextHasCrown = evalProf?.hasCrown ?? nextGeometry.hasCrown ?? true;
                const nextHasInvert = evalProf?.hasInvert ?? nextGeometry.hasInvert ?? false;

                if (customBuilderTarget === 'new_location') {
                  setNewLocShape('freeform_custom');
                  setNewLocWidth(String(spanW));
                  setNewLocHeight(String(totalH));
                  setNewLocWallHeight(String(wallH));
                  setNewLocCustomPoints(pts);
                  setNewLocCustomGeometry(nextGeometry);
                } else if (customBuilderTarget === 'edit_location' && customBuilderLocationId) {
                  setEditLocShape('freeform_custom');
                  setEditLocWidth(spanW);
                  setEditLocHeight(totalH);
                  setEditLocWallHeight(wallH);
                  updateActiveProject((p) => ({
                    ...p,
                    locations: p.locations.map((l) =>
                      l.id === customBuilderLocationId
                        ? {
                            ...l,
                            shape: 'freeform_custom',
                            widthM: spanW,
                            heightM: totalH,
                            wallHeightM: wallH,
                            crownLengthM: evalProf
                              ? Number(evalProf.crownArcLength.toFixed(2))
                              : undefined,
                            leftWallLengthM: evalProf
                              ? Number(evalProf.leftWallArcLength.toFixed(2))
                              : undefined,
                            rightWallLengthM: evalProf
                              ? Number(evalProf.rightWallArcLength.toFixed(2))
                              : undefined,
                            hasLeftWall: nextHasLeft,
                            hasCrown: nextHasCrown,
                            hasRightWall: nextHasRight,
                            hasInvert: nextHasInvert,
                            customCrossSectionPoints: pts,
                            customGeometry: nextGeometry,
                          }
                        : l
                    ),
                  }));
                } else if (activeLocation) {
                  updateActiveProject((p) => ({
                    ...p,
                    locations: p.locations.map((l) =>
                      l.id === activeLocation.id
                        ? {
                            ...l,
                            shape: 'freeform_custom',
                            widthM: spanW,
                            heightM: totalH,
                            wallHeightM: wallH,
                            crownLengthM: evalProf
                              ? Number(evalProf.crownArcLength.toFixed(2))
                              : undefined,
                            leftWallLengthM: evalProf
                              ? Number(evalProf.leftWallArcLength.toFixed(2))
                              : undefined,
                            rightWallLengthM: evalProf
                              ? Number(evalProf.rightWallArcLength.toFixed(2))
                              : undefined,
                            hasLeftWall: nextHasLeft,
                            hasCrown: nextHasCrown,
                            hasRightWall: nextHasRight,
                            hasInvert: nextHasInvert,
                            customCrossSectionPoints: pts,
                            customGeometry: nextGeometry,
                          }
                        : l
                    ),
                  }));
                }
                if (
                  (activePanel === 'left_wall' && !nextHasLeft) ||
                  (activePanel === 'right_wall' && !nextHasRight) ||
                  (activePanel === 'crown' && !nextHasCrown)
                ) {
                  setActivePanel('face');
                }
                setCustomBuilderTarget(null);
                setCustomBuilderLocationId(null);
              }}
              onSaveToGeometryLibrary={() => {}}
              onDeleteSavedGeometry={() => {}}
              onUpdateChainageSchedule={() => {}}
              onBack={() => {
                setCustomBuilderTarget(null);
                setCustomBuilderLocationId(null);
              }}
            />
          </div>
        );
      })()}

      <GlobalSettingsModal
        isOpen={isGlobalSettingsOpen}
        onClose={() => setIsGlobalSettingsOpen(false)}
        onActiveProfileChanged={(p) => setActiveGeologist(p)}
      />

      <MiningStopeFaceInspectorModal
        isOpen={isMiningInspectorOpen}
        onClose={() => setIsMiningInspectorOpen(false)}
        settings={{
          projectName: activeProject?.projectName || 'Project',
          tunnelName: activeLocation?.name || 'Excavation',
          location: activeLocation?.name || 'Heading',
          locationName: activeLocation?.name || 'Heading',
          driveDirectionInput: `${activeLocation?.defaultDriveAzimuth ?? 45}°`,
          driveDirection: activeLocation?.defaultDriveAzimuth ?? 45,
          chainage: activeRound ? `CH ${activeRound.chainageFrom}m → ${activeRound.chainageTo}m` : 'Ch. 0+100',
          faceChainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'Ch. 0+100',
          roundLength: activeRound?.pullLengthMeters || 3.0,
          date: activeRound?.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
          mappedBy: activeRound?.geologistName || '',
          lithology: activeRound?.rockType || 'Quartzite',
          industryMode: currentIndustryMode,
        }}
        geometry={
          createTunnelGeometry(
            activeLocation?.widthM || 8.5,
            activeLocation?.heightM || 7.5,
            activeLocation?.wallHeightM || 4.0,
            (activeLocation?.shape === 'horseshoe' ? 'horseshoe' : 'd_shaped') as ProfileType
          )
        }
        joints={[]}
        qIndexParams={createDefaultQIndexParameters()}
        onUpdateMiningSettings={() => {}}
      />

      <TbmShieldInspectorModal
        isOpen={isTbmInspectorOpen}
        onClose={() => setIsTbmInspectorOpen(false)}
        settings={{
          projectName: activeProject?.projectName || 'Project',
          tunnelName: activeLocation?.name || 'Excavation',
          location: activeLocation?.name || 'Heading',
          locationName: activeLocation?.name || 'Heading',
          driveDirectionInput: `${activeLocation?.defaultDriveAzimuth ?? 45}°`,
          driveDirection: activeLocation?.defaultDriveAzimuth ?? 45,
          chainage: activeRound ? `CH ${activeRound.chainageFrom}m → ${activeRound.chainageTo}m` : 'Ch. 0+100',
          faceChainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'Ch. 0+100',
          roundLength: activeRound?.pullLengthMeters || 3.0,
          date: activeRound?.dateAndTimeOfExcavation || new Date().toISOString().slice(0, 10),
          mappedBy: activeRound?.geologistName || '',
          lithology: activeRound?.rockType || 'Quartzite',
          industryMode: currentIndustryMode,
        }}
        geometry={
          createTunnelGeometry(
            activeLocation?.widthM || 8.5,
            activeLocation?.heightM || 7.5,
            activeLocation?.wallHeightM || 4.0,
            (activeLocation?.shape === 'horseshoe' ? 'horseshoe' : 'd_shaped') as ProfileType
          )
        }
        onUpdateTbmParams={() => {}}
      />

      {/* NATM 3D Joint Inspector Modal (Suppressed when Embedded 50/50 Split Workspace is active) */}
      {is3DJointInspectorOpen && !isDualTracerInspectorSplit && activeRound && (() => {
        const fGeom = activeLocation ? computePanelCanvasGeometry('face', activeLocation, activeRound) : null;
        const evalCustom = activeLocation?.customGeometry?.customProfile
          ? evaluateCustomProfileGeometry(activeLocation.customGeometry.customProfile)
          : null;
        const crossPts =
          evalCustom?.crossSectionPoints ||
          activeLocation?.customGeometry?.crossSectionPoints ||
          activeLocation?.customCrossSectionPoints;

        return (
          <NatmJoint3DInspectorModal
            isOpen={is3DJointInspectorOpen}
            onClose={() => setIs3DJointInspectorOpen(false)}
            activeJoint={
              (activeRound.jointTraces.find((t) => t.id === inspectedJointId) ||
                activeRound.jointTraces.find((t) => t.id === selectedTraceId) ||
                activeRound.jointTraces[0]) as FieldJointTrace
            }
            allRoundJoints={activeRound.jointTraces}
            activeDipSurface={
              activeRound.dipPlaneSurfaces.find((d) => d.id === inspectedDipSurfaceId) ||
              activeRound.dipPlaneSurfaces.find((d) => d.id === selectedDipSurfaceId) ||
              activeRound.dipPlaneSurfaces[0] ||
              null
            }
            allRoundDipSurfaces={activeRound.dipPlaneSurfaces}
            initialInspectTargetType={inspectTargetType}
            tunnelGeometry={{
              widthM: fGeom?.tunnelW || activeLocation?.widthM || 8.5,
              heightM: fGeom?.tunnelH || activeLocation?.heightM || 7.5,
              wallHeightM: fGeom?.splHeightM || activeLocation?.wallHeightM || activeLocation?.heightM || 4.2,
              leftWallHeightM: activeLocation?.customGeometry?.leftWallHeight ?? fGeom?.leftWallLengthM ?? activeLocation?.wallHeightM ?? 4.2,
              rightWallHeightM: activeLocation?.customGeometry?.rightWallHeight ?? fGeom?.rightWallLengthM ?? activeLocation?.wallHeightM ?? 4.2,
              crownRadiusM: activeLocation?.crownRadiusM,
              pullLengthM:
                mappingDomain === 'BENCH' || mappingDomain === 'SLOPE'
                  ? Math.max(0.5, Number(surfaceParams.bermWidthMeters) || 5.0)
                  : activeRound?.pullLengthMeters || 3.0,
              driveAzimuthDeg: activeRound?.tunnelDriveDirection ?? activeLocation?.defaultDriveAzimuth,
              currentChainageM: activeRound ? parseFloat(activeRound.chainageTo) || 100 : 100,
              tunnelShape: isVerticalShaftMode
                ? 'circular'
                : (activeLocation?.shape || 'd_shaped'),
              crossSectionPoints: crossPts,
              customProfile: activeLocation?.customGeometry?.customProfile,
              hasLeftWall: fGeom?.hasLeftWall ?? true,
              hasRightWall: fGeom?.hasRightWall ?? true,
              hasCrown: fGeom?.hasCrown ?? true,
              hasInvert: mappingDomain !== 'TUNNEL' ? false : (fGeom?.hasInvert ?? true),
              isClosed: fGeom?.isClosed ?? true,
              isVerticalShaft: isVerticalShaftMode,
              mappingDomain,
              excavationApproach: activeRound?.excavationApproach,
              shaftHalfSide: activeRound?.shaftHalfSide || 'left_half',
              shaftCenterMedianStatus: activeRound?.shaftCenterMedianStatus || 'closed',
            }}
            onSaveJoint={(updated) => {
              updateActiveRound((r) => {
                const clampedPts = (updated.points || []).map((pt) =>
                  clampPointToFieldPanelOutline(pt, updated.panel, activeLocation, r)
                );
                const metricPoints = computePhysicalMetricPoints(
                  clampedPts,
                  updated.panel,
                  activeLocation,
                  r
                );
                const syncedJoint: FieldJointTrace = {
                  ...updated,
                  points: clampedPts,
                  metricPoints,
                };
                return {
                  ...r,
                  jointTraces: r.jointTraces.map((t) => (t.id === updated.id ? syncedJoint : t)),
                };
              });
              setLiveDipDirection(updated.dipDirection);
              setLiveDipAmount(updated.dipAmount);
            }}
            onSaveDipSurface={(updatedDipSurf) => {
              updateActiveRound((r) => ({
                ...r,
                dipPlaneSurfaces: r.dipPlaneSurfaces.map((d) =>
                  d.id === updatedDipSurf.id ? updatedDipSurf : d
                ),
              }));
              setLiveDipDirection(updatedDipSurf.dipDirection);
              setLiveDipAmount(updatedDipSurf.dipAmount);
            }}
          />
        );
      })()}

      {/* Face Canvas Layer Shuffle & Visibility Modal */}
      <FaceCanvasLayerShuffleModal
        isOpen={isLayerShuffleModalOpen}
        onClose={() => setIsLayerShuffleModalOpen(false)}
        layerOrder={canvasLayerOrder}
        layerVisibility={canvasLayerVisibility}
        onChangeLayerOrder={setCanvasLayerOrder}
        onToggleLayerVisibility={(layerId) =>
          setCanvasLayerVisibility((prev) => ({
            ...prev,
            [layerId]: !prev[layerId],
          }))
        }
        onResetDefault={() => setCanvasLayerOrder(DEFAULT_CANVAS_LAYER_ORDER)}
      />

      {/* Central Project Configuration & Geotechnical Console (Clamped Inputs & Verified Ratings) */}
      <ProjectConfigurationAndGeotechModal
        isOpen={isProjectConfigModalOpen}
        onClose={() => setIsProjectConfigModalOpen(false)}
        settings={{
          projectName: activeProject?.projectName || 'Tunnel Project',
          tunnelName: activeLocation?.name || 'Main Tunnel',
          location: activeLocation?.name || 'Face North',
          chainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'CH 100.0m',
          faceChainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'CH 100.0m',
          driveDirection: activeRound?.tunnelDriveDirection || 135,
          driveDirectionInput: `N ${activeRound?.tunnelDriveDirection || 135}° E`,
          roundLength: activeRound?.pullLengthMeters || 3.0,
          pullLength: activeRound?.pullLengthMeters || 3.0,
          geologistName: activeRound?.geologistName || 'Geologist',
          date: activeRound?.dateAndTimeOfExcavation || activeRound?.createdAt || new Date().toISOString().split('T')[0],
          industryMode: currentIndustryMode,
        } as any}
        onUpdateSettings={(updater) => {
          if (typeof updater === 'function') {
            const next = (updater as any)({
              projectName: activeProject?.projectName || 'Tunnel Project',
              tunnelName: activeLocation?.name || 'Main Tunnel',
              location: activeLocation?.name || 'Face North',
              chainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'CH 100.0m',
              faceChainage: activeRound ? `CH ${activeRound.chainageTo}m` : 'CH 100.0m',
              driveDirection: activeRound?.tunnelDriveDirection || 135,
              driveDirectionInput: `N ${activeRound?.tunnelDriveDirection || 135}° E`,
              roundLength: activeRound?.pullLengthMeters || 3.0,
              pullLength: activeRound?.pullLengthMeters || 3.0,
              geologistName: activeRound?.geologistName || 'Geologist',
              date: activeRound?.dateAndTimeOfExcavation || activeRound?.createdAt || new Date().toISOString().split('T')[0],
              industryMode: currentIndustryMode,
            });
            if (activeRound) {
              setStore((prev) => ({
                ...prev,
                rounds: prev.rounds.map((r) =>
                  r.id === activeRound.id
                    ? {
                        ...r,
                        tunnelDriveDirection: next.driveDirection ?? r.tunnelDriveDirection,
                        pullLengthMeters: next.roundLength ?? r.pullLengthMeters,
                        geologistName: next.geologistName ?? r.geologistName,
                      }
                    : r
                ),
              }));
            }
          }
        }}
        geometry={createTunnelGeometry(
          activeLocation?.widthM || 8.5,
          activeLocation?.heightM || 7.5,
          activeLocation?.wallHeightM || 4.2,
          activeLocation?.shape === 'horseshoe' ? 'horseshoe' : 'd_shaped',
          (activeLocation?.widthM || 8.5) / 2
        )}
        onUpdateGeometry={(geomUpdater) => {
          if (typeof geomUpdater === 'function' && activeLocation) {
            const currentGeom = createTunnelGeometry(
              activeLocation.widthM || 8.5,
              activeLocation.heightM || 7.5,
              activeLocation.wallHeightM || 4.2,
              activeLocation.shape === 'horseshoe' ? 'horseshoe' : 'd_shaped',
              (activeLocation.widthM || 8.5) / 2
            );
            const nextGeom = (geomUpdater as any)(currentGeom);
            setStore((prev) => ({
              ...prev,
              projects: prev.projects.map((p) =>
                p.id === activeProject?.id
                  ? {
                      ...p,
                      locations: p.locations.map((loc) =>
                        loc.id === activeLocation.id
                          ? {
                              ...loc,
                              widthM: nextGeom.width,
                              heightM: nextGeom.height,
                              wallHeightM: nextGeom.wallHeight,
                            }
                          : loc
                      ),
                    }
                  : p
              ),
            }));
          }
        }}
        rmrParams={fieldRmrParams}
        onUpdateRmrParams={setFieldRmrParams}
        qIndexParams={fieldQIndexParams}
        onUpdateQIndexParams={setFieldQIndexParams}
        qParamStatus={fieldQParamStatus}
        onUpdateQParamStatus={setFieldQParamStatus}
      />

      {/* Warning & Confirmation Modal before Editing Project, Location, or Face */}
      {pendingEditConfirm && (
        <div
          onClick={() => setPendingEditConfirm(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-slate-900 border-2 border-amber-500/70 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                {pendingEditConfirm.title}
              </h3>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-amber-200 font-mono font-bold">
              Target: {pendingEditConfirm.targetLabel}
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {pendingEditConfirm.warningDetail}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPendingEditConfirm(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingEditConfirm.onConfirm;
                  setPendingEditConfirm(null);
                  action();
                }}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>OK</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Geotechnical Tunnel & Shaft Instrumentation Monitoring Modal */}
      <TunnelMonitoringModal
        isOpen={isFieldMonitoringModalOpen}
        onClose={() => setIsFieldMonitoringModalOpen(false)}
        defaultProject={activeProject?.projectName || 'Himalayan Hydro Tunnel Lot-1'}
        defaultLocation={activeLocation?.name || 'Headrace Tunnel - Adit 2 Heading'}
        defaultStructureType={undergroundSubMode === 'vertical_shaft' ? 'vertical_shaft' : 'tunnel'}
        availableProjects={store.projects.map((p) => p.projectName)}
        availableLocations={activeProject ? activeProject.locations.map((l) => l.name) : []}
        clientName={activeProject?.clientName}
        contractorName={activeProject?.contractorName}
        consultantName={activeProject?.consultantName}
      />

      </div>
    </div>
  );
});
FieldMappingModeWorkspace.displayName = 'FieldMappingModeWorkspace';
