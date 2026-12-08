import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Compass,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Type,
  Trash2,
  Edit2,
  Check,
  X,
  Box,
  Layers,
  Eye,
} from 'lucide-react';
import {
  ContinuousPullRecord,
  ContinuousStripTrace,
  ContinuousTunnelStripDataset,
  Point2D,
  resolveStripTraceColor,
  computeContinuous3DJointInspectionSchedule,
} from '../engine/continuous3DStripEngine';
import { constructJointPlane } from '../engine/joint3DInspectorEngine';
import {
  ContinuousPullFaceTextureSvgContent,
  ContinuousStripSvgInterior,
  ContinuousStripSvgPatterns,
  MatchedPullSlot,
  resolveContinuousStripSourceData,
} from './ContinuousStripSvgContent';
import { ContinuousPullFaceLogModal } from './ContinuousPullFaceLogModal';
import {
  afterDrawSync,
  attachWebGLContextLossHandlers,
  createProceduralRockTextures,
  detectSoftwareGl,
  disposeThreeScene,
  ProceduralPbrTextureSet,
} from '../engine/threeTunnelPbrKit';

// Reusable scratch math objects (zero allocations in pointer/render loop)
const _panForward = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _panUp = new THREE.Vector3();
const _rayPointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export interface ContinuousTunnel3DCanvasProps {
  dataset: ContinuousTunnelStripDataset;
  selectedTraceId: string | null;
  onSelectTrace: (traceId: string | null) => void;
  onUpdateTrace?: (updatedTrace: ContinuousStripTrace) => void;
  onDeleteTrace?: (traceId: string) => void;
  showWedgeBlocks?: boolean;
  onExtendTrace?: (
    traceId: string,
    direction: 'start' | 'end' | 'both' | 'full_span',
    distanceM: number
  ) => void;
  className?: string;
}

export interface TunnelCenterlineSample {
  ch: number;
  x: number;
  z: number;
  yawRad: number;
  azimuthDeg: number;
}

export interface Tunnel3DShapeOptions {
  tunnelShape?: string;
  archHeightM?: number;
  customCrossSectionPoints?: Point2D[];
  hasLeftWall?: boolean;
  hasCrown?: boolean;
  hasRightWall?: boolean;
  hasInvert?: boolean;
  shaftSubMode?: 'FULL_CIRCLE' | 'HALF_CIRCLE_LEFT' | 'HALF_CIRCLE_RIGHT';
  centerline?: TunnelCenterlineSample[];
}

export function buildTunnelCenterline(
  fromRd: number,
  toRd: number,
  pulls: ContinuousPullRecord[] = [],
  matchedPulls: MatchedPullSlot[] = [],
  fallbackAzimuthDeg = 0
): {
  baseAzimuthDeg: number;
  isBent: boolean;
  samples: TunnelCenterlineSample[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  spanXZ: number;
} {
  const stations: Array<{ midRd: number; azDeg: number }> = [];
  const allPulls = [...(pulls || [])].sort((a, b) => a.fromRd - b.fromRd);

  for (const p of allPulls) {
    const mp = matchedPulls.find(
      (m) =>
        (p.linkedFieldRoundId && m.id === p.linkedFieldRoundId) ||
        p.id.endsWith(m.id) ||
        (Math.abs(m.fromRd - p.fromRd) < 0.05 && Math.abs(m.toRd - p.toRd) < 0.05)
    );
    const rawAz =
      typeof mp?.round?.tunnelDriveDirection === 'number' &&
      Number.isFinite(mp.round.tunnelDriveDirection)
        ? mp.round.tunnelDriveDirection
        : typeof p.driveAzimuthDeg === 'number' && Number.isFinite(p.driveAzimuthDeg)
        ? p.driveAzimuthDeg
        : null;
    if (rawAz !== null) {
      stations.push({
        midRd: (p.fromRd + p.toRd) / 2,
        azDeg: rawAz,
      });
    }
  }

  if (stations.length === 0) {
    for (const mp of matchedPulls) {
      if (
        typeof mp.round?.tunnelDriveDirection === 'number' &&
        Number.isFinite(mp.round.tunnelDriveDirection)
      ) {
        stations.push({
          midRd: (mp.fromRd + mp.toRd) / 2,
          azDeg: mp.round.tunnelDriveDirection,
        });
      }
    }
  }

  stations.sort((a, b) => a.midRd - b.midRd);

  if (stations.length === 0) {
    const len = Math.max(1, toRd - fromRd);
    return {
      baseAzimuthDeg: fallbackAzimuthDeg,
      isBent: false,
      samples: [
        { ch: fromRd, x: 0, z: 0, yawRad: 0, azimuthDeg: fallbackAzimuthDeg },
        { ch: toRd, x: 0, z: len, yawRad: 0, azimuthDeg: fallbackAzimuthDeg },
      ],
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: len,
      centerX: 0,
      centerZ: len / 2,
      spanXZ: len,
    };
  }

  // Unwrap continuous azimuth values so 355° -> 5° bends +10° smoothly
  const unwrapped: Array<{ midRd: number; azDeg: number }> = [];
  for (let i = 0; i < stations.length; i++) {
    const raw = stations[i].azDeg;
    if (i === 0) {
      unwrapped.push({ midRd: stations[i].midRd, azDeg: raw });
    } else {
      const prev = unwrapped[i - 1].azDeg;
      const diff = ((((raw - prev) % 360) + 540) % 360) - 180;
      unwrapped.push({ midRd: stations[i].midRd, azDeg: prev + diff });
    }
  }

  const baseAzimuthDeg = unwrapped[0].azDeg;
  const maxTurn = unwrapped.reduce(
    (mx, st) => Math.max(mx, Math.abs(st.azDeg - baseAzimuthDeg)),
    0
  );

  if (maxTurn <= 0.05) {
    const len = Math.max(1, toRd - fromRd);
    return {
      baseAzimuthDeg,
      isBent: false,
      samples: [
        { ch: fromRd, x: 0, z: 0, yawRad: 0, azimuthDeg: baseAzimuthDeg },
        { ch: toRd, x: 0, z: len, yawRad: 0, azimuthDeg: baseAzimuthDeg },
      ],
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: len,
      centerX: 0,
      centerZ: len / 2,
      spanXZ: len,
    };
  }

  const azAtCh = (ch: number): number => {
    if (ch <= unwrapped[0].midRd) return unwrapped[0].azDeg;
    if (ch >= unwrapped[unwrapped.length - 1].midRd) {
      return unwrapped[unwrapped.length - 1].azDeg;
    }
    for (let i = 0; i < unwrapped.length - 1; i++) {
      const a = unwrapped[i];
      const b = unwrapped[i + 1];
      if (ch >= a.midRd && ch <= b.midRd) {
        const span = Math.max(1e-4, b.midRd - a.midRd);
        const t = Math.max(0, Math.min(1, (ch - a.midRd) / span));
        const smoothT = t * t * (3 - 2 * t);
        return a.azDeg + (b.azDeg - a.azDeg) * smoothT;
      }
    }
    return baseAzimuthDeg;
  };

  const totalLen = Math.max(0.5, toRd - fromRd);
  const steps = Math.max(24, Math.min(480, Math.ceil(totalLen * 4)));
  const samples: TunnelCenterlineSample[] = [];
  let curX = 0;
  let curZ = 0;
  let minX = 0;
  let maxX = 0;
  let minZ = 0;
  let maxZ = 0;

  for (let s = 0; s <= steps; s++) {
    const ch = fromRd + (s / steps) * totalLen;
    const az = azAtCh(ch);
    const yawRad = ((az - baseAzimuthDeg) * Math.PI) / 180;
    if (s > 0) {
      const prev = samples[s - 1];
      const ds = ch - prev.ch;
      const midYaw = (prev.yawRad + yawRad) * 0.5;
      curX += Math.sin(midYaw) * ds;
      curZ += Math.cos(midYaw) * ds;
    }
    samples.push({ ch, x: curX, z: curZ, yawRad, azimuthDeg: az });
    if (curX < minX) minX = curX;
    if (curX > maxX) maxX = curX;
    if (curZ < minZ) minZ = curZ;
    if (curZ > maxZ) maxZ = curZ;
  }

  return {
    baseAzimuthDeg,
    isBent: true,
    samples,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (minX + maxX) * 0.5,
    centerZ: (minZ + maxZ) * 0.5,
    spanXZ: Math.max(totalLen, Math.hypot(maxX - minX, maxZ - minZ)),
  };
}

export function sampleTunnelCenterlineFrame(
  ch: number,
  fromRd: number,
  centerline?: TunnelCenterlineSample[]
): {
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  yawRad: number;
  azimuthDeg: number;
} {
  if (!centerline || centerline.length === 0) {
    return {
      center: new THREE.Vector3(0, 0, ch - fromRd),
      tangent: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(1, 0, 0),
      yawRad: 0,
      azimuthDeg: 0,
    };
  }
  const n = centerline.length;
  if (ch <= centerline[0].ch) {
    const s = centerline[0];
    const yaw = s.yawRad;
    const ds = ch - s.ch;
    return {
      center: new THREE.Vector3(s.x + Math.sin(yaw) * ds, 0, s.z + Math.cos(yaw) * ds),
      tangent: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
      right: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      yawRad: yaw,
      azimuthDeg: s.azimuthDeg,
    };
  }
  if (ch >= centerline[n - 1].ch) {
    const s = centerline[n - 1];
    const yaw = s.yawRad;
    const ds = ch - s.ch;
    return {
      center: new THREE.Vector3(s.x + Math.sin(yaw) * ds, 0, s.z + Math.cos(yaw) * ds),
      tangent: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
      right: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      yawRad: yaw,
      azimuthDeg: s.azimuthDeg,
    };
  }

  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (centerline[mid].ch <= ch) lo = mid;
    else hi = mid;
  }
  const a = centerline[lo];
  const b = centerline[hi];
  const span = Math.max(1e-6, b.ch - a.ch);
  const t = Math.max(0, Math.min(1, (ch - a.ch) / span));
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  const yaw = a.yawRad + (b.yawRad - a.yawRad) * t;
  const az = a.azimuthDeg + (b.azimuthDeg - a.azimuthDeg) * t;
  return {
    center: new THREE.Vector3(x, 0, z),
    tangent: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    right: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
    yawRad: yaw,
    azimuthDeg: az,
  };
}

/** Local 2D cross-section coordinates (x across tunnel [-R, +R], y height above invert) */
function computeLocalTunnelSectionPoint(
  yPerimeter: number,
  leftWallHeight: number,
  crownWidth: number,
  rightWallHeight: number,
  tunnelWidth: number,
  totalPerimeter: number,
  shapeOpts?: Tunnel3DShapeOptions
): { x: number; y: number } {
  const radius = tunnelWidth / 2;
  const customPts = shapeOpts?.customCrossSectionPoints;
  if (customPts && customPts.length >= 2) {
    const cumLengths: number[] = [0];
    let totalPolyLen = 0;
    for (let i = 1; i < customPts.length; i++) {
      const segLen = Math.hypot(
        customPts[i].x - customPts[i - 1].x,
        customPts[i].y - customPts[i - 1].y
      );
      totalPolyLen += segLen;
      cumLengths.push(totalPolyLen);
    }
    if (totalPolyLen > 0.01) {
      const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
      const targetDist = uNorm * totalPolyLen;
      for (let i = 0; i < customPts.length - 1; i++) {
        const d0 = cumLengths[i];
        const d1 = cumLengths[i + 1];
        if (targetDist <= d1 || i === customPts.length - 2) {
          const segSpan = Math.max(1e-5, d1 - d0);
          const localT = Math.max(0, Math.min(1, (targetDist - d0) / segSpan));
          return {
            x: customPts[i].x + (customPts[i + 1].x - customPts[i].x) * localT,
            y: customPts[i].y + (customPts[i + 1].y - customPts[i].y) * localT,
          };
        }
      }
    }
  }

  const shapeNorm = (shapeOpts?.tunnelShape || 'horseshoe').toLowerCase();
  const totalHeight = Math.max(
    leftWallHeight + 0.5,
    shapeOpts?.archHeightM || leftWallHeight + radius
  );
  const archRise = Math.max(0.4, totalHeight - leftWallHeight);

  if (shapeNorm.includes('rect')) {
    if (yPerimeter <= leftWallHeight) {
      const t = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, leftWallHeight)));
      return { x: -radius, y: t * totalHeight };
    } else if (yPerimeter <= leftWallHeight + crownWidth) {
      const t = Math.max(
        0,
        Math.min(1, (yPerimeter - leftWallHeight) / Math.max(0.001, crownWidth))
      );
      return { x: -radius + t * (2 * radius), y: totalHeight };
    } else {
      const fromBottom = Math.max(0, totalPerimeter - yPerimeter);
      const t = Math.max(0, Math.min(1, fromBottom / Math.max(0.001, rightWallHeight)));
      return { x: radius, y: t * totalHeight };
    }
  }

  if (shapeNorm.includes('circ')) {
    const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
    const angle = -0.25 * Math.PI + uNorm * (1.5 * Math.PI);
    return {
      x: -radius * Math.cos(angle),
      y: Math.max(0, radius + radius * Math.sin(angle)),
    };
  }

  const wallInwardTaper = shapeNorm.includes('horseshoe') ? radius * 0.08 : 0;
  if (yPerimeter <= leftWallHeight) {
    const t = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, leftWallHeight)));
    return {
      x: -radius + (1 - Math.sin(t * Math.PI * 0.5)) * wallInwardTaper,
      y: Math.max(0, yPerimeter),
    };
  } else if (yPerimeter <= leftWallHeight + crownWidth) {
    const t = (yPerimeter - leftWallHeight) / Math.max(0.001, crownWidth);
    const angle = t * Math.PI;
    return {
      x: -radius * Math.cos(angle),
      y: leftWallHeight + archRise * Math.sin(angle),
    };
  } else {
    const fromBottom = Math.max(0, totalPerimeter - yPerimeter);
    const t = Math.max(0, Math.min(1, fromBottom / Math.max(0.001, rightWallHeight)));
    return {
      x: radius - (1 - Math.sin(t * Math.PI * 0.5)) * wallInwardTaper,
      y: fromBottom,
    };
  }
}

/** Convert 2D unwrapped strip point (x = chainage/depth, y = perimeter) to 3D Cartesian coordinates for both Tunnel and Vertical Shaft */
export function unrolledToTunnel3D(
  ch: number,
  yPerimeter: number,
  fromRd: number,
  toRd: number,
  leftWallHeight: number,
  crownWidth: number,
  rightWallHeight: number,
  tunnelWidth: number,
  excavationMode: 'TUNNEL' | 'SHAFT' = 'TUNNEL',
  totalPerimOverride?: number,
  shapeOpts?: Tunnel3DShapeOptions
): THREE.Vector3 {
  const radius = tunnelWidth / 2;
  const totalPerimeter =
    totalPerimOverride || leftWallHeight + crownWidth + rightWallHeight;

  if (excavationMode === 'SHAFT') {
    const totalDepth = Math.max(1, toRd - fromRd);
    const yHeight = Math.max(0, totalDepth - (ch - fromRd));
    const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
    let angle = uNorm * Math.PI * 2;
    if (shapeOpts?.shaftSubMode === 'HALF_CIRCLE_RIGHT') {
      angle = uNorm * Math.PI;
    } else if (shapeOpts?.shaftSubMode === 'HALF_CIRCLE_LEFT') {
      angle = Math.PI + uNorm * Math.PI;
    }
    const x = radius * Math.sin(angle);
    const z = -radius * Math.cos(angle);
    return new THREE.Vector3(x, yHeight, z);
  }

  const localPt = computeLocalTunnelSectionPoint(
    yPerimeter,
    leftWallHeight,
    crownWidth,
    rightWallHeight,
    tunnelWidth,
    totalPerimeter,
    shapeOpts
  );

  if (shapeOpts?.centerline && shapeOpts.centerline.length >= 2) {
    const frame = sampleTunnelCenterlineFrame(ch, fromRd, shapeOpts.centerline);
    return new THREE.Vector3(
      frame.center.x + frame.right.x * localPt.x,
      localPt.y,
      frame.center.z + frame.right.z * localPt.x
    );
  }

  return new THREE.Vector3(localPt.x, localPt.y, ch - fromRd);
}

/** Clips a 3D plane against an axis-aligned bounding box [minB, maxB] and returns an ordered convex polygon */
function buildBoxClippedPlanePolygon(
  plane: THREE.Plane,
  minB: THREE.Vector3,
  maxB: THREE.Vector3
): THREE.Vector3[] {
  const corners = [
    new THREE.Vector3(minB.x, minB.y, minB.z),
    new THREE.Vector3(maxB.x, minB.y, minB.z),
    new THREE.Vector3(minB.x, maxB.y, minB.z),
    new THREE.Vector3(maxB.x, maxB.y, minB.z),
    new THREE.Vector3(minB.x, minB.y, maxB.z),
    new THREE.Vector3(maxB.x, minB.y, maxB.z),
    new THREE.Vector3(minB.x, maxB.y, maxB.z),
    new THREE.Vector3(maxB.x, maxB.y, maxB.z),
  ];
  const edges: [number, number][] = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const rawPts: THREE.Vector3[] = [];
  for (const [ia, ib] of edges) {
    const pa = corners[ia];
    const pb = corners[ib];
    const da = plane.distanceToPoint(pa);
    const db = plane.distanceToPoint(pb);
    if (Math.abs(da) <= 1e-4) rawPts.push(pa.clone());
    if (Math.abs(db) <= 1e-4) rawPts.push(pb.clone());
    if ((da > 1e-4 && db < -1e-4) || (da < -1e-4 && db > 1e-4)) {
      const t = da / (da - db);
      rawPts.push(pa.clone().lerp(pb, t));
    }
  }
  const unique: THREE.Vector3[] = [];
  for (const p of rawPts) {
    if (!unique.some((u) => u.distanceToSquared(p) < 1e-5)) {
      unique.push(p);
    }
  }
  if (unique.length < 3) return [];

  const centroid = new THREE.Vector3();
  unique.forEach((p) => centroid.add(p));
  centroid.divideScalar(unique.length);

  const n = plane.normal.clone().normalize();
  const ref = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const uAxis = new THREE.Vector3().crossVectors(ref, n).normalize();
  const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();

  unique.sort((a, b) => {
    const da = a.clone().sub(centroid);
    const db = b.clone().sub(centroid);
    const angA = Math.atan2(da.dot(vAxis), da.dot(uAxis));
    const angB = Math.atan2(db.dot(vAxis), db.dot(uAxis));
    return angA - angB;
  });
  return unique;
}

interface PlaneSurfaceCutSummary {
  polylines: Point2D[][];
  zonesCut: string[];
  pullsCutLabels: string[];
  cutsMultiplePulls: boolean;
  totalCutLengthM: number;
}

/** Computes exact 3D plane-to-tunnel/shaft perimeter cut polylines across all pulls via Marching Squares */
function computePlaneCutOnTunnelSurface(params: {
  plane: THREE.Plane;
  fromRd: number;
  toRd: number;
  leftWallHeight: number;
  crownWidth: number;
  rightWallHeight: number;
  tunnelWidth: number;
  excavationMode: 'TUNNEL' | 'SHAFT';
  totalPerimeter: number;
  shapeOpts: Tunnel3DShapeOptions;
  matchedPulls: MatchedPullSlot[];
}): PlaneSurfaceCutSummary {
  const {
    plane,
    fromRd,
    toRd,
    leftWallHeight,
    crownWidth,
    rightWallHeight,
    tunnelWidth,
    excavationMode,
    totalPerimeter,
    shapeOpts,
    matchedPulls,
  } = params;
  const totalLen = Math.max(0.5, toRd - fromRd);
  const vSteps = Math.min(110, Math.max(40, Math.round(totalLen * 4)));
  const uSteps = 72;

  const gridDist: number[][] = Array.from({ length: vSteps + 1 }, () =>
    new Array<number>(uSteps + 1)
  );
  const chVals: number[] = [];
  const yVals: number[] = [];
  for (let j = 0; j <= vSteps; j++) chVals.push(fromRd + (j / vSteps) * totalLen);
  for (let i = 0; i <= uSteps; i++) yVals.push((i / uSteps) * totalPerimeter);

  for (let j = 0; j <= vSteps; j++) {
    for (let i = 0; i <= uSteps; i++) {
      const pt3 = unrolledToTunnel3D(
        chVals[j],
        yVals[i],
        fromRd,
        toRd,
        leftWallHeight,
        crownWidth,
        rightWallHeight,
        tunnelWidth,
        excavationMode,
        totalPerimeter,
        shapeOpts
      );
      gridDist[j][i] = plane.distanceToPoint(pt3);
    }
  }

  const segments: Array<[Point2D, Point2D]> = [];
  const interpEdge = (
    cA: number,
    yA: number,
    dA: number,
    cB: number,
    yB: number,
    dB: number
  ): Point2D | null => {
    if ((dA > 0 && dB > 0) || (dA < 0 && dB < 0)) return null;
    if (Math.abs(dA - dB) < 1e-8) return null;
    const t = Math.max(0, Math.min(1, dA / (dA - dB)));
    return {
      x: Number((cA + t * (cB - cA)).toFixed(3)),
      y: Number((yA + t * (yB - yA)).toFixed(3)),
    };
  };

  for (let j = 0; j < vSteps; j++) {
    for (let i = 0; i < uSteps; i++) {
      const dTL = gridDist[j][i];
      const dTR = gridDist[j + 1][i];
      const dBR = gridDist[j + 1][i + 1];
      const dBL = gridDist[j][i + 1];

      const crossings: Point2D[] = [];
      const eTop = interpEdge(chVals[j], yVals[i], dTL, chVals[j + 1], yVals[i], dTR);
      if (eTop) crossings.push(eTop);
      const eRight = interpEdge(chVals[j + 1], yVals[i], dTR, chVals[j + 1], yVals[i + 1], dBR);
      if (eRight) crossings.push(eRight);
      const eBot = interpEdge(chVals[j + 1], yVals[i + 1], dBR, chVals[j], yVals[i + 1], dBL);
      if (eBot) crossings.push(eBot);
      const eLeft = interpEdge(chVals[j], yVals[i + 1], dBL, chVals[j], yVals[i], dTL);
      if (eLeft) crossings.push(eLeft);

      if (crossings.length === 2) {
        if (Math.hypot(crossings[0].x - crossings[1].x, crossings[0].y - crossings[1].y) > 1e-4) {
          segments.push([crossings[0], crossings[1]]);
        }
      } else if (crossings.length === 4) {
        segments.push([crossings[0], crossings[1]]);
        segments.push([crossings[2], crossings[3]]);
      }
    }
  }

  // Stitch connected segments into smooth polylines
  const used = new Array<boolean>(segments.length).fill(false);
  const polylines: Point2D[][] = [];
  const near = (a: Point2D, b: Point2D) =>
    Math.hypot((a.x - b.x) / totalLen, (a.y - b.y) / Math.max(0.5, totalPerimeter)) < 2.5e-3;

  for (let idx = 0; idx < segments.length; idx++) {
    if (used[idx]) continue;
    used[idx] = true;
    const chain: Point2D[] = [segments[idx][0], segments[idx][1]];

    let extended = true;
    while (extended) {
      extended = false;
      for (let k = 0; k < segments.length; k++) {
        if (used[k]) continue;
        const [s0, s1] = segments[k];
        const tail = chain[chain.length - 1];
        const head = chain[0];
        if (near(tail, s0)) {
          chain.push(s1);
          used[k] = true;
          extended = true;
        } else if (near(tail, s1)) {
          chain.push(s0);
          used[k] = true;
          extended = true;
        } else if (near(head, s1)) {
          chain.unshift(s0);
          used[k] = true;
          extended = true;
        } else if (near(head, s0)) {
          chain.unshift(s1);
          used[k] = true;
          extended = true;
        }
      }
    }
    if (chain.length >= 2) {
      polylines.push(chain);
    }
  }

  // Summarize intersected zones & pulls
  const zonesSet = new Set<string>();
  const isShaftMode = excavationMode === 'SHAFT';
  const qArc = totalPerimeter / 4;
  let totalCutLen = 0;

  for (const poly of polylines) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      if (isShaftMode) {
        if (p.y < qArc) zonesSet.add('1. NE');
        else if (p.y < qArc * 2) zonesSet.add('2. ES');
        else if (p.y < qArc * 3) zonesSet.add('3. SW');
        else zonesSet.add('4. WN');
      } else {
        if (p.y < leftWallHeight - 0.05) zonesSet.add('Left Wall');
        else if (p.y <= leftWallHeight + crownWidth + 0.05) zonesSet.add('Crown Arch');
        else zonesSet.add('Right Wall');
      }
      if (i > 0) {
        const prev3 = unrolledToTunnel3D(
          poly[i - 1].x,
          poly[i - 1].y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        const cur3 = unrolledToTunnel3D(
          p.x,
          p.y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        totalCutLen += prev3.distanceTo(cur3);
      }
    }
  }

  const pullsSet = new Set<string>();
  const visiblePulls = matchedPulls.filter((mp) => mp.toRd > fromRd && mp.fromRd < toRd);
  for (const poly of polylines) {
    for (const p of poly) {
      for (const mp of visiblePulls) {
        if (p.x >= mp.fromRd - 0.05 && p.x <= mp.toRd + 0.05) {
          pullsSet.add(`${mp.pullLabel} (${mp.fromRd.toFixed(1)}–${mp.toRd.toFixed(1)}m)`);
        }
      }
    }
  }

  return {
    polylines,
    zonesCut: Array.from(zonesSet),
    pullsCutLabels: Array.from(pullsSet),
    cutsMultiplePulls: pullsSet.size > 1,
    totalCutLengthM: Number(totalCutLen.toFixed(2)),
  };
}

export const ContinuousTunnel3DCanvas: React.FC<ContinuousTunnel3DCanvasProps> = ({
  dataset,
  selectedTraceId,
  onSelectTrace,
  onUpdateTrace,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const reqIdRef = useRef<{ id: number }>({ id: 0 });
  const requestRenderRef = useRef<(() => void) | null>(null);
  const proceduralRockTexRef = useRef<ProceduralPbrTextureSet | null>(null);
  const stripSvgRef = useRef<SVGSVGElement | null>(null);
  const stripTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const tunnelMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const pullFaceSvgRef = useRef<SVGSVGElement | null>(null);
  const pullFaceTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const pullFaceMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);

  // Interaction & Orbit (Single-finger orbit + 2-finger pinch-zoom & move)
  const isPointerDownRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const activeButtonRef = useRef<number>(0);
  const maxMoveDistRef = useRef<number>(0);
  const wasMultiTouchRef = useRef<boolean>(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
  } | null>(null);
  const cameraOrbitRef = useRef({
    radius: 35,
    theta: 0.7, // azimuthal angle (rad)
    phi: 1.1, // polar angle (rad)
    target: new THREE.Vector3(0, 4, 15),
  });
  const desiredOrbitRef = useRef<{
    active: boolean;
    radius: number;
    theta: number;
    phi: number;
    target: THREE.Vector3;
  }>({
    active: false,
    radius: 35,
    theta: 0.7,
    phi: 1.1,
    target: new THREE.Vector3(0, 4, 15),
  });

  // Display Settings — clean 3D view of continuous 2D log + Lithology & Dip Surface toggles + 3D Pull Face
  const [colorMode, setColorMode] = useState<'color' | 'bw'>('color');
  const [showLithology, setShowLithology] = useState<boolean>(true);
  const [showDipSurface, setShowDipSurface] = useState<boolean>(true);
  const [showJointPlanes, setShowJointPlanes] = useState<boolean>(false);
  const [showWedgeBlocks, setShowWedgeBlocks] = useState<boolean>(false);
  const [showChainageRings, setShowChainageRings] = useState<boolean>(false);
  const [show3DLabels, setShow3DLabels] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [tunnelOpacity, setTunnelOpacity] = useState<number>(0.95);
  const [hoveredTraceId, setHoveredTraceId] = useState<string | null>(null);
  const [sourceRefreshTick, setSourceRefreshTick] = useState<number>(0);

  // Pull Face Viewer inside 3D stage ('NONE' = Full 3D Continuous Tunnel, or selected Pull slot ID rendered as 3D Face Bulkhead)
  const [selectedPullFace3DId, setSelectedPullFace3DId] = useState<string>('NONE');
  const [openPullFaceSlot, setOpenPullFaceSlot] = useState<MatchedPullSlot | null>(null);

  // Trace editing inside 3D Inspector (Edit only — never add)
  const [isEditingLabel, setIsEditingLabel] = useState<boolean>(false);
  const [labelTextDraft, setLabelTextDraft] = useState<string>('');

  const excavationMode: 'TUNNEL' | 'SHAFT' = dataset.excavationMode || 'TUNNEL';
  const isShaft = excavationMode === 'SHAFT';

  // Dimensions
  const fromRd = dataset.viewFromRd ?? 250;
  const toRd = dataset.viewToRd ?? 300;
  const totalLengthM = Math.max(1, toRd - fromRd);

  const stripSourceData = useMemo(
    () => resolveContinuousStripSourceData(dataset),
    [dataset, sourceRefreshTick]
  );

  const visibleMatchedPulls = useMemo(
    () =>
      stripSourceData.matchedPulls.filter(
        (mp) => mp.toRd > fromRd && mp.fromRd < toRd
      ),
    [stripSourceData.matchedPulls, fromRd, toRd]
  );

  const activePullFaceSlot = useMemo(
    () => visibleMatchedPulls.find((mp) => mp.id === selectedPullFace3DId) || null,
    [visibleMatchedPulls, selectedPullFace3DId]
  );

  const driveAzimuthDeg =
    stripSourceData.sampleRound?.tunnelDriveDirection ??
    dataset.pulls?.[0]?.driveAzimuthDeg ??
    0;

  // Curved / bent tunnel centerline computed from per-pull drive directions
  const centerlineResult = useMemo(() => {
    if (isShaft) {
      return buildTunnelCenterline(fromRd, toRd, [], [], driveAzimuthDeg);
    }
    return buildTunnelCenterline(
      fromRd,
      toRd,
      dataset.pulls || [],
      visibleMatchedPulls,
      driveAzimuthDeg
    );
  }, [isShaft, fromRd, toRd, dataset.pulls, visibleMatchedPulls, driveAzimuthDeg]);

  const worldRefAzimuthDeg = isShaft ? driveAzimuthDeg : centerlineResult.baseAzimuthDeg;

  const leftWallHeight =
    (!isShaft && stripSourceData.leftWallLenM > 0 ? stripSourceData.leftWallLenM : 0) ||
    dataset.leftWallHeightM ||
    dataset.leftWallArcLengthM ||
    4.5;
  const crownWidth =
    (!isShaft && stripSourceData.crownLenM > 0 ? stripSourceData.crownLenM : 0) ||
    dataset.crownWidthM ||
    dataset.crownArcLengthM ||
    9.0;
  const rightWallHeight =
    (!isShaft && stripSourceData.rightWallLenM > 0 ? stripSourceData.rightWallLenM : 0) ||
    dataset.rightWallHeightM ||
    dataset.rightWallArcLengthM ||
    4.5;
  const tunnelWidth = dataset.tunnelDiameterWidthM || dataset.shaftDiameterM || 10.0;
  const archHeightM = dataset.tunnelArchHeightM || leftWallHeight + tunnelWidth * 0.4;
  const totalPerimeterM = isShaft
    ? Math.max(1, stripSourceData.totalPerimM || leftWallHeight + crownWidth + rightWallHeight)
    : (dataset.upperZoneWidthM || 0) + (dataset.lowerZoneWidthM || 0) ||
      leftWallHeight + crownWidth + rightWallHeight;

  const texSvgW = Math.max(680, Math.round(totalLengthM * 64));
  const texSvgH = Math.max(
    360,
    Math.round((stripSourceData.totalPerimM || totalPerimeterM) * 36)
  );
  const faceTexW = 640;
  const faceTexH = isShaft
    ? faceTexW
    : Math.max(
        360,
        Math.min(
          720,
          Math.round(
            faceTexW *
              ((stripSourceData.faceGeom.panelHeightM || archHeightM || 6.5) /
                Math.max(1, stripSourceData.faceGeom.panelWidthM || tunnelWidth || 8.0))
          )
        )
      );

  const shapeOpts: Tunnel3DShapeOptions = useMemo(
    () => ({
      tunnelShape: dataset.tunnelShape,
      archHeightM,
      customCrossSectionPoints: dataset.customCrossSectionPoints,
      hasLeftWall: dataset.hasLeftWall ?? true,
      hasCrown: dataset.hasCrown ?? true,
      hasRightWall: dataset.hasRightWall ?? true,
      hasInvert: dataset.hasInvert ?? false,
      shaftSubMode: dataset.shaftSubMode,
      centerline: isShaft ? undefined : centerlineResult.samples,
    }),
    [
      dataset.tunnelShape,
      archHeightM,
      dataset.customCrossSectionPoints,
      dataset.hasLeftWall,
      dataset.hasCrown,
      dataset.hasRightWall,
      dataset.hasInvert,
      dataset.shaftSubMode,
      isShaft,
      centerlineResult.samples,
    ]
  );

  // High-precision 3D joint inspection schedule
  const jointInspectionList = useMemo(
    () => computeContinuous3DJointInspectionSchedule(dataset),
    [dataset]
  );

  // Selected trace object & its 3D inspection record
  const activeTrace = useMemo(() => {
    return (dataset.traces || []).find((t) => t.id === selectedTraceId) || null;
  }, [dataset.traces, selectedTraceId]);

  const activeInspection = useMemo(() => {
    if (!activeTrace) return null;
    return jointInspectionList.find((j) => j.traceId === activeTrace.id) || null;
  }, [activeTrace, jointInspectionList]);

  // Sync draft label when active trace changes
  useEffect(() => {
    if (activeTrace) {
      setLabelTextDraft(activeTrace.customLabel !== undefined ? activeTrace.customLabel : activeTrace.setId);
      setIsEditingLabel(false);
    }
  }, [activeTrace?.id, activeTrace?.customLabel, activeTrace?.setId]);

  // Compute live 3D Plane & Multi-Pull Wall/Crown Cut summary whenever a joint is touched/selected
  const activeCutComputation = useMemo(() => {
    if (!activeTrace || !activeTrace.points || activeTrace.points.length < 2) return null;
    const pts3D = activeTrace.points.map((p) =>
      unrolledToTunnel3D(
        p.x,
        p.y,
        fromRd,
        toRd,
        leftWallHeight,
        crownWidth,
        rightWallHeight,
        tunnelWidth,
        excavationMode,
        totalPerimeterM,
        shapeOpts
      )
    );
    const centroid = new THREE.Vector3();
    pts3D.forEach((pt) => centroid.add(pt));
    centroid.divideScalar(pts3D.length);

    const planeEq = constructJointPlane(
      activeTrace.dipDirectionDeg,
      activeTrace.dipDeg,
      { x: 0, y: 0, z: 0 },
      worldRefAzimuthDeg,
      isShaft
    );
    const nVec = new THREE.Vector3(planeEq.normal.x, planeEq.normal.y, planeEq.normal.z);
    // Construct Three.js normal: X=transverse(b), Y=vertical(c), Z=longitudinal(a)
    const nThree = new THREE.Vector3(planeEq.normal.y, planeEq.normal.z, planeEq.normal.x).normalize();
    void nVec;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(nThree, centroid);

    const cutSummary = computePlaneCutOnTunnelSurface({
      plane,
      fromRd,
      toRd,
      leftWallHeight,
      crownWidth,
      rightWallHeight,
      tunnelWidth,
      excavationMode,
      totalPerimeter: totalPerimeterM,
      shapeOpts,
      matchedPulls: visibleMatchedPulls,
    });

    return {
      centroid,
      nThree,
      plane,
      cutSummary,
    };
  }, [
    activeTrace,
    fromRd,
    toRd,
    leftWallHeight,
    crownWidth,
    rightWallHeight,
    tunnelWidth,
    excavationMode,
    isShaft,
    totalPerimeterM,
    shapeOpts,
    worldRefAzimuthDeg,
    visibleMatchedPulls,
  ]);

  // References to 3D trace meshes for raycasting
  const traceMeshesRef = useRef<Array<{ id: string; mesh: THREE.Object3D }>>([]);

  // Initialize Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const isSoftwareGl = detectSoftwareGl();

    // 1. Scene + Subtle Horizon-Matched Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.FogExp2(0xf8fafc, 0.0022);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    cameraRef.current = camera;

    // Set initial orbit target at curved tunnel or vertical shaft center
    cameraOrbitRef.current.target.set(
      isShaft ? 0 : centerlineResult.centerX,
      isShaft ? totalLengthM * 0.5 : leftWallHeight * 0.7,
      isShaft ? 0 : centerlineResult.centerZ
    );
    cameraOrbitRef.current.radius = Math.max(25, centerlineResult.spanXZ * 0.85);
    desiredOrbitRef.current.target.copy(cameraOrbitRef.current.target);
    desiredOrbitRef.current.radius = cameraOrbitRef.current.radius;
    desiredOrbitRef.current.theta = cameraOrbitRef.current.theta;
    desiredOrbitRef.current.phi = cameraOrbitRef.current.phi;

    const updateCameraPos = () => {
      const { radius, theta, phi, target } = cameraOrbitRef.current;
      const x = target.x + radius * Math.sin(phi) * Math.sin(theta);
      const y = target.y + radius * Math.cos(phi);
      const z = target.z + radius * Math.sin(phi) * Math.cos(theta);
      camera.position.set(x, y, z);
      camera.lookAt(target);
    };
    updateCameraPos();

    // 3. Renderer (ACESFilmic + SRGB + Software-WebGL guarded cost)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Studio Environment Map & Balanced Neutral 3-Point Lighting (preserves true 2D pastel lithology fills)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    proceduralRockTexRef.current?.dispose();
    proceduralRockTexRef.current = createProceduralRockTextures(
      maxAniso,
      Math.max(2, Math.round(totalLengthM / 6)),
      2
    );

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 0.68);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xfffbeb, 0.42);
    dirLight1.position.set(28, 42, 20);
    dirLight1.castShadow = !isSoftwareGl;
    dirLight1.shadow.bias = -0.0005;
    dirLight1.shadow.normalBias = 0.02;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xe0f2fe, 0.24);
    dirLight2.position.set(-28, 22, -12);
    scene.add(dirLight2);

    // 5. Floor Reference Grid
    const gridHelper = new THREE.GridHelper(
      Math.max(80, centerlineResult.spanXZ + 35),
      44,
      0x94a3b8,
      0xe2e8f0
    );
    gridHelper.position.set(
      isShaft ? 0 : centerlineResult.centerX,
      -0.05,
      isShaft ? 0 : centerlineResult.centerZ
    );
    gridHelperRef.current = gridHelper;
    scene.add(gridHelper);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // On-demand coalesced render loop + exponential camera preset damping
    let renderBusy = false;
    let renderDirty = false;
    let contextLost = false;
    let disposed = false;
    let lastTickMs = performance.now();

    const requestRender = () => {
      if (disposed || contextLost || document.visibilityState === 'hidden') return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      reqIdRef.current.id = requestAnimationFrame((nowMs) => {
        renderDirty = false;
        if (disposed || contextLost || document.visibilityState === 'hidden') {
          renderBusy = false;
          return;
        }
        const dt = Math.min(Math.max((nowMs - lastTickMs) * 0.001, 0.001), 0.05);
        lastTickMs = nowMs;

        let animatingCamera = false;
        if (desiredOrbitRef.current.active) {
          const cur = cameraOrbitRef.current;
          const tgt = desiredOrbitRef.current;
          cur.radius = THREE.MathUtils.damp(cur.radius, tgt.radius, 11, dt);
          cur.theta = THREE.MathUtils.damp(cur.theta, tgt.theta, 11, dt);
          cur.phi = THREE.MathUtils.damp(cur.phi, tgt.phi, 11, dt);
          cur.target.x = THREE.MathUtils.damp(cur.target.x, tgt.target.x, 11, dt);
          cur.target.y = THREE.MathUtils.damp(cur.target.y, tgt.target.y, 11, dt);
          cur.target.z = THREE.MathUtils.damp(cur.target.z, tgt.target.z, 11, dt);
          updateCameraPos();

          const settled =
            Math.abs(cur.radius - tgt.radius) < 0.04 &&
            Math.abs(cur.theta - tgt.theta) < 0.004 &&
            Math.abs(cur.phi - tgt.phi) < 0.004 &&
            cur.target.distanceTo(tgt.target) < 0.03;
          if (settled) {
            cur.radius = tgt.radius;
            cur.theta = tgt.theta;
            cur.phi = tgt.phi;
            cur.target.copy(tgt.target);
            tgt.active = false;
            updateCameraPos();
          } else {
            animatingCamera = true;
          }
        }

        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (!disposed && !contextLost && (renderDirty || animatingCamera)) requestRender();
        };
        if (isSoftwareGl) afterDrawSync(renderer, reqIdRef.current, done);
        else done();
      });
    };

    const detachContextListeners = attachWebGLContextLossHandlers(renderer, {
      onLost: () => {
        contextLost = true;
        renderBusy = false;
        cancelAnimationFrame(reqIdRef.current.id);
        clearTimeout(reqIdRef.current.id);
      },
      onRestored: () => {
        contextLost = false;
        requestRender();
      },
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    requestRenderRef.current = requestRender;
    requestRender();

    // Resize handler
    const handleResize = () => {
      if (!container || !renderer || !camera || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObs?.observe(container);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      detachContextListeners();
      resizeObs?.disconnect();
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(reqIdRef.current.id);
      clearTimeout(reqIdRef.current.id);
      proceduralRockTexRef.current?.dispose();
      proceduralRockTexRef.current = null;
      stripTextureRef.current?.dispose();
      stripTextureRef.current = null;
      pullFaceTextureRef.current?.dispose();
      pullFaceTextureRef.current = null;
      tunnelMatRef.current = null;
      pullFaceMatRef.current = null;
      gridHelperRef.current = null;
      requestRenderRef.current = null;
      disposeThreeScene(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [totalLengthM, leftWallHeight, isShaft]);

  // Rasterize the exact continuous 2D strip SVG natively at high DPI for crisp 1:1 3D wrapping
  useEffect(() => {
    const svgEl = stripSvgRef.current;
    if (!svgEl) return;

    let cancelled = false;
    let objectUrl: string | null = null;

    const isSoftwareGl = detectSoftwareGl();
    const gpuMaxTex = rendererRef.current?.capabilities.maxTextureSize || 4096;
    const maxW = isSoftwareGl ? Math.min(4096, gpuMaxTex) : Math.min(8192, gpuMaxTex);
    const maxH = isSoftwareGl ? Math.min(1536, gpuMaxTex) : Math.min(2560, gpuMaxTex);
    const targetW = Math.max(2048, Math.min(maxW, Math.round(texSvgW * 2.2)));
    const targetH = Math.max(1280, Math.min(maxH, Math.round(texSvgH * 2.6)));

    const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
    clonedSvg.setAttribute('width', String(targetW));
    clonedSvg.setAttribute('height', String(targetH));
    clonedSvg.setAttribute('viewBox', `0 0 ${texSvgW} ${texSvgH}`);
    clonedSvg.setAttribute('preserveAspectRatio', 'none');
    clonedSvg.setAttribute('shape-rendering', 'geometricPrecision');

    const svgXml = new XMLSerializer().serializeToString(clonedSvg);
    const blob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    objectUrl = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      if (cancelled) return;

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const newTex = new THREE.CanvasTexture(canvas);
      newTex.colorSpace = THREE.SRGBColorSpace;
      newTex.wrapS = THREE.ClampToEdgeWrapping;
      newTex.wrapT = THREE.ClampToEdgeWrapping;
      newTex.minFilter = THREE.LinearMipmapLinearFilter;
      newTex.magFilter = THREE.LinearFilter;
      newTex.anisotropy = Math.min(16, rendererRef.current?.capabilities.getMaxAnisotropy() || 4);
      newTex.needsUpdate = true;

      const prevTex = stripTextureRef.current;
      stripTextureRef.current = newTex;
      if (tunnelMatRef.current) {
        tunnelMatRef.current.map = newTex;
        tunnelMatRef.current.needsUpdate = true;
      }
      if (prevTex && prevTex !== newTex) {
        prevTex.dispose();
      }
      requestRenderRef.current?.();
    };
    img.onerror = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
    img.src = objectUrl;

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
  }, [dataset, stripSourceData, colorMode, showLithology, showDipSurface, fromRd, toRd, selectedTraceId, texSvgW, texSvgH]);

  // Rasterize selected Pull's exact 2D Face SVG natively at high DPI for 1:1 3D bulkhead mapping
  useEffect(() => {
    if (!activePullFaceSlot) {
      const prev = pullFaceTextureRef.current;
      pullFaceTextureRef.current = null;
      if (pullFaceMatRef.current) {
        pullFaceMatRef.current.map = null;
        pullFaceMatRef.current.needsUpdate = true;
      }
      if (prev) prev.dispose();
      requestRenderRef.current?.();
      return;
    }

    const svgEl = pullFaceSvgRef.current;
    if (!svgEl) return;

    let cancelled = false;
    let objectUrl: string | null = null;

    const isSoftwareGl = detectSoftwareGl();
    const gpuMaxTex = rendererRef.current?.capabilities.maxTextureSize || 4096;
    const maxFaceDim = isSoftwareGl ? Math.min(1536, gpuMaxTex) : Math.min(2048, gpuMaxTex);
    const targetW = Math.max(1024, Math.min(maxFaceDim, faceTexW * 2));
    const targetH = Math.max(1024, Math.min(maxFaceDim, faceTexH * 2));

    const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
    clonedSvg.setAttribute('width', String(targetW));
    clonedSvg.setAttribute('height', String(targetH));
    clonedSvg.setAttribute('viewBox', `0 0 ${faceTexW} ${faceTexH}`);
    clonedSvg.setAttribute('preserveAspectRatio', 'none');
    clonedSvg.setAttribute('shape-rendering', 'geometricPrecision');

    const svgXml = new XMLSerializer().serializeToString(clonedSvg);
    const blob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    objectUrl = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      if (cancelled) return;

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const newTex = new THREE.CanvasTexture(canvas);
      newTex.colorSpace = THREE.SRGBColorSpace;
      newTex.wrapS = THREE.ClampToEdgeWrapping;
      newTex.wrapT = THREE.ClampToEdgeWrapping;
      newTex.minFilter = THREE.LinearMipmapLinearFilter;
      newTex.magFilter = THREE.LinearFilter;
      newTex.anisotropy = Math.min(16, rendererRef.current?.capabilities.getMaxAnisotropy() || 4);
      newTex.needsUpdate = true;

      const prevTex = pullFaceTextureRef.current;
      pullFaceTextureRef.current = newTex;
      if (pullFaceMatRef.current) {
        pullFaceMatRef.current.map = newTex;
        pullFaceMatRef.current.needsUpdate = true;
      }
      if (prevTex && prevTex !== newTex) {
        prevTex.dispose();
      }
      requestRenderRef.current?.();
    };
    img.onerror = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
    img.src = objectUrl;

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
  }, [activePullFaceSlot, stripSourceData, colorMode, showLithology, showDipSurface, faceTexW, faceTexH]);

  // Re-build 3D tunnel meshes when dataset, traces, or display settings change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Remove previous dynamic objects (tagged with userData.isTunnelEntity)
    const toRemove: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj.userData?.isTunnelEntity) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => {
      scene.remove(obj);
      if ((obj as any).geometry) (obj as any).geometry.dispose();
      if ((obj as any).material) {
        if (Array.isArray((obj as any).material)) {
          (obj as any).material.forEach((m: any) => m.dispose());
        } else {
          (obj as any).material.dispose();
        }
      }
    });
    traceMeshesRef.current = [];

    // Keep floor reference grid centered under the bent tunnel centerline
    if (gridHelperRef.current) {
      gridHelperRef.current.position.set(
        isShaft ? 0 : centerlineResult.centerX,
        -0.05,
        isShaft ? 0 : centerlineResult.centerZ
      );
    }

    // 1. Build Horseshoe / Curved Tunnel Mesh (Continuous Extruded Profile, optionally cut at activePullFaceSlot.toRd)
    const uSegments = 48; // perimeter resolution matching Pull Face contour
    const baseVSegments = Math.max(10, Math.round(totalLengthM * 2)); // length resolution
    const totalPerimeter = totalPerimeterM;
    const faceCutRd = activePullFaceSlot
      ? Math.max(fromRd + 0.2, Math.min(toRd, activePullFaceSlot.toRd))
      : null;

    const chSamples: number[] = [];
    for (let j = 0; j <= baseVSegments; j++) {
      const ch = fromRd + (j / baseVSegments) * totalLengthM;
      if (faceCutRd !== null && Math.abs(ch - faceCutRd) < 0.025) continue;
      chSamples.push(ch);
    }
    if (faceCutRd !== null) {
      chSamples.push(faceCutRd);
      chSamples.sort((a, b) => a - b);
    }
    const vCount = chSamples.length - 1;

    const positions: number[] = [];
    const uvs: number[] = [];
    const solidIndices: number[] = [];
    const aheadIndices: number[] = [];

    for (let j = 0; j <= vCount; j++) {
      const ch = chSamples[j];
      const v = (ch - fromRd) / totalLengthM;
      for (let i = 0; i <= uSegments; i++) {
        const u = i / uSegments;
        const yPerim = u * totalPerimeter;
        const pt = unrolledToTunnel3D(
          ch,
          yPerim,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        positions.push(pt.x, pt.y, pt.z);
        uvs.push(v, 1 - u);
      }
    }

    const hasCustomPts = Boolean(
      shapeOpts.customCrossSectionPoints && shapeOpts.customCrossSectionPoints.length >= 2
    );

    for (let j = 0; j < vCount; j++) {
      const segMidCh = (chSamples[j] + chSamples[j + 1]) * 0.5;
      const isAheadOfPullFace = faceCutRd !== null && segMidCh > faceCutRd;
      const targetIdxArr = isAheadOfPullFace ? aheadIndices : solidIndices;
      for (let i = 0; i < uSegments; i++) {
        // Skip open sides when not using a continuous custom polyline
        if (!isShaft && !hasCustomPts) {
          const midY = ((i + 0.5) / uSegments) * totalPerimeter;
          if (midY <= leftWallHeight && shapeOpts.hasLeftWall === false) continue;
          if (
            midY > leftWallHeight &&
            midY <= leftWallHeight + crownWidth &&
            shapeOpts.hasCrown === false
          )
            continue;
          if (midY > leftWallHeight + crownWidth && shapeOpts.hasRightWall === false) continue;
        }
        const a = j * (uSegments + 1) + i;
        const b = (j + 1) * (uSegments + 1) + i;
        const c = (j + 1) * (uSegments + 1) + (i + 1);
        const d = j * (uSegments + 1) + (i + 1);
        targetIdxArr.push(a, b, d);
        targetIdxArr.push(b, c, d);
      }
    }

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tunnelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tunnelGeo.setIndex(solidIndices);
    tunnelGeo.computeVertexNormals();

    const tunnelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stripTextureRef.current || null,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
      transparent: tunnelOpacity < 0.99,
      opacity: tunnelOpacity,
      depthWrite: tunnelOpacity >= 0.85,
    });
    tunnelMatRef.current = tunnelMat;

    const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
    tunnelMesh.userData.isTunnelEntity = true;
    scene.add(tunnelMesh);

    // Ghost wireframe for tunnel sections ahead of the inspected Pull Face bulkhead
    if (aheadIndices.length > 0) {
      const aheadGeo = new THREE.BufferGeometry();
      aheadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions.slice(), 3));
      aheadGeo.setIndex(aheadIndices);
      const aheadMat = new THREE.MeshBasicMaterial({
        color: 0x64748b,
        wireframe: true,
        transparent: true,
        opacity: 0.14,
      });
      const aheadMesh = new THREE.Mesh(aheadGeo, aheadMat);
      aheadMesh.userData.isTunnelEntity = true;
      scene.add(aheadMesh);
    }

    // 1B. Render 3D Pull Face Bulkhead inside the tunnel/shaft at faceCutRd when a Pull Face is selected
    if (activePullFaceSlot && faceCutRd !== null) {
      const pullFaceMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pullFaceTextureRef.current || null,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.16,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      pullFaceMatRef.current = pullFaceMat;

      let faceLabelPos = new THREE.Vector3();

      if (isShaft) {
        const shaftR = tunnelWidth / 2;
        const faceYHeight = Math.max(0, totalLengthM - (faceCutRd - fromRd));
        const segs = 48;
        const startAng =
          shapeOpts.shaftSubMode === 'HALF_CIRCLE_LEFT' ? Math.PI : 0;
        const sweepAng =
          shapeOpts.shaftSubMode && shapeOpts.shaftSubMode !== 'FULL_CIRCLE'
            ? Math.PI
            : Math.PI * 2;
        const fVerts: number[] = [0, faceYHeight, 0];
        const fUvs: number[] = [0.5, 0.5];
        const fIdx: number[] = [];
        const rimPts: THREE.Vector3[] = [];
        for (let k = 0; k <= segs; k++) {
          const ang = startAng + (k / segs) * sweepAng;
          const vx = shaftR * Math.sin(ang);
          const vz = -shaftR * Math.cos(ang);
          fVerts.push(vx, faceYHeight, vz);
          fUvs.push((vx + shaftR) / (2 * shaftR), (-vz + shaftR) / (2 * shaftR));
          rimPts.push(new THREE.Vector3(vx, faceYHeight + 0.02, vz));
          if (k < segs) {
            fIdx.push(0, k + 1, k + 2);
          }
        }
        const fGeo = new THREE.BufferGeometry();
        fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
        fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
        fGeo.setIndex(fIdx);
        fGeo.computeVertexNormals();
        const fMesh = new THREE.Mesh(fGeo, pullFaceMat);
        fMesh.userData.isTunnelEntity = true;
        scene.add(fMesh);

        const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPts);
        const rimMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
        const rimLine = new THREE.Line(rimGeo, rimMat);
        rimLine.userData.isTunnelEntity = true;
        scene.add(rimLine);

        faceLabelPos = new THREE.Vector3(0, faceYHeight + 0.8, -shaftR - 0.5);
      } else {
        const faceFrame = sampleTunnelCenterlineFrame(
          faceCutRd,
          fromRd,
          centerlineResult.samples
        );
        const segs = 48;
        const localContour: Array<{ x: number; y: number }> = [];
        for (let k = 0; k <= segs; k++) {
          const yP = (k / segs) * totalPerimeter;
          const lp = computeLocalTunnelSectionPoint(
            yP,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            totalPerimeter,
            shapeOpts
          );
          const prev = localContour[localContour.length - 1];
          if (!prev || Math.hypot(lp.x - prev.x, lp.y - prev.y) > 0.01) {
            localContour.push(lp);
          }
        }
        if (localContour.length >= 3) {
          let xMin = Infinity;
          let xMax = -Infinity;
          let yMin = Infinity;
          let yMax = -Infinity;
          localContour.forEach((p) => {
            if (p.x < xMin) xMin = p.x;
            if (p.x > xMax) xMax = p.x;
            if (p.y < yMin) yMin = p.y;
            if (p.y > yMax) yMax = p.y;
          });
          const spanX = Math.max(0.1, xMax - xMin);
          const spanY = Math.max(0.1, yMax - yMin);

          const vec2Contour = localContour.map((p) => new THREE.Vector2(p.x, p.y));
          const triangles = THREE.ShapeUtils.triangulateShape(vec2Contour, []);
          const fVerts: number[] = [];
          const fUvs: number[] = [];
          const fIdx: number[] = [];
          const rimPts: THREE.Vector3[] = [];

          localContour.forEach((p) => {
            const wx = faceFrame.center.x + faceFrame.right.x * p.x;
            const wy = p.y;
            const wz = faceFrame.center.z + faceFrame.right.z * p.x;
            fVerts.push(wx, wy, wz);
            fUvs.push((p.x - xMin) / spanX, (p.y - yMin) / spanY);
            rimPts.push(new THREE.Vector3(wx, wy, wz));
          });
          rimPts.push(rimPts[0].clone());

          triangles.forEach((tri) => {
            fIdx.push(tri[0], tri[1], tri[2]);
          });

          const fGeo = new THREE.BufferGeometry();
          fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
          fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
          fGeo.setIndex(fIdx);
          fGeo.computeVertexNormals();

          const fMesh = new THREE.Mesh(fGeo, pullFaceMat);
          fMesh.userData.isTunnelEntity = true;
          scene.add(fMesh);

          const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPts);
          const rimMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
          const rimLine = new THREE.Line(rimGeo, rimMat);
          rimLine.userData.isTunnelEntity = true;
          scene.add(rimLine);

          faceLabelPos = new THREE.Vector3(
            faceFrame.center.x,
            yMax + 0.65,
            faceFrame.center.z
          );
        }
      }

      // Crisp Billboard Badge above the selected 3D Pull Face bulkhead
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 340;
      badgeCanvas.height = 54;
      const bCtx = badgeCanvas.getContext('2d');
      if (bCtx) {
        bCtx.fillStyle = 'rgba(30, 58, 138, 0.94)';
        bCtx.strokeStyle = '#93c5fd';
        bCtx.lineWidth = 2;
        bCtx.beginPath();
        bCtx.roundRect(4, 4, 332, 46, 10);
        bCtx.fill();
        bCtx.stroke();

        bCtx.fillStyle = '#ffffff';
        bCtx.font = 'bold 20px monospace';
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        bCtx.fillText(
          `${activePullFaceSlot.pullLabel} FACE · ${isShaft ? 'DEPTH' : 'RD'} ${faceCutRd.toFixed(1)}m`,
          170,
          28
        );

        const bTex = new THREE.CanvasTexture(badgeCanvas);
        const bMat = new THREE.SpriteMaterial({
          map: bTex,
          transparent: true,
          depthTest: false,
        });
        const bSprite = new THREE.Sprite(bMat);
        bSprite.position.copy(faceLabelPos);
        bSprite.scale.set(3.2, 0.5, 1);
        bSprite.userData.isTunnelEntity = true;
        scene.add(bSprite);
      }
    } else {
      pullFaceMatRef.current = null;
    }

    // Optional Invert Floor Slab following curved tunnel centerline up to active face cut
    if (!isShaft && shapeOpts.hasInvert) {
      const solidChs = chSamples.filter(
        (c) => faceCutRd === null || c <= faceCutRd + 1e-4
      );
      if (solidChs.length >= 2) {
        const invVerts: number[] = [];
        const invIndices: number[] = [];
        solidChs.forEach((ch, idx) => {
          const pL = unrolledToTunnel3D(
            ch,
            0,
            fromRd,
            toRd,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            excavationMode,
            totalPerimeter,
            shapeOpts
          );
          const pR = unrolledToTunnel3D(
            ch,
            totalPerimeter,
            fromRd,
            toRd,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            excavationMode,
            totalPerimeter,
            shapeOpts
          );
          invVerts.push(pL.x, 0, pL.z, pR.x, 0, pR.z);
          if (idx < solidChs.length - 1) {
            const a = idx * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            invIndices.push(a, c, b, b, c, d);
          }
        });
        const invGeo = new THREE.BufferGeometry();
        invGeo.setAttribute('position', new THREE.Float32BufferAttribute(invVerts, 3));
        invGeo.setIndex(invIndices);
        invGeo.computeVertexNormals();
        const invMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: Math.min(0.65, tunnelOpacity),
        });
        const invMesh = new THREE.Mesh(invGeo, invMat);
        invMesh.userData.isTunnelEntity = true;
        scene.add(invMesh);
      }
    }

    // 2. Chainage / Shaft Depth Rings & Tick Annotations
    if (showChainageRings) {
      const ringStep = Math.max(2, Math.min(5, Math.round(totalLengthM / 6)));
      for (let ch = Math.ceil(fromRd); ch <= toRd; ch += ringStep) {
        const ringPoints: THREE.Vector3[] = [];
        for (let i = 0; i <= 36; i++) {
          const yP = (i / 36) * totalPerimeter;
          ringPoints.push(
            unrolledToTunnel3D(
              ch,
              yP,
              fromRd,
              toRd,
              leftWallHeight,
              crownWidth,
              rightWallHeight,
              tunnelWidth,
              excavationMode,
              totalPerimeter,
              shapeOpts
            )
          );
        }
        const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
        const ringMat = new THREE.LineBasicMaterial({
          color: 0x94a3b8,
          linewidth: 1.5,
        });
        const ringLine = new THREE.Line(ringGeo, ringMat);
        ringLine.userData.isTunnelEntity = true;
        scene.add(ringLine);

        // Chainage / Depth Billboard Text Sprite placed cleanly at right springline/invert margin
        const chTagPos = unrolledToTunnel3D(
          ch,
          isShaft ? 0 : totalPerimeter,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        if (isShaft) {
          chTagPos.z -= 1.05;
        } else {
          const chFrame = sampleTunnelCenterlineFrame(
            ch,
            fromRd,
            centerlineResult.samples
          );
          chTagPos.addScaledVector(chFrame.right, 0.95);
          chTagPos.y = Math.max(0.25, chTagPos.y + 0.15);
        }

        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 48;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(4, 4, 212, 40, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ea580c';
          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${isShaft ? 'DEPTH' : 'RD'} ${ch.toFixed(1)}m`, 110, 25);

          const tex = new THREE.CanvasTexture(canvas);
          const spriteMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.position.copy(chTagPos);
          sprite.scale.set(1.95, 0.42, 1);
          sprite.userData.isTunnelEntity = true;
          scene.add(sprite);
        }
      }
    }

    // 2B. Highlight Unlogged Gap Intervals (`MISSING_GAP`) in 3D with Dashed Amber Wireframe Rings
    (dataset.pulls || [])
      .filter((p) => p.status === 'MISSING_GAP')
      .forEach((gapPull) => {
        for (const boundaryRd of [gapPull.fromRd, gapPull.toRd]) {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 36; i++) {
            const yP = (i / 36) * totalPerimeter;
            pts.push(
              unrolledToTunnel3D(
                boundaryRd,
                yP,
                fromRd,
                toRd,
                leftWallHeight,
                crownWidth,
                rightWallHeight,
                tunnelWidth,
                excavationMode,
                totalPerimeter,
                shapeOpts
              )
            );
          }
          const gGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const gMat = new THREE.LineDashedMaterial({
            color: 0xd97706,
            dashSize: 0.5,
            gapSize: 0.3,
          });
          const gLine = new THREE.Line(gGeo, gMat);
          gLine.computeLineDistances();
          gLine.userData.isTunnelEntity = true;
          scene.add(gLine);
        }
      });

    // 2C. If Vertical Shaft Half-Circle Mode, render the Center Median Dividing Wall
    if (isShaft && dataset.shaftSubMode && dataset.shaftSubMode !== 'FULL_CIRCLE') {
      const medianGeo = new THREE.PlaneGeometry(tunnelWidth, totalLengthM);
      const medianMat = new THREE.MeshStandardMaterial({
        color: dataset.shaftCenterMedianStatus === 'open' ? 0xf59e0b : 0x64748b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: dataset.shaftCenterMedianStatus === 'open' ? 0.25 : 0.55,
      });
      const medianMesh = new THREE.Mesh(medianGeo, medianMat);
      medianMesh.rotation.y = Math.PI / 2;
      medianMesh.position.set(0, totalLengthM / 2, 0);
      medianMesh.userData.isTunnelEntity = true;
      scene.add(medianMesh);
    }

    // 3. Optional 3D Groundwater Seepage Spheres (2D water marks already render on the wrapped strip texture)
    if (showLithology && showJointPlanes) {
      (dataset.waterSymbols || []).forEach((ws) => {
        const pos3D = unrolledToTunnel3D(
          ws.position.x,
          ws.position.y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        const cond = ws.condition || 'Dry';
        const wColor =
          cond === 'Flowing'
            ? 0x1d4ed8
            : cond === 'Dripping'
            ? 0x0284c7
            : cond === 'Wet'
            ? 0x0ea5e9
            : cond === 'Moist/Damp'
            ? 0x38bdf8
            : 0x64748b;
        const dropGeo = new THREE.SphereGeometry(cond === 'Dry' ? 0.08 : 0.14, 12, 12);
        const dropMat = new THREE.MeshStandardMaterial({
          color: wColor,
          emissive: wColor,
          emissiveIntensity: cond === 'Dry' ? 0.15 : 0.55,
          roughness: 0.2,
        });
        const dropMesh = new THREE.Mesh(dropGeo, dropMat);
        dropMesh.position.copy(pos3D);
        dropMesh.userData.isTunnelEntity = true;
        scene.add(dropMesh);
      });
    }

    // 4. Interactive Raycast Hit Proxies + Highlighted / 3D Joint Traces
    const placed3DLabelPositions: THREE.Vector3[] = [];

    (dataset.traces || []).forEach((trace, traceIdx) => {
      const points = trace.points || [];
      if (points.length < 2) return;

      const isSelected = trace.id === selectedTraceId;
      const isHovered = trace.id === hoveredTraceId;
      const colorHex = resolveStripTraceColor(trace);
      const colorNum = parseInt(colorHex.replace('#', '0x'), 16) || 0x3b82f6;

      // Convert 2D points to 3D curve
      const pts3D = points.map((p) =>
        unrolledToTunnel3D(
          p.x,
          p.y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        )
      );

      // Create a smooth 3D CatmullRom curve for raycasting and optional 3D highlight tube
      const curve = new THREE.CatmullRomCurve3(pts3D, false, 'chordal');
      if (showJointPlanes || isSelected || isHovered) {
        const tubeRadius = isSelected ? 0.055 : isHovered ? 0.042 : 0.024;
        const tubeGeo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 4), tubeRadius, 8, false);

        const tubeMat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xf59e0b : isHovered ? 0x38bdf8 : colorNum,
          roughness: 0.3,
          metalness: 0.1,
          emissive: isSelected ? 0x78350f : isHovered ? 0x075985 : 0x000000,
          emissiveIntensity: isSelected ? 0.6 : 0.3,
        });

        const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        tubeMesh.userData = { isTunnelEntity: true, traceId: trace.id };
        scene.add(tubeMesh);
      }

      // Invisible wider raycast hit proxy so crisp joints on the 2D strip texture remain effortless to click/hover
      const hitProxyGeo = new THREE.TubeGeometry(curve, Math.max(10, points.length * 3), 0.18, 6, false);
      const hitProxyMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitProxyMesh = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      hitProxyMesh.userData = { isTunnelEntity: true, traceId: trace.id };
      scene.add(hitProxyMesh);
      traceMeshesRef.current.push({ id: trace.id, mesh: hitProxyMesh });

      // Calculate centroid of trace in 3D
      const centroid3D = new THREE.Vector3();
      pts3D.forEach((p) => centroid3D.add(p));
      centroid3D.divideScalar(pts3D.length);

      // 5. Related 3D Joint Plane & Live Intersection Cuts across Pulls / Walls / Crown
      // Automatically shown whenever the user touches/selects a joint (or if showJointPlanes is toggled on)
      if (isSelected || showJointPlanes) {
        const planeEq = constructJointPlane(
          trace.dipDirectionDeg,
          trace.dipDeg,
          { x: 0, y: 0, z: 0 },
          worldRefAzimuthDeg,
          isShaft
        );
        const normal = new THREE.Vector3(
          planeEq.normal.y,
          planeEq.normal.z,
          planeEq.normal.x
        ).normalize();
        const planeObj = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, centroid3D);

        if (isSelected) {
          // Full clipped 3D geological plane spanning the curved tunnel/shaft cross-section & cut corridor
          const padSpan = Math.min(totalLengthM, Math.max(4, tunnelWidth * 0.85));
          const halfW = tunnelWidth * 0.65;
          let minBox: THREE.Vector3;
          let maxBox: THREE.Vector3;
          if (isShaft) {
            minBox = new THREE.Vector3(-halfW, -0.3, -halfW);
            maxBox = new THREE.Vector3(halfW, totalLengthM + 0.3, halfW);
          } else {
            const traceChs = points.map((p) => p.x);
            const chStart = Math.max(fromRd - 0.3, Math.min(...traceChs) - padSpan);
            const chEnd = Math.min(toRd + 0.3, Math.max(...traceChs) + padSpan);
            let minBX = centroid3D.x;
            let maxBX = centroid3D.x;
            let minBZ = centroid3D.z;
            let maxBZ = centroid3D.z;
            for (let s = 0; s <= 12; s++) {
              const sc = chStart + (s / 12) * Math.max(0.2, chEnd - chStart);
              const sf = sampleTunnelCenterlineFrame(sc, fromRd, centerlineResult.samples);
              if (sf.center.x < minBX) minBX = sf.center.x;
              if (sf.center.x > maxBX) maxBX = sf.center.x;
              if (sf.center.z < minBZ) minBZ = sf.center.z;
              if (sf.center.z > maxBZ) maxBZ = sf.center.z;
            }
            minBox = new THREE.Vector3(minBX - halfW, -0.25, minBZ - halfW);
            maxBox = new THREE.Vector3(
              maxBX + halfW,
              Math.max(leftWallHeight + 1, archHeightM + 0.8),
              maxBZ + halfW
            );
          }

          const polyPts = buildBoxClippedPlanePolygon(planeObj, minBox, maxBox);
          if (polyPts.length >= 3) {
            const pVerts: number[] = [];
            for (let pi = 1; pi < polyPts.length - 1; pi++) {
              pVerts.push(
                polyPts[0].x, polyPts[0].y, polyPts[0].z,
                polyPts[pi].x, polyPts[pi].y, polyPts[pi].z,
                polyPts[pi + 1].x, polyPts[pi + 1].y, polyPts[pi + 1].z
              );
            }
            const planeGeo = new THREE.BufferGeometry();
            planeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pVerts, 3));
            planeGeo.computeVertexNormals();
            const planeMat = new THREE.MeshStandardMaterial({
              color: 0xf59e0b,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.26,
              roughness: 0.45,
              depthWrite: false,
            });
            const planeMesh = new THREE.Mesh(planeGeo, planeMat);
            planeMesh.userData = { isTunnelEntity: true, traceId: trace.id };
            scene.add(planeMesh);

            const borderGeo = new THREE.BufferGeometry().setFromPoints([...polyPts, polyPts[0]]);
            const borderMat = new THREE.LineBasicMaterial({
              color: 0xd97706,
              transparent: true,
              opacity: 0.9,
            });
            const borderLine = new THREE.Line(borderGeo, borderMat);
            borderLine.userData.isTunnelEntity = true;
            scene.add(borderLine);
          }

          // Live preview of where this plane cuts all walls, crown, and adjacent pulls in 3D
          const previewCutPolys =
            activeCutComputation?.cutSummary.polylines || [];
          previewCutPolys.forEach((poly) => {
            if (poly.length < 2) return;
            const cutPts3D = poly.map((p2) =>
              unrolledToTunnel3D(
                p2.x,
                p2.y,
                fromRd,
                toRd,
                leftWallHeight,
                crownWidth,
                rightWallHeight,
                tunnelWidth,
                excavationMode,
                totalPerimeter,
                shapeOpts
              )
            );
            const cutGeo = new THREE.BufferGeometry().setFromPoints(cutPts3D);
            const cutMat = new THREE.LineDashedMaterial({
              color: 0x0284c7,
              dashSize: 0.38,
              gapSize: 0.2,
              depthTest: false,
            });
            const cutLine = new THREE.Line(cutGeo, cutMat);
            cutLine.computeLineDistances();
            cutLine.renderOrder = 3;
            cutLine.userData.isTunnelEntity = true;
            scene.add(cutLine);
          });
        } else {
          // Compact disc for unselected traces when '3D Planes' toggle is enabled
          const span3D = Math.hypot(
            pts3D[pts3D.length - 1].x - pts3D[0].x,
            pts3D[pts3D.length - 1].z - pts3D[0].z
          );
          const discRadius = isHovered
            ? Math.max(0.95, Math.min(1.45, span3D * 0.32))
            : Math.max(0.48, Math.min(0.82, span3D * 0.2));
          const discGeo = new THREE.CircleGeometry(discRadius, 28);
          const defaultNormal = new THREE.Vector3(0, 0, 1);
          const quaternion = new THREE.Quaternion().setFromUnitVectors(defaultNormal, normal);

          const discMat = new THREE.MeshStandardMaterial({
            color: colorNum,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isHovered ? 0.28 : 0.14,
            roughness: 0.5,
            depthWrite: false,
          });
          const discMesh = new THREE.Mesh(discGeo, discMat);
          discMesh.position.copy(centroid3D);
          discMesh.quaternion.copy(quaternion);
          discMesh.userData = { isTunnelEntity: true, traceId: trace.id };
          scene.add(discMesh);
        }
      }

      // 5A. Render permanently Fed Plane Cuts on 3D surface even when deselected
      if (trace.fedCutPolylines && trace.fedCutPolylines.length > 0) {
        trace.fedCutPolylines.forEach((poly) => {
          if (poly.length < 2) return;
          const fedPts3D = poly.map((p2) =>
            unrolledToTunnel3D(
              p2.x,
              p2.y,
              fromRd,
              toRd,
              leftWallHeight,
              crownWidth,
              rightWallHeight,
              tunnelWidth,
              excavationMode,
              totalPerimeter,
              shapeOpts
            )
          );
          const fedGeo = new THREE.BufferGeometry().setFromPoints(fedPts3D);
          const fedMat = new THREE.LineDashedMaterial({
            color: isSelected ? 0xf59e0b : colorNum,
            dashSize: 0.42,
            gapSize: 0.22,
          });
          const fedLine = new THREE.Line(fedGeo, fedMat);
          fedLine.computeLineDistances();
          fedLine.userData = { isTunnelEntity: true, traceId: trace.id };
          scene.add(fedLine);
        });
      }

      // 5B. 3D Tetrahedral Kinematic Wedge Block ONLY on Selected or Critical Traces
      const insp = jointInspectionList.find((j) => j.traceId === trace.id);
      const isCritWedge = Boolean(insp && (insp.riskRating === 'CRITICAL' || insp.fosUnreinforced < 1.25));
      if (showWedgeBlocks && (isSelected || isCritWedge)) {
        const apexH = Math.min(1.35, insp ? insp.wedgeApexHeightM : 1.0);
        const dipDirRad = (trace.dipDirectionDeg * Math.PI) / 180;
        const dipRad = (trace.dipDeg * Math.PI) / 180;
        const normal = new THREE.Vector3(
          Math.sin(dipRad) * Math.sin(dipDirRad),
          Math.cos(dipRad),
          Math.sin(dipRad) * Math.cos(dipDirRad)
        ).normalize();

        const pStart = pts3D[0];
        const pEnd = pts3D[pts3D.length - 1];
        const pMid = centroid3D.clone().add(new THREE.Vector3(0, isShaft ? 0.45 : 0.3, isShaft ? 0.3 : 0.55));
        const pApex = centroid3D.clone().addScaledVector(normal, apexH);

        const wedgeGeo = new THREE.BufferGeometry();
        const wVerts = new Float32Array([
          pStart.x, pStart.y, pStart.z,
          pEnd.x, pEnd.y, pEnd.z,
          pMid.x, pMid.y, pMid.z,

          pStart.x, pStart.y, pStart.z,
          pMid.x, pMid.y, pMid.z,
          pApex.x, pApex.y, pApex.z,

          pMid.x, pMid.y, pMid.z,
          pEnd.x, pEnd.y, pEnd.z,
          pApex.x, pApex.y, pApex.z,

          pEnd.x, pEnd.y, pEnd.z,
          pStart.x, pStart.y, pStart.z,
          pApex.x, pApex.y, pApex.z,
        ]);
        wedgeGeo.setAttribute('position', new THREE.BufferAttribute(wVerts, 3));
        wedgeGeo.computeVertexNormals();

        const wedgeMat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xf59e0b : isCritWedge ? 0xef4444 : 0x0ea5e9,
          transparent: true,
          opacity: isSelected ? 0.42 : 0.24,
          side: THREE.DoubleSide,
          roughness: 0.4,
          depthWrite: false,
        });
        const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
        wedgeMesh.userData = { isTunnelEntity: true, traceId: trace.id };
        scene.add(wedgeMesh);
      }

      // 6. Crisp Single-Line 3D Billboard Text Label with Collision Avoidance
      if (show3DLabels && !trace.hideLabel) {
        const rawLabel = (trace.customLabel || trace.setId || 'J').trim();
        const shortLabel = rawLabel.length > 10 ? rawLabel.slice(0, 10) : rawLabel;
        const orientText = `${String(trace.dipDirectionDeg).padStart(3, '0')}°/${trace.dipDeg}°`;
        const fullTag = `${shortLabel} • ${orientText}`;

        // Sample along curve & stagger vertically if another 3D label is nearby
        const candidateFracs = [0.5, 0.32, 0.68, 0.22, 0.78];
        let bestPos = curve.getPointAt(candidateFracs[traceIdx % candidateFracs.length]);
        bestPos.y += 0.42;

        for (let attempt = 0; attempt < 5; attempt++) {
          const frac = candidateFracs[(traceIdx + attempt) % candidateFracs.length];
          const cand = curve.getPointAt(frac);
          cand.y += 0.38 + (attempt % 3) * 0.36;
          const hasCollision = placed3DLabelPositions.some((p) => p.distanceTo(cand) < 1.85);
          if (!hasCollision) {
            bestPos = cand;
            break;
          }
        }
        placed3DLabelPositions.push(bestPos.clone());

        const canvas = document.createElement('canvas');
        canvas.width = 280;
        canvas.height = 54;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Clean subtle pill halo
          ctx.fillStyle = isSelected ? 'rgba(254, 243, 199, 0.96)' : 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = isSelected ? '#f59e0b' : colorHex;
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.beginPath();
          ctx.roundRect(4, 4, 272, 46, 10);
          ctx.fill();
          ctx.stroke();

          // Color dot indicator on left
          ctx.fillStyle = colorHex;
          ctx.beginPath();
          ctx.arc(22, 27, 6, 0, Math.PI * 2);
          ctx.fill();

          // Crisp single-line monospace text
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fullTag, 148, 28);

          const tex = new THREE.CanvasTexture(canvas);
          const spriteMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.position.copy(bestPos);
          sprite.scale.set(isSelected ? 2.15 : 1.75, isSelected ? 0.42 : 0.34, 1);
          sprite.userData.isTunnelEntity = true;
          scene.add(sprite);
        }
      }
    });

    requestRenderRef.current?.();
  }, [
    dataset,
    selectedTraceId,
    hoveredTraceId,
    showLithology,
    showJointPlanes,
    showWedgeBlocks,
    showChainageRings,
    show3DLabels,
    tunnelOpacity,
    fromRd,
    toRd,
    totalLengthM,
    leftWallHeight,
    crownWidth,
    rightWallHeight,
    archHeightM,
    tunnelWidth,
    excavationMode,
    isShaft,
    totalPerimeterM,
    jointInspectionList,
    shapeOpts,
    driveAzimuthDeg,
    worldRefAzimuthDeg,
    centerlineResult,
    activePullFaceSlot,
    activeCutComputation,
  ]);

  const maxZoomRadius = Math.max(250, totalLengthM * 3);

  const syncCameraFromOrbit = () => {
    if (!cameraRef.current) return;
    const { radius, theta, phi, target } = cameraOrbitRef.current;
    const cx = target.x + radius * Math.sin(phi) * Math.sin(theta);
    const cy = target.y + radius * Math.cos(phi);
    const cz = target.z + radius * Math.sin(phi) * Math.cos(theta);
    cameraRef.current.position.set(cx, cy, cz);
    cameraRef.current.lookAt(target);
    requestRenderRef.current?.();
  };

  // Non-passive wheel / trackpad pinch-zoom listener
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const onWheelNonPassive = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!cameraRef.current) return;
      desiredOrbitRef.current.active = false;
      const factor =
        e.ctrlKey || e.metaKey
          ? Math.exp(e.deltaY * 0.009)
          : Math.exp(e.deltaY * 0.0018);
      cameraOrbitRef.current.radius = Math.max(
        2,
        Math.min(maxZoomRadius, cameraOrbitRef.current.radius * factor)
      );
      syncCameraFromOrbit();
    };
    el.addEventListener('wheel', onWheelNonPassive, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNonPassive);
  }, [maxZoomRadius]);

  // Handle Mouse & Multi-Touch Events for Orbit / 2-Finger Pinch Zoom / Pan / Raycast selection
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    desiredOrbitRef.current.active = false;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    isPointerDownRef.current = true;
    activeButtonRef.current = e.button;

    if (activePointersRef.current.size >= 2) {
      wasMultiTouchRef.current = true;
      const pts = Array.from(activePointersRef.current.values());
      pinchStateRef.current = {
        prevDist: Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        prevMidX: (pts[0].x + pts[1].x) / 2,
        prevMidY: (pts[0].y + pts[1].y) / 2,
      };
    } else {
      wasMultiTouchRef.current = false;
      maxMoveDistRef.current = 0;
      pointerStartRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = mountRef.current;
    if (!container || !cameraRef.current || !sceneRef.current) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // 2-Finger Touch Pinch Zoom (In/Out) + 2-Finger Move (Pan)
    if (activePointersRef.current.size >= 2 && pinchStateRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const currDist = Math.max(8, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const currMidX = (p1.x + p2.x) / 2;
      const currMidY = (p1.y + p2.y) / 2;
      const ps = pinchStateRef.current;

      const scale = ps.prevDist / currDist;
      cameraOrbitRef.current.radius = Math.max(
        2,
        Math.min(maxZoomRadius, cameraOrbitRef.current.radius * scale)
      );

      const panDx = currMidX - ps.prevMidX;
      const panDy = currMidY - ps.prevMidY;
      const panSpeed = cameraOrbitRef.current.radius * 0.0018;
      cameraRef.current.getWorldDirection(_panForward);
      _panRight.crossVectors(_panForward, cameraRef.current.up).normalize();
      _panUp.crossVectors(_panRight, _panForward).normalize();
      cameraOrbitRef.current.target.addScaledVector(_panRight, -panDx * panSpeed);
      cameraOrbitRef.current.target.addScaledVector(_panUp, panDy * panSpeed);

      ps.prevDist = currDist;
      ps.prevMidX = currMidX;
      ps.prevMidY = currMidY;
      syncCameraFromOrbit();
      return;
    }

    if (isPointerDownRef.current && !wasMultiTouchRef.current) {
      const dx = e.clientX - pointerStartRef.current.x;
      const dy = e.clientY - pointerStartRef.current.y;
      maxMoveDistRef.current += Math.hypot(dx, dy);
      pointerStartRef.current = { x: e.clientX, y: e.clientY };

      const isPanGesture =
        (e.buttons & 2) !== 0 ||
        (e.buttons & 4) !== 0 ||
        activeButtonRef.current === 2 ||
        activeButtonRef.current === 1 ||
        e.shiftKey;

      if (isPanGesture) {
        const panSpeed = cameraOrbitRef.current.radius * 0.0018;
        cameraRef.current.getWorldDirection(_panForward);
        _panRight.crossVectors(_panForward, cameraRef.current.up).normalize();
        _panUp.crossVectors(_panRight, _panForward).normalize();
        cameraOrbitRef.current.target.addScaledVector(_panRight, -dx * panSpeed);
        cameraOrbitRef.current.target.addScaledVector(_panUp, dy * panSpeed);
      } else {
        cameraOrbitRef.current.theta -= dx * 0.007;
        cameraOrbitRef.current.phi = Math.max(
          0.08,
          Math.min(Math.PI - 0.08, cameraOrbitRef.current.phi - dy * 0.007)
        );
      }

      syncCameraFromOrbit();
    } else if (!isPointerDownRef.current) {
      const rect = container.getBoundingClientRect();
      _rayPointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      _raycaster.setFromCamera(_rayPointer, cameraRef.current);
      const targets = traceMeshesRef.current.map((t) => t.mesh);
      const intersects = _raycaster.intersectObjects(targets, false);

      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.traceId;
        setHoveredTraceId(hitId || null);
      } else {
        setHoveredTraceId(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStateRef.current = {
        prevDist: Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        prevMidX: (pts[0].x + pts[1].x) / 2,
        prevMidY: (pts[0].y + pts[1].y) / 2,
      };
      return;
    }

    if (activePointersRef.current.size === 1) {
      pinchStateRef.current = null;
      const remaining = Array.from(activePointersRef.current.values())[0];
      pointerStartRef.current = { x: remaining.x, y: remaining.y };
      return;
    }

    pinchStateRef.current = null;
    isPointerDownRef.current = false;
    const container = mountRef.current;
    if (!container || !cameraRef.current) {
      wasMultiTouchRef.current = false;
      return;
    }

    if (!wasMultiTouchRef.current && e.type === 'pointerup' && maxMoveDistRef.current < 6) {
      const rect = container.getBoundingClientRect();
      _rayPointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      _raycaster.setFromCamera(_rayPointer, cameraRef.current);
      const targets = traceMeshesRef.current.map((t) => t.mesh);
      const intersects = _raycaster.intersectObjects(targets, false);

      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.traceId;
        onSelectTrace(hitId);
      } else {
        onSelectTrace(null);
      }
      requestRenderRef.current?.();
    }
    wasMultiTouchRef.current = false;
  };

  // Damped Smooth Camera Presets (interpolated inside coalesced requestRender)
  const setCameraPreset = (
    preset: 'iso' | 'ahead' | 'back' | 'top' | 'left' | 'right' | 'crown'
  ) => {
    if (!cameraRef.current) return;
    desiredOrbitRef.current.target.set(
      isShaft ? 0 : centerlineResult.centerX,
      isShaft ? totalLengthM * 0.5 : leftWallHeight * 0.6,
      isShaft ? 0 : centerlineResult.centerZ
    );

    const spanBase = isShaft ? totalLengthM : centerlineResult.spanXZ;
    switch (preset) {
      case 'iso':
        desiredOrbitRef.current.theta = 0.75;
        desiredOrbitRef.current.phi = 1.1;
        desiredOrbitRef.current.radius = Math.max(30, spanBase * 0.9);
        break;
      case 'ahead':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, spanBase * 0.8);
        break;
      case 'back':
        desiredOrbitRef.current.theta = Math.PI;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, spanBase * 0.8);
        break;
      case 'top':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = 0.05;
        desiredOrbitRef.current.radius = Math.max(35, spanBase * 1.1);
        break;
      case 'left':
        desiredOrbitRef.current.theta = Math.PI / 2;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, spanBase * 0.8);
        break;
      case 'right':
        desiredOrbitRef.current.theta = -Math.PI / 2;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, spanBase * 0.8);
        break;
      case 'crown':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = 0.4;
        desiredOrbitRef.current.radius = Math.max(25, spanBase * 0.7);
        break;
    }

    desiredOrbitRef.current.active = true;
    requestRenderRef.current?.();
  };

  // Reset selected 3D pull face when dataset switches
  useEffect(() => {
    setSelectedPullFace3DId('NONE');
  }, [dataset.id]);

  // Smoothly frame the 3D camera onto the selected Pull Face bulkhead inside the tunnel/shaft
  useEffect(() => {
    if (!cameraRef.current) return;
    if (!activePullFaceSlot) return;

    const faceCutRd = Math.max(fromRd + 0.2, Math.min(toRd, activePullFaceSlot.toRd));
    if (isShaft) {
      const faceY = Math.max(0, totalLengthM - (faceCutRd - fromRd));
      desiredOrbitRef.current.target.set(0, faceY, 0);
      desiredOrbitRef.current.theta = 0;
      desiredOrbitRef.current.phi = 0.42;
      desiredOrbitRef.current.radius = Math.max(8.5, tunnelWidth * 1.45);
    } else {
      const faceFrame = sampleTunnelCenterlineFrame(
        faceCutRd,
        fromRd,
        centerlineResult.samples
      );
      const faceTargetY = Math.max(1.0, (archHeightM || leftWallHeight + 1.5) * 0.45);
      desiredOrbitRef.current.target.set(
        faceFrame.center.x,
        faceTargetY,
        faceFrame.center.z
      );
      desiredOrbitRef.current.theta = faceFrame.yawRad + Math.PI + 0.06;
      desiredOrbitRef.current.phi = 1.46;
      desiredOrbitRef.current.radius = Math.max(5.2, Math.min(9.5, tunnelWidth * 0.85));
    }
    desiredOrbitRef.current.active = true;
    requestRenderRef.current?.();
  }, [
    selectedPullFace3DId,
    activePullFaceSlot,
    fromRd,
    toRd,
    totalLengthM,
    tunnelWidth,
    archHeightM,
    leftWallHeight,
    isShaft,
    centerlineResult.samples,
  ]);

  // Next / Prev trace cycler
  const handleCycleTrace = (direction: 1 | -1) => {
    const traces = dataset.traces || [];
    if (traces.length === 0) return;
    const currentIdx = traces.findIndex((t) => t.id === selectedTraceId);
    let nextIdx = currentIdx + direction;
    if (nextIdx < 0) nextIdx = traces.length - 1;
    if (nextIdx >= traces.length) nextIdx = 0;
    onSelectTrace(traces[nextIdx].id);
  };

  // Commit trace edit (and auto-recompute fedCutPolylines if this joint already has a fed cut)
  const commitTraceEdit = (updated: ContinuousStripTrace) => {
    if (!onUpdateTrace) return;
    let finalTrace = updated;
    if (updated.fedCutPolylines && updated.fedCutPolylines.length > 0 && updated.points?.length >= 2) {
      const pts3D = updated.points.map((p) =>
        unrolledToTunnel3D(
          p.x,
          p.y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeterM,
          shapeOpts
        )
      );
      const centroid = new THREE.Vector3();
      pts3D.forEach((pt) => centroid.add(pt));
      centroid.divideScalar(pts3D.length);
      const planeEq = constructJointPlane(
        updated.dipDirectionDeg,
        updated.dipDeg,
        { x: 0, y: 0, z: 0 },
        worldRefAzimuthDeg,
        isShaft
      );
      const nThree = new THREE.Vector3(planeEq.normal.y, planeEq.normal.z, planeEq.normal.x).normalize();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(nThree, centroid);
      const cutRes = computePlaneCutOnTunnelSurface({
        plane,
        fromRd,
        toRd,
        leftWallHeight,
        crownWidth,
        rightWallHeight,
        tunnelWidth,
        excavationMode,
        totalPerimeter: totalPerimeterM,
        shapeOpts,
        matchedPulls: visibleMatchedPulls,
      });
      finalTrace = { ...updated, fedCutPolylines: cutRes.polylines };
    }
    onUpdateTrace(finalTrace);
    setSourceRefreshTick((t) => t + 1);
  };

  // Update label text from 3D HUD
  const handleSaveLabelText = () => {
    if (!activeTrace || !onUpdateTrace) return;
    commitTraceEdit({
      ...activeTrace,
      customLabel: labelTextDraft,
      hideLabel: labelTextDraft.trim() === '',
    });
    setIsEditingLabel(false);
  };

  // Delete label text from canvas
  const handleDeleteText = () => {
    if (!activeTrace || !onUpdateTrace) return;
    commitTraceEdit({
      ...activeTrace,
      customLabel: '',
      hideLabel: true,
    });
    setLabelTextDraft('');
    setIsEditingLabel(false);
  };

  // Feed current 3D joint plane cut across walls / crown / other pulls onto 2D & 3D
  const handleFeedCutTo2DAnd3D = () => {
    if (!activeTrace || !onUpdateTrace || !activeCutComputation) return;
    const polylines = activeCutComputation.cutSummary.polylines;
    onUpdateTrace({
      ...activeTrace,
      fedCutPolylines: polylines,
    });
    setSourceRefreshTick((t) => t + 1);
  };

  const handleClearFedCut = () => {
    if (!activeTrace || !onUpdateTrace) return;
    onUpdateTrace({
      ...activeTrace,
      fedCutPolylines: undefined,
    });
    setSourceRefreshTick((t) => t + 1);
  };

  return (
    <div className={`relative w-full h-full flex flex-col bg-slate-50 overflow-hidden select-none ${className}`}>
      {/* Offscreen exact 2D Continuous Strip SVG used to rasterize 1:1 WebGL CanvasTexture (hiding styles on wrapper div so serialized SVG stays opaque) */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: -99999,
          top: -99999,
          width: 1,
          height: 1,
          overflow: 'hidden',
          pointerEvents: 'none',
          opacity: 0,
        }}
      >
        <svg
          ref={stripSvgRef}
          xmlns="http://www.w3.org/2000/svg"
          width={texSvgW}
          height={texSvgH}
          viewBox={`0 0 ${texSvgW} ${texSvgH}`}
        >
          <ContinuousStripSvgPatterns
            patIdPrefix="tex3d"
            sourceData={stripSourceData}
            colorMode={colorMode}
          />
          <rect x={0} y={0} width={texSvgW} height={texSvgH} fill="#ffffff" />
          <ContinuousStripSvgInterior
            dataset={dataset}
            sourceData={stripSourceData}
            originX={0}
            originY={0}
            plotW={texSvgW}
            stripH={texSvgH}
            svgH={texSvgH}
            startRd={fromRd}
            endRd={toRd}
            colorMode={colorMode}
            patIdPrefix="tex3d"
            selectedTraceId={selectedTraceId}
            showZoneSeamLabels={false}
            showLithology={showLithology}
            showDipSurface={showDipSurface}
            showPullBoundaryLines={false}
            traceWidthBoost={1.45}
          />
        </svg>

        {activePullFaceSlot && (
          <svg
            ref={pullFaceSvgRef}
            xmlns="http://www.w3.org/2000/svg"
            width={faceTexW}
            height={faceTexH}
            viewBox={`0 0 ${faceTexW} ${faceTexH}`}
          >
            <ContinuousPullFaceTextureSvgContent
              slot={activePullFaceSlot}
              locationItem={stripSourceData.locationItem}
              rememberedRocks={stripSourceData.rememberedRocks}
              texW={faceTexW}
              texH={faceTexH}
              colorMode={colorMode}
              showLithology={showLithology}
              showDipSurface={showDipSurface}
              patIdPrefix="pf3d"
            />
          </svg>
        )}
      </div>

      {/* Minimal Top-Left Spec Badge (Unobstructed Viewport) */}
      <div className="absolute top-3 left-3 z-10 bg-white border border-slate-300 rounded-lg px-2.5 py-1 shadow-xs flex items-center gap-2 text-[11px] font-mono text-slate-700 pointer-events-none">
        <Box className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <span className="font-bold text-slate-900">
          {isShaft ? '3D Shaft View' : '3D Continuous Log View'}
        </span>
        <span className="text-slate-400">|</span>
        <span>
          RD {fromRd.toFixed(1)}m–{toRd.toFixed(1)}m
        </span>
      </div>

      {/* Main Three.js Viewport */}
      <div
        ref={mountRef}
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="flex-1 w-full h-full relative cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Unified Collapsible Bottom HUD Dock (Zero Backdrop-Blur Over WebGL, <=15% Height) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(960px,96vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setIsDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-t-lg bg-white border border-b-0 border-slate-300 text-[11px] font-bold text-slate-700 hover:text-slate-950 flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-blue-600" />
              <span>Show 3D Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!isDockCollapsed && (
          <div className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 shadow-xl flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* Color / B&W + Opacity + Display Toggles */}
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-700 font-medium">
              <div className="flex items-center bg-slate-100 rounded-md p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setColorMode('color')}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                    colorMode === 'color'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Color
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode('bw')}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                    colorMode === 'bw'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  B&amp;W
                </button>
              </div>
              <label className="flex items-center gap-1 cursor-pointer" title="Rock wall surface opacity">
                <span className="text-[10.5px] text-slate-500">Opacity</span>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={tunnelOpacity}
                  onChange={(e) => setTunnelOpacity(Number(e.target.value))}
                  className="w-16 accent-blue-600 cursor-pointer"
                />
              </label>
              <label
                className="flex items-center gap-1 cursor-pointer"
                title="Show or hide lithology and all geological features (veins, foliation, faults, shears, water)"
              >
                <input
                  type="checkbox"
                  checked={showLithology}
                  onChange={(e) => setShowLithology(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Lithology</span>
              </label>
              <label
                className="flex items-center gap-1 cursor-pointer"
                title="Show or hide mapped dip plane surfaces"
              >
                <input
                  type="checkbox"
                  checked={showDipSurface}
                  onChange={(e) => setShowDipSurface(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Dip Surface</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showChainageRings}
                  onChange={(e) => setShowChainageRings(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>RD Rings</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showJointPlanes}
                  onChange={(e) => setShowJointPlanes(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>All Planes</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWedgeBlocks}
                  onChange={(e) => setShowWedgeBlocks(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Wedges</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={show3DLabels}
                  onChange={(e) => setShow3DLabels(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>3D Tags</span>
              </label>
              <button
                type="button"
                onClick={() => setCameraPreset('iso')}
                className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                title="Reset 3D View"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Right Group: 3D Pull Face Viewer + Optional 2D Sheet + Joint Cycler */}
            <div className="flex flex-wrap items-center gap-2">
              {visibleMatchedPulls.length > 0 && (
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-lg px-1.5 py-0.5 text-[11px]">
                  <span className="text-[10px] font-bold text-slate-500 pl-0.5">Pull Face:</span>
                  <select
                    value={activePullFaceSlot ? activePullFaceSlot.id : 'NONE'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedPullFace3DId(val);
                      if (val === 'NONE') {
                        setCameraPreset('iso');
                      }
                    }}
                    className="bg-transparent text-slate-800 font-semibold text-[11px] focus:outline-none cursor-pointer max-w-[165px]"
                    title="Select Pull Face to show directly inside 3D tunnel"
                  >
                    <option value="NONE">Off (Full 3D Tunnel)</option>
                    {visibleMatchedPulls.map((mp) => (
                      <option key={mp.id} value={mp.id}>
                        {mp.pullLabel} ({mp.fromRd.toFixed(1)}–{mp.toRd.toFixed(1)}m)
                      </option>
                    ))}
                  </select>
                  {activePullFaceSlot && (
                    <>
                      <button
                        type="button"
                        onClick={() => setOpenPullFaceSlot(activePullFaceSlot)}
                        className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10.5px] flex items-center gap-1 cursor-pointer"
                        title="Open 2D Pull Face Sheet"
                      >
                        <Eye className="w-3 h-3" />
                        <span>2D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPullFace3DId('NONE');
                          setCameraPreset('iso');
                        }}
                        className="p-0.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer"
                        title="Exit Pull Face View"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              )}

              {(dataset.traces || []).length > 0 && (
                <div className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-0.5 flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleCycleTrace(-1)}
                    className="p-0.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                    title="Inspect Previous Joint"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-semibold text-slate-800 min-w-24 text-center truncate">
                    {activeTrace ? (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: resolveStripTraceColor(activeTrace) }}
                        />
                        {activeTrace.customLabel || activeTrace.setId}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        {(dataset.traces || []).length} Joints
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCycleTrace(1)}
                    className="p-0.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                    title="Inspect Next Joint"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3D Interactive Joint Inspector HUD (Solid Surface - Zero Backdrop-Blur Over WebGL) */}
      {activeTrace && (
        <div className="absolute top-12 right-3 w-80 bg-white border border-slate-300 rounded-2xl shadow-xl overflow-hidden z-20 animate-in fade-in slide-in-from-right-4 duration-200">
          {/* Header */}
          <div className="p-3 bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full ring-2 ring-white shadow-xs"
                style={{ backgroundColor: resolveStripTraceColor(activeTrace) }}
              />
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">
                  {activeTrace.customLabel || activeTrace.setId} 3D Inspection
                </h4>
                <p className="text-[10px] text-slate-500 font-mono">
                  Chainage Span: CH {(activeTrace.points?.[0]?.x || fromRd).toFixed(1)}m – {(activeTrace.points?.[activeTrace.points.length - 1]?.x || toRd).toFixed(1)}m
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTrace(null)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-3 text-xs max-h-[calc(100vh-160px)] overflow-y-auto">
            {/* 1. Joint Text & Label Editor (User requirement: delete and edit any texts inside the canvas) */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-blue-600" />
                  <span>Joint Canvas Text / Label</span>
                </span>
                {!isEditingLabel ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingLabel(true)}
                    className="text-[10.5px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit Text</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveLabelText}
                    className="text-[10.5px] font-semibold text-emerald-600 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Done</span>
                  </button>
                )}
              </div>

              {isEditingLabel ? (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    value={labelTextDraft}
                    onChange={(e) => setLabelTextDraft(e.target.value)}
                    placeholder="Enter custom joint text (e.g. J1, Fault Splay)..."
                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-blue-500"
                    autoFocus
                  />
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={handleDeleteText}
                      className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="Clear text so no label appears on canvas"
                    >
                      <Trash2 className="w-3 h-3 text-red-600" />
                      <span>Delete Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLabelTextDraft(activeTrace.setId);
                        commitTraceEdit({ ...activeTrace, customLabel: activeTrace.setId, hideLabel: false });
                        setIsEditingLabel(false);
                      }}
                      className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Reset Default
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-slate-500">Rendered Text:</span>
                  <span className={`font-bold font-mono ${activeTrace.hideLabel ? 'text-slate-400 italic' : 'text-slate-900'}`}>
                    {activeTrace.hideLabel ? '(Text Deleted / Hidden)' : (activeTrace.customLabel || activeTrace.setId)}
                  </span>
                </div>
              )}
            </div>

            {/* 2. Orientation Data: Edit Dip Direction & Dip Angle (Updates 3D Plane & 2D Live) */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                  Dip Direction (°):
                </span>
                <div className="flex items-center gap-1">
                  <Compass className="w-4 h-4 text-orange-500 shrink-0" />
                  <input
                    type="number"
                    min={0}
                    max={359}
                    disabled={!onUpdateTrace}
                    value={activeTrace.dipDirectionDeg}
                    onChange={(e) => {
                      const v = ((Math.round(Number(e.target.value) || 0) % 360) + 360) % 360;
                      commitTraceEdit({
                        ...activeTrace,
                        dipDirectionDeg: v,
                        orientationLabel: `${String(v).padStart(3, '0')}/${String(activeTrace.dipDeg).padStart(2, '0')}`,
                      });
                    }}
                    className="w-full px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-bold font-mono text-slate-900"
                  />
                </div>
                {onUpdateTrace && (
                  <div className="grid grid-cols-4 gap-0.5 pt-0.5">
                    {([-5, -1, 1, 5] as const).map((delta) => (
                      <button
                        key={`dd-${delta}`}
                        type="button"
                        onClick={() => {
                          const v = (activeTrace.dipDirectionDeg + delta + 360) % 360;
                          commitTraceEdit({
                            ...activeTrace,
                            dipDirectionDeg: v,
                            orientationLabel: `${String(v).padStart(3, '0')}/${String(activeTrace.dipDeg).padStart(2, '0')}`,
                          });
                        }}
                        className="py-0.5 bg-white border border-slate-200 rounded text-[9.5px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1 border-l border-slate-200 pl-2.5">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                  Dip Angle (°):
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={90}
                    disabled={!onUpdateTrace}
                    value={activeTrace.dipDeg}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(90, Math.round(Number(e.target.value) || 0)));
                      commitTraceEdit({
                        ...activeTrace,
                        dipDeg: v,
                        orientationLabel: `${String(activeTrace.dipDirectionDeg).padStart(3, '0')}/${String(v).padStart(2, '0')}`,
                      });
                    }}
                    className="w-full px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-bold font-mono text-slate-900"
                  />
                </div>
                {onUpdateTrace && (
                  <div className="grid grid-cols-4 gap-0.5 pt-0.5">
                    {([-5, -1, 1, 5] as const).map((delta) => (
                      <button
                        key={`dip-${delta}`}
                        type="button"
                        onClick={() => {
                          const v = Math.max(0, Math.min(90, activeTrace.dipDeg + delta));
                          commitTraceEdit({
                            ...activeTrace,
                            dipDeg: v,
                            orientationLabel: `${String(activeTrace.dipDirectionDeg).padStart(3, '0')}/${String(v).padStart(2, '0')}`,
                          });
                        }}
                        className="py-0.5 bg-white border border-slate-200 rounded text-[9.5px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Related 3D Plane Intersections & Feed Cut to 2D & 3D */}
            {activeCutComputation && (
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-sky-600" />
                    <span>3D Plane Intersection Cuts</span>
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-sky-700">
                    {activeCutComputation.cutSummary.totalCutLengthM}m
                  </span>
                </div>

                <div className="space-y-1 text-[10.5px]">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-slate-600 font-semibold">Walls / Crown:</span>
                    {activeCutComputation.cutSummary.zonesCut.length > 0 ? (
                      activeCutComputation.cutSummary.zonesCut.map((z) => (
                        <span
                          key={z}
                          className="px-1.5 py-0.5 rounded bg-white border border-sky-200 text-sky-800 font-bold text-[10px]"
                        >
                          {z}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 italic">No surface cut in range</span>
                    )}
                  </div>

                  {activeCutComputation.cutSummary.pullsCutLabels.length > 0 && (
                    <div className="text-[10px] text-slate-700">
                      <span className="font-semibold">
                        {activeCutComputation.cutSummary.cutsMultiplePulls
                          ? 'Cuts Pulls: '
                          : 'Pull Cut: '}
                      </span>
                      <span className="font-mono">
                        {activeCutComputation.cutSummary.pullsCutLabels.join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                {onUpdateTrace && activeCutComputation.cutSummary.polylines.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={handleFeedCutTo2DAnd3D}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {activeTrace.fedCutPolylines && activeTrace.fedCutPolylines.length > 0
                          ? 'Update Fed Cut (2D & 3D)'
                          : 'Feed Cut to 2D & 3D'}
                      </span>
                    </button>
                    {activeTrace.fedCutPolylines && activeTrace.fedCutPolylines.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearFedCut}
                        className="py-1.5 px-2 rounded-lg bg-white hover:bg-red-50 border border-slate-300 text-slate-700 hover:text-red-700 text-[10.5px] font-semibold cursor-pointer"
                        title="Clear fed cut from 2D & 3D"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 4. Stability & Joint Metadata */}
            {activeInspection && (
              <div className="p-2.5 rounded-xl bg-slate-900 text-slate-100 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-sky-400">
                    Joint Stability Summary
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                      activeInspection.riskRating === 'CRITICAL'
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                        : activeInspection.riskRating === 'MODERATE'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {activeInspection.kinematicMode.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-mono">
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">FoS Before Support</span>
                    <strong
                      className={`text-xs ${
                        activeInspection.fosUnreinforced < 1.15 ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      {activeInspection.fosUnreinforced.toFixed(2)}
                    </strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">FoS After Support</span>
                    <strong className="text-xs text-emerald-400">
                      {activeInspection.fosReinforced.toFixed(2)}
                    </strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">Wedge Volume</span>
                    <strong className="text-white">{activeInspection.wedgeBlockVolumeM3} m³</strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">Persistence Span</span>
                    <strong className="text-white">{activeInspection.persistenceLengthM} m</strong>
                  </div>
                </div>
              </div>
            )}

            {/* 5. Geological Properties */}
            <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Joint Category:</span>
                <span className="font-semibold text-slate-800">{activeTrace.structureType || 'Joint Plane'}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Aperture / Infill:</span>
                <span className="font-semibold text-slate-800">{activeTrace.fillingThickness || 'Thin (< 1mm)'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pull Face Log Modal opened directly from 3D Continuous View */}
      <ContinuousPullFaceLogModal
        isOpen={Boolean(openPullFaceSlot)}
        onClose={() => setOpenPullFaceSlot(null)}
        projectName={dataset.projectName}
        locationItem={stripSourceData.locationItem}
        rememberedRocks={stripSourceData.rememberedRocks}
        slot={openPullFaceSlot}
        initialColorMode={colorMode}
      />
    </div>
  );
};
