import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Download,
  FileSpreadsheet,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Save,
  Sliders,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  createBlankOutcropDataset,
  createCamLochSampleDataset,
  loadActiveOutcropDataset,
  OUTCROP_SCALE_PRESETS,
  OutcropBoundary,
  OutcropGraphMapDataset,
  OutcropLithologyUnit,
  OutcropStructuralSymbol,
  OutcropTitleBlockData,
  saveActiveOutcropDataset,
} from '../../engine/outcropGraphMappingEngine';
import {
  createHimalayanOutcropSampleDataset,
  seedHimalayanOutcropIfEmpty,
} from '../../engine/himalayanSampleDataEngine';
import {
  OutcropCanvasTool,
  OutcropGraphMappingCanvas,
} from './OutcropGraphMappingCanvas';
import { OutcropGraphSideConsole } from './OutcropGraphSideConsole';

interface OutcropGraphMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultScaleMeters?: number;
  initialMappingName?: string;
}

export const OutcropGraphMappingModal: React.FC<OutcropGraphMappingModalProps> = ({
  isOpen,
  onClose,
  defaultScaleMeters = 100,
  initialMappingName = 'Cam Loch Geological Map',
}) => {
  const [dataset, setDataset] = useState<OutcropGraphMapDataset>(() => {
    seedHimalayanOutcropIfEmpty(false);
    return loadActiveOutcropDataset();
  });

  const [activeTool, setActiveTool] = useState<OutcropCanvasTool>('boundary');
  const [activeLithologyUnit, setActiveLithologyUnit] = useState<OutcropLithologyUnit | null>(
    dataset.lithologies[0] || null
  );
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);

  // Quick scale config modal
  const [isScaleConfigOpen, setIsScaleConfigOpen] = useState(false);
  const [customScaleMeters, setCustomScaleMeters] = useState(dataset.scaleConfig.metersPerCentimeter);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      seedHimalayanOutcropIfEmpty(false);
      const active = loadActiveOutcropDataset();
      setDataset(active);
      setActiveLithologyUnit(active.lithologies[0] || null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 3500);
  };

  const handleApplyNewScale = () => {
    const val = Math.max(0.1, Number(customScaleMeters) || 10);
    const updated: OutcropGraphMapDataset = {
      ...dataset,
      scaleConfig: {
        ...dataset.scaleConfig,
        metersPerCentimeter: val,
      },
      titleBlock: {
        ...dataset.titleBlock,
        scaleText: `1 cm = ${val} m (1:${(val * 100).toLocaleString()})`,
      },
    };
    setDataset(updated);
    saveActiveOutcropDataset(updated);
    setIsScaleConfigOpen(false);
    showToast(`Updated Scale: 1 cm = ${val} meters (1:${(val * 100).toLocaleString()})`);
  };

  const handleUpdateBoundary = (boundary: OutcropBoundary) => {
    const updated: OutcropGraphMapDataset = { ...dataset, boundary };
    setDataset(updated);
    saveActiveOutcropDataset(updated);
  };

  const handleUpdateLithologies = (lithologies: OutcropLithologyUnit[]) => {
    const updated: OutcropGraphMapDataset = { ...dataset, lithologies };
    setDataset(updated);
    saveActiveOutcropDataset(updated);
  };

  const handleUpdateStructures = (structures: OutcropStructuralSymbol[]) => {
    const updated: OutcropGraphMapDataset = { ...dataset, structures };
    setDataset(updated);
    saveActiveOutcropDataset(updated);
  };

  const handleUpdateTitleBlock = (patch: Partial<OutcropTitleBlockData>) => {
    const updated: OutcropGraphMapDataset = {
      ...dataset,
      titleBlock: { ...dataset.titleBlock, ...patch },
    };
    setDataset(updated);
    saveActiveOutcropDataset(updated);
  };

  const handleLoadCamLochReference = () => {
    const sample = createCamLochSampleDataset();
    setDataset(sample);
    setActiveLithologyUnit(sample.lithologies[0] || null);
    saveActiveOutcropDataset(sample);
    showToast('Loaded authentic Cam Loch Geological Map reference sheet.');
  };

  const handleLoadHimalayanOutcrop = () => {
    const sample = createHimalayanOutcropSampleDataset();
    setDataset(sample);
    setActiveLithologyUnit(sample.lithologies[0] || null);
    saveActiveOutcropDataset(sample);
    showToast('Loaded 80 m × 60 m Himalayan Thrust Outcrop geological sheet.');
  };

  const handleCreateNewBlankSheet = () => {
    const fresh = createBlankOutcropDataset(customScaleMeters, 'New Outcrop Geological Sheet');
    setDataset(fresh);
    setActiveLithologyUnit(null);
    saveActiveOutcropDataset(fresh);
    showToast('Created fresh blank geological graph sheet.');
  };

  const handleExportPrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 select-none animate-in fade-in">
      {/* Top Header Bar */}
      <header className="h-12 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            title="Return to Main Window"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <h1 className="text-sm font-black tracking-wide text-white flex items-center gap-2">
              <span>OUTCROP GEOLOGICAL GRAPH SHEET</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
                CAM LOCH STANDARD
              </span>
            </h1>
          </div>
        </div>

        {/* Center: Scale button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCustomScaleMeters(dataset.scaleConfig.metersPerCentimeter);
              setIsScaleConfigOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono font-bold text-cyan-300 cursor-pointer shadow-xs transition-colors"
            title="Change 1 cm graph box scale"
          >
            <Ruler className="w-3.5 h-3.5 text-cyan-400" />
            <span>1 cm = {dataset.scaleConfig.metersPerCentimeter} m</span>
            <span className="text-[10px] text-slate-400 font-normal">
              (1:{(dataset.scaleConfig.metersPerCentimeter * 100).toLocaleString()})
            </span>
          </button>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadHimalayanOutcrop}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 cursor-pointer transition-colors"
            title="Load 80 m × 60 m Himalayan Thrust Outcrop Dataset"
          >
            <Layers className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">Himalayan Outcrop (80m)</span>
          </button>

          <button
            type="button"
            onClick={handleLoadCamLochReference}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-950/80 hover:bg-purple-900 border border-purple-500/50 text-purple-200 cursor-pointer transition-colors"
            title="Load Cam Loch Geological Map Reference Dataset"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-300" />
            <span className="hidden sm:inline">Cam Loch Sample</span>
          </button>

          <button
            type="button"
            onClick={handleCreateNewBlankSheet}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
            title="Start New Blank Outcrop Sheet"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New Sheet</span>
          </button>

          <button
            type="button"
            onClick={handleExportPrint}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-xs"
            title="Print / Save Map to PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Sheet</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Notification Toast */}
      {notification && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-emerald-950 border border-emerald-500 text-emerald-200 px-4 py-1.5 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Workspace: Left Canvas + Right Stacked Legend & Title Block */}
      <div className="flex-1 flex overflow-hidden relative">
        <OutcropGraphMappingCanvas
          dataset={dataset}
          activeTool={activeTool}
          onChangeTool={setActiveTool}
          activeLithologyUnit={activeLithologyUnit}
          onUpdateBoundary={handleUpdateBoundary}
          onUpdateLithologies={handleUpdateLithologies}
          onUpdateStructures={handleUpdateStructures}
          snapToGrid={snapToGrid}
          onToggleSnapToGrid={() => setSnapToGrid((p) => !p)}
        />

        {/* Stacked Right Console: Geological Legend (Top) + Cartographic Title Block (Bottom) */}
        <OutcropGraphSideConsole
          dataset={dataset}
          onUpdateTitleBlock={handleUpdateTitleBlock}
          onAddLithology={(unit) => {
            const next = [...dataset.lithologies, unit];
            handleUpdateLithologies(next);
            setActiveLithologyUnit(unit);
            setActiveTool('lithology');
          }}
          onDeleteLithology={(id) => {
            const next = dataset.lithologies.filter((l) => l.id !== id);
            handleUpdateLithologies(next);
            if (activeLithologyUnit?.id === id) {
              setActiveLithologyUnit(next[0] || null);
            }
          }}
          onSelectLithologyForDrawing={(unit) => {
            setActiveLithologyUnit(unit);
            setActiveTool('lithology');
          }}
          activeLithologyId={activeLithologyUnit?.id}
          onDeleteStructure={(id) => {
            const next = dataset.structures.filter((s) => s.id !== id);
            handleUpdateStructures(next);
          }}
          selectedStructureId={selectedStructureId}
          onSelectStructure={setSelectedStructureId}
        />
      </div>

      {/* Scale & Grid Configuration Modal */}
      {isScaleConfigOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Ruler className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display font-bold text-sm text-white">
                  Outcrop Graph Scale Calibration
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsScaleConfigOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Define the real-world distance represented by <strong>each 1 cm grid square</strong> on the engineering graph sheet:
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-cyan-300 block mb-1">
                  Custom Scale: 1 cm Grid Box = [ X ] Meters
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0.1"
                    step="1"
                    value={customScaleMeters}
                    onChange={(e) => setCustomScaleMeters(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-base font-mono font-bold text-cyan-300 focus:outline-none focus:border-cyan-400"
                  />
                  <span className="text-xs font-mono font-bold text-slate-400 shrink-0">
                    meters
                  </span>
                </div>
              </div>

              {/* Presets */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[10.5px] font-bold text-slate-400 uppercase">
                  Standard Geological Presets:
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {OUTCROP_SCALE_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setCustomScaleMeters(preset.value)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-mono cursor-pointer transition-colors ${
                        customScaleMeters === preset.value
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsScaleConfigOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyNewScale}
                className="px-4 py-2 rounded-xl text-xs font-black bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer shadow-md"
              >
                Apply Scale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
