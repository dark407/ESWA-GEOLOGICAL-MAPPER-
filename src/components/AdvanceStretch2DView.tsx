import React, { useMemo, useState } from 'react';
import type {
  BuiltTunnelBranch,
  JointCrossNetworkResult,
} from '../engine/advanceTunnelStretchEngine';

export interface AdvanceStretch2DViewProps {
  network: BuiltTunnelBranch[];
  evaluatedJoints: JointCrossNetworkResult[];
  activeTunnelId: string;
  focusedJointId: string | null;
  onSelectTunnel: (tunnelId: string) => void;
  onSelectJoint: (jointId: string) => void;
  /** Compact print-safe light drafting mode for A3 report embedding */
  printMode?: boolean;
  /** Override mode to render only specific panels in A3 report sheets */
  onlyPanels?: Array<'PLAN' | 'PROFILE' | 'UNROLLED'>;
  /** Override which tunnel to render when used in branch report sheet */
  forcedTunnelId?: string;
}

export const NetworkPlanSvg: React.FC<{
  network: BuiltTunnelBranch[];
  evaluatedJoints: JointCrossNetworkResult[];
  focusedJointId: string | null;
  printMode?: boolean;
  onSelectJoint?: (id: string) => void;
}> = ({ network, evaluatedJoints, focusedJointId, printMode = false, onSelectJoint }) => {
  const width = 980;
  const height = printMode ? 240 : 270;
  const pad = 42;

  const { toX, toY, minE, maxE, minN, maxN } = useMemo(() => {
    let mnE = Infinity;
    let mxE = -Infinity;
    let mnN = Infinity;
    let mxN = -Infinity;
    for (const b of network) {
      if (!b.branch.visible) continue;
      for (const s of b.samples) {
        const hw = b.section.widthM / 2 + 1;
        mnE = Math.min(mnE, s.pos.x - hw);
        mxE = Math.max(mxE, s.pos.x + hw);
        mnN = Math.min(mnN, s.pos.y - hw);
        mxN = Math.max(mxN, s.pos.y + hw);
      }
    }
    if (!Number.isFinite(mnE)) {
      mnE = -20;
      mxE = 20;
      mnN = -20;
      mxN = 20;
    }
    const spanE = Math.max(10, mxE - mnE);
    const spanN = Math.max(10, mxN - mnN);
    const scale = Math.min((width - pad * 2) / spanE, (height - pad * 2) / spanN);
    const drawW = spanE * scale;
    const drawH = spanN * scale;
    const offX = (width - drawW) / 2;
    const offY = (height - drawH) / 2;
    return {
      toX: (e: number) => offX + (e - mnE) * scale,
      toY: (n: number) => height - (offY + (n - mnN) * scale),
      minE: mnE,
      maxE: mxE,
      minN: mnN,
      maxN: mxN,
    };
  }, [network, height]);

  const bg = printMode ? '#FFFFFF' : '#0F172A';
  const gridCol = printMode ? '#E2E8F0' : '#1E293B';
  const inkCol = printMode ? '#0F172A' : '#E2E8F0';
  const mutedCol = printMode ? '#475569' : '#94A3B8';

  const eTicks = 5;
  const nTicks = 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ backgroundColor: bg }}>
      {/* Coordinate grid */}
      {Array.from({ length: eTicks + 1 }).map((_, i) => {
        const eVal = minE + ((maxE - minE) * i) / eTicks;
        const x = toX(eVal);
        return (
          <g key={`e-${i}`}>
            <line x1={x} y1={pad - 12} x2={x} y2={height - pad + 8} stroke={gridCol} strokeWidth={1} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontFamily="monospace">
              {eVal.toFixed(0)}E
            </text>
          </g>
        );
      })}
      {Array.from({ length: nTicks + 1 }).map((_, i) => {
        const nVal = minN + ((maxN - minN) * i) / nTicks;
        const y = toY(nVal);
        return (
          <g key={`n-${i}`}>
            <line x1={pad - 12} y1={y} x2={width - pad + 12} y2={y} stroke={gridCol} strokeWidth={1} />
            <text x={6} y={y + 3} fill={mutedCol} fontSize={9.5} fontFamily="monospace">
              {nVal.toFixed(0)}N
            </text>
          </g>
        );
      })}

      {/* Tunnels (walls + centerline + face + bends) */}
      {network
        .filter((b) => b.branch.visible && b.samples.length >= 2)
        .map((built) => {
          const hw = built.section.widthM / 2;
          const leftWall = built.samples
            .map((s) => `${toX(s.pos.x - s.right.x * hw).toFixed(1)},${toY(s.pos.y - s.right.y * hw).toFixed(1)}`)
            .join(' ');
          const rightWall = [...built.samples]
            .reverse()
            .map((s) => `${toX(s.pos.x + s.right.x * hw).toFixed(1)},${toY(s.pos.y + s.right.y * hw).toFixed(1)}`)
            .join(' ');
          const centerLine = built.samples
            .map((s) => `${toX(s.pos.x).toFixed(1)},${toY(s.pos.y).toFixed(1)}`)
            .join(' ');
          const startS = built.samples[0];
          const endS = built.samples[built.samples.length - 1];
          const faceS = built.faceSample;

          return (
            <g key={built.branch.id}>
              <polygon
                points={`${leftWall} ${rightWall}`}
                fill={built.branch.color}
                fillOpacity={printMode ? 0.16 : 0.25}
                stroke={printMode ? '#334155' : '#94A3B8'}
                strokeWidth={1.25}
              />
              <polyline
                points={centerLine}
                fill="none"
                stroke={built.branch.color}
                strokeWidth={1.2}
                strokeDasharray="6 4"
              />
              {/* Start / End labels */}
              <text
                x={toX(startS.pos.x)}
                y={toY(startS.pos.y) - 8}
                fill={inkCol}
                fontSize={9}
                fontWeight={700}
                textAnchor="middle"
                fontFamily="monospace"
              >
                {built.branch.name} (Ch {built.startRd.toFixed(0)})
              </text>
              <text
                x={toX(endS.pos.x)}
                y={toY(endS.pos.y) + 12}
                fill={mutedCol}
                fontSize={8.5}
                textAnchor="middle"
                fontFamily="monospace"
              >
                Ch {built.endRd.toFixed(0)}m
              </text>
              {/* Face line */}
              <line
                x1={toX(faceS.pos.x - faceS.right.x * (hw + 1.8))}
                y1={toY(faceS.pos.y - faceS.right.y * (hw + 1.8))}
                x2={toX(faceS.pos.x + faceS.right.x * (hw + 1.8))}
                y2={toY(faceS.pos.y + faceS.right.y * (hw + 1.8))}
                stroke="#F59E0B"
                strokeWidth={2.2}
              />
              {/* Bend markers */}
              {built.bends.map((b) => (
                <g key={`${built.branch.id}-bend-${b.segmentIndex}`}>
                  <circle
                    cx={toX(b.pos.x)}
                    cy={toY(b.pos.y)}
                    r={4}
                    fill={b.bendMode === 'SHARP' ? '#F97316' : '#06B6D4'}
                    stroke={bg}
                    strokeWidth={1}
                  />
                  <text
                    x={toX(b.pos.x) + 6}
                    y={toY(b.pos.y) - 5}
                    fill={b.bendMode === 'SHARP' ? '#EA580C' : '#0284C7'}
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily="monospace"
                  >
                    {b.bendMode === 'SHARP'
                      ? `SHARP ${b.deflectionAngleDeg.toFixed(0)}°`
                      : `ARC R=${(b.radiusM || 0).toFixed(0)}m`}
                  </text>
                </g>
              ))}
            </g>
          );
        })}

      {/* Joint strike traces across host and extended tunnels */}
      {evaluatedJoints
        .filter((je) => je.joint.visible)
        .map((je) => {
          const isFocused = focusedJointId === je.joint.id;
          const strikeDirRad = ((je.joint.dipDirectionDeg - 90) * Math.PI) / 180;
          const dx = Math.sin(strikeDirRad);
          const dy = Math.cos(strikeDirRad);
          const span = Math.max(maxE - minE, maxN - minN) * (je.joint.extendToOtherTunnels ? 0.55 : 0.14);

          return (
            <g
              key={je.joint.id}
              onClick={() => onSelectJoint?.(je.joint.id)}
              style={{ cursor: onSelectJoint ? 'pointer' : 'default' }}
            >
              {/* Extended strike guide line */}
              <line
                x1={toX(je.anchorWorldPos.x - dx * span)}
                y1={toY(je.anchorWorldPos.y - dy * span)}
                x2={toX(je.anchorWorldPos.x + dx * span)}
                y2={toY(je.anchorWorldPos.y + dy * span)}
                stroke={je.joint.color}
                strokeWidth={isFocused ? 2.0 : 1.0}
                strokeDasharray={je.joint.extendToOtherTunnels ? '5 3' : '2 2'}
                opacity={isFocused ? 0.95 : 0.55}
              />
              {/* Exact intersection footprints on each crossed tunnel */}
              {je.crossings.map((c) => {
                if (c.planPoints.length < 2) return null;
                const pts = c.planPoints.map((p) => `${toX(p.e).toFixed(1)},${toY(p.n).toFixed(1)}`).join(' ');
                return (
                  <polygon
                    key={`${je.joint.id}-${c.tunnelId}`}
                    points={pts}
                    fill={je.joint.color}
                    fillOpacity={isFocused ? 0.38 : 0.22}
                    stroke={je.joint.color}
                    strokeWidth={isFocused ? 2.2 : 1.4}
                    strokeDasharray={c.isExtended ? '4 2' : undefined}
                  />
                );
              })}
              <circle
                cx={toX(je.anchorWorldPos.x)}
                cy={toY(je.anchorWorldPos.y)}
                r={3.8}
                fill={je.joint.color}
                stroke={bg}
                strokeWidth={1}
              />
              <text
                x={toX(je.anchorWorldPos.x) + 6}
                y={toY(je.anchorWorldPos.y) + 3}
                fill={je.joint.color}
                fontSize={9}
                fontWeight={700}
                fontFamily="monospace"
              >
                {je.joint.label} ({je.joint.dipDeg}°/{je.joint.dipDirectionDeg}°)
              </text>
            </g>
          );
        })}

      {/* North arrow */}
      <g transform={`translate(${width - 34}, 30)`}>
        <line x1={0} y1={16} x2={0} y2={-10} stroke={inkCol} strokeWidth={1.6} />
        <polygon points="0,-14 -4,-6 4,-6" fill={inkCol} />
        <text x={0} y={26} textAnchor="middle" fill={inkCol} fontSize={9.5} fontWeight={700} fontFamily="monospace">
          N
        </text>
      </g>
    </svg>
  );
};

export const TunnelProfileSvg: React.FC<{
  built: BuiltTunnelBranch;
  evaluatedJoints: JointCrossNetworkResult[];
  focusedJointId: string | null;
  printMode?: boolean;
  onSelectJoint?: (id: string) => void;
}> = ({ built, evaluatedJoints, focusedJointId, printMode = false, onSelectJoint }) => {
  const width = 980;
  const height = printMode ? 175 : 200;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 30;

  const { minRd, maxRd, minZ, maxZ, rdToX, zToY } = useMemo(() => {
    const sRd = built.startRd;
    const eRd = Math.max(sRd + 1, built.endRd);
    let mnZ = Infinity;
    let mxZ = -Infinity;
    const hh = built.section.heightM / 2 + 1.5;
    for (const s of built.samples) {
      mnZ = Math.min(mnZ, s.pos.z - hh);
      mxZ = Math.max(mxZ, s.pos.z + hh);
    }
    if (!Number.isFinite(mnZ)) {
      mnZ = -6;
      mxZ = 6;
    }
    if (mxZ - mnZ < 10) {
      const mid = (mnZ + mxZ) / 2;
      mnZ = mid - 6;
      mxZ = mid + 6;
    }
    const rX = (rd: number) => padL + ((rd - sRd) / (eRd - sRd)) * (width - padL - padR);
    const zY = (z: number) => height - padB - ((z - mnZ) / (mxZ - mnZ)) * (height - padT - padB);
    return { minRd: sRd, maxRd: eRd, minZ: mnZ, maxZ: mxZ, rdToX: rX, zToY: zY };
  }, [built, height]);

  const bg = printMode ? '#FFFFFF' : '#0F172A';
  const gridCol = printMode ? '#E2E8F0' : '#1E293B';
  const inkCol = printMode ? '#0F172A' : '#E2E8F0';
  const mutedCol = printMode ? '#475569' : '#94A3B8';

  const halfH = built.section.heightM / 2;
  const crownPts = built.samples
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z + halfH).toFixed(1)}`)
    .join(' ');
  const invertPts = [...built.samples]
    .reverse()
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z - halfH).toFixed(1)}`)
    .join(' ');
  const axisPts = built.samples
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z).toFixed(1)}`)
    .join(' ');

  const relevantCrossings = evaluatedJoints
    .filter((je) => je.joint.visible)
    .flatMap((je) =>
      je.crossings
        .filter((c) => c.tunnelId === built.branch.id && c.profilePoints.length >= 1)
        .map((c) => ({ je, c }))
    );

  const rdTicks = 8;
  const zTicks = 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ backgroundColor: bg }}>
      {Array.from({ length: rdTicks + 1 }).map((_, i) => {
        const rd = minRd + ((maxRd - minRd) * i) / rdTicks;
        const x = rdToX(rd);
        return (
          <g key={`rd-${i}`}>
            <line x1={x} y1={padT} x2={x} y2={height - padB} stroke={gridCol} strokeWidth={1} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontFamily="monospace">
              Ch {rd.toFixed(0)}m
            </text>
          </g>
        );
      })}
      {Array.from({ length: zTicks + 1 }).map((_, i) => {
        const z = minZ + ((maxZ - minZ) * i) / zTicks;
        const y = zToY(z);
        return (
          <g key={`z-${i}`}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridCol} strokeWidth={1} />
            <text x={padL - 6} y={y + 3} textAnchor="end" fill={mutedCol} fontSize={9} fontFamily="monospace">
              {z.toFixed(1)}m
            </text>
          </g>
        );
      })}

      {/* Tunnel longitudinal body */}
      <polygon
        points={`${crownPts} ${invertPts}`}
        fill={built.branch.color}
        fillOpacity={printMode ? 0.14 : 0.22}
        stroke={inkCol}
        strokeWidth={1.3}
      />
      <polyline points={axisPts} fill="none" stroke={mutedCol} strokeWidth={1} strokeDasharray="5 4" />

      {/* Bend markers */}
      {built.bends.map((b) => (
        <g key={`pb-${b.segmentIndex}`}>
          <line
            x1={rdToX(b.bendRd)}
            y1={padT}
            x2={rdToX(b.bendRd)}
            y2={height - padB}
            stroke={b.bendMode === 'SHARP' ? '#F97316' : '#06B6D4'}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <text
            x={rdToX(b.bendRd) + 3}
            y={padT + 10}
            fill={b.bendMode === 'SHARP' ? '#EA580C' : '#0284C7'}
            fontSize={8.5}
            fontWeight={700}
            fontFamily="monospace"
          >
            {b.bendMode} {b.deflectionAngleDeg.toFixed(0)}°
          </text>
        </g>
      ))}

      {/* Current Face vertical line */}
      <line
        x1={rdToX(built.branch.currentFaceRd)}
        y1={padT - 4}
        x2={rdToX(built.branch.currentFaceRd)}
        y2={height - padB + 4}
        stroke="#F59E0B"
        strokeWidth={2.2}
      />
      <text
        x={rdToX(built.branch.currentFaceRd)}
        y={padT - 8}
        textAnchor="middle"
        fill="#D97706"
        fontSize={9}
        fontWeight={700}
        fontFamily="monospace"
      >
        FACE Ch {built.branch.currentFaceRd.toFixed(1)}m
      </text>

      {/* Joint crossing lines */}
      {relevantCrossings.map(({ je, c }) => {
        const isFocused = focusedJointId === je.joint.id;
        const pts = c.profilePoints
          .map((p) => `${rdToX(p.rd).toFixed(1)},${zToY(p.elev).toFixed(1)}`)
          .join(' ');
        const midPt = c.profilePoints[Math.floor(c.profilePoints.length / 2)];
        return (
          <g
            key={`${je.joint.id}-${c.tunnelId}`}
            onClick={() => onSelectJoint?.(je.joint.id)}
            style={{ cursor: onSelectJoint ? 'pointer' : 'default' }}
          >
            {c.profilePoints.length >= 2 ? (
              <polyline
                points={pts}
                fill="none"
                stroke={je.joint.color}
                strokeWidth={isFocused ? 3 : 2}
                strokeDasharray={c.isExtended ? '6 3' : undefined}
              />
            ) : (
              <circle cx={rdToX(midPt.rd)} cy={zToY(midPt.elev)} r={4} fill={je.joint.color} />
            )}
            <text
              x={rdToX(midPt.rd)}
              y={Math.max(padT + 14, zToY(midPt.elev) - 8)}
              textAnchor="middle"
              fill={je.joint.color}
              fontSize={9}
              fontWeight={700}
              fontFamily="monospace"
            >
              {je.joint.label}
              {c.isExtended ? ' (ext)' : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const TunnelUnrolledStripSvg: React.FC<{
  built: BuiltTunnelBranch;
  evaluatedJoints: JointCrossNetworkResult[];
  focusedJointId: string | null;
  printMode?: boolean;
  onSelectJoint?: (id: string) => void;
}> = ({ built, evaluatedJoints, focusedJointId, printMode = false, onSelectJoint }) => {
  const width = 980;
  const height = printMode ? 245 : 275;
  const padL = 82;
  const padR = 24;
  const padT = 26;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { section } = built;
  const totalP = Math.max(0.1, section.totalPerimeterM);
  const startRd = built.startRd;
  const endRd = Math.max(startRd + 1, built.endRd);

  const rdToX = (rd: number) => padL + ((rd - startRd) / (endRd - startRd)) * plotW;
  const uToY = (u: number) => padT + (u / totalP) * plotH;

  const bg = printMode ? '#FFFFFF' : '#0F172A';
  const gridCol = printMode ? '#CBD5E1' : '#1E293B';
  const inkCol = printMode ? '#0F172A' : '#E2E8F0';
  const mutedCol = printMode ? '#475569' : '#94A3B8';

  const zones: Array<{ label: string; u0: number; u1: number; fill: string }> = [
    { label: 'LEFT WALL', u0: 0, u1: section.leftWallEndU, fill: printMode ? '#F8FAFC' : '#0F172A' },
    { label: 'CROWN / ARCH', u0: section.leftWallEndU, u1: section.crownEndU, fill: printMode ? '#F1F5F9' : '#131C31' },
    { label: 'RIGHT WALL', u0: section.crownEndU, u1: section.rightWallEndU, fill: printMode ? '#F8FAFC' : '#0F172A' },
    { label: 'INVERT', u0: section.rightWallEndU, u1: totalP, fill: printMode ? '#E2E8F0' : '#0B1220' },
  ];

  const relevantCrossings = evaluatedJoints
    .filter((je) => je.joint.visible)
    .flatMap((je) =>
      je.crossings
        .filter((c) => c.tunnelId === built.branch.id && c.crossingSegments.length > 0)
        .map((c) => ({ je, c }))
    );

  const rdTicks = 10;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ backgroundColor: bg }}>
      {/* Zone background bands */}
      {zones.map((z) => {
        const y0 = uToY(z.u0);
        const y1 = uToY(z.u1);
        return (
          <g key={z.label}>
            <rect x={padL} y={y0} width={plotW} height={Math.max(1, y1 - y0)} fill={z.fill} />
            <line x1={padL} y1={y0} x2={width - padR} y2={y0} stroke={gridCol} strokeWidth={1} strokeDasharray="4 3" />
            <text
              x={padL - 8}
              y={(y0 + y1) / 2 + 3}
              textAnchor="end"
              fill={mutedCol}
              fontSize={8.5}
              fontWeight={700}
              fontFamily="monospace"
            >
              {z.label}
            </text>
          </g>
        );
      })}

      {/* Ahead-of-face subtle shading */}
      <rect
        x={rdToX(built.branch.currentFaceRd)}
        y={padT}
        width={Math.max(0, width - padR - rdToX(built.branch.currentFaceRd))}
        height={plotH}
        fill="#F59E0B"
        fillOpacity={printMode ? 0.06 : 0.07}
      />

      {/* Outer border */}
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke={inkCol} strokeWidth={1.2} />

      {/* Chainage grid ticks */}
      {Array.from({ length: rdTicks + 1 }).map((_, i) => {
        const rd = startRd + ((endRd - startRd) * i) / rdTicks;
        const x = rdToX(rd);
        return (
          <g key={`u-rd-${i}`}>
            <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke={gridCol} strokeWidth={0.8} strokeOpacity={0.7} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontFamily="monospace">
              {rd.toFixed(0)}m
            </text>
          </g>
        );
      })}

      {/* Bend markers */}
      {built.bends.map((b) => (
        <g key={`ub-${b.segmentIndex}`}>
          <line
            x1={rdToX(b.bendRd)}
            y1={padT}
            x2={rdToX(b.bendRd)}
            y2={padT + plotH}
            stroke={b.bendMode === 'SHARP' ? '#F97316' : '#06B6D4'}
            strokeWidth={1.1}
            strokeDasharray="3 3"
          />
          <text
            x={rdToX(b.bendRd) + 3}
            y={padT + 10}
            fill={b.bendMode === 'SHARP' ? '#EA580C' : '#0284C7'}
            fontSize={8.5}
            fontWeight={700}
            fontFamily="monospace"
          >
            {b.bendMode === 'SHARP' ? `Sharp ${b.deflectionAngleDeg.toFixed(0)}°` : `Arc R=${(b.radiusM || 0).toFixed(0)}m`}
          </text>
        </g>
      ))}

      {/* Current Face line */}
      <line
        x1={rdToX(built.branch.currentFaceRd)}
        y1={padT - 4}
        x2={rdToX(built.branch.currentFaceRd)}
        y2={padT + plotH + 4}
        stroke="#F59E0B"
        strokeWidth={2.2}
      />
      <text
        x={rdToX(built.branch.currentFaceRd)}
        y={padT - 9}
        textAnchor="middle"
        fill="#D97706"
        fontSize={9}
        fontWeight={700}
        fontFamily="monospace"
      >
        FACE Ch {built.branch.currentFaceRd.toFixed(1)}m  ← Behind | Ahead →
      </text>

      {/* Joint unrolled intersection curves */}
      {relevantCrossings.map(({ je, c }) => {
        const isFocused = focusedJointId === je.joint.id;
        const midSeg = c.crossingSegments[Math.floor(c.crossingSegments.length / 2)];
        return (
          <g
            key={`${je.joint.id}-${c.tunnelId}`}
            onClick={() => onSelectJoint?.(je.joint.id)}
            style={{ cursor: onSelectJoint ? 'pointer' : 'default' }}
          >
            {c.crossingSegments.map((seg, si) => (
              <line
                key={si}
                x1={rdToX(seg.rd1)}
                y1={uToY(seg.u1)}
                x2={rdToX(seg.rd2)}
                y2={uToY(seg.u2)}
                stroke={je.joint.color}
                strokeWidth={isFocused ? 2.6 : 1.9}
                strokeDasharray={c.isExtended ? '5 3' : undefined}
                strokeLinecap="round"
              />
            ))}
            {midSeg && (
              <text
                x={Math.min(width - padR - 4, Math.max(padL + 4, rdToX((midSeg.rd1 + midSeg.rd2) / 2)))}
                y={Math.max(padT + 14, uToY((midSeg.u1 + midSeg.u2) / 2) - 5)}
                textAnchor="middle"
                fill={je.joint.color}
                fontSize={9}
                fontWeight={700}
                fontFamily="monospace"
              >
                {je.joint.label} ({c.dipDeg}°/{c.dipDirectionDeg}°{c.isExtended ? ` · from ${c.hostTunnelName}` : ''})
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const AdvanceStretch2DView: React.FC<AdvanceStretch2DViewProps> = ({
  network,
  evaluatedJoints,
  activeTunnelId,
  focusedJointId,
  onSelectTunnel,
  onSelectJoint,
  printMode = false,
  onlyPanels,
  forcedTunnelId,
}) => {
  const [stackAll, setStackAll] = useState(false);

  const selectedTunnel =
    network.find((b) => b.branch.id === (forcedTunnelId || activeTunnelId)) || network[0];

  const showPlan = !onlyPanels || onlyPanels.includes('PLAN');
  const showProfile = !onlyPanels || onlyPanels.includes('PROFILE');
  const showUnrolled = !onlyPanels || onlyPanels.includes('UNROLLED');

  if (!selectedTunnel) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        Build a tunnel stretch first to view the 2D Plan, Longitudinal Profile, and Unrolled Strip.
      </div>
    );
  }

  const tunnelsToPlot = !forcedTunnelId && stackAll ? network.filter((b) => b.branch.visible) : [selectedTunnel];

  return (
    <div className={printMode ? 'space-y-3' : 'h-full overflow-y-auto bg-slate-950 p-4 space-y-4'}>
      {!printMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-400 mr-1">Profile / Unrolled Tunnel:</span>
            {network.map((b) => (
              <button
                key={b.branch.id}
                type="button"
                onClick={() => {
                  setStackAll(false);
                  onSelectTunnel(b.branch.id);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !stackAll && b.branch.id === selectedTunnel.branch.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {b.branch.name}
              </button>
            ))}
            {network.length > 1 && (
              <button
                type="button"
                onClick={() => setStackAll((p) => !p)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  stackAll ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                All Tunnels Stacked
              </button>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Solid = Host joint · Dashed = Extended from intersecting tunnel
          </div>
        </div>
      )}

      {showPlan && (
        <section className={`rounded-lg overflow-hidden ${printMode ? 'border border-slate-400' : 'border border-slate-800 bg-slate-900'}`}>
          <div className={`px-3 py-1.5 text-xs font-semibold flex items-center justify-between ${printMode ? 'bg-slate-100 text-slate-900 border-b border-slate-300' : 'text-slate-200 border-b border-slate-800'}`}>
            <span>Plan View — Easting vs. Northing (Full Tunnel Network &amp; Extended Joint Strikes)</span>
            <span className="font-mono text-[11px] text-slate-500">
              {network.filter((b) => b.branch.visible).length} tunnel{network.length === 1 ? '' : 's'}
            </span>
          </div>
          <NetworkPlanSvg
            network={network}
            evaluatedJoints={evaluatedJoints}
            focusedJointId={focusedJointId}
            printMode={printMode}
            onSelectJoint={printMode ? undefined : onSelectJoint}
          />
        </section>
      )}

      {tunnelsToPlot.map((built) => (
        <div key={built.branch.id} className="space-y-3">
          {showProfile && (
            <section className={`rounded-lg overflow-hidden ${printMode ? 'border border-slate-400' : 'border border-slate-800 bg-slate-900'}`}>
              <div className={`px-3 py-1.5 text-xs font-semibold flex items-center justify-between ${printMode ? 'bg-slate-100 text-slate-900 border-b border-slate-300' : 'text-slate-200 border-b border-slate-800'}`}>
                <span>Longitudinal Profile — {built.branch.name} (Chainage vs. Elevation)</span>
                <span className="font-mono text-[11px] text-slate-500">
                  Ch {built.startRd.toFixed(1)}–{built.endRd.toFixed(1)}m · Face {built.branch.currentFaceRd.toFixed(1)}m
                </span>
              </div>
              <TunnelProfileSvg
                built={built}
                evaluatedJoints={evaluatedJoints}
                focusedJointId={focusedJointId}
                printMode={printMode}
                onSelectJoint={printMode ? undefined : onSelectJoint}
              />
            </section>
          )}

          {showUnrolled && (
            <section className={`rounded-lg overflow-hidden ${printMode ? 'border border-slate-400' : 'border border-slate-800 bg-slate-900'}`}>
              <div className={`px-3 py-1.5 text-xs font-semibold flex items-center justify-between ${printMode ? 'bg-slate-100 text-slate-900 border-b border-slate-300' : 'text-slate-200 border-b border-slate-800'}`}>
                <span>2D Unrolled Strip (Left Wall – Crown – Right Wall – Invert) — {built.branch.name}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {built.branch.shape} {built.branch.widthM.toFixed(1)}×{built.branch.heightM.toFixed(1)}m · Perim {built.section.totalPerimeterM.toFixed(1)}m
                </span>
              </div>
              <TunnelUnrolledStripSvg
                built={built}
                evaluatedJoints={evaluatedJoints}
                focusedJointId={focusedJointId}
                printMode={printMode}
                onSelectJoint={printMode ? undefined : onSelectJoint}
              />
            </section>
          )}
        </div>
      ))}
    </div>
  );
};
