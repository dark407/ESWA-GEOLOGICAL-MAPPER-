import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Box, FolderOpen, Layers, MapPin, X } from 'lucide-react';
import { SavedProjectRecord, TunnelGeometry } from '../types/tunnel';
import {
  compileContinuousDatasetFromFieldAndSavedRecords,
  ContinuousTunnelStripDataset,
  getUnifiedContinuousProjectsAndLocations,
  loadAllContinuousStripDatasets,
  saveAllContinuousStripDatasets,
  UnifiedContinuousLocationItem,
  UnifiedContinuousProjectItem,
} from '../engine/continuous3DStripEngine';
import {
  seedHimalayanShaftFieldSample,
  seedHimalayanTunnelFieldSample,
} from '../engine/himalayanSampleDataEngine';

export interface ContinuousTunnelLogSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedProjects: SavedProjectRecord[];
  allProjectsList?: string[];
  projectDirectory?: unknown;
  defaultProjectName?: string;
  defaultLocationName?: string;
  defaultGeometry?: TunnelGeometry;
  onLaunchContinuousWorkspace?: (selectedDatasetId: string) => void;
  onOpenA3Window?: (dataset: ContinuousTunnelStripDataset, openInCad?: boolean) => void;
  onOpenCadWindow?: (dataset: ContinuousTunnelStripDataset) => void;
}

export const ContinuousTunnelLogSetupModal: React.FC<ContinuousTunnelLogSetupModalProps> = ({
  isOpen,
  onClose,
  savedProjects,
  defaultProjectName = '',
  defaultLocationName = '',
  onLaunchContinuousWorkspace,
  onOpenA3Window,
  onOpenCadWindow,
}) => {
  const [excavationMode, setExcavationMode] = useState<'TUNNEL' | 'SHAFT'>('TUNNEL');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');

  const projectList = useMemo<UnifiedContinuousProjectItem[]>(() => {
    if (!isOpen) return [];
    if (excavationMode === 'SHAFT') {
      seedHimalayanShaftFieldSample(false);
    } else {
      seedHimalayanTunnelFieldSample(false);
    }
    return getUnifiedContinuousProjectsAndLocations(excavationMode, savedProjects);
  }, [isOpen, excavationMode, savedProjects]);

  useEffect(() => {
    if (!isOpen) return;
    if (projectList.length === 0) {
      setSelectedProjectId('');
      setSelectedLocationId('');
      return;
    }
    const matchedProj =
      projectList.find(
        (p) =>
          p.id === selectedProjectId ||
          (defaultProjectName &&
            p.projectName.toLowerCase() === defaultProjectName.trim().toLowerCase())
      ) || projectList[0];

    setSelectedProjectId(matchedProj.id);

    const locs = matchedProj.locations || [];
    if (locs.length > 0) {
      const matchedLoc =
        locs.find(
          (l) =>
            l.id === selectedLocationId ||
            (defaultLocationName &&
              l.name.toLowerCase() === defaultLocationName.trim().toLowerCase())
        ) || locs[0];
      setSelectedLocationId(matchedLoc.id);
    } else {
      setSelectedLocationId('');
    }
  }, [isOpen, excavationMode, projectList]);

  const activeProject = useMemo<UnifiedContinuousProjectItem | null>(() => {
    return projectList.find((p) => p.id === selectedProjectId) || projectList[0] || null;
  }, [projectList, selectedProjectId]);

  const activeLocation = useMemo<UnifiedContinuousLocationItem | null>(() => {
    if (!activeProject) return null;
    return (
      activeProject.locations.find((l) => l.id === selectedLocationId) ||
      activeProject.locations[0] ||
      null
    );
  }, [activeProject, selectedLocationId]);

  if (!isOpen) return null;

  const isShaft = excavationMode === 'SHAFT';
  const locRounds = activeLocation?.rounds || [];
  const autoMinRd =
    locRounds.length > 0 ? Math.min(...locRounds.map((r) => r.fromRd)) : 0;
  const autoMaxRd =
    locRounds.length > 0
      ? Math.max(autoMinRd + 1, ...locRounds.map((r) => r.toRd))
      : 10;

  const handleOpenContinuousLog = () => {
    const fallbackProject: UnifiedContinuousProjectItem = activeProject || {
      id: `proj-${excavationMode.toLowerCase()}-default`,
      projectName: defaultProjectName || (isShaft ? 'Vertical Shaft Project' : 'NATM Tunnel Project'),
      clientName: 'Project Client',
      contractorName: 'Engineering Contractor',
      excavationMode,
      locations: [],
    };

    const fallbackLocation: UnifiedContinuousLocationItem = activeLocation || {
      id: `loc-${excavationMode.toLowerCase()}-default`,
      name: defaultLocationName || (isShaft ? 'Main Ventilation Shaft' : 'Main Heading'),
      excavationMode,
      diameterWidthM: 8.5,
      heightM: 6.5,
      driveAzimuthDeg: isShaft ? 0 : 45,
      overburdenDepthM: 110,
      excavationApproach: 'full_face',
      rounds: [],
    };

    const existingDatasets = loadAllContinuousStripDatasets();
    const targetId = `dataset-unified-${excavationMode.toLowerCase()}-${fallbackProject.id}-${fallbackLocation.id}`;
    const existingMatch = existingDatasets.find((d) => d.id === targetId);

    const compiled = compileContinuousDatasetFromFieldAndSavedRecords({
      excavationMode,
      projectItem: fallbackProject,
      locationItem: fallbackLocation,
      fromRd: autoMinRd,
      toRd: autoMaxRd,
      existingDataset: existingMatch,
    });

    const nextList = [
      compiled,
      ...existingDatasets.filter((d) => d.id !== compiled.id),
    ];
    saveAllContinuousStripDatasets(nextList);

    if (onOpenCadWindow) {
      onOpenCadWindow(compiled);
    } else if (onOpenA3Window) {
      onOpenA3Window(compiled, true);
    }
    if (onLaunchContinuousWorkspace) {
      onLaunchContinuousWorkspace(compiled.id);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl w-full max-w-lg text-slate-100 overflow-hidden">
        {/* Clean Minimal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-white">
              NATM Continuous Tunnel Mapping
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Select Project and Location to view the continuous face strip log.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simple Entry Inputs: Mode, Project, Location */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setExcavationMode('TUNNEL')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                !isShaft
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Box className="w-4 h-4" />
              <span>Tunnel</span>
            </button>
            <button
              type="button"
              onClick={() => setExcavationMode('SHAFT')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                isShaft
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Vertical Shaft</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4 text-amber-400" />
              <span>Project</span>
            </label>
            {projectList.length > 0 ? (
              <select
                value={activeProject?.id || ''}
                onChange={(e) => {
                  const nextProj = projectList.find((p) => p.id === e.target.value);
                  setSelectedProjectId(e.target.value);
                  if (nextProj && nextProj.locations.length > 0) {
                    setSelectedLocationId(nextProj.locations[0].id);
                  } else {
                    setSelectedLocationId('');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-medium text-white focus:border-sky-500 focus:outline-none"
              >
                {projectList.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.projectName}
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                No logged {isShaft ? 'Vertical Shaft' : 'Tunnel'} projects yet — an empty continuous log will open.
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>Location</span>
            </label>
            {activeProject && activeProject.locations.length > 0 ? (
              <select
                value={activeLocation?.id || ''}
                onChange={(e) => setSelectedLocationId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-medium text-white focus:border-emerald-500 focus:outline-none"
              >
                {activeProject.locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                No locations found for this project yet.
              </div>
            )}
            <div className="text-[11px] font-mono tabular-nums text-slate-400 pt-1">
              {locRounds.length > 0
                ? `${locRounds.length} logged pull${locRounds.length === 1 ? '' : 's'} · ${autoMinRd.toFixed(1)}m – ${autoMaxRd.toFixed(1)}m`
                : 'No face logs yet — empty intervals will remain blank'}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleOpenContinuousLog}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
          >
            <span>Open Continuous Strip Log</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
