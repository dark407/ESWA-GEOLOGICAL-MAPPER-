import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ContinuousTunnelStripDataset } from '../engine/continuous3DStripEngine';
import {
  AdvanceJointPlane,
  AdvanceStretchAnalysisState,
  AdvanceTunnelBranch,
  AlignmentSegment,
  BendMode,
  buildMultiTunnelNetwork,
  createInitialAdvanceAnalysisState,
  evaluateNetworkJoints,
  formatAnchorLabel,
  formatStatusLabel,
  JOINT_COLOR_PALETTE,
  JointAnchorPoint,
  makeId,
  normalizeAzimuth,
  TUNNEL_BRANCH_COLORS,
} from '../engine/advanceTunnelStretchEngine';
import { AdvanceStretch3DViewport, PickedTunnelPoint } from './AdvanceStretch3DViewport';
import { AdvanceStretch2DView } from './AdvanceStretch2DView';
import { AdvanceStretchA3ReportModal } from './AdvanceStretchA3ReportModal';

export interface AdvanceStretchAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset: ContinuousTunnelStripDataset;
  onSaveDataset: (updated: ContinuousTunnelStripDataset) => void;
}

const ANCHOR_OPTIONS: Array<{ value: JointAnchorPoint; label: string }> = [
  { value: 'AXIS', label: 'Centerline Axis' },
  { value: 'CROWN', label: 'Crown' },
  { value: 'INVERT', label: 'Invert' },
  { value: 'LEFT_WALL', label: 'Left Wall' },
  { value: 'RIGHT_WALL', label: 'Right Wall' },
];

const SHAPE_OPTIONS = [
  { value: 'horseshoe', label: 'Horseshoe' },
  { value: 'circular', label: 'Circular' },
  { value: 'd_shaped', label: 'D-Shaped' },
  { value: 'arch', label: 'Arch' },
  { value: 'rectangular', label: 'Rectangular / Box' },
];

export const AdvanceStretchAnalysisModal: React.FC<AdvanceStretchAnalysisModalProps> = ({
  isOpen,
  onClose,
  dataset,
  onSaveDataset,
}) => {
  const [state, setState] = useState<AdvanceStretchAnalysisState>(() =>
    dataset.advanceStretchAnalysis
      ? dataset.advanceStretchAnalysis
      : createInitialAdvanceAnalysisState(dataset)
  );

  // Re-hydrate if switching datasets while closed
  useEffect(() => {
    if (isOpen) {
      setState(
        dataset.advanceStretchAnalysis && dataset.advanceStretchAnalysis.tunnels?.length > 0
          ? dataset.advanceStretchAnalysis
          : createInitialAdvanceAnalysisState(dataset)
      );
    }
  }, [isOpen, dataset.id]);

  const [viewTab, setViewTab] = useState<'3D' | '2D'>('3D');
  const [railTab, setRailTab] = useState<'TUNNELS' | 'JOINTS' | 'LIST'>('TUNNELS');
  const [isReportOpen, setIsReportOpen] = useState(false);

  const [activeTunnelId, setActiveTunnelId] = useState<string>(
    () => state.tunnels[0]?.id || 'tunnel-main'
  );
  const [focusedJointId, setFocusedJointId] = useState<string | null>(null);
  const [pickedPoint, setPickedPoint] = useState<PickedTunnelPoint | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Keep active tunnel valid
  useEffect(() => {
    if (!state.tunnels.some((t) => t.id === activeTunnelId) && state.tunnels[0]) {
      setActiveTunnelId(state.tunnels[0].id);
    }
  }, [state.tunnels, activeTunnelId]);

  // Persist helper
  const commitState = (next: AdvanceStretchAnalysisState) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setState(stamped);
    onSaveDataset({
      ...dataset,
      advanceStretchAnalysis: stamped,
      updatedAt: stamped.updatedAt,
    });
  };

  // Joint entry / edit draft state
  const [editingJointId, setEditingJointId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState<string>(() => `J${state.joints.length + 1}`);
  const [draftSet, setDraftSet] = useState<string>('J1');
  const [draftHostId, setDraftHostId] = useState<string>(() => state.tunnels[0]?.id || 'tunnel-main');
  const [draftCh, setDraftCh] = useState<string>(() => {
    const t = state.tunnels[0];
    return t ? String(Math.round(t.currentFaceRd * 10) / 10) : '20';
  });
  const [draftDip, setDraftDip] = useState<string>('55');
  const [draftDipDir, setDraftDipDir] = useState<string>('180');
  const [draftAnchor, setDraftAnchor] = useState<JointAnchorPoint>('CROWN');
  const [draftColor, setDraftColor] = useState<string>(
    () => JOINT_COLOR_PALETTE[state.joints.length % JOINT_COLOR_PALETTE.length]
  );
  const [draftExtend, setDraftExtend] = useState<boolean>(true);
  const [draftTargets, setDraftTargets] = useState<string[]>([]);
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [showDraftPreview, setShowDraftPreview] = useState<boolean>(true);

  useEffect(() => {
    if (!state.tunnels.some((t) => t.id === draftHostId) && state.tunnels[0]) {
      setDraftHostId(state.tunnels[0].id);
    }
  }, [state.tunnels, draftHostId]);

  // Built 3D network & evaluated intersections
  const network = useMemo(() => buildMultiTunnelNetwork(state.tunnels, 0.5), [state.tunnels]);
  const evaluatedJoints = useMemo(
    () => evaluateNetworkJoints(network, state.joints),
    [network, state.joints]
  );

  const activeTunnel = state.tunnels.find((t) => t.id === activeTunnelId) || state.tunnels[0];
  const activeBuilt = network.find((b) => b.branch.id === activeTunnel?.id) || network[0];

  // Live draft joint evaluation
  const draftJointObj = useMemo<AdvanceJointPlane | null>(() => {
    if (railTab !== 'JOINTS' || !showDraftPreview || network.length === 0) return null;
    const ch = parseFloat(draftCh);
    const dip = parseFloat(draftDip);
    const dd = parseFloat(draftDipDir);
    if (!Number.isFinite(ch) || !Number.isFinite(dip) || !Number.isFinite(dd)) return null;
    const activePicked =
      pickedPoint && pickedPoint.tunnelId === (draftHostId || network[0].branch.id)
        ? pickedPoint
        : null;
    return {
      id: '__draft__',
      label: draftLabel.trim() || `J${state.joints.length + 1}`,
      jointSet: draftSet.trim() || 'J1',
      hostTunnelId: draftHostId || network[0].branch.id,
      chainageRd: ch,
      dipDeg: Math.max(0, Math.min(90, dip)),
      dipDirectionDeg: normalizeAzimuth(dd),
      anchorPoint: draftAnchor,
      customAnchorWorldPos: activePicked ? activePicked.worldPos : undefined,
      customAnchorLabel: activePicked
        ? `Picked ${activePicked.zone.replace('_', ' ')} (u=${activePicked.uPerimeter.toFixed(1)}m)`
        : undefined,
      extendToOtherTunnels: draftExtend,
      targetTunnelIds: draftTargets,
      color: draftColor,
      notes: draftNotes,
      visible: true,
    };
  }, [
    railTab,
    showDraftPreview,
    network,
    draftCh,
    draftDip,
    draftDipDir,
    draftLabel,
    draftSet,
    draftHostId,
    draftAnchor,
    draftExtend,
    draftTargets,
    draftColor,
    draftNotes,
    pickedPoint,
    state.joints.length,
  ]);

  const draftJointEval = useMemo(() => {
    if (!draftJointObj) return null;
    return evaluateNetworkJoints(network, [draftJointObj])[0] || null;
  }, [network, draftJointObj]);

  if (!isOpen) return null;

  // Tunnel CRUD helpers
  const updateTunnel = (tunnelId: string, updater: (t: AdvanceTunnelBranch) => AdvanceTunnelBranch) => {
    commitState({
      ...state,
      tunnels: state.tunnels.map((t) => (t.id === tunnelId ? updater(t) : t)),
    });
  };

  const handleAddBranchTunnel = () => {
    const main = state.tunnels[0];
    const branchNum = state.tunnels.length;
    const newId = makeId('branch');
    const parentBuilt = network.find((b) => b.branch.id === (activeTunnel?.id || main.id)) || network[0];
    const attachRd = Math.round(((parentBuilt.startRd + parentBuilt.endRd) / 2) * 10) / 10;
    const parentAz = parentBuilt.branch.segments[0]?.azimuthDeg ?? 45;
    const branchAz = normalizeAzimuth(parentAz + 90);

    const newBranch: AdvanceTunnelBranch = {
      id: newId,
      name: `Cross-Passage ${branchNum}`,
      role: 'BRANCH',
      shape: main.shape,
      widthM: Math.max(3, Math.round(main.widthM * 0.75 * 10) / 10),
      heightM: Math.max(3, Math.round(main.heightM * 0.78 * 10) / 10),
      archHeightM: Math.min(main.widthM * 0.375, main.heightM * 0.45),
      currentFaceRd: 20,
      color: TUNNEL_BRANCH_COLORS[branchNum % TUNNEL_BRANCH_COLORS.length],
      visible: true,
      attachment: {
        mode: 'PARENT',
        parentTunnelId: parentBuilt.branch.id,
        parentRd: attachRd,
        lateralOffsetM: parentBuilt.section.widthM / 2,
        verticalOffsetM: 0,
        originE: 0,
        originN: 0,
        originZ: 0,
      },
      segments: [
        {
          id: makeId('seg'),
          label: 'Drive 1',
          fromRd: 0,
          toRd: 45,
          azimuthDeg: branchAz,
          inclinationDeg: 0,
          bendModeFromPrev: 'SMOOTH',
          transitionLengthM: 10,
        },
      ],
    };

    commitState({ ...state, tunnels: [...state.tunnels, newBranch] });
    setActiveTunnelId(newId);
    setStatusNotice(`Added "${newBranch.name}" attached to ${parentBuilt.branch.name} at Ch ${attachRd}m.`);
  };

  const handleDeleteTunnel = (tunnelId: string) => {
    if (state.tunnels.length <= 1) return;
    const target = state.tunnels.find((t) => t.id === tunnelId);
    if (!target || target.role === 'MAIN') return;
    const remaining = state.tunnels.filter((t) => t.id !== tunnelId);
    const fallbackId = remaining[0].id;
    commitState({
      ...state,
      tunnels: remaining.map((t) =>
        t.attachment.parentTunnelId === tunnelId
          ? { ...t, attachment: { ...t.attachment, parentTunnelId: fallbackId } }
          : t
      ),
      joints: state.joints.map((j) => ({
        ...j,
        hostTunnelId: j.hostTunnelId === tunnelId ? fallbackId : j.hostTunnelId,
        targetTunnelIds: j.targetTunnelIds.filter((id) => id !== tunnelId),
      })),
    });
    setActiveTunnelId(fallbackId);
    setStatusNotice(`Removed "${target.name}".`);
  };

  const handleAddSegment = (tunnel: AdvanceTunnelBranch) => {
    const last = tunnel.segments[tunnel.segments.length - 1];
    const startRd = last ? last.toRd : 0;
    const endRd = startRd + 40;
    const nextAz = last ? normalizeAzimuth(last.azimuthDeg + 30) : 45;
    const newSeg: AlignmentSegment = {
      id: makeId('seg'),
      label: `Drive ${tunnel.segments.length + 1}`,
      fromRd: startRd,
      toRd: endRd,
      azimuthDeg: nextAz,
      inclinationDeg: last ? last.inclinationDeg : 0,
      bendModeFromPrev: 'SMOOTH',
      transitionLengthM: 12,
    };
    updateTunnel(tunnel.id, (t) => ({ ...t, segments: [...t.segments, newSeg] }));
    setStatusNotice(`Added ${newSeg.label} (Ch ${startRd}–${endRd}m) — choose Sharp Miter or Smooth Arc bend.`);
  };

  const handleUpdateSegment = (
    tunnelId: string,
    segId: string,
    patch: Partial<AlignmentSegment>
  ) => {
    updateTunnel(tunnelId, (t) => ({
      ...t,
      segments: t.segments.map((s) => (s.id === segId ? { ...s, ...patch } : s)),
    }));
  };

  const handleRemoveSegment = (tunnelId: string, segId: string) => {
    updateTunnel(tunnelId, (t) => {
      if (t.segments.length <= 1) return t;
      return { ...t, segments: t.segments.filter((s) => s.id !== segId) };
    });
  };

  const handlePickTunnelPoint = (pt: PickedTunnelPoint) => {
    setPickedPoint(pt);
    setDraftHostId(pt.tunnelId);
    setActiveTunnelId(pt.tunnelId);
    setDraftCh(pt.rd.toFixed(2));
    setDraftAnchor(pt.suggestedAnchor);
    setRailTab('JOINTS');
    setStatusNotice(
      `Picked ${pt.tunnelName} · RD ${pt.rd.toFixed(2)}m · ${pt.zone.replace('_', ' ')} (E ${pt.worldPos.x.toFixed(1)}, N ${pt.worldPos.y.toFixed(1)}, Z ${pt.worldPos.z.toFixed(1)}m)`
    );
  };

  // Joint commit / OK & Add Next
  const handleCommitJoint = () => {
    const ch = parseFloat(draftCh);
    const dip = parseFloat(draftDip);
    const dd = parseFloat(draftDipDir);
    if (!Number.isFinite(ch) || !Number.isFinite(dip) || !Number.isFinite(dd)) {
      setStatusNotice('Enter valid numeric Chainage, Dip, and Dip Direction.');
      return;
    }

    const hostId = draftHostId || state.tunnels[0].id;
    const activePicked = pickedPoint && pickedPoint.tunnelId === hostId ? pickedPoint : null;
    const newJoint: AdvanceJointPlane = {
      id: editingJointId || makeId('joint'),
      label: draftLabel.trim() || `J${state.joints.length + 1}`,
      jointSet: draftSet.trim() || 'J1',
      hostTunnelId: hostId,
      chainageRd: ch,
      dipDeg: Math.max(0, Math.min(90, dip)),
      dipDirectionDeg: normalizeAzimuth(dd),
      anchorPoint: draftAnchor,
      customAnchorWorldPos: activePicked ? activePicked.worldPos : undefined,
      customAnchorLabel: activePicked
        ? `Picked ${activePicked.zone.replace('_', ' ')} (u=${activePicked.uPerimeter.toFixed(1)}m)`
        : undefined,
      extendToOtherTunnels: draftExtend,
      targetTunnelIds: draftExtend ? draftTargets : [],
      color: draftColor,
      notes: draftNotes.trim(),
      visible: true,
    };

    const nextJoints = editingJointId
      ? state.joints.map((j) => (j.id === editingJointId ? newJoint : j))
      : [...state.joints, newJoint];

    commitState({
      ...state,
      joints: nextJoints,
      selectedSolvedJointId: newJoint.id,
    });

    setFocusedJointId(newJoint.id);
    setPickedPoint(null);
    setStatusNotice(
      editingJointId
        ? `Updated ${newJoint.label} (${newJoint.dipDeg}°/${newJoint.dipDirectionDeg}°).`
        : `Plotted ${newJoint.label} (${newJoint.dipDeg}°/${newJoint.dipDirectionDeg}°) — ready for next joint.`
    );

    // Prepare clean fields for next joint entry
    setEditingJointId(null);
    const nextIdx = nextJoints.length + 1;
    setDraftLabel(`J${nextIdx}`);
    setDraftColor(JOINT_COLOR_PALETTE[(nextIdx - 1) % JOINT_COLOR_PALETTE.length]);
    setDraftNotes('');
  };

  const handleEditJoint = (j: AdvanceJointPlane) => {
    setEditingJointId(j.id);
    setDraftLabel(j.label);
    setDraftSet(j.jointSet);
    setDraftHostId(j.hostTunnelId);
    setDraftCh(String(j.chainageRd));
    setDraftDip(String(j.dipDeg));
    setDraftDipDir(String(j.dipDirectionDeg));
    setDraftAnchor(j.anchorPoint);
    setDraftColor(j.color);
    setDraftExtend(j.extendToOtherTunnels);
    setDraftTargets(j.targetTunnelIds || []);
    setDraftNotes(j.notes || '');
    setPickedPoint(null);
    setRailTab('JOINTS');
    setFocusedJointId(j.id);
  };

  const handleDeleteJoint = (jointId: string) => {
    commitState({
      ...state,
      joints: state.joints.filter((j) => j.id !== jointId),
      selectedSolvedJointId:
        state.selectedSolvedJointId === jointId
          ? state.joints.find((j) => j.id !== jointId)?.id
          : state.selectedSolvedJointId,
    });
    if (focusedJointId === jointId) setFocusedJointId(null);
  };

  const otherTunnelsForHost = state.tunnels.filter((t) => t.id !== draftHostId);

  const toggleDraftTarget = (tid: string) => {
    setDraftTargets((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]
    );
  };

  return (
    <div className="fixed inset-0 z-[105] bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Workspace Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white leading-tight truncate">
              Advance Analyse — 3D Tunnel Stretch &amp; Joint Propagation
            </h1>
            <p className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
              {dataset.projectName || 'Active Tunnel'} · {activeTunnel?.shape || 'horseshoe'} {activeTunnel?.widthM.toFixed(1)}×{activeTunnel?.heightM.toFixed(1)}m · {state.tunnels.length} tunnel{state.tunnels.length === 1 ? '' : 's'} · {state.joints.length} joint{state.joints.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewTab('3D')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === '3D' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Stretch</span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab('2D')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === '2D' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2D Plan / Profile / Unrolled</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>A3 Report &amp; Formula Sheet</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Close Advance Analyse"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Engineering Rail */}
        <aside className="w-full lg:w-[410px] xl:w-[440px] bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col min-h-0 shrink-0 max-h-[48vh] lg:max-h-none">
          {/* Rail Section Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 shrink-0">
            <button
              type="button"
              onClick={() => setRailTab('TUNNELS')}
              className={`py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                railTab === 'TUNNELS'
                  ? 'border-sky-500 text-sky-300 bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              1. Tunnels &amp; Bends
            </button>
            <button
              type="button"
              onClick={() => setRailTab('JOINTS')}
              className={`py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                railTab === 'JOINTS'
                  ? 'border-sky-500 text-sky-300 bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              2. Plot Joint Plane
            </button>
            <button
              type="button"
              onClick={() => setRailTab('LIST')}
              className={`py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                railTab === 'LIST'
                  ? 'border-sky-500 text-sky-300 bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              3. Joints ({state.joints.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {statusNotice && (
              <div className="px-3 py-2 rounded-md bg-slate-950 border border-slate-700 text-[11px] text-sky-200 flex items-start justify-between gap-2">
                <span>{statusNotice}</span>
                <button
                  type="button"
                  onClick={() => setStatusNotice('')}
                  className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            {/* TAB 1: TUNNELS, INTERSECTING BRANCHES & ALIGNMENT SEGMENTS */}
            {railTab === 'TUNNELS' && activeTunnel && (
              <div className="space-y-3.5">
                {/* Tunnel Selector Strip */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">Tunnel Network</span>
                    <button
                      type="button"
                      onClick={handleAddBranchTunnel}
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-sky-300 cursor-pointer whitespace-nowrap"
                    >
                      <GitBranch className="w-3 h-3" />
                      <span>+ Intersecting Tunnel</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.tunnels.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTunnelId(t.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                          t.id === activeTunnel.id
                            ? 'bg-sky-600/20 border-sky-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: t.color }}
                        />
                        <span className="truncate max-w-[140px]">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Selected Tunnel Properties */}
                <div className="border-t border-slate-800 pt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={activeTunnel.name}
                      onChange={(e) =>
                        updateTunnel(activeTunnel.id, (t) => ({ ...t, name: e.target.value }))
                      }
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateTunnel(activeTunnel.id, (t) => ({ ...t, visible: !t.visible }))
                      }
                      title={activeTunnel.visible ? 'Hide tunnel' : 'Show tunnel'}
                      className="p-1.5 rounded-md bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    >
                      {activeTunnel.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    {activeTunnel.role === 'BRANCH' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTunnel(activeTunnel.id)}
                        title="Delete intersecting tunnel"
                        className="p-1.5 rounded-md bg-rose-950/60 text-rose-300 hover:bg-rose-900/70 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">Shape</span>
                      <select
                        value={activeTunnel.shape.toLowerCase()}
                        onChange={(e) =>
                          updateTunnel(activeTunnel.id, (t) => ({ ...t, shape: e.target.value }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-sky-400"
                      >
                        {SHAPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">Width (m)</span>
                      <input
                        type="number"
                        step="0.1"
                        min="1.2"
                        value={activeTunnel.widthM}
                        onChange={(e) =>
                          updateTunnel(activeTunnel.id, (t) => ({
                            ...t,
                            widthM: Math.max(1.2, parseFloat(e.target.value) || t.widthM),
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-sky-400"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">Height (m)</span>
                      <input
                        type="number"
                        step="0.1"
                        min="1.2"
                        value={activeTunnel.heightM}
                        onChange={(e) =>
                          updateTunnel(activeTunnel.id, (t) => ({
                            ...t,
                            heightM: Math.max(1.2, parseFloat(e.target.value) || t.heightM),
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-sky-400"
                      />
                    </label>
                  </div>

                  {/* Current Face Chainage */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-amber-300 font-semibold">Current Face Chainage (m)</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        Ch {activeBuilt?.startRd.toFixed(0)}–{activeBuilt?.endRd.toFixed(0)}m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={activeBuilt?.startRd ?? 0}
                        max={Math.max((activeBuilt?.startRd ?? 0) + 1, activeBuilt?.endRd ?? 100)}
                        step={0.5}
                        value={activeTunnel.currentFaceRd}
                        onChange={(e) =>
                          updateTunnel(activeTunnel.id, (t) => ({
                            ...t,
                            currentFaceRd: parseFloat(e.target.value),
                          }))
                        }
                        className="flex-1 accent-amber-500 cursor-pointer"
                      />
                      <input
                        type="number"
                        step="0.5"
                        value={activeTunnel.currentFaceRd}
                        onChange={(e) =>
                          updateTunnel(activeTunnel.id, (t) => ({
                            ...t,
                            currentFaceRd: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-20 bg-slate-950 border border-amber-500/50 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-amber-200 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Attachment Settings for Branch Tunnels */}
                  {activeTunnel.role === 'BRANCH' && (
                    <div className="border-t border-slate-800 pt-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-300">Junction / Origin</span>
                        <div className="flex bg-slate-950 border border-slate-800 rounded p-0.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateTunnel(activeTunnel.id, (t) => ({
                                ...t,
                                attachment: { ...t.attachment, mode: 'PARENT' },
                              }))
                            }
                            className={`px-2 py-0.5 rounded cursor-pointer ${
                              activeTunnel.attachment.mode === 'PARENT' ? 'bg-sky-600 text-white' : 'text-slate-400'
                            }`}
                          >
                            Attach to Tunnel
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTunnel(activeTunnel.id, (t) => ({
                                ...t,
                                attachment: { ...t.attachment, mode: 'ORIGIN' },
                              }))
                            }
                            className={`px-2 py-0.5 rounded cursor-pointer ${
                              activeTunnel.attachment.mode === 'ORIGIN' ? 'bg-sky-600 text-white' : 'text-slate-400'
                            }`}
                          >
                            Custom E,N,Z
                          </button>
                        </div>
                      </div>

                      {activeTunnel.attachment.mode === 'PARENT' ? (
                        <div className="grid grid-cols-2 gap-2">
                          <label className="col-span-2 space-y-0.5">
                            <span className="text-[10px] text-slate-400">Parent Tunnel</span>
                            <select
                              value={activeTunnel.attachment.parentTunnelId || state.tunnels[0].id}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, parentTunnelId: e.target.value },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white"
                            >
                              {state.tunnels
                                .filter((other) => other.id !== activeTunnel.id)
                                .map((other) => (
                                  <option key={other.id} value={other.id}>{other.name}</option>
                                ))}
                            </select>
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-slate-400">Parent Ch (m)</span>
                            <input
                              type="number"
                              step="0.5"
                              value={activeTunnel.attachment.parentRd ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, parentRd: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-slate-400">Side Offset (m, +R/−L)</span>
                            <input
                              type="number"
                              step="0.5"
                              value={activeTunnel.attachment.lateralOffsetM ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, lateralOffsetM: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                          <label className="col-span-2 space-y-0.5">
                            <span className="text-[10px] text-slate-400">Vertical Offset (m, +Up/−Down)</span>
                            <input
                              type="number"
                              step="0.5"
                              value={activeTunnel.attachment.verticalOffsetM ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, verticalOffsetM: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-slate-400">Origin E (m)</span>
                            <input
                              type="number"
                              step="1"
                              value={activeTunnel.attachment.originE ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, originE: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-slate-400">Origin N (m)</span>
                            <input
                              type="number"
                              step="1"
                              value={activeTunnel.attachment.originN ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, originN: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-slate-400">Origin Z (m)</span>
                            <input
                              type="number"
                              step="1"
                              value={activeTunnel.attachment.originZ ?? 0}
                              onChange={(e) =>
                                updateTunnel(activeTunnel.id, (t) => ({
                                  ...t,
                                  attachment: { ...t.attachment, originZ: parseFloat(e.target.value) || 0 },
                                }))
                              }
                              className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-white"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Drive Segments & Per-Bend Sharp/Smooth Choice */}
                <div className="border-t border-slate-800 pt-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Drive Segments &amp; Bends
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddSegment(activeTunnel)}
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-[11px] font-semibold text-sky-300 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Bend / Drive</span>
                    </button>
                  </div>

                  {activeTunnel.segments.map((seg, idx) => {
                    const bend = activeBuilt?.bends.find((b) => b.segmentIndex === idx);
                    return (
                      <div key={seg.id} className="space-y-1.5">
                        {/* Per-Bend Sharp Miter vs Smooth Circular Arc Selector */}
                        {idx > 0 && (
                          <div className="px-2.5 py-2 rounded-md bg-slate-950 border border-slate-800 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold text-slate-300">
                                Bend {idx} Transition
                                {bend ? ` (Δψ ${bend.deflectionAngleDeg.toFixed(1)}°)` : ''}
                              </span>
                              <div className="flex bg-slate-900 border border-slate-700 rounded p-0.5 text-[10px]">
                                {(['SHARP', 'SMOOTH'] as BendMode[]).map((mode) => (
                                  <button
                                    key={mode}
                                    type="button"
                                    onClick={() =>
                                      handleUpdateSegment(activeTunnel.id, seg.id, {
                                        bendModeFromPrev: mode,
                                      })
                                    }
                                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                      seg.bendModeFromPrev === mode
                                        ? mode === 'SHARP'
                                          ? 'bg-orange-500 text-slate-950'
                                          : 'bg-cyan-500 text-slate-950'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {mode === 'SHARP' ? 'Sharp' : 'Smooth'}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {seg.bendModeFromPrev === 'SMOOTH' && (
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <label className="flex items-center gap-1.5 text-slate-400">
                                  <span>Arc Length (m)</span>
                                  <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={seg.transitionLengthM}
                                    onChange={(e) =>
                                      handleUpdateSegment(activeTunnel.id, seg.id, {
                                        transitionLengthM: Math.max(0.5, parseFloat(e.target.value) || 0),
                                      })
                                    }
                                    className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 font-mono tabular-nums text-cyan-200"
                                  />
                                </label>
                                {bend?.radiusM && (
                                  <span className="font-mono text-cyan-300 tabular-nums">
                                    R = {bend.radiusM.toFixed(1)}m
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="p-2.5 rounded-md bg-slate-950/70 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={seg.label}
                              onChange={(e) =>
                                handleUpdateSegment(activeTunnel.id, seg.id, { label: e.target.value })
                              }
                              className="bg-transparent text-xs font-semibold text-white focus:outline-none border-b border-transparent focus:border-sky-400 w-28"
                            />
                            {activeTunnel.segments.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSegment(activeTunnel.id, seg.id)}
                                className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                title="Remove drive segment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-0.5">
                              <span className="text-[10px] text-slate-400">From Ch (m)</span>
                              <input
                                type="number"
                                step="1"
                                value={seg.fromRd}
                                onChange={(e) =>
                                  handleUpdateSegment(activeTunnel.id, seg.id, {
                                    fromRd: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono tabular-nums text-white"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="text-[10px] text-slate-400">To Ch (m)</span>
                              <input
                                type="number"
                                step="1"
                                value={seg.toRd}
                                onChange={(e) =>
                                  handleUpdateSegment(activeTunnel.id, seg.id, {
                                    toRd: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono tabular-nums text-white"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="text-[10px] text-slate-400">Drive Direction (°)</span>
                              <input
                                type="number"
                                step="1"
                                min="0"
                                max="360"
                                value={seg.azimuthDeg}
                                onChange={(e) =>
                                  handleUpdateSegment(activeTunnel.id, seg.id, {
                                    azimuthDeg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono tabular-nums text-white"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="text-[10px] text-slate-400">Inclination (° +up/−dn)</span>
                              <input
                                type="number"
                                step="0.5"
                                min="-85"
                                max="85"
                                value={seg.inclinationDeg}
                                onChange={(e) =>
                                  handleUpdateSegment(activeTunnel.id, seg.id, {
                                    inclinationDeg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono tabular-nums text-white"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {activeBuilt?.warnings.map((w, i) => (
                    <p key={i} className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-800/50 rounded px-2.5 py-1.5">
                      {w}
                    </p>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      setRailTab('JOINTS');
                      setStatusNotice(`3D stretch ready (${state.tunnels.length} tunnel${state.tunnels.length === 1 ? '' : 's'}). Now enter joint plane dip & direction.`);
                    }}
                    className="w-full py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Build 3D Stretch &amp; Plot Joints →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: PLOT JOINT PLANE */}
            {railTab === 'JOINTS' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    {editingJointId ? `Edit Joint ${draftLabel}` : 'Plot New Joint Plane'}
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDraftPreview}
                      onChange={(e) => setShowDraftPreview(e.target.checked)}
                      className="accent-sky-500"
                    />
                    <span>Live Preview</span>
                  </label>
                </div>

                {pickedPoint && (
                  <div className="px-2.5 py-2 rounded-md bg-rose-950/60 border border-rose-500/50 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-rose-200 truncate">
                        3D Point Locked · {pickedPoint.tunnelName}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPickedPoint(null)}
                        className="text-[10px] font-semibold text-rose-200 hover:text-white underline cursor-pointer shrink-0"
                      >
                        Clear picked point
                      </button>
                    </div>
                    <div className="text-[10.5px] font-mono tabular-nums text-rose-100">
                      RD {pickedPoint.rd.toFixed(2)}m · {pickedPoint.zone.replace('_', ' ')} · u={pickedPoint.uPerimeter.toFixed(1)}m
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-rose-200/80">
                      E {pickedPoint.worldPos.x.toFixed(2)} · N {pickedPoint.worldPos.y.toFixed(2)} · Z {pickedPoint.worldPos.z.toFixed(2)}m
                    </div>
                  </div>
                )}

                {!pickedPoint && (
                  <div className="px-2.5 py-1.5 rounded-md bg-slate-950/80 border border-slate-800 text-[10.5px] text-slate-400">
                    Click any point on the 3D tunnel shell to inspect RD details and lock the exact joint plane location.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-2 space-y-0.5">
                    <span className="text-[10px] text-slate-400">Host Tunnel</span>
                    <select
                      value={draftHostId}
                      onChange={(e) => {
                        setDraftHostId(e.target.value);
                        setActiveTunnelId(e.target.value);
                        setPickedPoint(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs text-white"
                    >
                      {state.tunnels.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Joint ID / Label</span>
                    <input
                      type="text"
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-white"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Joint Set</span>
                    <input
                      type="text"
                      value={draftSet}
                      onChange={(e) => setDraftSet(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-white"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Observed Chainage (m)</span>
                    <input
                      type="number"
                      step="0.5"
                      value={draftCh}
                      onChange={(e) => {
                        setDraftCh(e.target.value);
                        setPickedPoint(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Anchor Point</span>
                    <select
                      value={draftAnchor}
                      onChange={(e) => {
                        setDraftAnchor(e.target.value as JointAnchorPoint);
                        setPickedPoint(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs text-white"
                    >
                      {ANCHOR_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Dip (° 0–90)</span>
                    <input
                      type="number"
                      min="0"
                      max="90"
                      step="1"
                      value={draftDip}
                      onChange={(e) => setDraftDip(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-slate-400">Dip Direction (° 0–360)</span>
                    <input
                      type="number"
                      min="0"
                      max="360"
                      step="1"
                      value={draftDipDir}
                      onChange={(e) => setDraftDipDir(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="text-[10px] text-slate-400">Plane Color</span>
                    <div className="flex items-center gap-1.5">
                      {JOINT_COLOR_PALETTE.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setDraftColor(col)}
                          className={`w-5 h-5 rounded cursor-pointer border-2 ${
                            draftColor === col ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </label>
                </div>

                {/* Extend to Intersecting Tunnels */}
                <div className="p-2.5 rounded-md bg-slate-950 border border-slate-800 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftExtend}
                      onChange={(e) => setDraftExtend(e.target.checked)}
                      className="accent-sky-500"
                    />
                    <span>Extend Plane to Intersecting Tunnels</span>
                  </label>
                  {draftExtend && otherTunnelsForHost.length > 0 && (
                    <div className="space-y-1 pl-5">
                      <div className="text-[10px] text-slate-400">
                        Leave all unchecked to extend across every intersecting tunnel:
                      </div>
                      {otherTunnelsForHost.map((ot) => (
                        <label key={ot.id} className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftTargets.includes(ot.id)}
                            onChange={() => toggleDraftTarget(ot.id)}
                            className="accent-sky-500"
                          />
                          <span>{ot.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {draftExtend && otherTunnelsForHost.length === 0 && (
                    <p className="text-[10px] text-slate-500 pl-5">
                      Add an intersecting tunnel in Tab 1 to project this plane across multiple tunnels.
                    </p>
                  )}
                </div>

                <label className="block space-y-0.5">
                  <span className="text-[10px] text-slate-400">Notes (optional)</span>
                  <input
                    type="text"
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="e.g. Wet clay-filled shear zone"
                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs text-white"
                  />
                </label>

                {/* Live Intersection Preview Readout */}
                {draftJointEval && (
                  <div className="rounded-md border border-slate-700 bg-slate-950 p-2.5 space-y-2">
                    <div className="text-[10.5px] font-semibold text-sky-300">
                      Live Propagation Readout (Before / After Current Face)
                    </div>
                    <div className="space-y-1.5">
                      {draftJointEval.crossings.map((c) => (
                        <div
                          key={c.tunnelId}
                          className="border-t border-slate-800 pt-1.5 text-[10.5px] font-mono tabular-nums space-y-0.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-sans font-semibold text-white">
                              {c.tunnelName} {c.isExtended ? '(Extended)' : '(Host)'}
                            </span>
                            <span className={c.status === 'MISSES' ? 'text-slate-500' : 'text-amber-300'}>
                              {formatStatusLabel(c.status)}
                            </span>
                          </div>
                          {c.entryRd !== null && c.exitRd !== null ? (
                            <div className="text-slate-300">
                              Ch {c.entryRd.toFixed(1)}→{c.exitRd.toFixed(1)}m · Before <b>{c.lengthBeforeFaceM.toFixed(2)}m</b> · After <b>{c.lengthAfterFaceM.toFixed(2)}m</b> · Total <b>{c.totalLengthM.toFixed(2)}m</b>
                            </div>
                          ) : (
                            <div className="text-slate-500">Does not intersect tunnel perimeter in this chainage range.</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCommitJoint}
                    className="flex-1 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {editingJointId ? 'Save Joint Changes' : 'OK & Add Next Joint'}
                  </button>
                  {editingJointId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingJointId(null);
                        setDraftLabel(`J${state.joints.length + 1}`);
                      }}
                      className="px-3 py-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: PLOTTED JOINTS LIST */}
            {railTab === 'LIST' && (
              <div className="space-y-2.5">
                {evaluatedJoints.length === 0 ? (
                  <div className="p-6 text-center space-y-2 border border-dashed border-slate-800 rounded-md">
                    <p className="text-xs text-slate-400">No joints plotted yet.</p>
                    <button
                      type="button"
                      onClick={() => setRailTab('JOINTS')}
                      className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Plot First Joint Plane
                    </button>
                  </div>
                ) : (
                  evaluatedJoints.map((je) => {
                    const isFocused = focusedJointId === je.joint.id;
                    const hc = je.hostCrossing;
                    return (
                      <div
                        key={je.joint.id}
                        onClick={() => setFocusedJointId(isFocused ? null : je.joint.id)}
                        className={`p-2.5 rounded-md border transition-colors cursor-pointer space-y-1.5 ${
                          isFocused
                            ? 'bg-slate-800/80 border-sky-500'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: je.joint.color }}
                            />
                            <span className="text-xs font-bold text-white truncate">
                              {je.joint.label} · {je.joint.dipDeg}°/{je.joint.dipDirectionDeg}°
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() =>
                                commitState({
                                  ...state,
                                  joints: state.joints.map((j) =>
                                    j.id === je.joint.id ? { ...j, visible: !j.visible } : j
                                  ),
                                })
                              }
                              className="p-1 text-slate-400 hover:text-white cursor-pointer"
                              title="Toggle visibility"
                            >
                              {je.joint.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditJoint(je.joint)}
                              className="p-1 text-slate-400 hover:text-sky-300 cursor-pointer"
                              title="Edit joint"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteJoint(je.joint.id)}
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                              title="Delete joint"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[10.5px] font-mono tabular-nums text-slate-400">
                          {hc?.hostTunnelName} @ Ch {je.joint.chainageRd.toFixed(1)}m ({je.joint.customAnchorLabel || formatAnchorLabel(je.joint.anchorPoint)})
                        </div>

                        {hc && (
                          <div className="text-[10.5px] font-mono tabular-nums text-slate-200">
                            {hc.entryRd !== null && hc.exitRd !== null
                              ? `Before ${hc.lengthBeforeFaceM.toFixed(2)}m · After ${hc.lengthAfterFaceM.toFixed(2)}m · Total ${hc.totalLengthM.toFixed(2)}m`
                              : 'Misses host stretch'}
                          </div>
                        )}

                        {je.extendedCrossings.length > 0 && (
                          <div className="pt-1 border-t border-slate-800 space-y-0.5 text-[10px] font-mono tabular-nums text-sky-300">
                            {je.extendedCrossings.map((ec) => (
                              <div key={ec.tunnelId}>
                                → {ec.tunnelName}:{' '}
                                {ec.entryRd !== null && ec.exitRd !== null
                                  ? `Ch ${ec.entryRd.toFixed(1)}–${ec.exitRd.toFixed(1)}m (${ec.totalLengthM.toFixed(2)}m)`
                                  : 'Misses branch'}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 min-h-0 relative">
          {viewTab === '3D' ? (
            <AdvanceStretch3DViewport
              network={network}
              evaluatedJoints={evaluatedJoints}
              draftJointEval={draftJointEval}
              focusedJointId={focusedJointId}
              activeTunnelId={activeTunnelId}
              pickedPoint={pickedPoint}
              onPickTunnelPoint={handlePickTunnelPoint}
              onSelectJoint={setFocusedJointId}
            />
          ) : (
            <AdvanceStretch2DView
              network={network}
              evaluatedJoints={evaluatedJoints}
              activeTunnelId={activeTunnelId}
              focusedJointId={focusedJointId}
              onSelectTunnel={setActiveTunnelId}
              onSelectJoint={setFocusedJointId}
            />
          )}
        </main>
      </div>

      {/* Printable A3 Report Modal */}
      <AdvanceStretchA3ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        projectName={dataset.projectName}
        clientName={dataset.clientName}
        contractorName={dataset.contractorName}
        network={network}
        evaluatedJoints={evaluatedJoints}
        initialSolvedJointId={focusedJointId || state.selectedSolvedJointId || state.joints[0]?.id}
      />
    </div>
  );
};
