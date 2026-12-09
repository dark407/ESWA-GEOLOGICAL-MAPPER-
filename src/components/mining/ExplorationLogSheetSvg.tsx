import React from 'react';
import {
  MiningDrillHoleRecord,
  ExplorationMeterSplit,
  ExplorationGeologyNoteBlock,
  ExplorationLegendItem,
  ExplorationLegendGlyph,
} from '../../types/mining';
import {
  ExplorationSheetWindow,
  getEffectiveAssayColumns,
  getEffectiveLegendItems,
  getSplitAssayValue,
} from '../../engine/explorationLogReferencePreset';

interface ExplorationLogSheetSvgProps {
  hole: MiningDrillHoleRecord;
  sheet: ExplorationSheetWindow;
  selectedSplitId?: string | null;
  selectedNoteId?: string | null;
  onSelectSplit?: (split: ExplorationMeterSplit) => void;
  onSelectNote?: (note: ExplorationGeologyNoteBlock) => void;
  onSelectDepthRow?: (fromDepthM: number) => void;
  interactive?: boolean;
  className?: string;
}

const SHEET_W = 794;
const SHEET_H = 1123;
const GRID_LEFT = 52;
const GRID_TOP = 152;
const HEADER_H = 64;
const BODY_TOP = GRID_TOP + HEADER_H; // 216
const METERS_PER_SHEET = 10;
const METER_PX = 74; // 10m * 74px = 740px
const BODY_H = METERS_PER_SHEET * METER_PX; // 740
const BODY_BOTTOM = BODY_TOP + BODY_H; // 956

// ---------------------------------------------------------------------------
// TYPOGRAPHIC AUTO-FIT HELPERS (Guarantees text fits inside available box)
// ---------------------------------------------------------------------------

function fitFontSize(
  text: string,
  maxWidthPx: number,
  maxFontPx: number,
  minFontPx: number,
  charWidthRatio = 0.6
): number {
  const len = Math.max(1, text.trim().length);
  const available = Math.max(8, maxWidthPx);
  const computed = available / (len * charWidthRatio);
  return Number(Math.max(minFontPx, Math.min(maxFontPx, computed)).toFixed(2));
}

function wrapNoteLines(text: string, maxChars: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  const safeMax = Math.max(8, maxChars);
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > safeMax && current.length > 0) {
        lines.push(current);
        current = w;
      } else {
        current = current ? `${current} ${w}` : w;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function fitWrappedBlock(
  text: string,
  boxWidthPx: number,
  boxHeightPx: number,
  maxFontPx: number,
  minFontPx: number,
  charWidthRatio = 0.54
): { fontSize: number; lineHeight: number; lines: string[] } {
  const clean = text.trim();
  if (!clean) return { fontSize: maxFontPx, lineHeight: maxFontPx * 1.4, lines: [] };

  let best = {
    fontSize: minFontPx,
    lineHeight: minFontPx * 1.25,
    lines: wrapNoteLines(
      clean,
      Math.floor(boxWidthPx / (minFontPx * charWidthRatio))
    ),
  };

  for (let fs = maxFontPx; fs >= minFontPx - 0.01; fs -= 0.45) {
    const roundedFs = Number(Math.max(minFontPx, fs).toFixed(2));
    const maxChars = Math.max(10, Math.floor(boxWidthPx / (roundedFs * charWidthRatio)));
    const lines = wrapNoteLines(clean, maxChars);
    const lh = roundedFs * 1.32;
    const totalH = lines.length * lh;
    if (totalH <= Math.max(lh, boxHeightPx)) {
      return { fontSize: roundedFs, lineHeight: lh, lines };
    }
    best = { fontSize: roundedFs, lineHeight: lh, lines };
  }

  // Clamp overflow lines gracefully with ellipsis if text is massive
  const maxLinesFit = Math.max(1, Math.floor(boxHeightPx / best.lineHeight));
  if (best.lines.length > maxLinesFit) {
    const clipped = best.lines.slice(0, maxLinesFit);
    const lastIdx = clipped.length - 1;
    clipped[lastIdx] = `${clipped[lastIdx].slice(0, Math.max(3, clipped[lastIdx].length - 2))}…`;
    best.lines = clipped;
  }
  return best;
}

function formatAssayNumber(val?: number | null): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (val === 0) return '0.00';
  if (Math.abs(val) >= 100) return val.toFixed(0);
  if (Math.abs(val) >= 10) return val.toFixed(1);
  return val.toFixed(2);
}

// Render any legend glyph cleanly inside a given bounding box (used in both Top Legend & Pictorial Log)
function renderLegendGlyphIcon(
  glyph: ExplorationLegendGlyph,
  x: number,
  y: number,
  w: number,
  h: number,
  uid: string,
  colorHex?: string
): React.ReactNode {
  const strokeColor = colorHex || '#0f172a';
  const cy = y + h / 2;
  const cx = x + w / 2;

  switch (glyph) {
    case 'BEDDING':
      return <line x1={x} y1={cy} x2={x + w} y2={cy} stroke={strokeColor} strokeWidth="1.5" />;
    case 'CLEAVAGE':
      return (
        <path
          d={`M ${x + w * 0.3} ${cy - 3} L ${x + w * 0.3} ${cy + 2} L ${x + w * 0.85} ${cy + 2} L ${x + w * 0.85} ${cy - 3}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.3"
        />
      );
    case 'FOLIATION':
      return (
        <path
          d={`M ${x + w * 0.15} ${cy} L ${x + w * 0.65} ${cy} M ${x + w * 0.65} ${cy - 4} L ${x + w * 0.65} ${cy + 4}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.4"
        />
      );
    case 'FAULT_SHEAR':
      return (
        <g>
          <path
            d={`M ${x} ${cy - 2} Q ${x + w * 0.25} ${cy - 6} ${x + w * 0.5} ${cy - 2} T ${x + w} ${cy - 2}`}
            fill="none"
            stroke={colorHex || '#dc2626'}
            strokeWidth="1.6"
          />
          <path
            d={`M ${x} ${cy + 2} Q ${x + w * 0.25} ${cy - 2} ${x + w * 0.5} ${cy + 2} T ${x + w} ${cy + 2}`}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.1"
          />
        </g>
      );
    case 'BRECCIA':
      return (
        <g stroke="#334155" strokeWidth="0.85" fill="none">
          <polygon points={`${x + 2},${y + h - 1} ${x + 6},${y + 1} ${x + 10},${y + h - 1}`} />
          <polygon points={`${x + 13},${y + h - 1} ${x + 17},${y + 2} ${x + 21},${y + h - 1}`} />
          <polygon points={`${x + 24},${y + h - 1} ${x + 28},${y + 1} ${x + 32},${y + h - 1}`} />
        </g>
      );
    case 'BROKEN_CORE':
      return (
        <rect
          x={x}
          y={y + 1}
          width={w}
          height={Math.max(6, h - 2)}
          fill={`url(#${uid}-broken)`}
          stroke="#94a3b8"
          strokeWidth="0.7"
        />
      );
    case 'DISSEMINATED':
      return (
        <rect
          x={x}
          y={y + 1}
          width={w}
          height={Math.max(6, h - 2)}
          fill={`url(#${uid}-stipple)`}
          stroke="#0f172a"
          strokeWidth="0.95"
        />
      );
    case 'MASSIVE':
      return (
        <rect
          x={x}
          y={y + 1}
          width={w}
          height={Math.max(6, h - 2)}
          fill={colorHex || '#111111'}
        />
      );
    case 'PERVASIVE_ALTERATION':
      return (
        <rect
          x={x}
          y={y + 1}
          width={w}
          height={Math.max(6, h - 2)}
          fill={`url(#${uid}-pervasive)`}
          stroke={colorHex || '#166534'}
          strokeWidth="0.95"
        />
      );
    case 'NARROW_VEIN':
      return (
        <path
          d={`M ${x + 1} ${cy - 3} L ${x + w * 0.35} ${cy + 3} L ${x + w * 0.6} ${cy - 3} L ${x + w - 1} ${cy + 3}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.4"
        />
      );
    case 'VISIBLE_GOLD':
    case 'STAR_MINERAL':
      return (
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fontSize={Math.min(13, h + 2)}
          fontWeight="900"
          fill={colorHex || '#111111'}
        >
          ✳
        </text>
      );
    case 'INCREASE_ALTERATION':
      return (
        <path
          d={`M ${x + 2} ${cy} L ${x + w - 4} ${cy} M ${x + w - 9} ${cy - 3.5} L ${x + w - 3} ${cy} L ${x + w - 9} ${cy + 3.5}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.3"
        />
      );
    case 'STOCKWORK':
      return (
        <g stroke={strokeColor} strokeWidth="1.15" fill="none">
          <line x1={x + 2} y1={y + 1} x2={x + w - 4} y2={y + h - 1} />
          <line x1={x + 4} y1={y + h - 1} x2={x + w - 2} y2={y + 1} />
          <line x1={x + w * 0.5} y1={y + 1} x2={x + w * 0.5} y2={y + h - 1} />
        </g>
      );
    case 'BANDED_LAYER':
      return (
        <g stroke={strokeColor} strokeWidth="1.2">
          <line x1={x} y1={cy - 2.5} x2={x + w} y2={cy - 2.5} />
          <line x1={x} y1={cy + 2.5} x2={x + w} y2={cy + 2.5} strokeDasharray="3 2" />
        </g>
      );
    case 'COLOR_SWATCH':
      return (
        <rect
          x={x}
          y={y + 1}
          width={w}
          height={Math.max(6, h - 2)}
          fill={colorHex || '#fde047'}
          stroke="#0f172a"
          strokeWidth="0.9"
        />
      );
    case 'NODULE_BLEB':
      return (
        <g fill={colorHex || '#b45309'} stroke="#0f172a" strokeWidth="0.7">
          <ellipse cx={x + w * 0.28} cy={cy} rx="4" ry="3" />
          <ellipse cx={x + w * 0.7} cy={cy} rx="5" ry="3.2" />
        </g>
      );
  }
}

export const ExplorationLogSheetSvg: React.FC<ExplorationLogSheetSvgProps> = ({
  hole,
  sheet,
  selectedSplitId,
  selectedNoteId,
  onSelectSplit,
  onSelectNote,
  onSelectDepthRow,
  interactive = false,
  className = '',
}) => {
  const { startDepthM, endDepthM, splits, noteBlocks } = sheet;
  const uid = `exp-${hole.id.replace(/[^a-zA-Z0-9]/g, '')}-${sheet.sheetNumber}`;

  const assayColumns = getEffectiveAssayColumns(hole);
  const legendItems = getEffectiveLegendItems(hole);
  const leftLegend = legendItems.filter((l) => l.column === 'LEFT');
  const rightLegend = legendItems.filter((l) => l.column === 'RIGHT');

  // Dynamically budget ASSAY RESULTS width (90px for <=3 cols, 108px for 4 cols, 125px for 5-6 cols)
  const assayTotalW =
    assayColumns.length <= 3 ? 90 : assayColumns.length === 4 ? 108 : 126;
  const assayStart = 158;
  const assayEnd = assayStart + assayTotalW; // 248..284
  const lithStart = assayEnd;
  const lithEnd = lithStart + 38;
  const minAltStart = lithEnd;
  const minAltEnd = minAltStart + 38;
  const sulphideStart = minAltEnd;
  const sulphideEnd = sulphideStart + 80;
  const notesStart = sulphideEnd;
  const notesEnd = 714;
  const summaryStart = 714;
  const summaryEnd = 746;

  const COL = {
    depth: [52, 78] as const,
    rec: [78, 102] as const,
    rqd: [102, 126] as const,
    sample: [126, 158] as const,
    assayStart,
    assayEnd,
    assayColW: assayTotalW / Math.max(1, assayColumns.length),
    lith: [lithStart, lithEnd] as const,
    minAlt: [minAltStart, minAltEnd] as const,
    sulphide: [sulphideStart, sulphideEnd] as const,
    notes: [notesStart, notesEnd] as const,
    summary: [summaryStart, summaryEnd] as const,
  };

  const yForDepth = (depthM: number) =>
    BODY_TOP + Math.max(0, Math.min(METERS_PER_SHEET, depthM - startDepthM)) * METER_PX;

  // Build stepped sulphide polygon + polyline across 10m sheet
  const sulphidePoints: { x: number; y: number }[] = [];
  const xZero = COL.sulphide[0];
  const sulphideWidth = COL.sulphide[1] - COL.sulphide[0];

  const sortedSplits = [...splits].sort((a, b) => a.fromDepthM - b.fromDepthM);
  sortedSplits.forEach((sp) => {
    const d1 = Math.max(startDepthM, sp.fromDepthM);
    const d2 = Math.min(endDepthM, sp.toDepthM);
    if (d2 <= d1) return;
    const y1 = yForDepth(d1);
    const y2 = yForDepth(d2);
    if (sp.totalSulphidePercent !== null && sp.totalSulphidePercent !== undefined) {
      const clamped = Math.max(0, Math.min(40, sp.totalSulphidePercent));
      const xVal = xZero + (clamped / 40) * sulphideWidth;
      sulphidePoints.push({ x: xVal, y: y1 }, { x: xVal, y: y2 });
    }
  });

  const sulphidePolylineStr =
    sulphidePoints.length > 0
      ? sulphidePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
      : '';

  const sulphidePolygonStr =
    sulphidePoints.length > 0
      ? `${xZero},${sulphidePoints[0].y.toFixed(1)} ${sulphidePolylineStr} ${xZero},${sulphidePoints[sulphidePoints.length - 1].y.toFixed(1)}`
      : '';

  // Group Core Recovery Spans (consecutive rows with equal label)
  const recoverySpans: { fromM: number; toM: number; label: string }[] = [];
  for (let i = 0; i < METERS_PER_SHEET; i++) {
    const m = startDepthM + i;
    const sp = sortedSplits.find((s) => m >= s.fromDepthM && m < s.toDepthM);
    if (!sp || sp.coreRecoveryPercent === null || sp.coreRecoveryPercent === undefined) continue;
    const label = `${Math.round(sp.coreRecoveryPercent)}`;
    const prev = recoverySpans[recoverySpans.length - 1];
    if (prev && prev.label === label && Math.abs(prev.toM - m) < 0.05 && prev.toM - prev.fromM < 2) {
      prev.toM = m + 1;
    } else {
      recoverySpans.push({ fromM: m, toM: m + 1, label });
    }
  }

  // Group consecutive identical vertical MIN ALT labels so long words span smoothly across multiple meters
  const minAltSpans: { fromM: number; toM: number; text: string }[] = [];
  for (let i = 0; i < METERS_PER_SHEET; i++) {
    const m = startDepthM + i;
    const sp = sortedSplits.find((s) => m >= s.fromDepthM && m < s.toDepthM);
    const txt = (sp?.minAltText || '').trim();
    if (!txt) continue;
    const prev = minAltSpans[minAltSpans.length - 1];
    if (prev && prev.text === txt && Math.abs(prev.toM - m) < 0.05) {
      prev.toM = m + 1;
    } else {
      minAltSpans.push({ fromM: m, toM: m + 1, text: txt });
    }
  }

  // Fit calculations for Top Banner & Metadata box
  const orgTitle = (hole.organizationName || hole.miningCompany || 'EXPLORATION PTY LTD').toUpperCase();
  const orgFontSize = fitFontSize(orgTitle, 355, 16.5, 9.5, 0.62);
  const holeNoFontSize = fitFontSize(hole.holeId, 174, 14, 8.5, 0.65);

  const projectVal = `: ${hole.projectName || hole.targetOreZone || '—'}`;
  const prospectVal = `: ${hole.prospectName || '—'}`;
  const dateVal = `: ${hole.sheetLogDate || hole.startDate || '—'}`;
  const loggedByVal = `: ${hole.loggedBy || '—'}`;

  // Legend dynamic layout spacing inside y=50..146
  const maxLegendRows = Math.max(leftLegend.length, rightLegend.length, 6);
  const legendTopY = 54;
  const legendStepY = Math.min(15.2, 91 / maxLegendRows);
  const legendIconH = Math.min(10.5, Math.max(7, legendStepY - 3.5));

  return (
    <svg
      viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}
      className={`w-full h-auto bg-white select-none block ${className}`}
      style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
    >
      <defs>
        <pattern id={`${uid}-broken`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0,6 L6,0 M0,0 L6,6" stroke="#334155" strokeWidth="0.8" />
        </pattern>
        <pattern id={`${uid}-pervasive`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0,6 L6,0" stroke="#166534" strokeWidth="0.9" />
        </pattern>
        <pattern id={`${uid}-stipple`} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" fill="#111111" />
          <circle cx="5" cy="5" r="0.8" fill="#111111" />
        </pattern>
        {/* Strict Clips for Box Boundaries */}
        <clipPath id={`${uid}-clip-org`}>
          <rect x={GRID_LEFT} y="14" width="366" height="34" />
        </clipPath>
        <clipPath id={`${uid}-clip-meta`}>
          <rect x="498" y="70" width="246" height="72" />
        </clipPath>
        <clipPath id={`${uid}-clip-notes`}>
          <rect x={COL.notes[0]} y={BODY_TOP} width={COL.notes[1] - COL.notes[0]} height={BODY_H} />
        </clipPath>
        <clipPath id={`${uid}-clip-remarks`}>
          <rect x={GRID_LEFT + 68} y={BODY_BOTTOM + 2} width={COL.summary[1] - GRID_LEFT - 72} height="48" />
        </clipPath>
        {noteBlocks.map((block) => {
          const cy1 = yForDepth(Math.max(startDepthM, block.fromDepthM));
          const cy2 = yForDepth(Math.min(endDepthM, block.toDepthM));
          return (
            <clipPath key={`clip-nb-${block.id}`} id={`${uid}-clip-nb-${block.id}`}>
              <rect
                x={COL.notes[0]}
                y={cy1}
                width={COL.notes[1] - COL.notes[0]}
                height={Math.max(16, cy2 - cy1)}
              />
            </clipPath>
          );
        })}
      </defs>

      {/* Crisp Paper Backdrop */}
      <rect x="0" y="0" width={SHEET_W} height={SHEET_H} fill="#ffffff" />

      {/* ================================================================= */}
      {/* TOP HEADER BLOCK (Auto-fitted inside boxes)                       */}
      {/* ================================================================= */}
      <g clipPath={`url(#${uid}-clip-org)`}>
        <text
          x={GRID_LEFT + 6}
          y="39"
          fill="#1e293b"
          fontSize={orgFontSize}
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.5"
        >
          {orgTitle}
        </text>
      </g>

      <text x="424" y="40" fill="#0f172a" fontSize="14.5" fontWeight="900" fontFamily="sans-serif">
        DRILL HOLE No
      </text>
      <line x1="564" y1="42" x2="746" y2="42" stroke="#0f172a" strokeWidth="1.2" />
      <text
        x="655"
        y="38"
        textAnchor="middle"
        fill="#0f172a"
        fontSize={holeNoFontSize}
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
      >
        {hole.holeId}
      </text>

      <text x="424" y="61" fill="#0f172a" fontSize="11.5" fontWeight="800" fontFamily="sans-serif">
        SHEET
      </text>
      <line x1="472" y1="62" x2="578" y2="62" stroke="#0f172a" strokeWidth="1" />
      <text
        x="525"
        y="59"
        textAnchor="middle"
        fill="#0f172a"
        fontSize={fitFontSize(String(sheet.sheetNumber), 96, 12, 8.5)}
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
      >
        {sheet.sheetNumber}
      </text>
      <text x="584" y="61" fill="#0f172a" fontSize="11.5" fontWeight="800" fontFamily="sans-serif">
        OF
      </text>
      <line x1="606" y1="62" x2="746" y2="62" stroke="#0f172a" strokeWidth="1" />
      <text
        x="676"
        y="59"
        textAnchor="middle"
        fill="#0f172a"
        fontSize={fitFontSize(String(sheet.totalSheets), 124, 12, 8.5)}
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
      >
        {sheet.totalSheets}
      </text>

      {/* Right Metadata Box */}
      <rect x="424" y="70" width="322" height="72" fill="#ffffff" stroke="#0f172a" strokeWidth="1.3" />
      <line x1="424" y1="88" x2="746" y2="88" stroke="#0f172a" strokeWidth="0.9" />
      <line x1="424" y1="106" x2="746" y2="106" stroke="#0f172a" strokeWidth="0.9" />
      <line x1="424" y1="124" x2="746" y2="124" stroke="#0f172a" strokeWidth="0.9" />

      <g fill="#0f172a" fontSize="10.2" fontWeight="800" fontFamily="sans-serif">
        <text x="430" y="83">PROJECT</text>
        <text x="430" y="101">PROSPECT</text>
        <text x="430" y="119">DATE</text>
        <text x="430" y="137">LOGGED BY</text>
      </g>

      <g clipPath={`url(#${uid}-clip-meta)`} fill="#0f172a" fontWeight="700" fontFamily="'IBM Plex Mono', monospace">
        <text x="502" y="83" fontSize={fitFontSize(projectVal, 238, 10.2, 6.8, 0.58)}>
          {projectVal}
        </text>
        <text x="502" y="101" fontSize={fitFontSize(prospectVal, 238, 10.2, 6.8, 0.58)}>
          {prospectVal}
        </text>
        <text x="502" y="119" fontSize={fitFontSize(dateVal, 238, 10.2, 6.8, 0.58)}>
          {dateVal}
        </text>
        <text x="502" y="137" fontSize={fitFontSize(loggedByVal, 238, 10.2, 6.8, 0.58)}>
          {loggedByVal}
        </text>
      </g>

      {/* ================================================================= */}
      {/* DYNAMIC TWO-COLUMN MINERAL EXPLORATION LEGEND (Auto-fitted)       */}
      {/* ================================================================= */}
      <g fontFamily="sans-serif" fontWeight="600" fill="#0f172a">
        {leftLegend.map((item, idx) => {
          const rowY = legendTopY + idx * legendStepY;
          const labelFont = fitFontSize(item.label, 118, 9.8, 6.5, 0.56);
          return (
            <g key={`leg-l-${item.id}-${idx}`}>
              {renderLegendGlyphIcon(item.glyph, 66, rowY, 38, legendIconH, uid, item.colorHex)}
              <text x="112" y={rowY + legendIconH * 0.8} fontSize={labelFont}>
                {item.label}
              </text>
            </g>
          );
        })}

        {rightLegend.map((item, idx) => {
          const rowY = legendTopY + idx * legendStepY;
          const labelFont = fitFontSize(item.label, 128, 9.8, 6.5, 0.56);
          return (
            <g key={`leg-r-${item.id}-${idx}`}>
              {renderLegendGlyphIcon(item.glyph, 240, rowY, 36, legendIconH, uid, item.colorHex)}
              <text x="284" y={rowY + legendIconH * 0.8} fontSize={labelFont}>
                {item.label}
              </text>
            </g>
          );
        })}
      </g>

      {/* ================================================================= */}
      {/* LEFT OUTER SCALE LABEL ("VERTICAL SCALE 1 : 100")                 */}
      {/* ================================================================= */}
      <text
        x="24"
        y="640"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="11.5"
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
        letterSpacing="3"
        transform="rotate(-90 24 640)"
      >
        VERTICAL SCALE 1 : 100
      </text>

      {/* ================================================================= */}
      {/* MAIN 1:100 MATRIX FRAME & HEADER                                  */}
      {/* ================================================================= */}
      <rect
        x={GRID_LEFT}
        y={GRID_TOP}
        width={COL.summary[1] - GRID_LEFT}
        height={HEADER_H + BODY_H}
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="1.5"
      />
      <line x1={GRID_LEFT} y1={BODY_TOP} x2={COL.summary[1]} y2={BODY_TOP} stroke="#0f172a" strokeWidth="1.4" />

      {/* Main Vertical Column Lines */}
      {[
        COL.depth[1],
        COL.rec[1],
        COL.rqd[1],
        COL.sample[1],
        COL.assayEnd,
        COL.minAlt[1],
        COL.sulphide[1],
        COL.notes[1],
      ].map((xLine) => (
        <line
          key={`col-full-${xLine}`}
          x1={xLine}
          y1={GRID_TOP}
          x2={xLine}
          y2={BODY_BOTTOM}
          stroke="#0f172a"
          strokeWidth="1.15"
        />
      ))}

      {/* Dynamic ASSAY RESULTS Sub-Columns */}
      <line x1={COL.assayStart} y1={GRID_TOP + 34} x2={COL.assayEnd} y2={GRID_TOP + 34} stroke="#0f172a" strokeWidth="0.9" />
      {assayColumns.map((col, idx) => {
        if (idx === 0) return null;
        const xDiv = COL.assayStart + idx * COL.assayColW;
        return (
          <line
            key={`assay-div-${col.key}-${idx}`}
            x1={xDiv}
            y1={GRID_TOP + 34}
            x2={xDiv}
            y2={BODY_BOTTOM}
            stroke="#475569"
            strokeWidth="0.8"
          />
        );
      })}

      {/* PICTORIAL LOG Sub-Columns */}
      <line x1={COL.lith[0]} y1={GRID_TOP + 22} x2={COL.minAlt[1]} y2={GRID_TOP + 22} stroke="#0f172a" strokeWidth="0.9" />
      <line x1={COL.lith[1]} y1={GRID_TOP + 22} x2={COL.lith[1]} y2={BODY_BOTTOM} stroke="#0f172a" strokeWidth="0.95" />

      {/* SAMPLE PREFIX horizontal divider */}
      <line x1={COL.rqd[1]} y1={GRID_TOP + 38} x2={COL.sample[1]} y2={GRID_TOP + 38} stroke="#0f172a" strokeWidth="0.9" />

      {/* MATRIX COLUMN HEADERS (Strictly Auto-Fitted inside Boxes) */}
      <g fill="#0f172a" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">
        <text
          x={(COL.depth[0] + COL.depth[1]) / 2 + 2.5}
          y={GRID_TOP + HEADER_H / 2}
          fontSize={fitFontSize('HOLE DEPTH 1:100', HEADER_H - 8, 6.8, 5.2, 0.56)}
          transform={`rotate(-90 ${(COL.depth[0] + COL.depth[1]) / 2 + 2.5} ${GRID_TOP + HEADER_H / 2})`}
        >
          HOLE DEPTH 1:100
        </text>
        <text
          x={(COL.rec[0] + COL.rec[1]) / 2 + 2.5}
          y={GRID_TOP + HEADER_H / 2}
          fontSize={fitFontSize('CORE RECOVERY', HEADER_H - 8, 6.8, 5.4, 0.56)}
          transform={`rotate(-90 ${(COL.rec[0] + COL.rec[1]) / 2 + 2.5} ${GRID_TOP + HEADER_H / 2})`}
        >
          CORE RECOVERY
        </text>
        <text
          x={(COL.rqd[0] + COL.rqd[1]) / 2 + 2.5}
          y={GRID_TOP + HEADER_H / 2}
          fontSize={fitFontSize('CORE QUALITY RQD', HEADER_H - 8, 6.4, 5.1, 0.56)}
          transform={`rotate(-90 ${(COL.rqd[0] + COL.rqd[1]) / 2 + 2.5} ${GRID_TOP + HEADER_H / 2})`}
        >
          CORE QUALITY RQD
        </text>

        <text
          x={(COL.sample[0] + COL.sample[1]) / 2 + 2}
          y={GRID_TOP + 19}
          fontSize={fitFontSize('SAMPLE', 32, 6.8, 5.2, 0.56)}
          transform={`rotate(-90 ${(COL.sample[0] + COL.sample[1]) / 2 + 2} ${GRID_TOP + 19})`}
        >
          SAMPLE
        </text>
        <text x={(COL.sample[0] + COL.sample[1]) / 2} y={GRID_TOP + 48} fontSize="6.2">
          PREFIX
        </text>
        <text
          x={(COL.sample[0] + COL.sample[1]) / 2}
          y={GRID_TOP + 59}
          fontSize={fitFontSize(hole.samplePrefix || '—', 28, 8.5, 5.4, 0.6)}
          fontFamily="'IBM Plex Mono', monospace"
        >
          {hole.samplePrefix || '—'}
        </text>

        {/* ASSAY RESULTS HEADER + CHOSEN ELEMENT COLUMNS */}
        <text
          x={(COL.assayStart + COL.assayEnd) / 2}
          y={GRID_TOP + 14}
          fontSize={fitFontSize('ASSAY RESULTS', assayTotalW - 6, 8.5, 6.5, 0.58)}
        >
          ASSAY RESULTS
        </text>
        <text
          x={(COL.assayStart + COL.assayEnd) / 2}
          y={GRID_TOP + 26}
          fontSize={fitFontSize(hole.assayHeaderUnit || 'P.P.M.', assayTotalW - 6, 8.2, 6.0, 0.58)}
        >
          {hole.assayHeaderUnit || 'P.P.M.'}
        </text>

        {assayColumns.map((col, idx) => {
          const cx = COL.assayStart + (idx + 0.5) * COL.assayColW;
          const cellMaxW = COL.assayColW - 3;
          return (
            <g key={`assay-hdr-${col.key}-${idx}`}>
              {col.subLabel && (
                <text
                  x={cx}
                  y={GRID_TOP + 44}
                  fontSize={fitFontSize(col.subLabel, cellMaxW, 6.8, 4.8, 0.6)}
                >
                  {col.subLabel}
                </text>
              )}
              <text
                x={cx}
                y={col.subLabel ? GRID_TOP + 57 : GRID_TOP + 52}
                fontSize={fitFontSize(col.label, cellMaxW, 8.6, 5.4, 0.6)}
              >
                {col.label}
              </text>
            </g>
          );
        })}

        {/* PICTORIAL LOG */}
        <text x={(COL.lith[0] + COL.minAlt[1]) / 2} y={GRID_TOP + 15} fontSize="8.2">
          PICTORIAL LOG
        </text>
        <text x={(COL.lith[0] + COL.lith[1]) / 2} y={GRID_TOP + 40} fontSize="7.4">
          LITH
        </text>
        <text x={(COL.lith[0] + COL.lith[1]) / 2} y={GRID_TOP + 52} fontSize="7.4">
          STRUC
        </text>
        <text x={(COL.minAlt[0] + COL.minAlt[1]) / 2} y={GRID_TOP + 40} fontSize="7.4">
          MIN
        </text>
        <text x={(COL.minAlt[0] + COL.minAlt[1]) / 2} y={GRID_TOP + 52} fontSize="7.4">
          ALT
        </text>

        {/* GRAPHIC LOG: TOTAL SULPHIDE % */}
        <text x={(COL.sulphide[0] + COL.sulphide[1]) / 2} y={GRID_TOP + 15} fontSize="8.2">
          GRAPHIC LOG
        </text>
        <text x={(COL.sulphide[0] + COL.sulphide[1]) / 2 - 5} y={GRID_TOP + 29} fontSize="6.6">
          TOTAL
        </text>
        <text x={(COL.sulphide[0] + COL.sulphide[1]) / 2 - 4} y={GRID_TOP + 39} fontSize="6.6">
          SULPHIDE
        </text>
        <text x={COL.sulphide[1] - 10} y={GRID_TOP + 35} fontSize="9.2">
          %
        </text>
        {[10, 20, 30, 40].map((tickVal, idx) => {
          const tx = COL.sulphide[0] + (idx + 1) * 20;
          return (
            <g key={`sul-tick-hdr-${tickVal}`}>
              <text
                x={tickVal === 40 ? tx - 7 : tx - 1}
                y={GRID_TOP + 57}
                fontSize="7.2"
                fontFamily="'IBM Plex Mono', monospace"
              >
                {tickVal}
              </text>
              {tickVal < 40 && (
                <line
                  x1={tx}
                  y1={BODY_TOP}
                  x2={tx}
                  y2={BODY_BOTTOM}
                  stroke="#94a3b8"
                  strokeWidth="0.6"
                />
              )}
            </g>
          );
        })}

        {/* GEOLOGY NOTES */}
        <text x={(COL.notes[0] + COL.notes[1]) / 2} y={GRID_TOP + 25} fontSize="9">
          GEOLOGY
        </text>
        <text x={(COL.notes[0] + COL.notes[1]) / 2} y={GRID_TOP + 46} fontSize="9">
          NOTES
        </text>

        {/* SUMMARY LOG */}
        <text
          x={(COL.summary[0] + COL.summary[1]) / 2 + 2.5}
          y={GRID_TOP + HEADER_H / 2}
          fontSize={fitFontSize('SUMMARY LOG', HEADER_H - 8, 7.6, 5.6, 0.56)}
          transform={`rotate(-90 ${(COL.summary[0] + COL.summary[1]) / 2 + 2.5} ${GRID_TOP + HEADER_H / 2})`}
        >
          SUMMARY LOG
        </text>
      </g>

      {/* ================================================================= */}
      {/* PER-METER MATRIX DATA LAYER (Auto-Fitted Cell Typography)         */}
      {/* ================================================================= */}
      {Array.from({ length: METERS_PER_SHEET }).map((_, idx) => {
        const mFrom = startDepthM + idx;
        const yRow = BODY_TOP + idx * METER_PX;
        const split = sortedSplits.find((s) => mFrom >= s.fromDepthM && mFrom < s.toDepthM);
        const isSelected = Boolean(split && selectedSplitId && split.id === selectedSplitId);
        const rqdStr =
          split?.rqdPercent !== null && split?.rqdPercent !== undefined
            ? String(Math.round(split.rqdPercent))
            : '';

        return (
          <g
            key={`row-${mFrom}`}
            className={interactive ? 'cursor-pointer' : undefined}
            onClick={() => {
              if (!interactive) return;
              if (split && onSelectSplit) onSelectSplit(split);
              else if (onSelectDepthRow) onSelectDepthRow(mFrom);
            }}
          >
            {interactive && (
              <rect
                x={GRID_LEFT}
                y={yRow}
                width={COL.summary[1] - GRID_LEFT}
                height={METER_PX}
                fill={isSelected ? 'rgba(245, 158, 11, 0.14)' : 'transparent'}
                stroke={isSelected ? '#d97706' : 'none'}
                strokeWidth={isSelected ? '1.2' : '0'}
              />
            )}

            {/* Meter Scale Tick Left */}
            <line x1={GRID_LEFT - 8} y1={yRow} x2={GRID_LEFT} y2={yRow} stroke="#0f172a" strokeWidth="1" />
            <text
              x={GRID_LEFT - 11}
              y={yRow + 4}
              textAnchor="end"
              fill="#0f172a"
              fontSize={fitFontSize(String(mFrom), 32, 10.5, 7.5, 0.6)}
              fontWeight="700"
              fontFamily="'IBM Plex Mono', monospace"
            >
              {mFrom}
            </text>

            {/* Horizontal Row Rulings */}
            {idx > 0 && (
              <>
                <line x1={COL.rqd[0]} y1={yRow} x2={COL.assayEnd} y2={yRow} stroke="#cbd5e1" strokeWidth="0.7" />
                <line x1={COL.lith[0]} y1={yRow} x2={COL.sulphide[1]} y2={yRow} stroke="#e2e8f0" strokeWidth="0.5" />
                <line x1={COL.summary[0]} y1={yRow} x2={COL.summary[1]} y2={yRow} stroke="#e2e8f0" strokeWidth="0.5" />
              </>
            )}

            {/* RQD Value Auto-Fitted */}
            {rqdStr && (
              <text
                x={(COL.rqd[0] + COL.rqd[1]) / 2}
                y={yRow + 24}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={fitFontSize(rqdStr, 20, 10.2, 6.5, 0.6)}
                fontWeight="700"
                fontFamily="'IBM Plex Mono', monospace"
              >
                {rqdStr}
              </text>
            )}

            {/* Sample Number Auto-Fitted */}
            {split?.sampleNo && (
              <text
                x={(COL.sample[0] + COL.sample[1]) / 2}
                y={yRow + 24}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={fitFontSize(split.sampleNo, 28, 10.2, 5.8, 0.6)}
                fontWeight="700"
                fontFamily="'IBM Plex Mono', monospace"
              >
                {split.sampleNo}
              </text>
            )}

            {/* Dynamic Assay Columns Values (Auto-Fitted per column width) */}
            {split && (
              <g textAnchor="middle" fill="#0f172a" fontWeight="600" fontFamily="'IBM Plex Mono', monospace">
                {assayColumns.map((col, cIdx) => {
                  const cx = COL.assayStart + (cIdx + 0.5) * COL.assayColW;
                  const valText = formatAssayNumber(getSplitAssayValue(split, col.key));
                  return (
                    <text
                      key={`${split.id}-ass-${col.key}`}
                      x={cx}
                      y={yRow + 24}
                      fontSize={fitFontSize(valText, COL.assayColW - 3.5, 9.0, 5.2, 0.6)}
                    >
                      {valText}
                    </text>
                  );
                })}
              </g>
            )}

            {/* PICTORIAL LOG: MIN ALT Shading, Hatching & Symbols */}
            {split && (
              <g>
                {split.minAltColorHex && (
                  <rect
                    x={COL.minAlt[0] + 0.5}
                    y={yRow}
                    width={COL.minAlt[1] - COL.minAlt[0] - 1}
                    height={METER_PX}
                    fill={split.minAltColorHex}
                    fillOpacity="0.82"
                  />
                )}
                {split.minAltSymbols.includes('PERVASIVE_ALTERATION') && (
                  <rect
                    x={COL.minAlt[0] + 2}
                    y={yRow}
                    width={COL.minAlt[1] - COL.minAlt[0] - 4}
                    height={METER_PX}
                    fill={`url(#${uid}-pervasive)`}
                    fillOpacity="0.65"
                  />
                )}
                {split.minAltSymbols.includes('DISSEMINATED') && (
                  <rect
                    x={COL.minAlt[0] + 4}
                    y={yRow + 3}
                    width={10}
                    height={METER_PX - 6}
                    fill={`url(#${uid}-stipple)`}
                  />
                )}
                {split.minAltSymbols.includes('MASSIVE') && (
                  <rect
                    x={COL.minAlt[0] + 3}
                    y={yRow + 8}
                    width={12}
                    height={14}
                    rx="2"
                    fill="#111111"
                  />
                )}
                {split.minAltSymbols.includes('NARROW_VEIN') && (
                  <path
                    d={`M ${COL.minAlt[0] + 4} ${yRow + 8} L ${COL.minAlt[1] - 6} ${yRow + 18} L ${COL.minAlt[0] + 6} ${yRow + 27} L ${COL.minAlt[1] - 4} ${yRow + 35}`}
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="1.4"
                  />
                )}
                {(split.minAltSymbols.includes('VISIBLE_GOLD') ||
                  split.minAltSymbols.includes('SPODUMENE_LATH')) && (
                  <text
                    x={COL.minAlt[1] - 8}
                    y={yRow + 16}
                    fontSize="13"
                    fontWeight="900"
                    fill="#b45309"
                  >
                    ✳
                  </text>
                )}
                {split.minAltSymbols.includes('INCREASE_ALTERATION') && (
                  <path
                    d={`M ${COL.minAlt[0] + 19} ${yRow + 6} L ${COL.minAlt[0] + 19} ${yRow + 32} M ${COL.minAlt[0] + 15} ${yRow + 26} L ${COL.minAlt[0] + 19} ${yRow + 34} L ${COL.minAlt[0] + 23} ${yRow + 26}`}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                )}
                {/* Custom RIGHT legend symbols beyond canonical 6 */}
                {rightLegend
                  .filter(
                    (li) =>
                      split.minAltSymbols.includes(li.id) &&
                      ![
                        'DISSEMINATED',
                        'MASSIVE',
                        'PERVASIVE_ALTERATION',
                        'NARROW_VEIN',
                        'VISIBLE_GOLD',
                        'INCREASE_ALTERATION',
                      ].includes(li.id)
                  )
                  .map((li, cIdx) => (
                    <g key={`${split.id}-cust-min-${li.id}`}>
                      {renderLegendGlyphIcon(
                        li.glyph,
                        COL.minAlt[0] + 4,
                        yRow + 5 + cIdx * 11,
                        28,
                        9,
                        uid,
                        li.colorHex
                      )}
                    </g>
                  ))}
              </g>
            )}

            {/* PICTORIAL LOG: LITH STRUC Graphic Traces */}
            {split && (
              <g>
                {split.lithStrucSymbols.includes('BROKEN_CORE') && (
                  <rect
                    x={COL.lith[0] + 1}
                    y={yRow + 2}
                    width={COL.lith[1] - COL.lith[0] - 2}
                    height={METER_PX - 4}
                    fill={`url(#${uid}-broken)`}
                    opacity="0.7"
                  />
                )}
                {split.lithStrucSymbols.includes('BRECCIA') && (
                  <g fill="none" stroke="#334155" strokeWidth="0.9">
                    <polygon points={`${COL.lith[0] + 6},${yRow + 12} ${COL.lith[0] + 11},${yRow + 6} ${COL.lith[0] + 14},${yRow + 12}`} />
                    <polygon points={`${COL.lith[0] + 20},${yRow + 24} ${COL.lith[0] + 25},${yRow + 18} ${COL.lith[0] + 28},${yRow + 24}`} />
                    <polygon points={`${COL.lith[0] + 8},${yRow + 34} ${COL.lith[0] + 13},${yRow + 28} ${COL.lith[0] + 16},${yRow + 34}`} />
                  </g>
                )}
                {split.lithStrucSymbols.includes('CLEAVAGE') && (
                  <path
                    d={`M ${COL.lith[0] + 22} ${yRow + 6} Q ${COL.lith[0] + 16} ${yRow + 20} ${COL.lith[0] + 22} ${yRow + 34}`}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="1.1"
                  />
                )}
                {split.lithStrucSymbols.includes('BEDDING') && (
                  <g stroke="#0f172a" strokeWidth="1" fill="none">
                    <ellipse
                      cx={COL.lith[0] + 14}
                      cy={yRow + 14}
                      rx="7"
                      ry="11"
                      transform={`rotate(${90 - Math.min(85, Math.max(10, split.lithDipDeg ?? 65))} ${COL.lith[0] + 14} ${yRow + 14})`}
                    />
                    <line
                      x1={COL.lith[0] + 6}
                      y1={yRow + 28}
                      x2={COL.lith[1] - 7}
                      y2={yRow + 35}
                      strokeWidth="1.2"
                    />
                  </g>
                )}
                {split.lithStrucSymbols.includes('FOLIATION') && (
                  <path
                    d={`M ${COL.lith[0] + 8} ${yRow + 10} L ${COL.lith[1] - 8} ${yRow + 26} M ${(COL.lith[0] + COL.lith[1]) / 2} ${yRow + 18} L ${(COL.lith[0] + COL.lith[1]) / 2 + 4} ${yRow + 13}`}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                )}
                {split.lithStrucSymbols.includes('FAULT_SHEAR') && (
                  <g>
                    <path
                      d={`M ${COL.lith[0] + 2} ${yRow + 12} Q ${COL.lith[0] + 10} ${yRow + 7} ${COL.lith[0] + 18} ${yRow + 12} T ${COL.lith[1] - 3} ${yRow + 12}`}
                      fill="none"
                      stroke="#dc2626"
                      strokeWidth="1.8"
                    />
                    <path
                      d={`M ${COL.lith[0] + 2} ${yRow + 17} Q ${COL.lith[0] + 10} ${yRow + 12} ${COL.lith[0] + 18} ${yRow + 17} T ${COL.lith[1] - 3} ${yRow + 17}`}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth="1.3"
                    />
                    {(split.faultTag || 'F') && (
                      <text
                        x={COL.lith[1] - 9}
                        y={yRow + 29}
                        fontSize="8.5"
                        fontWeight="900"
                        fill="#b91c1c"
                        fontFamily="sans-serif"
                      >
                        {split.faultTag || 'F'}
                      </text>
                    )}
                  </g>
                )}
                {/* Custom LEFT legend symbols beyond canonical 6 */}
                {leftLegend
                  .filter(
                    (li) =>
                      split.lithStrucSymbols.includes(li.id) &&
                      ![
                        'BEDDING',
                        'CLEAVAGE',
                        'FOLIATION',
                        'FAULT_SHEAR',
                        'BRECCIA',
                        'BROKEN_CORE',
                      ].includes(li.id)
                  )
                  .map((li, cIdx) => (
                    <g key={`${split.id}-cust-lith-${li.id}`}>
                      {renderLegendGlyphIcon(
                        li.glyph,
                        COL.lith[0] + 4,
                        yRow + 6 + cIdx * 11,
                        30,
                        9,
                        uid,
                        li.colorHex
                      )}
                    </g>
                  ))}
              </g>
            )}

            {/* SUMMARY LOG Cell Auto-Fitted */}
            {split && (
              <g>
                {split.isSummaryFaultBand && (
                  <rect
                    x={COL.summary[0] + 0.5}
                    y={yRow + 6}
                    width={COL.summary[1] - COL.summary[0] - 1}
                    height={16}
                    fill="#111111"
                  />
                )}
                {split.summaryCode && (
                  <text
                    x={
                      split.isSummaryFaultBand || split.summaryCode.startsWith('F')
                        ? COL.summary[1] + 4
                        : (COL.summary[0] + COL.summary[1]) / 2
                    }
                    y={yRow + 23}
                    textAnchor={
                      split.isSummaryFaultBand || split.summaryCode.startsWith('F') ? 'start' : 'middle'
                    }
                    fill="#0f172a"
                    fontSize={
                      split.isSummaryFaultBand || split.summaryCode.startsWith('F')
                        ? fitFontSize(split.summaryCode, 42, 10.2, 6.8, 0.58)
                        : fitFontSize(split.summaryCode, 28, 10.2, 6.2, 0.58)
                    }
                    fontWeight="800"
                    fontFamily="'IBM Plex Mono', monospace"
                  >
                    {split.summaryCode}
                  </text>
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* Final bottom depth tick + right 0/10/20 scale markers */}
      <line x1={GRID_LEFT - 8} y1={BODY_BOTTOM} x2={GRID_LEFT} y2={BODY_BOTTOM} stroke="#0f172a" strokeWidth="1" />
      <text
        x={GRID_LEFT - 11}
        y={BODY_BOTTOM + 4}
        textAnchor="end"
        fill="#0f172a"
        fontSize={fitFontSize(String(endDepthM), 32, 10.5, 7.5, 0.6)}
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
      >
        {endDepthM}
      </text>
      {[0, 5, 10].map((offset) => {
        const ty = BODY_TOP + offset * METER_PX;
        return (
          <g key={`right-depth-${offset}`}>
            <line x1={COL.summary[1]} y1={ty} x2={COL.summary[1] + 5} y2={ty} stroke="#0f172a" strokeWidth="1" />
            <text
              x={COL.summary[1] + 8}
              y={ty + 3}
              fill="#0f172a"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="'IBM Plex Mono', monospace"
            >
              {startDepthM + offset}
            </text>
          </g>
        );
      })}

      {/* CORE RECOVERY Spans */}
      {recoverySpans.map((span, idx) => {
        const y1 = yForDepth(span.fromM);
        const y2 = yForDepth(span.toM);
        const cy = (y1 + y2) / 2;
        return (
          <g key={`rec-span-${idx}`}>
            <line x1={COL.rec[0]} y1={y2} x2={COL.rec[1]} y2={y2} stroke="#0f172a" strokeWidth="0.9" />
            <text
              x={(COL.rec[0] + COL.rec[1]) / 2 + 3}
              y={cy}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={fitFontSize(span.label, Math.max(24, y2 - y1 - 4), 9.5, 6.2, 0.6)}
              fontWeight="700"
              fontFamily="'IBM Plex Mono', monospace"
              transform={`rotate(-90 ${(COL.rec[0] + COL.rec[1]) / 2 + 3} ${cy})`}
            >
              {span.label}
            </text>
          </g>
        );
      })}

      {/* Vertical MIN ALT Alteration Labels (Span-Grouped & Auto-Fitted) */}
      {minAltSpans.map((span, idx) => {
        const y1 = yForDepth(span.fromM);
        const y2 = yForDepth(span.toM);
        const cy = (y1 + y2) / 2;
        const spanPx = Math.max(36, y2 - y1 - 4);
        return (
          <text
            key={`minalt-span-${idx}`}
            x={(COL.minAlt[0] + COL.minAlt[1]) / 2 + 2.5}
            y={cy}
            textAnchor="middle"
            fill="#14532d"
            fontSize={fitFontSize(span.text, spanPx, 7.6, 4.8, 0.6)}
            fontWeight="800"
            fontFamily="'IBM Plex Mono', monospace"
            transform={`rotate(90 ${(COL.minAlt[0] + COL.minAlt[1]) / 2 + 2.5} ${cy})`}
          >
            {span.text}
          </text>
        );
      })}

      {/* STEPPED GRAPHIC LOG (TOTAL SULPHIDE %) */}
      {sulphidePolygonStr && (
        <polygon points={sulphidePolygonStr} fill="#fdba74" fillOpacity="0.48" />
      )}
      {sulphidePolylineStr && (
        <polyline
          points={sulphidePolylineStr}
          fill="none"
          stroke="#9a3412"
          strokeWidth="2"
          strokeLinejoin="miter"
        />
      )}
      {sortedSplits.map((sp) => {
        if (sp.totalSulphidePercent === null || sp.totalSulphidePercent === undefined) return null;
        if (sp.totalSulphidePercent <= 40) return null;
        const yMid = (yForDepth(sp.fromDepthM) + yForDepth(sp.toDepthM)) / 2;
        const peakTxt = `${Math.round(sp.totalSulphidePercent)}%`;
        return (
          <g key={`peak-${sp.id}`}>
            <rect
              x={COL.sulphide[1] - 34}
              y={yMid - 8}
              width="32"
              height="15"
              fill="#ffffff"
              fillOpacity="0.88"
              stroke="#9a3412"
              strokeWidth="0.8"
            />
            <text
              x={COL.sulphide[1] - 18}
              y={yMid + 3}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={fitFontSize(peakTxt, 28, 9.5, 6.5, 0.6)}
              fontWeight="800"
              fontFamily="'IBM Plex Mono', monospace"
            >
              {peakTxt}
            </text>
          </g>
        );
      })}

      {/* ================================================================= */}
      {/* GEOLOGY NOTES LAYER (Strict Space-Aware Auto-Fitting)             */}
      {/* ================================================================= */}
      <g clipPath={`url(#${uid}-clip-notes)`}>
        {noteBlocks.map((block) => {
          const clampedFrom = Math.max(startDepthM, block.fromDepthM);
          const clampedTo = Math.min(endDepthM, block.toDepthM);
          if (clampedTo <= clampedFrom) return null;
          const yStart = yForDepth(clampedFrom);
          const yEnd = yForDepth(clampedTo);
          const blockH = Math.max(18, yEnd - yStart);
          const notesColW = COL.notes[1] - COL.notes[0];
          const isNoteSelected = Boolean(selectedNoteId && selectedNoteId === block.id);

          const structChips = block.structuralReading
            ? block.structuralReading.split('|').map((s) => s.trim()).filter(Boolean)
            : [];

          const showSketchOnSheet = Boolean(
            block.coreSketch &&
              block.coreSketch.depthM >= startDepthM &&
              block.coreSketch.depthM <= endDepthM
          );
          const targetAssDepth = block.assemblageDepthM ?? (clampedFrom + clampedTo) / 2;
          const showAssemblageOnSheet = Boolean(
            block.assemblageFormula &&
              targetAssDepth >= startDepthM &&
              targetAssDepth <= endDepthM
          );
          const targetStructDepth = block.structuralDepthM ?? targetAssDepth + 0.5;
          const showStructOnSheet = Boolean(
            structChips.length > 0 &&
              targetStructDepth >= startDepthM &&
              targetStructDepth <= endDepthM
          );

          // Reserve right width if right structural boxes or extent arrow exist
          const rightReserve = showStructOnSheet ? 128 : block.showExtentArrow ? 26 : 12;
          const noteAvailW = Math.max(95, notesColW - 14 - rightReserve);

          // Reserve vertical space for assemblage/sketch inside this note block
          const reserveBottomH =
            (showAssemblageOnSheet ? 22 : 0) + (showSketchOnSheet ? 66 : 0) + 4;
          const noteAvailH = Math.max(14, blockH - reserveBottomH);

          const fittedNotes = block.noteText
            ? fitWrappedBlock(block.noteText, noteAvailW, noteAvailH, 9.6, 6.2, 0.54)
            : { fontSize: 9.6, lineHeight: 13, lines: [] };

          const rawAssY =
            block.assemblageDepthM !== undefined
              ? yForDepth(block.assemblageDepthM)
              : yStart + (fittedNotes.lines.length > 0 ? fittedNotes.lines.length * fittedNotes.lineHeight + 12 : 12);
          const assemblageY = Math.min(yEnd - 10, Math.max(yStart + 13, rawAssY));

          const rawStructY =
            block.structuralDepthM !== undefined
              ? yForDepth(block.structuralDepthM)
              : assemblageY + 20;
          const structY =
            showAssemblageOnSheet && Math.abs(rawStructY - assemblageY) < 20
              ? Math.min(yEnd - 10, assemblageY + 21)
              : Math.min(yEnd - 10, Math.max(yStart + 13, rawStructY));

          // Assemblage Box Auto-Fitting inside available notes width
          const maxAssemblageBoxW = Math.min(
            notesColW - 30,
            showStructOnSheet && Math.abs(assemblageY - structY) < 18 ? notesColW - 150 : notesColW - 30
          );
          const assStr = block.assemblageFormula || '';
          const assFont = fitFontSize(assStr, maxAssemblageBoxW - 12, 9.4, 5.8, 0.62);
          const assBoxW = assStr
            ? Math.min(maxAssemblageBoxW, Math.max(70, assStr.length * assFont * 0.62 + 14))
            : 0;

          return (
            <g
              key={block.id}
              clipPath={`url(#${uid}-clip-nb-${block.id})`}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (!interactive || !onSelectNote) return;
                e.stopPropagation();
                onSelectNote(block);
              }}
            >
              {interactive && isNoteSelected && (
                <rect
                  x={COL.notes[0] + 1}
                  y={yStart + 1}
                  width={notesColW - 2}
                  height={blockH - 2}
                  fill="rgba(56, 189, 248, 0.08)"
                  stroke="#0284c7"
                  strokeWidth="1.2"
                  strokeDasharray="4 2"
                />
              )}

              {block.showTopDivider && (
                <line
                  x1={COL.notes[0]}
                  y1={yStart}
                  x2={COL.notes[1]}
                  y2={yStart}
                  stroke="#0f172a"
                  strokeWidth="1"
                />
              )}
              {block.showBottomDivider && (
                <line
                  x1={COL.notes[0]}
                  y1={yEnd}
                  x2={COL.notes[1]}
                  y2={yEnd}
                  stroke="#0f172a"
                  strokeWidth="1"
                />
              )}

              {block.showExtentArrow && blockH > 22 && (
                <g stroke="#0f172a" strokeWidth="1.1" fill="none">
                  <line x1={COL.notes[1] - 18} y1={yStart + 4} x2={COL.notes[1] - 18} y2={yEnd - 4} />
                  <polyline points={`${COL.notes[1] - 22},${yEnd - 10} ${COL.notes[1] - 18},${yEnd - 4} ${COL.notes[1] - 14},${yEnd - 10}`} />
                </g>
              )}

              {/* Narrative Geology Description (Space-Fitted) */}
              {fittedNotes.lines.map((line, li) => (
                <text
                  key={`${block.id}-ln-${li}`}
                  x={COL.notes[0] + 8}
                  y={yStart + 13 + li * fittedNotes.lineHeight}
                  fill="#0f172a"
                  fontSize={fittedNotes.fontSize}
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  {line}
                </text>
              ))}

              {/* Yellow Boxed Sulphide / Mineral Assemblage (Font Auto-Scaled to Box) */}
              {showAssemblageOnSheet && block.assemblageFormula && (
                <g>
                  <rect
                    x={COL.notes[0] + 10}
                    y={assemblageY - 11}
                    width={assBoxW}
                    height="18"
                    fill="#fef08a"
                    fillOpacity="0.72"
                    stroke="#0f172a"
                    strokeWidth="1.1"
                    rx="2"
                  />
                  <text
                    x={COL.notes[0] + 10 + assBoxW / 2}
                    y={assemblageY + 1.5}
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize={assFont}
                    fontWeight="700"
                    fontFamily="'IBM Plex Mono', monospace"
                  >
                    {block.assemblageFormula}
                  </text>
                </g>
              )}

              {/* Right-Aligned Boxed Structural Readings (Font Auto-Scaled to Box) */}
              {showStructOnSheet &&
                structChips.map((chip, cIdx) => {
                  const maxChipW = Math.min(138, notesColW - 36);
                  const chipFont = fitFontSize(chip, maxChipW - 10, 9.0, 5.8, 0.62);
                  const boxW = Math.min(maxChipW, Math.max(66, chip.length * chipFont * 0.62 + 12));
                  const chipY = structY + cIdx * 23;
                  return (
                    <g key={`${block.id}-str-${cIdx}`}>
                      <rect
                        x={COL.notes[1] - boxW - 24}
                        y={chipY - 11}
                        width={boxW}
                        height="18"
                        fill="#fffbeb"
                        stroke="#0f172a"
                        strokeWidth="1"
                        rx="2"
                      />
                      <text
                        x={COL.notes[1] - 24 - boxW / 2}
                        y={chipY + 1.5}
                        textAnchor="middle"
                        fill="#0f172a"
                        fontSize={chipFont}
                        fontWeight="700"
                        fontFamily="'IBM Plex Mono', monospace"
                      >
                        {chip}
                      </text>
                    </g>
                  );
                })}

              {/* Inline SKETCH CORE AT ___ M Diagram */}
              {showSketchOnSheet && block.coreSketch && (() => {
                const skY = yForDepth(block.coreSketch.depthM) - 34;
                const depthTag = `${block.coreSketch.depthM} M`;
                const depthBoxW = Math.max(30, depthTag.length * 5.2 + 8);
                const depthFont = fitFontSize(depthTag, depthBoxW - 4, 7.6, 5.5, 0.62);

                return (
                  <g>
                    {block.coreSketch.imageDataUrl ? (
                      <g>
                        <image
                          href={block.coreSketch.imageDataUrl}
                          x={COL.notes[0] + 8}
                          y={skY}
                          width={Math.max(130, notesColW - 108)}
                          height="64"
                          preserveAspectRatio="xMidYMid meet"
                        />
                        <rect
                          x={COL.notes[1] - 92}
                          y={skY + 14}
                          width="84"
                          height="26"
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth="1"
                        />
                        <text
                          x={COL.notes[1] - 50}
                          y={skY + 25}
                          textAnchor="middle"
                          fill="#0f172a"
                          fontSize="7.2"
                          fontWeight="800"
                        >
                          SKETCH CORE
                        </text>
                        <text
                          x={COL.notes[1] - 50}
                          y={skY + 35}
                          textAnchor="middle"
                          fill="#0f172a"
                          fontSize={fitFontSize(`AT ${depthTag}`, 76, 7.6, 5.4, 0.6)}
                          fontWeight="800"
                        >
                          AT {depthTag}
                        </text>
                      </g>
                    ) : (
                      <g>
                        <text x={COL.notes[0] + 8} y={skY + 7} fontSize="7.4" fontWeight="700" fill="#166534">
                          chlorite
                        </text>
                        <path
                          d={`M ${COL.notes[0] + 24} ${skY + 10} L ${COL.notes[0] + 170} ${skY + 10} Q ${COL.notes[0] + 180} ${skY + 25} ${COL.notes[0] + 170} ${skY + 40} L ${COL.notes[0] + 24} ${skY + 40} Q ${COL.notes[0] + 15} ${skY + 25} ${COL.notes[0] + 24} ${skY + 10} Z`}
                          fill="#f8fafc"
                          stroke="#0f172a"
                          strokeWidth="1.2"
                        />
                        <path
                          d={`M ${COL.notes[0] + 24} ${skY + 10} L ${COL.notes[0] + 136} ${skY + 10} L ${COL.notes[0] + 128} ${skY + 21} L ${COL.notes[0] + 28} ${skY + 23} Z`}
                          fill="#84cc16"
                          stroke="#166534"
                          strokeWidth="0.7"
                        />
                        <circle cx={COL.notes[0] + 40} cy={skY + 31} r="6.5" fill="#ef4444" stroke="#0f172a" strokeWidth="0.9" />
                        <ellipse cx={COL.notes[0] + 68} cy={skY + 24} rx="10" ry="7.5" fill="#facc15" stroke="#0f172a" strokeWidth="0.9" />
                        <circle cx={COL.notes[0] + 95} cy={skY + 33} r="6" fill="#111111" stroke="#0f172a" strokeWidth="0.9" />
                        <ellipse cx={COL.notes[0] + 134} cy={skY + 32} rx="17" ry="5.5" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.9" />
                        <line x1={COL.notes[0] + 105} y1={skY + 11} x2={COL.notes[0] + 92} y2={skY + 39} stroke="#0f172a" strokeWidth="1" />
                        <line x1={COL.notes[0] + 158} y1={skY + 11} x2={COL.notes[0] + 148} y2={skY + 39} stroke="#0f172a" strokeWidth="1" />

                        <text x={COL.notes[0] + 28} y={skY + 55} fontSize="7.8" fontWeight="700" fill="#0f172a">Po</text>
                        <text x={COL.notes[0] + 56} y={skY + 54} fontSize="7.8" fontWeight="700" fill="#0f172a">Q</text>
                        <text x={COL.notes[0] + 76} y={skY + 54} fontSize="7.8" fontWeight="700" fill="#0f172a">Py</text>
                        <text x={COL.notes[0] + 54} y={skY + 66} fontSize="7.6" fontWeight="700" fill="#0f172a">Asp</text>
                        <text x={COL.notes[0] + 132} y={skY + 55} fontSize="7.4" fontWeight="700" fill="#0f172a">chert nodule</text>
                        <text x={COL.notes[0] + 184} y={skY + 41} fontSize="7.6" fontWeight="700" fill="#0f172a">So</text>

                        <text x={COL.notes[0] + 188} y={skY + 18} fontSize="7.2" fontWeight="800" fill="#0f172a">
                          SKETCH CORE
                        </text>
                        <text x={COL.notes[0] + 186} y={skY + 31} fontSize="7.2" fontWeight="800" fill="#0f172a">
                          AT
                        </text>
                        <rect
                          x={COL.notes[0] + 200}
                          y={skY + 21}
                          width={depthBoxW}
                          height="13"
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth="1"
                        />
                        <text
                          x={COL.notes[0] + 200 + depthBoxW / 2}
                          y={skY + 30.5}
                          textAnchor="middle"
                          fontSize={depthFont}
                          fontWeight="800"
                          fill="#0f172a"
                        >
                          {depthTag}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}
            </g>
          );
        })}
      </g>

      {/* ================================================================= */}
      {/* FOOTER REMARKS, GEOSTAT NOTE & SIMPLE 3-WAY SIGN-OFF BAR          */}
      {/* ================================================================= */}
      <rect
        x={GRID_LEFT}
        y={BODY_BOTTOM}
        width={COL.summary[1] - GRID_LEFT}
        height="52"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="1.4"
      />
      <text x={GRID_LEFT + 6} y={BODY_BOTTOM + 14} fill="#0f172a" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">
        REMARKS
      </text>

      {(() => {
        const remarkStr = hole.sheetRemarks || hole.signOff?.remarks || '';
        const orientedStr =
          hole.orientedCoreFromM !== null && hole.orientedCoreFromM !== undefined
            ? `  //  ORIENTED CORE FROM ${hole.orientedCoreFromM}M.  //`
            : '';
        const combined = `${remarkStr}${orientedStr}`.trim() || '—';
        const fittedRem = fitWrappedBlock(combined, COL.summary[1] - GRID_LEFT - 76, 42, 9.2, 6.4, 0.54);
        return (
          <g clipPath={`url(#${uid}-clip-remarks)`}>
            {fittedRem.lines.map((ln, idx) => (
              <text
                key={`rem-${idx}`}
                x={GRID_LEFT + 70}
                y={BODY_BOTTOM + 13 + idx * fittedRem.lineHeight}
                fill="#0f172a"
                fontSize={fittedRem.fontSize}
                fontWeight="600"
                fontFamily="sans-serif"
              >
                {ln}
              </text>
            ))}
          </g>
        );
      })()}

      {/* Geostatistical Bottom Note (Auto-Fitted to full sheet width) */}
      {(() => {
        const gNote =
          hole.geostatNote ||
          'NOTE: CORE SAMPLED ON EVEN ONE METER SPLITS TO SATISFY GEOSTATISTICAL REQUIREMENTS.';
        return (
          <text
            x={GRID_LEFT + 6}
            y={BODY_BOTTOM + 66}
            fill="#0f172a"
            fontSize={fitFontSize(gNote, COL.summary[1] - GRID_LEFT - 12, 8.0, 5.5, 0.6)}
            fontWeight="700"
            fontFamily="'IBM Plex Mono', monospace"
            letterSpacing="0.2"
          >
            {gNote}
          </text>
        );
      })()}

      {/* Simple Sign-Off Footer Bar on Every Page: Logged by | Verified by | Accepted by */}
      {(() => {
        const signY = BODY_BOTTOM + 74;
        const signH = 74;
        const totalW = COL.summary[1] - GRID_LEFT;
        const cellW = totalW / 3;
        const signItems = [
          {
            label: 'Logged by',
            name: hole.loggedBy || hole.signOff?.consultantRepName || '',
            sigUrl: hole.signOff?.consultantSignatureUrl,
          },
          {
            label: 'Verified by',
            name: hole.signOff?.contractorRepName || '',
            sigUrl: hole.signOff?.contractorSignatureUrl,
          },
          {
            label: 'Accepted by',
            name: hole.signOff?.clientRepName || '',
            sigUrl: hole.signOff?.clientSignatureUrl,
          },
        ];
        return (
          <g>
            {signItems.map((item, sIdx) => {
              const sx = GRID_LEFT + sIdx * cellW;
              return (
                <g key={item.label}>
                  <rect
                    x={sx}
                    y={signY}
                    width={cellW}
                    height={signH}
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                  <text
                    x={sx + 8}
                    y={signY + 14}
                    fill="#0f172a"
                    fontSize="8.5"
                    fontWeight="800"
                    fontFamily="sans-serif"
                  >
                    {item.label}:
                  </text>
                  <text
                    x={sx + 66}
                    y={signY + 14}
                    fill="#0f172a"
                    fontSize={fitFontSize(item.name || '—', cellW - 74, 8.5, 6.2, 0.6)}
                    fontWeight="700"
                    fontFamily="sans-serif"
                  >
                    {item.name || '—'}
                  </text>
                  {item.sigUrl && (
                    <image
                      href={item.sigUrl}
                      x={sx + 14}
                      y={signY + 20}
                      width={cellW - 28}
                      height="32"
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )}
                  <line
                    x1={sx + 10}
                    y1={signY + 56}
                    x2={sx + cellW - 10}
                    y2={signY + 56}
                    stroke="#475569"
                    strokeWidth="0.9"
                    strokeDasharray={item.sigUrl ? undefined : '2 2'}
                  />
                  <text
                    x={sx + cellW / 2}
                    y={signY + 67}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="7"
                    fontWeight="600"
                    fontFamily="sans-serif"
                  >
                    Signature &amp; Date
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}
    </svg>
  );
};
