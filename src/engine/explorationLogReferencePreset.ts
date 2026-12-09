import {
  MiningDrillHoleRecord,
  ExplorationMeterSplit,
  ExplorationGeologyNoteBlock,
  ExplorationStructuralSymbol,
  ExplorationMinAltSymbol,
  ExplorationAssayColumn,
  ExplorationLegendItem,
  MineralExplorationProfileId,
} from '../types/mining';
import { triggerSafeTextDownload } from './safeDownload';

export const DEFAULT_ASSAY_COLUMNS: ExplorationAssayColumn[] = [
  { key: 'Au', label: 'Au', unit: 'ppm' },
  { key: 'RptAu', label: 'Au', subLabel: 'RPT.', unit: 'ppm' },
  { key: 'As', label: 'As', unit: 'ppm' },
];

export const ASSAY_ELEMENT_LIBRARY: ExplorationAssayColumn[] = [
  { key: 'Au', label: 'Au', unit: 'ppm' },
  { key: 'RptAu', label: 'Au', subLabel: 'RPT.', unit: 'ppm' },
  { key: 'As', label: 'As', unit: 'ppm' },
  { key: 'Ag', label: 'Ag', unit: 'ppm' },
  { key: 'Cu', label: 'Cu', subLabel: '%', unit: '%' },
  { key: 'Pb', label: 'Pb', subLabel: '%', unit: '%' },
  { key: 'Zn', label: 'Zn', subLabel: '%', unit: '%' },
  { key: 'Ni', label: 'Ni', subLabel: '%', unit: '%' },
  { key: 'Co', label: 'Co', subLabel: '%', unit: '%' },
  { key: 'Mo', label: 'Mo', unit: 'ppm' },
  { key: 'Fe', label: 'Fe', subLabel: '%', unit: '%' },
  { key: 'S', label: 'S', subLabel: '%', unit: '%' },
  { key: 'Sb', label: 'Sb', unit: 'ppm' },
  { key: 'W', label: 'W', unit: 'ppm' },
  { key: 'Sn', label: 'Sn', unit: 'ppm' },
  { key: 'Li2O', label: 'Li₂O', subLabel: '%', unit: '%' },
  { key: 'Ta', label: 'Ta', unit: 'ppm' },
  { key: 'U3O8', label: 'U₃O₈', unit: 'ppm' },
  { key: 'PtPd', label: 'Pt+Pd', subLabel: 'ppb', unit: 'ppb' },
  { key: 'Mn', label: 'Mn', subLabel: '%', unit: '%' },
  { key: 'SiO2', label: 'SiO₂', subLabel: '%', unit: '%' },
  { key: 'Al2O3', label: 'Al₂O₃', subLabel: '%', unit: '%' },
  { key: 'P', label: 'P', subLabel: '%', unit: '%' },
];

export const DEFAULT_RGC_LEGEND_ITEMS: ExplorationLegendItem[] = [
  { id: 'BEDDING', column: 'LEFT', label: 'Bedding', glyph: 'BEDDING' },
  { id: 'CLEAVAGE', column: 'LEFT', label: 'Cleavage', glyph: 'CLEAVAGE' },
  { id: 'FOLIATION', column: 'LEFT', label: 'Foliation', glyph: 'FOLIATION' },
  { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Fault, Shear', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
  { id: 'BRECCIA', column: 'LEFT', label: 'Breccia', glyph: 'BRECCIA' },
  { id: 'BROKEN_CORE', column: 'LEFT', label: 'Broken core', glyph: 'BROKEN_CORE' },
  { id: 'DISSEMINATED', column: 'RIGHT', label: 'Disseminated', glyph: 'DISSEMINATED' },
  { id: 'MASSIVE', column: 'RIGHT', label: 'Massive', glyph: 'MASSIVE' },
  { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Pervasive Alteration', glyph: 'PERVASIVE_ALTERATION', colorHex: '#166534' },
  { id: 'NARROW_VEIN', column: 'RIGHT', label: 'Narrow vein', glyph: 'NARROW_VEIN' },
  { id: 'VISIBLE_GOLD', column: 'RIGHT', label: 'Visible gold', glyph: 'VISIBLE_GOLD', colorHex: '#b45309' },
  { id: 'INCREASE_ALTERATION', column: 'RIGHT', label: 'Increase Alteration', glyph: 'INCREASE_ALTERATION' },
];

export interface MineralExplorationProfile {
  id: Exclude<MineralExplorationProfileId, 'CUSTOM'>;
  name: string;
  description: string;
  assayHeaderUnit: string;
  assayColumns: ExplorationAssayColumn[];
  legendItems: ExplorationLegendItem[];
}

export const MINERAL_EXPLORATION_PROFILES: MineralExplorationProfile[] = [
  {
    id: 'GOLD_OROGENIC',
    name: 'Gold (Orogenic / Epithermal)',
    description: 'Au, Rpt. Au, As (P.P.M.) · RGC Standard Bedding/Fault/Visible Gold legend',
    assayHeaderUnit: 'P.P.M.',
    assayColumns: DEFAULT_ASSAY_COLUMNS,
    legendItems: DEFAULT_RGC_LEGEND_ITEMS,
  },
  {
    id: 'COPPER_PORPHYRY',
    name: 'Copper–Gold Porphyry',
    description: 'Cu %, Au ppm, Mo ppm, Ag ppm · Stockwork, Potassic/Phyllic & Chalcopyrite',
    assayHeaderUnit: '% / P.P.M.',
    assayColumns: [
      { key: 'Cu', label: 'Cu', subLabel: '%', unit: '%' },
      { key: 'Au', label: 'Au', subLabel: 'ppm', unit: 'ppm' },
      { key: 'Mo', label: 'Mo', subLabel: 'ppm', unit: 'ppm' },
      { key: 'Ag', label: 'Ag', subLabel: 'ppm', unit: 'ppm' },
    ],
    legendItems: [
      { id: 'BEDDING', column: 'LEFT', label: 'Bedding / Flow Band', glyph: 'BEDDING' },
      { id: 'FOLIATION', column: 'LEFT', label: 'Foliation / Fabric', glyph: 'FOLIATION' },
      { id: 'STOCKWORK', column: 'LEFT', label: 'Stockwork Veins', glyph: 'STOCKWORK', colorHex: '#b45309' },
      { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Fault, Gouge', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
      { id: 'BRECCIA', column: 'LEFT', label: 'Hydrothermal Breccia', glyph: 'BRECCIA' },
      { id: 'BROKEN_CORE', column: 'LEFT', label: 'Fractured / Broken', glyph: 'BROKEN_CORE' },
      { id: 'DISSEMINATED', column: 'RIGHT', label: 'Disseminated Cpy/Py', glyph: 'DISSEMINATED' },
      { id: 'MASSIVE', column: 'RIGHT', label: 'Massive Vein Sulph.', glyph: 'MASSIVE' },
      { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Phyllic / Chlorite Alt.', glyph: 'PERVASIVE_ALTERATION', colorHex: '#15803d' },
      { id: 'NARROW_VEIN', column: 'RIGHT', label: 'Qtz–Bornite Vein', glyph: 'NARROW_VEIN', colorHex: '#ea580c' },
      { id: 'POTASSIC_ALT', column: 'RIGHT', label: 'Potassic K-Spar', glyph: 'COLOR_SWATCH', colorHex: '#fca5a5' },
      { id: 'INCREASE_ALTERATION', column: 'RIGHT', label: 'Increase Alteration', glyph: 'INCREASE_ALTERATION' },
    ],
  },
  {
    id: 'BASE_METALS_VMS',
    name: 'Base Metals (VMS / SEDEX Pb-Zn-Cu)',
    description: 'Zn %, Pb %, Cu %, Ag ppm · Banded Sulphides, Chert Exhalite & Gossan',
    assayHeaderUnit: '% / P.P.M.',
    assayColumns: [
      { key: 'Zn', label: 'Zn', subLabel: '%', unit: '%' },
      { key: 'Pb', label: 'Pb', subLabel: '%', unit: '%' },
      { key: 'Cu', label: 'Cu', subLabel: '%', unit: '%' },
      { key: 'Ag', label: 'Ag', subLabel: 'ppm', unit: 'ppm' },
    ],
    legendItems: [
      { id: 'BEDDING', column: 'LEFT', label: 'Bedding (S0)', glyph: 'BEDDING' },
      { id: 'CLEAVAGE', column: 'LEFT', label: 'Cleavage', glyph: 'CLEAVAGE' },
      { id: 'BANDED_LAYER', column: 'LEFT', label: 'Chert Exhalite', glyph: 'BANDED_LAYER', colorHex: '#0284c7' },
      { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Fault, Shear', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
      { id: 'BRECCIA', column: 'LEFT', label: 'Sulphide Breccia', glyph: 'BRECCIA' },
      { id: 'BROKEN_CORE', column: 'LEFT', label: 'Broken core', glyph: 'BROKEN_CORE' },
      { id: 'DISSEMINATED', column: 'RIGHT', label: 'Stringer / Dissem.', glyph: 'DISSEMINATED' },
      { id: 'MASSIVE', column: 'RIGHT', label: 'Massive Sulphide', glyph: 'MASSIVE' },
      { id: 'SPHALERITE_GALENA', column: 'RIGHT', label: 'Sphalerite–Galena', glyph: 'NODULE_BLEB', colorHex: '#b45309' },
      { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Sericite–Chlorite Alt.', glyph: 'PERVASIVE_ALTERATION', colorHex: '#166534' },
      { id: 'NARROW_VEIN', column: 'RIGHT', label: 'Barite / Carb. Vein', glyph: 'NARROW_VEIN' },
      { id: 'INCREASE_ALTERATION', column: 'RIGHT', label: 'Footwall Stringer', glyph: 'INCREASE_ALTERATION' },
    ],
  },
  {
    id: 'NICKEL_ULTRAMAFIC',
    name: 'Nickel–Copper–PGE Sulphide',
    description: 'Ni %, Cu %, Co %, Pt+Pd ppb · Spinifex/Cumulate & Net-Textured Sulphide',
    assayHeaderUnit: '% / P.P.B.',
    assayColumns: [
      { key: 'Ni', label: 'Ni', subLabel: '%', unit: '%' },
      { key: 'Cu', label: 'Cu', subLabel: '%', unit: '%' },
      { key: 'Co', label: 'Co', subLabel: '%', unit: '%' },
      { key: 'PtPd', label: 'Pt+Pd', subLabel: 'ppb', unit: 'ppb' },
    ],
    legendItems: [
      { id: 'BEDDING', column: 'LEFT', label: 'Cumulate Layering', glyph: 'BEDDING' },
      { id: 'FOLIATION', column: 'LEFT', label: 'Ultramafic Shear', glyph: 'FOLIATION' },
      { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Talc–Carb. Fault', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
      { id: 'BRECCIA', column: 'LEFT', label: 'Breccia Sulphide', glyph: 'BRECCIA' },
      { id: 'BROKEN_CORE', column: 'LEFT', label: 'Broken core', glyph: 'BROKEN_CORE' },
      { id: 'DISSEMINATED', column: 'RIGHT', label: 'Blebby / Dissem.', glyph: 'DISSEMINATED' },
      { id: 'NET_TEXTURE', column: 'RIGHT', label: 'Net-Textured Sulph.', glyph: 'STOCKWORK', colorHex: '#7c2d12' },
      { id: 'MASSIVE', column: 'RIGHT', label: 'Basal Massive Po–Pn', glyph: 'MASSIVE' },
      { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Serpentine / Talc Alt.', glyph: 'PERVASIVE_ALTERATION', colorHex: '#15803d' },
      { id: 'VISIBLE_GOLD', column: 'RIGHT', label: 'PGE / Pentlandite', glyph: 'STAR_MINERAL', colorHex: '#0284c7' },
    ],
  },
  {
    id: 'IRON_BIF',
    name: 'Iron Ore / BIF & Laterite',
    description: 'Fe %, SiO₂ %, Al₂O₃ %, P % · BIF Banding, Goethite/Hematite & Cavities',
    assayHeaderUnit: 'WT. %',
    assayColumns: [
      { key: 'Fe', label: 'Fe', subLabel: '%', unit: '%' },
      { key: 'SiO2', label: 'SiO₂', subLabel: '%', unit: '%' },
      { key: 'Al2O3', label: 'Al₂O₃', subLabel: '%', unit: '%' },
      { key: 'P', label: 'P', subLabel: '%', unit: '%' },
    ],
    legendItems: [
      { id: 'BEDDING', column: 'LEFT', label: 'BIF Micro-Banding', glyph: 'BEDDING' },
      { id: 'BANDED_LAYER', column: 'LEFT', label: 'Chert / Shale Band', glyph: 'BANDED_LAYER', colorHex: '#475569' },
      { id: 'CLEAVAGE', column: 'LEFT', label: 'Fold / Cleavage', glyph: 'CLEAVAGE' },
      { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Fault Zone', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
      { id: 'BROKEN_CORE', column: 'LEFT', label: 'Friable / Cavity', glyph: 'BROKEN_CORE' },
      { id: 'MASSIVE', column: 'RIGHT', label: 'Massive Hematite', glyph: 'MASSIVE' },
      { id: 'DISSEMINATED', column: 'RIGHT', label: 'Martite–Magnetite', glyph: 'DISSEMINATED' },
      { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Goethite / Ochre', glyph: 'COLOR_SWATCH', colorHex: '#fb923c' },
      { id: 'NARROW_VEIN', column: 'RIGHT', label: 'Specularite Vein', glyph: 'NARROW_VEIN', colorHex: '#991b1b' },
      { id: 'INCREASE_ALTERATION', column: 'RIGHT', label: 'Supergene Enrich.', glyph: 'INCREASE_ALTERATION' },
    ],
  },
  {
    id: 'LITHIUM_PEGMATITE',
    name: 'Lithium / Tin / REE Pegmatite',
    description: 'Li₂O %, Sn ppm, Ta ppm · Spodumene Laths, Quartz Core & Tourmaline',
    assayHeaderUnit: '% / P.P.M.',
    assayColumns: [
      { key: 'Li2O', label: 'Li₂O', subLabel: '%', unit: '%' },
      { key: 'Sn', label: 'Sn', subLabel: 'ppm', unit: 'ppm' },
      { key: 'Ta', label: 'Ta', subLabel: 'ppm', unit: 'ppm' },
    ],
    legendItems: [
      { id: 'BEDDING', column: 'LEFT', label: 'Host Foliation', glyph: 'FOLIATION' },
      { id: 'BANDED_LAYER', column: 'LEFT', label: 'Aplite Banding', glyph: 'BANDED_LAYER', colorHex: '#64748b' },
      { id: 'FAULT_SHEAR', column: 'LEFT', label: 'Shear / Contact', glyph: 'FAULT_SHEAR', colorHex: '#dc2626' },
      { id: 'BRECCIA', column: 'LEFT', label: 'Breccia', glyph: 'BRECCIA' },
      { id: 'BROKEN_CORE', column: 'LEFT', label: 'Broken core', glyph: 'BROKEN_CORE' },
      { id: 'SPODUMENE_LATH', column: 'RIGHT', label: 'Spodumene Laths', glyph: 'STAR_MINERAL', colorHex: '#15803d' },
      { id: 'DISSEMINATED', column: 'RIGHT', label: 'Dissem. Cassiterite', glyph: 'DISSEMINATED' },
      { id: 'MASSIVE', column: 'RIGHT', label: 'Tourmaline / Massive', glyph: 'MASSIVE' },
      { id: 'PERVASIVE_ALTERATION', column: 'RIGHT', label: 'Albite / Greisen Alt.', glyph: 'PERVASIVE_ALTERATION', colorHex: '#0f766e' },
      { id: 'NARROW_VEIN', column: 'RIGHT', label: 'Quartz Core Vein', glyph: 'NARROW_VEIN' },
    ],
  },
];

export function getEffectiveAssayColumns(hole: MiningDrillHoleRecord): ExplorationAssayColumn[] {
  if (hole.assayColumns && hole.assayColumns.length > 0) {
    return hole.assayColumns;
  }
  return DEFAULT_ASSAY_COLUMNS;
}

export function getEffectiveLegendItems(hole: MiningDrillHoleRecord): ExplorationLegendItem[] {
  if (hole.legendItems && hole.legendItems.length > 0) {
    return hole.legendItems;
  }
  return DEFAULT_RGC_LEGEND_ITEMS;
}

export function getSplitAssayValue(split: ExplorationMeterSplit, colKey: string): number | null {
  if (colKey === 'Au') {
    return split.assayValues?.Au ?? split.assayAuPpm ?? null;
  }
  if (colKey === 'RptAu') {
    return split.assayValues?.RptAu ?? split.assayRptAuPpm ?? null;
  }
  if (colKey === 'As') {
    return split.assayValues?.As ?? split.assayAsPpm ?? null;
  }
  return split.assayValues?.[colKey] ?? null;
}

export function applySplitAssayPatch(
  split: ExplorationMeterSplit,
  colKey: string,
  val: number | null
): Partial<ExplorationMeterSplit> {
  const nextValues: Record<string, number | null> = {
    ...(split.assayValues || {}),
    [colKey]: val,
  };
  const patch: Partial<ExplorationMeterSplit> = { assayValues: nextValues };
  if (colKey === 'Au') patch.assayAuPpm = val;
  if (colKey === 'RptAu') patch.assayRptAuPpm = val;
  if (colKey === 'As') patch.assayAsPpm = val;
  return patch;
}

export interface ExplorationSheetWindow {
  sheetNumber: number;
  totalSheets: number;
  startDepthM: number;
  endDepthM: number;
  splits: ExplorationMeterSplit[];
  noteBlocks: ExplorationGeologyNoteBlock[];
}

export function deriveSplitsFromLegacyRuns(hole: MiningDrillHoleRecord): ExplorationMeterSplit[] {
  if (hole.meterSplits && hole.meterSplits.length > 0) {
    return [...hole.meterSplits].sort((a, b) => a.fromDepthM - b.fromDepthM);
  }
  const runs = [...(hole.runs || [])].sort((a, b) => a.fromDepthM - b.fromDepthM);
  if (runs.length === 0) return [];

  const minDepth = Math.floor(Math.min(...runs.map((r) => r.fromDepthM)));
  const maxDepth = Math.ceil(Math.max(...runs.map((r) => r.toDepthM)));
  const generated: ExplorationMeterSplit[] = [];

  for (let d = minDepth; d < maxDepth; d += 1) {
    const mid = d + 0.5;
    const matchRun =
      runs.find((r) => mid >= r.fromDepthM && mid <= r.toDepthM) ||
      runs.find((r) => d >= r.fromDepthM && d < r.toDepthM);
    const matchAssay = (hole.assayIntervals || []).find(
      (a) => mid >= a.fromDepthM && mid <= a.toDepthM
    );

    const lithStrucSymbols: ExplorationStructuralSymbol[] = [];
    if (matchRun) {
      if (matchRun.structureType === 'BEDDING') lithStrucSymbols.push('BEDDING');
      else if (matchRun.structureType === 'FOLIATION') lithStrucSymbols.push('FOLIATION');
      else if (matchRun.structureType === 'FAULT' || matchRun.structureType === 'SHEAR') {
        lithStrucSymbols.push('FAULT_SHEAR');
      } else {
        lithStrucSymbols.push('CLEAVAGE');
      }
    }

    const minAltSymbols: ExplorationMinAltSymbol[] = [];
    if (matchRun) {
      if ((matchRun.sulfidePercent ?? 0) >= 20) minAltSymbols.push('MASSIVE');
      else if ((matchRun.sulfidePercent ?? 0) > 0) minAltSymbols.push('DISSEMINATED');
      if ((matchRun.alterationIntensity ?? 0) >= 3) minAltSymbols.push('PERVASIVE_ALTERATION');
      if ((matchRun.veinDensityPerM ?? 0) >= 4) minAltSymbols.push('NARROW_VEIN');
    }

    generated.push({
      id: `SPLIT-${d}-${d + 1}`,
      fromDepthM: d,
      toDepthM: d + 1,
      coreRecoveryPercent: matchRun ? Math.round(matchRun.coreRecoveryPercent) : null,
      rqdPercent: matchRun ? Math.round(matchRun.rqdPercent) : null,
      sampleNo: matchAssay?.sampleId || matchRun?.sampleId || '',
      assayAuPpm: matchAssay?.primaryAssayGrade ?? matchRun?.assayGradeAu ?? null,
      assayRptAuPpm: null,
      assayAsPpm: null,
      lithStrucSymbols,
      lithDipDeg: matchRun?.structureDipToCoreAxisDeg ?? 60,
      faultTag:
        matchRun?.structureType === 'FAULT' || matchRun?.structureType === 'SHEAR' ? 'F' : '',
      minAltText: matchRun?.alteration ? matchRun.alteration.split(' ')[0].toUpperCase() : '',
      minAltColorHex:
        (matchRun?.alterationIntensity ?? 0) >= 4
          ? '#fde047'
          : (matchRun?.alterationIntensity ?? 0) >= 2
          ? '#bef264'
          : '',
      minAltSymbols,
      totalSulphidePercent: matchRun?.sulfidePercent ?? null,
      summaryCode:
        matchRun?.structureType === 'FAULT' || matchRun?.structureType === 'SHEAR'
          ? 'F(Q)'
          : (matchRun?.lithology || '').slice(0, 2) || '',
      isSummaryFaultBand:
        matchRun?.structureType === 'FAULT' || matchRun?.structureType === 'SHEAR',
    });
  }

  return generated;
}

export function generateEven1mSplits(
  startDepthM: number,
  endDepthM: number,
  startSampleNo?: number
): ExplorationMeterSplit[] {
  const fromInt = Math.max(0, Math.floor(startDepthM));
  const toInt = Math.max(fromInt + 1, Math.ceil(endDepthM));
  const list: ExplorationMeterSplit[] = [];
  for (let d = fromInt, idx = 0; d < toInt; d += 1, idx += 1) {
    list.push({
      id: `SPLIT-${d}-${d + 1}`,
      fromDepthM: d,
      toDepthM: d + 1,
      coreRecoveryPercent: 100,
      rqdPercent: null,
      sampleNo: startSampleNo !== undefined ? String(startSampleNo + idx) : '',
      assayAuPpm: null,
      assayRptAuPpm: null,
      assayAsPpm: null,
      lithStrucSymbols: ['BEDDING'],
      lithDipDeg: 65,
      faultTag: '',
      minAltText: '',
      minAltColorHex: '',
      minAltSymbols: [],
      totalSulphidePercent: null,
      summaryCode: '',
      isSummaryFaultBand: false,
    });
  }
  return list;
}

export function computeExplorationSheetWindows(hole: MiningDrillHoleRecord): ExplorationSheetWindow[] {
  const splits = deriveSplitsFromLegacyRuns(hole);
  const noteBlocks = [...(hole.geologyNoteBlocks || [])].sort((a, b) => a.fromDepthM - b.fromDepthM);

  const allDepths: number[] = [];
  splits.forEach((s) => {
    allDepths.push(s.fromDepthM, s.toDepthM);
  });
  noteBlocks.forEach((n) => {
    allDepths.push(n.fromDepthM, n.toDepthM);
  });

  if (allDepths.length === 0) {
    const start = 0;
    return [
      {
        sheetNumber: hole.sheetNumberOverride || 1,
        totalSheets: hole.totalSheetsOverride || 1,
        startDepthM: start,
        endDepthM: start + 10,
        splits: [],
        noteBlocks: [],
      },
    ];
  }

  const SHEET_SPAN_M = 10;
  const minD = Math.min(...allDepths);
  const maxD = Math.max(...allDepths);
  const firstSheetStart = Math.floor(minD / SHEET_SPAN_M) * SHEET_SPAN_M;
  const lastSheetEnd = Math.max(
    firstSheetStart + SHEET_SPAN_M,
    Math.ceil(maxD / SHEET_SPAN_M) * SHEET_SPAN_M
  );

  const windows: ExplorationSheetWindow[] = [];
  const computedTotal = Math.max(
    1,
    Math.round((lastSheetEnd - firstSheetStart) / SHEET_SPAN_M)
  );
  const useSingleOverride = computedTotal === 1 && hole.sheetNumberOverride;

  for (let s = firstSheetStart, idx = 1; s < lastSheetEnd; s += SHEET_SPAN_M, idx += 1) {
    const e = s + SHEET_SPAN_M;
    const sheetSplits = splits.filter(
      (sp) => sp.toDepthM > s && sp.fromDepthM < e
    );
    const sheetNotes = noteBlocks.filter(
      (nb) => nb.toDepthM > s && nb.fromDepthM < e
    );
    windows.push({
      sheetNumber: useSingleOverride ? hole.sheetNumberOverride! : idx,
      totalSheets: useSingleOverride
        ? hole.totalSheetsOverride || hole.sheetNumberOverride!
        : hole.totalSheetsOverride && hole.totalSheetsOverride >= computedTotal
        ? hole.totalSheetsOverride
        : computedTotal,
      startDepthM: s,
      endDepthM: e,
      splits: sheetSplits,
      noteBlocks: sheetNotes,
    });
  }

  return windows;
}

/**
 * Exact Mount Porter MP DDH 152 (Sheet 4 of 5: 60–80m) reference log matching user attachment.
 * Only populated when explicitly requested by user action.
 */
export function buildMpDdh152ReferencePreset(
  existingId?: string,
  projectId?: string
): Partial<MiningDrillHoleRecord> {
  const rqdValues = [58, 38, 44, 93, 100, 81, 92, 57, 57, 45, 62, 60, 79, 66, 89, 94, 82, 69, 100, 97];
  const sampleNums = ['51', '52', '53', '54', '55', '56', '57', '58', '59', '61', '62', '63', '64', '65', '66', '67', '68', '69', '70', '71'];
  const sulphideValues = [12, 16, 60, 12, 60, 22, 14, 14, 10, 10, 14, 50, 10, 10, 50, 8, 8, 8, 6, 8];

  const splits: ExplorationMeterSplit[] = rqdValues.map((rqd, i) => {
    const fromDepthM = 60 + i;
    const toDepthM = fromDepthM + 1;
    const isFaultTop = i === 1; // ~61.5m F(Q)
    const isFaultShear64 = i === 4; // 64-65m F(Q)
    const isFault70 = i === 10 || i === 11; // 70-71.5m F(Q)
    const isFault74 = i === 14; // 74-75m F(Q)
    const isFaultZone61 = isFaultTop || isFaultShear64 || isFault70 || isFault74;
    const isGraphiteSiliceous = i >= 14 && i <= 16; // 74-77m G

    let lithStrucSymbols: ExplorationStructuralSymbol[] = ['BEDDING', 'CLEAVAGE'];
    if (isFaultTop || isFaultShear64 || isFault70 || isFault74) {
      lithStrucSymbols = ['FAULT_SHEAR', 'BROKEN_CORE'];
    } else if (i >= 1 && i <= 3) {
      lithStrucSymbols = ['CLEAVAGE', 'BEDDING', 'BRECCIA'];
    } else if (i === 15) {
      lithStrucSymbols = ['FAULT_SHEAR', 'BEDDING'];
    } else if (i >= 11 && i <= 13) {
      lithStrucSymbols = ['BEDDING', 'FOLIATION'];
    }

    let minAltColorHex = '#d9f99d'; // chlorite green-yellow
    let minAltText = '';
    if (i <= 3) {
      minAltColorHex = '#bef264';
      minAltText = i === 0 ? 'CHLORITIC' : '';
    } else if (i === 4) {
      minAltColorHex = '#fde047';
    } else if (i >= 5 && i <= 10) {
      minAltColorHex = '#a3e635';
      if (i === 7) minAltText = 'CHLORITE';
    } else if (i >= 11 && i <= 14) {
      minAltColorHex = '#fef08a';
    } else {
      minAltColorHex = '#fde68a';
      if (i === 16) minAltText = 'CHLORITE';
    }

    const minAltSymbols: ExplorationMinAltSymbol[] = [];
    if (i <= 10 || i >= 16) minAltSymbols.push('PERVASIVE_ALTERATION');
    if (i === 4 || i === 10 || i === 14) minAltSymbols.push('MASSIVE', 'NARROW_VEIN');
    else minAltSymbols.push('DISSEMINATED');
    if (i === 5) minAltSymbols.push('INCREASE_ALTERATION');

    let summaryCode = 'Gs';
    if (i === 1) summaryCode = 'F(Q)';
    else if (i === 4) summaryCode = 'F(Q)';
    else if (i === 10) summaryCode = 'F(Q)';
    else if (i === 11) summaryCode = 'F(Q)';
    else if (i === 14) summaryCode = 'F(Q)';
    else if (isGraphiteSiliceous) summaryCode = 'G';
    else if (i === 15) summaryCode = 'G';

    return {
      id: `MP152-${fromDepthM}-${toDepthM}`,
      fromDepthM,
      toDepthM,
      coreRecoveryPercent: 100,
      recoveryGroupLabel: i % 2 === 0 ? '100' : undefined,
      rqdPercent: rqd,
      sampleNo: sampleNums[i],
      assayAuPpm: null,
      assayRptAuPpm: null,
      assayAsPpm: null,
      lithStrucSymbols,
      lithDipDeg: i >= 11 ? 50 : 75,
      faultTag: isFaultZone61 || i === 15 ? 'F' : '',
      minAltText,
      minAltColorHex,
      minAltSymbols,
      totalSulphidePercent: sulphideValues[i],
      summaryCode,
      isSummaryFaultBand: i === 4 || i === 10 || i === 11,
    };
  });

  const noteBlocks: ExplorationGeologyNoteBlock[] = [
    {
      id: 'MP152-NOTE-1',
      fromDepthM: 60,
      toDepthM: 64.5,
      noteText:
        'GRAPHITIC SILTSTONE Chert bands + nodules.\nWell bedded. Intense chlorite alteration.\nSulph. as fine dissems. and blebs.\nNumerous qtz + sulphide filled high angle Fault zones.',
      assemblageFormula: 'Po 80 Py 20 Trace Asp Trace Sl',
      assemblageDepthM: 62.6,
      showTopDivider: true,
      showBottomDivider: false,
      coreSketch: {
        depthM: 64,
        title: 'SKETCH CORE AT 64 M',
        presetKind: 'MP_DDH_152_64M',
        captionLabels: ['chlorite', 'Po', 'Q', 'Py', 'Asp', 'chert nodule', 'S0'],
      },
    },
    {
      id: 'MP152-NOTE-2',
      fromDepthM: 64.5,
      toDepthM: 66.5,
      assemblageFormula: 'Asp 20 Py 70 Po 10',
      assemblageDepthM: 65.1,
    },
    {
      id: 'MP152-NOTE-3',
      fromDepthM: 66.5,
      toDepthM: 69.5,
      noteText: 'As fine dissems. along S0',
      assemblageFormula: 'Po 90 : Py 10',
      assemblageDepthM: 67.2,
      structuralReading: 'S0 75° to 185°',
      structuralDepthM: 67.7,
    },
    {
      id: 'MP152-NOTE-4',
      fromDepthM: 69.5,
      toDepthM: 71.5,
      assemblageFormula: 'Py 70 : Po 10 : Asp 10 : Sl 10',
      assemblageDepthM: 70.6,
      structuralReading: 'S0 85° to 180°',
      structuralDepthM: 69.8,
    },
    {
      id: 'MP152-NOTE-5',
      fromDepthM: 71.5,
      toDepthM: 74.2,
      structuralReading: 'S0 50° to 270°',
      structuralDepthM: 72.8,
      showBottomDivider: true,
      showExtentArrow: true,
    },
    {
      id: 'MP152-NOTE-6',
      fromDepthM: 73.8,
      toDepthM: 77.4,
      noteText: 'Dk gy unbedded siliceous Graphitic Siltstone',
      assemblageFormula: 'Py 60 : Po 20 : Asp 30 Sl 10',
      assemblageDepthM: 74.5,
      structuralReading: 'S0 50° + 265°',
      structuralDepthM: 73.9,
      showBottomDivider: true,
      showExtentArrow: true,
    },
    {
      id: 'MP152-NOTE-7',
      fromDepthM: 76.8,
      toDepthM: 80.0,
      noteText: 'Well bedded Graphitic Siltstone',
      assemblageFormula: 'Po 90 Py 10',
      assemblageDepthM: 79.4,
      structuralReading: 'S0 45° to 280° | S0 50° to 270°',
      structuralDepthM: 77.1,
      showBottomDivider: true,
      showExtentArrow: true,
    },
  ];

  return {
    ...(existingId ? { id: existingId } : {}),
    ...(projectId ? { projectId } : {}),
    holeId: 'MP DDH 152',
    organizationName: 'RGC EXPLORATION PTY LTD',
    projectName: 'MOUNT PORTER',
    prospectName: '10400 NORTH',
    sheetLogDate: '11th JULY 1992',
    loggedBy: 'R. W. Marjoribanks',
    targetOreZone: 'MOUNT PORTER — 10400 NORTH',
    samplePrefix: 'G802',
    sheetNumberOverride: 4,
    totalSheetsOverride: 5,
    orientedCoreFromM: 66,
    totalDrilledDepthM: 80,
    collarElevationMrl: 1000,
    collarDipDeg: -60,
    collarAzimuthDeg: 90,
    coreDiameter: 'NQ2',
    miningCompany: 'RGC EXPLORATION PTY LTD',
    sheetRemarks:
      'INTENSE Chlorite + sulphide alteration adjacent to qtz-filled faults dies out away from faults. Py+Asp dominant adj. faults. Po dominant away from faults.',
    geostatNote:
      'NOTE: CORE SAMPLED ON EVEN ONE METER SPLITS TO SATISFY GEOSTATISTICAL REQUIREMENTS.',
    mineralProfile: 'GOLD_OROGENIC',
    assayHeaderUnit: 'P.P.M.',
    assayColumns: DEFAULT_ASSAY_COLUMNS,
    legendItems: DEFAULT_RGC_LEGEND_ITEMS,
    meterSplits: splits,
    geologyNoteBlocks: noteBlocks,
    overallRecoveryPercent: 100,
    overallRqdPercent: Number(
      (rqdValues.reduce((acc, v) => acc + v, 0) / rqdValues.length).toFixed(1)
    ),
  };
}

export function exportExplorationSplitsToCsv(hole: MiningDrillHoleRecord): void {
  const splits = deriveSplitsFromLegacyRuns(hole);
  const notes = hole.geologyNoteBlocks || [];
  const assayCols = getEffectiveAssayColumns(hole);
  const headers = [
    'Hole_ID',
    'Project',
    'Prospect',
    'From_m',
    'To_m',
    'Core_Recovery_Pct',
    'RQD_Pct',
    'Sample_Prefix',
    'Sample_No',
    ...assayCols.map((c) => `${c.subLabel ? `${c.subLabel}_` : ''}${c.label}_${c.unit || 'ppm'}`),
    'Lith_Struc_Symbols',
    'Min_Alt_Label',
    'Min_Alt_Symbols',
    'Total_Sulphide_Pct',
    'Summary_Code',
    'Geology_Notes',
  ];

  const rows = splits.map((s) => {
    const mid = (s.fromDepthM + s.toDepthM) / 2;
    const matchingNotes = notes
      .filter((n) => mid >= n.fromDepthM && mid <= n.toDepthM)
      .map((n) => [n.noteText, n.assemblageFormula, n.structuralReading].filter(Boolean).join(' | '))
      .join(' ; ');

    return [
      `"${hole.holeId}"`,
      `"${hole.projectName || hole.targetOreZone || ''}"`,
      `"${hole.prospectName || ''}"`,
      s.fromDepthM.toFixed(2),
      s.toDepthM.toFixed(2),
      s.coreRecoveryPercent ?? '',
      s.rqdPercent ?? '',
      `"${hole.samplePrefix || ''}"`,
      `"${s.sampleNo || ''}"`,
      ...assayCols.map((c) => getSplitAssayValue(s, c.key) ?? ''),
      `"${s.lithStrucSymbols.join('; ')}"`,
      `"${s.minAltText || ''}"`,
      `"${s.minAltSymbols.join('; ')}"`,
      s.totalSulphidePercent ?? '',
      `"${s.summaryCode || ''}"`,
      `"${matchingNotes.replace(/"/g, '""').replace(/\n/g, ' ')}"`,
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  triggerSafeTextDownload(csv, `${hole.holeId.replace(/\s+/g, '_')}_Exploration_Log.csv`, 'text/csv;charset=utf-8;');
}
