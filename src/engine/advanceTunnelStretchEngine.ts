import type { ContinuousTunnelStripDataset } from './continuous3DStripEngine';

export type BendMode = 'SHARP' | 'SMOOTH';
export type JointAnchorPoint = 'AXIS' | 'CROWN' | 'INVERT' | 'LEFT_WALL' | 'RIGHT_WALL';
export type TunnelSectionZone = 'INVERT' | 'LEFT_WALL' | 'CROWN' | 'RIGHT_WALL';
export type IntersectionStatus = 'CROSSES_AHEAD' | 'CROSSES_BEHIND' | 'SPANS_FACE' | 'MISSES';

export interface Vec3 {
  x: number; // East (m)
  y: number; // North (m)
  z: number; // Elevation / Up (m)
}

export interface AlignmentSegment {
  id: string;
  label: string;
  fromRd: number;
  toRd: number;
  azimuthDeg: number; // Degrees clockwise from North (0 = N, 90 = E, 180 = S, 270 = W)
  inclinationDeg: number; // Degrees from horizontal (+ = rising, - = dipping)
  bendModeFromPrev: BendMode;
  transitionLengthM: number; // Used when bendModeFromPrev === 'SMOOTH'
}

export interface TunnelAttachment {
  mode: 'ORIGIN' | 'PARENT';
  originE?: number;
  originN?: number;
  originZ?: number;
  parentTunnelId?: string;
  parentRd?: number;
  lateralOffsetM?: number; // + = right of parent tunnel
  verticalOffsetM?: number; // + = above parent centerline
}

export interface AdvanceTunnelBranch {
  id: string;
  name: string;
  role: 'MAIN' | 'BRANCH';
  shape: string;
  widthM: number;
  heightM: number;
  archHeightM: number;
  currentFaceRd: number;
  color: string;
  visible: boolean;
  attachment: TunnelAttachment;
  segments: AlignmentSegment[];
}

export interface AdvanceJointPlane {
  id: string;
  label: string;
  jointSet: string;
  hostTunnelId: string;
  chainageRd: number;
  dipDeg: number; // 0..90
  dipDirectionDeg: number; // 0..360
  anchorPoint: JointAnchorPoint;
  extendToOtherTunnels: boolean;
  targetTunnelIds: string[];
  color: string;
  notes: string;
  visible: boolean;
}

export interface AdvanceStretchAnalysisState {
  version: number;
  tunnels: AdvanceTunnelBranch[];
  joints: AdvanceJointPlane[];
  selectedSolvedJointId?: string;
  updatedAt: string;
}

export interface SectionVertex {
  localRight: number; // + = right wall
  localUp: number; // + = crown
  uPerimeter: number; // Distance along unrolled perimeter (m) starting at Invert center / left-bottom
  zone: TunnelSectionZone;
}

export interface TunnelSectionProfile {
  shape: string;
  widthM: number;
  heightM: number;
  archHeightM: number;
  totalPerimeterM: number;
  leftWallEndU: number;
  crownEndU: number;
  rightWallEndU: number;
  vertices: SectionVertex[]; // Closed loop around tunnel perimeter
  anchors: Record<JointAnchorPoint, { localRight: number; localUp: number }>;
}

export interface BendDiagnostics {
  segmentIndex: number;
  fromSegmentLabel: string;
  toSegmentLabel: string;
  bendRd: number;
  pcRd: number;
  ptRd: number;
  bendMode: BendMode;
  deflectionAngleDeg: number;
  transitionLengthM: number;
  radiusM: number | null;
  pos: Vec3;
}

export interface TunnelCenterlineSample {
  rd: number;
  pos: Vec3;
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  azimuthDeg: number;
  inclinationDeg: number;
  isTransition: boolean;
  bendMode: BendMode | null;
  segmentId: string;
}

export interface BuiltTunnelBranch {
  branch: AdvanceTunnelBranch;
  section: TunnelSectionProfile;
  samples: TunnelCenterlineSample[];
  bends: BendDiagnostics[];
  startRd: number;
  endRd: number;
  totalLengthM: number;
  worldOrigin: Vec3;
  attachedParentPos: Vec3 | null;
  faceSample: TunnelCenterlineSample;
  warnings: string[];
}

export interface UnrolledCrossingSegment {
  rd1: number;
  u1: number;
  zone1: TunnelSectionZone;
  rd2: number;
  u2: number;
  zone2: TunnelSectionZone;
  p1: Vec3;
  p2: Vec3;
}

export interface JointTunnelCrossingResult {
  jointId: string;
  jointLabel: string;
  hostTunnelId: string;
  hostTunnelName: string;
  tunnelId: string;
  tunnelName: string;
  isHostTunnel: boolean;
  isExtended: boolean;
  anchorWorldPos: Vec3;
  unitNormal: Vec3;
  hostRd: number;
  hostAnchorPoint: JointAnchorPoint;
  dipDeg: number;
  dipDirectionDeg: number;
  tunnelAzimuthAtCrossDeg: number;
  tunnelInclinationAtCrossDeg: number;
  entryRd: number | null;
  exitRd: number | null;
  lengthBeforeFaceM: number;
  lengthAfterFaceM: number;
  totalLengthM: number;
  spansCurrentFace: boolean;
  status: IntersectionStatus;
  apparentDipDeg: number;
  strikeDriveAngleDeg: number;
  angleToTangentDeg: number;
  affectedZones: TunnelSectionZone[];
  minSignedDistM: number;
  maxSignedDistM: number;
  midRdSignedDistM: number;
  crossingSegments: UnrolledCrossingSegment[];
  planPoints: Array<{ e: number; n: number; rd: number }>;
  profilePoints: Array<{ rd: number; elev: number }>;
}

export interface JointCrossNetworkResult {
  joint: AdvanceJointPlane;
  anchorWorldPos: Vec3;
  unitNormal: Vec3;
  crossings: JointTunnelCrossingResult[];
  hostCrossing: JointTunnelCrossingResult | null;
  extendedCrossings: JointTunnelCrossingResult[];
}

export interface SolvedCalculationStep {
  number: string;
  title: string;
  formula: string;
  substitution: string;
  result: string;
  note?: string;
}

export interface SolvedSumCalculation {
  jointLabel: string;
  jointSet: string;
  hostTunnelName: string;
  anchorLabel: string;
  bendExampleLabel: string;
  steps: SolvedCalculationStep[];
  extensionCheck: {
    tunnelName: string;
    isExtended: boolean;
    status: IntersectionStatus;
    sampleRd: number;
    samplePoint: Vec3;
    signedDistAtCenterM: number;
    entryRd: number | null;
    exitRd: number | null;
    beforeFaceM: number;
    afterFaceM: number;
    totalLengthM: number;
    apparentDipDeg: number;
  } | null;
}

export const JOINT_COLOR_PALETTE = [
  '#0EA5E9', // sky
  '#F97316', // orange
  '#10B981', // emerald
  '#E11D48', // rose
  '#A855F7', // violet
  '#EAB308', // amber-yellow
  '#06B6D4', // cyan
  '#84CC16', // lime
];

export const TUNNEL_BRANCH_COLORS = [
  '#64748B', // main slate
  '#0D9488', // teal
  '#D97706', // amber
  '#7C3AED', // indigo-violet
  '#2563EB', // blue
  '#DC2626', // red
];

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeAzimuth(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vecScale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vecLen(a: Vec3): number {
  return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
}

export function vecNormalize(a: Vec3): Vec3 {
  const l = vecLen(a);
  if (l < 1e-12) return { x: 0, y: 1, z: 0 };
  return { x: a.x / l, y: a.y / l, z: a.z / l };
}

/**
 * World coordinate system:
 *   x = East, y = North, z = Elevation (Up)
 */
export function computeUnitTangent(azimuthDeg: number, inclinationDeg: number): Vec3 {
  const a = normalizeAzimuth(azimuthDeg) * DEG;
  const b = Math.max(-89, Math.min(89, inclinationDeg)) * DEG;
  const cb = Math.cos(b);
  return vecNormalize({
    x: Math.sin(a) * cb,
    y: Math.cos(a) * cb,
    z: Math.sin(b),
  });
}

export function tangentToAzimuthInclination(t: Vec3): { azimuthDeg: number; inclinationDeg: number } {
  const tn = vecNormalize(t);
  const horiz = Math.hypot(tn.x, tn.y);
  const azimuthDeg = horiz < 1e-8 ? 0 : normalizeAzimuth(Math.atan2(tn.x, tn.y) * RAD);
  const inclinationDeg = Math.asin(Math.max(-1, Math.min(1, tn.z))) * RAD;
  return { azimuthDeg, inclinationDeg };
}

/**
 * Gravity-stabilized orthonormal right/up frame perpendicular to tunnel tangent t.
 * `right` points to the right wall looking forward along `t`.
 * `up` points toward the crown.
 */
export function computeOrthonormalFrame(tangent: Vec3): { right: Vec3; up: Vec3 } {
  const t = vecNormalize(tangent);
  const worldUp: Vec3 = { x: 0, y: 0, z: 1 };
  let right = vecCross(t, worldUp);
  if (vecLen(right) < 1e-5) {
    right = { x: 1, y: 0, z: 0 };
  } else {
    right = vecNormalize(right);
  }
  const up = vecNormalize(vecCross(right, t));
  return { right, up };
}

/**
 * Upward unit normal vector of a geological plane given Dip (0..90) and Dip Direction (0..360)
 * in (East = x, North = y, Up = z) coordinates.
 * Check: dip vector d = (cos(dip)sin(dd), cos(dip)cos(dd), -sin(dip)) => n · d = 0.
 */
export function computePlaneUpNormal(dipDeg: number, dipDirectionDeg: number): Vec3 {
  const d = Math.max(0, Math.min(90, dipDeg)) * DEG;
  const dd = normalizeAzimuth(dipDirectionDeg) * DEG;
  return vecNormalize({
    x: Math.sin(d) * Math.sin(dd),
    y: Math.sin(d) * Math.cos(dd),
    z: Math.cos(d),
  });
}

/** Spherical linear interpolation between two unit vectors */
export function slerpUnitVec(a: Vec3, b: Vec3, u: number): Vec3 {
  const ua = vecNormalize(a);
  const ub = vecNormalize(b);
  const dot = Math.max(-1, Math.min(1, vecDot(ua, ub)));
  const omega = Math.acos(dot);
  if (omega < 1e-5) {
    return vecNormalize({
      x: ua.x + (ub.x - ua.x) * u,
      y: ua.y + (ub.y - ua.y) * u,
      z: ua.z + (ub.z - ua.z) * u,
    });
  }
  const sinO = Math.sin(omega);
  const wA = Math.sin((1 - u) * omega) / sinO;
  const wB = Math.sin(u * omega) / sinO;
  return vecNormalize({
    x: ua.x * wA + ub.x * wB,
    y: ua.y * wA + ub.y * wB,
    z: ua.z * wA + ub.z * wB,
  });
}

/**
 * Build closed cross-section perimeter (Invert center -> Left Invert -> Left Wall -> Crown -> Right Wall -> Right Invert -> Invert center).
 * Unrolled layout runs smoothly: Left Wall -> Crown -> Right Wall -> Invert (matching Continuous 3D Log).
 * To match the Continuous 3D Log strip order cleanly, perimeter starts at bottom-left wall corner:
 *   0 .. leftWallEndU: LEFT_WALL (bottom -> springline)
 *   leftWallEndU .. crownEndU: CROWN (left springline -> apex -> right springline)
 *   crownEndU .. rightWallEndU: RIGHT_WALL (right springline -> bottom)
 *   rightWallEndU .. totalPerimeterM: INVERT (bottom-right -> center -> bottom-left)
 */
export function buildTunnelSectionProfile(
  rawShape: string,
  rawWidthM: number,
  rawHeightM: number,
  rawArchHeightM?: number
): TunnelSectionProfile {
  const shape = (rawShape || 'horseshoe').toLowerCase().replace(/[^a-z_]/g, '');
  const widthM = Math.max(1.2, rawWidthM || 8);
  const heightM = Math.max(1.2, rawHeightM || 6);
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const archRise = Math.max(
    0.4,
    Math.min(heightM * 0.85, rawArchHeightM && rawArchHeightM > 0 ? rawArchHeightM : Math.min(halfW, heightM * 0.55))
  );
  const wallH = Math.max(0.2, heightM - archRise);

  const rawPts: Array<{ r: number; u: number; zone: TunnelSectionZone }> = [];

  if (shape.includes('circ')) {
    const rX = halfW;
    const rY = halfH;
    const steps = 48;
    // Start at bottom-left (theta = 210 deg in standard math coords measured from +x CCW? Easier: angle from bottom CCW looking forward)
    // Angle 0 = left springline (-rX, 0), +90 = crown (0, +rY), +180 = right springline (+rX, 0), +270 = invert (0, -rY)
    // Left wall: 225 -> 180 deg, Crown: 180 -> 0 deg, Right wall: 0 -> -45 deg, Invert: -45 -> -135 deg
    const pushArc = (degStart: number, degEnd: number, count: number, zone: TunnelSectionZone) => {
      for (let i = 0; i < count; i++) {
        const a = (degStart + ((degEnd - degStart) * i) / count) * DEG;
        rawPts.push({ r: rX * Math.cos(a), u: rY * Math.sin(a), zone });
      }
    };
    pushArc(225, 180, Math.round(steps / 6), 'LEFT_WALL');
    pushArc(180, 0, Math.round(steps / 2), 'CROWN');
    pushArc(0, -45, Math.round(steps / 6), 'RIGHT_WALL');
    pushArc(-45, -135, Math.round(steps / 4), 'INVERT');
  } else if (shape.includes('rect') || shape.includes('box') || shape.includes('square')) {
    const nW = 8;
    const nH = 8;
    for (let i = 0; i < nH; i++) {
      rawPts.push({ r: -halfW, u: -halfH + (heightM * i) / nH, zone: 'LEFT_WALL' });
    }
    for (let i = 0; i < nW; i++) {
      rawPts.push({ r: -halfW + (widthM * i) / nW, u: halfH, zone: 'CROWN' });
    }
    for (let i = 0; i < nH; i++) {
      rawPts.push({ r: halfW, u: halfH - (heightM * i) / nH, zone: 'RIGHT_WALL' });
    }
    for (let i = 0; i < nW; i++) {
      rawPts.push({ r: halfW - (widthM * i) / nW, u: -halfH, zone: 'INVERT' });
    }
  } else if (shape.includes('d_') || shape.includes('dshape') || shape === 'd') {
    const springY = -halfH + wallH;
    const nW = 8;
    const nC = 20;
    const nI = 8;
    for (let i = 0; i < nW; i++) {
      rawPts.push({ r: -halfW, u: -halfH + (wallH * i) / nW, zone: 'LEFT_WALL' });
    }
    for (let i = 0; i < nC; i++) {
      const a = Math.PI - (Math.PI * i) / nC;
      rawPts.push({ r: halfW * Math.cos(a), u: springY + archRise * Math.sin(a), zone: 'CROWN' });
    }
    for (let i = 0; i < nW; i++) {
      rawPts.push({ r: halfW, u: springY - (wallH * i) / nW, zone: 'RIGHT_WALL' });
    }
    for (let i = 0; i < nI; i++) {
      rawPts.push({ r: halfW - (widthM * i) / nI, u: -halfH, zone: 'INVERT' });
    }
  } else {
    // Horseshoe / Modified Horseshoe / Arch (default)
    const springY = -halfH + wallH;
    const taper = shape.includes('horse') ? Math.min(0.45, widthM * 0.06) : 0;
    const nW = 8;
    const nC = 24;
    const nI = 10;
    for (let i = 0; i < nW; i++) {
      const t = i / nW;
      const r = -(halfW - (1 - Math.sin(t * Math.PI * 0.5)) * taper);
      rawPts.push({ r, u: -halfH + wallH * t, zone: 'LEFT_WALL' });
    }
    for (let i = 0; i < nC; i++) {
      const a = Math.PI - (Math.PI * i) / nC;
      rawPts.push({ r: halfW * Math.cos(a), u: springY + archRise * Math.sin(a), zone: 'CROWN' });
    }
    for (let i = 0; i < nW; i++) {
      const t = i / nW;
      const r = halfW - (1 - Math.cos(t * Math.PI * 0.5)) * taper;
      rawPts.push({ r, u: springY - wallH * t, zone: 'RIGHT_WALL' });
    }
    const bottomHalfW = halfW - taper;
    const invertDip = shape.includes('horse') ? Math.min(0.35, heightM * 0.04) : 0;
    for (let i = 0; i < nI; i++) {
      const t = i / nI;
      const r = bottomHalfW * (1 - 2 * t);
      const u = -halfH - invertDip * Math.sin(t * Math.PI);
      rawPts.push({ r, u, zone: 'INVERT' });
    }
  }

  // Compute cumulative perimeter distances
  const vertices: SectionVertex[] = [];
  let accum = 0;
  let leftWallEndU = 0;
  let crownEndU = 0;
  let rightWallEndU = 0;

  for (let i = 0; i < rawPts.length; i++) {
    const pt = rawPts[i];
    if (i > 0) {
      const prev = rawPts[i - 1];
      accum += Math.hypot(pt.r - prev.r, pt.u - prev.u);
      if (prev.zone === 'LEFT_WALL' && pt.zone !== 'LEFT_WALL' && leftWallEndU === 0) {
        leftWallEndU = accum;
      }
      if (prev.zone === 'CROWN' && pt.zone !== 'CROWN' && crownEndU === 0) {
        crownEndU = accum;
      }
      if (prev.zone === 'RIGHT_WALL' && pt.zone !== 'RIGHT_WALL' && rightWallEndU === 0) {
        rightWallEndU = accum;
      }
    }
    vertices.push({
      localRight: pt.r,
      localUp: pt.u,
      uPerimeter: accum,
      zone: pt.zone,
    });
  }
  // Close loop segment back to vertex[0]
  const last = rawPts[rawPts.length - 1];
  const first = rawPts[0];
  const totalPerimeterM = Math.max(0.1, accum + Math.hypot(first.r - last.r, first.u - last.u));

  // Derive exact anchor offsets from profile extrema
  let maxUp = -Infinity;
  let minUp = Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (const v of vertices) {
    if (v.localUp > maxUp) maxUp = v.localUp;
    if (v.localUp < minUp) minUp = v.localUp;
    if (v.localRight < minR) minR = v.localRight;
    if (v.localRight > maxR) maxR = v.localRight;
  }

  return {
    shape,
    widthM,
    heightM,
    archHeightM: archRise,
    totalPerimeterM,
    leftWallEndU: leftWallEndU || totalPerimeterM * 0.2,
    crownEndU: crownEndU || totalPerimeterM * 0.55,
    rightWallEndU: rightWallEndU || totalPerimeterM * 0.75,
    vertices,
    anchors: {
      AXIS: { localRight: 0, localUp: 0 },
      CROWN: { localRight: 0, localUp: maxUp },
      INVERT: { localRight: 0, localUp: minUp },
      LEFT_WALL: { localRight: minR, localUp: 0 },
      RIGHT_WALL: { localRight: maxR, localUp: 0 },
    },
  };
}

export function sampleCenterlineAtRd(samples: TunnelCenterlineSample[], targetRd: number): TunnelCenterlineSample {
  if (samples.length === 0) {
    const t = computeUnitTangent(0, 0);
    const { right, up } = computeOrthonormalFrame(t);
    return {
      rd: targetRd,
      pos: { x: 0, y: 0, z: 0 },
      tangent: t,
      right,
      up,
      azimuthDeg: 0,
      inclinationDeg: 0,
      isTransition: false,
      bendMode: null,
      segmentId: '',
    };
  }
  if (targetRd <= samples[0].rd) return samples[0];
  if (targetRd >= samples[samples.length - 1].rd) return samples[samples.length - 1];

  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].rd <= targetRd) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const denom = b.rd - a.rd;
  if (denom < 1e-8) return a;
  const f = (targetRd - a.rd) / denom;
  const tangent = vecNormalize({
    x: a.tangent.x + (b.tangent.x - a.tangent.x) * f,
    y: a.tangent.y + (b.tangent.y - a.tangent.y) * f,
    z: a.tangent.z + (b.tangent.z - a.tangent.z) * f,
  });
  const { right, up } = computeOrthonormalFrame(tangent);
  const ai = tangentToAzimuthInclination(tangent);
  return {
    rd: targetRd,
    pos: {
      x: a.pos.x + (b.pos.x - a.pos.x) * f,
      y: a.pos.y + (b.pos.y - a.pos.y) * f,
      z: a.pos.z + (b.pos.z - a.pos.z) * f,
    },
    tangent,
    right,
    up,
    azimuthDeg: ai.azimuthDeg,
    inclinationDeg: ai.inclinationDeg,
    isTransition: a.isTransition && b.isTransition,
    bendMode: a.bendMode || b.bendMode,
    segmentId: f < 0.5 ? a.segmentId : b.segmentId,
  };
}

/**
 * Builds a single tunnel branch centerline in world coordinates supporting BOTH
 * Sharp Miter junctions and Smooth 3D Circular Arc transitions per bend.
 */
function buildSingleBranchAlignment(
  branch: AdvanceTunnelBranch,
  worldOrigin: Vec3,
  attachedParentPos: Vec3 | null,
  stationStepM = 0.5
): BuiltTunnelBranch {
  const warnings: string[] = [];
  const section = buildTunnelSectionProfile(branch.shape, branch.widthM, branch.heightM, branch.archHeightM);

  const validSegs = [...branch.segments]
    .filter((s) => Number.isFinite(s.fromRd) && Number.isFinite(s.toRd) && s.toRd > s.fromRd)
    .sort((a, b) => a.fromRd - b.fromRd);

  if (validSegs.length === 0) {
    const t = computeUnitTangent(0, 0);
    const { right, up } = computeOrthonormalFrame(t);
    const fallback: TunnelCenterlineSample = {
      rd: 0,
      pos: { ...worldOrigin },
      tangent: t,
      right,
      up,
      azimuthDeg: 0,
      inclinationDeg: 0,
      isTransition: false,
      bendMode: null,
      segmentId: '',
    };
    return {
      branch,
      section,
      samples: [fallback],
      bends: [],
      startRd: 0,
      endRd: 0,
      totalLengthM: 0,
      worldOrigin,
      attachedParentPos,
      faceSample: fallback,
      warnings: ['Add at least one drive segment with To Ch > From Ch.'],
    };
  }

  // Normalize contiguous lengths while respecting each segment's declared range
  const segLengths = validSegs.map((s) => Math.max(0.1, s.toRd - s.fromRd));
  const segTangents = validSegs.map((s) => computeUnitTangent(s.azimuthDeg, s.inclinationDeg));

  // Check for chainage gaps or overlaps
  for (let i = 1; i < validSegs.length; i++) {
    const diff = validSegs[i].fromRd - validSegs[i - 1].toRd;
    if (Math.abs(diff) > 0.05) {
      warnings.push(
        `Segment "${validSegs[i].label}" starts at Ch ${validSegs[i].fromRd.toFixed(1)}m (${diff > 0 ? 'gap' : 'overlap'} of ${Math.abs(diff).toFixed(1)}m from previous end ${validSegs[i - 1].toRd.toFixed(1)}m).`
      );
    }
  }

  // Compute safe half-transition lengths for each bend so adjacent curves never collide
  const halfTrans: number[] = validSegs.map(() => 0);
  for (let i = 1; i < validSegs.length; i++) {
    if (validSegs[i].bendModeFromPrev === 'SMOOTH') {
      const requested = Math.max(0, validSegs[i].transitionLengthM || 0);
      halfTrans[i] = requested / 2;
    }
  }
  for (let i = 0; i < validSegs.length; i++) {
    const leftHalf = i > 0 ? halfTrans[i] : 0;
    const rightHalf = i < validSegs.length - 1 ? halfTrans[i + 1] : 0;
    const sum = leftHalf + rightHalf;
    const maxAllowed = segLengths[i] * 0.92;
    if (sum > maxAllowed && sum > 0) {
      const scale = maxAllowed / sum;
      if (i > 0) halfTrans[i] *= scale;
      if (i < validSegs.length - 1) halfTrans[i + 1] *= scale;
    }
  }

  const samples: TunnelCenterlineSample[] = [];
  const bends: BendDiagnostics[] = [];
  let cursorPos: Vec3 = { ...worldOrigin };

  const pushSample = (
    rd: number,
    pos: Vec3,
    tangent: Vec3,
    isTransition: boolean,
    bendMode: BendMode | null,
    segmentId: string
  ) => {
    const last = samples[samples.length - 1];
    if (last && Math.abs(last.rd - rd) < 1e-4) {
      if (bendMode === 'SHARP') {
        // Keep sharp corner double-sample with new tangent so miter corner renders accurately
        const { right, up } = computeOrthonormalFrame(tangent);
        const ai = tangentToAzimuthInclination(tangent);
        samples.push({
          rd,
          pos: { ...pos },
          tangent: vecNormalize(tangent),
          right,
          up,
          azimuthDeg: ai.azimuthDeg,
          inclinationDeg: ai.inclinationDeg,
          isTransition,
          bendMode,
          segmentId,
        });
      }
      return;
    }
    const { right, up } = computeOrthonormalFrame(tangent);
    const ai = tangentToAzimuthInclination(tangent);
    samples.push({
      rd,
      pos: { ...pos },
      tangent: vecNormalize(tangent),
      right,
      up,
      azimuthDeg: ai.azimuthDeg,
      inclinationDeg: ai.inclinationDeg,
      isTransition,
      bendMode,
      segmentId,
    });
  };

  for (let i = 0; i < validSegs.length; i++) {
    const seg = validSegs[i];
    const tCurr = segTangents[i];
    const startTrim = i > 0 ? halfTrans[i] : 0;
    const endTrim = i < validSegs.length - 1 ? halfTrans[i + 1] : 0;

    // Bend from previous segment -> current segment
    if (i > 0) {
      const prevSeg = validSegs[i - 1];
      const tPrev = segTangents[i - 1];
      const dot = Math.max(-1, Math.min(1, vecDot(tPrev, tCurr)));
      const deflRad = Math.acos(dot);
      const deflDeg = deflRad * RAD;
      const bendRd = prevSeg.toRd;

      if (seg.bendModeFromPrev === 'SMOOTH' && halfTrans[i] > 0.05 && deflRad > 1e-4) {
        const arcLen = halfTrans[i] * 2;
        const radiusM = arcLen / deflRad;
        const pcRd = prevSeg.toRd - halfTrans[i];
        const ptRd = seg.fromRd + halfTrans[i];
        const nArcSteps = Math.max(10, Math.ceil(arcLen / Math.min(stationStepM, 0.5)));
        const ds = arcLen / nArcSteps;
        let prevT = tPrev;
        const midIdx = Math.floor(nArcSteps / 2);
        let midPos: Vec3 = { ...cursorPos };

        for (let k = 1; k <= nArcSteps; k++) {
          const u = k / nArcSteps;
          const tk = slerpUnitVec(tPrev, tCurr, u);
          const avgT = vecNormalize(vecAdd(prevT, tk));
          // Integrate midpoint tangent along exact arc length step so length = arcLen
          cursorPos = vecAdd(cursorPos, vecScale(avgT, ds));
          const chK = pcRd + u * (ptRd - pcRd);
          if (k === midIdx) midPos = { ...cursorPos };
          pushSample(chK, cursorPos, tk, k < nArcSteps, 'SMOOTH', k < nArcSteps / 2 ? prevSeg.id : seg.id);
          prevT = tk;
        }

        bends.push({
          segmentIndex: i,
          fromSegmentLabel: prevSeg.label,
          toSegmentLabel: seg.label,
          bendRd,
          pcRd,
          ptRd,
          bendMode: 'SMOOTH',
          deflectionAngleDeg: deflDeg,
          transitionLengthM: arcLen,
          radiusM,
          pos: midPos,
        });
      } else {
        // SHARP MITER bend at corner
        bends.push({
          segmentIndex: i,
          fromSegmentLabel: prevSeg.label,
          toSegmentLabel: seg.label,
          bendRd,
          pcRd: bendRd,
          ptRd: bendRd,
          bendMode: 'SHARP',
          deflectionAngleDeg: deflDeg,
          transitionLengthM: 0,
          radiusM: null,
          pos: { ...cursorPos },
        });
        pushSample(seg.fromRd, cursorPos, tCurr, false, 'SHARP', seg.id);
      }
    } else {
      pushSample(seg.fromRd, cursorPos, tCurr, false, null, seg.id);
    }

    // Straight interior body of segment
    const straightRdStart = seg.fromRd + startTrim;
    const straightRdEnd = seg.toRd - endTrim;
    const straightLen = Math.max(0, straightRdEnd - straightRdStart);
    if (straightLen > 1e-4) {
      const nSteps = Math.max(1, Math.ceil(straightLen / stationStepM));
      const ds = straightLen / nSteps;
      for (let k = 1; k <= nSteps; k++) {
        cursorPos = vecAdd(cursorPos, vecScale(tCurr, ds));
        pushSample(straightRdStart + k * ds, cursorPos, tCurr, false, null, seg.id);
      }
    }
  }

  const startRd = samples[0].rd;
  const endRd = samples[samples.length - 1].rd;
  const totalLengthM = Math.max(0, endRd - startRd);
  const faceSample = sampleCenterlineAtRd(samples, Math.max(startRd, Math.min(endRd, branch.currentFaceRd)));

  return {
    branch,
    section,
    samples,
    bends,
    startRd,
    endRd,
    totalLengthM,
    worldOrigin,
    attachedParentPos,
    faceSample,
    warnings,
  };
}

/**
 * Resolves Main Tunnel + all intersecting/branching tunnels into one shared world (E, N, Z) frame.
 */
export function buildMultiTunnelNetwork(
  tunnels: AdvanceTunnelBranch[],
  stationStepM = 0.5
): BuiltTunnelBranch[] {
  const builtMap = new Map<string, BuiltTunnelBranch>();
  const ordered: BuiltTunnelBranch[] = [];
  const pending = [...tunnels];

  // Iterative topological resolution (handles chained branches safely)
  let guard = 0;
  while (pending.length > 0 && guard <= tunnels.length + 2) {
    guard++;
    const nextPending: AdvanceTunnelBranch[] = [];
    for (const br of pending) {
      if (br.attachment.mode === 'PARENT' && br.attachment.parentTunnelId && br.attachment.parentTunnelId !== br.id) {
        const parent = builtMap.get(br.attachment.parentTunnelId);
        if (!parent) {
          // Check if parent exists in list
          const parentExists = tunnels.some((t) => t.id === br.attachment.parentTunnelId);
          if (parentExists && guard <= tunnels.length) {
            nextPending.push(br);
            continue;
          }
          // Fallback to origin if parent missing
          const origin: Vec3 = {
            x: br.attachment.originE || 0,
            y: br.attachment.originN || 0,
            z: br.attachment.originZ || 0,
          };
          const built = buildSingleBranchAlignment(br, origin, null, stationStepM);
          builtMap.set(br.id, built);
          ordered.push(built);
        } else {
          const pSample = sampleCenterlineAtRd(parent.samples, br.attachment.parentRd ?? parent.startRd);
          const lat = br.attachment.lateralOffsetM || 0;
          const vert = br.attachment.verticalOffsetM || 0;
          const origin = vecAdd(
            pSample.pos,
            vecAdd(vecScale(pSample.right, lat), vecScale(pSample.up, vert))
          );
          const built = buildSingleBranchAlignment(br, origin, { ...pSample.pos }, stationStepM);
          builtMap.set(br.id, built);
          ordered.push(built);
        }
      } else {
        const origin: Vec3 = {
          x: br.attachment.originE || 0,
          y: br.attachment.originN || 0,
          z: br.attachment.originZ || 0,
        };
        const built = buildSingleBranchAlignment(br, origin, null, stationStepM);
        builtMap.set(br.id, built);
        ordered.push(built);
      }
    }
    pending.length = 0;
    pending.push(...nextPending);
  }

  // Restore original user ordering
  return tunnels.map((t) => builtMap.get(t.id)!).filter(Boolean);
}

/** Resolves the exact 3D world position of a joint anchor point on its host tunnel */
export function resolveJointWorldAnchor(
  joint: Pick<AdvanceJointPlane, 'chainageRd' | 'anchorPoint'>,
  host: BuiltTunnelBranch
): { pos: Vec3; sample: TunnelCenterlineSample } {
  const sample = sampleCenterlineAtRd(host.samples, joint.chainageRd);
  const off = host.section.anchors[joint.anchorPoint] || host.section.anchors.AXIS;
  const pos = vecAdd(
    sample.pos,
    vecAdd(vecScale(sample.right, off.localRight), vecScale(sample.up, off.localUp))
  );
  return { pos, sample };
}

function ringWorldPoint(sample: TunnelCenterlineSample, v: SectionVertex): Vec3 {
  return vecAdd(
    sample.pos,
    vecAdd(vecScale(sample.right, v.localRight), vecScale(sample.up, v.localUp))
  );
}

/**
 * Evaluates exact infinite-plane intersection `n · (p - p0) = 0` against one tunnel's 3D wall rings.
 */
export function computeJointTunnelIntersection(
  joint: AdvanceJointPlane,
  host: BuiltTunnelBranch,
  target: BuiltTunnelBranch,
  anchorWorldPos: Vec3,
  unitNormal: Vec3
): JointTunnelCrossingResult {
  const verts = target.section.vertices;
  const nVerts = verts.length;
  const samples = target.samples;
  const isHostTunnel = host.branch.id === target.branch.id;
  const faceRd = target.branch.currentFaceRd;

  const crossingSegments: UnrolledCrossingSegment[] = [];
  const zoneSet = new Set<TunnelSectionZone>();
  let minRd = Infinity;
  let maxRd = -Infinity;
  let minSignedDistM = Infinity;
  let maxSignedDistM = -Infinity;

  const signedDist = (p: Vec3) => vecDot(unitNormal, vecSub(p, anchorWorldPos));

  // Track signed distances across consecutive station rings
  let prevPts: Vec3[] | null = null;
  let prevDists: number[] | null = null;
  let prevSample: TunnelCenterlineSample | null = null;

  for (let si = 0; si < samples.length; si++) {
    const s = samples[si];
    const pts: Vec3[] = new Array(nVerts);
    const dists: number[] = new Array(nVerts);

    for (let vi = 0; vi < nVerts; vi++) {
      const p = ringWorldPoint(s, verts[vi]);
      const d = signedDist(p);
      pts[vi] = p;
      dists[vi] = d;
      if (d < minSignedDistM) minSignedDistM = d;
      if (d > maxSignedDistM) maxSignedDistM = d;
    }

    // Check circumferential edges within the ring (produces continuous cross-section trace)
    for (let vi = 0; vi < nVerts; vi++) {
      const vj = (vi + 1) % nVerts;
      const da = dists[vi];
      const db = dists[vj];
      if ((da < 0 && db > 0) || (da > 0 && db < 0) || (Math.abs(da) < 1e-6 && Math.abs(db) > 1e-6)) {
        const t = Math.abs(da - db) < 1e-12 ? 0.5 : da / (da - db);
        const tc = Math.max(0, Math.min(1, t));
        const pHit: Vec3 = {
          x: pts[vi].x + (pts[vj].x - pts[vi].x) * tc,
          y: pts[vi].y + (pts[vj].y - pts[vi].y) * tc,
          z: pts[vi].z + (pts[vj].z - pts[vi].z) * tc,
        };
        const uA = verts[vi].uPerimeter;
        const uB = vj === 0 ? target.section.totalPerimeterM : verts[vj].uPerimeter;
        const uHit = uA + (uB - uA) * tc;
        const zHit = tc < 0.5 ? verts[vi].zone : verts[vj].zone;
        zoneSet.add(zHit);
        if (s.rd < minRd) minRd = s.rd;
        if (s.rd > maxRd) maxRd = s.rd;
        // Pair ring hit with longitudinal match from previous ring by finding nearest edge or storing single points
        if (prevDists && prevPts && prevSample && Math.abs(s.rd - prevSample.rd) > 1e-5) {
          const pda = prevDists[vi];
          const pdb = prevDists[vj];
          if ((pda < 0 && pdb > 0) || (pda > 0 && pdb < 0)) {
            const pt = Math.max(0, Math.min(1, pda / (pda - pdb)));
            const pPrevHit: Vec3 = {
              x: prevPts[vi].x + (prevPts[vj].x - prevPts[vi].x) * pt,
              y: prevPts[vi].y + (prevPts[vj].y - prevPts[vi].y) * pt,
              z: prevPts[vi].z + (prevPts[vj].z - prevPts[vi].z) * pt,
            };
            const uPrevHit = uA + (uB - uA) * pt;
            crossingSegments.push({
              rd1: prevSample.rd,
              u1: uPrevHit,
              zone1: pt < 0.5 ? verts[vi].zone : verts[vj].zone,
              rd2: s.rd,
              u2: uHit,
              zone2: zHit,
              p1: pPrevHit,
              p2: pHit,
            });
          }
        }
      }
    }

    // Check longitudinal edges between previous ring and current ring (catches flat / near-vertical planes cleanly!)
    if (prevDists && prevPts && prevSample && Math.abs(s.rd - prevSample.rd) > 1e-5) {
      for (let vi = 0; vi < nVerts; vi++) {
        const dPrev = prevDists[vi];
        const dCurr = dists[vi];
        if ((dPrev < 0 && dCurr > 0) || (dPrev > 0 && dCurr < 0)) {
          const t = Math.max(0, Math.min(1, dPrev / (dPrev - dCurr)));
          const rdHit = prevSample.rd + (s.rd - prevSample.rd) * t;
          const pHit: Vec3 = {
            x: prevPts[vi].x + (pts[vi].x - prevPts[vi].x) * t,
            y: prevPts[vi].y + (pts[vi].y - prevPts[vi].y) * t,
            z: prevPts[vi].z + (pts[vi].z - prevPts[vi].z) * t,
          };
          zoneSet.add(verts[vi].zone);
          if (rdHit < minRd) minRd = rdHit;
          if (rdHit > maxRd) maxRd = rdHit;
          // Connect across adjacent vertex if it also crossed longitudinally in this slice
          const vj = (vi + 1) % nVerts;
          const dPrevJ = prevDists[vj];
          const dCurrJ = dists[vj];
          if ((dPrevJ < 0 && dCurrJ > 0) || (dPrevJ > 0 && dCurrJ < 0)) {
            const tj = Math.max(0, Math.min(1, dPrevJ / (dPrevJ - dCurrJ)));
            const rdHitJ = prevSample.rd + (s.rd - prevSample.rd) * tj;
            const pHitJ: Vec3 = {
              x: prevPts[vj].x + (pts[vj].x - prevPts[vj].x) * tj,
              y: prevPts[vj].y + (pts[vj].y - prevPts[vj].y) * tj,
              z: prevPts[vj].z + (pts[vj].z - prevPts[vj].z) * tj,
            };
            const uJ = vj === 0 ? target.section.totalPerimeterM : verts[vj].uPerimeter;
            crossingSegments.push({
              rd1: rdHit,
              u1: verts[vi].uPerimeter,
              zone1: verts[vi].zone,
              rd2: rdHitJ,
              u2: uJ,
              zone2: verts[vj].zone,
              p1: pHit,
              p2: pHitJ,
            });
          }
        }
      }
    }

    prevPts = pts;
    prevDists = dists;
    prevSample = s;
  }

  const hasHit = Number.isFinite(minRd) && Number.isFinite(maxRd);
  const entryRd = hasHit ? minRd : null;
  const exitRd = hasHit ? maxRd : null;
  const totalLengthM = hasHit ? Math.max(0, maxRd - minRd) : 0;
  const lengthBeforeFaceM = hasHit ? Math.max(0, Math.min(maxRd, faceRd) - minRd) : 0;
  const lengthAfterFaceM = hasHit ? Math.max(0, maxRd - Math.max(minRd, faceRd)) : 0;
  const spansCurrentFace = hasHit && minRd <= faceRd && maxRd >= faceRd;

  let status: IntersectionStatus = 'MISSES';
  if (hasHit) {
    if (spansCurrentFace) status = 'SPANS_FACE';
    else if (maxRd < faceRd) status = 'CROSSES_BEHIND';
    else status = 'CROSSES_AHEAD';
  }

  const refRd = hasHit ? (minRd + maxRd) / 2 : target.branch.currentFaceRd;
  const refSample = sampleCenterlineAtRd(samples, refRd);
  const midRdSignedDistM = signedDist(refSample.pos);

  // Strike vs drive horizontal angle & apparent dip along tunnel axis
  const strikeAz = normalizeAzimuth(joint.dipDirectionDeg - 90);
  const rawDiff = Math.abs(normalizeAzimuth(refSample.azimuthDeg - strikeAz));
  const strikeDriveAngleDeg = Math.min(rawDiff, 180 - Math.min(rawDiff, 180), 360 - rawDiff);
  const apparentDipRad = Math.atan(
    Math.tan(Math.min(89.9, Math.max(0, joint.dipDeg)) * DEG) *
      Math.abs(Math.sin(strikeDriveAngleDeg * DEG))
  );
  const apparentDipDeg = apparentDipRad * RAD;
  const angleToTangentDeg = Math.asin(Math.max(0, Math.min(1, Math.abs(vecDot(unitNormal, refSample.tangent))))) * RAD;

  // Build plan & profile helper traces sorted cleanly
  const planPoints: Array<{ e: number; n: number; rd: number }> = [];
  const profilePoints: Array<{ rd: number; elev: number }> = [];
  if (hasHit) {
    // Sample left-most/right-most crossing points in plan and highest/lowest in profile per RD bin
    const binSize = Math.max(0.25, (maxRd - minRd) / 36);
    const rdBins = new Map<number, { minE: Vec3; maxE: Vec3; minZ: Vec3; maxZ: Vec3; rd: number }>();
    for (const seg of crossingSegments) {
      const pairs: Array<[number, Vec3]> = [
        [seg.rd1, seg.p1],
        [seg.rd2, seg.p2],
      ];
      for (const [rd, p] of pairs) {
        const b = Math.round(rd / binSize);
        const cur = rdBins.get(b);
        if (!cur) {
          rdBins.set(b, { minE: p, maxE: p, minZ: p, maxZ: p, rd });
        } else {
          if (p.x < cur.minE.x) cur.minE = p;
          if (p.x > cur.maxE.x) cur.maxE = p;
          if (p.z < cur.minZ.z) cur.minZ = p;
          if (p.z > cur.maxZ.z) cur.maxZ = p;
        }
      }
    }
    const sortedBins = [...rdBins.values()].sort((a, b) => a.rd - b.rd);
    for (const b of sortedBins) {
      planPoints.push({ e: b.minE.x, n: b.minE.y, rd: b.rd });
      profilePoints.push({ rd: b.rd, elev: (b.minZ.z + b.maxZ.z) / 2 });
    }
    // Reverse side for clean closed plan loop visualization if wide
    if (sortedBins.length >= 2) {
      for (let i = sortedBins.length - 1; i >= 0; i--) {
        const b = sortedBins[i];
        planPoints.push({ e: b.maxE.x, n: b.maxE.y, rd: b.rd });
      }
    }
  }

  return {
    jointId: joint.id,
    jointLabel: joint.label,
    hostTunnelId: host.branch.id,
    hostTunnelName: host.branch.name,
    tunnelId: target.branch.id,
    tunnelName: target.branch.name,
    isHostTunnel,
    isExtended: !isHostTunnel,
    anchorWorldPos,
    unitNormal,
    hostRd: joint.chainageRd,
    hostAnchorPoint: joint.anchorPoint,
    dipDeg: joint.dipDeg,
    dipDirectionDeg: joint.dipDirectionDeg,
    tunnelAzimuthAtCrossDeg: refSample.azimuthDeg,
    tunnelInclinationAtCrossDeg: refSample.inclinationDeg,
    entryRd,
    exitRd,
    lengthBeforeFaceM,
    lengthAfterFaceM,
    totalLengthM,
    spansCurrentFace,
    status,
    apparentDipDeg,
    strikeDriveAngleDeg,
    angleToTangentDeg,
    affectedZones: ['LEFT_WALL', 'CROWN', 'RIGHT_WALL', 'INVERT'].filter((z) =>
      zoneSet.has(z as TunnelSectionZone)
    ) as TunnelSectionZone[],
    minSignedDistM: Number.isFinite(minSignedDistM) ? minSignedDistM : 0,
    maxSignedDistM: Number.isFinite(maxSignedDistM) ? maxSignedDistM : 0,
    midRdSignedDistM,
    crossingSegments,
    planPoints,
    profilePoints,
  };
}

/**
 * Evaluates all plotted joint planes across their host tunnels AND any selected intersecting tunnels.
 */
export function evaluateNetworkJoints(
  network: BuiltTunnelBranch[],
  joints: AdvanceJointPlane[]
): JointCrossNetworkResult[] {
  const byId = new Map(network.map((b) => [b.branch.id, b]));
  const fallbackHost = network[0];
  if (!fallbackHost) return [];

  return joints.map((joint) => {
    const host = byId.get(joint.hostTunnelId) || fallbackHost;
    const { pos: anchorWorldPos } = resolveJointWorldAnchor(joint, host);
    const unitNormal = computePlaneUpNormal(joint.dipDeg, joint.dipDirectionDeg);

    const targets: BuiltTunnelBranch[] = [host];
    if (joint.extendToOtherTunnels) {
      const explicitTargets =
        joint.targetTunnelIds && joint.targetTunnelIds.length > 0
          ? new Set(joint.targetTunnelIds)
          : null;
      for (const b of network) {
        if (b.branch.id === host.branch.id) continue;
        if (!explicitTargets || explicitTargets.has(b.branch.id)) {
          targets.push(b);
        }
      }
    }

    const crossings = targets.map((t) =>
      computeJointTunnelIntersection(joint, host, t, anchorWorldPos, unitNormal)
    );
    return {
      joint,
      anchorWorldPos,
      unitNormal,
      crossings,
      hostCrossing: crossings.find((c) => c.isHostTunnel) || null,
      extendedCrossings: crossings.filter((c) => c.isExtended),
    };
  });
}

export function formatAnchorLabel(anchor: JointAnchorPoint): string {
  switch (anchor) {
    case 'CROWN':
      return 'Crown';
    case 'INVERT':
      return 'Invert';
    case 'LEFT_WALL':
      return 'Left Wall (Springline)';
    case 'RIGHT_WALL':
      return 'Right Wall (Springline)';
    default:
      return 'Centerline Axis';
  }
}

export function formatStatusLabel(status: IntersectionStatus): string {
  switch (status) {
    case 'SPANS_FACE':
      return 'Spans Current Face';
    case 'CROSSES_AHEAD':
      return 'Ahead of Face';
    case 'CROSSES_BEHIND':
      return 'Behind Face';
    default:
      return 'Misses Stretch';
  }
}

/**
 * Generates the live step-by-step worked numerical calculation for Report Sheet 3
 * using the user's selected joint (and intersecting tunnel extension check if enabled).
 */
export function generateSolvedSumCalculation(
  joint: AdvanceJointPlane,
  network: BuiltTunnelBranch[]
): SolvedSumCalculation {
  const byId = new Map(network.map((b) => [b.branch.id, b]));
  const host = byId.get(joint.hostTunnelId) || network[0];
  const evalRes = evaluateNetworkJoints(network, [joint])[0];
  const hostCross = evalRes.hostCrossing!;
  const { pos: p0, sample: s0 } = resolveJointWorldAnchor(joint, host);
  const tVec = s0.tangent;
  const nVec = evalRes.unitNormal;
  const nDotT = vecDot(nVec, tVec);

  const fmt = (v: number, dp = 3) => (Number.isFinite(v) ? v.toFixed(dp) : '0.000');
  const fmt2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '0.00');

  const bendRef = host.bends[0];
  const bendStep: SolvedCalculationStep = bendRef
    ? bendRef.bendMode === 'SMOOTH'
      ? {
          number: '2',
          title: '3D Smooth Circular Arc Transition',
          formula: 'Δψ = arccos(t₁ · t₂) ,   R = Lₜ / Δψ',
          substitution: `Lₜ = ${fmt2(bendRef.transitionLengthM)} m,  Δψ = ${fmt2(bendRef.deflectionAngleDeg)}° (${fmt(bendRef.deflectionAngleDeg * DEG, 4)} rad)`,
          result: `R = ${fmt2(bendRef.radiusM || 0)} m  (PC Ch ${fmt2(bendRef.pcRd)} m → PT Ch ${fmt2(bendRef.ptRd)} m)`,
          note: `Spherical linear interpolation (SLERP) keeps centerline tangent continuous between ${bendRef.fromSegmentLabel} and ${bendRef.toSegmentLabel}.`,
        }
      : {
          number: '2',
          title: '3D Sharp Miter Bend Corner',
          formula: 'Δψ = arccos(t₁ · t₂) ,   b̂ = normalize(t₁ + t₂)',
          substitution: `Bend at Ch ${fmt2(bendRef.bendRd)} m between ${bendRef.fromSegmentLabel} and ${bendRef.toSegmentLabel}`,
          result: `Δψ = ${fmt2(bendRef.deflectionAngleDeg)}°  (Sharp miter junction, Lₜ = 0.00 m)`,
          note: 'Tangent switches directly at the bend station without an arc transition.',
        }
    : {
        number: '2',
        title: 'Alignment Bend Check',
        formula: 'Δψ = arccos(t₁ · t₂)',
        substitution: 'Single straight drive segment (no bends defined)',
        result: 'Δψ = 0.00°  (Straight tunnel centerline)',
      };

  const theoreticalSpanM =
    Math.abs(nDotT) > 1e-4
      ? (host.section.heightM * Math.abs(nVec.z) + host.section.widthM * Math.hypot(nVec.x, nVec.y)) / Math.abs(nDotT)
      : Infinity;

  const steps: SolvedCalculationStep[] = [
    {
      number: '1',
      title: 'Tunnel Tangent & Joint Normal Vectors',
      formula: 't = (sinα·cosβ, cosα·cosβ, sinβ)   |   n = (sinδ·sinθ, sinδ·cosθ, cosδ)',
      substitution: `α = ${fmt2(s0.azimuthDeg)}°, β = ${fmt2(s0.inclinationDeg)}°  |  δ = ${fmt2(joint.dipDeg)}°, θ = ${fmt2(joint.dipDirectionDeg)}°`,
      result: `t = (${fmt(tVec.x)}, ${fmt(tVec.y)}, ${fmt(tVec.z)})   |   n = (${fmt(nVec.x)}, ${fmt(nVec.y)}, ${fmt(nVec.z)})`,
      note: 'World ENU axes: East = X, North = Y, Elevation / Up = Z.',
    },
    bendStep,
    {
      number: '3',
      title: 'World Anchor Point & Plane Equation',
      formula: 'p₀ = p(s₀) + oᵣ·r + oᵤ·u   |   d(p) = n · (p − p₀) = 0',
      substitution: `Host: ${host.branch.name}, Ch s₀ = ${fmt2(joint.chainageRd)} m, Anchor: ${formatAnchorLabel(joint.anchorPoint)}`,
      result: `p₀ = (${fmt2(p0.x)} E, ${fmt2(p0.y)} N, ${fmt2(p0.z)} Z) m`,
      note: 'Every point on the joint plane satisfies n · (p − p₀) = 0.',
    },
    {
      number: '4',
      title: 'Strike-Drive Angle, Apparent Dip & 3D Intersection Angle',
      formula: 'γ = min|α − (θ − 90°)| ,  δₐₚₚ = arctan(tanδ · |sinγ|) ,  φ = arcsin(|n · t|)',
      substitution: `n · t = ${fmt(nDotT, 4)} ,  γ = ${fmt2(hostCross.strikeDriveAngleDeg)}° ,  δ = ${fmt2(joint.dipDeg)}°`,
      result: `δₐₚₚ = ${fmt2(hostCross.apparentDipDeg)}°   |   φ = ${fmt2(hostCross.angleToTangentDeg)}°`,
      note: Number.isFinite(theoreticalSpanM)
        ? `Estimated straight-section envelope span ≈ ${fmt2(theoreticalSpanM)} m (exact curved-tube span below).`
        : 'Plane is nearly parallel to tunnel axis (long continuous exposure).',
    },
    {
      number: '5',
      title: 'Entry / Exit Crossing & Face Split Integration',
      formula: 'L_total = s_exit − s_entry ,  L_before = max(0, min(s_exit, s_face) − s_entry) ,  L_after = max(0, s_exit − max(s_entry, s_face))',
      substitution:
        hostCross.entryRd !== null && hostCross.exitRd !== null
          ? `s_entry = ${fmt2(hostCross.entryRd)} m,  s_exit = ${fmt2(hostCross.exitRd)} m,  s_face = ${fmt2(host.branch.currentFaceRd)} m`
          : `Plane does not cross ${host.branch.name} within Ch ${fmt2(host.startRd)}–${fmt2(host.endRd)} m`,
      result:
        hostCross.entryRd !== null && hostCross.exitRd !== null
          ? `Before Face = ${fmt2(hostCross.lengthBeforeFaceM)} m  |  After Face = ${fmt2(hostCross.lengthAfterFaceM)} m  |  Total = ${fmt2(hostCross.totalLengthM)} m`
          : 'No intersection (0.00 m)',
      note: `Status: ${formatStatusLabel(hostCross.status)}. Affected zones: ${hostCross.affectedZones.join(', ') || 'None'}.`,
    },
  ];

  // Add extension check against the first intersecting/branch tunnel (hit preferred)
  let extensionCheck: SolvedSumCalculation['extensionCheck'] = null;
  const extPool = evalRes.extendedCrossings;
  const extPicked = extPool.find((c) => c.status !== 'MISSES') || extPool[0];
  if (extPicked) {
    const extBranch = byId.get(extPicked.tunnelId)!;
    const midRd =
      extPicked.entryRd !== null && extPicked.exitRd !== null
        ? (extPicked.entryRd + extPicked.exitRd) / 2
        : (extBranch.startRd + extBranch.endRd) / 2;
    const midSample = sampleCenterlineAtRd(extBranch.samples, midRd);
    extensionCheck = {
      tunnelName: extPicked.tunnelName,
      isExtended: true,
      status: extPicked.status,
      sampleRd: midRd,
      samplePoint: midSample.pos,
      signedDistAtCenterM: vecDot(nVec, vecSub(midSample.pos, p0)),
      entryRd: extPicked.entryRd,
      exitRd: extPicked.exitRd,
      beforeFaceM: extPicked.lengthBeforeFaceM,
      afterFaceM: extPicked.lengthAfterFaceM,
      totalLengthM: extPicked.totalLengthM,
      apparentDipDeg: extPicked.apparentDipDeg,
    };
  }

  return {
    jointLabel: joint.label,
    jointSet: joint.jointSet,
    hostTunnelName: host.branch.name,
    anchorLabel: formatAnchorLabel(joint.anchorPoint),
    bendExampleLabel: bendRef
      ? `${bendRef.bendMode === 'SMOOTH' ? 'Smooth Circular Arc' : 'Sharp Miter'} (Δψ ${fmt2(bendRef.deflectionAngleDeg)}°)`
      : 'Straight Alignment',
    steps,
    extensionCheck,
  };
}

/**
 * Initializes a clean Advance Analyse state directly from the active Continuous 3D Log dataset,
 * inheriting its cross-section shape, dimensions, RD range, drive azimuth, and existing pulls.
 */
export function createInitialAdvanceAnalysisState(
  dataset?: ContinuousTunnelStripDataset
): AdvanceStretchAnalysisState {
  const fromRd = Number.isFinite(dataset?.viewFromRd) ? (dataset!.viewFromRd as number) : 0;
  const rawToRd = Number.isFinite(dataset?.viewToRd) ? (dataset!.viewToRd as number) : fromRd + 100;
  const toRd = Math.max(fromRd + 40, rawToRd);
  const widthM = dataset?.tunnelDiameterWidthM && dataset.tunnelDiameterWidthM > 0 ? dataset.tunnelDiameterWidthM : 8.0;
  const heightM =
    dataset?.tunnelArchHeightM && dataset.tunnelArchHeightM > 0
      ? dataset.tunnelArchHeightM
      : Math.max(4.5, widthM * 0.78);
  const shape = dataset?.tunnelShape || 'horseshoe';

  // Detect default azimuth from dataset pulls if available
  const firstAz = dataset?.pulls?.find((p) => typeof p.driveAzimuthDeg === 'number' && Number.isFinite(p.driveAzimuthDeg))?.driveAzimuthDeg;
  const az = typeof firstAz === 'number' ? normalizeAzimuth(firstAz) : 45;

  const mainId = 'tunnel-main';
  const mainBranch: AdvanceTunnelBranch = {
    id: mainId,
    name: dataset?.tunnelLocationName ? `${dataset.tunnelLocationName} (Main)` : 'Main Tunnel',
    role: 'MAIN',
    shape,
    widthM,
    heightM,
    archHeightM: Math.min(widthM / 2, heightM * 0.55),
    currentFaceRd: Math.min(toRd, fromRd + Math.max(15, (toRd - fromRd) * 0.45)),
    color: TUNNEL_BRANCH_COLORS[0],
    visible: true,
    attachment: {
      mode: 'ORIGIN',
      originE: 0,
      originN: 0,
      originZ: 0,
    },
    segments: [
      {
        id: 'seg-main-1',
        label: 'Drive 1',
        fromRd,
        toRd,
        azimuthDeg: az,
        inclinationDeg: 0,
        bendModeFromPrev: 'SMOOTH',
        transitionLengthM: 12,
      },
    ],
  };

  // Seed initial joint from first mapped trace if available, otherwise leave empty ready for entry
  const joints: AdvanceJointPlane[] = [];
  const firstTrace = dataset?.traces?.find(
    (tr) => Number.isFinite(tr.dipDeg) && Number.isFinite(tr.dipDirectionDeg)
  );
  if (firstTrace) {
    const traceRd =
      firstTrace.points && firstTrace.points.length > 0 && Number.isFinite(firstTrace.points[0].x)
        ? firstTrace.points[0].x
        : mainBranch.currentFaceRd;
    joints.push({
      id: 'joint-1',
      label: firstTrace.setId || firstTrace.orientationLabel || 'J1',
      jointSet: firstTrace.setId || 'J1',
      hostTunnelId: mainId,
      chainageRd: Math.max(fromRd, Math.min(toRd, traceRd)),
      dipDeg: Math.max(0, Math.min(90, firstTrace.dipDeg || 55)),
      dipDirectionDeg: normalizeAzimuth(firstTrace.dipDirectionDeg || az + 140),
      anchorPoint: 'CROWN',
      extendToOtherTunnels: true,
      targetTunnelIds: [],
      color: JOINT_COLOR_PALETTE[0],
      notes: 'Imported from Continuous 3D Log trace',
      visible: true,
    });
  }

  return {
    version: 1,
    tunnels: [mainBranch],
    joints,
    selectedSolvedJointId: joints[0]?.id,
    updatedAt: new Date().toISOString(),
  };
}
