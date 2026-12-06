import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  MessageSquare,
  Mountain,
  Play,
  Ruler,
  Settings,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { OutcropGraphMappingModal } from './OutcropGraphMappingModal';
import { formatIndustryModeLabel, IndustryMode } from '../../types/tunnel';
import {
  exportCompleteEswaAppPackageToFile,
  GeologistUserProfile,
  importEswaUniversalPackageFromFile,
} from '../../engine/userCloudAndPackageEngine';
import {
  loadSurfaceMappingResumeState,
  MappingDomainType,
  SurfaceMappingSubType,
} from '../../engine/surfaceMappingEngine';
import { DataStorageTabId } from '../OverbreakAndProjectMemoryPanel';
import {
  EswaAppBackgroundWatermark,
  EswaTunnelLogo,
  playEswaWelcomeChime,
} from '../EswaBrandIdentity';
import { DeviceIdAndNotificationHeaderWidget } from '../DeviceIdReviewAndNotificationCenter';

export interface SurfaceMappingMainWindowProps {
  industryMode: IndustryMode;
  onChangeIndustryMode: (m: IndustryMode) => void;
  palette: {
    primaryHex: string;
    onBaseTextColor: string;
    buttonTextColor: string;
    accentIconColor: string;
    accentColorOnLight: string;
    isLightBg: boolean;
    accentHex: string;
  };
  activeGeologist?: GeologistUserProfile | null;
  isMasterSoftware?: boolean;
  onOpenAdminPortal?: () => void;
  pendingRequestCount?: number;
  responsive: {
    isMobile: boolean;
    isTouchDevice: boolean;
    isShortLandscape?: boolean;
    isCompactHeight?: boolean;
  };
  selectedSurfaceSubType: SurfaceMappingSubType;
  setSelectedSurfaceSubType: (v: SurfaceMappingSubType) => void;
  handleSwitchMappingDomain: (domain: MappingDomainType) => void;
  setActiveFieldWorkflowMode: (mode: 'field_mapping' | 'photo_mapping') => void;
  setResumeFieldAtLastStage: (v: boolean) => void;
  setIsFieldMappingModeOpen: (v: boolean) => void;
  setIsCoreLoggingOpen: (v: boolean) => void;
  handleOpenProjectMemoryModal: (tab: DataStorageTabId) => void;
  onOpenGlobalSettings: () => void;
  onOpenFeedback?: () => void;
  onOpenBlastCalculator?: () => void;
  onWorkspaceDataImported?: () => void;
}

const SURFACE_DOMAINS: Array<{ id: SurfaceMappingSubType; label: string }> = [
  { id: 'BENCH', label: 'Bench' },
  { id: 'TRENCH', label: 'Trench' },
  { id: 'SLOPE', label: 'Slope' },
  { id: 'ROCK_SURFACE', label: 'Outcrop' },
];

export const SurfaceMappingMainWindow: React.FC<SurfaceMappingMainWindowProps> = ({
  industryMode,
  onChangeIndustryMode,
  palette,
  activeGeologist,
  isMasterSoftware = false,
  onOpenAdminPortal,
  pendingRequestCount = 0,
  responsive,
  selectedSurfaceSubType,
  setSelectedSurfaceSubType,
  handleSwitchMappingDomain,
  setActiveFieldWorkflowMode,
  setResumeFieldAtLastStage,
  setIsFieldMappingModeOpen,
  setIsCoreLoggingOpen,
  handleOpenProjectMemoryModal,
  onOpenGlobalSettings,
  onOpenFeedback,
  onOpenBlastCalculator,
  onWorkspaceDataImported,
}) => {
  const surfaceResumeMeta = loadSurfaceMappingResumeState();
  const packageImportInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [isOutcropGraphModalOpen, setIsOutcropGraphModalOpen] = useState(false);
  const [storageNotice, setStorageNotice] = useState<{
    text: string;
    kind: 'success' | 'error';
  } | null>(null);

  const handleQuickImport = async (file: File) => {
    try {
      const summary = await importEswaUniversalPackageFromFile(file, importMode);
      onWorkspaceDataImported?.();
      setStorageNotice({ text: summary.message, kind: 'success' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to import data package.';
      setStorageNotice({ text: message, kind: 'error' });
    }
  };

  const handleQuickExport = () => {
    exportCompleteEswaAppPackageToFile(
      activeGeologist
        ? { email: activeGeologist.email, displayName: activeGeologist.name }
        : undefined
    );
    setStorageNotice({
      text: 'Exported complete ESWA Data Storage (.eswa.json) including Surface Mapping & Core Logging records.',
      kind: 'success',
    });
  };

  return (
    <main
      className="min-h-dvh h-dvh w-full flex flex-col items-center justify-center relative overflow-y-auto overflow-x-hidden no-scrollbar mouse-scrollable p-2 sm:p-4 select-none"
      style={{
        backgroundColor: palette.primaryHex,
        color: palette.onBaseTextColor,
      }}
    >
      <EswaAppBackgroundWatermark visible showLogoWatermark={true} />

      {/* Top-Left Mode Switcher: NATM | TBM | MINING | SURFACE MAPPING */}
      <div className="absolute top-3 left-3 sm:top-5 sm:left-6 flex items-center gap-2 z-20 max-w-[calc(100vw-24px)] overflow-x-auto no-scrollbar">
        <div className="flex items-center p-0.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 shadow-md">
          {(['NATM', 'TBM', 'MINING', 'SURFACE_MAPPING'] as IndustryMode[]).map((m) => {
            const isAct = industryMode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onChangeIndustryMode(m)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isAct ? 'font-black shadow-md' : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
                style={{
                  backgroundColor: isAct
                    ? m === 'NATM'
                      ? palette.primaryHex
                      : m === 'TBM'
                      ? '#06B6D4'
                      : m === 'MINING'
                      ? '#10B981'
                      : '#F59E0B'
                    : undefined,
                  color: isAct
                    ? m === 'NATM'
                      ? palette.buttonTextColor
                      : '#020617'
                    : undefined,
                }}
                title={
                  m === 'NATM'
                    ? 'NATM: New Austrian Tunnelling Method / Conventional D&B'
                    : m === 'TBM'
                    ? 'TBM: Shield Tunnel Boring Machine'
                    : m === 'MINING'
                    ? 'MINING: Underground Hardrock Mining Stope & Grade Control'
                    : 'SURFACE MAPPING: Bench, Trench, Slope, Outcrop & Core Logging'
                }
              >
                {formatIndustryModeLabel(m)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top-Right Header Controls */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-6 flex flex-wrap items-center justify-end gap-2 z-20">
        {!isMasterSoftware && (
          <DeviceIdAndNotificationHeaderWidget
            industryMode={industryMode}
            onlyAutoUpdate
          />
        )}

        {!isMasterSoftware && onOpenFeedback && (
          <button
            type="button"
            onClick={onOpenFeedback}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/95 border text-slate-800 shadow-sm transition-all cursor-pointer active:scale-95 hover:bg-stone-50 whitespace-nowrap shrink-0"
            style={{ borderColor: palette.primaryHex + '45' }}
            title="Send Feedback, Geological Suggestions, or Issue Report"
          >
            <MessageSquare
              className="w-4 h-4"
              style={{ color: palette.accentIconColor }}
            />
            <span className="font-semibold">Feedback</span>
          </button>
        )}

        {onOpenBlastCalculator && (
          <button
            type="button"
            onClick={onOpenBlastCalculator}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/95 border text-slate-800 shadow-sm transition-all cursor-pointer active:scale-95 hover:bg-stone-50 whitespace-nowrap shrink-0"
            style={{ borderColor: palette.primaryHex + '45' }}
            title="Open Standalone Next-Blast Clearance & Stand-Up Time Calculator"
          >
            <Calculator
              className="w-4 h-4"
              style={{ color: palette.accentIconColor }}
            />
            <span className="font-semibold">Blast Calc</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenGlobalSettings}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/95 border text-slate-800 shadow-sm transition-all cursor-pointer active:scale-95 hover:bg-stone-50 whitespace-nowrap shrink-0"
          style={{ borderColor: palette.primaryHex + '45' }}
          title="Open Settings (Device ID, Offline Preferences, Theme Colors & Geologist Profiles)"
        >
          <Settings
            className="w-4 h-4 hover:rotate-90 transition-transform duration-300"
            style={{ color: palette.accentIconColor }}
          />
          <span className="font-semibold">Settings</span>
        </button>

        {isMasterSoftware && onOpenAdminPortal && (
          <button
            type="button"
            onClick={onOpenAdminPortal}
            className="flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-semibold rounded-lg border bg-white/95 text-stone-900 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: palette.primaryHex + '50' }}
            title="Open Software Access Control (Master Admin)"
          >
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: palette.accentIconColor }} />
            <span>Software Access Control</span>
            {pendingRequestCount > 0 && (
              <span
                className="ml-1 px-1.5 py-0.2 rounded-full font-bold text-[10px]"
                style={{ backgroundColor: palette.primaryHex, color: palette.buttonTextColor }}
              >
                {pendingRequestCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Center Content */}
      <div className="relative z-10 w-full max-w-[650px] my-auto shrink-0 flex flex-col items-center text-center justify-center p-2 sm:p-3 gap-3 sm:gap-4 eswa-stage-transition">
        <div
          onClick={() => playEswaWelcomeChime(true)}
          className="cursor-pointer transition-transform hover:scale-[1.02] flex flex-col items-center"
          title="Click to replay ESWA Welcome Chime"
        >
          <EswaTunnelLogo
            size={responsive.isShortLandscape ? 'lg' : responsive.isCompactHeight ? 'xl' : '2xl'}
            variant="emblem"
            animated
            showBadge={false}
            isMasterEdition={false}
          />
        </div>

        <div className="w-full space-y-2.5">
          {/* 1. Surface Mapping (Bench, Trench, Slope, Outcrop) */}
          <div
            className="w-full bg-white/95 rounded-xl border-2 shadow-[0_8px_20px_-4px_rgba(0,0,0,0.18)] p-3 space-y-2.5 transition-colors"
            style={{ borderColor: palette.primaryHex }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 text-left">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    backgroundColor: palette.primaryHex + '20',
                    color: palette.accentIconColor,
                  }}
                >
                  <Mountain className="w-4 h-4 shrink-0" />
                </span>
                <span className="text-black font-extrabold text-sm sm:text-base">
                  Surface Mapping
                </span>
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                {selectedSurfaceSubType === 'ROCK_SURFACE' && (
                  <button
                    type="button"
                    onClick={() => setIsOutcropGraphModalOpen(true)}
                    className="px-2.5 py-1.5 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white shadow-sm border border-purple-400 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                    title="Open Outcrop Geological Graph Sheet (1 cm scale, boundary polygon & Cam Loch legend)"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Graph Sheet</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleSwitchMappingDomain(selectedSurfaceSubType);
                    setActiveFieldWorkflowMode('field_mapping');
                    setResumeFieldAtLastStage(false);
                    setIsFieldMappingModeOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="Open Surface Mapping (Start Fresh)"
                >
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSwitchMappingDomain(selectedSurfaceSubType);
                    setActiveFieldWorkflowMode('field_mapping');
                    setResumeFieldAtLastStage(true);
                    setIsFieldMappingModeOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.28)] transition-all cursor-pointer border-2 shrink-0 active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: palette.isLightBg ? '#0F172A' : '#FFFFFF',
                    borderColor: palette.accentHex,
                    color: palette.isLightBg ? '#FFFFFF' : '#000000',
                  }}
                  title={
                    surfaceResumeMeta
                      ? `Resume Surface Mapping (${surfaceResumeMeta.stage || 'Active Session'})`
                      : 'Resume Last Active Surface Mapping Session'
                  }
                >
                  <Play
                    className="w-3.5 h-3.5 shrink-0"
                    style={{
                      color: palette.isLightBg ? palette.accentHex : palette.primaryHex,
                      fill: palette.isLightBg ? palette.accentHex : palette.primaryHex,
                    }}
                  />
                  <span>Resume</span>
                </button>
              </div>
            </div>

            {/* Domain Selector */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-200">
              <span className="text-[11px] font-semibold text-stone-600 whitespace-nowrap">
                Surface Type
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-stone-100 rounded-lg border border-stone-200 overflow-x-auto no-scrollbar">
                {SURFACE_DOMAINS.map((dom) => {
                  const active = selectedSurfaceSubType === dom.id;
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() => {
                        setSelectedSurfaceSubType(dom.id);
                        handleSwitchMappingDomain(dom.id);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-stone-900 text-white shadow-xs'
                          : 'text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {dom.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Outcrop Graph Sheet Quick Banner when Outcrop is selected */}
            {selectedSurfaceSubType === 'ROCK_SURFACE' && (
              <div className="pt-2 border-t border-purple-200/80 flex items-center justify-between gap-2 text-left bg-purple-50/80 p-2.5 rounded-xl border border-purple-200">
                <div className="min-w-0">
                  <div className="text-xs font-black text-purple-900 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>Outcrop Graph Sheet (Cam Loch Standard)</span>
                  </div>
                  <div className="text-[10.5px] text-purple-700 font-medium truncate">
                    1 cm Grid Scale · Boundary Polygon Tool · Stacked Right Legend &amp; Bottom-Right Title Block
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOutcropGraphModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-black bg-purple-600 hover:bg-purple-500 text-white shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
                >
                  Launch Graph Sheet
                </button>
              </div>
            )}
          </div>

          {/* 2. Geological & Geotechnical Core Logging */}
          <div
            className="w-full bg-white/95 rounded-xl border-2 shadow-[0_8px_20px_-4px_rgba(0,0,0,0.18)] p-3 transition-colors"
            style={{ borderColor: palette.primaryHex }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 text-left min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    backgroundColor: palette.primaryHex + '25',
                    color: palette.accentIconColor,
                  }}
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                </span>
                <span className="text-black font-extrabold text-sm sm:text-base tracking-tight truncate">
                  Geological &amp; Geotechnical Core Logging
                </span>
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCoreLoggingOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="Open Core Logging Workspace"
                >
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCoreLoggingOpen(true)}
                  className="px-3 py-1.5 rounded-lg font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.28)] transition-all cursor-pointer border-2 shrink-0 active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: palette.isLightBg ? '#0F172A' : '#FFFFFF',
                    borderColor: palette.accentHex,
                    color: palette.isLightBg ? '#FFFFFF' : '#000000',
                  }}
                  title="Resume Active Core Logging Borehole"
                >
                  <Play
                    className="w-3.5 h-3.5 shrink-0"
                    style={{
                      color: palette.isLightBg ? palette.accentHex : palette.primaryHex,
                      fill: palette.isLightBg ? palette.accentHex : palette.primaryHex,
                    }}
                  />
                  <span>Resume</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Data Storage, Import & Export */}
          <div
            className="w-full bg-white/95 rounded-xl border-2 shadow-[0_8px_20px_-4px_rgba(0,0,0,0.18)] p-3 space-y-2.5 transition-colors"
            style={{ borderColor: palette.primaryHex }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleOpenProjectMemoryModal('field_data')}
                className="flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
                title="Open Data Storage & Vault Browser"
              >
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    backgroundColor: palette.primaryHex + '20',
                    color: palette.accentIconColor,
                  }}
                >
                  <Database className="w-4 h-4 shrink-0" />
                </span>
                <span className="text-black font-extrabold text-sm sm:text-base group-hover:underline truncate">
                  Data Storage, Import &amp; Export
                </span>
                <ArrowRight
                  className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-1"
                  style={{ color: palette.accentIconColor }}
                />
              </button>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <div className="flex items-center bg-stone-100 border border-stone-300 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                      importMode === 'merge'
                        ? 'bg-emerald-600 text-white'
                        : 'text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Merge
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                      importMode === 'replace'
                        ? 'bg-amber-600 text-white'
                        : 'text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Replace
                  </button>
                </div>

                <input
                  ref={packageImportInputRef}
                  type="file"
                  accept=".json,.eswa.json,.akash.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleQuickImport(f);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => packageImportInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="Import ESWA Data Storage Backup (.eswa.json)"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>Import</span>
                </button>

                <button
                  type="button"
                  onClick={handleQuickExport}
                  className="px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 bg-stone-900 hover:bg-stone-800 text-white transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="Export Complete Data Storage Package (.eswa.json)"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Export</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenProjectMemoryModal('field_data')}
                  className="px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="Open Full Data Storage Vault Manager"
                >
                  <span>Open Vault</span>
                </button>
              </div>
            </div>

            {storageNotice && (
              <div
                className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-semibold flex items-center justify-between gap-2 ${
                  storageNotice.kind === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{storageNotice.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setStorageNotice(null)}
                  className="text-xs font-bold px-1 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <OutcropGraphMappingModal
        isOpen={isOutcropGraphModalOpen}
        onClose={() => setIsOutcropGraphModalOpen(false)}
      />
    </main>
  );
};
