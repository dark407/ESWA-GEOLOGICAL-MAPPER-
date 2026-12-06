import React, { useMemo, useState } from 'react';
import {
  calculateGcdTest,
  calculateISystem,
  classifyGcefVid,
  classifyHcfVid,
  createAppendix7UsbT05Preset,
  createBlankISystemInput,
  evaluateSshConvergence,
  ISYSTEM_ADA_OPTIONS,
  ISYSTEM_ADD_OPTIONS,
  ISYSTEM_ADF_OPTIONS,
  ISYSTEM_ADI_OPTIONS,
  ISYSTEM_ADN_OPTIONS,
  ISYSTEM_ADP_OPTIONS,
  ISYSTEM_ADS_OPTIONS,
  ISYSTEM_CPC_OPTIONS,
  ISYSTEM_CSC_OPTIONS,
  ISYSTEM_DFI_OPTIONS,
  ISYSTEM_ETI_OPTIONS,
  ISYSTEM_HGC_OPTIONS,
  ISYSTEM_HGS_OPTIONS,
  ISYSTEM_NOMENCLATURE_GLOSSARY,
  ISYSTEM_PBW_OPTIONS,
  ISYSTEM_PCC_OPTIONS,
  ISYSTEM_PDC_OPTIONS,
  ISYSTEM_PPM_OPTIONS,
  ISYSTEM_PPS_OPTIONS,
  ISYSTEM_SCS_OPTIONS,
  ISYSTEM_SSE_OPTIONS,
  ISystemInput,
  ISystemResult,
  ISystemSelectOption,
  matchDfiIdFromPgaSd,
  matchEtiIdFromPpv,
  matchSseIdFromBhRatio,
  predictUsbmPpv,
  resolveSseFactor,
  USBM_SITE_CONSTANTS_TABLE14,
} from '../engine/iSystemClassificationEngine';
import { BookOpen, Calculator, CheckCircle2, RotateCcw, Sliders } from 'lucide-react';

interface ISystemClassificationPanelProps {
  value: ISystemInput;
  onChange: (next: ISystemInput) => void;
  theme?: 'dark' | 'light';
  defaultStructureType?: 'UndS' | 'SurS';
  defaultOpeningDmm?: number;
  defaultOpeningHmm?: number;
  onApplySupportRecommendation?: (result: ISystemResult) => void;
}

const INDEX_SECTIONS = [
  { id: 'ai', code: 'Ai', title: '1. Armature (Ai)' },
  { id: 'ci', code: 'Ci', title: '2. Configuration (Ci)' },
  { id: 'hi', code: 'Hi', title: '3. Hydro (Hi)' },
  { id: 'pi', code: 'Pi', title: '4. Properties (Pi)' },
  { id: 'si', code: 'Si', title: '5. Strength (Si)' },
  { id: 'dfi', code: 'DFi', title: '6. Dynamic (DFi)' },
  { id: 'eti', code: 'ETi', title: '7. Excavation (ETi)' },
] as const;

type IndexSectionKey = (typeof INDEX_SECTIONS)[number]['id'];

export const ISystemClassificationPanel: React.FC<ISystemClassificationPanelProps> = ({
  value,
  onChange,
  theme = 'dark',
  defaultStructureType = 'UndS',
  defaultOpeningDmm = 8000,
  defaultOpeningHmm = 8000,
  onApplySupportRecommendation,
}) => {
  const isLight = theme === 'light';
  const [activeIndexTab, setActiveIndexTab] = useState<IndexSectionKey>('ai');
  const [outputView, setOutputView] = useState<'iclass' | 'igc' | 'nomenclature'>('iclass');
  const [showGcdCalc, setShowGcdCalc] = useState<boolean>(false);
  const [showSfCalc, setShowSfCalc] = useState<boolean>(false);
  const [showVidCalc, setShowVidCalc] = useState<boolean>(false);
  const [showSshCalc, setShowSshCalc] = useState<boolean>(false);
  const [nomenclatureSearch, setNomenclatureSearch] = useState<string>('');
  const [appliedBanner, setAppliedBanner] = useState<boolean>(false);

  const result = useMemo(() => calculateISystem(value), [value]);

  const updateField = (patch: Partial<ISystemInput>) => {
    onChange({ ...value, ...patch });
  };

  // Surface colors tuned for 60-30-10 discipline in both Dark & Light modes
  const cardCls = isLight
    ? 'bg-white border border-slate-200 text-slate-900'
    : 'bg-slate-900/95 border border-slate-800 text-slate-100';
  const subCardCls = isLight
    ? 'bg-slate-50 border border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border border-slate-800 text-slate-100';
  const inputCls = isLight
    ? 'bg-white border border-slate-300 text-slate-900 focus:border-cyan-600 focus:outline-none'
    : 'bg-slate-950 border border-slate-700 text-slate-100 focus:border-cyan-500 focus:outline-none';
  const mutedCls = isLight ? 'text-slate-500' : 'text-slate-400';

  const renderOptionGroup = (
    title: string,
    symbol: string,
    selectedId: string | null,
    options: ISystemSelectOption[],
    onSelect: (opt: ISystemSelectOption) => void,
    disabledNote?: string
  ) => (
    <div className={`rounded-lg p-2.5 space-y-2 ${subCardCls}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold tracking-tight">
          <span className={isLight ? 'text-cyan-700 font-mono mr-1.5' : 'text-cyan-400 font-mono mr-1.5'}>
            {symbol}
          </span>
          <span>{title}</span>
        </div>
        <div className="text-[11px] font-mono tabular-nums font-bold">
          {selectedId
            ? (() => {
                const found = options.find((o) => o.id === selectedId);
                return found ? found.value.toFixed(2) : '—';
              })()
            : <span className="text-amber-500">Not Selected</span>}
        </div>
      </div>

      {disabledNote && (
        <div className={`text-[10.5px] font-mono px-2 py-1 rounded border ${
          isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-950/40 border-amber-800/60 text-amber-300'
        }`}>
          {disabledNote}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {options.map((opt) => {
          const isSelected = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt)}
              disabled={Boolean(disabledNote)}
              className={`text-left px-2.5 py-1.5 rounded border text-[11px] transition-colors flex items-center justify-between gap-2 ${
                disabledNote
                  ? 'opacity-45 cursor-not-allowed border-slate-800/40'
                  : isSelected
                  ? isLight
                    ? 'bg-cyan-50 border-cyan-600 text-slate-950 font-semibold cursor-pointer'
                    : 'bg-cyan-950/70 border-cyan-500 text-cyan-100 font-semibold cursor-pointer'
                  : isLight
                  ? 'bg-white border-slate-200 hover:border-slate-400 text-slate-700 cursor-pointer'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300 cursor-pointer'
              }`}
            >
              <span className="min-w-0 leading-snug">
                <span className="block">{opt.label}</span>
                {opt.secondaryLabel && (
                  <span className={`block text-[9.5px] ${mutedCls}`}>{opt.secondaryLabel}</span>
                )}
              </span>
              <span
                className={`font-mono tabular-nums text-[10.5px] font-bold shrink-0 ${
                  isSelected
                    ? isLight
                      ? 'text-cyan-700'
                      : 'text-cyan-300'
                    : mutedCls
                }`}
              >
                {opt.value.toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const sectionScoreDisplay = (key: IndexSectionKey): string => {
    if (key === 'ai') return result.ai !== null ? result.ai.toFixed(2) : '—';
    if (key === 'ci') return result.ci !== null ? result.ci.toFixed(2) : '—';
    if (key === 'hi') return result.hi !== null ? result.hi.toFixed(2) : '—';
    if (key === 'pi') return result.pi !== null ? result.pi.toFixed(2) : '—';
    if (key === 'si') return result.si !== null ? result.si.toFixed(2) : '—';
    if (key === 'dfi') return result.dfi !== null ? result.dfi.toFixed(2) : '—';
    return result.eti !== null ? result.eti.toFixed(2) : '—';
  };

  // SVG charts generator for Section 5 / Fig 13 / Fig 24d
  const igcCharts = useMemo(() => {
    const curI = result.iValue;
    const intactUcs =
      value.specifiedIntactUcsMpa > 0
        ? value.specifiedIntactUcsMpa
        : ISYSTEM_SCS_OPTIONS.find((o) => o.id === value.scsId)?.representativeUcsMpa ?? 10;

    const specs: Array<{
      id: string;
      title: string;
      yLabel: string;
      yMin: number;
      yMax: number;
      yTicks: number[];
      fn: (i: number) => number;
      formatVal: (y: number) => string;
      color: string;
    }> = [
      {
        id: 'eg',
        title: 'Modulus of Deformation',
        yLabel: 'Eg (GPa)',
        yMin: 0,
        yMax: 150,
        yTicks: [0, 50, 100, 150],
        fn: (i) => Math.exp(0.05 * i) - 1,
        formatVal: (y) => `${y.toFixed(2)} GPa`,
        color: '#06b6d4',
      },
      {
        id: 'nug',
        title: "Poisson's Ratio",
        yLabel: 'νg',
        yMin: 0.1,
        yMax: 0.5,
        yTicks: [0.1, 0.2, 0.3, 0.4, 0.5],
        fn: (i) => 0.5 - 0.004 * i,
        formatVal: (y) => y.toFixed(3),
        color: '#10b981',
      },
      {
        id: 'scg',
        title: 'Compressive Strength Ratio',
        yLabel: 'σcg / σc',
        yMin: 0,
        yMax: 1.05,
        yTicks: [0, 0.25, 0.5, 0.75, 1],
        fn: (i) => 0.007 * Math.exp(0.05 * i),
        formatVal: (y) => `${y.toFixed(3)} (${(y * intactUcs).toFixed(3)} MPa)`,
        color: '#f59e0b',
      },
      {
        id: 'stg',
        title: 'Tensile Strength Ratio',
        yLabel: 'σtg / σcg',
        yMin: -1.05,
        yMax: 0,
        yTicks: [-1, -0.75, -0.5, -0.25, 0],
        fn: (i) => -Math.exp(0.04 * i - 4),
        formatVal: (y) => y.toFixed(3),
        color: '#ef4444',
      },
      {
        id: 'cg',
        title: 'Cohesion Ratio',
        yLabel: 'Cg / σcg',
        yMin: 0,
        yMax: 0.3,
        yTicks: [0, 0.1, 0.2, 0.3],
        fn: (i) => 0.002 * Math.exp(0.05 * i),
        formatVal: (y) => y.toFixed(3),
        color: '#8b5cf6',
      },
      {
        id: 'phig',
        title: 'Internal Friction Angle',
        yLabel: 'φg (°)',
        yMin: 0,
        yMax: 70,
        yTicks: [0, 20, 40, 60, 70],
        fn: (i) => 15 + 0.55 * i,
        formatVal: (y) => `${y.toFixed(2)}°`,
        color: '#38bdf8',
      },
    ];

    return specs.map((spec) => {
      const W = 250;
      const H = 132;
      const padL = 36;
      const padR = 10;
      const padT = 12;
      const padB = 22;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const mapX = (i: number) => padL + (i / 100) * plotW;
      const mapY = (y: number) =>
        padT + plotH - ((Math.max(spec.yMin, Math.min(spec.yMax, y)) - spec.yMin) / (spec.yMax - spec.yMin)) * plotH;

      const pts: string[] = [];
      for (let i = 0; i <= 100; i += 2) {
        pts.push(`${mapX(i).toFixed(1)},${mapY(spec.fn(i)).toFixed(1)}`);
      }
      const curY = curI !== null ? spec.fn(curI) : null;
      return {
        ...spec,
        W,
        H,
        padL,
        padR,
        padT,
        padB,
        plotW,
        plotH,
        mapX,
        mapY,
        polyline: pts.join(' '),
        curX: curI !== null ? mapX(curI) : null,
        curYPos: curY !== null ? mapY(curY) : null,
        curYVal: curY,
      };
    });
  }, [result.iValue, value.specifiedIntactUcsMpa, value.scsId]);

  const filteredGlossary = useMemo(() => {
    const q = nomenclatureSearch.trim().toLowerCase();
    if (!q) return ISYSTEM_NOMENCLATURE_GLOSSARY;
    return ISYSTEM_NOMENCLATURE_GLOSSARY.filter(
      (g) => g.code.toLowerCase().includes(q) || g.meaning.toLowerCase().includes(q)
    );
  }, [nomenclatureSearch]);

  const gcdCalcLive = useMemo(
    () =>
      calculateGcdTest(
        value.gcdTest || { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3.0 }
      ),
    [value.gcdTest]
  );

  const usbmPpvLive = useMemo(() => {
    const tool = value.vidTool;
    if (!tool) return 0;
    return predictUsbmPpv({
      c1: tool.c1,
      c2: tool.c2,
      distanceM: tool.distanceM,
      maxChargePerDelayKg: tool.maxChargePerDelayKg,
    });
  }, [value.vidTool]);

  const gcefLive = useMemo(() => {
    const pre = Math.max(0.01, value.vidTool?.gcdPre || 1);
    const post = Math.max(0, value.vidTool?.gcdPost || pre);
    const ratio = Number((post / pre).toFixed(2));
    return { ratio, vid: classifyGcefVid(ratio) };
  }, [value.vidTool]);

  const hcfLive = useMemo(() => {
    const hc = Math.max(0, value.vidTool?.sumHalfCastM || 0);
    const ch = Math.max(0.01, value.vidTool?.sumContourHoleM || 1);
    const hcf = Number(((hc / ch) * 100).toFixed(1));
    return { hcf, vid: classifyHcfVid(hcf) };
  }, [value.vidTool]);

  const sshLive = useMemo(
    () => evaluateSshConvergence(value.convergenceMm || 0, value.openingDimensionDmm),
    [value.convergenceMm, value.openingDimensionDmm]
  );

  const sfScalingLive = useMemo(() => {
    const s = value.seismicScaling || { pgaG: 0.25, scalingFactor: 1.2, momentMagnitudeM: 6.5 };
    const pgaSdBySf = Number((s.pgaG * s.scalingFactor).toFixed(3));
    const msf = Math.min(1.8, Number((6.9 * Math.exp(-s.momentMagnitudeM / 4) - 0.058).toFixed(3)));
    const pgaSdByMsf = Number((s.pgaG * msf).toFixed(3));
    return { pgaSdBySf, msf, pgaSdByMsf };
  }, [value.seismicScaling]);

  const adiBlockedReason = useMemo(() => {
    if (value.soilMediumMode) {
      return 'Soil Medium Mode active — Table 2 assigns a_di = 0.00 automatically.';
    }
    const adn = ISYSTEM_ADN_OPTIONS.find((o) => o.id === value.adnId);
    const ads = ISYSTEM_ADS_OPTIONS.find((o) => o.id === value.adsId);
    if (adn && ads && (adn.value < 2.5 || ads.value < 4.0)) {
      return `Table 2 Continuum Rule active (a_dn=${adn.value.toFixed(2)}, a_ds=${ads.value.toFixed(2)}): requires a_dn ≥ 2.50 AND a_ds ≥ 4.00 for a_di; otherwise a_di = 0.00.`;
    }
    return undefined;
  }, [value.soilMediumMode, value.adnId, value.adsId]);

  return (
    <div className="space-y-3">
      {/* 1. COMPACT CONTEXT & CALIBRATION RIBBON */}
      <div className={`rounded-lg p-3 space-y-2.5 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-cyan-800' : 'text-cyan-300'}`}>
                I-System: Index of Ground-Structure (Bineshian 2021 Edition)
              </span>
              <span className={`text-[10.5px] font-mono ${mutedCls}`}>
                (I) = (Ai + Ci + Hi + Pi + Si) × DFi × ETi
              </span>
            </div>
            <div className={`text-[10.5px] mt-0.5 ${mutedCls}`}>
              Independent Rock &amp; Soil Ground-Structure Classification · Underground (UndS) &amp; Surface/Semi-surface (SurS)
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange(createAppendix7UsbT05Preset())}
              className={`px-2.5 py-1 rounded border text-[11px] font-mono font-semibold cursor-pointer ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-cyan-300'
              }`}
              title="Load exact worked verification case from PDF Appendix 7 (USBRL-T05, (I)=25, (I)-08)"
            >
              Load Appendix 7 Example (USBRL-T05)
            </button>
            <button
              type="button"
              onClick={() =>
                onChange(
                  createBlankISystemInput({
                    structureType: defaultStructureType,
                    openingDimensionDmm: defaultOpeningDmm,
                    openingHeightHmm: defaultOpeningHmm,
                  })
                )
              }
              className={`px-2.5 py-1 rounded border text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Geometry, Structure Type, Soil Switch & Stress Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              Structure Type
            </label>
            <div className={`grid grid-cols-2 rounded border overflow-hidden ${isLight ? 'border-slate-300' : 'border-slate-700'}`}>
              {(['UndS', 'SurS'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => updateField({ structureType: st })}
                  className={`py-1 px-2 font-mono font-bold text-[11px] cursor-pointer ${
                    value.structureType === st
                      ? 'bg-cyan-600 text-white'
                      : isLight
                      ? 'bg-white text-slate-700 hover:bg-slate-100'
                      : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              Medium Type
            </label>
            <div className={`grid grid-cols-2 rounded border overflow-hidden ${isLight ? 'border-slate-300' : 'border-slate-700'}`}>
              <button
                type="button"
                onClick={() => updateField({ soilMediumMode: false })}
                className={`py-1 px-2 font-mono font-bold text-[11px] cursor-pointer ${
                  !value.soilMediumMode
                    ? 'bg-cyan-600 text-white'
                    : isLight
                    ? 'bg-white text-slate-700'
                    : 'bg-slate-950 text-slate-400'
                }`}
              >
                Rock
              </button>
              <button
                type="button"
                onClick={() => updateField({ soilMediumMode: true })}
                className={`py-1 px-2 font-mono font-bold text-[11px] cursor-pointer ${
                  value.soilMediumMode
                    ? 'bg-amber-600 text-white'
                    : isLight
                    ? 'bg-white text-slate-700'
                    : 'bg-slate-950 text-slate-400'
                }`}
                title="Assigns Table 2 Armature parameters to n/a or Granular (soil mass)"
              >
                Soil
              </button>
            </div>
          </div>

          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              {value.structureType === 'SurS' ? 'Berm B (mm)' : 'Opening D (mm)'}
            </label>
            <input
              type="number"
              min={500}
              step={100}
              value={value.openingDimensionDmm}
              onChange={(e) => {
                const nextD = Math.max(500, Number(e.target.value) || 500);
                updateField({
                  openingDimensionDmm: nextD,
                  sseId: matchSseIdFromBhRatio(nextD / Math.max(500, value.openingHeightHmm)),
                });
              }}
              className={`w-full rounded px-2 py-1 font-mono tabular-nums text-xs ${inputCls}`}
            />
          </div>

          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              Height H (mm) · B/H={result.bhRatio}
            </label>
            <input
              type="number"
              min={500}
              step={100}
              value={value.openingHeightHmm}
              onChange={(e) => {
                const nextH = Math.max(500, Number(e.target.value) || 500);
                updateField({
                  openingHeightHmm: nextH,
                  sseId: matchSseIdFromBhRatio(value.openingDimensionDmm / nextH),
                });
              }}
              className={`w-full rounded px-2 py-1 font-mono tabular-nums text-xs ${inputCls}`}
            />
          </div>

          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              {value.structureType === 'UndS' ? 'Virgin Stress Ratio' : 'Surface Mode'}
            </label>
            {value.structureType === 'UndS' ? (
              <select
                value={value.stressRegime}
                onChange={(e) =>
                  updateField({
                    stressRegime: e.target.value as ISystemInput['stressRegime'],
                  })
                }
                className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
              >
                <option value="SIGMA_V_GE_SIGMA_H">σv ≥ σh (Gravity Dom.)</option>
                <option value="SIGMA_V_LT_SIGMA_H">σv &lt; σh (Tectonic Dom.)</option>
              </select>
            ) : (
              <div className={`rounded px-2 py-1 font-mono text-[11px] border ${subCardCls}`}>
                SurS Table 6 &amp; 10
              </div>
            )}
          </div>

          <div>
            <label className={`block text-[10px] font-mono uppercase mb-1 ${mutedCls}`}>
              Intact σc (MPa) for (I)-GC
            </label>
            <input
              type="number"
              min={0.01}
              step={0.5}
              value={value.specifiedIntactUcsMpa}
              onChange={(e) =>
                updateField({
                  specifiedIntactUcsMpa: Math.max(0.01, Number(e.target.value) || 0.01),
                })
              }
              className={`w-full rounded px-2 py-1 font-mono tabular-nums text-xs ${inputCls}`}
            />
          </div>
        </div>
      </div>

      {/* 2. ASYMMETRIC SPLIT WORKSPACE: LEFT INPUT PARAMETERS (7 COLS) / RIGHT OUTPUT TELEMETRY (5 COLS) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        {/* LEFT COLUMN: 7 PARAMETER GROUPS */}
        <div className="xl:col-span-7 space-y-2.5">
          {/* Index Section Switcher Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1">
            {INDEX_SECTIONS.map((sec) => {
              const active = activeIndexTab === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveIndexTab(sec.id)}
                  className={`px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-cyan-600 border-cyan-700 text-white'
                        : 'bg-cyan-950/90 border-cyan-500 text-cyan-100'
                      : isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase opacity-80 truncate">{sec.code}</div>
                  <div className="text-xs font-mono tabular-nums font-bold">
                    {sectionScoreDisplay(sec.id)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Parameter Section */}
          <div className={`rounded-lg p-3 space-y-2.5 ${cardCls}`}>
            {activeIndexTab === 'ai' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.1 Armature Index (Ai) — Eq 2 &amp; Table 2 (Max 20.00 pts)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>
                      Ai = (adn + ads + adi) × ada × add × adf × adp
                    </div>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    Ai = {result.ai !== null ? result.ai.toFixed(2) : 'Incomplete'}
                  </div>
                </div>

                {value.soilMediumMode ? (
                  <div className={`rounded p-3 border text-xs ${subCardCls}`}>
                    <div className="font-bold text-amber-400 mb-1">
                      Soil Medium Mode Active — "n/a or Granular" Selected for Table 2
                    </div>
                    <p className={mutedCls}>
                      Per Section 3.1 (Table 2), when the ground is a soil mass (granular medium rather than discontinuum),
                      adn = 0.00, ads = 0.00, adi = 0.00, and ada = add = adf = adp = 1.00, giving Ai = 0.00.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {renderOptionGroup(
                      'Discontinuity Number / m (scanline average)',
                      'adn',
                      value.adnId,
                      ISYSTEM_ADN_OPTIONS,
                      (opt) => updateField({ adnId: opt.id })
                    )}
                    {renderOptionGroup(
                      'Discontinuity Set/s',
                      'ads',
                      value.adsId,
                      ISYSTEM_ADS_OPTIONS,
                      (opt) => updateField({ adsId: opt.id })
                    )}
                    {renderOptionGroup(
                      'Discontinuity Inclination (Most unfavourable set dip°)',
                      'adi',
                      adiBlockedReason ? 'adi_na_granular' : value.adiId,
                      ISYSTEM_ADI_OPTIONS,
                      (opt) => updateField({ adiId: opt.id }),
                      adiBlockedReason
                    )}
                    {renderOptionGroup(
                      'Discontinuity Aperture',
                      'ada',
                      value.adaId,
                      ISYSTEM_ADA_OPTIONS,
                      (opt) => updateField({ adaId: opt.id })
                    )}
                    {renderOptionGroup(
                      'Discontinuity Disintegration (Weathering/Alteration)',
                      'add',
                      value.addId,
                      ISYSTEM_ADD_OPTIONS,
                      (opt) => updateField({ addId: opt.id })
                    )}
                    {renderOptionGroup(
                      'Discontinuity Friction',
                      'adf',
                      value.adfId,
                      ISYSTEM_ADF_OPTIONS,
                      (opt) => updateField({ adfId: opt.id })
                    )}
                    {renderOptionGroup(
                      `Discontinuity Persistency (D or B = ${value.openingDimensionDmm} mm)`,
                      'adp',
                      value.adpId,
                      ISYSTEM_ADP_OPTIONS,
                      (opt) => updateField({ adpId: opt.id })
                    )}
                  </div>
                )}
              </>
            )}

            {activeIndexTab === 'ci' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.2 Configuration Index (Ci) — Eq 3 &amp; Table 3 (Max 20.00 pts)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>Ci = cpc × csc</div>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    Ci = {result.ci !== null ? result.ci.toFixed(2) : 'Incomplete'}
                  </div>
                </div>

                {renderOptionGroup(
                  'Problematical Configuration of Ground',
                  'cpc',
                  value.cpcId,
                  ISYSTEM_CPC_OPTIONS,
                  (opt) =>
                    updateField({
                      cpcId: opt.id,
                      specialBehaviors: {
                        bp: opt.specialFlag === 'BP' ? true : value.specialBehaviors.bp,
                        td: opt.specialFlag === 'TD' ? true : value.specialBehaviors.td,
                        vp: opt.specialFlag === 'VP' ? true : value.specialBehaviors.vp,
                      },
                    })
                )}

                {renderOptionGroup(
                  'Structural Configuration of Ground',
                  'csc',
                  value.cscId,
                  ISYSTEM_CSC_OPTIONS,
                  (opt) => updateField({ cscId: opt.id })
                )}
              </>
            )}

            {activeIndexTab === 'hi' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.3 Hydro Index (Hi) — Eq 4 &amp; Table 4 (Max 20.00 pts)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>
                      Hi = hgc × hgs (GCD or Observational Wetness Diagram × Mohs Softness)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGcdCalc((v) => !v)}
                      className={`px-2 py-1 rounded border text-[10.5px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                        showGcdCalc
                          ? 'bg-cyan-600 border-cyan-500 text-white'
                          : subCardCls
                      }`}
                    >
                      <Calculator className="w-3 h-3" />
                      Appendix 1: GCD Calculator
                    </button>
                    <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                      Hi = {result.hi !== null ? result.hi.toFixed(2) : 'Incomplete'}
                    </div>
                  </div>
                </div>

                {showGcdCalc && (
                  <div className={`rounded-lg p-2.5 space-y-2 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold">
                        Appendix 1 — Ground Conductivity Designation (GCD = Qw / (Pm + Li))
                      </span>
                      <button
                        type="button"
                        onClick={() => updateField({ hgcId: gcdCalcLive.suggestedHgcId })}
                        className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-mono font-bold cursor-pointer"
                      >
                        Apply GCD ({gcdCalcLive.gcd}) to hgc
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Vw (Litres)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={value.gcdTest?.vwLitres ?? 25}
                          onChange={(e) =>
                            updateField({
                              gcdTest: {
                                ...(value.gcdTest || { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3 }),
                                vwLitres: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Ti (Minutes)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.1}
                          value={value.gcdTest?.tiMinutes ?? 5}
                          onChange={(e) =>
                            updateField({
                              gcdTest: {
                                ...(value.gcdTest || { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3 }),
                                tiMinutes: Math.max(0.1, Number(e.target.value) || 0.1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Peak Head Pm (MPa)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.05}
                          value={value.gcdTest?.pmMpa ?? 0.4}
                          onChange={(e) =>
                            updateField({
                              gcdTest: {
                                ...(value.gcdTest || { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3 }),
                                pmMpa: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Packed Length Li (m)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.1}
                          value={value.gcdTest?.liMeters ?? 3}
                          onChange={(e) =>
                            updateField({
                              gcdTest: {
                                ...(value.gcdTest || { vwLitres: 25, tiMinutes: 5, pmMpa: 0.4, liMeters: 3 }),
                                liMeters: Math.max(0.1, Number(e.target.value) || 0.1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums pt-1 border-t border-slate-700/30">
                      <div>Qw = {gcdCalcLive.qwLitPerMin} L/min</div>
                      <div>GCD = {gcdCalcLive.gcd} · {gcdCalcLive.conductivityLabel}</div>
                      <div>Solidification = {gcdCalcLive.solidificationLabel}</div>
                    </div>
                  </div>
                )}

                {renderOptionGroup(
                  'Ground Conductivity (GCD) or [Wetness Diagram]',
                  'hgc',
                  value.hgcId,
                  ISYSTEM_HGC_OPTIONS,
                  (opt) => updateField({ hgcId: opt.id })
                )}
                {renderOptionGroup(
                  'Ground Softness due to Water (Mohs / Finger Test)',
                  'hgs',
                  value.hgsId,
                  ISYSTEM_HGS_OPTIONS,
                  (opt) => updateField({ hgsId: opt.id })
                )}
              </>
            )}

            {activeIndexTab === 'pi' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.4 Properties Index (Pi) — Eq 5 &amp; Table 5 (Max 20.00 pts)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>
                      Pi = [pcc + pdc + (pps × ppm)] × pbw
                    </div>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    Pi = {result.pi !== null ? result.pi.toFixed(2) : 'Incomplete'}
                  </div>
                </div>

                {renderOptionGroup(
                  'Cohesiveness Consistency (Shear Cohesion)',
                  'pcc',
                  value.pccId,
                  ISYSTEM_PCC_OPTIONS,
                  (opt) => updateField({ pccId: opt.id })
                )}
                {renderOptionGroup(
                  'Denseness Consistency (Non-cohesiveness / Friction)',
                  'pdc',
                  value.pdcId,
                  ISYSTEM_PDC_OPTIONS,
                  (opt) => updateField({ pdcId: opt.id })
                )}
                {renderOptionGroup(
                  "Particles' Size (Use 'n/a e.g., Rock' for intact rock / interlocked rock mass)",
                  'pps',
                  value.ppsId,
                  ISYSTEM_PPS_OPTIONS,
                  (opt) => updateField({ ppsId: opt.id })
                )}
                {renderOptionGroup(
                  "Particles' Morphology (Use 'n/a e.g., Rock' for intact rock / interlocked rock mass)",
                  'ppm',
                  value.ppmId,
                  ISYSTEM_PPM_OPTIONS,
                  (opt) => updateField({ ppmId: opt.id })
                )}
                {renderOptionGroup(
                  'Body Wave Velocity m/sec — (Vp) or [Vs]',
                  'pbw',
                  value.pbwId,
                  ISYSTEM_PBW_OPTIONS,
                  (opt) => updateField({ pbwId: opt.id })
                )}
              </>
            )}

            {activeIndexTab === 'si' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.5 Strength Index (Si) — Eq 6 &amp; Table 6 (Max 20.00 pts)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>Si = scs × sse</div>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    Si = {result.si !== null ? result.si.toFixed(2) : 'Incomplete'}
                  </div>
                </div>

                {renderOptionGroup(
                  'Unconfined Compressive Strength (UCS: KPa to MPa)',
                  'scs',
                  value.scsId,
                  ISYSTEM_SCS_OPTIONS,
                  (opt) => {
                    const ucsOpt = ISYSTEM_SCS_OPTIONS.find((o) => o.id === opt.id);
                    updateField({
                      scsId: opt.id,
                      specifiedIntactUcsMpa: ucsOpt?.representativeUcsMpa ?? value.specifiedIntactUcsMpa,
                    });
                  }
                )}

                <div className={`rounded-lg p-2.5 space-y-2 ${subCardCls}`}>
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-bold">
                      <span className={isLight ? 'text-cyan-700 font-mono mr-1.5' : 'text-cyan-400 font-mono mr-1.5'}>
                        sse
                      </span>
                      Scale Effect ({value.structureType} · Current B/H = {result.bhRatio} ·{' '}
                      {value.structureType === 'UndS'
                        ? value.stressRegime === 'SIGMA_V_GE_SIGMA_H'
                          ? 'σv ≥ σh'
                          : 'σv < σh'
                        : 'SurS Slope/Trench'}
                      )
                    </div>
                    <div className="text-[11px] font-mono tabular-nums font-bold">
                      {resolveSseFactor(value.sseId ?? undefined, value.structureType, value.stressRegime)?.toFixed(2) ?? '—'}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {ISYSTEM_SSE_OPTIONS.map((opt) => {
                      const val = resolveSseFactor(opt.id, value.structureType, value.stressRegime) ?? 0.9;
                      const isSel = value.sseId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField({ sseId: opt.id })}
                          className={`px-2.5 py-1.5 rounded border text-[11px] flex items-center justify-between cursor-pointer ${
                            isSel
                              ? isLight
                                ? 'bg-cyan-50 border-cyan-600 text-slate-950 font-semibold'
                                : 'bg-cyan-950/70 border-cyan-500 text-cyan-100 font-semibold'
                              : isLight
                              ? 'bg-white border-slate-200 hover:border-slate-400 text-slate-700'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300'
                          }`}
                        >
                          <span>B/H {opt.label}</span>
                          <span className="font-mono tabular-nums font-bold">{val.toFixed(2)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeIndexTab === 'dfi' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.6 Dynamic Forces Impact (DFi) — Eq 7, 9, 10 &amp; Table 7 (0.75 – 1.00)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>
                      Function of Scaled Design PGA_SD (g), Earthquake Risk Zone [ERZ], or &#123;MSK&#125;
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSfCalc((v) => !v)}
                      className={`px-2 py-1 rounded border text-[10.5px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                        showSfCalc ? 'bg-cyan-600 border-cyan-500 text-white' : subCardCls
                      }`}
                    >
                      <Calculator className="w-3 h-3" />
                      Eq 9–10 PGA Scaling (SF / MSF)
                    </button>
                    <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                      DFi = {result.dfi !== null ? result.dfi.toFixed(2) : 'Incomplete'}
                    </div>
                  </div>
                </div>

                {showSfCalc && (
                  <div className={`rounded-lg p-2.5 space-y-2 ${subCardCls}`}>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>PGA (g)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={value.seismicScaling?.pgaG ?? 0.25}
                          onChange={(e) =>
                            updateField({
                              seismicScaling: {
                                ...(value.seismicScaling || { pgaG: 0.25, scalingFactor: 1.2, momentMagnitudeM: 6.5 }),
                                pgaG: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Eq 9 Scaling Factor (SF)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.05}
                          value={value.seismicScaling?.scalingFactor ?? 1.2}
                          onChange={(e) =>
                            updateField({
                              seismicScaling: {
                                ...(value.seismicScaling || { pgaG: 0.25, scalingFactor: 1.2, momentMagnitudeM: 6.5 }),
                                scalingFactor: Math.max(0.1, Number(e.target.value) || 1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Eq 10 Moment Magnitude M</label>
                        <input
                          type="number"
                          min={1}
                          max={9.5}
                          step={0.1}
                          value={value.seismicScaling?.momentMagnitudeM ?? 6.5}
                          onChange={(e) =>
                            updateField({
                              seismicScaling: {
                                ...(value.seismicScaling || { pgaG: 0.25, scalingFactor: 1.2, momentMagnitudeM: 6.5 }),
                                momentMagnitudeM: Math.max(1, Number(e.target.value) || 6),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-1 border-t border-slate-700/30">
                      <span>Eq 9: PGA_SD = {sfScalingLive.pgaSdBySf}g</span>
                      <button
                        type="button"
                        onClick={() => updateField({ dfiId: matchDfiIdFromPgaSd(sfScalingLive.pgaSdBySf) })}
                        className="px-2 py-0.5 rounded bg-cyan-600 text-white text-[10.5px] cursor-pointer"
                      >
                        Apply Eq 9 PGA_SD
                      </button>
                      <span>Eq 10: MSF = {sfScalingLive.msf} → PGA_SD = {sfScalingLive.pgaSdByMsf}g</span>
                      <button
                        type="button"
                        onClick={() => updateField({ dfiId: matchDfiIdFromPgaSd(sfScalingLive.pgaSdByMsf) })}
                        className="px-2 py-0.5 rounded bg-cyan-600 text-white text-[10.5px] cursor-pointer"
                      >
                        Apply Eq 10 PGA_SD
                      </button>
                    </div>
                  </div>
                )}

                {renderOptionGroup(
                  'Seismic Tier — (PGA_SD) or [ERZ] or {MSK}',
                  'DFi',
                  value.dfiId,
                  ISYSTEM_DFI_OPTIONS,
                  (opt) => updateField({ dfiId: opt.id })
                )}
              </>
            )}

            {activeIndexTab === 'eti' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-slate-700/40">
                  <div>
                    <div className="text-xs font-bold">
                      3.7 Excavation Technique Impact (ETi) &amp; Appendix 2 ViD — Table 8 (0.50 – 1.00)
                    </div>
                    <div className={`text-[10.5px] font-mono ${mutedCls}`}>
                      Function of Excavation Technique (ET) or PPV (mm/s @ 20 m)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVidCalc((v) => !v)}
                      className={`px-2 py-1 rounded border text-[10.5px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                        showVidCalc ? 'bg-cyan-600 border-cyan-500 text-white' : subCardCls
                      }`}
                    >
                      <Calculator className="w-3 h-3" />
                      Appendix 2: USBM PPV &amp; ViD (Di / GCef / HCF)
                    </button>
                    <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                      ETi = {result.eti !== null ? result.eti.toFixed(2) : 'Incomplete'}
                    </div>
                  </div>
                </div>

                {showVidCalc && (
                  <div className={`rounded-lg p-2.5 space-y-2.5 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold">
                        Eq 19–22: USBM PPV Predictor · Di · GCef · Half-Cast Factor (HCF)
                      </span>
                      <button
                        type="button"
                        onClick={() => updateField({ etiId: matchEtiIdFromPpv(usbmPpvLive) })}
                        className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-mono font-bold cursor-pointer"
                      >
                        Apply PPV ({usbmPpvLive} mm/s) to ETi
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Site Preset (Table 14)</label>
                        <select
                          value={`${value.vidTool?.c1 ?? 1140}:${value.vidTool?.c2 ?? -1.6}`}
                          onChange={(e) => {
                            const [c1s, c2s] = e.target.value.split(':');
                            updateField({
                              vidTool: {
                                ...(value.vidTool || {
                                  c1: 1140,
                                  c2: -1.6,
                                  distanceM: 20,
                                  maxChargePerDelayKg: 4,
                                  gcdPre: 5,
                                  gcdPost: 5.5,
                                  sumHalfCastM: 42,
                                  sumContourHoleM: 50,
                                }),
                                c1: Number(c1s),
                                c2: Number(c2s),
                              },
                            });
                          }}
                          className={`w-full rounded px-2 py-1 font-mono text-[10.5px] ${inputCls}`}
                        >
                          {USBM_SITE_CONSTANTS_TABLE14.map((s) => (
                            <option key={s.id} value={`${s.c1}:${s.c2}`}>
                              {s.label} (c1={s.c1})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Distance Dist (m)</label>
                        <input
                          type="number"
                          min={0.5}
                          step={1}
                          value={value.vidTool?.distanceM ?? 20}
                          onChange={(e) =>
                            updateField({
                              vidTool: {
                                ...(value.vidTool || {
                                  c1: 1140,
                                  c2: -1.6,
                                  distanceM: 20,
                                  maxChargePerDelayKg: 4,
                                  gcdPre: 5,
                                  gcdPost: 5.5,
                                  sumHalfCastM: 42,
                                  sumContourHoleM: 50,
                                }),
                                distanceM: Math.max(0.5, Number(e.target.value) || 20),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>Max Charge/Delay CPDmax (kg)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.5}
                          value={value.vidTool?.maxChargePerDelayKg ?? 4}
                          onChange={(e) =>
                            updateField({
                              vidTool: {
                                ...(value.vidTool || {
                                  c1: 1140,
                                  c2: -1.6,
                                  distanceM: 20,
                                  maxChargePerDelayKg: 4,
                                  gcdPre: 5,
                                  gcdPost: 5.5,
                                  sumHalfCastM: 42,
                                  sumContourHoleM: 50,
                                }),
                                maxChargePerDelayKg: Math.max(0.1, Number(e.target.value) || 1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div className="flex flex-col justify-end pb-1 font-mono font-bold text-cyan-400">
                        PPV = {usbmPpvLive} mm/s
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-2 border-t border-slate-700/30">
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>GCDp (Pre-blast)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.1}
                          value={value.vidTool?.gcdPre ?? 5}
                          onChange={(e) =>
                            updateField({
                              vidTool: {
                                ...(value.vidTool || {
                                  c1: 1140,
                                  c2: -1.6,
                                  distanceM: 20,
                                  maxChargePerDelayKg: 4,
                                  gcdPre: 5,
                                  gcdPost: 5.5,
                                  sumHalfCastM: 42,
                                  sumContourHoleM: 50,
                                }),
                                gcdPre: Math.max(0.1, Number(e.target.value) || 0.1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>GCDe (Post-blast)</label>
                        <input
                          type="number"
                          min={0.1}
                          step={0.1}
                          value={value.vidTool?.gcdPost ?? 5.5}
                          onChange={(e) =>
                            updateField({
                              vidTool: {
                                ...(value.vidTool || {
                                  c1: 1140,
                                  c2: -1.6,
                                  distanceM: 20,
                                  maxChargePerDelayKg: 4,
                                  gcdPre: 5,
                                  gcdPost: 5.5,
                                  sumHalfCastM: 42,
                                  sumContourHoleM: 50,
                                }),
                                gcdPost: Math.max(0.1, Number(e.target.value) || 0.1),
                              },
                            })
                          }
                          className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[10px] font-mono ${mutedCls}`}>ΣLhc (m) / ΣLch (m)</label>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={value.vidTool?.sumHalfCastM ?? 42}
                            onChange={(e) =>
                              updateField({
                                vidTool: {
                                  ...(value.vidTool || {
                                    c1: 1140,
                                    c2: -1.6,
                                    distanceM: 20,
                                    maxChargePerDelayKg: 4,
                                    gcdPre: 5,
                                    gcdPost: 5.5,
                                    sumHalfCastM: 42,
                                    sumContourHoleM: 50,
                                  }),
                                  sumHalfCastM: Math.max(0, Number(e.target.value) || 0),
                                },
                              })
                            }
                            className={`w-1/2 rounded px-1.5 py-1 font-mono text-xs ${inputCls}`}
                          />
                          <input
                            type="number"
                            min={0.1}
                            step={1}
                            value={value.vidTool?.sumContourHoleM ?? 50}
                            onChange={(e) =>
                              updateField({
                                vidTool: {
                                  ...(value.vidTool || {
                                    c1: 1140,
                                    c2: -1.6,
                                    distanceM: 20,
                                    maxChargePerDelayKg: 4,
                                    gcdPre: 5,
                                    gcdPost: 5.5,
                                    sumHalfCastM: 42,
                                    sumContourHoleM: 50,
                                  }),
                                  sumContourHoleM: Math.max(0.1, Number(e.target.value) || 1),
                                },
                              })
                            }
                            className={`w-1/2 rounded px-1.5 py-1 font-mono text-xs ${inputCls}`}
                          />
                        </div>
                      </div>
                      <div className="text-[10.5px] font-mono space-y-0.5 flex flex-col justify-end">
                        <div>GCef = {gcefLive.ratio} ({gcefLive.vid})</div>
                        <div>HCF = {hcfLive.hcf}% ({hcfLive.vid})</div>
                      </div>
                    </div>
                  </div>
                )}

                {renderOptionGroup(
                  'Excavation Technique (ET) or [PPV mm/sec @ 20 m]',
                  'ETi',
                  value.etiId,
                  ISYSTEM_ETI_OPTIONS,
                  (opt) => updateField({ etiId: opt.id })
                )}
              </>
            )}
          </div>

          {/* SPECIAL BEHAVIORS & APPENDIX 4 SSH CONVERGENCE / SRH ADVISOR */}
          <div className={`rounded-lg p-3 space-y-2 ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  Special Ground Behaviour Flags (Tables 11 &amp; 12)
                </span>
                {(
                  [
                    { key: 'bp', label: '(I)-BP Burst Prone' },
                    { key: 'td', label: '(I)-TD Time Dependent / SSH' },
                    { key: 'vp', label: '(I)-VP Visco-elasto-Plastic' },
                  ] as const
                ).map((flag) => (
                  <label key={flag.key} className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={value.specialBehaviors?.[flag.key] ?? false}
                      onChange={(e) =>
                        updateField({
                          specialBehaviors: {
                            ...value.specialBehaviors,
                            [flag.key]: e.target.checked,
                          },
                        })
                      }
                      className="rounded border-slate-600 accent-cyan-500"
                    />
                    <span className="font-mono">{flag.label}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSshCalc((v) => !v)}
                className={`px-2 py-1 rounded border text-[10.5px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                  showSshCalc ? 'bg-cyan-600 border-cyan-500 text-white' : subCardCls
                }`}
              >
                <Sliders className="w-3 h-3" />
                Appendix 4: SSH Convergence / SRH
              </button>
            </div>

            {showSshCalc && (
              <div className={`rounded p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] ${subCardCls}`}>
                <div>
                  <label className={`block text-[10px] font-mono ${mutedCls}`}>
                    Observed Convergency C (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={value.convergenceMm ?? 0}
                    onChange={(e) => updateField({ convergenceMm: Math.max(0, Number(e.target.value) || 0) })}
                    className={`w-full rounded px-2 py-1 font-mono text-xs ${inputCls}`}
                  />
                </div>
                <div className="sm:col-span-2 font-mono space-y-0.5">
                  <div>
                    SSH-Class (Table 18):{' '}
                    <strong className="text-cyan-400">{sshLive.sshClass}</strong> ({sshLive.convergencePct}% of D) ·
                    3DMS: {sshLive.brtsPer3dms} BRTs @ {sshLive.stationSpacingM}m ({sshLive.monitoringFrequency})
                  </div>
                  <div className={mutedCls}>Recommended System: {sshLive.recommendedSystem}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE TELEMETRY, (I)-CLASS HEXAD & (I)-GC CHARTS (5 COLS) */}
        <div className="xl:col-span-5 space-y-2.5">
          {/* Primary Score Header */}
          <div className={`rounded-lg p-3 space-y-2.5 ${cardCls}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className={`text-[10px] font-mono uppercase tracking-wider ${mutedCls}`}>
                  Calculated I-System Value ({value.structureType})
                </div>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span
                    className="text-3xl font-black font-mono tabular-nums"
                    style={{ color: result.classHexad?.colorHex || (isLight ? '#0f172a' : '#f8fafc') }}
                  >
                    {result.iValue !== null ? `${result.iValue}%` : '—'}
                  </span>
                  <span className="text-sm font-mono font-bold">
                    {result.iClassId || 'Incomplete Inputs'}
                  </span>
                </div>
                <div className={`text-[11px] font-mono tabular-nums ${mutedCls}`}>
                  {result.rawIValue !== null
                    ? `Raw (I) = ${result.rawIValue} · ${result.classHexad?.qualityLabel}`
                    : `${result.missingFields.length} parameter(s) remaining`}
                </div>
              </div>

              {onApplySupportRecommendation && result.isComplete && result.classHexad && (
                <button
                  type="button"
                  onClick={() => {
                    onApplySupportRecommendation(result);
                    setAppliedBanner(true);
                    setTimeout(() => setAppliedBanner(false), 3000);
                  }}
                  className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {appliedBanner ? 'Applied to Round Support' : 'Apply Support & PL to Round'}
                </button>
              )}
            </div>

            {/* 7-Parameter Telemetry Breakdown */}
            <div className="grid grid-cols-7 gap-1 pt-2 border-t border-slate-700/40 text-center font-mono tabular-nums">
              {INDEX_SECTIONS.map((s) => (
                <div key={s.id} className={`rounded p-1 border ${subCardCls}`}>
                  <div className={`text-[9.5px] ${mutedCls}`}>{s.code}</div>
                  <div className="text-[11px] font-bold">{sectionScoreDisplay(s.id)}</div>
                </div>
              ))}
            </div>

            {/* Output Sub-view Switcher */}
            <div className={`grid grid-cols-3 rounded border overflow-hidden ${isLight ? 'border-slate-300' : 'border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setOutputView('iclass')}
                className={`py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
                  outputView === 'iclass'
                    ? 'bg-cyan-600 text-white'
                    : isLight
                    ? 'bg-white text-slate-700'
                    : 'bg-slate-950 text-slate-300'
                }`}
              >
                (I)-Class Hexad
              </button>
              <button
                type="button"
                onClick={() => setOutputView('igc')}
                className={`py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
                  outputView === 'igc'
                    ? 'bg-cyan-600 text-white'
                    : isLight
                    ? 'bg-white text-slate-700'
                    : 'bg-slate-950 text-slate-300'
                }`}
              >
                (I)-GC &amp; Charts
              </button>
              <button
                type="button"
                onClick={() => setOutputView('nomenclature')}
                className={`py-1.5 px-2 text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 ${
                  outputView === 'nomenclature'
                    ? 'bg-cyan-600 text-white'
                    : isLight
                    ? 'bg-white text-slate-700'
                    : 'bg-slate-950 text-slate-300'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                Sec. 10 Glossary
              </button>
            </div>
          </div>

          {/* VIEW A: (I)-CLASS HEXAD + D-SCALED LENGTHS */}
          {outputView === 'iclass' && (
            <div className={`rounded-lg p-3 space-y-2.5 ${cardCls}`}>
              {!result.isComplete || !result.classHexad ? (
                <div className="space-y-2 text-xs">
                  <div className="font-bold text-amber-400">
                    Select remaining inputs to compute (I)-Class recommendations:
                  </div>
                  <ul className={`list-disc pl-4 space-y-0.5 text-[11px] font-mono ${mutedCls}`}>
                    {result.missingFields.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  {/* D-Scaled Ancillary Quantities (App 3 & App 6) */}
                  <div className={`rounded p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums ${subCardCls}`}>
                    <div>
                      <div className={`text-[9.5px] ${mutedCls}`}>Pull Length (PL)</div>
                      <div className="font-bold text-cyan-400">
                        {result.pullLengthMm} mm
                      </div>
                    </div>
                    <div>
                      <div className={`text-[9.5px] ${mutedCls}`}>Drill Length (DL)</div>
                      <div className="font-bold">{result.drillingLengthMm} mm</div>
                    </div>
                    <div>
                      <div className={`text-[9.5px] ${mutedCls}`}>Sys. Bolt L (Eq 25 / T21)</div>
                      <div className="font-bold">
                        {result.boltLengthEq25Mm !== null
                          ? `${result.boltLengthEq25Mm} / ${result.boltLengthTable21StdMm}–${result.boltLengthTable21LongMm} mm`
                          : 'Spot / Indi Only'}
                      </div>
                    </div>
                    <div>
                      <div className={`text-[9.5px] ${mutedCls}`}>Bolt Spacing S (0.3L)</div>
                      <div className="font-bold">
                        {result.boltSpacingEq26Mm !== null
                          ? `${result.boltSpacingEq26Mm} mm`
                          : `${Math.round(0.3 * result.boltLengthTable21StdMm)} mm`}
                      </div>
                    </div>
                  </div>

                  {/* Hexad Measures */}
                  <div className="space-y-1.5 text-[11px]">
                    {(
                      [
                        { code: 'SS — Support System', text: result.classHexad.ssCode },
                        { code: 'ET — Excavation Technique/s', text: result.classHexad.etCode },
                        { code: 'IT — Instrumentation Technique/s', text: result.classHexad.itCode },
                        { code: 'PT — Prevention Technique/s', text: result.classHexad.ptCode },
                        { code: 'FT — Forecast Technique/s', text: result.classHexad.ftCode },
                        { code: 'DR — Design Remark/s', text: result.classHexad.drText },
                      ] as const
                    ).map((row) => (
                      <div key={row.code} className={`rounded p-2 ${subCardCls}`}>
                        <div className={`text-[10px] font-mono font-bold uppercase ${isLight ? 'text-cyan-800' : 'text-cyan-400'}`}>
                          {row.code}
                        </div>
                        <div className="font-mono mt-0.5 leading-relaxed break-words">{row.text}</div>
                      </div>
                    ))}
                  </div>

                  {/* Geometry-Computed Auxiliary Lengths (Sec 10 / App 5) */}
                  <div className={`rounded p-2 text-[10.5px] font-mono tabular-nums ${subCardCls}`}>
                    <span className="font-bold">Sec. 10 Dimensions for D = {value.openingDimensionDmm} mm: </span>
                    <span className={mutedCls}>
                      FP/PR = {Math.round(0.7 * value.openingDimensionDmm)}–{value.openingDimensionDmm} mm ·{' '}
                      RDH ≤ {result.radialDrainageLengthMm} mm ·{' '}
                      {result.faceButtressLengthMm
                        ? `FaceButt ≥ ${result.faceButtressLengthMm} mm · `
                        : ''}
                      BH = {result.probeHoleBhLengthMm} mm · EC = {result.probeHoleEcLengthMm} mm
                    </span>
                  </div>

                  {/* Active Special (I)-Class Overrides (Tables 11 / 12) */}
                  {result.activeSpecialClasses.map((sp) => (
                    <div
                      key={sp.specialId + sp.structureType}
                      className={`rounded p-2.5 border space-y-1 text-[11px] ${
                        isLight
                          ? 'bg-rose-50 border-rose-300 text-rose-950'
                          : 'bg-rose-950/35 border-rose-700/60 text-rose-100'
                      }`}
                    >
                      <div className="font-mono font-bold text-rose-400">
                        Special Class {sp.specialId} — {sp.title}
                      </div>
                      <div className="font-mono text-[10.5px]"><strong>SS:</strong> {sp.ssCode}</div>
                      <div className="font-mono text-[10.5px]"><strong>PT:</strong> {sp.ptCode}</div>
                      <div className="font-mono text-[10.5px]"><strong>IT / FT:</strong> {sp.itCode} · {sp.ftCode}</div>
                      <div className="font-mono text-[10.5px]"><strong>DR:</strong> {sp.drText}</div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* VIEW B: (I)-GC GROUND CHARACTERISATION & 6 SVG CHARTS */}
          {outputView === 'igc' && (
            <div className={`rounded-lg p-3 space-y-2.5 ${cardCls}`}>
              {result.igc ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Deformation Modulus Eg</div>
                      <div className="font-bold text-sm">{result.igc.egGpa.toFixed(3)} GPa</div>
                    </div>
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Poisson&apos;s Ratio νg</div>
                      <div className="font-bold text-sm">{result.igc.nuG.toFixed(3)}</div>
                    </div>
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Ground UCS σcg</div>
                      <div className="font-bold text-sm">{result.igc.sigmaCgMpa.toFixed(3)} MPa</div>
                    </div>
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Tensile Strength σtg</div>
                      <div className="font-bold text-sm">{result.igc.sigmaTgMpa.toFixed(3)} MPa</div>
                    </div>
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Cohesion Cg</div>
                      <div className="font-bold text-sm">{result.igc.cgKpa.toFixed(3)} KPa</div>
                    </div>
                    <div className={`rounded p-2 ${subCardCls}`}>
                      <div className={`text-[10px] ${mutedCls}`}>Friction Angle φg</div>
                      <div className="font-bold text-sm">{result.igc.phiGDeg.toFixed(3)}°</div>
                    </div>
                  </div>

                  {/* 6-Panel (I)-GC Curves (Fig 13 & Fig 24d) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {igcCharts.map((ch) => (
                      <div key={ch.id} className={`rounded p-2 ${subCardCls}`}>
                        <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                          <span className="font-bold">{ch.yLabel}</span>
                          {ch.curYVal !== null && (
                            <span style={{ color: ch.color }}>
                              ({result.iValue}, {ch.curYVal.toFixed(3)})
                            </span>
                          )}
                        </div>
                        <svg viewBox={`0 0 ${ch.W} ${ch.H}`} className="w-full h-auto block">
                          <rect
                            x={ch.padL}
                            y={ch.padT}
                            width={ch.plotW}
                            height={ch.plotH}
                            fill="none"
                            stroke={isLight ? '#cbd5e1' : '#334155'}
                            strokeWidth="1"
                          />
                          {ch.yTicks.map((t) => (
                            <g key={t}>
                              <line
                                x1={ch.padL}
                                x2={ch.padL + ch.plotW}
                                y1={ch.mapY(t)}
                                y2={ch.mapY(t)}
                                stroke={isLight ? '#e2e8f0' : '#1e293b'}
                                strokeWidth="0.8"
                              />
                              <text
                                x={ch.padL - 4}
                                y={ch.mapY(t) + 3}
                                textAnchor="end"
                                fontSize="8"
                                fill={isLight ? '#475569' : '#94a3b8'}
                              >
                                {t}
                              </text>
                            </g>
                          ))}
                          {[0, 20, 40, 60, 80, 100].map((xt) => (
                            <g key={xt}>
                              <line
                                x1={ch.mapX(xt)}
                                x2={ch.mapX(xt)}
                                y1={ch.padT}
                                y2={ch.padT + ch.plotH}
                                stroke={isLight ? '#e2e8f0' : '#1e293b'}
                                strokeWidth="0.8"
                              />
                              <text
                                x={ch.mapX(xt)}
                                y={ch.padT + ch.plotH + 12}
                                textAnchor="middle"
                                fontSize="8"
                                fill={isLight ? '#475569' : '#94a3b8'}
                              >
                                {xt}
                              </text>
                            </g>
                          ))}
                          <polyline
                            fill="none"
                            stroke={ch.color}
                            strokeWidth="1.8"
                            points={ch.polyline}
                          />
                          {ch.curX !== null && ch.curYPos !== null && (
                            <circle
                              cx={ch.curX}
                              cy={ch.curYPos}
                              r="4"
                              fill={ch.color}
                              stroke={isLight ? '#ffffff' : '#0f172a'}
                              strokeWidth="1.5"
                            />
                          )}
                        </svg>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className={`text-xs font-mono ${mutedCls}`}>
                  Complete all 7 parameter groups to compute (I)-GC properties and curve plots.
                </div>
              )}
            </div>
          )}

          {/* VIEW C: SECTION 10 NOMENCLATURE DECODER */}
          {outputView === 'nomenclature' && (
            <div className={`rounded-lg p-3 space-y-2 ${cardCls}`}>
              <input
                type="text"
                value={nomenclatureSearch}
                onChange={(e) => setNomenclatureSearch(e.target.value)}
                placeholder="Search Section 10 measure code (e.g. SysLB, FP, PR, SRH, 3DMS)..."
                className={`w-full rounded px-2.5 py-1.5 text-xs font-mono ${inputCls}`}
              />
              <div className="max-h-96 overflow-y-auto space-y-1 pr-1">
                {filteredGlossary.map((g) => (
                  <div key={g.code} className={`rounded p-2 text-[11px] ${subCardCls}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-cyan-400">{g.code}</span>
                      {g.formulaNote && (
                        <span className={`text-[10px] font-mono ${mutedCls}`}>{g.formulaNote}</span>
                      )}
                    </div>
                    <div className="mt-0.5 leading-snug">{g.meaning}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
