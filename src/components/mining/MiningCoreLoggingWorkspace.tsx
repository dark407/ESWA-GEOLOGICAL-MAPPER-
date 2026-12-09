import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Download,
  Upload,
  FileText,
  CheckCircle2,
  Sliders,
  Compass,
  Award,
  Camera,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  X,
  PenTool,
  RotateCcw,
  Check,
  Database,
  Sparkles,
  Grid,
  BookOpen,
} from 'lucide-react';
import {
  MiningDrillHoleRecord,
  MiningCoreBoxPhoto,
  MiningCoreLogSignOff,
  ExplorationMeterSplit,
  ExplorationGeologyNoteBlock,
  ExplorationAssayColumn,
  ExplorationLegendItem,
  ExplorationLegendGlyph,
  MineralExplorationProfileId,
} from '../../types/mining';
import {
  loadMiningDrillHoles,
  saveMiningDrillHoles,
  createMiningDrillHole,
  deleteMiningDrillHole,
  getActiveMiningDrillHoleId,
  setActiveMiningDrillHoleId,
  sanitizeMiningDrillHole,
} from '../../engine/miningStorageEngine';
import {
  buildHimalayanMiningExplorationDdh,
  seedHimalayanMiningSample,
} from '../../engine/himalayanSampleDataEngine';
import {
  computeExplorationSheetWindows,
  deriveSplitsFromLegacyRuns,
  generateEven1mSplits,
  buildMpDdh152ReferencePreset,
  exportExplorationSplitsToCsv,
  ASSAY_ELEMENT_LIBRARY,
  MINERAL_EXPLORATION_PROFILES,
  getEffectiveAssayColumns,
  getEffectiveLegendItems,
  getSplitAssayValue,
  applySplitAssayPatch,
} from '../../engine/explorationLogReferencePreset';
import { ExplorationLogSheetSvg } from './ExplorationLogSheetSvg';
import { ExplorationReportModal } from './ExplorationReportModal';
import { CoreSketchPadModal } from './CoreSketchPadModal';
import { IndustryMode } from '../../types/tunnel';
import { triggerSafeBlobDownload } from '../../engine/safeDownload';

interface MiningCoreLoggingWorkspaceProps {
  onBackToMainWindow?: () => void;
  onChangeIndustryMode?: (mode: IndustryMode) => void;
  onSelectHole?: (hole: MiningDrillHoleRecord) => void;
}

type WorkspaceTab = 'workbench' | 'header' | 'ledger' | 'signoff';
type InspectorSubTab = 'split' | 'notes' | 'config' | 'batch';

const GLYPH_STYLE_OPTIONS: { value: ExplorationLegendGlyph; label: string }[] = [
  { value: 'BEDDING', label: 'Solid Line (Bedding)' },
  { value: 'CLEAVAGE', label: 'Bracket (Cleavage)' },
  { value: 'FOLIATION', label: 'Ticked Line (Foliation)' },
  { value: 'FAULT_SHEAR', label: 'Wavy Double (Fault/Shear)' },
  { value: 'BRECCIA', label: 'Triangles (Breccia)' },
  { value: 'BROKEN_CORE', label: 'Crosshatch (Broken)' },
  { value: 'STOCKWORK', label: 'Criss-Cross (Stockwork)' },
  { value: 'BANDED_LAYER', label: 'Banded / Exhalite' },
  { value: 'DISSEMINATED', label: 'Stipple (Disseminated)' },
  { value: 'MASSIVE', label: 'Solid Block (Massive)' },
  { value: 'PERVASIVE_ALTERATION', label: 'Diagonal Hatch (Pervasive)' },
  { value: 'NARROW_VEIN', label: 'Zigzag (Vein)' },
  { value: 'VISIBLE_GOLD', label: 'Asterisk (Visible Au)' },
  { value: 'STAR_MINERAL', label: 'Star Marker (Ore Mineral)' },
  { value: 'INCREASE_ALTERATION', label: 'Trend Arrow (Increase)' },
  { value: 'COLOR_SWATCH', label: 'Solid Color Swatch' },
  { value: 'NODULE_BLEB', label: 'Blebs / Nodules' },
];

const ALTERATION_COLOR_PRESETS: { label: string; hex: string }[] = [
  { label: 'None', hex: '' },
  { label: 'Chloritic (Pale)', hex: '#d9f99d' },
  { label: 'Chlorite (Intense)', hex: '#a3e635' },
  { label: 'Sericite / Yellow', hex: '#fde047' },
  { label: 'Siliceous Cream', hex: '#fef08a' },
  { label: 'Gossan / Orange', hex: '#fdba74' },
  { label: 'Hematite / Red', hex: '#fca5a5' },
];

export const MiningCoreLoggingWorkspace: React.FC<MiningCoreLoggingWorkspaceProps> = ({
  onBackToMainWindow,
  onSelectHole,
}) => {
  const [holes, setHoles] = useState<MiningDrillHoleRecord[]>(() => {
    let loaded = loadMiningDrillHoles();
    if (loaded.length === 0) {
      seedHimalayanMiningSample(false);
      loaded = loadMiningDrillHoles();
    }
    if (loaded.length > 0) return loaded;
    const initialHole = createMiningDrillHole({
      holeId: 'DDH-001',
      organizationName: 'EXPLORATION DIVISION',
      projectName: '',
      prospectName: '',
      samplePrefix: '',
      collarEasting: 0,
      collarNorthing: 0,
      collarElevationMrl: 1000,
      collarDipDeg: -60,
      collarAzimuthDeg: 90,
      totalDrilledDepthM: 0,
      meterSplits: [],
      geologyNoteBlocks: [],
      runs: [],
      assayIntervals: [],
      coreBoxPhotos: [],
    });
    return [initialHole];
  });

  const [activeHoleId, setActiveHoleId] = useState<string>(() => {
    const savedId = getActiveMiningDrillHoleId();
    const loaded = loadMiningDrillHoles();
    if (savedId && loaded.some((h) => h.id === savedId)) return savedId;
    return loaded[0]?.id || '';
  });

  useEffect(() => {
    const onHydrated = () => {
      const loaded = loadMiningDrillHoles();
      if (loaded.length > 0) {
        setHoles(loaded);
        const savedId = getActiveMiningDrillHoleId();
        if (savedId && loaded.some((h) => h.id === savedId)) {
          setActiveHoleId(savedId);
        } else {
          setActiveHoleId(loaded[0].id);
        }
      }
    };
    window.addEventListener('eswa-idb-hydrated', onHydrated);
    return () => window.removeEventListener('eswa-idb-hydrated', onHydrated);
  }, []);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('workbench');
  const [inspectorTab, setInspectorTab] = useState<InspectorSubTab>('split');
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);
  const [sheetZoom, setSheetZoom] = useState<'fit' | '100' | '125'>('fit');

  const [selectedSplitId, setSelectedSplitId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Batch generator state
  const [batchFromM, setBatchFromM] = useState<number>(0);
  const [batchToM, setBatchToM] = useState<number>(20);
  const [batchPrefix, setBatchPrefix] = useState<string>('');
  const [batchStartSample, setBatchStartSample] = useState<string>('1');
  const [batchDefaultSummary, setBatchDefaultSummary] = useState<string>('');

  // Custom Assay Element & Custom Legend Item builder state
  const [customAssaySymbol, setCustomAssaySymbol] = useState('');
  const [customAssaySubLabel, setCustomAssaySubLabel] = useState('');
  const [customAssayUnit, setCustomAssayUnit] = useState('ppm');
  const [newLegendCol, setNewLegendCol] = useState<'LEFT' | 'RIGHT'>('RIGHT');
  const [newLegendLabel, setNewLegendLabel] = useState('');
  const [newLegendGlyph, setNewLegendGlyph] = useState<ExplorationLegendGlyph>('STAR_MINERAL');
  const [newLegendColor, setNewLegendColor] = useState('#b45309');

  // Modals state
  const [isNewHoleModalOpen, setIsNewHoleModalOpen] = useState(false);
  const [isStorageModalOpen, setIsStorageModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [confirmDeleteHole, setConfirmDeleteHole] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Core Sketch Pad modal state
  const [sketchModalNoteId, setSketchModalNoteId] = useState<string | null>(null);
  const [sketchInitialDepth, setSketchInitialDepth] = useState<number>(0);

  // Photo modal state
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [photoForm, setPhotoForm] = useState<{
    boxNumber: number;
    fromDepth: number;
    toDepth: number;
    condition: 'Wet' | 'Dry' | 'Natural';
    imageUrl: string;
    caption: string;
    dateTaken: string;
  }>({
    boxNumber: 1,
    fromDepth: 0,
    toDepth: 6,
    condition: 'Wet',
    imageUrl: '',
    caption: '',
    dateTaken: new Date().toISOString().slice(0, 10),
  });

  // Signature Pad modal state
  const [signingParty, setSigningParty] = useState<'contractor' | 'consultant' | 'client' | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState(false);

  // New Hole Form state
  const [newHoleForm, setNewHoleForm] = useState({
    holeId: '',
    organizationName: 'RGC EXPLORATION PTY LTD',
    projectName: '',
    prospectName: '',
    loggedBy: '',
    samplePrefix: '',
    coreDiameter: 'NQ2' as MiningDrillHoleRecord['coreDiameter'],
    collarDipDeg: -60,
    collarAzimuthDeg: 90,
    mineralProfile: 'GOLD_OROGENIC' as Exclude<MineralExplorationProfileId, 'CUSTOM'>,
  });

  const fallbackHole = useMemo<MiningDrillHoleRecord>(() => {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    return sanitizeMiningDrillHole({
      id: 'DH-DEFAULT-001',
      holeId: 'DDH-001',
      startDate: today,
      createdAt: now,
      updatedAt: now,
    });
  }, []);

  const activeHole = useMemo<MiningDrillHoleRecord>(() => {
    return holes.find((h) => h.id === activeHoleId) || holes[0] || fallbackHole;
  }, [holes, activeHoleId, fallbackHole]);

  useEffect(() => {
    if (activeHole && onSelectHole) {
      onSelectHole(activeHole);
    }
  }, [activeHole, onSelectHole]);

  const effectiveSplits = useMemo(() => deriveSplitsFromLegacyRuns(activeHole), [activeHole]);
  const activeAssayColumns = useMemo(() => getEffectiveAssayColumns(activeHole), [activeHole]);
  const activeLegendItems = useMemo(() => getEffectiveLegendItems(activeHole), [activeHole]);
  const leftLegendItems = useMemo(
    () => activeLegendItems.filter((l) => l.column === 'LEFT'),
    [activeLegendItems]
  );
  const rightLegendItems = useMemo(
    () => activeLegendItems.filter((l) => l.column === 'RIGHT'),
    [activeLegendItems]
  );
  const sheetWindows = useMemo(() => computeExplorationSheetWindows(activeHole), [activeHole]);

  const currentSheet = useMemo(() => {
    const idx = Math.max(0, Math.min(sheetWindows.length - 1, activeSheetIdx));
    return sheetWindows[idx] || sheetWindows[0];
  }, [sheetWindows, activeSheetIdx]);

  // Keep selected split synchronized with current sheet
  const activeSplit = useMemo<ExplorationMeterSplit | null>(() => {
    if (effectiveSplits.length === 0) return null;
    if (selectedSplitId) {
      const found = effectiveSplits.find((s) => s.id === selectedSplitId);
      if (found) return found;
    }
    return currentSheet.splits[0] || effectiveSplits[0] || null;
  }, [effectiveSplits, selectedSplitId, currentSheet]);

  const activeNoteBlock = useMemo<ExplorationGeologyNoteBlock | null>(() => {
    const notes = activeHole.geologyNoteBlocks || [];
    if (notes.length === 0) return null;
    if (selectedNoteId) {
      const found = notes.find((n) => n.id === selectedNoteId);
      if (found) return found;
    }
    return notes[0] || null;
  }, [activeHole.geologyNoteBlocks, selectedNoteId]);

  const holeStats = useMemo(() => {
    if (effectiveSplits.length === 0) {
      return {
        hasData: false,
        minDepth: 0,
        maxDepth: 0,
        avgRec: 0,
        avgRqd: 0,
        maxSulphide: 0,
        splitCount: 0,
      };
    }
    const minDepth = Math.min(...effectiveSplits.map((s) => s.fromDepthM));
    const maxDepth = Math.max(...effectiveSplits.map((s) => s.toDepthM));
    const recs = effectiveSplits
      .map((s) => s.coreRecoveryPercent)
      .filter((v): v is number => v !== null && v !== undefined);
    const rqds = effectiveSplits
      .map((s) => s.rqdPercent)
      .filter((v): v is number => v !== null && v !== undefined);
    const sulphs = effectiveSplits
      .map((s) => s.totalSulphidePercent)
      .filter((v): v is number => v !== null && v !== undefined);

    return {
      hasData: true,
      minDepth,
      maxDepth,
      avgRec: recs.length > 0 ? recs.reduce((a, b) => a + b, 0) / recs.length : 0,
      avgRqd: rqds.length > 0 ? rqds.reduce((a, b) => a + b, 0) / rqds.length : 0,
      maxSulphide: sulphs.length > 0 ? Math.max(...sulphs) : 0,
      splitCount: effectiveSplits.length,
    };
  }, [effectiveSplits]);

  // Persist updates to active hole
  const updateActiveHole = (updater: (hole: MiningDrillHoleRecord) => MiningDrillHoleRecord) => {
    if (!activeHole) return;
    const rawUpdated = updater({
      ...activeHole,
      meterSplits: [...effectiveSplits],
      geologyNoteBlocks: [...(activeHole.geologyNoteBlocks || [])],
      runs: Array.isArray(activeHole.runs) ? activeHole.runs : [],
      assayIntervals: Array.isArray(activeHole.assayIntervals) ? activeHole.assayIntervals : [],
      coreBoxPhotos: Array.isArray(activeHole.coreBoxPhotos) ? activeHole.coreBoxPhotos : [],
    });

    const sortedSplits = [...(rawUpdated.meterSplits || [])].sort(
      (a, b) => a.fromDepthM - b.fromDepthM
    );
    const recs = sortedSplits
      .map((s) => s.coreRecoveryPercent)
      .filter((v): v is number => v !== null && v !== undefined);
    const rqds = sortedSplits
      .map((s) => s.rqdPercent)
      .filter((v): v is number => v !== null && v !== undefined);

    const finalized: MiningDrillHoleRecord = {
      ...rawUpdated,
      meterSplits: sortedSplits,
      totalDrilledDepthM:
        sortedSplits.length > 0
          ? Math.max(...sortedSplits.map((s) => s.toDepthM))
          : rawUpdated.totalDrilledDepthM,
      overallRecoveryPercent:
        recs.length > 0
          ? Number((recs.reduce((a, b) => a + b, 0) / recs.length).toFixed(1))
          : rawUpdated.overallRecoveryPercent,
      overallRqdPercent:
        rqds.length > 0
          ? Number((rqds.reduce((a, b) => a + b, 0) / rqds.length).toFixed(1))
          : rawUpdated.overallRqdPercent,
      updatedAt: new Date().toISOString(),
    };

    const exists = holes.some((h) => h.id === finalized.id);
    const nextHoles = exists
      ? holes.map((h) => (h.id === finalized.id ? finalized : h))
      : [finalized, ...holes];
    setHoles(nextHoles);
    setActiveHoleId(finalized.id);
    setActiveMiningDrillHoleId(finalized.id);
    saveMiningDrillHoles(nextHoles);
  };

  // Mutate a specific 1m split (creates one if depth row was blank)
  const upsertSplitAtDepth = (fromDepthM: number, patch: Partial<ExplorationMeterSplit>) => {
    updateActiveHole((hole) => {
      const list = [...(hole.meterSplits || deriveSplitsFromLegacyRuns(hole))];
      const existingIdx = list.findIndex(
        (s) => Math.abs(s.fromDepthM - fromDepthM) < 0.05
      );
      if (existingIdx >= 0) {
        list[existingIdx] = { ...list[existingIdx], ...patch };
      } else {
        list.push({
          id: `SPLIT-${fromDepthM}-${fromDepthM + 1}`,
          fromDepthM,
          toDepthM: fromDepthM + 1,
          coreRecoveryPercent: 100,
          rqdPercent: null,
          sampleNo: '',
          assayAuPpm: null,
          assayRptAuPpm: null,
          assayAsPpm: null,
          lithStrucSymbols: ['BEDDING'],
          lithDipDeg: 65,
          minAltSymbols: [],
          totalSulphidePercent: null,
          summaryCode: '',
          ...patch,
        });
      }
      return { ...hole, meterSplits: list };
    });
  };

  const handleSelectOrCreateRow = (fromDepthM: number) => {
    const existing = effectiveSplits.find((s) => Math.abs(s.fromDepthM - fromDepthM) < 0.05);
    if (existing) {
      setSelectedSplitId(existing.id);
      setInspectorTab('split');
    } else {
      const newId = `SPLIT-${fromDepthM}-${fromDepthM + 1}`;
      upsertSplitAtDepth(fromDepthM, { id: newId });
      setSelectedSplitId(newId);
      setInspectorTab('split');
    }
  };

  const handleStepNextSplit = (dir: -1 | 1) => {
    if (!activeSplit) return;
    const nextFrom = Math.max(0, activeSplit.fromDepthM + dir);
    handleSelectOrCreateRow(nextFrom);
  };

  const handleLoadReferenceMpDdh152 = () => {
    const preset = buildMpDdh152ReferencePreset(activeHole.id, activeHole.projectId);
    updateActiveHole((h) => ({
      ...h,
      ...preset,
    }));
    setActiveSheetIdx(0);
    setSelectedSplitId('MP152-60-61');
    setSelectedNoteId('MP152-NOTE-1');
  };

  const handleLoadHimalayanDdh075 = () => {
    const sample = buildHimalayanMiningExplorationDdh(activeHole.projectId || 'PRJ-MIN-HIM-70');
    const next = [sample, ...holes.filter((h) => h.id !== sample.id)];
    setHoles(next);
    saveMiningDrillHoles(next);
    setActiveHoleId(sample.id);
    setActiveMiningDrillHoleId(sample.id);
    setActiveSheetIdx(0);
    setSelectedSplitId(sample.meterSplits?.[0]?.id || null);
    setSelectedNoteId(sample.geologyNoteBlocks?.[0]?.id || null);
    setImportFeedback({
      type: 'success',
      text: 'Loaded 75.0 m Himalayan DDH-HIM-075 (75 × 1 m splits, Au/As assays & 25 core runs).',
    });
  };

  const handleGenerateBatchGrid = () => {
    const startNo = batchStartSample.trim() !== '' ? parseInt(batchStartSample, 10) : undefined;
    const generated = generateEven1mSplits(
      batchFromM,
      batchToM,
      Number.isFinite(startNo) ? startNo : undefined
    ).map((s) => ({
      ...s,
      summaryCode: batchDefaultSummary.trim() || '',
    }));

    updateActiveHole((hole) => {
      const existing = hole.meterSplits || [];
      const merged = [...existing];
      generated.forEach((g) => {
        if (!merged.some((e) => Math.abs(e.fromDepthM - g.fromDepthM) < 0.05)) {
          merged.push(g);
        }
      });
      return {
        ...hole,
        samplePrefix: batchPrefix.trim() || hole.samplePrefix || '',
        meterSplits: merged,
      };
    });
    setInspectorTab('split');
    if (generated[0]) setSelectedSplitId(generated[0].id);
  };

  const handleAddGeologyNoteBlock = (withSketch = false) => {
    const anchorFrom = activeSplit ? activeSplit.fromDepthM : currentSheet.startDepthM;
    const anchorTo = Math.min(currentSheet.endDepthM, anchorFrom + 3);
    const id = `GNOTE-${Date.now().toString(36).toUpperCase()}`;
    const newBlock: ExplorationGeologyNoteBlock = {
      id,
      fromDepthM: anchorFrom,
      toDepthM: anchorTo,
      noteText: withSketch ? '' : 'Logged lithology, alteration & mineralization description...',
      showTopDivider: true,
      showBottomDivider: false,
    };
    updateActiveHole((hole) => ({
      ...hole,
      geologyNoteBlocks: [...(hole.geologyNoteBlocks || []), newBlock],
    }));
    setSelectedNoteId(id);
    setInspectorTab('notes');
    if (withSketch) {
      setSketchModalNoteId(id);
      setSketchInitialDepth(anchorFrom + 1);
    }
  };

  const handleUpdateNoteBlock = (noteId: string, patch: Partial<ExplorationGeologyNoteBlock>) => {
    updateActiveHole((hole) => ({
      ...hole,
      geologyNoteBlocks: (hole.geologyNoteBlocks || []).map((n) =>
        n.id === noteId ? { ...n, ...patch } : n
      ),
    }));
  };

  const handleDeleteNoteBlock = (noteId: string) => {
    updateActiveHole((hole) => ({
      ...hole,
      geologyNoteBlocks: (hole.geologyNoteBlocks || []).filter((n) => n.id !== noteId),
    }));
    setSelectedNoteId(null);
  };

  // Create / Delete Hole Handlers
  const handleCreateHoleSubmit = () => {
    const prof = MINERAL_EXPLORATION_PROFILES.find((p) => p.id === newHoleForm.mineralProfile);
    const created = createMiningDrillHole({
      holeId: newHoleForm.holeId.trim() || `DDH-${String(holes.length + 1).padStart(3, '0')}`,
      organizationName: newHoleForm.organizationName.trim() || 'EXPLORATION DIVISION',
      projectName: newHoleForm.projectName.trim(),
      prospectName: newHoleForm.prospectName.trim(),
      targetOreZone: newHoleForm.projectName.trim(),
      loggedBy: newHoleForm.loggedBy.trim(),
      samplePrefix: newHoleForm.samplePrefix.trim(),
      coreDiameter: newHoleForm.coreDiameter,
      collarDipDeg: Number(newHoleForm.collarDipDeg) || -60,
      collarAzimuthDeg: Number(newHoleForm.collarAzimuthDeg) || 90,
      mineralProfile: prof ? prof.id : 'GOLD_OROGENIC',
      assayHeaderUnit: prof ? prof.assayHeaderUnit : 'P.P.M.',
      assayColumns: prof ? [...prof.assayColumns] : undefined,
      legendItems: prof ? [...prof.legendItems] : undefined,
      meterSplits: [],
      geologyNoteBlocks: [],
      runs: [],
      assayIntervals: [],
      coreBoxPhotos: [],
    });
    const reloaded = loadMiningDrillHoles();
    setHoles(reloaded);
    setActiveHoleId(created.id);
    setActiveMiningDrillHoleId(created.id);
    setActiveSheetIdx(0);
    setSelectedSplitId(null);
    setSelectedNoteId(null);
    setIsNewHoleModalOpen(false);
    setActiveTab('workbench');
  };

  const handleDeleteCurrentHole = () => {
    deleteMiningDrillHole(activeHole.id);
    const remaining = loadMiningDrillHoles();
    if (remaining.length > 0) {
      setHoles(remaining);
      setActiveHoleId(remaining[0].id);
      setActiveMiningDrillHoleId(remaining[0].id);
    }
    setConfirmDeleteHole(false);
  };

  // Core Box Photo Handler
  const handleSavePhoto = () => {
    if (!photoForm.imageUrl) return;
    const entry: MiningCoreBoxPhoto = {
      id: `PHOTO-${Date.now()}`,
      boxNumber: Number(photoForm.boxNumber) || 1,
      fromDepth: Number(photoForm.fromDepth) || 0,
      toDepth: Number(photoForm.toDepth) || 6,
      condition: photoForm.condition,
      imageUrl: photoForm.imageUrl,
      caption: photoForm.caption,
      dateTaken: photoForm.dateTaken,
    };
    updateActiveHole((hole) => ({
      ...hole,
      coreBoxPhotos: [...(hole.coreBoxPhotos || []), entry].sort((a, b) => a.boxNumber - b.boxNumber),
    }));
    setIsPhotoModalOpen(false);
  };

  // JSON Export / Import
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeHole, null, 2)], { type: 'application/json' });
    triggerSafeBlobDownload(blob, `${activeHole.holeId.replace(/\s+/g, '_')}_Exploration_Drillhole.json`);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.drillHoles) && parsed.drillHoles.length > 0) {
          const importedList = parsed.drillHoles.map((dh: Partial<MiningDrillHoleRecord>) =>
            sanitizeMiningDrillHole(dh)
          );
          const merged = [
            ...importedList,
            ...holes.filter((h) => !importedList.some((imp: MiningDrillHoleRecord) => imp.id === h.id)),
          ];
          setHoles(merged);
          saveMiningDrillHoles(merged);
          setActiveHoleId(importedList[0].id);
          setActiveMiningDrillHoleId(importedList[0].id);
          setImportFeedback({ type: 'success', text: `Imported ${importedList.length} drillhole(s).` });
        } else if (parsed && (parsed.holeId || Array.isArray(parsed.meterSplits) || Array.isArray(parsed.runs))) {
          const importedHole = sanitizeMiningDrillHole({
            ...parsed,
            id: parsed.id || `DH-${Date.now().toString(36).toUpperCase()}`,
            updatedAt: new Date().toISOString(),
          });
          const exists = holes.some((h) => h.id === importedHole.id);
          const next = exists
            ? holes.map((h) => (h.id === importedHole.id ? importedHole : h))
            : [importedHole, ...holes];
          setHoles(next);
          saveMiningDrillHoles(next);
          setActiveHoleId(importedHole.id);
          setActiveMiningDrillHoleId(importedHole.id);
          setImportFeedback({ type: 'success', text: `Imported drillhole ${importedHole.holeId}.` });
        } else {
          setImportFeedback({ type: 'error', text: `Unrecognized JSON structure in ${file.name}.` });
        }
      } catch (err) {
        setImportFeedback({
          type: 'error',
          text: `Failed to parse ${file.name}: ${err instanceof Error ? err.message : 'Error'}`,
        });
      }
    };
    reader.readAsText(file);
  };

  // Signature Pad helpers
  const startSigDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    setIsDrawingSig(true);
  };
  const moveSigDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = sigCanvasRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };
  const endSigDraw = () => setIsDrawingSig(false);
  const clearSigCanvas = () => {
    const c = sigCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
  };
  const saveSigCanvas = () => {
    if (!signingParty || !sigCanvasRef.current) return;
    const dataUrl = sigCanvasRef.current.toDataURL('image/png');
    updateActiveHole((hole) => {
      const signOff: MiningCoreLogSignOff = hole.signOff || {
        contractorRepName: '',
        contractorDesignation: 'Drilling Supervisor',
        contractorCompany: hole.drillingContractor || '',
        contractorDate: new Date().toISOString().slice(0, 10),
        consultantRepName: hole.loggedBy || '',
        consultantDesignation: 'Senior Exploration Geologist',
        consultantCompany: hole.explorationConsultant || '',
        consultantDate: new Date().toISOString().slice(0, 10),
        clientRepName: '',
        clientDesignation: 'Chief Mine Geologist',
        clientCompany: hole.miningCompany || '',
        clientDate: new Date().toISOString().slice(0, 10),
      };
      if (signingParty === 'contractor') signOff.contractorSignatureUrl = dataUrl;
      if (signingParty === 'consultant') signOff.consultantSignatureUrl = dataUrl;
      if (signingParty === 'client') signOff.clientSignatureUrl = dataUrl;
      return { ...hole, signOff: { ...signOff } };
    });
    setSigningParty(null);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#060a10] text-slate-100 overflow-hidden select-none">
      {/* ================================================================= */}
      {/* TOP BAR                                                           */}
      {/* ================================================================= */}
      <header className="shrink-0 bg-[#0b111b] border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          {onBackToMainWindow && (
            <button
              type="button"
              onClick={onBackToMainWindow}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              Main Window
            </button>
          )}

          <div>
            <h1 className="text-sm font-bold text-white whitespace-nowrap">
              Exploration Drill Hole Core Log (Scale 1:100)
            </h1>
            <div className="text-xs text-slate-400 flex items-center gap-1.5 font-mono tabular-nums">
              <span>{activeHole.holeId}</span>
              <span aria-hidden="true">/</span>
              <span>{activeHole.projectName || activeHole.targetOreZone || 'Project Unassigned'}</span>
              {activeHole.prospectName && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{activeHole.prospectName}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={activeHole.id}
              onChange={(e) => {
                setActiveHoleId(e.target.value);
                setActiveMiningDrillHoleId(e.target.value);
                setActiveSheetIdx(0);
                setSelectedSplitId(null);
                setSelectedNoteId(null);
              }}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-amber-300 cursor-pointer"
            >
              {(holes.length > 0 ? holes : [activeHole]).map((h) => (
                <option key={h.id} value={h.id}>
                  {h.holeId} ({deriveSplitsFromLegacyRuns(h).length}m logged)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setNewHoleForm({
                  holeId: `DDH-${String(holes.length + 1).padStart(3, '0')}`,
                  organizationName: activeHole.organizationName || 'RGC EXPLORATION PTY LTD',
                  projectName: '',
                  prospectName: '',
                  loggedBy: activeHole.loggedBy || '',
                  samplePrefix: '',
                  coreDiameter: 'NQ2',
                  collarDipDeg: -60,
                  collarAzimuthDeg: 90,
                  mineralProfile:
                    activeHole.mineralProfile && activeHole.mineralProfile !== 'CUSTOM'
                      ? activeHole.mineralProfile
                      : 'GOLD_OROGENIC',
                });
                setIsNewHoleModalOpen(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Hole
            </button>

            <button
              type="button"
              onClick={() => setIsStorageModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              Holes ({holes.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleLoadHimalayanDdh075}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-600/50 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Load 75.0 m Himalayan Multi-Strata Diamond Drillhole (DDH-HIM-075)"
          >
            <Layers className="w-3.5 h-3.5" />
            Load 75m DDH-HIM-075
          </button>

          <button
            type="button"
            onClick={handleLoadReferenceMpDdh152}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Populate this hole with the reference MP DDH 152 (60–80m) Exploration Log example"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load Reference Sheet (MP DDH 152)
          </button>

          <button
            type="button"
            onClick={() => exportExplorationSplitsToCsv(activeHole)}
            disabled={!holeStats.hasData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Exploration Report (1:100 A4 / PDF)
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* TAB NAVIGATION & TELEMETRY RIBBON                                 */}
      {/* ================================================================= */}
      <div className="shrink-0 bg-[#0d1522] border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('workbench')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'workbench'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            1. 1:100 Log Sheet Workbench
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('header')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'header'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            2. Sheet Header, Collar &amp; Remarks
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'ledger'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            3. 1m Ledger, Assays &amp; Box Photos ({effectiveSplits.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('signoff')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'signoff'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            4. Sign-Off
          </button>
        </div>

        {/* Live Tabular Metrics */}
        <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
          <div>
            <span className="text-slate-400 text-[10px] block">Depth Interval</span>
            <span className="font-bold text-white">
              {holeStats.hasData ? `${holeStats.minDepth}–${holeStats.maxDepth} m` : '0 m'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] block">Mean Rec</span>
            <span className="font-bold text-cyan-300">
              {holeStats.hasData ? `${holeStats.avgRec.toFixed(0)}%` : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] block">Mean RQD</span>
            <span className="font-bold text-emerald-300">
              {holeStats.hasData ? `${holeStats.avgRqd.toFixed(0)}%` : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] block">Peak Sulphide</span>
            <span className="font-bold text-amber-300">
              {holeStats.hasData ? `${holeStats.maxSulphide.toFixed(0)}%` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: 1:100 LOG SHEET WORKBENCH (LIVE SHEET + QUICK EDITOR)      */}
      {/* ================================================================= */}
      {activeTab === 'workbench' && (
        <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">
          {/* LEFT: LIVE INTERACTIVE 1:100 EXPLORATION LOG SHEET */}
          <div className="flex-1 flex flex-col bg-[#080d16] overflow-hidden border-b xl:border-b-0 xl:border-r border-slate-800">
            {/* Sheet Toolbar */}
            <div className="shrink-0 bg-slate-900/90 border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-300 mr-1">Sheet Window (10m):</span>
                {sheetWindows.map((sh, i) => (
                  <button
                    key={`win-${sh.startDepthM}`}
                    type="button"
                    onClick={() => setActiveSheetIdx(i)}
                    className={`px-2.5 py-1 rounded text-xs font-mono font-bold cursor-pointer ${
                      activeSheetIdx === i
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Sheet {sh.sheetNumber} ({sh.startDepthM}–{sh.endDepthM}m)
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {(['fit', '100', '125'] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setSheetZoom(z)}
                    className={`px-2 py-1 rounded text-xs font-mono cursor-pointer ${
                      sheetZoom === z
                        ? 'bg-slate-700 text-white font-bold'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {z === 'fit' ? 'Fit Width' : `${z}%`}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive SVG Viewport */}
            <div className="flex-1 overflow-auto p-3 sm:p-5 bg-slate-950">
              {!holeStats.hasData && (
                <div className="max-w-3xl mx-auto mb-4 bg-slate-900 border border-slate-700 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Blank 1:100 Sheet Ready — Click Any Meter Row to Start or Generate a 10m Grid
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Use the Batch Grid Builder on the right to generate 1m splits, click any meter row on the sheet below, or load the Reference Sheet example.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleLoadHimalayanDdh075}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Load 75m DDH-HIM-075
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadReferenceMpDdh152}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Load MP DDH 152 Example
                    </button>
                  </div>
                </div>
              )}

              <div
                className="mx-auto bg-white shadow-2xl border border-slate-700 rounded-sm overflow-hidden transition-all"
                style={{
                  width:
                    sheetZoom === 'fit'
                      ? '100%'
                      : sheetZoom === '100'
                      ? '794px'
                      : '992px',
                  maxWidth: sheetZoom === 'fit' ? '860px' : 'none',
                }}
              >
                <ExplorationLogSheetSvg
                  hole={activeHole}
                  sheet={currentSheet}
                  interactive
                  selectedSplitId={activeSplit?.id}
                  selectedNoteId={activeNoteBlock?.id}
                  onSelectSplit={(sp) => {
                    setSelectedSplitId(sp.id);
                    setInspectorTab('split');
                  }}
                  onSelectNote={(nb) => {
                    setSelectedNoteId(nb.id);
                    setInspectorTab('notes');
                  }}
                  onSelectDepthRow={handleSelectOrCreateRow}
                />
              </div>
            </div>
          </div>

          {/* RIGHT: UNIFIED EXPLORATION INSPECTOR */}
          <aside className="w-full xl:w-[465px] shrink-0 bg-[#0b111b] flex flex-col overflow-hidden">
            {/* Inspector Sub-Tabs */}
            <div className="shrink-0 bg-slate-900 border-b border-slate-800 px-3 py-2 flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setInspectorTab('split')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'split'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                1m Split
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('notes')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'notes'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Notes &amp; Sketch
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('config')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'config'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Assays &amp; Legend
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('batch')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'batch'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Grid Builder
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* SUB-TAB A: SELECTED 1M SPLIT, ASSAYS, LITH STRUC & MIN ALT */}
              {inspectorTab === 'split' && (
                <>
                  {!activeSplit ? (
                    <div className="border border-dashed border-slate-700 rounded-xl p-6 text-center space-y-3">
                      <p className="text-xs text-slate-300">
                        Click any meter row on the 1:100 sheet on the left to log its Recovery, RQD, Assays, Lithology Structure, Alteration, and Sulphide %, or generate a 10m grid.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectOrCreateRow(currentSheet.startDepthM)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Start Logging at {currentSheet.startDepthM}m
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Active Meter Stepper Header */}
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-400">Active 1m Split Interval</div>
                          <div className="text-base font-mono font-bold text-amber-300">
                            {activeSplit.fromDepthM.toFixed(1)} – {activeSplit.toDepthM.toFixed(1)} m
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStepNextSplit(-1)}
                            disabled={activeSplit.fromDepthM <= 0}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-40"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Prev 1m
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStepNextSplit(1)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            Next 1m
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Recovery, RQD, Sample No & Total Sulphide % */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Recovery %
                          </label>
                          <input
                            type="number"
                            value={activeSplit.coreRecoveryPercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(activeSplit.fromDepthM, {
                                coreRecoveryPercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            placeholder="100"
                            className="w-full rounded px-2 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            RQD %
                          </label>
                          <input
                            type="number"
                            value={activeSplit.rqdPercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(activeSplit.fromDepthM, {
                                rqdPercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            placeholder="e.g. 58"
                            className="w-full rounded px-2 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Sample No
                          </label>
                          <input
                            type="text"
                            value={activeSplit.sampleNo || ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(activeSplit.fromDepthM, {
                                sampleNo: e.target.value,
                              })
                            }
                            placeholder="51"
                            className="w-full rounded px-2 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                            Sulphide %
                          </label>
                          <input
                            type="number"
                            value={activeSplit.totalSulphidePercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(activeSplit.fromDepthM, {
                                totalSulphidePercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            placeholder="0–100"
                            className="w-full rounded px-2 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>

                      {/* Dynamic Assay Results Inputs */}
                      <div className="border-t border-slate-800 pt-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-200">
                            Assay Results ({activeHole.assayHeaderUnit || 'P.P.M.'})
                          </span>
                          <button
                            type="button"
                            onClick={() => setInspectorTab('config')}
                            className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                          >
                            Change Elements
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          {activeAssayColumns.map((col) => {
                            const val = getSplitAssayValue(activeSplit, col.key);
                            return (
                              <div key={`inp-ass-${col.key}`}>
                                <label className="block text-[11px] text-slate-400 mb-1 truncate">
                                  {col.subLabel ? `${col.subLabel} ` : ''}
                                  {col.label} ({col.unit || 'ppm'})
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={val ?? ''}
                                  onChange={(e) => {
                                    const parsed =
                                      e.target.value === '' ? null : parseFloat(e.target.value);
                                    upsertSplitAtDepth(
                                      activeSplit.fromDepthM,
                                      applySplitAssayPatch(activeSplit, col.key, parsed)
                                    );
                                  }}
                                  placeholder="—"
                                  className="w-full rounded px-2 py-1.5 text-xs font-mono"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* PICTORIAL LOG: LITH STRUC (Driven by Active Legend LEFT Column) */}
                      <div className="border-t border-slate-800 pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-200">
                            Pictorial Log: LITH STRUC
                          </span>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-400">Dip°:</span>
                            <input
                              type="number"
                              min="0"
                              max="90"
                              value={activeSplit.lithDipDeg ?? 65}
                              onChange={(e) =>
                                upsertSplitAtDepth(activeSplit.fromDepthM, {
                                  lithDipDeg: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-14 rounded px-1.5 py-0.5 text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {leftLegendItems.map((sym) => {
                            const checked = activeSplit.lithStrucSymbols.includes(sym.id);
                            return (
                              <button
                                key={sym.id}
                                type="button"
                                onClick={() => {
                                  const next = checked
                                    ? activeSplit.lithStrucSymbols.filter((x) => x !== sym.id)
                                    : [...activeSplit.lithStrucSymbols, sym.id];
                                  upsertSplitAtDepth(activeSplit.fromDepthM, {
                                    lithStrucSymbols: next,
                                  });
                                }}
                                className={`px-2.5 py-1.5 rounded text-xs text-left font-medium border cursor-pointer truncate ${
                                  checked
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                                    : 'bg-slate-900 border-slate-700 text-slate-300'
                                }`}
                              >
                                {checked ? '✓ ' : ''}
                                {sym.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* PICTORIAL LOG: MIN ALT (Driven by Active Legend RIGHT Column) */}
                      <div className="border-t border-slate-800 pt-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-200">
                            Pictorial Log: MIN ALT
                          </span>
                          <button
                            type="button"
                            onClick={() => setInspectorTab('config')}
                            className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                          >
                            Edit Legend
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ALTERATION_COLOR_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                upsertSplitAtDepth(activeSplit.fromDepthM, {
                                  minAltColorHex: preset.hex,
                                })
                              }
                              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer ${
                                (activeSplit.minAltColorHex || '') === preset.hex
                                  ? 'border-amber-400 bg-slate-800 text-white font-bold'
                                  : 'border-slate-700 bg-slate-900 text-slate-300'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-sm border border-slate-500"
                                style={{ backgroundColor: preset.hex || '#ffffff' }}
                              />
                              <span>{preset.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {rightLegendItems.map((sym) => {
                            const checked = activeSplit.minAltSymbols.includes(sym.id);
                            return (
                              <button
                                key={sym.id}
                                type="button"
                                onClick={() => {
                                  const next = checked
                                    ? activeSplit.minAltSymbols.filter((x) => x !== sym.id)
                                    : [...activeSplit.minAltSymbols, sym.id];
                                  upsertSplitAtDepth(activeSplit.fromDepthM, {
                                    minAltSymbols: next,
                                  });
                                }}
                                className={`px-2.5 py-1.5 rounded text-xs text-left font-medium border cursor-pointer truncate ${
                                  checked
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                                    : 'bg-slate-900 border-slate-700 text-slate-300'
                                }`}
                              >
                                {checked ? '✓ ' : ''}
                                {sym.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Vertical Alteration Label
                            </label>
                            <input
                              type="text"
                              value={activeSplit.minAltText || ''}
                              onChange={(e) =>
                                upsertSplitAtDepth(activeSplit.fromDepthM, {
                                  minAltText: e.target.value,
                                })
                              }
                              placeholder="e.g. CHLORITE"
                              className="w-full rounded px-2 py-1.5 text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Summary Log Code
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={activeSplit.summaryCode || ''}
                                onChange={(e) =>
                                  upsertSplitAtDepth(activeSplit.fromDepthM, {
                                    summaryCode: e.target.value,
                                  })
                                }
                                placeholder="Gs / F(Q) / G"
                                className="w-full rounded px-2 py-1.5 text-xs font-mono"
                              />
                              <label className="flex items-center gap-1 text-[11px] text-slate-300 whitespace-nowrap cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(activeSplit.isSummaryFaultBand)}
                                  onChange={(e) =>
                                    upsertSplitAtDepth(activeSplit.fromDepthM, {
                                      isSummaryFaultBand: e.target.checked,
                                    })
                                  }
                                />
                                Fault Bar
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* SUB-TAB B: GEOLOGY NOTES, ASSEMBLAGE BOXES, S0 READINGS & SKETCH CORE */}
              {inspectorTab === 'notes' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      Geology Notes &amp; Core Sketches
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddGeologyNoteBlock(false)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Note Block
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddGeologyNoteBlock(true)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        + Sketch Core
                      </button>
                    </div>
                  </div>

                  {(activeHole.geologyNoteBlocks || []).length === 0 ? (
                    <div className="border border-dashed border-slate-700 rounded-xl p-6 text-center text-xs text-slate-400">
                      No Geology Note blocks yet. Add a note block or core sketch to annotate the GEOLOGY NOTES column.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {(activeHole.geologyNoteBlocks || []).map((nb) => (
                        <div
                          key={nb.id}
                          onClick={() => setSelectedNoteId(nb.id)}
                          className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer text-xs ${
                            activeNoteBlock?.id === nb.id
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="truncate">
                            <span className="font-mono font-bold text-amber-300">
                              {nb.fromDepthM}–{nb.toDepthM}m
                            </span>
                            <span className="text-slate-300 ml-2 truncate">
                              {nb.noteText || nb.assemblageFormula || nb.structuralReading || nb.coreSketch?.title || 'Note interval'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteNoteBlock(nb.id);
                            }}
                            className="p-1 rounded hover:bg-red-950 text-red-400 cursor-pointer"
                            title="Delete Note Block"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeNoteBlock && (
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">From Depth (m)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={activeNoteBlock.fromDepthM}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                fromDepthM: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">To Depth (m)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={activeNoteBlock.toDepthM}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                toDepthM: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Descriptive Geology Notes
                        </label>
                        <textarea
                          rows={3}
                          value={activeNoteBlock.noteText || ''}
                          onChange={(e) =>
                            handleUpdateNoteBlock(activeNoteBlock.id, { noteText: e.target.value })
                          }
                          placeholder="e.g. GRAPHITIC SILTSTONE Chert bands + nodules. Well bedded. Intense chlorite alteration."
                          className="w-full rounded px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="block text-[11px] text-amber-300 mb-1">
                            Boxed Sulphide Assemblage
                          </label>
                          <input
                            type="text"
                            value={activeNoteBlock.assemblageFormula || ''}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                assemblageFormula: e.target.value,
                              })
                            }
                            placeholder="Po 80 Py 20 Trace Asp Trace Sl"
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">At Depth (m)</label>
                          <input
                            type="number"
                            step="0.2"
                            value={activeNoteBlock.assemblageDepthM ?? activeNoteBlock.fromDepthM}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                assemblageDepthM: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="block text-[11px] text-cyan-300 mb-1">
                            Boxed S₀ / Structural Reading
                          </label>
                          <input
                            type="text"
                            value={activeNoteBlock.structuralReading || ''}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                structuralReading: e.target.value,
                              })
                            }
                            placeholder="S0 75° to 185°"
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">At Depth (m)</label>
                          <input
                            type="number"
                            step="0.2"
                            value={activeNoteBlock.structuralDepthM ?? activeNoteBlock.fromDepthM}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                structuralDepthM: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeNoteBlock.showTopDivider)}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                showTopDivider: e.target.checked,
                              })
                            }
                          />
                          Top Line
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeNoteBlock.showBottomDivider)}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                showBottomDivider: e.target.checked,
                              })
                            }
                          />
                          Bottom Line
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeNoteBlock.showExtentArrow)}
                            onChange={(e) =>
                              handleUpdateNoteBlock(activeNoteBlock.id, {
                                showExtentArrow: e.target.checked,
                              })
                            }
                          />
                          Extent Arrow (↓)
                        </label>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {activeNoteBlock.coreSketch
                            ? `Sketch attached at ${activeNoteBlock.coreSketch.depthM}m`
                            : 'No inline core sketch'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSketchModalNoteId(activeNoteBlock.id);
                            setSketchInitialDepth(
                              activeNoteBlock.coreSketch?.depthM ??
                                Math.round((activeNoteBlock.fromDepthM + activeNoteBlock.toDepthM) / 2)
                            );
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          {activeNoteBlock.coreSketch ? 'Edit Core Sketch' : 'Draw / Attach Core Sketch'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB C: MINERAL PROFILE, ASSAY ELEMENTS & CUSTOM LEGEND BUILDER */}
              {inspectorTab === 'config' && (
                <div className="space-y-4">
                  {/* 1. Commodity / Mineral Exploration Profile */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-white">
                      Mineral Exploration Template (Assays &amp; Legend)
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Adopt a commodity-specific assay suite and structural/mineralization legend, or customize individual elements and symbols below.
                    </p>
                    <select
                      value={activeHole.mineralProfile || 'GOLD_OROGENIC'}
                      onChange={(e) => {
                        const profId = e.target.value as MineralExplorationProfileId;
                        const found = MINERAL_EXPLORATION_PROFILES.find((p) => p.id === profId);
                        if (!found) return;
                        updateActiveHole((h) => ({
                          ...h,
                          mineralProfile: found.id,
                          assayHeaderUnit: found.assayHeaderUnit,
                          assayColumns: [...found.assayColumns],
                          legendItems: [...found.legendItems],
                        }));
                      }}
                      className="w-full rounded-lg px-2.5 py-2 text-xs font-semibold"
                    >
                      {MINERAL_EXPLORATION_PROFILES.map((prof) => (
                        <option key={prof.id} value={prof.id}>
                          {prof.name}
                        </option>
                      ))}
                      {activeHole.mineralProfile === 'CUSTOM' && (
                        <option value="CUSTOM">Custom Commodity Configuration</option>
                      )}
                    </select>
                  </div>

                  {/* 2. Choose Assay Elements */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        Assay Elements ({activeAssayColumns.length}/6)
                      </span>
                      <input
                        type="text"
                        value={activeHole.assayHeaderUnit || 'P.P.M.'}
                        onChange={(e) =>
                          updateActiveHole((h) => ({
                            ...h,
                            assayHeaderUnit: e.target.value,
                          }))
                        }
                        placeholder="P.P.M."
                        className="w-24 rounded px-2 py-1 text-[11px] font-mono text-center"
                        title="Unit shown under ASSAY RESULTS header"
                      />
                    </div>

                    {/* Quick-toggle element bank */}
                    <div className="flex flex-wrap gap-1.5">
                      {ASSAY_ELEMENT_LIBRARY.map((libCol) => {
                        const active = activeAssayColumns.some((c) => c.key === libCol.key);
                        return (
                          <button
                            key={libCol.key}
                            type="button"
                            onClick={() => {
                              let nextCols: ExplorationAssayColumn[];
                              if (active) {
                                if (activeAssayColumns.length <= 1) return;
                                nextCols = activeAssayColumns.filter((c) => c.key !== libCol.key);
                              } else {
                                if (activeAssayColumns.length >= 6) return;
                                nextCols = [...activeAssayColumns, libCol];
                              }
                              updateActiveHole((h) => ({
                                ...h,
                                mineralProfile: 'CUSTOM',
                                assayColumns: nextCols,
                              }));
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {libCol.subLabel ? `${libCol.subLabel} ` : ''}
                            {libCol.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Add Custom Element */}
                    <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-800">
                      <input
                        type="text"
                        value={customAssaySymbol}
                        onChange={(e) => setCustomAssaySymbol(e.target.value)}
                        placeholder="Elem (Bi)"
                        className="rounded px-2 py-1 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={customAssaySubLabel}
                        onChange={(e) => setCustomAssaySubLabel(e.target.value)}
                        placeholder="Sub (%)"
                        className="rounded px-2 py-1 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={customAssayUnit}
                        onChange={(e) => setCustomAssayUnit(e.target.value)}
                        placeholder="Unit"
                        className="rounded px-2 py-1 text-xs font-mono"
                      />
                      <button
                        type="button"
                        disabled={!customAssaySymbol.trim() || activeAssayColumns.length >= 6}
                        onClick={() => {
                          const sym = customAssaySymbol.trim();
                          if (!sym || activeAssayColumns.length >= 6) return;
                          const key = sym.replace(/[^a-zA-Z0-9]/g, '') || `EL_${Date.now()}`;
                          if (activeAssayColumns.some((c) => c.key === key)) return;
                          updateActiveHole((h) => ({
                            ...h,
                            mineralProfile: 'CUSTOM',
                            assayColumns: [
                              ...activeAssayColumns,
                              {
                                key,
                                label: sym,
                                subLabel: customAssaySubLabel.trim() || undefined,
                                unit: customAssayUnit.trim() || 'ppm',
                              },
                            ],
                          }));
                          setCustomAssaySymbol('');
                          setCustomAssaySubLabel('');
                        }}
                        className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* 3. Customize & Add Legend Items */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-3">
                    <div className="text-xs font-bold text-white">
                      Legend Symbols ({activeLegendItems.length} active)
                    </div>

                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {activeLegendItems.map((item, idx) => (
                        <div
                          key={`${item.id}-${idx}`}
                          className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5"
                        >
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                              item.column === 'LEFT'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {item.column === 'LEFT' ? 'STRUC' : 'MIN'}
                          </span>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) => {
                              const next = activeLegendItems.map((l, i) =>
                                i === idx ? { ...l, label: e.target.value } : l
                              );
                              updateActiveHole((h) => ({
                                ...h,
                                mineralProfile: 'CUSTOM',
                                legendItems: next,
                              }));
                            }}
                            className="flex-1 min-w-0 rounded px-1.5 py-0.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = activeLegendItems.filter((_, i) => i !== idx);
                              updateActiveHole((h) => ({
                                ...h,
                                mineralProfile: 'CUSTOM',
                                legendItems: next,
                              }));
                            }}
                            className="p-1 text-red-400 hover:text-red-300 cursor-pointer shrink-0"
                            title="Remove legend item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Add New Legend Symbol */}
                    <div className="border-t border-slate-800 pt-2.5 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-300">
                        + Add Custom Legend Symbol
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={newLegendCol}
                          onChange={(e) => setNewLegendCol(e.target.value as 'LEFT' | 'RIGHT')}
                          className="rounded px-2 py-1 text-xs"
                        >
                          <option value="LEFT">Left Col (Lith/Struc)</option>
                          <option value="RIGHT">Right Col (Min/Alt)</option>
                        </select>
                        <select
                          value={newLegendGlyph}
                          onChange={(e) => setNewLegendGlyph(e.target.value as ExplorationLegendGlyph)}
                          className="rounded px-2 py-1 text-xs"
                        >
                          {GLYPH_STYLE_OPTIONS.map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={newLegendColor}
                          onChange={(e) => setNewLegendColor(e.target.value)}
                          className="w-8 h-7 rounded cursor-pointer border border-slate-700"
                          title="Symbol accent color"
                        />
                        <input
                          type="text"
                          value={newLegendLabel}
                          onChange={(e) => setNewLegendLabel(e.target.value)}
                          placeholder="Label e.g. Chalcopyrite"
                          className="flex-1 rounded px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={!newLegendLabel.trim()}
                          onClick={() => {
                            const lbl = newLegendLabel.trim();
                            if (!lbl) return;
                            const id = `CUST_${lbl.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_${Date.now().toString(36).slice(-3)}`;
                            const newItem: ExplorationLegendItem = {
                              id,
                              column: newLegendCol,
                              label: lbl,
                              glyph: newLegendGlyph,
                              colorHex: newLegendColor,
                            };
                            updateActiveHole((h) => ({
                              ...h,
                              mineralProfile: 'CUSTOM',
                              legendItems: [...activeLegendItems, newItem],
                            }));
                            setNewLegendLabel('');
                          }}
                          className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB D: QUICK 1M GRID BUILDER */}
              {inspectorTab === 'batch' && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-400" />
                    Generate Even One-Meter Splits (10m Sheet)
                  </div>
                  <p className="text-xs text-slate-400">
                    Quickly populate sequential 1.0m core splits &amp; sequential sample tags across a depth interval so every meter row is ready for logging.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">From Depth (m)</label>
                      <input
                        type="number"
                        value={batchFromM}
                        onChange={(e) => setBatchFromM(parseInt(e.target.value, 10) || 0)}
                        className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">To Depth (m)</label>
                      <input
                        type="number"
                        value={batchToM}
                        onChange={(e) => setBatchToM(parseInt(e.target.value, 10) || 20)}
                        className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Sample Prefix</label>
                      <input
                        type="text"
                        value={batchPrefix}
                        onChange={(e) => setBatchPrefix(e.target.value)}
                        placeholder="e.g. G802"
                        className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Start Sample No</label>
                      <input
                        type="text"
                        value={batchStartSample}
                        onChange={(e) => setBatchStartSample(e.target.value)}
                        placeholder="e.g. 51"
                        className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">
                      Default Summary Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={batchDefaultSummary}
                      onChange={(e) => setBatchDefaultSummary(e.target.value)}
                      placeholder="e.g. Gs"
                      className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateBatchGrid}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Generate 1m Splits ({Math.max(0, batchToM - batchFromM)} rows)
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SHEET HEADER, COLLAR SETUP & REMARKS                       */}
      {/* ================================================================= */}
      {activeTab === 'header' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-5xl mx-auto bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Compass className="w-5 h-5 text-amber-400" />
                  Exploration Log Sheet Header &amp; Collar Metadata — {activeHole.holeId}
                </h2>
                <p className="text-xs text-slate-400">
                  These fields populate the top title block, metadata box, sample prefix, and bottom Remarks on every printed 1:100 Exploration Log sheet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  Import JSON
                  <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Export JSON
                </button>
              </div>
            </div>

            {importFeedback && (
              <div
                className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                  importFeedback.type === 'error'
                    ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                    : 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                }`}
              >
                <span>{importFeedback.text}</span>
                <button type="button" onClick={() => setImportFeedback(null)} className="cursor-pointer">
                  ✕
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Company / Organization Banner
                </label>
                <input
                  type="text"
                  value={activeHole.organizationName || ''}
                  onChange={(e) =>
                    updateActiveHole((h) => ({ ...h, organizationName: e.target.value, miningCompany: e.target.value }))
                  }
                  placeholder="RGC EXPLORATION PTY LTD"
                  className="w-full rounded-lg px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Drill Hole No
                </label>
                <input
                  type="text"
                  value={activeHole.holeId}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, holeId: e.target.value }))}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Sample Prefix (e.g. G802)
                </label>
                <input
                  type="text"
                  value={activeHole.samplePrefix || ''}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, samplePrefix: e.target.value }))}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Project</label>
                <input
                  type="text"
                  value={activeHole.projectName || ''}
                  onChange={(e) =>
                    updateActiveHole((h) => ({ ...h, projectName: e.target.value, targetOreZone: e.target.value }))
                  }
                  placeholder="MOUNT PORTER"
                  className="w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Prospect</label>
                <input
                  type="text"
                  value={activeHole.prospectName || ''}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, prospectName: e.target.value }))}
                  placeholder="10400 NORTH"
                  className="w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Date (Printed on Sheet)</label>
                <input
                  type="text"
                  value={activeHole.sheetLogDate || ''}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, sheetLogDate: e.target.value }))}
                  placeholder="11th JULY 1992"
                  className="w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Logged By</label>
                <input
                  type="text"
                  value={activeHole.loggedBy}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, loggedBy: e.target.value }))}
                  placeholder="R. W. Marjoribanks"
                  className="w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Oriented Core From (m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={activeHole.orientedCoreFromM ?? ''}
                  onChange={(e) =>
                    updateActiveHole((h) => ({
                      ...h,
                      orientedCoreFromM: e.target.value === '' ? null : parseFloat(e.target.value),
                    }))
                  }
                  placeholder="66"
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Core Size</label>
                <select
                  value={activeHole.coreDiameter}
                  onChange={(e) =>
                    updateActiveHole((h) => ({
                      ...h,
                      coreDiameter: e.target.value as MiningDrillHoleRecord['coreDiameter'],
                    }))
                  }
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono"
                >
                  <option value="NQ2">NQ2</option>
                  <option value="HQ">HQ</option>
                  <option value="HQ3">HQ3</option>
                  <option value="NQ">NQ</option>
                  <option value="PQ">PQ</option>
                  <option value="BQ">BQ</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-800">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Collar Easting</label>
                <input
                  type="number"
                  value={activeHole.collarEasting}
                  onChange={(e) =>
                    updateActiveHole((h) => ({ ...h, collarEasting: parseFloat(e.target.value) || 0 }))
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Collar Northing</label>
                <input
                  type="number"
                  value={activeHole.collarNorthing}
                  onChange={(e) =>
                    updateActiveHole((h) => ({ ...h, collarNorthing: parseFloat(e.target.value) || 0 }))
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Collar RL (m)</label>
                <input
                  type="number"
                  value={activeHole.collarElevationMrl}
                  onChange={(e) =>
                    updateActiveHole((h) => ({
                      ...h,
                      collarElevationMrl: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Collar Dip (°)</label>
                <input
                  type="number"
                  value={activeHole.collarDipDeg}
                  onChange={(e) =>
                    updateActiveHole((h) => ({ ...h, collarDipDeg: parseFloat(e.target.value) || -60 }))
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Azimuth (°)</label>
                <input
                  type="number"
                  value={activeHole.collarAzimuthDeg}
                  onChange={(e) =>
                    updateActiveHole((h) => ({
                      ...h,
                      collarAzimuthDeg: parseFloat(e.target.value) || 90,
                    }))
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  REMARKS (Printed in Sheet Footer Box)
                </label>
                <textarea
                  rows={3}
                  value={activeHole.sheetRemarks || ''}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, sheetRemarks: e.target.value }))}
                  placeholder="Summary remarks on alteration, sulphide zoning adjacent to faults, etc."
                  className="w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Bottom Geostatistical Margin Note
                </label>
                <input
                  type="text"
                  value={activeHole.geostatNote || ''}
                  onChange={(e) => updateActiveHole((h) => ({ ...h, geostatNote: e.target.value }))}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
              <div>
                {holes.length > 1 &&
                  (!confirmDeleteHole ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteHole(true)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Drillhole
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeleteCurrentHole}
                        className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Confirm Delete {activeHole.holeId}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteHole(false)}
                        className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('workbench')}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Open 1:100 Log Workbench
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: 1M SPLIT LEDGER, ASSAYS & CORE BOX PHOTOS                  */}
      {/* ================================================================= */}
      {activeTab === 'ledger' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">
                  1-Meter Split &amp; Geochemical Assay Ledger ({effectiveSplits.length} rows)
                </h2>
                <p className="text-xs text-slate-400">
                  Direct inline editing for Recovery, RQD, Sample No, Au/Rpt Au/As ppm, Total Sulphide %, and Summary Log Code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextFrom =
                    effectiveSplits.length > 0
                      ? Math.max(...effectiveSplits.map((s) => s.toDepthM))
                      : 0;
                  upsertSplitAtDepth(nextFrom, {});
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Append Next 1m Split
              </button>
            </div>

            {effectiveSplits.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No 1-meter splits logged yet. Use the 1:100 Workbench Grid Builder or click Append Next 1m Split.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-950 border-b border-slate-800 text-[11px] text-slate-300">
                      <th className="py-2 px-3">From–To (m)</th>
                      <th className="py-2 px-2">Rec %</th>
                      <th className="py-2 px-2">RQD %</th>
                      <th className="py-2 px-2">Sample</th>
                      {activeAssayColumns.map((col) => (
                        <th key={`th-${col.key}`} className="py-2 px-2">
                          {col.subLabel ? `${col.subLabel} ` : ''}
                          {col.label} ({col.unit || 'ppm'})
                        </th>
                      ))}
                      <th className="py-2 px-2">Sulphide %</th>
                      <th className="py-2 px-2">Summary</th>
                      <th className="py-2 px-3 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {effectiveSplits.map((sp) => (
                      <tr key={sp.id} className="hover:bg-slate-800/40">
                        <td className="py-1.5 px-3 font-bold text-white whitespace-nowrap">
                          {sp.fromDepthM.toFixed(1)}–{sp.toDepthM.toFixed(1)}
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            value={sp.coreRecoveryPercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(sp.fromDepthM, {
                                coreRecoveryPercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            className="w-16 rounded px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            value={sp.rqdPercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(sp.fromDepthM, {
                                rqdPercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            className="w-16 rounded px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={sp.sampleNo || ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(sp.fromDepthM, { sampleNo: e.target.value })
                            }
                            className="w-16 rounded px-1.5 py-1 text-xs"
                          />
                        </td>
                        {activeAssayColumns.map((col) => {
                          const val = getSplitAssayValue(sp, col.key);
                          return (
                            <td key={`${sp.id}-td-${col.key}`} className="py-1.5 px-2">
                              <input
                                type="number"
                                step="0.01"
                                value={val ?? ''}
                                onChange={(e) => {
                                  const parsed =
                                    e.target.value === '' ? null : parseFloat(e.target.value);
                                  upsertSplitAtDepth(
                                    sp.fromDepthM,
                                    applySplitAssayPatch(sp, col.key, parsed)
                                  );
                                }}
                                className="w-20 rounded px-1.5 py-1 text-xs"
                              />
                            </td>
                          );
                        })}
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            value={sp.totalSulphidePercent ?? ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(sp.fromDepthM, {
                                totalSulphidePercent:
                                  e.target.value === '' ? null : parseFloat(e.target.value),
                              })
                            }
                            className="w-16 rounded px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={sp.summaryCode || ''}
                            onChange={(e) =>
                              upsertSplitAtDepth(sp.fromDepthM, { summaryCode: e.target.value })
                            }
                            className="w-16 rounded px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSplitId(sp.id);
                              setInspectorTab('split');
                              setActiveTab('workbench');
                            }}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-sans font-semibold cursor-pointer"
                          >
                            Pictorial
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Core Box Photos Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-400" />
                  Core Tray Photographic Archive ({(activeHole.coreBoxPhotos || []).length})
                </h3>
                <p className="text-xs text-slate-400">Attach core box photos offline for drillhole records.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Core Box Photo
              </button>
            </div>

            {(activeHole.coreBoxPhotos || []).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(activeHole.coreBoxPhotos || []).map((photo) => (
                  <div key={photo.id} className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
                    <img src={photo.imageUrl} alt={`Box ${photo.boxNumber}`} className="w-full h-40 object-cover" />
                    <div className="p-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono text-amber-300">
                        Box #{photo.boxNumber} ({photo.fromDepth}–{photo.toDepth}m · {photo.condition})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveHole((h) => ({
                            ...h,
                            coreBoxPhotos: (h.coreBoxPhotos || []).filter((p) => p.id !== photo.id),
                          }))
                        }
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: TRI-PARTY COMPETENT PERSON SIGN-OFF                        */}
      {/* ================================================================= */}
      {activeTab === 'signoff' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Geological Sign-Off &amp; Verification — {activeHole.holeId}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  { key: 'contractor', title: 'Drilling Supervisor', repKey: 'contractorRepName', sigKey: 'contractorSignatureUrl' },
                  { key: 'consultant', title: 'Logging Geologist', repKey: 'consultantRepName', sigKey: 'consultantSignatureUrl' },
                  { key: 'client', title: 'Chief Geologist', repKey: 'clientRepName', sigKey: 'clientSignatureUrl' },
                ] as const
              ).map((party) => {
                const sigUrl = activeHole.signOff?.[party.sigKey];
                const repVal = activeHole.signOff?.[party.repKey] || '';
                return (
                  <div key={party.key} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="text-xs font-bold text-amber-300">{party.title}</div>
                    <input
                      type="text"
                      value={repVal}
                      onChange={(e) =>
                        updateActiveHole((h) => ({
                          ...h,
                          signOff: { ...(h.signOff as MiningCoreLogSignOff), [party.repKey]: e.target.value },
                        }))
                      }
                      placeholder="Full Name..."
                      className="w-full rounded px-2.5 py-1.5 text-xs"
                    />
                    <div className="h-24 bg-white rounded border border-slate-700 flex items-center justify-center relative">
                      {sigUrl ? (
                        <img src={sigUrl} alt={party.title} className="max-h-20 max-w-full object-contain" />
                      ) : (
                        <span className="text-xs text-slate-400">No signature</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSigningParty(party.key)}
                      className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
                    >
                      Draw Signature
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS                                                            */}
      {/* ================================================================= */}
      <CoreSketchPadModal
        isOpen={Boolean(sketchModalNoteId)}
        depthM={sketchInitialDepth}
        initialTitle={
          (activeHole.geologyNoteBlocks || []).find((n) => n.id === sketchModalNoteId)?.coreSketch?.title
        }
        initialImageDataUrl={
          (activeHole.geologyNoteBlocks || []).find((n) => n.id === sketchModalNoteId)?.coreSketch
            ?.imageDataUrl
        }
        onClose={() => setSketchModalNoteId(null)}
        onSave={({ depthM, title, imageDataUrl }) => {
          if (sketchModalNoteId) {
            handleUpdateNoteBlock(sketchModalNoteId, {
              coreSketch: { depthM, title, imageDataUrl },
            });
          }
          setSketchModalNoteId(null);
        }}
      />

      <ExplorationReportModal
        isOpen={isReportModalOpen}
        hole={activeHole}
        onClose={() => setIsReportModalOpen(false)}
      />

      {isNewHoleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold text-white">Create New Exploration Drill Hole</h3>
              <button type="button" onClick={() => setIsNewHoleModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Drill Hole No</label>
                <input
                  type="text"
                  value={newHoleForm.holeId}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, holeId: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Company / Banner</label>
                <input
                  type="text"
                  value={newHoleForm.organizationName}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, organizationName: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Project</label>
                <input
                  type="text"
                  value={newHoleForm.projectName}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, projectName: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Prospect</label>
                <input
                  type="text"
                  value={newHoleForm.prospectName}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, prospectName: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Logged By</label>
                <input
                  type="text"
                  value={newHoleForm.loggedBy}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, loggedBy: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Sample Prefix</label>
                <input
                  type="text"
                  value={newHoleForm.samplePrefix}
                  onChange={(e) => setNewHoleForm({ ...newHoleForm, samplePrefix: e.target.value })}
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-slate-300 mb-1">
                  Mineral Exploration Target (Assays &amp; Legend Template)
                </label>
                <select
                  value={newHoleForm.mineralProfile}
                  onChange={(e) =>
                    setNewHoleForm({
                      ...newHoleForm,
                      mineralProfile: e.target.value as Exclude<MineralExplorationProfileId, 'CUSTOM'>,
                    })
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs font-semibold"
                >
                  {MINERAL_EXPLORATION_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.assayColumns.map((c) => c.label).join(', ')})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewHoleModalOpen(false)}
                className="px-4 py-1.5 rounded bg-slate-800 text-slate-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateHoleSubmit}
                className="px-4 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Create Drill Hole
              </button>
            </div>
          </div>
        </div>
      )}

      {isStorageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold text-white">Saved Exploration Drill Holes ({holes.length})</h3>
              <button type="button" onClick={() => setIsStorageModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {holes.map((h) => (
                <div
                  key={h.id}
                  onClick={() => {
                    setActiveHoleId(h.id);
                    setActiveMiningDrillHoleId(h.id);
                    setActiveSheetIdx(0);
                    setIsStorageModalOpen(false);
                  }}
                  className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer ${
                    h.id === activeHole.id
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="text-xs font-mono font-bold text-amber-300">{h.holeId}</div>
                    <div className="text-xs text-slate-300">
                      {h.projectName || h.targetOreZone || 'Project Unassigned'} · {deriveSplitsFromLegacyRuns(h).length}m logged
                    </div>
                  </div>
                  <CheckCircle2 className={`w-4 h-4 ${h.id === activeHole.id ? 'text-amber-400' : 'text-slate-700'}`} />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 text-cyan-300 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import JSON
                <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Active JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {isPhotoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold text-white">Attach Core Box Photo</h3>
              <button type="button" onClick={() => setIsPhotoModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Box #</label>
                <input
                  type="number"
                  value={photoForm.boxNumber}
                  onChange={(e) => setPhotoForm({ ...photoForm, boxNumber: parseInt(e.target.value, 10) || 1 })}
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Condition</label>
                <select
                  value={photoForm.condition}
                  onChange={(e) =>
                    setPhotoForm({ ...photoForm, condition: e.target.value as 'Wet' | 'Dry' | 'Natural' })
                  }
                  className="w-full rounded px-2.5 py-1.5 text-xs"
                >
                  <option value="Wet">Wet</option>
                  <option value="Dry">Dry</option>
                  <option value="Natural">Natural</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">From (m)</label>
                <input
                  type="number"
                  value={photoForm.fromDepth}
                  onChange={(e) => setPhotoForm({ ...photoForm, fromDepth: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">To (m)</label>
                <input
                  type="number"
                  value={photoForm.toDepth}
                  onChange={(e) => setPhotoForm({ ...photoForm, toDepth: parseFloat(e.target.value) || 6 })}
                  className="w-full rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => setPhotoForm((p) => ({ ...p, imageUrl: String(r.result || '') }));
                r.readAsDataURL(f);
              }}
              className="w-full text-xs text-slate-300"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="px-4 py-1.5 rounded bg-slate-800 text-slate-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePhoto}
                disabled={!photoForm.imageUrl}
                className="px-4 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Save Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {signingParty && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase">Draw Signature</h3>
              <button type="button" onClick={() => setSigningParty(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={380}
              height={150}
              onMouseDown={startSigDraw}
              onMouseMove={moveSigDraw}
              onMouseUp={endSigDraw}
              onMouseLeave={endSigDraw}
              onTouchStart={startSigDraw}
              onTouchMove={moveSigDraw}
              onTouchEnd={endSigDraw}
              className="w-full h-36 bg-white rounded border border-slate-600 cursor-crosshair touch-none"
            />
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={clearSigCanvas}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 text-slate-200 text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={saveSigCanvas}
                className="flex items-center gap-1 px-4 py-1.5 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
