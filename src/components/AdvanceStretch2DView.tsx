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

  const bg = '#FFFFFF';
  const gridCol = '#E2E8F0';
  const borderCol = '#334155';
  const inkCol = '#0F172A';
  const mutedCol = '#475569';

  const eTicks = 6;
  const nTicks = 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ backgroundColor: bg }}>
      {/* Drafting frame */}
      <rect x={pad - 12} y={pad - 14} width={width - pad * 2 + 24} height={height - pad * 2 + 24} fill="#FCFDFF" stroke={borderCol} strokeWidth={1.2} />
      {/* Coordinate grid */}
      {Array.from({ length: eTicks + 1 }).map((_, i) => {
        const eVal = minE + ((maxE - minE) * i) / eTicks;
        const x = toX(eVal);
        return (
          <g key={`e-${i}`}>
            <line x1={x} y1={pad - 14} x2={x} y2={height - pad + 10} stroke={gridCol} strokeWidth={0.9} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontWeight={600} fontFamily="ui-monospace, monospace">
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
            <line x1={pad - 12} y1={y} x2={width - pad + 12} y2={y} stroke={gridCol} strokeWidth={0.9} />
            <text x={pad - 16} y={y + 3} textAnchor="end" fill={mutedCol} fontSize={9} fontWeight={600} fontFamily="ui-monospace, monospace">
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
                fillOpacity={0.14}
                stroke="#334155"
                strokeWidth={1.35}
              />
              <polyline
                points={centerLine}
                fill="none"
                stroke={built.branch.color}
                strokeWidth={1.25}
                strokeDasharray="6 4"
              />
              {/* Start / End labels */}
              <text
                x={toX(startS.pos.x)}
                y={toY(startS.pos.y) - 9}
                fill={inkCol}
                fontSize={9}
                fontWeight={700}
                textAnchor="middle"
                fontFamily="ui-monospace, monospace"
                style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3 }}
              >
                {built.branch.name} (Ch {built.startRd.toFixed(0)})
              </text>
              <text
                x={toX(endS.pos.x)}
                y={toY(endS.pos.y) + 13}
                fill={mutedCol}
                fontSize={8.5}
                fontWeight={600}
                textAnchor="middle"
                fontFamily="ui-monospace, monospace"
                style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3 }}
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
              {/* Exact watertight intersection traces on each crossed tunnel */}
              {je.crossings.map((c) => {
                if (c.crossingSegments.length === 0) return null;
                return (
                  <g key={`${je.joint.id}-${c.tunnelId}`}>
                    {c.crossingSegments.map((seg, si) => (
                      <line
                        key={si}
                        x1={toX(seg.p1.x)}
                        y1={toY(seg.p1.y)}
                        x2={toX(seg.p2.x)}
                        y2={toY(seg.p2.y)}
                        stroke={je.joint.color}
                        strokeWidth={isFocused ? 2.6 : 1.9}
                        strokeDasharray={c.isExtended ? '5 3' : undefined}
                        strokeLinecap="round"
                      />
                    ))}
                  </g>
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
                fontFamily="ui-monospace, monospace"
                style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3 }}
              >
                {je.joint.label} ({je.joint.dipDeg}°/{je.joint.dipDirectionDeg}°)
              </text>
            </g>
          );
        })}

      {/* North arrow */}
      <g transform={`translate(${width - 36}, 32)`}>
        <circle cx={0} cy={2} r={18} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1} />
        <line x1={0} y1={14} x2={0} y2={-8} stroke={inkCol} strokeWidth={1.6} />
        <polygon points="0,-13 -4,-5 4,-5" fill="#0F172A" />
        <text x={0} y={18} textAnchor="middle" fill={inkCol} fontSize={8} fontWeight={800} fontFamily="ui-monospace, monospace">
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

  const bg = '#FFFFFF';
  const gridCol = '#E2E8F0';
  const inkCol = '#0F172A';
  const mutedCol = '#475569';

  const halfH = built.section.heightM / 2;
  const crownPts = built.samples
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z + s.up.z * halfH).toFixed(1)}`)
    .join(' ');
  const invertPts = [...built.samples]
    .reverse()
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z - s.up.z * halfH).toFixed(1)}`)
    .join(' ');
  const axisPts = built.samples
    .map((s) => `${rdToX(s.rd).toFixed(1)},${zToY(s.pos.z).toFixed(1)}`)
    .join(' ');

  const relevantCrossings = evaluatedJoints
    .filter((je) => je.joint.visible)
    .flatMap((je) =>
      je.crossings
        .filter((c) => c.tunnelId === built.branch.id && (c.crossingSegments.length > 0 || c.profilePoints.length >= 1))
        .map((c) => ({ je, c }))
    );

  const rdTicks = 8;
  const zTicks = 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" style={{ backgroundColor: bg }}>
      <rect x={padL} y={padT} width={width - padL - padR} height={height - padT - padB} fill="#FCFDFF" stroke="#334155" strokeWidth={1.1} />
      {Array.from({ length: rdTicks + 1 }).map((_, i) => {
        const rd = minRd + ((maxRd - minRd) * i) / rdTicks;
        const x = rdToX(rd);
        return (
          <g key={`rd-${i}`}>
            <line x1={x} y1={padT} x2={x} y2={height - padB} stroke={gridCol} strokeWidth={0.9} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontWeight={600} fontFamily="ui-monospace, monospace">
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
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridCol} strokeWidth={0.9} />
            <text x={padL - 7} y={y + 3} textAnchor="end" fill={mutedCol} fontSize={9} fontWeight={600} fontFamily="ui-monospace, monospace">
              {z.toFixed(1)}m
            </text>
          </g>
        );
      })}

      {/* Tunnel longitudinal body */}
      <polygon
        points={`${crownPts} ${invertPts}`}
        fill={built.branch.color}
        fillOpacity={0.14}
        stroke={inkCol}
        strokeWidth={1.35}
      />
      <polyline points={axisPts} fill="none" stroke="#0284C7" strokeWidth={1.0} strokeDasharray="6 4" />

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

      {/* Joint crossing lines (exact Marching-Quads 3D segments projected to Chainage vs Elevation) */}
      {relevantCrossings.map(({ je, c }) => {
        const isFocused = focusedJointId === je.joint.id;
        const midSeg = c.crossingSegments[Math.floor(c.crossingSegments.length / 2)];
        const labelX = midSeg
          ? rdToX((midSeg.rd1 + midSeg.rd2) / 2)
          : rdToX(c.profilePoints[0]?.rd || built.startRd);
        const labelY = midSeg
          ? zToY((midSeg.p1.z + midSeg.p2.z) / 2)
          : zToY(c.profilePoints[0]?.elev || 0);
        return (
          <g
            key={`${je.joint.id}-${c.tunnelId}`}
            onClick={() => onSelectJoint?.(je.joint.id)}
            style={{ cursor: onSelectJoint ? 'pointer' : 'default' }}
          >
            {c.crossingSegments.length > 0 ? (
              c.crossingSegments.map((seg, si) => (
                <line
                  key={si}
                  x1={rdToX(seg.rd1)}
                  y1={zToY(seg.p1.z)}
                  x2={rdToX(seg.rd2)}
                  y2={zToY(seg.p2.z)}
                  stroke={je.joint.color}
                  strokeWidth={isFocused ? 2.6 : 1.9}
                  strokeDasharray={c.isExtended ? '6 3' : undefined}
                  strokeLinecap="round"
                />
              ))
            ) : (
              <circle cx={labelX} cy={labelY} r={4} fill={je.joint.color} />
            )}
            <text
              x={labelX}
              y={Math.max(padT + 14, labelY - 8)}
              textAnchor="middle"
              fill={je.joint.color}
              fontSize={9}
              fontWeight={700}
              fontFamily="ui-monospace, monospace"
              style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3 }}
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

  const bg = '#FFFFFF';
  const gridCol = '#CBD5E1';
  const inkCol = '#0F172A';
  const mutedCol = '#475569';

  const zones: Array<{ label: string; sub: string; u0: number; u1: number; fill: string }> = [
    { label: 'LEFT WALL', sub: `${section.leftWallEndU.toFixed(1)}m`, u0: 0, u1: section.leftWallEndU, fill: '#F8FAFC' },
    { label: 'CROWN / ARCH', sub: `${(section.crownEndU - section.leftWallEndU).toFixed(1)}m`, u0: section.leftWallEndU, u1: section.crownEndU, fill: '#EFF6FF' },
    { label: 'RIGHT WALL', sub: `${(section.rightWallEndU - section.crownEndU).toFixed(1)}m`, u0: section.crownEndU, u1: section.rightWallEndU, fill: '#F8FAFC' },
    { label: 'INVERT', sub: `${(totalP - section.rightWallEndU).toFixed(1)}m`, u0: section.rightWallEndU, u1: totalP, fill: '#F1F5F9' },
  ];

  const relevantCrossings = evaluatedJoints
    .filter((je) => je.joint.visible)
    .flatMap((je) =>
      je.crossings
        .filter((c) => c.tunnelId === built.branch.id && c.crossingSegments.length > 0)
        .map((c) => ({ je, c }))
    );

  const rdTicks = 10;
  const crownClY = uToY((section.leftWallEndU + section.crownEndU) / 2);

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
              y={(y0 + y1) / 2}
              textAnchor="end"
              fill={inkCol}
              fontSize={8.5}
              fontWeight={700}
              fontFamily="ui-monospace, monospace"
            >
              {z.label}
            </text>
            <text
              x={padL - 8}
              y={(y0 + y1) / 2 + 10}
              textAnchor="end"
              fill={mutedCol}
              fontSize={7.5}
              fontFamily="ui-monospace, monospace"
            >
              ({z.sub})
            </text>
          </g>
        );
      })}

      {/* Springline (L-SPL / R-SPL) & Crown Centerline (CL) reference lines */}
      <line x1={padL} y1={uToY(section.leftWallEndU)} x2={width - padR} y2={uToY(section.leftWallEndU)} stroke="#D97706" strokeWidth={1.15} strokeDasharray="6 3" opacity={0.85} />
      <line x1={padL} y1={uToY(section.crownEndU)} x2={width - padR} y2={uToY(section.crownEndU)} stroke="#D97706" strokeWidth={1.15} strokeDasharray="6 3" opacity={0.85} />
      <line x1={padL} y1={crownClY} x2={width - padR} y2={crownClY} stroke="#0284C7" strokeWidth={1} strokeDasharray="8 4" opacity={0.75} />
      <text x={width - padR + 3} y={uToY(section.leftWallEndU) + 3} fill="#B45309" fontSize={7} fontWeight={700} fontFamily="ui-monospace, monospace">L-SPL</text>
      <text x={width - padR + 3} y={crownClY + 3} fill="#0284C7" fontSize={7} fontWeight={700} fontFamily="ui-monospace, monospace">CL</text>
      <text x={width - padR + 3} y={uToY(section.crownEndU) + 3} fill="#B45309" fontSize={7} fontWeight={700} fontFamily="ui-monospace, monospace">R-SPL</text>

      {/* Ahead-of-face subtle shading */}
      <rect
        x={rdToX(built.branch.currentFaceRd)}
        y={padT}
        width={Math.max(0, width - padR - rdToX(built.branch.currentFaceRd))}
        height={plotH}
        fill="#F59E0B"
        fillOpacity={0.07}
      />

      {/* Outer border */}
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke={inkCol} strokeWidth={1.3} />

      {/* Chainage grid ticks */}
      {Array.from({ length: rdTicks + 1 }).map((_, i) => {
        const rd = startRd + ((endRd - startRd) * i) / rdTicks;
        const x = rdToX(rd);
        return (
          <g key={`u-rd-${i}`}>
            <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke={gridCol} strokeWidth={0.85} strokeOpacity={0.8} />
            <text x={x} y={height - 10} textAnchor="middle" fill={mutedCol} fontSize={9.5} fontWeight={600} fontFamily="ui-monospace, monospace">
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
                fontFamily="ui-monospace, monospace"
                style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3 }}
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
      <div className="p-8 text-center text-sm text-slate-600 bg-white">
        Build a tunnel stretch first to view the 2D Plan, Longitudinal Profile, and Unrolled Strip.
      </div>
    );
  }

  const tunnelsToPlot = !forcedTunnelId && stackAll ? network.filter((b) => b.branch.visible) : [selectedTunnel];

  return (
    <div className={printMode ? 'space-y-3 bg-white' : 'h-full overflow-y-auto bg-white p-4 space-y-4'}>
      {!printMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 mr-1">Profile / Unrolled Tunnel:</span>
            {network.map((b) => (
              <button
                key={b.branch.id}
                type="button"
                onClick={() => {
                  setStackAll(false);
                  onSelectTunnel(b.branch.id);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap border ${
                  !stackAll && b.branch.id === selectedTunnel.branch.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {b.branch.name}
              </button>
            ))}
            {network.length > 1 && (
              <button
                type="button"
                onClick={() => setStackAll((p) => !p)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap border ${
                  stackAll
                    ? 'bg-amber-500 text-slate-950 border-amber-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                All Tunnels Stacked
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600">
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-0.5 bg-slate-800" /> Host Joint
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-0 border-t-2 border-dashed border-slate-700" /> Extended
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-0 border-t-2 border-dashed border-amber-600" /> L/R-SPL
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-0 border-t-2 border-dashed border-sky-600" /> CL
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-0.5 bg-amber-500" /> Face
            </span>
          </div>
        </div>
      )}

      {showPlan && (
        <section className={`rounded-lg overflow-hidden bg-white ${printMode ? 'border border-slate-400' : 'border border-slate-300 shadow-sm'}`}>
          <div className="px-3.5 py-2 text-xs font-semibold flex items-center justify-between bg-slate-50 text-slate-900 border-b border-slate-200">
            <span className="tracking-tight">PLAN VIEW — Easting vs. Northing (Full Tunnel Network &amp; Joint Strikes)</span>
            <span className="font-mono text-[11px] text-slate-600">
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
        <div key={built.branch.id} className="space-y-4">
          {showProfile && (
            <section className={`rounded-lg overflow-hidden bg-white ${printMode ? 'border border-slate-400' : 'border border-slate-300 shadow-sm'}`}>
              <div className="px-3.5 py-2 text-xs font-semibold flex items-center justify-between bg-slate-50 text-slate-900 border-b border-slate-200">
                <span className="tracking-tight">LONGITUDINAL PROFILE — {built.branch.name} (Chainage vs. Elevation)</span>
                <span className="font-mono text-[11px] text-slate-600">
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
            <section className={`rounded-lg overflow-hidden bg-white ${printMode ? 'border border-slate-400' : 'border border-slate-300 shadow-sm'}`}>
              <div className="px-3.5 py-2 text-xs font-semibold flex items-center justify-between bg-slate-50 text-slate-900 border-b border-slate-200">
                <span className="tracking-tight">2D UNROLLED STRIP (Left Wall – Crown – Right Wall – Invert) — {built.branch.name}</span>
                <span className="font-mono text-[11px] text-slate-600">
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
