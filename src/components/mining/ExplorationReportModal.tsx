import React, { useMemo, useRef, useState } from 'react';
import { Download, FileText, Printer, X, FileDown } from 'lucide-react';
import { MiningDrillHoleRecord } from '../../types/mining';
import {
  computeExplorationSheetWindows,
  exportExplorationSplitsToCsv,
} from '../../engine/explorationLogReferencePreset';
import { ExplorationLogSheetSvg } from './ExplorationLogSheetSvg';
import { exportCanvasesAsPdfDocument } from '../../engine/fieldMappingEngine';

interface ExplorationReportModalProps {
  isOpen: boolean;
  hole: MiningDrillHoleRecord;
  onClose: () => void;
}

export const ExplorationReportModal: React.FC<ExplorationReportModalProps> = ({
  isOpen,
  hole,
  onClose,
}) => {
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);
  const sheets = useMemo(() => computeExplorationSheetWindows(hole), [hole]);
  const [selectedSheetNum, setSelectedSheetNum] = useState<number | 'ALL'>('ALL');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const visibleSheets = useMemo(() => {
    if (selectedSheetNum === 'ALL') return sheets;
    return sheets.filter((s) => s.sheetNumber === selectedSheetNum);
  }, [sheets, selectedSheetNum]);

  if (!isOpen) return null;

  const handleDownloadPdf = async () => {
    if (!sheetContainerRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const svgNodes = Array.from(sheetContainerRef.current.querySelectorAll('svg'));
      if (svgNodes.length === 0) return;

      const canvases: HTMLCanvasElement[] = [];
      const serializer = new XMLSerializer();

      for (const svgEl of svgNodes) {
        const svgStr = serializer.serializeToString(svgEl);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1588; // 2x crisp A4 portrait
            canvas.height = 2246;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            }
            URL.revokeObjectURL(url);
            canvases.push(canvas);
            resolve();
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          img.src = url;
        });
      }

      if (canvases.length > 0) {
        exportCanvasesAsPdfDocument(
          canvases,
          `${hole.holeId.replace(/\s+/g, '_')}_Exploration_Core_Log.pdf`,
          'portrait',
          'A4'
        );
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex flex-col overflow-hidden">
      {/* Top Action Toolbar */}
      <div className="shrink-0 bg-slate-900 border-b border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3 flex-wrap">
          <FileText className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-white whitespace-nowrap">
              Exploration Drill Hole Log (1:100) — {hole.holeId}
            </h2>
            <p className="text-xs text-slate-400">
              {hole.projectName || hole.targetOreZone || 'Project Unassigned'} · {sheets.length}{' '}
              {sheets.length === 1 ? 'Sheet' : 'Sheets'} (10m per A4 Page)
            </p>
          </div>

          {sheets.length > 1 && (
            <select
              value={selectedSheetNum}
              onChange={(e) =>
                setSelectedSheetNum(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono"
            >
              <option value="ALL">All Sheets ({sheets.length})</option>
              {sheets.map((sh) => (
                <option key={sh.sheetNumber} value={sh.sheetNumber}>
                  Sheet {sh.sheetNumber} of {sh.totalSheets} ({sh.startDepthM}–{sh.endDepthM}m)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => exportExplorationSplitsToCsv(hole)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            {isExportingPdf ? 'Generating PDF...' : 'Download PDF (A4)'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print A4
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
            title="Close Report"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Sheets Preview Area */}
      <div
        ref={sheetContainerRef}
        className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-950 print:bg-white print:p-0 space-y-8"
      >
        {visibleSheets.map((sh, idx) => (
          <div
            key={`sheet-${sh.sheetNumber}-${sh.startDepthM}`}
            className="a4-page max-w-[210mm] mx-auto bg-white shadow-2xl print:shadow-none border border-slate-300 print:border-none overflow-hidden"
            style={{
              pageBreakAfter: idx < visibleSheets.length - 1 ? 'always' : 'auto',
              breakAfter: idx < visibleSheets.length - 1 ? 'page' : 'auto',
            }}
          >
            <ExplorationLogSheetSvg hole={hole} sheet={sh} interactive={false} />
          </div>
        ))}
      </div>
    </div>
  );
};
