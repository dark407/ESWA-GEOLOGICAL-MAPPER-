import { FieldLithologyStroke, FieldPoint2D } from './fieldMappingEngine';

export interface LithologyGlyphSet2D {
  /** Polylines in canonical 2D panel coordinates (projected verbatim through panelPointTo3DSvg). */
  polylines: FieldPoint2D[][];
  /** Filled stipple dots in canonical 2D panel coordinates. */
  dots: FieldPoint2D[];
  /** Hollow circle/vesicle points in canonical 2D panel coordinates (rendered as small circles). */
  hollowDots: FieldPoint2D[];
  /** Representative anchor point inside the painted rock stroke for placing the rock code badge. */
  anchor2D: FieldPoint2D;
  /** Canonical dot radius before 3D perspective scaling. */
  dotRadius: number;
  /** Canonical stroke width before 3D perspective scaling. */
  lineWidth: number;
}

export interface AlternatingBandStrip2D {
  rockId: string;
  patId: string;
  bandIndex: number;
  /** Clipped polygon strips inside this rock band (in canonical 2D panel coords). */
  fillPolys: FieldPoint2D[][];
  /** Bedding contact divider lines along the bottom edge of this band. */
  dividerLines: FieldPoint2D[][];
  /** IS 7422 lithology glyphs clipped strictly inside this rock band. */
  glyphs: LithologyGlyphSet2D;
}

interface Seg2D {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  lenSq: number;
}

function pointInPolygon(x: number, y: number, poly: FieldPoint2D[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegSq(px: number, py: number, s: Seg2D): number {
  if (s.lenSq < 1e-6) {
    const dx = px - s.x0;
    const dy = py - s.y0;
    return dx * dx + dy * dy;
  }
  let t = ((px - s.x0) * (s.x1 - s.x0) + (py - s.y0) * (s.y1 - s.y0)) / s.lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = s.x0 + t * (s.x1 - s.x0);
  const cy = s.y0 + t * (s.y1 - s.y0);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

function buildSegments(pts: FieldPoint2D[], closeLoop: boolean): Seg2D[] {
  const segs: Seg2D[] = [];
  if (pts.length === 1) {
    const p = pts[0];
    segs.push({ x0: p.x, y0: p.y, x1: p.x, y1: p.y, minX: p.x, minY: p.y, maxX: p.x, maxY: p.y, lenSq: 0 });
    return segs;
  }
  const count = closeLoop ? pts.length : pts.length - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    segs.push({
      x0: a.x,
      y0: a.y,
      x1: b.x,
      y1: b.y,
      minX: Math.min(a.x, b.x),
      minY: Math.min(a.y, b.y),
      maxX: Math.max(a.x, b.x),
      maxY: Math.max(a.y, b.y),
      lenSq: dx * dx + dy * dy,
    });
  }
  return segs;
}

/**
 * Exact 1:1 canonical 2D tile definitions matching IS 7422-2 / 7422-3 / 7422-4
 * definitions in `FieldMappingCompassAndPatterns.tsx`.
 */
function getTileDims(patId: string, s: number): { w: number; h: number } {
  switch (patId) {
    case 'quartzite':
      return { w: 48 * s, h: 44 * s };
    case 'phyllite':
      return { w: 48 * s, h: 32 * s };
    case 'schist':
      return { w: 56 * s, h: 36 * s };
    case 'gneiss':
      return { w: 60 * s, h: 40 * s };
    case 'granite':
      return { w: 48 * s, h: 48 * s };
    case 'basalt':
      return { w: 46 * s, h: 42 * s };
    case 'dolerite':
      return { w: 48 * s, h: 44 * s };
    case 'shale':
      return { w: 48 * s, h: 28 * s };
    case 'limestone':
    case 'dolomite':
      return { w: 56 * s, h: 32 * s };
    case 'slate':
      return { w: 48 * s, h: 30 * s };
    case 'amphibolite':
      return { w: 54 * s, h: 42 * s };
    case 'marble':
      return { w: 56 * s, h: 34 * s };
    case 'migmatite':
      return { w: 58 * s, h: 44 * s };
    case 'conglomerate':
      return { w: 56 * s, h: 46 * s };
    case 'siltstone':
      return { w: 48 * s, h: 32 * s };
    case 'charnockite':
      return { w: 52 * s, h: 44 * s };
    case 'gabbro':
      return { w: 50 * s, h: 44 * s };
    case 'serpentinite':
      return { w: 52 * s, h: 38 * s };
    case 'sandstone':
    default:
      return { w: 40 * s, h: 32 * s };
  }
}

/**
 * Generates canonical 2D IS 7422 geological lithology symbol geometry strictly inside a stroke's
 * painted region on its panel (with optional extra predicate for alternating rock bands).
 *
 * Every dot and polyline vertex lives in the panel's canonical 2D coordinate space and is projected
 * verbatim through `panelPointTo3DSvg`, ensuring TRUE 3D perspective lock and ZERO sliding on orbit.
 */
export function buildCanonicalLithologyGlyphs2D(
  stroke: Pick<FieldLithologyStroke, 'points' | 'brushRadius' | 'isClosed' | 'polygon'>,
  patId: string,
  rawDensity: number,
  angleDeg: number = 0,
  extraInsideFilter?: (px: number, py: number) => boolean
): LithologyGlyphSet2D {
  const pts = stroke.points || [];
  if (pts.length === 0) {
    return {
      polylines: [],
      dots: [],
      hollowDots: [],
      anchor2D: { x: 0, y: 0 },
      dotRadius: 1.35,
      lineWidth: 1.15,
    };
  }

  const brushR = Math.max(10, stroke.brushRadius || 28);
  const strokeHalfW = Math.max(10, brushR * 0.85);
  const strokeHalfWSq = strokeHalfW * strokeHalfW;

  const isClosed = Boolean(
    stroke.isClosed ||
      (stroke.polygon && stroke.polygon.length >= 3) ||
      (pts.length >= 3 &&
        Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 48)
  );
  const polyPts =
    stroke.polygon && stroke.polygon.length >= 3 ? stroke.polygon : isClosed ? pts : [];

  const segs = buildSegments(pts, isClosed && polyPts === pts);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundSrc = polyPts.length >= 3 ? polyPts : pts;
  for (let i = 0; i < boundSrc.length; i++) {
    const p = boundSrc[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  minX -= strokeHalfW;
  minY -= strokeHalfW;
  maxX += strokeHalfW;
  maxY += strokeHalfW;

  const spanW = Math.max(1, maxX - minX);
  const spanH = Math.max(1, maxY - minY);
  const area = spanW * spanH;

  // Keep density crisp while gently spacing out huge polygons so symbols cover ALL of the stroke evenly
  // without ever hitting a hard cap and leaving the bottom blank.
  const clampedDensity = Math.max(25, Math.min(220, rawDensity || 85));
  const areaAutoScale = Math.max(1, Math.sqrt(area / (520 * 420)));
  const s = Math.max(0.55, Math.min(2.1, (100 / clampedDensity) * areaAutoScale));

  const isNearStroke = (px: number, py: number): boolean => {
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (
        px < sg.minX - strokeHalfW ||
        px > sg.maxX + strokeHalfW ||
        py < sg.minY - strokeHalfW ||
        py > sg.maxY + strokeHalfW
      ) {
        continue;
      }
      if (distToSegSq(px, py, sg) <= strokeHalfWSq) return true;
    }
    return false;
  };

  const isInside = (px: number, py: number): boolean => {
    const baseIn = (polyPts.length >= 3 && pointInPolygon(px, py, polyPts)) || isNearStroke(px, py);
    if (!baseIn) return false;
    return extraInsideFilter ? extraInsideFilter(px, py) : true;
  };

  const rotRad = ((angleDeg || 0) * Math.PI) / 180;
  const hasRot = Math.abs(rotRad) > 1e-4;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const pivotX = 500;
  const pivotY = 500;

  const toPanel = (lx: number, ly: number): FieldPoint2D => {
    if (!hasRot) return { x: lx, y: ly };
    const dx = lx - pivotX;
    const dy = ly - pivotY;
    return {
      x: pivotX + dx * cosR - dy * sinR,
      y: pivotY + dx * sinR + dy * cosR,
    };
  };

  const toLocal = (px: number, py: number): FieldPoint2D => {
    if (!hasRot) return { x: px, y: py };
    const dx = px - pivotX;
    const dy = py - pivotY;
    return {
      x: pivotX + dx * cosR + dy * sinR,
      y: pivotY - dx * sinR + dy * cosR,
    };
  };

  let lMinX = minX;
  let lMaxX = maxX;
  let lMinY = minY;
  let lMaxY = maxY;
  if (hasRot) {
    const corners = [
      toLocal(minX, minY),
      toLocal(maxX, minY),
      toLocal(maxX, maxY),
      toLocal(minX, maxY),
    ];
    lMinX = Math.min(...corners.map((c) => c.x));
    lMaxX = Math.max(...corners.map((c) => c.x));
    lMinY = Math.min(...corners.map((c) => c.y));
    lMaxY = Math.max(...corners.map((c) => c.y));
  }

  const { w: tileW, h: tileH } = getTileDims(patId, s);
  const colStart = Math.floor(lMinX / tileW) * tileW;
  const rowStart = Math.floor(lMinY / tileH) * tileH;

  const polylines: FieldPoint2D[][] = [];
  const dots: FieldPoint2D[] = [];
  const hollowDots: FieldPoint2D[] = [];

  // Generous caps so even full-wall rock fills stay 100% populated from top to bottom
  const maxPolylines = 950;
  const maxDots = 1100;

  let sumX = 0;
  let sumY = 0;
  let insideCount = 0;

  const addDot = (lx: number, ly: number) => {
    if (dots.length >= maxDots) return;
    const p = toPanel(lx, ly);
    if (isInside(p.x, p.y)) {
      dots.push(p);
      sumX += p.x;
      sumY += p.y;
      insideCount++;
    }
  };

  const addHollowDot = (lx: number, ly: number) => {
    if (hollowDots.length >= maxDots) return;
    const p = toPanel(lx, ly);
    if (isInside(p.x, p.y)) {
      hollowDots.push(p);
      sumX += p.x;
      sumY += p.y;
      insideCount++;
    }
  };

  // Subdivide segments so strokes clip accurately right up to curved/narrow rock boundaries
  // instead of dropping whole lines whenever one endpoint lies slightly outside!
  const addPolyline = (localPts: FieldPoint2D[]) => {
    if (polylines.length >= maxPolylines || localPts.length < 2) return;
    const sampled: FieldPoint2D[] = [];
    for (let i = 0; i < localPts.length; i++) {
      if (i === 0) {
        sampled.push(localPts[0]);
      } else {
        const a = localPts[i - 1];
        const b = localPts[i];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const step = d > 12 ? Math.ceil(d / 10) : 1;
        for (let k = 1; k <= step; k++) {
          const t = k / step;
          sampled.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
    }

    let run: FieldPoint2D[] = [];
    for (let i = 0; i < sampled.length; i++) {
      const p = toPanel(sampled[i].x, sampled[i].y);
      if (isInside(p.x, p.y)) {
        run.push(p);
        sumX += p.x;
        sumY += p.y;
        insideCount++;
      } else if (run.length >= 2) {
        polylines.push(run);
        if (polylines.length >= maxPolylines) return;
        run = [];
      } else {
        run = [];
      }
    }
    if (run.length >= 2 && polylines.length < maxPolylines) {
      polylines.push(run);
    }
  };

  const addRotCross = (cx: number, cy: number, r: number, localAngleDeg = 0) => {
    const rad = (localAngleDeg * Math.PI) / 180;
    const ca = Math.cos(rad);
    const sa = Math.sin(rad);
    addPolyline([
      { x: cx - r * ca, y: cy - r * sa },
      { x: cx + r * ca, y: cy + r * sa },
    ]);
    addPolyline([
      { x: cx + r * sa, y: cy - r * ca },
      { x: cx - r * sa, y: cy + r * ca },
    ]);
  };

  const addXMark = (cx: number, cy: number, r: number) => {
    addPolyline([
      { x: cx - r, y: cy - r },
      { x: cx + r, y: cy + r },
    ]);
    addPolyline([
      { x: cx - r, y: cy + r },
      { x: cx + r, y: cy - r },
    ]);
  };

  const addChevron = (cx: number, cy: number, rx: number, ry: number, inverted = false) => {
    const topY = inverted ? cy + ry : cy - ry;
    const apexY = inverted ? cy - ry : cy + ry;
    addPolyline([
      { x: cx - rx, y: topY },
      { x: cx, y: apexY },
      { x: cx + rx, y: topY },
    ]);
  };

  const addTriangle = (cx: number, cy: number, rx: number, ry: number, inverted = false) => {
    const apexY = inverted ? cy + ry : cy - ry;
    const baseY = inverted ? cy - ry * 0.8 : cy + ry * 0.8;
    addPolyline([
      { x: cx, y: apexY },
      { x: cx - rx, y: baseY },
      { x: cx + rx, y: baseY },
      { x: cx, y: apexY },
    ]);
  };

  const addDiamond = (cx: number, cy: number, rx: number, ry: number, withCenterBar = false) => {
    addPolyline([
      { x: cx, y: cy - ry },
      { x: cx + rx, y: cy },
      { x: cx, y: cy + ry },
      { x: cx - rx, y: cy },
      { x: cx, y: cy - ry },
    ]);
    if (withCenterBar) {
      addPolyline([
        { x: cx - rx, y: cy },
        { x: cx + rx, y: cy },
      ]);
    }
  };

  const addEllipsePoly = (cx: number, cy: number, rx: number, ry: number, segCount = 8) => {
    const ring: FieldPoint2D[] = [];
    for (let k = 0; k <= segCount; k++) {
      const th = (k / segCount) * Math.PI * 2;
      ring.push({ x: cx + Math.cos(th) * rx, y: cy + Math.sin(th) * ry });
    }
    addPolyline(ring);
  };

  const addWaveRow = (x0: number, yBase: number, w: number, amp: number, cycles: number) => {
    const steps = Math.max(8, Math.round(cycles * 5));
    const wavePts: FieldPoint2D[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      wavePts.push({
        x: x0 + t * w,
        y: yBase + Math.sin(t * cycles * Math.PI * 2) * amp,
      });
    }
    addPolyline(wavePts);
  };

  const addQuadLens = (x0: number, yMid: number, w: number, halfH: number) => {
    const steps = 6;
    const upper: FieldPoint2D[] = [];
    const lower: FieldPoint2D[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const arc = Math.sin(t * Math.PI) * halfH;
      upper.push({ x: x0 + t * w, y: yMid - arc });
      lower.push({ x: x0 + t * w, y: yMid + arc });
    }
    addPolyline(upper);
    addPolyline(lower);
  };

  const addHashMark = (cx: number, cy: number, halfLen: number, off: number) => {
    addPolyline([
      { x: cx - off, y: cy - halfLen },
      { x: cx - off, y: cy + halfLen },
    ]);
    addPolyline([
      { x: cx + off, y: cy - halfLen },
      { x: cx + off, y: cy + halfLen },
    ]);
    addPolyline([
      { x: cx - halfLen, y: cy - off },
      { x: cx + halfLen, y: cy - off },
    ]);
    addPolyline([
      { x: cx - halfLen, y: cy + off },
      { x: cx + halfLen, y: cy + off },
    ]);
  };

  for (let ry = rowStart; ry <= lMaxY + tileH * 0.5; ry += tileH) {
    for (let rx = colStart; rx <= lMaxX + tileW * 0.5; rx += tileW) {
      if (polylines.length >= maxPolylines && dots.length >= maxDots) break;

      switch (patId) {
        case 'quartzite': {
          // IS 7422-4: Interlocking quartz grain stipple & metamorphic cross-ticks (+)
          addDot(rx + 8 * s, ry + 8 * s);
          addDot(rx + 24 * s, ry + 6 * s);
          addDot(rx + 40 * s, ry + 10 * s);
          addDot(rx + 16 * s, ry + 22 * s);
          addDot(rx + 44 * s, ry + 24 * s);
          addDot(rx + 6 * s, ry + 34 * s);
          addDot(rx + 26 * s, ry + 36 * s);
          addDot(rx + 38 * s, ry + 39 * s);
          addRotCross(rx + 14 * s, ry + 13 * s, 3.6 * Math.max(0.75, s));
          addRotCross(rx + 33 * s, ry + 27 * s, 3.6 * Math.max(0.75, s));
          break;
        }
        case 'phyllite': {
          // IS 7422-4: Fine continuous crenulated / wavy phyllitic cleavage curves
          addWaveRow(rx, ry + 6 * s, tileW, 2.8 * s, 2);
          addWaveRow(rx, ry + 16 * s, tileW, -2.8 * s, 2);
          addWaveRow(rx, ry + 26 * s, tileW, 2.8 * s, 2);
          break;
        }
        case 'schist': {
          // IS 7422-4: Continuous undulating schistosity lines & fusiform mica lenses
          addWaveRow(rx, ry + 9 * s, tileW, 3.2 * s, 1);
          addWaveRow(rx, ry + 27 * s, tileW, -3.2 * s, 1);
          addQuadLens(rx + 10 * s, ry + 18 * s, 14 * s, 2.8 * s);
          addQuadLens(rx + 36 * s, ry + 18 * s, 14 * s, 2.8 * s);
          break;
        }
        case 'gneiss': {
          // IS 7422-4: Alternating gneissic leucosome/melanosome bands & feldspar augen
          addWaveRow(rx, ry + 8 * s, tileW, 2.4 * s, 1);
          addWaveRow(rx, ry + 32 * s, tileW, -2.4 * s, 1);
          addPolyline([
            { x: rx + 3 * s, y: ry + 20 * s },
            { x: rx + 18 * s, y: ry + 20 * s },
          ]);
          addQuadLens(rx + 21 * s, ry + 20 * s, 18 * s, 4.4 * s);
          addPolyline([
            { x: rx + 42 * s, y: ry + 20 * s },
            { x: rx + 57 * s, y: ry + 20 * s },
          ]);
          break;
        }
        case 'granite': {
          // IS 7422-2: Massive plutonic isotropic "+" rotated randomly
          const r = 4.0 * Math.max(0.75, s);
          addRotCross(rx + 12 * s, ry + 12 * s, r, 0);
          addRotCross(rx + 36 * s, ry + 13 * s, r * 0.95, 32);
          addRotCross(rx + 13 * s, ry + 36 * s, r * 0.95, -26);
          addRotCross(rx + 36 * s, ry + 36 * s, r, 12);
          break;
        }
        case 'basalt': {
          // IS 7422-2: Fine volcanic "v" / inverted-"v" crow-foot ticks & vesicular specks
          const r = 3.5 * Math.max(0.75, s);
          addChevron(rx + 11 * s, ry + 12 * s, r, r * 0.8, false);
          addChevron(rx + 34 * s, ry + 12 * s, r, r * 0.8, true);
          addChevron(rx + 11 * s, ry + 32 * s, r * 0.95, r * 0.78, true);
          addChevron(rx + 35 * s, ry + 32 * s, r, r * 0.8, false);
          addHollowDot(rx + 23 * s, ry + 22 * s);
          break;
        }
        case 'dolerite': {
          // IS 7422-2: Hypabyssal interlocking ophitic lath triangles & crossed plagioclase bars
          const r = 4.4 * Math.max(0.75, s);
          addTriangle(rx + 13 * s, ry + 12 * s, r, r, false);
          addTriangle(rx + 36 * s, ry + 32 * s, r, r, true);
          addPolyline([
            { x: rx + 30 * s, y: ry + 10 * s },
            { x: rx + 41 * s, y: ry + 16 * s },
          ]);
          addPolyline([
            { x: rx + 38 * s, y: ry + 8 * s },
            { x: rx + 33 * s, y: ry + 18 * s },
          ]);
          addPolyline([
            { x: rx + 8 * s, y: ry + 34 * s },
            { x: rx + 19 * s, y: ry + 29 * s },
          ]);
          addPolyline([
            { x: rx + 12 * s, y: ry + 27 * s },
            { x: rx + 16 * s, y: ry + 37 * s },
          ]);
          break;
        }
        case 'shale': {
          // IS 7422-3: Closely spaced staggered horizontal fissile bedding dashes
          addPolyline([
            { x: rx + 2 * s, y: ry + 5 * s },
            { x: rx + 18 * s, y: ry + 5 * s },
          ]);
          addPolyline([
            { x: rx + 26 * s, y: ry + 5 * s },
            { x: rx + 44 * s, y: ry + 5 * s },
          ]);
          addPolyline([
            { x: rx, y: ry + 14 * s },
            { x: rx + 6 * s, y: ry + 14 * s },
          ]);
          addPolyline([
            { x: rx + 13 * s, y: ry + 14 * s },
            { x: rx + 31 * s, y: ry + 14 * s },
          ]);
          addPolyline([
            { x: rx + 38 * s, y: ry + 14 * s },
            { x: rx + tileW, y: ry + 14 * s },
          ]);
          addPolyline([
            { x: rx + 4 * s, y: ry + 23 * s },
            { x: rx + 20 * s, y: ry + 23 * s },
          ]);
          addPolyline([
            { x: rx + 28 * s, y: ry + 23 * s },
            { x: rx + 45 * s, y: ry + 23 * s },
          ]);
          break;
        }
        case 'limestone': {
          // IS 7422-3: Continuous bedded carbonate brickwork masonry courses
          const halfH = 16 * s;
          addPolyline([
            { x: rx, y: ry + halfH },
            { x: rx + tileW, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx, y: ry + tileH },
            { x: rx + tileW, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + 14 * s, y: ry },
            { x: rx + 14 * s, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 42 * s, y: ry },
            { x: rx + 42 * s, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 28 * s, y: ry + halfH },
            { x: rx + 28 * s, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + tileW, y: ry + halfH },
            { x: rx + tileW, y: ry + tileH },
          ]);
          break;
        }
        case 'dolomite': {
          // IS 7422-3: Continuous bedded carbonate brickwork with slanted 65° dolomitic joints (leaning left)
          const halfH = 16 * s;
          const slant = 7.4 * s;
          addPolyline([
            { x: rx, y: ry + halfH },
            { x: rx + tileW, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx, y: ry + tileH },
            { x: rx + tileW, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + 18 * s, y: ry },
            { x: rx + 18 * s - slant, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 46 * s, y: ry },
            { x: rx + 46 * s - slant, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 32 * s, y: ry + halfH },
            { x: rx + 32 * s - slant, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + 4 * s, y: ry + halfH },
            { x: rx + 4 * s - slant, y: ry + tileH },
          ]);
          break;
        }
        case 'slate': {
          // IS 7422-4: Continuous parallel slaty cleavage lines with cross-slip ticks
          addPolyline([
            { x: rx, y: ry + 7 * s },
            { x: rx + tileW, y: ry + 7 * s },
          ]);
          addPolyline([
            { x: rx, y: ry + 17 * s },
            { x: rx + tileW, y: ry + 17 * s },
          ]);
          addPolyline([
            { x: rx, y: ry + 27 * s },
            { x: rx + tileW, y: ry + 27 * s },
          ]);
          addPolyline([
            { x: rx + 12 * s, y: ry + 7 * s },
            { x: rx + 16 * s, y: ry + 2.5 * s },
          ]);
          addPolyline([
            { x: rx + 34 * s, y: ry + 17 * s },
            { x: rx + 38 * s, y: ry + 12.5 * s },
          ]);
          addPolyline([
            { x: rx + 20 * s, y: ry + 27 * s },
            { x: rx + 24 * s, y: ry + 22.5 * s },
          ]);
          break;
        }
        case 'amphibolite': {
          // IS 7422-4: Hornblende 120°/60° diamond cleavage prisms & nematoblastic needles
          addDiamond(rx + 15 * s, ry + 12 * s, 7.5 * s, 4.5 * s, true);
          addDiamond(rx + 41 * s, ry + 31 * s, 7.5 * s, 4.5 * s, true);
          addPolyline([
            { x: rx + 34 * s, y: ry + 11 * s },
            { x: rx + 48 * s, y: ry + 11 * s },
          ]);
          addPolyline([
            { x: rx + 8 * s, y: ry + 31 * s },
            { x: rx + 22 * s, y: ry + 31 * s },
          ]);
          break;
        }
        case 'marble': {
          // IS 7422-4: Interlocking carbonate brickwork blocks with calcite twin-lamellae diagonals
          const halfH = 17 * s;
          addPolyline([
            { x: rx, y: ry + halfH },
            { x: rx + tileW, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx, y: ry + tileH },
            { x: rx + tileW, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + 14 * s, y: ry },
            { x: rx + 14 * s, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 42 * s, y: ry },
            { x: rx + 42 * s, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 28 * s, y: ry + halfH },
            { x: rx + 28 * s, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + tileW, y: ry + halfH },
            { x: rx + tileW, y: ry + tileH },
          ]);
          addPolyline([
            { x: rx + 21 * s, y: ry + halfH },
            { x: rx + 35 * s, y: ry },
          ]);
          addPolyline([
            { x: rx + 7 * s, y: ry + tileH },
            { x: rx + 21 * s, y: ry + halfH },
          ]);
          addPolyline([
            { x: rx + 35 * s, y: ry + tileH },
            { x: rx + 49 * s, y: ry + halfH },
          ]);
          break;
        }
        case 'migmatite': {
          // IS 7422-4: Ptygmatic folded leucosome S-waves, streak & granitic "+" symbol
          addWaveRow(rx + 6 * s, ry + 14 * s, 24 * s, 5.2 * s, 1);
          addWaveRow(rx + 26 * s, ry + 34 * s, 24 * s, 5.2 * s, 1);
          addPolyline([
            { x: rx + 4 * s, y: ry + 34 * s },
            { x: rx + 18 * s, y: ry + 34 * s },
          ]);
          addRotCross(rx + 44 * s, ry + 14 * s, 3.6 * Math.max(0.75, s));
          break;
        }
        case 'conglomerate': {
          // IS 7422-3: Rounded pebble/cobble clasts within sandy matrix stipple
          addEllipsePoly(rx + 15 * s, ry + 13 * s, 6.2 * Math.max(0.75, s), 4.2 * Math.max(0.75, s), 8);
          addEllipsePoly(rx + 42 * s, ry + 16 * s, 4.4 * Math.max(0.75, s), 3.2 * Math.max(0.75, s), 7);
          addEllipsePoly(rx + 35 * s, ry + 34 * s, 6.5 * Math.max(0.75, s), 4.3 * Math.max(0.75, s), 8);
          addEllipsePoly(rx + 12 * s, ry + 34 * s, 2.8 * Math.max(0.75, s), 2.8 * Math.max(0.75, s), 7);
          addDot(rx + 29 * s, ry + 11 * s);
          addDot(rx + 23 * s, ry + 26 * s);
          addDot(rx + 49 * s, ry + 32 * s);
          addDot(rx + 6 * s, ry + 24 * s);
          break;
        }
        case 'siltstone': {
          // IS 7422-3: Alternating short argillaceous dashes and fine sand dots
          addPolyline([
            { x: rx + 4 * s, y: ry + 8 * s },
            { x: rx + 16 * s, y: ry + 8 * s },
          ]);
          addDot(rx + 25 * s, ry + 8 * s);
          addPolyline([
            { x: rx + 33 * s, y: ry + 8 * s },
            { x: rx + 44 * s, y: ry + 8 * s },
          ]);
          addDot(rx + 10 * s, ry + 22 * s);
          addPolyline([
            { x: rx + 18 * s, y: ry + 22 * s },
            { x: rx + 30 * s, y: ry + 22 * s },
          ]);
          addDot(rx + 39 * s, ry + 22 * s);
          break;
        }
        case 'charnockite': {
          // IS 7422-4: Granulite-facies hypersthene crossed double-bar (#) & "+" mosaic
          const hs = Math.max(0.75, s);
          addHashMark(rx + 14 * s, ry + 14 * s, 4.5 * hs, 2.0 * hs);
          addHashMark(rx + 39 * s, ry + 31 * s, 4.5 * hs, 2.0 * hs);
          addRotCross(rx + 38 * s, ry + 12 * s, 3.6 * hs);
          addRotCross(rx + 14 * s, ry + 33 * s, 3.6 * hs);
          break;
        }
        case 'gabbro': {
          // IS 7422-2: Coarse mafic plutonic heavy "+" and crossed "×" pyroxene laths
          const hs = Math.max(0.75, s);
          addRotCross(rx + 13 * s, ry + 13 * s, 4.5 * hs);
          addRotCross(rx + 38 * s, ry + 33 * s, 4.5 * hs);
          addXMark(rx + 37 * s, ry + 12 * s, 4.0 * hs);
          addXMark(rx + 13 * s, ry + 33 * s, 4.0 * hs);
          break;
        }
        case 'serpentinite': {
          // IS 7422-4: Anastomosing mesh-textured serpentine sinusoidal vein loops + center specks
          addQuadLens(rx, ry + 10 * s, 26 * s, 5.2 * s);
          addQuadLens(rx + 26 * s, ry + 10 * s, 26 * s, 5.2 * s);
          addQuadLens(rx, ry + 29 * s, 26 * s, 5.2 * s);
          addQuadLens(rx + 26 * s, ry + 29 * s, 26 * s, 5.2 * s);
          addDot(rx + 13 * s, ry + 10 * s);
          addDot(rx + 39 * s, ry + 29 * s);
          break;
        }
        case 'sandstone':
        default: {
          // IS 7422-3: Uniform staggered quartz sand stipple dots (no dashes)
          addDot(rx + 6 * s, ry + 6 * s);
          addDot(rx + 20 * s, ry + 6 * s);
          addDot(rx + 34 * s, ry + 6 * s);
          addDot(rx + 13 * s, ry + 16 * s);
          addDot(rx + 27 * s, ry + 16 * s);
          addDot(rx + 6 * s, ry + 26 * s);
          addDot(rx + 20 * s, ry + 26 * s);
          addDot(rx + 34 * s, ry + 26 * s);
          break;
        }
      }
    }
  }

  let anchor2D: FieldPoint2D;
  if (insideCount > 0) {
    anchor2D = { x: sumX / insideCount, y: sumY / insideCount };
  } else {
    const src = polyPts.length >= 3 ? polyPts : pts;
    let ax = 0;
    let ay = 0;
    src.forEach((p) => {
      ax += p.x;
      ay += p.y;
    });
    anchor2D = { x: ax / src.length, y: ay / src.length };
  }

  return {
    polylines,
    dots,
    hollowDots,
    anchor2D,
    dotRadius: Math.max(0.95, Math.min(2.4, 1.3 * Math.min(1.4, s))),
    lineWidth: Math.max(0.85, Math.min(2.0, 1.18 * Math.min(1.35, s))),
  };
}

/**
 * Generates exact 3D-projectable alternating lithology band polygons, dashed bedding contact lines,
 * and per-band IS 7422 rock symbols strictly inside a painted stroke's canonical 2D region.
 */
export function buildCanonicalAlternatingLithologyBands2D(
  stroke: Pick<FieldLithologyStroke, 'points' | 'brushRadius' | 'isClosed' | 'polygon'>,
  rocks: { rockId: string; patId: string; density: number }[],
  bandWidthPx: number,
  angleDeg: number = -22
): AlternatingBandStrip2D[] {
  const pts = stroke.points || [];
  if (pts.length === 0 || rocks.length < 2) return [];

  const cappedRocks = rocks.slice(0, 3);
  const bandW = Math.max(8, Math.min(180, bandWidthPx || 24));
  const brushR = Math.max(10, stroke.brushRadius || 28);
  const strokeHalfW = Math.max(10, brushR * 0.85);
  const strokeHalfWSq = strokeHalfW * strokeHalfW;

  const isClosed = Boolean(
    stroke.isClosed ||
      (stroke.polygon && stroke.polygon.length >= 3) ||
      (pts.length >= 3 &&
        Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 48)
  );
  const polyPts =
    stroke.polygon && stroke.polygon.length >= 3 ? stroke.polygon : isClosed ? pts : [];
  const segs = buildSegments(pts, isClosed && polyPts === pts);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundSrc = polyPts.length >= 3 ? polyPts : pts;
  boundSrc.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  });
  minX -= strokeHalfW;
  minY -= strokeHalfW;
  maxX += strokeHalfW;
  maxY += strokeHalfW;

  const rotRad = (angleDeg * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const pivotX = 500;
  const pivotY = 500;

  const toLocal = (px: number, py: number): FieldPoint2D => {
    const dx = px - pivotX;
    const dy = py - pivotY;
    return {
      x: pivotX + dx * cosR + dy * sinR,
      y: pivotY - dx * sinR + dy * cosR,
    };
  };
  const toPanel = (lx: number, ly: number): FieldPoint2D => {
    const dx = lx - pivotX;
    const dy = ly - pivotY;
    return {
      x: pivotX + dx * cosR - dy * sinR,
      y: pivotY + dx * sinR + dy * cosR,
    };
  };

  const corners = [
    toLocal(minX, minY),
    toLocal(maxX, minY),
    toLocal(maxX, maxY),
    toLocal(minX, maxY),
  ];
  const lMinX = Math.min(...corners.map((c) => c.x));
  const lMaxX = Math.max(...corners.map((c) => c.x));
  const lMinY = Math.min(...corners.map((c) => c.y));
  const lMaxY = Math.max(...corners.map((c) => c.y));

  const isInsideStroke = (px: number, py: number): boolean => {
    if (polyPts.length >= 3 && pointInPolygon(px, py, polyPts)) return true;
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (
        px < sg.minX - strokeHalfW ||
        px > sg.maxX + strokeHalfW ||
        py < sg.minY - strokeHalfW ||
        py > sg.maxY + strokeHalfW
      ) {
        continue;
      }
      if (distToSegSq(px, py, sg) <= strokeHalfWSq) return true;
    }
    return false;
  };

  const nBands = cappedRocks.length;
  const firstBandIdx = Math.floor(lMinY / bandW);
  const lastBandIdx = Math.floor(lMaxY / bandW);

  // Guard against extreme strip count when bandW is tiny on a huge polygon
  const totalStrips = Math.max(1, lastBandIdx - firstBandIdx + 1);
  const stride = totalStrips > 48 ? Math.ceil(totalStrips / 48) : 1;
  const effBandW = bandW * stride;

  const stripsOut: AlternatingBandStrip2D[] = cappedRocks.map((rk, i) => ({
    rockId: rk.rockId,
    patId: rk.patId,
    bandIndex: i,
    fillPolys: [],
    dividerLines: [],
    glyphs: {
      polylines: [],
      dots: [],
      hollowDots: [],
      anchor2D: pts[Math.floor(pts.length / 2)] || { x: 500, y: 500 },
      dotRadius: 1.25,
      lineWidth: 1.05,
    },
  }));

  // Sample horizontally along each band to build clipped fill polygons & dashed bedding divider lines
  const xStep = Math.max(8, Math.min(18, (lMaxX - lMinX) / 48));
  const fStart = Math.floor(lMinY / effBandW);
  const fEnd = Math.floor(lMaxY / effBandW);

  for (let bi = fStart; bi <= fEnd; bi++) {
    const rockSlot = ((bi % nBands) + nBands) % nBands;
    const yTop = bi * effBandW;
    const yBot = (bi + 1) * effBandW;
    const yMid = (yTop + yBot) * 0.5;

    // Build contiguous horizontal runs where the band overlaps the painted stroke
    let curRun: { x: number; inside: boolean }[] = [];
    for (let lx = lMinX; lx <= lMaxX + xStep; lx += xStep) {
      const pTop = toPanel(lx, yTop);
      const pMid = toPanel(lx, yMid);
      const pBot = toPanel(lx, yBot);
      const inside = isInsideStroke(pMid.x, pMid.y) || isInsideStroke(pTop.x, pTop.y) || isInsideStroke(pBot.x, pBot.y);
      if (inside) {
        curRun.push({ x: lx, inside: true });
      } else if (curRun.length >= 2) {
        const xA = curRun[0].x;
        const xB = curRun[curRun.length - 1].x;
        stripsOut[rockSlot].fillPolys.push([
          toPanel(xA, yTop),
          toPanel(xB, yTop),
          toPanel(xB, yBot),
          toPanel(xA, yBot),
        ]);
        curRun = [];
      } else {
        curRun = [];
      }
    }
    if (curRun.length >= 2) {
      const xA = curRun[0].x;
      const xB = curRun[curRun.length - 1].x;
      stripsOut[rockSlot].fillPolys.push([
        toPanel(xA, yTop),
        toPanel(xB, yTop),
        toPanel(xB, yBot),
        toPanel(xA, yBot),
      ]);
    }

    // Build clipped dashed bedding contact line along yBot
    let divRun: FieldPoint2D[] = [];
    for (let lx = lMinX; lx <= lMaxX + xStep; lx += Math.max(8, xStep * 0.8)) {
      const pEdge = toPanel(lx, yBot);
      if (isInsideStroke(pEdge.x, pEdge.y)) {
        divRun.push(pEdge);
      } else if (divRun.length >= 2) {
        stripsOut[rockSlot].dividerLines.push(divRun);
        divRun = [];
      } else {
        divRun = [];
      }
    }
    if (divRun.length >= 2) {
      stripsOut[rockSlot].dividerLines.push(divRun);
    }
  }

  // Generate each rock's authentic IS 7422 glyphs clipped STRICTLY to its own band slots!
  cappedRocks.forEach((rk, rockSlot) => {
    const bandFilter = (px: number, py: number) => {
      const lp = toLocal(px, py);
      const bi = Math.floor(lp.y / effBandW);
      return ((bi % nBands) + nBands) % nBands === rockSlot;
    };
    stripsOut[rockSlot].glyphs = buildCanonicalLithologyGlyphs2D(
      stroke,
      rk.patId,
      rk.density,
      angleDeg,
      bandFilter
    );
  });

  return stripsOut;
}
