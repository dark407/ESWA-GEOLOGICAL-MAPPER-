/**
 * Outcrop & Surface Geological Graph Mapping Engine
 * 
 * Provides scale calculation (1 cm = X meters), millimeter/centimeter coordinate grid system,
 * interactive boundary polygon creation, lithological contact mapping, structural geology
 * symbols (bedding, inverted bedding, gneissic banding, thrust faults with hanging-wall teeth),
 * and Cam Loch cartographic layout with stacked right-side legend and bottom-right title block.
 */

export interface OutcropScaleConfig {
  metersPerCentimeter: number; // e.g. 10 means 1 cm on graph = 10 m in the field
  gridMajorIntervalCm: number; // Major grid line every X cm (default 1)
  gridMinorSubdivisions: number; // Minor subdivisions per cm (default 10 = 1mm, or 5 = 2mm)
  totalGridColumns: number; // Number of major grid columns (e.g. 24)
  totalGridRows: number; // Number of major grid rows (e.g. 18)
  startCoordX: number; // Coordinate label on left (e.g. 20)
  startCoordY: number; // Coordinate label at bottom (e.g. 11)
  coordStep: number; // Step per grid line (default 1)
}

export interface OutcropBoundaryPoint {
  x: number; // Normalized coordinate in grid units (0 to totalGridColumns)
  y: number; // Normalized coordinate in grid units (0 to totalGridRows)
}

export interface OutcropBoundary {
  id: string;
  points: OutcropBoundaryPoint[];
  isClosed: boolean;
  color: string;
  strokeWidth: number;
  calculatedAreaM2: number;
  calculatedPerimeterM: number;
}

export interface OutcropLithologyUnit {
  id: string;
  name: string; // e.g. "Durness Limestone", "Torridon Group"
  code: string; // e.g. "DL", "TG"
  color: string; // hex color for fill
  borderColor?: string;
  pattern?: 'solid' | 'diagonal_stripes' | 'dots' | 'crosshatch';
  polygon: OutcropBoundaryPoint[];
  description?: string;
}

export type OutcropStructureType =
  | 'bedding'
  | 'inverted_bedding'
  | 'gneissic_banding'
  | 'foliation'
  | 'joint'
  | 'thrust_fault'
  | 'fault'
  | 'dyke';

export interface OutcropStructuralSymbol {
  id: string;
  type: OutcropStructureType;
  x: number; // in grid units
  y: number; // in grid units
  strikeDeg: number;
  dipDeg: number;
  label?: string; // e.g. "068 / 12"
  notes?: string;
  linePoints?: OutcropBoundaryPoint[]; // for linear faults, thrusts, or dykes
  hangingWallSide?: 'left' | 'right'; // for thrust faults with directional teeth
  dykeWidthMeters?: number;
}

export interface OutcropTitleBlockData {
  projectName: string;
  location: string;
  mappingName: string;
  date: string;
  scaleText: string;
  companyName: string;
  geologistName: string;
  verifiedBy?: string;
  sheetNumber?: string;
  coordinateSystem?: string;
  notes?: string;
}

export interface OutcropGraphMapDataset {
  id: string;
  title: string;
  scaleConfig: OutcropScaleConfig;
  boundary: OutcropBoundary;
  lithologies: OutcropLithologyUnit[];
  structures: OutcropStructuralSymbol[];
  titleBlock: OutcropTitleBlockData;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_ACTIVE_KEY = 'eswa_active_outcrop_graph_dataset_v1';
const STORAGE_COLLECTION_KEY = 'eswa_saved_outcrop_graph_datasets_v1';

/**
 * Default scale presets for quick selection
 */
export const OUTCROP_SCALE_PRESETS = [
  { label: '1 cm = 1 m (1:100 Detailed Outcrop)', value: 1 },
  { label: '1 cm = 2.5 m (1:250 Foundation Exposure)', value: 2.5 },
  { label: '1 cm = 5 m (1:500 Bench & Trench)', value: 5 },
  { label: '1 cm = 10 m (1:1,000 Standard Outcrop)', value: 10 },
  { label: '1 cm = 20 m (1:2,000 Quarry Sector)', value: 20 },
  { label: '1 cm = 50 m (1:5,000 Hillside Mapping)', value: 50 },
  { label: '1 cm = 100 m (1:10,000 Regional Map - Cam Loch)', value: 100 },
  { label: '1 cm = 250 m (1:25,000 Geological Quadrangle)', value: 250 },
];

/**
 * Standard geological colors matching international cartographic standards (BGS / USGS)
 */
export const STANDARD_GEOLOGICAL_FORMATIONS = [
  { name: 'Durness Limestone', color: '#BBF7D0', borderColor: '#16A34A', code: 'DL' },
  { name: 'Salterella Grit', color: '#FEF08A', borderColor: '#CA8A04', code: 'SG' },
  { name: 'Fucoid Beds', color: '#D97706', borderColor: '#92400E', code: 'FB' },
  { name: 'Pipe Rock', color: '#FED7AA', borderColor: '#EA580C', code: 'PR' },
  { name: 'Lower Quartzite', color: '#BAE6FD', borderColor: '#0284C7', code: 'LQ' },
  { name: 'Torridon Group', color: '#E9D5FF', borderColor: '#9333EA', code: 'TG', pattern: 'diagonal_stripes' as const },
  { name: 'Lewisian Gneiss', color: '#F472B6', borderColor: '#DB2777', code: 'LG' },
  { name: 'Meta-Dolerite Dyke', color: '#16A34A', borderColor: '#14532D', code: 'MD' },
  { name: 'Alluvium / Quaternary', color: '#FEF9C3', borderColor: '#EAB308', code: 'Qal' },
  { name: 'Basalt / Volcanics', color: '#FCA5A5', borderColor: '#DC2626', code: 'Bst' },
];

/**
 * Calculates real-world polygon area in square meters based on grid coordinates and scale
 */
export function calculateRealWorldPolygonArea(
  points: OutcropBoundaryPoint[],
  metersPerGridSquare: number
): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  const rawGridSquareUnits = Math.abs(area) / 2.0;
  // 1 grid square unit = metersPerGridSquare × metersPerGridSquare
  return rawGridSquareUnits * (metersPerGridSquare * metersPerGridSquare);
}

/**
 * Calculates real-world perimeter in meters based on grid coordinates and scale
 */
export function calculateRealWorldPerimeter(
  points: OutcropBoundaryPoint[],
  metersPerGridSquare: number
): number {
  if (points.length < 2) return 0;
  let perimeter = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    const dx = points[j].x - points[i].x;
    const dy = points[j].y - points[i].y;
    perimeter += Math.sqrt(dx * dx + dy * dy);
  }
  return perimeter * metersPerGridSquare;
}

/**
 * Creates an authentic sample dataset replicating the attached Cam Loch Geological Map
 */
export function createCamLochSampleDataset(): OutcropGraphMapDataset {
  const scaleConfig: OutcropScaleConfig = {
    metersPerCentimeter: 100, // 1 cm = 100 m
    gridMajorIntervalCm: 1,
    gridMinorSubdivisions: 5,
    totalGridColumns: 24,
    totalGridRows: 18,
    startCoordX: 20,
    startCoordY: 11,
    coordStep: 1,
  };

  // Irregular geological boundary polygon inspired by Cam Loch map
  const boundaryPoints: OutcropBoundaryPoint[] = [
    { x: 5.5, y: 1.5 },
    { x: 10.0, y: 1.0 },
    { x: 14.5, y: 1.8 },
    { x: 18.0, y: 2.5 },
    { x: 18.8, y: 6.0 },
    { x: 19.5, y: 12.0 },
    { x: 18.2, y: 15.5 },
    { x: 14.0, y: 16.8 },
    { x: 8.5, y: 16.2 },
    { x: 2.0, y: 16.0 },
    { x: 1.2, y: 11.5 },
    { x: 1.8, y: 6.0 },
    { x: 3.5, y: 3.2 },
  ];

  const calculatedArea = calculateRealWorldPolygonArea(boundaryPoints, scaleConfig.metersPerCentimeter);
  const calculatedPerimeter = calculateRealWorldPerimeter(boundaryPoints, scaleConfig.metersPerCentimeter);

  const boundary: OutcropBoundary = {
    id: 'bnd-cam-loch',
    points: boundaryPoints,
    isClosed: true,
    color: '#4C1D95', // deep purple
    strokeWidth: 2.5,
    calculatedAreaM2: calculatedArea,
    calculatedPerimeterM: calculatedPerimeter,
  };

  const lithologies: OutcropLithologyUnit[] = [
    {
      id: 'lith-1',
      name: 'Lewisian Gneiss',
      code: 'LG',
      color: '#F472B6', // pink
      polygon: [
        { x: 2.0, y: 4.0 },
        { x: 6.5, y: 3.5 },
        { x: 11.5, y: 4.5 },
        { x: 10.5, y: 8.5 },
        { x: 5.5, y: 9.0 },
        { x: 2.2, y: 7.5 },
      ],
      description: 'Basement Archaean gneiss complex with prominent banding',
    },
    {
      id: 'lith-2',
      name: 'Torridon Group',
      code: 'TG',
      color: '#E9D5FF', // lavender / purple
      pattern: 'diagonal_stripes',
      polygon: [
        { x: 1.8, y: 11.5 },
        { x: 8.5, y: 11.0 },
        { x: 10.0, y: 14.5 },
        { x: 3.5, y: 15.8 },
        { x: 1.5, y: 14.0 },
      ],
      description: 'Neoproterozoic red sandstones and arkosic conglomerates',
    },
    {
      id: 'lith-3',
      name: 'Lower Quartzite',
      code: 'LQ',
      color: '#BAE6FD', // light blue
      polygon: [
        { x: 11.5, y: 4.5 },
        { x: 15.0, y: 4.2 },
        { x: 16.5, y: 8.0 },
        { x: 12.0, y: 8.5 },
      ],
      description: 'Cambrian basal white quartz arenite with Skolithos burrows',
    },
    {
      id: 'lith-4',
      name: 'Fucoid Beds & Pipe Rock',
      code: 'FB',
      color: '#D97706', // warm ochre / amber
      polygon: [
        { x: 15.0, y: 4.2 },
        { x: 17.5, y: 4.0 },
        { x: 18.5, y: 9.5 },
        { x: 16.5, y: 8.0 },
      ],
      description: 'Dolomitic siltstones and fossiliferous Salterella beds',
    },
    {
      id: 'lith-5',
      name: 'Durness Limestone',
      code: 'DL',
      color: '#BBF7D0', // sage green
      polygon: [
        { x: 13.0, y: 13.5 },
        { x: 18.0, y: 13.0 },
        { x: 18.8, y: 16.0 },
        { x: 14.5, y: 16.5 },
      ],
      description: 'Ordovician massive crystalline dolostone & cherty limestone',
    },
  ];

  const structures: OutcropStructuralSymbol[] = [
    // Bedding symbols
    { id: 'sym-1', type: 'bedding', x: 7.5, y: 2.2, strikeDeg: 104, dipDeg: 8, label: '104 / 08' },
    { id: 'sym-2', type: 'bedding', x: 9.8, y: 7.2, strikeDeg: 28, dipDeg: 4, label: '028 / 04' },
    { id: 'sym-3', type: 'bedding', x: 13.0, y: 7.8, strikeDeg: 44, dipDeg: 8, label: '044 / 08' },
    { id: 'sym-4', type: 'bedding', x: 8.5, y: 10.2, strikeDeg: 68, dipDeg: 18, label: '068 / 18' },
    { id: 'sym-5', type: 'bedding', x: 12.0, y: 10.5, strikeDeg: 14, dipDeg: 14, label: '014 / 14' },
    { id: 'sym-6', type: 'bedding', x: 14.2, y: 12.0, strikeDeg: 74, dipDeg: 10, label: '074 / 10' },
    { id: 'sym-7', type: 'bedding', x: 15.5, y: 14.5, strikeDeg: 62, dipDeg: 40, label: '062 / 40' },
    { id: 'sym-8', type: 'bedding', x: 14.5, y: 15.8, strikeDeg: 28, dipDeg: 26, label: '028 / 26' },
    { id: 'sym-9', type: 'bedding', x: 3.5, y: 12.2, strikeDeg: 100, dipDeg: 2, label: '100 / 02' },
    { id: 'sym-10', type: 'bedding', x: 5.5, y: 15.0, strikeDeg: 40, dipDeg: 16, label: '040 / 16' },

    // Inverted bedding
    { id: 'sym-11', type: 'inverted_bedding', x: 16.8, y: 6.2, strikeDeg: 36, dipDeg: 12, label: '036 / 12' },

    // Gneissic banding
    { id: 'sym-12', type: 'gneissic_banding', x: 13.8, y: 1.8, strikeDeg: 168, dipDeg: 52, label: '168 / 52' },
    { id: 'sym-13', type: 'gneissic_banding', x: 4.5, y: 6.5, strikeDeg: 176, dipDeg: 25, label: '176 / 25' },
    { id: 'sym-14', type: 'gneissic_banding', x: 16.8, y: 3.8, strikeDeg: 194, dipDeg: 68, label: '194 / 68' },

    // Thrust fault with hanging wall teeth
    {
      id: 'sym-15',
      type: 'thrust_fault',
      x: 17.0,
      y: 6.5,
      strikeDeg: 165,
      dipDeg: 32,
      label: 'Cam Loch Sole Thrust',
      hangingWallSide: 'left',
      linePoints: [
        { x: 15.5, y: 1.5 },
        { x: 16.5, y: 4.5 },
        { x: 17.5, y: 8.5 },
        { x: 18.0, y: 13.0 },
      ],
    },

    // Meta-Dolerite Dyke traces (linear green features from Cam Loch map)
    {
      id: 'sym-16',
      type: 'dyke',
      x: 4.0,
      y: 5.0,
      strikeDeg: 120,
      dipDeg: 80,
      label: 'Scourie Meta-Dolerite Dyke',
      dykeWidthMeters: 15,
      linePoints: [
        { x: 2.5, y: 4.8 },
        { x: 4.8, y: 6.2 },
        { x: 8.5, y: 6.8 },
      ],
    },
    {
      id: 'sym-17',
      type: 'dyke',
      x: 3.5,
      y: 3.5,
      strikeDeg: 115,
      dipDeg: 82,
      label: 'NW-trending Dolerite Dyke',
      dykeWidthMeters: 12,
      linePoints: [
        { x: 4.8, y: 3.0 },
        { x: 7.0, y: 4.5 },
      ],
    },
  ];

  const titleBlock: OutcropTitleBlockData = {
    projectName: 'Assynt Geopark Cartographic Mapping',
    location: 'Loch Veyatie & Cam Loch Quadrangle',
    mappingName: 'Cam Loch Geological Map',
    date: new Date().toISOString().split('T')[0],
    scaleText: '1 cm = 100 m | 1:10,000 Scale',
    companyName: 'ESWA Geological & Mining Engineering',
    geologistName: 'Senior Field Geologist',
    verifiedBy: 'Chartered Geotechnical Engineer',
    sheetNumber: 'SHT-OUTCROP-01',
    coordinateSystem: 'British National Grid (OSGB36) / UTM 30N',
    notes: 'Moine Thrust Zone duplex with Lewisian basement inliers and imbricated Cambro-Ordovician succession.',
  };

  return {
    id: 'outcrop-cam-loch-default',
    title: 'Cam Loch Geological Map',
    scaleConfig,
    boundary,
    lithologies,
    structures,
    titleBlock,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Creates a clean blank outcrop dataset with custom 1 cm scale
 */
export function createBlankOutcropDataset(
  metersPerCentimeter = 10,
  mappingName = 'New Outcrop Exposure'
): OutcropGraphMapDataset {
  const scaleConfig: OutcropScaleConfig = {
    metersPerCentimeter,
    gridMajorIntervalCm: 1,
    gridMinorSubdivisions: 5,
    totalGridColumns: 24,
    totalGridRows: 18,
    startCoordX: 20,
    startCoordY: 11,
    coordStep: 1,
  };

  const boundary: OutcropBoundary = {
    id: `bnd-${Date.now()}`,
    points: [],
    isClosed: false,
    color: '#7C3AED',
    strokeWidth: 2.5,
    calculatedAreaM2: 0,
    calculatedPerimeterM: 0,
  };

  const titleBlock: OutcropTitleBlockData = {
    projectName: 'Engineering Geological Survey',
    location: 'Outcrop Exposure Sector-A',
    mappingName,
    date: new Date().toISOString().split('T')[0],
    scaleText: `1 cm = ${metersPerCentimeter} m (1:${metersPerCentimeter * 100})`,
    companyName: 'ESWA Geotechnical & Geological Survey',
    geologistName: 'Field Geologist',
    sheetNumber: 'SHT-RS-01',
    coordinateSystem: 'Local Engineering Grid (m)',
  };

  return {
    id: `outcrop-${Date.now()}`,
    title: mappingName,
    scaleConfig,
    boundary,
    lithologies: [],
    structures: [],
    titleBlock,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Load active outcrop graph dataset from local storage with fallback to sample
 */
export function loadActiveOutcropDataset(): OutcropGraphMapDataset {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.scaleConfig) {
        return parsed as OutcropGraphMapDataset;
      }
    }
  } catch {
    // Ignore storage read error
  }
  // Return Cam Loch sample as authentic starting point
  const sample = createCamLochSampleDataset();
  saveActiveOutcropDataset(sample);
  return sample;
}

/**
 * Save active outcrop graph dataset
 */
export function saveActiveOutcropDataset(dataset: OutcropGraphMapDataset): void {
  try {
    dataset.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(dataset));
    // Also save into collection
    const all = listSavedOutcropDatasets();
    const idx = all.findIndex((d) => d.id === dataset.id);
    if (idx >= 0) all[idx] = dataset;
    else all.unshift(dataset);
    localStorage.setItem(STORAGE_COLLECTION_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota error
  }
}

/**
 * List all saved outcrop datasets
 */
export function listSavedOutcropDatasets(): OutcropGraphMapDataset[] {
  try {
    const raw = localStorage.getItem(STORAGE_COLLECTION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore
  }
  return [createCamLochSampleDataset()];
}

/**
 * Delete a saved outcrop dataset
 */
export function deleteOutcropDataset(id: string): OutcropGraphMapDataset[] {
  try {
    const all = listSavedOutcropDatasets().filter((d) => d.id !== id);
    localStorage.setItem(STORAGE_COLLECTION_KEY, JSON.stringify(all));
    return all;
  } catch {
    return [];
  }
}
