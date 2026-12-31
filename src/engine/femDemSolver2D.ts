// Pure TypeScript 2D Plane-Strain Constant Strain Triangle (CST) + Euler–Bernoulli Beam Finite Element Solver
// + Conformal Tunnel-to-Box Graded Mesh Generator + Marching-Triangles Iso-Contour Extractor
// Operates in true physical meters (x right, y up) on the exact original tunnel shape & size.

export interface MetricPoint2D {
  x: number;
  y: number;
}

export interface TunnelMeshDomain {
  cxSvg: number;
  cySvg: number;
  pxPerMeter: number;
  domHalfW: number;
  domTopY: number;
  domBotY: number;
  plotW: number;
  svgH: number;
  nRings: number;
  nSectors: number;
  nodes: ConformalNode2D[];
  elements: ConformalTriElement[];
  nodeGrid: ConformalNode2D[][];
  perimeterMeters: MetricPoint2D[];
  boundaryEdges: {
    nodeA: number;
    nodeB: number;
    midM: MetricPoint2D;
    lenM: number;
    nxIntoVoid: number;
    nyIntoVoid: number;
    isCrown: boolean;
    isWall: boolean;
    isInvert: boolean;
  }[];
}

export interface ConformalNode2D {
  index: number;
  id: string;
  xM: number;
  yM: number;
  xSvg: number;
  ySvg: number;
  ringIndex: number;
  sectorIndex: number;
  radiusNorm: number;
  angleRad: number;
  isOnTunnelBoundary: boolean;
  isOnOuterBoundary: boolean;
  isOuterLeft: boolean;
  isOuterRight: boolean;
  isOuterTop: boolean;
  isOuterBot: boolean;
}

export interface ConformalTriElement {
  index: number;
  id: string;
  nodeIndices: [number, number, number];
  centroidM: MetricPoint2D;
  centroidSvg: MetricPoint2D;
  areaM2: number;
  radiusNorm: number;
  sectorAngleDeg: number;
  eModulusMpa: number;
  poissonRatio: number;
  cohesionMpa: number;
  frictionDeg: number;
  unitWeightKnM3: number;
  ucsCmMpa: number;
  hbMb?: number;
  hbS?: number;
  hbA?: number;
  intactUcsMpa?: number;
  isFaultZone?: boolean;
  lithologyName: string;
  lithologyColor: string;
}

export interface FemBoltBarInput {
  x1M: number;
  y1M: number;
  x2M: number;
  y2M: number;
  zone: 'crown' | 'wall';
  steelAreaM2: number;
  steelModulusMpa: number;
  spacingLongM: number;
  tensileCapacityKn: number;
  isSpotBolt?: boolean;
  label?: string;
}

export interface FemLinerInput {
  enabled: boolean;
  scope: 'crown_only' | 'crown_wall' | 'full';
  thicknessM: number;
  linerModulusMpa: number;
  ribEquivalentPressureMpa: number;
  wireMeshRetentionMpa: number;
  /** Optional zone-aware composite parameters (shotcrete, wire mesh, ribs) */
  crownThicknessM?: number;
  wallThicknessM?: number;
  shotcreteEnabled?: boolean;
  shotcreteScope?: 'crown_only' | 'crown_wall' | 'full';
  shotcretePressureCrownMpa?: number;
  shotcretePressureWallMpa?: number;
  wireMeshEnabled?: boolean;
  wireMeshScope?: 'crown_only' | 'crown_wall' | 'full';
  wireMeshStiffnessMpaPerM?: number;
  ribScope?: 'crown_only' | 'crown_wall' | 'full';
  ribStiffnessMpaPerM?: number;
  forepolingPressureCrownMpa?: number;
  shotcreteAxialEAMpaM?: number;
  shotcreteWallAxialEAMpaM?: number;
  shotcreteFlexuralEIMpaM3?: number;
  shotcreteWallFlexuralEIMpaM3?: number;
  wireMeshAxialEAMpaM?: number;
  ribAxialEAMpaM?: number;
  flexuralEIMpaM3?: number;
  ribFlexuralEIMpaM3?: number;
}

export interface FemStageSolution {
  nodeUxMm: Float64Array;
  nodeUyMm: Float64Array;
  nodeDispMm: Float64Array;
  nodeSigmaThetaMpa: Float64Array;
  nodeStrainPct: Float64Array;
  nodeFos: Float64Array;
  elemSigma1Mpa: Float64Array;
  elemSigma3Mpa: Float64Array;
  elemSigmaXMpa: Float64Array;
  elemSigmaYMpa: Float64Array;
  elemTauXYMpa: Float64Array;
  elemSigmaThetaMpa: Float64Array;
  elemSigmaRadialMpa: Float64Array;
  elemTauMaxMpa: Float64Array;
  elemDispMm: Float64Array;
  elemStrainPct: Float64Array;
  elemFos: Float64Array;
  elemYielded: Uint8Array;
  boltForcesKn: number[];
  boltUtilizationsPct: number[];
  beamAxialForcesKnPerM: number[];
  beamBendingMomentsKnmPerM: number[];
  pcgIterations: number;
  plasticIterations: number;
  relaxationFactorLambda: number;
  solvedSupportPressureMpa: number;
  solvedBeamPressureMpa: number;
  solvedBoltPressureMpa: number;
  maxDispMm: number;
  crownDispMm: number;
  wallDispMm: number;
  leftWallDispMm: number;
  rightWallDispMm: number;
  wallClosureMm: number;
  invertHeaveMm: number;
  maxSigmaThetaMpa: number;
  maxShearStrainPct: number;
  yieldedAreaPct: number;
  maxPlasticDepthM: number;
  continuumFos: number;
  unlinedInvertMinFos?: number;
  hasUnlinedInvertWarning?: boolean;
}

export function polygonAreaSigned2D(pts: MetricPoint2D[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return 0.5 * s;
}

export function pointInPolygon2D(px: number, py: number, poly: MetricPoint2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function segmentsIntersect2D(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): { hit: boolean; t: number; u: number; x: number; y: number } {
  const rdx = bx - ax;
  const rdy = by - ay;
  const sdx = dx - cx;
  const sdy = dy - cy;
  const denom = rdx * sdy - rdy * sdx;
  if (Math.abs(denom) < 1e-10) return { hit: false, t: 0, u: 0, x: 0, y: 0 };
  const t = ((cx - ax) * sdy - (cy - ay) * sdx) / denom;
  const u = ((cx - ax) * rdy - (cy - ay) * rdx) / denom;
  if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
    return {
      hit: true,
      t: Math.max(0, Math.min(1, t)),
      u: Math.max(0, Math.min(1, u)),
      x: ax + t * rdx,
      y: ay + t * rdy,
    };
  }
  return { hit: false, t: 0, u: 0, x: 0, y: 0 };
}

function rayIntersectPolygonFirst(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  poly: MetricPoint2D[]
): { pt: MetricPoint2D; t: number } | null {
  let bestT = Infinity;
  let bestPt: MetricPoint2D | null = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sx = b.x - a.x;
    const sy = b.y - a.y;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-10) continue;
    const t = ((a.x - ox) * sy - (a.y - oy) * sx) / denom;
    const u = ((a.x - ox) * dy - (a.y - oy) * dx) / denom;
    if (t > 1e-5 && u >= -1e-4 && u <= 1 + 1e-4) {
      if (t < bestT) {
        bestT = t;
        bestPt = { x: ox + t * dx, y: oy + t * dy };
      }
    }
  }
  return bestPt ? { pt: bestPt, t: bestT } : null;
}

/**
 * Builds a graded conformal 2D triangular finite element mesh directly in physical meters
 * from the exact original tunnel perimeter (D-Shape, Horseshoe, Circular, Box, Custom, or Shaft)
 * out to the full rectangular rock-mass domain.
 */
export function buildConformalTunnelMesh(params: {
  rawPerimeterMeters: MetricPoint2D[];
  spanWidthM: number;
  totalHeightM: number;
  splHeightFromInvertM: number;
  overburdenDepthM: number;
  isVertShaft: boolean;
  lithologyAssigner: (xM: number, yM: number, fracFromTop: number) => {
    lithologyName: string;
    lithologyColor: string;
    eModulusMpa: number;
    poissonRatio: number;
    cohesionMpa: number;
    frictionDeg: number;
    unitWeightKnM3: number;
    ucsCmMpa: number;
    hbMb?: number;
    hbS?: number;
    hbA?: number;
    intactUcsMpa?: number;
    isFaultZone?: boolean;
  };
  plotW?: number;
  svgH?: number;
}): TunnelMeshDomain {
  const {
    rawPerimeterMeters,
    spanWidthM,
    totalHeightM,
    splHeightFromInvertM,
    isVertShaft,
    lithologyAssigner,
    plotW = 492,
    svgH = 440,
  } = params;

  let cleanPerim = rawPerimeterMeters.filter(
    (p, idx, arr) =>
      idx === 0 || Math.hypot(p.x - arr[idx - 1].x, p.y - arr[idx - 1].y) > 1e-4
  );
  if (cleanPerim.length < 8) {
    cleanPerim = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return { x: (spanWidthM / 2) * Math.cos(a), y: (totalHeightM / 2) * Math.sin(a) };
    });
  }
  if (polygonAreaSigned2D(cleanPerim) < 0) {
    cleanPerim = cleanPerim.slice().reverse();
  }

  let rawMinX = Infinity,
    rawMaxX = -Infinity,
    rawMinY = Infinity,
    rawMaxY = -Infinity;
  for (const p of cleanPerim) {
    if (p.x < rawMinX) rawMinX = p.x;
    if (p.x > rawMaxX) rawMaxX = p.x;
    if (p.y < rawMinY) rawMinY = p.y;
    if (p.y > rawMaxY) rawMaxY = p.y;
  }
  const rawW = Math.max(1e-3, rawMaxX - rawMinX);
  const rawH = Math.max(1e-3, rawMaxY - rawMinY);
  const rawCx = (rawMinX + rawMaxX) * 0.5;
  const rawCy = (rawMinY + rawMaxY) * 0.5;

  cleanPerim = cleanPerim.map((p) => ({
    x: ((p.x - rawCx) / rawW) * spanWidthM,
    y: ((p.y - rawCy) / rawH) * totalHeightM,
  }));

  const minX = -spanWidthM * 0.5;
  const maxX = spanWidthM * 0.5;
  const minY = -totalHeightM * 0.5;
  const maxY = totalHeightM * 0.5;
  const ox = 0;
  const oy = 0;

  const plotAspect = plotW / Math.max(1, svgH);
  const viewDomW = isVertShaft
    ? Math.max(spanWidthM * 2.55, spanWidthM * 2.35 * plotAspect)
    : Math.max(spanWidthM * 2.55, totalHeightM * 2.45 * plotAspect);
  const viewDomH = viewDomW / plotAspect;
  const viewHalfW = viewDomW * 0.5;
  const viewTopY = isVertShaft ? viewDomH * 0.5 : viewDomH * 0.55;

  const refRadiusM = Math.max(spanWidthM, totalHeightM) * 0.5;
  const farFieldHalfM = Number((refRadiusM * 12).toFixed(4));
  const domHalfW = farFieldHalfM;
  const domTopY = farFieldHalfM;
  const domBotY = farFieldHalfM;

  const pxPerMeter = plotW / viewDomW;
  const cxSvg = viewHalfW * pxPerMeter;
  const cySvg = viewTopY * pxPerMeter;

  const toSvg = (xM: number, yM: number): MetricPoint2D => ({
    x: Number((cxSvg + xM * pxPerMeter).toFixed(1)),
    y: Number((cySvg - yM * pxPerMeter).toFixed(1)),
  });

  const splYMetric =
    minY + Math.max(0.15 * totalHeightM, Math.min(0.85 * totalHeightM, splHeightFromInvertM));
  const cornerAngles = [
    Math.atan2(domTopY - oy, domHalfW - ox),
    Math.atan2(domTopY - oy, -domHalfW - ox),
    Math.atan2(-domBotY - oy, -domHalfW - ox),
    Math.atan2(-domBotY - oy, domHalfW - ox),
  ];
  const keyProfileAngles = isVertShaft
    ? [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5]
    : [
        Math.atan2(minY, minX),
        Math.atan2(minY, maxX),
        Math.atan2(splYMetric, minX),
        Math.atan2(splYMetric, maxX),
        Math.atan2(maxY, 0),
        Math.atan2(minY, 0),
      ];

  const sharpAngles: number[] = [...keyProfileAngles];
  for (let i = 0; i < cleanPerim.length; i++) {
    const pPrev = cleanPerim[(i - 1 + cleanPerim.length) % cleanPerim.length];
    const pCurr = cleanPerim[i];
    const pNext = cleanPerim[(i + 1) % cleanPerim.length];
    const v1x = pCurr.x - pPrev.x;
    const v1y = pCurr.y - pPrev.y;
    const v2x = pNext.x - pCurr.x;
    const v2y = pNext.y - pCurr.y;
    const d1 = Math.hypot(v1x, v1y);
    const d2 = Math.hypot(v2x, v2y);
    if (d1 > 1e-4 && d2 > 1e-4) {
      const cosA = (v1x * v2x + v1y * v2y) / (d1 * d2);
      if (cosA < 0.95) {
        sharpAngles.push(Math.atan2(pCurr.y - oy, pCurr.x - ox));
      }
    }
  }

  const targetSectorCount = 64;
  const angleSet: number[] = [];
  for (let i = 0; i < targetSectorCount; i++) {
    angleSet.push(-Math.PI + (i / targetSectorCount) * 2 * Math.PI);
  }
  const snapLockAngle = (ang: number) => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < angleSet.length; i++) {
      let diff = Math.abs(angleSet[i] - ang);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    angleSet[bestIdx] = ang;
  };
  for (const ca of cornerAngles) snapLockAngle(ca);
  for (const sa of sharpAngles) snapLockAngle(sa);

  angleSet.sort((a, b) => a - b);
  const sectorAngles: number[] = [];
  for (const a of angleSet) {
    if (sectorAngles.length === 0 || Math.abs(a - sectorAngles[sectorAngles.length - 1]) > 0.012) {
      sectorAngles.push(a);
    }
  }
  const nSectors = sectorAngles.length;

  const innerPtsM: MetricPoint2D[] = [];
  const outerPtsM: MetricPoint2D[] = [];
  for (let s = 0; s < nSectors; s++) {
    const ang = sectorAngles[s];
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const hitIn = rayIntersectPolygonFirst(ox, oy, dx, dy, cleanPerim);
    const pIn = hitIn
      ? hitIn.pt
      : { x: ox + (spanWidthM / 2) * dx, y: oy + (totalHeightM / 2) * dy };

    const tRight = dx > 1e-6 ? (domHalfW - ox) / dx : Infinity;
    const tLeft = dx < -1e-6 ? (-domHalfW - ox) / dx : Infinity;
    const tTop = dy > 1e-6 ? (domTopY - oy) / dy : Infinity;
    const tBot = dy < -1e-6 ? (-domBotY - oy) / dy : Infinity;
    const tOut = Math.min(tRight, tLeft, tTop, tBot);
    const pOut = {
      x: Number((ox + tOut * dx).toFixed(4)),
      y: Number((oy + tOut * dy).toFixed(4)),
    };
    innerPtsM.push(pIn);
    outerPtsM.push(pOut);
  }

  const ringFracs = [
    0.0, 0.0045, 0.011, 0.02, 0.032, 0.048, 0.07, 0.1, 0.14, 0.195, 0.27, 0.37, 0.5, 0.65, 0.82,
    1.0,
  ];
  const nRings = ringFracs.length - 1;

  const nodes: ConformalNode2D[] = [];
  const nodeGrid: ConformalNode2D[][] = [];
  const rEqApprox = Math.max(0.5, Math.sqrt((spanWidthM * totalHeightM) / Math.PI));

  for (let r = 0; r <= nRings; r++) {
    const eta = ringFracs[r];
    const row: ConformalNode2D[] = [];
    for (let s = 0; s < nSectors; s++) {
      const pIn = innerPtsM[s];
      const pOut = outerPtsM[s];
      const xM = pIn.x + eta * (pOut.x - pIn.x);
      const yM = pIn.y + eta * (pOut.y - pIn.y);
      const pSvg = toSvg(xM, yM);
      const rFromCenter = Math.hypot(xM - ox, yM - oy);
      const rIn = Math.max(0.25, Math.hypot(pIn.x - ox, pIn.y - oy));
      const radiusNorm = r === 0 ? 1.0 : Math.max(1.01, rFromCenter / rIn);
      const isOuter = r === nRings;

      const node: ConformalNode2D = {
        index: nodes.length,
        id: `nd-${r}-${s}`,
        xM: Number(xM.toFixed(4)),
        yM: Number(yM.toFixed(4)),
        xSvg: pSvg.x,
        ySvg: pSvg.y,
        ringIndex: r,
        sectorIndex: s,
        radiusNorm: Number((radiusNorm * (rIn / rEqApprox) + (1 - rIn / rEqApprox)).toFixed(3)),
        angleRad: sectorAngles[s],
        isOnTunnelBoundary: r === 0,
        isOnOuterBoundary: isOuter,
        isOuterLeft: isOuter && xM <= -domHalfW + 0.04,
        isOuterRight: isOuter && xM >= domHalfW - 0.04,
        isOuterTop: isOuter && yM >= domTopY - 0.04,
        isOuterBot: isOuter && yM <= -domBotY + 0.04,
      };
      nodes.push(node);
      row.push(node);
    }
    nodeGrid.push(row);
  }

  const elements: ConformalTriElement[] = [];
  const pushTri = (id: string, na: ConformalNode2D, nb: ConformalNode2D, nc: ConformalNode2D) => {
    const twoA = (nb.xM - na.xM) * (nc.yM - na.yM) - (nc.xM - na.xM) * (nb.yM - na.yM);
    const n1 = na;
    const n2 = twoA >= 0 ? nb : nc;
    const n3 = twoA >= 0 ? nc : nb;
    const areaM2 = Math.max(1e-5, Math.abs(twoA) * 0.5);

    const cxM = (n1.xM + n2.xM + n3.xM) / 3;
    const cyM = (n1.yM + n2.yM + n3.yM) / 3;
    const cSvg = toSvg(cxM, cyM);
    const fracFromTop = Math.max(
      0,
      Math.min(0.999, (domTopY - cyM) / Math.max(0.1, domTopY + domBotY))
    );
    const props = lithologyAssigner(cxM, cyM, fracFromTop);

    const elemR = (n1.radiusNorm + n2.radiusNorm + n3.radiusNorm) / 3;
    const angDeg = Math.round(((Math.atan2(cyM - oy, cxM - ox) * 180) / Math.PI + 360) % 360);

    elements.push({
      index: elements.length,
      id,
      nodeIndices: [n1.index, n2.index, n3.index],
      centroidM: { x: Number(cxM.toFixed(3)), y: Number(cyM.toFixed(3)) },
      centroidSvg: cSvg,
      areaM2: Number(areaM2.toFixed(4)),
      radiusNorm: Number(elemR.toFixed(2)),
      sectorAngleDeg: angDeg,
      ...props,
    });
  };

  for (let r = 0; r < nRings; r++) {
    for (let s = 0; s < nSectors; s++) {
      const nextS = (s + 1) % nSectors;
      const n00 = nodeGrid[r][s];
      const n01 = nodeGrid[r][nextS];
      const n10 = nodeGrid[r + 1][s];
      const n11 = nodeGrid[r + 1][nextS];

      if ((r + s) % 2 === 0) {
        pushTri(`tri-${r}-${s}-a`, n00, n01, n10);
        pushTri(`tri-${r}-${s}-b`, n01, n11, n10);
      } else {
        pushTri(`tri-${r}-${s}-a`, n00, n01, n11);
        pushTri(`tri-${r}-${s}-b`, n00, n11, n10);
      }
    }
  }

  const boundaryEdges = nodeGrid[0].map((na, s) => {
    const nb = nodeGrid[0][(s + 1) % nSectors];
    const ex = nb.xM - na.xM;
    const ey = nb.yM - na.yM;
    const lenM = Math.max(1e-4, Math.hypot(ex, ey));
    let nx = -ey / lenM;
    let ny = ex / lenM;
    const midX = (na.xM + nb.xM) * 0.5;
    const midY = (na.yM + nb.yM) * 0.5;
    if (nx * (ox - midX) + ny * (oy - midY) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const isInvert = !isVertShaft && midY <= minY + (maxY - minY) * 0.14 && ny > 0.45;
    const isCrown = isVertShaft || (!isInvert && midY >= splYMetric - 0.08);
    const isWall = !isInvert && !isCrown;
    return {
      nodeA: na.index,
      nodeB: nb.index,
      midM: { x: midX, y: midY },
      lenM,
      nxIntoVoid: nx,
      nyIntoVoid: ny,
      isCrown,
      isWall,
      isInvert,
    };
  });

  return {
    cxSvg,
    cySvg,
    pxPerMeter,
    domHalfW,
    domTopY,
    domBotY,
    plotW,
    svgH,
    nRings,
    nSectors,
    nodes,
    elements,
    nodeGrid,
    perimeterMeters: innerPtsM,
    boundaryEdges,
  };
}

export function evaluateTunnelMeshQuality(mesh: TunnelMeshDomain): {
  nodeCount: number;
  elementCount: number;
  invertedCount: number;
  minTriangleAreaM2: number;
  maxAspectRatio: number;
  meanAspectRatio: number;
  farFieldRatioD: number;
  meetsFarFieldCriterion: boolean;
} {
  let invertedCount = 0;
  let minArea = Infinity;
  let maxAspect = 0;
  let sumAspect = 0;

  let perimMinX = Infinity;
  let perimMaxX = -Infinity;
  let perimMinY = Infinity;
  let perimMaxY = -Infinity;
  for (const pt of mesh.perimeterMeters) {
    if (pt.x < perimMinX) perimMinX = pt.x;
    if (pt.x > perimMaxX) perimMaxX = pt.x;
    if (pt.y < perimMinY) perimMinY = pt.y;
    if (pt.y > perimMaxY) perimMaxY = pt.y;
  }
  const tunnelDimD = Math.max(0.5, perimMaxX - perimMinX, perimMaxY - perimMinY);
  const farFieldHalf = Math.min(mesh.domHalfW, mesh.domTopY, mesh.domBotY);
  const farFieldRatioD = Number((farFieldHalf / tunnelDimD).toFixed(2));

  for (const el of mesh.elements) {
    const [i0, i1, i2] = el.nodeIndices;
    const n0 = mesh.nodes[i0];
    const n1 = mesh.nodes[i1];
    const n2 = mesh.nodes[i2];
    const twoA = (n1.xM - n0.xM) * (n2.yM - n0.yM) - (n2.xM - n0.xM) * (n1.yM - n0.yM);
    if (twoA <= 0) invertedCount++;
    const area = Math.abs(twoA) * 0.5;
    if (area < minArea) minArea = area;

    const a = Math.hypot(n1.xM - n0.xM, n1.yM - n0.yM);
    const b = Math.hypot(n2.xM - n1.xM, n2.yM - n1.yM);
    const c = Math.hypot(n0.xM - n2.xM, n0.yM - n2.yM);
    const s = 0.5 * (a + b + c);
    const inRadius = area / Math.max(1e-12, s);
    const circumRadius = (a * b * c) / Math.max(1e-12, 4 * area);
    const aspectRatio = circumRadius / Math.max(1e-12, 2 * inRadius);
    if (aspectRatio > maxAspect) maxAspect = aspectRatio;
    sumAspect += aspectRatio;
  }

  return {
    nodeCount: mesh.nodes.length,
    elementCount: mesh.elements.length,
    invertedCount,
    minTriangleAreaM2: Number((Number.isFinite(minArea) ? minArea : 0).toFixed(6)),
    maxAspectRatio: Number(maxAspect.toFixed(2)),
    meanAspectRatio: Number((sumAspect / Math.max(1, mesh.elements.length)).toFixed(2)),
    farFieldRatioD,
    meetsFarFieldCriterion: farFieldRatioD >= 5.0,
  };
}

/**
 * Variable-bandwidth Skyline (Profile) Symmetric LDL^T Direct Linear Solver.
 * Exact to ~1e-13 regardless of extreme stiffness contrast between soft rock and steel beams.
 */
interface SkylineSystem {
  n: number;
  firstCol: Int32Array;
  rowOffset: Int32Array;
  lower: Float64Array;
  diag: Float64Array;
}

function buildSkylineStructure(n: number, rowFirstCol: Int32Array): SkylineSystem {
  const firstCol = new Int32Array(rowFirstCol);
  const rowOffset = new Int32Array(n + 1);
  let totalLower = 0;
  for (let i = 0; i < n; i++) {
    rowOffset[i] = totalLower;
    const fc = Math.max(0, Math.min(i, firstCol[i]));
    firstCol[i] = fc;
    totalLower += i - fc;
  }
  rowOffset[n] = totalLower;
  return {
    n,
    firstCol,
    rowOffset,
    lower: new Float64Array(totalLower),
    diag: new Float64Array(n),
  };
}

function addSkylineEntry(sys: SkylineSystem, r: number, c: number, val: number) {
  if (Math.abs(val) < 1e-15) return;
  if (r === c) {
    sys.diag[r] += val;
  } else if (r > c) {
    const fc = sys.firstCol[r];
    if (c >= fc) {
      sys.lower[sys.rowOffset[r] + (c - fc)] += val;
    }
  } else {
    const fc = sys.firstCol[c];
    if (r >= fc) {
      sys.lower[sys.rowOffset[c] + (r - fc)] += val;
    }
  }
}

function addSymmetricBlockToSkyline(
  sys: SkylineSystem,
  dofs: number[],
  kMat: number[][] | Float64Array[],
  scale = 1.0
) {
  const m = dofs.length;
  for (let p = 0; p < m; p++) {
    const dp = dofs[p];
    sys.diag[dp] += kMat[p][p] * scale;
    for (let q = p + 1; q < m; q++) {
      const dq = dofs[q];
      const v = kMat[p][q] * scale;
      if (Math.abs(v) < 1e-15) continue;
      if (dp > dq) {
        sys.lower[sys.rowOffset[dp] + (dq - sys.firstCol[dp])] += v;
      } else {
        sys.lower[sys.rowOffset[dq] + (dp - sys.firstCol[dq])] += v;
      }
    }
  }
}

function solveSkylineLDLT(sys: SkylineSystem, b: Float64Array): Float64Array {
  const { n, firstCol, rowOffset, lower, diag } = sys;

  for (let j = 0; j < n; j++) {
    const c0 = firstCol[j];
    const rjOff = rowOffset[j];
    for (let k = c0; k < j; k++) {
      const rkOff = rowOffset[k];
      const m0 = Math.max(c0, firstCol[k]);
      let sum = lower[rjOff + (k - c0)];
      for (let m = m0; m < k; m++) {
        sum -= lower[rjOff + (m - c0)] * lower[rkOff + (m - firstCol[k])];
      }
      lower[rjOff + (k - c0)] = sum;
    }

    let dj = diag[j];
    for (let k = c0; k < j; k++) {
      const idx = rjOff + (k - c0);
      const g = lower[idx];
      const dk = diag[k];
      const ljk = dk !== 0 ? g / dk : 0;
      lower[idx] = ljk;
      dj -= ljk * g;
    }
    diag[j] = dj > 1e-15 ? dj : 1e-15;
  }

  const y = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const c0 = firstCol[j];
    const rjOff = rowOffset[j];
    let sum = b[j];
    for (let k = c0; k < j; k++) {
      sum -= lower[rjOff + (k - c0)] * y[k];
    }
    y[j] = sum;
  }

  const x = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    x[j] = y[j] / diag[j];
  }
  for (let j = n - 1; j >= 0; j--) {
    const c0 = firstCol[j];
    const rjOff = rowOffset[j];
    const xj = x[j];
    if (xj === 0) continue;
    for (let k = c0; k < j; k++) {
      x[k] -= lower[rjOff + (k - c0)] * xj;
    }
  }

  return x;
}

/**
 * Computes exact 6×6 global stiffness matrix for a 2D Euler–Bernoulli frame/beam element
 * connecting DOFs [ux1, uy1, th1, ux2, uy2, th2] with axial EA and flexural EI.
 */
function buildEulerBernoulliBeamGlobal6x6(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  eaMpaM: number,
  eiMpaM3: number
): Float64Array[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.max(0.02, Math.hypot(dx, dy));
  const c = dx / L;
  const s = dy / L;

  const ka = eaMpaM / L;
  const L2 = L * L;
  const L3 = L2 * L;
  const kb12 = (12 * eiMpaM3) / L3;
  const kb6 = (6 * eiMpaM3) / L2;
  const kb4 = (4 * eiMpaM3) / L;
  const kb2 = (2 * eiMpaM3) / L;

  // Transformation rows for u_local = T * u_global
  // Local order: [u1', v1', th1, u2', v2', th2]
  const T = [
    [c, s, 0, 0, 0, 0],
    [-s, c, 0, 0, 0, 0],
    [0, 0, 1, 0, 0, 0],
    [0, 0, 0, c, s, 0],
    [0, 0, 0, -s, c, 0],
    [0, 0, 0, 0, 0, 1],
  ];

  const kl = [
    [ka, 0, 0, -ka, 0, 0],
    [0, kb12, kb6, 0, -kb12, kb6],
    [0, kb6, kb4, 0, -kb6, kb2],
    [-ka, 0, 0, ka, 0, 0],
    [0, -kb12, -kb6, 0, kb12, -kb6],
    [0, kb6, kb2, 0, -kb6, kb4],
  ];

  const KT: Float64Array[] = Array.from({ length: 6 }, () => new Float64Array(6));
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      let sum = 0;
      for (let m = 0; m < 6; m++) {
        sum += kl[i][m] * T[m][j];
      }
      KT[i][j] = sum;
    }
  }

  const Kg: Float64Array[] = Array.from({ length: 6 }, () => new Float64Array(6));
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      let sum = 0;
      for (let m = 0; m < 6; m++) {
        sum += T[m][i] * KT[m][j];
      }
      Kg[i][j] = sum;
    }
  }
  return Kg;
}

/**
 * Full 2D Plane-Strain Elasto-Plastic Staged Finite Element Solver (Convergence–Confinement Method):
 *   Stage (a): Excavate with NO support and release fraction lambda of the excavation load.
 *   Stage (b): Install support (Euler–Bernoulli shotcrete/rib beams + 1D rockbolt bars) with zero initial force.
 *   Stage (c): Release remaining (1 - lambda) load; support carries load ONLY from Stage (c) deformation.
 */
export function solveFemPlaneStrain2D(params: {
  mesh: TunnelMeshDomain;
  overburdenDepthM: number;
  unitWeightKnM3: number;
  k0: number;
  poreWaterKpa: number;
  sigmaV_Mpa: number;
  sigmaH_Mpa: number;
  isVertShaft: boolean;
  isShaftHalfFace: boolean;
  shaftHalfSide: 'left_half' | 'right_half';
  shaftMedianStatus: 'open' | 'closed';
  bolts: FemBoltBarInput[];
  liner: FemLinerInput;
  relaxationFactorLambda?: number;
  boltConfiningPressureMpa?: number;
  boltLengthMeters?: number;
  boltScope?: 'crown_only' | 'crown_wall' | 'full';
  hoekBrownMb: number;
  hoekBrownS: number;
  hoekBrownA: number;
  intactUcsMpa: number;
}): FemStageSolution {
  const {
    mesh,
    overburdenDepthM,
    unitWeightKnM3,
    k0,
    poreWaterKpa,
    sigmaV_Mpa,
    sigmaH_Mpa,
    isVertShaft,
    isShaftHalfFace,
    shaftHalfSide,
    shaftMedianStatus,
    bolts,
    liner,
    relaxationFactorLambda = 0.4,
    boltScope = 'crown_wall',
  } = params;

  const lambda = Math.max(0, Math.min(1, Number.isFinite(relaxationFactorLambda) ? relaxationFactorLambda : 0.4));
  const nNodes = mesh.nodes.length;
  const nElem = mesh.elements.length;
  const nSectors = mesh.nSectors;
  const nRings = mesh.nRings;
  const nTransDof = nNodes * 2;
  const uwMpa = poreWaterKpa / 1000;

  // Zipper sector permutation so ring wrap-around stays strictly within band distance <= 2 sectors
  const sectorOrder: number[] = [0];
  let loS = 1;
  let hiS = nSectors - 1;
  while (loS <= hiS) {
    sectorOrder.push(loS++);
    if (loS <= hiS) sectorOrder.push(hiS--);
  }

  // Assign skyline-ordered DOF indices: Ring 0 gets [ux, uy, rz], Rings 1..nRings get [ux, uy]
  const nodeUxDof = new Int32Array(nNodes);
  const nodeUyDof = new Int32Array(nNodes);
  const ring0RotDof = new Int32Array(nSectors);
  let totalDof = 0;
  for (const s of sectorOrder) {
    for (let r = 0; r <= nRings; r++) {
      const nIdx = mesh.nodeGrid[r][s].index;
      nodeUxDof[nIdx] = totalDof++;
      nodeUyDof[nIdx] = totalDof++;
      if (r === 0) {
        ring0RotDof[s] = totalDof++;
      }
    }
  }

  // Find sector index for any Ring-0 node
  const nodeToRing0Sector = new Int32Array(nNodes).fill(-1);
  for (let s = 0; s < nSectors; s++) {
    nodeToRing0Sector[mesh.nodeGrid[0][s].index] = s;
  }

  const edgeMatchesScope = (
    scope: 'crown_only' | 'crown_wall' | 'full',
    edge: TunnelMeshDomain['boundaryEdges'][number]
  ) =>
    scope === 'full' ||
    (scope === 'crown_only' && edge.isCrown) ||
    (scope === 'crown_wall' && (edge.isCrown || edge.isWall));

  // Build 1D bolt axial couplings
  const boltBarCouplings: {
    boltIdx: number;
    nStart: number;
    nEnd: number;
    dirX: number;
    dirY: number;
    nxVoid: number;
    nyVoid: number;
    kAxialMpaPerM: number;
    lengthM: number;
    steelModulusMpa: number;
    steelAreaM2: number;
    spacingLongM: number;
    tensileCapacityKn: number;
  }[] = [];

  const findNearestNode = (tx: number, ty: number, ringMin: number, ringMax: number): number => {
    let bestIdx = 0;
    let bestD = Infinity;
    for (const nd of mesh.nodes) {
      if (nd.ringIndex < ringMin || nd.ringIndex > ringMax) continue;
      const d = Math.hypot(nd.xM - tx, nd.yM - ty);
      if (d < bestD) {
        bestD = d;
        bestIdx = nd.index;
      }
    }
    return bestIdx;
  };

  bolts.forEach((b, bIdx) => {
    const nStart = findNearestNode(b.x1M, b.y1M, 0, 0);
    const nEnd = findNearestNode(b.x2M, b.y2M, 2, mesh.nRings - 1);
    if (nStart !== nEnd) {
      const p1 = mesh.nodes[nStart];
      const p2 = mesh.nodes[nEnd];
      const dx = p2.xM - p1.xM;
      const dy = p2.yM - p1.yM;
      const L = Math.max(0.5, Math.hypot(dx, dy));
      const sCollar = nodeToRing0Sector[nStart];
      const adjEdge = sCollar >= 0 ? mesh.boundaryEdges[sCollar] : mesh.boundaryEdges[0];
      const kAxial = (b.steelModulusMpa * b.steelAreaM2) / (L * Math.max(0.4, b.spacingLongM));
      boltBarCouplings.push({
        boltIdx: bIdx,
        nStart,
        nEnd,
        dirX: dx / L,
        dirY: dy / L,
        nxVoid: adjEdge ? adjEdge.nxIntoVoid : -dx / L,
        nyVoid: adjEdge ? adjEdge.nyIntoVoid : -dy / L,
        kAxialMpaPerM: kAxial,
        lengthM: L,
        steelModulusMpa: b.steelModulusMpa,
        steelAreaM2: b.steelAreaM2,
        spacingLongM: b.spacingLongM,
        tensileCapacityKn: b.tensileCapacityKn,
      });
    }
  });

  // Build Euler–Bernoulli Beam elements on supported Ring-0 boundary edges (shotcrete + ribs ONLY; wire mesh adds NO stiffness!)
  const beamElements: {
    edgeIdx: number;
    nodeA: number;
    nodeB: number;
    sA: number;
    sB: number;
    lenM: number;
    nxVoid: number;
    nyVoid: number;
    tx: number;
    ty: number;
    eaMpaM: number;
    eiMpaM3: number;
    kGlobal6x6: Float64Array[];
    dofs: [number, number, number, number, number, number];
  }[] = [];

  const linerHasLegacy =
    liner.enabled &&
    liner.shotcreteEnabled === undefined &&
    liner.wireMeshEnabled === undefined &&
    liner.thicknessM > 0;

  if (liner.enabled) {
    const scScope = liner.shotcreteScope ?? liner.scope;
    const rbScope = liner.ribScope ?? liner.scope;

    mesh.boundaryEdges.forEach((edge, edgeIdx) => {
      let eaLocalMpaM = 0;
      let eiLocalMpaM3 = 0;

      if (linerHasLegacy && edgeMatchesScope(liner.scope, edge)) {
        eaLocalMpaM = liner.linerModulusMpa * liner.thicknessM;
        eiLocalMpaM3 = (liner.linerModulusMpa * Math.pow(liner.thicknessM, 3)) / 12;
      } else {
        if (liner.shotcreteEnabled && edgeMatchesScope(scScope, edge)) {
          const tSc = edge.isCrown
            ? (liner.crownThicknessM ?? liner.thicknessM)
            : (liner.wallThicknessM ?? liner.crownThicknessM ?? liner.thicknessM);
          const scEA = edge.isCrown
            ? (liner.shotcreteAxialEAMpaM ?? liner.linerModulusMpa * tSc)
            : edge.isWall
            ? (liner.shotcreteWallAxialEAMpaM ?? liner.shotcreteAxialEAMpaM ?? liner.linerModulusMpa * tSc)
            : (liner.shotcreteAxialEAMpaM ?? liner.linerModulusMpa * tSc);
          const scEI = edge.isCrown
            ? (liner.shotcreteFlexuralEIMpaM3 ?? (scEA * tSc * tSc) / 12)
            : edge.isWall
            ? (liner.shotcreteWallFlexuralEIMpaM3 ?? liner.shotcreteFlexuralEIMpaM3 ?? (scEA * tSc * tSc) / 12)
            : (liner.shotcreteFlexuralEIMpaM3 ?? (scEA * tSc * tSc) / 12);
          eaLocalMpaM += Math.max(0, scEA);
          eiLocalMpaM3 += Math.max(0, scEI);
        }
        // NOTE: Wire mesh intentionally adds ZERO structural stiffness (EA = 0, EI = 0) in FEM!
        if ((liner.ribAxialEAMpaM ?? 0) > 0 && edgeMatchesScope(rbScope, edge)) {
          const rbEA = liner.ribAxialEAMpaM ?? 0;
          const rbEI = liner.ribFlexuralEIMpaM3 ?? (liner.flexuralEIMpaM3 ?? rbEA * 0.002);
          eaLocalMpaM += Math.max(0, rbEA);
          eiLocalMpaM3 += Math.max(0, rbEI);
        }
      }

      if (eaLocalMpaM <= 1e-6 && eiLocalMpaM3 <= 1e-9) return;

      const na = mesh.nodes[edge.nodeA];
      const nb = mesh.nodes[edge.nodeB];
      const sA = nodeToRing0Sector[edge.nodeA];
      const sB = nodeToRing0Sector[edge.nodeB];
      if (sA < 0 || sB < 0) return;

      const dx = nb.xM - na.xM;
      const dy = nb.yM - na.yM;
      const L = Math.max(0.02, Math.hypot(dx, dy));
      const kGlobal6x6 = buildEulerBernoulliBeamGlobal6x6(
        na.xM,
        na.yM,
        nb.xM,
        nb.yM,
        eaLocalMpaM,
        eiLocalMpaM3
      );

      beamElements.push({
        edgeIdx,
        nodeA: edge.nodeA,
        nodeB: edge.nodeB,
        sA,
        sB,
        lenM: edge.lenM,
        nxVoid: edge.nxIntoVoid,
        nyVoid: edge.nyIntoVoid,
        tx: dx / L,
        ty: dy / L,
        eaMpaM: eaLocalMpaM,
        eiMpaM3: eiLocalMpaM3,
        kGlobal6x6,
        dofs: [
          nodeUxDof[edge.nodeA],
          nodeUyDof[edge.nodeA],
          ring0RotDof[sA],
          nodeUxDof[edge.nodeB],
          nodeUyDof[edge.nodeB],
          ring0RotDof[sB],
        ],
      });
    });
  }

  const hasStructuralSupport = beamElements.length > 0 || boltBarCouplings.length > 0;

  // Build exact Skyline sparsity profile across all triangles, beams, and bolts
  const rowFirstCol = new Int32Array(totalDof);
  for (let i = 0; i < totalDof; i++) rowFirstCol[i] = i;
  const connectDofs = (dofs: number[]) => {
    let minD = totalDof;
    for (let i = 0; i < dofs.length; i++) {
      if (dofs[i] < minD) minD = dofs[i];
    }
    for (let i = 0; i < dofs.length; i++) {
      if (minD < rowFirstCol[dofs[i]]) rowFirstCol[dofs[i]] = minD;
    }
  };
  for (let e = 0; e < nElem; e++) {
    const [i0, i1, i2] = mesh.elements[e].nodeIndices;
    connectDofs([
      nodeUxDof[i0],
      nodeUyDof[i0],
      nodeUxDof[i1],
      nodeUyDof[i1],
      nodeUxDof[i2],
      nodeUyDof[i2],
    ]);
  }
  for (const bm of beamElements) {
    connectDofs(bm.dofs);
  }
  for (const bc of boltBarCouplings) {
    connectDofs([
      nodeUxDof[bc.nStart],
      nodeUyDof[bc.nStart],
      nodeUxDof[bc.nEnd],
      nodeUyDof[bc.nEnd],
    ]);
  }

  // Compute initial in-situ geostatic stress field (compression positive in MPa)
  const elemInitSx = new Float64Array(nElem);
  const elemInitSy = new Float64Array(nElem);
  const avgE_Mpa =
    mesh.elements.reduce((acc, el) => acc + el.eModulusMpa, 0) / Math.max(1, nElem);

  for (let e = 0; e < nElem; e++) {
    const el = mesh.elements[e];
    const elGamma = el.unitWeightKnM3 > 5 ? el.unitWeightKnM3 : unitWeightKnM3;
    if (isVertShaft) {
      const sh = Math.max(0.1, (elGamma * overburdenDepthM * k0) / 1000);
      elemInitSy[e] = sh;
      elemInitSx[e] = sh;
    } else {
      const localDepthM = Math.max(1.5, overburdenDepthM - el.centroidM.y);
      const sv = Math.max(0.05, (elGamma * localDepthM) / 1000);
      elemInitSy[e] = sv;
      elemInitSx[e] = Math.max(0.03, sv * k0);
    }
  }

  let pMinY = Infinity,
    pMaxY = -Infinity;
  for (const pt of mesh.perimeterMeters) {
    if (pt.y < pMinY) pMinY = pt.y;
    if (pt.y > pMaxY) pMaxY = pt.y;
  }

  const PORE_PRESSURE_FACTOR = 0.45;
  // Pure geostatic excavation unloading force vector {F_exc} in MN per meter out-of-plane
  const fExc = new Float64Array(totalDof);
  for (const edge of mesh.boundaryEdges) {
    let edgeSigmaY = sigmaV_Mpa;
    let edgeSigmaX = sigmaH_Mpa;
    if (!isVertShaft) {
      const depthAtEdge = Math.max(1.2, overburdenDepthM - edge.midM.y);
      edgeSigmaY = (unitWeightKnM3 * depthAtEdge) / 1000;
      edgeSigmaX = edgeSigmaY * k0;
    } else {
      edgeSigmaY = sigmaH_Mpa;
      edgeSigmaX = sigmaH_Mpa;
    }

    let edgeActiveMult = 1.0;
    if (isVertShaft && isShaftHalfFace && shaftMedianStatus === 'closed') {
      const onClosedSide =
        shaftHalfSide === 'right_half' ? edge.midM.x < -0.05 : edge.midM.x > 0.05;
      if (onClosedSide) edgeActiveMult = 0.25;
    }

    const baseUnloadedX = Math.max(0.02, (edgeSigmaX + uwMpa * PORE_PRESSURE_FACTOR) * edgeActiveMult);
    const baseUnloadedY = Math.max(0.02, (edgeSigmaY + uwMpa * PORE_PRESSURE_FACTOR) * edgeActiveMult);

    const tx = baseUnloadedX * edge.nxIntoVoid;
    const ty = baseUnloadedY * edge.nyIntoVoid;

    const fxHalf = 0.5 * edge.lenM * tx;
    const fyHalf = 0.5 * edge.lenM * ty;
    fExc[nodeUxDof[edge.nodeA]] += fxHalf;
    fExc[nodeUyDof[edge.nodeA]] += fyHalf;
    fExc[nodeUxDof[edge.nodeB]] += fxHalf;
    fExc[nodeUyDof[edge.nodeB]] += fyHalf;
  }

  // Far-field boundary flags
  const kPenalty = avgE_Mpa * 1e4;
  let maxPerimR = 1;
  for (const pt of mesh.perimeterMeters) {
    const pr = Math.hypot(pt.x, pt.y);
    if (pr > maxPerimR) maxPerimR = pr;
  }
  const isShallowNearSurface = !isVertShaft && overburdenDepthM <= maxPerimR * 3.0;
  const fixedOuterDofs: number[] = [];
  for (const nd of mesh.nodes) {
    if (!nd.isOnOuterBoundary) continue;
    if (isShallowNearSurface && nd.isOuterTop && !nd.isOuterLeft && !nd.isOuterRight) {
      continue;
    }
    fixedOuterDofs.push(nodeUxDof[nd.index], nodeUyDof[nd.index]);
  }

  // Helpers to assemble rock CST elements & evaluate stresses/yield
  const assembleRockAndComputeKu = (
    sys: SkylineSystem | null,
    secantScale: Float64Array,
    uPrev: Float64Array | null,
    outKRockU: Float64Array | null
  ) => {
    for (let e = 0; e < nElem; e++) {
      const el = mesh.elements[e];
      const [i0, i1, i2] = el.nodeIndices;
      const n0 = mesh.nodes[i0];
      const n1 = mesh.nodes[i1];
      const n2 = mesh.nodes[i2];

      const twoA = (n1.xM - n0.xM) * (n2.yM - n0.yM) - (n2.xM - n0.xM) * (n1.yM - n0.yM);
      const area = Math.max(1e-5, Math.abs(twoA) * 0.5);
      const inv2A = 1.0 / (Math.abs(twoA) + 1e-9);

      const b = [n1.yM - n2.yM, n2.yM - n0.yM, n0.yM - n1.yM];
      const c = [n2.xM - n1.xM, n0.xM - n2.xM, n1.xM - n0.xM];

      const E = Math.max(40, el.eModulusMpa * secantScale[e]);
      const nu = Math.max(0.12, Math.min(0.42, el.poissonRatio));
      const coeff = E / ((1 + nu) * (1 - 2 * nu));
      const d11 = coeff * (1 - nu);
      const d12 = coeff * nu;
      const d33 = coeff * (1 - 2 * nu) * 0.5;

      const factor = area * inv2A * inv2A;
      const dofs = [
        nodeUxDof[i0],
        nodeUyDof[i0],
        nodeUxDof[i1],
        nodeUyDof[i1],
        nodeUxDof[i2],
        nodeUyDof[i2],
      ];

      const Bx = [b[0], 0, b[1], 0, b[2], 0];
      const By = [0, c[0], 0, c[1], 0, c[2]];
      const Bxy = [c[0], b[0], c[1], b[1], c[2], b[2]];

      const uLoc = uPrev ? [
        uPrev[dofs[0]],
        uPrev[dofs[1]],
        uPrev[dofs[2]],
        uPrev[dofs[3]],
        uPrev[dofs[4]],
        uPrev[dofs[5]],
      ] : null;

      for (let p = 0; p < 6; p++) {
        const db0 = d11 * Bx[p] + d12 * By[p];
        const db1 = d12 * Bx[p] + d11 * By[p];
        const db2 = d33 * Bxy[p];
        if (sys) {
          addSkylineEntry(sys, dofs[p], dofs[p], factor * (Bx[p] * db0 + By[p] * db1 + Bxy[p] * db2));
        }
        for (let q = p; q < 6; q++) {
          const val = factor * (Bx[q] * db0 + By[q] * db1 + Bxy[q] * db2);
          if (sys && q > p) {
            addSkylineEntry(sys, dofs[p], dofs[q], val);
          }
          if (outKRockU && uLoc) {
            outKRockU[dofs[p]] += val * uLoc[q];
            if (q !== p) outKRockU[dofs[q]] += val * uLoc[p];
          }
        }
      }
    }
  };

  const evaluateStressAndYield = (
    uState: Float64Array,
    secantScale: Float64Array,
    plasticBodyY: Float64Array,
    allowSoftening: boolean,
    elemSigma1: Float64Array,
    elemSigma3: Float64Array,
    elemSigmaX: Float64Array,
    elemSigmaY: Float64Array,
    elemTauXY: Float64Array,
    elemSigmaTheta: Float64Array,
    elemSigmaRadial: Float64Array,
    elemTauMax: Float64Array,
    elemStrainPct: Float64Array,
    elemFos: Float64Array,
    elemDispMm: Float64Array,
    elemYielded: Uint8Array,
    plasticWeightFactor: number
  ) => {
    for (let e = 0; e < nElem; e++) {
      const el = mesh.elements[e];
      const [i0, i1, i2] = el.nodeIndices;
      const n0 = mesh.nodes[i0];
      const n1 = mesh.nodes[i1];
      const n2 = mesh.nodes[i2];

      const twoA = (n1.xM - n0.xM) * (n2.yM - n0.yM) - (n2.xM - n0.xM) * (n1.yM - n0.yM);
      const inv2A = 1.0 / (Math.abs(twoA) + 1e-9);
      const signFix = twoA >= 0 ? 1 : -1;

      const b = [(n1.yM - n2.yM) * signFix, (n2.yM - n0.yM) * signFix, (n0.yM - n1.yM) * signFix];
      const c = [(n2.xM - n1.xM) * signFix, (n0.xM - n2.xM) * signFix, (n1.xM - n0.xM) * signFix];

      const u0x = uState[nodeUxDof[i0]],
        u0y = uState[nodeUyDof[i0]];
      const u1x = uState[nodeUxDof[i1]],
        u1y = uState[nodeUyDof[i1]];
      const u2x = uState[nodeUxDof[i2]],
        u2y = uState[nodeUyDof[i2]];

      const epsX = (b[0] * u0x + b[1] * u1x + b[2] * u2x) * inv2A;
      const epsY = (c[0] * u0y + c[1] * u1y + c[2] * u2y) * inv2A;
      const gamXY =
        (c[0] * u0x + b[0] * u0y + c[1] * u1x + b[1] * u1y + c[2] * u2x + b[2] * u2y) * inv2A;

      const E = Math.max(40, el.eModulusMpa * secantScale[e]);
      const nu = Math.max(0.12, Math.min(0.42, el.poissonRatio));
      const coeff = E / ((1 + nu) * (1 - 2 * nu));
      const d11 = coeff * (1 - nu);
      const d12 = coeff * nu;
      const d33 = coeff * (1 - 2 * nu) * 0.5;

      const dSx = -(d11 * epsX + d12 * epsY);
      const dSy = -(d12 * epsX + d11 * epsY);
      const dTxy = -(d33 * gamXY);

      const sx = elemInitSx[e] + dSx;
      const sy = elemInitSy[e] + dSy;
      const txy = dTxy;

      const sMean = 0.5 * (sx + sy);
      const radiusStress = Math.sqrt(Math.pow(0.5 * (sx - sy), 2) + txy * txy);
      const s1 = sMean + radiusStress;
      const s3 = sMean - radiusStress;

      const ang = Math.atan2(el.centroidM.y, el.centroidM.x);
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const sigR = sx * cosA * cosA + sy * sinA * sinA + 2 * txy * sinA * cosA;
      const sigTheta = sx * sinA * sinA + sy * cosA * cosA - 2 * txy * sinA * cosA;
      const gammaMax = Math.sqrt(Math.pow(epsX - epsY, 2) + gamXY * gamXY);

      // Pure solved effective stress without fake supportConfinementMpa boost
      const effS3 = Math.max(0, s3 - uwMpa * PORE_PRESSURE_FACTOR);
      let strengthCap: number;
      let tensileLimitMpa: number;
      if (
        el.hbMb !== undefined &&
        el.hbS !== undefined &&
        el.hbA !== undefined &&
        el.intactUcsMpa !== undefined &&
        !el.isFaultZone
      ) {
        const mbEl = Math.max(0.05, el.hbMb);
        const sEl = Math.max(1e-6, el.hbS);
        const aEl = Math.max(0.45, Math.min(0.65, el.hbA));
        const ucsEl = Math.max(1.0, el.intactUcsMpa);
        strengthCap = Math.max(
          0.12,
          effS3 + ucsEl * Math.pow(Math.max(1e-6, (mbEl * effS3) / ucsEl + sEl), aEl)
        );
        tensileLimitMpa = Math.max(0.01, (sEl * ucsEl) / Math.max(0.1, mbEl));
      } else {
        const phiRad = (el.frictionDeg * Math.PI) / 180;
        const kPhi = (1 + Math.sin(phiRad)) / (1 - Math.sin(phiRad));
        const mcUcs =
          (2 * el.cohesionMpa * Math.cos(phiRad)) / Math.max(0.1, 1 - Math.sin(phiRad));
        strengthCap = Math.max(0.1, mcUcs + kPhi * effS3);
        tensileLimitMpa = Math.max(0.005, 0.25 * el.cohesionMpa);
      }
      const localFos = Math.max(0.35, Math.min(6.0, strengthCap / Math.max(0.12, s1)));
      const dispAvgMm =
        ((Math.hypot(u0x, u0y) + Math.hypot(u1x, u1y) + Math.hypot(u2x, u2y)) / 3) * 1000;

      elemSigma1[e] = Number(s1.toFixed(2));
      elemSigma3[e] = Number(s3.toFixed(2));
      elemSigmaX[e] = Number(sx.toFixed(3));
      elemSigmaY[e] = Number(sy.toFixed(3));
      elemTauXY[e] = Number(txy.toFixed(3));
      elemSigmaTheta[e] = Number(Math.max(0.02, Math.abs(sigTheta)).toFixed(2));
      elemSigmaRadial[e] = Number(Math.max(0, sigR).toFixed(2));
      elemTauMax[e] = Number(radiusStress.toFixed(2));
      elemStrainPct[e] = Number((gammaMax * 100).toFixed(3));
      elemFos[e] = Number(localFos.toFixed(2));
      elemDispMm[e] = Number(dispAvgMm.toFixed(2));

      const isYielding = localFos < 1.05 || (s3 < -tensileLimitMpa && el.radiusNorm < 2.2);
      elemYielded[e] = isYielding ? 1 : 0;

      if (allowSoftening && isYielding) {
        const softTarget = Math.max(0.2, Math.min(0.88, 0.24 + 0.58 * localFos));
        const nextScale = secantScale[e] * 0.4 + softTarget * 0.6;
        secantScale[e] = Math.min(secantScale[e], nextScale);
        if (!isVertShaft && el.centroidM.y > 0) {
          plasticBodyY[e] = Math.max(
            plasticBodyY[e],
            plasticWeightFactor * (el.unitWeightKnM3 / 1000) * 0.45 * (1 - Math.min(1, localFos))
          );
        }
      }
    }
  };

  const elemSecantScale = new Float64Array(nElem).fill(1.0);
  const elemPlasticBodyY = new Float64Array(nElem).fill(0);
  const elemYielded = new Uint8Array(nElem);
  const elemSigma1 = new Float64Array(nElem);
  const elemSigma3 = new Float64Array(nElem);
  const elemSigmaX = new Float64Array(nElem);
  const elemSigmaY = new Float64Array(nElem);
  const elemTauXY = new Float64Array(nElem);
  const elemSigmaTheta = new Float64Array(nElem);
  const elemSigmaRadial = new Float64Array(nElem);
  const elemTauMax = new Float64Array(nElem);
  const elemStrainPct = new Float64Array(nElem);
  const elemFos = new Float64Array(nElem);
  const elemDispMm = new Float64Array(nElem);

  const nPlasticPasses = 5;
  let solverSteps = 0;

  // =========================================================================
  // STAGE (a): Excavate with NO support (K_sup = 0) & release effLambda * F_exc
  // =========================================================================
  const effLambda = hasStructuralSupport ? lambda : 1.0;
  let uStageA: Float64Array = new Float64Array(totalDof);

  if (effLambda > 1e-9) {
    for (let pass = 0; pass < nPlasticPasses; pass++) {
      const sys = buildSkylineStructure(totalDof, rowFirstCol);
      const rhs = new Float64Array(totalDof);
      for (let i = 0; i < totalDof; i++) rhs[i] = effLambda * fExc[i];

      assembleRockAndComputeKu(sys, elemSecantScale, null, null);

      for (let e = 0; e < nElem; e++) {
        if (elemPlasticBodyY[e] > 0) {
          const el = mesh.elements[e];
          const [i0, i1, i2] = el.nodeIndices;
          const fyNode = -(elemPlasticBodyY[e] * el.areaM2) / 3;
          rhs[nodeUyDof[i0]] += fyNode;
          rhs[nodeUyDof[i1]] += fyNode;
          rhs[nodeUyDof[i2]] += fyNode;
        }
      }

      // Stabilize unattached rotational DOFs in Stage (a) (diag === 0 -> theta_z = 0)
      for (let s = 0; s < nSectors; s++) {
        const rd = ring0RotDof[s];
        sys.diag[rd] = 1.0;
        rhs[rd] = 0;
      }

      // Fix outer far-field boundary DOFs
      for (const fd of fixedOuterDofs) {
        sys.diag[fd] += kPenalty;
        rhs[fd] = 0;
      }

      uStageA = solveSkylineLDLT(sys, rhs);
      solverSteps++;

      evaluateStressAndYield(
        uStageA,
        elemSecantScale,
        elemPlasticBodyY,
        pass < nPlasticPasses - 1,
        elemSigma1,
        elemSigma3,
        elemSigmaX,
        elemSigmaY,
        elemTauXY,
        elemSigmaTheta,
        elemSigmaRadial,
        elemTauMax,
        elemStrainPct,
        elemFos,
        elemDispMm,
        elemYielded,
        effLambda
      );
    }
  }

  // =========================================================================
  // STAGE (b) & (c): Add support at u_a with zero initial force,
  // release remaining (1 - lambda) load. Support takes load ONLY from deltaU_c!
  // =========================================================================
  let deltaUc: Float64Array = new Float64Array(totalDof);
  let uTotal: Float64Array = new Float64Array(uStageA);

  if (hasStructuralSupport && effLambda < 1.0 - 1e-9) {
    const activeRotDof = new Uint8Array(totalDof);
    for (const bm of beamElements) {
      activeRotDof[bm.dofs[2]] = 1;
      activeRotDof[bm.dofs[5]] = 1;
    }

    for (let pass = 0; pass < nPlasticPasses; pass++) {
      const sys = buildSkylineStructure(totalDof, rowFirstCol);
      const kRockUA = new Float64Array(totalDof);
      assembleRockAndComputeKu(sys, elemSecantScale, uStageA, kRockUA);

      // Assemble Stage (b)/(c) Euler–Bernoulli Beam elements (shotcrete + ribs)
      for (const bm of beamElements) {
        addSymmetricBlockToSkyline(sys, bm.dofs, bm.kGlobal6x6, 1.0);
      }

      // Assemble Stage (b)/(c) 1D Bolt axial bars
      for (const bc of boltBarCouplings) {
        const d0 = nodeUxDof[bc.nStart];
        const d1 = nodeUyDof[bc.nStart];
        const d2 = nodeUxDof[bc.nEnd];
        const d3 = nodeUyDof[bc.nEnd];
        const k = bc.kAxialMpaPerM;
        const cxx = k * bc.dirX * bc.dirX;
        const cxy = k * bc.dirX * bc.dirY;
        const cyy = k * bc.dirY * bc.dirY;
        addSkylineEntry(sys, d0, d0, cxx);
        addSkylineEntry(sys, d1, d1, cyy);
        addSkylineEntry(sys, d0, d1, cxy);
        addSkylineEntry(sys, d2, d2, cxx);
        addSkylineEntry(sys, d3, d3, cyy);
        addSkylineEntry(sys, d2, d3, cxy);
        addSkylineEntry(sys, d0, d2, -cxx);
        addSkylineEntry(sys, d1, d3, -cyy);
        addSkylineEntry(sys, d0, d3, -cxy);
        addSkylineEntry(sys, d1, d2, -cxy);
      }

      // Stage (c) remaining force: F_total_exc + F_body_c - K_rock(secantC) * u_a
      const rhs = new Float64Array(totalDof);
      for (let i = 0; i < totalDof; i++) {
        rhs[i] = fExc[i] - kRockUA[i];
      }
      for (let e = 0; e < nElem; e++) {
        if (elemPlasticBodyY[e] > 0) {
          const el = mesh.elements[e];
          const [i0, i1, i2] = el.nodeIndices;
          const fyNode = -(elemPlasticBodyY[e] * el.areaM2) / 3;
          rhs[nodeUyDof[i0]] += fyNode;
          rhs[nodeUyDof[i1]] += fyNode;
          rhs[nodeUyDof[i2]] += fyNode;
        }
      }

      // Pin unused rotational DOFs cleanly
      for (let s = 0; s < nSectors; s++) {
        const rd = ring0RotDof[s];
        if (!activeRotDof[rd]) {
          sys.diag[rd] = 1.0;
          rhs[rd] = 0;
        }
      }

      // Far-field boundary DOFs fixed (Δu_c = 0)
      for (const fd of fixedOuterDofs) {
        sys.diag[fd] += kPenalty;
        rhs[fd] = 0;
      }

      deltaUc = solveSkylineLDLT(sys, rhs);
      solverSteps++;

      for (let i = 0; i < totalDof; i++) {
        uTotal[i] = uStageA[i] + deltaUc[i];
      }

      evaluateStressAndYield(
        uTotal,
        elemSecantScale,
        elemPlasticBodyY,
        pass < nPlasticPasses - 1,
        elemSigma1,
        elemSigma3,
        elemSigmaX,
        elemSigmaY,
        elemTauXY,
        elemSigmaTheta,
        elemSigmaRadial,
        elemTauMax,
        elemStrainPct,
        elemFos,
        elemDispMm,
        elemYielded,
        1.0
      );
    }
  } else {
    // Either no structural support OR lambda = 1.0 -> deltaUc = 0 identically, zero support forces
    uTotal = uStageA;
  }

  // Extract nodal displacements (mm) and area-weighted nodal smoothed stress/strain/FoS
  const nodeUxMm = new Float64Array(nNodes);
  const nodeUyMm = new Float64Array(nNodes);
  const nodeDispMm = new Float64Array(nNodes);
  for (let i = 0; i < nNodes; i++) {
    const ux = uTotal[nodeUxDof[i]] * 1000;
    const uy = uTotal[nodeUyDof[i]] * 1000;
    nodeUxMm[i] = Number(ux.toFixed(2));
    nodeUyMm[i] = Number(uy.toFixed(2));
    nodeDispMm[i] = Number(Math.hypot(ux, uy).toFixed(2));
  }

  const nodeSigAccum = new Float64Array(nNodes);
  const nodeStrainAccum = new Float64Array(nNodes);
  const nodeFosAccum = new Float64Array(nNodes);
  const nodeWeightAccum = new Float64Array(nNodes);

  for (let e = 0; e < nElem; e++) {
    const el = mesh.elements[e];
    const w = Math.max(1e-4, el.areaM2);
    for (const ni of el.nodeIndices) {
      nodeSigAccum[ni] += elemSigmaTheta[e] * w;
      nodeStrainAccum[ni] += elemStrainPct[e] * w;
      nodeFosAccum[ni] += elemFos[e] * w;
      nodeWeightAccum[ni] += w;
    }
  }

  const nodeSigmaThetaMpa = new Float64Array(nNodes);
  const nodeStrainPct = new Float64Array(nNodes);
  const nodeFos = new Float64Array(nNodes);
  for (let i = 0; i < nNodes; i++) {
    const w = Math.max(1e-5, nodeWeightAccum[i]);
    nodeSigmaThetaMpa[i] = Number((nodeSigAccum[i] / w).toFixed(2));
    nodeStrainPct[i] = Number((nodeStrainAccum[i] / w).toFixed(3));
    nodeFos[i] = Number((nodeFosAccum[i] / w).toFixed(2));
  }

  // Evaluate solved Stage (c) support forces & single consistent solved support pressure p_i
  const isStageCActive = hasStructuralSupport && effLambda < 1.0 - 1e-9;
  const boltForcesKn: number[] = [];
  const boltUtilizationsPct: number[] = [];
  let totalBoltInwardForceMnPerM = 0;

  for (const bc of boltBarCouplings) {
    if (!isStageCActive) {
      boltForcesKn.push(0);
      boltUtilizationsPct.push(0);
      continue;
    }
    const duX = deltaUc[nodeUxDof[bc.nStart]] - deltaUc[nodeUxDof[bc.nEnd]];
    const duY = deltaUc[nodeUyDof[bc.nStart]] - deltaUc[nodeUyDof[bc.nEnd]];
    const dL = Math.max(0, duX * -bc.dirX + duY * -bc.dirY);
    const forceMnSingle = ((bc.steelModulusMpa * bc.steelAreaM2) / bc.lengthM) * dL;
    const forceKn = Math.min(bc.tensileCapacityKn, Math.max(0, forceMnSingle * 1000));
    boltForcesKn.push(Number(forceKn.toFixed(1)));
    boltUtilizationsPct.push(
      Number(Math.min(100, (forceKn / Math.max(1, bc.tensileCapacityKn)) * 100).toFixed(1))
    );
    const forceMnPerM = (forceKn / 1000) / Math.max(0.4, bc.spacingLongM);
    const projIntoVoid = Math.max(0, (-bc.dirX) * bc.nxVoid + (-bc.dirY) * bc.nyVoid);
    totalBoltInwardForceMnPerM += forceMnPerM * projIntoVoid;
  }

  const beamAxialForcesKnPerM: number[] = [];
  const beamBendingMomentsKnmPerM: number[] = [];
  const nodeBeamForceX = new Float64Array(nNodes);
  const nodeBeamForceY = new Float64Array(nNodes);
  const nodeVoidNx = new Float64Array(nNodes);
  const nodeVoidNy = new Float64Array(nNodes);
  const nodeBeamMask = new Uint8Array(nNodes);
  const edgeCoveredBySupport = new Uint8Array(mesh.boundaryEdges.length);

  for (const bm of beamElements) {
    edgeCoveredBySupport[bm.edgeIdx] = 1;
    if (!isStageCActive) {
      beamAxialForcesKnPerM.push(0);
      beamBendingMomentsKnmPerM.push(0);
      continue;
    }
    const du = [
      deltaUc[bm.dofs[0]],
      deltaUc[bm.dofs[1]],
      deltaUc[bm.dofs[2]],
      deltaUc[bm.dofs[3]],
      deltaUc[bm.dofs[4]],
      deltaUc[bm.dofs[5]],
    ];
    const fLoc = [0, 0, 0, 0, 0, 0];
    for (let r = 0; r < 6; r++) {
      let sum = 0;
      for (let c = 0; c < 6; c++) sum += bm.kGlobal6x6[r][c] * du[c];
      fLoc[r] = sum;
    }
    nodeBeamForceX[bm.nodeA] += fLoc[0];
    nodeBeamForceY[bm.nodeA] += fLoc[1];
    nodeBeamForceX[bm.nodeB] += fLoc[3];
    nodeBeamForceY[bm.nodeB] += fLoc[4];
    nodeVoidNx[bm.nodeA] += bm.nxVoid * bm.lenM * 0.5;
    nodeVoidNy[bm.nodeA] += bm.nyVoid * bm.lenM * 0.5;
    nodeVoidNx[bm.nodeB] += bm.nxVoid * bm.lenM * 0.5;
    nodeVoidNy[bm.nodeB] += bm.nyVoid * bm.lenM * 0.5;
    nodeBeamMask[bm.nodeA] = 1;
    nodeBeamMask[bm.nodeB] = 1;

    // Local hoop axial compression (MN/m -> kN/m) and max bending moment (MN*m/m -> kN*m/m)
    const axialMnPerM = Math.abs(fLoc[0] * bm.tx + fLoc[1] * bm.ty);
    const maxMomMnMPerM = Math.max(Math.abs(fLoc[2]), Math.abs(fLoc[5]));
    beamAxialForcesKnPerM.push(Number((axialMnPerM * 1000).toFixed(1)));
    beamBendingMomentsKnmPerM.push(Number((maxMomMnMPerM * 1000).toFixed(2)));
  }

  let totalBeamInwardForceMnPerM = 0;
  if (isStageCActive) {
    for (let i = 0; i < nNodes; i++) {
      if (!nodeBeamMask[i]) continue;
      const nLen = Math.hypot(nodeVoidNx[i], nodeVoidNy[i]);
      if (nLen < 1e-8) continue;
      const nxHat = nodeVoidNx[i] / nLen;
      const nyHat = nodeVoidNy[i] / nLen;
      totalBeamInwardForceMnPerM += nodeBeamForceX[i] * nxHat + nodeBeamForceY[i] * nyHat;
    }
  }

  if (boltBarCouplings.length > 0) {
    mesh.boundaryEdges.forEach((edge, idx) => {
      if (edgeMatchesScope(isVertShaft ? 'full' : boltScope, edge)) {
        edgeCoveredBySupport[idx] = 1;
      }
    });
  }

  let supportedArcLenM = 0;
  mesh.boundaryEdges.forEach((edge, idx) => {
    if (edgeCoveredBySupport[idx]) supportedArcLenM += edge.lenM;
  });

  const solvedBeamPressureMpa =
    isStageCActive && supportedArcLenM > 0.05
      ? Number(Math.max(0, totalBeamInwardForceMnPerM / supportedArcLenM).toFixed(4))
      : 0;
  const solvedBoltPressureMpa =
    isStageCActive && supportedArcLenM > 0.05
      ? Number(Math.max(0, totalBoltInwardForceMnPerM / supportedArcLenM).toFixed(4))
      : 0;
  const solvedSupportPressureMpa =
    isStageCActive && supportedArcLenM > 0.05
      ? Number(Math.max(0, solvedBeamPressureMpa + solvedBoltPressureMpa).toFixed(4))
      : 0;

  // Separate zone displacements (NEVER confuse wall or invert with crown/overall max!)
  let maxDispMm = 0;
  let crownDispMm = 0;
  let wallDispMm = 0;
  let leftWallDispMm = 0;
  let rightWallDispMm = 0;
  let invertHeaveMm = 0;

  for (const edge of mesh.boundaryEdges) {
    const dA = nodeDispMm[edge.nodeA];
    const dB = nodeDispMm[edge.nodeB];
    const d = Math.max(dA, dB);
    if (d > maxDispMm) maxDispMm = d;

    const midX = edge.midM.x;
    if (isVertShaft) {
      if (edge.nyIntoVoid < -0.5 && d > crownDispMm) crownDispMm = d;
      if (Math.abs(edge.nxIntoVoid) > 0.5) {
        if (d > wallDispMm) wallDispMm = d;
        if (midX < 0) {
          const inL = Math.max(0, nodeUxMm[edge.nodeA], nodeUxMm[edge.nodeB]);
          if (inL > leftWallDispMm) leftWallDispMm = inL;
        } else {
          const inR = Math.max(0, -nodeUxMm[edge.nodeA], -nodeUxMm[edge.nodeB]);
          if (inR > rightWallDispMm) rightWallDispMm = inR;
        }
      }
      if (edge.nyIntoVoid > 0.5 && d > invertHeaveMm) invertHeaveMm = d;
    } else {
      const isUpperCrown = edge.nyIntoVoid < -0.35;
      const isSideWall = !edge.isInvert && Math.abs(edge.nxIntoVoid) > 0.55;
      if ((isUpperCrown || (edge.isCrown && !isSideWall)) && d > crownDispMm) {
        crownDispMm = d;
      }
      if ((edge.isWall || isSideWall) && !edge.isInvert) {
        if (d > wallDispMm) wallDispMm = d;
        if (midX < 0) {
          const inL = Math.max(0, nodeUxMm[edge.nodeA], nodeUxMm[edge.nodeB]);
          if (inL > leftWallDispMm) leftWallDispMm = inL;
        } else if (midX > 0) {
          const inR = Math.max(0, -nodeUxMm[edge.nodeA], -nodeUxMm[edge.nodeB]);
          if (inR > rightWallDispMm) rightWallDispMm = inR;
        }
      }
      if ((edge.isInvert || edge.nyIntoVoid > 0.45) && d > invertHeaveMm) {
        invertHeaveMm = d;
      }
    }
  }
  const wallClosureMm = Number((leftWallDispMm + rightWallDispMm).toFixed(2));

  let maxSigmaThetaMpa = 0;
  let maxShearStrainPct = 0;
  let totalArea = 0;
  let yieldedArea = 0;
  let maxPlasticDepthM = 0;
  let minEdgeFos = 4.5;

  const tunnelHFin = Math.max(1.0, pMaxY - pMinY);
  const anyInvertSupported =
    isVertShaft ||
    (liner.enabled &&
      ((liner.shotcreteEnabled && (liner.shotcreteScope ?? liner.scope) === 'full') ||
        (liner.ribAxialEAMpaM && (liner.ribScope ?? liner.scope) === 'full'))) ||
    (boltBarCouplings.length > 0 && boltScope === 'full');
  const supportedRingFos: number[] = [];
  let unlinedInvertMinFos = 6.0;
  let hasUnlinedInvertSamples = false;

  for (let e = 0; e < nElem; e++) {
    const el = mesh.elements[e];
    totalArea += el.areaM2;
    if (elemSigmaTheta[e] > maxSigmaThetaMpa) maxSigmaThetaMpa = elemSigmaTheta[e];
    if (elemStrainPct[e] > maxShearStrainPct) maxShearStrainPct = elemStrainPct[e];
    if (elemYielded[e]) {
      yieldedArea += el.areaM2;
      let minDistBoundary = Infinity;
      for (const bNode of mesh.nodeGrid[0]) {
        const d = Math.hypot(el.centroidM.x - bNode.xM, el.centroidM.y - bNode.yM);
        if (d < minDistBoundary) minDistBoundary = d;
      }
      if (minDistBoundary > maxPlasticDepthM) maxPlasticDepthM = minDistBoundary;
    }
    if (el.radiusNorm <= 1.45) {
      if (elemFos[e] < minEdgeFos) minEdgeFos = elemFos[e];
      const isElInvert = !isVertShaft && el.centroidM.y < pMinY + 0.14 * tunnelHFin;
      if (isStageCActive && !anyInvertSupported && isElInvert) {
        hasUnlinedInvertSamples = true;
        if (elemFos[e] < unlinedInvertMinFos) unlinedInvertMinFos = elemFos[e];
      } else {
        supportedRingFos.push(elemFos[e]);
      }
    }
  }

  let reportedContinuumFos = minEdgeFos;
  if (isStageCActive && supportedRingFos.length > 0) {
    supportedRingFos.sort((a, b) => a - b);
    const p5Idx = Math.min(supportedRingFos.length - 1, Math.floor(supportedRingFos.length * 0.05));
    reportedContinuumFos = supportedRingFos[p5Idx];
  }
  const hasUnlinedInvertWarning =
    isStageCActive && !anyInvertSupported && hasUnlinedInvertSamples && unlinedInvertMinFos < 1.05;

  const yieldedAreaPct = (yieldedArea / Math.max(1e-3, totalArea)) * 100;

  return {
    nodeUxMm,
    nodeUyMm,
    nodeDispMm,
    nodeSigmaThetaMpa,
    nodeStrainPct,
    nodeFos,
    elemSigma1Mpa: elemSigma1,
    elemSigma3Mpa: elemSigma3,
    elemSigmaXMpa: elemSigmaX,
    elemSigmaYMpa: elemSigmaY,
    elemTauXYMpa: elemTauXY,
    elemSigmaThetaMpa: elemSigmaTheta,
    elemSigmaRadialMpa: elemSigmaRadial,
    elemTauMaxMpa: elemTauMax,
    elemDispMm,
    elemStrainPct,
    elemFos,
    elemYielded,
    boltForcesKn,
    boltUtilizationsPct,
    beamAxialForcesKnPerM,
    beamBendingMomentsKnmPerM,
    pcgIterations: Math.max(1, solverSteps),
    plasticIterations: nPlasticPasses,
    relaxationFactorLambda: Number(effLambda.toFixed(3)),
    solvedSupportPressureMpa: Number(solvedSupportPressureMpa.toFixed(3)),
    solvedBeamPressureMpa: Number(solvedBeamPressureMpa.toFixed(3)),
    solvedBoltPressureMpa: Number(solvedBoltPressureMpa.toFixed(3)),
    maxDispMm: Number(maxDispMm.toFixed(2)),
    crownDispMm: Number(crownDispMm.toFixed(2)),
    wallDispMm: Number(wallDispMm.toFixed(2)),
    leftWallDispMm: Number(leftWallDispMm.toFixed(2)),
    rightWallDispMm: Number(rightWallDispMm.toFixed(2)),
    wallClosureMm,
    invertHeaveMm: Number(invertHeaveMm.toFixed(2)),
    maxSigmaThetaMpa: Number(maxSigmaThetaMpa.toFixed(2)),
    maxShearStrainPct: Number(maxShearStrainPct.toFixed(3)),
    yieldedAreaPct: Number(yieldedAreaPct.toFixed(1)),
    maxPlasticDepthM: Number(maxPlasticDepthM.toFixed(2)),
    continuumFos: Number(reportedContinuumFos.toFixed(2)),
    unlinedInvertMinFos: hasUnlinedInvertSamples ? Number(unlinedInvertMinFos.toFixed(2)) : undefined,
    hasUnlinedInvertWarning,
  };
}

interface ScalarVertex2D {
  x: number;
  y: number;
  v: number;
}

function clipPolyAgainstHalfPlane(
  poly: ScalarVertex2D[],
  threshold: number,
  keepGreaterOrEqual: boolean
): ScalarVertex2D[] {
  if (poly.length === 0) return [];
  const out: ScalarVertex2D[] = [];
  const isInside = (val: number) =>
    keepGreaterOrEqual ? val >= threshold - 1e-9 : val <= threshold + 1e-9;

  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const nxt = poly[(i + 1) % poly.length];
    const curIn = isInside(cur.v);
    const nxtIn = isInside(nxt.v);

    if (curIn && nxtIn) {
      out.push(nxt);
    } else if (curIn && !nxtIn) {
      const denom = nxt.v - cur.v;
      const t = Math.abs(denom) > 1e-12 ? (threshold - cur.v) / denom : 0;
      const ct = Math.max(0, Math.min(1, t));
      out.push({
        x: cur.x + ct * (nxt.x - cur.x),
        y: cur.y + ct * (nxt.y - cur.y),
        v: threshold,
      });
    } else if (!curIn && nxtIn) {
      const denom = nxt.v - cur.v;
      const t = Math.abs(denom) > 1e-12 ? (threshold - cur.v) / denom : 0;
      const ct = Math.max(0, Math.min(1, t));
      out.push({
        x: cur.x + ct * (nxt.x - cur.x),
        y: cur.y + ct * (nxt.y - cur.y),
        v: threshold,
      });
      out.push(nxt);
    }
  }
  return out;
}

export function buildMarchingTriangleIsoBands(
  triVerts: [ScalarVertex2D, ScalarVertex2D, ScalarVertex2D][],
  minVal: number,
  maxVal: number,
  palette: string[]
): { color: string; pathD: string }[] {
  const nBands = palette.length;
  const span = Math.max(1e-6, maxVal - minVal);
  const step = span / nBands;
  const buckets: string[][] = Array.from({ length: nBands }, () => []);

  for (let tIdx = 0; tIdx < triVerts.length; tIdx++) {
    const tri = triVerts[tIdx];
    const vMin = Math.min(tri[0].v, tri[1].v, tri[2].v);
    const vMax = Math.max(tri[0].v, tri[1].v, tri[2].v);

    const bStart = Math.max(0, Math.min(nBands - 1, Math.floor((vMin - minVal) / step)));
    const bEnd = Math.max(0, Math.min(nBands - 1, Math.floor((vMax - minVal) / step)));

    if (bStart === bEnd) {
      buckets[bStart].push(
        `M${tri[0].x.toFixed(1)} ${tri[0].y.toFixed(1)}L${tri[1].x.toFixed(1)} ${tri[1].y.toFixed(1)}L${tri[2].x.toFixed(1)} ${tri[2].y.toFixed(1)}Z`
      );
      continue;
    }

    for (let b = bStart; b <= bEnd; b++) {
      let poly: ScalarVertex2D[] = tri;
      if (b > 0) {
        poly = clipPolyAgainstHalfPlane(poly, minVal + b * step, true);
      }
      if (b < nBands - 1 && poly.length >= 3) {
        poly = clipPolyAgainstHalfPlane(poly, minVal + (b + 1) * step, false);
      }
      if (poly.length >= 3) {
        let d = `M${poly[0].x.toFixed(1)} ${poly[0].y.toFixed(1)}`;
        for (let k = 1; k < poly.length; k++) {
          d += `L${poly[k].x.toFixed(1)} ${poly[k].y.toFixed(1)}`;
        }
        d += 'Z';
        buckets[b].push(d);
      }
    }
  }

  return palette
    .map((color, idx) => ({
      color,
      pathD: buckets[idx].join(''),
    }))
    .filter((b) => b.pathD.length > 0);
}
