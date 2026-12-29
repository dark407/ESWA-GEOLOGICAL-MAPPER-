import React, { useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import {
  BuiltTunnelBranch,
  formatAnchorLabel,
  formatStatusLabel,
  generateSolvedSumCalculation,
  JointCrossNetworkResult,
} from '../engine/advanceTunnelStretchEngine';
import {
  NetworkPlanSvg,
  TunnelProfileSvg,
  TunnelUnrolledStripSvg,
} from './AdvanceStretch2DView';

export interface AdvanceStretchA3ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  clientName: string;
  contractorName: string;
  network: BuiltTunnelBranch[];
  evaluatedJoints: JointCrossNetworkResult[];
  initialSolvedJointId?: string | null;
}

export const AdvanceStretchA3ReportModal: React.FC<AdvanceStretchA3ReportModalProps> = ({
  isOpen,
  onClose,
  projectName,
  clientName,
  contractorName,
  network,
  evaluatedJoints,
  initialSolvedJointId,
}) => {
  const [selectedSolvedId, setSelectedSolvedId] = useState<string>(
    initialSolvedJointId || evaluatedJoints[0]?.joint.id || ''
  );

  const activeSolvedJoint = useMemo(() => {
    return (
      evaluatedJoints.find((j) => j.joint.id === selectedSolvedId)?.joint ||
      evaluatedJoints[0]?.joint ||
      null
    );
  }, [evaluatedJoints, selectedSolvedId]);

  const solvedCalc = useMemo(() => {
    if (!activeSolvedJoint || network.length === 0) return null;
    return generateSolvedSumCalculation(activeSolvedJoint, network);
  }, [activeSolvedJoint, network]);

  if (!isOpen) return null;

  const mainTunnel = network.find((b) => b.branch.role === 'MAIN') || network[0];
  const branchTunnels = network.filter((b) => b.branch.id !== mainTunnel?.branch.id);
  const allCrossings = evaluatedJoints.flatMap((je) => je.crossings);
  const totalBends = network.reduce((acc, b) => acc + b.bends.length, 0);
  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handlePrint = () => {
    document.body.classList.add('print-a3-landscape');
    window.print();
    setTimeout(() => document.body.classList.remove('print-a3-landscape'), 500);
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/90 flex flex-col overflow-hidden">
      {/* Top Print Toolbar (hidden on print) */}
      <div className="print:hidden flex items-center justify-between gap-4 px-5 py-3 bg-slate-900 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-sm font-bold text-white whitespace-nowrap">
            Advance Analyse — Printable A3 Landscape Report
          </h2>
          <span className="text-xs text-slate-400 font-mono truncate">
            {2 + branchTunnels.length + 1} sheets · {network.length} tunnel{network.length === 1 ? '' : 's'} · {evaluatedJoints.length} joint{evaluatedJoints.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {evaluatedJoints.length > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <span>Solved Example:</span>
              <select
                value={activeSolvedJoint?.id || ''}
                onChange={(e) => setSelectedSolvedId(e.target.value)}
                className="bg-slate-950 border border-slate-700 text-slate-100 text-xs font-mono rounded-md px-2 py-1 focus:outline-none focus:border-sky-400"
              >
                {evaluatedJoints.map((je) => (
                  <option key={je.joint.id} value={je.joint.id}>
                    {je.joint.label} ({je.joint.dipDeg}°/{je.joint.dipDirectionDeg}°)
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save A3 PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Close Report Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A3 Sheet Preview Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-800/80 print:p-0 print:bg-white print:space-y-0">
        {/* SHEET 1: Full-Length Network Plan, Main Tunnel Profile & 2D Unrolled Strip */}
        {mainTunnel && (
          <article className="a3-landscape-page mx-auto bg-white text-slate-900 w-full max-w-[1380px] shadow-2xl border border-slate-300 p-5 space-y-3 print:shadow-none print:border-slate-800 print:break-after-page">
            <header className="border-2 border-slate-900 p-2.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold tracking-wide text-slate-600">
                  {projectName || 'UNDERGROUND TUNNEL PROJECT'} · {clientName || 'Engineering Geology'}
                </div>
                <h1 className="text-base font-extrabold text-slate-950">
                  Advance 3D Tunnel Stretch &amp; Joint Propagation Log — {mainTunnel.branch.name}
                </h1>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-right leading-relaxed text-slate-800">
                <div>
                  <strong>Shape:</strong> {mainTunnel.branch.shape.toUpperCase()} ({mainTunnel.branch.widthM.toFixed(2)}m × {mainTunnel.branch.heightM.toFixed(2)}m) · <strong>Perim:</strong> {mainTunnel.section.totalPerimeterM.toFixed(2)}m
                </div>
                <div>
                  <strong>Stretch:</strong> Ch {mainTunnel.startRd.toFixed(1)}–{mainTunnel.endRd.toFixed(1)}m · <strong>Face:</strong> Ch {mainTunnel.branch.currentFaceRd.toFixed(1)}m · <strong>Bends:</strong> {totalBends} · <strong>Branches:</strong> {branchTunnels.length} · <strong>Date:</strong> {todayStr}
                </div>
              </div>
            </header>

            <div className="border border-slate-400 rounded-sm overflow-hidden">
              <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-300 text-[11px] font-bold flex justify-between">
                <span>1A. Full-Network Plan View (Easting vs. Northing) — All Tunnels &amp; Extended Joint Strikes</span>
                <span className="font-mono font-normal text-slate-600">Solid = Host · Dashed = Extended</span>
              </div>
              <NetworkPlanSvg network={network} evaluatedJoints={evaluatedJoints} focusedJointId={null} printMode />
            </div>

            <div className="border border-slate-400 rounded-sm overflow-hidden">
              <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-300 text-[11px] font-bold">
                1B. Longitudinal Profile — {mainTunnel.branch.name} (Chainage vs. Elevation)
              </div>
              <TunnelProfileSvg built={mainTunnel} evaluatedJoints={evaluatedJoints} focusedJointId={null} printMode />
            </div>

            <div className="border border-slate-400 rounded-sm overflow-hidden">
              <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-300 text-[11px] font-bold">
                1C. Full-Length 2D Unrolled Strip Development (Left Wall – Crown – Right Wall – Invert)
              </div>
              <TunnelUnrolledStripSvg built={mainTunnel} evaluatedJoints={evaluatedJoints} focusedJointId={null} printMode />
            </div>

            <footer className="flex items-center justify-between text-[10px] font-mono text-slate-600 border-t border-slate-300 pt-1.5">
              <span>Contractor: {contractorName || '—'} · Continuous 3D Tunnel Log — Advance Analyse</span>
              <span>Sheet 1 of {2 + branchTunnels.length + 1}</span>
            </footer>
          </article>
        )}

        {/* BRANCH SHEETS (one per intersecting tunnel if present) */}
        {branchTunnels.map((branchBuilt, idx) => (
          <article
            key={branchBuilt.branch.id}
            className="a3-landscape-page mx-auto bg-white text-slate-900 w-full max-w-[1380px] shadow-2xl border border-slate-300 p-5 space-y-3 print:shadow-none print:border-slate-800 print:break-after-page"
          >
            <header className="border-2 border-slate-900 p-2.5 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-slate-600">Intersecting / Branch Tunnel Analysis</div>
                <h2 className="text-base font-extrabold text-slate-950">{branchBuilt.branch.name}</h2>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-right">
                <div>
                  <strong>Shape:</strong> {branchBuilt.branch.shape.toUpperCase()} ({branchBuilt.branch.widthM.toFixed(2)}m × {branchBuilt.branch.heightM.toFixed(2)}m)
                </div>
                <div>
                  <strong>Ch:</strong> {branchBuilt.startRd.toFixed(1)}–{branchBuilt.endRd.toFixed(1)}m · <strong>Face:</strong> Ch {branchBuilt.branch.currentFaceRd.toFixed(1)}m
                </div>
              </div>
            </header>

            <div className="border border-slate-400 rounded-sm overflow-hidden">
              <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-300 text-[11px] font-bold">
                Longitudinal Profile — {branchBuilt.branch.name}
              </div>
              <TunnelProfileSvg built={branchBuilt} evaluatedJoints={evaluatedJoints} focusedJointId={null} printMode />
            </div>

            <div className="border border-slate-400 rounded-sm overflow-hidden">
              <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-300 text-[11px] font-bold">
                2D Unrolled Strip Development — {branchBuilt.branch.name} (Includes Extended Planes from Other Tunnels)
              </div>
              <TunnelUnrolledStripSvg built={branchBuilt} evaluatedJoints={evaluatedJoints} focusedJointId={null} printMode />
            </div>

            <footer className="flex items-center justify-between text-[10px] font-mono text-slate-600 border-t border-slate-300 pt-1.5">
              <span>{projectName || 'UNDERGROUND TUNNEL PROJECT'} · Branch Sheet {branchBuilt.branch.name}</span>
              <span>Sheet {2 + idx} of {2 + branchTunnels.length + 1}</span>
            </footer>
          </article>
        ))}

        {/* SCHEDULE SHEET: Tunnel Drive Alignment & Full Multi-Tunnel Joint Crossing Matrix */}
        <article className="a3-landscape-page mx-auto bg-white text-slate-900 w-full max-w-[1380px] shadow-2xl border border-slate-300 p-5 space-y-4 print:shadow-none print:border-slate-800 print:break-after-page">
          <header className="border-2 border-slate-900 p-2.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-600">{projectName || 'UNDERGROUND TUNNEL PROJECT'}</div>
              <h2 className="text-base font-extrabold text-slate-950">
                Drive Alignment Schedule &amp; Joint Intersection Register
              </h2>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-right">
              <div>{network.length} Tunnels · {allCrossings.length} Evaluated Crossings</div>
              <div>Date: {todayStr}</div>
            </div>
          </header>

          {/* Table A: Drive Segments & Bends */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
              Table 1 — Tunnel Drive Alignment, Bend Modes &amp; Portal Coordinates
            </h3>
            <table className="w-full border-collapse text-[10.5px] font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th className="border border-slate-400 px-2 py-1 text-left">Tunnel</th>
                  <th className="border border-slate-400 px-2 py-1 text-left">Drive</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">From Ch (m)</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">To Ch (m)</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">Azimuth (°)</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">Inclination (°)</th>
                  <th className="border border-slate-400 px-2 py-1 text-left">Bend From Prev</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">Arc / Radius</th>
                  <th className="border border-slate-400 px-2 py-1 text-right">World Origin (E, N, Z)</th>
                </tr>
              </thead>
              <tbody>
                {network.flatMap((built) =>
                  built.branch.segments.map((seg, si) => {
                    const bend = built.bends.find((b) => b.segmentIndex === si);
                    return (
                      <tr key={seg.id} className="hover:bg-slate-50">
                        <td className="border border-slate-300 px-2 py-1 font-sans font-semibold">{built.branch.name}</td>
                        <td className="border border-slate-300 px-2 py-1 font-sans">{seg.label}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{seg.fromRd.toFixed(2)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{seg.toRd.toFixed(2)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{seg.azimuthDeg.toFixed(1)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{seg.inclinationDeg.toFixed(1)}</td>
                        <td className="border border-slate-300 px-2 py-1">
                          {si === 0 ? 'Start' : bend ? `${bend.bendMode} (Δ${bend.deflectionAngleDeg.toFixed(1)}°)` : seg.bendModeFromPrev}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-right">
                          {si === 0 || !bend
                            ? '—'
                            : bend.bendMode === 'SMOOTH'
                            ? `L=${bend.transitionLengthM.toFixed(1)}m / R=${(bend.radiusM || 0).toFixed(1)}m`
                            : 'Miter (0.0m)'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-right">
                          {si === 0
                            ? `${built.worldOrigin.x.toFixed(1)}, ${built.worldOrigin.y.toFixed(1)}, ${built.worldOrigin.z.toFixed(1)}`
                            : 'Cont.'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table B: Joint Crossing Matrix */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
              Table 2 — Plotted Joint Planes &amp; Multi-Tunnel Crossing Details
            </h3>
            <table className="w-full border-collapse text-[10px] font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Joint</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Host Tunnel</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Affected Tunnel</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Type</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Anchor</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">Dip/Dir (°)</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">Entry Ch</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">Exit Ch</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">Before (m)</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">After (m)</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">Total (m)</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-right">App. Dip</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Zones</th>
                  <th className="border border-slate-400 px-1.5 py-1 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {allCrossings.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="border border-slate-300 px-3 py-4 text-center text-slate-500 font-sans">
                      No joint planes plotted yet. Add joints in the Advance Analyse workspace to populate this register.
                    </td>
                  </tr>
                ) : (
                  allCrossings.map((c) => (
                    <tr key={`${c.jointId}-${c.tunnelId}`} className={c.isExtended ? 'bg-sky-50/40' : ''}>
                      <td className="border border-slate-300 px-1.5 py-1 font-bold">{c.jointLabel}</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-sans">{c.hostTunnelName}</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-sans font-semibold">{c.tunnelName}</td>
                      <td className="border border-slate-300 px-1.5 py-1">{c.isExtended ? 'Extended' : 'Host'}</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-sans">{formatAnchorLabel(c.hostAnchorPoint)} @ {c.hostRd.toFixed(1)}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.dipDeg.toFixed(0)}/{c.dipDirectionDeg.toFixed(0)}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.entryRd !== null ? c.entryRd.toFixed(2) : '—'}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.exitRd !== null ? c.exitRd.toFixed(2) : '—'}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.lengthBeforeFaceM.toFixed(2)}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.lengthAfterFaceM.toFixed(2)}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right font-bold">{c.totalLengthM.toFixed(2)}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right">{c.apparentDipDeg.toFixed(1)}°</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-sans">{c.affectedZones.join(', ') || '—'}</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-sans font-semibold">{formatStatusLabel(c.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <footer className="flex items-center justify-between text-[10px] font-mono text-slate-600 border-t border-slate-300 pt-1.5">
            <span>{projectName || 'UNDERGROUND TUNNEL PROJECT'} · Multi-Tunnel Schedule &amp; Joint Register</span>
            <span>Sheet {2 + branchTunnels.length} of {2 + branchTunnels.length + 1}</span>
          </footer>
        </article>

        {/* FORMULA, CALCULATION METHOD & LIVE SOLVED SUM SHEET */}
        <article className="a3-landscape-page mx-auto bg-white text-slate-900 w-full max-w-[1380px] shadow-2xl border border-slate-300 p-5 space-y-4 print:shadow-none print:border-slate-800">
          <header className="border-2 border-slate-900 p-2.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-600">Calculation Method &amp; Verification Sheet</div>
              <h2 className="text-base font-extrabold text-slate-950">
                Formulas, 3D Analysis Method &amp; Live Solved Numerical Example
              </h2>
            </div>
            <div className="text-[11px] font-mono text-right">
              <div>Coordinate Frame: East (X) · North (Y) · Up (Z)</div>
              <div>
                Worked Joint: <strong>{solvedCalc ? `${solvedCalc.jointLabel} (${solvedCalc.hostTunnelName})` : 'None'}</strong>
              </div>
            </div>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left Column: Governing Engineering Method */}
            <div className="space-y-2.5 text-[11px] leading-relaxed">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900 border-b border-slate-400 pb-1">
                A. Governing Mathematical Method
              </h3>

              <div className="border border-slate-300 rounded p-2.5 bg-slate-50 space-y-1">
                <div className="font-bold text-slate-900">1. Drive Tangent &amp; Plane Normal Vectors</div>
                <div className="font-mono text-[10.5px]">
                  t = (sinα·cosβ, cosα·cosβ, sinβ)<br />
                  n = (sinδ·sinθ, sinδ·cosθ, cosδ)
                </div>
                <div className="text-slate-600 text-[10px]">
                  Where α = tunnel azimuth (clockwise from North), β = inclination (+ rising, − dipping), δ = joint dip (0–90°), θ = dip direction (0–360°).
                </div>
              </div>

              <div className="border border-slate-300 rounded p-2.5 bg-slate-50 space-y-1">
                <div className="font-bold text-slate-900">2. Per-Bend Alignment (Sharp Miter vs. Smooth Arc)</div>
                <div className="font-mono text-[10.5px]">
                  Δψ = arccos(t₁ · t₂) &nbsp;&nbsp;|&nbsp;&nbsp; R = Lₜ / Δψ (Smooth Arc)<br />
                  t(u) = [sin((1−u)Δψ)·t₁ + sin(uΔψ)·t₂] / sin(Δψ)
                </div>
                <div className="text-slate-600 text-[10px]">
                  Sharp bends switch direction directly at the bend chainage along the miter bisector; smooth bends integrate SLERP over exact arc length Lₜ.
                </div>
              </div>

              <div className="border border-slate-300 rounded p-2.5 bg-slate-50 space-y-1">
                <div className="font-bold text-slate-900">3. Multi-Tunnel Placement &amp; Infinite Plane Extension</div>
                <div className="font-mono text-[10.5px]">
                  p_branch,0 = p_parent(s_p) + oᵣ·r + oᵤ·u<br />
                  d(p) = n · (p − p₀) = 0 &nbsp;&nbsp;|&nbsp;&nbsp; p* = pₐ + [dₐ/(dₐ−d_b)]·(p_b−pₐ)
                </div>
                <div className="text-slate-600 text-[10px]">
                  Because all tunnels share one ENU world frame, extending a joint plane evaluates the exact same signed-distance test across every selected intersecting tunnel perimeter.
                </div>
              </div>

              <div className="border border-slate-300 rounded p-2.5 bg-slate-50 space-y-1">
                <div className="font-bold text-slate-900">4. Apparent Dip &amp; Before / After Face Lengths</div>
                <div className="font-mono text-[10.5px]">
                  γ = min|α − (θ − 90°)| &nbsp;&nbsp;|&nbsp;&nbsp; δ_app = arctan(tanδ · |sinγ|)<br />
                  L_before = max(0, min(s_exit, s_face) − s_entry)<br />
                  L_after  = max(0, s_exit − max(s_entry, s_face))<br />
                  L_total  = s_exit − s_entry
                </div>
                <div className="text-slate-600 text-[10px]">
                  Exact entry and exit chainages are detected across all cross-section zones (Left Wall, Crown, Right Wall, Invert) including bends and inclines.
                </div>
              </div>
            </div>

            {/* Right Column: Live Worked Numerical Sum */}
            <div className="space-y-2.5 text-[11px] leading-relaxed">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900 border-b border-slate-400 pb-1">
                B. Live Solved Sum — {solvedCalc ? `${solvedCalc.jointLabel} (${solvedCalc.anchorLabel})` : 'No Joint Selected'}
              </h3>

              {!solvedCalc ? (
                <div className="border border-dashed border-slate-300 rounded p-6 text-center text-slate-500">
                  Plot at least one joint plane in the Advance Analyse workspace to generate a live step-by-step solved numerical sum here.
                </div>
              ) : (
                <div className="space-y-2">
                  {solvedCalc.steps.map((st) => (
                    <div key={st.number} className="border border-slate-300 rounded p-2 space-y-0.5">
                      <div className="font-bold text-slate-900 text-[10.5px]">
                        Step {st.number}: {st.title}
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-600">{st.formula}</div>
                      <div className="font-mono text-[10px] text-slate-800">{st.substitution}</div>
                      <div className="font-mono text-[10.5px] font-bold text-slate-950 bg-slate-100 px-2 py-0.5 rounded">
                        ⇒ {st.result}
                      </div>
                      {st.note && <div className="text-[9.5px] text-slate-600">{st.note}</div>}
                    </div>
                  ))}

                  {solvedCalc.extensionCheck && (
                    <div className="border border-sky-400 rounded p-2 bg-sky-50/70 space-y-0.5">
                      <div className="font-bold text-sky-950 text-[10.5px]">
                        Step 6: Extended Plane Verification — {solvedCalc.extensionCheck.tunnelName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-800">
                        Test point @ Ch {solvedCalc.extensionCheck.sampleRd.toFixed(2)}m: ({solvedCalc.extensionCheck.samplePoint.x.toFixed(2)}E, {solvedCalc.extensionCheck.samplePoint.y.toFixed(2)}N, {solvedCalc.extensionCheck.samplePoint.z.toFixed(2)}Z) → d = {solvedCalc.extensionCheck.signedDistAtCenterM.toFixed(3)} m
                      </div>
                      <div className="font-mono text-[10.5px] font-bold text-sky-950">
                        ⇒ {formatStatusLabel(solvedCalc.extensionCheck.status)}
                        {solvedCalc.extensionCheck.entryRd !== null && solvedCalc.extensionCheck.exitRd !== null
                          ? ` · Entry Ch ${solvedCalc.extensionCheck.entryRd.toFixed(2)}m → Exit Ch ${solvedCalc.extensionCheck.exitRd.toFixed(2)}m (Before ${solvedCalc.extensionCheck.beforeFaceM.toFixed(2)}m, After ${solvedCalc.extensionCheck.afterFaceM.toFixed(2)}m, Total ${solvedCalc.extensionCheck.totalLengthM.toFixed(2)}m, δ_app ${solvedCalc.extensionCheck.apparentDipDeg.toFixed(1)}°)`
                          : ' · Plane misses this branch perimeter range'}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <footer className="flex items-center justify-between text-[10px] font-mono text-slate-600 border-t border-slate-300 pt-1.5">
            <span>{projectName || 'UNDERGROUND TUNNEL PROJECT'} · Formula &amp; Solved Calculation Sheet</span>
            <span>Sheet {2 + branchTunnels.length + 1} of {2 + branchTunnels.length + 1}</span>
          </footer>
        </article>
      </div>
    </div>
  );
};
