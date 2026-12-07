import React, { useMemo, useState } from 'react';
import {
  BoreholeRecord,
  StrataLayerRecord,
  StrataProfilePattern,
  SptSampleRecord,
  CoreRunRecord,
  calculateSptNValue,
  hasSptEnabled,
} from '../engine/coreLoggingEngine';

interface FieldBorelogGraphicColumnProps {
  borehole: BoreholeRecord;
  detailed?: boolean;
  showSpt?: boolean;
  selectedDepthM?: number | null;
  onSelectDepth?: (depthM: number) => void;
}

export function inferPatternFromLithology(name?: string): StrataProfilePattern {
  const n = (name || '').toLowerCase();
  if (n.includes('fill') || n.includes('top')) return 'fill';
  if (n.includes('river sand') || n.includes('silty sand') || n.includes('sandstone')) return n.includes('sandstone') ? 'sandstone' : 'sand';
  if (n.includes('clay')) return 'clay';
  if (n.includes('silt')) return 'silt';
  if (n.includes('gravel') || n.includes('cobble')) return 'gravel';
  if (n.includes('shale') || n.includes('slate') || n.includes('phyllite')) return 'shale';
  if (n.includes('quartz')) return 'quartzite';
  if (n.includes('granite') || n.includes('gneiss') || n.includes('gabbro') || n.includes('basalt')) return 'granite';
  if (n.includes('limestone') || n.includes('dolomite') || n.includes('marble')) return 'limestone';
  if (n.includes('schist')) return 'schist';
  return 'shale';
}

export const StrataSvgPatternDefs: React.FC<{ prefix?: string }> = ({ prefix = 'fb' }) => (
  <defs>
    <pattern id={`${prefix}-pat-fill`} width="10" height="10" patternUnits="userSpaceOnUse">
      <line x1="0" y1="10" x2="10" y2="0" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
      <circle cx="3" cy="3" r="0.8" fill="rgba(255,255,255,0.35)" />
    </pattern>
    <pattern id={`${prefix}-pat-sand`} width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.85" fill="rgba(255,255,255,0.42)" />
      <circle cx="6" cy="5.5" r="0.85" fill="rgba(255,255,255,0.35)" />
    </pattern>
    <pattern id={`${prefix}-pat-clay`} width="12" height="6" patternUnits="userSpaceOnUse">
      <line x1="1" y1="2" x2="7" y2="2" stroke="rgba(255,255,255,0.38)" strokeWidth="1" />
      <line x1="5" y1="5" x2="11" y2="5" stroke="rgba(255,255,255,0.32)" strokeWidth="1" />
    </pattern>
    <pattern id={`${prefix}-pat-silt`} width="10" height="8" patternUnits="userSpaceOnUse">
      <line x1="1" y1="3" x2="6" y2="3" stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />
      <circle cx="8" cy="6" r="0.7" fill="rgba(255,255,255,0.4)" />
    </pattern>
    <pattern id={`${prefix}-pat-gravel`} width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3.5" cy="4" r="2" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <circle cx="9" cy="9" r="1.6" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
    </pattern>
    <pattern id={`${prefix}-pat-shale`} width="14" height="7" patternUnits="userSpaceOnUse">
      <line x1="0" y1="2" x2="14" y2="2" stroke="rgba(15,23,42,0.45)" strokeWidth="0.9" />
      <line x1="2" y1="5.5" x2="10" y2="5.5" stroke="rgba(15,23,42,0.35)" strokeWidth="0.9" />
    </pattern>
    <pattern id={`${prefix}-pat-sandstone`} width="10" height="8" patternUnits="userSpaceOnUse">
      <line x1="0" y1="4" x2="10" y2="4" stroke="rgba(15,23,42,0.3)" strokeWidth="0.8" />
      <circle cx="3" cy="2" r="0.7" fill="rgba(15,23,42,0.45)" />
      <circle cx="7.5" cy="6.2" r="0.7" fill="rgba(15,23,42,0.45)" />
    </pattern>
    <pattern id={`${prefix}-pat-quartzite`} width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 10 L5 0 L10 10" fill="none" stroke="rgba(15,23,42,0.3)" strokeWidth="0.9" />
    </pattern>
    <pattern id={`${prefix}-pat-granite`} width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M2 3 H5 M3.5 1.5 V4.5 M6.5 7.5 H9.5 M8 6 V9" stroke="rgba(15,23,42,0.45)" strokeWidth="0.9" />
    </pattern>
    <pattern id={`${prefix}-pat-limestone`} width="16" height="8" patternUnits="userSpaceOnUse">
      <line x1="0" y1="4" x2="16" y2="4" stroke="rgba(15,23,42,0.38)" strokeWidth="0.9" />
      <line x1="0" y1="8" x2="16" y2="8" stroke="rgba(15,23,42,0.38)" strokeWidth="0.9" />
      <line x1="6" y1="0" x2="6" y2="4" stroke="rgba(15,23,42,0.38)" strokeWidth="0.9" />
      <line x1="13" y1="4" x2="13" y2="8" stroke="rgba(15,23,42,0.38)" strokeWidth="0.9" />
    </pattern>
    <pattern id={`${prefix}-pat-schist`} width="12" height="8" patternUnits="userSpaceOnUse">
      <path d="M0 3 Q3 1 6 3 T12 3" fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="0.9" />
      <path d="M0 7 Q3 5 6 7 T12 7" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />
    </pattern>
    <pattern id={`${prefix}-pat-solid`} width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="transparent" />
    </pattern>
  </defs>
);

export function getPatternFillId(pattern: StrataProfilePattern | undefined, prefix = 'fb'): string {
  switch (pattern) {
    case 'fill':
      return `url(#${prefix}-pat-fill)`;
    case 'sand':
      return `url(#${prefix}-pat-sand)`;
    case 'clay':
      return `url(#${prefix}-pat-clay)`;
    case 'silt':
      return `url(#${prefix}-pat-silt)`;
    case 'gravel':
      return `url(#${prefix}-pat-gravel)`;
    case 'shale':
      return `url(#${prefix}-pat-shale)`;
    case 'sandstone':
      return `url(#${prefix}-pat-sandstone)`;
    case 'quartzite':
      return `url(#${prefix}-pat-quartzite)`;
    case 'granite':
      return `url(#${prefix}-pat-granite)`;
    case 'limestone':
      return `url(#${prefix}-pat-limestone)`;
    case 'schist':
      return `url(#${prefix}-pat-schist)`;
    default:
      return `url(#${prefix}-pat-solid)`;
  }
}

export const FieldBorelogGraphicColumn: React.FC<FieldBorelogGraphicColumnProps> = ({
  borehole,
  detailed = false,
  showSpt,
  selectedDepthM = null,
  onSelectDepth,
}) => {
  const sptActive = showSpt !== undefined ? showSpt : hasSptEnabled(borehole);
  const [hoveredSpt, setHoveredSpt] = useState<SptSampleRecord | null>(null);
  const [hoveredStrata, setHoveredStrata] = useState<StrataLayerRecord | null>(null);
  const [hoveredRun, setHoveredRun] = useState<CoreRunRecord | null>(null);

  const runs = useMemo(
    () => [...(borehole.runs || [])].sort((a, b) => a.depthFrom - b.depthFrom),
    [borehole.runs]
  );

  const strataLayers = useMemo(() => {
    const manual = [...(borehole.strataLayers || [])].sort((a, b) => a.depthFrom - b.depthFrom);
    if (manual.length > 0) return manual;
    // Fallback to run lithologies for pure rock core boreholes when no explicit strata table rows were added
    return runs.map((r) => ({
      id: `run-strata-${r.id}`,
      depthFrom: r.depthFrom,
      depthTo: r.depthTo,
      thickness: Number((r.depthTo - r.depthFrom).toFixed(2)),
      soilOrRockName: r.lithology || 'Rock Core',
      visualDescription: `${r.lithology || 'Rock'} (${r.weathering}/${r.strengthGrade})`,
      profileColor: r.lithologyColor || '#64748b',
      patternType: inferPatternFromLithology(r.lithology),
    }));
  }, [borehole.strataLayers, runs]);

  const sptTests = useMemo(
    () => (sptActive ? [...(borehole.sptTests || [])].sort((a, b) => a.depthM - b.depthM) : []),
    [borehole.sptTests, sptActive]
  );

  const maxDepth = useMemo(() => {
    let m = 0;
    strataLayers.forEach((s) => {
      m = Math.max(m, s.depthTo || 0);
    });
    if (sptActive) {
      sptTests.forEach((s) => {
        m = Math.max(m, s.depthM || 0);
      });
    }
    runs.forEach((r) => {
      m = Math.max(m, r.depthTo || 0);
    });
    return m > 0 ? m : 15;
  }, [strataLayers, sptTests, runs, sptActive]);

  const numericSpts = useMemo(() => {
    if (!sptActive) return [];
    return sptTests
      .filter((s) => s.sampleCategory !== 'CR')
      .map((s) => ({
        record: s,
        n: s.nValue ?? calculateSptNValue(s.blows15to30, s.blows30to45, s.isRefusal),
      }));
  }, [sptTests, sptActive]);

  const polylineSegments = useMemo(() => {
    const segments: Array<Array<{ depthM: number; n: number; record: SptSampleRecord }>> = [];
    let current: Array<{ depthM: number; n: number; record: SptSampleRecord }> = [];
    for (const item of numericSpts) {
      if (typeof item.n === 'number' && Number.isFinite(item.n)) {
        current.push({ depthM: item.record.depthM, n: item.n, record: item.record });
      } else {
        if (current.length > 0) {
          segments.push(current);
          current = [];
        }
      }
    }
    if (current.length > 0) segments.push(current);
    return segments;
  }, [numericSpts]);

  // SVG Layout Geometry
  const svgW = detailed ? 760 : 440;
  const topPad = 42;
  const bottomPad = 34;
  const plotH = detailed ? Math.max(540, Math.min(920, maxDepth * 17)) : Math.max(460, Math.min(680, maxDepth * 13));
  const svgH = topPad + plotH + bottomPad;

  const yForDepth = (d: number) => topPad + (Math.min(maxDepth, Math.max(0, d)) / maxDepth) * plotH;

  // Column x-coordinates (adapts seamlessly with or without SPT graph)
  const colDepthX = 6;
  const colDepthW = detailed ? 56 : 44;
  const colSoilX = colDepthX + colDepthW + 4;
  const colSoilW = detailed ? 56 : 38;
  const showDescCol = detailed || !sptActive;
  const colDescX = showDescCol ? colSoilX + colSoilW + 6 : 0;
  const colDescW = !sptActive ? (detailed ? 290 : 148) : detailed ? 142 : 0;
  const colGraphX = sptActive ? (detailed ? colDescX + colDescW + 8 : colSoilX + colSoilW + 10) : 0;
  const colGraphW = sptActive ? (detailed ? 276 : 210) : 0;
  const colCoreX = sptActive ? colGraphX + colGraphW + 10 : colDescX + colDescW + 8;
  const colCoreW = svgW - colCoreX - 8;
  const plotRightX = svgW - 8;

  const xForN = (n: number) => colGraphX + (Math.min(100, Math.max(0, n)) / 100) * colGraphW;

  // Compute pleasant depth tick step
  const tickStep = maxDepth <= 15 ? 1.5 : maxDepth <= 30 ? 3 : 5;
  const depthTicks: number[] = [];
  for (let d = 0; d <= maxDepth + 0.001; d += tickStep) {
    depthTicks.push(parseFloat(d.toFixed(1)));
  }

  const terminationText =
    borehole.terminationNote?.trim() ||
    (maxDepth > 0 ? `Bore Hole terminated at ${maxDepth.toFixed(2)}m` : '');

  const hasAnyData = strataLayers.length > 0 || (sptActive && sptTests.length > 0) || runs.length > 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
      {/* Column Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
            {sptActive ? 'Live Field Borelog Profile & SPT N-Value Chart' : 'Live Borehole Lithology & CRR / RQD Strip'}
          </h3>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            GL: {(borehole.collarElevation ?? 0).toFixed(3)}m &bull; GWT:{' '}
            {borehole.waterTableDepth !== undefined && borehole.waterTableDepth > 0
              ? `${borehole.waterTableDepth.toFixed(2)}m`
              : 'Nil'}{' '}
            &bull; Max: {maxDepth.toFixed(2)}m
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 shrink-0">
          {sptActive && (
            <>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> N-Value
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-rose-500 rotate-45 inline-block" /> Refusal
              </span>
            </>
          )}
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-emerald-400 inline-block" /> CRR
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-sky-400 inline-block" /> RQD
          </span>
        </div>
      </div>

      {/* Live Inspection Readout Strip */}
      <div className="px-3.5 py-1.5 border-b border-slate-800 bg-slate-950/60 min-h-[28px] flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
        {sptActive && hoveredSpt ? (
          <span className="text-amber-300 font-bold truncate">
            {hoveredSpt.sampleCategory} {hoveredSpt.sampleNumber} @ {hoveredSpt.depthM.toFixed(2)}m &rarr;{' '}
            {hoveredSpt.isRefusal
              ? hoveredSpt.refusalNotation || 'REFUSAL'
              : hoveredSpt.sampleCategory === 'CR'
              ? hoveredSpt.corePiecesNote || 'Core Pieces'
              : `Blows: ${hoveredSpt.blows0to15 ?? '-'} / ${hoveredSpt.blows15to30 ?? '-'} / ${hoveredSpt.blows30to45 ?? '-'}  |  N = ${hoveredSpt.nValue ?? calculateSptNValue(hoveredSpt.blows15to30, hoveredSpt.blows30to45) ?? '-'}${hoveredSpt.sampleWeightKg ? `  |  Wt: ${hoveredSpt.sampleWeightKg.toFixed(3)} kg` : ''}`}
          </span>
        ) : hoveredStrata ? (
          <span className="text-sky-300 font-bold truncate">
            {hoveredStrata.depthFrom.toFixed(2)}–{hoveredStrata.depthTo.toFixed(2)}m ({hoveredStrata.thickness.toFixed(2)}m):{' '}
            {hoveredStrata.visualDescription || hoveredStrata.soilOrRockName}
          </span>
        ) : hoveredRun ? (
          <span className="text-emerald-300 font-bold truncate">
            Run #{hoveredRun.runNumber} ({hoveredRun.depthFrom.toFixed(2)}–{hoveredRun.depthTo.toFixed(2)}m): CRR {hoveredRun.tcrPercent.toFixed(1)}% | RQD {hoveredRun.rqdPercent.toFixed(1)}% ({hoveredRun.rqdRating})
          </span>
        ) : (
          <span className="text-slate-500">
            {sptActive
              ? 'Hover or click any N-value node, strata layer, or core run bar to inspect'
              : 'Hover or click any lithology horizon or core run bar to inspect CRR / RQD'}
          </span>
        )}
      </div>

      {/* Graphic SVG Column */}
      <div className="p-2.5 overflow-x-auto bg-slate-950">
        {!hasAnyData ? (
          <div className="h-[360px] flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg p-6">
            <p className="text-xs font-bold text-slate-300">
              {sptActive ? 'No strata, SPT tests, or core runs logged yet.' : 'No core runs or lithology strata logged yet.'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
              {sptActive
                ? 'Add soil strata layers, SPT drive tests, or core drilling runs on the left to plot the live N-value chart and soil profile column.'
                : 'Add diamond core drilling runs (or optional strata layers) on the left to plot the depth-aligned lithology column and CRR / RQD bars.'}
            </p>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={sptActive ? 'Live Field Borelog N-Value Chart and Soil Profile' : 'Live Borehole Lithology and CRR/RQD Strip'}
          >
            <StrataSvgPatternDefs prefix="workspace-fb" />

            {/* Background */}
            <rect x="0" y="0" width={svgW} height={svgH} fill="#020617" />

            {/* Column Top Headers */}
            <g className="font-mono">
              <rect x={colDepthX} y={6} width={colDepthW} height={30} fill="#0f172a" stroke="#334155" strokeWidth="1" />
              <text x={colDepthX + colDepthW / 2} y={24} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="700">
                DEPTH
              </text>

              <rect x={colSoilX} y={6} width={colSoilW} height={30} fill="#0f172a" stroke="#334155" strokeWidth="1" />
              <text x={colSoilX + colSoilW / 2} y={24} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="700">
                {sptActive ? 'SOIL' : 'LITHO'}
              </text>

              {showDescCol && (
                <>
                  <rect x={colDescX} y={6} width={colDescW} height={30} fill="#0f172a" stroke="#334155" strokeWidth="1" />
                  <text x={colDescX + colDescW / 2} y={24} textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="700">
                    {sptActive ? 'STRATA DESCRIPTION' : 'ROCK / STRATA DESCRIPTION'}
                  </text>
                </>
              )}

              {sptActive && (
                <>
                  <rect x={colGraphX} y={6} width={colGraphW} height={15} fill="#0f172a" stroke="#334155" strokeWidth="1" />
                  <text x={colGraphX + colGraphW / 2} y={17} textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="700">
                    GRAPHICAL REPRESENTATION OF N VALUE
                  </text>

                  {[0, 20, 40, 60, 80, 100].map((tick) => {
                    const tx = xForN(tick);
                    return (
                      <g key={`n-axis-${tick}`}>
                        {tick > 0 && (
                          <text
                            x={tick === 100 ? tx - 10 : tx}
                            y={32}
                            textAnchor="middle"
                            fill="#94a3b8"
                            fontSize="9"
                            fontWeight="700"
                          >
                            {tick}
                          </text>
                        )}
                        <line
                          x1={tx}
                          y1={topPad}
                          x2={tx}
                          y2={topPad + plotH}
                          stroke={tick === 0 || tick === 100 ? '#334155' : '#1e293b'}
                          strokeDasharray={tick === 0 || tick === 100 ? undefined : '3 3'}
                          strokeWidth="1"
                        />
                      </g>
                    );
                  })}
                </>
              )}

              <rect x={colCoreX} y={6} width={colCoreW} height={30} fill="#0f172a" stroke="#334155" strokeWidth="1" />
              <text x={colCoreX + colCoreW / 2} y={20} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="700">
                {sptActive ? 'CORE' : 'CORE DRILLING'}
              </text>
              <text x={colCoreX + colCoreW / 2} y={31} textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="600">
                CRR (%) / RQD (%)
              </text>
            </g>

            {/* Outer Borders of Plot Columns */}
            <rect x={colDepthX} y={topPad} width={colDepthW} height={plotH} fill="#090f1d" stroke="#334155" strokeWidth="1" />
            <rect x={colSoilX} y={topPad} width={colSoilW} height={plotH} fill="#090f1d" stroke="#334155" strokeWidth="1" />
            {showDescCol && (
              <rect x={colDescX} y={topPad} width={colDescW} height={plotH} fill="#090f1d" stroke="#334155" strokeWidth="1" />
            )}
            {sptActive && (
              <rect x={colGraphX} y={topPad} width={colGraphW} height={plotH} fill="transparent" stroke="#334155" strokeWidth="1" />
            )}
            <rect x={colCoreX} y={topPad} width={colCoreW} height={plotH} fill="#090f1d" stroke="#334155" strokeWidth="1" />

            {/* Horizontal Depth Ticks */}
            {depthTicks.map((d) => {
              const y = yForDepth(d);
              return (
                <g key={`tick-${d}`}>
                  <line x1={colDepthX} y1={y} x2={plotRightX} y2={y} stroke="#1e293b" strokeWidth="0.7" />
                  <text
                    x={colDepthX + colDepthW - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="#64748b"
                    fontSize="8.5"
                    className="font-mono"
                  >
                    {d.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Strata / Lithology Strips & Boundary Labels */}
            {strataLayers.map((layer) => {
              const y1 = yForDepth(layer.depthFrom);
              const y2 = yForDepth(layer.depthTo);
              const h = Math.max(2, y2 - y1);
              return (
                <g
                  key={layer.id}
                  onMouseEnter={() => setHoveredStrata(layer)}
                  onMouseLeave={() => setHoveredStrata(null)}
                  onClick={() => onSelectDepth?.(layer.depthTo)}
                  className="cursor-pointer"
                >
                  <rect
                    x={colSoilX + 1}
                    y={y1}
                    width={colSoilW - 2}
                    height={h}
                    fill={layer.profileColor || '#64748b'}
                  />
                  <rect
                    x={colSoilX + 1}
                    y={y1}
                    width={colSoilW - 2}
                    height={h}
                    fill={getPatternFillId(layer.patternType, 'workspace-fb')}
                  />
                  <line x1={colSoilX} y1={y2} x2={plotRightX} y2={y2} stroke="#475569" strokeWidth="0.9" />
                  <text
                    x={colDepthX + colDepthW - 4}
                    y={Math.min(topPad + plotH - 2, y2 - 2)}
                    textAnchor="end"
                    fill="#f8fafc"
                    fontSize="8.5"
                    fontWeight="700"
                    className="font-mono"
                  >
                    {layer.depthTo.toFixed(2)}
                  </text>
                  {showDescCol && h >= 13 && (
                    <text
                      x={colDescX + 6}
                      y={y1 + h / 2 + 3}
                      fill="#e2e8f0"
                      fontSize={detailed ? '9' : '8.2'}
                      fontWeight="600"
                    >
                      {(layer.visualDescription || layer.soilOrRockName).slice(0, detailed ? 36 : 22)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Water Table Indicator Line */}
            {borehole.waterTableDepth !== undefined && borehole.waterTableDepth > 0 && borehole.waterTableDepth <= maxDepth && (
              <g>
                <line
                  x1={colSoilX}
                  y1={yForDepth(borehole.waterTableDepth)}
                  x2={plotRightX}
                  y2={yForDepth(borehole.waterTableDepth)}
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                <polygon
                  points={`${(sptActive ? colGraphX : colDescX) + 6},${yForDepth(borehole.waterTableDepth) - 6} ${(sptActive ? colGraphX : colDescX) + 14},${yForDepth(borehole.waterTableDepth) - 6} ${(sptActive ? colGraphX : colDescX) + 10},${yForDepth(borehole.waterTableDepth)}`}
                  fill="#38bdf8"
                />
                <text
                  x={(sptActive ? colGraphX : colDescX) + 17}
                  y={yForDepth(borehole.waterTableDepth) - 3}
                  fill="#38bdf8"
                  fontSize="8.5"
                  fontWeight="700"
                  className="font-mono"
                >
                  GWT {borehole.waterTableDepth.toFixed(2)}m
                </text>
              </g>
            )}

            {/* Selected Depth Indicator */}
            {selectedDepthM !== null && selectedDepthM >= 0 && selectedDepthM <= maxDepth && (
              <line
                x1={colDepthX}
                y1={yForDepth(selectedDepthM)}
                x2={plotRightX}
                y2={yForDepth(selectedDepthM)}
                stroke="#f59e0b"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            )}

            {/* SPT N-Value Polyline Segments & Nodes (Only when SPT Enabled) */}
            {sptActive &&
              polylineSegments.map((seg, sIdx) => {
                const pts = seg.map((pt) => `${xForN(pt.n).toFixed(1)},${yForDepth(pt.depthM).toFixed(1)}`).join(' ');
                return (
                  <polyline
                    key={`seg-${sIdx}`}
                    points={pts}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                );
              })}

            {sptActive &&
              sptTests.map((sp) => {
                const y = yForDepth(sp.depthM);
                const resolvedN = sp.nValue ?? calculateSptNValue(sp.blows15to30, sp.blows30to45, sp.isRefusal);
                if (sp.isRefusal) {
                  const rx = xForN(100) - 6;
                  return (
                    <g
                      key={sp.id}
                      onMouseEnter={() => setHoveredSpt(sp)}
                      onMouseLeave={() => setHoveredSpt(null)}
                      onClick={() => onSelectDepth?.(sp.depthM)}
                      className="cursor-pointer"
                    >
                      <polygon points={`${rx},${y - 5} ${rx + 5},${y} ${rx},${y + 5} ${rx - 5},${y}`} fill="#f43f5e" />
                      <text
                        x={rx - 8}
                        y={y + 3}
                        textAnchor="end"
                        fill="#fda4af"
                        fontSize="8.5"
                        fontWeight="700"
                        className="font-mono"
                      >
                        {sp.refusalNotation || 'REFUSAL'}
                      </text>
                    </g>
                  );
                }
                if (typeof resolvedN === 'number' && Number.isFinite(resolvedN)) {
                  const cx = xForN(resolvedN);
                  return (
                    <g
                      key={sp.id}
                      onMouseEnter={() => setHoveredSpt(sp)}
                      onMouseLeave={() => setHoveredSpt(null)}
                      onClick={() => onSelectDepth?.(sp.depthM)}
                      className="cursor-pointer"
                    >
                      <circle cx={cx} cy={y} r={detailed ? 4 : 3.2} fill="#fbbf24" stroke="#020617" strokeWidth="1" />
                      {(detailed || resolvedN >= 80) && (
                        <text
                          x={cx > colGraphX + colGraphW - 26 ? cx - 6 : cx + 6}
                          y={y + 3}
                          textAnchor={cx > colGraphX + colGraphW - 26 ? 'end' : 'start'}
                          fill="#fde68a"
                          fontSize="8"
                          fontWeight="700"
                          className="font-mono"
                        >
                          {resolvedN}
                        </text>
                      )}
                    </g>
                  );
                }
                return null;
              })}

            {/* Core Drilling Runs Bars (CRR & RQD) */}
            {runs.map((run) => {
              const y1 = yForDepth(run.depthFrom);
              const y2 = yForDepth(run.depthTo);
              const h = Math.max(4, y2 - y1);
              const halfW = (colCoreW - 6) / 2;
              const crrFill = Math.min(1, Math.max(0, run.tcrPercent / 100)) * halfW;
              const rqdFill = Math.min(1, Math.max(0, run.rqdPercent / 100)) * halfW;
              return (
                <g
                  key={run.id}
                  onMouseEnter={() => setHoveredRun(run)}
                  onMouseLeave={() => setHoveredRun(null)}
                  onClick={() => onSelectDepth?.(run.depthTo)}
                  className="cursor-pointer"
                >
                  <rect x={colCoreX + 2} y={y1 + 1} width={crrFill} height={Math.max(2, h - 2)} fill="#10b981" opacity="0.85" />
                  <rect
                    x={colCoreX + 4 + halfW}
                    y={y1 + 1}
                    width={rqdFill}
                    height={Math.max(2, h - 2)}
                    fill={run.rqdPercent >= 75 ? '#38bdf8' : run.rqdPercent >= 50 ? '#f59e0b' : '#f43f5e'}
                    opacity="0.9"
                  />
                  <line x1={colCoreX} y1={y2} x2={colCoreX + colCoreW} y2={y2} stroke="#334155" strokeWidth="0.7" />
                  {h >= 12 && (
                    <text
                      x={colCoreX + colCoreW / 2}
                      y={y1 + h / 2 + 3}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="7.8"
                      fontWeight="700"
                      className="font-mono"
                    >
                      {run.tcrPercent.toFixed(0)}% / {run.rqdPercent.toFixed(0)}%
                    </text>
                  )}
                </g>
              );
            })}

            {/* Termination Note Footer */}
            {terminationText && (
              <g>
                <rect
                  x={sptActive ? colGraphX + 8 : colDescX}
                  y={topPad + plotH + 6}
                  width={sptActive ? colGraphW - 16 : colDescW + colCoreW + 8}
                  height={20}
                  rx="3"
                  fill="#0f172a"
                  stroke="#334155"
                  strokeWidth="1"
                />
                <text
                  x={sptActive ? colGraphX + colGraphW / 2 : colDescX + (colDescW + colCoreW + 8) / 2}
                  y={topPad + plotH + 19}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                >
                  {terminationText}
                </text>
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
};
