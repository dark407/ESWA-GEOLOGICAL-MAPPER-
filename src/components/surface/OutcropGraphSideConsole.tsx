import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Compass,
  Edit2,
  FileText,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  User,
  Check,
  Building,
  Ruler,
  Info,
} from 'lucide-react';
import {
  OutcropBoundary,
  OutcropGraphMapDataset,
  OutcropLithologyUnit,
  OutcropStructuralSymbol,
  OutcropTitleBlockData,
  STANDARD_GEOLOGICAL_FORMATIONS,
} from '../../engine/outcropGraphMappingEngine';

interface OutcropGraphSideConsoleProps {
  dataset: OutcropGraphMapDataset;
  onUpdateTitleBlock: (next: Partial<OutcropTitleBlockData>) => void;
  onAddLithology: (unit: OutcropLithologyUnit) => void;
  onDeleteLithology: (id: string) => void;
  onSelectLithologyForDrawing: (unit: OutcropLithologyUnit) => void;
  activeLithologyId?: string;
  onDeleteStructure: (id: string) => void;
  selectedStructureId?: string | null;
  onSelectStructure: (id: string | null) => void;
  className?: string;
}

export const OutcropGraphSideConsole: React.FC<OutcropGraphSideConsoleProps> = ({
  dataset,
  onUpdateTitleBlock,
  onAddLithology,
  onDeleteLithology,
  onSelectLithologyForDrawing,
  activeLithologyId,
  onDeleteStructure,
  selectedStructureId,
  onSelectStructure,
  className = '',
}) => {
  const [isEditingTitleBlock, setIsEditingTitleBlock] = useState(false);
  const [isAddingLitho, setIsAddingLitho] = useState(false);
  const [newLithoName, setNewLithoName] = useState('');
  const [newLithoColor, setNewLithoColor] = useState('#BBF7D0');
  const [newLithoCode, setNewLithoCode] = useState('');

  const { titleBlock, scaleConfig, boundary, lithologies, structures } = dataset;

  const handleSaveNewLitho = () => {
    if (!newLithoName.trim()) return;
    const unit: OutcropLithologyUnit = {
      id: `lith-${Date.now()}`,
      name: newLithoName.trim(),
      code: newLithoCode.trim() || newLithoName.slice(0, 2).toUpperCase(),
      color: newLithoColor,
      polygon: [],
    };
    onAddLithology(unit);
    setIsAddingLitho(false);
    setNewLithoName('');
    setNewLithoCode('');
  };

  return (
    <aside
      className={`w-80 xl:w-96 shrink-0 flex flex-col h-full bg-slate-900/95 backdrop-blur-md border-l border-slate-800 text-slate-100 overflow-y-auto no-scrollbar select-none ${className}`}
    >
      {/* Upper Stack: GEOLOGICAL LEGEND (Formations & Structural Symbols) */}
      <div className="p-4 border-b border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-200">
              Geological Legend
            </h2>
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            Cam Loch Standard
          </span>
        </div>

        {/* 1. Lithological Formations */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-300">
              Stratigraphy &amp; Rock Units
            </span>
            <button
              type="button"
              onClick={() => setIsAddingLitho((p) => !p)}
              className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add Unit</span>
            </button>
          </div>

          {/* Quick preset chips if empty */}
          {lithologies.length === 0 && (
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-2">
              <p>No rock units assigned yet. Click a preset below to populate:</p>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_GEOLOGICAL_FORMATIONS.slice(0, 6).map((fmt) => (
                  <button
                    key={fmt.name}
                    type="button"
                    onClick={() => {
                      onAddLithology({
                        id: `lith-${Date.now()}-${fmt.code}`,
                        name: fmt.name,
                        code: fmt.code,
                        color: fmt.color,
                        pattern: fmt.pattern,
                        polygon: [],
                      });
                    }}
                    className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 border border-slate-700 hover:border-slate-500 cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: fmt.color }}
                    />
                    <span>{fmt.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Formations List */}
          <div className="space-y-1.5">
            {lithologies.map((unit) => {
              const isSelected = activeLithologyId === unit.id;
              return (
                <div
                  key={unit.id}
                  onClick={() => onSelectLithologyForDrawing(unit)}
                  className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 text-slate-200'
                  }`}
                  title={`Click to select ${unit.name} for drawing`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-4 h-4 rounded-xs border border-white/20 shrink-0"
                      style={{ backgroundColor: unit.color }}
                    />
                    <div className="truncate">
                      <div className="font-bold truncate text-[11px]">
                        {unit.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Code: {unit.code || '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {unit.polygon && unit.polygon.length > 0 && (
                      <span className="text-[9.5px] font-mono bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                        {unit.polygon.length} pts
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLithology(unit.id);
                      }}
                      className="p-1 hover:text-rose-400 cursor-pointer text-slate-500"
                      title="Delete Rock Unit"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add unit form */}
          {isAddingLitho && (
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-700 space-y-2 mt-2">
              <input
                type="text"
                placeholder="Rock Unit Name (e.g. Torridon Sandstone)"
                value={newLithoName}
                onChange={(e) => setNewLithoName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Code (e.g. TG)"
                  value={newLithoCode}
                  onChange={(e) => setNewLithoCode(e.target.value)}
                  className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white uppercase font-mono"
                />
                <input
                  type="color"
                  value={newLithoColor}
                  onChange={(e) => setNewLithoColor(e.target.value)}
                  className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                  title="Pick Color"
                />
                <button
                  type="button"
                  onClick={handleSaveNewLitho}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-1 rounded cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Structural Geology Symbols Legend */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <span className="text-[11px] font-bold text-slate-300">
            Structural Geology Legend
          </span>
          <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-300">
            {/* Bedding */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <line x1="2" y1="12" x2="22" y2="12" stroke="#000" strokeWidth="2.5" />
                <line x1="12" y1="12" x2="12" y2="20" stroke="#000" strokeWidth="2.5" />
              </svg>
              <div className="text-[11px]">
                <span className="font-bold">Bedding</span>{' '}
                <span className="text-slate-400">(incl. strike &amp; dip angle)</span>
              </div>
            </div>

            {/* Inverted Bedding */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <line x1="2" y1="12" x2="22" y2="12" stroke="#000" strokeWidth="2.5" />
                <path d="M 12 12 C 12 20, 18 20, 18 12" fill="none" stroke="#000" strokeWidth="2.5" />
              </svg>
              <div className="text-[11px]">
                <span className="font-bold">Inverted Bedding</span>{' '}
                <span className="text-slate-400">(overturned strike/dip)</span>
              </div>
            </div>

            {/* Gneissic Banding */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <line x1="2" y1="12" x2="22" y2="12" stroke="#DC2626" strokeWidth="2.5" />
                <line x1="12" y1="12" x2="12" y2="20" stroke="#DC2626" strokeWidth="2.5" />
              </svg>
              <div className="text-[11px] text-rose-300">
                <span className="font-bold">Gneissic Banding</span>{' '}
                <span className="text-slate-400">(metamorphic foliation)</span>
              </div>
            </div>

            {/* Thrust Fault */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <line x1="2" y1="12" x2="22" y2="12" stroke="#991B1B" strokeWidth="2.5" />
                <polygon points="6,12 8,6 10,12" fill="#991B1B" />
                <polygon points="14,12 16,6 18,12" fill="#991B1B" />
              </svg>
              <div className="text-[11px] text-red-300">
                <span className="font-bold">Thrust Fault</span>{' '}
                <span className="text-slate-400">(teeth on hanging-wall)</span>
              </div>
            </div>

            {/* Normal / Other Faults */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <line x1="2" y1="12" x2="22" y2="12" stroke="#7F1D1D" strokeWidth="2" strokeDasharray="4,2" />
              </svg>
              <div className="text-[11px]">
                <span className="font-bold">Other Faults / Shear Zones</span>
              </div>
            </div>

            {/* Meta-Dolerite Dyke */}
            <div className="flex items-center gap-2.5 p-1.5 rounded bg-slate-950/60 border border-slate-800/60">
              <span className="w-5 h-2.5 bg-emerald-600 rounded-xs border border-emerald-400 shrink-0" />
              <div className="text-[11px] text-emerald-300">
                <span className="font-bold">Meta-Dolerite Dyke</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Stack: SYSTEMATIC CARTOGRAPHIC TITLE BLOCK (Bottom Right) */}
      <div className="p-4 space-y-3 bg-slate-950/90 mt-auto border-t-2 border-amber-500/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
              Cartographic Title Block
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsEditingTitleBlock((p) => !p)}
            className="text-[10px] font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <Edit2 className="w-3 h-3" />
            <span>{isEditingTitleBlock ? 'Done' : 'Edit'}</span>
          </button>
        </div>

        {isEditingTitleBlock ? (
          <div className="space-y-2 text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                Project Name
              </label>
              <input
                type="text"
                value={titleBlock.projectName}
                onChange={(e) => onUpdateTitleBlock({ projectName: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                Location
              </label>
              <input
                type="text"
                value={titleBlock.location}
                onChange={(e) => onUpdateTitleBlock({ location: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                Mapping Name
              </label>
              <input
                type="text"
                value={titleBlock.mappingName}
                onChange={(e) => onUpdateTitleBlock({ mappingName: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                  Company Name
                </label>
                <input
                  type="text"
                  value={titleBlock.companyName}
                  onChange={(e) => onUpdateTitleBlock({ companyName: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                  Geologist Name
                </label>
                <input
                  type="text"
                  value={titleBlock.geologistName}
                  onChange={(e) => onUpdateTitleBlock({ geologistName: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                Survey Date
              </label>
              <input
                type="date"
                value={titleBlock.date}
                onChange={(e) => onUpdateTitleBlock({ date: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs font-mono"
              />
            </div>
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs space-y-1.5 font-mono">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">
                Map Sheet
              </span>
              <span className="font-bold text-amber-300">
                {titleBlock.mappingName || 'Outcrop Geological Map'}
              </span>
            </div>

            <div className="text-[11px] text-slate-300 space-y-1 pt-0.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Project:</span>
                <span className="font-bold text-right text-white truncate max-w-[170px]">
                  {titleBlock.projectName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Location:</span>
                <span className="text-right text-slate-200 truncate max-w-[170px]">
                  {titleBlock.location}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Scale:</span>
                <span className="font-bold text-cyan-300">
                  1 cm = {scaleConfig.metersPerCentimeter} m (1:{(scaleConfig.metersPerCentimeter * 100).toLocaleString()})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Company:</span>
                <span className="text-right text-slate-200 truncate max-w-[170px]">
                  {titleBlock.companyName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Geologist:</span>
                <span className="text-right font-bold text-amber-400 truncate max-w-[170px]">
                  {titleBlock.geologistName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Date:</span>
                <span className="text-right text-slate-300">
                  {titleBlock.date}
                </span>
              </div>
            </div>

            {/* Boundary Metrics Badge */}
            {boundary && boundary.points.length >= 3 && (
              <div className="mt-2 pt-2 border-t border-slate-800 text-[10px] text-emerald-400 flex items-center justify-between">
                <span>Mapped Area:</span>
                <span className="font-bold">
                  {boundary.calculatedAreaM2.toLocaleString(undefined, { maximumFractionDigits: 1 })} m² ({((boundary.calculatedAreaM2) / 10000).toFixed(2)} ha)
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
