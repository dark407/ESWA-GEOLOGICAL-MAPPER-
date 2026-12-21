import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  BoreholeRecord,
  CoreRunRecord,
  StrataLayerRecord,
  StrataProfilePattern,
  calculateBoreholeSummary,
  calculateSptNValue,
  hasSptEnabled,
  chunkPhotosForReport,
  loadBoreholeRecordsFromStorage,
  saveBoreholeRecordsToStorage,
} from '../engine/coreLoggingEngine';
import { StrataSvgPatternDefs, getPatternFillId, inferPatternFromLithology } from './FieldBorelogGraphicColumn';
import { Download, FileText, Printer, X, ShieldCheck } from 'lucide-react';
import { syncCoreLogForAiTraining } from '../engine/userCloudAndPackageEngine';
import { exportCanvasesAsPdfDocument } from '../engine/fieldMappingEngine';
import { triggerSafeBlobDownload } from '../engine/safeDownload';

interface CoreLogReportModalProps {
  borehole: BoreholeRecord;
  onClose: () => void;
  onUpdateBorehole?: (updated: BoreholeRecord) => void;
}

interface NormalizedFieldRow {
  depthM: number;
  category: 'DS' | 'UDS' | 'CR';
  sampleNumber: string;
  sampleWeightKg?: number | null;
  blows0to15?: number | null;
  blows15to30?: number | null;
  blows30to45?: number | null;
  nValue?: number | null;
  isRefusal?: boolean;
  refusalNotation?: string;
  corePiecesNote?: string;
  remarks?: string;
}

interface BorelogPageChunk {
  sheetNumber: number;
  rows: NormalizedFieldRow[];
  runs: CoreRunRecord[];
  minDepth: number;
  maxDepth: number;
  isLastDataSheet: boolean;
}

interface CoreLogPageChunk {
  sheetNumber: number;
  runs: CoreRunRecord[];
  minDepth: number;
  maxDepth: number;
  isLastDataSheet: boolean;
}

const PAGE_DEPTH_SPAN_M = 10;

function formatDateDmy(dateStr?: string): string {
  if (!dateStr) return '—';
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return dateStr;
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const safeWord =
      word.length > maxCharsPerLine ? word.slice(0, Math.max(1, maxCharsPerLine - 1)) + '…' : word;
    if (!current) {
      current = safeWord;
    } else if (current.length + 1 + safeWord.length <= maxCharsPerLine) {
      current += ' ' + safeWord;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        const lastIdx = lines.length - 1;
        if (!lines[lastIdx].endsWith('…')) {
          lines[lastIdx] = lines[lastIdx].slice(0, Math.max(1, maxCharsPerLine - 1)) + '…';
        }
        return lines;
      }
      current = safeWord;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function computeNonOverlappingRowY(
  rawYs: number[],
  minY: number,
  maxY: number,
  minGap: number
): number[] {
  if (rawYs.length === 0) return [];
  const ys = rawYs.map((y) => Math.max(minY, Math.min(maxY, y)));
  // Forward pass: push overlapping rows down
  for (let i = 1; i < ys.length; i++) {
    if (ys[i] < ys[i - 1] + minGap) {
      ys[i] = ys[i - 1] + minGap;
    }
  }
  // If pushed past maxY, pull upward without crossing previous
  if (ys[ys.length - 1] > maxY) {
    ys[ys.length - 1] = maxY;
    for (let i = ys.length - 2; i >= 0; i--) {
      if (ys[i] > ys[i + 1] - minGap) {
        ys[i] = ys[i + 1] - minGap;
      }
    }
    if (ys[0] < minY) {
      const span = Math.max(1, maxY - minY);
      const step = ys.length > 1 ? span / (ys.length - 1) : 0;
      return ys.map((_, idx) => minY + idx * step);
    }
  }
  return ys;
}

function buildEffectiveStrata(borehole: BoreholeRecord): StrataLayerRecord[] {
  if (borehole.strataLayers && borehole.strataLayers.length > 0) {
    return [...borehole.strataLayers].sort((a, b) => a.depthFrom - b.depthFrom);
  }
  const runs = [...(borehole.runs || [])].sort((a, b) => a.depthFrom - b.depthFrom);
  const merged: StrataLayerRecord[] = [];
  for (const r of runs) {
    const prev = merged[merged.length - 1];
    if (prev && prev.soilOrRockName === r.lithology && Math.abs(prev.depthTo - r.depthFrom) < 0.05) {
      prev.depthTo = r.depthTo;
      prev.thickness = Number((prev.depthTo - prev.depthFrom).toFixed(2));
    } else {
      merged.push({
        id: `auto-st-${r.id}`,
        depthFrom: r.depthFrom,
        depthTo: r.depthTo,
        thickness: Number((r.depthTo - r.depthFrom).toFixed(2)),
        soilOrRockName: r.lithology || 'Rock Strata',
        visualDescription: r.lithology || 'Rock Strata',
        profileColor: r.lithologyColor || '#94a3b8',
        patternType: inferPatternFromLithology(r.lithology),
      });
    }
  }
  return merged;
}

function buildEffectiveRows(borehole: BoreholeRecord): NormalizedFieldRow[] {
  if (borehole.sptTests && borehole.sptTests.length > 0) {
    return [...borehole.sptTests]
      .sort((a, b) => a.depthM - b.depthM)
      .map((s) => ({
        depthM: s.depthM,
        category: s.sampleCategory,
        sampleNumber: s.sampleNumber,
        sampleWeightKg: s.sampleWeightKg,
        blows0to15: s.blows0to15,
        blows15to30: s.blows15to30,
        blows30to45: s.blows30to45,
        nValue: s.nValue ?? calculateSptNValue(s.blows15to30, s.blows30to45, s.isRefusal),
        isRefusal: s.isRefusal,
        refusalNotation: s.refusalNotation,
        corePiecesNote: s.corePiecesNote,
        remarks: s.remarks,
      }));
  }
  const runs = [...(borehole.runs || [])].sort((a, b) => a.depthFrom - b.depthFrom);
  return runs.map((r) => ({
    depthM: r.depthTo,
    category: 'CR',
    sampleNumber: 'CR',
    corePiecesNote: r.discontinuitiesDescription || r.remarks || `Run #${r.runNumber}`,
  }));
}

export const CoreLogReportModal: React.FC<CoreLogReportModalProps> = ({
  borehole: initialBorehole,
  onClose,
  onUpdateBorehole,
}) => {
  const printContainerRef = useRef<HTMLDivElement>(null);
  const [selectedSheetView, setSelectedSheetView] = useState<number | 'all'>('all');
  const [borehole, setBorehole] = useState<BoreholeRecord>(initialBorehole);
  // Default to 17-column Field Borelog Report format (IS 1892 standard with SPT) as requested
  const [includeSptInReport, setIncludeSptInReport] = useState<boolean>(initialBorehole.includeSpt ?? true);
  const [includeSignOffSheet, setIncludeSignOffSheet] = useState<boolean>(false);

  useEffect(() => {
    setBorehole(initialBorehole);
    setIncludeSptInReport(initialBorehole.includeSpt ?? true);
  }, [initialBorehole]);

  const handleUpdateReportBorehole = (updater: (prev: BoreholeRecord) => BoreholeRecord) => {
    setBorehole((prev) => {
      const next = updater(prev);
      try {
        const all = loadBoreholeRecordsFromStorage();
        const idx = all.findIndex((b) => b.id === next.id);
        if (idx >= 0) {
          all[idx] = next;
          saveBoreholeRecordsToStorage(all);
        }
      } catch {
        // ignore
      }
      onUpdateBorehole?.(next);
      return next;
    });
  };

  const summary = calculateBoreholeSummary(borehole);
  const effectiveStrata = useMemo(() => buildEffectiveStrata(borehole), [borehole]);
  const effectiveRows = useMemo(() => buildEffectiveRows(borehole), [borehole]);
  const sortedRuns = useMemo(
    () => [...(borehole.runs || [])].sort((a, b) => a.depthFrom - b.depthFrom),
    [borehole.runs]
  );

  const maxReportDepth = useMemo(() => {
    const depths = [
      PAGE_DEPTH_SPAN_M,
      summary.totalDrilledDepth || 0,
      ...effectiveRows.map((r) => r.depthM),
      ...sortedRuns.map((r) => r.depthTo),
      ...effectiveStrata.map((s) => s.depthTo),
    ].filter((d) => Number.isFinite(d) && d > 0);
    return Math.max(PAGE_DEPTH_SPAN_M, ...depths);
  }, [summary.totalDrilledDepth, effectiveRows, sortedRuns, effectiveStrata]);

  const pageCount10m = useMemo(
    () => Math.max(1, Math.ceil(maxReportDepth / PAGE_DEPTH_SPAN_M)),
    [maxReportDepth]
  );

  // Strict 10m per A4 page pagination for Field Borelog (with SPT)
  const dataChunks = useMemo<BorelogPageChunk[]>(() => {
    const chunks: BorelogPageChunk[] = [];
    for (let p = 0; p < pageCount10m; p++) {
      const minD = p * PAGE_DEPTH_SPAN_M;
      const maxD = (p + 1) * PAGE_DEPTH_SPAN_M;
      const sliceRows = effectiveRows.filter((r) =>
        p === 0 ? r.depthM >= minD && r.depthM <= maxD : r.depthM > minD && r.depthM <= maxD
      );
      const sliceRuns = sortedRuns.filter((run) => run.depthTo > minD && run.depthFrom < maxD);
      chunks.push({
        sheetNumber: p + 1,
        rows: sliceRows,
        runs: sliceRuns,
        minDepth: minD,
        maxDepth: maxD,
        isLastDataSheet: p === pageCount10m - 1,
      });
    }
    return chunks;
  }, [pageCount10m, effectiveRows, sortedRuns]);

  // Strict 10m per A4 page pagination for Core-Only sheets
  const coreChunks = useMemo<CoreLogPageChunk[]>(() => {
    const chunks: CoreLogPageChunk[] = [];
    for (let p = 0; p < pageCount10m; p++) {
      const minD = p * PAGE_DEPTH_SPAN_M;
      const maxD = (p + 1) * PAGE_DEPTH_SPAN_M;
      const sliceRuns = sortedRuns.filter((run) => run.depthTo > minD && run.depthFrom < maxD);
      chunks.push({
        sheetNumber: p + 1,
        runs: sliceRuns,
        minDepth: minD,
        maxDepth: maxD,
        isLastDataSheet: p === pageCount10m - 1,
      });
    }
    return chunks;
  }, [pageCount10m, sortedRuns]);

  const activeDataSheetCount = includeSptInReport ? dataChunks.length : coreChunks.length;
  const photoSheets = useMemo(() => chunkPhotosForReport(borehole.photos || [], 2), [borehole.photos]);
  const totalSheets = activeDataSheetCount + photoSheets.length + (includeSignOffSheet ? 1 : 0);

  const coordsLabel = useMemo(() => {
    const n = borehole.coordinates?.northing?.trim();
    const e = borehole.coordinates?.easting?.trim();
    if (n && e) return `${n}  -  ${e}`;
    return n || e || borehole.coordinates?.elevation || '—';
  }, [borehole.coordinates]);

  const gwlDisplay = useMemo(() => {
    if (borehole.waterTableElevation !== undefined) return borehole.waterTableElevation.toFixed(3);
    if (borehole.collarElevation !== undefined && borehole.waterTableDepth !== undefined) {
      return (borehole.collarElevation - borehole.waterTableDepth).toFixed(3);
    }
    return '—';
  }, [borehole.waterTableElevation, borehole.collarElevation, borehole.waterTableDepth]);

  const handlePrint = () => {
    syncCoreLogForAiTraining(borehole, 'EXPORT_GENERATED');
    window.print();
  };

  /**
   * High-Resolution 300 DPI Canvas PDF Renderer matching the Field Borelog Report sheet layout 1:1
   */
  const handleDownloadPdf = async () => {
    syncCoreLogForAiTraining(borehole, 'EXPORT_GENERATED');
    const DPI_SCALE = 2.0; // 1240x1754 -> 2480x3508
    const W = 1240;
    const H = 1754;
    const canvases: HTMLCanvasElement[] = [];

    const loadImageSafe = (src?: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        if (!src) {
          resolve(null);
          return;
        }
        let done = false;
        const finish = (img: HTMLImageElement | null) => {
          if (done) return;
          done = true;
          resolve(img);
        };
        const timer = window.setTimeout(() => finish(null), 4000);
        const img = new Image();
        img.onload = () => {
          window.clearTimeout(timer);
          finish(img);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          finish(null);
        };
        img.src = src;
      });

    const drawPatternFill = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      pattern: StrataProfilePattern | undefined,
      color: string
    ) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = color || '#94a3b8';
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;

      if (pattern === 'fill') {
        for (let py = y; py < y + h; py += 12) {
          for (let px = x; px < x + w; px += 12) {
            ctx.beginPath();
            ctx.moveTo(px, py + 12);
            ctx.lineTo(px + 12, py);
            ctx.stroke();
          }
        }
      } else if (pattern === 'sand') {
        for (let py = y + 4; py < y + h; py += 9) {
          for (let px = x + 4; px < x + w; px += 9) {
            ctx.fillRect(px, py, 1.8, 1.8);
          }
        }
      } else if (pattern === 'clay') {
        for (let py = y + 4; py < y + h; py += 8) {
          for (let px = x + 3; px < x + w - 4; px += 14) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + 7, py);
            ctx.stroke();
          }
        }
      } else if (pattern === 'shale') {
        ctx.strokeStyle = 'rgba(15,23,42,0.45)';
        for (let py = y + 4; py < y + h; py += 7) {
          ctx.beginPath();
          ctx.moveTo(x + 2, py);
          ctx.lineTo(x + w - 2, py);
          ctx.stroke();
        }
      } else if (pattern === 'gravel') {
        for (let py = y + 6; py < y + h; py += 14) {
          for (let px = x + 7; px < x + w; px += 14) {
            ctx.beginPath();
            ctx.arc(px, py, 2.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    };

    const loggedByName = borehole.loggedBy?.trim() || borehole.signOff?.contractorName?.trim() || '—';
    const verifiedByName = borehole.reviewedBy?.trim() || borehole.signOff?.pmcName?.trim() || '—';
    const acceptedByName = borehole.signOff?.clientName?.trim() || '—';
    const loggedDate = formatDateDmy(borehole.signOff?.contractorDate || borehole.completionDate);
    const verifiedDate = formatDateDmy(borehole.signOff?.pmcDate || borehole.completionDate);
    const acceptedDate = formatDateDmy(borehole.signOff?.clientDate || borehole.completionDate);

    const [loggedSigImg, verifiedSigImg, acceptedSigImg] = await Promise.all([
      loadImageSafe(borehole.signOff?.contractorSignature),
      loadImageSafe(borehole.signOff?.pmcSignature),
      loadImageSafe(borehole.signOff?.clientSignature),
    ]);

    const drawCanvasSignOffFooter = (ctx: CanvasRenderingContext2D, L: number, TW: number, y: number, h: number) => {
      const colW = TW / 3;
      const items = [
        { role: 'Logged by', name: loggedByName, date: loggedDate, sig: loggedSigImg },
        { role: 'Verified by', name: verifiedByName, date: verifiedDate, sig: verifiedSigImg },
        { role: 'Accepted by', name: acceptedByName, date: acceptedDate, sig: acceptedSigImg },
      ];
      items.forEach((item, idx) => {
        const x = L + idx * colW;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, colW, h);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 2, y + 2, colW - 4, h - 4);
        ctx.clip();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${item.role}:`, x + 10, y + 17);

        ctx.font = 'bold 11px Arial, sans-serif';
        ctx.fillText(item.name, x + 84, y + 17);

        ctx.fillStyle = '#475569';
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(item.date !== '—' ? item.date : '', x + colW - 10, y + 17);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#475569';
        ctx.font = '10px Arial, sans-serif';
        ctx.fillText('Sign:', x + 10, y + h - 10);

        if (item.sig) {
          const sc = Math.min((colW - 95) / Math.max(1, item.sig.width), (h - 24) / Math.max(1, item.sig.height));
          const dw = item.sig.width * sc;
          const dh = item.sig.height * sc;
          ctx.drawImage(item.sig, x + 52, y + h - 8 - dh, dw, dh);
        }
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(x + 44, y + h - 9);
        ctx.lineTo(x + colW - 14, y + h - 9);
        ctx.stroke();

        ctx.restore();
      });
    };

    // Helper to draw the boxed 4-row Borelog Header on Canvas
    const renderCanvasMetaHeader = (
      ctx: CanvasRenderingContext2D,
      sheetNo: number,
      minD: number,
      maxD: number,
      reportTitle: string
    ): number => {
      const L = 44;
      const R = W - 44;
      const TW = R - L;
      let y = 40;

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(L, y, TW, 36);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${reportTitle}  (${minD.toFixed(0)}–${maxD.toFixed(0)}m)`, L + TW / 2, y + 24);
      y += 42;

      const rowH = 24;
      const drawMetaCell = (
        cx: number,
        cy: number,
        cw: number,
        ch: number,
        txt: string,
        bold = false,
        align: CanvasTextAlign = 'center'
      ) => {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx + 2, cy + 1, cw - 4, ch - 2);
        ctx.clip();
        ctx.fillStyle = '#0f172a';
        let fontSize = 11.5;
        ctx.font = `${bold ? 'bold ' : ''}${fontSize}px Arial, sans-serif`;
        while (fontSize > 8.5 && ctx.measureText(txt).width > cw - 10) {
          fontSize -= 0.5;
          ctx.font = `${bold ? 'bold ' : ''}${fontSize}px Arial, sans-serif`;
        }
        ctx.textAlign = align;
        const tx = align === 'left' ? cx + 6 : cx + cw / 2;
        ctx.fillText(txt, tx, cy + ch / 2 + fontSize * 0.35);
        ctx.restore();
      };

      drawMetaCell(L, y, 270, rowH, 'Name of work', true);
      drawMetaCell(L + 270, y, TW - 270, rowH, borehole.projectName || '—', true);
      y += rowH;

      drawMetaCell(L, y, 270, rowH, 'Location', true);
      drawMetaCell(L + 270, y, 165, rowH, borehole.chainageLabel || '—', true);
      drawMetaCell(L + 435, y, 285, rowH, coordsLabel, true);
      drawMetaCell(L + 720, y, 70, rowH, 'Sheet', true);
      drawMetaCell(L + 790, y, 130, rowH, `${sheetNo} (${minD.toFixed(0)}–${maxD.toFixed(0)}m)`, true);
      drawMetaCell(L + 920, y, TW - 920, rowH, 'Ground water level', true);
      y += rowH;

      drawMetaCell(L, y, 270, rowH, 'Bore Number', true);
      drawMetaCell(L + 270, y, 240, rowH, 'Location / G.L', true);
      drawMetaCell(L + 510, y, 140, rowH, 'Bore type', true);
      drawMetaCell(L + 650, y, 90, rowH, 'Bore dia', true);
      drawMetaCell(L + 740, y, 180, rowH, 'Ground water Table', true);
      drawMetaCell(L + 920, y, TW - 920, rowH * 2, gwlDisplay, true);
      y += rowH;

      drawMetaCell(L, y, 270, rowH, borehole.boreholeId || '—', true);
      drawMetaCell(
        L + 270,
        y,
        240,
        rowH,
        borehole.collarElevation !== undefined ? borehole.collarElevation.toFixed(3) : '—',
        true
      );
      drawMetaCell(L + 510, y, 140, rowH, borehole.boreType || borehole.drillingMethod || 'Rotary Drilling', true);
      drawMetaCell(L + 650, y, 90, rowH, borehole.boreDiameterMm || borehole.coreDiameter || '150 mm', true);
      drawMetaCell(
        L + 740,
        y,
        180,
        rowH,
        borehole.waterTableDepth !== undefined && borehole.waterTableDepth > 0 ? `${borehole.waterTableDepth.toFixed(2)}m` : 'Nil',
        true
      );
      y += rowH;

      drawMetaCell(L, y, 270, rowH, 'Work commenced on:', true);
      drawMetaCell(L + 270, y, 210, rowH, formatDateDmy(borehole.startDate), true);
      drawMetaCell(L + 480, y, 270, rowH, 'Work completed on :', true);
      drawMetaCell(L + 750, y, TW - 750, rowH, formatDateDmy(borehole.completionDate), true);
      y += rowH;

      return y;
    };

    // 1. Render Field Borelog (with SPT) OR Core-Only Log Sheets — strictly 10m per page
    if (includeSptInReport) {
      for (const chunk of dataChunks) {
        const c = document.createElement('canvas');
        c.width = Math.round(W * DPI_SCALE);
        c.height = Math.round(H * DPI_SCALE);
        const ctx = c.getContext('2d')!;
        ctx.scale(DPI_SCALE, DPI_SCALE);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);

        const L = 44;
        const R = W - 44;
        const TW = R - L; // 1152
        let y = renderCanvasMetaHeader(ctx, chunk.sheetNumber, chunk.minDepth, chunk.maxDepth, 'FIELD BORELOG REPORT');

        // 17-Column Matrix Coordinates (Sum = 1152)
        const colWidths = [
          52,  // 0: Depth from GL
          56,  // 1: Thickness
          46,  // 2: Soil Profile
          142, // 3: Visual description
          36,  // 4: UDS
          36,  // 5: DS
          54,  // 6: Wt of sample
          52,  // 7: Depth m
          40,  // 8: 0-15 Cm
          40,  // 9: 15-30 Cm
          40,  // 10: 30-45 Cm
          42,  // 11: N-Value
          232, // 12: Graphical N value (20,40,60,80,100)
          64,  // 13: Run From
          64,  // 14: Run To
          78,  // 15: CRR (%)
          78,  // 16: RQD (%)
        ];
        const colX: number[] = [L];
        for (let i = 0; i < colWidths.length; i++) {
          colX.push(colX[i] + colWidths[i]);
        }

        // Header Block (height = 110)
        const hdrH = 110;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(L, y, TW, hdrH);

        const drawCellBox = (cx: number, cy: number, cw: number, ch: number) => {
          ctx.strokeRect(cx, cy, cw, ch);
        };
        const drawCenteredLines = (cx: number, cy: number, cw: number, ch: number, lines: string[], size = 10.5) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `bold ${size}px Arial, sans-serif`;
          ctx.textAlign = 'center';
          const lineH = size + 3;
          const startY = cy + (ch - lines.length * lineH) / 2 + size;
          lines.forEach((ln, idx) => ctx.fillText(ln, cx + cw / 2, startY + idx * lineH));
        };
        const drawRotatedHeader = (cx: number, cy: number, cw: number, ch: number, text: string, size = 10.5) => {
          ctx.save();
          ctx.translate(cx + cw / 2 + 4, cy + ch / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = '#0f172a';
          ctx.font = `bold ${size}px Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(text, 0, 0);
          ctx.restore();
        };

        drawCellBox(colX[0], y, colWidths[0], hdrH);
        drawCenteredLines(colX[0], y, colWidths[0], hdrH, ['Depth', 'from', 'GL (m)'], 10);

        drawCellBox(colX[1], y, colWidths[1], hdrH);
        drawCenteredLines(colX[1], y, colWidths[1], hdrH, ['Thickness', 'of Layer', '(m)'], 10);

        drawCellBox(colX[2], y, colWidths[2], hdrH);
        drawCenteredLines(colX[2], y, colWidths[2], hdrH, ['Soil', 'Profile'], 10);

        drawCellBox(colX[3], y, colWidths[3], hdrH);
        drawCenteredLines(colX[3], y, colWidths[3], hdrH, ['Visual description', 'of strata'], 10.5);

        drawCellBox(colX[4], y, colWidths[4] + colWidths[5], 34);
        drawCenteredLines(colX[4], y, colWidths[4] + colWidths[5], 34, ['Sample', 'details'], 10);
        drawCellBox(colX[4], y + 34, colWidths[4], hdrH - 34);
        drawCenteredLines(colX[4], y + 34, colWidths[4], hdrH - 34, ['UDS'], 10);
        drawCellBox(colX[5], y + 34, colWidths[5], hdrH - 34);
        drawCenteredLines(colX[5], y + 34, colWidths[5], hdrH - 34, ['DS'], 10);

        drawCellBox(colX[6], y, colWidths[6], hdrH);
        drawRotatedHeader(colX[6], y, colWidths[6], hdrH, 'Wt of sample in Kgm', 10);

        const sptW = colWidths[7] + colWidths[8] + colWidths[9] + colWidths[10] + colWidths[11];
        drawCellBox(colX[7], y, sptW, 34);
        drawCenteredLines(colX[7], y, sptW, 34, ['SPT- Details'], 11);
        drawCellBox(colX[7], y + 34, colWidths[7], hdrH - 34);
        drawRotatedHeader(colX[7], y + 34, colWidths[7], hdrH - 34, 'Depth m', 10.5);
        drawCellBox(colX[8], y + 34, colWidths[8], hdrH - 34);
        drawRotatedHeader(colX[8], y + 34, colWidths[8], hdrH - 34, '0-15 Cm', 10.5);
        drawCellBox(colX[9], y + 34, colWidths[9], hdrH - 34);
        drawRotatedHeader(colX[9], y + 34, colWidths[9], hdrH - 34, '15-30 Cm', 10.5);
        drawCellBox(colX[10], y + 34, colWidths[10], hdrH - 34);
        drawRotatedHeader(colX[10], y + 34, colWidths[10], hdrH - 34, '30-45 Cm', 10.5);
        drawCellBox(colX[11], y + 34, colWidths[11], hdrH - 34);
        drawRotatedHeader(colX[11], y + 34, colWidths[11], hdrH - 34, 'N-Value', 10.5);

        drawCellBox(colX[12], y, colWidths[12], 46);
        drawCenteredLines(colX[12], y, colWidths[12], 46, ['Graphical Representation', 'of N value'], 10.5);
        [20, 40, 60, 80, 100].forEach((val, tIdx) => {
          const tw = colWidths[12] / 5;
          const tx = colX[12] + tIdx * tw;
          drawCellBox(tx, y + 46, tw, hdrH - 46);
          drawCenteredLines(tx, y + 46, tw, hdrH - 46, [String(val)], 10.5);
        });

        const coreRunW = colWidths[13] + colWidths[14];
        const corePctW = colWidths[15] + colWidths[16];
        drawCellBox(colX[13], y, coreRunW + corePctW, 46);
        drawCenteredLines(colX[13], y, coreRunW + corePctW, 46, ['Core Drilling'], 11);
        drawCellBox(colX[13], y + 46, coreRunW, 30);
        drawCenteredLines(colX[13], y + 46, coreRunW, 30, ['Run'], 10.5);
        drawCellBox(colX[15], y + 46, corePctW, 30);
        drawCenteredLines(colX[15], y + 46, corePctW, 30, ['%'], 10.5);
        drawCellBox(colX[13], y + 76, colWidths[13], hdrH - 76);
        drawCenteredLines(colX[13], y + 76, colWidths[13], hdrH - 76, ['From'], 10.5);
        drawCellBox(colX[14], y + 76, colWidths[14], hdrH - 76);
        drawCenteredLines(colX[14], y + 76, colWidths[14], hdrH - 76, ['To'], 10.5);
        drawCellBox(colX[15], y + 76, colWidths[15], hdrH - 76);
        drawCenteredLines(colX[15], y + 76, colWidths[15], hdrH - 76, ['CRR', '(%)'], 10);
        drawCellBox(colX[16], y + 76, colWidths[16], hdrH - 76);
        drawCenteredLines(colX[16], y + 76, colWidths[16], hdrH - 76, ['R.Q.D', '(%)'], 10);

        y += hdrH;

        const legendH = 24;
        const signOffH = 52;
        const bodyTop = y;
        const bodyH = H - 38 - signOffH - legendH - bodyTop;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(L, bodyTop, TW, bodyH);

        // True linear 10m vertical scale
        const yForLinearDepth = (depth: number): number => {
          const clamped = Math.min(chunk.maxDepth, Math.max(chunk.minDepth, depth));
          return bodyTop + ((clamped - chunk.minDepth) / PAGE_DEPTH_SPAN_M) * bodyH;
        };

        // Light 1m grid lines for exact 10m readability
        for (let m = 1; m < PAGE_DEPTH_SPAN_M; m++) {
          const gy = yForLinearDepth(chunk.minDepth + m);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(L, gy);
          ctx.lineTo(R, gy);
          ctx.stroke();

          ctx.fillStyle = '#94a3b8';
          ctx.font = '9px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${(chunk.minDepth + m).toFixed(0)}m`, L + 3, gy - 3);
        }

        // Vertical Column Dividers inside Body
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].forEach((ci) => {
          ctx.beginPath();
          ctx.moveTo(colX[ci], bodyTop);
          ctx.lineTo(colX[ci], bodyTop + bodyH);
          ctx.stroke();
        });

        // Draw Strata Profile Hatches & Layer Lines with anti-overlap wrapping & clipping
        let lastStrataLabelY = bodyTop;
        effectiveStrata.forEach((st) => {
          if (st.depthTo <= chunk.minDepth || st.depthFrom >= chunk.maxDepth) return;
          const d1 = Math.max(st.depthFrom, chunk.minDepth);
          const d2 = Math.min(st.depthTo, chunk.maxDepth);
          const y1 = yForLinearDepth(d1);
          const y2 = yForLinearDepth(d2);
          const h = Math.max(4, y2 - y1);

          drawPatternFill(ctx, colX[2] + 1, y1, colWidths[2] - 2, h, st.patternType, st.profileColor);

          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(colX[0], y2);
          ctx.lineTo(colX[4], y2);
          ctx.stroke();

          // Depth & Thickness at layer bottom only if space prevents collision
          if (y2 - lastStrataLabelY >= 16) {
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 10.5px monospace';
            ctx.textAlign = 'right';
            ctx.fillText(d2.toFixed(2), colX[1] - 4, y2 - 4);
            ctx.fillText((d2 - d1).toFixed(2), colX[2] - 4, y2 - 4);
            lastStrataLabelY = y2;
          }

          // Wrapped Visual Description strictly clipped inside cell
          if (h >= 16) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(colX[3] + 2, y1 + 1, colWidths[3] - 4, h - 2);
            ctx.clip();
            const lineH = 13;
            const maxLines = Math.max(1, Math.min(4, Math.floor((h - 4) / lineH)));
            const lines = wrapTextLines(st.visualDescription || st.soilOrRockName, 19, maxLines);
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 10.5px Arial, sans-serif';
            ctx.textAlign = 'center';
            const blockH = lines.length * lineH;
            const startTy = y1 + (h - blockH) / 2 + 10;
            lines.forEach((ln, li) => {
              ctx.fillText(ln, colX[3] + colWidths[3] / 2, startTy + li * lineH);
            });
            ctx.restore();
          }
        });

        // Draw Sample / SPT Rows & N-Value Graph at linear depth with anti-collision Y
        const rawRowYs = chunk.rows.map((r) => yForLinearDepth(r.depthM));
        const safeRowYs = computeNonOverlappingRowY(rawRowYs, bodyTop + 14, bodyTop + bodyH - 14, 22);
        const polyPts: Array<{ x: number; y: number }> = [];

        chunk.rows.forEach((row, rIdx) => {
          const cy = safeRowYs[rIdx];
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 10.5px monospace';
          ctx.textAlign = 'center';

          if (row.category === 'UDS') {
            ctx.fillText(row.sampleNumber, colX[4] + colWidths[4] / 2, cy + 4);
          } else {
            ctx.fillText(row.sampleNumber, colX[5] + colWidths[5] / 2, cy + 4);
          }

          if (row.sampleWeightKg !== null && row.sampleWeightKg !== undefined) {
            ctx.fillText(row.sampleWeightKg.toFixed(2), colX[6] + colWidths[6] / 2, cy + 4);
          }

          ctx.fillText(row.depthM.toFixed(2), colX[7] + colWidths[7] / 2, cy + 4);

          if (row.category === 'CR' || row.isRefusal) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(colX[8] + 2, cy - 10, colX[12] - colX[8] - 4, 20);
            ctx.clip();
            ctx.textAlign = 'left';
            ctx.font = 'bold 10px Arial, sans-serif';
            const txt =
              row.category === 'CR'
                ? row.corePiecesNote || ''
                : row.refusalNotation || '55/6.5cm rebound';
            ctx.fillText(txt, colX[8] + 4, cy + 4);
            ctx.restore();
          } else {
            ctx.textAlign = 'center';
            ctx.fillText(
              row.blows0to15 !== null && row.blows0to15 !== undefined ? String(row.blows0to15) : '-',
              colX[8] + colWidths[8] / 2,
              cy + 4
            );
            ctx.fillText(
              row.blows15to30 !== null && row.blows15to30 !== undefined ? String(row.blows15to30) : '-',
              colX[9] + colWidths[9] / 2,
              cy + 4
            );
            ctx.fillText(
              row.blows30to45 !== null && row.blows30to45 !== undefined ? String(row.blows30to45) : '-',
              colX[10] + colWidths[10] / 2,
              cy + 4
            );
            ctx.fillText(
              row.nValue !== null && row.nValue !== undefined ? String(row.nValue) : '-',
              colX[11] + colWidths[11] / 2,
              cy + 4
            );

            if (row.nValue !== null && row.nValue !== undefined) {
              const gx = colX[12] + (Math.min(100, Math.max(0, row.nValue)) / 100) * colWidths[12];
              polyPts.push({ x: gx, y: cy });
            }
          }
        });

        if (polyPts.length > 1) {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(polyPts[0].x, polyPts[0].y);
          for (let i = 1; i < polyPts.length; i++) {
            ctx.lineTo(polyPts[i].x, polyPts[i].y);
          }
          ctx.stroke();
        }

        // Draw Core Drilling Runs linearly inside 10m window
        let lastRunMidY = bodyTop - 20;
        chunk.runs.forEach((run) => {
          const rFrom = Math.max(run.depthFrom, chunk.minDepth);
          const rTo = Math.min(run.depthTo, chunk.maxDepth);
          const y1 = yForLinearDepth(rFrom);
          const y2 = yForLinearDepth(rTo);
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(colX[13], y2);
          ctx.lineTo(R, y2);
          ctx.stroke();

          const midY = Math.max((y1 + y2) / 2 + 4, lastRunMidY + 15);
          if (midY <= y2 + 4 && midY <= bodyTop + bodyH - 4) {
            lastRunMidY = midY;
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 10.5px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(rFrom.toFixed(2), colX[13] + colWidths[13] / 2, midY);
            ctx.fillText(rTo.toFixed(2), colX[14] + colWidths[14] / 2, midY);
            if (run.tcrPercent > 0) {
              ctx.fillText(run.tcrPercent.toFixed(1), colX[15] + colWidths[15] / 2, midY);
            }
            if (run.rqdPercent > 0) {
              ctx.fillText(run.rqdPercent.toFixed(1), colX[16] + colWidths[16] / 2, midY);
            }
          }
        });

        // Termination note on last data sheet
        if (chunk.isLastDataSheet) {
          const termText =
            borehole.terminationNote?.trim() || `Bore Hole terminated at ${summary.totalDrilledDepth.toFixed(2)}m`;
          ctx.save();
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(termText, colX[12] + colWidths[12] / 2, bodyTop + bodyH - 10);
          ctx.restore();
        }

        // Legend Row
        const ly = bodyTop + bodyH;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(L, ly, TW, legendH);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10.5px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          'UDS - Undisturbed Sample          DS - Disturbed Sample          CRR% - Core Recovery in %          RQD% - Rock Quality Designation',
          L + TW / 2,
          ly + 16
        );

        // Simple 3-party Bottom Sign-Off Footer on EVERY Page
        drawCanvasSignOffFooter(ctx, L, TW, ly + legendH, signOffH);

        canvases.push(c);
      }
    } else {
      // CORE-ONLY SHEETS ON 300 DPI CANVAS — STRICTLY 10m PER PAGE WITH ZERO OVERLAP
      for (const chunk of coreChunks) {
        const c = document.createElement('canvas');
        c.width = Math.round(W * DPI_SCALE);
        c.height = Math.round(H * DPI_SCALE);
        const ctx = c.getContext('2d')!;
        ctx.scale(DPI_SCALE, DPI_SCALE);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);

        const L = 44;
        const R = W - 44;
        const TW = R - L; // 1152
        let y = renderCanvasMetaHeader(
          ctx,
          chunk.sheetNumber,
          chunk.minDepth,
          chunk.maxDepth,
          'GEOTECHNICAL CORE LOG REPORT'
        );

        // 11-Column Core Matrix Coordinates (Sum = 1152)
        const colWidths = [
          72,  // 0: Depth from GL
          68,  // 1: Thickness
          66,  // 2: Litho Profile
          224, // 3: Visual Description / Lithology
          72,  // 4: Run From
          72,  // 5: Run To
          68,  // 6: Run Len (m)
          78,  // 7: CRR (%)
          78,  // 8: RQD (%)
          84,  // 9: Wth / Str
          270, // 10: Discontinuities / Remarks
        ];
        const colX: number[] = [L];
        for (let i = 0; i < colWidths.length; i++) colX.push(colX[i] + colWidths[i]);

        const hdrH = 88;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(L, y, TW, hdrH);

        const drawCenteredLines = (cx: number, cy: number, cw: number, ch: number, lines: string[], size = 10.5) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `bold ${size}px Arial, sans-serif`;
          ctx.textAlign = 'center';
          const lineH = size + 3;
          const startY = cy + (ch - lines.length * lineH) / 2 + size;
          lines.forEach((ln, idx) => ctx.fillText(ln, cx + cw / 2, startY + idx * lineH));
        };

        ctx.strokeRect(colX[0], y, colWidths[0], hdrH);
        drawCenteredLines(colX[0], y, colWidths[0], hdrH, ['Depth', 'from GL', '(m)'], 10.5);
        ctx.strokeRect(colX[1], y, colWidths[1], hdrH);
        drawCenteredLines(colX[1], y, colWidths[1], hdrH, ['Thickness', '(m)'], 10.5);
        ctx.strokeRect(colX[2], y, colWidths[2], hdrH);
        drawCenteredLines(colX[2], y, colWidths[2], hdrH, ['Litho', 'Profile'], 10.5);
        ctx.strokeRect(colX[3], y, colWidths[3], hdrH);
        drawCenteredLines(colX[3], y, colWidths[3], hdrH, ['Visual Description /', 'Rock Classification'], 10.5);

        const coreSpanW = colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7] + colWidths[8];
        ctx.strokeRect(colX[4], y, coreSpanW, 32);
        drawCenteredLines(colX[4], y, coreSpanW, 32, ['Core Drilling'], 11);
        ctx.strokeRect(colX[4], y + 32, colWidths[4] + colWidths[5] + colWidths[6], 24);
        drawCenteredLines(colX[4], y + 32, colWidths[4] + colWidths[5] + colWidths[6], 24, ['Run (m)'], 10);
        ctx.strokeRect(colX[7], y + 32, colWidths[7] + colWidths[8], 24);
        drawCenteredLines(colX[7], y + 32, colWidths[7] + colWidths[8], 24, ['Recovery %'], 10);

        ctx.strokeRect(colX[4], y + 56, colWidths[4], hdrH - 56);
        drawCenteredLines(colX[4], y + 56, colWidths[4], hdrH - 56, ['From'], 10);
        ctx.strokeRect(colX[5], y + 56, colWidths[5], hdrH - 56);
        drawCenteredLines(colX[5], y + 56, colWidths[5], hdrH - 56, ['To'], 10);
        ctx.strokeRect(colX[6], y + 56, colWidths[6], hdrH - 56);
        drawCenteredLines(colX[6], y + 56, colWidths[6], hdrH - 56, ['Len'], 10);
        ctx.strokeRect(colX[7], y + 56, colWidths[7], hdrH - 56);
        drawCenteredLines(colX[7], y + 56, colWidths[7], hdrH - 56, ['CRR (%)'], 10);
        ctx.strokeRect(colX[8], y + 56, colWidths[8], hdrH - 56);
        drawCenteredLines(colX[8], y + 56, colWidths[8], hdrH - 56, ['R.Q.D (%)'], 10);

        ctx.strokeRect(colX[9], y, colWidths[9], hdrH);
        drawCenteredLines(colX[9], y, colWidths[9], hdrH, ['Wth /', 'Strength'], 10.5);
        ctx.strokeRect(colX[10], y, colWidths[10], hdrH);
        drawCenteredLines(colX[10], y, colWidths[10], hdrH, ['Discontinuities /', 'Geological Remarks'], 10.5);

        y += hdrH;
        const legendH = 24;
        const signOffH = 52;
        const bodyTop = y;
        const bodyH = H - 38 - signOffH - legendH - bodyTop;
        ctx.strokeRect(L, bodyTop, TW, bodyH);

        const yForCoreDepth = (d: number) => {
          const clamped = Math.min(chunk.maxDepth, Math.max(chunk.minDepth, d));
          return bodyTop + ((clamped - chunk.minDepth) / PAGE_DEPTH_SPAN_M) * bodyH;
        };

        // Light 1m grid lines across body
        for (let m = 1; m < PAGE_DEPTH_SPAN_M; m++) {
          const gy = yForCoreDepth(chunk.minDepth + m);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(L, gy);
          ctx.lineTo(R, gy);
          ctx.stroke();

          ctx.fillStyle = '#94a3b8';
          ctx.font = '9.5px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${(chunk.minDepth + m).toFixed(0)}m`, L + 4, gy - 3);
        }

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        for (let ci = 1; ci < colWidths.length; ci++) {
          ctx.beginPath();
          ctx.moveTo(colX[ci], bodyTop);
          ctx.lineTo(colX[ci], bodyTop + bodyH);
          ctx.stroke();
        }

        // Draw Strata / Lithology left columns strictly aligned to 10m depth scale
        let lastStrataLabelY = bodyTop;
        effectiveStrata.forEach((st) => {
          if (st.depthTo <= chunk.minDepth || st.depthFrom >= chunk.maxDepth) return;
          const d1 = Math.max(st.depthFrom, chunk.minDepth);
          const d2 = Math.min(st.depthTo, chunk.maxDepth);
          const y1 = yForCoreDepth(d1);
          const y2 = yForCoreDepth(d2);
          const h = Math.max(4, y2 - y1);

          drawPatternFill(ctx, colX[2] + 1, y1, colWidths[2] - 2, h, st.patternType, st.profileColor);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(colX[0], y2);
          ctx.lineTo(colX[4], y2);
          ctx.stroke();

          if (y2 - lastStrataLabelY >= 16) {
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'right';
            ctx.fillText(d2.toFixed(2), colX[1] - 5, y2 - 4);
            ctx.fillText((d2 - d1).toFixed(2), colX[2] - 5, y2 - 4);
            lastStrataLabelY = y2;
          }

          if (h >= 16) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(colX[3] + 3, y1 + 1, colWidths[3] - 6, h - 2);
            ctx.clip();
            const lineH = 14;
            const maxLines = Math.max(1, Math.min(5, Math.floor((h - 4) / lineH)));
            const lines = wrapTextLines(st.visualDescription || st.soilOrRockName, 30, maxLines);
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 11px Arial, sans-serif';
            ctx.textAlign = 'center';
            const blockH = lines.length * lineH;
            const startTy = y1 + (h - blockH) / 2 + 10;
            lines.forEach((ln, li) => {
              ctx.fillText(ln, colX[3] + colWidths[3] / 2, startTy + li * lineH);
            });
            ctx.restore();
          }
        });

        // Draw Core Run rows linearly across cols 4..10 with wrapped clipped remarks
        let lastRunCenterY = bodyTop - 16;
        chunk.runs.forEach((run) => {
          const rFrom = Math.max(run.depthFrom, chunk.minDepth);
          const rTo = Math.min(run.depthTo, chunk.maxDepth);
          const ry1 = yForCoreDepth(rFrom);
          const ry2 = yForCoreDepth(rTo);
          const rh = Math.max(4, ry2 - ry1);

          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(colX[4], ry2);
          ctx.lineTo(R, ry2);
          ctx.stroke();

          const cy = Math.max(ry1 + rh / 2 + 4, lastRunCenterY + 15);
          if (cy <= ry2 + 4 && cy <= bodyTop + bodyH - 4) {
            lastRunCenterY = cy;
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(rFrom.toFixed(2), colX[4] + colWidths[4] / 2, cy);
            ctx.fillText(rTo.toFixed(2), colX[5] + colWidths[5] / 2, cy);
            ctx.fillText((rTo - rFrom).toFixed(2), colX[6] + colWidths[6] / 2, cy);
            ctx.fillText(run.tcrPercent.toFixed(1), colX[7] + colWidths[7] / 2, cy);
            ctx.fillText(run.rqdPercent.toFixed(1), colX[8] + colWidths[8] / 2, cy);
            ctx.fillText(`${run.weathering}/${run.strengthGrade}`, colX[9] + colWidths[9] / 2, cy);
          }

          // Wrapped Discontinuities / Remarks strictly clipped inside run box
          if (rh >= 14) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(colX[10] + 4, ry1 + 1, colWidths[10] - 8, rh - 2);
            ctx.clip();
            const note = run.discontinuitiesDescription || run.remarks || run.lithology || '—';
            const lineH = 13;
            const maxLines = Math.max(1, Math.min(4, Math.floor((rh - 4) / lineH)));
            const lines = wrapTextLines(note, 38, maxLines);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#0f172a';
            ctx.font = '10.5px Arial, sans-serif';
            const blockH = lines.length * lineH;
            const startTy = ry1 + (rh - blockH) / 2 + 10;
            lines.forEach((ln, li) => {
              ctx.fillText(ln, colX[10] + 6, startTy + li * lineH);
            });
            ctx.restore();
          }
        });

        if (chunk.isLastDataSheet) {
          const termText =
            borehole.terminationNote?.trim() || `Bore Hole terminated at ${summary.totalDrilledDepth.toFixed(2)}m`;
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11.5px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(termText, colX[4] + (R - colX[4]) / 2, bodyTop + bodyH - 12);
        }

        const ly = bodyTop + bodyH;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(L, ly, TW, legendH);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10.5px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          'CRR% - Core Recovery in %          RQD% - Rock Quality Designation          W1–W6 - Weathering Grade          R0–R6 - ISRM Rock Strength',
          L + TW / 2,
          ly + 16
        );

        // Simple 3-party Bottom Sign-Off Footer on EVERY Page
        drawCanvasSignOffFooter(ctx, L, TW, ly + legendH, signOffH);

        canvases.push(c);
      }
    }

    // 2. Photographic Plates Appendix (when photos present)
    for (let pIdx = 0; pIdx < photoSheets.length; pIdx++) {
      const photoChunk = photoSheets[pIdx];
      const sheetNo = activeDataSheetCount + pIdx + 1;
      const c = document.createElement('canvas');
      c.width = Math.round(W * DPI_SCALE);
      c.height = Math.round(H * DPI_SCALE);
      const ctx = c.getContext('2d')!;
      ctx.scale(DPI_SCALE, DPI_SCALE);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.fillText(`FIELD BORELOG APPENDIX — CORE BOX PHOTOGRAPHS (BORE #${borehole.boreholeId})`, 52, 72);
      ctx.textAlign = 'right';
      ctx.fillText(`Sheet ${sheetNo} of ${totalSheets}`, W - 52, 72);
      ctx.textAlign = 'left';

      let py = 96;
      for (const photo of photoChunk) {
        const cardH = 710;
        ctx.strokeRect(52, py, W - 104, cardH);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(52, py, W - 104, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px Arial, sans-serif';
        ctx.fillText(
          `CORE BOX #${photo.boxNumber} • DEPTH ${photo.depthFrom.toFixed(2)}m TO ${photo.depthTo.toFixed(2)}m (${photo.condition})`,
          66,
          py + 23
        );
        const imgBoxY = py + 36;
        const imgBoxH = cardH - 96;
        const loadedImg = await loadImageSafe(photo.photoUrl);
        if (loadedImg) {
          const sc = Math.min((W - 120) / Math.max(1, loadedImg.width), (imgBoxH - 16) / Math.max(1, loadedImg.height));
          const dw = loadedImg.width * sc;
          const dh = loadedImg.height * sc;
          ctx.drawImage(loadedImg, 52 + (W - 104 - dw) / 2, imgBoxY + (imgBoxH - dh) / 2, dw, dh);
        }
        ctx.fillStyle = '#0f172a';
        ctx.font = '12px Arial, sans-serif';
        ctx.fillText(photo.notes || photo.photoTitle || `Core Box #${photo.boxNumber}`, 66, imgBoxY + imgBoxH + 34);
        py += cardH + 20;
      }

      drawCanvasSignOffFooter(ctx, 44, W - 88, H - 38 - 52, 52);
      canvases.push(c);
    }

    // 3. Optional Tri-Party Sign-Off Sheet
    if (includeSignOffSheet) {
      const sCanvas = document.createElement('canvas');
      sCanvas.width = Math.round(W * DPI_SCALE);
      sCanvas.height = Math.round(H * DPI_SCALE);
      const sCtx = sCanvas.getContext('2d')!;
      sCtx.scale(DPI_SCALE, DPI_SCALE);
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, W, H);
      sCtx.strokeStyle = '#0f172a';
      sCtx.lineWidth = 2;
      sCtx.strokeRect(36, 36, W - 72, H - 72);
      sCtx.fillStyle = '#0f172a';
      sCtx.font = 'bold 16px Arial, sans-serif';
      sCtx.fillText(`FIELD BORELOG SUMMARY & SIGN-OFF — BORE #${borehole.boreholeId}`, 52, 74);

      const signY = 140;
      const signW = (W - 104 - 24) / 3;
      const parties = [
        {
          role: 'LOGGED BY (CONTRACTOR)',
          name: loggedByName,
          desig: borehole.signOff.contractorDesignation || 'Field Geologist',
          date: loggedDate,
          sig: loggedSigImg,
        },
        {
          role: 'VERIFIED BY (PMC)',
          name: verifiedByName,
          desig: borehole.signOff.pmcDesignation || 'PMC Engineer',
          date: verifiedDate,
          sig: verifiedSigImg,
        },
        {
          role: 'ACCEPTED BY (CLIENT)',
          name: acceptedByName,
          desig: borehole.signOff.clientDesignation || 'Client Representative',
          date: acceptedDate,
          sig: acceptedSigImg,
        },
      ];
      for (let i = 0; i < parties.length; i++) {
        const p = parties[i];
        const px = 52 + i * (signW + 12);
        sCtx.strokeRect(px, signY, signW, 240);
        sCtx.fillStyle = '#0f172a';
        sCtx.font = 'bold 12px Arial, sans-serif';
        sCtx.fillText(p.role, px + 14, signY + 28);
        sCtx.fillText(p.name, px + 14, signY + 56);
        sCtx.font = '11px Arial, sans-serif';
        sCtx.fillText(p.desig, px + 14, signY + 80);
        sCtx.strokeRect(px + 14, signY + 100, signW - 28, 96);
        if (p.sig) {
          const sc = Math.min((signW - 40) / Math.max(1, p.sig.width), 80 / Math.max(1, p.sig.height));
          const dw = p.sig.width * sc;
          const dh = p.sig.height * sc;
          sCtx.drawImage(p.sig, px + 14 + (signW - 28 - dw) / 2, signY + 100 + (96 - dh) / 2, dw, dh);
        }
        sCtx.fillText(`Date: ${p.date}`, px + 14, signY + 224);
      }
      canvases.push(sCanvas);
    }

    const safeId = borehole.boreholeId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePrefix = includeSptInReport ? 'Field_Borelog_Report' : 'Geotechnical_Core_Log';
    exportCanvasesAsPdfDocument(canvases, `${filePrefix}_BH_${safeId}_300DPI_A4.pdf`, 'portrait', 'A4');
  };

  const handleDownloadHtml = () => {
    if (!printContainerRef.current) return;
    syncCoreLogForAiTraining(borehole, 'EXPORT_GENERATED');
    const content = printContainerRef.current.innerHTML;
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${includeSptInReport ? 'Field Borelog Report' : 'Geotechnical Core Log Report'} - ${borehole.boreholeId}</title>
  <style>
    @page { size: A4 portrait; margin: 5mm; }
    @media print {
      body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background: #fff !important; padding: 0 !important; }
      .a4-page { page-break-after: always !important; break-after: page !important; box-shadow: none !important; margin: 0 !important; width: 100% !important; min-height: auto !important; }
    }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; background: #e2e8f0; color: #0f172a; margin: 0; padding: 14px; }
    .a4-page { width: 210mm; min-height: 285mm; background: #fff; margin: 0 auto 18px auto; padding: 6mm; border: 1px solid #0f172a; }
    table { border-collapse: collapse; width: 100%; table-layout: fixed; }
    th, td { border: 1px solid #0f172a; padding: 2px 3px; font-size: 9px; overflow-wrap: break-word; }
  </style>
</head>
<body>${content}</body>
</html>`;
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const docPrefix = includeSptInReport ? 'Field_Borelog_Report' : 'Geotechnical_Core_Log';
    triggerSafeBlobDownload(blob, `${docPrefix}_${borehole.boreholeId.replace(/\s+/g, '_')}.html`);
  };

  /**
   * Renders one crisp 17-column Field Borelog Sheet body as a synchronized vector SVG (strictly 10m per page)
   */
  const renderFieldBorelogVectorGrid = (chunk: BorelogPageChunk) => {
    const VW = 740;
    const VH = 640;
    const HDR_H = 72;
    const BODY_Y = HDR_H;
    const BODY_H = VH - BODY_Y;

    const widths = [34, 38, 30, 94, 24, 24, 34, 34, 26, 26, 26, 28, 152, 40, 40, 45, 45]; // Sum = 740
    const colX: number[] = [0];
    for (let i = 0; i < widths.length; i++) colX.push(colX[i] + widths[i]);

    const yForLinearDepth = (depth: number): number => {
      const clamped = Math.min(chunk.maxDepth, Math.max(chunk.minDepth, depth));
      return BODY_Y + ((clamped - chunk.minDepth) / PAGE_DEPTH_SPAN_M) * BODY_H;
    };

    // Anti-collision vertical placement for SPT / sample rows inside 10m body
    const rawRowYs = chunk.rows.map((r) => yForLinearDepth(r.depthM));
    const safeRowYs = computeNonOverlappingRowY(rawRowYs, BODY_Y + 9, BODY_Y + BODY_H - 12, 13);

    // Build N-value polyline coordinates using exact placed row Ys
    const polyPoints: string[] = [];
    chunk.rows.forEach((row, idx) => {
      if (row.category !== 'CR' && !row.isRefusal && typeof row.nValue === 'number' && Number.isFinite(row.nValue)) {
        const gx = colX[12] + (Math.min(100, Math.max(0, row.nValue)) / 100) * widths[12];
        const gy = safeRowYs[idx];
        polyPoints.push(`${gx.toFixed(1)},${gy.toFixed(1)}`);
      }
    });

    const terminationText =
      borehole.terminationNote?.trim() || `Bore Hole terminated at ${summary.totalDrilledDepth.toFixed(2)}m`;

    // Precompute non-overlapping strata label positions
    let lastStrataLabelY = BODY_Y;
    const strataRenderItems = effectiveStrata
      .filter((st) => st.depthTo > chunk.minDepth && st.depthFrom < chunk.maxDepth)
      .map((st) => {
        const d1 = Math.max(st.depthFrom, chunk.minDepth);
        const d2 = Math.min(st.depthTo, chunk.maxDepth);
        const y1 = yForLinearDepth(d1);
        const y2 = yForLinearDepth(d2);
        const h = Math.max(3, y2 - y1);
        const showDepthLabels = y2 - lastStrataLabelY >= 10;
        if (showDepthLabels) lastStrataLabelY = y2;
        const maxLines = h >= 11 ? Math.max(1, Math.min(4, Math.floor((h - 3) / 9))) : 0;
        const descLines = wrapTextLines(st.visualDescription || st.soilOrRockName, 17, maxLines);
        return { st, d1, d2, y1, y2, h, showDepthLabels, descLines };
      });

    // Precompute non-overlapping core run center Ys
    let lastRunMidY = BODY_Y - 12;
    const runRenderItems = chunk.runs.map((run) => {
      const rFrom = Math.max(run.depthFrom, chunk.minDepth);
      const rTo = Math.min(run.depthTo, chunk.maxDepth);
      const y1 = yForLinearDepth(rFrom);
      const y2 = yForLinearDepth(rTo);
      const midY = Math.max((y1 + y2) / 2 + 2.5, lastRunMidY + 10);
      const showNums = midY <= y2 + 3 && midY <= BODY_Y + BODY_H - 4;
      if (showNums) lastRunMidY = midY;
      return { run, rFrom, rTo, y1, y2, midY, showNums };
    });

    const uid = `fb-${chunk.sheetNumber}`;

    return (
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="w-full h-auto block border-x border-b border-slate-950 bg-white"
      >
        <defs>
          <StrataSvgPatternDefs prefix={`report-${uid}`} />
          {strataRenderItems.map((item) => (
            <clipPath key={`clip-st-${uid}-${item.st.id}`} id={`clip-st-${uid}-${item.st.id}`}>
              <rect x={colX[3] + 1.5} y={item.y1 + 0.5} width={widths[3] - 3} height={Math.max(1, item.h - 1)} />
            </clipPath>
          ))}
          {chunk.rows.map((_, rIdx) => (
            <clipPath key={`clip-spt-${uid}-${rIdx}`} id={`clip-spt-${uid}-${rIdx}`}>
              <rect x={colX[8] + 1.5} y={safeRowYs[rIdx] - 6} width={colX[12] - colX[8] - 3} height={12} />
            </clipPath>
          ))}
        </defs>

        {/* HEADER GRID */}
        <g fill="#0f172a" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="7.6">
          <rect x={0} y={0} width={VW} height={HDR_H} fill="#ffffff" stroke="#0f172a" strokeWidth="1" />

          {[1, 2, 3, 4, 6, 7, 12, 13].map((ci) => (
            <line key={`hv-${ci}`} x1={colX[ci]} y1={0} x2={colX[ci]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          ))}

          <text x={colX[0] + widths[0] / 2} y={26} textAnchor="middle">Depth</text>
          <text x={colX[0] + widths[0] / 2} y={37} textAnchor="middle">from</text>
          <text x={colX[0] + widths[0] / 2} y={48} textAnchor="middle">GL (m)</text>

          <text x={colX[1] + widths[1] / 2} y={23} textAnchor="middle">Thickness</text>
          <text x={colX[1] + widths[1] / 2} y={34} textAnchor="middle">of Layer</text>
          <text x={colX[1] + widths[1] / 2} y={45} textAnchor="middle">(m)</text>

          <text x={colX[2] + widths[2] / 2} y={32} textAnchor="middle">Soil</text>
          <text x={colX[2] + widths[2] / 2} y={43} textAnchor="middle">Profile</text>

          <text x={colX[3] + widths[3] / 2} y={32} textAnchor="middle">Visual description</text>
          <text x={colX[3] + widths[3] / 2} y={43} textAnchor="middle">of strata</text>

          <line x1={colX[4]} y1={22} x2={colX[6]} y2={22} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[5]} y1={22} x2={colX[5]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <text x={colX[4] + (widths[4] + widths[5]) / 2} y={14} textAnchor="middle" fontSize="7.1">Sample details</text>
          <text x={colX[4] + widths[4] / 2} y={47} textAnchor="middle">UDS</text>
          <text x={colX[5] + widths[5] / 2} y={47} textAnchor="middle">DS</text>

          <text
            x={colX[6] + widths[6] / 2 + 2}
            y={HDR_H / 2}
            textAnchor="middle"
            transform={`rotate(-90 ${colX[6] + widths[6] / 2 + 2} ${HDR_H / 2})`}
            fontSize="7"
          >
            Wt of sample in Kgm
          </text>

          <line x1={colX[7]} y1={22} x2={colX[12]} y2={22} stroke="#0f172a" strokeWidth="0.9" />
          {[8, 9, 10, 11].map((ci) => (
            <line key={`spt-v-${ci}`} x1={colX[ci]} y1={22} x2={colX[ci]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          ))}
          <text x={colX[7] + (colX[12] - colX[7]) / 2} y={14} textAnchor="middle">SPT- Details</text>
          {[
            { ci: 7, lbl: 'Depth m' },
            { ci: 8, lbl: '0-15 Cm' },
            { ci: 9, lbl: '15-30 Cm' },
            { ci: 10, lbl: '30-45 Cm' },
            { ci: 11, lbl: 'N-Value' },
          ].map(({ ci, lbl }) => {
            const cx = colX[ci] + widths[ci] / 2 + 2;
            const cy = 22 + (HDR_H - 22) / 2;
            return (
              <text key={lbl} x={cx} y={cy} textAnchor="middle" transform={`rotate(-90 ${cx} ${cy})`} fontSize="7.3">
                {lbl}
              </text>
            );
          })}

          <line x1={colX[12]} y1={28} x2={colX[13]} y2={28} stroke="#0f172a" strokeWidth="0.9" />
          <text x={colX[12] + widths[12] / 2} y={12} textAnchor="middle" fontSize="7.6">Graphical Representation</text>
          <text x={colX[12] + widths[12] / 2} y={22} textAnchor="middle" fontSize="7.6">of N value</text>
          {[20, 40, 60, 80, 100].map((val, tIdx) => {
            const tw = widths[12] / 5;
            const tx = colX[12] + tIdx * tw;
            return (
              <g key={`ng-${val}`}>
                {tIdx > 0 && <line x1={tx} y1={28} x2={tx} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />}
                <text x={tx + tw / 2} y={53} textAnchor="middle" fontSize="7.8">
                  {val}
                </text>
              </g>
            );
          })}

          <line x1={colX[13]} y1={28} x2={colX[17]} y2={28} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[15]} y1={28} x2={colX[15]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[13]} y1={46} x2={colX[17]} y2={46} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[14]} y1={46} x2={colX[14]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[16]} y1={46} x2={colX[16]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />

          <text x={colX[13] + (colX[17] - colX[13]) / 2} y={17} textAnchor="middle" fontSize="7.8">Core Drilling</text>
          <text x={colX[13] + (widths[13] + widths[14]) / 2} y={40} textAnchor="middle">Run</text>
          <text x={colX[15] + (widths[15] + widths[16]) / 2} y={40} textAnchor="middle">%</text>
          <text x={colX[13] + widths[13] / 2} y={62} textAnchor="middle">From</text>
          <text x={colX[14] + widths[14] / 2} y={62} textAnchor="middle">To</text>
          <text x={colX[15] + widths[15] / 2} y={57} textAnchor="middle" fontSize="7">CRR</text>
          <text x={colX[15] + widths[15] / 2} y={66} textAnchor="middle" fontSize="7">(%)</text>
          <text x={colX[16] + widths[16] / 2} y={57} textAnchor="middle" fontSize="7">R.Q.D</text>
          <text x={colX[16] + widths[16] / 2} y={66} textAnchor="middle" fontSize="7">(%)</text>
        </g>

        {/* SUBTLE 1m HORIZONTAL GUIDE LINES ACROSS 10m WINDOW */}
        {Array.from({ length: PAGE_DEPTH_SPAN_M - 1 }, (_, i) => i + 1).map((m) => {
          const gy = yForLinearDepth(chunk.minDepth + m);
          return (
            <g key={`gm-${uid}-${m}`}>
              <line x1={0} y1={gy} x2={VW} y2={gy} stroke="#e2e8f0" strokeWidth="0.6" />
              <text x={2} y={gy - 2} fontSize="5.8" fontFamily="monospace" fill="#94a3b8">
                {(chunk.minDepth + m).toFixed(0)}m
              </text>
            </g>
          );
        })}

        {/* BODY COLUMN DIVIDERS */}
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((ci) => (
          <line key={`bv-${ci}`} x1={colX[ci]} y1={BODY_Y} x2={colX[ci]} y2={VH} stroke="#0f172a" strokeWidth="0.9" />
        ))}

        {/* STRATA SOIL PROFILE & VISUAL DESCRIPTION (WRAPPED + CLIPPED + ANTI-OVERLAP) */}
        {strataRenderItems.map(({ st, d1, d2, y1, y2, h, showDepthLabels, descLines }) => {
          const lineH = 8.5;
          const blockH = descLines.length * lineH;
          const startTy = y1 + (h - blockH) / 2 + 6.5;
          return (
            <g key={st.id}>
              <rect x={colX[2] + 0.5} y={y1} width={widths[2] - 1} height={h} fill={st.profileColor || '#94a3b8'} />
              <rect
                x={colX[2] + 0.5}
                y={y1}
                width={widths[2] - 1}
                height={h}
                fill={getPatternFillId(st.patternType, `report-${uid}`)}
              />
              <line x1={colX[0]} y1={y2} x2={colX[4]} y2={y2} stroke="#0f172a" strokeWidth="0.9" />
              {showDepthLabels && (
                <>
                  <text
                    x={colX[1] - 3}
                    y={y2 - 2.5}
                    textAnchor="end"
                    fill="#0f172a"
                    fontSize="7.2"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {d2.toFixed(2)}
                  </text>
                  <text
                    x={colX[2] - 3}
                    y={y2 - 2.5}
                    textAnchor="end"
                    fill="#0f172a"
                    fontSize="7.2"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {(d2 - d1).toFixed(2)}
                  </text>
                </>
              )}
              {descLines.length > 0 && (
                <g clipPath={`url(#clip-st-${uid}-${st.id})`}>
                  {descLines.map((ln, li) => (
                    <text
                      key={`dl-${li}`}
                      x={colX[3] + widths[3] / 2}
                      y={startTy + li * lineH}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize="7.1"
                      fontWeight="700"
                      fontFamily="Arial, sans-serif"
                    >
                      {ln}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}

        {/* SAMPLES & SPT ROWS (ANTI-COLLISION Y + CLIPPED NOTES) */}
        {chunk.rows.map((row, rIdx) => {
          const cy = safeRowYs[rIdx];
          return (
            <g key={`row-${uid}-${rIdx}`} fill="#0f172a" fontFamily="monospace" fontWeight="700" fontSize="7.4">
              {row.category === 'UDS' ? (
                <text x={colX[4] + widths[4] / 2} y={cy + 2.5} textAnchor="middle">
                  {row.sampleNumber}
                </text>
              ) : (
                <text x={colX[5] + widths[5] / 2} y={cy + 2.5} textAnchor="middle">
                  {row.sampleNumber}
                </text>
              )}

              {row.sampleWeightKg !== null && row.sampleWeightKg !== undefined && (
                <text x={colX[6] + widths[6] / 2} y={cy + 2.5} textAnchor="middle">
                  {row.sampleWeightKg.toFixed(2)}
                </text>
              )}

              <text x={colX[7] + widths[7] / 2} y={cy + 2.5} textAnchor="middle">
                {row.depthM.toFixed(2)}
              </text>

              {row.category === 'CR' || row.isRefusal ? (
                <g clipPath={`url(#clip-spt-${uid}-${rIdx})`}>
                  <text x={colX[8] + 2.5} y={cy + 2.5} textAnchor="start" fontFamily="Arial, sans-serif" fontSize="6.9">
                    {row.category === 'CR'
                      ? row.corePiecesNote || ''
                      : row.refusalNotation || '55/6.5cm rebound'}
                  </text>
                </g>
              ) : (
                <>
                  <text x={colX[8] + widths[8] / 2} y={cy + 2.5} textAnchor="middle">
                    {row.blows0to15 !== null && row.blows0to15 !== undefined ? row.blows0to15 : '-'}
                  </text>
                  <text x={colX[9] + widths[9] / 2} y={cy + 2.5} textAnchor="middle">
                    {row.blows15to30 !== null && row.blows15to30 !== undefined ? row.blows15to30 : '-'}
                  </text>
                  <text x={colX[10] + widths[10] / 2} y={cy + 2.5} textAnchor="middle">
                    {row.blows30to45 !== null && row.blows30to45 !== undefined ? row.blows30to45 : '-'}
                  </text>
                  <text x={colX[11] + widths[11] / 2} y={cy + 2.5} textAnchor="middle">
                    {row.nValue !== null && row.nValue !== undefined ? row.nValue : '-'}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {/* N-VALUE POLYLINE */}
        {polyPoints.length > 1 && (
          <polyline
            points={polyPoints.join(' ')}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* CORE DRILLING RUNS */}
        {runRenderItems.map(({ run, rFrom, rTo, y2, midY, showNums }) => (
          <g key={run.id} fill="#0f172a" fontFamily="monospace" fontWeight="700" fontSize="7.4">
            <line x1={colX[13]} y1={y2} x2={VW} y2={y2} stroke="#cbd5e1" strokeWidth="0.7" />
            {showNums && (
              <>
                <text x={colX[13] + widths[13] / 2} y={midY} textAnchor="middle">
                  {rFrom.toFixed(2)}
                </text>
                <text x={colX[14] + widths[14] / 2} y={midY} textAnchor="middle">
                  {rTo.toFixed(2)}
                </text>
                {run.tcrPercent > 0 && (
                  <text x={colX[15] + widths[15] / 2} y={midY} textAnchor="middle">
                    {run.tcrPercent.toFixed(1)}
                  </text>
                )}
                {run.rqdPercent > 0 && (
                  <text x={colX[16] + widths[16] / 2} y={midY} textAnchor="middle">
                    {run.rqdPercent.toFixed(1)}
                  </text>
                )}
              </>
            )}
          </g>
        ))}

        {/* TERMINATION CALLOUT INSIDE N-VALUE GRAPH */}
        {chunk.isLastDataSheet && (
          <text
            x={colX[12] + widths[12] / 2}
            y={VH - 8}
            textAnchor="middle"
            fill="#0f172a"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="700"
            fontSize="7.6"
          >
            {terminationText}
          </text>
        )}
      </svg>
    );
  };

  /**
   * Renders one crisp Core-Only Borelog sheet body (strictly 10m per page) as a synchronized vector SVG
   */
  const renderCoreOnlyVectorGrid = (chunk: CoreLogPageChunk) => {
    const VW = 740;
    const VH = 640;
    const HDR_H = 66;
    const BODY_Y = HDR_H;
    const BODY_H = VH - BODY_Y;

    const widths = [46, 44, 42, 144, 46, 46, 44, 50, 50, 54, 174]; // Sum = 740
    const colX: number[] = [0];
    for (let i = 0; i < widths.length; i++) colX.push(colX[i] + widths[i]);

    const yForCoreDepth = (d: number) => {
      const clamped = Math.min(chunk.maxDepth, Math.max(chunk.minDepth, d));
      return BODY_Y + ((clamped - chunk.minDepth) / PAGE_DEPTH_SPAN_M) * BODY_H;
    };

    const terminationText =
      borehole.terminationNote?.trim() || `Bore Hole terminated at ${summary.totalDrilledDepth.toFixed(2)}m`;

    const uid = `core-${chunk.sheetNumber}`;

    let lastStrataLabelY = BODY_Y;
    const strataRenderItems = effectiveStrata
      .filter((st) => st.depthTo > chunk.minDepth && st.depthFrom < chunk.maxDepth)
      .map((st) => {
        const d1 = Math.max(st.depthFrom, chunk.minDepth);
        const d2 = Math.min(st.depthTo, chunk.maxDepth);
        const y1 = yForCoreDepth(d1);
        const y2 = yForCoreDepth(d2);
        const h = Math.max(4, y2 - y1);
        const showDepthLabels = y2 - lastStrataLabelY >= 10;
        if (showDepthLabels) lastStrataLabelY = y2;
        const maxLines = h >= 11 ? Math.max(1, Math.min(5, Math.floor((h - 3) / 9))) : 0;
        const descLines = wrapTextLines(st.visualDescription || st.soilOrRockName, 26, maxLines);
        return { st, d1, d2, y1, y2, h, showDepthLabels, descLines };
      });

    let lastRunCenterY = BODY_Y - 12;
    const runRenderItems = chunk.runs.map((run) => {
      const rFrom = Math.max(run.depthFrom, chunk.minDepth);
      const rTo = Math.min(run.depthTo, chunk.maxDepth);
      const ry1 = yForCoreDepth(rFrom);
      const ry2 = yForCoreDepth(rTo);
      const rh = Math.max(4, ry2 - ry1);
      const cy = Math.max(ry1 + rh / 2 + 2.5, lastRunCenterY + 10);
      const showNums = cy <= ry2 + 3 && cy <= BODY_Y + BODY_H - 4;
      if (showNums) lastRunCenterY = cy;
      const noteText = run.discontinuitiesDescription || run.remarks || run.lithology || '—';
      const maxNoteLines = rh >= 10 ? Math.max(1, Math.min(4, Math.floor((rh - 3) / 8.5))) : 0;
      const noteLines = wrapTextLines(noteText, 35, maxNoteLines);
      return { run, rFrom, rTo, ry1, ry2, rh, cy, showNums, noteLines };
    });

    return (
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="w-full h-auto block border-x border-b border-slate-950 bg-white"
      >
        <defs>
          <StrataSvgPatternDefs prefix={`report-${uid}`} />
          {strataRenderItems.map((item) => (
            <clipPath key={`clip-st-${uid}-${item.st.id}`} id={`clip-st-${uid}-${item.st.id}`}>
              <rect x={colX[3] + 2} y={item.y1 + 0.5} width={widths[3] - 4} height={Math.max(1, item.h - 1)} />
            </clipPath>
          ))}
          {runRenderItems.map((item) => (
            <clipPath key={`clip-rm-${uid}-${item.run.id}`} id={`clip-rm-${uid}-${item.run.id}`}>
              <rect x={colX[10] + 2} y={item.ry1 + 0.5} width={widths[10] - 4} height={Math.max(1, item.rh - 1)} />
            </clipPath>
          ))}
        </defs>

        {/* HEADER GRID */}
        <g fill="#0f172a" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="7.6">
          <rect x={0} y={0} width={VW} height={HDR_H} fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          {[1, 2, 3, 4, 9, 10].map((ci) => (
            <line key={`chv-${ci}`} x1={colX[ci]} y1={0} x2={colX[ci]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          ))}

          <text x={colX[0] + widths[0] / 2} y={24} textAnchor="middle">Depth</text>
          <text x={colX[0] + widths[0] / 2} y={35} textAnchor="middle">from</text>
          <text x={colX[0] + widths[0] / 2} y={46} textAnchor="middle">GL (m)</text>

          <text x={colX[1] + widths[1] / 2} y={29} textAnchor="middle">Thick.</text>
          <text x={colX[1] + widths[1] / 2} y={40} textAnchor="middle">(m)</text>

          <text x={colX[2] + widths[2] / 2} y={29} textAnchor="middle">Litho</text>
          <text x={colX[2] + widths[2] / 2} y={40} textAnchor="middle">Profile</text>

          <text x={colX[3] + widths[3] / 2} y={29} textAnchor="middle">Visual Description /</text>
          <text x={colX[3] + widths[3] / 2} y={40} textAnchor="middle">Rock Classification</text>

          <line x1={colX[4]} y1={22} x2={colX[9]} y2={22} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[4]} y1={41} x2={colX[9]} y2={41} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[7]} y1={22} x2={colX[7]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[5]} y1={41} x2={colX[5]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[6]} y1={41} x2={colX[6]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />
          <line x1={colX[8]} y1={41} x2={colX[8]} y2={HDR_H} stroke="#0f172a" strokeWidth="0.9" />

          <text x={colX[4] + (colX[9] - colX[4]) / 2} y={14} textAnchor="middle">Core Drilling</text>
          <text x={colX[4] + (colX[7] - colX[4]) / 2} y={34} textAnchor="middle" fontSize="7.3">Run (m)</text>
          <text x={colX[7] + (colX[9] - colX[7]) / 2} y={34} textAnchor="middle" fontSize="7.3">Recovery (%)</text>
          <text x={colX[4] + widths[4] / 2} y={56} textAnchor="middle">From</text>
          <text x={colX[5] + widths[5] / 2} y={56} textAnchor="middle">To</text>
          <text x={colX[6] + widths[6] / 2} y={56} textAnchor="middle">Len</text>
          <text x={colX[7] + widths[7] / 2} y={56} textAnchor="middle">CRR %</text>
          <text x={colX[8] + widths[8] / 2} y={56} textAnchor="middle">RQD %</text>

          <text x={colX[9] + widths[9] / 2} y={29} textAnchor="middle">Wth /</text>
          <text x={colX[9] + widths[9] / 2} y={40} textAnchor="middle">Strength</text>

          <text x={colX[10] + widths[10] / 2} y={29} textAnchor="middle">Discontinuities /</text>
          <text x={colX[10] + widths[10] / 2} y={40} textAnchor="middle">Geological Remarks</text>
        </g>

        {/* SUBTLE 1m HORIZONTAL GUIDE LINES ACROSS 10m WINDOW */}
        {Array.from({ length: PAGE_DEPTH_SPAN_M - 1 }, (_, i) => i + 1).map((m) => {
          const gy = yForCoreDepth(chunk.minDepth + m);
          return (
            <g key={`cgm-${uid}-${m}`}>
              <line x1={0} y1={gy} x2={VW} y2={gy} stroke="#e2e8f0" strokeWidth="0.6" />
              <text x={2.5} y={gy - 2} fontSize="6" fontFamily="monospace" fill="#94a3b8">
                {(chunk.minDepth + m).toFixed(0)}m
              </text>
            </g>
          );
        })}

        {/* BODY COLUMN DIVIDERS */}
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((ci) => (
          <line key={`cbv-${ci}`} x1={colX[ci]} y1={BODY_Y} x2={colX[ci]} y2={VH} stroke="#0f172a" strokeWidth="0.9" />
        ))}

        {/* LITHOLOGY / STRATA PROFILE */}
        {strataRenderItems.map(({ st, d1, d2, y1, y2, h, showDepthLabels, descLines }) => {
          const lineH = 8.5;
          const blockH = descLines.length * lineH;
          const startTy = y1 + (h - blockH) / 2 + 6.5;
          return (
            <g key={st.id}>
              <rect x={colX[2] + 0.5} y={y1} width={widths[2] - 1} height={h} fill={st.profileColor || '#94a3b8'} />
              <rect
                x={colX[2] + 0.5}
                y={y1}
                width={widths[2] - 1}
                height={h}
                fill={getPatternFillId(st.patternType, `report-${uid}`)}
              />
              <line x1={colX[0]} y1={y2} x2={colX[4]} y2={y2} stroke="#0f172a" strokeWidth="0.9" />
              {showDepthLabels && (
                <>
                  <text x={colX[1] - 3} y={y2 - 2.5} textAnchor="end" fill="#0f172a" fontSize="7.4" fontWeight="700" fontFamily="monospace">
                    {d2.toFixed(2)}
                  </text>
                  <text x={colX[2] - 3} y={y2 - 2.5} textAnchor="end" fill="#0f172a" fontSize="7.4" fontWeight="700" fontFamily="monospace">
                    {(d2 - d1).toFixed(2)}
                  </text>
                </>
              )}
              {descLines.length > 0 && (
                <g clipPath={`url(#clip-st-${uid}-${st.id})`}>
                  {descLines.map((ln, li) => (
                    <text
                      key={`cdl-${li}`}
                      x={colX[3] + widths[3] / 2}
                      y={startTy + li * lineH}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize="7.2"
                      fontWeight="700"
                      fontFamily="Arial, sans-serif"
                    >
                      {ln}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}

        {/* CORE RUN ROWS — LINEAR DEPTH ALIGNMENT + WRAPPED CLIPPED REMARKS */}
        {runRenderItems.map(({ run, rFrom, rTo, ry1, ry2, rh, cy, showNums, noteLines }) => {
          const lineH = 8.2;
          const blockH = noteLines.length * lineH;
          const startNy = ry1 + (rh - blockH) / 2 + 6.2;
          return (
            <g key={run.id}>
              <line x1={colX[4]} y1={ry2} x2={VW} y2={ry2} stroke="#cbd5e1" strokeWidth="0.7" />
              {showNums && (
                <g fill="#0f172a" fontFamily="monospace" fontWeight="700" fontSize="7.5">
                  <text x={colX[4] + widths[4] / 2} y={cy} textAnchor="middle">{rFrom.toFixed(2)}</text>
                  <text x={colX[5] + widths[5] / 2} y={cy} textAnchor="middle">{rTo.toFixed(2)}</text>
                  <text x={colX[6] + widths[6] / 2} y={cy} textAnchor="middle">{(rTo - rFrom).toFixed(2)}</text>
                  <text x={colX[7] + widths[7] / 2} y={cy} textAnchor="middle">{run.tcrPercent.toFixed(1)}</text>
                  <text x={colX[8] + widths[8] / 2} y={cy} textAnchor="middle">{run.rqdPercent.toFixed(1)}</text>
                  <text x={colX[9] + widths[9] / 2} y={cy} textAnchor="middle">{`${run.weathering}/${run.strengthGrade}`}</text>
                </g>
              )}
              {noteLines.length > 0 && (
                <g clipPath={`url(#clip-rm-${uid}-${run.id})`}>
                  {noteLines.map((ln, li) => (
                    <text
                      key={`nl-${li}`}
                      x={colX[10] + 3.5}
                      y={startNy + li * lineH}
                      textAnchor="start"
                      fill="#0f172a"
                      fontFamily="Arial, sans-serif"
                      fontSize="7"
                    >
                      {ln}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}

        {chunk.isLastDataSheet && (
          <text
            x={colX[4] + (VW - colX[4]) / 2}
            y={VH - 8}
            textAnchor="middle"
            fill="#0f172a"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="700"
            fontSize="7.6"
          >
            {terminationText}
          </text>
        )}
      </svg>
    );
  };

  const loggedByDisplay = borehole.loggedBy?.trim() || borehole.signOff?.contractorName?.trim() || '—';
  const verifiedByDisplay = borehole.reviewedBy?.trim() || borehole.signOff?.pmcName?.trim() || '—';
  const acceptedByDisplay = borehole.signOff?.clientName?.trim() || '—';
  const loggedDateDisplay = formatDateDmy(borehole.signOff?.contractorDate || borehole.completionDate);
  const verifiedDateDisplay = formatDateDmy(borehole.signOff?.pmcDate || borehole.completionDate);
  const acceptedDateDisplay = formatDateDmy(borehole.signOff?.clientDate || borehole.completionDate);

  const renderPageSignOffFooter = () => (
    <div className="border-x border-b border-slate-950 grid grid-cols-3 text-[9px] text-slate-950 bg-white">
      <div className="border-r border-slate-950 px-2 py-1.5 flex flex-col justify-between min-h-[38px]">
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold">
            Logged by: <span className="font-semibold">{loggedByDisplay}</span>
          </span>
          {loggedDateDisplay !== '—' && <span className="font-mono text-[8px] text-slate-600">{loggedDateDisplay}</span>}
        </div>
        <div className="flex items-end gap-1.5 mt-1">
          <span className="text-[8px] text-slate-600 shrink-0">Sign:</span>
          {borehole.signOff?.contractorSignature ? (
            <img src={borehole.signOff.contractorSignature} alt="Logged by signature" className="h-4 object-contain" />
          ) : (
            <span className="flex-1 border-b border-slate-500 h-2.5" />
          )}
        </div>
      </div>

      <div className="border-r border-slate-950 px-2 py-1.5 flex flex-col justify-between min-h-[38px]">
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold">
            Verified by: <span className="font-semibold">{verifiedByDisplay}</span>
          </span>
          {verifiedDateDisplay !== '—' && <span className="font-mono text-[8px] text-slate-600">{verifiedDateDisplay}</span>}
        </div>
        <div className="flex items-end gap-1.5 mt-1">
          <span className="text-[8px] text-slate-600 shrink-0">Sign:</span>
          {borehole.signOff?.pmcSignature ? (
            <img src={borehole.signOff.pmcSignature} alt="Verified by signature" className="h-4 object-contain" />
          ) : (
            <span className="flex-1 border-b border-slate-500 h-2.5" />
          )}
        </div>
      </div>

      <div className="px-2 py-1.5 flex flex-col justify-between min-h-[38px]">
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold">
            Accepted by: <span className="font-semibold">{acceptedByDisplay}</span>
          </span>
          {acceptedDateDisplay !== '—' && <span className="font-mono text-[8px] text-slate-600">{acceptedDateDisplay}</span>}
        </div>
        <div className="flex items-end gap-1.5 mt-1">
          <span className="text-[8px] text-slate-600 shrink-0">Sign:</span>
          {borehole.signOff?.clientSignature ? (
            <img src={borehole.signOff.clientSignature} alt="Accepted by signature" className="h-4 object-contain" />
          ) : (
            <span className="flex-1 border-b border-slate-500 h-2.5" />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[96vh] overflow-hidden my-auto">
        {/* Top Modal Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-slate-900 text-white">
              <FileText className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{includeSptInReport ? 'Field Borelog Report (with SPT)' : 'Geotechnical Core Log Report'}</span>
                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700">
                  Bore #{borehole.boreholeId}
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {totalSheets} A4 Sheet{totalSheets !== 1 ? 's' : ''} (10m / page)
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {includeSptInReport
                  ? '10m per A4 page: Soil profile, DS/UDS, SPT blow counts & N-value graph, Core CRR / RQD'
                  : '10m per A4 page: Lithology profile, visual description, Run From–To, CRR %, R.Q.D %, Remarks'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Prominent Report Format Switcher */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setIncludeSptInReport(true);
                  setSelectedSheetView('all');
                }}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                  includeSptInReport
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
                title="17-Column IS 1892 Standard Field Borelog (Soil Profile, SPT blow counts 0-15/15-30/30-45cm, N-value graph & Core CRR/RQD)"
              >
                <span>Field Borelog (17-Col SPT)</span>
                <span className="text-[10px] uppercase font-mono px-1 rounded bg-slate-950/15 text-slate-950 font-extrabold">IS 1892</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeSptInReport(false);
                  setSelectedSheetView('all');
                }}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  !includeSptInReport
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
                title="Core-Only Drill Log (Lithology, Run From-To, CRR%, RQD%, Discontinuities)"
              >
                Core-Only Log
              </button>
            </div>

            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSignOffSheet}
                onChange={(e) => setIncludeSignOffSheet(e.target.checked)}
              />
              <span>Summary Sign-Off Sheet</span>
            </label>

            {totalSheets > 1 && (
              <div className="hidden md:flex items-center gap-1 bg-slate-200 dark:bg-slate-800 p-1 rounded-lg text-xs border border-slate-300 dark:border-slate-700 overflow-x-auto max-w-[340px]">
                <button
                  type="button"
                  onClick={() => setSelectedSheetView('all')}
                  className={`px-2 py-1 rounded font-bold cursor-pointer shrink-0 ${
                    selectedSheetView === 'all'
                      ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  All ({totalSheets})
                </button>
                {Array.from({ length: totalSheets }, (_, i) => i + 1).map((sNum) => (
                  <button
                    key={sNum}
                    type="button"
                    onClick={() => setSelectedSheetView(sNum)}
                    className={`px-2 py-1 rounded font-mono font-bold cursor-pointer shrink-0 ${
                      selectedSheetView === sNum
                        ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    S{sNum}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF (300 DPI)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Export HTML</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-black text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>Print (A4)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable A4 Sheets */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-200 dark:bg-slate-950 flex flex-col items-center gap-6">
          <div ref={printContainerRef} className="w-full flex flex-col items-center">
            {/* SECTION 1: FIELD BORELOG (WITH SPT) OR CORE LOG (WITHOUT SPT) SHEETS — STRICTLY 10m PER PAGE */}
            {(includeSptInReport ? dataChunks : coreChunks).map((chunk) => {
              if (selectedSheetView !== 'all' && selectedSheetView !== chunk.sheetNumber) return null;
              return (
                <div
                  key={`fb-sheet-${includeSptInReport ? 'spt' : 'core'}-${chunk.sheetNumber}`}
                  className="a4-page w-full max-w-[210mm] min-h-[285mm] bg-white text-slate-950 p-4 sm:p-5 shadow-xl border border-slate-400 mb-6 flex flex-col justify-between"
                  style={{ boxSizing: 'border-box' }}
                >
                  <div>
                    {/* Top Banner Box */}
                    <div className="border border-slate-950 text-center py-1 font-bold text-xs tracking-wide uppercase mb-1 bg-white">
                      {includeSptInReport ? 'FIELD BORELOG REPORT' : 'GEOTECHNICAL CORE LOG REPORT'} ({chunk.minDepth.toFixed(0)}–{chunk.maxDepth.toFixed(0)}m)
                    </div>

                    {/* 4-Row Borelog Header Table */}
                    <table className="w-full table-fixed border-collapse border border-slate-950 text-[9.5px] leading-tight text-center bg-white">
                      <colgroup>
                        <col className="w-[23%]" />
                        <col className="w-[15%]" />
                        <col className="w-[14%]" />
                        <col className="w-[14%]" />
                        <col className="w-[17%]" />
                        <col className="w-[17%]" />
                      </colgroup>
                      <tbody>
                        <tr>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Name of work</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 truncate" colSpan={5}>
                            {borehole.projectName || '—'}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Location</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate">
                            {borehole.chainageLabel || '—'}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate" colSpan={2}>
                            {coordsLabel}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1">
                            Sheet <span className="font-mono ml-1">{chunk.sheetNumber} ({chunk.minDepth.toFixed(0)}–{chunk.maxDepth.toFixed(0)}m)</span>
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1">
                            Ground water level
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Bore Number</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Location / G.L</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Bore type</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Bore dia</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Ground water Table</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono" rowSpan={2}>
                            {gwlDisplay}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate">
                            {borehole.boreholeId}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate">
                            {borehole.collarElevation !== undefined ? borehole.collarElevation.toFixed(3) : '—'}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 truncate">
                            {borehole.boreType || borehole.drillingMethod || 'Rotary Drilling'}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate">
                            {borehole.boreDiameterMm || borehole.coreDiameter || '150 mm'}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono truncate">
                            {borehole.waterTableDepth !== undefined && borehole.waterTableDepth > 0
                              ? `${borehole.waterTableDepth.toFixed(2)}m`
                              : 'Nil'}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5">Work commenced on:</td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono">
                            {formatDateDmy(borehole.startDate)}
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5" colSpan={2}>
                            Work completed on :
                          </td>
                          <td className="border border-slate-950 font-bold py-0.5 px-1.5 font-mono" colSpan={2}>
                            {formatDateDmy(borehole.completionDate)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Vector Grid (Full 17-Column Field Borelog OR Core-Only Matrix) */}
                    {includeSptInReport
                      ? renderFieldBorelogVectorGrid(chunk as BorelogPageChunk)
                      : renderCoreOnlyVectorGrid(chunk as CoreLogPageChunk)}

                    {/* Bottom Legend Bar */}
                    {includeSptInReport ? (
                      <div className="border-x border-b border-slate-950 py-0.5 px-3 text-[9px] font-bold flex flex-wrap items-center justify-between text-slate-950 bg-white">
                        <span>UDS - Undisturbed Sample</span>
                        <span>DS - Disturbed Sample</span>
                        <span>CRR% - Core Recovery in %</span>
                        <span>RQD% - Rock Quality Designation</span>
                      </div>
                    ) : (
                      <div className="border-x border-b border-slate-950 py-0.5 px-3 text-[9px] font-bold flex flex-wrap items-center justify-between text-slate-950 bg-white">
                        <span>CRR% - Core Recovery in %</span>
                        <span>RQD% - Rock Quality Designation</span>
                        <span>W1–W6 - Weathering Grade</span>
                        <span>R0–R6 - ISRM Strength</span>
                      </div>
                    )}

                    {/* Simple Sign-Off Footer on Every Page */}
                    {renderPageSignOffFooter()}
                  </div>
                </div>
              );
            })}

            {/* SECTION 2: CORE BOX PHOTOGRAPHIC PLATES (IF ANY) */}
            {photoSheets.map((photoChunk, pIdx) => {
              const currentSheetNumber = activeDataSheetCount + pIdx + 1;
              if (selectedSheetView !== 'all' && selectedSheetView !== currentSheetNumber) return null;
              return (
                <div
                  key={`photo-sheet-${pIdx}`}
                  className="a4-page w-full max-w-[210mm] min-h-[285mm] bg-white text-slate-900 p-5 sm:p-6 shadow-xl border border-slate-400 mb-6 flex flex-col justify-between"
                  style={{ boxSizing: 'border-box' }}
                >
                  <div>
                    <div className="border-b-2 border-slate-900 pb-2 mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-black uppercase">
                        APPENDIX A: CORE BOX PHOTOGRAPHIC RECORD — BORE #{borehole.boreholeId}
                      </h3>
                      <span className="text-xs font-mono font-bold">
                        Sheet {currentSheetNumber} of {totalSheets}
                      </span>
                    </div>
                    <div className="space-y-4">
                      {photoChunk.map((photo) => (
                        <div key={photo.id} className="border border-slate-900 rounded overflow-hidden bg-white">
                          <div className="bg-slate-900 text-white px-3 py-1.5 flex items-center justify-between text-xs font-bold">
                            <span>
                              CORE BOX #{photo.boxNumber} &bull; {photo.depthFrom.toFixed(2)}m to {photo.depthTo.toFixed(2)}m
                            </span>
                            <span className="text-amber-300">{photo.condition}</span>
                          </div>
                          <div className="h-56 bg-slate-100 flex items-center justify-center overflow-hidden border-b border-slate-300">
                            {photo.photoUrl ? (
                              <img src={photo.photoUrl} alt={`Box ${photo.boxNumber}`} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-xs text-slate-400">No photograph uploaded</span>
                            )}
                          </div>
                          <div className="p-2.5 text-xs">
                            <div className="font-bold">{photo.photoTitle || `Core Box #${photo.boxNumber}`}</div>
                            <div className="text-slate-600 text-[11px]">{photo.notes || 'Standard core box layout'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-slate-950">
                    {renderPageSignOffFooter()}
                  </div>
                </div>
              );
            })}

            {/* SECTION 3: OPTIONAL TRI-PARTY SIGN-OFF SHEET */}
            {includeSignOffSheet && (() => {
              const currentSheetNumber = totalSheets;
              if (selectedSheetView !== 'all' && selectedSheetView !== currentSheetNumber) return null;
              return (
                <div
                  key="signoff-sheet"
                  className="a4-page w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 p-6 sm:p-8 shadow-xl border border-slate-400 mb-6 flex flex-col justify-between"
                  style={{ boxSizing: 'border-box' }}
                >
                  <div>
                    <div className="border-b-2 border-slate-900 pb-2 mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-black uppercase flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" />
                        <span>FIELD BORELOG VERIFICATION &amp; SIGN-OFF — BORE #{borehole.boreholeId}</span>
                      </h3>
                      <span className="text-xs font-mono font-bold">
                        Sheet {currentSheetNumber} of {totalSheets}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-6 text-center text-xs">
                      <div className="border border-slate-900 p-3">
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">Terminated Depth</span>
                        <span className="text-lg font-black font-mono">{summary.totalDrilledDepth.toFixed(2)} m</span>
                      </div>
                      <div className="border border-slate-900 p-3">
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                          {includeSptInReport ? 'SPT Max / Avg N' : 'Total Core Runs'}
                        </span>
                        <span className="text-lg font-black font-mono">
                          {includeSptInReport
                            ? `${summary.maxNValue ?? '—'} / ${summary.averageNValue ?? '—'}`
                            : `${summary.runCount} Runs`}
                        </span>
                      </div>
                      <div className="border border-slate-900 p-3">
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">Mean CRR / RQD</span>
                        <span className="text-lg font-black font-mono">
                          {summary.averageTcr.toFixed(1)}% / {summary.averageRqd.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="border border-slate-900 p-3 flex flex-col justify-between">
                        <div>
                          <div className="text-[10px] font-black uppercase border-b border-slate-300 pb-1 mb-2">
                            1. Contractor
                          </div>
                          <input
                            type="text"
                            value={borehole.signOff.contractorName || ''}
                            onChange={(e) =>
                              handleUpdateReportBorehole((prev) => ({
                                ...prev,
                                signOff: { ...prev.signOff, contractorName: e.target.value },
                              }))
                            }
                            placeholder="Name..."
                            className="w-full px-1.5 py-1 border border-slate-300 text-xs font-bold mb-1"
                          />
                          <div className="text-[10px] text-slate-600">{borehole.signOff.contractorDesignation}</div>
                        </div>
                        <div className="mt-4 pt-2 border-t border-slate-300">
                          <div className="h-16 border border-slate-300 flex items-center justify-center mb-1">
                            {borehole.signOff.contractorSignature ? (
                              <img
                                src={borehole.signOff.contractorSignature}
                                alt="Contractor Signature"
                                className="max-h-14 object-contain"
                              />
                            ) : (
                              <span className="text-[10px] text-slate-400">[Signature]</span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono">
                            Date: {borehole.signOff.contractorDate || borehole.completionDate || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="border border-slate-900 p-3 flex flex-col justify-between">
                        <div>
                          <div className="text-[10px] font-black uppercase border-b border-slate-300 pb-1 mb-2">
                            2. PMC Consultant
                          </div>
                          <input
                            type="text"
                            value={borehole.signOff.pmcName || ''}
                            onChange={(e) =>
                              handleUpdateReportBorehole((prev) => ({
                                ...prev,
                                signOff: { ...prev.signOff, pmcName: e.target.value },
                              }))
                            }
                            placeholder="Name..."
                            className="w-full px-1.5 py-1 border border-slate-300 text-xs font-bold mb-1"
                          />
                          <div className="text-[10px] text-slate-600">{borehole.signOff.pmcDesignation}</div>
                        </div>
                        <div className="mt-4 pt-2 border-t border-slate-300">
                          <div className="h-16 border border-slate-300 flex items-center justify-center mb-1">
                            {borehole.signOff.pmcSignature ? (
                              <img
                                src={borehole.signOff.pmcSignature}
                                alt="PMC Signature"
                                className="max-h-14 object-contain"
                              />
                            ) : (
                              <span className="text-[10px] text-slate-400">[Signature]</span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono">
                            Date: {borehole.signOff.pmcDate || borehole.completionDate || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="border border-slate-900 p-3 flex flex-col justify-between">
                        <div>
                          <div className="text-[10px] font-black uppercase border-b border-slate-300 pb-1 mb-2">
                            3. Client / Employer
                          </div>
                          <input
                            type="text"
                            value={borehole.signOff.clientName || ''}
                            onChange={(e) =>
                              handleUpdateReportBorehole((prev) => ({
                                ...prev,
                                signOff: { ...prev.signOff, clientName: e.target.value },
                              }))
                            }
                            placeholder="Name..."
                            className="w-full px-1.5 py-1 border border-slate-300 text-xs font-bold mb-1"
                          />
                          <div className="text-[10px] text-slate-600">{borehole.signOff.clientDesignation}</div>
                        </div>
                        <div className="mt-4 pt-2 border-t border-slate-300">
                          <div className="h-16 border border-slate-300 flex items-center justify-center mb-1">
                            {borehole.signOff.clientSignature ? (
                              <img
                                src={borehole.signOff.clientSignature}
                                alt="Client Signature"
                                className="max-h-14 object-contain"
                              />
                            ) : (
                              <span className="text-[10px] text-slate-400">[Signature]</span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono">
                            Date: {borehole.signOff.clientDate || borehole.completionDate || '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};
