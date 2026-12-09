import React, { useState, useMemo, useEffect } from 'react';
import {
  Database,
  X,
  Plus,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  FolderOpen,
  Pickaxe,
  Layers,
  HardDrive,
  Search,
  Send,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  loadMiningProjects,
  createMiningProject,
  deleteMiningProject,
  loadMiningStopes,
  createMiningStope,
  deleteMiningStope,
  loadMiningDrillHoles,
  createMiningDrillHole,
  deleteMiningDrillHole,
  getActiveMiningProjectId,
  setActiveMiningProjectId,
  getActiveMiningStopeId,
  setActiveMiningStopeId,
  getActiveMiningDrillHoleId,
  setActiveMiningDrillHoleId,
  exportMiningVaultToJson,
  seedInitialMiningData,
} from '../../engine/miningStorageEngine';
import { seedHimalayanMiningSample } from '../../engine/himalayanSampleDataEngine';
import {
  detectPayloadApplicationMode,
  routeToIsolatedMiningVault,
  routeToIsolatedTbmVault,
  transferRecordToApplicationMode,
  getIsolatedVaultTelemetry,
} from '../../engine/universalDataRouterEngine';
import { applyImportedEswaPayload } from '../../engine/userCloudAndPackageEngine';
import { triggerSafeBlobDownload } from '../../engine/safeDownload';

export interface MiningDataStorageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataChanged?: () => void;
}

const PAGE_SIZE = 50;

export const MiningDataStorageModal: React.FC<MiningDataStorageModalProps> = ({
  isOpen,
  onClose,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'PROJECTS' | 'STOPES' | 'DRILLHOLES' | 'VAULT'>('PROJECTS');
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [stopePage, setStopePage] = useState(1);
  const [holePage, setHolePage] = useState(1);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmResetVault, setConfirmResetVault] = useState(false);

  // New Project Form Modal
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newMineName, setNewMineName] = useState('');
  const [newCommodity, setNewCommodity] = useState<'Gold (Au)' | 'Copper (Cu)' | 'Silver (Ag)' | 'Zinc (Zn)'>('Gold (Au)');

  // New Stope Form
  const [showNewStopeModal, setShowNewStopeModal] = useState(false);
  const [newStopeDriftId, setNewStopeDriftId] = useState('');
  const [newMineLevel, setNewMineLevel] = useState('Level 620 mRL');
  const [newCutoffGrade, setNewCutoffGrade] = useState('2.50');

  // Notifications
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 4500);
  };

  useEffect(() => {
    const onHydrated = () => setRefreshKey((k) => k + 1);
    window.addEventListener('eswa-idb-hydrated', onHydrated);
    return () => window.removeEventListener('eswa-idb-hydrated', onHydrated);
  }, []);

  const projects = useMemo(() => loadMiningProjects(), [refreshKey, isOpen]);
  const stopes = useMemo(() => loadMiningStopes(), [refreshKey, isOpen]);
  const drillHoles = useMemo(() => loadMiningDrillHoles(), [refreshKey, isOpen]);
  const telemetry = useMemo(() => getIsolatedVaultTelemetry('MINING'), [refreshKey, isOpen]);

  const activeProjId = getActiveMiningProjectId() || projects[0]?.id;
  const activeStopeId = getActiveMiningStopeId() || stopes[0]?.id;
  const activeDrillHoleId = getActiveMiningDrillHoleId() || drillHoles[0]?.id;

  const filteredStopes = useMemo(() => {
    if (!searchQuery.trim()) return stopes;
    const q = searchQuery.toLowerCase();
    return stopes.filter(
      (s) =>
        s.stopeOrDriftId.toLowerCase().includes(q) ||
        s.mineLevel.toLowerCase().includes(q) ||
        (s.currentHeadingRdChainage || '').toLowerCase().includes(q) ||
        (s.oreBodyName || '').toLowerCase().includes(q)
    );
  }, [stopes, searchQuery]);

  const filteredHoles = useMemo(() => {
    if (!searchQuery.trim()) return drillHoles;
    const q = searchQuery.toLowerCase();
    return drillHoles.filter(
      (h) =>
        h.holeId.toLowerCase().includes(q) ||
        (h.targetOreZone || '').toLowerCase().includes(q) ||
        (h.significantInterceptsSummary || '').toLowerCase().includes(q)
    );
  }, [drillHoles, searchQuery]);

  const totalStopePages = Math.max(1, Math.ceil(filteredStopes.length / PAGE_SIZE));
  const pagedStopes = useMemo(
    () => filteredStopes.slice((stopePage - 1) * PAGE_SIZE, stopePage * PAGE_SIZE),
    [filteredStopes, stopePage]
  );

  const totalHolePages = Math.max(1, Math.ceil(filteredHoles.length / PAGE_SIZE));
  const pagedHoles = useMemo(
    () => filteredHoles.slice((holePage - 1) * PAGE_SIZE, holePage * PAGE_SIZE),
    [filteredHoles, holePage]
  );

  if (!isOpen) return null;

  const handleSelectProject = (id: string) => {
    setActiveMiningProjectId(id);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Active mining project changed');
  };

  const handleSelectStope = (id: string) => {
    setActiveMiningStopeId(id);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Active stope heading selected');
  };

  const handleSelectDrillHole = (id: string) => {
    setActiveMiningDrillHoleId(id);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Active exploration core hole selected');
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const created = createMiningProject({
      projectName: newProjectName.trim(),
      mineName: newMineName.trim() || newProjectName.trim(),
      primaryCommodity: newCommodity as any,
    });
    setShowNewProjectModal(false);
    setNewProjectName('');
    setNewMineName('');
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification(`Created project "${created.projectName}"`);
  };

  const handleCreateStope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStopeDriftId.trim()) return;
    const created = createMiningStope({
      stopeOrDriftId: newStopeDriftId.trim(),
      mineLevel: newMineLevel.trim(),
      targetCutoffGrade: parseFloat(newCutoffGrade) || 2.50,
      projectId: activeProjId,
    });
    setShowNewStopeModal(false);
    setNewStopeDriftId('');
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification(`Created heading "${created.stopeOrDriftId}"`);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) {
      showNotification('Cannot delete the only project in the vault.', 'error');
      return;
    }
    deleteMiningProject(id);
    setConfirmDeleteProjectId(null);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Mining project deleted');
  };

  const handleDeleteStope = (id: string) => {
    if (stopes.length <= 1) {
      showNotification('Cannot delete the only stope heading.', 'error');
      return;
    }
    deleteMiningStope(id);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Stope heading deleted');
  };

  const handleDeleteDrillHole = (id: string) => {
    if (drillHoles.length <= 1) {
      showNotification('Cannot delete the only drill hole.', 'error');
      return;
    }
    deleteMiningDrillHole(id);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Drill hole deleted');
  };

  const handleExportJson = () => {
    const jsonStr = exportMiningVaultToJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    triggerSafeBlobDownload(
      blob,
      `ESWA_MINING_VAULT_BACKUP_${new Date().toISOString().slice(0, 10)}.json`
    );
    showNotification('Mining vault backup downloaded');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        const targetApp = detectPayloadApplicationMode(parsed);

        if (targetApp === 'TBM') {
          const res = routeToIsolatedTbmVault(parsed, 'merge');
          showNotification(`${res.message} (Automatically routed to TBM Mode Storage)`);
        } else if (targetApp === 'NATM') {
          const res = applyImportedEswaPayload(parsed, 'merge');
          showNotification(`${res.message} (Automatically routed to NATM Mode Storage)`);
        } else {
          const res = routeToIsolatedMiningVault(parsed, 'merge');
          setRefreshKey((k) => k + 1);
          if (onDataChanged) onDataChanged();
          showNotification(res.message);
        }
      } catch (err: any) {
        showNotification(err?.message || 'Error parsing JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetToDefault = () => {
    seedInitialMiningData();
    setConfirmResetVault(false);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Mining vault reset to clean slate');
  };

  const handleLoadHimalayanMiningSample = () => {
    seedHimalayanMiningSample(true);
    setRefreshKey((k) => k + 1);
    if (onDataChanged) onDataChanged();
    showNotification('Loaded 70.0 m Himalayan Ore Drive (20 cut faces) & 75.0 m Exploration Hole (DDH-HIM-075).');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 select-none font-sans text-slate-100">
      <div className="bg-slate-900 border border-amber-500/50 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-amber-300 font-mono flex items-center gap-2">
                <span>MINING DATA &amp; STORAGE VAULT</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-700">
                  ISOLATED MINING ONLY
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-700 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  MULTI-KM SAFE
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Strictly isolated from NATM &amp; TBM · Linear Advance: <strong className="text-amber-300">{telemetry.totalLinearMeters.toFixed(1)}m ({telemetry.totalLinearKilometers.toFixed(3)} km)</strong> · {stopes.length} Stopes/Drives · {drillHoles.length} Core Holes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Floating Notification */}
        {notification && (
          <div
            className={`px-4 py-2 text-xs font-mono font-bold flex items-center gap-2 border-b ${
              notification.type === 'success'
                ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                : 'bg-rose-950 border-rose-500 text-rose-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{notification.text}</span>
          </div>
        )}

        {/* 4 Tabs Selector + Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-slate-950/70 border-b border-slate-800 text-xs font-mono font-bold">
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { id: 'PROJECTS' as const, label: `Projects (${projects.length})`, icon: FolderOpen },
              { id: 'STOPES' as const, label: `Stopes & Headings (${stopes.length})`, icon: Pickaxe },
              { id: 'DRILLHOLES' as const, label: `Core Holes (${drillHoles.length})`, icon: Layers },
              { id: 'VAULT' as const, label: 'Vault & Cross-App Router', icon: HardDrive },
            ].map((tab) => {
              const Icon = tab.icon;
              const isAct = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    isAct
                      ? 'bg-amber-500 text-slate-950 font-bold shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {(activeTab === 'STOPES' || activeTab === 'DRILLHOLES') && (
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Search ID, level, chainage..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setStopePage(1);
                  setHolePage(1);
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          )}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 font-mono text-xs space-y-4">
          {/* TAB 1: PROJECTS */}
          {activeTab === 'PROJECTS' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-200">Mining Projects Repository</h3>
                  <p className="text-slate-400 text-xs">Switch active project or initialize new mine sites</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleLoadHimalayanMiningSample}
                    className="px-3 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-600/60 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                    title="Populate 70m Ore Drive (20 cut faces) and 75m Diamond Drillhole (DDH-HIM-075)"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Load 70m Drive &amp; 75m DDH Sample</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Project</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projects.map((p) => {
                  const isAct = p.id === activeProjId;
                  return (
                    <div
                      key={p.id}
                      className={`p-4 rounded-xl border transition-all ${
                        isAct
                          ? 'bg-slate-850 border-amber-500 shadow-lg ring-1 ring-amber-400/50'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-amber-300">{p.projectName}</h4>
                            {isAct && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <p className="text-slate-400 text-xs mt-0.5">
                            {p.mineName} · {p.mineSiteLocation}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          {confirmDeleteProjectId === p.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(p.id)}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProjectId(null)}
                                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProjectId(p.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                              title="Delete project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-800/80 text-[11px] text-slate-300">
                        <div>
                          Commodity: <strong className="text-cyan-300">{p.primaryCommodity}</strong>
                        </div>
                        <div>
                          Method: <strong>{p.activeMiningMethod.replace(/_/g, ' ')}</strong>
                        </div>
                        <div>
                          Geologist: <strong>{p.responsibleGeologist}</strong>
                        </div>
                        <div>
                          Datum: <strong>{p.mineDatumLevelMrl} mRL</strong>
                        </div>
                      </div>

                      {!isAct && (
                        <button
                          type="button"
                          onClick={() => handleSelectProject(p.id)}
                          className="mt-3 w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer text-center"
                        >
                          Switch to this Project
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: STOPES & UNDERGROUND HEADINGS */}
          {activeTab === 'STOPES' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-200">
                    Underground Stopes &amp; Drift Headings ({filteredStopes.length})
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Multi-kilometer indexed heading records, veins, and channel sample lines
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewStopeModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Stope / Drive</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
                    <tr>
                      <th className="p-2.5">Stope / Drive ID</th>
                      <th className="p-2.5">Mine Level</th>
                      <th className="p-2.5">Current Heading RD</th>
                      <th className="p-2.5">Features / Veins</th>
                      <th className="p-2.5">Cut-off Grade</th>
                      <th className="p-2.5">Diluted Grade</th>
                      <th className="p-2.5">Dispatch</th>
                      <th className="p-2.5 text-right">Actions &amp; Cross-App Send</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {pagedStopes.map((s) => {
                      const isAct = s.id === activeStopeId;
                      return (
                        <tr key={s.id} className={isAct ? 'bg-amber-950/20' : 'hover:bg-slate-800/40'}>
                          <td className="p-2.5 font-bold text-amber-300">
                            {s.stopeOrDriftId}
                            {isAct && <span className="ml-1 text-[10px] text-amber-400 font-bold">[ACTIVE]</span>}
                          </td>
                          <td className="p-2.5">{s.mineLevel}</td>
                          <td className="p-2.5">{s.currentHeadingRdChainage}</td>
                          <td className="p-2.5 text-cyan-300 font-bold">
                            {(s.features?.length || 0) + (s.veins?.length || 0)} mapped
                          </td>
                          <td className="p-2.5">{(s.targetCutoffGrade ?? 0).toFixed(2)} g/t</td>
                          <td className="p-2.5 font-bold text-emerald-400">
                            {s.dilutedGradeCalculated ? `${Number(s.dilutedGradeCalculated).toFixed(2)} g/t` : '—'}
                          </td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-amber-300 border border-slate-700">
                              {s.muckDestinationVerdict || 'AWAITING_INPUT'}
                            </span>
                          </td>
                          <td className="p-2.5 text-right space-x-1 whitespace-nowrap">
                            {!isAct && (
                              <button
                                type="button"
                                onClick={() => handleSelectStope(s.id)}
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold cursor-pointer"
                              >
                                Select
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const res = transferRecordToApplicationMode('NATM', {
                                  title: s.stopeOrDriftId,
                                  chainageFromM: s.chainageFromM ?? 0,
                                  chainageToM: s.chainageToM ?? (s.blastPullMeters || 3.2),
                                  widthM: s.stopeWidthM,
                                  heightM: s.stopeHeightM,
                                  lithology: s.oreBodyName,
                                  geologist: s.responsibleGeologist,
                                });
                                showNotification(res.message);
                              }}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[10px] font-bold cursor-pointer"
                              title="Send a copy of this heading to Isolated NATM Storage"
                            >
                              → NATM
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = transferRecordToApplicationMode('TBM', {
                                  title: s.stopeOrDriftId,
                                  chainageFromM: s.chainageFromM ?? 0,
                                  chainageToM: s.chainageToM ?? (s.blastPullMeters || 3.2),
                                  widthM: s.stopeWidthM,
                                  heightM: s.stopeHeightM,
                                  lithology: s.oreBodyName,
                                  geologist: s.responsibleGeologist,
                                });
                                showNotification(res.message);
                              }}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold cursor-pointer"
                              title="Send a copy of this heading to Isolated TBM Storage"
                            >
                              → TBM
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStope(s.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalStopePages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-slate-400">
                    Showing page {stopePage} of {totalStopePages} ({filteredStopes.length} total headings)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={stopePage <= 1}
                      onClick={() => setStopePage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      disabled={stopePage >= totalStopePages}
                      onClick={() => setStopePage((p) => Math.min(totalStopePages, p + 1))}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DRILL HOLES */}
          {activeTab === 'DRILLHOLES' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-200">
                    Exploration &amp; Production Core Drill Holes ({filteredHoles.length})
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Diamond core runs, assays, RQD, and significant intercepts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    createMiningDrillHole({
                      holeId: `DDH-KD-${String(drillHoles.length + 1).padStart(3, '0')}`,
                    });
                    setRefreshKey((k) => k + 1);
                    if (onDataChanged) onDataChanged();
                    showNotification('New diamond core drill hole initialized');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Drill Hole</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
                    <tr>
                      <th className="p-2.5">Hole ID</th>
                      <th className="p-2.5">Type &amp; Size</th>
                      <th className="p-2.5">Dip / Azimuth</th>
                      <th className="p-2.5">Runs Logged</th>
                      <th className="p-2.5">Recovery %</th>
                      <th className="p-2.5">RQD %</th>
                      <th className="p-2.5">Significant Ore Intercept</th>
                      <th className="p-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {pagedHoles.map((h) => {
                      const isAct = h.id === activeDrillHoleId;
                      return (
                        <tr key={h.id} className={isAct ? 'bg-amber-950/20' : 'hover:bg-slate-800/40'}>
                          <td className="p-2.5 font-bold text-cyan-300">
                            {h.holeId}
                            {isAct && <span className="ml-1 text-[10px] text-amber-400 font-bold">[ACTIVE]</span>}
                          </td>
                          <td className="p-2.5">
                            {h.holeType === 'DIAMOND_CORE_DDH' ? 'Diamond Core' : 'RC'} ({h.coreDiameter})
                          </td>
                          <td className="p-2.5">
                            {h.collarDipDeg}° / {h.collarAzimuthDeg}°
                          </td>
                          <td className="p-2.5 font-bold text-slate-100">
                            {h.meterSplits?.length ? `${h.meterSplits.length} m splits` : `${h.runs?.length || 0} runs`}
                          </td>
                          <td className="p-2.5 text-emerald-400">{(h.overallRecoveryPercent ?? 0).toFixed(1)}%</td>
                          <td className="p-2.5 text-cyan-300">{(h.overallRqdPercent ?? 0).toFixed(1)}%</td>
                          <td className="p-2.5 text-amber-300 font-bold">{h.significantInterceptsSummary || 'Awaiting User Input'}</td>
                          <td className="p-2.5 text-right space-x-1">
                            {!isAct && (
                              <button
                                type="button"
                                onClick={() => handleSelectDrillHole(h.id)}
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold cursor-pointer"
                              >
                                Select
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteDrillHole(h.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalHolePages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-slate-400">
                    Showing page {holePage} of {totalHolePages} ({filteredHoles.length} total drillholes)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={holePage <= 1}
                      onClick={() => setHolePage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      disabled={holePage >= totalHolePages}
                      onClick={() => setHolePage((p) => Math.min(totalHolePages, p + 1))}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: VAULT & CROSS-APPLICATION ROUTER */}
          {activeTab === 'VAULT' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <h3 className="font-bold text-sm text-amber-300 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-amber-400" />
                  <span>Isolated Mining Vault &amp; Smart Cross-Application Router</span>
                </h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  This vault is strictly isolated from NATM and TBM so only Mining &amp; Exploration records appear here. If you import a JSON file exported from NATM or TBM, the Smart Router automatically detects its application type and routes it directly into that application&apos;s isolated vault without mixing data.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shadow"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Mining Vault Backup (JSON)</span>
                  </button>

                  <label className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold cursor-pointer">
                    <Upload className="w-4 h-4 text-cyan-400" />
                    <span>Smart Import Any JSON (Mining / TBM / NATM)</span>
                    <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                  </label>

                  <button
                    type="button"
                    onClick={handleLoadHimalayanMiningSample}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-600/60 font-bold cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Load 70m Drive &amp; 75m DDH Sample</span>
                  </button>

                  {!confirmResetVault ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetVault(true)}
                      className="px-3 py-2 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60 font-bold cursor-pointer"
                    >
                      Reset Mining Vault (Clean Slate)
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 bg-rose-950/80 border border-rose-700 rounded-xl px-3 py-1.5">
                      <span className="text-rose-200 font-bold">Reset Mining Vault?</span>
                      <button
                        type="button"
                        onClick={handleResetToDefault}
                        className="px-2.5 py-1 rounded bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Yes, Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetVault(false)}
                        className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs font-mono text-slate-400">
          <span>
            Active Project: <strong className="text-amber-300">{projects.find((p) => p.id === activeProjId)?.projectName}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Close Vault
          </button>
        </div>
      </div>

      {/* CREATE NEW PROJECT MODAL */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleCreateProject} className="bg-slate-900 border border-amber-500 rounded-2xl p-5 max-w-md w-full space-y-4 font-mono text-xs">
            <h3 className="font-bold text-sm text-amber-300">Create New Mining Project</h3>
            <div className="space-y-2">
              <label className="block">
                <span className="text-slate-400">Project Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hutti Underground Gold Extension"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Mine Site Name</span>
                <input
                  type="text"
                  placeholder="e.g. Hutti North Lode Complex"
                  value={newMineName}
                  onChange={(e) => setNewMineName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Primary Commodity</span>
                <select
                  value={newCommodity}
                  onChange={(e) => setNewCommodity(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-amber-300"
                >
                  <option value="Gold (Au)">Gold (Au)</option>
                  <option value="Copper (Cu)">Copper (Cu)</option>
                  <option value="Silver (Ag)">Silver (Ag)</option>
                  <option value="Zinc (Zn)">Zinc (Zn)</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE NEW STOPE MODAL */}
      {showNewStopeModal && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleCreateStope} className="bg-slate-900 border border-amber-500 rounded-2xl p-5 max-w-md w-full space-y-4 font-mono text-xs">
            <h3 className="font-bold text-sm text-amber-300">Create Underground Stope / Drift</h3>
            <div className="space-y-2">
              <label className="block">
                <span className="text-slate-400">Stope / Heading ID *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. HW-DRV-05"
                  value={newStopeDriftId}
                  onChange={(e) => setNewStopeDriftId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Mine Level (Elevation)</span>
                <input
                  type="text"
                  placeholder="e.g. Level 620 mRL"
                  value={newMineLevel}
                  onChange={(e) => setNewMineLevel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Mine Cut-Off Grade (g/t)</span>
                <input
                  type="number"
                  step="0.1"
                  value={newCutoffGrade}
                  onChange={(e) => setNewCutoffGrade(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-amber-300"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewStopeModal(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer"
              >
                Create Stope
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
